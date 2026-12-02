// "Community lists" tab → "From the shows": every label tagged in the last two years of
// shows, with the same activity numbers as "Still active?" and whether it was ever on a
// best-labels / community list (and which years) — so labels played a lot but never
// invited stand out (Matej, 2026-12-02: am spritzer, 7 shows, never on a list).
//
// - Labels: the label tags of the shows' tracks + the shows' own label tags
//   (src/assets/modem-archive.json), shows aired in the last two years.
// - Ever on a list: the headings of every list post in the archive (best-of-2017,
//   best-labels-of-*, *community-lists*) and data/community-past.json, matched by name or
//   by the heading's own Bandcamp page.
// - Bandcamp: the page found earlier or set by hand in the tab (`fixed`), else the label
//   page of its tagged albums, else a guess from the name (a guess with one artist and
//   nothing for years, or no releases at all, is thrown away — it's someone else's page).
//
// Writes data/community-shows.json. Run by the tab's "check again" (a job, ~3 min):
//   node show-builder/community-shows.js
const fs = require('fs');
const path = require('path');
const { bandcampFacts, verdict, norm, politeFetch, fixOf, applyFix } = require('./community-activity');

const ARCHIVE = path.join(__dirname, '..', 'src', 'assets', 'modem-archive.json');
const PAST = path.join(__dirname, 'data', 'community-past.json');
const OUT = path.join(__dirname, 'data', 'community-shows.json');
const UA = { 'User-Agent': 'Mozilla/5.0' };
const YEARS_BACK = 2;
const NOT_A_LABEL = /^(selfreleased|selfrelease|self|independent|none|unknown|va|various|variousartists)$/;
// big, established labels — shown, but marked (not who the lists are for)
const BIG = new Set(['warp', 'hyperdub', 'rvngintl', 'rvng', 'emrecords', 'discrepant', 'hausumountain', 'opaltapes', 'westmineralltd', 'kemiallisetystavat', 'drownedbylocals', 'ninjatune', 'xlrecordings', 'smalltownsupersound', 'dekmantel', 'deadoceans', 'subpop', 'mute', 'planetmu', 'pan', 'editionsmego', 'thrilljockey']);
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
// "Daddypower Records" = "Daddypower", "BFF Music" = "BFF"
const core = (s) => norm(s).replace(/(records|recordings|music|editions|edition|tapes|label|intl|international|sounds?|ltd)$/g, '') || norm(s);
const dateOf = (r) => { const m = String(r.date || '').match(/(\d+)\.\s*(\d+)\.\s*(\d{4})/); return m ? new Date(+m[3], m[2] - 1, +m[1]) : null; };
const subOf = (u) => { try { const h = new URL(u).hostname; return /\.bandcamp\.com$/.test(h) ? h.split('.')[0] : null; } catch (e) { return null; } };

async function pageExists(sub) {
  const r = await politeFetch(`https://${sub}.bandcamp.com/music`, { headers: UA, redirect: 'follow' });
  return r.ok && new URL(r.url).hostname.startsWith(sub + '.');
}

(async () => {
  const A = readJson(ARCHIVE, { records: [], tracks: [] });
  const past = readJson(PAST, { rows: [] });
  const prev = readJson(OUT, { rows: [], fixed: {} });
  const fixed = prev.fixed || {}; // name key -> what was set by hand in the tab (✎: Bandcamp, SoundCloud, label/person, note)
  const prevByKey = new Map((prev.rows || []).map((r) => [r.key, r]));

  // ---- who was ever on a list: name keys / Bandcamp subdomains -> years
  const onLists = new Map();
  const mark = (k, y) => { if (!k) return; if (!onLists.has(k)) onLists.set(k, new Set()); onLists.get(k).add(y); };
  for (const r of A.records.filter((x) => x.type === 'list' && /best-labels|community-lists|best-of-/.test(x.slug))) {
    const y = Number((r.slug.match(/(\d{4})/) || [])[1]);
    const parts = String(r.bodyHtml || '').split(/(?=<p[^>]*data-seg=)/);
    for (const p of parts) {
      const m = p.match(/data-seg="(\d+)"/);
      if (!m) continue;
      const name = (r.segments || [])[Number(m[1])] || '';
      const n = norm(name.replace(/\(.*?\)/g, ''));
      [n, core(name), ...((name.match(/\((.*?)\)/) || []).slice(1).map(norm))].forEach((k) => mark(k, y));
      // the heading's own Bandcamp (a link whose subdomain looks like the name)
      for (const u of p.match(/https?:\/\/[a-z0-9-]+\.bandcamp\.com/g) || []) {
        const s = subOf(u); const sn = norm(s);
        if (sn && n && (sn.includes(n) || n.includes(sn) || sn.includes(core(name)))) mark('bc:' + s, y);
      }
    }
  }
  for (const r of past.rows) {
    r.years.forEach((y) => { mark(norm(r.name), y); mark(core(r.name), y); const s = subOf(r.bandcamp); if (s) mark('bc:' + s, y); });
  }
  const pastByKey = new Map();
  past.rows.forEach((r) => { pastByKey.set(norm(r.name), r); pastByKey.set(core(r.name), r); });

  // ---- the labels of the last two years' shows
  const since = new Date(); since.setFullYear(since.getFullYear() - YEARS_BACK);
  const shows = new Map(A.records.filter((r) => r.type === 'show' && dateOf(r) && dateOf(r) >= since).map((r) => [r.slug, r]));
  const L = new Map();
  const add = (name, slug, trackKey, albumUrl) => {
    const k = core(name);
    if (!k || NOT_A_LABEL.test(norm(name))) return;
    if (!L.has(k)) L.set(k, { names: new Map(), shows: new Set(), tracks: new Set(), subs: new Set() });
    const e = L.get(k);
    e.names.set(name, (e.names.get(name) || 0) + 1);
    e.shows.add(shows.get(slug).number);
    if (trackKey) e.tracks.add(trackKey);
    const s = subOf(albumUrl); if (s) e.subs.add(s);
  };
  for (const r of shows.values()) (r.labels || []).forEach((l) => add(l.name, r.slug));
  for (const t of A.tracks || []) for (const s of t.shows || []) if (shows.has(s.slug)) (s.labels || []).forEach((l) => add(typeof l === 'string' ? l : l.name, s.slug, t.key, t.albumUrl || t.link));

  const rows = [];
  let i = 0;
  for (const [k, e] of L) {
    i++;
    const name = [...e.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const pr = pastByKey.get(k) || pastByKey.get(norm(name));
    const row = {
      key: k, name: pr ? pr.name : name, kind: 'label',
      shows: [...e.shows].sort((a, b) => a - b), tracks: e.tracks.size,
      bandcamp: '', instagram: '', note: '', big: BIG.has(norm(name)) || BIG.has(k),
    };
    // its Bandcamp: by hand > the list's page > its albums' label page > found before > a guess
    const looks = [...e.subs].filter((s) => { const c = norm(s); return c.includes(k) || k.includes(c); });
    const old = prevByKey.get(k);
    const fix = fixOf(fixed[k]);
    if (fix) {
      await applyFix(row, fix);
      if (!row.instagram && pr && pr.instagram) row.instagram = pr.instagram;
      const yrs = new Set([...(onLists.get(k) || []), ...(onLists.get(norm(name)) || []), ...(row.bandcamp && subOf(row.bandcamp) ? onLists.get('bc:' + subOf(row.bandcamp)) || [] : [])]);
      row.years = [...yrs].sort();
      rows.push(row);
      console.log(`${i}/${L.size} ${row.name}: ${row.status} (set by hand)${row.years.length ? ' (on lists ' + row.years.join(' ') + ')' : ''}`);
      continue;
    }
    let url = (pr && pr.bandcamp) || (looks[0] ? `https://${looks[0]}.bandcamp.com` : '') || (old && old.bandcamp && !old.guessed ? old.bandcamp : '');
    let guessed = false;
    if (!url) {
      for (const s of [...new Set([norm(name), k, k + 'records'])].filter((s) => s.length > 1)) {
        try { if (await pageExists(s)) { url = `https://${s}.bandcamp.com`; guessed = true; break; } } catch (err) { /* next */ }
      }
    }
    if (url) {
      try {
        const bc = await bandcampFacts(url);
        const months = bc.last ? (Date.now() - new Date(bc.last)) / (30.44 * 864e5) : 999;
        const oneArtist = new Set([bc.lastTitle && bc.lastTitle.split(' – ')[0]]).size <= 1 && bc.total <= 3;
        if (guessed && (bc.total === 0 || (months > 24 && oneArtist))) { url = ''; } else {
          row.bandcamp = url; row.bc = bc; row.guessed = guessed;
          row.instagram = (bc.links || []).find((u) => /instagram\.com/.test(u)) || '';
          if (guessed) row.note = 'Bandcamp page found by its name, not from the tracks — check it is theirs (✎ to change)';
        }
      } catch (err) { row.note = 'Bandcamp: ' + String(err.message || err); }
    }
    if (!row.bandcamp && !row.note) row.note = 'no Bandcamp found (own shop or another domain?) — ✎ to set it';
    if (pr && pr.instagram && !row.instagram) row.instagram = pr.instagram;
    // ever on a list?
    const yrs = new Set([...(onLists.get(k) || []), ...(onLists.get(norm(name)) || []), ...(row.bandcamp ? onLists.get('bc:' + subOf(row.bandcamp)) || [] : [])]);
    row.years = [...yrs].sort();
    row.status = verdict(row);
    rows.push(row);
    console.log(`${i}/${L.size} ${row.name}: ${row.status}${row.years.length ? ' (on lists ' + row.years.join(' ') + ')' : ''}`);
  }
  rows.sort((a, b) => b.shows.length - a.shows.length || b.tracks - a.tracks || a.name.localeCompare(b.name));
  // links set by hand while this ran are kept too
  const nowFixed = readJson(OUT, {}).fixed || {};
  const out = { checkedAt: Date.now(), since: since.toISOString().slice(0, 10), shows: [Math.min(...[...shows.values()].map((r) => r.number)), Math.max(...[...shows.values()].map((r) => r.number))], rows, fixed: { ...fixed, ...nowFixed } };
  fs.writeFileSync(OUT + '.tmp', JSON.stringify(out, null, 1));
  fs.renameSync(OUT + '.tmp', OUT);
  console.log(`done: ${rows.length} labels, ${rows.filter((r) => !r.years.length).length} never on a list`);
})().catch((e) => { console.error(e); process.exit(1); });
