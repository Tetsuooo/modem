// The small picture next to each name's heading on a community-lists page (archive.html's
// injectLabelLogos()), for the names of a list not on the site yet — the same picture
// scripts/build-label-logos.js takes for the published ones: the Bandcamp "about" bio photo
// (the bare page, else /music), else the SoundCloud avatar. Matej 2026-12-04 ("a small image
// for simoncello also, same as we did for the other labels").
//
// Writes src/assets/label_logos/<key>.jpg + src/assets/label-logos.json — the next site build
// copies them into docs/ (webpack: src/assets → assets), the local preview serves them from
// src/ straight away (site-tools.js). A name that already has a picture is left alone.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const LOGOS_DIR = path.join(ROOT, 'src', 'assets', 'label_logos');
const LOGOS_JSON = path.join(ROOT, 'src', 'assets', 'label-logos.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36';

// must match archive.html's hardKeyName() (and build-label-logos.js's) exactly
function hardKeyName(s) {
  return String(s || '').toLowerCase().normalize('NFKD')
    .replace(/[̀-ͯ]/g, '').replace(/[\s._*|~^;:`'"()[\]/\\?<>-]/g, '');
}
// ASCII file names only (see build-label-logos.js's safeFileSlug — a Windows curl encoding bug)
function safeFileSlug(key) {
  const ascii = key.replace(/[^a-z0-9]/gi, '');
  if (ascii) return ascii;
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return 'logo-' + hash.toString(36);
}
const curl = (url) => execFileSync('curl', ['-sS', '-L', '--compressed', '--max-time', '25', '-A', UA, '-H', 'Accept-Language: en;q=0.9', url], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
function bioPhoto(body) {
  const i = body.indexOf('id="bio-container"');
  if (i === -1) return null;
  const tag = body.slice(i, i + 3000).match(/<img\b[^>]*class="band-photo"[^>]*>/);
  const src = tag && tag[0].match(/src="([^"]+)"/);
  return src ? src[1] : null;
}
const bcHandle = (u) => { const m = String(u || '').match(/https?:\/\/([^./"]+)\.bandcamp\.com/i); return m ? m[1].toLowerCase() : null; };
const scHandle = (u) => { const m = String(u || '').match(/https?:\/\/(?:www\.)?soundcloud\.com\/([^/?#"]+)/i); return m ? m[1].toLowerCase() : null; };

function pictureFor(p) {
  const bc = bcHandle(p.bandcamp);
  if (bc) {
    const photo = bioPhoto(curl(`https://${bc}.bandcamp.com`)) || bioPhoto(curl(`https://${bc}.bandcamp.com/music`));
    if (photo) return { url: photo, via: 'bandcamp:' + bc };
  }
  const sc = scHandle(p.soundcloud);
  if (sc) {
    const m = curl(`https://soundcloud.com/${sc}`).match(/<meta property="og:image" content="([^"]+)"/i);
    if (m) return { url: m[1], via: 'soundcloud:' + sc };
  }
  return null;
}

// people: [{ name, bandcamp, soundcloud }] → [{ name, status: 'had' | 'new' | 'none', via }]
function ensureLogos(people) {
  const logos = fs.existsSync(LOGOS_JSON) ? JSON.parse(fs.readFileSync(LOGOS_JSON, 'utf8')) : {};
  const out = [];
  let changed = false;
  for (const p of people) {
    const key = hardKeyName(p.name);
    if (!key) continue;
    if (logos[key] && fs.existsSync(path.join(ROOT, 'src', logos[key]))) { out.push({ name: p.name, status: 'had' }); continue; }
    try {
      const pic = pictureFor(p);
      if (!pic) { out.push({ name: p.name, status: 'none' }); continue; }
      fs.mkdirSync(LOGOS_DIR, { recursive: true });
      const slug = safeFileSlug(key);
      execFileSync('curl', ['-sS', '-L', '--max-time', '25', '-A', UA, '-o', path.join(LOGOS_DIR, slug + '.jpg'), pic.url]);
      logos[key] = `assets/label_logos/${slug}.jpg`;
      changed = true;
      out.push({ name: p.name, status: 'new', via: pic.via });
    } catch (e) {
      out.push({ name: p.name, status: 'none', error: String(e.message || e).slice(0, 120) });
    }
  }
  if (changed) fs.writeFileSync(LOGOS_JSON, JSON.stringify(logos, null, 2));
  return out;
}

module.exports = { ensureLogos, hardKeyName };
