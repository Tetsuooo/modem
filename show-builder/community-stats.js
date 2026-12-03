// "Community lists" tab → "Statistics" (Matej 2026-12-03: "statistics for all the labels…
// when they were featured, how many times (in these lists)").
//
// Read from the site's archive (src/assets/modem-archive.json) every time it's asked for:
// - the lists: best-of-2017, best-labels-of-2018…2024, modem-community-lists-2025… — who
//   made a list which year (the post's headings), and every pick in them with its "(Label)";
// - modem's own "best releases of" posts — the "(Label)" of every release;
// - the shows — the label tags of the shows and their tracks (all years);
// plus data/community.json for years whose post isn't in the archive yet (formatted /
// published people's picks), and data/community-past.json for the names and Bandcamp pages.
//
// One row per label / friend, matched by name ("Daddypower Records" = "Daddypower").
const fs = require('fs');
const path = require('path');
const { norm } = require('./community-activity');

const ARCHIVE = path.join(__dirname, '..', 'src', 'assets', 'modem-archive.json');
const LISTS = path.join(__dirname, 'data', 'community.json');
const PAST = path.join(__dirname, 'data', 'community-past.json');
const SHOWS = path.join(__dirname, 'data', 'community-shows.json');
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const core = (s) => norm(s).replace(/(records|recordings|music|editions|edition|tapes|label|intl|international|sounds?|ltd)$/g, '') || norm(s);
const NOT_A_LABEL = /^(selfreleased|selfrelease|self|independent|none|unknown|va|various|variousartists|film|documentary|book|game|videogame|tv|series|youtube|spotify|instagram|exhibition|live|nolabel|na|tba|forthcoming|unreleased|bandcamp|soundcloud)$/;
const LIST_POST = /^(best-of-\d{4}|best-labels-of-\d{4}|modem-community-lists-\d{4})/;
const RELEASES_POST = /^best-releases-of-\d{4}/;

const decode = (s) => {
  let t = String(s || '');
  for (let i = 0; i < 6 && /&amp;/.test(t); i++) t = t.replace(/&amp;/g, '&');
  return t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'");
};
// the text lines of a piece of post HTML (one per paragraph / line break)
const linesOf = (html) => decode(String(html || '').replace(/<\/p>|<br\s*\/?>|<\/div>|<\/li>/gi, '\n').replace(/<[^>]+>/g, ''))
  .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
// "Artist - Title (Label)" → { text, label } — the last parenthesis at the line's end
function pickOf(line) {
  if (/href=|<a |^https?:/i.test(line)) return null;
  line = line.replace(/\s*\[[^\]]*\]\s*$/, '').replace(/[\s.;,]+$/, ''); // "(Moon Glyph) [by Kensho]"
  const m = line.match(/^(.*\S)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$/);
  if (!m) return null;
  let label = m[2].trim();
  const from = label.match(/^(?:from|form)\s.*\/\s*([^/]+)$/i); // "(from fake meat / Orange Milk Records)"
  if (from) label = from[1].trim();
  return { text: m[1].trim(), label };
}
// "TAR / MM / UOH", "Hausu Mountain & Orange Milk" → each of them too
const labelParts = (label) => {
  const parts = label.split(/\s+\/\s+|\s+&\s+|\s*,\s*|\s+x\s+|\s+and\s+/i).map((s) => s.trim()).filter(Boolean);
  return parts.length > 1 ? parts : [];
};

function compute() {
  const A = readJson(ARCHIVE, { records: [], tracks: [] });
  const all = readJson(LISTS, {});
  const past = readJson(PAST, { rows: [] });
  const fromShows = readJson(SHOWS, { rows: [] });

  // ---- one entry per label/friend; names from the past lists / invites / shows win
  const E = new Map();
  const alias = new Map(); // norm / core → entry key
  const known = (name) => alias.get(norm(name)) || alias.get(core(name));
  const entry = (name, kind) => {
    let k = known(name);
    if (!k) {
      k = core(name);
      if (!k) return null;
      alias.set(norm(name), k); alias.set(core(name), k);
    }
    if (!E.has(k)) E.set(k, { key: k, name, kind: kind || 'label', spellings: new Map(), lists: {}, picked: [], self: [], modem: [], shows: new Set(), firstShow: null, lastShow: null, bandcamp: '', soundcloud: '', status: '', invites: {} });
    const e = E.get(k);
    e.spellings.set(name, (e.spellings.get(name) || 0) + 1);
    return e;
  };
  const canon = (name, extra) => { const e = entry(name, extra && extra.kind); if (!e) return null; e.canon = true; e.name = name; Object.assign(e, Object.fromEntries(Object.entries(extra || {}).filter(([, v]) => v))); return e; };
  for (const r of past.rows) canon(r.name, { kind: r.kind, bandcamp: r.bandcamp, soundcloud: r.soundcloud, status: r.status });
  for (const r of fromShows.rows || []) if (!known(r.name)) canon(r.name, { kind: r.kind, bandcamp: r.bandcamp, soundcloud: r.soundcloud, status: r.status });
  for (const [y, v] of Object.entries(all)) {
    if (!/^\d{4}$/.test(y)) continue;
    for (const p of v.people || []) {
      if (p.deleted) continue;
      const e = known(p.name) ? entry(p.name) : canon(p.name, { kind: p.kind, bandcamp: p.bandcamp, soundcloud: p.soundcloud });
      if (e) e.invites[y] = p.status || 'todo';
    }
  }

  // ---- the list posts: who made one, and what they picked
  const years = new Set();
  const lists = []; // { year, slug, url, title, makers }
  const addPick = (maker, year, p, url) => {
    // "TAR / MM / UOH": the parts we know each count, else the whole; "self-released / X" = X
    const parts = labelParts(p.label).filter((x) => !NOT_A_LABEL.test(norm(x)));
    const labs = known(p.label) ? [p.label] : parts.some((x) => known(x)) ? parts.filter((x) => known(x))
      : labelParts(p.label).length && parts.length === 1 ? parts : [p.label];
    for (const lab of labs) {
      if (NOT_A_LABEL.test(norm(lab)) || norm(lab).length < 2) continue;
      const e = entry(lab);
      if (!e) continue;
      (maker && maker.key === e.key ? e.self : e.picked).push({ year, by: maker ? maker.name : '', text: p.text, url: url || '' });
    }
  };
  for (const r of A.records.filter((x) => x.type === 'list' && LIST_POST.test(x.slug))) {
    const year = Number((r.slug.match(/(\d{4})/) || [])[1]);
    years.add(year);
    const parts = String(r.bodyHtml || '').split(/(?=<p[^>]*data-seg=)/);
    const makers = [];
    for (const part of parts) {
      const m = part.match(/data-seg="(\d+)"/);
      if (!m) continue;
      const head = (r.segments || [])[Number(m[1])] || '';
      // "Awe IX (Quantum Natives)": the one in brackets when that's who we know
      const inner = (head.match(/\((.*?)\)/) || [])[1];
      const bare = head.replace(/\(.*?\)/g, '').replace(/[\/\s]+$/, '').trim();
      const name = inner && known(inner) && !known(bare) ? inner : bare;
      const maker = entry(name);
      if (!maker) continue;
      maker.lists[year] = { slug: r.slug, url: r.url, as: head.trim() };
      makers.push(maker.name);
      // the picks: every line after the heading; links kept by position
      const body = part.replace(/^[\s\S]*?<\/p>/, '');
      const paras = body.split(/<\/p>/i);
      for (const para of paras) {
        const href = (para.match(/href="([^"]+)"/) || [])[1];
        for (const line of linesOf(para)) { const p = pickOf(line); if (p) addPick(maker, year, p, href); }
      }
    }
    lists.push({ year, slug: r.slug, url: r.url, title: decode(r.title), makers: makers.length });
  }
  // ---- years not in the archive yet: the tab's own formatted / published lists
  const { parsePick } = require('./community');
  for (const [y, v] of Object.entries(all)) {
    const year = Number(y);
    if (!/^\d{4}$/.test(y) || years.has(year) || v.record) continue;
    const done = (v.people || []).filter((p) => !p.deleted && ['formatted', 'published'].includes(p.status) && String(p.picks || '').trim());
    if (!done.length) continue;
    years.add(year);
    for (const p of done) {
      const maker = entry(p.name);
      maker.lists[year] = { draft: true };
      for (const line of String(p.picks).split(/\r?\n/)) { const k = parsePick(line); if (k && k.label) addPick(maker, year, k, k.url); }
    }
    lists.push({ year, slug: '', url: '', title: `${year} (not on the site yet — from this tab)`, makers: done.length, draft: true });
  }

  // ---- modem's own "best releases of"
  const modemYears = [];
  for (const r of A.records.filter((x) => x.type === 'list' && RELEASES_POST.test(x.slug))) {
    const year = Number((r.slug.match(/(\d{4})/) || [])[1]);
    modemYears.push(year);
    for (const line of linesOf(r.bodyHtml)) {
      const p = pickOf(line);
      if (!p || NOT_A_LABEL.test(norm(p.label))) continue;
      const e = entry(p.label);
      if (e) e.modem.push({ year, text: p.text });
    }
  }

  // ---- the shows (all years): label tags of the shows and of their tracks
  const showNo = new Map(A.records.filter((r) => r.type === 'show').map((r) => [r.slug, { n: r.number, date: r.date }]));
  const played = (name, slug) => {
    const s = showNo.get(slug);
    if (!s || !name || NOT_A_LABEL.test(norm(name))) return;
    const k = known(name);
    if (!k) return; // only labels that are on a list / invited / picked somewhere — not every tag
    const e = E.get(k);
    e.shows.add(s.n);
  };
  for (const r of A.records.filter((x) => x.type === 'show')) (r.labels || []).forEach((l) => played(l.name, r.slug));
  for (const t of A.tracks || []) for (const s of t.shows || []) (s.labels || []).forEach((l) => played(typeof l === 'string' ? l : l.name, s.slug));

  // ---- rows
  const rows = [];
  for (const e of E.values()) {
    const listYears = Object.keys(e.lists).map(Number).sort();
    const pickedBy = new Set(e.picked.map((p) => p.by));
    if (!listYears.length && !e.picked.length && !Object.keys(e.invites).length) continue; // only modem's own picks / nothing: not in these lists
    const shows = [...e.shows].sort((a, b) => a - b);
    const spelled = e.canon ? e.name : [...e.spellings.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const pickYears = {};
    e.picked.forEach((p) => { pickYears[p.year] = (pickYears[p.year] || 0) + 1; });
    rows.push({
      key: e.key, name: spelled, kind: e.kind, status: e.status || '', bandcamp: e.bandcamp || '', soundcloud: e.soundcloud || '',
      lists: e.lists, listYears, listCount: listYears.length, first: listYears[0] || null, last: listYears[listYears.length - 1] || null,
      picked: e.picked.sort((a, b) => b.year - a.year || a.by.localeCompare(b.by)), pickedCount: e.picked.length, pickedBy: pickedBy.size, pickYears,
      self: e.self.length, modem: e.modem.sort((a, b) => b.year - a.year), modemCount: e.modem.length,
      shows: shows.length, firstShow: shows[0] || null, lastShow: shows[shows.length - 1] || null,
      invites: e.invites,
    });
  }
  return {
    ok: true, years: [...years].sort(), lists: lists.sort((a, b) => a.year - b.year), modemYears: modemYears.sort(),
    archiveAt: A.generatedAt || '', rows,
  };
}

module.exports = { compute };

if (require.main === module) {
  const s = compute();
  console.log('years', s.years.join(' '), '| lists', s.lists.map((l) => `${l.year}:${l.makers}`).join(' '), '| rows', s.rows.length);
  const by = (f) => [...s.rows].sort((a, b) => f(b) - f(a)).slice(0, 15);
  console.log('\nmost lists:'); by((r) => r.listCount).forEach((r) => console.log(' ', r.listCount, r.name, r.listYears.join(' ')));
  console.log('\nmost picked by others:'); by((r) => r.pickedCount).forEach((r) => console.log(' ', r.pickedCount, `(by ${r.pickedBy})`, r.name, JSON.stringify(r.pickYears), 'self', r.self, 'modem', r.modemCount, 'shows', r.shows));
  console.log('\nmakers never picked:', s.rows.filter((r) => r.listCount && !r.pickedCount).length, '| picked, never made a list:', s.rows.filter((r) => !r.listCount && r.pickedCount).length);
}
