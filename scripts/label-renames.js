/*
 * label-renames.js — a label that changed its name and its Bandcamp address: the parts a tag
 * merge (overrides.json tagMerges) doesn't reach — the old address in links (Bandcamp doesn't
 * forward it, so they'd be dead), the heading and search text of its shows, the streamed
 * SoundCloud account's name, a release that was renamed with it.
 * Run by apply-overrides.js on every build, so a re-scrape never brings the old name back.
 * Only the listed shows' text is touched: the word can be part of someone else's name.
 */
const RENAMES = [
  {
    // Muzik → Xross (Matej 2026-12-28). The tag itself: tagMerges "Muzik": "Xross".
    from: 'Muzik',
    to: 'Xross',
    shows: ['modem-227', 'modem-237', 'modem-247', 'modem-250'],
    links: [
      ['https://muzik2025.bandcamp.com/album/muzik-01-mira-homea', 'https://xross-label.bandcamp.com/album/various-artists-mira-homea'],
      ['https://muzik-label.bandcamp.com/album/muzik-conpilation-album-vol-1-mira-homea-jp', 'https://xross-label.bandcamp.com/album/various-artists-mira-homea'],
      ['https://muzik-label.bandcamp.com', 'https://xross-label.bandcamp.com'],
    ],
    titles: [['Muzik Conpilation Album vol.1 - Mira Homea (JP+)', 'Mira Homea'], ['Muzik:01 ', '']],
  },
];

const swap = (s, pairs) => pairs.reduce((t, [a, b]) => t.split(a).join(b), s);

function applyLabelRenames(data) {
  let changed = 0;
  for (const r of RENAMES) {
    const fix = (o, key, pairs) => {
      if (typeof o[key] !== 'string') return;
      const v = swap(o[key], pairs);
      if (v !== o[key]) { o[key] = v; changed++; }
    };
    const word = new RegExp(`(^|[^\\p{L}\\p{N}])${r.from}(?![\\p{L}\\p{N}])`, 'gu');
    for (const rec of data.records || []) {
      if (!r.shows.includes(rec.slug)) continue;
      for (const key of ['bodyHtml', 'searchText']) {
        fix(rec, key, [...r.links, ...r.titles]);
        const v = String(rec[key] || '').replace(word, `$1${r.to}`);
        if (v !== rec[key]) { rec[key] = v; changed++; }
      }
    }
    for (const t of data.tracks || []) {
      fix(t, 'link', r.links);
      fix(t, 'albumUrl', r.links);
      fix(t, 'title', r.titles);
      fix(t, 'album', r.titles);
      if (t.scPlayArtist === r.from) { t.scPlayArtist = r.to; changed++; }
    }
  }
  return changed;
}

module.exports = { applyLabelRenames };
