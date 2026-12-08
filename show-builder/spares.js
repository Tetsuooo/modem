// Spares (Matej, 2026-12-06: "keep certain tracks that maybe don't fit into one show into the
// next one … a separate section called 'spares'"). A good week can bring more than an hour of
// music; what doesn't fit goes to Arrange's Spares and waits there for a later show.
//
//   data/spares.json        — the list, synced between the computers (sync.js mergeSpares):
//                             { items: [ { ...the track as in "Your show", spareAt, fromShow, updated } ] }
//                             A spare taken out (back into a show, or ×) stays as
//                             { key, removed: true, updated }, so the other computer's
//                             copy can't bring it back on the next Sync.
//   data/spares-local.json  — this computer's downloaded files per spare (git-ignored; the
//                             files themselves stay in downloads/ as they are). A spare the
//                             other computer kept is matched against this computer's download
//                             manifest; not downloaded here = "Download selected" fetches it
//                             once it's back in a show.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const SPARES_FILE = path.join(DATA_DIR, 'spares.json');
const LOCAL_FILE = path.join(DATA_DIR, 'spares-local.json');

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 1));
  fs.renameSync(file + '.tmp', file);
}

const strip = (it) => { const { _download, ...rest } = it; return rest; };
const same = (a, b) => JSON.stringify({ ...a, updated: 0 }) === JSON.stringify({ ...b, updated: 0 });

// a download counts only if its files are still on this computer's disk
function onDisk(dl) {
  if (!dl || dl.error || !Array.isArray(dl.files) || !dl.files.length) return null;
  const files = dl.files.filter((f) => fs.existsSync(path.join(__dirname, String(f))));
  return files.length ? { ...dl, files } : null;
}

function live() {
  return (readJson(SPARES_FILE, { items: [] }).items || []).filter((s) => s && s.key && !s.removed);
}

function mount(app, { matchManifest }) {
  app.get('/spares', (req, res) => {
    const items = live();
    const local = readJson(LOCAL_FILE, {});
    const missing = items.filter((s) => !onDisk(local[s.key]) && s.url);
    const fromManifest = new Map();
    if (missing.length) {
      try { matchManifest(missing.map((s) => s.url)).forEach((r) => fromManifest.set(r.url, r)); } catch (e) { /* no manifest yet */ }
    }
    res.json({
      ok: true,
      items: items.map((s) => ({ ...s, _download: onDisk(local[s.key]) || onDisk(fromManifest.get(s.url)) || null })),
    });
  });

  // the whole list as the page has it now, in its order
  app.post('/spares', (req, res) => {
    const incoming = Array.isArray(req.body && req.body.items) ? req.body.items.filter((s) => s && s.key) : [];
    const before = readJson(SPARES_FILE, { items: [] }).items || [];
    const byKey = new Map(before.map((s) => [s.key, s]));
    const now = Date.now();
    const local = readJson(LOCAL_FILE, {});
    const keep = new Set();
    const items = incoming.map((s) => {
      keep.add(s.key);
      if (s._download) local[s.key] = s._download;
      const next = strip(s);
      const had = byKey.get(s.key);
      return had && !had.removed && same(had, next) ? had : { ...next, updated: now };
    });
    // taken out since: a marker, so a Sync doesn't bring them back from the other computer
    for (const s of before) {
      if (keep.has(s.key)) continue;
      items.push(s.removed ? s : { key: s.key, removed: true, updated: now });
      if (!s.removed) delete local[s.key];
    }
    writeJson(SPARES_FILE, { items });
    writeJson(LOCAL_FILE, local);
    res.json({ ok: true, count: incoming.length });
  });
}

// Sync: per track, the newer `updated` wins (a removal too). The order is GitHub's, with what
// only this computer has on top (newest first, as kept) — it was this computer's order, and two
// computers with the same spares in another order swapped them on every Sync (2026-12-08).
function mergeSpares(local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  const l = new Map((local.items || []).map((s) => [s.key, s]));
  const r = new Set((remote.items || []).map((s) => s.key));
  const newer = (s) => { const o = l.get(s.key); return o && (o.updated || 0) > (s.updated || 0) ? o : s; }; // a tie: GitHub's
  const out = [...(local.items || []).filter((s) => !r.has(s.key)), ...(remote.items || []).map(newer)];
  return { ...local, ...remote, items: out };
}

module.exports = { mount, mergeSpares, SPARES_FILE };
