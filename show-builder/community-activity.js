// "Community lists" tab: who of the labels and friends on past lists is still active.
//
// For every row of data/community-past.json (the labels/friends of the past
// best-labels / community-lists posts) it reads the whole Bandcamp discography (one
// request per page: Bandcamp's own band_details API — every release with its date,
// plus the links the page lists, e.g. Instagram) and the latest SoundCloud uploads,
// and writes the counts back: releases per year, the last one, active / quiet / gone.
//
// Labels/friends whose list was published from the tab (status "published" in
// data/community.json) are added as rows first, so next year's check includes them.
//
// Run by the tab's "check again" (a job, a minute or two): node show-builder/community-activity.js
const fs = require('fs');
const path = require('path');
const scanSoundcloud = require('./scan-soundcloud');
const { mergeManual } = require('./community-manual');

const PAST = path.join(__dirname, 'data', 'community-past.json');
const LISTS = path.join(__dirname, 'data', 'community.json');
const UA = { 'User-Agent': 'Mozilla/5.0' };
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };

// Bandcamp says 429 ("too many requests") after a few hundred quick requests (2026-12-02):
// every request waits a moment after the last one, and a 429 is tried again after 10, 30, 60 s.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastAt = 0;
async function politeFetch(url, opts) {
  for (const wait of [0, 10e3, 30e3, 60e3]) {
    if (wait) { console.log(`  (Bandcamp says slow down — waiting ${wait / 1000} s)`); await sleep(wait); }
    const gap = 600 - (Date.now() - lastAt);
    if (gap > 0) await sleep(gap);
    lastAt = Date.now();
    const r = await fetch(url, opts);
    if (r.status !== 429) return r;
  }
  throw new Error('Bandcamp keeps saying "too many requests" — try again in a while');
}

async function bandcampFacts(url) {
  const u = new URL(url);
  const page = /(^|\.)bandcamp\.com$/.test(u.hostname) ? `https://${u.hostname.split('.')[0]}.bandcamp.com/music` : `${u.origin}/music`; // or the label's own domain
  const r = await politeFetch(page, { headers: UA, redirect: 'follow' });
  if (!r.ok) throw new Error('Bandcamp page ' + r.status);
  const h = await r.text();
  const m = h.match(/data-band="\{&quot;id&quot;:(\d+)/) || h.match(/band_id&quot;:(\d+)/) || h.match(/"band_id":\s*(\d+)/) || h.match(/[?&]band_id=(\d+)/);
  if (!m) throw new Error('no band id on the Bandcamp page');
  const d = await (await politeFetch('https://bandcamp.com/api/mobile/25/band_details', {
    method: 'POST', headers: { ...UA, 'Content-Type': 'application/json' }, body: JSON.stringify({ band_id: Number(m[1]) }),
  })).json();
  const disc = (d.discography || []).map((x) => ({ ...x, at: new Date(x.release_date) })).filter((x) => !isNaN(x.at));
  disc.sort((a, b) => b.at - a.at);
  const perYear = {};
  disc.forEach((x) => { const y = x.at.getUTCFullYear(); perYear[y] = (perYear[y] || 0) + 1; });
  const now = Date.now();
  const past = disc.filter((x) => x.at.getTime() <= now);
  const last = past[0];
  return {
    total: disc.length, albums: disc.filter((x) => x.item_type === 'album').length, perYear,
    last: last ? last.at.toISOString().slice(0, 10) : '',
    lastTitle: last ? `${last.artist_name || last.band_name} – ${last.title}` : '',
    upcoming: disc.filter((x) => x.at.getTime() > now).map((x) => `${x.at.toISOString().slice(0, 10)} ${x.artist_name || x.band_name} – ${x.title}`),
    location: d.location || '',
    links: (d.sites || []).map((s) => s.url),
  };
}

function soundcloudFacts(url) {
  const id = scanSoundcloud.getClientId();
  const u = scanSoundcloud.apiV2Get('https://api-v2.soundcloud.com/resolve?url=' + encodeURIComponent(url), id).data;
  if (!u || u.kind !== 'user') throw new Error('not a SoundCloud profile');
  const t = scanSoundcloud.apiV2Get(`https://api-v2.soundcloud.com/users/${u.id}/tracks?limit=50`, id).data;
  const dates = (t.collection || []).map((x) => x.created_at).filter(Boolean).sort().reverse();
  const perYear = {};
  dates.forEach((d) => { const y = d.slice(0, 4); perYear[y] = (perYear[y] || 0) + 1; });
  return { tracks: u.track_count, followers: u.followers_count, last: (dates[0] || '').slice(0, 10), perYear };
}

// active = something out in the last 12 months (Bandcamp or SoundCloud), quiet = 12-24, gone = older
function verdict(row) {
  const last = [row.bc && row.bc.last, row.sc && row.sc.last].filter(Boolean).sort().pop();
  if (!last) return 'unknown';
  const months = (Date.now() - new Date(last).getTime()) / (30.44 * 86400e3);
  return months <= 12 ? 'active' : months <= 24 ? 'quiet' : 'gone';
}

// "From the shows": what Matej set by hand for a label (✎ in the tab; data/community-shows.json
// → fixed[key]). Was a bare Bandcamp address; since 2026-12-02 also its SoundCloud, whether
// it's a label or a person ("friend": Kazumichi Komatsu = Madegg) and a note of his own.
function fixOf(v) {
  if (!v) return null;
  if (typeof v === 'string') return { bandcamp: v };
  return v;
}
const bcBase = (u) => String(u || '').trim().replace(/\/+$/, '').replace(/^(https?:\/\/[^/]+).*$/, '$1').replace(/^http:/, 'https:').toLowerCase();
const scBase = (u) => { const m = String(u || '').trim().match(/^https?:\/\/(?:www\.|m\.)?soundcloud\.com\/([^/?#]+)/i); return m ? 'https://soundcloud.com/' + m[1].toLowerCase() : ''; };
// a row made to match what was set by hand (its numbers read again)
async function applyFix(row, fix) {
  fix = fixOf(fix) || {};
  if (fix.kind) row.kind = fix.kind;
  row.handNote = fix.note || '';
  row.note = '';
  if ('bandcamp' in fix) {
    row.bandcamp = fix.bandcamp || ''; row.guessed = false; row.bc = null;
    if (row.bandcamp) {
      try {
        row.bc = await bandcampFacts(row.bandcamp);
        row.instagram = (row.bc.links || []).find((u) => /instagram\.com/.test(u)) || row.instagram || '';
      } catch (e) { row.note = 'Bandcamp: ' + String(e.message || e); }
    }
  }
  if ('soundcloud' in fix) {
    row.soundcloud = fix.soundcloud || ''; row.sc = null;
    if (row.soundcloud) {
      try { row.sc = soundcloudFacts(row.soundcloud); } catch (e) { row.note = [row.note, 'SoundCloud: ' + String(e.message || e)].filter(Boolean).join(' · '); }
    }
  }
  if (!row.bandcamp && !row.soundcloud && !row.note && !row.handNote) row.note = 'no Bandcamp — set by hand';
  row.status = verdict(row);
  return row;
}

module.exports = { bandcampFacts, soundcloudFacts, verdict, norm, politeFetch, fixOf, applyFix, bcBase, scBase };
if (require.main === module) (async () => {
  const past = readJson(PAST, { rows: [] });
  // published from the tab → a row for next time
  const lists = readJson(LISTS, {});
  for (const y of Object.keys(lists).filter((k) => /^\d{4}$/.test(k))) {
    for (const p of lists[y].people || []) {
      if (p.deleted || p.status !== 'published' || !p.name) continue;
      let row = past.rows.find((r) => norm(r.name) === norm(p.name));
      if (!row) { row = { name: p.name, kind: p.kind || 'label', years: [], bandcamp: '', soundcloud: '', note: '' }; past.rows.push(row); console.log('new row: ' + p.name); }
      if (!row.years.includes(Number(y))) row.years.push(Number(y));
      if (!row.bandcamp && p.bandcamp) row.bandcamp = p.bandcamp;
      if (!row.soundcloud && p.soundcloud) row.soundcloud = p.soundcloud;
    }
  }
  let i = 0;
  for (const row of past.rows) {
    i++;
    if (row.bandcamp) {
      try { row.bc = await bandcampFacts(row.bandcamp); } catch (e) { row.bc = { error: String(e.message || e) }; }
    }
    if (row.soundcloud) {
      try { row.sc = soundcloudFacts(row.soundcloud); } catch (e) { row.sc = { error: String(e.message || e) }; }
    }
    if (row.bc && row.bc.links && !row.instagram) row.instagram = row.bc.links.find((u) => /instagram\.com/.test(u)) || '';
    row.status = verdict(row);
    console.log(`${i}/${past.rows.length} ${row.name}: ${row.status}`);
  }
  past.checkedAt = Date.now();
  // added / taken out by hand while this ran: kept (community-manual.js)
  const out = mergeManual(past, readJson(PAST, { rows: [] }));
  fs.writeFileSync(PAST + '.tmp', JSON.stringify(out, null, 1));
  fs.renameSync(PAST + '.tmp', PAST);
  console.log('done');
})().catch((e) => { console.error(e); process.exit(1); });
