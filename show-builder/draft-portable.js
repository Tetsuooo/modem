// "The show" as it travels between the computers (data/shared-draft.json), as one string to
// compare: what the page fills in by itself when it opens (false for nothing, an empty name)
// doesn't count as a change. Used by server.js /draft (savedAt moves only on a real change)
// and by sync.js (which computer changed the show since its last Sync).
const FIELDS = ['selected', 'showNumber', 'airDate', 'generatedHtml', 'htmlEdited', 'artistList', 'artistListEdited', 'scTracklist', 'scTracklistEdited'];
const FLAGS = new Set(['htmlEdited', 'artistListEdited', 'scTracklistEdited']);

function portableSig(d) {
  if (!d) return null;
  const out = {};
  for (const k of FIELDS) {
    const v = d[k];
    if (k === 'selected') out[k] = (v || []).map(({ _download, ...rest }) => rest);
    else if (FLAGS.has(k)) out[k] = !!v;
    else out[k] = v == null || v === '' ? null : v;
  }
  return JSON.stringify(out);
}

module.exports = { portableSig };
