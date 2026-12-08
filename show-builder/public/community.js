// "Community lists" tab — the yearly lists by labels and friends (until 2024 "best labels").
//
// Invites: who, where they were asked (Instagram, Messenger, mail…), how far along it is
// (invite sent → said yes → list in → formatted → published), notes. ✎ opens a person's
// list: their list as it came (pasted in), and the formatted picks, one per line
// "Artist - Title (Label) | link" — those make the post.
// Post: the HTML for radioštudent, in the shape of modem-community-lists-2025.
// Still active?: the labels and friends of the past lists, with their Bandcamp /
// SoundCloud activity (show-builder/community-activity.js), "+ invite" to add one.
// Statistics: every list post in the archive (2017 →), per label / friend — which years they
// made a list, how often their releases were picked in the others' lists (community-stats.js).
//
// Every edit is saved at once (show-builder/community.js → data/community.json) and
// travels with Sync person by person.
// Loaded after index.html's inline script and shares its globals (el, esc, escAttr).
(function () {
  'use strict';

  const STATUS = {
    todo: 'not asked yet', sent: 'invite sent', yes: 'said yes', received: 'list in',
    formatted: 'formatted', published: 'published', no: 'said no', noreply: 'no reply',
  };
  // two Instagram accounts (Matej 2026-12-02): his own (h.265_) and modem's; a plain
  // "instagram" from before still shows on the rows that have it, until it's changed
  const WHERE = ['', 'instagram (h.265_)', 'instagram (modem)', 'messenger', 'soundcloud', 'mail', 'discord', 'bandcamp', 'whatsapp', 'telegram', 'in person', 'other'];
  const S = {
    loaded: false, year: new Date().getFullYear(), years: [], people: [], intro: { text: '' }, past: { rows: [] },
    view: 'invites', filter: 'all', q: '', open: new Set(), pending: new Map(), retry: null,
    sort: { key: 'name', dir: 1 }, poll: null, html: null,
    stats: null, stSort: { key: 'lists', dir: -1 }, stFilter: 'made', stQ: '', stOpen: null,
  };
  const host = () => el('communityTab');
  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then((r) => r.json());
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
  const live = () => S.people.filter((p) => !p.deleted);
  // the same name in other years' invites, newest first (earlier years before later ones)
  function contactsOf(name) {
    const k = norm(name);
    return (S.contacts || []).filter((c) => norm(c.name) === k)
      .sort((a, b) => ((a.year < S.year) === (b.year < S.year) ? b.year - a.year : a.year < S.year ? -1 : 1));
  }
  const CMARK = { published: '✓', received: '✓', formatted: '✓', yes: 'said yes', sent: 'asked', noreply: 'no reply', no: 'said no', todo: 'not asked' };
  const whereText = (c) => [c.where, c.whereNote].filter(Boolean).join(' · ');
  const contactTip = (cs) => cs.map((c) => `${c.year}: ${whereText(c) || 'where not noted'} — ${STATUS[c.status] || c.status}`).join('\n');
  // a small "'25 ✓" next to a name in this year's invites
  function prevBadge(name) {
    const cs = contactsOf(name).filter((c) => c.status !== 'todo' || c.where);
    if (!cs.length) return '';
    const c = cs[0];
    return `<span class="cl-prev st-${c.status}" title="${escAttr(contactTip(cs))}">'${String(c.year).slice(2)} ${CMARK[c.status] || ''}</span>`;
  }
  // one line under a name in "Still active?" / "From the shows"
  function prevLine(name) {
    const cs = contactsOf(name).filter((c) => c.status !== 'todo' || c.where);
    if (!cs.length) return '';
    return `<span class="cl-prevline" title="${escAttr(contactTip(cs))}">${cs.map((c) => `'${String(c.year).slice(2)}: ${esc(whereText(c) || '?')} — ${esc(CMARK[c.status] === '✓' ? 'list ✓' : CMARK[c.status] || c.status)}`).join(' · ')}</span>`;
  }
  // label or artist (Matej 2026-12-04: "s1m0nc3ll0 is not a label but an artist") — the data
  // keeps kind 'label' | 'friend' (as Sync, Still active? and the checks have it); shown as "artist"
  const KIND = (k) => (k === 'friend' ? 'artist' : 'label');
  const kindTag = (k) => (k === 'friend' ? ' <span class="cl-kindtag k-artist">artist</span>' : '');
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fmtDate = (ms) => { if (!ms) return ''; const d = new Date(ms); return `${d.getDate()}. ${d.getMonth() + 1}.`; };

  // "Artist - Title (Label) | link" — the same reading as community.js's parsePick
  function parsePick(line) {
    let s = line.trim().replace(/^\s*(\d+[.)]|[-*•·])\s+/, '');
    if (!s) return null;
    let url = '';
    const bar = s.lastIndexOf(' | ');
    if (bar >= 0) { url = s.slice(bar + 3).trim(); s = s.slice(0, bar).trim(); } else {
      const m = s.match(/\s(https?:\/\/\S+)$/); if (m) { url = m[1]; s = s.slice(0, m.index).trim(); }
    }
    let label = '';
    const lm = s.match(/\s\(([^()]*)\)$/);
    if (lm) { label = lm[1]; s = s.slice(0, lm.index).trim(); }
    return { text: s, label, url };
  }
  const picksOf = (p) => String(p.picks || '').split(/\r?\n/).map(parsePick).filter(Boolean);
  // the picks with the empty lines between them (one empty line in the post for any run of them,
  // none at the start or the end) — Matej 2026-12-04: an empty line between a list's sections
  function postLines(p) {
    const out = [];
    let gap = false;
    for (const line of String(p.picks || '').split(/\r?\n/)) {
      const k = parsePick(line);
      if (!k) { gap = out.length > 0; continue; }
      if (gap) out.push(null);
      gap = false;
      out.push(k);
    }
    return out;
  }

  // ---------- loading + saving ---------------------------------------------------------
  async function load(given) {
    const j = given || await fetch('/cl/state?year=' + S.year).then((r) => r.json());
    S.years = j.years; S.people = j.people || []; S.intro = j.intro || { text: '' }; S.past = j.past || { rows: [] }; S.fromShows = j.fromShows || { rows: [] }; S.contacts = j.contacts || []; S.record = j.record || '';
    S.loaded = true;
    render();
  }
  // a person's edit goes out at once; one that doesn't get through is tried again every 3 s
  function save(p) {
    p.updated = Date.now();
    S.pending.set(S.year + ':' + p.id, { year: S.year, p }); // the year it belongs to, even if the year is switched meanwhile
    flush();
  }
  // Sync rewrites data/community.json with the other computer's people merged in: what's
  // waiting is saved first, and the tab reads the merged file afterwards (2026-12-02 — before,
  // it kept showing what it had loaded, and editing a person sent that old copy back).
  window.syncHooks = window.syncHooks || [];
  window.syncHooks.push({
    before: async () => {
      for (let i = 0; i < 25 && (S.pending.size || S.flushing); i++) {
        if (!S.flushing) await flush(); else await new Promise((r) => setTimeout(r, 200));
        if (S.pending.size && !S.flushing) break; // the builder isn't taking it: kept, tried again later
      }
    },
    // read again — and re-drawn only if something came in (Sync also runs by itself now, and a
    // re-draw for nothing would close what's open and move the page)
    after: async () => {
      if (!S.loaded) return;
      const j = await fetch('/cl/state?year=' + S.year).then((r) => r.json());
      const sig = (x) => JSON.stringify([x.people || [], x.intro || null, x.years || null]);
      if (sig(j) === sig({ people: S.people, intro: S.intro, years: S.years })) return;
      await load(j);
    },
  });
  window.addEventListener('beforeunload', (e) => { if (S.pending.size) { e.preventDefault(); e.returnValue = ''; } });
  // one request at a time, carrying everything waiting (adding last years' people = 40 at once)
  async function flush() {
    if (S.flushing) { S.again = true; return; }
    clearTimeout(S.retry);
    S.flushing = true;
    const batch = [...S.pending]; // [["year:id", { year, p }], …]
    let failed = false;
    for (const year of new Set(batch.map(([, v]) => v.year))) {
      const mine = batch.filter(([, v]) => v.year === year);
      try {
        const j = await post('/cl/person', { year, people: mine.map(([, v]) => ({ ...v.p })) });
        if (!j.ok) throw new Error(j.error);
        mine.forEach(([k, v]) => { if (S.pending.get(k) === v) S.pending.delete(k); });
      } catch (e) { failed = true; }
    }
    S.flushing = false;
    const note = el('clSaveNote');
    if (note) { note.textContent = S.pending.size && failed ? `✖ not saved yet (${S.pending.size}) — trying again…` : ''; }
    if (S.again) { S.again = false; if (!failed) return flush(); }
    if (S.pending.size) S.retry = setTimeout(flush, failed ? 3000 : 0);
  }

  // ---------- rendering --------------------------------------------------------------
  function render() {
    const counts = { all: live().length };
    Object.keys(STATUS).forEach((k) => { counts[k] = live().filter((p) => (p.status || 'todo') === k).length; });
    host().innerHTML = `
      <div class="cl-bar">
        <select id="clYear">${S.years.map((y) => `<option${y === S.year ? ' selected' : ''}>${y}</option>`).join('')}</select>
        <div class="ye-seg">
          ${[['invites', 'Invites &amp; lists'], ['post', 'Post HTML'], ['past', 'Still active?'], ['shows', 'From the shows'], ['stats', 'Statistics']].map(([v, t]) => `<button class="ye-seg-btn${S.view === v ? ' on' : ''}" data-view="${v}">${t}</button>`).join('')}
        </div>
        <span id="clSaveNote" class="cl-err"></span>
      </div>
      <div id="clBody"></div>`;
    el('clYear').onchange = (e) => { S.year = Number(e.target.value); S.open.clear(); load(); };
    host().querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => { S.view = b.dataset.view; render(); }; });
    if (S.view === 'invites') renderInvites(counts);
    else if (S.view === 'post') renderPost();
    else if (S.view === 'shows') renderShows();
    else if (S.view === 'stats') renderStats();
    else renderPast();
  }

  function renderInvites(counts) {
    const body = el('clBody');
    const q = norm(S.q);
    const rows = live()
      .filter((p) => S.filter === 'all' || (p.status || 'todo') === S.filter)
      .filter((p) => !S.kindF || KIND(p.kind) === S.kindF)
      .filter((p) => !q || norm(p.name + ' ' + (p.whereNote || '') + ' ' + p.handle + ' ' + p.notes).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    const notIn = S.past.rows.filter((r) => r.status !== 'gone' && !live().some((p) => norm(p.name) === norm(r.name)));
    body.innerHTML = `
      <div class="cl-bar">
        <div class="cl-chips">
          ${['all', ...Object.keys(STATUS)].map((k) => `<button class="cl-chip st-${k}${S.filter === k ? ' on' : ''}" data-f="${k}">${k === 'all' ? 'all' : STATUS[k]} <span>${counts[k]}</span></button>`).join('')}
        </div>
        <div class="ye-seg cl-kindseg">${[['', 'all'], ['label', 'labels'], ['artist', 'artists']].map(([k, t]) => `<button class="ye-seg-btn${(S.kindF || '') === k ? ' on' : ''}" data-kf="${k}">${t} <span class="ye-x">${k ? live().filter((p) => KIND(p.kind) === k).length : live().length}</span></button>`).join('')}</div>
        <input id="clQ" class="sc-input" placeholder="search name / handle / notes" value="${escAttr(S.q)}">
        <button id="clAdd" class="ye-btn ye-in">+ add someone</button>
        ${notIn.length ? `<button id="clAddPast" class="ye-btn" title="everyone on the past lists who still puts out music (not the 'gone' ones), not yet on this year's list">+ last years' people (${notIn.length})</button>` : ''}
      </div>
      ${rows.length ? `<div class="cl-table">
        <div class="cl-row cl-head"><span>name</span><span>where</span><span>their name there</span><span>handle / link</span><span>BC / SC</span><span>status</span><span>notes</span><span>changed</span><span></span></div>
        ${rows.map(personRow).join('')}
      </div>` : `<div class="empty">${live().length ? 'nobody here with this filter.' : `nobody on ${S.year}'s list yet — <b>+ add someone</b>, or bring in last years' people.`}</div>`}`;
    body.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { S.filter = b.dataset.f; render(); }; });
    body.querySelectorAll('[data-kf]').forEach((b) => { b.onclick = () => { S.kindF = b.dataset.kf; render(); }; });
    el('clQ').oninput = (e) => { S.q = e.target.value; const pos = e.target.selectionStart; render(); const i = el('clQ'); i.focus(); i.setSelectionRange(pos, pos); };
    el('clAdd').onclick = () => {
      const p = { id: newId(), name: 'new', kind: 'label', where: '', whereNote: '', handle: '', status: 'todo', notes: '', bandcamp: '', soundcloud: '', raw: '', picks: '' };
      S.people.push(p); save(p); S.filter = 'all'; S.q = ''; render();
      const n = host().querySelector(`.cl-row[data-id="${p.id}"] .cl-name`); if (n) { n.focus(); n.select(); }
    };
    if (el('clAddPast')) el('clAddPast').onclick = () => { notIn.forEach(addFromPast); render(); };
    wireRows(body);
  }

  // their Bandcamp / SoundCloud: their own (set in ✎ list), else the same name's in
  // "Still active?" / "From the shows" (Matej 2026-12-03: "just for ease of use")
  function linksOf(p) {
    const k = norm(p.name);
    const other = [...((S.past && S.past.rows) || []), ...((S.fromShows && S.fromShows.rows) || [])].filter((r) => norm(r.name) === k);
    const pick = (f) => p[f] ? { url: p[f], from: '' } : (other.find((r) => r[f]) ? { url: other.find((r) => r[f])[f], from: S.past.rows.includes(other.find((r) => r[f])) ? 'Still active?' : 'From the shows' } : null);
    return { bc: pick('bandcamp'), sc: pick('soundcloud') };
  }
  function linkChips(p) {
    const { bc, sc } = linksOf(p);
    const chip = (l, cls, t) => `<a class="${cls}${l.from ? ' cl-borrowed' : ''}" href="${escAttr(l.url)}" target="_blank" rel="noopener" title="${escAttr(l.url + (l.from ? ` — from ${l.from}` : ''))}">${t}</a>`;
    if (!bc && !sc) return `<span class="ye-go cl-links-cell"><button class="cl-nolinks" data-act="open" title="no Bandcamp / SoundCloud yet — add them in ✎ list">+</button></span>`;
    return `<span class="ye-go cl-links-cell">${bc ? chip(bc, 'ye-go-bc', 'BC') : ''}${sc ? chip(sc, 'ye-go-sc', 'SC') : ''}</span>`;
  }

  function personRow(p) {
    const st = p.status || 'todo';
    const n = picksOf(p).length;
    const isOpen = S.open.has(p.id);
    const handleLink = /^https?:\/\//.test(p.handle || '') ? `<a class="cl-go" href="${escAttr(p.handle)}" target="_blank" rel="noopener" title="open">↗</a>` : '';
    return `<div class="cl-person${isOpen ? ' open' : ''}" data-id="${escAttr(p.id)}">
      <div class="cl-row" data-id="${escAttr(p.id)}">
        <span class="cl-namecell"><input class="cl-name" data-k="name" value="${escAttr(p.name)}"><button class="cl-kind k-${KIND(p.kind)}" data-act="kind" title="a label or an artist — click to switch">${KIND(p.kind)}</button>${prevBadge(p.name)}</span>
        <select data-k="where">${(WHERE.includes(p.where || '') ? WHERE : [...WHERE, p.where]).map((w) => `<option value="${w}"${(p.where || '') === w ? ' selected' : ''}>${w || '—'}</option>`).join('')}</select>
        <input class="cl-wnote" data-k="whereNote" value="${escAttr(p.whereNote || '')}" placeholder="their name / account there" title="their name or account on that platform (or anything about how you reached them)">
        <span class="cl-handle"><input data-k="handle" value="${escAttr(p.handle || '')}" placeholder="@name, mail or link">${handleLink}</span>
        ${linkChips(p)}
        <select class="cl-status st-${st}" data-k="status">${Object.entries(STATUS).map(([k, t]) => `<option value="${k}"${st === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <input data-k="notes" value="${escAttr(p.notes || '')}" placeholder="notes">
        <span class="cl-when">${fmtDate(p.updated)}</span>
        <span class="cl-acts">
          <button class="ye-btn cl-list-btn${n ? ' has' : ''}" data-act="open" title="their list">${isOpen ? '▾' : '✎'} list${n ? ` · ${n}` : ''}</button>
          <button class="ye-btn ye-x-btn" data-act="del" title="remove from this year">✕</button>
        </span>
      </div>
      ${isOpen ? listEditor(p) : ''}
    </div>`;
  }

  function listEditor(p) {
    const picks = picksOf(p);
    return `<div class="cl-edit" data-id="${escAttr(p.id)}">
      <div class="cl-links">
        <label>Bandcamp <input data-k="bandcamp" value="${escAttr(p.bandcamp || '')}" placeholder="${escAttr((!p.bandcamp && linksOf(p).bc && linksOf(p).bc.url) || 'https://….bandcamp.com')}"></label>
        <label>SoundCloud <input data-k="soundcloud" value="${escAttr(p.soundcloud || '')}" placeholder="${escAttr((!p.soundcloud && linksOf(p).sc && linksOf(p).sc.url) || 'https://soundcloud.com/…')}"></label>
        <label>is a <select data-k="kind"><option value="label"${p.kind !== 'friend' ? ' selected' : ''}>label</option><option value="friend"${p.kind === 'friend' ? ' selected' : ''}>artist</option></select></label>
      </div>
      <div class="cl-cols">
        <div><div class="cl-cap">their list, as it came (paste it here)</div><textarea data-k="raw" rows="12" placeholder="paste their message / list here">${esc(p.raw || '')}</textarea></div>
        <div><div class="cl-cap">formatted — one per line: <code>Artist - Title (Label) | link</code></div><textarea data-k="picks" rows="12" placeholder="Barker - Stochastic Drift (Smalltown Supersound) | https://sambarker.bandcamp.com/album/stochastic-drift">${esc(p.picks || '')}</textarea></div>
      </div>
      <div class="cl-cap">${picks.length ? `${picks.length} picks, as they'll look:` : 'no formatted picks yet.'}${picks.length && !['formatted', 'published'].includes(p.status) ? ' <span class="cl-warn">— set the status to "formatted" to put them in the post</span>' : ''}</div>
      <div class="cl-preview">${postLines(p).map((k) => !k ? '<div>&nbsp;</div>' : `<div>${k.url ? `<a href="${escAttr(k.url)}" target="_blank" rel="noopener">${esc(k.text)}</a>` : esc(k.text)}${k.label ? ` (${esc(k.label)})` : ''}${k.url ? '' : ' <span class="cl-warn">— no link</span>'}</div>`).join('')}</div>
    </div>`;
  }

  function wireRows(root) {
    const find = (node) => S.people.find((p) => p.id === node.closest('[data-id]').dataset.id);
    root.querySelectorAll('[data-k]').forEach((inp) => {
      const commit = () => {
        const p = find(inp);
        if (!p || p[inp.dataset.k] === inp.value) return;
        p[inp.dataset.k] = inp.value;
        save(p);
        if (['bandcamp', 'soundcloud', 'name'].includes(inp.dataset.k)) { // just the BC / SC chips — keeps the cursor where it is
          const box = inp.closest('.cl-person'), cell = box && box.querySelector('.cl-links-cell');
          if (cell) { cell.outerHTML = linkChips(p); const nb = box.querySelector('.cl-links-cell .cl-nolinks'); if (nb) nb.onclick = () => { S.open.add(p.id); render(); }; }
        }
        if (inp.dataset.k === 'status' || inp.dataset.k === 'kind') render();
        else if (inp.dataset.k === 'picks') { const box = inp.closest('.cl-person'); box.outerHTML = personRow(p); wireRows(host().querySelector(`.cl-person[data-id="${cssEscape(p.id)}"]`)); }
        else { const w = inp.closest('.cl-person').querySelector('.cl-when'); if (w) w.textContent = fmtDate(p.updated); }
      };
      inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'change', commit);
      if (inp.tagName === 'TEXTAREA') {
        let t = null;
        inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { const p = find(inp); if (p && p[inp.dataset.k] !== inp.value && inp.dataset.k === 'raw') { p.raw = inp.value; save(p); } }, 800); });
      }
    });
    root.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = () => {
        const p = find(b);
        if (b.dataset.act === 'kind') { p.kind = p.kind === 'friend' ? 'label' : 'friend'; save(p); render(); return; }
        if (b.dataset.act === 'open') { S.open.has(p.id) ? S.open.delete(p.id) : S.open.add(p.id); render(); }
        if (b.dataset.act === 'del') {
          if (!confirm(`Remove ${p.name} from ${S.year}'s list?`)) return;
          p.deleted = true; save(p); render();
        }
      };
    });
  }
  const cssEscape = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/"/g, '\\"'));

  // the last cell of a "Still active?" / "From the shows" row: + invite, or — once they're on
  // this year's list — a button that takes them off again (Matej 2026-12-02: reversible)
  const inviteCell = (name, attr, val) => live().some((p) => norm(p.name) === norm(name))
    ? `<button class="cl-in" data-uninvite="${escAttr(name)}" title="on ${S.year}'s list — click to take them off again"><span class="cl-in-on">in ${S.year} ✔</span><span class="cl-in-off">✕ take off</span></button>`
    : `<button class="ye-btn" ${attr}="${escAttr(val)}">+ invite</button>`;
  function wireUninvite(body, redraw) {
    body.querySelectorAll('[data-uninvite]').forEach((b) => {
      b.onclick = () => {
        const p = live().find((x) => norm(x.name) === norm(b.dataset.uninvite));
        if (!p) return;
        const worked = (p.status || 'todo') !== 'todo' || p.picks || p.raw || p.where;
        if (worked && !confirm(`${p.name} is already "${STATUS[p.status || 'todo']}"${p.picks || p.raw ? ', with a list' : ''} — take them off ${S.year}'s list anyway?`)) return;
        p.deleted = true; save(p); redraw();
      };
    });
  }
  function addFromPast(r) {
    if (live().some((p) => norm(p.name) === norm(r.name))) return;
    const prev = contactsOf(r.name).find((c) => c.where) || {};
    const ig = r.instagram || prev.handle || '';
    const p = {
      id: newId(), name: r.name, kind: r.kind || 'label', where: prev.where || '', whereNote: prev.whereNote || '', handle: ig, status: 'todo',
      notes: [r.years.length ? `on the ${r.years.join(', ')} list${r.years.length > 1 ? 's' : ''}` : 'never on a list', r.shows ? `played in ${r.shows.length} show${r.shows.length > 1 ? 's' : ''}` : '', prev.year && prev.status !== 'todo' ? `${prev.year}: ${STATUS[prev.status] || prev.status}` : ''].filter(Boolean).join(', '),
      bandcamp: r.bandcamp || '', soundcloud: r.soundcloud || '', raw: '', picks: '',
    };
    S.people.push(p); save(p);
  }

  // ---------- the post ------------------------------------------------------------------
  async function renderPost() {
    const body = el('clBody');
    const j = await fetch('/cl/html?year=' + S.year).then((r) => r.json());
    const ready = live().filter((p) => ['formatted', 'published'].includes(p.status) && picksOf(p).length);
    const waiting = live().filter((p) => ['received', 'yes', 'sent'].includes(p.status));
    body.innerHTML = `
      <p class="ye-hint">Everyone at <b>formatted</b> or <b>published</b> with picks goes in, A–Z, in the shape of the 2025 post. ${ready.length} in${waiting.length ? `; still waiting on ${waiting.length} (${waiting.map((p) => esc(p.name)).join(', ')})` : ''}.</p>
      <label class="cl-cap">first line (empty = "★ ${ready.length} labels and friends in alphabetical order and ${ready.length} of their best-of lists in no particular order ★")</label>
      <input id="clIntro" class="sc-input cl-intro" value="${escAttr(S.intro.text || '')}">
      <div class="cl-bar"><button id="clCopy" class="ye-btn ye-in">Copy HTML</button><span id="clCopied" class="status"></span>
        <button id="clView" class="ye-btn" title="opens the list the way it will look on the modem site (a local preview — nothing is published)"${ready.length ? '' : ' disabled'}>View on page ↗</button><span id="clViewNote" class="status"></span></div>
      <textarea id="clHtml" class="cl-html" rows="12" readonly>${esc(j.html || '')}</textarea>
      ${S.record && S.year < new Date().getFullYear() ? `<div class="cl-site"><div class="cl-cap">${S.year} is a record of who was asked (${esc(S.record)}) — its list is already on the site, so there's no "Put it on the site" here.</div></div>` : `<div class="cl-site">
        <div class="cl-site-head">Put it on the site</div>
        <div class="cl-cap">1. Copy HTML, post it on radioštudent. &nbsp;2. Paste the post's address here. &nbsp;3. Build — look at it in the preview — Confirm &amp; push.</div>
        <div class="cl-bar">
          <input id="clPostUrl" class="sc-input cl-url" value="${escAttr(postUrl())}" placeholder="https://radiostudent.si/glasba/modem/modem-community-lists-${S.year}">
          <button id="clBuild" class="ye-btn ye-in">Build the site with it</button>
        </div>
        <div id="clSiteBox"></div>
      </div>`}
      <div class="cl-cap">preview</div>
      <div class="cl-post">${j.html || ''}</div>`;
    el('clIntro').onchange = async (e) => { S.intro = { text: e.target.value }; await post('/cl/intro', { year: S.year, text: e.target.value }); renderPost(); };
    el('clCopy').onclick = async () => { await navigator.clipboard.writeText(el('clHtml').value); el('clCopied').textContent = 'copied ✔'; };
    el('clView').onclick = async () => {
      const w = window.open('', '_blank'); // opened at the click, or the browser blocks it
      el('clViewNote').textContent = 'opening…';
      try {
        const r = await post('/cl/view', { year: S.year });
        if (!r.ok) throw new Error(r.error);
        w.location = r.url;
        const added = (r.logos || []).filter((l) => l.status === 'new').map((l) => l.name);
        const none = (r.logos || []).filter((l) => l.status === 'none').map((l) => l.name);
        el('clViewNote').textContent = [added.length ? `new picture for ${added.join(', ')}` : '', none.length ? `no picture found for ${none.join(', ')}` : ''].filter(Boolean).join(' · ');
      } catch (e) { if (w) w.close(); el('clViewNote').textContent = '✖ ' + (e.message || e); }
    };
    body.querySelectorAll('.cl-post a').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
    if (!el('clBuild')) return; // (a past year kept as a record: nothing to put on the site)
    el('clPostUrl').onchange = (e) => { try { localStorage.setItem('cl-post-url-' + S.year, e.target.value.trim()); } catch (_) { /* fine */ } };
    el('clBuild').onclick = buildSite;
    siteStatus(); // a build already waiting for its push shows its review again
  }

  // ---------- "Put it on the site": the builder's publish run for a list ------------------
  // (server.js /publish-list-run → the same review as every publish: preview, Confirm & push)
  function postUrl() {
    let v = '';
    try { v = localStorage.getItem('cl-post-url-' + S.year) || ''; } catch (_) { /* fine */ }
    return v || `https://radiostudent.si/glasba/modem/modem-community-lists-${S.year}`;
  }
  const slugOf = (url) => String(url || '').trim().replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop().toLowerCase();
  async function buildSite() {
    const slug = slugOf(el('clPostUrl').value);
    const box = el('clSiteBox');
    if (!/^[a-z0-9-]+$/.test(slug)) { box.innerHTML = '<div class="cl-err">that doesn\'t look like a radioštudent post address</div>'; return; }
    el('clBuild').disabled = true;
    box.innerHTML = '<pre class="cl-log">starting…</pre>';
    let j;
    try {
      j = await post('/publish-list-run', { year: S.year, slug, name: 'community lists', cover: 'community' + S.year });
    } catch (e) { j = { ok: false, error: 'could not reach the builder: ' + (e.message || e) }; }
    if (!j.ok) {
      el('clBuild').disabled = false;
      box.innerHTML = '';
      if (window.showRepoChanges && showRepoChanges(box, j, buildSite)) return;
      box.innerHTML = `<div class="cl-err">${esc(j.error || 'could not start')}${j.dirtyFiles ? '<br>' + j.dirtyFiles.map(esc).join('<br>') : ''}</div>`;
      return;
    }
    siteStatus();
  }
  async function siteStatus() {
    clearTimeout(S.sitePoll);
    let j;
    try { j = await fetch('/publish-status').then((r) => r.json()); } catch (e) { return; }
    const box = el('clSiteBox');
    if (!box || j.kind !== 'list') return;
    const btn = el('clBuild');
    if (j.running) {
      btn.disabled = true;
      box.innerHTML = `<pre class="cl-log">${esc((j.log || []).slice(-8).join('\n'))}</pre>`;
      S.sitePoll = setTimeout(siteStatus, 1500);
      return;
    }
    btn.disabled = false;
    if (j.error) { box.innerHTML = `<div class="cl-err">it stopped: ${esc(j.error)}</div><pre class="cl-log">${esc((j.log || []).slice(-8).join('\n'))}</pre>`; return; }
    if (!j.done) return;
    btn.disabled = true; // one build waiting at a time
    box.innerHTML = `
      <div class="cl-ok">✔ built with ${esc(j.slug || '')} — nothing is on the live site yet.</div>
      <div class="cl-bar">
        <button id="clLook" class="ye-btn">Look at it first ↗</button>
        <button id="clPush" class="ye-btn ye-in">Confirm &amp; push</button>
        <button id="clDiscard" class="ye-btn ye-x-btn">Discard</button>
        <span id="clPushNote" class="status"></span>
      </div>
      <details><summary class="cl-cap">what changes</summary><pre class="cl-log">${esc(j.diffSummary || '')}</pre></details>`;
    el('clLook').onclick = async () => {
      const w = window.open('', '_blank');
      try {
        const r = await post('/site/preview');
        if (!r.ok) throw new Error(r.error);
        w.location = r.base + '/year-end-lists';
      } catch (e) { if (w) w.close(); el('clPushNote').textContent = 'preview failed: ' + (e.message || e); }
    };
    el('clDiscard').onclick = async () => {
      const r = await post('/publish-discard');
      if (!r.ok) { el('clPushNote').textContent = '✖ ' + (r.error || 'could not discard'); return; }
      box.innerHTML = '<div class="status">discarded — the site files are back as they were.</div>';
      btn.disabled = false;
    };
    el('clPush').onclick = async () => {
      if (!confirm('This will commit and push to the live site’s repository. Continue?')) return;
      el('clPush').disabled = true; el('clDiscard').disabled = true;
      el('clPush').textContent = 'Pushing…';
      let r;
      try { r = await post('/publish-push'); } catch (e) { r = { ok: false, error: String(e.message || e) }; }
      if (!r.ok) {
        el('clPush').disabled = false; el('clDiscard').disabled = false; el('clPush').textContent = 'Confirm & push';
        el('clPushNote').textContent = '✖ ' + (r.error || 'push failed');
        return;
      }
      // everyone who was in the post is now published
      live().filter((p) => p.status === 'formatted' && picksOf(p).length).forEach((p) => { p.status = 'published'; save(p); });
      box.innerHTML = `<div class="cl-ok">${r.pushed ? '✔ pushed — the site updates in a minute or two. Everyone at "formatted" is now "published".' : esc(r.message || 'nothing to commit')}</div>`;
      btn.disabled = false;
    };
  }

  // ---------- still active? --------------------------------------------------------------
  const COLS = [
    ['name', 'name', (r) => r.name.toLowerCase()],
    ['years', 'on lists', (r) => r.years.join(',')],
    ['status', 'now', (r) => ({ active: 0, quiet: 1, gone: 2, unknown: 3 })[r.status] ?? 3],
    ['last', 'last release', (r) => lastOf(r)],
    ['y24', "'24", (r) => yr(r, 2024)],
    ['y25', "'25", (r) => yr(r, 2025)],
    ['y26', "'26", (r) => yr(r, 2026)],
    ['total', 'all on BC', (r) => (r.bc && r.bc.total) || 0],
    ['sc26', "SC '26", (r) => ((r.sc && r.sc.perYear) || {})[2026] || 0],
    ['loc', 'where', (r) => (r.bc && r.bc.location) || ''],
  ];
  const yr = (r, y) => ((r.bc && r.bc.perYear) || {})[y] || 0;
  // a year's releases in "From the shows": Bandcamp's, or SoundCloud uploads for a label
  // that's only on SoundCloud (orange)
  const syr = (r, y) => r.bc || !r.sc ? `<span>${yr(r, y) || ''}</span>` : `<span class="cl-sc" title="uploads on SoundCloud">${(r.sc.perYear || {})[y] || ''}</span>`;
  // ✎ under a "From the shows" row: what's set by hand (kept for every later check)
  function fixForm(r, F) {
    const fx = (F.fixed && F.fixed[r.key]) || {};
    const f = typeof fx === 'string' ? { bandcamp: fx } : fx;
    return `<div class="cl-fixform">
      <label>Bandcamp <input name="bandcamp" class="sc-input" placeholder="https://name.bandcamp.com" value="${escAttr(f.bandcamp ?? r.bandcamp ?? '')}"></label>
      <label>SoundCloud <input name="soundcloud" class="sc-input" placeholder="https://soundcloud.com/name" value="${escAttr(f.soundcloud ?? r.soundcloud ?? '')}"></label>
      <label>is a <select name="kind" class="sc-input"><option value="label">label</option><option value="friend"${(f.kind || r.kind) === 'friend' ? ' selected' : ''}>artist</option></select></label>
      <label class="cl-fixnote">note <input name="note" class="sc-input" placeholder="e.g. Julek's own label" value="${escAttr(f.note || '')}"></label>
      <button class="ye-btn cl-fixsave">save</button><button class="ye-btn cl-fixcancel">cancel</button><span class="status">empty = none · kept for every later check</span>
    </div>`;
  }
  const lastOf = (r) => [r.bc && r.bc.last, r.sc && r.sc.last].filter(Boolean).sort().pop() || '';

  // ---------- Statistics ---------------------------------------------------------------
  // [key, heading, value to sort by, tooltip]
  const STCOLS = [
    ['name', 'name', (r) => r.name.toLowerCase(), ''],
    ['lists', 'lists', (r) => r.listCount * 1000 + r.pickedCount, 'how many years they made a list'],
    ['years', 'every year: ✓ = made a list · number = picked that year', (r) => r.listCount * 1000 + r.pickedCount, ''],
    ['first', 'first', (r) => r.first || 9999, 'the first year they made a list'],
    ['last', 'last', (r) => r.last || 0, 'the last year they made a list'],
    ['picked', 'picked', (r) => r.pickedCount * 1000 + r.pickedBy, "how many times their releases are in the others' lists"],
    ['by', 'by', (r) => r.pickedBy * 1000 + r.pickedCount, 'by how many different labels / friends'],
    ['self', 'own', (r) => r.self, 'their own releases on their own lists (not counted as picks)'],
    ['modem', 'modem', (r) => r.modemCount, "in modem's own best releases of the year"],
    ['shows', 'shows', (r) => r.shows * 1000 + (r.lastShow || 0), 'modem shows that played them (all years)'],
    ['now', "'" + String(new Date().getFullYear()).slice(2), (r) => (r.invites[new Date().getFullYear()] ? 1 : 0), "this year's invite"],
  ];
  async function renderStats() {
    const body = el('clBody');
    if (!S.stats) {
      body.innerHTML = '<p class="ye-hint">reading the lists in the archive…</p>';
      try { S.stats = await fetch('/cl/stats').then((r) => r.json()); } catch (e) { S.stats = { ok: false, error: String(e) }; }
      if (S.view !== 'stats') return;
    }
    const T = S.stats;
    if (!T.ok) { body.innerHTML = `<p class="cl-err">couldn't read the archive: ${esc(T.error || '?')}</p>`; return; }
    const now = new Date().getFullYear();
    const years = T.years;
    const FILTERS = { made: ['made a list', (r) => r.listCount > 0], picked: ['picked 2+ times', (r) => r.pickedCount >= 2], all: ['everyone', () => true] };
    const q = norm(S.stQ);
    const col = STCOLS.find((c) => c[0] === S.stSort.key) || STCOLS[1];
    const rows = T.rows.filter(FILTERS[S.stFilter][1]).filter((r) => !q || norm(r.name).includes(q))
      .sort((a, b) => { const x = col[2](a), y = col[2](b); return (x < y ? -1 : x > y ? 1 : 0) * S.stSort.dir || a.name.localeCompare(b.name); });
    const maxPick = Math.max(1, ...T.rows.map((r) => Math.max(0, ...Object.values(r.pickYears))));
    const perYear = years.map((y) => ({ y, list: T.lists.find((l) => l.year === y), picks: T.rows.reduce((n, r) => n + (r.pickYears[y] || 0), 0) }));
    const strip = (r) => years.map((y) => {
      const made = r.lists[y], n = r.pickYears[y] || 0;
      const by = r.picked.filter((p) => p.year === y).map((p) => p.by);
      const tip = `${y}: ${made ? 'made a list' + (made.as && norm(made.as) !== norm(r.name) ? ` (as "${made.as}")` : '') : 'no list'}${n ? ` · picked ${n}× (by ${[...new Set(by)].join(', ')})` : ''}`;
      // one hue, brighter = picked more that year; ✓ + green ring = made a list
      const a = n ? (0.25 + 0.75 * Math.min(1, n / Math.min(maxPick, 8))).toFixed(2) : 0;
      return `<span class="st-y${made ? ' made' : ''}${n ? ' pk' : ''}" style="--a:${a}" title="${escAttr(tip)}">${made ? '✓' : n || ''}${made && n ? `<sup>${n}</sup>` : ''}</span>`;
    }).join('');
    const nowCell = (r) => { const s = r.invites[now]; return s ? `<span class="cl-prev st-${s}" title="${escAttr(`${now}: ${STATUS[s] || s}`)}">${esc(CMARK[s] === '✓' ? 'list ✓' : CMARK[s] || s)}</span>` : ''; };
    const detail = (r) => {
      const ys = [...new Set([...r.listYears, ...r.picked.map((p) => p.year), ...r.modem.map((m) => m.year)])].sort((a, b) => b - a);
      return `<div class="st-detail">${ys.map((y) => {
        const made = r.lists[y];
        const pk = r.picked.filter((p) => p.year === y), md = r.modem.filter((m) => m.year === y);
        return `<div class="st-dyear"><b>${y}</b>
          ${made ? `<div>made a list${made.as && norm(made.as) !== norm(r.name) ? ` as “${esc(made.as)}”` : ''}${made.url ? ` — <a href="${escAttr(made.url)}" target="_blank" rel="noopener">open the post ↗</a>` : made.draft ? ' (not on the site yet)' : ''}</div>` : ''}
          ${pk.length ? `<div class="st-dcap">picked ${pk.length}× in the others' lists:</div>${pk.map((p) => `<div class="st-dpick">${p.url ? `<a href="${escAttr(p.url)}" target="_blank" rel="noopener">${esc(p.text)}</a>` : esc(p.text)} <span class="ye-x">— ${esc(p.by)}</span></div>`).join('')}` : ''}
          ${md.length ? `<div class="st-dcap">in modem's best releases:</div>${md.map((m) => `<div class="st-dpick">${esc(m.text)}</div>`).join('')}` : ''}
        </div>`;
      }).join('')}${r.shows ? `<div class="st-dyear"><b>shows</b><div>played in ${r.shows} modem show${r.shows === 1 ? '' : 's'} (#${r.firstShow}${r.lastShow !== r.firstShow ? ` → #${r.lastShow}` : ''})</div></div>` : ''}</div>`;
    };
    const madeN = T.rows.filter((r) => r.listCount).length;
    body.innerHTML = `
      <p class="ye-hint">Every list post on the site, ${years[0]}–${years[years.length - 1]} (best of 2017 → best labels 2018–2024 → community lists), counted per label / friend:
      the years they <b>made a list</b>, and how many times their releases were <b>picked</b> in the others' lists (by the "(Label)" after each pick — their own releases on their own list are counted apart as <b>own</b>).
      <b>modem</b> = in modem's own "best releases of"; <b>shows</b> = modem shows that played them. Click a row for the details.</p>
      <div class="st-years">${perYear.map((p) => `<a class="st-ycard"${p.list && p.list.url ? ` href="${escAttr(p.list.url)}" target="_blank" rel="noopener"` : ''} title="${escAttr(p.list ? p.list.title : '')}"><b>${p.y}</b><span>${p.list ? p.list.makers : 0} lists</span><span>${p.picks} picks</span></a>`).join('')}</div>
      <div class="cl-bar">
        <div class="ye-seg">${Object.entries(FILTERS).map(([k, [t, f]]) => `<button class="ye-seg-btn${S.stFilter === k ? ' on' : ''}" data-stf="${k}">${t} <span class="ye-x">${T.rows.filter(f).length}</span></button>`).join('')}</div>
        <input id="clStQ" class="sc-input" placeholder="search a name" value="${escAttr(S.stQ)}" style="max-width:220px">
        <span class="status">${madeN} made a list at least once · ${rows.length} shown</span>
        <button id="clStCsv" class="ye-btn">⬇ spreadsheet (.csv)</button>
        <button id="clStRe" class="ye-btn" title="read the archive again (after a new list is published)">↻</button>
      </div>
      <div class="st-legend"><span class="st-y made">✓</span> made a list that year <span class="st-y pk" style="--a:.5">2</span> picked 2× that year (brighter = more) <span class="st-y made pk" style="--a:.5">✓<sup>2</sup></span> both</div>
      <div class="cl-past st-table" style="--ny:${years.length}">
        <div class="cl-prow st-row cl-head">${STCOLS.map(([k, t, , tip]) => k === 'years' ? `<span class="st-strip st-yhead">${years.map((y) => `<span>'${String(y).slice(2)}</span>`).join('')}</span>` : `<span data-stsort="${k}"${['name', 'now'].includes(k) ? '' : ' class="st-num"'} title="${escAttr(tip)}">${t}${S.stSort.key === k ? (S.stSort.dir > 0 ? ' ▴' : ' ▾') : ''}</span>`).join('')}</div>
        ${rows.slice(0, S.stAll ? rows.length : 300).map((r) => `<div class="cl-prow st-row${S.stOpen === r.key ? ' open' : ''}" data-stkey="${escAttr(r.key)}">
            <span class="cl-pname">${esc(r.name)}${kindTag(r.kind)}${r.status ? ` <span class="cl-now n-${r.status}">${esc(r.status)}</span>` : ''}</span>
            <span class="st-num">${r.listCount || ''}</span>
            <span class="st-strip">${strip(r)}</span>
            <span class="st-num">${r.first ? "'" + String(r.first).slice(2) : ''}</span>
            <span class="st-num">${r.last ? "'" + String(r.last).slice(2) : ''}</span>
            <span class="st-num">${r.pickedCount || ''}</span>
            <span class="st-num">${r.pickedBy || ''}</span>
            <span class="st-num ye-x">${r.self || ''}</span>
            <span class="st-num">${r.modemCount || ''}</span>
            <span class="st-num" title="${r.shows ? escAttr(`#${r.firstShow} → #${r.lastShow}`) : ''}">${r.shows || ''}</span>
            <span>${nowCell(r)}</span>
          </div>${S.stOpen === r.key ? detail(r) : ''}`).join('')}
        ${rows.length > 300 && !S.stAll ? `<div class="st-more"><button id="clStAll" class="ye-btn">show all ${rows.length}</button></div>` : ''}
      </div>`;
    body.querySelectorAll('[data-stf]').forEach((b) => { b.onclick = () => { S.stFilter = b.dataset.stf; S.stAll = false; renderStats(); }; });
    body.querySelectorAll('[data-stsort]').forEach((h) => { h.onclick = () => { const k = h.dataset.stsort; S.stSort = { key: k, dir: S.stSort.key === k ? -S.stSort.dir : (['name', 'first'].includes(k) ? 1 : -1) }; renderStats(); }; });
    body.querySelectorAll('.st-row[data-stkey]').forEach((rw) => { rw.onclick = (e) => { if (e.target.closest('a')) return; S.stOpen = S.stOpen === rw.dataset.stkey ? null : rw.dataset.stkey; renderStats(); }; });
    el('clStQ').oninput = (e) => { S.stQ = e.target.value; const pos = e.target.selectionStart; renderStats(); const i = el('clStQ'); i.focus(); i.setSelectionRange(pos, pos); };
    el('clStRe').onclick = () => { S.stats = null; renderStats(); };
    if (el('clStAll')) el('clStAll').onclick = () => { S.stAll = true; renderStats(); };
    el('clStCsv').onclick = () => {
      const qq = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
      const lines = [['name', 'label or person', 'lists made', 'years with a list', 'first', 'last', 'times picked by others', 'by how many', ...years.map((y) => `picked ${y}`), 'own releases on own lists', "modem's best releases", 'modem shows', `${now} invite`, 'Bandcamp', 'SoundCloud'].map(qq).join(',')];
      for (const r of rows) lines.push([r.name, KIND(r.kind), r.listCount, r.listYears.join(' '), r.first, r.last, r.pickedCount, r.pickedBy, ...years.map((y) => r.pickYears[y] || ''), r.self, r.modemCount, r.shows, r.invites[now] ? STATUS[r.invites[now]] : '', r.bandcamp, r.soundcloud].map(qq).join(','));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv' }));
      a.download = `community-lists-statistics-${S.stFilter}.csv`; a.click();
    };
  }

  function renderPast() {
    const body = el('clBody');
    const P = S.past;
    const col = COLS.find((c) => c[0] === S.sort.key) || COLS[0];
    const rows = [...(P.rows || [])].sort((a, b) => { const x = col[2](a), y = col[2](b); return (x < y ? -1 : x > y ? 1 : 0) * S.sort.dir; });
    const n = (s) => rows.filter((r) => r.status === s).length;
    body.innerHTML = `
      <p class="ye-hint">The labels and friends of the 2022–2025 lists (best labels → community lists), and any added by hand below. <b>active</b> = something out on Bandcamp or SoundCloud in the last 12 months, <b>quiet</b> = 12–24 months, <b>gone</b> = longer. Releases per year are Bandcamp's; SC = SoundCloud uploads.
      ${P.checkedAt ? `Checked ${new Date(P.checkedAt).toLocaleDateString()}.` : ''}</p>
      <div class="cl-bar">
        <span class="status">${n('active')} active · ${n('quiet')} quiet · ${n('gone')} gone</span>
        <button id="clCheck" class="ye-btn">↻ check again</button><span id="clCheckNote" class="status"></span>
        <button id="clCsv" class="ye-btn">⬇ spreadsheet (.csv)</button>
      </div>
      <div class="cl-bar cl-addrow">
        <input id="clPName" class="sc-input" placeholder="a label or friend not on a past list: name" style="max-width:260px">
        <select id="clPKind" class="sc-input" style="max-width:90px"><option value="label">label</option><option value="friend">artist</option></select>
        <input id="clPLinks" class="sc-input" placeholder="their Bandcamp / SoundCloud / Instagram link(s)" style="flex:1 1 300px">
        <button id="clPAdd" class="ye-btn ye-in">+ add</button><span id="clPNote" class="status"></span>
      </div>
      <div class="cl-past">
        <div class="cl-prow cl-head">${COLS.map(([k, t]) => `<span data-sort="${k}">${t}${S.sort.key === k ? (S.sort.dir > 0 ? ' ▴' : ' ▾') : ''}</span>`).join('')}<span>links</span><span></span></div>
        ${rows.map((r) => {
          const inYear = live().some((p) => norm(p.name) === norm(r.name));
          return `<div class="cl-prow${inYear ? ' is-in' : ''}" title="${escAttr([r.bc && r.bc.lastTitle ? 'last: ' + r.bc.lastTitle : '', (r.bc && r.bc.upcoming || []).length ? 'coming: ' + r.bc.upcoming.join('; ') : '', r.note || ''].filter(Boolean).join('\n'))}">
            <span class="cl-pname">${esc(r.name)}${kindTag(r.kind)}${r.note ? ' <span class="ye-x">ⓘ</span>' : ''}${r.manual ? ` <button class="cl-hand" data-premove="${escAttr(r.name)}" title="added by hand — click to take it out of this table">by hand <b>✕</b></button>` : ''}${prevLine(r.name)}</span>
            <span>${r.years.length ? r.years.map((y) => "'" + String(y).slice(2)).join(' ') : '<span class="ye-x">—</span>'}</span>
            <span class="cl-now n-${r.status}">${r.status || '?'}</span>
            <span>${lastOf(r)}${(r.bc && r.bc.upcoming || []).length ? ' <span class="ye-played" title="announced">+' + r.bc.upcoming.length + ' soon</span>' : ''}</span>
            <span>${yr(r, 2024) || ''}</span><span>${yr(r, 2025) || ''}</span><span>${yr(r, 2026) || ''}</span>
            <span>${(r.bc && r.bc.total) || ''}</span>
            <span>${((r.sc && r.sc.perYear) || {})[2026] || ''}</span>
            <span class="cl-loc">${esc((r.bc && r.bc.location) || '')}</span>
            <span class="ye-go">${r.bandcamp ? `<a class="ye-go-bc" href="${escAttr(r.bandcamp)}" target="_blank" rel="noopener">BC</a>` : ''}${r.soundcloud ? `<a class="ye-go-sc" href="${escAttr(r.soundcloud)}" target="_blank" rel="noopener">SC</a>` : ''}${r.instagram ? `<a class="cl-go-ig" href="${escAttr(r.instagram)}" target="_blank" rel="noopener">IG</a>` : ''}</span>
            <span>${inviteCell(r.name, 'data-invite', r.name)}</span>
          </div>`;
        }).join('')}
      </div>`;
    body.querySelectorAll('[data-sort]').forEach((h) => { h.onclick = () => { S.sort = { key: h.dataset.sort, dir: S.sort.key === h.dataset.sort ? -S.sort.dir : 1 }; renderPast(); }; });
    body.querySelectorAll('[data-invite]').forEach((b) => { b.onclick = () => { addFromPast(P.rows.find((r) => r.name === b.dataset.invite)); renderPast(); }; });
    wireUninvite(body, renderPast);
    const addHand = async () => {
      const name = el('clPName').value.trim(), note = el('clPNote');
      if (!name) { el('clPName').focus(); return; }
      el('clPAdd').disabled = true;
      note.textContent = el('clPLinks').value.trim() ? 'looking it up on Bandcamp / SoundCloud…' : '';
      try {
        const j = await post('/cl/past-add', { name, kind: el('clPKind').value, links: el('clPLinks').value });
        if (!j.ok) { note.textContent = '✖ ' + (j.error || 'not added'); return; }
        await load(); // the table, with the new row
        el('clPNote').textContent = `added: ${j.row.name} — ${j.row.status}`;
      } catch (e) { note.textContent = '✖ ' + e.message; } finally { if (el('clPAdd')) el('clPAdd').disabled = false; }
    };
    el('clPAdd').onclick = addHand;
    ['clPName', 'clPLinks'].forEach((id) => { el(id).onkeydown = (e) => { if (e.key === 'Enter') addHand(); }; });
    body.querySelectorAll('[data-premove]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm(`Take ${b.dataset.premove} out of this table?`)) return;
        const j = await post('/cl/past-remove', { name: b.dataset.premove });
        if (!j.ok) { alert(j.error); return; }
        await load();
      };
    });
    el('clCsv').onclick = () => downloadCsv(rows);
    el('clCheck').onclick = async () => { await post('/cl/check'); pollCheck(); };
    pollCheck(true);
  }

  function pollCheck(quiet) {
    clearTimeout(S.poll);
    fetch('/cl/check-status').then((r) => r.json()).then((s) => {
      const note = el('clCheckNote');
      if (!note) return;
      if (s.state === 'running' || s.state === 'queued') {
        note.textContent = '⏳ ' + ((s.log || []).slice(-1)[0] || 'checking…');
        el('clCheck').disabled = true;
        S.poll = setTimeout(() => pollCheck(), 1500);
        return;
      }
      el('clCheck').disabled = false;
      if (quiet) return;
      if (s.state === 'error') { note.textContent = '✖ ' + (s.error || 'failed'); return; }
      load();
    }).catch(() => {});
  }

  function downloadCsv(rows) {
    const head = ['name', 'kind', 'on lists', 'now', 'last release', 'last release title', 'releases 2023', 'releases 2024', 'releases 2025', 'releases 2026', 'announced', 'all on Bandcamp', 'SoundCloud uploads 2025', 'SoundCloud uploads 2026', 'SoundCloud last upload', 'location', 'Bandcamp', 'SoundCloud', 'Instagram', 'note'];
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = rows.map((r) => [r.name, r.kind, r.years.join(' '), r.status, lastOf(r), r.bc && r.bc.lastTitle, yr(r, 2023), yr(r, 2024), yr(r, 2025), yr(r, 2026),
      (r.bc && r.bc.upcoming || []).join('; '), r.bc && r.bc.total, ((r.sc && r.sc.perYear) || {})[2025], ((r.sc && r.sc.perYear) || {})[2026], r.sc && r.sc.last,
      r.bc && r.bc.location, r.bandcamp, r.soundcloud, r.instagram, r.note].map(q).join(','));
    const blob = new Blob(['﻿' + [head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `community-lists-still-active-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- from the shows: every label of the last two years' shows -----------------------
  // (show-builder/community-shows.js) — the same numbers as "Still active?", how often it was
  // played, and whether it was ever on a list. ✎ sets its Bandcamp by hand.
  const SCOLS = [
    ['name', 'label', (r) => r.name.toLowerCase()],
    ['shows', 'shows', (r) => -r.shows.length * 1000 - r.tracks],
    ['tracks', 'tracks', (r) => -r.tracks],
    ['years', 'on a list', (r) => (r.years.length ? r.years.join(',') : '0')],
    ['status', 'now', (r) => ({ active: 0, quiet: 1, gone: 2, unknown: 3 })[r.status] ?? 3],
    ['last', 'last release', (r) => lastOf(r)],
    ['y24', "'24", (r) => -yr(r, 2024)],
    ['y25', "'25", (r) => -yr(r, 2025)],
    ['y26', "'26", (r) => -yr(r, 2026)],
    ['total', 'all on BC', (r) => -((r.bc && r.bc.total) || 0)],
    ['loc', 'where', (r) => (r.bc && r.bc.location) || 'zzz'],
  ];
  function renderShows() {
    const body = el('clBody');
    const F = S.fromShows || { rows: [] };
    S.ssort = S.ssort || { key: 'shows', dir: 1 };
    if (S.sNever === undefined) { S.sNever = true; S.sBig = false; }
    const col = SCOLS.find((c) => c[0] === S.ssort.key) || SCOLS[1];
    const q = norm(S.sq || '');
    const all = F.rows || [];
    const rows = all
      .filter((r) => !S.sNever || !r.years.length)
      .filter((r) => S.sBig || !r.big)
      .filter((r) => !q || norm(r.name).includes(q))
      .sort((a, b) => { const x = col[2](a), y = col[2](b); return (x < y ? -1 : x > y ? 1 : 0) * S.ssort.dir || b.shows.length - a.shows.length; });
    const never = all.filter((r) => !r.years.length).length;
    body.innerHTML = `
      <p class="ye-hint">Every label tagged in the shows of the last two years${F.shows ? ` (#${F.shows[0]}–#${F.shows[1]})` : ''}: how many shows and tracks, whether it was ever on a best-labels / community list (any year since 2017), and its Bandcamp numbers as in "Still active?". <b>${never}</b> of ${all.length} were never on a list. ✎ sets a label's Bandcamp / SoundCloud, whether it's a person, and a note, by hand (kept for every later check).
      ${F.checkedAt ? `Checked ${new Date(F.checkedAt).toLocaleDateString()}.` : 'Not checked yet — press ↻.'}</p>
      <div class="cl-bar">
        <label class="cl-tog"><input type="checkbox" id="clNever"${S.sNever ? ' checked' : ''}> never on a list only</label>
        <label class="cl-tog"><input type="checkbox" id="clBig"${S.sBig ? ' checked' : ''}> show big labels</label>
        <input id="clSq" class="sc-input" placeholder="search a label" value="${escAttr(S.sq || '')}" style="max-width:220px">
        <span class="status">${rows.length} shown</span>
        <button id="clSCheck" class="ye-btn">↻ check again</button><span id="clSCheckNote" class="status"></span>
        <button id="clSCsv" class="ye-btn">⬇ spreadsheet (.csv)</button>
      </div>
      <div class="cl-past">
        <div class="cl-prow cl-srow cl-head">${SCOLS.map(([k, t]) => `<span data-ssort="${k}">${t}${S.ssort.key === k ? (S.ssort.dir > 0 ? ' ▴' : ' ▾') : ''}</span>`).join('')}<span>links</span><span></span></div>
        ${rows.map((r) => {
          const inYear = live().some((p) => norm(p.name) === norm(r.name));
          const tip = [r.bc && r.bc.lastTitle ? 'last: ' + r.bc.lastTitle : '', (r.bc && r.bc.upcoming || []).length ? 'coming: ' + r.bc.upcoming.join('; ') : '', r.note || ''].filter(Boolean).join('\n');
          return `<div class="cl-prow cl-srow${inYear ? ' is-in' : ''}" title="${escAttr(tip)}">
            <span class="cl-pname">${esc(r.name)}${r.big ? ' <span class="ye-x">big</span>' : ''}${kindTag(r.kind)}${r.note ? ' <span class="ye-x">ⓘ</span>' : ''}${r.handNote ? `<span class="cl-handnote">${esc(r.handNote)}</span>` : ''}${prevLine(r.name)}</span>
            <span title="${escAttr(r.shows.map((n) => '#' + n).join(' '))}">${r.shows.length}</span>
            <span>${r.tracks || ''}</span>
            <span>${r.years.length ? r.years.map((y) => "'" + String(y).slice(2)).join(' ') : '<span class="cl-never">never</span>'}</span>
            <span class="cl-now n-${r.status}">${r.status === 'unknown' ? '?' : r.status}</span>
            <span>${lastOf(r)}${(r.bc && r.bc.upcoming || []).length ? ' <span class="ye-played" title="announced">+' + r.bc.upcoming.length + '</span>' : ''}</span>
            ${[2024, 2025, 2026].map((y) => syr(r, y)).join('')}
            <span>${(r.bc && r.bc.total) || (r.sc && !r.bc ? `<span class="cl-sc" title="tracks on SoundCloud">${r.sc.tracks}</span>` : '')}</span>
            <span class="cl-loc">${esc((r.bc && r.bc.location) || '')}</span>
            <span class="ye-go">${r.bandcamp ? `<a class="ye-go-bc${r.guessed ? ' cl-guess' : ''}" href="${escAttr(r.bandcamp)}" target="_blank" rel="noopener"${r.guessed ? ' title="found by its name — check it is theirs"' : ''}>BC${r.guessed ? '?' : ''}</a>` : ''}${r.instagram ? `<a class="cl-go-ig" href="${escAttr(r.instagram)}" target="_blank" rel="noopener">IG</a>` : ''}${r.soundcloud ? `<a class="ye-go-sc" href="${escAttr(r.soundcloud)}" target="_blank" rel="noopener">SC</a>` : ''}<button class="cl-fix${F.fixed && F.fixed[r.key] ? ' is-set' : ''}" data-fix="${escAttr(r.key)}" title="set its Bandcamp / SoundCloud, label or person, and a note — by hand">✎</button></span>
            <span>${inviteCell(r.name, 'data-sinvite', r.key)}</span>
          </div>${S.sEdit === r.key ? fixForm(r, F) : ''}`;
        }).join('')}
      </div>`;
    el('clNever').onchange = (e) => { S.sNever = e.target.checked; renderShows(); };
    el('clBig').onchange = (e) => { S.sBig = e.target.checked; renderShows(); };
    el('clSq').oninput = (e) => { S.sq = e.target.value; const pos = e.target.selectionStart; renderShows(); const i = el('clSq'); i.focus(); i.setSelectionRange(pos, pos); };
    body.querySelectorAll('[data-ssort]').forEach((h) => { h.onclick = () => { S.ssort = { key: h.dataset.ssort, dir: S.ssort.key === h.dataset.ssort ? -S.ssort.dir : 1 }; renderShows(); }; });
    body.querySelectorAll('[data-sinvite]').forEach((b) => { b.onclick = () => { addFromPast(all.find((r) => r.key === b.dataset.sinvite)); renderShows(); }; });
    wireUninvite(body, renderShows);
    body.querySelectorAll('[data-fix]').forEach((b) => {
      b.onclick = () => { S.sEdit = S.sEdit === b.dataset.fix ? null : b.dataset.fix; renderShows(); const f = body.querySelector('.cl-fixform input'); if (f) f.focus(); };
    });
    const form = body.querySelector('.cl-fixform');
    if (form) {
      const r = all.find((x) => x.key === S.sEdit);
      const go = async () => {
        const v = (n) => form.querySelector(`[name="${n}"]`).value;
        form.querySelector('.cl-fixsave').disabled = true;
        form.querySelector('.status').textContent = 'reading its pages…';
        const j = await post('/cl/shows-link', { key: r.key, bandcamp: v('bandcamp'), soundcloud: v('soundcloud'), kind: v('kind'), note: v('note') });
        if (!j.ok) { form.querySelector('.status').textContent = '✖ ' + (j.error || 'not saved'); form.querySelector('.cl-fixsave').disabled = false; return; }
        Object.assign(r, j.row);
        F.fixed = F.fixed || {};
        if (j.fix) F.fixed[r.key] = j.fix; else delete F.fixed[r.key];
        S.sEdit = null;
        renderShows();
      };
      form.querySelector('.cl-fixsave').onclick = go;
      form.querySelector('.cl-fixcancel').onclick = () => { S.sEdit = null; renderShows(); };
      form.querySelectorAll('input').forEach((i) => { i.onkeydown = (e) => { if (e.key === 'Enter') go(); if (e.key === 'Escape') { S.sEdit = null; renderShows(); } }; });
    }
    el('clSCsv').onclick = () => downloadShowsCsv(rows);
    el('clSCheck').onclick = async () => { await post('/cl/shows-check'); pollShowsCheck(); };
    pollShowsCheck(true);
  }
  function pollShowsCheck(quiet) {
    clearTimeout(S.spoll);
    fetch('/cl/shows-check-status').then((r) => r.json()).then((s) => {
      const note = el('clSCheckNote');
      if (!note) return;
      if (s.state === 'running' || s.state === 'queued') {
        note.textContent = '⏳ ' + ((s.log || []).slice(-1)[0] || 'checking…');
        el('clSCheck').disabled = true;
        S.spoll = setTimeout(() => pollShowsCheck(), 2000);
        return;
      }
      el('clSCheck').disabled = false;
      if (quiet) return;
      if (s.state === 'error') { note.textContent = '✖ ' + (s.error || 'failed'); return; }
      load();
    }).catch(() => {});
  }
  function downloadShowsCsv(rows) {
    const head = ['label', 'shows', 'which shows', 'tracks', 'on a list', 'now', 'last release', 'last release title', 'releases 2024', 'releases 2025', 'releases 2026', 'all on Bandcamp', 'location', 'Bandcamp', 'SoundCloud', 'Instagram', 'big label', 'label or person', 'note'];
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = rows.map((r) => [r.name, r.shows.length, r.shows.map((n) => '#' + n).join(' '), r.tracks, r.years.join(' ') || 'never', r.status, lastOf(r), r.bc && r.bc.lastTitle,
      yr(r, 2024), yr(r, 2025), yr(r, 2026), r.bc && r.bc.total, r.bc && r.bc.location, r.bandcamp, r.soundcloud, r.instagram, r.big ? 'yes' : '', KIND(r.kind), [r.handNote, r.note].filter(Boolean).join(' · ')].map(q).join(','));
    const blob = new Blob(['﻿' + [head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `community-lists-labels-from-shows-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  window.communityTabActivated = function () { if (!S.loaded) load(); else render(); };
  if (el('panel-community') && !el('panel-community').hidden) window.communityTabActivated();
})();
