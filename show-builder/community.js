// "Community lists" tab, server half — the yearly community lists (until 2024 "best labels").
//
// data/community.json → [year]:
//   people   [{ id, name, kind ('label' | 'friend'), where (instagram, messenger, …),
//               handle, status, notes, bandcamp, soundcloud, raw (their list as it came),
//               picks (one per line: "Artist - Title (Label) | link"), updated (ms), deleted }]
//   intro    { text, updated }   the post's first line
// Sync merges it person by person (the newer edit of each person wins — sync.js), so the
// two machines can each update different people between syncs.
//
// data/community-past.json: the labels/friends of the past lists and how active they are
// now (community-activity.js, "check again" in the tab). Sync keeps the newer check — and
// merges the labels/friends added there by hand (community-manual.js, POST /cl/past-add).
//
// The output is the HTML for radioštudent in the shape of modem-community-lists-2025:
// a heading line, then per label/friend (A–Z) "Name ////" (the slashes link to their
// SoundCloud or Bandcamp) and their picks, "Artist - Title (Label)" linked.
const fs = require('fs');
const path = require('path');
const jobs = require('./jobs');
const { escapeHtml } = require('./lib');

const FILE = path.join(__dirname, 'data', 'community.json');
const PAST = path.join(__dirname, 'data', 'community-past.json');
// "From the shows": every label of the last two years' shows (community-shows.js)
const SHOWS = path.join(__dirname, 'data', 'community-shows.json');
const activity = require('./community-activity');
const { mergeManual, norm } = require('./community-manual');
const STATUSES = ['todo', 'sent', 'yes', 'received', 'formatted', 'published', 'no', 'noreply'];
// whereNote = a small note next to 'where': their name / account there (Matej 2026-12-02)
const FIELDS = ['name', 'kind', 'where', 'whereNote', 'handle', 'status', 'notes', 'bandcamp', 'soundcloud', 'raw', 'picks'];

function readJson(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } }
function writeAll(all) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const text = JSON.stringify(all, null, 1);
  fs.writeFileSync(FILE + '.tmp', text);
  fs.renameSync(FILE + '.tmp', FILE);
  try { // a copy per day, like the year-end list (not synced, the last 60 days)
    const dir = path.join(__dirname, 'data', '.cache', 'community-backups');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, new Date().toISOString().slice(0, 10) + '.json'), text);
    fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().slice(0, -60).forEach((f) => fs.unlinkSync(path.join(dir, f)));
  } catch (e) { /* a backup never stops a save */ }
}
function writePast(past) {
  fs.writeFileSync(PAST + '.tmp', JSON.stringify(past, null, 1));
  fs.renameSync(PAST + '.tmp', PAST);
}
const DEFAULT_INTRO = (n) => `★ ${n} labels and friends in alphabetical order and ${n} of their best-of lists in no particular order\u00a0★`;
const emptyYear = () => ({ people: [], intro: { text: '', updated: 0 } });

// "Artist - Title (Label) | link" → { text, label, url }; a line without " - " stays plain text
function parsePick(line) {
  let s = line.trim().replace(/^\s*(\d+[.)]|[-*•·])\s+/, '');
  if (!s) return null;
  let url = '';
  const bar = s.lastIndexOf(' | ');
  if (bar >= 0) { url = s.slice(bar + 3).trim(); s = s.slice(0, bar).trim(); } else {
    const m = s.match(/\s(https?:\/\/\S+)$/); if (m) { url = m[1]; s = s.slice(0, m.index).trim(); }
  }
  let label = '';
  const lm = s.match(/\s\(([^()]*)\)$/);
  if (lm) { label = lm[1]; s = s.slice(0, lm.index).trim(); }
  return { text: s, label, url };
}
const picksOf = (p) => String(p.picks || '').split(/\r?\n/).map(parsePick).filter(Boolean);
// the picks with the empty lines between them (one empty line in the post for any run of them,
// none at the start or the end) — Matej 2026-12-04: an empty line between a list's sections
function postLines(p) {
  const out = [];
  let gap = false;
  for (const line of String(p.picks || '').split(/\r?\n/)) {
    const k = parsePick(line);
    if (!k) { gap = out.length > 0; continue; }
    if (gap) out.push(null);
    gap = false;
    out.push(k);
  }
  return out;
}

function postHtml(yearData) {
  const people = (yearData.people || []).filter((p) => !p.deleted && ['formatted', 'published'].includes(p.status) && picksOf(p).length)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  const intro = (yearData.intro && yearData.intro.text) || DEFAULT_INTRO(people.length);
  const out = [`<p><strong>${escapeHtml(intro)}</strong></p>`];
  for (const p of people) {
    // three empty lines between the lists and one under the intro, as in the 2025 post: radioštudent puts no space between
    // paragraphs (modemodemodem.xyz makes its own; its scraper drops these) — Matej 2026-12-28
    out.push(...Array(out.length > 1 ? 3 : 1).fill('<p>&nbsp;</p>'));
    const link = p.soundcloud || p.bandcamp;
    // the linked run is 30 slashes (7, then 14 on 12-09) so the link is easy to spot — Matej 2026-12-18
    const run = '/'.repeat(30);
    out.push(`<p><strong>${escapeHtml(p.name)} ////</strong>${link ? `<a href="${escapeHtml(link)}"><strong>${run}</strong></a>` : `<strong>${run}</strong>`}<strong>////</strong></p>`);
    for (const k of postLines(p)) {
      // an empty line = a line break at the end of the line above it: the site's scraper
      // (scripts/scrape-modem.js cleanBody) drops empty paragraphs, but keeps this
      if (!k) { out[out.length - 1] = out[out.length - 1].replace(/<\/p>$/, '<br>&nbsp;</p>'); continue; }
      const t = escapeHtml(k.text);
      out.push(`<p>${k.url ? `<a href="${escapeHtml(k.url)}">${t}</a>` : t}${k.label ? ` (${escapeHtml(k.label)})` : ''}</p>`);
    }
  }
  return { html: out.join('\n'), count: people.length };
}

// the year's lists as if they were the radioštudent page — what the site's own scraper
// (scripts/scrape-modem.js parsePage) reads: for "View on page" and scripts/add-list-from-builder.js
const readyOf = (yearData) => (yearData.people || []).filter((p) => !p.deleted && ['formatted', 'published'].includes(p.status) && picksOf(p).length);
function postPage(year, yearData) {
  const { html, count } = postHtml(yearData);
  const ready = readyOf(yearData);
  const page = `<!doctype html><html><head><meta property="og:title" content="${escapeHtml(`modem community lists ${year}`)}"></head><body>
<div class="field field--name-body field__item">
${html}
</div>
<div class="field field--name-field-umetniki">
${ready.filter((p) => p.kind === 'friend').map((p) => `<a href="#">${escapeHtml(p.name)}</a>`).join('\n')}
</div>
<div class="field field--name-field-zalozba">
${ready.filter((p) => p.kind !== 'friend').map((p) => `<a href="#">${escapeHtml(p.name)}</a>`).join('\n')}
</div>
</body></html>`;
  return { page, count, ready };
}
const yearLists = (year) => ({ ...emptyYear(), ...(readJson(FILE, {})[year] || {}) });

function mount(app) {
  app.get('/cl/state', (req, res) => {
    const year = Number(req.query.year) || new Date().getFullYear();
    const all = readJson(FILE, {});
    const years = [...new Set([year, ...Object.keys(all).filter((k) => /^\d{4}$/.test(k)).map(Number)])].sort((a, b) => b - a);
    // every other year's invites (where / who / how it went) — shown next to the same name in
    // this year's rows, "Still active?" and "From the shows" (2025 = Matej's index, 2026-12-03)
    const contacts = [];
    for (const [y, v] of Object.entries(all)) {
      if (!/^\d{4}$/.test(y) || Number(y) === year) continue;
      for (const p of (v.people || [])) if (!p.deleted) contacts.push({ year: Number(y), name: p.name, where: p.where || '', whereNote: p.whereNote || '', handle: p.handle || '', status: p.status || 'todo' });
    }
    res.json({ ok: true, year, years, statuses: STATUSES, ...emptyYear(), ...(all[year] || {}), contacts, past: readJson(PAST, { rows: [] }), fromShows: readJson(SHOWS, { rows: [] }) });
  });

  // "From the shows": a label's links set by hand (kept in `fixed`, so every later check
  // uses them) — read at once, so the row shows its numbers straight away.
  // { key, bandcamp, soundcloud, kind: 'label' | 'friend', note } — empty = none
  app.post('/cl/shows-link', async (req, res) => {
    const b = req.body || {};
    const key = b.key;
    const bc = activity.bcBase(b.bandcamp), sc = activity.scBase(b.soundcloud);
    if (!key) return res.status(400).json({ ok: false, error: 'no label' });
    if (String(b.bandcamp || '').trim() && !/^https:\/\/[^/]+\.[a-z]+$/i.test(bc)) return res.status(400).json({ ok: false, error: 'a Bandcamp address like https://name.bandcamp.com' });
    if (String(b.soundcloud || '').trim() && !sc) return res.status(400).json({ ok: false, error: 'a SoundCloud address like https://soundcloud.com/name' });
    const fix = { bandcamp: bc, soundcloud: sc, kind: b.kind === 'friend' ? 'friend' : 'label', note: String(b.note || '').trim(), updated: Date.now() };
    const data0 = readJson(SHOWS, { rows: [], fixed: {} });
    const row = (data0.rows || []).find((r) => r.key === key);
    if (!row) return res.status(404).json({ ok: false, error: 'no such label' });
    await activity.applyFix(row, fix);
    const data = readJson(SHOWS, { rows: [], fixed: {} }); // as it is now (after the lookups)
    const i = (data.rows || []).findIndex((r) => r.key === key);
    if (i >= 0) data.rows[i] = row;
    data.fixed = data.fixed || {};
    if (bc || sc || fix.note || fix.kind !== 'label') data.fixed[key] = fix; else delete data.fixed[key];
    data.fixedAt = Date.now();
    fs.writeFileSync(SHOWS + '.tmp', JSON.stringify(data, null, 1));
    fs.renameSync(SHOWS + '.tmp', SHOWS);
    res.json({ ok: true, row, fix: data.fixed[key] || null });
  });
  app.post('/cl/shows-check', (req, res) => {
    const job = jobs.enqueue('community-shows', [[['show-builder/community-shows.js'], 'labels of the last two years of shows']]);
    res.json({ ok: true, state: job.state });
  });
  app.get('/cl/shows-check-status', (req, res) => res.json(jobs.status('community-shows')));

  // one person changed (or added, or ✕ — deleted: true stays as a marker so Sync
  // doesn't bring them back from the other machine)
  // (`people: [...]` = several at once — the tab sends whatever is waiting in one go)
  app.post('/cl/person', (req, res) => {
    const { year, person, people } = req.body || {};
    const list = Array.isArray(people) ? people : person ? [person] : [];
    if (!Number(year) || !list.length || list.some((x) => !x || !x.id)) return res.status(400).json({ ok: false, error: 'no year / person' });
    const all = readJson(FILE, {});
    const y = { ...emptyYear(), ...(all[year] || {}) };
    const now = Date.now();
    const saved = list.map((person) => {
      let p = y.people.find((x) => x.id === String(person.id));
      if (!p) { p = { id: String(person.id), status: 'todo' }; y.people.push(p); }
      for (const f of FIELDS) if (person[f] !== undefined) p[f] = String(person[f]);
      if (!STATUSES.includes(p.status)) p.status = 'todo';
      if (person.deleted) p.deleted = true; else delete p.deleted;
      p.updated = now;
      return p;
    });
    all[year] = y;
    writeAll(all);
    res.json({ ok: true, people: saved });
  });

  app.post('/cl/intro', (req, res) => {
    const { year, text } = req.body || {};
    if (!Number(year)) return res.status(400).json({ ok: false, error: 'no year' });
    const all = readJson(FILE, {});
    const y = { ...emptyYear(), ...(all[year] || {}) };
    y.intro = { text: String(text || ''), updated: Date.now() };
    all[year] = y;
    writeAll(all);
    res.json({ ok: true });
  });

  // "View on page": the post as it will look on the site, before it's on radioštudent — the
  // same HTML, read by the site's own scraper (scripts/scrape-modem.js parsePage) as if it were
  // the radioštudent page, and shown in the local preview of the built site (site-tools.js)
  app.post('/cl/view', async (req, res) => {
    try {
      const year = Number((req.body || {}).year) || new Date().getFullYear();
      const { page, count, ready } = postPage(year, yearLists(year));
      if (!count) return res.status(400).json({ ok: false, error: 'nobody at "formatted" or "published" yet — nothing to show' });
      // each name's small picture, as the published lists have (list-logos.js) — fetched once
      const logos = require('./list-logos').ensureLogos(ready);
      const slug = `modem-community-lists-${year}-preview`;
      const { parsePage } = require('../scripts/scrape-modem.js');
      const rec = parsePage(slug, page, 'list');
      const d = new Date();
      rec.date = `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
      rec.title = `modem community lists ${year} — preview (not on the site yet)`;
      rec.url = '';
      const base = await require('./site-tools').previewDraftRecord(rec);
      res.json({ ok: true, url: `${base}/${slug}`, count, logos });
    } catch (e) {
      res.status(500).json({ ok: false, error: String(e.message || e) });
    }
  });

  app.get('/cl/html', (req, res) => {
    const year = Number(req.query.year) || new Date().getFullYear();
    const all = readJson(FILE, {});
    res.json({ ok: true, ...postHtml({ ...emptyYear(), ...(all[year] || {}) }) });
  });

  // A label or friend added by hand to "Still active?": its links (Bandcamp / SoundCloud /
  // Instagram, any of them, pasted together) are looked up at once, like a check does.
  app.post('/cl/past-add', async (req, res) => {
    const { name, kind, links } = req.body || {};
    const clean = String(name || '').trim();
    if (!clean) return res.json({ ok: false, error: 'a name first' });
    const key = norm(clean);
    const urls = String(links || '').match(/https?:\/\/\S+/g) || [];
    const row = { name: clean, kind: kind === 'friend' ? 'friend' : 'label', years: [], bandcamp: '', soundcloud: '', instagram: '', note: '', manual: true };
    for (const u of urls) {
      let url; try { url = new URL(u.replace(/[),.]+$/, '')); } catch (e) { continue; }
      const host = url.hostname.replace(/^www\./, '');
      if (host === 'soundcloud.com' || host === 'm.soundcloud.com') row.soundcloud = `https://soundcloud.com/${url.pathname.split('/')[1] || ''}`;
      else if (host === 'instagram.com') row.instagram = `https://www.instagram.com/${url.pathname.split('/')[1] || ''}/`;
      else row.bandcamp = url.origin; // a bandcamp.com page or the label's own domain on Bandcamp
    }
    const before = readJson(PAST, { rows: [] });
    const there = (before.rows || []).find((r) => norm(r.name) === key);
    if (there && !there.manual) return res.json({ ok: false, error: `${there.name} is already in the table (from the ${there.years.join(', ')} list${there.years.length > 1 ? 's' : ''})` });
    if (row.bandcamp) {
      try {
        row.bc = await activity.bandcampFacts(row.bandcamp);
        if (!row.instagram) row.instagram = (row.bc.links || []).find((u) => /instagram\.com/.test(u)) || '';
      } catch (e) { row.note = 'Bandcamp: ' + String(e.message || e); }
    }
    if (row.soundcloud) {
      try { row.sc = activity.soundcloudFacts(row.soundcloud); } catch (e) { row.note = [row.note, 'SoundCloud: ' + String(e.message || e)].filter(Boolean).join('; '); }
    }
    row.status = activity.verdict(row);
    // into the file as it is now (a check may have finished while Bandcamp was asked)
    const past = readJson(PAST, { rows: [] });
    past.rows = (past.rows || []).filter((r) => norm(r.name) !== key || !r.manual);
    past.rows.push(row);
    past.manual = { ...(past.manual || {}), [key]: { name: clean, kind: row.kind, bandcamp: row.bandcamp, soundcloud: row.soundcloud, updated: Date.now() } };
    writePast(mergeManual(past, null));
    res.json({ ok: true, row });
  });
  // …and taken out again (only ones added by hand)
  app.post('/cl/past-remove', (req, res) => {
    const key = norm((req.body || {}).name);
    const past = readJson(PAST, { rows: [] });
    const row = (past.rows || []).find((r) => norm(r.name) === key);
    if (!row || !row.manual) return res.json({ ok: false, error: 'only labels/friends added by hand can be taken out' });
    past.manual = { ...(past.manual || {}), [key]: { name: row.name, deleted: true, updated: Date.now() } };
    writePast(mergeManual(past, null));
    res.json({ ok: true });
  });

  app.post('/cl/check', (req, res) => {
    const job = jobs.enqueue('community-activity', [[['show-builder/community-activity.js'], 'checking Bandcamp + SoundCloud']]);
    res.json({ ok: true, state: job.state });
  });
  app.get('/cl/check-status', (req, res) => res.json(jobs.status('community-activity')));
  // "Statistics": every list post in the archive, counted per label / friend (community-stats.js)
  app.get('/cl/stats', (req, res) => {
    try { res.json(require('./community-stats').compute()); } catch (e) { res.status(500).json({ ok: false, error: String(e.message || e) }); }
  });
}

module.exports = { mount, postPage, yearLists, postHtml, parsePick };
