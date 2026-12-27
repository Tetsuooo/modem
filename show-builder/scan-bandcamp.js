// Scan Tetsuooo's Bandcamp wishlist + collection ("library"/purchases) for
// anything added in the last N days. Both are public, unauthenticated — the
// fancollection API just needs a fan_id, read once off the wishlist page's
// #pagedata blob (the same JSON blob that hydrates Bandcamp's own React UI).
const { curlGet, curlPostJson, cacheGet, cacheSet, cleanName } = require('./lib');

const BC_USER = 'Tetsuooo';

function decodeEntities(s) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&amp;/g, '&');
}

function getFanId(force) {
  if (!force) {
    const cached = cacheGet('bc-fan-id');
    if (cached && cached.fanId) return cached.fanId;
  }
  const html = curlGet(`https://bandcamp.com/${BC_USER}/wishlist`);
  const m = html.match(/id="pagedata" data-blob="([^"]*)"/);
  if (!m) throw new Error('could not find #pagedata on the Bandcamp wishlist page — layout may have changed');
  const data = JSON.parse(decodeEntities(m[1]));
  const fanId = data.fan_data && data.fan_data.fan_id;
  if (!fanId) throw new Error('no fan_id in Bandcamp pagedata blob');
  cacheSet('bc-fan-id', { fanId, resolvedAt: new Date().toISOString() });
  return fanId;
}

// When it came into the list. The library is in BUYING order, and an item's `added` there is when
// it was first wishlisted — something wishlisted on 3 Dec and bought on 9 Dec said "3 Dec", fell
// before the 14 days, and stopped the whole library scan right at the top (Matej, 2026-12-19:
// "the recent scan missed a new addition to the bandcamp library"). So the library goes by
// `purchased`; the wishlist by `added`, as before.
function whenOf(item, sourceLabel) {
  const d = sourceLabel === 'bandcamp-library' ? (item.purchased || item.updated || item.added) : item.added;
  return d || item.added;
}

function mapItem(item, sourceLabel) {
  const isAlbum = item.tralbum_type === 'a';
  return {
    source: sourceLabel,
    key: 'bc:' + item.tralbum_id,
    title: item.item_title,
    artist: cleanName(item.band_name), // some come with invisible direction marks

    url: item.item_url,
    artwork: item.item_art_url || null,
    date: whenOf(item, sourceLabel),
    albumId: isAlbum ? item.tralbum_id : null,
    trackId: isAlbum ? item.featured_track || null : item.tralbum_id,
    // Bandcamp's own label field — only some releases fill it (e.g. "Drag City Records");
    // the rest are found on the release page (labelFromPage(), in checkReleaseStatus())
    label: cleanName(item.label) || null,
  };
}

function norm(s) {
  return String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

// Bandcamp's own label field on a release page, or null (also the Year-end list's labels)
function labelField(html) {
  const ld = String(html || '').match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/);
  if (!ld) return null;
  try { return recordLabelOf(JSON.parse(ld[1]), 0) || null; } catch (e) { return null; }
}

// The first `recordLabel` name anywhere in the page's structured data (ld+json):
// albumRelease[].recordLabel on an album page, under inAlbum on a track page.
function recordLabelOf(node, depth) {
  if (!node || typeof node !== 'object' || depth > 6) return null;
  if (node.recordLabel && node.recordLabel.name) return cleanName(node.recordLabel.name);
  for (const v of Object.values(node)) {
    const found = recordLabelOf(v, depth + 1);
    if (found) return found;
  }
  return null;
}

// A release's label, read off its own page (Matej, 2026-10-24: "you could be better at
// extracting the label info from bandcamp"):
//   1. Bandcamp's label field, when the release has one (structured data, recordLabel);
//   2. else the name of the page it's on, when that page isn't the artist's own — most
//      label releases sit on the label's page ("Artetetra", "mappa", "katharsis");
//   3. else none (the artist's own page: self-released).
// A page whose name is part of the artist's (or the other way round: "Sun Araw" vs
// "Sun Araw & M. Geddes Gengras") counts as the artist's own. Same idea as the Year-end
// list's accountIsLabel (year-end-releases.js).
function labelFromPage(html, artist) {
  const found = labelField(html);
  if (found) return found;
  const b = html.match(/data-band="([^"]*)"/);
  let page = '';
  try { page = (b && JSON.parse(decodeEntities(b[1])).name) || ''; } catch (e) { page = ''; }
  const p = norm(page), a = norm(artist);
  if (!p || !a || p === a || p.includes(a) || a.includes(p)) return null;
  return cleanName(page);
}

// For a track picked before the builder read labels (show-builder's /release-label).
function releaseLabel(url, artist) {
  const html = curlGet(url);
  const m = html.match(/data-tralbum="([^"]*)"/);
  let td = {};
  try { td = m ? JSON.parse(decodeEntities(m[1])) : {}; } catch (e) { td = {}; }
  return labelFromPage(html, td.artist || artist);
}

// Fetch the release's own page and read its data-tralbum blob (the same one
// Bandcamp's own player UI hydrates from) — gives us both (a) whether it's
// still a pre-order and how many tracks are streamable yet, and (b) for
// albums, the individual track list (id + own page URL) so the UI can offer
// picking specific tracks instead of downloading the whole release.
function checkReleaseStatus(item) {
  let html;
  try {
    html = curlGet(item.url);
  } catch (e) {
    return; // best-effort — leave the item unflagged rather than failing the scan
  }
  const m = html.match(/data-tralbum="([^"]*)"/);
  if (!m) return;
  let td;
  try {
    td = JSON.parse(decodeEntities(m[1]));
  } catch (e) {
    return;
  }
  const trackinfo = td.trackinfo || [];
  // Always capture the release date (not just for pre-orders) — the "older
  // than 3 months" age flag in the UI needs it for every item.
  item.releaseDate = td.album_release_date || (td.current && td.current.release_date) || null;
  if (!item.label) item.label = labelFromPage(html, td.artist || item.artist);
  item.labelChecked = true; // read off the page: the builder needn't look again (see /release-label)
  const preorder = !!(td.is_preorder || td.album_is_preorder);
  if (preorder) {
    item.preorder = true;
    item.tracksPublished = trackinfo.filter((t) => !t.unreleased_track && t.file).length;
    item.tracksTotal = trackinfo.length;
  }
  if (item.albumId) {
    item.tracks = trackinfo
      .filter((t) => !t.unreleased_track && t.file && t.title_link)
      .map((t) => ({
        id: t.track_id,
        title: t.title,
        // a compilation's tracks name their own artists (else the release's, in the page)
        artist: cleanName(t.artist) || null,
        url: new URL(t.title_link, item.url).href,
        duration: t.duration ? Math.round(t.duration) : null,
      }));
  } else {
    // A single-track item's own length — same trackinfo already parsed
    // above for the pre-order check, just reading one more field off it.
    item.duration = trackinfo[0] && trackinfo[0].duration ? Math.round(trackinfo[0].duration) : null;
  }
}

// A pre-order (or an upcoming release wishlisted early) counts from when it actually CAME OUT
// (Matej, 2026-12-19: "if i buy something but it then officially only comes out later.. the later
// date of its release should count for the scan"). Bandcamp's lists have no release date and drop
// is_preorder once it's out, so items bought / wishlisted up to LOOKBACK_DAYS back are looked up on
// their own page — once: the dates are kept in .cache/bc-release-dates.json (a date still in the
// future is looked at again after a day, in case it moved).
const LOOKBACK_DAYS = 180;
const RELEASE_INFO_CACHE = 'bc-releases'; // scanWishlistAndLibrary(): each release page's details
const RELEASE_CACHE = 'bc-release-dates';
function releaseDateOf(item, cache) {
  const key = String(item.tralbum_id);
  const hit = cache[key];
  const fresh = hit && (hit.date ? new Date(hit.date) <= new Date() || Date.now() - hit.at < 864e5 : Date.now() - hit.at < 7 * 864e5);
  if (fresh) return hit.date ? new Date(hit.date) : null;
  let date = null;
  try {
    const html = curlGet(item.item_url);
    const m = html.match(/data-tralbum="([^"]*)"/);
    const td = m ? JSON.parse(decodeEntities(m[1])) : {};
    const d = td.album_release_date || (td.current && td.current.release_date) || null;
    date = d && !isNaN(new Date(d)) ? new Date(d) : null;
  } catch (e) { return null; } // not kept: tried again next time
  cache[key] = { date: date ? date.toISOString() : null, at: Date.now() };
  return date;
}

// endpoint: 'wishlist_items' | 'collection_items'
function fetchItems(endpoint, sourceLabel, fanId, cutoffDate) {
  const out = [];
  const older = []; // came in before the 14 days, but within LOOKBACK_DAYS: maybe released since
  const lookback = new Date(Date.now() - LOOKBACK_DAYS * 864e5);
  let olderThanToken = `${Math.floor(Date.now() / 1000)}:9999999999:a::`;
  let guard = 0;
  while (olderThanToken && guard < 80) {
    guard++;
    // an empty / cut-off answer (Bandcamp slowing a busy client down) is tried again, up to 3 times
    let data = null;
    for (let attempt = 0; attempt < 4 && !data; attempt++) {
      if (attempt) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 4000 * attempt);
      const body = curlPostJson(`https://bandcamp.com/api/fancollection/1/${endpoint}`, {
        fan_id: fanId,
        older_than_token: olderThanToken,
        count: 100, // 100 a call (was 20: 14 calls for the wishlist's half year, now 2-3)
      });
      try { data = JSON.parse(body); } catch (e) { if (attempt === 3) throw new Error(`Bandcamp ${endpoint}: no answer (tried 4 times)`); }
    }
    if (data.error) throw new Error(`Bandcamp ${endpoint}: ${data.error_message}`);
    const items = data.items || [];
    if (!items.length) break;
    let hitOld = false;
    for (const item of items) {
      const added = new Date(whenOf(item, sourceLabel));
      if (added >= cutoffDate) { out.push(mapItem(item, sourceLabel)); continue; }
      if (added < lookback) { hitOld = true; break; }
      older.push(item);
    }
    if (hitOld || !data.more_available) break;
    const last = items[items.length - 1];
    olderThanToken = last.token || null;
  }
  if (older.length) {
    const cache = cacheGet(RELEASE_CACHE) || {};
    const now = new Date();
    for (const item of older) {
      if (item.is_preorder) continue; // not out yet
      const released = releaseDateOf(item, cache);
      if (released && released >= cutoffDate && released <= now) {
        const row = mapItem(item, sourceLabel);
        row.cameInAt = row.date; // bought / wishlisted
        row.date = released.toISOString(); // counts (and sorts) from when it came out
        row.cameOutLater = true;
        out.push(row);
      }
    }
    cacheSet(RELEASE_CACHE, cache);
  }
  return out;
}

// Returns candidates shaped like:
// { source:'bandcamp-wishlist'|'bandcamp-library', key, title, artist, url, artwork, date, albumId, trackId,
//   preorder?, releaseDate?, tracksPublished?, tracksTotal?, tracks?: [{id,title,url,duration}] }
function scanWishlistAndLibrary(cutoffDate) {
  const fanId = getFanId(false);
  const wishlist = fetchItems('wishlist_items', 'bandcamp-wishlist', fanId, cutoffDate);
  const library = fetchItems('collection_items', 'bandcamp-library', fanId, cutoffDate);
  const items = [...wishlist, ...library];
  // Each release's page (tracks, label, release date) is read once and kept for 30 days in
  // .cache/bc-releases.json — a rescan only reads pages it hasn't seen (Matej, 2026-12-19: "does
  // rescanning need to always take that long?"). A pre-order is read every time: its tracks
  // come out one by one.
  const cache = cacheGet(RELEASE_INFO_CACHE) || {};
  const now = Date.now();
  for (const k of Object.keys(cache)) if (now - cache[k].at > 30 * 864e5) delete cache[k];
  for (const item of items) {
    const hit = cache[item.key];
    if (hit && !hit.info.preorder) {
      const { label, ...rest } = hit.info;
      Object.assign(item, rest);
      if (!item.label) item.label = label || null;
      continue;
    }
    checkReleaseStatus(item);
    if (item.labelChecked) {
      const info = {};
      for (const f of ['releaseDate', 'label', 'labelChecked', 'preorder', 'tracksPublished', 'tracksTotal', 'tracks', 'duration']) if (item[f] !== undefined) info[f] = item[f];
      cache[item.key] = { info, at: now };
    }
  }
  cacheSet(RELEASE_INFO_CACHE, cache);
  return items;
}

// Resolves a track's own page to a directly-playable stream URL — same
// data-tralbum blob checkReleaseStatus already reads (trackinfo[].file is
// truthy only when the track is currently streamable), just pulling the
// actual mp3-128 url out instead of only checking presence. Used for the
// Scan tab's inline preview player, so it can use the same plain
// <audio>-based UI as a downloaded track instead of Bandcamp's own widget
// iframe per preview. `trackId` disambiguates on the rare page whose
// trackinfo covers more than this one track; falls back to the first entry.
function resolveStreamUrl(url, trackId) {
  const html = curlGet(url);
  const m = html.match(/data-tralbum="([^"]*)"/);
  if (!m) throw new Error('could not read Bandcamp track data');
  const td = JSON.parse(decodeEntities(m[1]));
  const trackinfo = td.trackinfo || [];
  let t = trackinfo[0];
  if (trackId != null && trackinfo.length > 1) {
    t = trackinfo.find((x) => x.track_id === trackId) || t;
  }
  const duration = t && t.duration ? Math.round(t.duration) : null;
  if (!t || !t.file) return { url: null, duration };
  const fileUrl = t.file['mp3-128'] || Object.values(t.file)[0];
  return { url: fileUrl || null, duration };
}

// Same page-fetch-and-parse as checkReleaseStatus()'s album branch, factored
// out standalone so a "Your show" entry that's a whole album picked before
// track metadata was cached (item.tracks missing entirely) can still be
// backfilled on demand — see /release-tracks in server.js and
// backfillItemDuration() in index.html.
function fetchAlbumTracks(item) {
  const html = curlGet(item.url);
  const m = html.match(/data-tralbum="([^"]*)"/);
  if (!m) return [];
  let td;
  try {
    td = JSON.parse(decodeEntities(m[1]));
  } catch (e) {
    return [];
  }
  const trackinfo = td.trackinfo || [];
  return trackinfo
    .filter((t) => !t.unreleased_track && t.file && t.title_link)
    .map((t) => ({
      id: t.track_id,
      title: t.title,
      url: new URL(t.title_link, item.url).href,
      duration: t.duration ? Math.round(t.duration) : null,
    }));
}

// A Bandcamp album / track link pasted into the Scan tab ("Add by link", Matej 2026-12-19: a
// purchase older than the scan's 14 days) — the row the library scan would give it, then the
// same release-page check (tracks, label, pre-order, release date).
function itemFromUrl(url) {
  const html = curlGet(url);
  const m = html.match(/data-tralbum="([^"]*)"/);
  if (!m) throw new Error('that link is not a Bandcamp album or track page');
  const td = JSON.parse(decodeEntities(m[1]));
  const isAlbum = td.item_type === 'album';
  const og = (prop) => { const x = html.match(new RegExp('<meta property="og:' + prop + '" content="([^"]*)"')); return x ? decodeEntities(x[1]) : null; };
  const first = (td.trackinfo || []).find((t) => t.track_id) || {};
  const item = {
    source: 'bandcamp-library',
    key: 'bc:' + td.id,
    title: (td.current && td.current.title) || og('title') || url,
    artist: cleanName(td.artist),
    url: og('url') || url.split('?')[0],
    artwork: og('image'),
    date: new Date().toISOString(),
    albumId: isAlbum ? td.id : null,
    trackId: isAlbum ? first.track_id || null : td.id,
    label: null,
    byLink: true,
  };
  checkReleaseStatus(item);
  return item;
}

module.exports = { labelField, itemFromUrl, scanWishlistAndLibrary, getFanId, resolveStreamUrl, fetchAlbumTracks, releaseLabel, labelFromPage };
