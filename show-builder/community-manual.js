// Labels and friends added BY HAND to "Still active?" (Matej 2026-12-02) — ones that
// weren't on a past list, but should be followed (and invited).
//
// data/community-past.json → manual: { <norm name>: { name, kind, bandcamp, soundcloud,
// updated (ms), deleted? } } — the record of what was added / taken out by hand, next to
// the rows themselves (a hand-added row carries manual: true).
//
// The file as a whole goes to whichever copy was checked last (a "check again" rewrites
// every row; Sync keeps the newer check), so the hand-added ones are merged in on their
// own: per name, the newer `updated` wins, and the rows are made to match — a removed one
// goes, an added one is there (with the facts its own copy had, or bare until the next check).
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');

function bareRow(m) {
  return { name: m.name, kind: m.kind || 'label', years: [], bandcamp: m.bandcamp || '', soundcloud: m.soundcloud || '', note: '', manual: true, status: 'unknown' };
}

// `base` = the copy whose rows are kept (the newer check), `other` = the other copy
function mergeManual(base, other) {
  if (!base) return other || null;
  const manual = { ...((other && other.manual) || {}) };
  for (const [k, m] of Object.entries(base.manual || {})) {
    if (!manual[k] || (m.updated || 0) >= (manual[k].updated || 0)) manual[k] = m;
  }
  let rows = [...(base.rows || [])];
  for (const [k, m] of Object.entries(manual)) {
    const i = rows.findIndex((r) => norm(r.name) === k);
    if (m.deleted) {
      if (i >= 0 && rows[i].manual) rows.splice(i, 1);
      continue;
    }
    if (i < 0) {
      const theirs = ((other && other.rows) || []).find((r) => norm(r.name) === k);
      rows.push(theirs || bareRow(m));
    }
  }
  rows = rows.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  const out = { ...base, rows };
  if (Object.keys(manual).length) out.manual = manual; // (no empty one in files that never had any)
  return out;
}

module.exports = { mergeManual, bareRow, norm };
