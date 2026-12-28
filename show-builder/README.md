# modem show builder

The local tool for putting a modem show together and getting it onto the site:
scan new music → pick and order tracks → download, mix, make the cover → generate
the tracklist HTML for radioštudent → publish the show's page on the site. It also
holds the site-maintenance tools: SoundCloud links for Bandcamp tracks, and the
**Edit site** tab — how every show is tagged, doubled tags, and publishing those edits.

Runs on your own computer only (nothing here is public). Last big update: 2026-10-19.

---

## Best releases of 2026 published from the builder (2026-12-27)

- The list went on the site before its radioštudent post existed, straight from the Year-end list tab:
  `node scripts/add-list-from-builder.js --year 2026`, then `add-list-to-page.js --year 2026 --slug
  best-releases-of-2026 --name "best releases" --cover releases2026`, then the usual rebuild steps
  (build-track-index → apply-sc-matches → apply-overrides → apply-timestamp-edits → webpack).
- To change it later: edit the tab, run the same steps again (the date is kept). The record is in
  `builder-shows.json`, so a radioštudent scrape never replaces it.
- Known: build-track-index looks SoundCloud playlists up as tracks, so a playlist can get a wrong title
  in the search index (Blue:Gem OST, also in modem-247). The players are right.

## Muzik is now Xross (2026-12-28)

- The tag: overrides.json tagMerges "Muzik": "Xross". The rest (old Bandcamp address in links, headings and
  search text of shows 227, 237, 247, 250): `scripts/label-renames.js`, run by apply-overrides.js on every build.
  Another label that changes its name goes in the same two places.

## Community lists 2026 on the site (2026-12-28)

The same way, from the Community lists tab: `node scripts/add-list-from-builder.js --year 2026 --community`,
  then `add-list-to-page.js --year 2026 --slug modem-community-lists-2026 --name "community lists" --cover
  community2026`, then the usual rebuild steps. A list that comes later: put it in the tab ("formatted") and run
  the same steps again. Both the tab's "View on page" and this use `community.js` postPage().

## Year-end tab scroll bar + Bandcamp outages in Health (2026-12-27)

- Year-end tab: the page scroll bar kept coming and going on the Surface. `fitCols()` tries a height a
  little too tall first; that brought the bar in, which wrapped the header tabs and could leave the bar
  there with nothing to scroll. While the columns fit, `html.ye-fit` now turns the page scroll bar off
  (before measuring); a very low or narrow window still scrolls. It only showed in a real Chrome window,
  not in a headless one.
- Health: Bandcamp being down (5xx, no answer) or turning requests away (403/429) is reported as that,
  not as "needs a code fix" (`bcTrouble()` in `health.js`).

## Where we left off (2026-12-27: year-end list order + collaboration pills)

- **Year-end list HTML: names starting with a number come after Z** (0xygen, 103110), so the list
  opens with a letter (`listHtml()` in year-end.js).
- **Year-end lists on the site: a collaboration gets one pill per artist** (`eachArtist()` in
  src/archive.html): "Giant Claw & galen tipton" → two. Only when every part is an artist the
  archive already knows, so names that merely contain "&" / "and" stay whole. Also changes 10
  entries on the 2021, 2022, 2024 and 2025 lists. On the site from the next build.
- **Year-end list: labels on artists' own Bandcamp pages.** vic bang's "Oda" (Mondoj) and others said
  "self-released": the release was read without Bandcamp's label field. Now it is (`labelField()` in
  scan-bandcamp.js), for a new gather and "+ add"; the 7 affected picks of 2026 got theirs as edits.
- **An album's own cover on its player** (heavensouls' "cantu"): Bandcamp shows the current track's
  picture and has no setting for the album's. `ALBUM_COVERS` in src/archive.html (Bandcamp album id →
  picture) lays the cover over it, on the site's lists only — radioštudent's page still shows the track's.

## Where we left off (2026-12-26: the website background lines)

- **The dashed lines with circles behind the site** (`SwirlyLine` in src/index.html) were too
  long on big screens, bent oddly near the edges, ran off the screen, and the circles touched
  the dash before them. The shape is now made first and then put where all of it fits; every
  dash has its own equal slot and a circle replaces a dash, in its middle. Curves have a
  smallest radius, and a line doesn't cross itself or the other lines.
- Speed, number of dashes, how often circles come and the colours are as they were.

## Where we left off (2026-12-22, later: Sync works when both computers have new commits)

- **The Surface's Sync kept failing while the PC's worked.** (Matej: "on PC it says the sync
  is okay … here on the Surface it says there was an error with the sync".) The Surface had a
  commit of its own (the touch mode, committed that morning, not pushed) while the PC kept
  syncing, so both had new commits. Sync set its own files (year-end list, shared draft,
  community lists…) to GitHub's copies before pulling. That's fine while a computer is only
  behind, but a real merge refused it: "Your local changes to the following files would be
  overwritten by merge: community.json shared-draft.json year-end.json". It failed every
  time, and the touch-mode commit couldn't reach GitHub.
- Now (`mergeGitHub()` in sync.js) Sync sets those files back to this computer's last commit
  instead (their merged contents are worked out before and written right after, as always),
  then merges GitHub in: nothing to do, a fast-forward, or a merge commit. Where both sides
  changed one of Sync's own files, GitHub's copy is taken for the moment and the merged copy
  goes over it. A clash in anything else (the same lines of code changed on both computers)
  is backed out, nothing changes, and Sync says which file: "the same lines of … were
  changed on this computer and on the other one … ask Claude to sort it out".
- It went through for real the same afternoon: the builder was restarted (the yellow
  banner), its Sync on opening merged the touch-mode commit with the PC's 13 Syncs and
  pushed (`1122215`, `b66d614`). The PC just catches up with its next Sync.
- Tested in a throwaway copy against a stand-in GitHub, from that afternoon's exact state
  (17 checks): the Surface's case (merged, pushed, nothing left over), only behind (a
  fast-forward), both sides changing year-end.json, and a clash in README.md (stops, nothing
  changed, nothing pushed).
- Spares: Sync keeps GitHub's order of the spare tracks (as before). The Surface had only
  reordered them, so it now shows the PC's order.
- **No more builder window.** (Matej: "it appears as a separate window, which is sort of
  annoying. Could the terminal window … be silent?") The server now runs without a window:
  - `start.bat` starts it hidden. What it prints goes to `data\.cache\server.log` (the run
    before's: `server-previous.log`).
  - The desktop shortcut runs `start.bat` through `conhost.exe --headless` (Windows' console
    host with no window), so a start shows nothing but the browser tab. `make-shortcut.ps1`
    turns existing shortcuts into this form at every start, so the PC's shortcut changes by
    itself after a Sync and a restart.
  - "Restart the builder" (the banner / Health) goes the same windowless way (health.js
    `restart()`).
  - To stop it: Task Manager (see "Starting it"); it ends with Windows anyway.
  - `start.bat` takes the port from `PORT` (8090 when unset), and closes old-style server
    windows by their title only on 8090. While testing this, a test copy's `start.bat` on
    port 8097 closed the REAL builder by its window title. It was back three minutes later;
    no files were affected, but anything typed in the page in those minutes may not have
    been saved.
  - Tested on a copy of the repo on port 8097, watching every visible window on the screen:
    started like the shortcut and restarted from its page, no console window at all, the
    log written, the old run gone, the real builder on 8090 untouched (the same run before
    and after). `make-shortcut.ps1` on a copy of the real shortcut in a scratch folder:
    turned into the windowless form, nothing changed on a second run, a new one made on an
    empty desktop.

## Where we left off (2026-12-22: the Surface as a tablet — touch and upright)

Only the page changed (`public/touch.css`, `public/touch.js`, two lines in `index.html`, one
in `timestamps.js`); no server code. A builder that was already running shows its yellow
"new version" bar: reloading the page is enough, Restart the builder does no harm.

- **Touch mode switches itself on** when a finger is the main pointer (keyboard off or folded
  back) and off again with the keyboard: buttons 36–40 px, bigger tick boxes and fields, a
  thicker line to scrub a track by, bigger corners on a Mix clip (mute, ×, volume, fade dots,
  trim edges), and the things that only showed under the mouse are simply shown (the ✕ on
  "in 2026 ✔" and "by hand", the ↗ on a Year-end track). With a mouse or trackpad the page
  is as it was. By hand: add `?touch=1` (always on), `?touch=0` (always off) or `?touch=auto`
  to the address; it's remembered on that computer. The Covers layer list keeps the sizes you
  toned down on 10-24.
- **A narrow window (under 1250 px):** the twelve tabs no longer fit in one row — Sync and
  Start fresh were pushed off the screen. Now the title and Sync sit on one row and the tabs
  on a second row that scrolls sideways; the open tab scrolls into view.
- **Upright (under 1000 px):** Arrange's side box is a bar across the top that stays in view;
  with touch, a track's move / later / × buttons go on a second line so the name fields keep
  their room; the bar for ticked tracks sits at the bottom, by the thumb. Covers: the picture
  on top (it stays while you scroll), then Adjust, then the layers. Year-end list: rows were
  wider than the window and their buttons out of reach — fixed.
- **Community tables** scroll sideways inside their own frame when the window is narrower
  than their columns (the right-hand columns used to be cut off). Any window size.
- **Tracklist** stayed on "Loading…" when the page reopened on that tab — fixed.
- **Not changed:** reordering by drag in Arrange is still the browser's own drag (on touch:
  hold a row, then drag); the ▲▼ buttons are the sure way with a finger.
- **Checked** with screenshots at the Surface's sizes (768×1152 and 960×1440 upright,
  1152×768 and 1440×960 on its side) on a read-only copy; **not yet tried with real fingers**.

## Where we left off (2026-12-08: Sync runs by itself)

- **Why lists didn't show up on the Surface:** nothing was broken. They only travelled when
  **Sync** was clicked on *both* computers: the PC's Sync of 12-07 10:19 carried Ukiuki Atama,
  but the Surface hadn't synced since 07:07, and the PC hadn't synced s1m0nc3ll0's update.
- **Now the page syncs by itself:** a few seconds after it opens, when you come back to it
  (another window, the computer waking up), a minute after you change something that travels
  (community lists, year-end list, spares, the show), and every 10 minutes while it's open.
  Next to the button: "synced by itself 17:20". It waits while you're typing (20 s of quiet in
  a text field) and during a publish (the server refuses `/sync` then). An automatic one that
  fails only says so next to the button and tries again a few minutes later; the **Sync**
  button works as before. Tabs re-draw only when something came in.
- **The show between the computers is safer:** Sync used to keep whichever show was saved
  last, by the draft file's time, and the page saves on opening, so a computer opened with an
  old show could overwrite the other one's. Now:
  - `savedAt` in `data/current-draft.json` moves only when the show really changes
    (`draft-portable.js`: what the page fills in by itself doesn't count);
  - Sync compares both with the show as *this computer's* last Sync left it
    (`data/.cache/draft-at-last-sync.json`, git's copy before the first one): the computer
    that changed it wins; only if both did, the newer edit wins (`pickDraft` in `sync.js`).
- Tested with two builders syncing through a local copy of the repo: an old show on the
  "Surface" took the PC's newer one (not the other way round), a track removed there reached
  the PC, a community label added there showed up in the PC's open tab, typing held it back.

## Where we left off (2026-12-06: Spares)

- **Spares — tracks kept for a later show** (Download & Arrange, under "Your show"). A good
  week can bring more than the hour holds: **later** on a track (or tick several → **keep N
  for later**) takes it out of the show and into Spares; **↑ into the show** brings it back
  (at the end), now or in two weeks; × forgets it. Ctrl+Z undoes any of these.
  - Each spare shows where it came from (the show # it was arranged for, and the date) and
    its length; the sidebar shows the spares' total next to the show's.
  - The downloaded files simply stay in `downloads/` and the spares play from there. A
    spare the other computer kept shows "not downloaded here" until it's back in a show
    and you click **Download selected**.
  - **Start fresh leaves Spares alone**, and Scan marks a track that's in your spares
    ("⤵ in your spares"); ticking it there puts it in the show (and out of Spares).
  - Kept in `data/spares.json` (synced: per track, the newer change wins, so one put back
    into a show on one computer doesn't come back from the other) and
    `data/spares-local.json` (this computer's files per spare, git-ignored). Server:
    `spares.js`; Sync: `mergeSpares` in `sync.js`.

## Where we left off (2026-12-02, night: Sync of the Year-end list + Community lists)

- **Year-end picks had stopped travelling** (only since the morning of 12-02): `data/year-end.json`
  passed 1 MB, Node's default output limit for `git show`, so Sync couldn't read GitHub's copy,
  took that for "not on GitHub" and kept + pushed this computer's own. Fixed (`sync.js`: big
  buffer; a copy that's there but can't be read now **stops** the Sync with a message instead).
  Nothing was lost on the PC (its 54 picks = GitHub's).
- **Open tabs now follow a Sync**: before it, Year-end and Community lists save what's waiting;
  after it, they read the merged files again (`window.syncHooks` in index.html; also around
  Health's "Get the latest version"). Before, an open tab kept its old copy, and the next click
  saved it as the newest — undoing the other computer's picks.
- Sync no longer commits when nothing changed (it re-indented year-end.json every time; a tie
  between two equally old copies of a Community person/intro swapped back and forth).
- Tested with two builders + a fake GitHub (both machines' picks and people end up on both,
  shown without a reload; idle Syncs say "up to date").
- Community lists, "Still active?" + "From the shows": the row under the mouse lights up (blue edge); an invited row is green, and its "in 2026 ✔" turns into **✕ take off** on hover (asks first if they're already past "not asked yet" or have a list).
- **Still active?: add a label / friend by hand** (name, label/friend, any Bandcamp / SoundCloud /
  Instagram links pasted together; the label's own domain on Bandcamp works too) — looked up at once,
  marked "by hand" (hover → ✕ to take it out; past-list rows can't be). Kept in community-past.json →
  `manual` (community-manual.js): a "check again" and Sync both keep what was added / taken out on
  either machine. Already on a past list → refused with which list.
- Year-end: "+ add to the list" from a link was already there (field above the releases); it now
  warns when the release came out in another year.
- Year-end: an opened release (its ▶) ends with "only 3 of 12 tracks can be played · ↻ read it again": the
  page read fresh (POST /ye/rescan), tracks/length/type/date/cover updated, picks + shows + label kept.
  Gathering also re-reads a kept Bandcamp page with unplayable tracks once it is 12 h old (pre-orders:
  icfam "White Moon" was 3/12 for a month). On 12-02 also lovejector + Telegogue were stuck like that.
- **From the shows: ✎ opens a small form under the row** — Bandcamp, SoundCloud, label or
  **person** (friend), and a note of your own (shown under the name). Kept in community-shows.json →
  `fixed[key]` (was a bare Bandcamp address; old ones still read) and used by every "check again";
  Sync keeps the newer edit per label (with that label's row). SoundCloud-only labels show their
  uploads per year in orange. Filled in from Matej's answers (12-02): soak, Muzik (= Xross on
  SoundCloud), unseelie, LOM (zvukolom), glint, ost, Color:inc (SC), MirrorWorld, Bientôt Veuves,
  g_sv, glamer (glam3r — from its track's album, check), Kazumichi Komatsu (person = Madegg),
  M.M. Meaningful Music (person = Julek Ploski, SC), Ufonic (its Bandcamp = Shifted Sonic
  Encounters), We Time Audio House (SC), Yegorka (yegork4), YEAR1000 (year0001); Music Package
  (Bandcamp gone) + Puro unknown — notes only.
- Invites & lists → "where": **instagram (h.265_)** and **instagram (modem)** instead of one
  "instagram" (a row that still has the old plain one keeps showing it until it's changed). Next to it
  a small **"their name there"** field (`whereNote`): their name / account on that platform (searchable).
  Also **telegram**.
- **2025 = Matej's "2025 list of lists" index** (pasted 12-03), imported into data/community.json["2025"]
  (57 names; `record` set, so its Post HTML has no "Put it on the site"). Read as: "sent" = asked,
  "DOWN" = said yes, "cant" = said no, no mark = not asked; "ig thru main" = instagram (h.265_), "thru
  modem" = instagram (modem), "fb X" = messenger + X. On the published 2025 list → published (all 25 of
  the list are in the index); DOWN but no list → "said yes"; only sent → "no reply". The index's own
  words are kept in each one's notes. (ArachNE in the index = ArachHE, arachhe.bandcamp.com.)
- **Other years show up next to the same name**: in a year's invites a small "'25 ✓ / said yes / no
  reply" badge (hover = where + who + how it went); in "Still active?" and "From the shows" a line
  under the name ("'25: messenger · Tomas Slunsky — list ✓"). "+ invite" from those tables now fills
  where / their name there / handle from the last year, and notes how that year went. 2026 rows that
  had no "where" yet got 2025's (21 rows; the ones already filled were left alone).
- Invites & lists rows have a **BC / SC** column: the person's own Bandcamp / SoundCloud (set in ✎ list),
  else the same name's from "Still active?" / "From the shows" (dashed outline = borrowed); a "+" when
  there are none opens ✎ list to add them.
- **Statistics** (5th view, `community-stats.js`, `GET /cl/stats`): read fresh from the archive every time —
  every list post 2017– (best-of-2017, best-labels-of-*, modem-community-lists-*) per label / friend:
  years they made a list, times their releases were picked in the others' lists (the "(Label)" after a
  pick; "from X / Label" and "A / B" split; their own releases on their own list counted apart as
  "own"), modem's own best-releases picks, modem shows (all years), this year's invite. Filters: made a
  list / picked 2+ / everyone; click a row = per-year picks with links; CSV. Years not in the archive
  yet come from this tab's formatted / published lists. Pick lines without a "(Label)" aren't counted.
- Post HTML → **View on page ↗** (`POST /cl/view`): the post as the site will show it, before it's on
  radioštudent — the same HTML read by the site's own scraper (`parsePage`) as a record
  `modem-community-lists-<year>-preview`, served only by the local preview (site-tools.js swaps it into
  `/assets/modem-archive.json` there); nothing in src/ or docs/ changes. No cover (that comes from radioštudent).
- 2026-12-04: **s1m0nc3ll0's list** (the first) formatted: labels from each release's own Bandcamp
  (JSON-LD publisher / recordLabel) or SoundCloud (label_name / ℗ line); artist's own page with no label = "self-released".
- **View on page** also fetches each name's small heading picture (`list-logos.js`: Bandcamp "about" photo,
  else SoundCloud avatar — the same as scripts/build-label-logos.js) into src/assets/label_logos +
  label-logos.json; the preview serves them from src/, the next build copies them to docs/ (both count
  as publish output in repo-changes.js). An **empty line** in a list's picks = `<br>&nbsp;` at the end of
  the line above (the site's scraper drops empty paragraphs).
- **On the Surface:** Sync, **restart the builder**, Sync again — *then* touch the Year-end list
  (the first Sync still runs the old code).

## Where we left off (2026-12-02, evening: yt-dlp on the desktop)

- **Health → Downloads was red on the desktop: Bandcamp failed with "Impersonate target
  firefox is not available".** The desktop's Python is 3.10, so the newest yt-dlp it can get
  is 2026.10.21, and that one only works with curl_cffi 0.10–0.16. "Update yt-dlp" ran
  `pip install -U … curl_cffi`, which put in curl_cffi 0.17 → yt-dlp called it
  "unsupported" and couldn't pose as Firefox. (The pip error Matej saw first, "Cannot
  uninstall requests 2.32.5 … no RECORD file", was a leftover folder from an earlier update
  that stopped halfway; removed.)
  - Fixed on the desktop: curl_cffi 0.16.3; Bandcamp reads again (tested).
  - The button now runs `pip install -U "yt-dlp[curl-cffi]" requests`: yt-dlp's own
    option, so pip only picks a curl_cffi that yt-dlp supports.
  - **The builder now uses the newest Python 3.11+ on the computer** (`python.js`: the `py`
    launcher's list, skipping copies embedded in other apps like ComfyUI; `MODEM_PYTHON`
    overrides it), not whatever "python" is. The desktop had a Python 3.13 next to the
    3.10 all along; yt-dlp 2026.11.23 + curl_cffi 0.17 are installed there, and Health →
    Downloads is green (SoundCloud + Bandcamp tested). The 3.10 and the other tools on it
    are left as they were.
  - Health no longer offers "Update yt-dlp" when Python is too old for a newer yt-dlp (it
    couldn't do anything); it says Python is the fix.
  - On the Surface: after Sync + restart, if Health says yt-dlp isn't installed, its
    button installs it into the Python the builder now picks.

## Where we left off (2026-12-02, later)

- **Community lists → From the shows** (Matej: "add these to a separate list in the
  builder … the same stats + links + whether they have ever been featured in these best
  label lists"). Every label tagged in the last two years of shows (#201–#252: 133 labels),
  with how many shows and tracks, **on a list** (the years it was on a best-labels /
  community list since 2017, or "never"), and the same Bandcamp numbers as "Still active?"
  (now, last release, releases '24/'25/'26, all on Bandcamp, where) + BC / IG links.
  - Starts with "never on a list only" ticked and big labels (Warp, Hyperdub, RVNG…)
    hidden; sort by any column; "+ invite" puts a label on this year's invites ("never on a
    list, played in 7 shows"); "⬇ spreadsheet"; "↻ check again" (~3–5 min,
    `community-shows.js`).
  - Its Bandcamp: the one from the lists, else the label page of its tagged albums, else a
    guess by name (shown as a dashed **BC?** — check it). ✎ sets it by hand; that link is
    kept for every later check, and Sync keeps hand-set links from both computers
    (`data/community-shows.json`, Sync's own file).
  - "Ever on a list" matches each list heading by name, by the name in brackets ("Awe IX
    (Quantum Natives)") and by the heading's own Bandcamp page.
  - Bandcamp answered "too many requests" after a few hundred quick lookups today: both
    checks now wait 0.6 s between requests and retry after 10 / 30 / 60 s.

## Where we left off (2026-12-02)

- **Year-end list: clicking a song no longer makes the list jump.** While the next song
  loaded, a short "loading…" line stood in for the player (46 px), so everything below
  jumped up and then down again. Now a greyed player of the same size stands in. Measured
  on a test copy: the track list moved 29 px before, 0 px now.
- **New tab: Community lists** (the yearly lists by labels and friends; until 2024 "best
  labels"). Three views:
  - *Invites & lists*: one row per label/friend for the year: name, where you asked them
    (Instagram, Messenger, SoundCloud, mail, Discord, Bandcamp, WhatsApp, in person,
    other), their handle or link, the status (not asked yet → invite sent → said yes →
    list in → formatted → published, or said no / no reply) and notes. The chips on top
    filter by status and show the counts. "+ last years' people" adds everyone from the
    past lists who still puts out music, with their Instagram from Bandcamp where it's
    listed. "✎ list" opens a person: paste their list as it came on the left; the
    formatted picks go on the right, one per line, `Artist - Title (Label) | link`.
  - *Post HTML*: everyone at "formatted" or "published", A–Z, in the shape of the 2025
    post (`Name ////` + picks), with Copy HTML and a preview. The first line can be edited.
  - *Still active?*: the 43 labels/friends of the 2022–2025 lists, with their Bandcamp
    releases per year (Bandcamp's own discography data), SoundCloud uploads, last release
    and active (something out in the last 12 months) / quiet (12–24) / gone. Sort by any
    column; "↻ check again" re-reads everything (~1 min, `community-activity.js`);
    "⬇ spreadsheet" saves it as a .csv for Excel. "+ invite" adds one person to the year.
  - Saved on every edit to `data/community.json` (a copy a day in
    `data/.cache/community-backups`). Sync carries it **person by person**: the newer edit
    of each person wins, so the two computers can work on different people between syncs.
    `data/community-past.json` (the activity check) also syncs; the newer check wins. Both
    are Sync's own files, so they don't block a publish.
  - Tested on a test copy: adding 40 people at once, statuses, the list editor, reload
    (everything was still there), the post HTML, sorting, the server routes.
  - *Post HTML* → **Put it on the site** (Matej: "a button in the interface that would
    allow me to push"): once the post is up on radioštudent, paste its address and press
    "Build the site with it". The builder reads just that post (`scrape-modem.js --shows
    1-0 --lists <slug>`), adds "community lists" to the year's column on the year-end lists
    page with the post's picture (`scripts/add-list-to-page.js`, makes the year's column if
    needed), and rebuilds. Then: "Look at it first" (the local preview), "Confirm & push"
    (the usual push; everyone at "formatted" becomes "published") or "Discard" (the site
    files go back as they were). Tested on a test copy with the 2025 post (pushing to a
    fake GitHub): a new 2026 column, adding to an existing year, Discard (nothing left
    behind), Confirm & push (one commit). Gotcha found: on a copy without the git-ignored
    `scripts/sc-match-candidates.json`, any rebuild drops ~6 SoundCloud players — check
    "what changes" before pushing from a computer that might not have it.
  - After Sync, restart the builder (the yellow banner says so) and reload the page.

## Where we left off (2026-11-20)

Three things Matej asked about the same morning.

- **Scan keeps its results.** "Why don't the scan section's scans stay there even if I
  refresh the builder?" They only lived in the page. Now each scan is kept on this computer
  (`data/last-scan.json`, git-ignored, not synced), and the Scan tab shows the last one when
  the page opens: "47 items since … · last scan Fri 20. 11., 08:12 (Scan again for new
  ones)". Tracks used in a show since are left out, and "played before" is checked again.
  Server: `/scan` keeps it, `/scan-last` gives it back.
- **Year-end list: an album put up as a SoundCloud playlist counts.** ant. adventure's
  "The broken umbrellas trick" (6 tracks, played in 248) is a plain playlist, not marked as
  an album, so its track counted as a single and was hidden. Worse, SoundCloud's own "in
  playlists" for that track leaves the artist's playlist out. Now Gather also looks at the
  uploader's own playlists (`scOwnPlaylistOf()` in year-end-releases.js): a playlist of 2–40
  tracks that holds the played track, with only the uploader's own tracks, counts as the
  release (the smallest one if several). Its type comes from its tracks, as the account's
  own, so "ant. adventure.ᐟ", "… mouseman" and "… porkbelly" on one playlist make an EP,
  not a compilation. 2026 gets 6 such releases instead of 6 singles: ant. adventure – The
  broken umbrellas trick (EP), Proc Fiskal – Canticle Hardposte (EP), 7ofspa – Scape In Blue
  (EP), 23.558x23.558 – its 23 clips man (LP), Andrew Snakez – dj poolboy 2026 (EP), io; i 2 –
  all (LP; maybe "everything I've uploaded" rather than an album: ✕ it if so). Nothing else
  changed. A single picked before that is now part of such a release passes its pick (and
  its place in the list) on to it. An account's playlists are cached for a week. The
  release a pasted track link belongs to (+ add to the list) is found the same way.
- **Year-end search finds things.** "computer man ant. adventure" didn't find The recluse.
  It was already #20 in the list, the search only looked in the view shown ("to do"), it
  matched the typed text as one piece, and only one of its tracks names ant. adventure. Now
  the search takes every word, in any order, at the start of a word anywhere in a release:
  the title, artist, label, account, its tracks' titles and artists, and the names the shows
  credited its tracks to (`credits`, new from Gather; show 250 credits The recluse's track
  to "Computer man & ant. adventure.ᐟ"). Case, accents and punctuation don't matter, and
  neither do letters dressed up as others (later the same day, Matej: "𖥠 ⚙︎ 𓊆⌖bøne⚕prøtrusiøn⌖𓊇
  ⚙︎ 𖥠" should be found with "bone"): ø ł đ ß æ, small capitals (ʙᴏɴᴇ), styled letters
  (𝖇𝖔𝖓𝖊, ｂｏｎｅ, ⓑⓞⓝⓔ), emoji letters (🅱🅾🅽🅴, 🇧🇴🇳🇪), and Greek or Cyrillic letters used as
  Latin ones (ΛPHEX, ΣTERNAL, вопе) count as the plain letter, in the names and in what's
  typed. Hieroglyphs, sigils and symbols around a name (𓊆, 𖥠, ᐟ, ⌖) count as spaces, so that
  name reads "bone protrusion" (`FOLD` / `searchKey()` in yearend.js; 36 checks). (That
  artist was played in show 209, March 2025, so is on 2025's list, not 2026's.) While
  searching it looks through every view, singles and older releases. Each row says where it
  is (#20, out), and a line says how many were found. "computer man ant. adventure" now finds
  The recluse, Psychosomatic piano-person and the I am evan single.
- **Scan: an album with some of its tracks picked shows it.** (Matej: "if a single track from
  an album is selected the album's tick box also indicates it with a colored frame and a
  black dot".) An album's or playlist's box gets a blue frame with a black dot, not a
  tick, while some of its tracks are in "Your show" but the release itself isn't. Hovering it
  says how many ("2 of its 9 tracks are in your show…"). It works with the album collapsed
  too, and follows every change to "Your show": a track removed in Arrange, undo, Start fresh.
  The whole release ticked is a plain tick as before. Tracks picked from a release's list now
  remember it (`fromRelease`); older picks are found by the album id, the track ids or a
  SoundCloud set's group. `refreshScanTicks()` / `pickedTracksOf()` in index.html, run from
  renderSelected() and after every redraw of the Scan list. Checked: the three looks drawn by
  Edge, and the counting (15 checks, the functions as written in index.html).
- **Scan: a double-click opens an album, ▸ is bigger.** (Matej: "double clicking on an album
  should open it up in the same way as that dropdown arrow … it shouldn't open a SoundCloud or
  Bandcamp embed".) A double-click on an album's or playlist's row opens or closes its track
  list, like ▸. It used to open the platform's player. A track's row (a single, or one of an
  album's tracks) still plays its small preview.
  - On an album's cover, a single click still opens the player, after a moment (0.3 s), so a
    double-click there opens the track list without the player popping up.
  - A double-click on ▸ or ▶ counts as one press (▸ used to open and close again).
  - A double-click no longer selects the row's text.
  - ▸ / ▾ are bigger (32 px in a 30 px button, was 17 px), with a grey hover area.
  - Tested with real double-clicks in Edge (headless) on a copy of the builder (15 checks):
    title, cover and ▸ of a playlist, single clicks, a single track's row and cover.
- **Year-end list: the show being built counts too.** (Matej: "it should not wait until a
  release is published in a show … it could also add albums that are part of the current
  show build".) Gather now also reads the draft (`showInTheWorks()` in year-end-releases.js:
  current-draft.json, or Sync's shared-draft.json when newer). Its tracks go through the same
  lookups as a show's, and the artists and labels typed in Arrange count like a show's tags.
  That happens when its air date is in the year and that show number isn't on the site yet:
  once published it comes from the archive, so nothing counts twice.
  - Its plays say **#252 being built** (a yellow tag), and the status line reads "466
    releases from 23 shows + modem 252 (being built)".
  - For 2026 that added 7 LPs/EPs (bone protrusion's ຟɧi๓Şiፈ, tau contrib's myriad sparkle,
    Paper town, iyrliaes' Every Orchard Today, Mordul Vaga's Cards, a1d's [eee3]-instrumental
    split, Giovanni Lami's Fantarombo) and 18 singles. Picks untouched.
  - **The tab gathers again by itself** when it's opened (or shown again, or the year
    changes) and the draft changed since the last gather, the show being built is gone
    (published, or Start fresh), or a new show of the year is on the site (`/ye/stale`;
    Gather keeps `draftShow` and `draftSig`). With the lookups cached it takes seconds. At
    most once a minute; never while a gather runs.
  - **Sorted by "played most recently", an artist's releases aren't grouped:** each stays at
    its own show. "group by artist" is greyed out then, and comes back as it was for the
    other sorts.
  - Tested: a gather of 2026 into a copy of the year-end file (only additions, the 252 plays
    marked, 252 not counted as published, picks untouched), and the tab in headless Edge on
    a copy of the builder (10 checks: it noticed the draft and gathered again by itself in
    3 s, "bone" finds the EP marked "#252 ×2 being built", the sort shows 252's releases
    first with no groups, grouping back for "most played", no new gather when nothing
    changed).
- **Before using it:** restart the builder, then **Gather** once in the Year-end list tab (it
  keeps your picks; the lookups are cached already, so it takes seconds).
- Tested: two gathers of 2026 into a copy of the year-end file (only those 6 singles went,
  only those 6 playlists came, no other release changed type, the list's order unchanged, a
  pick planted on the cyclops house single moved to the EP at #5), the search code as written
  in yearend.js against that data (8 checks), and a real scan on a copy of the repo with its
  own builder (kept, git-ignored, back after a reload, a used track left out).

## Where we left off (2026-11-11)

- **Covers: the layer list scrolls straight away with the trackpad.** (Matej: on the
  Surface's trackpad the list started moving late or in jumps.) Cause: the brightness bar in
  each layer card is drawn after the big cover canvas, so the browser split the list across
  several drawing layers. A scroll starting over it had to ask the page "what's under the
  pointer?" first. Whenever the page was busy, the scroll waited. The page is busy for a
  while after every edit, redrawing the cover with all its layers (120–130 ms here with 20
  layers, longer on the Surface). Now the list keeps everything it draws to itself
  (`isolation: isolate` on `.cover-layers-scroll`), and the browser starts the scroll
  without asking.
  - Measured on a test copy with 20 big covers, a page busy for 600 ms: the scroll started
    ~590 ms late before, 0–9 ms now, at nine spots on the list, in the touch-screen and
    mouse layouts.
  - A swipe's glide now stops at the list's top and bottom instead of carrying on into the
    page (`overscroll-behavior: contain`).
  - The list's thumbnails are small 64-px copies (`coverThumb()`), made once from the cover
    the canvas loads anyway. It used to show the full covers (often 2000+ px) at 28 px, so
    each row scrolling into view had its whole cover decoded again: 246 ms of decoding per
    scroll, now 1 ms. They look the same.
  - Checked after the change: brightness handles (and their numbers), select, M/S, ⇑▲▼⇓,
    the grip drag, and the cover still draws.
  - After Sync, restart the builder (the yellow banner says so) and reload the page.

## Where we left off (2026-11-08)

- **A publish that stops on stray changes can be sorted out on the page.** Show 251's
  publish stopped on three code files I (Claude) had changed the day before and not
  committed. The page only listed them and said to use git. (Matej: "is there a way to avoid
  these kinds of issues and address them from the interface?") Now, when Run publish
  pipeline, Publish site edits or Put it on the site stops on changes it didn't make, it
  lists them in three groups:
  - **Builder code** (show-builder/, scripts/): changed here and never committed. Usually
    **commit**. **Commit all N code files** does them at once.
  - **Website or repo files** (src/ pages and the rest): commit only if the change is meant
    to go on the site, else put it back.
  - **Made by a publish run** (e.g. the archive with a year-end list in its changes):
    **put back** only, never committed on its own.
  - Every file: **show** (the changes, coloured), **put back** (to the last commit; first
    a copy goes to `data/.cache/put-back/<time>/`, as the file was plus a patch, the last
    30 kept).
  - When the list is empty, the publish carries on by itself.
  - A commit is not pushed. It goes to GitHub with the next Confirm & push or Sync.
  - Code: `repo-changes.js` (server, `/repo-changes/*`), `public/repo-changes.js` (the
    list). `EXPECTED_DIRTY` / `LIST_SLUG_PATTERN` moved there from server.js, unchanged.
- **Health warns first.** "This copy of the builder" turns amber when builder code was
  changed on this computer and not committed: a publish would stop on it, and the other
  computer doesn't get it. **Commit them** commits it. (scripts/approvals.json doesn't count:
  it's meant to wait for the next publish.)
- **"Restart the builder" is more accurate.** It used to compare commits. Committing code
  the builder already runs then asked for a restart, and code changed while it ran but
  not committed went unnoticed. Now it compares the code as it was on disk when the
  builder started (`git stash create`, which touches nothing) with the files now.
- **And so it doesn't happen again:** a `CLAUDE.md` in the repo tells Claude to commit
  builder code changes when they're done.
- Tested on a throwaway copy of the repo, with its own builder on another port (40 checks):
  the three refusals, show / commit / put back for changed, new, staged-only files and new
  folders, the refusals (publish outputs, a file no longer changed, paths outside the
  list), the backups, Health's warning and Commit them, and the restart check.

## Where we left off (2026-11-07)

- **Bandcamp downloads work again.** Bandcamp started answering yt-dlp with a "Client
  Challenge" page (a bot check), so every Bandcamp download failed ("download failed"; Health:
  "no impersonate target is available"). SoundCloud wasn't affected. yt-dlp's own retry poses
  as Chrome, which Bandcamp challenges too; posing as Firefox gets through (yt-dlp issues
  #17618 / #17822). So `modem_download.py` now reads Bandcamp links posing as Firefox
  (`opts_for()`, `BANDCAMP_IMPERSONATE`). That needs the `curl_cffi` package.
  - Surface: curl_cffi 0.17.0 installed (it has a native ARM64 build). Tested with "bun":
    the whole track (12:40) and its cover.
  - Desktop: after Sync and a restart, Health's Downloads row says a part is missing. Press
    **Install the missing part**. "Update yt-dlp" now installs curl_cffi as well.
  - Health's Bandcamp download test poses as Firefox too, the same as the downloads.
  - If Bandcamp starts challenging Firefox as well, the Downloads row turns red again. Try
    "Update yt-dlp" first, or another browser from `python -m yt_dlp --list-impersonate-targets`
    in `BANDCAMP_IMPERSONATE`.

---

## Where we left off (2026-10-24)

**New in Download & Arrange (later the same day):**
- **Tick several tracks, move them together.** Each row has a tick box (shift-click ticks a
  range). A bar appears above the list: ⇑ ▲ ▼ ⇓ move all the ticked tracks as a block,
  "gather" puts scattered ones next to each other, "remove N", "untick" (or Esc). A ticked
  row's own ▲▼ buttons and dragging a ticked row move the whole group too; Alt+↑ / Alt+↓
  as well. Ctrl+Z undoes it like any move.
- **Download only what's new.** "Download" now fetches only the tracks that aren't
  downloaded yet (new ones, or ones that failed) — the button says how many ("Download 1
  more track", "All downloaded ✓"). Tracks downloaded before are left exactly as they are
  (before, every click re-read all of them, and an album trimmed with "keep only this" came
  back whole).
- **One dead track no longer stops a download.** A track deleted from SoundCloud made
  `modem_download.py` crash and skip everything after it; now that one says "download
  failed" and the rest download.
- **Each track's length** on its row, on the right, in the normal and the compact view (the
  same numbers the "Show length" total adds up; "–:––" while unknown). A length that's
  missing is now read from the downloaded file first — so a track deleted from SoundCloud
  since still has one, and an album trimmed to some of its tracks counts only those.
  Tracks downloaded just now get theirs straight away.
- **Mix tab: sharper waveforms, steadier dragging, zoom that stays put.**
  - Waveforms: ~200 points per second (it was 800 per whole track — blocky once zoomed
    in), both channels, peaks plus a brighter loudness "body", drawn at the screen's real
    pixel density (sharp on the Surface), every pixel taking the loudest moment under it
    (zoomed out it used to skip peaks). Long clips are drawn in 2048-px tiles (a canvas has
    a size limit). Titles have a dark outline so they read over the waveform.
  - Dragging a clip: a 3-px dead zone (a click never nudges it), the clip follows the
    pointer once per screen frame, it snaps to other clips' edges, the playhead and 0:00
    within 8 px — a yellow guide line shows where — and Alt held places it freely; lanes
    swap live as it passes another clip. Dropping no longer rebuilds the whole timeline
    (every clip and waveform) — just repositions (≈0.1 ms instead of ≈8 ms per drop); the
    undo step is taken at the drop and only if something moved. Trims redraw the waveform
    once per frame.
  - Zoom (Matej: "it always transports us randomly"): the wheel over the ruler, Ctrl+wheel
    or a trackpad pinch anywhere, and touch pinch keep the moment under the cursor where it
    is; + / − keep the middle of the view in the middle. Before, the wheel measured from the
    ruler — which scrolls with the timeline — so the scroll was counted twice and the view
    jumped; + / − jumped to the playhead. While zooming the waveforms stretch, and they're
    redrawn sharp 0.16 s after.
  - The mix is no longer rebuilt on every change in Arrange when it didn't change.
  - **Edits are heard while it plays** (Matej: "its position in the audio only updates if i
    pause and play again … like this works in ableton"). Playback keeps each clip's own
    audio source; when a clip is dropped somewhere new, trimmed, faded, muted, removed,
    added or undone while the mix plays, `mixResync()` replaces just that clip's audio from
    where the playhead is (a 15 ms crossfade, no click) and leaves the rest playing. Mute
    used to stop and restart the whole mix. Also fixed: after Play from the middle, clips
    already under way started ~0.1 s ahead of the others.
  - **Each track's own volume** (Matej: "making individual songs louder or more silent"):
    the "0 dB" tag at a clip's bottom-left — drag up/down (0.25 dB per pixel, Shift 0.05),
    mouse wheel (0.5 dB a step), double-click = back to 0 dB; −30 … +12 dB. Heard at once
    while playing (its own gain stage, no restart), in the export too, undoable. The
    waveform grows/shrinks with it, and turns red along the edges where a boost would push
    it past full scale (it would distort — turn the others down instead). Saved as
    `gainDb` on the clip.
- **Mix export: a progress bar, and the page no longer freezes.** The mp3 encoding (and
  the wav writing) ran on the page itself — a 9-minute test show froze the page for ~18 s
  of a 19 s export. Now the rendered mix goes to a Web Worker (`public/mix-export-worker.js`,
  lamejs loaded there) 10 s of audio at a time; the bar shows "putting the mix together…"
  (the render, via the offline context's suspend points, 0–30%) then "encoding mp3… 56% ·
  about 11 s left" (30–100%, time left from the encoding pace), with Cancel. Same files
  as before (byte-for-byte the same size); falls back to the old way only if a worker
  can't start.
- **Covers on a touch screen** (any-pointer: coarse — the Surface; a mouse-only computer
  keeps the compact look): 28-px M/S/move/× buttons (the move buttons on a second row),
  slightly bigger thumbnails, luma-key bar and handles, 26-px sliders — first 36/32 px,
  toned down the same day ("too big"). Always: an invisible bigger grab area on each
  luma handle; a grip ⠿ on each layer that reorders with a finger, pen or mouse (the
  browser's drag-and-drop doesn't work with a finger); a double tap on a luma handle
  splits/joins its feather; erasing with a finger no longer scrolls the page.
- **Covers: a soft eraser.** A "soft" slider beside the eraser size (0 = hard … 100 = fully
  soft, 70 by default): each stroke is laid as soft dabs (a cached radial fade per size and
  softness) every quarter radius, so quick strokes are one smooth band — the old eraser
  left a row of circles on a fast drag. Strokes made before keep their look (points
  without `s`).
- **Covers: ◀ ▶ beside Contrast, Lightness and Saturation** — a click = one step (Shift:
  10), held = keeps stepping (after 0.4 s, ~16 a second), Enter/Space on a focused arrow
  too; one undo step per press, nothing at the ends of the range. (The rows are no
  longer `<label>`s — clicking a label's text would have pressed its first arrow.)
- **Covers tab: mute and solo per layer.** M hides a layer, S shows only the soloed layers
  (several can be soloed; Ctrl-click S = only this one; a soloed layer that's also muted
  doesn't count). Hidden layers are dimmed in the list. The export is what you see — its
  message says when layers are hidden. Saved with the draft (`muted`/`solo` on the layer),
  undoable.
- **One heading for one artist's tracks in a row.** Tracks next to each other whose heading
  would be the same name (the same artist — or the same label, when that's the heading)
  now share ONE heading, even off different releases, like tracks off one release always
  did: in Arrange (a bar "4h4 · same artist · one heading for 3 tracks"; change it in the
  tracks' own fields — they keep their label fields), in the HTML, the artist list
  ("4h4 [ Label One, Label Two ]"), the Preview and the site's tags. Each track's own label
  is still tagged/credited. Editing a name re-groups when you leave the field.
  (`releaseRuns()` / `runHeading()` / `groupRuns()` in generate-html.js, copied in
  public/index.html.)
- **Labels filled in from Bandcamp.** Scans now read each release's label: Bandcamp's own
  label field when it's set (e.g. "Drag City Records"), else the name of the Bandcamp page
  the release is on when that isn't the artist's own ("Artetetra", "mappa", "katharsis") —
  the artist's own page means self-released, no label. SoundCloud reposts get the
  uploader's "record label" field when filled in. Tracks picked before get looked up once
  (`/release-label`); a label typed or cleared by hand is never overwritten. First real
  scan: 16 of 23 Bandcamp releases came with a label. Album/compilation tracks now also
  carry their own artist from the release page.
- **The HTML box can be edited by hand** (Matej asked twice; first it stayed read-only).
  An edit shows "✎ Edited by hand", is saved (`htmlEdited` in the draft, travels with
  Sync), and is used by the Preview, "Compare with radioštudent" and a publish:
  `add-show-from-draft.js` gives the site's page exactly the edited HTML, so radioštudent
  and the site match (the tags still come from "Your show" — it warns if the edited HTML
  has a different number of headings). Generate HTML asks before replacing hand edits.
- **Full-size players for one artist's tracks under one heading.** Small players packed in
  one paragraph are now only for tracks off ONE release (an album or compilation — the
  radioštudent precedent). One artist's tracks off different releases (and your own
  groups) get full-size players, each in its own paragraph under the shared heading
  (Matej: "they should all be full sized"). This also stops double pills on the site: a
  packed paragraph is read as a compilation, and the site then adds a chip per track's own
  source artist (e.g. a SoundCloud account name beside the artist's tag); unpacked, the
  heading's tags are all it shows — one pill per artist.
- **The artist list: editable by hand, and label first.** Like the HTML: "✎ Edited by
  hand", kept (`artistList` / `artistListEdited` in the draft, synced), Generate artist
  list asks before replacing it; Start fresh clears both. The order is now "Label
  [ Artist ]" wherever there's a label (it followed the heading, so an artist-headed track
  came out "Artist [ Label ]"): a co-release = "A / B [ Artist ]", one artist on several
  labels = a line per label, no label = the artist alone, a compilation or your own group
  without labels = "Heading [ artists ]" (`creditLines()`).
- **Show 250's "Computer man" fixed, and the rules written down** (section "The rules"
  below). Bandcamp gave that artist's name with invisible direction marks in it, and the
  group heading came from it. So the heading didn't match the artist "Computer man": it was
  tagged as a label, and the artist list read "Computer man [ Computer man, ant.
  adventure.ᐟ ]". Now:
  - names lose those marks when scanned (`cleanName()`);
  - names are compared ignoring case, spaces, accents and styling punctuation
    (`nameKey()`) everywhere it matters: grouping, label or not, duplicates;
  - a heading that is one of its artists, or a track's whole credit ("A & B" over a duo's
    tracks), is never a label;
  - a label field holding the artist's own name adds no label.
  Matej's saved HTML for show 250 was edited by hand before the full-size fix, so it still
  had the small packed player until Generate HTML is pressed again.
- **"Restart the builder" banner (2026-10-25).** The Surface's next Sync (a79bb12) still
  had the hand-edited HTML, unchanged. And Sync had pulled the new code without saying
  anything, while the running builder keeps its old code until it restarts. Generate HTML
  on that old server would have made the old small player again. Now:
  - the server knows which builder code files changed since it started (`codeChangedSince()`
    in health.js; Sync's data-only commits don't count);
  - Sync says so, and the page shows a yellow banner with "Restart the builder" (on load,
    after Sync, and again before Generate HTML);
  - Generate HTML on an out-of-date builder asks to restart instead of making old HTML;
  - a server older than the page doesn't know the question (404), which counts as out of
    date too: the Surface's next pull lands exactly in that case;
  - Health's own "restart needed" now uses the same test. It used to compare commits, so a
    data-only Sync asked for a restart.
- **Still small after that (2026-10-25, 0a83f4e).** Matej synced first, then restarted and
  generated, so that sync couldn't show the result. Two easy-to-miss spots got fixed:
  - after a restart that Generate HTML asked for, the page reloaded and waited for a second
    press. Now it carries on by itself: the Publish tab opens, and Generate HTML asks about
    the hand edits as usual (a `sessionStorage` flag);
  - the Preview of hand-edited HTML now says on top that it shows the HTML exactly as saved,
    without changes or builder fixes since.
  Each Sync now also records `builderRunning` in the shared draft: the version the
  syncing machine's builder started on, which it runs until it restarts. That shows from
  here whether the Surface restarted.
- **The modem icon (2026-10-25).** The builder's browser tab and its desktop shortcut show
  the website's icon. `public/favicon.ico` is `src/assets/modem.ico` (32 px) in six sizes,
  16 to 256 px, enlarged pixel-sharp, so it stays crisp on the Surface's screen. It's a
  plain file, so a running builder serves it as soon as a Sync brings it, with no restart.
  The page asks for `/favicon.ico?v=2`, so a browser that remembered "no icon" asks again.
  The first version served it from a server route, which the Surface's still-running old
  builder didn't have. Desktop shortcut: `start.bat` now runs `make-shortcut.ps1 -FixOnly`
  in the background each time the builder starts or restarts. It gives every desktop
  shortcut that starts `start.bat` the icon, whatever its name, and refreshes Explorer's
  icon cache when it changed one. The Surface's shortcut stayed blank, since that needed a
  double-click there, so now a Sync plus a restart is enough. `make-shortcut.bat`
  (double-click) also makes a "modem show builder" shortcut when there's none. Tested on
  scratch folders (a renamed shortcut gets the icon, others are untouched, a second run
  changes nothing) and the `start.bat` line on its own (it runs in the background; the
  batch carries on at once).
- **"Look for the show on SoundCloud" (Publish, 2026-10-25).** Matej: re-run the search
  for the show's upload by hand, so its player is on the site right away instead of after
  the Monday/Tuesday automatic update. From SoundCloud only ("source the tracks from
  soundcloud"); radioštudent's broadcast mp3 stays with the automatic update.
  - It looks at soundcloud.com/modemodemodem/modem-N, the address the site expects (the same
    lookup as the update: `scripts/backfill-show-audio.js --show N --check`).
  - It says whether the site already has the player, or that the show isn't on the site yet
    (then the publish pipeline finds the upload itself).
  - Not found: it lists the account's newest uploads. If one has the show's number but
    another address (e.g. modem-252-1), it says to change the address on SoundCloud, since
    the site only finds modem-N.
  - "Put it on the site": the same script with `--show N` fills in the player and rebuilds
    `docs/`. Then the usual review ("modem-249: soundcloud") → Confirm & push, or Discard.
    The review comes back after a page reload. Site edits saved but not published yet go
    along (built in and listed), since a push would commit them anyway.
  - Server: `/show-audio`, `/show-audio-run` (publish job kind `audio`); `/publish-push`
    commits "modem-N: full-show SoundCloud player via show-builder"; `/publish-discard`
    takes it too. `latestUploads()` is in scan-soundcloud.js.
  - **"Already has it" but the live site didn't (the same day).** The check read this
    computer's copy of the archive, and show 250's player there was never pushed: most
    likely the Surface's Confirm & push was turned down, because GitHub had newer builder
    commits than its last Sync. Now:
    - the check compares with GitHub (`origin/main`). "This computer has it built, but it
      was never pushed" offers the button again;
    - Confirm & push pushes a commit stuck here even when there's nothing new to commit;
    - a push GitHub turns down because it moved on takes GitHub's commits in (`git pull
      --no-rebase`) and pushes again. A real clash is backed out (`merge --abort`) with a
      message to Sync and push again (`pushTakingInGitHub()` in server.js);
    - Sync also pushes commits still only on this machine after its merge (it used to
      push only its own data files).
- **SoundCloud tracklist (Publish, 2026-10-25).** Matej: "a tracklist to soundcloud …
  formatted like the artist list but with a timestamp for every track". His pick:
  `0:42 Dilian - Juicy Macro [ Clam ]`.
  - The times are the Mix tab's clip starts, the same as the site's live tracklist (`/sc-tracklist`
    → `timestampsFromDraft()`; the jingle and muted clips are left out). So it's made on the
    computer the show was mixed on; elsewhere it says so.
  - No brackets when there's no label, or the label is the artist's own name. Co-releases
    read "A / B". A SoundCloud title that repeats the artist ("yves aoi - a different way of
    seeing") loses that part.
  - It's kept and editable like the artist list (`scTracklist` / `scTracklistEdited`, synced;
    Generate asks before replacing hand edits; Start fresh clears it).
  - Tested with show 250's draft and its Mix times: 26 lines, 0:42 … 56:37.
- **Year-end picks lost on a machine (2026-10-25).** GitHub never had a single pick (every
  version of year-end.json: 0 decisions), so they were only on the machine and got replaced
  there. The likely ways were edits that never saved while the builder restarted (only a
  small "not saved" note) and a Sync whose `git pull` failed after it had already reset the
  synced files to GitHub's copies (a failure left GitHub's copies; the draft, used-tracks
  and unpublished edits were exposed the same way). Both are closed:
  - Sync backs up and restores (`backUpLocal()` / `restoreLocal()` in sync.js);
  - the Year-end tab keeps unsaved changes in localStorage, retries, and restores after a
    reload (`restorePending()` in yearend.js);
  - year-end.js keeps a daily copy (`backUp()`).
  Tested on a scratch remote: saved plus backup, a save that failed then retried, a reload
  rescue, asking when the list changed meanwhile, a Sync whose pull failed (picks kept, a
  backup, nothing left staged) and then went through.
- **Show backups (2026-10-25).** Matej: "make it a habit of backing up all of the modem shows
  to that folder". `D:/MODEM/oddaje` held 1–218 (minus 100/200) as
  `Modem_NNN_<air date>.mp3`. They're radioštudent's own 320 kbps broadcast recordings,
  byte-identical (218 checked); SoundCloud only offers 160 kbps AAC.
  - `scripts/backup-shows.js` downloads every aired show that isn't there. The source is the
    show's `mp3`, or radioštudent's address by air date while that's still empty. It writes a
    .part file and renames it only when the size matches the server's. One run at a time (a
    lock file). It does nothing on a computer without the folder.
  - The builder runs it in the background when it starts (only on port 8090; log in
    `data/.cache/backup-shows.log`). The Health tab has a "Show backups" row with **Back up
    now**.
  - First run: 33 shows (100, 200, 219–249).
- **Edit site: moving tracks within a heading, and several artists per track
  (2026-10-25).** Matej: "move the individual entries within one section up and down"
  (the tracks, he picked), and "add another artist to a track's credits".
  - ▲▼ on a track moves it within its heading. It's saved as `orderEdits`
    (`{ slug: { seg: { base, order } } }`, players named by their src) and applied at
    publish by `apply-overrides.js` through the new `scripts/track-order.js`. A player in
    its own paragraph moves with the SoundCloud credit line right after it; players packed
    into one paragraph swap places.
  - The move is applied only while the heading still has those players in the original
    order (or already in the new one). If the show is published again from the builder
    with other tracks or another order, that newer order wins, and the run says so.
  - "put them back" drops the move. Moving again, or putting back, counts as a take-back
    (`overrides-diff.js`), so the publish re-derives from source first, since the archive
    then only holds the moved order.
  - The tab now lists a heading's tracks in page order (it used the track index's order),
    each with its player (`site-tools.js`).
  - credits: artists are chips like labels: "+ add artist", ×, and click a name (artist or
    label) to change it. Saved as `artists` plus `artist` joined with " & ". Search and tags
    then find the track under each name.
  - Builder-made shows' covers show in Edit site now (`/assets/modem_covers`).
  - The main dev server's save (`/save-overrides`, for the local site preview's editor)
    keeps `orderEdits`, which that page doesn't know about.
  - Sync merges `orderEdits` per show, like the other sections of overrides.json (before,
    an unknown section was taken whole from this machine, so the other machine's moves
    could vanish).
- **Your own groups in Arrange:** tick tracks → "group" in the tick bar: they're put next
  to each other under ONE heading you can edit, exactly like tracks off one release (the
  HTML, the artist list, the site's tags); each keeps its label field. "ungroup" on the
  group's bar (or in the tick bar, also for a release's group) gives each its own heading
  back. For when the automatic same-artist grouping misses one (a name spelled slightly
  differently, a second artist…). `groupKey: 'grp:…'`.
- **No playhead memory** in the small players (Scan previews, Arrange, Year-end list): a
  track that stops — paused, or because another one started — plays from the beginning
  next time. Seeking while playing, auto-advance at the end, and a playing track surviving
  a redraw of the list work as before. (One line in `wireTrackPlayers()`'s 'pause'.)
- **Compact view: a single click on a track's thin strip only jumps in the track.** The
  strip was a play/pause button wherever the click missed its 4-pixel line, so trying to
  jump often paused (and, with the rule above, rewound) the track. Now the whole strip is
  the timeline (click = jump, drag = scrub), drawn just as thin; play/pause stays the
  double-click on the row. The normal view's full-size player still plays/pauses on a
  click (it shows a ▶/⏸).
- **Fixed: very long track titles couldn't be downloaded.** A 254-character SoundCloud title
  ("figuring out who i am٩(̾●̮̮̃̾•̃̾)۶…", on the Surface) failed with "Errno 22 Invalid
  argument": Windows allows 255 characters per file name, and its cover picture's name
  ("title" + ".png") went over. `modem_download.py` now cuts titles in file names to 120
  characters (90 inside an album folder; album folder names to 80), which also keeps whole
  paths under Windows' 260 on the Surface's longer user folder. The title tag inside the
  mp3 keeps the full title. Shorter titles are named exactly as before.
- **Fixed:** after dragging, a row's buttons still pointed at its old place, so its × could
  remove a different track. The list now redraws after a drag (a playing track keeps
  playing).
- **Health:** the yt-dlp row now also warns that the desktop's Python is 3.10, which yt-dlp
  is dropping (its own warning) — after that, yt-dlp can't be updated there. Python 3.13 is
  already installed on the desktop but isn't the one on the PATH; switching needs yt-dlp
  installed into it (ask Claude).

**New: the Health tab** (the last tab) — 13 checks of everything outside the builder that it
and the website lean on (SoundCloud, Bandcamp, yt-dlp, ffmpeg, radioštudent, the site), with
a fix button where the fix is simple and "copy details" where it needs a code fix. It runs by
itself once a day when the builder opens; the tab button gets a badge when something needs
attention (amber "!" = something to update, red "✗" = something broken). See "Health" below.
- First run on the desktop: everything works; **yt-dlp has an update** (2026.08.19 →
  2026.10.21) — the "Update yt-dlp" button is waiting (not pressed for you: it changes the
  Python setup).
- On the Surface: `git pull`, `start.bat`, then look at the Health tab — it'll show whether
  the Surface has Python + yt-dlp + ffmpeg, and may offer "Install the test browser" (for the
  SoundCloud-player check only).

**Fixed: Scan previews showed SoundCloud's big player again.** SoundCloud stopped offering
the plain MP3 stream that the small built-in preview player used; tracks only come as HLS
now (a playlist of short pieces). The builder now plays that through hls.js
(`public/vendor/hls.light.min.js`), so SoundCloud previews in Scan and in the Year-end list
are the small rows again. Bandcamp was never affected. Whole albums / SoundCloud sets that
aren't expanded still open the platform's tracklist player, as before.
- Pushed (fd3a39f) and **confirmed working on the Surface** the same day — after one hiccup:
  the Surface still showed the big players because the old server was still running.
  `start.bat` started a second one, which couldn't get port 8090, and the browser opened the
  old one. Since 5a6cf08 `start.bat` closes a running show builder first, so updating is
  just `git pull` + `start.bat`.
- The website itself is not affected: it plays through SoundCloud's own player (widget),
  which streams HLS by itself — checked the same day.
- **How future-proof is all this** (Matej asked): the website mostly is — official
  SoundCloud/Bandcamp embeds on static pages; soft spots: the Instagram tap window depends
  on where SoundCloud's play button sits in its widget, ~4,800 covers/players load straight
  from Bandcamp/SoundCloud (slow link rot when releases are deleted), and the shows' audio
  lives on SoundCloud. The show builder will break now and then: scanning, previews,
  SoundCloud links and the year-end lookups use SoundCloud's and Bandcamp's undocumented
  access, which they change without notice (expect a few small fixes a year); downloads use
  yt-dlp (update it when downloads fail). Hence the **Health** tab (below).

## Where we left off (2026-10-22)

**New: the Year-end list tab** — building the year's "50 best releases" list. See "Year-end
list" below.
- **Before using it:** restart the show builder (`start.bat`). On the Surface: `git pull` +
  restart (no new packages).
- **2026 is already gathered** on the desktop: 404 releases from the 21 shows of 2026
  (229–249) — 106 LPs, 45 EPs, 12 compilations, and 241 singles (hidden unless you show
  them). Nothing picked yet. The gathered releases travel to the Surface with **Sync**.
- **Gather again** after the year's last shows are on the site (it keeps your picks; cached,
  so a re-gather takes seconds, only new shows are looked up).
- Checked against last year: gathering 2025's shows finds every release on the published
  "best releases of 2025" that was played in a 2025 show (42 of its 49); the other 7 were
  played in January 2026 or never in a show — for those, paste the link ("+ add to the list").

## Where we left off (2026-10-19, late)

**New: the site has a live tracklist under every show** (now playing, start times, jump to
a track; slim version in the floating player). For this tool that means:
- **Tracklist tab** (new): fix track start times by hand while listening. Save → **Publish
  site edits**. See "Tracklist: fixing start times by hand" below.
- **Publishing a show** now also writes its exact track times from the **Mix tab**. Publish
  from the machine where you mixed (the mix isn't synced), and upload the exact export to
  SoundCloud.
- **Before using it:** restart the show builder (`start.bat`) on this PC and `git pull` +
  restart on the Surface. The new tab and the publish steps only exist after a restart.
- How the times were made, and the data: `scripts/tracklists/README.md`.

## Where we left off (2026-10-19)

**New: the Edit site tab** (was "Tags") — see "Edit site" below.
- **Edit a show:** pick any show or year-end list; every heading shows the tags the site
  gives it (checked against the live site: all 270 shows and lists match exactly). Add /
  rename / remove a tag, ⇄ flips it between artist and label, **credits** fixes one
  track's own artist/labels. Same data the pencils on the site's local preview wrote —
  that preview (`node server.js` + `/admin`) isn't needed any more.
- **Publish site edits:** saved tag edits and SoundCloud-link decisions go live without
  waiting for a show: rebuild → a list of what changes, in words → **preview on this
  computer** → **Push to the live site** (or **discard this build**).
- Fixed on the way: resetting ONE heading of a show with other edited headings now comes
  back on publish; a track's search text is rebuilt after edits (an artist fixed in an
  edit was not searchable under the new name; and the text came out differently after an
  undo); a heading edited to have no label clears its tracks' labels in the same build.

**State (end of 2026-10-19):** pushed to GitHub (`f7de956` code, then these notes).
- **Desktop:** up to date; the show builder running there already has the new tab.
- **Surface:** close the show builder → `git pull` → `start.bat` (no `npm install` needed —
  no new packages). Ctrl+F5 in the browser if the tab still says "Tags".
- **The live site did not change** — this was tool code only (`show-builder/`, `scripts/`;
  GitHub only rebuilds the site for `src/**`). The two pipeline fixes in
  `scripts/apply-overrides.js` reach the site's data with the next rebuild: your next
  Publish site edits / show publish, or the automatic Monday/Tuesday update (it runs the
  scripts from the repo). Expected effect then: modem-249's "Ein" track searchable as
  "Ein" (was "Ein (@ein.garden)"), nothing else visible.
- Nothing is waiting to be published (`overrides.json` shows as modified in git only
  because a save rewrote it with different line endings — same content).

**First real use (suggested):** 249 → heading 3 "Log Planter" → the track's **credits** →
artist "Log Planter" (it says "Musique Muscle", the uploading account) → ✔ save →
Publish site edits → preview → Push. Then search the live site for "Log Planter".

**Not done / ideas**
- Tags that aren't under any heading (e.g. 247's "Minoyimn", most old shows have some)
  are only listed, not editable — they'd need a new kind of override.
- The heading TEXT (e.g. 249's "Log Planter" vs label-first) isn't editable here — the
  site shows tags instead of that text, so it only matters for radioštudent / the artist
  list. Fix those in the draft before generating.
- The automatic GitHub update rebuilds without this computer's `scripts/.cache`, so it
  drops some SoundCloud playback titles that a rebuild here adds back (seen as "other
  track details" in a publish summary). Harmless; older than this tab.

---

## Where we left off (2026-10-17)

**State**
- Everything below is committed and pushed (commits `7429c81`, `d4282b6`, `2bc989f`).
  Nothing on the live site has changed yet — the first show published the new way will be
  the first change.
- **Desktop:** working copy clean. Restart the show builder before using it (the copy that
  was running still had the old code).
- **Surface:** `git pull`, then restart the show builder.
- Your 3 SoundCloud picks from the review tab are committed; they show up on the site with
  the next publish.
- 16 new automatic SoundCloud matches were found on the desktop (tracks added since July).
  They get recorded in `approvals.json` the next time you press **save** in the SoundCloud
  links tab **on the desktop** — the candidate list they come from only exists there.

**Checklist for the first real publish (show 250)**
1. Both machines: pulled + show builder restarted.
2. Build the show. **Covers → Export PNG with the Show # already set.**
3. Publish & Edit: check **Show #** and **Air date** (250 → 26. 10. 2026 by the schedule).
4. Generate HTML → paste into radioštudent. Optional: **Compare with radioštudent**.
5. **Run publish pipeline** → read the summary. Expect: `src/assets/modem-archive.json`,
   `docs/…`, `src/assets/builder-shows.json`, the new cover `modem_covers/modem250.webp`,
   possibly `scripts/approvals.json`.
6. **Confirm & push**, then look at the show's page on the site.
Nothing is live until step 6 — if anything looks off before that, just stop.

**Open items / ideas**
- **modem-249 doesn't match its saved draft.** The draft has a track ("Mifu") and two
  heading spellings ("4h4, vaber66", "Ein (@ein.garden)") that the radioštudent page — and
  so the site — doesn't, and two tracks (seaketa / хмора) in the other order. If the draft
  is the right version, 249 can be re-published from the show builder (it asks before
  replacing the old page). That draft isn't the one currently open, so ask for help.
- ~~**A "push site edits" button**~~ — done 2026-10-19 (Edit site → Publish site edits).
- **Surface backlog:** the SoundCloud links tab there has no (or a July) candidate list.
  Run **⟲ find new matches** once on the Surface (several minutes) to review the backlog there.
- The old preview-server tools (`localhost:8085/match-review`, `/admin`) could be retired now
  that the show builder has both (and, since 2026-10-19, the per-heading editor too).
- `scripts/apply-draft-tags.js` is no longer used by the publish pipeline (kept for the old
  scrape route, e.g. if a show is ever published the old way again).

---

## Starting it

- Double-click the **desktop shortcut** (or `show-builder\start.bat`) — it starts the
  server and opens the page at <http://localhost:8090>. Since 2026-12-22 the server has
  **no window**: it runs in the background, and what it prints goes to
  `show-builder\data\.cache\server.log` (the run before's: `server-previous.log`) — look
  there when something goes wrong. The shortcut starts it through `conhost.exe --headless`, so
  nothing but the browser tab appears (`start.bat` double-clicked itself shows its own small
  window for 3 seconds). `show-builder\make-shortcut.bat` puts a shortcut on the desktop;
  every start turns an older shortcut into this windowless one. Or from the repo folder:
  `npm run showbuilder`.
- To restart (needed after pulling new code): the yellow banner's "Restart the builder", or
  the shortcut again. Each start closes a show builder that's still running first (whatever
  holds port 8090, and an old-style one by its window). Before 2026-10-24, a still-open server
  kept the port, the new one failed to start and the page was the OLD version.
- **To stop it** (rarely needed; it ends when Windows shuts down): Task Manager → the
  "Node.js JavaScript Runtime" running show-builder\server.js → End task. Or just start it
  again, which replaces it.
- A test copy of the repo can run on another port: `set PORT=8097` before its `start.bat`.
  It then leaves the real builder (8090) alone — 2026-12-22, a test copy's start closed the
  real one by its window title before this.
- Needs Node.js, plus Python for the "Download selected" button (`modem_download.py`).

### Getting the latest version onto another machine (e.g. the Surface Pro)

1. Usually just **Sync** (it pulls new code too), then "Restart the builder" in the yellow
   banner. By hand:
2. In the repo folder: `git pull` (or GitHub Desktop → Pull).
3. If `package.json` changed: `npm install`.
4. Start it again with the shortcut (it closes the running one first).

The page may need a hard refresh (Ctrl+F5) the first time.

The Sync button pulls new code as well, but the running builder keeps using its old code
until it restarts. When that happens, a yellow banner at the top says so: press "Restart the
builder" in it (or start it again with the shortcut).

---

## The tabs

| Tab | What it's for |
|---|---|
| **Scan** | SoundCloud reposts + Bandcamp wishlist/library from the last 14 days. Tick what you want. |
| **Download & Arrange** | "Your show": order (drag, the ▲▼ buttons, or tick several and move them together), artist/label names, headings, download (only what isn't downloaded yet), play. Each Bandcamp track has a **SoundCloud** line (see below). **Spares** underneath: tracks kept for a later show ("later" on a track). |
| **Publish & Edit** | Show #, **air date**, generate the radioštudent HTML, preview, **publish to the site**. |
| **Mix** | Timeline mix + export (.wav/.mp3). |
| **Covers** | Cover generator. **Export PNG** also keeps a copy for the site. |
| **SoundCloud links** | The backlog: every Bandcamp track from past shows that could stream from SoundCloud. |
| **Edit site** | How each show is tagged (per heading, per track); merge doubled tags; fix one release's tags; **Publish site edits**. |
| **Tracklist** | Set where tracks start in a show (the site's live tracklist), while listening to it. See below. |
| **Year-end list** | The year's 50 best releases: every LP / EP played in the year's shows, listen, put in or out, rank, cut at 50, HTML for radioštudent. See below. |
| **History** | Past shows archived by "Start fresh". |
| **Health** | Do SoundCloud, Bandcamp, yt-dlp and the website still work as the builder expects? Fix buttons for the simple things. See below. |

### Health: is everything the builder leans on still working?

SoundCloud and Bandcamp change their insides without warning (in Oct 2026 SoundCloud dropped
the plain MP3 streams the previews used). The Health tab checks, one row each:

| Check | What breaks if it fails | Fix button |
|---|---|---|
| This copy of the builder | You're on an old version, the running one is older than the files, or code was changed here and not committed (a publish stops on it) | Sync + get the latest version · Restart the builder · Commit them |
| SoundCloud access | Everything SoundCloud in the builder | Try a new SoundCloud key |
| SoundCloud scan | The SoundCloud half of Scan | — (code fix) |
| SoundCloud previews | The small player for SoundCloud tracks | — (code fix) |
| SoundCloud search | The SoundCloud links tab, "Find links" | — (code fix) |
| Bandcamp scan | The Bandcamp half of Scan | — (code fix) |
| Bandcamp releases | Bandcamp previews, album tracks, pre-order flags | — (code fix; "blocked" can be temporary) |
| Downloads (yt-dlp) | "Download selected" (tests a real SoundCloud + Bandcamp read) | Update yt-dlp / Install yt-dlp |
| ffmpeg | Downloads → mp3, covers in the files | — (install: `winget install Gyan.FFmpeg`) |
| SoundCloud's player (Instagram) | The website inside Instagram's browser (the tap window) | — (site fix) · Install the test browser (to check at all) |
| SoundCloud show lookups | New shows on the site getting their player | — (code fix) |
| radioštudent feed | The site's Mon/Tue auto-update seeing new shows | — (code fix) |
| The website | Up, and its newest show = radioštudent's newest (amber if not — stuck auto-update after a week) | — |
| Show backups | Every aired show's recording in D:/MODEM/oddaje (skipped on a computer without it) | Back up now |

- **When:** by itself once a day when the builder opens (a run cut short by a restart doesn't
  count), or "Run all checks" / "check again" on one row.
- **Fix buttons** do only safe things: a new SoundCloud key (both caches), `pip install -U
  yt-dlp requests curl_cffi`, Sync (the same as the Sync button) + `npm install` if the packages
  changed, `npx playwright install chromium`, and restarting the builder (`start.bat
  --restart`: closes this server, starts a new one minimised, the page reloads by itself).
- **Code fixes:** "copy details" (one row) or "Copy report" (everything) and paste it to
  whoever fixes the code (Claude). Each failure says which file to look at.
- Results: `data/health.json` (git-ignored, per machine).

### Tracklist: fixing start times by hand

Every show page has a live tracklist (`scripts/tracklists/README.md`). Most start times were
found by matching the audio; the ones it couldn't find are estimated and marked **~**. Shows
published from the Mix tab are exact already.

1. **Tracklist** tab → pick a show. The list puts the shows with the most estimates first.
2. **▶ play**. It's the show's own SoundCloud upload, the same audio the site plays. Click the
   timeline to jump. Markers: white = matched, orange = estimated, green = set by you.
3. For a track:
   - **now** sets its start to where the show is playing (press it as the track begins)
   - or type the time (`12:34.5`, Enter)
   - **−1 / +1** nudge it
   - **▶** plays from just before it
   - **not played** hides it on the site (for playlists that held tracks that weren't
     actually in the show)
   - **↺** takes your fix back
4. **Save fixes**, then **Publish site edits** (Edit site tab) to put them online, like tag
   edits.

The fixes are saved in `src/assets/overrides.json` → `timeEdits` and travel with **Sync** like
tag edits. A publish applies them (`scripts/tracklists/apply-timestamp-edits.js`), and a later
matching run never loses them.

### Year-end list (the 50 best releases)

1. **Year-end list** tab → pick the year → **Gather** (the first time a few minutes: it
   reads every show of the year from the site's archive, and the show being built (the
   draft in Download & Arrange, when its air date is in that year), and looks each release
   up on Bandcamp / SoundCloud; later only what's new). It lists every LP, EP and compilation
   played in those shows. Singles are kept but hidden (the **singles** button shows them).
   When the show being built changes, or a new show of the year is on the site, the tab
   gathers again by itself the next time it's opened (a few seconds).
2. **Left: the releases.** Each shows its type, tracks, length, release month (⚠ if it came
   out before this year), the shows it was played in (**♪ #241 ×3** = three of its tracks
   in modem 241; **#252 being built** = in the show you're putting together now). **bc ↗** /
   **sc ↗** (on every release, in the list too) opens its
   Bandcamp / SoundCloud page in a new tab — both when a show played it from both.
   **Sort** by most played, played most recently, release date
   (newest or oldest first; no date = last), artist, title or label (A–Z), or search: every
   word, any order, in the title, artist, label, tracks or the shows' credits; while searching
   it looks through everything (every view, singles, older releases).
   **group by artist** (on by default) keeps each artist's releases together, under their
   name, in the place of their best-placed release. **hide released before 2026** hides
   last year's (and older) releases; one with no known date stays. These choices are
   remembered on this computer. **same artist…** lists names that are one artist, one artist
   per line, names separated by `=` (e.g. `Computer man = Computer doctor = Dj-c`) — their
   releases are grouped together, for every year; travels with Sync.
   **▶** (or the cover) plays it through, track by track, in the same player as
   Arrange; the tracks played in shows are marked; click a track to jump to it, or its **↗**
   to open that track's page.
   **+ list** puts it in (at the bottom of the list), **✕** puts it out; the to do / in the
   list / out / all buttons switch between them.
3. **Right: the list.** Drag to rank (or ⤒ ↑ ↓ ⤓). The first 50 make it; the dashed line is
   the cut, everything below it is dimmed. **✎** fixes the artist / title / label as they go
   on the list (e.g. a label the Bandcamp page doesn't name — empty label = self-released).
   **✕** takes it back out.
4. **A release that wasn't in a show:** paste its Bandcamp or SoundCloud link above the
   releases → **+ add to the list**.
5. **Generate HTML** → the first 50, alphabetical by artist, in the shape of the published
   lists ("★*ﾟ50 best releases in alphabetical order *★", then per release "Artist - Title
   (Label)" with links and its player) → copy → paste into radioštudent. Also as a plain list.
   As on every list so far: a label that is the artist (the same name, a "same artist" name,
   or one of a collaboration's names) is written **(self-released)** — plain, no link; a
   compilation is **V/A - Title (Label)** ("V/A" without a link; its label the one tagged,
   else the page it's on). The tab shows them the same way; a name fixed with ✎ wins.
   **Links** (artist and label, like the published lists — mostly SoundCloud profiles), for
   each name the first of: the link used for it on an earlier list (any of a "same artist"'s
   names) → the SoundCloud profile that uploaded the release's tracks, when it has that name
   (from the SoundCloud versions approved here, `scripts/approvals.json`) → the SoundCloud
   account in the Bandcamp page's links box (the artist's own page / the label's page) → a
   SoundCloud account with exactly that name, when there's only one → the Bandcamp page.
   Otherwise no link. ✎ has "artist link" / "label link" fields to set one yourself.
   Checked against the 2025 list (knowing only the lists before it): 53 of 75 the same as
   Matej's, 6 an equal alternative, 8 left empty (several SoundCloud accounts with that name),
   8 extra. The first Generate HTML of a year looks names up (~15 s), then it's cached.
   **Tag pills:** the site makes them from each line itself (src/archive.html: the artist
   before " - ", the label in the closing brackets; none for "self-released"), so the list
   gets them as soon as it's on the site — nothing to tag by hand for the pills.

Everything saves as you go; **Ctrl+Z / Ctrl+Y** undo / redo here (only the list's own
changes while this tab is open). **Sync** carries it to the other machine — newest version
of each year wins, like the draft, so finish on one machine and Sync before switching. It lives in
`data/year-end.json`, apart from the show draft: **Start fresh** never touches it, so a list
can grow over months (each change is saved half a second after you make it, "saved" next to
Undo/Redo).

The two columns (all the releases on the left, the list on the right) each scroll on their
own, with their own scroll bar, and fill the window below the tab's header. The page itself
doesn't scroll (Matej, 2026-10-25: the left one used to scroll the whole page). They re-fit
when the window changes size or something above them appears (`fitCols()` in yearend.js).
On a narrow window they stack and the page scrolls.

Since 2026-10-25 nothing done here can be lost:
- every change is also kept in the browser until the builder confirms it;
- a save that doesn't get through (the builder restarting) shows a red "NOT SAVED" and is
  retried every 3 s;
- a reload in between brings the changes back. If the list changed meanwhile, it asks first;
- the builder keeps a copy per day in `data/.cache/year-end-backups/` (60 days);
- Sync keeps this machine's synced files in `data/.cache/sync-backups/` (the last 20) and
  puts them back if a step fails.

How a release's type is decided: on Bandcamp from its tracks — a **single** is 1 track, or 2
under 15 minutes together; an **LP** has 7+ tracks or runs 30+ minutes; an **EP** is in
between; a **compilation** has tracks by 3+ different artists and none by the release's own
artist (Jonáš Gruska's "Juggler", with guests on some tracks, is an LP; when most titles read
"Artist - Title", like gud serben's "GUD LUCK !!", the part before the dash counts as the
track's artist; a release credited to Various Artists / V/A always can be). On SoundCloud, what the
uploader marked it as (album / EP / single / compilation); a track on none of those but on a
plain playlist of its uploader's own (2–40 tracks, only their own) is on that release, typed
by its tracks; any other SoundCloud track counts as a single. The same release on Bandcamp and SoundCloud becomes one
entry (Bandcamp kept, since the lists embed Bandcamp) — also when SoundCloud has the artist
in the title ("Dj-c - Night of the living liquor store"); releases without a real title
(just "-" or an emoji) are never merged. The label is the one tagged in the shows, else the
Bandcamp account it's on when that isn't the artist's own. Names come without invisible
direction marks (Bandcamp's "Computer man" account has them), so they don't end up in the HTML.

---

## The rules: headings, players, artist and label pills, the artist list

Written down 2026-10-24, after show 250's "Computer man" came out as a label (Matej:
"explain the rules clearly now so there is no confusion or a false positive"). The code:
generate-html.js (the HTML), build-record-tags.js (the site's tags), public/index.html
(Arrange, the artist list, the Preview, with copies of the same functions; keep them in step).

**Same name or not.** Two names are the same when they match after ignoring case, spaces,
accents, invisible marks and the punctuation `` . _ * | ~ ^ ; : ` ' " ( ) [ ] - ``. So "Computer
man" = "computer-man" = "COMPUTER MAN" = "Computer man" with Bandcamp's invisible marks in
it. Letters, digits, `& / , ! ?` and symbols like ᐟ do count, so "Computer man" ≠ "Computer
mann" and "A & B" ≠ "A / B". Every rule below compares names this way (`nameKey()` in lib.js;
the site's `hardKey()` uses the same idea). Names are also stored without invisible marks
(`cleanName()`, when scanning).

1. **Which tracks share one heading.** Only tracks next to each other, and only when they:
   - come off one release: an album, a compilation or a playlist, expanded together;
   - are in one of your own groups (tick → "group" in Arrange);
   - or would get the same heading, e.g. one artist's tracks off different releases.
   The same artist later in the show gets a heading of its own again.
2. **What the heading says.**
   - A lone track: its artist ("A & B" for a collab), or its label if you switched the
     heading to the label.
   - A release or your own group: the group heading. You can edit it in Arrange; it starts
     as the release's artist or label.
   - Neighbours with the same name: that name, as the first one spells it.
3. **Small or full-size players.**
   - Small players, packed into one paragraph: only tracks off ONE release (an album, a
     compilation), as radioštudent does it.
   - Everything else is full size, each player in its own paragraph: lone tracks, one
     artist's tracks off different releases, your own groups.
4. **Artist pills:** every artist of the tracks under the heading, once each.
5. **Label pills:**
   - Each track's own label field(s), once each.
   - The heading too, but only when it is none of the artists under it and none of the
     tracks' whole credits. "mappa" over a compilation, or your own group called "Night
     shift", is a label. "Computer man" over his tracks, or "galen tipton & Junior Astronaut"
     over the duo's tracks, is not.
   - Never a name that is one of the artists: a label field holding the artist's own name
     ("Sun Araw" released on "Sun Araw") adds no label pill.
6. **The artist list (Publish).**
   - Tracks with a label: "Label [ Artist ]". A co-release is "A / B [ Artist ]"; one artist
     on two labels gets a line per label.
   - Without a label, several tracks under a heading that names none of them (a compilation,
     your own group with a name of its own): "Heading [ artists ]".
   - Otherwise just the artists: "Computer man, ant. adventure.ᐟ", or "A & B" / "4h4" when
     every track has the same credit (a lone track, a duo's or one artist's tracks).
7. **On the site** the show's page shows the pills from 4 and 5. The one exception: a
   paragraph packing several players (rule 3) is read as a compilation, and the site then
   also adds a pill for each track's own artist from the embed (e.g. a SoundCloud account
   name). That is why only a real one-release block is packed.

**If pills or lines still look wrong:**
- A name spelled with a different letter is a different name. Fix the artist field in
  Arrange, or tick the tracks and "group" them.
- HTML edited by hand keeps the shape it had when you saved it. After a builder fix, press
  Generate HTML again; it asks before replacing your edits. The same goes for an artist list
  edited by hand: press Generate artist list.

---

## Publishing a show (since 2026-10-17)

**The site's page for a new show is built straight from your draft** — the radioštudent
page is no longer read. The show builder is the single source of truth: tweak the show
*here*, then re-generate and re-paste the HTML into radioštudent so both match.

1. Build the show as usual (Scan → Arrange → Mix → Covers).
2. **Covers → Export PNG.** This is the cover the site will use. (Set the Show # first,
   so the copy is filed under the right show.)
3. **Publish & Edit:** check **Show #** and **Air date** (filled in from the two-week
   schedule — 249 aired 12. 10. 2026 — change it if the show is off-schedule).
4. **Generate HTML** → copy → paste into radioštudent (for the radio's own page).
   **SoundCloud tracklist** → copy → paste into the description of the show's SoundCloud
   upload: a time for every track, from the Mix tab.
5. **Run publish pipeline.** Doesn't need the radioštudent page to be live. It:
   - builds the show's record from the draft (`scripts/add-show-from-draft.js`),
   - times every track for the site's **live tracklist** straight from the Mix tab: each
     clip's start = the track's time in the show (`src/assets/show-timestamps.json`, see
     `scripts/tracklists/README.md`),
   - carries the SoundCloud links you picked in Arrange into `approvals.json`,
   - rebuilds the track index, applies all SoundCloud links and tag edits,
   - rebuilds the site (`docs/`), then shows a summary of what changed.
6. **Confirm & push** — commits everything and pushes. The site updates after that.

Good to know:
- **Compare with radioštudent** (optional): if the show is already up on radioštudent,
  lists anything that differs from your draft — a track dropped, two swapped, a heading
  retyped. It only reports; fix the draft or re-paste.
- If you changed the draft after copying the HTML, the publish log says so — re-generate
  and re-paste.
- No cover exported? The site takes the cover from radioštudent if the page is already up
  there, otherwise the show has none (the log warns). Export one and publish again.
- The broadcast mp3 and the full-show SoundCloud upload only exist after the show airs —
  the automatic GitHub update (Monday/Tuesday mornings) fills them in, as before. To put
  the SoundCloud player on the site as soon as the show is uploaded, press **Look for the
  show on SoundCloud** (under the pipeline), then **Put it on the site** → review →
  Confirm & push.
- Publishing a show number that's already on the site *from before* (scraped from
  radioštudent) asks you to confirm before replacing it — a typo can't overwrite an old show.
- Re-publishing a show built here simply rebuilds it (e.g. after fixing a tag).
- **Live tracklist times come from the Mix tab**, and the mix lives only on the machine
  where you made it (it isn't synced). Publish from that machine, and upload the exact file
  you exported to SoundCloud. If the timeline changes after you export, publish again so the
  times match. A draft with no mix publishes fine; the log says "no timestamps yet", and
  that show can be timed from the audio later.
- Old shows (up to 249) are untouched; they keep coming from their radioštudent pages.

---

## SoundCloud links

A Bandcamp track that has a SoundCloud upload linked **streams from SoundCloud** on the site
(easier/faster playback); its credit and link still point to Bandcamp.

### While building a show (Arrange)

Each Bandcamp track has a **SoundCloud** line:
- **🔗 find** — searches SoundCloud (the artist's/label's own account first). Each
  candidate shows duration difference (green = within 4 s), a ▶ preview and **use this**.
- **search** box — your own search; **paste** box — a SoundCloud URL or track id you found.
- **none — keep Bandcamp** — record that there's no SoundCloud version.
- A track already linked in an earlier show is picked up automatically.

Sidebar **🔗 Find links** does all of them at once: exact matches (same title, duration
within 4 s, by the artist or the artist's/label's own account) are linked automatically
(marked **auto** — worth a glance), the rest are left for you to review.

The picks are saved in the draft (so they travel with Sync) and go into
`scripts/approvals.json` when you run the publish pipeline.

### The backlog (SoundCloud links tab)

Every Bandcamp track from past shows, queued: **to review** → **decided** → **no match**.
Keys: `1`–`5` pick a candidate, `0`/`n` none, `←` `→` move. There's a search box per track,
and a paste box. **⟲ find new matches** runs the slow batch search for tracks added since
the last one (minutes; runs in the background).

**✔ save** writes your decisions to `scripts/approvals.json` only. **They reach the site
with your next publish** — **Edit site → Publish site edits**, or a show publish (the
pipeline applies them). Saving also records the airtight automatic matches in
`approvals.json`, so they're the same on every machine.

---

## Edit site (how shows are tagged, doubled tags, publishing)

### Step by step: fixing a show's tags
1. **Edit site** tab → **Edit a show** (it opens on the last show you looked at).
2. Type the show number in the box (e.g. `249`) and press Enter. ◀ ▶ = older / newer.
3. Find the heading. Fix its tags (see "Common fixes" below). Changed headings get a
   yellow **unsaved** badge; **reset to original** undoes a heading.
4. **✔ save** (top of the tab). The badge turns green: **not on the site yet**, and the bar
   at the top says what's waiting ("Saved, not on the site yet: 1 heading · 1 release").
5. **Publish site edits.** A log runs (about a minute; a few minutes if you undid
   something). Then a list: what would change on the site, show by show.
6. **preview on this computer ↗** — the whole site, rebuilt, opened on that show. Check it.
7. **Push to the live site.** It says "Pushed"; the live page updates within a minute or
   two (GitHub Pages). Or **discard this build** if you changed your mind — your saved edits
   stay, nothing went anywhere.

You can fix several shows before publishing — one Publish takes all saved edits.

### Common fixes
| What you see | What to do |
|---|---|
| A label shown as an artist (or the other way round) | **⇄** on that chip |
| Two names stuck in one chip ("kęnåi, IRIGINO") | click the name → rename to the first; type the second in **+ artist** |
| A typo / wrong spelling on one heading | click the name, fix, Enter |
| The same name spelled differently across shows | **Merge duplicates** (fixes it everywhere) instead |
| A missing tag | type it in **+ artist** / **+ label**, Enter — pick the existing spelling from the suggestions |
| A track credited to the uploading account (e.g. 249's Log Planter track says "Musique Muscle") | that track's **credits** → artist |
| An edit you regret | **reset to original** (heading) / **reset to original** in the track's credits |

Rule of thumb: the **heading** chips are what visitors see on the show page; a track's
**credits** are what search and the player use. A heading with one track updates that
track too.

### When something goes wrong
- **"save your changes first"** next to the Publish button — press ✔ save.
- **"A show publish was run but not pushed yet"** — go to Publish & Edit, finish it with
  **Confirm & push**; it takes your saved edits along.
- **"Edits were saved after this run finished"** — press **Publish site edits** again, then push.
- **"the rebuild failed"** — nothing changed on the site. The log shows the step; your
  saved edits are still saved. Ask for help with the log.
- **Sync says the archive is modified** — a Publish site edits build is waiting: push it or
  **discard this build**.
- **A chip you expected isn't on the live page after pushing** — wait two minutes and
  reload with Ctrl+F5 (GitHub Pages caches).

### Edit a show
Pick a show (type its number, e.g. `249`, or a list's name; ◀ ▶ step through). Each
**heading** shows the tags it has on the site — the site shows these chips in place of the
heading text. White = artist, lavender = label.
- **click a name** to rename it · **⇄** switch it between artist and label · **×** remove ·
  type in **+ artist / + label** and Enter to add (suggestions come from existing tags, so
  you don't make a near-duplicate).
- An edit replaces that heading's tags as a whole (`segEdits`). **reset to original**
  drops the edit; the scraped tags come back when you publish.
- Under each heading: its tracks, in the order the page plays them. **▲▼** moves a track
  within its heading (`orderEdits`). The heading then says "tracks moved here", and **put
  them back** returns the original order. If a show built here is published again with
  other tracks or another order, that newer order wins.
- **credits** fixes that one track's own artists/labels (`tagEdits`), which is what search
  and the player show. Each artist is a chip: **+ add artist** and Enter adds another one
  (the field stays ready for the next), × removes, and a click on a name changes it (the
  same for labels). A heading's edit also fixes its track when it has just one.
- Badges: **unsaved** (press ✔ save) · **not on the site yet** (saved, not published) ·
  **edited** (an edit that's live).
- Tags that aren't under any heading are listed at the bottom (the site only shows them in
  the "all tags" line). Not editable yet.
- Year-end lists have no headings — their tracks are listed for **credits**.

### Merge duplicates / Edit a release's tags
- **Merge duplicates**: near-identical spellings found automatically (case, spacing,
  invisible characters, accents), plus looser "possible" guesses (suffixes like
  "Records", one-letter typos). Click the spelling to keep (green), **merge**. Or
  **keep separate** to hide a pair (remembered in this browser only).
- Build a merge by hand from the tag list; undo any active merge.
- **Edit a release's tags**: find a release, change its artist / labels.

### Saving and publishing
**✔ save** writes `src/assets/overrides.json` only. Then either:
- **Publish site edits** (the bar at the top of the tab — it says what's saved but not on
  the site yet): rebuilds the site with your saved edits **and** any SoundCloud-link
  decisions, then lists what would change ("modem-249: heading 10 (artists, labels)", how
  many tracks' credits). **preview on this computer ↗** opens the rebuilt site at
  `localhost:8091` on the show you're editing. **Push to the live site** commits + pushes;
  **discard this build** puts the site files back (your saved edits stay).
- or just wait: a show publish takes all saved edits along.

If you *undid* something since the last publish (removed a merge, reset an edit), the
rebuild first re-derives the site's data from the source pages, so the old spelling comes
back — protected so nothing gets lost (see "Technical notes"). It takes a minute longer.

Publish site edits refuses while a show publish is waiting to be pushed (finish that one —
it takes the edits along), and the push refuses if you saved more edits after the rebuild
(run it again).

Same file format as the site's own `/admin` page and its pencils, so any of them can be used.

---

## Two machines: what travels how

| What | Where it lives | Gets to the other machine by |
|---|---|---|
| The code | git | `git pull` (see "Getting the latest version") |
| Current show (tracks, order, names, SoundCloud picks, show #, air date) | `data/shared-draft.json` | **Sync** |
| Used tracks, past-shows history | `data/used-tracks.json`, `data/show-history.json` | **Sync** |
| Year-end list (releases, picks, order, name fixes) | `data/year-end.json` | **Sync** (newest per year wins) |
| Spares (tracks kept for a later show) | `data/spares.json` | **Sync** (per track, the newer change wins); their files: `downloads/`, not synced |
| SoundCloud decisions (backlog tab) | `scripts/approvals.json` | **Publish site edits** or your next show publish (then Sync/pull on the other one) |
| Tag merges/edits, heading + track edits | `src/assets/overrides.json` | **Publish site edits** or your next show publish |
| Downloads, mix, cover layers, exported cover | `downloads/`, `data/current-draft.json` | not synced — machine-local |
| SoundCloud search cache, candidate list | `scripts/.cache/`, `scripts/sc-match-candidates.json` | not synced — rebuilt per machine |

**Sync runs by itself** while the builder's page is open (since 2026-12-08: on opening, on
coming back to the page, a minute after a change, every 10 minutes); the button syncs right
away. **Sync** never fails on unsaved-to-the-site decisions: if both machines changed
`approvals.json`/`overrides.json`, Sync merges them entry by entry and keeps this machine's
edits waiting for its next publish. Sync stops (with an explanation) only if the site's
archive is modified on this machine — a publish run that wasn't pushed (finish it with
**Confirm & push** / **Push to the live site**, or **discard this build**), or a save on the
local website preview's `/admin` (see "Older tools").

**Nothing reaches the site until you publish** (Run publish pipeline → Confirm & push, or
Edit site → Publish site edits → Push to the live site), or a manual `git push`. (Exception to know about: if decisions have been pushed, the automatic
GitHub update applies them too when it adds a new show.)

---

## Safety rails (why a publish might refuse)

- **"uncommitted changes unrelated to a normal publish run"** — the repo has changed files
  the pipeline doesn't expect (e.g. code you're editing). Since 2026-11-08 the page lists
  them with show / commit / put back, and the publish carries on once they're sorted out.
  The files it does expect: the archive, used-tracks, covers, `docs/`, `approvals.json`,
  `overrides.json`, `builder-shows.json`. Sync's own files (`year-end.json`,
  `shared-draft.json`, `show-history.json`) don't block a publish either, and are left out
  of its commit — Sync takes them to GitHub (2026-10-27: the Year-end list blocked
  "Publish site edits" on the Surface).
- **Sync: "Unable to create … .git/index.lock: File exists"** — a git command was left
  hanging (e.g. a commit waiting for its message in an editor). Close that (VS Code's
  COMMIT_EDITMSG tab, or `:q!` in a terminal editor); if the message stays, delete
  `.git/index.lock` in the repo folder. Sync then works again; nothing was lost.
- **"diff mentions a year-end list"** — the archive change touches a best-of list, which a
  show publish shouldn't. Look at `git diff -- src/assets/modem-archive.json` before pushing.
- **"modem-N is already on the site (scraped from radioštudent)"** — confirm only if you
  really mean to replace that old show with your draft.
- **Publish site edits: "A show publish was run but not pushed yet"** — push (or finish)
  that show first; it takes the saved edits along.
- **"Edits were saved after this run finished"** — the rebuilt site doesn't have them;
  press Publish site edits again, then push.
- (Publish site edits doesn't do the year-end-list check: a tag merge rightly renames a
  tag on a list too. Its review lists every changed show/list by name instead.)

---

## Technical notes

### Publish pipeline (`/publish-run`, in order)
1. `scripts/add-show-from-draft.js --show N --date "D. M. YYYY"` — record from the draft,
   using the scraper's own parser on the generated HTML (same shape as every scraped show).
   Marks it `origin: "show-builder"` and keeps an as-built copy in
   `src/assets/builder-shows.json`. Cover: exported PNG
   (`downloads/_show_covers/modem-N.png`) → `src/assets/modem_covers/modemNN.webp`.
2. *(only if a tag edit was undone since the last publish)* `reparse-guard.js --snapshot`
   → `scrape-modem.js --reparse` → `reparse-guard.js --restore`.
3. `apply-draft-sc.js --show N` — draft SoundCloud picks → `approvals.json`.
4. `build-track-index.js` → `apply-sc-matches.js` → `apply-overrides.js` → webpack.

**Publish site edits** (`/publish-edits-run`) is the same without steps 1 and 3; same job,
same `/publish-status`, same `/publish-push` (commit message "Site edits … via
show-builder"). `/publish-discard` = `git checkout -- src/assets/modem-archive.json docs`.
Each run ends with a per-show comparison of the committed and rebuilt archive (the review
list) and a fingerprint of the two decision files, which `/publish-push` checks.

`apply-overrides.js` rebuilds every track's `searchText` last (same formula as
`build-track-index.js` + the SoundCloud title/artist `apply-sc-matches.js` appends), so
edited names are searchable and a re-derive gives the same archive as a normal rebuild
(checked: identical). On the 2026-10-19 data this changed one track (modem-249 "Ein").

### Why the re-derive needs a guard
`scrape-modem.js --reparse` rebuilds every record from cached radioštudent pages. Some
things aren't on those pages: tags that came from a show-builder draft (e.g. 248, 249),
backfilled mp3/SoundCloud, and the segment-marker fixes for 195/224/244. `reparse-guard.js`
snapshots them first and puts them back after. Shows built here aren't rebuilt from a page
at all — `--reparse` uses their as-built copy, and a normal scrape never touches them.
Limitation: undoing a merge doesn't restore the old spelling on a show whose tags came
from a draft before 2026-10-17 (248, 249) — its original isn't on any page.

### Files
- `scripts/sc-search.js` — SoundCloud lookup/scoring, shared by `find-sc-matches.js` (batch)
  and the show builder (one track at a time). Cache in `scripts/.cache/`.
- `show-builder/sc-links.js` — `/sc/*` routes. `tag-tools.js` — `/tags/*`.
  `site-tools.js` — `/site/*`: a show's headings with their chips (`headingsFor()` mirrors
  `src/archive.html`'s `injectSegTags()` — keep them in step), what's saved but not live,
  and the local preview of `docs/` on :8091 (`PREVIEW_PORT`).
  `compare-live.js` — "Compare with radioštudent". `jobs.js` — background job queue.
  `archive-cache.js` — the parsed archive, cached.
- `show-builder/public/sc-links.js`, `tags.js` (the Edit site tab), `tools.css` — the tabs' front end.
- `show-builder/sync.js` — Sync (now also merges the two decision files, carries the air date,
  and since 2026-10-22 `data/year-end.json`).
- Year-end list: `year-end-gather.js` (the gather job; `--year`, `--fresh`, `--out`),
  `year-end-releases.js` (one Bandcamp / SoundCloud release → a candidate, shared with "add
  a release"), `year-end.js` (`/ye/*` routes, the HTML), `public/yearend.js` (the tab).
  Bandcamp pages come from `scripts/.cache` (shared with the SoundCloud matching and the
  track index); SoundCloud lookups are cached in `data/.cache` (`ye-sc-*`).
- Health: `health.js` (the 13 checks, the fixes, `/health/*`; each check runs as
  `node show-builder/health.js --check <id>` in its own process — runnable by hand too),
  `public/health.js` (the tab + the badge), results in `data/health.json`. The expected
  SoundCloud play-button position (8, 11; 43 × 43) is `PLAY_BUTTON` — keep it in step with
  the site's tap window (`src/index.html` `placeTapwins()`, `src/archive.html` `.sc-hidden`).

### Older tools still around
The main dev server (`node server.js`, :8085 — the local preview of the website) still has
`/match-review` and `/admin` (and the pencils on show pages once logged in there). All work,
but they're for previewing locally; for the real site use the SoundCloud links and Edit
site tabs here.

- Its `/admin` save follows the same rule as the publish pipeline: new merges/edits are just
  applied; only an *undo* re-derives, protected by `reparse-guard.js` (until 2026-10-17 it
  did an unprotected re-derive on every save, which wiped 248/249's tags).
- Unlike the Tags tab, it changes the site's archive on this machine straight away (so the
  preview shows it). Sync will then ask you to either publish or drop that change with
  `git checkout -- src/assets/modem-archive.json docs` — the saved edits themselves stay.
- `scripts/overrides-diff.js` holds the "is this an undo?" check all three places share
  (per heading since 2026-10-19: resetting one heading of a show is an undo too).

---

## Decision log

**2026-10-17 — SoundCloud matching moved into the show builder.** Before: a separate review
page on the website's preview server (`/match-review`). Now: a SoundCloud line per Bandcamp
track in Arrange (+ "Find links"), and the backlog as its own tab with a free-text search.
*Why:* point each track at its SoundCloud version while building the show, and work through
the ~690 unlinked old tracks in the same tool.

**2026-10-17 — Tag tools moved into the show builder.** The `/admin` tag merge + per-release
editor became the Tags tab, same `overrides.json` format. *Why:* find doubled tags in the
same place. While porting: the old editor dropped the `artists` list (collab credits) and
`title` fixes of 178 existing edits when it saved one — the new one keeps them.

**2026-10-17 — New shows are published from the draft, not scraped from radioštudent.**
*Why:* Matej edits shows only in the show builder. Scraping meant waiting for the page to be
live, losing tags whenever radioštudent's own tag fields were empty (the modem-248 incident),
and picking up hand-edits made only there — a check found 249's page and draft had drifted
apart. Old shows (≤ 249) stay as scraped. Safety nets: "Compare with radioštudent", a warning
when the copied HTML is older than the draft, a confirm before replacing an old show.

**2026-10-17 — The SoundCloud and Tags tabs save decisions only; the publish applies them.**
First version applied them to the site's archive immediately. *Why changed:* an archive left
modified on one machine made Sync's `git pull` fail as soon as the automatic GitHub update
committed its own copy. Also keeps the rule simple: nothing reaches the site until you publish.
Sync now merges the two decision files entry by entry instead.

**2026-10-17 — Automatic exact SoundCloud matches are written into `approvals.json` on save.**
*Why:* the candidate list is a local file per machine, so a match living only there would be
dropped again by a publish from the other machine. (The old review page did the same.)
Checked: all 1,562 links already on the site were recorded, so none were at risk.

**2026-10-17 — Re-derive from the radioštudent pages only when an edit is undone, and always
guarded.** *Why:* a bare `scrape-modem.js --reparse` (which the old admin ran on every save)
wiped modem-248/249's tags, 249's episode audio, and shifted heading labels on 195/224/244.
`reparse-guard.js` puts those back; shows built from the draft use their as-built copy.

**2026-10-17 — The website preview server's `/admin` save fixed the same way** (it still
updates the local archive right away, so the preview shows it).

**2026-10-19 — The per-heading editor moved into the show builder ("Edit a show").** Before:
the pencils on show pages, only when the website's local preview server ran (`node
server.js` + logging in at `/admin`). Now: the Edit site tab (the Tags tab renamed) shows a
whole show's headings with their chips, editing the same `segEdits`/`tagEdits`. *Why:*
Matej asked for site editing without running a script. Its chips are computed the way the
site computes them (verified: all 270 records identical to the live site), so what you edit
is what visitors see. Added ⇄ (artist↔label), since a mixed-up artist/label is the common fix.

**2026-10-19 — "Publish site edits": tag and SoundCloud decisions can go live on their own.**
Same rebuild as a show publish, minus the show; the review lists changed shows/headings in
words (a line count said nothing); a local preview of the built site before pushing.
*Why:* decisions otherwise waited up to two weeks for the next show. Refuses while a show
publish is unpushed (one commit per kind of change); refuses the push if edits were saved
after the build. Skips the year-end-list push guard — merges rightly touch lists.

**2026-10-19 — Search text rebuilt after the overrides; empty heading labels cascade.**
*Why:* a track's `searchText` was built before any edit, so a fixed artist wasn't searchable
under the new name, and an undo rebuild (raw page spellings) gave ~140 tracks different
search text than a normal one — noise in every review. Same for a heading edited to "no
label": its tracks kept the old label until a second build. Both checked on the real data:
1 track's search text changes (the fix itself), 0 labels.

**2026-10-22 — The Year-end list tab.** Matej asked for a tool like the show builder for the
yearly list: gather every non-single release from the year's shows, listen as in Arrange,
put in or out, rank with a cut at 50, alphabetical at the end. Built as one tab combining a
Scan-like pool of releases with an Arrange-like ranked list (his "combine download and
arrange into one tab"). *Choices:* singles are gathered but hidden (one button shows them,
in case one is misjudged); releases from earlier years are flagged, not hidden; a link can
add a release that wasn't in a show (3 of 2025's 50); names can be fixed per release for the
list (Bandcamp pages often don't name the label). Saved in one file
(`data/year-end.json`) that Sync carries, newest wins per year — the same rule as the draft.

**2026-10-24 — SoundCloud previews play HLS through hls.js.** SoundCloud's api-v2 no longer
lists a `progressive` (MP3) transcoding for any track checked — only `hls` (aac_160k,
aac_96k; `abr_sq` answers 404) — so `/preview-stream` found nothing and every SoundCloud
single fell back to the widget iframe in Scan (and Year-end). Now `resolveStreamUrl()` falls
back to the unencrypted HLS playlist (`hls: true` in the answer) and `trackPlayerHtml(src,
hls)` / `attachHls()` play it with hls.js 1.5.20 (vendored, Apache-2.0, light build; the
SoundCloud CDN sends CORS `*`). *Why not ffmpeg/a server proxy:* hls.js streams straight
away and seeks; nothing to wait for or clean up. `releaseTrackPlayers()` stops hls.js
loading when a preview closes or the list re-renders.

**2026-10-24 — The Health tab.** Matej asked how future-proof the site and builder are, then
for a health check "as a separate tab", with fixes from the tab "if the fix is simple".
*Choices:* each check in its own child process (the scan modules block on curl; the server
stays responsive, four checks run at once); checks reuse the real code paths
(`resolveStreamUrl`, `scanReposts`, `getFanId`, sc-search, yt-dlp `--simulate`) so they fail
when the builder would; test items come from live data (the newest show, the newest wishlist
item) so they don't rot; once a day by itself instead of a weekly GitHub email (his pick: in
the tab). Fix buttons only for things that can't hurt; "Sync + get the latest version" is
the existing Sync, so the data files merge as always. Restart reuses `start.bat` (which
closes the running server first) with `--restart`: minimised, no new browser tab.

**2026-10-24 — Moving several tracks; downloading only the new ones.** Matej: "select
multiple tracks and move them up and down in the playlist as a whole", and "when i then
check another track and click download the already downloaded ones are skipped". *Choices:*
tick boxes rather than Ctrl/Shift-clicking rows (the rows are full of fields and buttons;
a box is visible and works the same in compact view), shift-click for ranges as in a file
manager; the ticks are screen state only (not saved, not in undo). Moving a scattered
selection up/down steps each one (a block stays a block — the usual list behaviour), while
⇑/⇓, dragging and "gather" bring them together. "Downloaded" = has files and no error, so a
failed track is retried by the next click; the page sends only those, so the downloader
never re-reads the others and their `_download` (with any trimming) is left alone.

**2026-10-24 — One "same name?" rule.** Show 250's "Computer man" heading carried invisible
marks, so a plain text comparison called it a label. Stripping the marks fixed that case.
But any small spelling difference (a dash, double spaces, accents) would have done the same,
and so would a duo's credit "A & B" over their own tracks. *Choices:* one comparison key
everywhere names are compared (case, spaces, accents, invisible marks, styling punctuation
don't count), the same idea the site already uses to hide a label chip that repeats the
artist. A heading is a label only when it is none of the artists and none of the tracks'
whole credits, and a label field holding the artist's own name is dropped. Different
letters still mean different names: merging "Computer man" and "Computer mann" would hide
real mistakes, and own groups cover the rest. The rules are in "The rules".

**2026-10-25 — Moving tracks on a published show page.** Matej picked "the tracks" over
the pills or the artists inside credits. *Choices:*
- It's an override like the tag edits, not an edit of the page itself, so it survives
  re-derives and republishing.
- Players are named by their src: every track in the index matched its page player (4,325
  of 4,325, after decoding `&amp;`).
- Only the players move. A SoundCloud credit line moves with its player; anything else
  stays. The other layouts are packed small players (375 headings) and credit lines (38).
- It applies only while the heading is in the original order (or already in the new one).
  That way a later republish with another Arrange order isn't silently overruled by an old
  move.
- "base" is kept with each move. Without it, a move made after an earlier published one
  couldn't tell the original order apart from the current one.
- Changing or removing a move re-derives, the same rule as an undone tag edit.

---

## How it was tested (2026-10-25: a show's player that never reached GitHub)

On throwaway copies with a scratch bare repo as GitHub, plus a second copy as "the other
machine" — 14 checks, all passing:
- Built here, never pushed (show 250): "never pushed" plus the button → review "modem-250:
  soundcloud" → pushed. Looking again: "already has the player".
- Committed here, push never happened (249): "never pushed" → review "(no changes)" →
  Confirm & push pushed the stuck commit.
- The other machine pushed first: Confirm & push took its commit in (a merge) and went
  through; nothing was left unpushed or half-merged.
- A stuck publish commit plus the other machine's push: Sync merged and pushed it.
- Git for Windows sets `pull.rebase=false` system-wide, so the old Sync's plain `git pull`
  merges without an editor. It just didn't push the stuck commit.

## How it was tested (2026-10-25: Edit site moving tracks, several artists)

- `scripts/track-order.js` on every real show page: `pieces()` rebuilds all 271 pages
  exactly. Every heading with 2+ players (506) was reversed:
  - the players come out in the new order, with the same length;
  - the other headings and the rest of the page are untouched;
  - SoundCloud credit lines stay with their player (63 of 63);
  - moving back gives the original page byte for byte (506 of 506);
  - a heading in another order, or with other tracks, is left alone;
  - the embeds list follows.
- `overrides-diff.js`: a new move needs no re-derive; a changed or removed move does.
- On a throwaway copy with a scratch bare remote (`scripts/.cache` linked in, its
  `reparse-guard-snapshot.json` backed up and put back after), modem-250's "Computer man"
  heading:
  - the tab lists its 3 tracks in page order, with ▲▼ (dim at the ends; none on a
    one-track heading);
  - ▲ on the last moves it up ("tracks moved here", unsaved);
  - credits: "Test Friend" added (the field stays ready), then renamed to "Test Friend 2"
    by clicking it; the row shows "Computer man & Test Friend 2";
  - saved: `orderEdits` has base + order, and `tagEdits` has `artists`;
  - Publish site edits: the page order is the moved one, the track has both artists, and
    the review names modem-250. Pushed to the scratch remote;
  - after a reload: the moved order, "tracks moved here";
  - put them back → save → publish: the run re-derived (the snapshot was written), the
    original order is back, and the second artist stayed. Re-deriving + rebuilding took
    14 s.
- Gotcha for tests: pressing Enter in the show search loads the show twice (Enter, then
  the field's change event). Wait before clicking in the freshly drawn show.

## How it was tested (2026-10-24)

The rules (headings, players, pills, the artist list), on Matej's synced show 250 and on
made-up shows:
- Show 250 on a throwaway clone (:8190), in Playwright's Chromium. Arrange shows one group
  "Computer man" (3 tracks). The artist list reads "* Computer man, ant. adventure.ᐟ". After
  Generate HTML, the Preview gives that heading the pills Computer man and ant. adventure.ᐟ,
  with no label; the Bandcamp track is size=large; each player is in its own paragraph. The
  old code and the new code give the same 20 headings and tags except that one.
- 11 made-up shows through `generateShowHtml()` / `buildRecordTags()`: an own group headed
  "computer-man", "COMPUTER MAN" or with invisible marks; one artist spelled three ways in a
  row; a compilation headed "mappa" (small players, a label pill); an own group "Night
  shift" (a label pill); a lone track on a label; a label field holding the artist's own
  name; a co-release with it; a duo's tracks in a row; "Computer man" vs "Computer mann".
  All pass.
- 9 artist-list cases through `creditLines()` in the page. All pass, no page errors.

The restart banner (2026-10-25), on throwaway copies with a scratch bare repo as GitHub, so
Sync really pulled and pushed:
- No banner at start, and none after a Sync bringing only a data file.
- After a Sync bringing a change to generate-html.js, the banner shows; it stays after a
  page reload. Generate HTML asks "Restart the builder now?" and sends nothing to
  `/generate`. `/health/restart-needed` names exactly that file.
- The old server code (a887aa8) with the new page, the Surface's case after its next pull:
  banner shown, Generate HTML asks to restart.
- Restart itself wasn't pressed: `start.bat` closes whatever runs on port 8090. The Health
  tab's restart was tested on 2026-10-24, and the banner uses the same function.

After a restart, the Preview note, `builderRunning`: on the same kind of setup, with
Matej's synced show 250 (hand-edited HTML) as the draft:
- The Preview says it shows hand-edited HTML, with the small player (42 px).
- Coming back from a restart that Generate HTML asked for (the flag set, then a reload):
  Publish opens, "Replace your hand edits…?" (accepted), and the computer man Bandcamp
  player is `size=large`. The Preview has no note and a 120 px player.
- A plain reload generates nothing and asks nothing.
- Sync: the scratch remote's shared draft has `builderRunning` = the version the server
  started on, `htmlEdited: false`, and the full-size player.

"Look for the show on SoundCloud" and the icon (2026-10-25), on a throwaway copy with a
scratch bare repo as GitHub, where show 249 had its SoundCloud player and mp3 removed —
13 checks, all passing:
- `/favicon.ico` is modem.ico (4286 bytes), and the page links it.
- 250 (uploaded, not published yet): found, "isn't on the site yet", no button.
- 251 (not uploaded): not found at …/modem-251; the newest uploads are listed.
- An upload at the wrong address (a faked answer, modem-252-1): it says where it is and to
  change it to modem-252.
- 249: found, "the site doesn't have the player yet", the button, nothing about
  radioštudent.
- Put it on the site: the review is "modem-249: soundcloud", only the archive + `docs/`. It
  comes back after a reload. Pushed: the commit message is right, and the archive and
  `docs/` have the player. The mp3 stayed empty, untouched. Looking again: "the site
  already has the player".
- Discard (248 with its player removed in the working copy): the working copy is clean
  again, and the site still has its player.
- First try, before "SoundCloud only": radioštudent's page for 249 answered 500/503 (248's
  loaded fine), so the mp3 part said "not up yet". That's one more reason to leave the mp3
  to the automatic update.

Arrange, on a throwaway clone (:8190) with a draft of five real SoundCloud tracks from the
current draft (without this machine's downloads), in Playwright's Chromium — 28 checks, all
passing: ticking, ▼/⇑ in the bar, ▲ disabled at the top, a ticked row's own ▼ moving the
group, Alt+↓, Esc, shift-click range, gather, ⇓, remove 2 + Ctrl+Z, dragging a ticked row
(two travel together), × after a drag removing the right track; then real downloads: 5 sent,
4 downloaded and the 5th (deleted from SoundCloud since) "download failed" without stopping
the others (before the fix it crashed the batch); a 6th track added → "Download 2 more
tracks" sent exactly those 2, the four downloaded before untouched. A screenshot caught the
empty bar showing when nothing was ticked (`.pick-bar[hidden]` fixed it).

Health tab, on a throwaway clone run like `start.bat` runs it (port 8090, its own minimised
window — the real builder wasn't running on the desktop), in Playwright's Chromium:
- Every check by hand from the command line, then through the page: with no results yet,
  opening the page ran all 13 by itself (6 s); 12 ✓, yt-dlp amber (update available); the
  tab badge showed "1 !".
- details / copy details / Copy report; the "new SoundCloud key" fix, then "check again".
- Restart from the tab, twice: `start.bat --restart` closed the old server and its window,
  the new one started minimised, the page reloaded by itself on the new server.
- Not pressed: "Update yt-dlp" (it changes the desktop's Python; left for Matej), "Sync + get
  the latest version" (it pushes data), "Install the test browser".
- Gotcha found on the way: the session's shell had another project's Python venv first on
  its PATH, so `python` lacked yt-dlp — the check reported exactly that. The builder started
  from Explorer uses the normal PATH (Python 3.10, yt-dlp 2026.08.19).

HLS previews (earlier the same day):

HLS previews, on a throwaway clone with a second show builder on :8190, in Playwright's
Chromium (branded headless Chrome 155 / Edge kept dying after 3–15 s even on a blank page on
the desktop — a local quirk, not the builder):
- A real Scan (22 SoundCloud, 23 Bandcamp): the first 4 SoundCloud singles open as small
  rows (no iframe), play, and seek to the middle and play on from there; no page errors.
- A Bandcamp single still plays through its plain MP3 stream; closing a preview empties it.
- Year-end list (with a copy of `year-end.json`): a SoundCloud set and a Bandcamp release
  both play in the small player.
- The website's player: SoundCloud's widget + Widget API still plays (5 s in after 6 s).

## How it was tested (2026-10-22)

Year-end list, on the real data with a second show builder on :8190 (the data file backed up
before and restored after):
- Gather for 2025 into a test file vs the published "best releases of 2025": 42 of its 49
  releases found (all those played in a 2025 show), none taken for a single.
- Gather for 2026 through the tab's own route (the job queue) with picks saved first: picks
  kept; the same 404 releases as a direct run.
- In headless Chrome: releases listed (singles hidden); a Bandcamp release plays and clicking
  a track jumps to it; a SoundCloud set opens (its tracks looked up) and plays — through
  SoundCloud's widget when there's no plain stream, and goes on to the next track at the end;
  52 in the list → the cut after #50, 2 dimmed below; out; ⤒; drag re-ranks and renumbers;
  Ctrl+Z / Ctrl+Y; a label fix shows and reaches the HTML; a release added from its link
  goes into the list; HTML = the first 50, alphabetical, heading + 50 players; a reload brings
  back the same list.
- Sync's per-year merge (newer copy of each year wins), as a unit check. Not tested: a real
  Sync between the two machines.

## How it was tested (2026-10-19)

In a throwaway clone with a fake GitHub remote (node_modules + scripts/.cache linked in,
`reparse-guard-snapshot.json` backed up and restored), against the real data:
- Chips: `headingsFor()` vs the live site's rendered chips for every show and list (270):
  identical, incl. packed compilations, empty headings, link-filled old headings.
- Through the real UI in Chrome: pick by number / list name / ◀ ▶; ⇄, rename, add, remove,
  track credits, reset of a live edit (→ re-derive path), save; badges.
- Publish site edits end to end: review ("modem-249: heading 10 (artists, labels)", …),
  preview on :8191 showed the edited chips, push → one commit on the fake remote with only
  archive/docs/overrides; the real repo untouched. Second run without an undo; discard
  restores archive + docs and keeps the saved edit.
- Guards: nothing to publish; an unpushed show publish; an unrelated file; a save after the
  build (push refused, nothing reached the remote).
- `apply-overrides.js`: normal rebuild vs undo rebuild → identical archives; old vs new script
  on the committed archive → 1 search text differs.

Not tested: a real push to the live site — the first Publish site edits will be the first.

## How it was tested (2026-10-17)

All in throwaway copies of the repo against the real data, never the real working copy:
- Batch SoundCloud finder before vs after moving its code into a shared module: identical
  output for all 3,101 Bandcamp tracks.
- Arrange: find, "Find links" (adopts links already on record, auto-links exact matches),
  preview, pick, paste, none; picks survive a reload; hidden in Compact view.
- SoundCloud links tab: keyboard picks, search, save.
- Tags tab: merge, edit a release (existing collab lists and title fixes kept), save.
- A test show 250 built from the 249 draft through the real UI: record, 20 tracks indexed,
  cover, `docs/` rebuilt, page rendered in the website preview; refused to replace the old
  scraped 249 without confirmation; survives a later re-derive; never re-scraped.
- Undo path: the un-merged spelling comes back; 248/249 tags and audio and the 195/224/244
  headings unchanged; no year-end list touched (so the push guard stays quiet).
- Two machines with a fake GitHub: decisions on one while the other publishes → Sync merges
  both; Sync explains instead of failing on an unpushed publish; the air date travels.
- Old preview-server `/admin` save: additive and undo.

Not tested: a real publish to the live site — the first one will be show 250.
