#!/usr/bin/env node
/*
 * add-list-from-builder.js — put the year's "Best releases" list on the site straight from
 * the show builder's Year-end list tab, without waiting for the radioštudent post (the
 * same idea as add-show-from-draft.js for shows).
 *
 *   node scripts/add-list-from-builder.js --year 2026 [--date "27. 12. 2026"] [--cover <picture>]
 *
 * - The body is exactly what the tab's Generate HTML gives (show-builder/year-end.js), read
 *   by the scraper's own parser, so the record has the same shape as every other list.
 * - Artists / labels: from the lines themselves; "A & B" / "A, B" is split only when every
 *   part is an artist the archive (or this list) already has.
 * - Picture: --cover, else src/assets/year_end_list_covers/releases<year>.webp.
 * - A copy as built is kept in src/assets/builder-shows.json, so scrape-modem.js never
 *   replaces it with the radioštudent page, and --reparse can bring it back.
 * Run again after the list changes: the record is rebuilt (its first date is kept).
 *
 * Next: add-list-to-page.js → build-track-index → apply-sc-matches → apply-overrides → webpack.
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { parsePage } = require('./scrape-modem');
const { nameKey } = require('../show-builder/lib');

const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'src', 'assets');
const ARCHIVE_FILE = path.join(ASSETS, 'modem-archive.json');
const BUILDER_FILE = path.join(ASSETS, 'builder-shows.json');
const argv = process.argv.slice(2);
const arg = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const fail = (m) => { console.error('add-list-from-builder: ' + m); process.exit(1); };

// the tab's own Generate HTML route, called directly
function generate(year) {
  const routes = {};
  const app = { get() {}, post(p, ...h) { routes[p] = h[h.length - 1]; } };
  require('../show-builder/year-end').mount(app);
  return new Promise((ok, no) => {
    const res = { status: () => res, json: (j) => (j.ok ? ok(j) : no(new Error(j.error))) };
    routes['/ye/html']({ body: { year } }, res);
  });
}

(async () => {
  const year = Number(arg('--year'));
  if (!year) fail('usage: --year YYYY [--date "D. M. YYYY"] [--cover <picture>]');
  const slug = `best-releases-of-${year}`;
  const archive = JSON.parse(fs.readFileSync(ARCHIVE_FILE, 'utf8'));
  const existing = archive.records.find((r) => r.slug === slug);
  if (existing && existing.origin !== 'show-builder') fail(`${slug} is already on the site, scraped from radioštudent — not replacing it`);

  const list = await generate(year);
  if (list.short) fail(`the list is ${list.short} release(s) short`);

  const known = new Set();
  for (const r of archive.records) for (const a of r.artists || []) known.add(nameKey(a.name));
  const lines = list.text.split('\n').filter(Boolean).map((l) => ({
    artist: l.split(' - ')[0].trim(),
    label: (l.match(/\(([^()]*(?:\([^()]*\))?[^()]*)\)$/) || [])[1],
  }));
  lines.forEach((l) => known.add(nameKey(l.artist)));
  const split = (name) => {
    const parts = name.split(/\s*,\s+|\s+&\s+/).filter(Boolean);
    return parts.length > 1 && parts.every((p) => known.has(nameKey(p))) ? parts : [name];
  };
  const uniq = (names) => [...new Map(names.map((n) => [n.toLowerCase(), n])).values()];
  const artists = uniq(lines.flatMap((l) => split(l.artist)).filter((a) => !/^v\/?a$/i.test(a)));
  const labels = uniq(lines.map((l) => l.label).filter((l) => l && !/^self-released$/i.test(l)));

  const title = `Best releases of ${year}`;
  const page = `<!doctype html><html><head><meta property="og:title" content="${title}"></head><body>` +
    `<div class="field field--name-body field__item">\n${list.html}\n</div></body></html>`;
  const rec = parsePage(slug, page, 'list');
  const tag = (name) => ({ name, url: null, seg: null });
  rec.artists = artists.map(tag);
  rec.labels = labels.map(tag);
  const now = new Date();
  rec.date = arg('--date') || (existing && existing.date) || `${now.getDate()}. ${now.getMonth() + 1}. ${now.getFullYear()}`;
  rec.searchText = [rec.title, rec.date, artists.join(' '), labels.join(' '),
    (rec.bodyHtml || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()].filter(Boolean).join(' \n ');

  const coverSrc = arg('--cover') || path.join(ASSETS, 'year_end_list_covers', `releases${year}.webp`);
  if (!fs.existsSync(coverSrc)) fail(`no picture: ${coverSrc}`);
  const coverDest = path.join(ASSETS, 'modem_covers', slug + '.webp');
  if (/\.webp$/i.test(coverSrc)) fs.copyFileSync(coverSrc, coverDest);
  else await sharp(coverSrc).webp({ quality: 82 }).toFile(coverDest);
  rec.cover = `/assets/modem_covers/${slug}.webp`;
  rec.origin = 'show-builder';

  let builder = {};
  try { builder = JSON.parse(fs.readFileSync(BUILDER_FILE, 'utf8')); } catch (e) { /* first one */ }
  builder[slug] = rec;
  fs.writeFileSync(BUILDER_FILE, JSON.stringify(builder, null, 2));

  const records = archive.records.filter((r) => r.slug !== slug).concat(rec);
  records.sort((a, b) => (a.type !== b.type ? (a.type === 'show' ? -1 : 1) : (b.number || 0) - (a.number || 0) || a.slug.localeCompare(b.slug)));
  archive.records = records;
  archive.generatedAt = now.toISOString();
  archive.counts = { ...archive.counts, total: records.length, lists: records.filter((r) => r.type === 'list').length };
  fs.writeFileSync(ARCHIVE_FILE, JSON.stringify(archive, null, 2));
  console.log(`${slug}: ${list.count} releases, ${rec.embeds.length} players, ${artists.length} artists, ${labels.length} labels, ${rec.date}${existing ? ' (rebuilt)' : ''}`);
})().catch((e) => fail(String((e && e.stack) || e)));
