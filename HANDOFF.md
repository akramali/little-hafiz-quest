# Hand-off: where Little Hafiz Quest stands, and how to carry on

Read this first in a new session. It is kept up to date with every release (see "Release flow" below).
`README.md` is a short public overview (highlights, install, privacy, credits); this file holds the detail.

**Current version:** v2.18.6 (2026-12-28) · **Live:** https://akramali.github.io/little-hafiz-quest/ ·
**Repo:** https://github.com/akramali/little-hafiz-quest (branch `main`; `v1` keeps the retired classic version)

---

## The game in one minute

A static PWA (no build step) that helps children aged ~4–7 memorize Juz ‘Amma (sūrahs 78–114). Each child has
an **explorer** who climbs a map of 7 worlds (Meadow → Forest → Sands → Canyon → Starry Path → Sky → Peak).
Since v2.12.0 a gate by the Summit opens **World 8, the Hidden Garden**: Al-Fātiḥah, Āyat al-Kursī, the end of
Al-Baqarah, Al-Kahf 1–10, Al-Mulk and Al-Wāqiʿah, and (v2.12.2) the 99 Names of Allah, on a map of its own (rules below).
Each sūrah has two **quests** (👀 Look & Repeat, Word Steps) and two **review games** (🐸 Stepping Stones,
🧩 Picture Puzzle, plus a Big Puzzle for the whole sūrah), 4 stars per checkpoint. Stars win treasures, golden
editions, star-track prizes, star badges, world rides and surprise gifts to dress the explorer in.
**Your Teacher** (called the Wise Elder in the code's own names: `elder`, `meetElder`, `.eld*`; saved as `prefs.teacher`, `prof.teacherAt`, `prof.teacherGift` since v2.8.0; shown to players as "Your Teacher" since v2.7.2, simpler for a 5-year-old) walks with the explorer and tests memorized sūrahs with no help; every miss costs something (rules below).

## Where things are

| File | What |
|---|---|
| `js/data.js` | all content: Arabic text, pictures (`scene`), hooks, gestures (no longer shown, v2.13.9), simple meanings, checkpoints (`parts`) |
| `js/game.js` | everything else: state, views (`V.<name>`), the click handler (`switch (act)`), gifts, hearts, the Wise Elder |
| `js/art.js` | every drawing as SVG: explorer and outfits, items (`CATALOG`, `TRACK_*`, `DROP_*`, `WORLD_RIDES`), props, worlds, the Wise Elder |
| `js/map.js` | the quest map: path, props placement (back to front, never hidden), other explorers, world rail, walking |
| `js/sync.js`, `js/qrcode.js` | family sync codes (format 4 since v2.12.0; 1–3 still read) and QR drawing |
| `js/sounds.js` | Web Audio nature sounds |
| `css/game.css` | all styles; new work is appended in dated `/* ---------- vX.Y.Z ---------- */` sections at the end |
| `sw.js` | service worker; `VERSION` must match `js/game.js` |
| `changelog.json` | in-app "What's new" (shows everything since the version the phone last ran) |
| `words.json` | word-by-word transliteration/meaning (Quranic Arabic Corpus, GPL v3) |
| `tests/` | headless-Chrome tests (`t.sh` by area, `run.sh <case>` for one with its log), screenshots (`shot.sh`, `grid.sh`); a case is one file in `tests/cases/` using `fixture()`, `openGame()`, `ok(label, cond)` |
| `tools/` | `serve.py` (local preview with Range requests), `build_car_audio.py` (v2.18: Listen mode's continuous recordings, the Basmalah joined on, `audio/listen-*`), `build_audio.py` (reciter files + word timings from EveryAyah/Quran.com, needs ffmpeg; `--snap-only --all` re-snaps word cuts; v2.10.0: `QUA` reciters from whole-sūrah recordings with Qur'anic Universal Audio timings, e.g. `alafasy-california`, each āyah cut out and laid out like the others, a repeat inside an āyah cut out by `one_pass`; no ffmpeg installed? `pip install imageio-ffmpeg` in a venv ships one), `build_words.py` (words.json), `art-gallery.html`, `sound-board.html` |
| `audio/` | `<reciter>/NNN.mp3` one file per sūrah (001 = the Basmalah), `<reciter>/timings.json`, `reciters.json` |

`js/game.js` sections (search for these headings): saving · gifts, collection, lost items · reciters & player ·
hearts · state, scenes & render · SPLASH · SUMMIT · MAKE YOUR EXPLORER · QUEST MAP · SŪRAH · LOOK & REPEAT ·
MUṢḤAF · WORD STEPS · STEPPING STONES · PICTURE PUZZLE · DONE · MY EXPLORER · EXPLORERS · FAMILY SYNC ·
updates · GROWN-UP CORNER · offline · actions · other explorers on the map · THE WISE ELDER · start.

Testing hook: `window.__lhq = { st, store, go, player, elder: { strikeFor, blocksOf, WORLD_THROWS, maybe, world, size, tap }, journal, cleanStore, cleanProfile, syncCtx, openSync, markNow, fabTarget, … }`.
The test fixture's memorized sūrahs have campfires lit two days ago (roaring, but not practised today: the Teacher's round skips those, v2.8.4).

## Key rules worth knowing before changing things

- **Saved data:** `localStorage.lhq2` = `{ v: 2, cur, profiles: [...], prefs }`, cleaned on load by `cleanProfile` /
  `cleanPrefs` (add any new field there, with a safe default and migration).
- **Backups and family links must bring an explorer back exactly** (the user's rule: no accounts, so these are the
  only safety net). A backup is the whole store as JSON, cleaned by `cleanStore`/`cleanProfile`. **Since v2.10.5 loading
  one merges, as a family link does** (`filePlan` → card per explorer → `applyFile`): each explorer joins the one with
  its id or name (`mergeInto`) or comes in new; nothing is ever taken away, so an older or smaller file says "Already up
  to date" (`touched` alone isn't news); an empty phone gets the file exactly, its settings too; a file from a newer
  version waits for the update. The file is named with the date and time (`…-progress-2026-11-14_15-04-32.json`, so
  a second save the same day isn't a "download again?" question), and 📤 Share (`shareFile`, where the phone can share
  files) sends it through the share menu always as `.txt` (v2.10.6: Chrome's `canShare` says yes to a `.json` file,
  then `share()` refuses it, and a second try needs another tap); if the menu fails for any reason but being closed
  (`AbortError`), the file is saved instead. Load accepts both. The section is called "Back up everything".
  The user ruled out an in-app camera/QR scanner (no camera permission in a children's game) and keeps a QR for links
  (since v2.13.11 one for every explorer on the phone). **Every new profile
  field needs a line there** (default in `newProfile`, validation in `cleanProfile`). The family code (`js/sync.js`)
  carries every field too: the basics (format 2), then an **extras block** (marker `0xA5`, version 1: place on the map,
  greeted, gifts waiting, won order + new dots, comfy-clothes stash, daily/Elder-gift dates, streak, best, today's
  seconds, Elder timer, rematches, stickers he holds, campfires, journal bitmap with its own checksum, completed pages,
  parts' `next`; version 2 (v2.7.2) adds `look.feet`, 3 (v2.7.24) the Stranger's visits, 4 (v2.8.4) the game version
  that made the code, `appV`, 5 (v2.9.0) `riddle` and `buddy` as day numbers and counts). Phones before v2.7.1 stop reading before it.
  **Format 3 (v2.10.0)** makes the link about half as long (50%: 812 → 387 characters; 100%: 1260 → 426): the won
  order kept only for the newest `RECENT` = 30 (and anything still new), each as its place among the things owned
  (older ones follow the game's own order on the other phone); campfires as hours before the link was made (10 bits,
  "out" after 21 days anyway); time per sūrah in 10 s steps; and the game version in the uncompressed header, so a
  phone can always tell a link from a newer version ("update first", `e.appV`) even when it can't read the rest.
  Phones before v2.10.0 can't read format 3 links ("didn't work, ask for a new one"): both phones on the same version. **Both phones should run the same
  version** (v2.8.4, `showSync`): a link from a newer version shows ⬆️ Update instead of Sync (`syncupd` → the Version
  card); one from an older version (or with no version: before v2.8.4) says to update the other phone, and offers
  "Sync anyway" (safe: the incoming explorer goes through `cleanProfile`, which tidies what older versions got wrong). **A new field = add it to the extras block (bump its
  version) and to `mergeInto`.** `tests/cases/v271.js` round-trips every field through both and fails on any
  difference.
- **Never wider than the screen (v2.16.16, a blank-page bug):** v2.16.8 ran the top bar's colour to the edges with two
  pseudo-elements 100vmax wide; the page became ~1170 px wide on a 390 px phone (desktop Chrome hid it; a phone let the
  page slide, and entering a sūrah showed a blank green page, the content off the screen). Now `.screen > .bar` paints
  the bands as a border image's two side slices with `border-image-outset: 0 100vmax`, which never adds to the page's
  width (no fill: the bar keeps its own background). **Never use wide pseudo-elements or anything that overflows
  sideways; paint past an edge with box-shadow or border-image-outset.** `render()` has a safety net: a screen that
  throws while drawing goes to the map with a note ("Oops, that page had a hiccup"), never a blank page. Test `v21616`
  (in `core`) opens the map, the house, the backyard, My Tree, the easel, the scrapbook, the journal, My Explorer,
  settings, explorers, every sūrah's page and the four games of four sūrahs at a phone's width and fails if the page is
  wider than the screen, scrolled sideways, or shows nothing in view; it fails on the v2.16.8 CSS.
  **v2.16.17, the real blank-page cause (the user: "the sūrah is scrolling UP and out of frame"):** the windmill game's
  drag (`windDrag`) scrolls the map every frame while a sign is held near the top or the tray; when its finger-up was
  missed, that loop never stopped and went on scrolling the window on the next screen (a sūrah's page scrolled down to
  its end, its content up and away). Now the loop stops itself unless the drag is on, on the map, with its sign and
  button still there (`lostpointercapture` ends it too); leaving the map removes a dragged sign; and a new screen is
  put at the top again on the next frame. **Any rAF loop that scrolls the window must check it's still on its screen.**
  Test `v21617` (in `core`): a sign held low, no finger-up, a sūrah opened: its page stays at the top (fails on v2.16.16).
- **Two more outfit places (v2.16.18): `neck` (🧣 Scarves) and `hands` (🧤 Gloves)**, at the end of `SLOTS` (art and
  game; their My Explorer tabs come with them). Winter surprises (`DROP_NEW`): wool scarf, chunky muffler, cozy snood,
  pom-pom scarf; knitted mittens, warm gloves, pom-pom mittens, heart mittens; 34 colour versions (`DROP_COLORS`) and
  pattern versions of the knitted ones (`PAT_BASES`, appended: older ids unchanged): 52 in all ("of 494 things" for a
  boy). Drawn: the neck thing round the neck after the head; the hand thing over each hand (`glove`, also over the
  staff's grip; the finger line left out). **The explorer's layers:** the head (with a hijab's drape) is now drawn
  before the cape's collar, the bag and the scarf, front and back, so they hang over the drape (they were under it).
  **The family link:** the main part keeps the twelve places it always had (`BASE_SLOTS` in sync.js); places added
  since go in the extras block (version 10: how many, each worn, each put aside), so older codes read the same and older
  phones skip them. Backups take them like any place (`cleanProfile` loops `SLOTS`). `v271` round-trips a scarf worn and
  gloves put aside; pyjamas (`sleepWear`) take them off.
- **Curly hair, mittens, the hijab (v2.17.0):** girls' styles `puffs` (two curly puffs), `ringlets` (long ringlets),
  `puff` (one big puff on top; hides under a hat like `bun`), before `bald` in `hairFor.girl`, so they land at the
  **end of `LOOKS.hair`** (the family link sends the hair as its place there, 5 bits: keep new styles at the end).
  Mittens and gloves (`mittDraw`) are drawn **as the hand itself** (no bare hand under them): a mitten in the arm's own
  frame (`MITT_AT`: from the wrist at the sleeve's end, leaning 20°, shortened 14%), the thumb towards the body, a
  ribbed knit cuff in the mitten's colour with a white fluffy roll where it meets the sleeve; gloves have finger lines.
  From behind: no thumb or picture, drawn where a bare hand is (over the sleeve's end, after the body); the user
  rejected them tucked under the sleeve (a stump) and straight-down blobs. The hijab's drape is 85% as wide and a
  little shorter below the chin (it spread past the shoulders). Layers: the bag goes over everything, the scarf too.
  Test `v2170` (art, explorers).
- **Colour versions turn the hue (v2.17.1):** a `DROP_COLORS` entry's number is a hue *turn* from the thing's own
  colour (`hueTurn`), not a target hue. The v2.16.18 winter entries were reckoned as if every base were red, so the
  muffler, snood, pom-pom scarf, gloves and heart mittens came out the wrong colours (a "blue" muffler was yellow);
  the turns are now from each base's colour (ids unchanged). A thing's own colour named again ("blue" muffler) is a
  nearby shade. Check new colour versions with their names on screen.
- **Scrapbook: 20 pages, a drawer that follows the finger (v2.17.2):** `SB_MAX` 20 (pages are JPEG 0.8 now). The
  scrapbook lives in localStorage beside the game's save, and a failed save is lost silently, so `scrapPut` refuses
  (the usual "No room on this phone" toast) once everything stored would pass `SB_ROOM` (4 million characters of the
  ~5 million), leaving the save room to grow. The sticker drawer is one grid (`.sb-list`): down, one row tall; a tap
  springs its height to about half the screen (CSS height transition, `sbDrawer`); a finger on the handle (`.sb-hd`)
  sets the height as it moves (`.drag`: no transition), and on letting go it springs the way the finger went (24px is
  enough; hardly moved: the nearer end). The screen's bottom padding is set to the drawer's down height, so the page
  arrows stay clear. Page dots wrap and are smaller (20 fit a phone). Test `v2172` (house).
- **Campfire smoke and embers (v2.17.3):** out (0) and embers (1) were still lines; now `campfire()`'s `smoke(k, cnt)`
  is soft puffs (a radial-fade gradient per fire, `uid` ids) rising one after another (`.cf-puff`, 4.5 s, each its own
  drift `--dx`, swelling and fading, negative delays so some are always up) and a trail fading upward (`.cf-wisp`,
  swaying). Embers: the coal bed breathes (`.cf-coal`), cracks and coals flicker (`.cf-glint`), now and then a spark
  drifts up (`.cf-mote`), a thinner smoke. A roaring fire's sparks drift sideways too (`--dx`). Transform and opacity
  only; still under reduced motion.
- **Read flows (v2.17.4):** Read's whole-sūrah Listen passes `flow` to `playList` (not a chosen āyah: that still repeats
  with the 450 ms breath). The sūrah is one recording, so when the next queued item is the next āyah of the same file
  and reciter, `flowOn()` (in the segment timer) moves the lit āyah on without pausing or seeking: the reciter's own
  breath is the only gap. Unavoidable jumps (the Basmalah's file into the sūrah's, a loop back to the start) go with no
  wait. Flowing, every file of the list is made ready before the first āyah, so a long sūrah's download is asked for
  up front (it used to ask after the Bismillah). `readplay` counts the player's pauses and seeks (≤ 2), `v268`.
  **(v2.17.16) The gaps were in the files:** `build_audio.py` joins EveryAyah's āyah recordings (each with its own
  quiet at both ends) with 0.45 s between, so a sūrah file is quiet 0.5–0.95 s between āyāt (Alafasy), ~0.8 s
  (Minshawi), ~1.4 s (Abdul Basit), ~2.8 s (Husary teaching). Each `timings.json` now has `"speech"` (where the voice
  is in each āyah, measured in the browser: `tests/run.sh speech 600 && python3 tools/merge_speech.py`; rerun after
  any audio rebuild). Flowing, an āyah plays from 0.12 s before its voice to 0.18 s after (`flowSpan`), and `flowOn`
  jumps over the rest of the quiet: about 0.35 s between āyāt. Timings are network-first in the service worker;
  without `"speech"` (an old offline copy) it plays as before. Test `v21716` (read).
- **Listen mode (v2.18.0, first called Car mode; v2.18.1 remade):** a music-player screen for revision on the way
  (`V.car`, the speaker `.cbtn` "Listen" on the map under My Tree, not in the Garden). The rest of the game keeps
  EveryAyah; Listen plays **one continuous recording per sūrah**, Juz ʿAmma only: Quran.com's whole-sūrah recordings
  with the reciter's own Basmalah joined on the front (Quran.com's sūrah files have none: it's cut from their own
  Al-Fātiḥah, āyah 1 up to āyah 2). (v2.18.2) The live California recording too, continuous: QuranicAudio.com's
  original whole-sūrah files (cached by `build_audio.py`), his Basmalah from his own Al-Fātiḥah, then the sūrah from
  āyah 1 to the end uncut, āyah times from Qur'anic Universal Audio, into `audio/listen-alafasy-live/` (the game's
  own California files are laid out āyah by āyah with gaps: v2.18.1 wrongly used those, `listen-alafasy-california`,
  whose offline copies the service worker now deletes). `LISTEN_OF` maps each reciter to its folder. Built by
  `tools/build_car_audio.py` into `audio/listen-<reciter>/` (mono 48 kbps, 0.2–2.8 MB a file, 20–34 MB a reciter;
  `timings.json` with `continuous`, `bism` and the āyāt moved along; originals cached in
  `~/.cache/little-hafiz-quest-audio/qdc/`). v2.18.0's `audio/qdc-*` (no Basmalah) are gone and the service worker
  deletes their offline copies. `LISTEN_OF` lists the reciters with a folder.
  - **Player:** its own `carAudio` plays whole files and moves on at `ended` (no timer, so phones keep going with the
    screen off or in the background); `timeupdate` paints (`carPaint`, in place). Media Session: title, reciter,
    artwork; play, pause, next, previous, seek ±10 s, seek, stop. (v2.18.2, for the phone's notification and lock
    screen to show it: `carAudio` sits in the page, the details are set before it plays, the handlers once, and a
    saved file plays by its own address (the service worker serves it from the store, with Range) rather than a blob
    URL; a blob only without the service worker.) Leaving pauses it; the game's `playList` stops it (`carHalt`).
    The next sūrah downloads quietly; ⬇️ (top) saves the ticked ones; a sūrah not saved asks first (over 700 KB).
  - **Screen:** the game's back button (`.icon-btn`), "Listen" (v2.18.2: no reciter line; it's under the title); top tools: save as a playlist, dim,
    save offline. The cover: the sūrah's map icon on its colour; pictures on (the centred button): each āyah's
    `scene` and hook as it's recited, "Bismillah" before the first āyah. Seek bar (v2.18.4: no minute marks): dragged, it
    thickens, the time big, the āyah over its right end, and the cover follows (`car.seekT`). Controls: shuffle (dim
    when off), back, the big yellow play, next, repeat (all: loop; one: loop with a 1 in the middle; off: an arrow);
    each tap bounces (`carPop`), and a word fades in over the controls (`carPill`: "Shuffle on", "Repeat this
    sūrah"). The look follows the game's theme (`isNight`), CSS variables on `.carscr` / `.carscr.light`. Dim: near
    black, fading in.
  - **Playlist:** a sheet over the cover (`.car-sheet`; v2.18.2: `.car-main` clips only below, `clip-path`, so its
    shadow fades all round; the sheet clips its rows to its corners, the list's ends fade by `mask-image`), slid up by ☰ or pulled up from the cover and down by its top
    or a list at its top, following the finger (`carShade`: pointer events on the cover and the sheet's top, touch
    events on the list). Its picker is a card like Who's playing (`carPickAsk`): memorized, in progress, all Juz
    ʿAmma (the journey's order, An-Nās first), then up to three saved. Rows: tick (plays this time: `car.off`; ☑ all
    or none), and a grip to drag into a new order (`carMove`; this time only). Save as a playlist (top) keeps the
    ticked in order in one of three places with a name (`profile.carLists`, three `{name, s, t}`; 🗑 empties a place,
    keeping its time). **Synced:** `cleanProfile` (`carSlot`), sync extras 11 (each place: seconds, name, sūrahs as
    n−78 in 6 bits), `mergeInto` (each place, the later `t`). `prefs.car = {list, repeat, shuffle, pics}` stays on
    the phone.
  - **v2.18.2:** the **Hidden Garden** too (201–206, not the silent 99 Names): each passage cut from the reciter's
    whole-sūrah recording, first āyah to last, breaths kept, the Basmalah first where the game has one (Al-Kahf,
    Al-Mulk, Al-Wāqiʿah; Al-Fātiḥah's own āyah 1 is it): `build_car_audio.py --only 201,…` merges into each
    `timings.json`. A "Hidden Garden" playlist (the Garden's map has the speaker too), its stops in
    memorized / in progress too; saved playlists take them (`carSlot`; sync extras 12: sūrahs as n−78 in 8 bits, 11
    read as 6). Built-in playlists in the **muṣḥaf's order** (`carAt`: An-Naba' first, An-Nās last, the Garden's
    passages where they stand). **Speed:** the game's `speedChip` at the right of the row over the seek bar (the āyah
    moved under the reciter), sharing `prefs.speed` (the speed card and slider set `carAudio.playbackRate` too);
    Bedtime has it, quiet (no orange), in its lower box's top-right corner. The chip's gauge and number centred
    (viewBox `0 2 24 16`, even padding). **Downloads:** no ⬇️ button; the first time a sūrah isn't saved, one card
    (`carAskDl`): "Download <sūrah>?" with Just <sūrah> / Whole playlist (n sūrahs) / Not now; the whole playlist
    = this one, then `carSaveAll` for the rest (`downloadAudio(…, asked)` skips its own question).
    Pictures off: the cover is just the Arabic name (the dim screen too); dim's lines stacked. Settings → Look →
    "Listen mode cover box" (`prefs.listenBox`, on): off, the cover has no coloured box (`.carscr.nobox`).
    (v2.18.3) The cover a little bigger, padded; an āyah's two or three pictures drawn smaller (`:has(.e:nth-child(n))`)
    so they and their glow stay inside it; with no box nothing is clipped. The āyah's word a little lower under them (v2.18.4: 20px above it). **Swipe:** sideways
    on the cover (`carSwipe`; the first way a finger moves decides: sideways = swipe, up/down = the playlist shade)
    follows the finger; past 80px or flicked, it slides off and the next (left) / previous (right) sūrah slides in
    (`carSkip(d, true)`: back is always the previous, not a restart); short, it springs back. Buttons' on-states
    drawn in the template (no colour flash when redrawn).
  - **v2.18.5: one Custom playlist** instead of three saved ones (no save-as button, card or delete). The picker:
    Memorized, In progress, All Juz ʿAmma, Hidden Garden, Custom. Custom holds every sūrah (Juz ʿAmma + the Garden's),
    the chosen first in their order, the rest unticked after (muṣḥaf order); its ticks, tick-all, moves and a tapped
    name are kept at once (`carKeepCustom`: `profile.carLists[0] = {name: 'Custom', s, t}`, the other two places
    emptied; shuffled, the chosen order stays). Same sync (extras 12) and merge (later `t`). A list saved in
    v2.18.0–4 opens as Custom (`carCustom`: the first non-empty place); `prefs.car.list` 'c0'–'c2' → 'custom'.
  - **v2.18.6:** it opens on Memorized the first time, then the playlist last chosen (`prefs.car.list`; the Garden's
    map no longer switches it to the Hidden Garden); leaving the screen folds the playlist sheet (`go()`: `car.pl`).
  - **Redrawn in place:** `render()` morphs the same view (`morphKids`), so `carMount` adds its listeners once
    (`main._car`) and cached icons are redrawn when emptied. Test `v2180` (audio).
- **My House keeps its state (v2.17.5):** lights by room (`houseLights`), shut blinds and curtains (`houseShut`: their
  `data-w`, the glass door's `patio` too; not the shower's, the bath's own) and the star projector are kept per
  explorer on this phone in `prefs.house[id]` (`{ l, c, p }`, cleaned in `cleanPrefs`, like `asleep`): `houseLoad()`
  in `V.house`/`V.yard`, `houseKeep()` on every switch, blind, projector, bed and wake; `houseBlinds()` on mount sets
  them without animation. Before, blinds lived only in the drawing (going to bed redrew the house: they opened) and
  lights reset on a restart. Test `v2175` (house), which reopens the game.
- **Bag straps along the sides (v2.17.5, v2.17.6):** two-strap bags come over each shoulder and run down the shirt's
  sides (in line with them), ending at its edge as if round under the arm (`M72 154Q69 188 61.6 206` and its mirror;
  the user rejected straps down the chest and straps angled out to the armpit); one-strap bags (satchels, pouches,
  sling bags) hang down the right side to the hip (`M112 154Q118 184 …`); the book pouch's one strap runs down the
  left side like the others (no loose buckle). In a hijab, from the front, the bag is drawn before the head so its
  straps come out from under the drape (from behind it's over everything). The front view draws a
  sticker and a badge over the bag (`neck + bag + stk`), the bag still over the scarf and a hijab's drape. The belt
  bag is a chest bag and stays as it was.
- **Bedtime relights campfires (v2.17.7):** a bedtime step said in full (`btsaid` filling its last bead: once for Āyat
  al-Kursī and Āmanar-Rasūl, three times for each Qul) counts as practice: `stokeFire` for that sūrah when it's
  memorized (`surahDone`), so its campfire roars again (and flares on the map, `relit`). Moving between steps with the
  dots or a swipe counts for nothing. Test `v2177` (map).
- **Earmuffs, winter gifts (v2.17.8):** the earmuffs' cups sit over the ears (centres x 41 and 143, round fluffy puffs;
  they were 22-wide clouds at x 51/133, over the cheeks). Surprise gifts choose a kind first, at random among the
  13 kinds (not one of the last three); December to February (`winterNow`, `window.__month` in tests) scarves and
  gloves are three times as likely (about a third of things then, a seventh otherwise). Test `v2178` (gifts).
- **Helmets (v2.17.9):** 15 surprise hats in `DROP_NEW` (each its own design): bike, hard hat, miner's lamp, knight,
  ski, skate, racing, riding, robot, golden crest, diving, bubble, dragon, hockey, jet pilot. Open ones are domes to the
  brow (`helmDome`); full ones (`helmFull`: a shell round a window, `fill-rule="evenodd"`) have a see-through visor
  (a tinted fill at low opacity) so the face and glasses show (hats are drawn after glasses). Back views: `helmBack`.
  "of 509 things" for a boy (`v2123`, its girls' check run out of winter: `w.__month = 5`).
- **My Tree's fruit bigger (v2.17.10):** every fruit's scale `k` × 1.6 (each still its own size, kinds still apart via
  `FRUIT_K`), and its tap circle grows with it (`max(13, 11 · k · FRUIT_K)`).
- **17 more designs (v2.17.11):** capes (snowflake, rainbow: colour bands clipped to the cape, ocean wave), shields
  (snowflake, crescent moon, dragon-scale), buddies (penguin, polar bear cub, puppy, fox cub), neck (spotty bandana,
  bow tie: nothing from behind), hands (`MITTS`: snowflake and bear-paw mittens, stripy gloves: `stripes` in
  `mittDraw`), shoes (fluffy snow boots `fur-boots`: `snow-boots` was taken; ice skates). `flakeD(x, y, r)` draws a
  snowflake. A fluffy collar was drawn and dropped (it looked like a beard). "of 526 things" for a boy (`v2123`).
- **Puzzle drag scrolls (v2.17.12):** a piece dragged within 120px of the top or 90px of the bottom scrolls the window
  that way (up to 14px a frame, faster nearer the edge), the place under it lit again as the page moves (`pzRoll`,
  `pzOver`). The loop checks every frame that this drag is still on, on the puzzle, its ghost still there, and
  `endDrag` cancels it (the v2.16.17 rule). Test `v21712` (puzzle).
- **5 more buddies (v2.17.21):** a phone (rings: `.pr-mv-ring` wiggle, its screen lit with a heart and ring lines:
  `.pr-mv-glow`), a puzzle (Rubik's) cube (its top row twists: `.pr-mv-twist`, a clipped repeating strip), a light
  bulb (`.pr-mv-glow`: lit a while, rays), a water bottle (bubbles rise: `.pr-mv-bub`), a toy jet plane (floats,
  exhaust flickers; no weapons). All `fresh`. The rain cloud, sleepy moon and cat cushion already existed (v2.17.18).
  "of 553 things" for a boy; `v21718` checks all 20 new buddies.
- **Fruit lands apart (v2.18.2):** `dropFruit` picks from fixed spots 24px apart, four each side of the tree (the
  animal's side first), jittered 2px: a fruit takes one spot, so four at once always find clear ones (8 random tries
  could all miss, and `fruit` failed about half the time).
- **Toys and new arrivals (v2.17.19):**
  - *7 toys* (surprises): a spinner watch (the family's own: a see-through green three-armed spinner with gems), a
    pinwheel stick, a star wand, a spinning top (buddy), party shades, a twinkle crown, a disco shield. Their show runs
    every so often (an 11 s cycle, the show in its first quarter, css/art.css "toys": `.pr-mv-spinw` spins fast and
    slows, `.pr-mv-rgb` glows through the colours in `currentColor`, `.pr-mv-bulb` flashes, `.pr-mv-tstripe` whirls a
    top's stripes) and at once when the explorer is tapped (`toysGo`: map/start `poke`, My Explorer `exmove`; restarts
    those parts, keeping their delays apart, not a buddy's). Glows are hidden at rest and on gift tiles.
  - *New arrivals:* surprises were random over ~850 things and stickers, so new ones hardly turned up. Everything from
    the winter things (`FRESH_FROM`, `wool-scarf` in `DROP_NEW`) on, and their colour and pattern versions, is
    `fresh`; half the thing-gifts pick only from fresh ones still to win (about 2/3 of things given, 1/3 of all there
    is). Nothing is held back by sūrah: surprises are only paced by stars (`surpriseRoom`); sūrah treasures are their own.
  - Tests `v21719` (art); `v2123` "of 548 things", its girls' sample 150 surprises.
  - *(v2.17.20)* the star wand and the disco shield went (magic and discos aren't this game's): a **bubble wand**
    (`bubble-wand`: bubbles float up and fade, `.pr-mv-bub`, each its own drift) and a **star-pattern shield**
    (`tile-shield`: an eight-pointed star on teal, its ring of tiles lighting in turn) take their places in `DROP_NEW`
    (same positions: family links carry over) and in `RENAMED` (owned, worn or put aside: the new one instead;
    `renameOld` now maps worn and stashed outfits too). Keep toys everyday: no wands of magic, no party lights.
- **v2.17.18 (one release):**
  - *15 buddies* (`PET`, in `DROP_NEW`): robot (waves: `.pr-mv-wave`), earth ball (its lands go round: `.pr-mv-erth`; tiny
    arms and feet), Saturn (ring rocks; arms, legs), sleepy moon, rocket pal (lift-off), tower crane (hook swings), bike,
    blob / jelly / cat cushion (`.pr-mv-wob`), rain cloud (`.pr-mv-rain`), and from the family's toys a watermelon slice,
    a blanket bear, a sleepy cat cushion, a sunflower; a bread slice. New moves in css/art.css (only on the explorer and
    at My Tree). Buddies with eyes have `shut()` eyes for the night (`v2104`; the moon and the cushion always shut).
    No corgi (the puppy is one). "of 541 things" for a boy.
  - *Tower fan* in the bedroom (by the bed's foot, the plant in front) and its remote on the bedside table: a tap (either)
    blows (breezes sweep) and turns side to side, the display lit; kept with the house (`prefs.house[id].f`).
  - *World map* on the study's wall where the "Iqraʾ" poster was (the user's choice): `ART.worldMap(done, pins)`, an old
    adventure map: a paper-toned sea, every world its own land shaped like it (flower meadow, pine forest, curved dune,
    split mesa, crescent moon with star islets, the clouds floating with a shadow, a mountain range, the Garden's heart
    island), no trail; a tick on each world finished, a pin per stop memorized (`houseWorldMap`; the house's cache key
    has them). The user rejected ovals inside one land, a dark sea, and a trail between worlds.
  - *Reading a map:* the world list open (`case 'worlds'`), `mapRead(true)` puts `ART.mapSheet()` into the map explorer's
    SVG under its own hands (the last two `.ex-arm-*` groups: gloves and watch stay on), `.mex.reading` hides the stick
    and nudges head and eyes down (CSS `translate`, so the blink and tilt go on); `closeRail` folds it away.
  - *Up after sunrise:* `prefs.sleptAt[id]` (bedtime, cleaned with `asleep`); `houseMorning()` (from Continue, `V.house`
    and the minute timer) wakes an explorer asleep since before a sunrise (`sunDown`, the sun where the phone is, not the
    theme): by the bed, every light on again. Waking by hand turns the bedroom light on day or night.
  - Tests `v21718` (fan, buddies), `v217182` (map, reading, waking); `v2150` knows the Shapes tool; allgifts has 300 s.
- **Shapes on the easel (v2.17.13):** a Shapes tool (last in the row, `EZ_TOOLS`) pops up a tray over the page's
  foot (`.ez-tray`, shown by `.ez-box.shapes`): line, rectangle, circle, triangle, star, heart, arrow; outline or
  filled (`ezSolid`). The shape floats in `.ez-live` (an SVG over the canvas in the page's 600×780 units) as `ezLive`:
  `{k, col, fill, cx, cy, w, h, r, kx, ky}` (a line or arrow `{k, col, p1, p2}`), drawn through `ezMat` (translate,
  rotate, a skew matrix, scale) with a non-scaling 12-unit stroke; handles sized by screen pixels. Corners stretch it
  in its own frame, the top/side pills skew it (±55°), ↻ turns it (snaps near right angles), ✕ drops it. `ezCommit`
  stamps it on the canvas (`Path2D.addPath` with the matrix, `ezSnap` first so Undo takes it back): on a tap on the
  page, another tool, another shape, Save, leaving (`easelSave`). Undo with one floating drops it. Test `v21713`.
  **(v2.17.14) On a phone they barely moved:** `touch-action` is ignored on an SVG's own shapes, so a drag on a handle
  was taken for a pan and cancelled after a few pixels; `.ez-pad` and `.ez-live` now have `touch-action: none`, the
  finger is captured by the frame (`.ez-pad`, not the handle that's redrawn), and every handle has a finger-sized
  invisible touch area. A PointerEvent sent by a test skips the browser's gesture handling, so `v21713` passed; the
  real check is `tests/touch.mjs` (DevTools touch events in a Linux Chrome, case `tch`): old code 131→141 px for a
  60 px corner pull, new 131→251.
  **(v2.17.15)** the tray is changed in place (`ezTrayPaint` toggles classes; drawn again, it replayed its pop-up each
  tap); Shapes tapped again closes it, puts the shape down and goes back to the tool before (`ezPrevTool`).
- **Days in a row across phones (v2.16.5):** `mergeInto` joins the two streaks (`joinStreaks`): each is the run of days
  up to its last day (`[last day, count]`); runs that meet or overlap become one (17 days up to yesterday on one phone +
  today's first day on the other = 18), apart the later run is kept; `best` follows. Before, only the phone with the
  later last day counted, so the other phone's run was lost (a family reported 17 on one phone, 1 on the other). A phone
  that already took the 1 gets the full run back at its next sync with the phone that still has it. Test: `v2165`.
- **Up to 10 explorers**, all shown on the map in the world of the sūrah they're on (`cfg.others` → `js/map.js`).
- **Surprises are paced** (v2.7.22): the everyday things (`DROPS`, ~160 per explorer since v2.8.4, incl. pattern
  versions) and 40 stickers come at most `6 + pool × stars / 505` (`surpriseRoom`), so they last to the last star; paced: the
  daily gift, first-finish level gifts, checkpoint stickers. Milestones are never held back (`milestone` arg):
  a journal page, 7 days in a row, the Teacher's daily / rematch gift; after every star his tests bring the rest.
  An early star-track prize comes only once every surprise is collected (`giveLevelGift`).
- **Every first finish brings something** (v2.11.0): when a step finished the first time (a new star, or the Big
  Puzzle) brought nothing else, `giveBonusSticker` gives a **bonus sticker**, never held back. They are the stickers
  after the first 40 (`fill` in art.js; `REG_STK` in game.js is the 40, the only ones in the surprise pool, the locked
  "?" tiles and "N of M things won"): 35 of the map's things (`propSticker`, wide ones scaled to fit, glows left out)
  and a gold and a shimmer (rainbow foil) edition of all 75 (`gold-<id>`, `holo-<id>`: the same art, a foil edge from
  `lhq-foil-gold`/`lhq-foil-holo` and three still twinkles), 185 in all. Order: a new map picture, then gold of one
  collected, then shimmer of a gold one, foil of one not collected last. Simulated over the Juz (3 steps a day), about
  215 first finishes need one. v2.11.1 adds 35 hand-drawn ones (`d-<name>`: food, animals, nature, space, everyday
  things; their own gold and shimmer editions too), 290 bonus stickers in all, enough for the whole Juz. Every sūrah memorized unlocks the map stickers too, not the foil ones (like colour versions).
- **Badges**: star badges (100…500 stars) and (v2.11.1) **world badges**, one for each world memorized (every
  sūrah's Stepping Stones; `world1`…`world7`, a crest in the world's sky and ground with its emblem and its
  number on a ribbon; given by `giveStarBadges`, so every load and sync rebuilds them). `badge: true` marks both
  kinds (not `stars`). A memorized world had nothing to keep before (a golden one wins its ride). They have their own My Explorer tab (🏅 Badges) and are pinned on the other side of the
  shirt from the sticker (`prof.medal`, one at a time; `pinned(p)` gives the explorer drawing both; art `badge(id,
  medal)`). Still stored in `prof.stickers`. An old save's badge worn as the sticker moves to `medal` (`cleanProfile`,
  the comfy stash too); family links carry it in extras version 6. The Teacher never takes badges.
- **The Hidden Garden (World 8, v2.12.0).** Its six stops are `S` entries 201–206 appended after the Juz (`garden:
  true`, `sura`, `from` for a passage that doesn't start at āyah 1: 202 = 2:255, 203 = 2:285–286; 204 = 18:1–10;
  `bism: false` for 201–203). **Juz ʿAmma's numbers never include them**: `J` (the Juz, 37) feeds stars (505), %,
  worlds, prizes, surprises and the summit; `GS` (the Garden, 6) has its own (`gardenProgress`, `gardenStars`,
  `GARDEN_MAX`). `ayNo(s, k)` gives an āyah's real number, `snum(s)` its label ("2:255"), `whole(s)` says "all of it"
  for a passage instead of "whole sūrah". **One map at a time** (`inGarden`, not saved): the gate by the Summit
  (`.mgate8`, `cfg.gate` in map.js) mounts the Garden's map (`mountGarden`, a pavilion in place of the summit,
  `topProp`), its gate at the start goes back; opening a Garden stop from anywhere (`go` with `i`) switches too.
  The explorer stands at `prof.at` on the Juz and `prof.gat` in the Garden (`setAt`). map.js takes world numbers
  through `aw()` (the Garden is world index 7, `GARDEN_W`; its art at `WORLDS[7]` in art.js). **Rewards:** a lantern
  lights on My Tree for each stop memorized (`treeLantern`, on a string between two poles while the tree is small);
  each stop's treasure (green, `from` 201–206: medallion cape, guardian shield, starlight aviators, cave-lantern
  staff, sky falcon, pearl-shell pack) and its golden edition for every star; the World 8 badge when all six are
  memorized; the garden bike (`garden: 'ride'`) when all are golden. Its surprises (`giveGardenGift`, never held
  back): 42 everyday things (`garden: 'drop'`: 18 bold two-tones, `twoOf` (snapbacks, high-tops, wayfarers, sling
  bags, quartered shields), and 24 editions in its mosaic/vines/rosette patterns), then 24 Garden stickers and their
  gold and shimmer editions. **No wings, no flying carpet, no round glasses** for it (the user's rule: not fantasy, not
  magic). `PATS` in art.js is pinned to the six old patterns, so the Juz's pattern versions keep their ids. **Its
  journal and riddles are its own** (one page, `JOURNAL[7]`, `GARDEN_EMOJI` picture finds; riddles in
  `prof.griddle`, `RZ()`/`rKey`, `RIDDLE_G`); My Tree and the worlds list stay shared. The Teacher roams all eight
  worlds and may test any memorized stop (`WORLD_THROWS[7]`); the Stranger never comes to the Garden. Old journal
  bitmaps decode with `JKEYS_JUZ`. **Sync:** `FORMAT 4` (format ≤ 3 links still read), extras version 7 carries
  `gat` and `griddle` (`gq`). **Audio/words:** `tools/build_audio.py --only 201,…` builds just those (`GARDEN` maps a
  key to its sūrah and āyāt; timings merged into the existing `timings.json`), `tools/build_words.py` slices the same.
  Text was converted from the QPC Hafs text to the game's own convention and checked against all 564 Juz āyāt; the
  146 simple meanings are kid wording on Saheeh International: **the user still needs to read them over.**
- **The Hidden Garden, fine-tuned (v2.12.1).**
  - **Its stars count:** a new star is judged by `starsOf(s)` (the Garden's own count for a Garden stop, Juz ʿAmma's
    for the rest). Before, every Garden step looked like a revision (no gift, no star on the done page), because
    `totalStars` is the Juz's only. Garden done pages don't show the Juz's "next prize" line.
  - **One gate, no label:** `ART.gardenGate(back, open)`, an iron gate of upright bars between stone pillars (viewBox
    `-6 0 112 110`). By the summit it is shut, snow drifted up its feet, a boulder and ice crystals at its sides, green
    seen through the bars; in the Garden it stands open, roses climbing it, the snowy peak seen through. The landmark
    `garden-arch` (it had a green door, a "second gate") is now a **rose arbour** with a bench (same key, so journals
    and links are unchanged; journal name "Rose arbour"). The worlds list and journal tab use the pavilion as the
    Garden's icon. While a riddle is open the map has 96 px more at its foot (`body.riddling #map`), so the clue never
    covers the gate.
  - **Through the gate** (`gardenTrip`): the gate swings open, the map zooms into it (`.mroot.gzoom`), a glow fills the
    screen (`.gtrip`: petals going in, snowflakes coming out) and fades over the other map. From the worlds list, from
    the middle of the screen. Reduced motion: straight there.
  - **The pavilion** at the top (`.msummit[data-k=garden-pavilion]`) can be tapped: it lights up with a chime and
    sparkles (`poke` kind `shine`), solves its riddle and goes in the journal (it couldn't before: it isn't an
    `.mprop`). One day a house to go into (open items).
  - **Fuller:** `ART.SCENERY_EXTRA[7]` (cypresses, clipped hedges, tulip beds, a potted orange tree, flower urns) is
    placed with the rest but isn't in the journal or riddles (`PROPS_BY_WORLD` stays as it was, so journal bitmaps
    don't move); the Garden places a prop every 34 px of height (others 44); its lawn pattern shows on its one (top)
    band too (`.mb-garden.mb-top::before`); grass tufts and a third butterfly in its ambient layer; the garden lamp
    hangs on its post (it floated above it).
  - **Every Garden riddle has an answer on its map** (`tests/cases/v2121.js` checks each one).
  - **My Tree's lanterns:** only the lit ones (memorized, golden with every star), none waiting dark; from size 0.35
    they hang from the low branches and glow; on a younger tree they stand in the grass by the trunk (no posts).
  - **Progress page:** the Garden's two tabs work on their own (🏮 Lanterns: memorized; ⭐ Stars: `gstars`); before
    both were lit. My Achievements has no Garden box (kept even, the user's call).
- **The 99 Names of Allah (v2.12.2, stop 207, `asma: true`):** the Garden's seventh stop, ten "lines" of names (nine
  of ten, the last of nine: the common list, Al-Aḥad at 67), two checkpoints (lines 1–5, 6–10), 9 stars; each line
  has its own pictures, hook and action, each name is a word (Mālik-ul-Mulk two, Dhul-Jalāli wal-Ikrām three) with its
  transliteration and meaning in `words.json` (the game's own). Shown as "line"/"lines" (`AY(s)`/`AYS(s)`), "99" as its
  number, no "sūrah" title, ✦ between lines in Read instead of āyah marks. Treasure: a tasbīḥ bead bracelet (watch
  slot) and its golden edition; a seventh lantern; its riddle in a second Garden riddle set (so no one's order
  reshuffled). **Its voice** (`voice: "names-sadiq"`, `VOICE`/`recOf`): one folder played whatever reciter is chosen,
  saved for offline with every reciter (`audioFiles`). The only clearly licensed recording found: Mohammed Sadiq's 99
  clips on Wikimedia Commons, CC BY-SA 4.0 (not a sheikh: the user chose it, to be listened to first).
  `tools/build_names.py audio --ffmpeg …` downloads them (politely: Wikimedia rate-limits anonymous downloads to about one
  file every few minutes; the user chose to stay anonymous), trims, levels and joins them into `audio/names-sadiq/207.mp3`
  with word timings (a multi-word name cut by its letters). **Until that is done the stop is `silent: true`** (no Listen,
  a tap says the recitation is coming). See open items.
- **The 99 Names' recitation: none for now (v2.12.4).** v2.12.3 shipped two voices (a child's nasheed for lines, Mohammed
  Sadiq's Commons clips for a tapped name); the user found the pronunciation wrong and the permission unclear, so v2.12.4
  took both out (stop 207 is `silent: true` again: no Listen, a tap says the recitation is coming; the service worker
  deletes any `audio/names-*` saved on a phone). The machinery stays for a proper recording: `voice`/`wordVoice` on the
  stop name a folder each (`VOICE`/`WVOICE`, `recOf(id, n, item)`: lines and the whole from `voice`, a tapped name from
  `wordVoice`), the opening ("Huwa Allāhu alladhī lā ilāha illā huwa", `opening`) is the voice's line 11 (`OPEN_K`) and
  shows in Read where a sūrah has its Bismillah (it shows now too, without sound). `tools/build_names.py` builds a voice
  from clips (`audio`) or from one recording aligned by Whisper (`nasheed`). The removed files are still in git history
  (v2.12.3's commit).
- **Fair surprises (v2.12.3):** `giveSurprise` never gives the same kind twice in a row (`lastKind`: after a sticker, a
  thing to wear; after a thing, a sticker or another kind; a thing whenever fewer than 60% of the last six gifts were
  things, so every explorer gets about the same share) and keeps clear of the last three kinds of thing while others
  are left (`recentKinds`); it picks a kind first, then a thing of it (a design 60% of the time over its colour
  versions), so a watch is as likely as a shirt. `giveBonusSticker` after a sticker gives a thing instead (past the
  pacing). Simulated in `v2123`: 12 explorers × 30 surprises, no repeats, 60–73% things, 5+ kinds in the first ten.
  **28 new everyday things** (`DROP_NEW`, v2.12.3): mirror, cat-eye, sport wraparound, glowing neon and hexagon shades;
  glowing aurora, ocean and thunder watches, paw print and planet watches; a light-up hiking pole, rope-wrapped and
  carved staffs, a pro trekking pole; mesh trucker, light-up and camo caps; a straw sun hat, a propeller beanie (it
  spins), a safari helmet; light-up sneakers (glowing soles), checkered skate shoes, snow boots, racing sneakers; keychain,
  roll-top and light-up backpacks and a belt bag. Glowing ones use `.wglow` and are tier 2. **19 more** (v2.12.4): raglan
  tee, rugby shirt, zip-up hoodie, denim jacket, knit sweater (`TOP`, stripes kept inside by `tband`/`torsoX`), star-knee
  and zip-pocket pants, cozy earmuffs, a canvas tote, canvas sneakers, slip-ons; and cool ones: glowing galaxy and
  lightning capes, glowing neon and compass shields, flame shades, a glowing LED visor, a heart watch, a fishing rod.
- **For girls (v2.12.5, the user's ask: the surprises leaned to boys):** 27 everyday surprises with `for: 'girl'` (only
  girls get them; the kind-first picker counts the hijab kind twice, so a girl gets hijabs about twice as often as any
  other kind): 16 hijab styles added to
  `HIJABS` (prints clipped to the hijab, trims along the face, their own pins: cherry blossom, lavender daisy, mint leaf,
  peach hearts, sky clouds, butter gingham, strawberry, pastel rainbow, butterfly, tie-dye, big bow; and cool ones, tier 2:
  galaxy, sunset ombré, sparkle, flower crown, pearl trim) and 11 flowery, pastel things (a flower crown, ruffle blouse,
  pastel cardigan, floral pants, flower purse, bow backpack, ballet flats, flower glasses, lace parasol, petal cape, bow
  watch). Helpers `flower5`, `heartD`, `bow`, `faceArc` next to `HIJABS`. **v2.12.6: 14 more**, also girls only: lemonade,
  cherries, pastel stars, watermelon and lilac lace hijabs, and (cool) moon-and-stars and rainbow glitter ones; a heart
  purse, sparkle sneakers (glowing), a pearl bracelet (watch slot), a flower dress, a bunny buddy (an animal buddy: it
  blinks, sleeps and gets hungry at My Tree), a flower basket (stick slot) and a lace cape.
- **How to play (v2.12.10):** ten cards now. The journal card taps a sheep that flies into the book (+1, `.jtap`); a new
  card, "Watch your tree grow", crossfades the explorer's own tree at four sizes (`growingTree`, drawn once, with
  `treeInfo(prof, size)`: the size can now be asked for); "A little every day" has a drawn stopwatch (`CLOCK_SVG`; the ⏱️
  emoji blurred that big). `fmtTime(0)` says "0 min" (not "not yet").
- **How My Tree grows (for reference):** size = āyāt learned 30% + sūrahs memorized 30% + golden sūrahs 40%, plus practice
  up to 15% (`prof.grow`: each game finished in a sūrah, once a day per sūrah; 200 points for the full 15%), never past
  100%. Blossoms from 15% (one per memorized sūrah, 3 to 10 as it grows to 25%); fruit from 25% (2 at first, up to 32 at
  100%), and the blossoms thin out as fruit comes (from 8 down to 2). Fruit kinds come in order (dates, figs, olives,
  pomegranates, grapes, apples, oranges, bananas; `ART.FRUIT_TYPES`, `ART.TREE_STAGE`): one more about every 7.5% (2 at
  33%, 3 at 40.5%, 4 at 48%, 5 at 55.5%, 6 at 63%, 7 at 70.5%), all eight by ~78% (v2.12.11; figs brighter for night).
- **Bedtime by the campfire (v2.13.0):** a campfire beside the Garden's pavilion (`cfg.bedfire` in js/map.js, the
  scenery kept clear of it), lit after sunset (`bedtimeOpen()`: `sunDown()`, the same local sunset as Auto theme;
  `window.__bedtime` forces it in tests); in the day cold logs, a tap says it is lit after sunset. It opens
  `V.bedtime`: `ART.bedtime(look, outfit)` draws the night (moon, stars, slow clouds, birds now and then, trees and
  bushes in the firelight, soft grass, fireflies; css "bedtime"), the explorer sitting cross-legged on a mat
  (`explorer(..., { sit: true })`: staff, shield and cape put down, the buddy beside, moving as everywhere) and the
  Teacher sitting on his rug (`elder(mood, noStaff, sit)`). `BT_STEPS` (v2.14.1): Al-Ikhlāṣ, Al-Falaq, An-Nās, three
  times each (✓ Said it fills a bead; after the third, "MāshāAllāh" and the next; a dot picks any), then goodnight by
  name (the scene dims). The duʿā for lying down (Allāhumma bismika amūtu wa aḥyā, `BT_DUA`) is the bed's in My House
  since v2.14.1 (it was bedtime's last step, v2.13.1–v2.14.0). Listen in the bar plays the sūrah with its Basmalah (`fabTarget`). No gifts,
  no timer, nothing saved.
- **My House as a dollhouse (v2.15.0):** two floors seen from the middle of the house (one vanishing point, `VP`).
  Geometry in `ART.HOUSE` (house units, the explorer 280 tall): `AREAS` (upstairs: bedroom, play, loft, wardrobe,
  bathroom; downstairs: kitchen, dining, foyer, living, study; `z` = the old strip room number, living 8, loft 9;
  `NAMES`/`ICONS` are indexed by `z`), `COL` (column x's), `Yu`/`Yg` (each floor's top), `XF[z]` (strip drawing →
  house: `matrix(s,0,0,s,tx,ty)`, `at(z, x, y)`), `STAIRS`, `HOLE` (the stairwell opening in the loft's floor),
  `ENTRY` (the mat), `BED` (strip units). `ART.house(o)` still draws each room as before along a strip (`sec(k)` keeps
  each room's part apart, `bgFor(i)` its walls and floor, `<!--HLIT{i}-->` its light), then composes the house: each
  room clipped (`#hc{z}`) and scaled as the back wall of a box (ceiling, floor, the one side wall: left rooms their left,
  right rooms their right); a door in the inner rooms' side wall and both foyer walls (`.hdoor[data-door][data-fl]`,
  `.hd-shut`/`.hd-open`, open only while the explorer walks through; the bathroom door's 🤲 above the wardrobe's);
  windows on the outer walls; the foyer (the hall as it was, the stairs straight in and up), the loft (two wingback
  armchairs, table, floor lamp `data-z="9"`, the easel), plants (`data-h=plant`), cuts, roof, chimney (over the
  fireplace), lawn. The backyard (`#hyard`: sky, hills, My Tree further off, fence) is seen through every window via
  (v2.15.3: a still picture, below) upstairs windows see it raised (looking down). Game: `st.x` + `st.fl`; `.hs-view` scrolls both ways, a floor fills
  the screen's height (`--hk`); the explorer placed by its feet (`--ex`, `--ey`, `--es`); `houseRoute` (along a floor;
  upstairs round the back of `HOLE`; between floors up/down `STAIRS`), `houseWalkTo(x, fl, then)` walks it segment by
  segment; ‹ › walk to the next room on the floor (`houseStop`), ⬆️/⬇️ in the bar (`hfl`) takes the stairs; a tap on
  anything works out its floor from its height. Sleep/quilt via `houseBedAt()`. **The easel** (`V.easel`, `ezTool`,
  `ezCol`): a 600×780 canvas, marker/brush/crayon/pencil/eraser/fill (`ezFill`, flood fill), 12 colours, 🗑️; on Back the
  page goes to `easelPic` (memory only: not saved) and shows on the loft's easel (`.easel-img`, `.drawn`). **The
  backyard:** `ART.tree` also returns `far`/`near`; `yardLayers()` = My Tree's layers without their taps. On the
  Garden map `ART.backyard()` (`.mback`, `HOME_H` 900) behind the cottage: lawn → `yard`, tree → My Tree; two critters
  run across by CSS (`.mb-run`). `V.yard` (`ART.yardScene`): swiped sideways; `ytap` fills the can (`yardFill`), a tap
  on the ground/flowers/tree (`ywater`) walks over and pours (`yardWater`: drops, wet earth, ✨, the can lighter;
  refills itself first if empty); a rabbit or squirrel runs by every 7–15 s; the back door (`yin`) goes in. In SVG,
  flips/tilts are attributes (CSS transforms on SVG groups turn round the wrong origin). **v2.15.1:** the map's
  backyard uses My Tree's far hills without their sky (`hills`) and its bushes and flowers without its ground
  (`bushes`, `flowers`: the ground's bands made patches on the lawn); the lawn is My Tree's grass (`#7acb6a`), its
  things night-tinted (`nightTint`); the Garden map's top band turns from sky to ground at the hills' foot
  (`homeT() - 669`, px stops instead of %), so there's no line behind the backyard.
  **v2.15.2:** the backyard screen's back of the house drawn like the cottage (half-timbering, stone base, shingled
  roof to its ridge, chimney, a shuttered window with a flower box, the arched back door on its step with a lantern, a
  pot of lavender, gutter and downpipe, ivy); `yardScene(L, night)` night-tints its own things (lit windows and the
  lantern in `rgb()` so `nightTint` leaves them bright).
  **v2.15.3:** no parallax and no live drawing in the windows (it was laggy on phones): `houseYardArt(o)` draws the
  backyard (`base` without My Tree: drawn inline behind the house; `tree`); `ART.houseYard(o)` is a band of it with My
  Tree (`YARD_PIC`), which the game turns into one JPEG once (`houseYardPic`: SVG → canvas at 0.6, keyed by night and
  the tree) and puts into every window's `.hyimg` (upstairs ones shifted to look down on it). The dining room has a
  sliding glass door behind the table (`data-h=patio`, the backyard through it; tapped, `.isopen` slides its right
  panel and the explorer goes out: `houseYardTrip`, Back comes back in); the backyard's back of the house has the same
  door (the dining room seen through it; `yin` → `HOUSE.PATIO`). The stairs have duʿās (🤲 `stairsup` at the foot,
  `stairsdown` at the top: Allāhu akbar going up, Subḥānallāh going down, from Jābir in al-Bukhārī), also shown (no
  button) as the explorer climbs. The easel stands on three board legs with rubber feet and a brace. A tap on a window
  or the glass door is measured by its frame (the wide picture inside would throw it off). The in-game notes: the
  2.15.0–2.15.2 entries had never gone into `changelog.json` (an insert that didn't match): `v2150` now checks the
  newest entry is this version; just updated, the notes are fetched at once (`loadChangelog` at start).
  **v2.15.4:** the house shows only its inside (`HOUSE.IN`: wall to wall, the roof's base to the floor's front; the
  svg's viewBox and `.hs-strip` are that box, everything placed from its corner: `--ox`/`--oy` in CSS, `IN.x`/`IN.y` in
  `houseCam`, `houseLabel`, `houseWalkTo`, `houseTap`); every window has curtains or a roller blind (`data-h=curtain`
  `data-o=b`, the same tap as curtains; the outer side-wall windows one in perspective; the loft window `windowC`);
  the living room's switch lowered. New things to do: the stove (`data-h=stove`, `.on`: burners lit, knobs turned),
  a glass of water (`data-fx=drink`: `houseEat(b, '💧')`), sitting (`houseSit`: sofa, armchairs, chairs; `.sitting`,
  the explorer's `sit` pose on the seat, up again on the next walk), playing with a toy (`housePlay`: `.play` jumps),
  watering a plant (`houseWaterPlant`: `.hs-wcan`). Panning stopped: the explorer repainted (asleep in bed a phone
  could lose them). The easel: its bar and buttons like every other screen's, tools and colours in two rows; the
  drawing kept on this phone (`localStorage` `lhq_easel_<explorer id>`, not in the save or backups; a blank page keeps
  none, and the easel shows the house). The map: the backyard has My Tree's own sky above its hills (`tree().sky`),
  `HOME_H` 850, and the fixed horizon (`.mhz`) fades out over it (`horizon()`). **The backyard screen** is My Tree's
  view made wide (`YARD_VB` -780…1180): its back, tree and front (buddies, tufts) without their taps, no fences; the
  back of the house shows the dining room and the play corner as drawn in the house (`ART.houseParts()`, the rooms of
  the last `house()`, parsed by the HTML parser: the drawings have repeated attributes XML refuses); the bench, the
  birdbath (`ybath2`: ripples, a bird dipping to drink, another fluttering off and back), stepping stones, the tap;
  wet earth an uneven patch with drops round it. Sky taps don't water.
  **v2.15.5:** the map's backyard has no fences: grass all across (`mbgrass`: from the hills' colour, a dark blue by
  night, down into the map's own ground, `backyard(..., gcol)` = `pal(0).ground[0]`), more shrubs and flowers
  (`yshrub`, `yflowers`), a small swing. The backyard screen: its svg the shape of `YARD_VB` (CSS `aspect-ratio`
  1960/900: a wider box had left sky strips at both ends and put the explorer off to the right); the status bar as My
  Tree's (`blendBars`); a sky all across (`ySky`: clouds, birds, stars); butterflies with flapping wings (`.ybf`);
  shrubs and flowers; the house set down 40 onto the ground; a swing (`yswing`, `data-act=yswing` → `yardSwing`: the
  explorer sits on its seat, `.go` swings it three times, then hops off); the birdbath's birds fly off when tapped
  (`ybird`: `.away`, back 5–8 s later). My House: the windows' picture at 1.25 (was 0.6: blurry through the loft
  window); the loft's shelf drawn with the house's helpers (books to tap, a plant); the stove's flames flicker in
  place (they had no `transform-box`); the watering can held over the plant wherever it stands; the hall's drawing
  moved clear of the foyer's side wall (`XF[0]`, `hc0`: the plant by the front door was cut off); blinds tappable over
  the whole window; switches, lamps, curtains and blinds work from where you are (no walk); the camera: a tap on
  something leaves the view where it is, the arrows and ⬆️/⬇️ follow the explorer smoothly frame by frame
  (`houseFollow`, stopped by a touch on the view).
  **v2.15.6:** My House: the lights all on to start with and kept as switched while the game is open (going out and
  back in no longer resets them; `houseLit`); they switch at once (no opacity fade: a phone blinked white redrawing the
  big drawing frame by frame); blinds include their valance (a big target); the side walls' floors without an outline
  (an odd line down the corners); every pot plant the house's detailed `plant()` (no stroke-only leaves); a slatted
  blind on the glass door (`data-w=patio`, `patioShut` shared with the backyard's `.yblind`); the shower curtain in
  front of the tub, and a bath (`houseBath`: the curtain drawn, splashing, out again with drips, ✨). Asleep: the
  backyard shows nobody and nothing to do; coming in by the glass door shows the dining room (`st.look`), they still in
  bed; a sūrah (or Read) wakes them (`go`). The backyard (`yardAct`): a tap on the grass walks there, on a plant (a
  sūrah flower, a shrub, a bush, the tree) waters it; the bench and the swing to sit on (`yardSit`; a tap anywhere gets
  up; the swing goes on till then); the can put down (tap the explorer) and picked up again (tap it); the rabbits and
  squirrels smaller, on the grass behind things (`.yruns`), right across. The map: the running animals edge to edge
  behind things; shrubs' flowers all round.
  **v2.15.7:** the hall's clock tells the real time: hour, minute and (red) second hands (`.hclk-h/-m/-s`, rotated about
  the face's middle by attribute), set from the phone's clock by `houseClock()` every second while in the house (the
  tap still spins them, `.hhand`).
  **v2.15.8:** the backyard as big as My Tree: its view runs from just above the tree's crown (`yardTop(t)`: the tree
  measured once in a hidden svg; at most 140, so a young tree still shows the house's upstairs window) down to 700
  (`YARD_VB[1]`, `[3]`; the svg's `aspect-ratio` inline); its sky placed in what's in view (`ySky(night, top)`, a sun or
  moon of its own when My Tree's is above the view). Hungry buddies can be fed there: `pickHungry` as in `openTree`, the
  fruit (`tfruit`) and the buddies (`tbud`) keep their taps (only the flowers' are taken off), and after eating the
  backyard is drawn again (`treeFruit`). The swing's ropes tilt from their hooks (`.ysw-ropes` skewed about their tops)
  and the seat moves with them (`.ysw-seat`): they no longer come off the beam.
  **v2.15.9:** the glass door's blind is a venetian blind always down: its slats tilt (`.vbs`, a CSS transition:
  edge on and horizontal when open, the backyard seen through and a tap on the glass going out, the slats then taking no
  taps; flat when shut, `data-o="v"`), tilted by its head rail (a big target) or the slats when shut; the same from the
  backyard (`.yblind`, `patioShut`). Blinds and curtains open with an animation too (`cuOpen`, `blOpen`: the shut
  drawing rolls or draws back before the open one fades in), not just a fade.
  **v2.15.10:** a children's learning clock on the bedroom wall (`lclock`: a wooden rim, the minutes round the edge, each
  five in its hour's colour, the hours in rainbow circles, the quarters round the middle; red hour, blue minute, green
  second hands). Each clock carries its middle (`data-cx`, `data-cy`) and `houseClock` sets every one each second. No
  fence in the backyard seen through the windows (`houseYardArt`: the lawn goes on, flowers dotted in it).
  **v2.15.12:** the Hidden Garden's far scenery (the map's fixed horizon, `horizon()` for `garden`) is My Tree's own
  (`treeFar`: its mountains, hills, river, trees), the same as behind the tree and the backyard; the masjid it showed
  appeared nowhere else (v2.15.11 put it into the backyard's distance as well: reverted, the user didn't want it).
  **v2.15.13:** My House zooms itself: a pinch (two fingers; ctrl + wheel, a trackpad's pinch) zooms round the spot
  between the fingers, `houseZ` from 1 (a floor fills the screen's height) out to `houseZMin()` (the whole inside,
  both floors, ceiling to floor: never beyond the house) and in to 2.5; kept while the game is open. Every scale goes
  through `houseK(v)`; the page's own pinch-zoom is off on the house (`touch-action: pan-x pan-y`), the moving parts
  keep moving at any zoom.
  **v2.15.14:** the pinch is smooth: while the fingers move only a CSS `transform` (translate + scale round the spot
  between them) is put on `.hs-strip` (once a frame), the drawn house scaled as one picture; let go (or the wheel
  resting 160 ms), `houseZ` takes the new zoom, `--hk` is set and the house drawn afresh, sharp, the scroll put so the
  spot stays under the fingers (`zStart`, `zMove`, `zEnd`). Changing `--hk` on every move redrew the whole big
  drawing each time: choppy. Tests: `v2150` (and `v2141`,
  `v2149`, `v21412` use `at(stripX)` to place the explorer).
- **My Scrapbook (v2.16.0):** a ring-bound book on the study's desk (`data-h=scrap`, drawn after the journal; the pencil
  cup moved left of the journal to make room) opens `V.scrap` (back: the house, or the easel when opened from it) with a
  trip like the house's and the Garden's, lighter and quicker (`bookTrip`: what was tapped pops up, `.sbpop`, a warm
  paper glow `.sbtrip` spreads from it with six sparkles, 0.62 s; the book and the drawer settle in, `.opening` on the
  screen, once). **v2.16.1:** the journal opens the same way (`journalTrip`), from the desk and from the map's journal
  button (its sparkles a 🔎 and a leaf; `.jscr.opening .jbook`).
  **v2.16.2:** the easel's and the scrapbook's bars are solid (`#fbf3e4`; at night `#25233b`, so the dark theme's light
  text reads) and `blendBars` gives the status bar the same colour (they cover the world scene, so the usual sky mix
  didn't match). The easel's controls are one row of eight equal icon buttons (`.ez-tools`: ↶ Undo, ↷ Redo (`EZ_UNDO`, an
  outlined blue curved arrow, mirrored for Redo), then the six tools; names in `aria-label`/`title`), more room for the page.
  **v2.16.3:** the study's desk is 40 wider (to `X2 + 396`, its right leg and kneehole with it) so its things have room:
  books, the pencil cup (`translate(-86 0)`), the journal (`X2 + 152`), the scrapbook (`translate(16 0)`), the lamp
  (`translate(44 0)`, its light in `LIGHTS` moved too); the chair (`translate(46 0)`) so its back stands between the
  scrapbook and the lamp, not in front of the scrapbook.
  **v2.16.4:** the easel's row is `repeat(2, 1fr) 2px repeat(6, 1fr)` (the tools from column 4): a margin to set the tools
  apart from Undo/Redo made the first tool (the marker) narrower than the rest; every button the same width now. Empty
  (or every page taken out), its page 1 is the easel's own drawing (`ART.easelDraw()`, the loft easel's `easelDef`, as an
  SVG page that takes stickers like any other and counts as one of the ten). Its
  pages are drawings saved from the easel: **📒 Save** in the easel's bar (`ezToBook`: a JPEG of the canvas; a blank page
  or the same drawing again isn't saved, `ezVer`/`ezSavedVer`); at most `SB_MAX` = 10, then a card "Your scrapbook is
  full" (📒 Open it → the scrapbook, or Keep drawing): a page is taken out there (🗑️). The easel also has **↶ Undo / ↷ Redo**
  (`ezSnap` before each stroke, fill or fresh page; `EZ_STEPS` = 15 back; reset when the easel opens). Kept on the phone,
  each explorer their own: `localStorage` `lhq_scrap_<id>` = `[{ img, st: [[stickerId, x, y, turn°], …] }]` (x, y the
  sticker's middle as a share of the page, 0.04–0.96), read back cleaned (`scrapGet`); like the easel, **not** in the save,
  backups or family links (the user: "stays locally saved on the device"; pictures are too big for a link). The page is
  fitted to the screen (`scrapFit`, 600×780); the drawer at the bottom (`.sb-dr`, always over the page, the screen padded
  for it) shows a strip of the explorer's stickers (newest first, no star badges), and pulled up (tap or swipe its
  handle) all of them. A sticker tapped lands in the page's middle, picked (dashed outline, ↻ turn handle, ✕ off); drag it
  anywhere, drag ↻ round to turn it; never bigger or smaller (24% of the page's width); a tap on the page puts it down.
  🧽 takes every sticker off the page (asks first), 🗑️ takes the page out (asks first); ‹ › and dots between pages. At
  most `SB_PER` = 40 stickers a page. Test: `v2160`.
- **The windmill's wind (v2.16.0):** the sūrah order game. World 1's windmill on the map tapped **five times in a row**
  (within 4 s; `poke`), or **once a week by itself** (`maybeWind`, every 20 s on the map and 3.2 s after arriving, when no
  card is up and not riddling; `prof.wind[0]` the day it last did, even if skipped): it whirls (`excite`) and a card (the
  Teacher's kind, `windCard`, with the windmill) says the wind blew the signs off the stops of a world, picked at random
  from the worlds the explorer has finished (`windWorlds`: every sūrah memorized, golden, or with a checkpoint done
  (`path`) or four stars; none: the five taps get "finish a world first"). 🔎 Put them back or Not now. Playing
  (`windG`): the signs fly off, the world's stops are empty dashed circles (numbers, names, campfires hidden: `.windon
  .wnode.wempty`), the map scrolls to them and a tray at the bottom (`.wtray`) holds their signs, mixed up (never in map
  order). Tap a sign then its stop, or drag it there (`windDrag`; the map scrolls near the top or the tray): right turns
  green (`.wok`, the sign back), wrong shakes (`.wno`). Other stops do nothing meanwhile; ✕ stops any time; leaving the
  map ends it; the Teacher doesn't come during it. All back: "MāshāAllāh!" in the card, with **one sticker a day**
  (`prof.wind[1]`), the gift box opened there (`windGift`, put first in `pending`): the windmill's **30 own stickers**
  (`WIND_STK` in art.js, `wind: true`: pinwheel, dandelion, kites of weather and play…) first, then gold of one won, then
  shimmer of a gold one (90 in all); every one won: a bonus sticker or a surprise. They are never surprises, bonus
  stickers or in the "everything" unlocks (`x.wind` left out with `x.garden`). Again the same day: as often as they like,
  no sticker ("come back tomorrow"). `prof.wind` = [weekly day, sticker day] is in `newProfile`/`cleanProfile`, `mergeInto`
  (the later days) and the family link's extras (version 9). The test fixture sets `wind[0]` to today so the weekly wind
  stays out of other tests. Test: `v2160`.
  **v2.16.6:** any world can be blown, learnt or not, the Hidden Garden too (`windWorlds()` = the seven and `GARDEN_W`;
  the user: children learn the order before the sūrahs), picked at random (`window.__windW` in tests). The Garden's: 🔎
  Put them back goes through its gate (`gardenTrip`) and starts once its map is up and no card is showing. The weekly
  wind waits until the explorer has begun (`begun`). A stop with its sign back shows its name, number, tick and campfire
  again, as on the map (only `.wempty` stops hide them), so the names fill in as the order is solved.
- **My House, v2.16.7:** through a side wall's door the explorer goes into the doorway (`.hdoor` `data-cx`/`data-cy`, its
  foot), out of sight a moment (`.hs-ex.thru`) and back in view 90 past the wall (`houseWalkTo` adds the points; a
  point marked `'show'` is jumped to while hidden), not over the wall; an open door shows the next room's wall colour and
  floorboards (`peekV`, `peekOf`). The living room's globe is its own thing (`data-h=globe`, a brass half-ring, lines,
  lands that go round behind a round clip: `.fx-globe`). The teepee's flaps open like tied-back curtains (each turns out
  round the top: `rotate(±11deg) scaleX(.75)`). Drawers: the inside sits in the drawer's own slot behind its front
  (`.hdin` clipped, `.hdfr` comes forward 13 and down), not a box drawn above (over whatever was there). Swinging doors
  (cupboards, the fridge…) open out past their hinges (`scaleX(-0.4) skewY(±12deg)`, a little shaded), the inside all
  showing (an eighth-wide sliver over it looked odd). The bedside table is wider (`X3 + 10`, 152), the lamp on its left
  (`translate(-50 0)`, its light moved), a **star projector** on its right (`astro`, `data-h=proj`: a little astronaut on
  a moon rock, its lens changing colour): a tap (from where you are) cycles nebula, stars, both, off (`houseProj`, kept
  while the game is open, `houseProjShow`); its light (`.hproj`, `data-z="3"`, drawn after `.hrdark` over the bedroom,
  fading to the floor: drifting nebula ellipses in four colour pairs, three twinkling star sets, a soft beam) is faint
  with the lights on or by day (0.32) and full when the bedroom is dark at night. The dining room's glass door has a
  **vertical** blind (the user, v2.16.7, after asking for horizontal in v2.15.9), slats to the door's foot, in the house
  and from the backyard. Test: `v2167` (and the `house` area in `t.sh`).
- **v2.16.8:** the backyard's butterflies are tappable (`.ybut`, the birds' `ybird` action: off and back); a tap in the
  tree's crown between its leaves (the sky behind) waters the tree (`yardAct` checks the `.ytree` box after flowers and
  bushes); My Tree's sky, far hills and grass are drawn from x −3000 to 3400 (a 7:1 screen; they stopped at −800…1200,
  bare page at the sides on a wide screen); every top bar's colour runs to the screen's edges (`.bar::before/::after`,
  its own background and blur; it stopped at the page's column). Test: `v2168`.
- **My House, v2.16.9 (the user's corrections to v2.16.7):** the explorer walks between rooms as usual (no fading); the
  walls are drawn over them instead: `ART.house` also makes `houseParts().top` (kept as `houseKept[2]`, an
  `svg.hs-top` after the explorer in `.hs-strip`, z-index 6 over the explorer's 3), with the walls' cut edges between
  rooms (always) and, for each side wall door, the wall with its doorway cut out (even-odd), its rails and the door open
  (`.hwtop`, shown while they go through it: `.x`, set in `houseWalkTo` for an open door the route crosses, cleared when
  they arrive). So they pass behind the cut edge and the wall and are seen through the doorway. The doorway shows the
  next room's own wallpaper and wainscot (`peekV(…, z)`, `url(#hwp{z})`), not a flat colour and a strip of floor. The
  star projector's light is on the bedroom's back wall (`projWall()`, between its wallpaper and its furniture, masked
  to fade toward the floor) and its ceiling (in `roomBox`, clipped to it), not over everything; both are `.hproj`;
  on, it lightens the bedroom's darkness (`.hrdark.pj`, 0.24). The foyer's stick stand is a barrel drawn in layers (its
  dark inside, the sticks, its bulging front with curved bands and grain, the rim's lip): the sticks stand in it.
  Swinging doors open 32% wide (the fridge's no longer runs past the kitchen's side wall, where the room is cut) with
  their thickness along the free edge (`drop-shadow` before the flip); a drawer pulled out is moved to the end of its
  group so its front is drawn over the drawer below.
  **v2.16.10:** the globe's latitude and longitude lines much fainter (opacity ~0.15, thinner), the earth showing.
  **v2.16.11:** the star projector's light holds still: its nebula drifting and all its stars twinkling, inside the big
  house drawing, made the whole bedroom be drawn again every frame (masked, over everything in it) and it flickered
  hard on a phone (a Galaxy S24); now only seven small sparkles twinkle (`.hpj-tw`) and the lens changes colour. A
  door opened shows its thickness: `houseDoorEdge` adds once a board along its free edge (`.hdedge`: its biggest
  shape's colour a shade darker, outlined; shown only open), turned with the door (the drop-shadow of v2.16.8 read as a
  smudge). The duʿā cards that come up by themselves (coming in, the stairs, and now the bathroom's door: going in,
  coming out, `bathin`/`bathout`, when a walk crosses `COL.R2` upstairs) fade away after 6.5 s (`houseDua(…, auto)`,
  `.hs-dua.fade`); the ones asked for by a tap stay until closed. Test: `v21611`.
  **v2.16.12:** the user found the still light far worse than the first; it's back as at first (twelve nebula clouds in
  four colour pairs drifting, three star fields twinkling, a beam), but as its own HTML layer over the house
  (`houseProjLayer`: `.hs-proj` in `.hs-strip` after the house's drawing, z-index 2, under the explorer's 3; its parts
  move by CSS transform and opacity, which the phone's compositor does without redrawing the house), cut to the
  bedroom's walls and ceiling by a stencil: `ART.houseParts().proj` (kept as `houseKept[3]`) has the bedroom's box,
  the lens and `mask`, an SVG of its ceiling, side wall and back wall (fading to the floor) with everything in the room
  (`SEC[3]`) drawn black over them in an SVG mask; made the first time the projector is switched on, read by a
  `template` and written out by `XMLSerializer` (the room's drawing has repeated attributes the page forgives but an
  image doesn't), used as the layer's `mask-image`. Nothing of the light is in the house's drawing any more.
  **v2.16.13:** switching hung for seconds: the stencil was made on the first tap and every mode hid and showed parts
  (`display`), so they were drawn again. Now the stencil is made a moment after the house is shown (`houseProjMask`,
  kept by the drawing's key in `houseProjUrl`) and the layer is always there: off it's see-through with its motion
  paused (`.m0`), and a mode only fades its two groups (`.pjneb`, `.pjst`): instant. The stars are three still images of
  green laser dots (a few white), as such a projector throws, not a hundred painted gradients. The room is no lighter
  for it (the `.hrdark.pj` lightening is gone; the beam much fainter), so only the walls and ceiling glow.
  **v2.16.14:** the walls over the explorer (`.hwtop`) have no door panel (`door3(…, null, true)`: frame only): they
  pass in front of an open door, behind the wall (some doors had them going behind the door), and it's cleared whenever
  they arrive. The loft's side walls are drawn after the loft (its floor cut their doors' feet). Indoors the explorer
  carries no stick (`houseExplorer`, the stick `'none'`, used for every drawing of them in the house) and the one they
  carry (or the twig) stands first in the barrel by the door (they have it again outside). Eating or drinking brings
  the eating duʿā (before and after, fading by itself); opening the wardrobe's doors (`wdoor`) the clothes' duʿā.
  **Bedtime on a tablet or computer** (`min-width: 600px`): the screen full width, the scene as tall as its stage
  (`height: 100%`, centred, overflow visible: the people and the fire as big as on a phone), the night's land drawn on
  both sides (`ART.bedtime`: the land is its own value, four copies either side, every other mirrored, with still
  stars; the sky, the fire's glow and the vignette 4400 wide); the bar and the words in a 560 column; the Teacher's
  bubble placed by the stage's height (`cqh`). Test: `v21614`.
  **v2.16.15:** the walls over the explorer are only the part of a side wall nearer than its doorway (cut edge to the
  doorway's near side, `pt(0..0.2)`; the foyer's `0..0.05`) with its rails, and no frame: the door frame's near post was
  a white band they walked behind, and the wall beyond the doorway is deeper than they are as they go through.
- **The Hidden Garden's home on a wide screen (v2.16.7):** the backyard's sky is clipped to its frame (`.mback svg` is
  `overflow: visible`, so its sky, scaled up on a wide screen, ran far below as a pale band over the grass and the whole
  front garden); its hills are drawn at the phone's size side by side, every other one mirrored (one scaled to the width
  showed only its pale foot); the front garden's fence runs well past both sides (the curved-world effect shrinks the
  front garden toward the middle as it rises, so a fence just the width left gaps at its ends).
- **Zooming (v2.14.13):** pinched in, everything keeps moving (children zoom in to see moving things; never pause
  them). A phone can leave parts of a moving drawing (an explorer's hair, hat: the head group moves) unpainted at the
  new size until zoomed back out, so `visualViewport` resize: once the zoom settles (220 ms), and every 2 s while
  zoomed in, each `svg.ex` gets an invisible opacity nudge so it's painted again in full. Not testable here (no pinch
  in headless Chrome): the user checks on a phone. My House pans every way when zoomed (`.hscr`, `.hs-view`:
  `touch-action: pan-x pan-y pinch-zoom`; it was `pan-x` only). The journal, bedtime and My Explorer keep `pan-y` (their
  own sideways swipes turn pages / the explorer).
- **More to do in My House (v2.14.12):** curtains (`data-fx="curtain"`, `data-w`: a window's two, or the shower
  curtain) toggle `.shut` (`.cu-shut` drawn across / `.cu-open` tied back). The teepee (`tent`): its flaps (`.htf`)
  open on a buddy (`.htent-pal`, filled by `houseTent` with a random buddy, the explorer's own if they have two or
  more, never the same twice running). A toothbrush (`[data-h=brush]`): toothpaste on it (`.pasted`, `.hpaste`), then
  at the sink the explorer brushes (`houseBrush`: a brush at the mouth, `.hs-brushing`, foam), a sparkle. Everything
  edible (`food()`'s `EAT` set: the fridge, cupboards, a pie and cookies in the oven, the table's food and milk, the
  fruit) is `data-fx="eat"`: `houseEat` sends a copy flying to the mouth (`.hs-bite`, `houseMouth`), a munch, 😋;
  back after 5 s. The hall's sticks and bags (`data-id`) are taken: worn (`houseWear`). The reading and bedside lamps
  (`data-z`) switch their room's light like its switch. Bath bubbles pop or float up first (`fx-float`). The home
  garden lets things out (`data-pop`, `data-pd`, `housePop`: fruit falls from the fruit trees; butterflies, a bird,
  a splash, leaves, a carrot rise). (Its pause of moving parts while zoomed in was taken out in v2.14.13.) Tests: `v21412`
  (map area).
- **Wardrobe doors, gentler doors (v2.14.11):** the wardrobe's doors are one thing to tap (`[data-h=wdoor]`,
  `data-fx="doors"`): open at first (`.wd-open`, as before), a tap shuts them (`.shut`: two panelled doors over the
  front, `.wd-shut`, swinging in), another opens them. The doors between rooms swing shut as they swung open
  (`.hdoor.closing`, `hdShut`, then the classes go). The standing mirror is wider (rx 88). The duʿā card has more room
  under the Arabic. The dining room's sideboard has a shelf and a floor inside each cupboard (things stand on them).
- **Softer light, the bathroom, sticks upright (v2.14.10):** a room's light (`.hrlit`: the warm pool, the cones, the
  glows) is drawn behind the furniture (the `<!--HLIT-->` place after the walls and floor; only `.hrdark`, the night's
  dimness, stays on top) and softer (`hroom`, `hcone`, opacity .35 by day, .8 at night). The stick stand shows each
  stick's own upright drawing (`ART[id].ex()`, as held; the icons are tilted, `rot`), 1.15×, in a lower barrel.
  Comfy clothes for bed are the starter ones (`sleepWear`: basic shirt, pants and shoes; no hat). The bathroom: the
  mirror's duʿā (`bmirror`, the same as the wardrobe mirror's; 8 🤲 now); the sink's and the tub's taps run
  (`data-fx="flow"`, `.hflow`); two toothbrushes (`scrub`) and a tube of toothpaste (`squish`); splashing the tub
  bobs its bubbles and the duck (css sibling `~`).
- **Asleep in bed; fruit to eat (v2.14.9):** the bed's duʿā goes by whether the explorer is in bed, not the time of
  day: awake, before sleeping with 😴 Go to sleep (`hsleep`); asleep, waking up with ☀️ Wake up (`hwake`). Going to
  sleep: `prefs.asleep` (explorer ids asleep, on this phone: a device setting in `cleanPrefs`, not a profile field, so
  not in backups or sync) gets their id and the bedroom's light goes off; `V.house` then draws them lying in bed
  (`.hs-ex.asleep`: rotated, head on the pillow; `ART.explorer(..., { mood: 'sleep' })`: eyes shut; `sleepWear`: the
  starter clothes since v2.14.10, nothing carried), `ART.houseQuilt()` over them
  (`HOUSE.BED`: the bed's place), little z's (`.hs-zzz`). Asleep, nobody walks: the arrows and a tap on the sleeper
  (`hwakeq`) show the waking duʿā; other taps still work where they are. **Reopening the game**: Continue
  (`begin`) goes straight into My House, in bed (`houseAsleep()`). Going out (`hout`) wakes them. **Fruit**: the dining
  table's fruit and dates and the kitchen bowl's (`[data-h=fruit][data-fx=eat]`): the explorer walks over, it's eaten
  (`houseEat`: `.eaten`, a munch, a 😋), back 5 seconds later. README: three house screenshots (`readme.js` shots
  `house`, `kitchen`, `sleep`; README shots are taken by day, `__bedtime = false`). Tests: `v2149` (map area).
- **My House in detail (v2.14.8):** `ART.house(o)` redrawn with more detail throughout (all in one function, shared
  helpers): `wood` (grain along its length, a lit edge, `sheen`: lit top, shaded foot), `panel`/`inset` (raised panels,
  lit top-left, shaded bottom-right), `pull`/`vpull`/`knob`, `tleg` (turned legs), windows (`windowC`: moulded casing,
  sky with hills, reflections, glazing bars, sill on brackets, brass rod and rings, pleated curtains with tie-backs;
  no `cur`: a valance), `frame`, `plant`, `rugR`, `shelf`, `books`. **Walls** (option D, chosen from mockups): thin, cut
  through (`wall(x)`): solid dark above a lintel; below, the door, shut, seen edge on; `houseWalkTo` opens the doors it
  passes with `.open` + `.open-r`/`.open-l` (the way the explorer walks): the door then lies flat against the wall on
  that side, face on (`.hd-face.hd-r`/`.hd-l`), and shuts behind them. **Ceiling** higher (`CE` 70: the upstairs'
  floor cut through and a cornice, behind the title); the title box smaller. **Things that open** (`data-fx="open"`,
  `data-hinge="l|r"`; drawers `"slide"` with `.hdin`, their inside): a tap toggles `.isopen` (stays open; tap again to
  shut): the fridge (freezer and fridge doors; food on its shelves, each `[data-h=food]` hops), kitchen cupboards (plates,
  cups, jars, pots), the sideboard, drawers (desk, bedside, kitchen). An oven under the hob lights up. **Movements**
  made sensible: no spin/flip/wiggle in the house (food hops; furniture `nudge`s; plants, curtains, the teepee `sway`;
  hanging things `swing` gently; the yo-yo `bob`s; the tub `splash`es drops; the plane on its string swings); the home
  garden likewise (trees and flowers sway, the bench nudges, the fountain glows). **Lights**: no 💡 in the bar; a switch
  in each room (`[data-h=switch][data-z]`, `.hsw`): `houseLights` (per room; null = on at night, off by day, until
  switched; reset on going in), `houseLightsShow` sets `.on` on everything with `data-z` (`.hrdark`, a room's night
  dimness; `.hrlit`, its warm pool of light, a cone under each hanging lamp, glows at its little lights; the lamps'
  shades and bulbs; the switch's rocker); at night the explorer is dimmed in an unlit room. **By the front door**: the
  explorer's newest sticks (up to 4, `o.sticks`) in a stand and newest bags (up to 4, `o.bags`) on hooks, a coat on the
  next free hook (`houseSvg` passes them; its cache key includes them). **The Garden's fountain**: its water arcs into
  the dish and from the dish into the basin (it flowed into the air), in its art and its moving overlay (`lhq-flow`).
- **My House to scale (v2.14.7):** redrawn like a side-scrolling game's cut-away house, at real proportions: about 230
  house units to a metre (the explorer, a child, 280 tall). Rooms 820 wide (`HOUSE.ZW`; `W` 6560, `H` 844 as before);
  a shallow floor (the back wall's foot `FL` 740, things stand at `FB` 760, the explorer at the front, `FF` 814); a
  2.5 m ceiling (`CE` 160; 70 since v2.14.8) under the upstairs' floor, cut through (joists; the foot of the upstairs' wall above it,
  ready for a second floor); doors 2 m (the front door 460 high; the doorways between rooms 466); a 2 m wardrobe,
  1.8 m fridge, a bed side on (2 m long), a 0.75 m desk and table, a 1.6 m standing mirror, a side-on tub, a 1.5 m
  teepee. Lamps hang from the ceiling (`pendant`, `LAMPS`); wall lights are bigger. The bathroom's doors are
  `.hdoor.hd-in` / `.hd-out` (css swings each from its own side). Coming in, the explorer stands at the front door
  (x 250). Walking: 1.7 ms a unit (rooms are wider). On a phone a room is about two screens wide (scroll); a tablet
  or desktop shows a room or more. Not tappable under the walls (`.hwalls`).
- **My House, walls between rooms (v2.14.5):** the rooms are parted by real walls drawn end on, as in a cut-away
  dollhouse (`wall(x, door, into)` in `ART.house`, `.hwalls`, not tappable). v2.14.6: each wall comes forward to the
  front of the floor (`FF` = H − 30, where the explorer stands), not just to the back wall's foot (`FL`), so none floats
  over the explorer: plaster from the ceiling down to a doorway (`GAP` = 470; the explorer's head is at 514), its jambs
  down to a threshold at the front edge, knee braces to a wooden ceiling; thick outside walls at both ends, a floor beam
  along the bottom. Nothing tappable sits under a wall (the study's mirror is slimmer, its desk 20 to the right). The bathroom's two
  doorways have doors: shut, the door's edge fills the passage (`.hd-edge`); open (`.hdoor.open`, while the explorer
  walks through; `.stay` keeps one open) it lies back flat against the bathroom's wall, seen face on (`.hd-face`,
  swings in, `hdSwing`). Its 🤲 sits on the wall above the first door (y 300). The ‹ › arrows are smaller and sit low in the
  corners, beside the explorer, out of the room's way. **Next:** a second floor up a staircase (the cottage has two).
- **My House, one space (v2.14.4):** the inside is one horizontal space to swipe (`.hs-view`, native horizontal scroll;
  the house's height fills the screen, `--hk` = its height / 844, set by `houseScale` on mount and resize: the explorer
  is placed with it, not with vh/dvh, which differ from the real height in places). The explorer has a place in it
  (`st.x`, house units 0–3120, `st.face`): tapping anything walks them there (`houseWalkTo`: they stop beside it, the
  view follows, they keep facing the way they walked), then its duʿā or the screen it opens; the arrows walk to the
  middle of the next room; the title and dots follow the scroll (`houseLabel`). Every thing in `ART.house` is a
  `[data-act=hx][data-h][data-fx]` group (167 of them): `data-fx` is what it does at once (hop, wiggle, swing, lampswing,
  spin, slide, open, squish, fly, drive, roll, pop, steam, drip, splash, glow, flip, clock; css `.fx-*`, a sound each,
  `HOUSE_SND`). The duʿās (`HOUSE_DUA`, 🤲 marks): coming home (the mat; shown by itself on coming in), going out (the
  door, then 🚪 Go out), wearing clothes (the wardrobe, then 👕 Get dressed: My Explorer), the mirror (Allāhumma anta
  ḥassanta khalqī…), sleeping/waking (the bed), the bathroom (its door: going in, Ghufrānak), eating (the table, before and
  after); no transliteration line while it's switched off; a tap anywhere outside the card closes it. The bathroom has a
  real door each side (`.hdoor`, shut; `.open` swings it while the explorer walks through). 💡 in the bar is the light
  switch (`houseLit`; on at night, off by day, until tapped): small soft glows at each lamp, wall light (`sconce`) and the
  bedroom's string of bulbs (`.hlights`), no beams. The muṣḥaf on its rehal is drawn from a little above (both pages
  showing). Shoes stand on the floor or shelf (`shoe()`: an icon's sole is 84% down its box). The home garden's things
  are `[data-act=yx]` (they move like the house's). The Garden's fountain flows, its birdhouse's bird peeps out and flies a
  little loop, its lamps glow (css/art.css `lhq-flow`, `lhq-ripple`, `lhq-drop`, `lhq-bpeek`, `lhq-lglow`; still in
  stickers). The map's moon is 76 px and bobs a little quicker. **Bedtime**: Āyat al-Kursī and Āmanar-Rasūl (the Garden's
  stops 202 and 203, once each, no Basmalah before them) before the three Quls (`BT_STEPS`, `once`).
- **Watches that move (v2.14.3):** six everyday surprises (tier 2, shiny) whose faces move on the wrist (moving parts,
  only on the explorer, css/art.css): blinking, the LED watch (its colon and corner lights in turn, `wblink`/`wblink2`)
  and the firefly watch (its tail, `wblink`); glowing, the lantern watch (its flame's glow) and the star watch (the star),
  `wpulse`; spinning, the gear watch (two gears, `wspin`/`wspinr`) and the pinwheel watch (`wspin`). In `moves.js`.
- **My House (v2.14.1):** past the Hidden Garden's pavilion the map goes on (`HOME_H` = 420 more at its top, `cfg.home`):
  a picket fence with an open gate under roses (past it only the explorer and their buddies; the scenery keeps out,
  a box), a flagstone walk to the cottage (`ART.homeYard`: the Garden's own lamps, tulips, roses, jasmine, bench,
  birdhouse, fountain, cypresses, fruit trees, hedges, a vegetable bed) and the cottage itself, a button
  (`.mhouse`, `ART.cottage(night, glow)`: lit windows and lanterns at night). Tapped: its door glows, a warm glow
  (`houseTrip`, the Garden gate's `.gtrip` in warm colours, `.htrip`) and the house. Inside (`V.house`,
  `ART.house({ night, tree })`): one strip of eight rooms (front door, wardrobe, study, bedroom, bathroom, kitchen,
  dining room, play corner; 390 wide each, 844 high, scaled to the screen's height) joined by arched doorways, a door
  each side of the bathroom; a room at a time (`--z`), ‹ › only to walk (`houseGo`: the explorer walks, the strip
  slides, title/arrows/dots in place), the dots just show where. Every thing is a `[data-act=hx][data-h]` group: the
  wardrobe opens My Explorer, the closed journal on the desk the Journal, the muṣḥaf on its rehal (by a majlis) Read,
  the framed picture of the explorer's own My Tree My Tree; Back from each comes back into the house there (`st.ret`;
  `bar()` turns its Back into `ret` when `st.ret.view === 'house'`). The duʿā places carry a golden 🤲 (`.hdua`)
  and show their duʿā in a card under the bar, pointing at what was tapped (`houseDua`, `HOUSE_DUA`): the door
  (going out, with 🚪 Go out), the mirror (getting dressed), the bed (sleeping by night, `BT_DUA`; waking up by day),
  the bathroom door (going in and coming out), the table (before and after eating). The rest just move (bubbles pop
  and come back, the kettle steams, toys and things hop, each with a sound). Night (`isNight`): the lamps lit with
  warm beams, the sky dark in the windows. Out: standing by the house (`spot = 'home'`). **The campfire is a stop**
  (no platform round it since v2.14.2): after bedtime in the Garden the explorer stands there (`spot = 'fire'`). `spot` is only in memory
  (not saved): tapping a stop or leaving the Garden clears it (map.js `exState.spot`, `spotPt`). **Bedtime** is the
  three Quls only (`BT_STEPS`); the duʿā for sleeping is the bed's. `tests/cases/v2141.js`.
- **Picture riddles (v2.14.0):** the journal's riddles (Juz ʿAmma's, not the Garden's) alternate: every other one (an
  odd stamp count) is "Which sūrah is this picture from?" (`riddleNow` → `[k, clue, [sūrah, āyah]]`, `riddleOn.pic`),
  while any picture is ready (`picReady`: the sūrah's Look & Repeat done in every part, or memorized, green or
  golden). Pictures come in an order of the explorer's own (`picOrder`, seeded by their id), the ready ones in turn,
  round and round (`picAt(prof, j)`); `prof.riddle[5]` counts them, and the things to find keep their place in their
  list (stamps less pictures, so nothing shifts for old saves). The bar (`riddleBar`, `.mriddle.mrpic`) puts the āyah's
  picture big on its own row (up to 3 emojis), "Tap its stop on the map!", a 💡 Hint for grown-ups (`rhint`: سورة + the
  Arabic name, small). Any stop on the map can be tapped: the right one solves it ("It's Al-Fīl."), a wrong one shakes
  (`.rnope`) with "Not that one" and never opens the sūrah; ✕, Back or any other button ends it. Riddles have no cap
  a day any more (two minutes apart still); a gift every seventh, and when every surprise is won or held for later, a
  bonus sticker (`giveBonusSticker`), so it's never empty. The picture detective's things (`quest: 'pics'`, tier 3):
  a detective cap at 25 pictures, a magnifying glass at 75, a detective coat at 150. Family links: extras version 8
  carries `riddle[5]` (merge: the higher). Every āyah picture is unique to its sūrah (27 redrawn in v2.14.0 by adding
  or swapping one emoji for a word of the āyah, the learned-first one keeping its own; 8 single pictures that were
  another sūrah's map icon got a second emoji), and the journal's finds are unchanged (79:6 uses 💥, not 📯, a journal
  find that would have moved). `tests/cases/v2140.js`.
- **A bigger QR code (v2.13.12, v2.13.13):** the Share page's QR is as wide as the card (`.syncscr .qrbox`, 326px on a
  390px phone, was 260px). v2.13.12's tap for the whole screen (the QR box made `position: fixed`
  inside `.screen`, whose enter animation's transform pins fixed children to it) didn't grow on the family's phone; since
  v2.13.13 a tap (`qrbig`) adds `.qrzoom` to `body` instead: the code (`qrSVG(link, 1.5)`, a thinner edge) in a thin
  white box as big as the screen allows, the page under it blurred (`body.qrblur` blurs `#app` and `#bg` with a CSS filter, not backdrop-filter);
  a tap anywhere closes it. Family links get dense fast (four explorers at 30–40% already a hard scan): the leaner format (campfires to
  the day, time per sūrah coarser, owned things counted against what the child can win, fewer won-order places) would
  cut them about a third, at the cost of another format both phones must read.
- **Family link: everyone at once (v2.13.11):** the Explorers page's Family sync is one 📤 Share and 📋 Paste (no
  one-explorer share). Share (`openShare` → `SYNC.encodeFamily(store.profiles)`) makes a **format 6** code: how many,
  then each explorer as a format 5 code's inside (`bodyOf`) with its length in two bytes, compressed together, the
  version up front as before (`wrap`). The Share page shows every face (`.famheads`), "Everyone" and the names under
  them (`allNames`, wrapping); with one explorer, that explorer as before. `decode` gives `{ family, appV }`; opening
  one (`openFamily`) merges every explorer at once like a progress file (`filePlan` → `planList` card "Sync from
  family" → `applyFile(…, 'Synced ✨')`; "Already up to date" when nothing changes; a newer version's waits for the
  update). One-explorer links (format ≤ 5, from older phones) still open their own card (`showSync`). Phones before
  v2.13.11 read a family link as "from a newer version: update first". Sizes: 4 explorers at 100% about 1,680
  characters (a 137×137 QR: send the link rather than scan it), against 2,190 for four one-explorer links.
  `tests/cases/v21311.js`; `mergeInto` is on `window.__lhq` for tests.
- **No Start again (v2.13.10):** the Explorers page's "🔄 Start again" (reset one sūrah or every star, press and hold)
  is gone: removing the explorer and adding a new one does the same, and the page is simpler. Hold-to-confirm stays for
  Remove (`holdBtn`, `runHold`).
- **No more actions (v2.13.9):** the "Do it" gestures and their Grown-up Corner switch ("Show the actions") are gone
  from the game: no `prefs.actions` (an old save's is dropped by `cleanPrefs`), no `.gest` box, no "do the actions"
  coaching. The `gesture` fields stay in `js/data.js`, unused. Word meanings (`.wtl`/`.wen` 11.5px) and transliteration
  (`.tr` 15px) a size smaller.
- **More things to win (v2.13.8):** everyday surprises for all (`DROP_NEW`): a pilot cap with goggles, a ranch hat, a
  dino spike beanie, a firefighter helmet, glowing headphones (tier 2); a varsity jacket, a puffy jacket, a number 7
  jersey, a rocket tee; camo, corduroy and glowing stripe pants (tier 2). For girls only (`for: 'girl'`): a pink beret,
  big bow and kitty ears headbands, a floppy sun hat, a sparkle tiara (tier 2); a heart sweater, a pinafore dress (the
  top's colour white: the shirt under it); heart pants and rainbow-hem pants. Hats are drawn on the head's coordinates
  with crowns about as wide as the head (~88); a bun shows under headbands, tiaras and headphones (`bunShows`).
- **Hats (v2.13.7):** the bucket hat (and its colour and pattern versions) and the straw hat had crowns narrower than
  the head (about 64 wide against the beanie's and explorer cap's ~88), so they sat on top, too small: both redrawn with
  crowns as wide as the head and broader brims; the safari helmet a touch bigger. Their `box` widened for the icons.
- **Fix (v2.13.6):** a moving part's unseen square (`mv`'s pivot rect, fill and stroke none) was drawn by a sticker's
  white die-cut edge (`flat(m, col, w)` gives every stroke "none" a colour) as a square border: 15 stickers (camel, cat,
  butterfly, turtle, bee and their gold/holo editions). `flat` and `stillArt` now leave the pivot squares out (`PIVOT`);
  `tests/cases/moves.js` checks no sticker has one.
- **Bedtime, v2.13.5:** the duʿā is «اللَّهُمَّ بِاسْمِكَ أَمُوتُ وَأَحْيَا» (Allāhumma bismika amūtu wa aḥyā; al-Bukhārī and
  Muslim, from al-Barā'), the user's choice of the two authentic wordings. On the duʿā the bar's Listen is hidden but
  keeps its place (`.btscr .bar .listen:not(.show)`), so Back and the title never shift between steps (they moved a few
  pixels). The scene's trees a little taller.
- **Bedtime, v2.13.4:** the Garden's campfire by the pavilion is always lit and opens bedtime at any time of day
  (the way in when wanted); the map's sleepy moon still shows only after sunset (`bedtimeOpen()`).
- **Bedtime, v2.13.3:** the scene is drawn once (render); a tap or swipe changes only the Teacher's words (`btSay`,
  fading in), the panel (`btBody`, sliding in from that side), its dots (`btDots`: four small dots, tap to choose;
  the tabs are gone) and the button, in place (`btUpdate`): clouds, fireflies and the fire never jump. Both of the
  Teacher's faces are drawn (`.bt-eld-n`, `.bt-eld-h`), the smile fading in (`.btscr.happy`). The panel's body is one
  height (132px) for a sūrah, the duʿā and goodnight, so nothing above it moves; the swipe is on it, not the scene.
  In and out (`bedTrip`): night falls from what was tapped (`.ntrip`: a dusk spreading, stars, a sleepy moon rising),
  then the night lifts over what comes next; Back and Goodnight too. The bar placed like My Tree's (it was counting
  the status bar twice on phones). The scene: far mountains, a row of little trees on the hills, a meadow in three
  bands, trees rooted (shadows, bushes at their feet, moonlight on their tops), night flowers, pebbles, tufts, a
  darker edge; its top fades into the sky above it. The Teacher's words: "Let's say … together, three times", "Once
  more:", "One last time:", "Now let's say the duʿā for sleeping", "… is done. MāshāAllāh!", goodnight by name.
- **v2.13.2:** bedtime's panel has only "✓ Said it" (the bar's Back exits any time; tabs and swipes only move
  between them, never take a bead off; on a finished one Said it moves on). The map's buttons are icons only (52px:
  the world, the journal, My Tree; their labels hidden, `.wr-toggle .wr-cur`). After sunset a sleepy moon
  (`.mmoon`, `MOON_IC`) floats at the map's top left, bobbing, z's rising and fading; tapping it opens bedtime (it
  replaced v2.13.1's Bedtime button: a fire looked like a sūrah's campfire, and four buttons crowded the map). The
  toy train's own drawn smoke is its moving part (`pr-mv-smoke`, drifts up and forms again) instead of a second puff
  on top of it. Considered and dropped (the user): merging the world list into the journal.
- **Bedtime, v2.13.1:** the three Quls (Al-Ikhlāṣ, Al-Falaq, An-Nās; Al-Kāfirūn taken out) then the duʿā, as tabs
  (`.bttabs`, `btgo`) to choose any one at any time (or swipe the scene); `st.cnt` counts each; "‹ Back" takes a bead
  off, or goes back one; a finished one chosen again shows full beads and "Next ›"; after each is said the Teacher
  smiles (`ART.bedtime(..., happy)`: `elder('happy')`) and it moves to the next not said yet, goodnight when all are.
  A 🌙 Bedtime button (`.bedbtn`, under My Tree) shows on the map only after sunset; back and Goodnight come out where
  it began (the world's map, or the Garden). The screen is fixed (`.btscr`): the scene shrinks before anything
  scrolls, no taller than it is drawn (more sky above on tall phones), the Teacher's words anchored above his head.
  Later (the user's plan): the house at the pavilion, where duʿās and bedtime will live.
- **The journal's hints (v2.13.0):** beside each sūrah's name: My Explorer's red "new" dot (`.newdot.jnew`) when some
  of its pictures can be found now (a step done where they are, `jEarnable`), a faint 🔒 (`.jlock`) when none can yet
  (first written out as text lines: too much room).
- **Also in v2.13.0:** the start screen's clouds drift slowly but visibly (`lhq-cloud`: −110 → 150 and back, eased;
  they moved about a pixel a second before); a tapped fruit tree's fruit lands spread out beside it (`dropFruit`: a
  random spot, clear of fruit already lying there); at bedtime the Teacher is drawn about a third bigger than the
  explorer (a grown-up with a child).
- **Streak badges (v2.13.0):** `streak30` and `streak100` in `ART.BADGES` (15 badges now), a gold rosette with a flame
  and the days; given by `giveStarBadges` when the best streak reaches 30 / 100 (also at the day it happens, from
  `countDay`, with a toast). The streak card names the next one. They are stickers (`prof.stickers`), so backups and
  links carry them as before.
- **Tajwīd colours (v2.13.0):** `prefs.tajweed` (off at first; the Grown-up Corner, with a colour key). `tajweed.json`
  (33 KB, in the offline files) is built by `tools/build_tajweed.py` from quran-tajweed by Collin Fair (CC BY 4.0,
  credited in the README and the app's sources): its annotations over the Tanzil text are aligned onto our text
  (difflib on a normalised form) and widened to whole letters (all 2,547 placed); `[start, end, rule]` per
  "sūrah:āyah". `tajWordsFor` colours each word (`.tj-m6/m4/mp/m2/gh/q/s`, brighter on dim). Shown where an āyah is
  read (Look & Repeat's card, Read, the grown-up checks, the Teacher's questions); not in Word Steps, Stepping Stones
  or the puzzles (their colours are each word's place), nor a chosen āyah in Read. The data has no tafkhīm; qalqalah
  and madd ʿāriḍ at an āyah's end are marked as when stopping.
- **Text fix (v2.13.0):** Āyat al-Kursī's «يَـُٔودُهُۥ» had its two vowels swapped (yā' with ḍammah, hamzah with
  fatḥah); now as in the KFGQPC and Tanzil texts. Found by the tajwīd alignment.
- **Buddies and worn things move (v2.12.20):** parts that move on their own are groups of class `pr-mv-<name>` made
  with `mv(m, k, x, y, R, a)` in js/art.js: an unseen square (fill/stroke none) of half-side R centred on (x, y) makes the
  group's box, so CSS `transform-box: fill-box; transform-origin: 50% 50%` turns it about that point (R must reach past
  the part, spinning children included: `tests/cases/moves.js` checks every one). They move only inside `.ex` (the
  explorer anywhere) and `.tbud` (My Tree's buddies); gift tiles, stickers (`stillArt` strips `pr-` classes) and
  pictures stay still; parts hidden until they move carry `opacity="0"` (HID); a pattern over a thing strips its
  `pr-mv-` classes (`patterned`: the pattern would slide off). Three kinds (css/art.css "v2.12.20"): every so often
  (long cycles, the move at the start, `data-o` = OCC: vehicle lights `pr-siren`, puffs, steam, monster truck bounce,
  bus STOP sign + hazards, crane boom (its hook always swings), digger scoop, fire-truck ladder + spray, boat rock,
  plane loop, rocket lift + boost flame, helicopter hover, bike bell sparkle, ladybug wing cases + wings, elephant
  trunk + spray, butterfly flutter, camel chew, eagle/hoopoe/falcon flap, hoopoe crest, kitten ear + yawn, bird hop +
  note, turtle head tuck, bee loop, bunny ears + nose, shield / glowing shades / crystal & neon watch shine
  (`shineOn`, a masked band), staff-tip sparkle (`TIPS`)); always (crane hook, kitten tail, bee wings, boat wake,
  simple watch hands: a turn a minute, compass needle); while walking (`.ex.walk`; at My Tree `.tbud.eat/.leave/
  .enter`: wheels (a cross on every hub), puffs/steam, monster truck jolt, rocket boost, camel nod, bunny hop, lights
  flash in turn (`data-l` second lamp), light-up soles per step, bobble, earflap tassels, ranger leaf, keychain,
  hip pouches/purses, hijab sway (its band/trim/pin a second group with the same square), propeller faster). Tapping
  the buddy (My Explorer, the map, the start screen, My Tree) restarts its `data-o` moves at once (`petGo`, delays
  kept relative so lamps alternate). Sleeping tree buddies and reduced motion: still. The turtle's head is now drawn
  under its shell (the same look).
- **Android fullscreen: v2.12.17–18 tried and reverted in v2.12.19 (don't repeat):** the installed app keeps
  `display_override: ["fullscreen", "standalone"]` (immersive, as since v2.4.5). Sometimes, after switching apps, the
  strip under the camera/status bar shows black (page laid out below it) until the bars are swiped in and out: Chrome's
  WebAPK in fullscreen display mode uses the default cutout mode (`viewport-fit=cover` only counts in HTML fullscreen);
  a Chrome/Android issue, not the page. Tried: (1) `display: standalone` only: no black strip, but the status and
  navigation bars stay; (2) standalone + the game's own HTML fullscreen on the next tap: Chrome's "drag from top to
  exit" pop-up every time the app came back (over the bottom buttons), the bars flashing, the black strip still now
  and then, and no pinch-zoom (none in HTML fullscreen). Family preferred the original. Phones that reinstalled during
  v2.12.17–18 return to fullscreen when Chrome updates the WebAPK (about a day, or `chrome://webapks` → update, or
  reinstall). (`localStorage.lhq_appfs` from v2.12.18 is unused now.)
- **My Explorer's "new" dots (v2.12.16):** a thing or sticker stops being new the moment it's tapped, and everything in
  a tab once you switch to another tab (`unfresh`, `freshTab`); leaving My Explorer still clears the rest. Gold things
  keep the tile's own colours with a thin gold ring (the gold gradient glared in dark mode); the block icons (`.iblk`)
  are a size smaller. Test: `tests/cases/bagnew.js`.
- **How to play's campfire card (v2.12.15):** roaring, down to out, then roaring again (`.cfcycle`: six `.cfstep` fires,
  0.8 s each, and their `FIRE_WORD` under them switching at once, `.cfword`, so two words never overlap; reduced motion:
  Roaring, still).
- **How to play's other animations (v2.12.11):** the tree card has six sizes (`GROW_AT`, v2.12.15: eight felt slow) at the fire's pace, the first
  drawn at once and the rest in quiet moments (`warmGrow`, also started when How to play opens); the stopwatch's hand goes
  0 → 10 minutes over a green 5–10 wedge; Listen is shown tapped (`.ls-tap` ring, a press, its sound waves; it stays
  Listen) and Read breathes the journal riddle button's gold glow (`rbreathe`); the gift card's box rattles, is tapped,
  opens and three things fly out (`.giftpop`). The tree card is framed to the full tree (viewBox `-40 -92 480 702`, no
  empty sky above it).
- **Map art (v2.12.11–12):** the forest's big old tree (`forest-bigtree`) is a big apple tree: one leafy crown (light
  clumps, shaded underside, leaf marks), branches, 13 apples and a fallen one, short roots tucked under the trunk (loose
  strokes stuck out over animals). The Garden's pavilion has fuller, shorter cypresses, and the map draws it with its lines
  halved (`thinLines` in js/map.js: it is drawn big, so its outlines were far thicker than the garden's; its icon keeps
  them). v2.12.13: it stands on a round lawn of its own (grass and little flowers along the edge, a paved landing), its
  cypresses slim with rounded tops (pointed ones looked like spikes). On My Tree each fruit kind is drawn nearer its real
  size (`FRUIT_K` in js/art.js, on top of each fruit's own size: olives 0.9, dates 0.9, figs 0.85, grapes 1.05, apples
  and oranges 1.18, pomegranates 1.25, bananas 1.35); the fruit icons elsewhere stay as they are.
  v2.12.14: the pavilion stands right on its steps (it floated over a gap), two glowing lanterns either side (`pr-glow`
  halos) and rose bushes instead of trees, its hedges' and roses' outlines as thin as the pavilion's. The Garden's
  scenery hedge (`garden-hedge`, map scenery only: not in the journal, stickers or riddles) is a low leafy hedge, not a
  flat green box. Bananas: three slim fingers (`BAN_FINGER`) fanned ±22° from a short stalk, green necks and brown
  tips inside their outlines, thin outlines (overlapping fingers looked heavy). Grapes: an uneven bunch of 13
  (`GRAPES`, hand-placed, a few darker). Pomegranates a deeper wine red, apart from the apples.
- **My Achievements' numbers (v2.12.8, checked):** % memorized without ".0" when whole (`questPct`, My Tree too); "N of 37
  sūrahs learned"; "N of 13 badges" (5 star badges + 8 world badges, `ART.BADGES`); āyāt learned counts Juz ʿAmma only (it
  counted the Garden's too, against a total of 564). Totals: things won 442 for a boy, 494 for a girl (v2.14.3; `winnable`: 401 /
  453 things + the 40 stickers + Jumuʿah's; the Garden's things, bonus stickers, badges and yearly stickers are extras;
  owning everything reaches it exactly), journal finds 276 (the Garden's page included), riddles 240 (Juz ʿAmma's), stars
  505.
- **Fixes (v2.12.7):** the strip behind the status bar is a solid color (`--topbar`, set with theme-color in
  `setTopColor`), no `backdrop-filter`: on Android (S24, One UI, installed, edge to edge) the blurred strip sometimes went
  black after a gift pop-up until the app was reopened (not reproducible headless: watch for it). Sticker art is fully still
  (`stillArt` strips every `lhq-*`/`pr-*`/`cf-*` motion class): a spinning windmill's blades had turned away from the
  sticker's white edge, a still copy (`flat` drops classes). A long āyah's later parts in Stepping Stones are smaller
  stones (`.stone.pc`) with no number; the first shows the āyah's number, the card's tag too (no "8·2"). A picture riddle's
  picture stands on its own at the right of the bar (`.mr-pic`). On the start screen the special day's garland is drawn
  inside `.splash` (a fixed layer of its own), so the "Updated" note (z-index 12) covers it.
- **Share the game (v2.12.6):** the Grown-up Corner's 📤 Share, beside How to play, opens the phone's share menu with the
  game's address (the page's own, or `APP_URL` when it runs from a test or local copy), else copies it.
- **Stickers and badges over a hijab (v2.12.4):** the sticker and badge are drawn after the head (the hijab's drape is
  part of it), still under the arms.
- **Family links format 5 (v2.12.2):** stop 207 in every list by sūrah; format 4 codes still read (without it, and with
  the journal list as it was, `journalV4`).
- **Look & Repeat chains (v2.12.2):** no chain one āyah before the end: a chain point with only one more āyah (or a third
  of the chain setting, from 3 up) left after it is skipped, so that one joins the last chain (7 āyāt every 3: chained at
  3 and 7, not 3, 6 and 7). `chainNow`.
- **Stepping Stones and Picture Puzzle by pieces (v2.12.2):** a long āyah is a stone and a puzzle piece for each of its
  pieces (`units(c)`: `{k, q, w}`), each with its own pictures and caption (`bite(a, q)`: the āyah's `bites` in
  `js/data.js`, else its share of the āyah's pictures); numbered 1, 2, 3… when the stop is one āyah (Āyat al-Kursī),
  else "8·2"; Listen and the full-part hint play just that part (`sayr`, `[n, k, from, to]`). Where an even cut would
  split a phrase the āyah sets its own `cuts` (98:8, 203:2, 205:9). The Big Puzzle is unchanged.
- **Smoother on phones (v2.12.2, measured with `tests/cases/perf2.js`, `GPU=1 tests/run.sh perf2`):** nothing animates
  a CSS filter any more (the gate's breathing light is an opacity layer, `.mgate8::before`); going through the Garden's
  gate grows the gate itself, not the whole map (zooming thousands of drawings stuttered: worst frame 167 → ~35 ms
  here); zooming into a stop makes the map a still layer first (`.prezoom`, animations inside paused); My Tree is drawn
  in a quiet moment on the map (`warmTree`, `treeOpts`), built once when opened (it was drawn twice and built three times)
  and fades in instead of scaling; the Friday stars' glow is still. What's left: drawing the other map when going
  through the gate (~50–60 ms), done while the glow covers the screen.
- **Riddles:** "Find the stop with this picture" shows the picture big (`.rpic`, v2.12.2).
- **Word Steps a piece at a time (v2.12.1):** an āyah over `PIECE_OVER` (16) words is taken a sentence at a time
  (`piecesOf`: cut at its pause marks ۖ ۗ ۚ…, a sentence under 4 words joined to the next, a long one without marks cut
  evenly; about 4–10 words a piece). `st.pc` is the piece; little part buttons sit beside the āyah's number in the
  tracker (`.wpcs`, `wpiece`), "Next part ›" after each, swipes go through the pieces first; Listen plays just the
  piece (`[n, k, from, to]`, its words lighting up). Nothing new is saved: the āyah counts when its last piece is done.
  Six āyāt: 98:8, 202:1 (Āyat al-Kursī: 8 pieces), 203:1, 203:2, 205:3, 205:9. Look & Repeat still shows the whole
  āyah (phrase bites, open items).
- **New things to win (v2.12.1):** six toy vehicles among the everyday surprises (`DROP_NEW`: fire truck, ambulance,
  police car, crane truck, digger, school bus; lights flash; `RIDE_PET` knows them as rides, so they never get hungry)
  and five bags among the Garden's surprises (hiking backpack, messenger bag, tassel pouch, flower basket pack, duffel
  bag).
- **Shoes from behind (v2.12.1):** `ART[shoe].shoe(skin, back)`: the shoe's own outline and colour with a darker heel,
  a seam and the sole (`shoeBack`), no laces, toe caps or frog faces; sandals show the heel of the foot and a strap.
  Colour, pattern and golden versions pass `back` along.
- **Watches on the wrist** (v2.11.0; v2.11.1 a little smaller: dial 7.5, face 5.6) draw their real face scaled onto a bigger dial (`watch(…, false)`); the old
  `face.mini` stand-ins (half a smile, an arrow) are no longer drawn.
- **Pattern versions** (art.js `DROP_PATTERNS`, `patterned`): a base item's drawing with a hue turn and a pattern
  (dots, stripes, stars, stitching, checks, zigzags) masked to its fills (the pattern box has
  `pointer-events="none"`: a mask hides it from the eye, not from taps; v2.8.0 fixed a gift card it froze); for hats, shoes, bags, capes and shields
  (not sticks/pouches, too thin; not white things). Add one = a line **at the end** of `PAT_BASES` (a pattern and hue
  are picked by position: inserting in the middle would rename saved things). Pants too (v2.8.4): `patternOf` sets
  `pat` and `legOf` lays it over the leg.
- **More to win (v2.8.4):** pants designs with a detail on each leg (`ART[id].leg()`: cargo pockets, a track stripe,
  a knee patch, jogger cuffs; `legOf`), 16 watch faces more (glowing ones have `face.glow`: a breathing halo `.wglow`,
  on the wrist too, and are tier 2), colour versions of thin categories (glasses, capes, sticks, shields, hijabs and
  kufis keep their `for`), and 16 stickers drawn from the map's own props (`propSticker`, shadow removed). Hue turns
  can't recolour white, grey or black things: check a new colour version by eye (`tests/shot.sh`) and name it by
  what it shows. New entries always go at the end of their list.
- **Every sūrah memorized → every design** (v2.8.4, `unlockDesigns`, the user's choice of "designs now, colours
  later"): all everyday-thing and star-track designs (`drop`/`track` without `vof`) and every sticker are theirs at
  once (the done page says so, `st.designs`); their colour and pattern versions (~175) keep coming as gifts (new
  stars, the Teacher's tests) until every one is won. Idempotent, so it also runs on loading and after a sync.
- **How much is left** (v2.8.4, so a child can aim for 100%): My Achievements' 🎁 box reads "N of M things won"
  (`winnable(prof)`: everything for this explorer but the starter clothes, plus the stickers); each My Explorer tab
  says "won N of M".
- **Gifts** (`prof.pending`) open in one tap; Next gift returns to the same screen. Keep the square, rattling gift box.
- **Hearts** (3; a 4th once the Starry Path, world 5, has a star in every sūrah, a 5th with the Sky Kingdom,
  world 6: `HEART_WORLDS`, v2.8.0; before, every world added one) apply in review games only once both quests of the part are done. Running out drops the newest item
  at that sūrah (`prof.lost`, 💔 `prof.fix`); finishing a review game there returns everything left there.
- **Side activities (v2.9.0; reworked in v2.9.1)**, a minute each, always leading back to reciting:
  - **The Teacher's riddles** (v2.9.1: seven a day; v2.10.0: one and done). Each thing to find has **two riddles**:
    two different clues with the same answer. `RIDDLES`: the 68 kinds of things on the map, anywhere on the mountain;
    v2.10.0 adds `RIDDLE_EXTRA`: fruit that only falls when its tree is tapped (`x:apple`, `x:acorn`…: catch it before
    an animal eats it), the bridges, every world sign (`w:0`…) and every sūrah stop (`s:105`, by its picture or by what
    its name means; tapping that stop solves it instead of opening the sūrah, locked or not). 120 things, 240 riddles.
    Those parts of the map can be tapped only while a riddle is open (`body.riddling`), so normal play is untouched.
    **One and done** (v2.10.0): each explorer goes through every riddle once, in an order of their own (`riddleList`,
    a shuffle seeded by their id: all the first clues, then the same order with the second clues, so a thing comes back
    only after all the others). The stamps (`prof.riddle[1]`) say how far along, so days missed skip nothing. My
    Achievements shows "N of 240 riddles found". New riddles in a later release go in a new set on the end of
    `RIDDLE_SETS` (never into the existing one: that would reshuffle and skip or repeat). All found: they come round
    again in a new order (the achievement stays complete, the gifts keep coming).
    **A riddle counts only once it's opened**: tap the 🔎 in the journal's header (`riddleBtn`: the way to the next
    gift, e.g. 3/7; its gold outline breathes in and out while one waits, `.jrbtn.on`; tapped with none waiting it says
    when the next comes, or "more tomorrow") → off to the map with its clue at the bottom (`riddleBar`, `.mriddle`, ✕ to
    stop; leaving the map closes it). There it's something to find: no tries, a wrong tap does what it always does;
    only the right thing solves it (`riddleTap`), so random tapping during a lesson never solves one. Each found: a
    stamp; the next opens two minutes later (`RIDDLE_GAP`); no cap a day since v2.14.0 (it was seven, `RIDDLE_DAY`).
    **Every seventh found brings a gift** (`RIDDLE_GIFT`, however many days it takes), shown on the Teacher's card to
    tap open; the card says "N more for a gift". The journal button has a dot while one waits (`riddleOpen`).
    `prof.riddle` = [day, stamps, done that day, the next opens at (ms), a gift given that day, picture riddles found
    (v2.14.0)]. Works with the Teacher switched off too (a toast instead of his card).
  - **My Tree** (v2.9.1, replacing v2.9.0's plant at every stop): one tree for the whole journey, a reminder of the
    tree in Jannah for learning the Qur'an, on a full screen of its own (`V.tree`, the **My Tree** button under the
    journal's, `.tbtn`). `ART.tree` draws it from the explorer's numbers, the same shape every visit (seeded by their
    id): it grows as one plant from a seed to a big full tree (`treeInfo().size`: āyāt learned 30%, green sūrahs
    30%, golden sūrahs 40%, so every sūrah golden is 100%; practice adds up to 15% on top, sooner growth, never past
    100%; `ART.tree` eases it into growth `t = size^0.7`): a seedling is only a few small leaves from the mound's
    top; the stem shows from about 1.5% and rises (tall and slim for long, side shoots early so the leaves spread out),
    side branches bud at their own times, each with its own length, angle and bend, shaded wood with darker branches
    behind, its outline round and uneven; blossoms from size 0.2, fruit from 0.3 (`TREE_STAGE`); it sways a little in
    the wind (`.tsway`) and very rarely a leaf drifts down (`.tfall`).
  - **Leaves** (v2.9.2): every leaf grows from wood: twigs off the young branches (`sprout`, alternating sides,
    longer as the crown fills) carry them, each pointing away from its twig and leaning a little to the light (none
    sideways). They are picked mostly evenly (`spread`: no bunch, no bare patch, not a grid), as many as the crown
    has room for (`fill`: a seedling just a few, airy from 55%, thick again near 100%); the rest are the darker leaves
    behind (on their own twigs, filling the gaps between the light ones, coming in from about 15%). Leaf size grows:
    small on a seedling, 80% at 40%, full from 60%, each a little its own size. The old wood drops its leaves bit by
    bit from the inside out (`bare`: the stem, then the limbs from ~30%, then their branches), never a whole layer at
    once. Wood colour (`woodC`): green when thin and young, brown as it thickens and the tree ages (all brown near
    100%), a limb shading from its foot's colour to its tip's, a twig the colour of the wood it grows from; limbs are
    drawn outer first so each comes out from under the edge of the one it grows on (no end showing). Fruit grows with
    the tree (70% to 115%), each a little its own size, a few bigger.
    Blossoms: one a sūrah memorized (its own colour; tap: its name). Fruit spread evenly over the crown (never in a
    bunch), from practice (`prof.grow` = [points, day, sūrahs that day]: finishing any game in a sūrah grows it once
    a day, `growTree`), up to 32, more kinds as it grows (`FRUIT_TYPES`: dates, figs, olives, pomegranates, grapes,
    apples, oranges). No birds or squirrels in the branches (they looked like they floated); now and then a squirrel
    scampers across the ground dropping a fruit a hungry buddy can eat (`.tsq`, `.tfruit.ground`). What grew since the last visit pops in (`localStorage.lhq_tree_<id>`). No penalties, no stickers
    on it (tried, too busy). Shaped over many rounds with the user (examples: a picture-book tree; "like a real plant
    grows"); `tests/cases` has no picture check, so look at the stages after any change:
    `tests/shot.sh view "v=tree&s=0.6"` (any size; `theme=dim` at night; `pets=` the buddies) sets `window.__treeSize`
    (also the āyāt and sūrahs to match) and opens the tree; shoot 0–100% in 5% steps (and 0–10% in 0.5% steps for the
    seedling) and look at them side by side.
  - **The screen** (v2.9.2): `.treescr` is fixed full-screen (nothing scrolls, `body.v-tree`), the picture
    `viewBox="0 -200 400 900"` with `meet` so the whole scene shows on any screen, the sky (`treeSky`: a sun, a few
    small birds flying and pale clouds by day; a moon, tiny stars, some twinkling, and darker clouds at night) and
    the ground drawn far past the sides; the sun's glow fades into the sky. Far off in the haze (`treeFar`): pale
    mountains, two rows of hills, a smooth winding river (paler far off, its light fading away), round trees and
    grassy clumps, each paler the further back it stands; dim blue at night. A mound of earth in front of the
    sapling's foot shrinks as the trunk thickens; little grass tufts (each blade on its own) at the trunk's foot and
    about the garden, drawn among the buddies by depth (`tufts`). Fully grown, the tree reaches up near the sun and
    moon; the sun's and moon's glow fade out into the sky. Tapping a flower in the grass pops its sūrah's name out
    of it (`flowerTag`, `.tftag`, one at a time). Where the note would cover the sun or moon (how much sky shows
    above the picture depends on the phone's shape) it moves down just clear of it (`placeSun`, after each render).
    The sky is one solid colour from the picture's top up, the status bar the same (`blendBars`), with no bar colour
    painted under the status bar there. The bar keeps `top: 0` there (the sticky bar's safe-area offset on
    top of its padding pushed it over the note on phones with a notch). The header shows āyāt and sūrahs only (the fruit count
    confused: fruit just comes as it grows). No messages about buddies (asleep, hungry, fed): it's plain to see.
  - **The buddies at my tree** (v2.9.1, replacing v2.9.0's buddy care on the map): every pet owned lives around it
    (v2.9.2: up to six on a phone, ten on a bigger screen, `budMax`, chosen when the tree opens, `pickBuds`, the one due
    to be hungry first; spread across the ground in view, `treeView`/`budSpot`, not in neat rows: each its own shift,
    depth and size; every so often one wanders off the edge and another walks in; awake ones shuffle a little, playing
    ones dance, sleeping ones breathe with their eyes shut and their 💤 by the head (v2.10.4: every animal buddy draws
    its shut eyes, ‿ arcs, `shut()` in art.js, hidden by a `display` attribute and shown in place of the open
    `.lhq-blink` eyes only by `.tbud.m-asleep`; squashing the open eyes read as a dot, still awake, and the kitten
    and bee had no blinking eyes at all); a
    sleeper never walks off asleep: it wakes (💤 fade) then goes, and one walking in is awake. A tap: a move each time,
    as on My Explorer (`budTap`: turn around, look about, jump, a flip, a wiggle, about its own feet; the idle motion's
    negative delay is overridden so it starts at once); after eating one walks back at a walk, the 💛 burst where it
    ate; at the bushes one hides in the big or the tall bush, its head over the top, others peek round a bush's
    sides on the same ground, never out from under it: `budSpots`, the bush drawn again over them,
    `ART.treeBushes(size)`; a ground buddy sinks in up to its shoulders, a flier perches on top, the turtle never
    hides (green in the green); none stands on the tree's roots, `ART.treeFoot(size)`: those step to the front row;
    a tap on a hidden one makes it peek out). A flower in the grass for every sūrah memorized, from the first, in up
    to three loose rows, each with a soft shadow where it's planted (tap: its name; the blossoms on the tree are
    decoration). The note under the title changes at
    100% ("fully grown"); fully grown the tree stops just under it. The wind bends it (skew, the top most, 15 s a
    sway), a gust now and then on a layer of its own (`.tgustw`, kept through a redraw by `treeGustTill`), so the
    sway never restarts or jumps. The wood is drawn limb by limb (`limbsOf`/`limbPaths`: a branch and the stem carrying on from its tip
    are one smooth tapering shape, so no seams; side branches start inside their parent), the roots outlined only on
    their curves, over the trunk's foot, outlined like the trunk so the two lines meet as one. Three bushes, none at
    first: each comes up in turn (6%, 12%, 20%) and grows with the tree (a big one with pink flowers, a tall one with
    a smaller clump at its side and red berries, a little one with white flowers), all clear of the trunk's roots.
  - **Sounds** (v2.9.2, `js/sounds.js`): a tap is mostly the tiny drip, now and then a twig's tick, a leaf flick or
    (rarely) a tiny chirp; a pop is sometimes two drops. awake, playing or asleep (by the time and a little chance), never sad. Animal buddies get
    hungry one at a time (`pickHungry`, in a steady order; rides just park), only once the tree has fruit: a bubble
    shows the fruit it wants (only kinds growing now); tap that fruit: it falls and the buddy walks over and eats it, fed for the day
    (`treeFruit`; `prof.buddy` = [day, fed that day, feeds in all]). Any other fruit tapped falls and lies on the
    ground; sometimes a squirrel or a rabbit runs in for it and off again (`critterFor`), else it fades; either way it
    grows back on its branch 30 s later (`treeFallen`, kept through a redraw, `.regrow`). Fruit has a bigger tap area
    than its picture. The next is hungry only 30 seconds after one is
    fed (`TREE_NEXT`), staying or coming back. Nothing happens if they aren't fed.
  - **Special days** (`occasion`: Ramadan, Eid al-Fiṭr 1–3 Shawwāl, Eid al-Aḍḥā 10–12 Dhū al-Ḥijjah (both Eids three
    days), by the phone's Umm al-Qurā calendar through `Intl` (`hijri()`), and Fridays; `window.__occasion` overrides
    it in tests): a garland under the top buttons of the start screen, the map and done pages (`festiveBar` from
    `render`, `FESTIVE_VIEWS`; `ART.garland`, `.festive`: fanous lamps, eight-pointed stars (`star8`, as in the Rub el Hizb)
    and little hilals with a big hilal in the middle in Ramadan, bunting with hilals and stars on the Eids, gold stars on
    Fridays: since v2.12.1 each star on its own string from the wire, a little its own size, glowing; `yAt` follows the
    wire's real curve, so everything hangs from it), the corners of the start screen and done pages (`ART.festSky`, `.festsky-wrap`: a glowing hilal, swaying
    fanous lamps in Ramadan, small fireworks on the Eids), a greeting toast once a day per phone
    (`localStorage.lhq_greet`), the Teacher's card and the done page greet too (a 🌙 for Ramadan, its own confetti
    `FEST_SET`), and the day's sticker (`ART.SEASONS`): Jumuʿah's once ever; **Ramadan's and each Eid's once per Hijri
    year** (`ramadan-1448`, `eid-1448`, `eid-adha-1448`… for the ten years 1448–1458 AH, the user's choice: that year's colours and the year on a ribbon; after 1458 no more drops, the game goes on working, and a later version can add years),
    given the first time the map is opened during it (any day of the whole month of Ramadan; any of the three days of each Eid), per explorer (v2.10.4: checked on every map visit, apart from the phone's once-a-day greeting, which it used to hide behind, so a second explorer never got it; switching explorer brings the toast again only with a sticker). A missed one is gone for good: next year brings a different one (a unique sticker to collect every year). Never given at random, never taken by the
    Teacher; the stickers tab shows Jumuʿah's and the next Ramadan and Eids as locked tiles (`nextSeasons`). The
    yearly ones are a bonus, outside "N of M things won".
- **The Summit crown** (An-Naba's treasure, `CROWN_N`) comes once **every sūrah is memorized** (v2.8.4; before, it
  came with An-Naba's first star): `giveSurahGift` holds it back, `finish` checks it after any sūrah, and
  `cleanProfile` takes back a crown (or its golden edition) given too early. Its locked tile says "Every sūrah
  memorized".
- **Worlds:** green when every sūrah is memorized (Stepping Stones done), gold when every star is won. A golden
  world wins its ride (`WORLD_RIDES`, `wgold`).
- **The Wise Elder** (`THE WISE ELDER` section; Grown-up Corner switch `prefs.teacher`: saved as `elder` v2.6.11–v2.7.23 and as `stranger` before v2.6.11 (when the Teacher was called the Stranger); `cleanPrefs` reads every age's name, and a `stranger` key means the new Stranger only in a save that also has `teacher`; migrated in `cleanPrefs`):
  - only once **3 sūrahs are memorized** (v2.7.0; tapping him on the map works from the first), after 7 min open, one 1-in-3 roll per 7-minute window (`ELDER_EVERY`, and not within 7 min of his last visit,
    `prof.teacherAt`), on the map; skips sūrahs with things waiting; rematch per sūrah (`prof.rematch`,
    `prof.rematchReady`) once its things are won back, and it too waits for that roll (never straight after revising).
  - **He roams the map** (v2.6.14) as a pal (`cfg.others` entry `id: 'elder'`, `.mpal.melder`, 84×126): 4 minutes per
    world, up the mountain and back (`elderWorld`, `ELDER_STAY`; the user wants him roaming the whole map, so he's often in another world); walks slowly (`palPace`), says salām to explorers,
    pats animals, strolls; when his time is up he walks off (back in his new world on the next map draw). Tapping
    him (`tapElder`) offers his test any time (`meetElder(true)`, or the rematch if one is ready).
  - **Gift economy:** tests the explorer asks for (tapping him, or the Test button) give one gift a day
    (`prof.teacherGift` = the day); later wins that day say "His gift comes once a day". Random visits and rematches
    keep their gifts (the timer and losses limit those).
  - **He walks with you (v2.6.12, "option B"):** he stands beside the explorer (taller), both in the world
    (`eldWorld`: hills, a path running ahead to the right, the world's props; the scenery shifts left a little per
    question, `--walk`). What comes at the explorer comes from the world ahead, not from him. Neutral words: no ⚔️,
    no "Challenge" (the map button says **Test**).
  - 3 to 7 questions by the sūrah's words (`testSize`: <30 → 3, <50 → 4, <80 → 5, <120 → 6, else 7; v2.8.4), what
    comes after / finish the āyah; **30 s per answer** (`ASK_MS`, `armAsk`, a shrinking bar `.eldtime`; 15 s in
    v2.8.4): no answer = "Not quite" (a hidden page gets a fresh 30 s). The 6–7 question dots are 24 px (`.elddots.many`).
  - **His round for the day** (v2.8.4): a sūrah practised today (`practisedToday`: its campfire stoked today, by a game
    or his test) is skipped, by his visits and by tapping him; with none left he says "every sūrah you know is roaring
    in your heart today" (`teacherBusy`). What he says when there's no test to give is a card (`teacherNote`), not a
    map bubble (it ran off the screen). Right → he smiles (`st.glad`), says one of `ACKS`,
    and they step forward. After a miss his bubble comforts ("Don't worry… it'll wait for you at S").
  - **Soft hurt:** with nothing protecting, the explorer just wobbles and looks sad (no plaster, dizzy or knock-back).
  - **His staff:** at the summit (`'once'`) he gives the explorer his staff (`elder-staff`, stick, tier 4,
    `quest: 'staff'`, `giveStaff`; earlier summit reachers get it on load). From then on `elderArt()` draws him
    without it, hands tucked in his sleeves (`ART.elder(mood, noStaff)`). The all-golden special award stays the
    Golden hoopoe.
  - **Winning back what fell is the gift** (v2.7.21): a review game that returns lost things or held stickers gives
    no daily surprise or level gift on top (`wonBack` in `finish`); prizes for new stars still come.
  - **Every miss costs something.** Throws per world (v2.7.21: apples 🍎 in the Meadow, the acorn kind with its
    own icon/name via `THROW_IC`/`THROW_AS`; ice 🧊 at the Peak, kept off by jackets and `WINTER_HATS` beanie/earflap): `WORLD_THROWS` (🪨💨💧🌰✨🌿), shown on world signs, the world
    list and item cards. What blocks what: `blocksOf(id)` (by slot + `EXTRA_BLOCKS`: hero sword also 🪨, hero armor all,
    Hafiz crown also ✨). Matching ordinary gear takes the hit and falls; an animal buddy runs off; golden/hero gear
    holds (something lesser falls) except in an all-golden sūrah. Unprotected: a wobble + best thing falls.
    Order: worn non-golden → owned non-golden → a sticker → golden. Star badges and comfy starter clothes are never lost.
  - All right: safe + small gift (special in a rematch; hero gear after the summit, then the **Test** button), and the
    campfire burns up to roaring in the result (`fireRise`).
- **Speeds** (`SPEEDS`): 0.5×, 0.75×, 1×, 1.25×, 1.5× (v2.8.4: 0.25× was too slow, a saved 0.25× becomes 0.5×;
  v2.9.0: 2× gone too, a saved 2× becomes 1.5×).
- **Word Steps follows the reciter** (v2.8.4): Listen plays the whole āyah in one go (not chopped), and each word
  lights up as it's recited (`seg.ws` = the āyah's word timings, checked by the 30 ms `segTimer`; `speakWord` puts
  `.speak` on the word's box and bead, showing it even if still hidden). Tapping a word still plays just that word.
- **What Listen plays** (`fabTarget`): Look & Repeat chain → only the lit āyah (v2.7.3; it used to play the rest of
  the chain), with the speed and loop buttons above the chain (`.chainhead`, v2.7.4); the Teacher's test → only
  what the question shows (v2.7.5: the āyah given, or its first `cut` words as one item `[n, k, 0, cut-1]`, a
  word-range item `playNext` understands; Listen sits top right as everywhere, shown only in the ask phase;
  the title says "Test · <sūrah>" with the question dots under it, the pair exactly as tall as Listen, v2.7.7); Picture Puzzle → the next piece to place, then the whole once all are in (v2.7.3); the rest as before.
- **Read's words follow the reciter** (v2.10.1): with an āyah chosen (its coloured words, or its close-up card), Listen
  lights each word as it's recited, like Word Steps (`seg.ws` and `seg.k` for the muṣḥaf in `playNext`; `speakWord`
  puts `.speak` on `.mayah.sel .mw` and `.mfocus .fword`), from the first word again on each loop; with none chosen
  the whole āyah is lit (`markNow`). Chosen while it plays: from the next word on.
- **Seen from behind** (v2.10.1): the explorer's staff and shield are behind the body (a shield shows its back,
  `exb`), and a watch shows its band and buckle, no face (`watch(…, 'back')`, `exb`).
- **Pop-ups:** a tap outside closes any of them (v2.7.16): the Teacher's card = Not now, out of hearts = Next time
  (back to the sūrah; "Try again" is the explicit choice, `dropNext`), the welcome shows again next map visit.
- **Swiping pages** (v2.7.14; on phones by touch events since v2.7.16, as a browser may cancel pointer events
  once it takes over a gesture; the swipe areas have `touch-action: pan-y pinch-zoom`): one helper, `onSwipe(where, turn)`, for everything with pages: Look & Repeat (the
  āyah card), Word Steps (`.wstage`), the journal (the book), How to play / the welcome (the card; it also has
  ‹ Back from the second card). Stepping Stones swipes its own stones. A new paged screen = one `onSwipe` line.
- **Map speech bubbles** stay on screen (`keepOnScreen` nudges one near an edge back in, v2.7.14).
- **The Stranger** (v2.8.0; gates since v2.8.1; `THE STRANGER` section; `prefs.stranger`; see the Teacher's names
  above). **Never on the map** (the children's safe playground). He keeps the bridges from World 4 up: with every
  sūrah from An-Nās through World 3 memorized (`memorizedUpTo` ≥ 2, counting only unbroken from the start), the
  first time the explorer sets out from the map or the journal for a sūrah in a later world (`go('surah')`, from
  'map'/'journal' only: never on the way back from a game), `strangerGate` sends them to `V.stranger` first, then
  on to that sūrah (`then`). He keeps one gate after each of Worlds 3, 4, 5, 6 (keys 2–5 in `prof.strangers`); gaps
  hold him back; when several are due at once only the latest comes (the earlier ones are kept with it). The scene:
  he stands before that world's border (`eldWorld(s, edge)`: next world's hills, `ART.border`, `ART.bridge`), the
  Teacher beside the explorer; three of the world's elements stop at a glow (`strangerThrow`); nothing lost or won.
  With all 37 memorized, back on the map he comes one last time (key 7, `maybeStranger`): every element
  (`ALL_THROWS`), then he's glad and never comes again. In backups and the family code (extras v3).
- **Stepping Stones' frog** (v2.7.21; v2.8.0: onto the next set, it jumps to where the next stone will be once
  that set has slid in): the last hop lands on the sandy bank at the side (a happy hop, then on);
  "Not quite" makes it slip into the water and climb back (`slipFrog`); "tap me!" is a pill on the stream itself,
  placed over the frog by `placeTap` (the stones scroll sideways and would crop it), hidden when the frog's set is
  swiped away.
- **Lost things on the map** (js/map.js): a sūrah's lost things make one little heap (32 px apart, each a bit over
  the one before, so they read as belonging to that stop), close beside it on the nearest free spot (`lostSpots`):
  never on a stop, its name or campfire, the explorer or another heap; the side away from the explorer first (76 px
  from the stop on the side without a campfire, 106 on the campfire's side); kept 50 px in from the edges (the
  curved-world effect pushes edge things outward). v2.7.9.
- **Recitation:** `playList` / `stopAudio` hold a screen Wake Lock while playing (`keepAwake`); Read's Listen plays
  `[[1, 1], …]` (the Basmalah file, then the sūrah; each queued item plays from its own sūrah's file, `fileUrls`,
  so a list can span files) and `markNow` scrolls the recited āyah into view.
- **A new explorer** says **Begin the quest** (`begun(prof)`: `greeted`, or any star or item). They have no walking
  stick (`drawnOutfit` passes `stick: 'none'`, which `normOutfit` in art.js draws as nothing) until, on their first
  map, the Wise Elder's welcome (`INTRO`, `maybeIntro`, `showIntro`) hands it over. The same cards are **How to
  play** in the Grown-up Corner (`showIntro(0, true)`: closable, ends "Let's play!" without the stick; v2.7.12
  replaced the old "How to use it" tips list). 9 cards: hello, the worlds, the four steps, Listen and Read, gifts
  and dressing up, campfires, the journal, a little every day, the walking stick (welcome only). Elder switched off:
  they just get the stick.
- **Campfires** (v2.7.0; six steps since v2.8.0): `prof.fire[n] = [last practised, (unused)]`; `fireOf` by days
  (`FIRE_STEPS` 3/7/10/14/21): 5 roaring (the strong flame grown bigger, a tall tip and a smaller second tip on its shoulder; embers rising), 4 strong, 3 steady, 2 low,
  1 embers ("time to touch up", cold), 0 out (smoke). Words: `FIRE_WORD`. "Cold" (the Teacher's pick, the
  breathing) = level ≤ 1.
  Drawn by `ART.campfire` in each memorized node (`.nfire`); low and out ones breathe on the map (`fireBreathe`),
  and each shows in the sūrahs list (`.pgfire`, Sūrahs tab only; there each number is ringed gold with every star,
  green once memorized, like the map's stops; the meaning stays whole and the time beside it shows only if it fits). `stokeFire` (any game finished in a memorized sūrah, or passing the
  Teacher's test) sets it to now; a low one relit flares up when the map is back (`relit`, `flareFire`). **The
  stake** (v2.7.21): the Teacher comes on his own regardless, but with a fire low or out his roll is 1 in 2 (else
  1 in 3) and 3 times in 4 he picks a cold one; tapped tests always prefer cold ones. Each
  mistake in the Teacher's test sends it down to **Low** from wherever it was, or **out** if it was low or in
  embers already (`lowFire`, once a test, by where it was before it: `st.fireHit`; v2.7.5–v2.8.4 it was one step a
  miss), and so does running out of hearts in a review game (v2.9.0, `dropItem`). Both show it going down (`fireRise(from, to)`), at the end of the test and on the out-of-hearts card. Finishing a review game there relights it. The sūrah page shows it top
  left, across from Read (`fireChip`: Strong / Burning / Low / Out). Tapping a campfire there or on the map
  (`.nfire` is tappable inside the node) opens `showFire`: how fresh the sūrah is, days until it needs practice,
  and on the map a "Practise now" / "Go there" button (v2.7.6). Sūrahs
  memorized before v2.7.0 start lit at level 2. **Burning up** (v2.8.4, `fireRise(from)`): the done page shows the
  campfire stepping up from where it was to roaring (when it was below roaring, or on a revision), as does a passed
  Teacher's test. **A revision** (a game finished with no new star, `st.noStar`) shows no stars and no "stars to your
  next prize", only the campfire.
- **The journal** (v2.7.0; v2.7.2: a book look, `.jbook`/`.jpage`, swipe or tap the tabs to turn pages `turnPage`;
  the map button `.jbtn` sits under the worlds button, the same size; **a tap** on a thing not yet found pops an
  "Add to journal" button `.jchip` for 5 s, which replaced tap-and-hold): one page per world =
  its map things (`PROP_NAME`, every kind is now placed at least once per world by js/map.js; the sea's sailboat is
  its own tappable `.mprop`; each kind gets its own tries, then a looser spot (which may overlap pictures but
  never hides anyone's feet inside another), so one that doesn't fit never holds up the rest, v2.7.12/v2.7.16) + the āyah-picture emoji of its sūrahs (`JOURNAL_EMOJI`: no people, hands, faces, signs or
  square scenes; each listed once under the first sūrah of the journey that has it). Not in `JKEYS`, or already
  found → no button. Pictures are offered only in Look & Repeat itself (not chain time, Word Steps, Stepping
  Stones, the Puzzle or the Teacher's test; v2.7.23); things only on the map. **Only from a begun checkpoint**
  (v2.8.4, `partBegun`: a star in that checkpoint; the whole of a short sūrah): otherwise the chip says "Finish a step
  here first" (`.jchip.locked`) and adds nothing. Pictures from checkpoints not begun, collected before, are dropped
  on loading (`jEarnable` in `cleanProfile`). A full page → a surprise gift
  (`prof.jdone`). My Achievements shows journal finds (replacing "sūrahs started").
- **Streak** (v2.7.0): a day counts after a minute of learning in a sūrah (`countDay`, `prof.dayT`); `prof.streak` =
  [last day, days in a row], `prof.best`. "Yesterday" is a calendar day (`yesterday()`), never "24 hours ago"
  (the day the clocks change has 23 or 25 hours; v2.8.1 fixed that). Shown as 🏃 "days on the trail" (not a flame: the campfires are the
  fires): a button on the start screen from 1 day, "🏃 4 days" (the number big, "days" small under it; not a
  corner badge, which looked like a notification, v2.7.20) (tap: `showStreak`, the streak and
  the best), and My Achievements' 8th box. Every 7 days in a row brings a little gift (in `countDay`). v2.7.16.
- **Map things react:** `poke` → `STONE` things thud (rocks don't move), `BURST` picks what each gives off, `DRIFT`
  things (boat, airship, kite, balloon, cloud, tumbleweed) sail/float/roll away after 3 quick taps and come back.
- **Theme:** "Auto" follows the sun, not the phone's dark mode: `sunDown()` works out today's sunrise/sunset from
  a place guessed from the time zone (`TZ_AT` table of cities, else the clock offset; no location permission, no
  network). JS always sets `data-mode` to `dim` or `light`; re-checked every minute.
- **Stickers are still** (`stillArt` strips the motion classes); buddies drawn from sticker art keep moving.
- **App feel:** `user-select: none` on `html` and a global `contextmenu` block (except inputs and `.shareimg`); the
  viewport keeps pinch-zoom on purpose (the user finds it handy).
- **Starter look:** the face (skin) picker draws faces like the hair picker; comfy shirt/pants come in 4 colors each,
  shoes in 3 (`look.feet`, v2.7.2), every color for every explorer (v2.7.16; boys and girls differ only in hair,
  hijab and a few awards). New explorers are given one of the classic colors (`starterColors` skips `ART.PASTEL`).
- **Making / changing an explorer** (`V.create`, also the ✏️ on the Explorers page) is laid out like My look in My
  Explorer (v2.7.16): Done / Let's go at the top right, the explorer always in view, only the choices scroll; back
  from a brand-new one leaves without keeping it (`cancelNew`). My look itself shows just the explorer and the
  choices (no categories or side buttons). Since v2.7.17 My Explorer's ✏️ (`editme`, styled as on the Explorers
  page) opens "Change your explorer" (`V.create`, back: bag) instead of the My look tab.
- **Arriving and leaving** (v2.7.17): `arriving` (the screen just left, while the new one is drawn) lets the start
  screen and the map animate in: Home fades the map (`.mapscr.leaving`) and the start screen's picture zooms back out
  (`.splash.returning`, the reverse of Continue's `.leaving`); from elsewhere they fade in (`.arrive`). Screens
  built on `.screen` have their `enter` animation; pop-ups pop in and out (`#modal .card`, `.closing`).
- **Install banner** (v2.7.18; v2.7.19: "Install the game", right under the version and settings buttons, its line
  says where for this device (home screen / Home Screen / computer / Dock), hidden while the update note shows;
  start screen only, never when `STANDALONE`): Chrome/Edge/Samsung Internet's
  `beforeinstallprompt` is kept (`installEvt`) and our banner's Install calls its `prompt()` (one tap); iPhone/iPad
  (`IOS`), Safari on a Mac and Firefox on Android get "How?" → `showInstallSteps` (on iPhone, with the reminder that
  the Home Screen app keeps its own progress: Explorers → Share, then Paste in the app). ✕ hides it for 30 days
  (`lhq_install_no`). Desktop Firefox can't install, so nothing shows there.
- **The "Updated to …" note** on the start screen closes with a tap anywhere else (`dismissUpdNote`).
- **Switching explorer:** with more than one, the name under My Explorer and My Achievements is a button
  (`whoBtn` → `showWho`, "Who's playing?", the Explorers page's `.exrow` rows) that switches and stays on the page.
  There the explorer's name is the big title and the page name is small under it (v2.7.15).

## Release flow (do this every time)

1. Make the change. Keep the user's style: fine-tune and remove rather than add text; no extra lines on busy screens.
2. Bump `VERSION` in **both** `sw.js` and `js/game.js` (patch for fixes/tweaks, minor for big features).
3. Add the version to `changelog.json`: 2–5 short lines about play; cosmetic fixes become "Small visual tweaks".
4. Test: `tests/t.sh <areas touched>` (`tests/t.sh list` shows areas). Add a self-checking case in `tests/cases/`
   for new behavior and tag it in `tests/t.sh`. Full `tests/t.sh all` (~6 min) only for major releases.
   Look at screenshots (`tests/shot.sh view "v=…"`) for anything visual, in light and `theme=dim`.
5. **Update this `HANDOFF.md`** (current version, rules that changed, open items). Keep **`README.md`** a short
   highlights page: touch it only when a headline feature, install step or credit changes (one short bullet, no
   rule details). Retake README screenshots when screens changed:
   `tests/shot.sh readme "shot=<name>" 390 844` (summit needs `VT=14000`), copy into `screenshots/`.
6. Commit "Little Hafiz Quest vX.Y.Z" with a short body and the attribution lines; push.
   - **Push over SSH**: `git push git@github.com:akramali/little-hafiz-quest.git main` (the HTTPS token lacks the
     `workflow` scope, so pushes touching `.github/workflows/` fail over HTTPS).
   - Wait for the Pages run (`gh run watch`) and check `curl -s https://akramali.github.io/little-hafiz-quest/sw.js | grep VERSION`.
7. Stop the test server when done: it runs as `python3 …/tests/server.py` on port 8765. Never `pkill -f` a pattern
   that also appears in your own command line (it kills the shell running it).

## Open items and ideas

- **v2.16.0 on a phone:** dragging a sign from the windmill's tray to a stop (and the map scrolling while held near
  the edges), and moving / turning stickers in the scrapbook, are tested with synthetic pointer events only: check by
  finger. The scrapbook keeps up to ten JPEG pages in `localStorage` (≈ 50–150 KB each): watch for "No room on this phone".
- **My House on a phone (v2.15.0):** check panning every way, the stairs walk, the parallax windows and the frame
  rate on a real phone (v2.15.3: the windows now one still picture, the parallax gone); and the backyard view's swipe and watering.
- **The Hidden Garden (v2.12.0):** the user to read over the 146 simple meanings (and hooks) of its stops; the
  trail idea (scenes where gear helps, a campfire rest) is pinned for later. **Later (the user's plan): a house at the
  pavilion** at the top of the Garden that the explorer can go into (the pavilion lights up when tapped since v2.12.1).
- **The 99 Names' recitation:** wanted, but only with correct pronunciation and clear permission to share (v2.12.4 took
  out the two tried). Build it with `tools/build_names.py` into a folder and set `voice` (and `wordVoice`) on stop 207.
- **Gifts for new sūrahs (v2.11.0–v2.11.1).** Still to do: **phrase bites** in Look & Repeat (could reuse Word Steps' `piecesOf`, v2.12.1; an āyah over ~7 words in 2–4 phrases,
  by pause marks or word timings; the leaf only for the whole āyah; where a child stopped kept with the explorer, so a
  new field for backups and links). **On hold, the user is thinking it over:** a gear piece for each checkpoint of a
  long sūrah (it must feel substantial, not just another colour version). Ruled out by the user: Fading Words, Act it
  out, Story first, explorer moves, journal tie-ins, and any camera or microphone.

- **Performance (v2.10.0 measured with `tests/run.sh perf`, `GPU=1` for frame timings like a phone's).** Every screen
  holds its frame rate; My Tree was the one that didn't (24 fps at 100% without a GPU): now its tree is a layer of its
  own (`.ttree` between `.tback` and `.tfront`, swaying as a whole on the graphics card), kept between redraws
  (`treeArt`), drawn with half the elements (dark leaves and twigs as one shape a colour, a leaf's fill and outline in
  one), and at most 40 new leaves pop in. **The map (v2.10.1):** opening it took ~65 ms of script here, and timing
  `MAP.mount` section by section showed where: finding the scenery its places, 25 ms (`pathXs` scanned the whole
  path for each of thousands of tried spots; now it looks only at the 40 px rows by height around it, the same points
  in the same order; `isTall` searched each prop's drawing three times a try; now once a kind), down to ~7 ms;
  the same places exactly (checked by a fingerprint of every position). The rest is the browser's first layout of
  ~3,800 elements (~25 ms) and putting the HTML in (~9 ms). **Tried and dropped:** each prop drawn once and placed
  with `<use>` (still ones only, then all of them): 30–45 KB less HTML but no measurable time, and Safari has had bugs
  animating inside `<use>`. If the map needs to be faster still, the next idea is keeping the map between visits
  (rebuilding only what changed) rather than drawing less.

- Side activities brainstormed and not built yet (v2.9.0 built the riddle, the buddy, the garden and special days):
  bedtime sūrah by the campfire, story pages per world, a daily postcard, an echo game, a family challenge.

- **Never checked on real phones:** the share sheet, the camera reading a QR code, Android link capture, iOS Paste
  from family, iOS update timing, the screen staying on while reciting (Wake Lock: iOS 16.4+, and in Home Screen apps only on newer iOS), the Wise Elder's
  defend/hurt animations and swipe-to-turn on touch.
- Journal ideas not built yet: a grand prize for the whole journal, a "new thing to find" hint after a sūrah is
  learned.
- Not done (offered): a random starting face for new explorers, so no skin tone is "the default".
- The Wise Elder (called the Stranger, drawn as a hooded figure, until v2.6.11) was a test concept in v2.6.0–2.6.3 and is now part of the game; tune `1 / 3`, `ELDER_EVERY` (7 min),
  `WORLD_THROWS`, `EXTRA_BLOCKS` if play-testing says so.
- Known, accepted test oddities: some buttons covered while a page scrolls, three captions on bright scenery
  (whitelisted in `tests/cases/hit.js` and `contrast.js`).

## History (short)

v2.3–2.4: nature sounds, jigsaw, Read view, awards, files. v2.5.0: family sync, Explorers page, auto-updates,
classic v1 retired, word meanings. v2.5.1–2.5.8: buttons, speed, info/how-to, fruit and animals, all explorers on
the map, chain setting, gift fixes, faces, glasses, Big Puzzle. v2.6.0: golden/green worlds, world rides, speed
button, one-tap gifts, the Wise Elder. v2.6.1–2.6.6: Wise Elder polish, closing animations, stakes (every miss costs,
world throws, protection), battle ground in the world's colors. v2.6.7: the Wise Elder every 10 minutes; speed and loop in Word Steps and Stepping Stones. v2.6.8: Read starts with the Bismillah (āyah -1, word data in `BISM_WORDS`) and follows the recited āyah; the screen stays on while reciting (`keepAwake`, Wake Lock; 99× loops let go after 15 min); full world names in the list. v2.6.9: no text selection or long-press menus (text boxes and the share picture excepted); zoom kept. v2.6.10: My Achievements fits on one screen. v2.6.11: the Stranger becomes the Wise Elder (a kind old man, star staff, woven belt, swaying robe), renamed everywhere. v2.6.12: the Wise Elder walks with you through the world (taller, comforting, soft hurt, neutral "Test" wording), gives his staff at the summit; Read with the Bismillah plays the whole sūrah again. v2.6.13: the Wise Elder every 7 minutes, gentler robe sway, simpler praise; the temporary Elder test button removed. v2.12.0: World 8, the Hidden Garden (six stops through a gate by the Summit, its own map, journal, riddles, lanterns on My Tree, treasures, badge, bike and 42 bold two-tone and patterned things; family links format 4, extras 7). v2.11.1: world badges (a crest for each world memorized), 35 hand-drawn bonus stickers, watches a little smaller on the wrist. v2.11.0: every first finish brings a gift (185 bonus stickers: the map's things, gold and shimmer editions; `giveBonusSticker`), star badges in their own tab, worn beside a sticker (`prof.medal`, extras v6), watches show their real face on the wrist. v2.10.6: Backup's 📤 Share works (shared as `.txt`; saved instead if the menu fails), the section called "Back up everything". v2.10.5: a progress file merges instead of replacing (every explorer at once, nothing taken away, "Already up to date" when it brings nothing), 📤 Share for the file, its name with the time. v2.10.4: every explorer on the phone gets the special day's sticker (it hid behind the phone's once-a-day greeting); sleeping buddies at My Tree shut their eyes (‿ arcs, `shut()`), the kitten and bee included. v2.10.3: the knobbly branch's side shoot (and its colour versions') on the outer side, away from the explorer; the gift card says ✋ Hold it! for a stick or shield, 🐾 Take it along! for a buddy or ride (`wearLabel`), and My Explorer's note "tap to hold / take along / wear" by category. v2.10.2: My Tree: a hungry buddy's thought cloud fades as it sets off for its fruit and is removed (it used to come back, hanging in the air, while the buddy walked home: `.eat` hid it only on the way there). v2.10.1: the map opens faster (the scenery finds its places in a quarter of the time, `pathXs` by rows, `isTall` once a kind); Read lights each word of the chosen āyah as recited (page and close-up, every loop); a watch seen from behind shows its band; My Explorer's View button uses the full-screen icon, its full view doesn't scroll and the glow behind the explorer fades out before the edges (`closest-side`); My Tree's three numbers spaced (🍃 āyāt, 🌸 sūrahs, 🧠 %), the same icons on My Achievements with the map's journal book (`BOOK_IC`, drawn into the Share picture too). v2.10.0: family links about half as long (format 3); riddles one and done (240, in an order of each explorer's own; the journal header's 🔎 shows the way to the next gift, every seventh found, two minutes apart, seven a day at most; fruit to catch, bridges, signs and every sūrah stop to find); a new recitation, Alafasy live in California (QuranicAudio + QUA timings); how much is memorized (`questPct`: āyāt 30, memorized 30, golden 40, to one decimal; only the learning, not the gifts or side games, so it says "memorized") on My Tree and as the first of My Achievements' ten boxes (`ACH_ROWS`, by priority: % memorized, sūrahs, āyāt, things won; stars, star badges; journal, riddles; days in a row, time; the Share picture five rows of two); the finish screen's star slots to the next prize (`nextPrizeNote`, the new star popping in); My Explorer's full view (⤢ View; back leaves it first); the next learning step's gold ring drawn over its bottom edge, quicker, a stronger glow; Word Steps lights only the word being recited while Listen plays; the Teacher's end screen fits short phones (the square gift box kept); dates drawn as an amber bunch, more fruit kinds sooner; the throw badges a size smaller; My Tree in three layers (smooth at full size). v2.9.5: each review game's hearts left on its star line on the sūrah page (no "careful, 3 hearts!" line; `gameHearts`/`heartsFor`); no Start buttons on the steps: the next learning step glows softly (`.qstep.glow`), review games never; at night most buddies sleep, one or two stay up (`nightOwls`, a new pair each ten minutes); the map's animals run off facing the way they go (`runAway` turns them, pauses their stroll); in Stepping Stones the heart goes once the frog has fallen in (`oopsAt`, one misstep at a time); the garden by night darker and bluer (`nightTint`: ground, bushes, mound, tufts); no leaves before the first āyah (just the mound); the riddle's gold outline itself breathes in and out. v2.9.4: the sun and moon never under the note, the sky right up under the status bar, the riddle's clue on the map opens and closes like a card (a bigger ✕) and, like the journal's, glows breathing slowly; hearts lost in a review game stay lost until it's finished (in memory, `heartsLeft`, refilled by finishing or closing the app); a new āyah in Look & Repeat and Word Steps slides in however it came (`lastAyah` in `render`); puzzle pieces tinted from their pictures as the phone draws them (`emojiTint`); a thing's blocks in its tile's corner still (`blockIcons`: two side by side, the apple under the acorn, ✨ for everything); the world's drifting animals only on the sūrah's page, not inside a step or Read; the speed labels under the slider's stops (`--n`); the frog's misstep (worried, falls in halfway through a hop, smiling again on its stone; `placeTap` measures where it sits). v2.9.3: the note no longer under the bar on notched phones, one flower name at a time, buddies do a move when tapped (closed eyes and 💤 fading for sleepers), fallen fruit lies on the ground for a squirrel or rabbit and grows back, a smooth sway (gusts on their own layer), the moon's glow fades, README pictures of My Tree, the journal and a riddle. v2.9.2: My Tree fills the screen with a whole world (sky, far mountains, hills and a river), grows naturally from a seedling (leaves on twigs, light and dark, sized by age; wood green to brown; bushes and fruit growing with it), more buddies coming and going, flowers show their sūrah, no buddy messages, smooth walk back after eating; the start screen's trail one smooth path with a plain Summit sign. v2.9.1: seven riddles a day from all over the map (opened from the journal, a minute apart, no tries), My Tree (one tree for the whole journey, the buddies around it, fruit to feed them, stickers to hang) replacing the plants at the stops and the buddy care on the map, the Teacher stays near the explorer's world, the 🌰/🍎 throw icon alternates, shorter "your things fell" messages. v2.9.0 (never reached anyone): special days (garlands, greetings, stickers), campfires low or out on mistakes, 30 s per answer, speeds 0.5–1.5×. v2.8.4: the Teacher's test 3–7 questions by length, 15 s per answer, his round stops for the day (in a card), the Summit crown only with every sūrah memorized (early ones taken back), journal pictures only from begun checkpoints (early ones dropped), the campfire burning up to roaring on done pages and after his test, no star shown on a revision, family links carry the version (newer: update first), speeds 0.5–2× with 1.25×, Word Steps lights each word as recited, every design at once with every sūrah memorized, "N of M things won", more pants/watches (glowing ones)/glasses/capes/sticks/shields/hijabs/kufis and 16 new stickers. v2.8.3: the sūrahs list rings each number gold/green, Stars without campfires and with whole meanings. v2.8.2: the roaring campfire redrawn (the strong flame, bigger, with two tips). v2.8.1: the Stranger keeps bridges from World 4 up (never on the map), once per world memorized from the start; the farewell at the end; streaks right on clock-change days. v2.8.0: the Stranger returns (once per world memorized, the Teacher at your side, nothing lost; the last time with the whole Juz), six campfire steps, hearts 4 and 5 from worlds 5 and 6, the frog lands on the next set, patterned gifts no longer freeze their card, saved names `teacher`/`stranger`. v2.7.23: journal pictures only in Look & Repeat. v2.7.22: 50 pattern versions of everyday things, surprises paced to last until every star. v2.7.21: Teacher visits regardless (more for cold fires), winning back = the gift, frog bank/slip, apples and ice, aviator shades redrawn, stickers still to win as tiles. v2.7.20: the streak button reads "🏃 4 days". v2.7.19: the install banner under the top buttons, called Install. v2.7.18: install banner. v2.7.17: Home zooms back out, ✏️ Change your explorer, 🏃 streak, the update note closes on a tap outside. v2.7.16: making an explorer laid out like My look, every color for everyone, tap outside closes any pop-up (out of hearts: Next time), swipes work by touch on phones. v2.7.15: the explorer's name as the title of My Explorer / My Achievements. v2.7.14: swipe and Back in How to play, swipe in Word Steps, map bubbles kept on screen. v2.7.13: campfires over three weeks, low ones breathe, the Teacher visits cold fires, relit fires flare, campfires in the sūrahs list. v2.7.12: How to play = the Teacher's guide cards; every journal thing always on the map. v2.7.11: the welcome covers the four steps, dressing up, campfires and the journal. v2.7.10: install steps brought up to date (iOS 26 Safari: ⋯ → Share → Add to Home Screen, Open as Web App on; Android Chrome: ⋮ → Add to home screen / Install app → Install) in the README and the fullscreen tip. v2.7.9: lost things in a small heap close to their sūrah. v2.7.8: lost things never overlap. v2.7.7: the test's header ("Test · sūrah", dots under it, level with Listen). v2.7.6: tap a campfire for its status; Listen top right in the test. v2.7.5: Listen in the Teacher's test (question only), misses dim the campfire, the campfire on the sūrah page, swipe in Look & Repeat, lost things kept on screen. v2.7.4: speed and loop in chain time. v2.7.3: Listen plays the lit chain āyah / the next puzzle piece; the explorer switcher matches the Explorers page. v2.7.2: "Your Teacher", tap to add to the journal, the journal as a book (swipe pages), its button under the worlds button, pastel comfy colors and shoe colors, switch explorer by the name, journal finds in Achievements. v2.7.1: family links carry every field (extras block); backups verified field by field. v2.7.0: campfires, the journal hunt, streaks, the Wise Elder's welcome and walking stick, Begin the quest, things on the map react (the boat sails off), the Elder's timer after 3 memorized sūrahs. v2.6.14: the Wise Elder roams the map (tap for a test, one gift a day), rematches wait for his timer, Auto theme by sunrise/sunset, still stickers, a new bee, the Version card updates in place. Full detail: `git log` and `changelog.json`.
