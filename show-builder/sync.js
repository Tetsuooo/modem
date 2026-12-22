// Keeps two show-builder data files in sync between machines via git, without
// ever letting git's own text merge touch them (that's what produced a real
// conflict prompt on the user's Surface Pro — see the commit history around
// 2026-09-18). Instead we read both the local and remote versions ourselves,
// merge them in Node with a strategy that matches what each file actually
// means, then force the working tree to a known-clean state before pulling
// so git never has anything to conflict on.
//
//  - used-tracks.json: a flat set of track keys → merge = UNION (a key
//    marked "used" on either machine should stay used everywhere).
//  - shared-draft.json: the PORTABLE subset of the active draft (selected
//    tracks minus their machine-local `_download` info, show number,
//    generated HTML) → merge = NEWEST WINS by file mtime, treated as one
//    object (not merged field-by-field — `selected` is an ordered/edited
//    list, and splicing two different orderings together would scramble it).
//    mixClips/coverLayers are deliberately NOT part of this file — both
//    reference locally-downloaded /downloads/... files that don't travel
//    with git, so "syncing" them would just point at files that don't exist
//    on the other machine.
//  - show-history.json: an append-only log of past shows (written by
//    "Start fresh" — see server.js's POST /show-history), one entry per show
//    cleared, on whichever machine cleared it → merge = UNION of entries,
//    deduped by (showNumber + clearedAt) since each clear event is a fact
//    that happened once, sorted newest-first for display.
//  - year-end.json: the Year-end list tab's work, one entry per year (the gathered
//    releases, the picks, the ranked order) → merge = NEWEST WINS per year, by the
//    year's own savedAt — like the draft, an ordered list isn't spliced together.
//  - community.json: the Community lists tab (who was invited, where, how far along, their
//    list) → merge = per year, PERSON BY PERSON, the newer edit of each person wins (by its
//    `updated`), so both machines can work on different people between syncs. A removed
//    person stays as a `deleted` marker, so the other machine's copy doesn't bring them back.
//  - community-past.json: how active the past lists' labels are now → the newer check wins,
//    plus the labels/friends added (or taken out) by hand on either machine (community-manual.js).
//
// Two more files ride along WITHOUT being pushed by Sync: scripts/approvals.json
// and src/assets/overrides.json, the decisions the SoundCloud-links and Tags tabs
// save locally. They go out with the next publish (that's when the site applies
// them), but a pull mustn't fail on them — or lose them — when the other machine
// has published decisions of its own in the meantime. So they're merged here,
// three-way per entry: start from the remote copy, then re-apply every entry
// THIS machine changed since its last commit (added, changed or removed).
//
// The site's archive (src/assets/modem-archive.json) is never merged: it's only
// modified locally by a publish run that hasn't been pushed yet, and Sync stops
// with a plain explanation in that case instead of git's conflict message.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { mergeManual } = require('./community-manual');

const REPO_ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const DRAFT_FILE = path.join(DATA_DIR, 'current-draft.json');
const USED_FILE = path.join(DATA_DIR, 'used-tracks.json');
const SHARED_DRAFT_FILE = path.join(DATA_DIR, 'shared-draft.json');
const DRAFT_BASE_FILE = path.join(DATA_DIR, '.cache', 'draft-at-last-sync.json'); // see pickDraft()
const YEAR_END_BASE_FILE = path.join(DATA_DIR, '.cache', 'year-end-at-last-sync.json'); // see mergeYearEnd()
const SHOW_HISTORY_FILE = path.join(DATA_DIR, 'show-history.json');
const YEAR_END_FILE = path.join(DATA_DIR, 'year-end.json');
const COMMUNITY_FILE = path.join(DATA_DIR, 'community.json');
const COMMUNITY_PAST_FILE = path.join(DATA_DIR, 'community-past.json');

// Paths as git sees them (relative to REPO_ROOT, forward slashes).
const USED_REL = 'show-builder/data/used-tracks.json';
const SHARED_DRAFT_REL = 'show-builder/data/shared-draft.json';
const SHOW_HISTORY_REL = 'show-builder/data/show-history.json';
const YEAR_END_REL = 'show-builder/data/year-end.json';
const COMMUNITY_REL = 'show-builder/data/community.json';
const COMMUNITY_PAST_REL = 'show-builder/data/community-past.json';
const COMMUNITY_SHOWS_FILE = path.join(DATA_DIR, 'community-shows.json');
const COMMUNITY_SHOWS_REL = 'show-builder/data/community-shows.json';
const SPARES_REL = 'show-builder/data/spares.json';
const { mergeSpares, SPARES_FILE } = require('./spares');
const MANAGED_RELS = [USED_REL, SHARED_DRAFT_REL, SHOW_HISTORY_REL, YEAR_END_REL, COMMUNITY_REL, COMMUNITY_PAST_REL, COMMUNITY_SHOWS_REL, SPARES_REL];

// community-shows.json ("From the shows"): the newer copy (check or hand-set link) wins,
// and what was set by hand (✎) on either machine is kept — per label, the newer edit, with
// that label's row from the same copy (its numbers read with those links)
function mergeCommunityShows(local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  const t = (x) => Math.max(x.checkedAt || 0, x.fixedAt || 0);
  const [newer, older] = t(local) >= t(remote) ? [local, remote] : [remote, local];
  const fixed = { ...(newer.fixed || {}) };
  const rows = [...(newer.rows || [])];
  const upd = (v) => (v && typeof v === 'object' && v.updated) || 0;
  for (const [k, v] of Object.entries(older.fixed || {})) {
    if (k in fixed && upd(fixed[k]) >= upd(v)) continue;
    fixed[k] = v;
    const theirs = (older.rows || []).find((r) => r.key === k);
    const i = rows.findIndex((r) => r.key === k);
    if (theirs && i >= 0) rows[i] = theirs;
  }
  return { ...newer, rows, fixed };
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return fallback;
  }
}
// The Year-end and Community files are written by their tabs with 1-space indents: kept that
// way here, or every Sync re-indented the whole (1 MB) year-end list and committed it even
// when nothing had changed (2026-12-02).
const ONE_SPACE = new Set([YEAR_END_FILE, COMMUNITY_FILE, COMMUNITY_PAST_FILE, COMMUNITY_SHOWS_FILE, SPARES_FILE]);
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, ONE_SPACE.has(file) ? 1 : 2));
}

// maxBuffer: Node's default is 1 MB of output, and year-end.json passed 1 MB in Nov 2026 (the
// gathered releases). From then on "git show origin/main:…year-end.json" failed, readAtRef took
// that for "not on GitHub", and each machine kept and pushed its own year-end list — the other
// computer's picks never arrived (found 2026-12-02).
function git(args) {
  return execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
}

// The builder version this server started with: it runs that code until it restarts, even
// after a Sync pulls newer code. It travels with the shared draft, so the other machine's
// state can be read off a sync (2026-10-25: was the Surface running the new code or not?).
let RUNNING = null;
try { RUNNING = git(['rev-parse', '--short', 'HEAD']).trim(); } catch (e) { /* not a git checkout */ }

// True if <ref>:<path> exists (e.g. a file that's never been committed yet —
// the very first sync ever won't have shared-draft.json on the remote).
function existsAtRef(ref, relPath) {
  try {
    // stdio 'ignore' — a missing path is an expected, handled outcome (e.g.
    // every sync before shared-draft.json's first-ever commit), not a real
    // error; git's default "fatal: path ... does not exist" would otherwise
    // print straight to the server's console on every such check.
    execFileSync('git', ['cat-file', '-e', `${ref}:${relPath}`], { cwd: REPO_ROOT, stdio: 'ignore' });
    return true;
  } catch (e) {
    return false;
  }
}

function readAtRef(ref, relPath, fallback) {
  if (!existsAtRef(ref, relPath)) return fallback;
  // It's there but can't be read: stop the Sync rather than carry on as if it weren't —
  // carrying on overwrites the other computer's copy with this one's (see git() above).
  try {
    return JSON.parse(git(['show', `${ref}:${relPath}`]));
  } catch (e) {
    throw new Error(`couldn't read ${ref === 'HEAD' ? 'this computer\'s last saved' : 'GitHub\'s'} copy of ${relPath} — nothing was changed. (${String(e.message || e).slice(0, 200)})`);
  }
}

// The portable subset of the local draft — see file-header comment for why
// _download/mixClips/coverLayers are excluded.
function localSharedDraft() {
  const draft = readJson(DRAFT_FILE, null);
  if (!draft) return null;
  const selected = (draft.selected || []).map((it) => {
    const { _download, ...rest } = it;
    return rest;
  });
  // when the show itself last changed (server.js /draft); the file's time for a draft saved
  // before 2026-12-08
  let savedAt = draft.savedAt || 0;
  if (!savedAt) { try { savedAt = fs.statSync(DRAFT_FILE).mtimeMs; } catch (e) { /* no draft yet */ } }
  return {
    selected, showNumber: draft.showNumber || null, airDate: draft.airDate || null,
    generatedHtml: draft.generatedHtml || null, htmlEdited: !!draft.htmlEdited,
    artistList: draft.artistList || null, artistListEdited: !!draft.artistListEdited,
    scTracklist: draft.scTracklist || null, scTracklistEdited: !!draft.scTracklistEdited, savedAt,
    builderRunning: RUNNING,
  };
}

// The other computer's show, when Sync takes it, goes into this computer's draft here — not only
// into the open page (applySyncedDraft). A Sync without the page (Health, or by hand) left the
// draft as it was, and the next Sync took that old show for a change made here (2026-12-08).
// This computer's downloads per track, its mix and covers stay.
function takeInShow(shared) {
  const draft = readJson(DRAFT_FILE, null);
  if (!draft || portableSig(draft) === portableSig(shared)) return;
  const mine = new Map((draft.selected || []).map((it) => [it.key, it]));
  const next = { ...draft };
  for (const k of ['showNumber', 'airDate', 'generatedHtml', 'htmlEdited', 'artistList', 'artistListEdited', 'scTracklist', 'scTracklistEdited']) next[k] = shared[k] === undefined ? null : shared[k];
  next.selected = (shared.selected || []).map((it) => {
    const had = mine.get(it.key);
    return had && had._download ? { ...it, _download: had._download } : it;
  });
  next.savedAt = shared.savedAt || Date.now();
  writeJson(DRAFT_FILE, next);
}

// raw contents of these repo files (null = not there), also written to
// data/.cache/sync-backups/<time>/ — the last 20 syncs are kept
function backUpLocal(rels) {
  const originals = new Map();
  const dir = path.join(DATA_DIR, '.cache', 'sync-backups', new Date().toISOString().replace(/[:.]/g, '-'));
  for (const rel of rels) {
    const file = path.join(REPO_ROOT, rel);
    let raw = null;
    try { raw = fs.readFileSync(file); } catch (e) { /* not there */ }
    originals.set(rel, raw);
    if (raw) {
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, rel.replace(/[\\/]/g, '__')), raw);
      } catch (e) { /* a backup that can't be written doesn't stop the sync */ }
    }
  }
  try {
    const root = path.join(DATA_DIR, '.cache', 'sync-backups');
    fs.readdirSync(root).sort().slice(0, -20).forEach((d) => fs.rmSync(path.join(root, d), { recursive: true, force: true }));
  } catch (e) { /* nothing to prune */ }
  return originals;
}

function restoreLocal(originals) {
  for (const [rel, raw] of originals) {
    const file = path.join(REPO_ROOT, rel);
    try {
      if (raw) fs.writeFileSync(file, raw);
      else if (fs.existsSync(file)) fs.unlinkSync(file);
      git(['reset', '-q', '--', rel]); // and out of the index the checkout put it in
    } catch (e) { /* best effort, the backup folder still has it */ }
  }
}

function pickNewest(a, b) {
  if (!a) return b;
  if (!b) return a;
  return (a.savedAt || 0) >= (b.savedAt || 0) ? a : b;
}

// The show: the computer that changed it since this computer's last Sync wins — `base` is the
// show as that Sync left it (git HEAD's shared-draft.json). Only when both changed it does the
// newer edit win. (2026-12-08, as Sync started running by itself: newest-by-time alone let a
// computer opened with an old show overwrite the other one's, the page's own saves on opening
// made it look newest.)
const { portableSig } = require('./draft-portable');
function pickDraft(base, local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  const b = portableSig(base), l = portableSig(local), r = portableSig(remote);
  if (l === r) return pickNewest(local, remote);
  if (b && l === b) return remote; // only the other computer changed it
  if (b && r === b) return local; // only this one did
  return pickNewest(local, remote);
}

// year → the newer of the two copies of that year (by its savedAt)
// A year of the Year-end list, merged piece by piece (2026-12-08). It used to be the newer copy
// of the whole year, by savedAt — and the tab's own re-gather (after a show changes) moves
// savedAt, so the PC's untouched list, re-gathered at 17:17, replaced the Surface's picks and
// order from 12:21. Now, against `base` (the year as this computer's last Sync left it):
//   picks (decisions, edits: release by release) and the order: the computer that changed them
//     wins; changed on both, the newer hand edit (picksAt) wins;
//   the gathered releases (candidates, shows, gatheredAt, draftSig, draftShow): the newer
//     gather, plus releases only the other copy has that were added by hand or are picked.
const GATHER_FIELDS = ['candidates', 'shows', 'gatheredAt', 'draftSig', 'draftShow'];
const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
function merge3keys(base, local, remote, localWins) {
  base = base || {}; local = local || {}; remote = remote || {};
  const out = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const l = local[k], r = remote[k], b = base[k];
    const v = same(l, r) ? l : same(l, b) ? r : same(r, b) ? l : localWins ? l : r;
    if (v !== undefined) out[k] = v;
  }
  return out;
}
function mergeYear(base, local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  base = base || {};
  const pAt = (y) => y.picksAt || y.savedAt || 0;
  const localWins = pAt(local) >= pAt(remote); // only for something changed on both
  const out = { ...remote, ...local };
  // the releases: the newer gather, with what only the other copy has and is worth keeping
  const gAt = (y) => Date.parse(y.gatheredAt || '') || 0;
  const [g, other] = gAt(local) >= gAt(remote) ? [local, remote] : [remote, local];
  for (const f of GATHER_FIELDS) out[f] = g[f];
  out.decisions = merge3keys(base.decisions, local.decisions, remote.decisions, localWins);
  out.edits = merge3keys(base.edits, local.edits, remote.edits, localWins);
  const lo = local.order || [], ro = remote.order || [], bo = base.order || [];
  out.order = same(lo, ro) ? lo : same(lo, bo) ? ro : same(ro, bo) ? lo : localWins ? lo : ro;
  const have = new Set((out.candidates || []).map((c) => c.key));
  const wanted = new Set([...Object.keys(out.decisions), ...out.order]);
  for (const c of other.candidates || []) {
    if (!have.has(c.key) && (c.addedByHand || wanted.has(c.key))) { out.candidates = [...(out.candidates || []), c]; have.add(c.key); }
  }
  out.savedAt = Math.max(local.savedAt || 0, remote.savedAt || 0);
  const picks = (y) => JSON.stringify([y.decisions || {}, y.edits || {}, y.order || []]);
  out.picksAt = picks(out) === picks(local) ? local.picksAt || 0 : picks(out) === picks(remote) ? remote.picksAt || 0 : Math.max(pAt(local), pAt(remote));
  return out;
}
function mergeYearEnd(local, remote, base) {
  const out = {};
  for (const y of new Set([...Object.keys(local || {}), ...Object.keys(remote || {})])) {
    const l = (local || {})[y], r = (remote || {})[y];
    // aliases (one artist under several names) is one hand-edited piece: the newer copy
    out[y] = y === 'aliases' ? pickNewest(l, r) : mergeYear((base || {})[y], l, r);
  }
  return out;
}

// The same name twice in one year (2026-12-05: a Sync brought back 29 people the Surface still
// had from 12-02 under other ids — the PC had them under new ids, so both stayed): the newest
// copy stays and takes any field only the other has; the other is marked removed (the same
// marker ✕ leaves), so it can't come back from the other computer either.
const nameKey = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const FOLD_FIELDS = ['where', 'whereNote', 'handle', 'notes', 'bandcamp', 'soundcloud', 'raw', 'picks'];
function foldSameName(people) {
  const groups = new Map();
  for (const p of people) {
    const k = nameKey(p.name);
    if (p.deleted || !k) continue;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  }
  const replace = new Map(); // id -> new copy
  const now = Date.now();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    g.sort((x, z) => (z.updated || 0) - (x.updated || 0));
    const keep = { ...g[0] };
    let filled = false;
    for (const other of g.slice(1)) {
      for (const f of FOLD_FIELDS) if (!keep[f] && other[f]) { keep[f] = other[f]; filled = true; }
      replace.set(other.id, { ...other, deleted: true, updated: now });
    }
    if (filled) keep.updated = now;
    replace.set(keep.id, keep);
  }
  return people.map((p) => replace.get(p.id) || p);
}

// year → its people merged one by one (the newer `updated` wins); the intro line likewise
function mergeCommunity(local, remote) {
  const out = {};
  for (const y of new Set([...Object.keys(local || {}), ...Object.keys(remote || {})])) {
    const a = (local || {})[y] || {}, b = (remote || {})[y] || {};
    const byId = new Map();
    for (const p of [...(b.people || []), ...(a.people || [])]) {
      const had = byId.get(p.id);
      // a tie keeps GitHub's copy: two equally old copies otherwise swapped places on
      // every Sync, and each Sync committed the swap (2026-12-02)
      if (!had || (p.updated || 0) > (had.updated || 0)) byId.set(p.id, p);
    }
    const ia = a.intro || { updated: 0 }, ib = b.intro || { updated: 0 };
    out[y] = { ...b, ...a, people: foldSameName([...byId.values()]), intro: (ia.updated || 0) > (ib.updated || 0) || !b.intro ? ia : ib };
  }
  return out;
}

function mergeHistory(local, remote) {
  const byKey = new Map();
  for (const entry of [...(local || []), ...(remote || [])]) {
    byKey.set(`${entry.showNumber}@${entry.clearedAt}`, entry);
  }
  return [...byKey.values()].sort((a, b) => (b.clearedAt || '').localeCompare(a.clearedAt || ''));
}

// Three-way merge of a flat { key: value } map: the remote copy, with every key
// this machine changed since `base` (its last commit) re-applied on top.
function merge3(base, local, remote) {
  base = base || {}; local = local || {};
  const out = { ...(remote || {}) };
  for (const k of new Set([...Object.keys(base), ...Object.keys(local)])) {
    if (JSON.stringify(local[k]) === JSON.stringify(base[k])) continue; // untouched here
    if (k in local) out[k] = local[k]; else delete out[k];
  }
  return out;
}

const DECISION_FILES = [
  { rel: 'scripts/approvals.json', merge: merge3 },
  {
    rel: 'src/assets/overrides.json',
    merge: (base, local, remote) => {
      const out = { ...(remote || {}), ...(local || {}) };
      // orderEdits = Edit site's moved tracks (per show), merged like the rest
      for (const sec of ['tagMerges', 'tagEdits', 'segEdits', 'timeEdits', 'orderEdits']) {
        out[sec] = merge3((base || {})[sec], (local || {})[sec], (remote || {})[sec]);
      }
      return out;
    },
  },
];
const ARCHIVE_REL = 'src/assets/modem-archive.json';

let syncing = false;

// GitHub's commits in (fetched already): nothing to do when up to date, a fast-forward when
// this computer is only behind, a merge commit when both have commits of their own. Sync's
// own files are at this computer's last commit when this runs (see runSync). Where both
// sides changed one of them, GitHub's copy is taken for now — the merged copy goes over it
// right after. A clash anywhere else (the same lines of code changed on both computers) is
// backed out (merge --abort) and stops the Sync with the file names.
function mergeGitHub(ownFiles) {
  try {
    git(['merge', '--no-edit', 'origin/main']);
    return;
  } catch (e) {
    let clashes = [];
    try { clashes = git(['diff', '--name-only', '--diff-filter=U']).split(/\r?\n/).filter(Boolean); } catch (e2) { /* not merging */ }
    const others = clashes.filter((f) => !ownFiles.includes(f));
    if (!clashes.length || others.length) {
      try { git(['merge', '--abort']); } catch (e3) { /* nothing to abort */ }
      if (others.length) {
        throw new Error(`the same lines of ${others.join(', ')} were changed on this computer and on the other one, so they can't be put together by themselves — ask Claude to sort it out`);
      }
      throw e;
    }
    try {
      for (const f of clashes) git(['checkout', 'origin/main', '--', f]);
      git(['commit', '--no-edit']);
    } catch (e4) {
      try { git(['merge', '--abort']); } catch (e5) { /* nothing to abort */ }
      throw e4;
    }
  }
}

function runSync() {
  if (syncing) return { ok: false, error: 'a sync is already running' };
  syncing = true;
  try {
    const localUsed = readJson(USED_FILE, []);
    const localShared = localSharedDraft();
    const localHistory = readJson(SHOW_HISTORY_FILE, []);
    const localYearEnd = readJson(YEAR_END_FILE, {});
    const localCommunity = readJson(COMMUNITY_FILE, {});
    const localPast = readJson(COMMUNITY_PAST_FILE, null);
    const localShows = readJson(COMMUNITY_SHOWS_FILE, null);
    const localSpares = readJson(SPARES_FILE, null);

    // Only two things leave the archive modified: a publish run that wasn't
    // pushed, or a save on the main dev server's local preview (/admin there).
    if (git(['status', '--short', '--', ARCHIVE_REL]).trim()) {
      return {
        ok: false,
        error: 'The site\'s archive is modified on this machine — a publish run that hasn\'t been pushed yet, or a save on the local preview (localhost:8085/admin). ' +
          'Finish a publish with "Confirm & push" in Publish & Edit — or, to drop the change, run "git checkout -- src/assets/modem-archive.json docs" in the repo folder ' +
          '(saved tag edits stay saved and still go out with your next publish) — then Sync again.',
      };
    }

    git(['fetch', 'origin', 'main']);

    // Decision files changed here since the last commit: merge with the remote
    // copy now, put back after the pull (see the header comment).
    const decisions = [];
    for (const d of DECISION_FILES) {
      const file = path.join(REPO_ROOT, d.rel);
      const local = readJson(file, null);
      const base = readAtRef('HEAD', d.rel, null);
      if (!local || JSON.stringify(local) === JSON.stringify(base)) continue;
      decisions.push({ rel: d.rel, file, merged: d.merge(base, local, readAtRef('origin/main', d.rel, null)) });
    }

    const remoteUsed = readAtRef('origin/main', USED_REL, []);
    const remoteShared = readAtRef('origin/main', SHARED_DRAFT_REL, null);
    const remoteHistory = readAtRef('origin/main', SHOW_HISTORY_REL, []);
    const remoteYearEnd = readAtRef('origin/main', YEAR_END_REL, {});
    const remoteCommunity = readAtRef('origin/main', COMMUNITY_REL, {});
    const remotePast = readAtRef('origin/main', COMMUNITY_PAST_REL, null);
    const remoteShows = readAtRef('origin/main', COMMUNITY_SHOWS_REL, null);
    const remoteSpares = readAtRef('origin/main', SPARES_REL, null);

    const mergedUsed = [...new Set([...localUsed, ...remoteUsed])].sort();
    // the show as this computer's last Sync left it (kept per computer: a publish's pull moves
    // git's HEAD without the page taking the show in); git's copy before the first such Sync
    const mergedShared = pickDraft(readJson(DRAFT_BASE_FILE, null) || readAtRef('HEAD', SHARED_DRAFT_REL, null), localShared, remoteShared);
    const mergedHistory = mergeHistory(localHistory, remoteHistory);
    // the list as this computer's last Sync left it (per computer, like the show's); git's copy before
    const yearEndBase = readJson(YEAR_END_BASE_FILE, null) || readAtRef('HEAD', YEAR_END_REL, {});
    const mergedYearEnd = mergeYearEnd(localYearEnd, remoteYearEnd, yearEndBase);
    const mergedCommunity = mergeCommunity(localCommunity, remoteCommunity);
    // the newer check's rows, with the labels/friends added or taken out by hand on either machine
    const mergedPast = !localPast ? remotePast : !remotePast ? localPast : (localPast.checkedAt || 0) > (remotePast.checkedAt || 0)
      ? mergeManual(localPast, remotePast) : mergeManual(remotePast, localPast);

    // This machine's own copies of everything about to be reset, as they are now: kept in
    // data/.cache/sync-backups/ (the last 20 syncs), and put back if anything below fails.
    // Before 2026-10-25 a pull that failed after the reset left GitHub's copies in place,
    // and whatever was only here (year-end picks, the draft, unpublished edits) was gone.
    const touched = [...MANAGED_RELS, ...decisions.map((d) => d.rel)];
    const originals = backUpLocal(touched);

    try {
      // Set exactly these files back to this computer's last commit, so the merge below has
      // nothing uncommitted in its way — our own merge (computed above, from local+remote)
      // gets written back over them right after, whatever the merge leaves there.
      // (2026-12-22: they used to be set to GitHub's copies here instead. That's fine while a
      // computer is only behind GitHub (git just moves ahead), but `git pull` refused it
      // whenever this computer also had a commit of its own — "Your local changes to the
      // following files would be overwritten by merge" — so the Surface couldn't Sync after
      // a code change committed there, and that commit never reached GitHub.)
      for (const relPath of touched) {
        if (existsAtRef('HEAD', relPath)) git(['checkout', 'HEAD', '--', relPath]);
        else {
          // never committed here: out of the way (it's backed up, and its merged copy comes back)
          try { git(['rm', '-q', '--cached', '--ignore-unmatch', '--', relPath]); } catch (e2) { /* not staged */ }
          fs.rmSync(path.join(REPO_ROOT, relPath), { force: true });
        }
      }
      mergeGitHub(touched);
    } catch (e) {
      restoreLocal(originals);
      throw new Error('Sync stopped (nothing was lost — this machine\'s files are as before): ' + String(e.message || e));
    }

    // Back to this machine's decisions, merged with whatever came in. Left
    // uncommitted on purpose: they're pushed by the next publish, not by Sync.
    for (const d of decisions) {
      writeJson(d.file, d.merged);
      git(['reset', '-q', '--', d.rel]); // unstage the checkout above — keep it out of Sync's own commit
    }

    writeJson(USED_FILE, mergedUsed);
    if (mergedShared) { writeJson(SHARED_DRAFT_FILE, mergedShared); writeJson(DRAFT_BASE_FILE, mergedShared); takeInShow(mergedShared); }
    writeJson(SHOW_HISTORY_FILE, mergedHistory);
    if (Object.keys(mergedYearEnd).length) { writeJson(YEAR_END_FILE, mergedYearEnd); writeJson(YEAR_END_BASE_FILE, mergedYearEnd); }
    if (Object.keys(mergedCommunity).length) writeJson(COMMUNITY_FILE, mergedCommunity);
    if (mergedPast) writeJson(COMMUNITY_PAST_FILE, mergedPast);
    const mergedShows = mergeCommunityShows(localShows, remoteShows);
    if (mergedShows) writeJson(COMMUNITY_SHOWS_FILE, mergedShows);
    const mergedSpares = mergeSpares(localSpares, remoteSpares);
    if (mergedSpares) writeJson(SPARES_FILE, mergedSpares);

    // Only add paths that actually exist on disk — SHARED_DRAFT_FILE won't
    // if this is the very first sync ever and no draft has been saved yet
    // on either machine (`git add` on a missing pathspec is a hard error).
    const paths = MANAGED_RELS.filter((relPath) => fs.existsSync(path.join(REPO_ROOT, relPath)));
    let pushed = false;
    if (paths.length) {
      git(['add', '--', ...paths]);
      const status = git(['status', '--short', '--', ...paths]);
      if (status.trim()) {
        git(['commit', '-m', 'show-builder: sync used-tracks + draft + history + year-end list + community lists + spares [skip ci]']);
        git(['push']);
        pushed = true;
      }
    }
    // A publish confirmed here whose push was turned down (GitHub had moved on) is still only
    // on this machine; the pull above merged it with GitHub's commits — push it now, or the
    // site never gets it (2026-10-25, show 250's SoundCloud player).
    let ahead = 0;
    try { ahead = Number(git(['rev-list', '--count', 'origin/main..HEAD']).trim()) || 0; } catch (e) { /* no remote branch */ }
    if (ahead) { git(['push']); pushed = true; }

    return { ok: true, pushed, shared: mergedShared, usedCount: mergedUsed.length, history: mergedHistory };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  } finally {
    syncing = false;
  }
}

function getHistory() {
  return readJson(SHOW_HISTORY_FILE, []);
}

// Called by POST /show-history when "Start fresh" archives the current
// draft before clearing it. Local-only (like the rest of a plain save) — it
// only reaches the other machine on the next explicit Sync, same as every
// other local edit.
function addHistoryEntry(entry) {
  const history = getHistory();
  history.unshift(entry);
  writeJson(SHOW_HISTORY_FILE, history);
  return history;
}

module.exports = { runSync, getHistory, addHistoryEntry, mergeYearEnd, mergeCommunity, mergeCommunityShows };
