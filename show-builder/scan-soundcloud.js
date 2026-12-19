// Scan modemodemodem's SoundCloud reposts feed for anything reposted in the
// last N days. SoundCloud's api-v2 (undocumented, used by their own web app)
// needs a client_id — there's no way to get one "properly" for this use case,
// so it's scraped out of SoundCloud's own JS bundles, same trick every
// third-party SoundCloud tool uses. Cached (it's stable for weeks/months),
// re-derived automatically if a request comes back 401.
const { execFileSync } = require('child_process');
const { UA, cacheGet, cacheSet, cleanName } = require('./lib');

const SC_USER = 'modemodemodem';

function curlStatus(url, extraHeaders) {
  const headers = Object.assign({ 'Accept-Language': 'en-us,en;q=0.9' }, extraHeaders || {});
  const args = ['-sS', '-L', '--compressed', '--max-time', '25', '-A', UA];
  for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`);
  args.push('-w', '\n%{http_code}', url);
  const out = execFileSync('curl', args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  const i = out.lastIndexOf('\n');
  return { body: out.slice(0, i), status: Number(out.slice(i + 1)) };
}

function deriveClientId() {
  const home = execFileSync('curl', ['-sS', '-L', '--compressed', '--max-time', '25', '-A', UA, 'https://soundcloud.com'], { encoding: 'utf8', maxBuffer: 5 * 1024 * 1024 });
  const bundles = [...home.matchAll(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
  for (const url of bundles) {
    let js;
    try {
      js = execFileSync('curl', ['-sS', '--max-time', '20', '-A', UA, url], { encoding: 'utf8', maxBuffer: 5 * 1024 * 1024 });
    } catch (e) {
      continue;
    }
    const m = js.match(/client_id:"([a-zA-Z0-9]{32})"/);
    if (m) return m[1];
  }
  throw new Error('could not find a SoundCloud client_id in any JS bundle — SoundCloud may have changed their bundling');
}

function getClientId(force) {
  if (!force) {
    const cached = cacheGet('sc-client-id');
    if (cached && cached.clientId) return cached.clientId;
  }
  const clientId = deriveClientId();
  cacheSet('sc-client-id', { clientId, derivedAt: new Date().toISOString() });
  return clientId;
}

// GET an api-v2.soundcloud.com URL, transparently re-deriving client_id once
// on a 401 (SoundCloud rotates these periodically).
function apiV2Get(url, clientId) {
  const sep = url.includes('?') ? '&' : '?';
  let { body, status } = curlStatus(url + sep + 'client_id=' + clientId);
  if (status === 401) {
    clientId = getClientId(true);
    ({ body, status } = curlStatus(url + sep + 'client_id=' + clientId));
  }
  if (status >= 400) throw new Error(`SoundCloud api-v2 ${status}: ${url}`);
  return { data: JSON.parse(body), clientId };
}

function resolveUserId(clientId) {
  const { data } = apiV2Get(
    'https://api-v2.soundcloud.com/resolve?url=' + encodeURIComponent('https://soundcloud.com/' + SC_USER),
    clientId
  );
  if (!data || data.kind !== 'user') throw new Error('could not resolve SoundCloud user ' + SC_USER);
  return data.id;
}

// One scan row from a SoundCloud track or playlist object — the repost scan's rows and a pasted
// link's (itemFromUrl()) are built the same way. `date` = when it came in (reposted / pasted).
function scItem(track, isPlaylist, date, repostUser) {
  return {
    source: 'soundcloud',
    key: 'sc:' + track.id,
    title: track.title,
    // SoundCloud now lets an uploading account (e.g. a label, or a
    // curator compiling an OST) tag a track with the REAL performing
    // artist via publisher_metadata.artist, distinct from who actually
    // published it (track.user.username) — prefer that when set, so a
    // various-artists compilation shows its real artists, not just the
    // publisher's name repeated on every track.
    artist: cleanName((track.publisher_metadata && track.publisher_metadata.artist) || (track.user && track.user.username) || repostUser) || 'unknown',
    url: track.permalink_url,
    // Some uploaders restrict embedding to themselves ("embeddable_by":
    // "me" instead of "all") — SoundCloud's oEmbed API then refuses to
    // generate a widget for anyone else, which generate-html.js can't
    // work around. Flagging it here (free — already on the track object)
    // lets the picker avoid it instead of hitting that wall at Generate.
    embeddable: track.embeddable_by === 'all',
    artwork: track.artwork_url || (track.user && track.user.avatar_url) || null,
    date,
    // SoundCloud's own `display_date` is what it actually shows publicly
    // as the upload/publish date — NOT simply release_date||created_at:
    // a track's created_at can predate when it was actually made public
    // (e.g. re-published/rescheduled after being private), in which case
    // display_date jumps forward to the real publish date and created_at
    // stays stuck in the past. Confirmed against live data: a track
    // "published 3 days ago" had created_at over a year old, but
    // display_date matched the real 3-day-old publish date exactly.
    releaseDate: track.display_date || track.release_date || track.created_at || null,
    isPlaylist,
    trackCount: isPlaylist ? (track.track_count || (track.tracks || []).length || null) : null,
    // Free — already on the track/playlist object, no extra request.
    // For a playlist this is its total length, not one track's.
    duration: track.duration ? Math.round(track.duration / 1000) : null,
    // the uploader's own "record label" field, when they filled it in
    label: cleanName(track.label_name) || null,
    labelChecked: true,
  };
}

// Returns candidates shaped like:
// { source:'soundcloud', key, title, artist, url, artwork, date, releaseDate, isPlaylist, trackCount }
// `date` is when it was reposted; `releaseDate` is the track's own SoundCloud
// upload/release date (release_date if the artist set one, else created_at) —
// what the "older than 3 months" age flag in the UI keys off.
function scanReposts(cutoffDate) {
  let clientId = getClientId(false);
  const userId = resolveUserId(clientId);

  const out = [];
  let url = `https://api-v2.soundcloud.com/stream/users/${userId}/reposts?limit=50`;
  let guard = 0;
  while (url && guard < 20) {
    guard++;
    const { data, clientId: cid } = apiV2Get(url, clientId);
    clientId = cid;
    const items = data.collection || [];
    let hitOld = false;
    for (const item of items) {
      const createdAt = new Date(item.created_at);
      if (createdAt < cutoffDate) {
        hitOld = true;
        break;
      }
      const isPlaylist = item.type === 'playlist-repost';
      const track = isPlaylist ? item.playlist : item.track;
      if (!track) continue;
      out.push(scItem(track, isPlaylist, item.created_at, item.user && item.user.username));
    }
    if (hitOld || !items.length) break;
    url = data.next_href || null;
  }
  return out;
}

// A playlist repost's embedded track list is often truncated by SoundCloud
// to a handful of "full" objects plus bare {id,kind:"track"} stubs for the
// rest — re-resolving the playlist directly gives the same split, so stub
// ids are batch-resolved via api-v2's /tracks?ids= (used by SoundCloud's own
// web app for exactly this). Called lazily (only when a playlist row is
// expanded in the UI), not during scanReposts, to keep the scan itself fast.
function resolveTracks(item) {
  let clientId = getClientId(false);
  const { data, clientId: cid } = apiV2Get(
    'https://api-v2.soundcloud.com/resolve?url=' + encodeURIComponent(item.url),
    clientId
  );
  clientId = cid;
  if (!data || data.kind !== 'playlist') throw new Error('not a SoundCloud playlist: ' + item.url);
  const rawTracks = data.tracks || [];
  const stubs = rawTracks.filter((t) => !t.permalink_url);
  let resolvedFull = [];
  if (stubs.length) {
    const ids = stubs.map((t) => t.id).join(',');
    const { data: batch } = apiV2Get('https://api-v2.soundcloud.com/tracks?ids=' + ids, clientId);
    resolvedFull = Array.isArray(batch) ? batch : [];
  }
  const byId = new Map([...rawTracks.filter((t) => t.permalink_url), ...resolvedFull].map((t) => [t.id, t]));
  return rawTracks
    .map((t) => byId.get(t.id))
    .filter(Boolean)
    .map((t) => ({
      id: t.id,
      title: t.title,
      // Real artist (see scanReposts' comment above) over the uploader's
      // username — this is what makes a various-artists SoundCloud
      // compilation (e.g. an OST uploaded under one curator account) show
      // each track's actual artist once expanded.
      artist: cleanName((t.publisher_metadata && t.publisher_metadata.artist) || (t.user && t.user.username)) || null,
      url: t.permalink_url,
      artwork: t.artwork_url || null,
      duration: t.duration ? Math.round(t.duration / 1000) : null,
      embeddable: t.embeddable_by === 'all',
      // The playlist's own releaseDate is just when it was assembled, not
      // when this track was published — each resolved track needs its own.
      // display_date (see scanReposts' comment above) over release_date/
      // created_at: it's what SoundCloud itself shows as the publish date.
      releaseDate: t.display_date || t.release_date || t.created_at || null,
      label: cleanName(t.label_name) || null,
    }));
}

// A track's label as its uploader entered it (SoundCloud's "record label" field), for a
// track picked before the builder read labels (show-builder's /release-label).
function trackLabel(url) {
  const { data } = apiV2Get('https://api-v2.soundcloud.com/resolve?url=' + encodeURIComponent(url), getClientId(false));
  return cleanName(data && data.label_name) || null;
}

// Resolves a single track permalink to a directly-playable progressive
// (plain mp3, not HLS) CDN URL — used for the Scan tab's inline preview
// player so it can use the same plain <audio>-based UI as a downloaded
// track instead of embedding SoundCloud's own widget iframe per preview.
// Two API calls, same shape as everything else here: resolve the permalink
// to a track object (media.transcodings[]), then GET the chosen
// transcoding's own url (itself just a pointer, not the audio) to get the
// real signed stream url. Returns { url: null, duration } if only HLS is
// available (some tracks/uploaders don't offer a progressive stream) — the
// caller falls back to the iframe widget in that case. `duration` (seconds,
// from the SAME resolve call, no extra request) is returned regardless of
// whether a playable url was found — also used to backfill an old "Your
// show" entry's missing length (see backfillItemDuration() in index.html),
// picked selected before this field existed.
function resolveStreamUrl(url) {
  let clientId = getClientId(false);
  let { data, clientId: cid } = apiV2Get('https://api-v2.soundcloud.com/resolve?url=' + encodeURIComponent(url), clientId);
  clientId = cid;
  if (!data || data.kind !== 'track') throw new Error('not a SoundCloud track: ' + url);
  const duration = data.duration ? Math.round(data.duration / 1000) : null;
  const transcodings = (data.media && data.media.transcodings) || [];
  const progressive = transcodings.find((t) => t.format && t.format.protocol === 'progressive');
  if (progressive) {
    const { data: streamData } = apiV2Get(progressive.url, clientId);
    if (streamData && streamData.url) return { url: streamData.url, duration };
  }
  // By October 2026 SoundCloud had dropped the plain MP3 ("progressive") stream
  // from every track: only HLS is left, an .m3u8 playlist of short AAC pieces
  // (aac_160k, aac_96k; "abr_sq" answers 404). The page plays it through hls.js
  // (public/vendor) — the playlist and pieces are served with CORS *. Encrypted
  // variants (protocol "ctr-encrypted-hls" etc.) are skipped: hls.js can't play them.
  const hls = transcodings
    .filter((t) => t.format && t.format.protocol === 'hls')
    .sort((a, b) => hlsRank(a) - hlsRank(b));
  for (const t of hls) {
    try {
      const { data: streamData } = apiV2Get(t.url, clientId);
      if (streamData && streamData.url) return { url: streamData.url, duration, hls: true };
    } catch (e) { /* try the next one */ }
  }
  return { url: null, duration };
}

// The account's newest public uploads — for "Look for the show on SoundCloud" (Publish),
// when the show isn't at the address the site looks for: shows what IS there (an upload
// with another address, e.g. "modem-250-1", the site can't find by itself).
function latestUploads(n) {
  const clientId = getClientId(false);
  const userId = resolveUserId(clientId);
  const { data } = apiV2Get(`https://api-v2.soundcloud.com/users/${userId}/tracks?limit=${n || 5}`, clientId);
  return (data.collection || []).map((t) => ({ title: t.title, url: t.permalink_url, at: t.display_date || t.created_at || null }));
}

function hlsRank(t) {
  const order = ['aac_160k', 'aac_96k'];
  const i = order.indexOf(t.preset);
  return i < 0 ? order.length : i;
}

// A SoundCloud track / playlist link pasted into the Scan tab ("Add by link", Matej 2026-12-19:
// something older than the scan's 14 days) — the same row a repost of it would give.
function itemFromUrl(url) {
  const clientId = getClientId(false);
  const { data } = apiV2Get('https://api-v2.soundcloud.com/resolve?url=' + encodeURIComponent(url), clientId);
  if (!data || (data.kind !== 'track' && data.kind !== 'playlist')) throw new Error('that link is not a SoundCloud track or playlist');
  return scItem(data, data.kind === 'playlist', new Date().toISOString(), null);
}

module.exports = { itemFromUrl, scanReposts, getClientId, resolveTracks, resolveStreamUrl, apiV2Get, trackLabel, latestUploads };
