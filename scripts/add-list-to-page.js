#!/usr/bin/env node
/*
 * add-list-to-page.js — put a year-end list (already posted on radioštudent and scraped
 * into the archive) on the site's year-end lists page (src/year-end-lists.html).
 *
 *   node scripts/add-list-to-page.js --year 2026 --slug modem-community-lists-2026 \
 *        --name "community lists" --cover community2026
 *
 * - The year's column is made if it isn't there (newest year first).
 * - The entry links to the radioštudent post (the page turns that into the site's own
 *   page for the list, as for every other list). Already there = left as it is.
 * - Its hover picture: src/assets/year_end_list_covers/<cover>.webp, made from the
 *   post's cover the scrape mirrored (src/assets/modem_covers/<slug>.webp).
 * Used by the show builder's Community lists tab ("Put it on the site").
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PAGE = path.join(ROOT, 'src', 'year-end-lists.html');
const argv = process.argv.slice(2);
const arg = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const year = Number(arg('--year'));
const slug = arg('--slug');
const name = arg('--name');
const cover = arg('--cover');
if (!year || !slug || !name || !cover || !/^[a-z0-9-]+$/.test(slug) || !/^[a-z0-9_-]+$/.test(cover)) {
  console.error('usage: --year YYYY --slug <radiostudent slug> --name "<link text>" --cover <file name>');
  process.exit(1);
}

// the list must be in the archive (scraped from its radioštudent post first)
const archive = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'assets', 'modem-archive.json'), 'utf8'));
const rec = (archive.records || []).find((r) => r.slug === slug);
if (!rec) {
  console.error(`${slug} isn't in the archive — is the post live on radioštudent at https://radiostudent.si/glasba/modem/${slug} ?`);
  process.exit(1);
}
console.log(`found "${rec.title}" (${(rec.segments || []).length} headings)`);

// the hover picture
const mirrored = path.join(ROOT, 'src', 'assets', 'modem_covers', slug + '.webp');
const coverFile = path.join(ROOT, 'src', 'assets', 'year_end_list_covers', cover + '.webp');
if (!fs.existsSync(coverFile)) {
  if (!fs.existsSync(mirrored)) {
    console.error(`no cover: the post has no picture, or it couldn't be downloaded (${path.relative(ROOT, mirrored)} is missing). Add a picture to the post, then run it again.`);
    process.exit(1);
  }
  fs.copyFileSync(mirrored, coverFile);
  console.log('cover: ' + path.relative(ROOT, coverFile));
}

let html = fs.readFileSync(PAGE, 'utf8');
const href = `https://radiostudent.si/glasba/modem/${slug}`;
if (html.includes(`href="${href}"`)) {
  console.log('already on the page — left as it is');
  process.exit(0);
}
const NL = html.includes('\r\n') ? '\r\n' : '\n'; // keep the file's own line endings
const item = `          <a class="list-item" href="${href}" ${NL}             data-image="assets/year_end_list_covers/${cover}.webp">${name}</a>${NL}`;
const yearRe = new RegExp(`(<div class="year">${year}</div>\\s*<div class="list">\\r?\\n)([\\s\\S]*?)(        </div>\\r?\\n      </div>)`);
if (yearRe.test(html)) {
  html = html.replace(yearRe, (m, head, items, tail) => head + items + item + tail);
  console.log(`added "${name}" to ${year}`);
} else {
  const column = `      <div class="year-column">${NL}        <div class="year">${year}</div>${NL}        <div class="list">${NL}${item}        </div>${NL}      </div>${NL}`;
  const first = html.indexOf('      <div class="year-column">');
  if (first < 0) { console.error('could not find the year columns in year-end-lists.html'); process.exit(1); }
  html = html.slice(0, first) + column + html.slice(first);
  console.log(`made the ${year} column with "${name}"`);
}
fs.writeFileSync(PAGE, html, 'utf8');
