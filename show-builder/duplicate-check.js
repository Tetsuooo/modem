// Flags scan-result tracks/albums that already appeared in a previous modem
// show, by matching against the flat track index scripts/build-track-index.js
// writes into src/assets/modem-archive.json's `tracks` field (same file/shape
// the live site's search uses) — no separate index to maintain.
//
// Key spaces must match build-track-index.js's keyOf() exactly:
//   soundcloud: 'sc:' + <numeric track id>
//   bandcamp:   'bc:' + (albumId||'-') + ':' + (trackId||'-')
// scan-soundcloud.js's item.key is already 'sc:'+id, so it's used directly.
// scan-bandcamp.js's item.key is 'bc:'+tralbum_id (single id, ambiguous
// whether that's an album or track id) — NOT the same shape, so bandcamp
// matches are built from item.albumId/trackId instead, never item.key.
const fs = require('fs');
const path = require('path');

const ARCHIVE_FILE = path.join(__dirname, '..', 'src', 'assets', 'modem-archive.json');

let cache = null; // { mtimeMs, scByTrack, bcByKey, bcByAlbum, byTitle, byAlbum }

// ---- By name, across SoundCloud / Bandcamp (Matej, 2026-12-19: "if i featured a track from
// soundcloud it should flag if i feature it again from bandcamp"). The ids above only match
// within one service, so a track is also looked up by its title + artist, whatever it came from.
// Names are folded hard (case, accents, punctuation, "(premiere)" / "[free download]" / "feat."
// tails) and the artist may sit inside the other's (a SoundCloud title is often "Artist - Title",
// and "食品まつり a.k.a. foodman" is the same person as "Foodman").
const TAIL_WORDS = /\b(premiere|free\s*d(?:own)?l(?:oa)?d?|out\s*now|official|video|original\s*mix|clip|preview|snippet|teaser|excerpt|radio\s*edit)\b/i;
function foldName(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
}
function cleanTitle(s) {
  let t = String(s || '');
  t = t.replace(/[([{【]([^)\]}】]*)[)\]}】]/g, (m, inner) => (TAIL_WORDS.test(inner) || /^\s*(feat|ft)\.?\s/i.test(inner) ? ' ' : m));
  t = t.replace(/^\s*(premiere|free\s*download)\s*[:|-]\s*/i, '');
  t = t.replace(/\s(feat|ft)\.?\s.*$/i, '');
  return t;
}
// every (artist, title) a name could mean: as given, and split at " - " / " – " ("Artist - Title")
function namePairs(artist, title) {
  const out = [];
  const add = (a, ti) => { const fa = foldName(a), ft = foldName(cleanTitle(ti)); if (ft) out.push({ a: fa, t: ft }); };
  add(artist, title);
  const m = /^(.+?)\s+[-–—]\s+(.+)$/.exec(String(title || ''));
  if (m) add(m[1], m[2]);
  return out;
}
// one artist name is the other, or holds it (3+ characters, so "a" or "dj" never match anything)
function sameArtist(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= 3 && long.includes(short);
}
function addTo(map, key, rec) { if (!key) return; if (!map.has(key)) map.set(key, []); map.get(key).push(rec); }

function showNumbers(entries) {
  const nums = new Set();
  for (const t of entries) for (const s of t.shows || []) if (s.number != null) nums.add(s.number);
  return [...nums].sort((a, b) => a - b);
}

function loadIndex() {
  let mtimeMs;
  try {
    mtimeMs = fs.statSync(ARCHIVE_FILE).mtimeMs;
  } catch (e) {
    return null; // archive not built yet — best-effort, just skip flagging
  }
  if (cache && cache.mtimeMs === mtimeMs) return cache;

  const data = JSON.parse(fs.readFileSync(ARCHIVE_FILE, 'utf8'));
  const scByTrack = new Map();
  const bcByKey = new Map();
  const bcByAlbum = new Map();
  const byTitle = new Map(); // folded title -> [{ a: folded artists, entry }]
  const byAlbum = new Map(); // folded release name -> [{ a, entry }]
  for (const t of data.tracks || []) {
    const artists = [t.artist, ...(t.shows || []).map((sh) => sh.segLabel)].map(foldName).filter(Boolean);
    for (const pr of namePairs(t.artist, t.title)) addTo(byTitle, pr.t, { a: [...new Set([pr.a, ...artists])], entry: t });
    if (t.album) addTo(byAlbum, foldName(cleanTitle(t.album)), { a: artists, entry: t });
    if (t.kind === 'soundcloud') {
      const id = String(t.key || '').replace(/^sc:/, '');
      if (id) scByTrack.set(id, t);
    } else if (t.kind === 'bandcamp') {
      bcByKey.set(t.key, t);
      const m = /^bc:([^:]+):/.exec(t.key || '');
      const albumId = m && m[1] !== '-' ? m[1] : null;
      if (albumId) {
        if (!bcByAlbum.has(albumId)) bcByAlbum.set(albumId, []);
        bcByAlbum.get(albumId).push(t);
      }
    }
  }
  cache = { mtimeMs, scByTrack, bcByKey, bcByAlbum, byTitle, byAlbum };
  return cache;
}

// The same music by name, from any service. item.isRelease: it's a whole album/playlist, so
// its title is a release name (matched against the releases tracks were played off).
function byName(idx, item) {
  const hits = [];
  const kindOf = (e) => e.kind;
  if (item.isRelease) {
    for (const pr of namePairs(item.artist, item.title)) {
      for (const r of idx.byAlbum.get(pr.t) || []) if (r.a.some((a) => sameArtist(a, pr.a))) hits.push(r.entry);
    }
    return hits.length ? { matchType: 'album', shows: showNumbers(hits), by: 'name', from: [...new Set(hits.map(kindOf))] } : null;
  }
  for (const pr of namePairs(item.artist, item.title)) {
    for (const r of idx.byTitle.get(pr.t) || []) if (r.a.some((a) => sameArtist(a, pr.a))) hits.push(r.entry);
  }
  return hits.length ? { matchType: 'track', shows: showNumbers([...new Set(hits)]), by: 'name', from: [...new Set(hits.map(kindOf))] } : null;
}

// item: { source, key?, albumId?, trackId?, title?, artist?, isRelease? } — either a
// show-builder scan result or a resolved sub-track. Returns null (no match) or
// { matchType: 'track'|'album', shows: [showNumber, ...], by?: 'name', from?: [kinds] }.
// The service's own ids are checked first; then the name, across services.
function checkDuplicate(item) {
  const idx = loadIndex();
  if (!idx) return null;
  const byId = checkById(idx, item);
  if (byId && byId.matchType === 'track') return byId;
  const named = item.title ? byName(idx, item) : null;
  return named || byId;
}

function checkById(idx, item) {
  if (item.source === 'soundcloud') {
    const id = String(item.key || '').replace(/^sc:/, '');
    if (!id) return null;
    const entry = idx.scByTrack.get(id);
    return entry ? { matchType: 'track', shows: showNumbers([entry]) } : null;
  }

  // Scan results carry these as numbers (straight off Bandcamp's JSON), but
  // bcByAlbum is keyed by the string parsed out of the index key — a numeric
  // albumId silently never matched, so album-level flags never fired.
  const albumId = item.albumId ? String(item.albumId) : null;
  const trackId = item.trackId ? String(item.trackId) : null;
  if (!albumId && !trackId) return null;

  const exact = idx.bcByKey.get('bc:' + (albumId || '-') + ':' + (trackId || '-'));
  if (exact) return { matchType: 'track', shows: showNumbers([exact]) };

  // No exact track match, but a DIFFERENT track off the same release was
  // featured before — still worth flagging per "tracks or albums".
  if (albumId && idx.bcByAlbum.has(albumId)) {
    return { matchType: 'album', shows: showNumbers(idx.bcByAlbum.get(albumId)) };
  }
  return null;
}

module.exports = { checkDuplicate };
