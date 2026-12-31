/*
 * Little Hafiz Quest: game logic (v2)
 * ===================================
 * A picture adventure that helps a young child memorize Juz ‘Amma (sūrahs 78–114)
 * with a grown-up who reads the Arabic. Plain browser JavaScript: no frameworks, no build step,
 * no network requests except the game's own files.
 *
 * How it is organized
 *   - Content comes from js/data.js (window.LHQ_DATA), art from js/art.js (window.LHQ_ART),
 *     the quest map from js/map.js (window.LHQ_MAP).
 *   - State `st` holds the current screen; V[st.view]() returns that screen's HTML; render() draws it.
 *   - All taps go through one delegated click handler that reads data-act="..." attributes.
 *   - Explorers (one per child) each keep their own stars, collection, outfit and lost items.
 *     Everything is saved on the device only (browser storage, with a cookie copy when it fits).
 *   - Recitation: one MP3 per sūrah per reciter in audio/<reciter>/, with āyah and word timings in
 *     audio/<reciter>/timings.json. The player seeks to an āyah (or a single word) and stops at its end.
 *   - Offline: sw.js caches the app; recitations are cached when played or saved from settings.
 *
 * The quest
 *   - Splash → Begin → the map (An-Nās at the bottom, An-Naba’ on the mountain top).
 *   - Inside a sūrah: the quest (1 Look & Repeat, 2 Word Steps), then the review games (Stepping Stones
 *     from the pictures, and a jigsaw Picture Puzzle). A long sūrah's whole-sūrah step has Stepping Stones
 *     and the Big Puzzle. The 📖 Read button opens the whole sūrah as a muṣḥaf page.
 *   - A sūrah is "memorized" when its Stepping Stones is done (the whole sūrah, for long ones).
 *     Gifts: a sūrah's first star gives its treasure, and every level finished for the first time
 *     brings a gift (see finish and giveLevelGift).
 *   - Review games (Stepping Stones, Picture Puzzle) use 3 hearts once a part has been
 *     learned. Losing all 3 drops the newest item at that sūrah; finishing a game there brings it back.
 *     Grown-ups can switch hearts off.
 *
 * Safety notes
 *   - HTML is built from the bundled data and art and from numbers/whitelisted values. The only free
 *     text is an explorer's name, which always goes through esc().
 *     Stored data is validated before use (cleanStore, cleanProfile).
 *   - No eval, no inline event handlers, no third-party scripts (see the CSP in index.html).
 */
(function () {
  'use strict';

  const VERSION = '2.18.7';
  const DATA = window.LHQ_DATA;
  if (!DATA || !Array.isArray(DATA.surahs)) throw new Error('Little Hafiz Quest: js/data.js did not load.');
  const ART = window.LHQ_ART;
  const MAP = window.LHQ_MAP;
  const SND = window.LHQ_SOUNDS;
  if (!ART || !MAP || !SND) throw new Error('Little Hafiz Quest: js/art.js, js/map.js or js/sounds.js did not load.');
  const S = DATA.surahs; // learning order: An-Nās (114) → An-Naba’ (78), then the Hidden Garden's stops (201–206)
  const J = S.filter((s) => !s.garden); // (v2.12.0) Juz ʿAmma: its stars, %, worlds, prizes and summit are its own
  const GS = S.filter((s) => s.garden); // the Hidden Garden (World 8): Al-Fātiḥah, Āyat al-Kursī, the end of Al-Baqarah, Al-Kahf 1–10, Al-Mulk, Al-Wāqiʿah
  const BYN = Object.create(null); // sūrah number -> sūrah (no inherited keys)
  S.forEach((s, i) => {
    s.idx = i;
    BYN[s.n] = s;
    s.P = s.parts.map(([a, b]) => ({ from: a - 1, to: b - 1 }));
  });
  const BISM = DATA.bismillah;
  const WORLDS = [
    { name: 'First Steps', from: 114, to: 109 },
    { name: 'Little Treasures', from: 108, to: 103 },
    { name: 'Shining Sands', from: 102, to: 97 },
    { name: 'Sun & Moon', from: 96, to: 91 },
    { name: 'Starry Path', from: 90, to: 86 },
    { name: 'Sky Kingdom', from: 85, to: 82 },
    { name: 'The Great Climb', from: 81, to: 78 },
  ];
  const GARDEN_W = 7; // the Hidden Garden's world number (from 0): it isn't in WORLDS, which are Juz ʿAmma's seven
  const GARDEN_NAME = 'The Hidden Garden';
  const worldOf = (s) => (s.garden ? GARDEN_W : WORLDS.findIndex((w) => s.n <= w.from && s.n >= w.to));
  const worldName = (wi) => (wi === GARDEN_W ? GARDEN_NAME : WORLDS[wi].name);
  // how a stop is numbered for people: its sūrah number, or (a Garden stop from inside a sūrah) sūrah:āyāt
  const snum = (s) => (s.asma ? '99' : s.garden ? (s.from ? s.sura + ':' + s.from + (s.ayat.length > 1 ? '–' + (s.from + s.ayat.length - 1) : '') : String(s.sura)) : String(s.n));
  const ayNo = (s, k) => (s.from || 1) + k; // an āyah's own number (k counts from 0 in the stop)
  const AY = (s) => (s && s.asma ? 'line' : 'āyah'), // (v2.12.2: the 99 Names come in lines, not āyāt)
    AYS = (s) => (s && s.asma ? 'lines' : 'āyāt');
  const whole = (s) => (s.garden && (s.from || s.sura === 18 || s.asma) ? 'all of it' : 'whole sūrah'); // a Garden passage is not a whole sūrah
  const WORLD_ICON = ['meadow-flower-pink', 'forest-pine', 'sands-palm', 'canyon-cactus', 'starry-moon', 'sky-balloon', 'peak-summit']; // props shown on the world rail
  const WCOL = ['#e74c3c', '#f39c12', '#d4a20b', '#27ae60', '#16a085', '#2e86de', '#8e44ad', '#e84393'];

  /* items and stickers come from the art library */
  const ITEMS = ART.ITEMS;
  const ITEM = Object.create(null);
  ITEMS.forEach((it) => (ITEM[it.id] = it));
  const SURAH_ITEM = Object.create(null); // sūrah number -> the item it gives (first star)
  const CROWN_N = 78; // An-Naba': its treasure, the Summit crown, comes once every sūrah is memorized
  const GOLD_ITEM = Object.create(null); // sūrah number -> its golden edition (every star)
  ITEMS.forEach((it) => {
    if (it.from) (it.gold ? GOLD_ITEM : SURAH_ITEM)[it.from] = it;
    else if (typeof it.garden === 'number') (it.gold ? GOLD_ITEM : SURAH_ITEM)[GS[it.garden - 1].n] = it; // (a Garden stop's treasure: when memorized)
  });
  const starter = (it) => !it.from && !it.feat && !it.track && !it.drop && !it.wgold && !it.quest && !it.garden; // the comfy clothes everyone starts with
  const DROPS = ITEMS.filter((it) => it.drop); // everyday accessories that come as surprise gifts (art.js)
  const wornByDefault = (it) => starter(it) && ART.DEFAULTS[it.slot] === it.id; // the everyday glasses are owned, not worn
  const TRACK = ITEMS.filter((it) => it.track).sort((a, b) => a.track - b.track); // a prize every few stars
  const FEAT_ITEM = Object.create(null); // 'once' | 'three' | 'all' -> the summit reward
  ITEMS.forEach((it) => {
    if (it.feat) FEAT_ITEM[it.feat] = it;
  });
  const STICKER = Object.create(null);
  ART.STICKERS.forEach((x) => (STICKER[x.id] = x));
  // the surprise stickers (the first 40); the rest are bonus ones, one for a game finished the first time that
  // brought nothing else (v2.11.0: the map's things, and every sticker's gold and shimmer editions)
  const REG_STK = ART.STICKERS.filter((x) => !x.fill);
  ART.BADGES.forEach((x) => (STICKER[x.id] = x)); // star badges: one for every 100 stars, never given at random
  ART.SEASONS.forEach((x) => (STICKER[x.id] = x)); // special days' stickers (v2.9.0): given on the day, never at random
  const SLOTS = ['hat', 'hijab', 'glasses', 'top', 'pants', 'shoes', 'cape', 'bag', 'stick', 'shield', 'watch', 'pet', 'neck', 'hands']; // (v2.16.18: scarves, gloves)
  const SLOT_INFO = {
    hat: ['🧢', 'Hats'],
    hijab: ['🧕', 'Hijabs'],
    glasses: ['👓', 'Glasses'],
    top: ['👕', 'Tops'],
    pants: ['👖', 'Pants'],
    shoes: ['👟', 'Shoes'],
    cape: ['🦸', 'Capes'],
    bag: ['🎒', 'Bags'],
    stick: ['🪵', 'Sticks'], // shown as STICK_IC (a walking stick) in My Explorer
    shield: ['🛡️', 'Shields'],
    watch: ['⌚', 'Watches'],
    pet: ['🐾', 'Buddies'],
    neck: ['🧣', 'Scarves'],
    hands: ['🧤', 'Gloves'],
  };
  // the Sticks category: a walking stick (the 🪵 emoji is a log)
  const STICK_IC =
    '<span class="wtab-svg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 21.5L17.5 4" stroke="#2b2340" stroke-width="5.4" stroke-linecap="round"/><path d="M6.5 21.5L17.5 4" stroke="#c98a4b" stroke-width="2.8" stroke-linecap="round"/><path d="M15.2 7.6Q19.6 4.4 22 6.6Q19 10.2 15.2 7.6Z" fill="#5fbf4a" stroke="#2b2340" stroke-width="1.3" stroke-linejoin="round"/></svg></span>';
  const TIER_LABEL = ['', 'A new treasure!', '✨ Shiny!', '🌟 Sparkly!', '👑 Legendary!'];

  function hexRgb(h) {
    h = h.replace('#', '');
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function rgba(h, a) {
    const c = hexRgb(h);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  function shade(h, f) {
    const c = hexRgb(h).map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
    return '#' + c.map((v) => (v < 16 ? '0' : '') + v.toString(16)).join('');
  }
  function mixHex(a, b, t) {
    const x = hexRgb(a),
      y = hexRgb(b);
    return '#' + x.map((v, j) => Math.round(v + (y[j] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  // how light a color is (0 black … 1 white), as the eye sees it
  function lumHex(h) {
    return hexRgb(h)
      .map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
      .reduce((t, v, j) => t + v * [0.2126, 0.7152, 0.0722][j], 0);
  }
  /* a sūrah's colors: --c and its tints, --cd a darker shade, --ct the color for text on a card (darker
     on light cards, lighter on dim ones, always readable), --con the text color on a --c background */
  function cv(h) {
    const ct = isNight() ? mixHex(h, '#ffffff', 0.45) : lumHex(h) > 0.3 ? shade(h, 0.55) : shade(h, 0.76);
    return (
      '--c:' + h + ';--c14:' + rgba(h, 0.14) + ';--c18:' + rgba(h, 0.18) + ';--c30:' + rgba(h, 0.3) + ';--c35:' + rgba(h, 0.35) + ';--cd:' + shade(h, 0.76) +
      ';--ct:' + ct + ';--con:' + (1.05 / (lumHex(h) + 0.05) >= (lumHex(h) + 0.05) / 0.073 ? '#ffffff' : '#2b2340') // whichever stands out more
    );
  }
  function wv(h) {
    return (
      '--wc:' + h + ';--wc10:' + rgba(h, 0.1) + ';--wc12:' + rgba(h, 0.12) + ';--wc22:' + rgba(h, 0.22) + ';--wc45:' + rgba(h, 0.45) + ';--wcd:' + shade(h, 0.9) + ';--wcdd:' + shade(h, 0.62)
    );
  }
  const esc = (t) =>
    String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /* a real cog for the Grown-up Corner (8 teeth) */
  function gearPath() {
    let d = '';
    const R = 10.2,
      r = 7.6,
      n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        w = 0.21;
      const pts = [
        [r, a - 0.39 + w * 0.2],
        [R, a - w],
        [R, a + w],
        [r, a + 0.39 - w * 0.2],
      ];
      pts.forEach(([rad, ang], j) => {
        d += (i === 0 && j === 0 ? 'M' : 'L') + (12 + rad * Math.cos(ang)).toFixed(2) + ' ' + (12 + rad * Math.sin(ang)).toFixed(2);
      });
    }
    return d + 'Z';
  }
  const ICON = {
    back: '<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    moon: '<svg class="i" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="#ffc83d" stroke="#e0a100"/></svg>',
    gear: `<svg class="i gear" viewBox="0 0 24 24"><path d="${gearPath()}" fill="#9aa5c4" stroke="#5d6788" stroke-width="1.6"/><circle cx="12" cy="12" r="3.1" fill="#fff" stroke="#5d6788" stroke-width="1.6"/></svg>`,
    home: '<svg class="i" viewBox="0 0 24 24"><path d="M4 11.5L12 5l8 6.5"/><path d="M6.5 10v8.5h11V10"/><path d="M10.2 18.5v-4.6h3.6v4.6"/></svg>',
    bag: '<svg class="i" viewBox="0 0 24 24"><path d="M6 9.5c0-3 2.5-5 6-5s6 2 6 5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 18.5z" fill="#ffb347" stroke="#c46a00"/><path d="M9 20v-5h6v5" stroke="#c46a00"/><path d="M9.5 4.9C9.5 3.6 10.6 2.8 12 2.8s2.5.8 2.5 2.1" stroke="#c46a00"/></svg>',
    play: '<svg class="i" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
    fsIn: '<svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>',
    fsOut: '<svg class="i" viewBox="0 0 24 24"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>',
  };

  /* ================= saving: explorers + settings ================= */
  const STORE_KEY = 'lhq2';
  // per part: activities done, plus la / wa = which āyāt (bit k = k-th āyah of the part) were said in Look & Repeat / Word Steps
  const blank = () => ({ learn: 0, path: 0, order: 0, next: 0, words: 0, la: 0, wa: 0 });
  const DEFAULT_PREFS = {
    theme: 'auto',
    meaning: true,
    translit: false,
    listenBox: true, // (v2.18.2) Listen mode's cover: the sūrah's colour behind its picture (off: just the picture)
    sfx: true,
    audio: true,
    chain: 3, // Look & Repeat: chain after every 3 new āyāt (or every 1, 4, 5)
    chainSet: false, // chosen by a grown-up (v2.5.7: until then, the default of 3)
    teacher: true, // your Teacher's test on the map (saved as 'elder' v2.6.11–v2.7.23, as 'stranger' before that)
    stranger: true, // the Stranger, once at the end of each world fully memorized (v2.8.0)
    speed: 1, // recitation speed (v2.5.2; replaces "slower" and "repeat each āyah": the loop button repeats)
    reciter: 'alafasy',
    hearts: true,
    fullscreen: false,
    tajweed: false, // (v2.13.0) tajwīd colours on the Arabic
    pzrtl: false, // Picture Puzzle from right to left
    wordmean: false, // the meaning of each word (Word Steps, the muṣḥaf)
    asleep: [], // (v2.14.9) the explorers asleep in bed in My House (on this phone; reopening the game finds them there)
    sleptAt: {}, // (v2.17.18) when each went to bed: after the next sunrise they're up
    car: { list: 'mem', repeat: 'all', shuffle: false, pics: true }, // (v2.18.0) Listen mode: the playlist, repeat (all, one, off), shuffle, pictures per āyah
    house: {}, // (v2.17.5) each explorer's house as they left it (on this phone): { l: lights by room, c: blinds shut, p: projector }
  };
  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5]; // (v2.8.4: 1.25× in, 0.25× out, too slow; v2.9.0: 2× out)
  const CHAINS = [1, 3, 4, 5]; // Look & Repeat: chain the āyāt after every new one, or every 3, 4 or 5
  const MAX_EXPLORERS = 10;
  let store = null;
  let prefs = Object.assign({}, DEFAULT_PREFS);

  // starter shirt and pants colors that the other explorers aren't wearing yet
  function starterColors(others) {
    const all = [];
    // (new explorers get one of the classic colors; the pastel ones are there to pick)
    ART.TEES.forEach((_, tee) => ART.LEGS.forEach((__, legs) => !ART.PASTEL.tee.includes(tee) && !ART.PASTEL.legs.includes(legs) && all.push({ tee, legs })));
    const used = (c, k) => others.some((p) => p.look[k] === c[k]);
    // a new shirt and new pants if there are any left, else at least a new pair
    const best = all.filter((c) => !used(c, 'tee') && !used(c, 'legs'));
    const fresh = all.filter((c) => !others.some((p) => p.look.tee === c.tee && p.look.legs === c.legs));
    const pool = best.length ? best : fresh.length ? fresh : all;
    return pool[(Math.random() * pool.length) | 0];
  }
  // (v2.18.0) Listen mode's playlists: three places, each a name, its sūrahs (Juz ʿAmma) and when it was saved
  const CAR_EMPTY = () => [0, 1, 2].map(() => ({ name: '', s: [], t: 0 }));
  function carSlot(c) {
    if (!c || typeof c !== 'object') return null;
    const s = Array.isArray(c.s) ? [...new Set(c.s.filter((n) => Number.isInteger(n) && ((n >= 78 && n <= 114) || (n >= 201 && n <= 206))))] : []; // (v2.18.2: the Hidden Garden's stops too)
    return { name: typeof c.name === 'string' ? c.name.slice(0, 20) : '', s, t: typeof c.t === 'number' && isFinite(c.t) && c.t > 0 ? Math.round(c.t) : 0 };
  }
  function newProfile(name) {
    return {
      id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
      name: name || '',
      look: { skin: 1, hair: 'short', hairColor: 0, hijabColor: 0, kid: '', tee: 0, legs: 0, feet: 0 },
      outfit: {},
      prog: {},
      items: [],
      stickers: [],
      pending: [],
      lost: [],
      got: [], // everything won, oldest first: 'i:<item id>' or 's:<sticker id>'
      badge: '', // the sticker stuck on the explorer's shirt
      medal: '', // (v2.11.0) the star badge pinned on the other side of the shirt (one at a time)
      wdone: [], // worlds already celebrated (a star in every sūrah)
      fresh: [], // wins not seen yet in My Explorer (a "new" dot): same keys as got
      stash: null, // the outfit put aside by the "comfy clothes" button, to swap back
      cpg: [], // checkpoints whose small gift was given ('<sūrah>:<part>')
      feats: [], // summit milestones reached: 'once', 'three', 'all'
      fix: [], // sūrahs where all the hearts ran out in a review game (a broken heart on the map until fixed)
      daily: '',
      teacherGift: '', // the day a test the explorer asked the Wise Elder for last brought a gift (one a day)
      greeted: false, // the Wise Elder has welcomed them and given them their walking stick
      fire: {}, // campfires: sūrah number -> [last revised (ms), different days practised, at most 7]
      found: [], // the journal: things found ('p:<map thing>' or 'e:<emoji>')
      jdone: [], // journal pages (worlds) completed (a gift each)
      streak: ['', 0], // [the last day with a minute of learning, days in a row]
      best: 0, // the longest streak
      dayT: ['', 0], // [today, seconds learned today] (a day counts after a minute)
      strangers: [], // worlds where the Stranger has come (0-6), and 7: the last time, with the whole Juz memorized
      riddle: ['', 0, 0, 0, 0, 0], // the Teacher's riddles: [day, stamps, done that day, the next opens at (ms), the day's gift given, picture riddles found] (v2.9.1; v2.14.0: the last)
      griddle: ['', 0, 0, 0, 0], // (v2.12.0) the Hidden Garden's own riddles, the same way
      gat: 0, // (v2.12.0) where the explorer stands in the Hidden Garden (its stop, from 0)
      buddy: ['', 0, 0], // the buddies at my tree: [day, fed that day, feeds in all] (v2.9.1)
      carLists: CAR_EMPTY(), // (v2.18.0) Listen mode's own playlists, three places: {name, s: sūrah numbers in order, t: when saved} (synced: the newer wins each place)
      wind: ['', ''], // (v2.16.0) the windmill: [the day it last blew the map's signs off by itself (once a week), the day its sticker was won (one a day)]
      grow: [0, '', []], // my tree: [growth from practice, day, sūrahs practised that day (a sūrah grows it once a day)]
      at: 0,
      made: false,
      time: 0, // seconds spent learning (for grown-ups)
      stime: {}, // the same, per sūrah
      touched: 0, // when this explorer was last used (ms): the newer phone's look and outfit win in a sync
    };
  }
  const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
  /* Copy only known fields with valid values (never trust storage blindly). */
  function cleanProg(o) {
    const out = {};
    if (!o || typeof o !== 'object') return out;
    for (const n in o) {
      const s = BYN[n],
        v = o[n];
      if (!s || !v || typeof v !== 'object' || !Array.isArray(v.parts)) continue;
      out[s.n] = {
        parts: s.P.map((_, p) => {
          const x = v.parts[p] || {};
          return {
            learn: x.learn ? 1 : 0,
            words: x.words ? 1 : 0,
            order: x.order ? 1 : 0,
            next: x.next ? 1 : 0,
            path: int(x.path, 0, 3, 0),
            la: int(x.la, 0, 1023, 0),
            wa: int(x.wa, 0, 1023, 0),
          };
        }),
        all: int(v.all, 0, 3, 0),
        big: v.big ? 1 : 0, // the whole-sūrah Big Puzzle (no star; a gift the first time)
      };
    }
    return out;
  }
  // v2.2's Rainbow wings became the Hafiz crown in v2.3
  const RENAMED = { 'rainbow-wings': 'hafiz-crown', 'star-wand': 'bubble-wand', 'disco-shield': 'tile-shield' }; // (v2.17.19: a star wand and a disco shield gave way to a bubble wand and a star-pattern shield)
  function renameOld(o) {
    const ren = (id) => RENAMED[id] || id;
    const key = (k) => (typeof k === 'string' && k[0] === 'i' ? 'i:' + ren(k.slice(2)) : k);
    ['items'].forEach((f) => Array.isArray(o[f]) && (o[f] = o[f].map(ren)));
    ['got', 'fresh'].forEach((f) => Array.isArray(o[f]) && (o[f] = o[f].map(key)));
    if (Array.isArray(o.pending)) o.pending = o.pending.map((g) => (g && RENAMED[g.id] ? Object.assign({}, g, { id: RENAMED[g.id] }) : g));
    if (o.outfit && o.outfit.bag === 'rainbow-wings') {
      o.outfit = Object.assign({}, o.outfit);
      delete o.outfit.bag;
    }
    // (v2.17.19) worn or put aside: the new one in its place (same slot)
    [o.outfit, o.stash && o.stash.outfit].forEach((ou) => ou && typeof ou === 'object' && Object.keys(ou).forEach((k) => RENAMED[ou[k]] && (ou[k] = RENAMED[ou[k]])));
  }
  function cleanProfile(o) {
    if (!o || typeof o !== 'object') return null;
    renameOld(o);
    const p = newProfile();
    if (typeof o.id === 'string' && /^[a-z0-9]{2,24}$/.test(o.id)) p.id = o.id;
    if (typeof o.name === 'string') p.name = o.name.slice(0, 16);
    const L = o.look || {};
    p.look = {
      skin: int(L.skin, 0, ART.LOOKS.skin.length - 1, 1),
      hair: ART.LOOKS.hair.includes(L.hair) ? L.hair : 'short',
      hairColor: int(L.hairColor, 0, ART.LOOKS.hairColor.length - 1, 0),
      hijabColor: int(L.hijabColor, 0, ART.LOOKS.hijabColor.length - 1, 0),
      kid: ART.LOOKS.kid.includes(L.kid) ? L.kid : '', // '' = not chosen yet (a girl's hair style counts as girl)
      tee: int(L.tee, 0, ART.TEES.length - 1, 0), // starter shirt and pants colors (v2.5.3)
      legs: int(L.legs, 0, ART.LEGS.length - 1, 0),
      feet: int(L.feet, 0, ART.FEET.length - 1, 0), // and shoes (v2.7.2)
    };
    if (p.look.kid && !ART.LOOKS.hairFor[p.look.kid].includes(p.look.hair)) p.look.hair = ART.LOOKS.hairFor[p.look.kid][0]; // boys and girls have their own styles
    p.prog = cleanProg(o.prog);
    const uniq = (a) => [...new Set(a)];
    p.items = uniq((Array.isArray(o.items) ? o.items : []).filter((id) => ITEM[id] && !starter(ITEM[id])));
    // the Summit crown came with An-Naba's first star before v2.8.4: it waits for the whole Juz memorized now
    const early = (id) => ITEM[id] && ITEM[id].from === CROWN_N && !allMemorized(p);
    p.items = p.items.filter((id) => !early(id));
    p.stickers = uniq((Array.isArray(o.stickers) ? o.stickers : []).filter((id) => STICKER[id]));
    p.pending = (Array.isArray(o.pending) ? o.pending : [])
      .filter((g) => g && ((g.k === 'i' && ITEM[g.id] && !p.items.includes(g.id) && !early(g.id)) || (g.k === 's' && STICKER[g.id])))
      .map((g) => (g.m ? { k: g.k, id: g.id, m: 1 } : { k: g.k, id: g.id }))
      .slice(0, 60);
    p.lost = (Array.isArray(o.lost) ? o.lost : [])
      .filter((x) => x && ITEM[x.id] && BYN[x.n] && p.items.includes(x.id))
      .map((x) => ({ id: x.id, n: x.n }));
    const lostIds = p.lost.map((x) => x.id);
    const out = {};
    if (o.outfit && typeof o.outfit === 'object')
      SLOTS.forEach((sl) => {
        const id = o.outfit[sl];
        if (ITEM[id] && ITEM[id].slot === sl && (p.items.includes(id) || starter(ITEM[id])) && !lostIds.includes(id)) out[sl] = id;
      });
    p.outfit = out;
    const owned = [...p.items.map((id) => 'i:' + id), ...p.stickers.map((id) => 's:' + id)];
    const got = uniq((Array.isArray(o.got) ? o.got : []).filter((k) => owned.includes(k)));
    p.got = [...owned.filter((k) => !got.includes(k)), ...got]; // older saves: what they already had comes first
    if (typeof o.badge === 'string' && p.stickers.includes(o.badge)) p.badge = o.badge;
    // (v2.11.0) star badges have their own place: one worn as the sticker before moves there
    const isMedal = (id) => typeof id === 'string' && p.stickers.includes(id) && !!(STICKER[id] && STICKER[id].badge);
    if (isMedal(o.medal)) p.medal = o.medal;
    if (isMedal(p.badge)) {
      if (!p.medal) p.medal = p.badge;
      p.badge = '';
    }
    p.fresh = uniq((Array.isArray(o.fresh) ? o.fresh : []).filter((k) => owned.includes(k)));
    const st0 = o.stash && typeof o.stash === 'object' ? o.stash : null;
    if (st0) {
      p.stash = { outfit: {}, badge: typeof st0.badge === 'string' && p.stickers.includes(st0.badge) && !isMedal(st0.badge) ? st0.badge : '', medal: isMedal(st0.medal) ? st0.medal : isMedal(st0.badge) ? st0.badge : '' };
      SLOTS.forEach((sl) => {
        const id = st0.outfit && st0.outfit[sl];
        if (ITEM[id] && ITEM[id].slot === sl && p.items.includes(id)) p.stash.outfit[sl] = id;
      });
    }
    p.cpg = uniq((Array.isArray(o.cpg) ? o.cpg : []).filter((k) => typeof k === 'string' && /^\d{2,3}:\d{1,2}$/.test(k))).slice(0, 260); // (Al-Wāqiʿah has 12 checkpoints)
    p.feats = uniq((Array.isArray(o.feats) ? o.feats : []).filter((k) => FEAT_ITEM[k]));
    p.fix = uniq((Array.isArray(o.fix) ? o.fix : []).filter((n) => BYN[n]));
    // the Wise Elder: where he took things, whether he comes back, stickers he holds (saved as strangerAt before v2.6.11)
    // sūrahs where he took things (he comes back for a rematch once they're won back), and those ready now
    const nums = (v) => uniq((Array.isArray(v) ? v : BYN[v] ? [v] : []).map(Number).filter((n) => BYN[n]));
    p.rematch = nums(o.rematch);
    p.rematchReady = Array.isArray(o.rematchReady) ? nums(o.rematchReady) : o.rematchReady === true ? p.rematch.slice() : [];
    p.lostSt = (Array.isArray(o.lostSt) ? o.lostSt : []).filter((x) => x && STICKER[x.id] && BYN[x.n]).map((x) => ({ id: x.id, n: x.n }));
    const at0 = o.teacherAt != null ? o.teacherAt : o.elderAt != null ? o.elderAt : o.strangerAt; // (its older names)
    p.teacherAt = typeof at0 === 'number' && isFinite(at0) ? at0 : 0;
    const g0 = typeof o.teacherGift === 'string' ? o.teacherGift : o.elderGift;
    if (typeof g0 === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g0)) p.teacherGift = g0;
    p.wdone = Array.isArray(o.wdone)
      ? uniq(o.wdone.filter((w) => Number.isInteger(w) && w >= 0 && w <= GARDEN_W))
      : WORLDS.map((_, wi) => wi).filter((wi) => worldDone(wi, p)); // no party for worlds finished before v2.1
    if (typeof o.daily === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.daily)) p.daily = o.daily;
    p.at = int(o.at, 0, J.length - 1, 0); // (on Juz ʿAmma's path; the Garden has its own, gat)
    p.gat = int(o.gat, 0, GS.length - 1, 0);
    p.made = !!o.made;
    const secs = (v) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(Math.round(v), 1e8) : 0);
    p.time = secs(o.time);
    p.touched = typeof o.touched === 'number' && isFinite(o.touched) && o.touched > 0 ? Math.round(o.touched) : 0;
    if (o.stime && typeof o.stime === 'object') for (const n in o.stime) if (BYN[n] && secs(o.stime[n])) p.stime[BYN[n].n] = secs(o.stime[n]);
    if (p.feats.includes('once')) giveStaff(p); // explorers who reached the summit before v2.6.12
    p.greeted = !!o.greeted;
    // the Stranger's visits (worlds already memorized before v2.7.24 count as visited: no catching up)
    p.strangers = Array.isArray(o.strangers) ? uniq(o.strangers.filter((w) => Number.isInteger(w) && w >= 0 && w <= 7)) : strangerDue(p).concat(allMemorized(p) ? [7] : []);
    // campfires: every memorized sūrah has one (lit a week's worth for sūrahs memorized before v2.7.0)
    const f0 = o.fire && typeof o.fire === 'object' ? o.fire : {};
    p.fire = {};
    S.forEach((s) => {
      if (!surahDone(s, p)) return;
      const f = f0[s.n];
      p.fire[s.n] = Array.isArray(f) && isFinite(f[0]) && f[0] > 0 ? [Math.min(+f[0], Date.now()), int(f[1], 0, 7, 0)] : [Date.now(), 2];
    });
    // (pictures from checkpoints with no step finished came in before v2.8.4: they go)
    p.found = uniq((Array.isArray(o.found) ? o.found : []).filter((k) => JKEYS.has(k) && (k[0] !== 'e' || jEarnable(k, p))));
    p.jdone = uniq((Array.isArray(o.jdone) ? o.jdone : []).filter((w) => Number.isInteger(w) && w >= 0 && w <= GARDEN_W));
    const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
    if (Array.isArray(o.streak)) p.streak = [day(o.streak[0]), int(o.streak[1], 0, 1e5, 0)];
    p.best = Math.max(p.streak[1], int(o.best, 0, 1e5, 0));
    if (Array.isArray(o.dayT) && day(o.dayT[0])) p.dayT = [o.dayT[0], Math.min(86400, Math.max(0, +o.dayT[1] || 0))];
    if (Array.isArray(o.riddle)) p.riddle = [day(o.riddle[0]), int(o.riddle[1], 0, 1e5, 0), int(o.riddle[2], 0, 1e5, 0), typeof o.riddle[3] === 'number' && o.riddle[3] > 0 && isFinite(o.riddle[3]) ? Math.round(o.riddle[3]) : 0, o.riddle[4] ? 1 : 0, Math.min(int(o.riddle[5], 0, 1e5, 0), int(o.riddle[1], 0, 1e5, 0))]; // (v2.14.0: no cap a day; the picture riddles found, never more than all found)
    if (Array.isArray(o.griddle)) p.griddle = [day(o.griddle[0]), int(o.griddle[1], 0, 1e5, 0), int(o.griddle[2], 0, 1e5, 0), typeof o.griddle[3] === 'number' && o.griddle[3] > 0 && isFinite(o.griddle[3]) ? Math.round(o.griddle[3]) : 0, o.griddle[4] ? 1 : 0];
    if (Array.isArray(o.buddy)) p.buddy = [day(o.buddy[0]), int(o.buddy[1], 0, 99, 0), int(o.buddy[2], 0, 1e6, 0)];
    if (Array.isArray(o.wind)) p.wind = [day(o.wind[0]), day(o.wind[1])];
    if (Array.isArray(o.carLists)) p.carLists = CAR_EMPTY().map((e, j) => carSlot(o.carLists[j]) || e); // (v2.18.0)
    if (Array.isArray(o.grow)) p.grow = [int(o.grow[0], 0, 1e6, 0), day(o.grow[1]), day(o.grow[1]) ? nums(o.grow[2]).sort((x, y) => x - y) : []];
    return p;
  }
  function cleanPrefs(o) {
    const out = Object.assign({}, DEFAULT_PREFS);
    if (!o || typeof o !== 'object') return out;
    ['meaning', 'translit', 'sfx', 'audio', 'hearts', 'fullscreen', 'pzrtl', 'wordmean', 'tajweed', 'listenBox'].forEach((k) => {
      if (typeof o[k] === 'boolean') out[k] = o[k];
    });
    // your Teacher and the Stranger, under the names of each age: 'teacher' (v2.8.0 on), 'elder' (v2.6.11–v2.7.23),
    // 'stranger' (before v2.6.11, when the Teacher was called the Stranger). A 'stranger' key is the new Stranger only
    // in a save from v2.8.0 on (one that also has 'teacher').
    const bool = (v) => typeof v === 'boolean';
    if (bool(o.teacher)) out.teacher = o.teacher;
    else if (bool(o.elder)) out.teacher = o.elder;
    else if (bool(o.stranger)) out.teacher = o.stranger;
    if ('teacher' in o && bool(o.stranger)) out.stranger = o.stranger;
    if (['auto', 'light', 'dim'].includes(o.theme)) out.theme = o.theme;
    if (SPEEDS.includes(o.speed)) out.speed = o.speed;
    else if (o.speed === 0.25) out.speed = 0.5; // the slowest now
    else if (o.speed === 2) out.speed = 1.5; // the fastest now
    if (o.chainSet === true && CHAINS.includes(o.chain)) Object.assign(out, { chain: o.chain, chainSet: true });
    else if (o.slow === true) out.speed = 0.75; // "slower recitation" (80%) before v2.5.2
    if (typeof o.reciter === 'string' && /^[a-z0-9-]{2,32}$/.test(o.reciter)) out.reciter = o.reciter;
    out.asleep = Array.isArray(o.asleep) ? o.asleep.filter((id) => typeof id === 'string' && id.length < 40).slice(0, MAX_EXPLORERS) : [];
    out.car = { list: ['mem', 'now', 'all', 'garden', 'custom'].includes(o.car && o.car.list) ? o.car.list : /^c[0-2]$/.test(o.car && o.car.list) ? 'custom' : 'mem', repeat: ['all', 'one', 'off'].includes(o.car && o.car.repeat) ? o.car.repeat : 'all', shuffle: !!(o.car && o.car.shuffle), pics: !(o.car && o.car.pics === false) };
    out.sleptAt = {};
    if (o.sleptAt && typeof o.sleptAt === 'object') out.asleep.forEach((id) => isFinite(o.sleptAt[id]) && (out.sleptAt[id] = +o.sleptAt[id]));
    out.house = {};
    if (o.house && typeof o.house === 'object')
      Object.keys(o.house)
        .filter((id) => id.length < 40)
        .slice(0, MAX_EXPLORERS)
        .forEach((id) => {
          const h = o.house[id] || {},
            v = {};
          if (Array.isArray(h.l) && h.l.length <= 40) v.l = h.l.map((x) => x !== false);
          if (Array.isArray(h.c)) v.c = h.c.filter((w) => typeof w === 'string' && /^[a-z0-9.]{1,12}$/.test(w) && w !== 'shower').slice(0, 40);
          if ([1, 2, 3].includes(h.p)) v.p = h.p;
          if (h.f === 1) v.f = 1;
          out.house[id] = v;
        });
    return out;
  }
  function cleanStore(o) {
    // there may be no explorers at all (a new device, or every one removed): Begin then makes one
    const raw = o && Array.isArray(o.profiles) ? o.profiles : [];
    const profiles = raw.map(cleanProfile).filter(Boolean).slice(0, MAX_EXPLORERS);
    // explorers from before v2.5.3 all wore the same comfy clothes: give each their own starter colors
    profiles.forEach((p, i) => {
      const was = raw.find((r) => r && r.id === p.id);
      if (i && was && was.look && was.look.tee == null) Object.assign(p.look, starterColors(profiles.slice(0, i)));
    });
    const cur = profiles.some((p) => p.id === o.cur) ? o.cur : profiles.length ? profiles[0].id : '';
    return { v: 2, cur, profiles, prefs: cleanPrefs(o && o.prefs) };
  }

  // Cookies are scoped to this app's folder (GitHub Pages serves many projects from one domain).
  const COOKIE_PATH = location.pathname.replace(/[^/]*$/, '').replace(/[^A-Za-z0-9/_.~%-]/g, '') || '/';
  const COOKIE_SECURE = location.protocol === 'https:' ? '; Secure' : '';
  function setCookie(k, v, maxAge) {
    try {
      document.cookie = `${k}=${v}; max-age=${maxAge == null ? 60 * 60 * 24 * 400 : maxAge}; path=${COOKIE_PATH}; SameSite=Lax${COOKIE_SECURE}`;
    } catch (e) {}
  }
  function getCookie(k) {
    try {
      const m = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)'));
      return m ? m[1] : null;
    } catch (e) {
      return null;
    }
  }
  function save(keepTouched) {
    store.prefs = prefs;
    const cur = store.profiles.find((p) => p.id === store.cur);
    if (cur && cur.made && !keepTouched) cur.touched = Date.now();
    const json = JSON.stringify(store);
    try {
      localStorage.setItem(STORE_KEY, json);
    } catch (e) {}
    const c = encodeURIComponent(json);
    if (c.length < 3900) setCookie(STORE_KEY, c);
    else setCookie(STORE_KEY, '', 0);
  }

  /* v1 progress (single string) — read once to move it into the first explorer */
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function decProgV1(str) {
    const out = {};
    if (!str) return out;
    if (str[0] === '{') {
      try {
        const o = JSON.parse(str);
        for (const n in o) {
          const s = BYN[n],
            v = o[n];
          if (!s || !v || typeof v !== 'object') continue;
          const r = { parts: s.P.map(blank), all: 0 };
          Object.assign(r.parts[0], {
            learn: v.learn ? 1 : 0,
            path: Math.min(3, Math.max(0, Number(v.path) | 0)),
            order: v.order ? 1 : 0,
            next: v.next ? 1 : 0,
          });
          out[n] = r;
        }
      } catch (e) {}
      return out;
    }
    if (!str.startsWith('1~')) return out;
    str
      .slice(2)
      .split('.')
      .forEach((seg, i) => {
        const s = S[i];
        if (!s || !seg) return;
        const r = { parts: s.P.map(blank), all: 0 };
        s.P.forEach((_, p) => {
          const c = Math.max(0, B64.indexOf(seg[p] || 'A'));
          r.parts[p] = { learn: c & 1, order: (c >> 1) & 1, next: (c >> 2) & 1, words: (c >> 3) & 1, path: (c >> 4) & 3 };
        });
        if (s.P.length > 1) r.all = Math.min(3, Math.max(0, B64.indexOf(seg[s.P.length] || 'A')));
        out[s.n] = r;
      });
    return out;
  }
  function loadAll() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORE_KEY);
    } catch (e) {}
    if (raw == null) {
      const c = getCookie(STORE_KEY);
      if (c) {
        try {
          raw = decodeURIComponent(c);
        } catch (e) {}
      }
    }
    let o = null;
    try {
      o = raw ? JSON.parse(raw) : null;
    } catch (e) {}
    if (o) {
      store = cleanStore(o);
    } else {
      // first visit to v2: bring v1 stars and settings along
      let p1 = getCookie('lhq_prog'),
        f1 = getCookie('lhq_prefs');
      try {
        if (p1 == null) p1 = localStorage.getItem('lhq_prog');
        if (f1 == null) f1 = localStorage.getItem('lhq_prefs');
      } catch (e) {}
      // v1 stars become the first explorer; with nothing from v1 there is no explorer yet
      const first = newProfile();
      first.prog = cleanProg(decProgV1(p1));
      let oldPrefs = null;
      try {
        if (f1) oldPrefs = JSON.parse(f1[0] === '{' ? f1 : decodeURIComponent(f1));
      } catch (e) {}
      const hadV1 = Object.keys(first.prog).length > 0;
      store = { v: 2, cur: hadV1 ? first.id : '', profiles: hadV1 ? [first] : [], prefs: cleanPrefs(oldPrefs) };
    }
    // The classic version (v1, retired in v2.5.0) kept its stars apart; fold them into the first explorer
    // once, so a family that went back to it loses nothing (the best of both is kept).
    try {
      const v1 = localStorage.getItem('lhq_prog');
      if (v1 && !localStorage.getItem('lhq_v1folded') && store.profiles.length) {
        const prog = cleanProg(decProgV1(v1));
        for (const n in prog) mergeProg(store.profiles[0], n, prog[n]);
      }
      if (v1) localStorage.setItem('lhq_v1folded', '1');
    } catch (e) {}
    // treasures follow the stars: one star wins a sūrah's treasure, every star its golden edition, and the
    // star track gives a prize every few stars
    store.profiles.forEach((prof) => {
      S.forEach((s) => giveSurahGift(s, prof));
      giveTrackPrizes(prof);
      giveStarBadges(prof);
      giveWorldRides(prof);
      unlockDesigns(prof);
    });
    prefs = store.prefs;
  }
  /* the best of two records of a sūrah's progress (used by family sync and the classic version's stars) */
  function mergeProg(into, n, from) {
    const s = BYN[n];
    if (!s || !from) return;
    const r = rec(s.n, into);
    s.P.forEach((_, q) => {
      const a = r.parts[q] || (r.parts[q] = blank()),
        b = from.parts[q];
      if (!b) return;
      ['learn', 'words', 'order', 'next'].forEach((k) => (a[k] = a[k] || b[k] ? 1 : 0));
      a.path = Math.max(a.path || 0, b.path || 0);
      a.la = (a.la | b.la) & 1023;
      a.wa = (a.wa | b.wa) & 1023;
    });
    r.all = Math.max(r.all || 0, from.all || 0);
    if (from.big) r.big = 1;
  }
  // The current explorer. With no explorers yet, a blank stand-in (never saved) keeps every screen working.
  let nobody = null;
  const P = () => store.profiles.find((p) => p.id === store.cur) || store.profiles[0] || nobody || (nobody = newProfile());
  const noExplorers = () => !store.profiles.length;

  function rec(n, prof) {
    const s = BYN[n],
      pr = (prof || P()).prog;
    return pr[n] || (pr[n] = { parts: s.P.map(blank), all: 0 });
  }
  function partRec(n, p) {
    const r = rec(n);
    return r.parts[p] || (r.parts[p] = blank());
  }
  /* Since v2.4.3 each checkpoint has 4 stars (Look & Repeat, Word Steps, Stepping Stones, Picture Puzzle) and
     a long sūrah one more for its whole-sūrah Stepping Stones. Saves from before keep counting: Stepping
     Stones at any of the old levels is done, and the old What Comes Next no longer counts. */
  const partStars = (x) => (x ? (x.learn ? 1 : 0) + (x.words ? 1 : 0) + (x.path ? 1 : 0) + (x.order ? 1 : 0) : 0);
  function surahStars(s, prof) {
    const r = (prof || P()).prog[s.n];
    return r ? r.parts.reduce((t, x) => t + partStars(x), 0) + (r.all ? 1 : 0) : 0;
  }
  const surahMax = (s) => s.P.length * 4 + (s.P.length > 1 ? 1 : 0);
  // memorized: the sūrah's Stepping Stones done (the whole sūrah, for one with checkpoints)
  function surahDone(s, prof) {
    const r = (prof || P()).prog[s.n];
    if (!r) return false;
    return s.P.length > 1 ? !!r.all : !!(r.parts[0] && r.parts[0].path);
  }
  function starRow(k, max) {
    let o = '';
    for (let i = 0; i < max; i++) o += i < k ? '⭐' : '☆';
    return o;
  }
  const totalStars = (prof) => J.reduce((t, s) => t + surahStars(s, prof), 0); // (Juz ʿAmma's: the Garden's stars are its own)
  const MAX_STARS = J.reduce((t, s) => t + surahMax(s), 0);
  const gardenStars = (prof) => GS.reduce((t, s) => t + surahStars(s, prof), 0);
  const starsOf = (s, prof) => (s && s.garden ? gardenStars(prof) : totalStars(prof)); // (v2.12.1) the stars of its own journey: a Garden stop's count in the Garden's
  const GARDEN_MAX = GS.reduce((t, s) => t + surahMax(s), 0);
  /* A world is complete when every sūrah in it has at least one star. Review games have 3 hearts; finishing the
     Starry Path (world 5) adds a 4th and the Sky Kingdom (world 6) a 5th, for the long sūrahs at the top (v2.7.24:
     before, every world added one, so five came far too early). */
  const worldSurahs = (wi) => S.filter((s) => worldOf(s) === wi);
  function worldDone(wi, prof) {
    return worldSurahs(wi).every((s) => surahStars(s, prof) > 0);
  }
  const HEART_WORLDS = [4, 5];
  const maxHearts = (prof, but) => 3 + HEART_WORLDS.filter((wi) => wi !== but && worldDone(wi, prof)).length;
  /* The summit milestones for the whole Juz: a star in every sūrah, three in every sūrah, every star */
  const FEAT_TEST = {
    once: (prof) => J.every((s) => surahStars(s, prof) > 0),
    three: (prof) => J.every((s) => surahStars(s, prof) >= Math.min(3, surahMax(s))),
    all: (prof) => J.every((s) => surahStars(s, prof) >= surahMax(s)),
  };
  const STAFF = 'elder-staff'; // the Wise Elder's own staff, a summit reward with the Summit cloak
  function giveStaff(prof) {
    if (!prof.items.includes(STAFF) && !prof.pending.some((g) => g.id === STAFF)) prof.pending.push({ k: 'i', id: STAFF });
  }
  const FEAT_HINT = { once: 'A star in every sūrah', three: '3 stars in every sūrah', all: 'Every star in the Juz' };
  const FEAT_WHY = {
    once: 'For reaching the summit: a star in every sūrah! Every sticker is yours too.',
    three: 'For three stars in every sūrah. A crown for a true little hafiz!',
    all: 'For every single star in Juz ‘Amma. One of a kind, just like you!',
  };

  /* ================= gifts, collection, lost items ================= */
  const today = () => {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  /* A sūrah's treasure comes with its first star; its golden edition (a special reward) with every star.
     Returns what was newly given: '', 'item', 'gold' or 'both'. */
  function giveSurahGift(s, prof) {
    prof = prof || P();
    let given = '';
    const give = (it) => {
      if (!it || prof.items.includes(it.id) || prof.pending.some((g) => g.id === it.id)) return false;
      prof.pending.push({ k: 'i', id: it.id });
      return true;
    };
    // An-Naba's treasure is the Summit crown: it waits for the whole Juz memorized (v2.8.4; it came with its first star)
    if (s.n === CROWN_N && !allMemorized(prof)) return '';
    const got = surahStars(s, prof);
    // (v2.12.0) a Hidden Garden stop's treasure comes once it is memorized (green), not with its first star
    if ((s.garden ? surahDone(s, prof) : got > 0) && give(SURAH_ITEM[s.n])) given = 'item';
    if (got >= surahMax(s) && give(GOLD_ITEM[s.n])) given = given ? 'both' : 'gold';
    return given;
  }
  function giveDailyGift() {
    const prof = P();
    if (prof.daily === today()) return false;
    prof.daily = today();
    return giveSurprise(prof);
  }
  /* A surprise gift: a sticker not collected yet, or an everyday accessory not won yet (a stick, a bag, a
     hat…), picked at random, so there is often something new to wear. The sūrah and milestone treasures
     stay the special ones. Returns false when every sticker and accessory is already collected. */
  /* Surprises (everyday things and stickers) are paced along the journey, so they keep coming until every star is
     won: a few to start, then a share of them matching the share of the Juz's stars won. Milestones (a journal page,
     7 days in a row, the Teacher's gift) are never held back; after every star, his tests bring the rest. */
  const surprisePool = (prof) => DROPS.filter((it) => forKid(it, prof)).length + REG_STK.length;
  function surprisesGot(prof) {
    const stk = new Set([...prof.stickers, ...prof.pending.filter((g) => g.k === 's').map((g) => g.id), ...(prof.lostSt || []).map((x) => x.id)]);
    return DROPS.filter((it) => forKid(it, prof) && hasOrWaits(it, prof)).length + REG_STK.filter((x) => stk.has(x.id)).length;
  }
  const surpriseRoom = (prof) => Math.min(surprisePool(prof), 6 + Math.ceil((surprisePool(prof) * totalStars(prof)) / MAX_STARS)) - surprisesGot(prof);
  // (v2.17.8) winter: December to February (window.__month: a month for tests)
  const winterNow = () => [11, 0, 1].includes(window.__month != null ? window.__month : new Date().getMonth());
  function giveSurprise(prof, small, milestone) {
    if (!milestone && surpriseRoom(prof) <= 0) return false; // saved for further along the journey
    const waiting = (k) => prof.pending.filter((g) => g.k === k).map((g) => g.id);
    const haveS = new Set([...prof.stickers, ...waiting('s')]);
    const stickers = REG_STK.filter((x) => !haveS.has(x.id));
    const things = DROPS.filter((it) => forKid(it, prof) && !hasOrWaits(it, prof));
    if (!stickers.length && !things.length) return false;
    const pick = (list) => list[(Math.random() * list.length) | 0];
    // (v2.12.3) fair to every explorer: never the same kind twice in a row (after a sticker, a thing to wear; after a
    // thing, a sticker or a thing of another kind), and a kind first, then one of that kind, so a watch is as likely as
    // a shirt (there are many more shirt and pants colours), the designs more often than their colour versions
    const last = lastKind(prof),
      recent = recentKinds(prof, 3), // (and not a kind of the last three things, while others are left: a wide mix)
      fresh = things.filter((it) => !recent.includes(it.slot)),
      other = fresh.length ? fresh : things.filter((it) => it.slot !== last),
      lately = [...prof.got, ...prof.pending.map((g) => g.k + ':' + g.id)].slice(-6), // (and about the same share of things for everyone)
      share = lately.length ? lately.filter((k) => k.startsWith('i:')).length / lately.length : 1,
      wantItem = things.length && (!stickers.length || last === 's' || share < 0.6 || Math.random() < 0.5);
    if (wantItem) {
      // (v2.17.19) new arrivals first, half the time (while there are some still to win): new things were a sliver of
      // the hundreds there are, so they hardly turned up
      const fresh = things.filter((it) => it.fresh),
        pool = fresh.length && Math.random() < 0.5 ? fresh : things,
        pOther = pool.filter((it) => !recent.includes(it.slot)),
        list = pOther.length ? pOther : pool,
        kinds = [...new Set(list.map((it) => it.slot))],
        slot = pick([...kinds, ...['hijab', ...(winterNow() ? ['neck', 'hands', 'neck', 'hands'] : [])].filter((k) => kinds.includes(k))]), // (v2.12.5: hijabs twice as likely, so girls can style theirs; v2.17.8: in winter, scarves and gloves three times as likely)
        kind = list.filter((it) => it.slot === slot),
        designs = kind.filter((it) => !it.vof);
      prof.pending.push({ k: 'i', id: pick(designs.length && Math.random() < 0.6 ? designs : kind).id });
    } else prof.pending.push(small ? { k: 's', id: pick(stickers).id, m: 1 } : { k: 's', id: pick(stickers).id });
    return true;
  }
  // (v2.12.3) the kinds of the newest things given (waiting, then opened), newest first
  function recentKinds(prof, n) {
    const keys = [...prof.got.map((k) => k), ...prof.pending.map((g) => g.k + ':' + g.id)].reverse(),
      out = [];
    for (const k of keys) {
      if (out.length >= n) break;
      const it = k.startsWith('i:') && ITEM[k.slice(2)];
      if (it) out.push(it.slot);
    }
    return out;
  }
  // (v2.12.3) the kind of the newest gift (waiting, else the last opened): 's' for a sticker, else the thing's slot
  function lastKind(prof) {
    const g = prof.pending[prof.pending.length - 1];
    if (g) return g.k === 's' ? 's' : (ITEM[g.id] && ITEM[g.id].slot) || 'i';
    const k = prof.got[prof.got.length - 1] || '';
    return k.startsWith('s:') ? 's' : k.startsWith('i:') ? (ITEM[k.slice(2)] && ITEM[k.slice(2)].slot) || 'i' : '';
  }
  const isLost = (id, prof) => (prof || P()).lost.some((x) => x.id === id);
  const lostAt = (n) => P().lost.filter((x) => x.n === n);
  /* Some things are for boys only (kufis) or girls only (hijabs); the hijab hair style is for girls too. */
  const kidOf = (prof) => (ART.isGirl((prof || P()).look) ? 'girl' : 'boy');
  const forKid = (it, prof) => !it.for || it.for === kidOf(prof);
  // a new explorer has no walking stick until the Wise Elder gives them one (ART draws 'none' as nothing)
  const begun = (prof) => !!prof.greeted || totalStars(prof) > 0 || prof.items.length > 0;
  const drawnOutfit = (prof) => (begun(prof) ? wornOutfit(prof) : Object.assign(wornOutfit(prof), { stick: 'none' }));
  function wornOutfit(prof) {
    prof = prof || P();
    const o = {};
    SLOTS.forEach((sl) => {
      const id = prof.outfit[sl];
      if (id && !isLost(id, prof) && ITEM[id] && forKid(ITEM[id], prof)) o[sl] = id;
    });
    return o;
  }
  /* The explorer as they look now: their outfit, the sticker on their shirt, and a sad, scruffy face
     while something they own is lost somewhere on the map. */
  // what's pinned on the shirt: a sticker on one side, a star badge on the other (v2.11.0)
  const pinned = (p) => ({ sticker: p.badge, medal: p.medal });
  function explorer(opts, prof) {
    prof = prof || P();
    opts = Object.assign({ view: 'front' }, opts);
    if (opts.mood == null) opts.mood = prof.lost.length || (prof.lostSt || []).length ? 'sad' : '';
    return ART.explorer(prof.look, Object.assign(drawnOutfit(prof), pinned(prof)), opts);
  }
  function gotIt(prof, key) {
    prof.got = prof.got.filter((k) => k !== key);
    prof.got.push(key);
    if (!prof.fresh.includes(key)) prof.fresh.push(key); // "new" until seen in My Explorer
  }
  /* Every sūrah memorized (v2.8.4): every design is theirs at once (the everyday things and star-track prizes, and
     every sticker); their colour and pattern versions keep coming as gifts (new stars, the Teacher's tests) until every
     one is won. Returns how many were unlocked (none when not all memorized, or nothing left). */
  function unlockDesigns(prof) {
    if (!allMemorized(prof)) return 0;
    let n = 0;
    ITEMS.filter((it) => (it.drop || it.track) && !it.vof && forKid(it, prof) && !prof.items.includes(it.id)).forEach((it) => {
      prof.items.push(it.id);
      prof.pending = prof.pending.filter((g) => !(g.k === 'i' && g.id === it.id));
      gotIt(prof, 'i:' + it.id);
      n++;
    });
    ART.STICKERS.forEach((x) => {
      if (x.foil || x.garden || x.wind || prof.stickers.includes(x.id) || prof.lostSt.some((l) => l.id === x.id)) return; // (the Teacher's held ones come back by revising; the Garden's are found there)
      prof.stickers.push(x.id);
      prof.pending = prof.pending.filter((g) => !(g.k === 's' && g.id === x.id));
      gotIt(prof, 's:' + x.id);
      n++;
    });
    return n;
  }
  const NEWDOT = '<i class="newdot" aria-label="new"></i>';
  // everything there is to win for this explorer, stickers aside (golden editions, rides and specials included)
  const winnable = (prof, slot) => ITEMS.filter((it) => !starter(it) && !it.garden && forKid(it, prof) && (!slot || it.slot === slot)); // (Juz ʿAmma's: the Garden's are its own)
  const gardenThings = (prof) => ITEMS.filter((it) => it.garden && forKid(it, prof));
  // the journal: a little book with a bookmark
  const BOOK_IC =
    '<svg class="wr-mapic" viewBox="0 0 48 40" aria-hidden="true"><g stroke="#2b2340" stroke-width="2.4" stroke-linejoin="round"><path d="M9 4H38Q41 4 41 7V36H12Q9 36 9 33Z" fill="#c0703a"/><path d="M12 30H41V36H12Q9 36 9 33Q9 30 12 30Z" fill="#fff6dc"/></g>' +
    '<path d="M31 4V15L34 12.5L37 15V4Z" fill="#ff5d6c" stroke="#2b2340" stroke-width="2" stroke-linejoin="round"/><path d="M15 12H25M15 17H23M15 22H26" stroke="#ffe3a3" stroke-width="2.4" stroke-linecap="round"/></svg>';
  // items drawn and named for this explorer (a girl's crowns are tiaras)
  const itemPic = (id) => ART.item(id, P().look);
  // (v2.10.3) what the gift card's button says: a stick or a shield is held, not worn; a buddy or a ride comes along
  const wearLabel = (it) => (it && (it.slot === 'stick' || it.slot === 'shield') ? '✋ Hold it!' : it && it.slot === 'pet' ? '🐾 Take it along!' : '👕 Wear it!');
  const itemName = (id) => (ART.isGirl(P().look) && ITEM[id].girl) || ITEM[id].name;

  /* ================= theme ================= */
  /* "Auto" follows the sun: dim from sunset to sunrise. Where the phone is comes only from its time zone (no
     location permission, nothing sent anywhere): a known city's place, or else a guess from the clock offset. */
  const TZ_AT = {
    'America/New_York': [40.7, -74], 'America/Toronto': [43.7, -79.4], 'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105],
    'America/Phoenix': [33.4, -112], 'America/Los_Angeles': [34, -118.2], 'America/Vancouver': [49.3, -123.1], 'America/Edmonton': [53.5, -113.5],
    'America/Winnipeg': [49.9, -97.1], 'America/Halifax': [44.6, -63.6], 'America/Anchorage': [61.2, -149.9], 'Pacific/Honolulu': [21.3, -157.9],
    'America/Detroit': [42.3, -83], 'America/Mexico_City': [19.4, -99.1], 'America/Bogota': [4.7, -74.1], 'America/Lima': [-12, -77],
    'America/Sao_Paulo': [-23.5, -46.6], 'America/Argentina/Buenos_Aires': [-34.6, -58.4], 'America/Santiago': [-33.4, -70.7],
    'Europe/London': [51.5, -0.1], 'Europe/Dublin': [53.3, -6.3], 'Europe/Paris': [48.9, 2.4], 'Europe/Brussels': [50.8, 4.4],
    'Europe/Amsterdam': [52.4, 4.9], 'Europe/Berlin': [52.5, 13.4], 'Europe/Madrid': [40.4, -3.7], 'Europe/Rome': [41.9, 12.5],
    'Europe/Stockholm': [59.3, 18.1], 'Europe/Oslo': [59.9, 10.8], 'Europe/Copenhagen': [55.7, 12.6], 'Europe/Vienna': [48.2, 16.4],
    'Europe/Zurich': [47.4, 8.5], 'Europe/Warsaw': [52.2, 21], 'Europe/Athens': [38, 23.7], 'Europe/Istanbul': [41, 29],
    'Europe/Moscow': [55.8, 37.6], 'Europe/Sarajevo': [43.9, 18.4], 'Africa/Cairo': [30, 31.2], 'Africa/Casablanca': [33.6, -7.6],
    'Africa/Algiers': [36.8, 3.1], 'Africa/Tunis': [36.8, 10.2], 'Africa/Lagos': [6.5, 3.4], 'Africa/Nairobi': [-1.3, 36.8],
    'Africa/Johannesburg': [-26.2, 28], 'Africa/Khartoum': [15.6, 32.5], 'Africa/Mogadishu': [2, 45.3], 'Africa/Addis_Ababa': [9, 38.7],
    'Africa/Dakar': [14.7, -17.4], 'Africa/Accra': [5.6, -0.2], 'Asia/Riyadh': [24.7, 46.7], 'Asia/Dubai': [25.2, 55.3],
    'Asia/Qatar': [25.3, 51.5], 'Asia/Kuwait': [29.4, 48], 'Asia/Bahrain': [26.2, 50.6], 'Asia/Muscat': [23.6, 58.4],
    'Asia/Baghdad': [33.3, 44.4], 'Asia/Tehran': [35.7, 51.4], 'Asia/Amman': [31.9, 35.9], 'Asia/Beirut': [33.9, 35.5],
    'Asia/Damascus': [33.5, 36.3], 'Asia/Jerusalem': [31.8, 35.2], 'Asia/Gaza': [31.5, 34.5], 'Asia/Hebron': [31.5, 35.1],
    'Asia/Aden': [12.8, 45], 'Asia/Karachi': [24.9, 67], 'Asia/Kolkata': [22.6, 88.4], 'Asia/Calcutta': [22.6, 88.4],
    'Asia/Dhaka': [23.8, 90.4], 'Asia/Kabul': [34.5, 69.2], 'Asia/Tashkent': [41.3, 69.3], 'Asia/Almaty': [43.2, 76.9],
    'Asia/Jakarta': [-6.2, 106.8], 'Asia/Kuala_Lumpur': [3.1, 101.7], 'Asia/Singapore': [1.35, 103.8], 'Asia/Manila': [14.6, 121],
    'Asia/Bangkok': [13.8, 100.5], 'Asia/Shanghai': [31.2, 121.5], 'Asia/Hong_Kong': [22.3, 114.2], 'Asia/Tokyo': [35.7, 139.7],
    'Asia/Seoul': [37.6, 127], 'Australia/Sydney': [-33.9, 151.2], 'Australia/Melbourne': [-37.8, 145], 'Australia/Brisbane': [-27.5, 153],
    'Australia/Perth': [-31.95, 115.9], 'Australia/Adelaide': [-34.9, 138.6], 'Pacific/Auckland': [-36.8, 174.8],
  };
  function placeGuess() {
    let tz = '';
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch (e) {}
    if (TZ_AT[tz]) return TZ_AT[tz];
    // the clock's standard offset gives the longitude (15° an hour); the region a rough latitude
    const y = new Date().getFullYear(),
      std = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset());
    const lat = /^(Australia|Antarctica)|America\/(Argentina|Sao_Paulo|Santiago|Lima|Montevideo|Asuncion|La_Paz)|Pacific\/(Auckland|Fiji)|Africa\/(Johannesburg|Maputo|Harare|Lusaka|Windhoek)/.test(tz)
      ? -30
      : /^Europe/.test(tz) ? 50 : /^Africa|^Indian|^Pacific/.test(tz) ? 10 : 35;
    return [lat, -std / 4];
  }
  const PLACE = placeGuess();
  // is the sun down here now? (sunrise and sunset worked out for today, good to a few minutes)
  function sunDown(now) {
    now = now || new Date();
    const lat = (PLACE[0] * Math.PI) / 180,
      start = Date.UTC(now.getUTCFullYear(), 0, 0),
      day = (now.getTime() - start) / 864e5,
      g = (2 * Math.PI * (day - 1)) / 365;
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const eot = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const c = (Math.cos((90.833 * Math.PI) / 180) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl));
    if (c >= 1) return true; // polar night
    if (c <= -1) return false; // midnight sun
    const half = (Math.acos(c) * 180) / Math.PI * 4, // minutes from noon to sunset
      noon = 720 - 4 * PLACE[1] - eot, // solar noon, minutes after midnight UTC
      t = now.getUTCHours() * 60 + now.getUTCMinutes();
    const d = (((t - noon) % 1440) + 2160) % 1440 - 720; // minutes from solar noon, -720…720
    return Math.abs(d) > half;
  }
  const isNight = () => prefs.theme === 'dim' || (prefs.theme === 'auto' && sunDown());
  // the page is dim or light as decided here ("Auto" never follows the phone's own dark mode)
  function applyTheme() {
    document.documentElement.setAttribute('data-mode', isNight() ? 'dim' : 'light');
  }

  /* ================= sounds: soft nature sounds (js/sounds.js), quieter while the reciter plays ================= */
  const sfx = {};
  SND.names.forEach((n) => (sfx[n] = () => SND.play(n)));
  SND.setup({ on: () => prefs.sfx, quiet: () => !player.paused });

  /* ================= reciters & recitation player ================= */
  const FALLBACK_RECITERS = [{ id: 'alafasy', name: 'Mishary Rashid Alafasy', note: 'Clear and melodic', mb: 0 }];
  let RECITERS = FALLBACK_RECITERS;
  const TIM = Object.create(null); // reciter -> { "<sūrah>": [[start, end, [[ws, we], ...]], ...] }
  // (v2.12.2) a stop with a voice of its own (the 99 Names): that voice whatever reciter is chosen; (v2.12.3) and a
  // second one for a single word tapped (`wordVoice`: the nasheed sings, a clear voice says one name)
  const VOICE = Object.create(null),
    WVOICE = Object.create(null);
  S.forEach((s) => s.voice && !s.silent && ((VOICE[s.n] = s.voice), (WVOICE[s.n] = s.wordVoice || s.voice)));
  const recOf = (id, n, it) => (it && it.length === 3 ? WVOICE[n] : VOICE[n]) || id;
  const OPEN_K = (s) => (s && s.opening ? s.ayat.length : -9); // (the opening is its voice's line after the last: [n, OPEN_K + 1])
  const timLoad = Object.create(null);
  function reciter() {
    return RECITERS.find((r) => r.id === prefs.reciter) || RECITERS[0];
  }
  function loadReciters() {
    return fetch('audio/reciters.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((list) => {
        if (Array.isArray(list) && list.length)
          RECITERS = list
            .filter((r) => r && typeof r.id === 'string' && /^[a-z0-9-]{2,32}$/.test(r.id))
            .map((r) => ({ id: r.id, name: String(r.name || r.id), note: String(r.note || ''), mb: +r.mb || 0 }));
        if (!RECITERS.some((r) => r.id === prefs.reciter)) prefs.reciter = RECITERS[0].id;
        if (st.view === 'settings') render();
      })
      .catch(() => {});
  }
  // (v2.17.16) where the voice starts and ends in each āyah ([start, end] by sūrah, timings.json "speech"): the files
  // join the reciters' āyah recordings with their own quiet at each end and 0.45 s between (0.5 to 2.8 s of quiet);
  // Read, flowing, plays only the voice and a breath round it
  const TSP = {};
  const FLOW_IN = 0.12,
    FLOW_OUT = 0.18;
  // an āyah's [start, end] when flowing (the voice and a breath round it), or null
  function flowSpan(id, it, ay) {
    const sp = flow && it.length === 2 && TSP[id] && TSP[id][it[0]] && TSP[id][it[0]][it[1] - 1];
    return sp ? [Math.max(ay[0] - 0.05, sp[0] - FLOW_IN), Math.min(ay[1] + 0.15, sp[1] + FLOW_OUT)] : null;
  }
  function loadTimings(id) {
    if (TIM[id]) return Promise.resolve(TIM[id]);
    if (!timLoad[id])
      timLoad[id] = fetch(`audio/${id}/timings.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('no timings'))))
        .then((j) => ((TSP[id] = (j && j.speech) || {}), (TIM[id] = j && j.surahs ? j.surahs : {})))
        .catch((e) => {
          delete timLoad[id];
          throw e;
        });
    return timLoad[id];
  }
  const player = new Audio();
  player.preload = 'auto';
  let queue = [],
    flow = false, // (v2.17.4) Read: one āyah runs straight into the next (no stop, no gap), see finishSeg
    playing = false,
    fabKey = '',
    playRec = 'alafasy'; // the reciter of what is playing now
  const pad = (n) => String(n).padStart(3, '0');
  /* The loop button (Look & Repeat, the muṣḥaf): Listen plays 1, 3, 10 or 99 times (until Stop). */
  const LOOPS = [1, 3, 10, 99];
  let loopN = 1,
    loopRun = null; // while looping: { total, per, played } (per = segments in one pass)
  /* items: [sūrah, āyah (1-based)] or [sūrah, āyah, word index] for a single word.
     opts: once (ignore the repeat setting), loop (play the whole list that many times), reciter. */
  function playList(items, opts) {
    opts = opts || {};
    // (v2.12.2) a stop whose recitation hasn't come yet (the 99 Names)
    if (items.some((it) => BYN[it[0]] && BYN[it[0]].silent)) {
      toast('The recitation of the names is coming in an update soon');
      return;
    }
    if (!prefs.audio) {
      toast('The reciter is switched off in the Grown-up Corner');
      return;
    }
    carHalt(); // (v2.18.0: Listen mode's recitation stops for this one)
    unlockAudio();
    const id = opts.reciter || reciter().id;
    playRec = id;
    flow = !!opts.flow;
    queue = [];
    if (opts.loop) {
      for (let r = 0; r < opts.loop; r++) queue.push(...items);
      loopRun = { total: opts.loop, per: items.length, played: 0, items };
    } else {
      loopRun = null;
      queue.push(...items);
    }
    playing = true;
    keepAwake(true);
    const tok = ++playTok;
    updateFab();
    Promise.all([...new Set([id, ...items.map((it) => recOf(id, it[0], it))])].map(loadTimings))
      .catch(() => {
        throw new Error(navigator.onLine === false ? 'This reciter is not saved for offline use yet.' : 'The recitation could not load. Try again in a moment.');
      })
      .then(() => (flow ? [...new Map(items.map((it) => [fileKey(recOf(id, it[0], it), it[0]), it])).values()] : [items[0]]).reduce((p, it) => p.then(() => prepFile(recOf(id, it[0], it), it[0], tok)), Promise.resolve()))
      .then(() => {
        if (!playing || tok !== playTok) return;
        playNext();
      })
      .catch((e) => {
        if (tok !== playTok) return;
        stopAudio();
        if (e && e.message !== 'cancel') toast(e.message || 'The recitation could not play. Try again in a moment.');
      });
  }
  let playTok = 0;

  /* Recitation files are downloaded whole and kept on the device before they first play, then play from
     memory. Streaming a long sūrah and jumping deep into it on a slow connection is what failed on some
     phones; a whole file always plays. Small files come down quietly; a long sūrah asks first. */
  const BIG_FILE = 700 * 1024;
  const FETCH_OK = /^https?:$/.test(location.protocol);
  const audioHref = (id, n) => new URL(`audio/${id}/${pad(n)}.mp3`, location.href).href;
  // the files ready to play (one per sūrah: a list can mix the Basmalah's file with the sūrah's), the last two kept
  const fileUrls = new Map(),
    fileKey = (id, n) => id + '/' + n;
  let dlPct = null; // download progress shown on the Listen button
  async function storedAudio(href) {
    if (!OFFLINE_OK) return null;
    try {
      const hit = await (await caches.open(AUDIO_CACHE)).match(href);
      return hit ? await hit.blob() : null;
    } catch (e) {
      return null;
    }
  }
  async function prepFile(id, n, tok) {
    const key = fileKey(id, n);
    if (fileUrls.has(key)) return fileUrls.get(key);
    const href = audioHref(id, n);
    if (!FETCH_OK) return href; // opened from a file: play it straight from there
    let blob = await storedAudio(href);
    if (!blob) blob = await downloadAudio(id, n, href, tok);
    const url = URL.createObjectURL(new Blob([blob], { type: 'audio/mpeg' }));
    fileUrls.set(key, url);
    for (const [k, u] of fileUrls) {
      if (fileUrls.size <= 2) break;
      if (k !== key && player.getAttribute('src') !== u) {
        URL.revokeObjectURL(u);
        fileUrls.delete(k);
      }
    }
    return url;
  }
  async function downloadAudio(id, n, href, tok, asked) {
    const offlineMsg = 'This recitation is not saved for offline use yet. Connect to the internet once to hear it.';
    let size = 0;
    try {
      const h = await fetch(href, { method: 'HEAD', cache: 'no-cache' });
      if (!h.ok) throw new Error();
      size = +h.headers.get('content-length') || 0;
    } catch (e) {
      throw new Error(navigator.onLine === false ? offlineMsg : 'The recitation could not load. Try again in a moment.');
    }
    const big = size > BIG_FILE;
    if (big && !asked && !(await askDownload(id, n, size))) throw new Error('cancel'); // (asked: Listen mode asked already, v2.18.2)
    if (tok !== playTok) throw new Error('cancel');
    let res;
    try {
      res = await fetch(href, { cache: 'no-cache' });
      if (!res.ok || res.status !== 200) throw new Error();
    } catch (e) {
      throw new Error(navigator.onLine === false ? offlineMsg : 'The recitation could not load. Try again in a moment.');
    }
    const total = size || +res.headers.get('content-length') || 0;
    const chunks = [];
    let got = 0;
    const show = (pct) => {
      dlPct = pct;
      const bar = document.getElementById('dlbar');
      if (bar) bar.style.width = pct + '%';
      updateFab();
    };
    show(0);
    try {
      if (res.body && res.body.getReader) {
        const rd = res.body.getReader();
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          chunks.push(value);
          got += value.length;
          if (total) show(Math.min(99, Math.round((got / total) * 100)));
        }
      } else chunks.push(await res.arrayBuffer());
    } catch (e) {
      throw new Error('The download stopped. Check the internet connection and try again.');
    } finally {
      dlPct = null;
      if (big) closeModal('.dlcard');
      updateFab();
    }
    const blob = new Blob(chunks, { type: 'audio/mpeg' });
    if (OFFLINE_OK)
      caches
        .open(AUDIO_CACHE)
        .then((c) => c.put(href, new Response(blob, { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(blob.size) } })))
        .then(() => (offline.saved = null))
        .catch(() => {});
    return blob;
  }
  /* a long sūrah not saved yet: ask before downloading it (resolves true to download) */
  let dlAnswer = null;
  function askDownload(id, n, size) {
    const s = BYN[n],
      mb = (size / 1048576).toFixed(1);
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card dlcard"><div class="dlico">⬇️</div><h3>${s ? s.name : 'This sūrah'} needs downloading first</h3>
      <p class="saveinfo">It's ${s && s.asma ? 'a long recording' : 'a long sūrah'} (${mb} MB). It downloads once and is then saved on this device, so it plays even without internet.</p>
      <div class="dlprog"><i id="dlbar"></i></div>
      <div class="row"><button class="btn wide" data-act="dlno">Not now</button><button class="btn go wide" data-act="dlyes">Download</button></div></div>`;
    m.classList.add('show');
    return new Promise((res) => (dlAnswer = res));
  }
  function closeModal(sel) {
    const m = document.getElementById('modal');
    if (!sel || m.querySelector(sel)) hideModal();
  }
  /* Phones only let a page start sound straight after a tap. Playing a moment of silence on the tap keeps
     the player allowed to start the recitation once its file is ready, even after a download. */
  let unlocked = false;
  function unlockAudio() {
    if (unlocked || !FETCH_OK) return;
    unlocked = true;
    try {
      player.src = 'audio/silence.mp3';
      const pr = player.play();
      if (pr && pr.catch) pr.catch((e) => e && e.name === 'NotAllowedError' && (unlocked = false));
    } catch (e) {
      unlocked = false;
    }
  }
  let segTimer = null,
    curSeg = null,
    advTok = 0;
  /* Play the next queued āyah or word: seek inside its sūrah file and stop at its end. */
  function playNext() {
    const it = queue.shift();
    if (!it) {
      stopAudio();
      return;
    }
    // each item plays from its own sūrah's file: get it ready first if it isn't (the Basmalah, then the sūrah)
    if (FETCH_OK && !fileUrls.has(fileKey(recOf(playRec, it[0], it), it[0]))) {
      const tok = playTok;
      prepFile(recOf(playRec, it[0], it), it[0], tok)
        .then(() => {
          if (!playing || tok !== playTok) return;
          queue.unshift(it);
          playNext();
        })
        .catch((e) => {
          if (tok !== playTok) return;
          stopAudio();
          if (e && e.message !== 'cancel') toast(e.message || 'The recitation could not play. Try again in a moment.');
        });
      return;
    }
    try {
      const id = recOf(playRec, it[0], it),
        T = TIM[id] && TIM[id][it[0]];
      const ay = T && T[it[1] - 1];
      if (!ay) {
        stopAudio();
        return;
      }
      let seg;
      if (it.length > 2) {
        // one word [n, k, w], or a run of words [n, k, from, to] (the start of an āyah, in the Teacher's test)
        const wz = it.length > 3 ? it[3] : it[2],
          w = ay[2] && ay[2][it[2]],
          we = ay[2] && ay[2][wz];
        if (!w || !we) {
          stopAudio();
          return;
        }
        // The word timings are cut at the quietest moment between two words (tools/build_audio.py,
        // snap_words), so a word plays from its start to its end and no further. The last word fades out
        // after its stated end, so it plays to the end of the āyah.
        const lastW = wz === ay[2].length - 1;
        seg = { start: Math.max(0, w[0] - (it[2] === 0 ? 0.03 : 0)), end: lastW ? ay[1] + 0.06 : we[1], word: !lastW };
        // (v2.12.1) a piece of a long āyah in Word Steps: its words light up as they're recited
        if (st.view === 'words' && it.length > 3 && S[st.i].n === it[0] && st.a === it[1] - 1) seg.ws = ay[2].slice(it[2], wz + 1);
      } else {
        seg = { start: Math.max(0, ay[0] - 0.05), end: ay[1] + 0.15 };
        const fs = flowSpan(id, it, ay); // (v2.17.16: Read, flowing: only the voice and a breath round it)
        if (fs) (seg.start = Math.max(0, fs[0])), (seg.end = fs[1]);
        // Word Steps: the whole āyah plays, and each word lights up as it's recited (v2.8.4)
        if (st.view === 'words' && ay[2] && S[st.i].n === it[0] && st.a === it[1] - 1) seg.ws = ay[2];
        // Read (v2.10.1): the words of the chosen āyah light up the same way (`k`: which āyah this is; the
        // Basmalah is -1), whether it was chosen before or while it plays
        if (st.view === 'mushaf' && ay[2] && (it[0] === 1 || S[st.i].n === it[0])) {
          seg.ws = ay[2];
          seg.k = it[0] === 1 || it[1] - 1 === OPEN_K(S[st.i]) ? -1 : it[1] - 1; // (the Bismillah, or a stop's opening)
        }
      }
      seg.it = it;
      seg.id = id;
      curSeg = seg;
      markNow(it);
      const url = fileUrls.get(fileKey(id, it[0])) || `audio/${id}/${pad(it[0])}.mp3`;
      if (player.getAttribute('src') !== url) player.src = url;
      player.defaultPlaybackRate = player.playbackRate = prefs.speed;
      const seek = () => {
        try {
          if (Math.abs(player.currentTime - curSeg.start) > 0.03) player.currentTime = curSeg.start;
        } catch (e) {}
      };
      if (curSeg.start > 0.3) player.muted = true; // stay silent until the seek lands
      if (player.readyState >= 1) seek();
      else
        player.addEventListener('loadedmetadata', function once() {
          player.removeEventListener('loadedmetadata', once);
          if (curSeg) seek();
        });
      const pr = player.play();
      if (pr && pr.catch) pr.catch(() => {});
      if (player.readyState >= 1 && !player.seeking) player.muted = false;
      clearInterval(segTimer);
      segTimer = setInterval(() => {
        // a timer is more precise than 'timeupdate' (~4 per second)
        if (!playing || !curSeg) return;
        if (!player.seeking && player.currentTime >= curSeg.start - 0.1) player.muted = false;
        if (curSeg.ws) {
          const t = player.currentTime,
            j = curSeg.ws.findIndex((w) => t >= w[0] - 0.02 && t < w[1]);
          if (j >= 0) speakWord(j); // (between two words the last one stays lit)
        }
        // a single word stops a moment early: the check runs every 30 ms and the sound already on its way
        // out still plays, so the next word never slips in
        const stopAt = curSeg.end - (curSeg.word ? 0.03 : 0);
        if (player.currentTime >= stopAt && player.currentTime < curSeg.end + 2) {
          if (flowOn()) return;
          player.pause();
          finishSeg();
        }
      }, 30);
    } catch (e) {
      stopAudio();
    }
  }
  /* Word Steps while the whole āyah plays: the words are revealed one by one as they're recited (`heard`, even
     those not revealed yet) and the one being recited lights up with its bead (`speak`); when the āyah ends
     (j = -1) every word goes back to how it was. */
  function speakWord(j) {
    if (st.view === 'mushaf') {
      // Read (v2.10.1): only while that āyah is the chosen one (its colored words, in the page and in the close-up
      // card); not chosen, the whole āyah is lit instead (markNow)
      const on = j >= 0 && curSeg && st.sel != null && st.sel === curSeg.k,
        els = on ? [document.querySelectorAll('.mayah.sel .mw')[j], document.querySelectorAll('.mfocus .fword')[j]].filter(Boolean) : [];
      if (els.length && els.every((el) => el.classList.contains('speak'))) return;
      document.querySelectorAll('.mw.speak, .fword.speak').forEach((el) => el.classList.remove('speak'));
      els.forEach((el) => el.classList.add('speak'));
      return;
    }
    const boxes = document.querySelectorAll('.wflow > .wbox'),
      beads = document.querySelectorAll('.beads > .bead');
    if (j >= 0 && boxes[j] && boxes[j].classList.contains('speak')) return;
    // (v2.10.0) while it plays only the word being recited is lit: the newest revealed one rests until it ends
    const flow = document.querySelector('.wflow');
    if (flow) flow.classList.toggle('playing', j >= 0);
    boxes.forEach((el, i) => {
      el.classList.toggle('speak', i === j);
      el.classList.toggle('heard', i <= j);
    });
    beads.forEach((el, i) => {
      el.classList.toggle('speak', i === j);
      el.classList.toggle('heard', i <= j);
    });
  }
  /* (v2.17.4) Read: the sūrah is one recording, so when the next āyah follows on in the same file the sound just goes
     on and only the lit āyah moves (the reciter's own breath between āyāt, no stop and no jump). Its segment starts
     where this one ends (an āyah's stated start is a touch early, and the sound is already there). */
  function flowOn() {
    const a = curSeg && curSeg.it,
      nx = flow && a && queue[0];
    if (!nx || nx.length !== 2 || a.length !== 2 || nx[0] !== a[0] || nx[1] !== a[1] + 1 || recOf(playRec, nx[0], nx) !== curSeg.id) return false;
    const T = TIM[curSeg.id] && TIM[curSeg.id][nx[0]],
      ay = T && T[nx[1] - 1];
    if (!ay) return false;
    queue.shift();
    speakWord(-1);
    if (loopRun) {
      loopRun.played++;
      drawLoops();
    }
    const seg = { start: Math.max(0, ay[0] - 0.05), end: ay[1] + 0.15, it: nx, id: curSeg.id },
      fs = flowSpan(curSeg.id, nx, ay);
    if (fs) {
      // (v2.17.16) over the quiet between the two āyāt, to just before the next one's voice
      seg.start = fs[0];
      seg.end = fs[1];
      try {
        if (player.currentTime < fs[0] - 0.05) player.currentTime = fs[0];
      } catch (e) {}
    }
    if (st.view === 'mushaf' && ay[2] && S[st.i].n === nx[0]) {
      seg.ws = ay[2];
      seg.k = nx[1] - 1 === OPEN_K(S[st.i]) ? -1 : nx[1] - 1;
    }
    curSeg = seg;
    markNow(nx);
    return true;
  }
  function finishSeg() {
    speakWord(-1);
    clearInterval(segTimer);
    segTimer = null;
    curSeg = null;
    if (loopRun) {
      loopRun.played++;
      drawLoops();
    }
    const tok = ++advTok;
    setTimeout(() => {
      if (playing && tok === advTok) playNext();
    }, flow ? 0 : 450); // (flowing: a jump, the Basmalah into the sūrah or a loop back to the start, with no wait)
  }
  /* While the reciter plays, the screen stays on (Wake Lock), so a long sūrah or loop isn't cut off when the
     phone would dim and lock. An endless (99×) loop lets go after 15 minutes. */
  let wakeLock = null,
    wakeWanted = false,
    wakeT = 0;
  function keepAwake(on) {
    clearTimeout(wakeT);
    wakeWanted = on;
    if (!on) {
      if (wakeLock) wakeLock.release().catch(() => {});
      wakeLock = null;
      return;
    }
    if (loopRun && loopRun.total >= 99) wakeT = setTimeout(() => keepAwake(false), 15 * 60000);
    if (wakeLock || !navigator.wakeLock || document.hidden) return;
    navigator.wakeLock
      .request('screen')
      .then((l) => {
        if (!wakeWanted) return l.release();
        wakeLock = l;
        l.addEventListener('release', () => wakeLock === l && (wakeLock = null));
      })
      .catch(() => {});
  }
  // the lock ends when the page is hidden: take it again on coming back, if still reciting
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && wakeWanted && playing && !wakeLock && navigator.wakeLock)
      navigator.wakeLock.request('screen').then((l) => (wakeLock = l), () => {});
  });
  function stopAudio() {
    speakWord(-1);
    playing = false;
    keepAwake(false);
    queue = [];
    flow = false;
    advTok++;
    playTok++;
    loopRun = null;
    if (dlAnswer) {
      dlAnswer(false);
      dlAnswer = null;
    }
    clearInterval(segTimer);
    segTimer = null;
    curSeg = null;
    try {
      player.pause();
      player.muted = false;
    } catch (e) {}
    updateFab();
    drawLoops();
    markNow(null);
  }
  function markNow(it) {
    const k = it && it.length === 2 ? (it[0] === 1 || it[1] - 1 === OPEN_K(BYN[it[0]]) ? -1 : it[1] - 1) : null; // [1, 1] is the Basmalah (and a stop's opening, v2.12.3)
    let cur = null;
    document.querySelectorAll('.mayah').forEach((el) => {
      const on = k != null && +el.dataset.k === k;
      el.classList.toggle('now', on);
      if (on) cur = el;
    });
    // Read: the āyah being recited stays in view (back up to the top when a loop starts over)
    if (cur && st.view === 'mushaf' && !st.focus) {
      const r = cur.getBoundingClientRect(),
        top = 170, // under the bar and the floating buttons
        bottom = innerHeight - 40;
      if (r.top < top || r.bottom > bottom) scrollTo({ top: Math.max(0, scrollY + r.top - (k === -1 ? top + 120 : Math.max(top, (innerHeight - r.height) / 2))), behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }
  player.addEventListener('seeked', () => {
    if (curSeg && player.currentTime >= curSeg.start - 0.1) player.muted = false;
  });
  player.addEventListener('ended', () => {
    // only the end of a recitation segment moves on (not the moment of silence that unlocks playback)
    if (playing && curSeg) finishSeg();
  });
  player.addEventListener('error', () => {
    if (playing && player.getAttribute('src')) {
      stopAudio();
      toast(
        navigator.onLine === false
          ? 'This recitation is not saved for offline use yet. Save it in the Grown-up Corner.'
          : 'The recitation could not play. Try again in a moment.',
      );
    }
  });

  /* What the big orange Listen button plays on each screen */
  function fabTarget() {
    const v = st.view,
      s = S[st.i];
    if (v === 'bedtime') {
      const b = BT_STEPS[st.step],
        q = b && b.n && BYN[b.n];
      return q ? { key: 'bt:' + b.n, label: q.name, items: [...(q.from ? [] : [[1, 1]]), ...q.ayat.map((_, k) => [b.n, k + 1])] } : null; // (no Basmalah before a passage from within a sūrah: Āyat al-Kursī, Āmanar-Rasūl)
    }
    if (!s || s.silent || !['surah', 'learn', 'path', 'order', 'words', 'mushaf', 'elder'].includes(v)) return null; // (no Listen where there's no recitation yet)
    const one = (k) => ({ key: `${s.n}:${k}`, label: `Āyah ${k + 1}`, items: [[s.n, k + 1]] });
    const many = (ks, label) => ({ key: `${s.n}:${ks.join(',')}`, label, items: ks.map((k) => [s.n, k + 1]) });
    const c = ctx();
    if (v === 'surah') return multi(s) && st.p !== 'all' ? many(range(c), `Part ${st.p + 1}`) : many(range(c), 'Whole sūrah');
    if (v === 'learn') {
      if (st.phase !== 'chain') return Object.assign(one(st.a), { loop: true });
      // the chain: Listen plays just the āyah lit up now (where the child is), so they hear the one to say
      const L = chainList();
      return Object.assign(one(L[Math.min(st.chain, L.length - 1)]), { loop: true });
    }
    if (v === 'path') {
      const u = units(c)[st.k];
      return u.q == null ? Object.assign(one(u.k), { loop: true }) : { key: `${s.n}:${u.k}:p${u.q}`, label: `Part ${u.q + 1}`, items: [[s.n, u.k + 1, u.w[0], u.w[1]]], loop: true };
    }
    if (v === 'order') {
      const all = st.p === 'all' ? range({ from: 0, to: s.ayat.length - 1 }) : range(c);
      // the piece to place next (the first one still missing, in order), so every piece can be practiced; once
      // they're all in, the whole thing
      const items = puzzleItems(),
        j = items.findIndex((_, x) => !st.placed[x]);
      if (j < 0) return many(all, st.p === 'all' ? 'Whole sūrah' : 'In order');
      const ks = items[j].say;
      if (items[j].play) return { key: `${s.n}:pz:${j}`, label: `Next: ${items[j].label}`, items: items[j].play };
      return ks.length > 1 ? many(ks, `Next: ${AYS(s)} ${ks[0] + 1}–${ks[ks.length - 1] + 1}`) : Object.assign(one(ks[0]), { label: `Next: ${AY(s)} ${ks[0] + 1}` });
    }
    if (v === 'words') {
      // (v2.12.1) a piece of a long āyah: just its words
      const pcs = piecesOf(s.ayat[st.a]),
        q = Math.min(st.pc || 0, pcs.length - 1);
      return pcs.length > 1 ? { key: `${s.n}:${st.a}:p${q}`, label: `Part ${q + 1}`, items: [[s.n, st.a + 1, pcs[q][0], pcs[q][1]]], loop: true } : Object.assign(one(st.a), { loop: true });
    }
    if (v === 'elder') {
      // the Teacher's test: only what the question shows (the āyah given, or the start of the āyah to finish)
      if (st.phase !== 'ask') return null;
      const q = st.qs[st.q];
      return q.kind === 'finish' ? { key: `${s.n}:eld:${st.q}`, label: 'Question', items: [[s.n, q.k + 1, 0, q.cut - 1]] } : Object.assign(one(q.k), { key: `${s.n}:eld:${st.q}` });
    }
    if (v === 'mushaf') {
      // the whole sūrah starts with the Basmalah ([1, 1]); it can also be chosen on its own (sel -1)
      if (st.sel === -1) return s.opening ? { key: `${s.n}:open`, label: 'Opening', items: [[s.n, OPEN_K(s) + 1]], loop: true } : { key: `${s.n}:bism`, label: 'Bismillah', items: [[1, 1]], loop: true };
      if (st.sel != null) return Object.assign(one(st.sel), { loop: true });
      const all = many(range({ from: 0, to: s.ayat.length - 1 }), 'Whole sūrah');
      return Object.assign(all, { items: s.opening ? [[s.n, OPEN_K(s) + 1], ...all.items] : s.bism === false ? all.items : [[1, 1], ...all.items], loop: true }); // (v2.12.3: the 99 Names open with “He is Allah…”) // (no Basmalah before Al-Fātiḥah, whose first āyah it is, or before āyāt from inside a sūrah)
    }
    return null;
  }
  function updateFab() {
    const t = fabTarget();
    document.querySelectorAll('.listen').forEach((f) => {
      f.classList.toggle('show', !!t && prefs.audio);
      f.classList.toggle('playing', playing);
      f.querySelector('b').textContent = playing ? 'Stop' : 'Listen';
      if (t) f.querySelector('small').textContent = dlPct != null ? `Downloading ${dlPct}%` : t.label;
    });
    const key = t ? t.key : '';
    if (key !== fabKey && playing) {
      fabKey = key;
      stopAudio();
      return;
    }
    fabKey = key;
  }

  /* the loop button: how many times Listen plays, as a ring that empties as the plays go by */
  // beside the loop button: the recitation speed; a tap opens a quick picker right there
  const speedChip = () => {
    // a little speedometer: the needle points left when slow, right when fast
    const ang = -80 + (SPEEDS.indexOf(prefs.speed) / (SPEEDS.length - 1)) * 160,
      r = (ang * Math.PI) / 180,
      nx = (12 + 8 * Math.sin(r)).toFixed(1),
      ny = (14 - 8 * Math.cos(r)).toFixed(1);
    return `<button class="speedchip ${prefs.speed !== 1 ? 'on' : ''}" data-act="speedpop" aria-label="Recitation speed ${prefs.speed} times. Tap to change"><svg viewBox="0 2 24 16" aria-hidden="true"><path d="M3 14A9 9 0 0 1 21 14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M12 14L${nx} ${ny}" stroke="#ff7a1a" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="14" r="2" fill="currentColor"/></svg><b>${speedLabel(prefs.speed)}</b></button>`;
  };
  function showSpeed() {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card speedcard"><button class="cardx" data-act="cno" aria-label="Close">✕</button><h3>🔊 Recitation speed</h3>
      <p class="saveinfo">Slower helps with a new āyah. It changes right away, even while Listen plays.</p>${speedSlider()}</div>`;
    m.classList.add('show');
  }
  function loopBtn() {
    return `<button class="loopbtn ${loopN > 1 ? 'on' : ''}" data-act="loop" aria-label="Listen plays ${loopN === 99 ? 'again and again' : loopN === 1 ? 'once' : loopN + ' times'}. Tap to change">${loopRing()}</button>`;
  }
  function loopRing() {
    // an almost full circle with a gap at the top; while looping, it empties one step per play
    const counting = loopRun && loopRun.total > 1; // a single play doesn't count down
    const left = counting ? Math.max(0, 1 - Math.floor(loopRun.played / loopRun.per) / loopRun.total) : 1;
    const arc = (cls, len) => `<circle class="${cls}" cx="24" cy="24" r="18" pathLength="360" stroke-dasharray="${len} 400" transform="rotate(-60 24 24)"/>`;
    const n = counting ? Math.max(1, loopRun.total - Math.floor(loopRun.played / loopRun.per)) : loopN; // plays left, counting down
    return `<svg viewBox="0 0 48 48" aria-hidden="true">${arc('lr-track', 300)}${arc('lr-arc', (300 * left).toFixed(1))}${counting ? '' : '<path class="lr-tip" d="M14.8 12.1L17.8 6.9L11.8 6.8"/>'}<text x="24" y="28.6" text-anchor="middle">${n}×</text></svg>`;
  }
  function drawLoops() {
    document.querySelectorAll('.loopbtn').forEach((b) => {
      b.innerHTML = loopRing();
      b.classList.toggle('on', loopN > 1);
    });
  }

  /* ================= effects ================= */
  const fxEl = document.getElementById('fx');
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function burst(x, y, n = 18, set = ['⭐', '✨', '🌟', '💛', '🌙']) {
    if (reduceMotion) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.className = 'p';
      s.textContent = set[i % set.length];
      const ang = Math.random() * Math.PI * 2,
        dist = 80 + Math.random() * 140;
      s.style.left = x + 'px';
      s.style.top = y + 'px';
      s.style.fontSize = 18 + Math.random() * 22 + 'px';
      fxEl.appendChild(s);
      if (s.animate) {
        const dx = Math.round(Math.cos(ang) * dist),
          dy = Math.round(Math.sin(ang) * dist - 40),
          r = Math.round(Math.random() * 360 - 180);
        s.animate(
          [
            { transform: 'translate(-50%,-50%) translate(0px,0px) rotate(0deg) scale(.4)', opacity: 1 },
            { transform: 'translate(-50%,-50%) translate(' + dx + 'px,' + dy + 'px) rotate(' + r + 'deg) scale(1.1)', opacity: 0 },
          ],
          { duration: 1100, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' },
        );
      }
      setTimeout(() => s.remove(), 1200);
    }
  }
  function burstAt(el, n, set) {
    if (!el) {
      burst(innerWidth / 2, innerHeight / 2, n, set);
      return;
    }
    const r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, n, set);
  }
  function bigParty(set) {
    sfx.win();
    for (let i = 0; i < 4; i++)
      setTimeout(() => burst(innerWidth * (0.2 + 0.6 * Math.random()), innerHeight * (0.25 + 0.35 * Math.random()), 22, set), i * 220);
  }
  function wobble(el) {
    if (!el) return;
    el.classList.remove('wobble');
    void el.offsetWidth;
    el.classList.add('wobble');
    setTimeout(() => el.classList.remove('wobble'), 500);
  }
  let toastT;
  /* every card closes the way it opened: it shrinks and fades while the page behind clears (still "closed" at
     once for the game: only the look lingers for a moment) */
  function hideModal() {
    const m = document.getElementById('modal');
    if (!m.classList.contains('show')) return;
    m.classList.remove('show');
    if (reduceMotion) return;
    m.classList.add('closing');
    clearTimeout(m._closeT);
    m._closeT = setTimeout(() => m.classList.remove('closing'), 220);
  }
  // the list of worlds folds away the way it opened
  /* (v2.17.18) the world list open: the explorer on the map takes out a folded map and looks at it (it unfolds in front
     of them, under their own hands, so gloves and a watch stay on; the stick put away, eyes down); closed (or leaving
     the map, which draws the explorer afresh), it folds away */
  function mapRead(on) {
    const mex = document.querySelector('.mex'),
      svg = mex && mex.querySelector('svg.ex');
    if (!svg) return;
    let m = svg.querySelector('.ex-mapread');
    if (on) {
      mex.classList.add('reading');
      if (m) return m.classList.remove('fold');
      const hands = svg.querySelectorAll('.ex-arm-r, .ex-arm-l'),
        late = hands[hands.length - 2]; // (the hands: the last two arm groups; the sleeves come first)
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      t.setAttribute('class', 'ex-mapread');
      t.innerHTML = `<g stroke="#2b2340" stroke-width="2.2" stroke-linejoin="round">${ART.mapSheet()}</g>`;
      if (late) late.parentNode.insertBefore(t, late);
      else svg.appendChild(t);
      sfx.rustle();
    } else {
      mex.classList.remove('reading');
      if (!m || reduceMotion) return m && m.remove();
      m.classList.add('fold');
      setTimeout(() => m.classList.contains('fold') && m.remove(), 260);
    }
  }
  function closeRail(rl) {
    rl = rl || document.querySelector('.wrail.open');
    if (rl) mapRead(false);
    if (!rl) return;
    const tg = rl.querySelector('.wr-toggle');
    if (tg) tg.setAttribute('aria-expanded', 'false');
    if (reduceMotion) return rl.classList.remove('open');
    rl.classList.add('closing');
    setTimeout(() => rl.classList.remove('open', 'closing'), 200);
  }
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2800);
  }

  /* ================= helpers ================= */
  const shuffle = (a) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const toArNum = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  // the Arabic title: سورة + its name, or just the name for āyāt from inside a sūrah (آية الكرسي)
  const sTitle = (s) => (s.garden && (s.from || s.asma) ? s.ar : 'سُورَةُ ' + s.ar);
  const AR_LETTER = /[ء-يٮ-ۓۺ-ۼ]/;
  function wordsOf(ar) {
    const out = [];
    ar.split(/\s+/).forEach((t) => {
      if (!t) return;
      if (AR_LETTER.test(t) || !out.length) out.push(t);
      else out[out.length - 1] += ' ' + t;
    });
    return out;
  }
  const firstWord = (ar) => wordsOf(ar)[0];
  /* (v2.13.0) Tajwīd colours (the Grown-up Corner, off at first): tajweed.json (tools/build_tajweed.py, from
     quran-tajweed by Collin Fair, CC BY 4.0) gives each āyah's rules as [start, end, rule] over its Arabic here, whole
     letters with their marks. Colour families as in colour-coded tajwīd muṣḥafs: the madds (6, 4–5, 2/4/6, 2),
     ghunnah (with ikhfāʾ, iqlāb and idghām with ghunnah), qalqalah, and letters not pronounced (grey). Only where an
     āyah is shown to read (Look & Repeat, Read, the grown-up checks, the Teacher's questions): the word games keep
     their colour for each word's place. Loaded when first needed. */
  let TAJ = null,
    tajBusy = false;
  const TAJ_FAM = { madd_6: 'm6', madd_muttasil: 'm4', madd_munfasil: 'mp', madd_246: 'mp', madd_2: 'm2', ghunnah: 'gh', idghaam_ghunnah: 'gh', ikhfa: 'gh', ikhfa_shafawi: 'gh', iqlab: 'gh', idghaam_shafawi: 'gh', qalqalah: 'q', hamzat_wasl: 's', lam_shamsiyyah: 's', silent: 's', idghaam_no_ghunnah: 's', idghaam_mutajanisayn: 's', idghaam_mutaqaribayn: 's' };
  const TAJ_ORDER = ['m6', 'm4', 'mp', 'm2', 'gh', 'q', 's']; // (where two rules meet on a letter, the first wins)
  function loadTaj() {
    if (TAJ || tajBusy || !prefs.tajweed) return;
    tajBusy = true;
    fetch('tajweed.json')
      .then((r) => r.json())
      .then((d) => {
        TAJ = d;
        tajBusy = false;
        render();
      })
      .catch(() => (tajBusy = false));
  }
  const tajMemo = new Map();
  // the words of an āyah (as wordsOf gives them), each as HTML with its tajwīd letters coloured; null when off
  function tajWordsFor(key, ar) {
    if (!prefs.tajweed || !TAJ) return null;
    const spans = TAJ.ayat[key];
    if (!spans) return null;
    if (tajMemo.has(key + ar)) return tajMemo.get(key + ar);
    const fam = new Array(ar.length).fill('');
    spans.forEach(([b, e, r]) => {
      const f = TAJ_FAM[TAJ.rules[r]];
      for (let i = b; i < e && i < ar.length; i++) if (f && (!fam[i] || TAJ_ORDER.indexOf(f) < TAJ_ORDER.indexOf(fam[i]))) fam[i] = f;
    });
    let at = 0;
    const out = wordsOf(ar).map((w) => {
      const i0 = ar.indexOf(w, at);
      if (i0 < 0) return w;
      at = i0 + w.length;
      let html = '',
        run = '',
        rf = '';
      for (let i = i0; i < at; i++) {
        if (fam[i] !== rf) {
          if (run) html += rf ? `<span class="tj tj-${rf}">${run}</span>` : run;
          run = '';
          rf = fam[i];
        }
        run += ar[i];
      }
      return html + (run ? (rf ? `<span class="tj tj-${rf}">${run}</span>` : run) : '');
    });
    tajMemo.set(key + ar, out);
    return out;
  }
  // the colours' key, under the setting
  const TAJ_KEY = `<div class="tajkey">${[['m6', 'Madd 6'], ['m4', 'Madd 4–5'], ['mp', 'Madd 2/4/6'], ['m2', 'Madd 2'], ['gh', 'Ghunnah'], ['q', 'Qalqalah'], ['s', 'Not said']].map(([c, t]) => `<span><i class="tj-${c}"></i>${t}</span>`).join('')}</div>`;
  const tajKey = (s, k) => (s.sura || s.n) + ':' + ((s.from || 1) + k);
  const tajWords = (s, a) => {
    const k = s && !s.asma ? s.ayat.indexOf(a) : -1;
    return k < 0 ? null : tajWordsFor(tajKey(s, k), a.ar);
  };
  const tajAyah = (s, a) => {
    const t = tajWords(s, a);
    return t ? t.join(' ') : a.ar;
  };
  // the Basmalah before a sūrah: Al-Fātiḥah's first āyah, when it is the same text
  const tajBism = () => {
    const f = S.find((x) => x.sura === 1 && (x.from || 1) === 1);
    return f && f.ayat[0].ar === BISM ? tajWordsFor('1:1', BISM) : null;
  };
  /* (v2.12.1) Word Steps takes a long āyah (over PIECE_OVER words, like Āyat al-Kursī's 50) one sentence at a time:
     cut at its own pause marks (ۖ ۗ ۚ …), a short sentence joined to the next (pieces of about 4 to 10 words), a long
     one without marks cut evenly. [from, to] word ranges (to included); a short āyah is one piece. */
  const PIECE_OVER = 16;
  const pieceMemo = new Map();
  function piecesOf(a) {
    const ar = typeof a === 'string' ? a : a.ar;
    if (pieceMemo.has(ar)) return pieceMemo.get(ar);
    const W = wordsOf(ar),
      out = [];
    if (a.cuts) a.cuts.forEach((f, q) => out.push([f, (a.cuts[q + 1] || W.length) - 1])); // (v2.12.2: set by hand where an even cut would split a phrase)
    else if (W.length <= PIECE_OVER) out.push([0, W.length - 1]);
    else {
      const sent = [];
      let a = 0;
      W.forEach((w, j) => {
        if (/[\u06D6-\u06DB]/.test(w) || j === W.length - 1) {
          const len = j - a + 1,
            parts = Math.ceil(len / 10); // (a long sentence with no mark in it: even pieces)
          for (let q = 0; q < parts; q++) sent.push([a + Math.round((len * q) / parts), a + Math.round((len * (q + 1)) / parts) - 1]);
          a = j + 1;
        }
      });
      let cur = null;
      sent.forEach((x) => {
        if (cur && cur[1] - cur[0] + 1 < 4 && x[1] - cur[0] + 1 <= 10) cur[1] = x[1];
        else {
          if (cur) out.push(cur);
          cur = x.slice();
        }
      });
      const last = out[out.length - 1];
      if (last && cur[1] - cur[0] + 1 < 4 && cur[1] - last[0] + 1 <= 12) last[1] = cur[1];
      else out.push(cur);
    }
    pieceMemo.set(ar, out);
    return out;
  }
  // (v2.12.2) a piece of a long āyah as an āyah of its own for the pictures: its own pictures and caption (`bites`), or
  // its share of the āyah's
  function bite(a, q) {
    const pcs = piecesOf(a);
    if (q == null || pcs.length < 2) return a;
    const b = a.bites && a.bites[q],
      n = a.scene.length,
      from = Math.floor((q * n) / pcs.length),
      scene = b ? b.scene : a.scene.slice(from, Math.max(from + 1, Math.floor(((q + 1) * n) / pcs.length)));
    return Object.assign({}, a, { scene, hook: b ? b.hook : a.hook, twin: 0 });
  }
  // the stones of Stepping Stones and the pieces of the Picture Puzzle: an āyah each, or each piece of a long one
  function units(c) {
    const s = S[st.i],
      out = [];
    range(c).forEach((k) => {
      const pcs = piecesOf(s.ayat[k]);
      if (pcs.length < 2) out.push({ k, q: null });
      else pcs.forEach((w, q) => out.push({ k, q, w }));
    });
    return out;
  }
  const oneAyah = (us) => us.every((u) => u.k === us[0].k); // (Āyat al-Kursī: its pieces numbered 1, 2, 3…)
  const unitNum = (u, us) => (u.q == null ? String(u.k + 1) : oneAyah(us) ? String(u.q + 1) : String(u.k + 1)); // (v2.12.7: no "8·2"; the āyah's number)
  const unitName = (u, us) => (u.q == null ? `${AY(S[st.i])} ${u.k + 1}` : oneAyah(us) ? `part ${u.q + 1}` : `${AY(S[st.i])} ${u.k + 1}, part ${u.q + 1}`);
  function ctx() {
    const s = S[st.i];
    if (st.p === 'all') return { s, from: 0, to: s.ayat.length - 1, all: true };
    const P = s.P[st.p || 0];
    return { s, from: P.from, to: P.to };
  }
  function range(c) {
    const r = [];
    for (let k = c.from; k <= c.to; k++) r.push(k);
    return r;
  }
  function partOf(s, k) {
    return s.P.findIndex((P) => k >= P.from && k <= P.to);
  }
  function multi(s) {
    return s.P.length > 1;
  }
  const pnum = (p) => (p === 'all' || p == null ? 0 : p);

  function sceneHTML(a, cls = '') {
    return `<div class="scene an-${a.anim} ${cls}">${a.scene.map((e) => `<span class="e">${e}</span>`).join('')}</div>`;
  }
  const pics = (a) => `<span class="pics">${a.scene.map((e) => `<span class="e">${e}</span>`).join('')}</span>`;
  function arHTML(s, a, k, opts = {}) {
    return `<div class="ar-box">
    <div class="ar-label">${opts.label || '📖 Grown-up reads'}</div>
    <div class="ar ${opts.blur ? 'blur' : ''} ${opts.sm ? 'sm' : ''}" lang="ar" ${opts.quiet ? '' : `data-act="say" data-n="${s.n}" data-k="${k}"`}>${tajAyah(s, a)} ${s.asma ? '✦' : `﴿${toArNum(k + 1)}﴾`}</div>
    ${prefs.translit && !opts.blur ? `<div class="tr">${a.tr}</div>` : ''}
    ${prefs.meaning && !opts.blur ? `<div class="mean">💬 ${a.kid}</div>` : ''}
  </div>`;
  }
  // the action to do with the āyah (can be switched off in the Grown-up Corner)
  // the explorer's name under a title: with more than one explorer, tap it to switch (the page stays)
  const whoBtn = (prof, none) =>
    store.profiles.filter((p) => p.made).length > 1 ? `<button class="whobtn" data-act="whopick" aria-label="Switch explorer">${prof.name ? esc(prof.name) : 'Explorer'} ▾</button>` : prof.name ? esc(prof.name) : none;
  function showWho() {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card whocard"><button class="cardx" data-act="cno" aria-label="Close">✕</button><h3>Who's playing?</h3><div class="wholist">${store.profiles
      .filter((p) => p.made)
      // the same rows as the Explorers page
      .map((p) => `<div class="exrow ${p.id === store.cur ? 'on' : ''}"><button class="exsel" data-act="pickprof" data-id="${p.id}" aria-pressed="${p.id === store.cur}"><span class="phead">${explorer({ view: 'front', cls: 'mini' }, p)}</span><span><b>${p.name ? esc(p.name) : 'Explorer'}</b>${exStats(p)}</span></button></div>`)
      .join('')}</div></div>`;
    m.classList.add('show');
  }
  const LISTEN = `<button class="listen" data-act="fab" aria-label="Listen to the recitation"><span class="ic"><svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="#fff"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18.3 6.5a7.5 7.5 0 0 1 0 11"/></svg><span class="stop"></span></span><span><b>Listen</b><small></small></span></button>`;
  function bar(title, sub, to, extra) {
    if (st.ret && st.ret.view === 'house') to = 'ret'; // (v2.14.1) opened from My House: Back goes back into it
    return `<div class="bar"><button class="icon-btn" data-act="back" data-to="${to}" aria-label="Back">${ICON.back}</button>
    <div class="bar-title">${title}${sub ? `<small>${sub}</small>` : ''}</div>${extra || ''}
    ${LISTEN}${extra ? '' : '<span class="bar-sp" aria-hidden="true"></span>'}</div>`;
  }
  function coach(html, icon = '🦉', extra = '') {
    return `<div class="coach"><span class="owl">${icon}</span><div>${html}</div>${extra}</div>`;
  }
  /* one numbered dot per āyah of this part: tap one to practice that āyah (done = said already) */
  function dots(c, cur, done) {
    return `<div class="dots" role="group" aria-label="Āyāt in this part">${range(c)
      .map(
        (k) =>
          `<button class="dot ${k === cur ? 'cur' : done.includes(k) ? 'done' : ''}" data-act="ljump" data-k="${k}" aria-label="Āyah ${k + 1}"${k === cur ? ' aria-current="step"' : ''}>${k + 1}</button>`,
      )
      .join('')}</div>`;
  }
  /* Saved per-āyah progress of a part: which āyāt were said in Look & Repeat ('la') or built in Word Steps ('wa').
     Coming back resumes where the child left off. Once a part is complete, a new visit starts a fresh run. */
  function savedAyat(s, p, key) {
    const x = (P().prog[s.n] && P().prog[s.n].parts[p]) || blank(),
      P0 = s.P[p];
    const all = range({ from: P0.from, to: P0.to });
    if ((key === 'la' && x.learn) || (key === 'wa' && x.words)) return all; // finished before per-āyah saving
    return all.filter((k) => (x[key] >> (k - P0.from)) & 1);
  }
  function markAyah(s, p, key, k) {
    const x = partRec(s.n, p);
    x[key] = (x[key] | (1 << (k - s.P[p].from))) & 1023;
    save();
  }
  function startRun(s, p, key) {
    const saved = savedAyat(s, p, key),
      all = range({ from: s.P[p].from, to: s.P[p].to });
    const run = saved.length >= all.length ? [] : saved; // a finished part: practice it all again
    return { run, saved, first: all.find((k) => !run.includes(k)) };
  }
  /* the next āyah still to do after k (wrapping round), or -1 when every āyah in the part is done */
  function nextTodo(c, k, done) {
    const todo = range(c).filter((x) => !done.includes(x));
    if (!todo.length) return -1;
    const after = todo.find((x) => x > k);
    return after != null ? after : todo[0];
  }
  function tag(s, k) {
    const a = s.ayat[k];
    return `<span class="ayah-tag"><span class="num">${ayNo(s, k)}</span>${a.hook}</span>${a.twin ? `<span class="twin">👯 twin of #${ayNo(s, a.twin - 1)}</span>` : ''}`;
  }
  function partLabel(s, p) {
    const P = s.P[p];
    return `Part ${p + 1} · āyāt ${ayNo(s, P.from)}–${ayNo(s, P.to)}`;
  }
  // chain now? after every new āyah from the second one on, or after every 3, 4 or 5 (and always at the last one).
  // (v2.12.2) Not when only one more āyah (or a third of a chain) is left after it: that one joins this chain at the
  // end, so 7 āyāt chained every 3 are chained at 3 and then at 7, not at 3, 6 and 7.
  function chainNow() {
    const c = ctx(),
      at = st.a - c.from + 1,
      slack = prefs.chain >= 3 ? Math.max(1, Math.floor(prefs.chain / 3)) : 0;
    return chainList().length > 1 && ((at % prefs.chain === 0 && c.to - st.a > slack) || st.a === c.to);
  }
  function chainList() {
    const c = ctx();
    const L = [];
    if (!c.all && st.p > 0) L.push(c.from - 1);
    for (let k = c.from; k <= st.a; k++) L.push(k);
    return L;
  }
  function toyBtn(s) {
    return s.toy ? `<button class="toy" data-act="toy" aria-label="Tap the ${s.toy[0]}">${s.toy[0]}<small>tap!</small></button>` : '';
  }

  /* ================= hearts (review games) ================= */
  // both quests (Look & Repeat and Word Steps) done: the review games then have hearts
  function learned() {
    const s = S[st.i];
    const r = P().prog[s.n];
    if (!r) return false;
    const both = (x) => !!(x && x.learn && x.words);
    if (st.p === 'all') return r.parts.every(both);
    return both(r.parts[pnum(st.p)]);
  }
  const heartsOn = () => prefs.hearts && ['path', 'order'].includes(st.view) && st.hearts != null && learned();
  function heartsBar() {
    if (!heartsOn()) return '';
    const all = st.maxH || 3;
    // a little explorer face that gets worried as the hearts run out
    const mood = st.hearts <= 1 || P().lost.length ? 'sad' : '';
    return `<div class="hearts" aria-label="${st.hearts} of ${all} hearts left"><span class="phead hface">${explorer({ cls: 'mini', mood })}</span>${Array.from({ length: all }, (_, j) => `<span class="hrt ${j < st.hearts ? '' : 'gone'}">${ART.heart(j < st.hearts)}</span>`).join('')}</div>`;
  }
  /* a mistake in a review game: lose a heart; at zero, drop the newest item here */
  // the hearts left in a review game stay with it until it's finished (or the app is closed): stepping out to the
  // sūrah or the map and back in doesn't refill them (v2.9.4). Kept in memory only, never saved.
  const heartsLeft = {};
  const heartKey = (view, i, p) => P().id + ':' + view + ':' + i + ':' + p;
  const heartsFor = (view, i, p) => {
    const h = heartsLeft[heartKey(view, i, p)];
    return h > 0 ? Math.min(h, maxHearts(P())) : maxHearts(P());
  };
  function loseHeart() {
    if (!heartsOn()) return false;
    st.hearts = Math.max(0, st.hearts - 1);
    if (st.hearts > 0) heartsLeft[heartKey(st.view, st.i, st.p)] = st.hearts;
    else delete heartsLeft[heartKey(st.view, st.i, st.p)]; // (out of hearts: the next try starts full)
    sfx.heart();
    const hs = $app.querySelectorAll('.hearts .hrt');
    const el = hs[st.hearts];
    if (el) {
      el.classList.add('gone', 'pop');
      el.innerHTML = ART.heart(false);
      burstAt(el, 6, ['💔', '✨']);
    }
    const face = $app.querySelector('.hearts .hface');
    if (face && st.hearts <= 1) face.innerHTML = explorer({ cls: 'mini', mood: 'sad' });
    if (st.hearts === 0) setTimeout(dropItem, 650);
    return true;
  }
  function dropItem() {
    const prof = P(),
      s = S[st.i];
    const restart = { view: st.view, i: st.i, p: st.p, L: st.L };
    const cand = prof.items.filter((id) => !isLost(id)).slice(-1)[0];
    // a broken heart marks this sūrah on the map until a review game here is finished
    if (!prof.fix.includes(s.n)) prof.fix.push(s.n);
    // and its campfire goes down to Low, or out if it was low already (v2.9.0), until a review game here relights it
    const f0 = fireOf(s, prof);
    lowFire(s, prof);
    const down = f0 > fireOf(s, prof) ? `<div class="dropfire">${fireRise(f0, fireOf(s, prof))}</div>` : '';
    save();
    let body;
    if (cand) {
      prof.lost.push({ id: cand, n: s.n });
      save();
      body = `<div class="dropscene"><div class="dropex">${explorer({ view: 'front' })}</div><div class="dropit">${itemPic(cand)}</div></div>
      <h3>Oh no! Your ${itemName(cand)} fell off!</h3>
      <p class="saveinfo">It's waiting for you at <b>${s.name}</b> on the map. Finish a review game there to get it back and cheer your explorer up!</p>`;
    } else {
      body = `<div class="dropit">💪</div><h3>Out of hearts!</h3><p class="saveinfo">That's okay, we learn by trying. Let's try again!</p>`;
    }
    stopAudio();
    pendingRestart = restart;
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card dropcard">${body}${down}<div class="row"><button class="btn wide" data-act="dropnext">Next time</button><button class="btn go wide" data-act="retry">🔁 Try again</button></div></div>`;
    m.classList.add('show');
  }
  let pendingRestart = null;
  // out of hearts, "Next time": back to the sūrah's page (what fell waits there)
  function dropNext() {
    hideModal();
    pendingRestart = null;
    toSurah();
  }
  function restartActivity(r) {
    st.i = r.i;
    st.p = r.p;
    if (r.view === 'path') startPath();
    else if (r.view === 'order') startOrder();
  }

  /* ================= state, scenes & render ================= */
  const $app = document.getElementById('app');
  const $bg = document.getElementById('bg');
  let st = { view: 'splash' };
  let arriving = ''; // the screen just left, while the new one is drawn
  let mapCtl = null;
  function go(view, params = {}) {
    if (st.view === 'car' && view !== 'car') carPause(), (car.pl = false); // (v2.18.0; v2.18.6: the playlist folds away too)
    // (v2.15.6) asleep in My House, a sūrah opened (or Read): up and off to it (back to bed after, if they like)
    if (['surah', 'learn', 'words', 'path', 'order', 'mushaf', 'elder'].includes(view) && houseAsleep()) houseSleep(false);
    // (v2.12.0) a stop's page or game: the map behind it is its own (the Garden's, or Juz ʿAmma's)
    if (params.i != null && S[params.i] && ['surah', 'learn', 'words', 'path', 'order', 'mushaf', 'done'].includes(view)) inGarden = !!S[params.i].garden;
    if (view === 'map' && ['surah', 'done', 'learn', 'words', 'path', 'order', 'mushaf'].includes(st.view)) setTimeout(maybeElder, 1400);
    if (view === 'map' && !noExplorers() && P().made && !begun(P())) setTimeout(maybeIntro, 900);
    if (view === 'map' && relit) setTimeout(flareFire, 1100); // a campfire just relit flares up
    if (view === 'map') setTimeout(maybeFestive, 1600); // a special day: a greeting and its sticker
    if (view !== 'map') windG = null; // (v2.16.0: leaving the map ends the windmill's game)
    if (view === 'map') setTimeout(maybeWind, 3200); // (v2.16.0: once a week the wind blows)
    if (view !== 'map') riddleOn = null; // (a riddle is looked for on the map; leaving it puts it back in the journal)
    if (view === 'map' && ['done', 'surah', 'path', 'order', 'learn', 'words', 'summit'].includes(st.view)) setTimeout(maybeStranger, 900);
    // leaving My Explorer: everything new there has been seen
    if (st.view === 'bag' && view !== 'bag' && P().fresh.length) {
      P().fresh = [];
      save();
    }
    document.querySelectorAll('.drag-ghost, .wghost').forEach((g) => g.remove()); // a piece being dragged never follows to a new screen (v2.16.17: nor a windmill sign)
    // setting out from the map or the journal for a sūrah beyond a bridge he keeps: he meets you there first
    if (view === 'surah' && ['map', 'journal'].includes(st.view) && S[params.i]) {
      const gate = strangerGate(P(), worldOf(S[params.i]));
      if (gate != null) return startStranger(gate, Object.assign({ view: 'surah' }, params));
    }
    oopsAt = 0; // (a new screen: a frog's misstep there is a new one)
    arriving = st.view !== view ? st.view : ''; // (the start screen and the map arrive with their own animation)
    st = Object.assign({ view }, params);
    if (GAMES.includes(view)) st.starsBefore = starsOf(S[st.i]); // a first finish (a new star) always brings a gift (v2.12.1: in the Garden too)
    render(true);
    arriving = '';
    if (view === 'splash' || view === 'map') maybeForce();
    if (view !== 'splash' && justUpdated) {
      justUpdated = false; // the "Updated to …" note has been seen
      try {
        localStorage.setItem(VER_SEEN, VERSION);
      } catch (e) {}
    }
  }
  const GAMES = ['learn', 'words', 'path', 'order'];
  let sceneKeyNow = '',
    sceneSky = '#bfe6ff'; // the top of the world's sky behind the screen
  /* The phone's own bars blend in: the status bar takes the color at the top of each screen (theme-color),
     and the page paints behind both bars in the screen's own colors (see body::before and --pagebg). */
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function setTopColor(c) {
    if (themeMeta && themeMeta.getAttribute('content') !== c) themeMeta.setAttribute('content', c);
    document.documentElement.style.setProperty('--topbar', c); // (v2.12.7: the strip behind the status bar, a solid color)
  }
  const SPLASH_SKY = ['#7fc8ff', '#0d0f33'], // the start screen's sky (art.js lhq-g-sky / lhq-g-skyn), day / night
    SPLASH_GROUND = ['#967d80', '#584e69']; // and the shaded ledge at its bottom
  function blendBars() {
    const night = isNight(),
      hasBar = !!$app.querySelector('.bar');
    document.body.classList.toggle('hasbar', hasBar);
    if (st.view === 'splash' || st.view === 'summit') {
      setTopColor(SPLASH_SKY[+night]);
      document.documentElement.style.setProperty('--pagebg', SPLASH_GROUND[+night]);
    } else if (st.view === 'bedtime') {
      setTopColor('#0d1033'); // (v2.13.0: the night sky over the campfire)
      document.documentElement.style.setProperty('--pagebg', '#151a3d');
    } else if (st.view === 'tree' || st.view === 'yard') {
      setTopColor(night ? '#141a3f' : '#8fd0ff'); // (my tree's sky, right up under the status bar)
      document.documentElement.style.setProperty('--pagebg', night ? '#4d8456' : '#69bb59'); // (the grass, darker at night)
    } else if (st.view === 'easel' || st.view === 'scrap') {
      setTopColor(night ? '#25233b' : '#fbf3e4'); // (v2.16.2: their bars are solid, the status bar the same colour)
      document.documentElement.style.setProperty('--pagebg', st.view === 'easel' ? '#efe1c8' : '#fffaf0');
    } else if (st.view === 'map') {
      const g = ART.WORLDS[0]; // the map's bottom is the first world's meadow
      document.documentElement.style.setProperty('--pagebg', night && g.dim ? g.dim.ground[1] : g.ground[1]);
    } else setTopColor(hasBar ? mixHex(sceneSky, night ? '#0e0f2d' : '#cdebff', 0.86) : sceneSky); // the top bar (--barbg) over the sky
  }
  /* the living background behind lessons: the world's sky, a strip of ground with props, gentle motion */
  function setScene(wi) {
    const night = isNight();
    // text that sits right on the world (not on a card) is dark on a light sky and light on a dark one
    const sky = wi == null ? null : night && ART.WORLDS[wi].dim ? ART.WORLDS[wi].dim.sky : ART.WORLDS[wi].sky;
    document.documentElement.dataset.scn = (sky ? (lumHex(sky[0]) + lumHex(sky[1])) / 2 < 0.36 : night) ? 'dark' : 'light';
    const key = wi == null ? 'none' : wi + (night ? 'n' : 'd');
    if (key === sceneKeyNow) return;
    sceneKeyNow = key;
    if (sky) sceneSky = sky[0];
    // what shows past the end of the page on a phone: the ground of this world
    const gw = ART.WORLDS[wi == null ? 0 : wi];
    document.documentElement.style.setProperty('--pagebg', night && gw.dim ? gw.dim.ground[1] : gw.ground[1]);
    if (wi == null) {
      $bg.innerHTML = '';
      return;
    }
    const w = ART.WORLDS[wi],
      pl = night && w.dim ? Object.assign({}, w, w.dim) : w;
    const names = (ART.PROPS_BY_WORLD[wi] || []).filter((nm) => nm !== 'peak-summit');
    const props = [0, 1, 2, 3, 4]
      .map((j) => {
        const name = names[(j * 3 + wi) % names.length];
        const svg = (name && ART.props[name]) || '';
        const left = [3, 22, 70, 88, 48][j],
          size = [80, 54, 64, 86, 40][j],
          hgt = /viewBox="0 0 100 150"/.test(svg) ? size * 1.5 : size;
        return svg ? `<div class="scn-prop" style="left:${left}%;width:${size}px;height:${hgt}px">${svg}</div>` : '';
      })
      .join('');
    $bg.innerHTML = `<div class="scn" style="--sky0:${pl.sky[0]};--sky1:${pl.sky[1]};--g0:${pl.ground[0]};--g1:${pl.ground[1]}">
      <div class="scn-sky"></div><div class="scn-amb">${ART.ambient(wi)}</div>
      <div class="scn-ground"><svg viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 26 C60 8 120 8 180 22 S300 40 400 14 V60 H0Z" fill="${pl.ground[0]}"/><path d="M0 40 C80 26 150 30 230 40 S340 50 400 34 V60 H0Z" fill="${pl.ground[1]}"/></svg>${props}</div></div>`;
  }
  /* Update the page in place: keep the elements that stay the same and change only what differs, so a tap
     that changes one word or one bubble doesn't replay the screen's entrance or flash the page. */
  function morph(from, to) {
    if (from.nodeType !== to.nodeType || from.nodeName !== to.nodeName) {
      from.replaceWith(to);
      return;
    }
    if (from.nodeType === 3 || from.nodeType === 8) {
      if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
      return;
    }
    if (from.nodeType !== 1) return;
    for (const a of [...from.attributes]) if (!to.hasAttribute(a.name)) from.removeAttribute(a.name);
    for (const a of [...to.attributes]) if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value);
    if (from.nodeName === 'INPUT' && from !== document.activeElement && from.value !== to.value) from.value = to.value;
    if (from.id === 'map') return; // the map draws itself (js/map.js)
    morphKids(from, to);
  }
  function morphKids(from, to) {
    const a = [...from.childNodes],
      b = [...to.childNodes];
    b.forEach((nb, j) => {
      if (a[j]) morph(a[j], nb);
      else from.appendChild(nb);
    });
    for (let j = b.length; j < a.length; j++) a[j].remove();
  }
  let drawn = '',
    lastAyah = null; // the āyah drawn last (Look & Repeat, Word Steps), to slide the next one in
  function render(scroll) {
    if (mapCtl && st.view !== 'map') {
      mapCtl.destroy();
      mapCtl = null;
      document.body.classList.remove('busy'); // a walk on the map can't finish now
    }
    document.body.className = 'v-' + st.view + (riddleOn && st.view === 'map' ? ' riddling' : ''); // (riddling: the map's own parts can be tapped)
    const s = S[st.i];
    if (st.view === 'splash' || st.view === 'map' || st.view === 'summit') setScene(null);
    else if (s && st.i != null && !['settings', 'bag', 'create', 'show'].includes(st.view)) setScene(worldOf(s));
    else setScene(worldOf(S[P().at] || S[0]));
    // (v2.16.16) a screen that fails to draw never leaves a blank page: the map instead, and a note (and it's logged)
    let out;
    try {
      out = V[st.view]();
    } catch (err) {
      console.error('render', st.view, err);
      if (st.view === 'map' || st.view === 'splash') throw err;
      st = { view: 'map' };
      document.body.className = 'v-map';
      setScene(null);
      out = V.map();
      setTimeout(() => toast('Oops, that page had a hiccup. Back on the map.'), 300);
    }
    const fest = festiveBar(),
      // (special days: a garland, v2.9.0; v2.12.7: on the start screen inside it, so the "Updated" note covers it)
      html = st.view === 'splash' && fest ? out.replace(/(<div class="splash[^>]*>)/, (m) => m + fest) : out + fest,
      key = st.view + ':' + st.i + ':' + st.p + ':' + (st.L || '');
    // the map is always drawn afresh: it adds elements of its own (the horizon) that an in-place update
    // would mistake for the map itself, leaving a blank map after, say, the last gift was opened there
    if (key === drawn && st.view !== 'map') {
      const t = document.createElement('template');
      t.innerHTML = html;
      morphKids($app, t.content);
    } else $app.innerHTML = html;
    drawn = key;
    if (st.view === 'map') {
      mountMap();
      if (windG) windPaint(); // (v2.16.0: the signs the wind blew off stay off)
    }
    else if (scroll) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      requestAnimationFrame(() => window.scrollTo(0, 0)); // (v2.16.17: and again, past anything still scrolling)
    }
    if (st.view === 'surah') showSelectedCheckpoint();
    if (st.view === 'tree') placeSun();
    if (st.view === 'house') houseMount(); // (v2.14.4)
    if (st.view === 'easel') easelMount(); // (v2.15.0)
    if (st.view === 'scrap') scrapMount(); // (v2.16.0)
    if (st.view === 'car') carMount(); // (v2.18.0)
    if (st.view === 'yard') yardMount(); // (v2.15.0)
    // a new āyah in Look & Repeat or Word Steps slides in from its side, however it came (a swipe, a popped bubble,
    // its number, Next), like turning a page (v2.9.4)
    const ak = st.view + ':' + st.i + ':' + st.p;
    if ((st.view === 'learn' || st.view === 'words') && lastAyah && lastAyah.k === ak && typeof st.a === 'number' && lastAyah.a !== st.a)
      slideIn($app.querySelector(st.view === 'learn' ? '.lcard' : '.wstage'), st.a > lastAyah.a ? 1 : -1);
    lastAyah = { k: ak, a: st.a };
    if (st.view === 'path') {
      showStoneSet(false);
      placeTap();
    }
    blendBars();
    if (st.view === 'bag') {
      // keep the chosen category in view in its sideways row
      const tabs = document.getElementById('wtabs'),
        on = tabs && tabs.querySelector('.wtab.on');
      if (on) {
        const r = on.getBoundingClientRect(),
          box = tabs.getBoundingClientRect();
        if (r.left < box.left || r.right > box.right) tabs.scrollLeft += r.left - box.left - (box.width - r.width) / 2;
      }
      scrollCue(tabs); // arrows while there are more categories to either side
    }
    updateFab();
  }
  const V = {};

  /* ---------- SPLASH ---------- */
  V.splash = () => {
    const prof = P(),
      started = !noExplorers() && prof.made && begun(prof),
      days = streakNow(prof);
    // back from the world: the picture zooms back out (the reverse of Continue); from elsewhere, a fade
    return `<div class="splash ${arriving === 'map' ? 'returning' : arriving ? 'arrive' : ''}">
    <div class="sp-art">${ART.splash(prof.look, Object.assign(drawnOutfit(prof), pinned(prof)), { night: isNight(), mood: prof.lost.length ? 'sad' : '' })}</div>
    <div class="sp-top">
      <button class="verchip ${upd.available ? 'ready' : ''}" data-act="updates" aria-label="Version and updates">v${VERSION}${upd.available ? ' · Update ✨' : ''}</button>
      <span class="sp-tr">${days >= 1 ? `<button class="icon-btn streakbtn" data-act="streak" aria-label="${days} ${days === 1 ? 'day' : 'days'} on the trail">🏃<b>${days}<small>${days === 1 ? 'day' : 'days'}</small></b></button>` : ''}${FS_OK && !STANDALONE ? `<button class="icon-btn" data-act="fs" aria-label="${fsNow() ? 'Exit fullscreen' : 'Fullscreen'}">${fsNow() ? ICON.fsOut : ICON.fsIn}</button>` : ''}<button class="icon-btn" data-act="settings" aria-label="Grown-up corner">${ICON.gear}</button></span>
    </div>
    ${installBar()}
    <div class="sp-bottom">
      <h1 class="sp-title">Little Hafiz Quest</h1>
      <p class="sp-sub">Juz ‘Amma by heart · 37 sūrahs to the summit</p>
      <button class="btn gold sp-begin" data-act="begin">${started ? 'Continue the quest ▶' : 'Begin the quest ▶'}</button>
      ${
        noExplorers()
          ? '<button class="pchip" data-act="newprof"><span class="phead">➕</span>Add explorer<small>to start</small></button>'
          : `<button class="pchip exbtn" data-act="explorers" aria-label="Explorers: switch, add, share and sync"><span class="phead">${explorer({ view: 'front', cls: 'mini' })}</span><span class="exb-tx"><b>${prof.name ? esc(prof.name) : 'Explorer'}</b><small>Explorers · switch, add, share &amp; sync</small></span><span class="exb-go">›</span></button>`
      }
    </div>
    ${justUpdated ? `<div class="updnote"><b>✨ Updated to v${VERSION}</b>${notesHTML(VERSION, updatedFrom)}<button class="updx" data-act="updok" aria-label="Close">✕</button></div>` : ''}
  </div>`;
  };

  /* ---------- THE SUMMIT: every sūrah once / three stars each / every star ---------- */
  V.summit = () => {
    const prof = P(),
      f = st.feats || [];
    const best = f.includes('all') ? 'all' : f.includes('three') ? 'three' : 'once';
    const title = { once: 'You reached the summit!', three: 'Three stars in every sūrah!', all: 'Every single star!' }[best];
    const sub = {
      once: 'A star in every sūrah of Juz ‘Amma. MāshāAllāh!',
      three: 'You climbed the whole mountain with three stars in every sūrah. MāshāAllāh!',
      all: 'You collected every star in Juz ‘Amma. That is truly amazing. MāshāAllāh!',
    }[best];
    const gifts = f.map((k) => `<span class="sgift">${itemPic(FEAT_ITEM[k].id)}<small>${itemName(FEAT_ITEM[k].id)}</small></span>`).join('') +
      (f.includes('once') ? `<span class="sgift">${itemPic(STAFF)}<small>${itemName(STAFF)}</small></span>` : '');
    return `<div class="splash summit">
    <div class="sp-art">${ART.splash(prof.look, Object.assign(wornOutfit(prof), pinned(prof)), { night: isNight(), climb: true, still: reduceMotion })}</div>
    <div class="sm-card ${reduceMotion ? 'now' : ''}">
      <h2>🏔️ ${title}</h2>
      <p>${sub}</p>
      <div class="sgifts">${gifts}${f.includes('once') ? `<span class="sgift">${ART.sticker('star')}<small>Every treasure and sticker</small></span>` : ''}</div>
      <button class="btn gold wide" data-act="summitok">🎁 Open your gifts!</button>
    </div>
  </div>`;
  };

  /* ---------- MAKE YOUR EXPLORER ---------- */
  /* Name, then three clearly separate groups: skin tone (little faces), hair style, and hair or hijab
     color (little heads wearing that color), so it is obvious which picker changes what. */
  const SWATCH_SKIN = '#f6c49c';
  function swatchArt(kind, c) {
    const ink = 'stroke="#2b2340" stroke-width="2.4" stroke-linejoin="round"';
    const face = (sk) =>
      `<circle cx="20" cy="22" r="13" fill="${sk}" ${ink}/><circle cx="15.5" cy="22" r="1.8" fill="#2b2340"/><circle cx="24.5" cy="22" r="1.8" fill="#2b2340"/><path d="M16.5 27q3.5 3 7 0" fill="none" ${ink}/>`;
    let m;
    if (kind === 'hijab') m = `<path d="M5 34C3 16 10 6 20 6s17 10 15 28Z" fill="${c}" ${ink}/><ellipse cx="20" cy="22" rx="9.5" ry="10" fill="${SWATCH_SKIN}" ${ink}/><circle cx="16.6" cy="22" r="1.6" fill="#2b2340"/><circle cx="23.4" cy="22" r="1.6" fill="#2b2340"/>`;
    else if (kind === 'tee') m = `<path d="M7 13L15 7Q20 10 25 7L33 13L29 19L26 17V34H14V17L11 19Z" fill="${c}" ${ink}/>`;
    else if (kind === 'legs') m = `<path d="M11 6H29L31 34H23.5L20 17L16.5 34H9Z" fill="${c}" ${ink}/>`;
    else if (kind === 'feet') m = `<path d="M6 30C5 22 10 18 17 18C24 18 28 21 28 26L34 27C36 28 36 33 33 33L9 33C7 33 6 32 6 30Z" fill="${c}" ${ink}/>`;
    else m = face(SWATCH_SKIN) + `<path d="M6.5 22C5 12 11 6 20 6s15 6 13.5 16c-2-5-4-6-6-7q-3 3-7.5 0q-4.5 3-7.5 0c-2 1-4 2-6 7Z" fill="${c}" ${ink}/>`;
    return `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">${m}</svg>`;
  }
  function lookControls(prof) {
    const L = prof.look;
    const sw = (k, list, kind, label) =>
      `<div class="swatches">${list.map((c, j) => `<button class="swatch2 ${(L[k] || 0) === j ? 'on' : ''}" data-act="look" data-k="${k}" data-v="${j}" aria-label="${label} ${j + 1}" aria-pressed="${(L[k] || 0) === j}">${swatchArt(kind, c)}</button>`).join('')}</div>`;
    const hairs = ART.LOOKS.hairFor[ART.isGirl(L) ? 'girl' : 'boy']
      .map(
        (h) =>
          `<button class="hairpick ${L.hair === h ? 'on' : ''}" data-act="look" data-k="hair" data-v="${h}" aria-label="${h}" aria-pressed="${L.hair === h}">${ART.explorer(Object.assign({}, L, { hair: h }), {}, { view: 'front', cls: 'mini' })}</button>`,
      )
      .join('');
    // faces: the explorer's own face (with their hair), the way hair styles are picked, so it is choosing a
    // character rather than a color
    const faces = ART.LOOKS.skin
      .map(
        (_, j) =>
          `<button class="hairpick ${L.skin === j ? 'on' : ''}" data-act="look" data-k="skin" data-v="${j}" aria-label="Skin tone ${j + 1}" aria-pressed="${L.skin === j}">${ART.explorer(Object.assign({}, L, { skin: j }), {}, { view: 'front', cls: 'mini' })}</button>`,
      )
      .join('');
    const hij = L.hair === 'hijab';
    return `<div class="lookbox">
      <label class="lk"><span>Name</span><input id="exname" class="namein" maxlength="16" autocomplete="off" placeholder="Your name" value="${esc(prof.name)}"></label>
      <div class="lkgroup"><div class="lkh">🧒 Boy or girl</div><div class="kidpick">${[
        ['boy', '👦 Boy'],
        ['girl', '👧 Girl'],
      ]
        .map(([v, t]) => `<button class="btn small ${(ART.isGirl(L) ? 'girl' : 'boy') === v ? 'on' : ''}" data-act="look" data-k="kid" data-v="${v}" aria-pressed="${(ART.isGirl(L) ? 'girl' : 'boy') === v}">${t}</button>`)
        .join('')}</div></div>
      <div class="lkgroup"><div class="lkh">🙂 Face</div><div class="hairs">${faces}</div></div>
      <div class="lkgroup"><div class="lkh">💇 Hair style</div><div class="hairs">${hairs}</div></div>
      <div class="lkgroup"><div class="lkh">🎨 ${hij ? 'Hijab color' : 'Hair color'}</div>${hij ? sw('hijabColor', ART.LOOKS.hijabColor, 'hijab', 'Hijab color') : sw('hairColor', ART.LOOKS.hairColor, 'hair', 'Hair color')}</div>
      <div class="lkgroup"><div class="lkh">👕 Comfy shirt</div>${sw('tee', ART.TEES, 'tee', 'Shirt color')}</div>
      <div class="lkgroup"><div class="lkh">👖 Comfy pants</div>${sw('legs', ART.LEGS, 'legs', 'Pants color')}</div>
      <div class="lkgroup"><div class="lkh">👟 Comfy shoes</div>${sw('feet', ART.FEET, 'feet', 'Shoe color')}</div>
    </div>`;
  }
  // Make (or change) your explorer: the same page as My look in My Explorer (Done at the top right, the explorer
  // always in view, only the choices below scroll); back from a brand-new explorer leaves without keeping them
  V.create = () => {
    const prof = P();
    return `<div class="screen bagscr createscr">
    ${bar(st.first ? 'Make your explorer!' : 'Change your explorer', '', prof.made ? (st.back === 'explorers' ? 'explorers' : 'bag') : 'new', `<button class="mebtn on" data-act="made">${st.first ? 'Let’s go ▶' : '✓ Done'}</button>`)}
    <div class="wd-stage"><button class="wd-ex" data-act="exmove" aria-label="Tap your explorer">${explorer({ view: 'front' })}</button></div>
    <div class="wbody"><div class="wscroll-v">${lookControls(prof)}</div></div>
  </div>`;
  };

  // leave "make your explorer" without keeping the new, unfinished explorer
  function cancelNew() {
    const p = P();
    if (p && !p.made) {
      store.profiles = store.profiles.filter((x) => x.id !== p.id);
      store.cur = store.profiles.length ? store.profiles[0].id : '';
      save();
    }
    go('splash');
  }

  /* ---------- THE QUEST MAP ---------- */
  function surahStatus(i) {
    const s = S[i],
      prof = P();
    return {
      stars: surahStars(s),
      max: surahMax(s),
      done: surahDone(s),
      gold: surahStars(s) >= surahMax(s),
      started: surahStars(s) > 0,
      gift: false,
      lost: prof.lost.filter((x) => x.n === s.n).map((x) => x.id),
      fix: prof.fix.includes(s.n),
      fire: fireOf(s, prof),
    };
  }
  function suggestIdx() {
    const i = J.findIndex((s) => !surahStars(s)); // one star is enough to move on
    return i < 0 ? J.length - 1 : i;
  }
  V.map = () => {
    const prof = P();
    return `<div class="mapscr ${arriving && arriving !== 'splash' ? 'arrive' : ''}">
    <div class="hud">
      <button class="icon-btn" data-act="home" aria-label="Back to the start">${ICON.home}</button>
      ${inGarden ? `<button class="hud-stars hud-sur" data-act="progress" data-t="garden" aria-label="The Hidden Garden: ${gardenProgress(prof).n} of ${GS.length} memorized">🏮 <b>${gardenProgress(prof).n}</b><small>/${GS.length}</small></button>
      <button class="hud-stars" data-act="progress" data-t="gstars" aria-label="Garden stars: ${gardenStars(prof)} of ${GARDEN_MAX}">⭐ <b>${gardenStars(prof)}</b><small>/${GARDEN_MAX}</small></button>` : `<button class="hud-stars hud-sur" data-act="progress" data-t="surahs" aria-label="Sūrahs done: ${doneSurahs()} of ${J.length}">📖 <b>${doneSurahs()}</b><small>/${J.length}</small></button>
      <button class="hud-stars" data-act="progress" data-t="stars" aria-label="Stars: ${totalStars()} of ${MAX_STARS}">⭐ <b>${totalStars()}</b><small>/${MAX_STARS}</small></button>`}
      ${giftIcon(prof)}
      <button class="icon-btn hud-bag hud-me" data-act="bag" aria-label="My explorer: dress up, collection and achievements"><span class="phead">${explorer({ cls: 'mini' })}</span>${prof.fresh.length ? NEWDOT : ''}</button>
    </div>
    <button class="wr-toggle jbtn" data-act="journal" aria-label="My journal: ${prof.found.length} of ${JKEYS.size} found">${BOOK_IC}<span class="wr-cur">Journal</span>${riddleOpen(prof) ? NEWDOT : ''}</button>
    <button class="wr-toggle cbtn" data-act="car" aria-label="Listen mode: whole sūrahs, one after another">${WHEEL_IC}<span class="wr-cur">Listen</span></button>
    <button class="wr-toggle tbtn" data-act="tree" aria-label="My tree"><span class="tbtn-ic">${ART.props['meadow-tree'] || '🌳'}</span><span class="wr-cur">My Tree</span></button>
    ${bedtimeOpen() ? `<button class="mmoon" data-act="bedtime" aria-label="Bedtime by the campfire"><span class="mm-moon">${MOON_IC}</span><i class="mz">z</i><i class="mz">z</i><i class="mz">z</i></button>` : ''}
    ${heroReady(prof) && prefs.teacher ? `<div class="mapfoot"><button class="btn small eldtest" data-act="challenge" aria-label="Take your Teacher’s test"><span class="eldtest-ic">${elderArt('')}</span>Test</button></div>` : ''}
    ${riddleBar()}
    <div id="map" class="mroot"></div>
  </div>`;
  };
  // (v2.12.0) the Hidden Garden: its own map, through the gate by the summit (and back through the gate at its start)
  let inGarden = false;
  const gardenProgress = (prof) => {
    const done = GS.filter((s) => surahDone(s, prof)).length;
    return { frac: done / GS.length, done: done === GS.length, gold: GS.every((s) => surahStars(s, prof) >= surahMax(s)), n: done };
  };
  const juzWorldProgress = (wi) => {
    const list = J.filter((s) => worldOf(s) === wi);
    const done = list.filter((s) => surahDone(s)).length;
    // green: every sūrah memorized; golden: every star in every sūrah
    return { frac: done / list.length, done: done === list.length, gold: list.every((s) => surahStars(s) >= surahMax(s)) };
  };
  function mountMap() {
    if (mapCtl) {
      mapCtl.destroy(); // re-drawing the map (after a gift, a setting…) replaces the old one
      document.body.classList.remove('busy'); // and ends any walk on it
    }
    const prof = P();
    if (inGarden) return mountGarden(prof);
    const reached = Math.max(prof.at, ...J.map((s, i) => (surahStars(s) > 0 ? i : 0)));
    mapCtl = MAP.mount(document.getElementById('map'), {
      surahs: J,
      worlds: WORLDS,
      art: ART,
      night: isNight(),
      current: prof.at,
      focus: st.focusTop ? J.length - 1 : undefined, // (back from the Garden: at the summit)
      gate: { at: 'summit', act: 'garden', label: 'The Hidden Garden' },
      railExtra: [{ pos: 'top', act: 'garden', w: GARDEN_W, num: GARDEN_W + 1, name: GARDEN_NAME, art: GARDEN_W, icon: 'garden-pavilion', pr: gardenProgress(prof) }],
      reached,
      suggest: suggestIdx(),
      status: surahStatus,
      explorerSVG: () => explorer({ view: 'front' }),
      // everyone else on this phone, standing in the world of the sūrah they're on
      others: store.profiles
        .filter((p) => p.id !== store.cur && p.made)
        .map((p) => ({ id: p.id, name: p.name ? esc(p.name) : 'Explorer', svg: explorer({ view: 'front' }, p), wi: Math.max(0, worldOf(S[p.at] || S[0])) }))
        .concat(prefs.teacher ? [{ id: 'elder', name: 'Your Teacher', svg: elderArt(''), wi: elderWorld(), elder: true }] : []),
      worldIcon: (wi) => WORLD_ICON[wi],
      // what the Wise Elder throws in each world (so the explorer can dress for it)
      worldThrows: (wi) => (prefs.teacher ? worldThrowIcons(wi) : ''),
      onWorld: (wi) => {
        const w = ART.WORLDS[wi];
        setTopColor(isNight() && w.dim ? w.dim.sky[0] : w.sky[0]); // the status bar follows the world in view
      },
      worldProgress: juzWorldProgress,
    });
    warmTree();
  }
  /* (v2.12.1) Going through the gate: it swings open, the map zooms into it while a glow fills the screen (petals
     going in, snowflakes coming back out), and the other map comes up through it. From the worlds list, the same
     from the middle of the screen. */
  function gardenTrip(into, gate) {
    if (document.body.classList.contains('busy')) return;
    sfx.whoosh ? sfx.whoosh() : sfx.tap();
    const r = gate && gate.getBoundingClientRect(),
      x = r && r.bottom > 0 && r.top < innerHeight ? r.left + r.width / 2 : innerWidth / 2,
      y = r && r.bottom > 0 && r.top < innerHeight ? r.top + r.height * 0.55 : innerHeight / 2;
    const swap = () => {
      inGarden = into;
      go('map', into ? {} : { focusTop: true });
    };
    if (reduceMotion) return swap();
    document.body.classList.add('busy');
    if (gate) {
      const art = gate.querySelector('.mg8-art');
      if (art) art.innerHTML = ART.gardenGate(!into, true); // (the gate swings open)
      gate.classList.add('opening');
    }
    const ov = document.createElement('div');
    ov.className = 'gtrip ' + (into ? 'in' : 'out');
    ov.style.setProperty('--gx', x + 'px');
    ov.style.setProperty('--gy', y + 'px');
    ov.innerHTML = '<i class="gt-glow"></i>' + [...Array(14).keys()].map((j) => `<b style="--j:${j};--dx:${Math.round((((j * 37) % 14) - 7) * 26)}px;--dy:${Math.round((((j * 53) % 14) - 7) * 34)}px">${into ? ['🌸', '🍃', '✨', '🌷'][j % 4] : ['❄️', '✨', '❄️', '⭐'][j % 4]}</b>`).join('');
    document.body.appendChild(ov);
    // (v2.12.2) the gate itself grows toward you (zooming the whole map, thousands of drawings, stuttered on phones)
    if (gate) setTimeout(() => gate.classList.add('gzoom'), 250);
    // the other map is drawn only once the glow covers the screen and the petals are gone, so nothing visibly stops
    setTimeout(() => {
      document.body.classList.remove('busy');
      swap();
      requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('done'))); // (the glow fades away over the other map)
      setTimeout(() => ov.remove(), 1200);
    }, 1150);
  }
  function mountGarden(prof) {
    const at = Math.max(0, Math.min(GS.length - 1, prof.gat || 0)),
      reached = Math.max(at, ...GS.map((s, i) => (surahStars(s) > 0 ? i : 0))),
      sug = GS.findIndex((s) => !surahStars(s));
    mapCtl = MAP.mount(document.getElementById('map'), {
      surahs: GS,
      worlds: [{ name: GARDEN_NAME, from: GS[GS.length - 1].n, to: GS[0].n }],
      art: ART,
      artWorld: () => GARDEN_W,
      badgeNum: (s) => (s.asma ? '99' : s.sura),
      topProp: 'garden-pavilion',
      bedfire: { lit: true, svg: ART.campfire(3) }, // (v2.13.0; v2.13.4: lit any time, the way into bedtime by day too)
      home: true, // (v2.14.1) My House, in its garden past the pavilion
      backyard: yardLayers(prof, isNight()), // (v2.15.0) its backyard: My Tree's world, behind the house
      spot, // (v2.14.1) standing by the campfire after bedtime, or by the house after a visit
      startLabel: '🌷 Start',
      gate: { at: 'start', act: 'gardenout', label: 'Back to the Summit' },
      night: isNight(),
      current: at,
      reached,
      suggest: sug < 0 ? GS.length - 1 : sug,
      status: (i) => surahStatus(GS[i].idx),
      explorerSVG: () => explorer({ view: 'front' }),
      others: prefs.teacher && elderWorld() === GARDEN_W ? [{ id: 'elder', name: 'Your Teacher', svg: elderArt(''), wi: 0, elder: true }] : [],
      worldIcon: () => 'garden-pavilion',
      worldThrows: () => (prefs.teacher ? worldThrowIcons(GARDEN_W) : ''),
      onWorld: () => {
        const w = ART.WORLDS[GARDEN_W];
        setTopColor(isNight() && w.dim ? w.dim.sky[0] : w.sky[0]);
      },
      worldProgress: () => gardenProgress(P()),
      railExtra: WORLDS.map((w, wi) => ({ pos: 'bottom', act: 'world', w: wi, num: wi + 1, name: w.name, art: wi, icon: WORLD_ICON[wi], pr: juzWorldProgress(wi) })),
    });
    warmTree();
  }
  // a sūrah counts as done once it has at least one star
  const doneSurahs = (prof) => J.filter((s) => surahStars(s, prof) > 0).length;
  /* The progress view (tap the counters at the top of the map): every sūrah with its stars; tap one to go there. */
  function showProgress(tab) {
    const prof = P(),
      m = document.getElementById('modal');
    const garden = tab === 'garden' || tab === 'gstars', // (v2.12.0: the Hidden Garden's stops, from its map; v2.12.1: its two tabs)
      starsTab = tab === 'stars' || tab === 'gstars';
    const rows = (garden ? GS : J).map((s) => {
      const i = s.idx,
        got = surahStars(s),
        max = surahMax(s),
        fix = prof.fix.includes(s.n);
      const right =
        starsTab
          ? `<span class="pgbar"><i style="width:${Math.round((got / max) * 100)}%"></i></span><span class="pgst">${got}/${max} ⭐</span>`
          : garden
            ? `<span class="pgok ${surahDone(s) ? 'on' : ''}">${surahDone(s) ? '🏮' : ''}</span>` // (a lantern: memorized)
            : `<span class="pgok ${got ? 'on' : ''}">${got ? '✓' : ''}</span>`;
      const t = prof.stime[s.n],
        fl = fireOf(s, prof);
      // the number ringed like the map's stops: gold with every star, green once memorized
      const ring = got >= max ? ' gold' : surahDone(s) ? ' green' : '';
      return `<button class="pgrow ${got ? 'done' : ''}" data-act="jump" data-i="${i}"><span class="pn${ring}">${s.asma ? '99' : s.garden ? s.sura : s.n}</span><span class="pgname">${s.name}${fix ? ' <span class="pgfix" title="Needs fixing">💔</span>' : ''}<small><span>${s.icon} ${s.meaning}</span>${t >= 30 ? `<span>\u00a0· ⏱️ ${fmtTime(t)}</span>` : ''}</small></span>${fl >= 0 && !starsTab ? `<span class="pgfire f${fl}" title="Campfire: ${FIRE_WORD[fl]}">${ART.campfire(fl)}</span>` : ''}${right}</button>`;
    }).join('');
    const fixes = prof.fix.length ? `<p class="saveinfo center">💔 ${prof.fix.length === 1 ? 'One sūrah needs' : prof.fix.length + ' sūrahs need'} a little fixing: tap it to play a review game there.</p>` : '';
    m.innerHTML = `<div class="card progcard">
      <div class="pgtabs">${garden ? `<button class="${!starsTab ? 'on' : ''}" data-act="progress" data-t="garden">🏮 Lanterns <b>${gardenProgress(prof).n}/${GS.length}</b></button><button class="${starsTab ? 'on' : ''}" data-act="progress" data-t="gstars">⭐ Stars <b>${gardenStars(prof)}/${GARDEN_MAX}</b></button>` : `<button class="${tab !== 'stars' ? 'on' : ''}" data-act="progress" data-t="surahs">📖 Sūrahs <b>${doneSurahs()}/${J.length}</b></button><button class="${tab === 'stars' ? 'on' : ''}" data-act="progress" data-t="stars">⭐ Stars <b>${totalStars()}/${MAX_STARS}</b></button>`}</div>
      <p class="saveinfo center">${garden ? (starsTab ? 'Every star in every stop. Tap one to go there.' : 'A lantern lights up on My Tree for each one memorized. Tap one to go there.') : tab === 'stars' ? 'Every star in every sūrah. Tap a sūrah to go there.' : 'A sūrah is done with at least one star. Tap one to go there.'}${prof.time ? ` ⏱️ ${fmtTime(prof.time)} learning in all.` : ''}</p>${fixes}
      <div class="pglist${starsTab ? ' stars' : ''}">${rows}</div>
      <div class="row"><button class="btn wide" data-act="cno">Close</button></div></div>`;
    m.classList.add('show');
    const list = m.querySelector('.pglist'),
      cur = list && list.children[garden ? prof.gat || 0 : prof.at];
    if (cur) list.scrollTop = Math.max(0, cur.offsetTop - list.clientHeight / 2);
  }
  /* go to sūrah i from anywhere: the map, the explorer walks in, then its next lesson starts */
  function jumpTo(i) {
    hideModal();
    if (!!S[i].garden !== inGarden) {
      // (a stop on the other map: that map first, then the walk)
      inGarden = !!S[i].garden;
      if (S[i].garden) P().gat = GS.indexOf(S[i]);
      else P().at = i;
      go('map');
      setTimeout(() => st.view === 'map' && !document.getElementById('modal').classList.contains('show') && enterSurah(i), 450);
      return;
    }
    const walk = () =>
      enterSurah(i, () => {
        const next = $app.querySelector('.qstep.next');
        if (next) setTimeout(() => st.view === 'surah' && next.isConnected && next.click(), 650);
      });
    if (st.view === 'map' && mapCtl) walk();
    else {
      go('map');
      // only if the child is still on the map with nothing open on top (a gift, say)
      setTimeout(() => st.view === 'map' && !document.getElementById('modal').classList.contains('show') && walk(), 450);
    }
  }
  // where the explorer stands: on the Juz's path (at), or in the Hidden Garden (gat, its own stop number)
  const setAt = (prof, i) => (S[i].garden ? (prof.gat = GS.indexOf(S[i])) : (prof.at = i));
  function enterSurah(i, then) {
    const prof = P();
    spot = ''; // (v2.14.1) off along the path again
    if (!mapCtl || !!S[i].garden !== inGarden) {
      // (no map, or the stop is on the other one: straight there)
      setAt(prof, i);
      save();
      openSurah(i);
      if (then) then();
      return;
    }
    const ctl = mapCtl;
    sfx.tap();
    document.body.classList.add('busy');
    // taps wait while the explorer walks in, but never for long: if the walk is cut short (the map redrawn),
    // the game must not stay deaf to taps
    const guard = setTimeout(() => document.body.classList.remove('busy'), 4000);
    ctl.walkTo(i, () => {
      setAt(prof, i);
      save();
      ctl.zoomInto(i, () => {
        clearTimeout(guard);
        document.body.classList.remove('busy');
        openSurah(i);
        if (then) then();
      });
    });
  }
  /* the Bismillah moon on a sūrah's page breathes each time the sūrah is entered, until it is tapped */
  let bismSaid = null;
  function openSurah(i) {
    const s = S[i],
      r = P().prog[s.n];
    inGarden = !!s.garden; // (back on the map, the Garden's own if it is one of its stops)
    bismSaid = null;
    let p = 0;
    if (multi(s)) {
      const sug = s.P.findIndex((_, q) => !(r && r.parts[q] && r.parts[q].path));
      p = sug < 0 ? 'all' : sug;
    }
    go('surah', { i, p, enter: true });
  }

  /* ---------- SŪRAH: checkpoint trail + quest steps ---------- */
  function stepsFor(s, p) {
    const r = P().prog[s.n];
    if (p === 'all') {
      const got = (r && r.all) || 0;
      const ready = bigReady(s);
      return [
        { key: 'pathpick', ico: '🐸', t: `Stepping Stones · ${whole(s)}`, d: 'Every part in one go, from the pictures', done: !!got, stars: [got ? 1 : 0, 1], review: true },
        {
          key: ready ? 'order' : 'biglocked',
          ico: '🧩',
          t: `Big Puzzle · ${whole(s)}`,
          d: ready ? "Fit every checkpoint's puzzle together" : "Finish the Picture Puzzle in every checkpoint first",
          done: !!(r && r.big),
          stars: [0, 0],
          review: true,
          locked: !ready,
        },
      ];
    }
    const x = (r && r.parts[p]) || blank();
    const beads = `<span class="beads-ico" style="color:${WCOL[5]}">${WCOL.slice(0, 6)
      .map((c) => `<i style="background:${c}"></i>`)
      .join('')}</span>`;
    return [
      { key: 'learn', ico: '👀', t: 'Look & Repeat', d: `See the picture, hear the ${AY(s)}, say it 3 times`, done: !!x.learn, stars: [x.learn, 1] },
      { key: 'words', ico: beads, t: 'Word Steps', d: `Build each ${AY(s)} word by word`, done: !!x.words, stars: [x.words, 1] },
      { key: 'pathpick', ico: '🐸', t: 'Stepping Stones', d: `Say each ${AY(s)} from its picture; hints help`, done: !!x.path, stars: [x.path ? 1 : 0, 1], review: true },
      { key: 'order', ico: '🧩', t: 'Picture Puzzle', d: 'Fit the pieces together in order', done: !!x.order, stars: [x.order, 1], review: true },
    ];
  }
  function checkpointTrail(s) {
    const r = P().prog[s.n];
    const cps = s.P.map((P, p) => {
      const x = r && r.parts[p];
      const done = !!(x && x.path),
        got = partStars(x);
      return `<button class="cpf ${st.p === p ? 'sel' : ''} ${done ? 'done' : ''}" data-act="part" data-p="${p}">
        <span class="cpflag">${ART.flag(done ? '#2fbf71' : st.p === p ? '#ff9f1c' : '#b9b1dc')}</span>
        <b>${p + 1}</b><small>${P.from === P.to ? `${AY(s)} ${ayNo(s, P.from)}` : `${AYS(s)} ${ayNo(s, P.from)}–${ayNo(s, P.to)}`}</small><span class="cpst">⭐ ${got}/4</span></button>`;
    });
    const allGot = (r && r.all) || 0;
    cps.push(`<button class="cpf summit ${st.p === 'all' ? 'sel' : ''} ${allGot ? 'done' : ''}" data-act="part" data-p="all">
      <span class="cpflag">🏁</span><b>All</b><small>${whole(s)}</small><span class="cpst">${starRow(allGot ? 1 : 0, 1)}</span></button>`);
    // one row that scrolls sideways; faded edges and a bouncing arrow show there is more
    return `<div class="h2">🚩 Checkpoints <small>One part at a time, then ${whole(s)} · swipe for more</small></div><div class="cpwrap"><div class="cptrail" id="cptrail">${cps.join('<i class="cpline"></i>')}</div><button class="cpmore cpless" data-act="cpscroll" data-d="-1" aria-label="Earlier checkpoints">‹</button><button class="cpmore" data-act="cpscroll" data-d="1" aria-label="More checkpoints">›</button></div>`;
  }
  /* keep the chosen checkpoint in view, and show the "more" cue only while there is more to swipe to */
  // a sideways row: its wrapper shows ‹ › arrows while there is more to see that way
  function scrollCue(tr) {
    if (!tr) return;
    const cue = () => {
      const w = tr.parentNode;
      w.classList.toggle('more-r', tr.scrollLeft + tr.clientWidth < tr.scrollWidth - 4);
      w.classList.toggle('more-l', tr.scrollLeft > 4);
    };
    cue();
    if (!tr.dataset.cue) {
      tr.dataset.cue = 1;
      tr.addEventListener('scroll', cue, { passive: true });
    }
  }
  function showSelectedCheckpoint() {
    const tr = document.getElementById('cptrail');
    if (!tr) return;
    const sel = tr.querySelector('.cpf.sel');
    if (sel) tr.scrollLeft = Math.max(0, sel.offsetLeft - (tr.clientWidth - sel.offsetWidth) / 2);
    scrollCue(tr);
  }
  V.surah = () => {
    const s = S[st.i],
      wi = worldOf(s);
    const done = surahDone(s);
    const p = st.p;
    const steps = stepsFor(s, p);
    const nextIdx = steps.findIndex((x) => !x.done);
    let stepsHTML = '',
      reviewShown = false;
    // (the hearts left in each review game here, as it would start: the same keys as startPath / startOrder)
    const gameHearts = (key) => (key === 'pathpick' ? heartsFor('path', st.i, p != null ? p : 0) : heartsFor('order', st.i, p === 'all' && multi(s) ? 'all' : pnum(p)));
    steps.forEach((x, j) => {
      if (x.review && !reviewShown) {
        reviewShown = true;
        stepsHTML += `<div class="qsep"><span>Review games</span></div>`;
      }
      const isNext = j === nextIdx;
      // (no Start button: the next learning step glows softly instead; review games never glow, v2.9.5)
      stepsHTML += `<button class="qstep ${x.done ? 'done' : ''} ${isNext && !x.locked ? 'next' : ''} ${isNext && !x.locked && !x.review ? 'glow' : ''} ${x.locked ? 'locked' : ''}" data-act="${x.key}" ${p === 'all' ? 'data-p="all"' : ''}>
        <span class="qn">${x.done ? '✓' : j + 1}</span><span class="qico">${x.ico}</span>
        <span class="qtx"><b>${x.t}</b><small>${x.d}</small><span class="st">${starRow(x.stars[0], x.stars[1])}${x.review && !x.locked && prefs.hearts && learned() ? `<span class="qhearts" aria-label="${gameHearts(x.key)} hearts">${ART.heart(true).repeat(gameHearts(x.key))}</span>` : ''}</span></span>
        ${x.locked ? '<span class="qgo lock">🔒</span>' : ''}</button>`; // (each review game's hearts left, on its star line, v2.9.5)
    });
    return `<div class="screen ${st.enter ? 'zoomin' : ''}" style="${cv(s.color)}">
    ${bar(s.from || s.asma ? s.name : `${snum(s)}. ${s.name}`, `World ${wi + 1} · ${worldName(wi)}`, 'map')}
    <div class="hero"><button class="bookbtn" data-act="mushaf" aria-label="Read the whole sūrah">📖<small>Read</small></button>${fireChip(s)}<div class="hero-icon bob">${s.icon}</div><div class="hero-ar">${sTitle(s)}</div>
      <div class="hero-en">${s.meaning} · ${s.ayat.length} ${AYS(s)}${multi(s) ? ` · ${s.P.length} checkpoints` : ''}</div>
      <div class="hero-st ${done ? 'done' : ''}">${done ? '✓ Memorized! MāshāAllāh' : `⭐ ${surahStars(s)} / ${surahMax(s)} stars`}</div></div>
    ${lostAt(s.n).length ? `<div class="lostnote">${lostAt(s.n).map((x) => `<span class="lostit">${itemPic(x.id)}</span>`).join('')}<span>Your <b>${lostAt(s.n).map((x) => itemName(x.id)).join(', ')}</b> fell off here! Finish a review game to get it back.</span></div>` : ''}
    ${multi(s) ? checkpointTrail(s) : ''}
    <div class="h2 qhead2"><span>${p === 'all' ? `🏁 ${whole(s) === 'whole sūrah' ? 'The whole sūrah' : 'All of it'}` : multi(s) ? `🧭 Part ${p + 1}: your quest` : '🧭 Your quest'}<small>${nextIdx < 0 ? 'All done here! Play any game again to revise.' : 'Pick a step to start'}</small></span>
      ${s.bism === false ? '' : `<button class="bismbtn ${bismSaid === s.n ? '' : 'breathe'}" data-act="bism" aria-label="Say Bismillah first">${ICON.moon}<small>Bismillah</small></button>`}</div>
    <div class="qsteps">${stepsHTML}</div>
    <div class="tip"><div class="tip-h">💡 Tip for grown-ups</div><div class="tip-b">${s.pattern}</div>${s.toy ? `<div class="tip-toy">${toyBtn(s)}<span>Tap the ${s.toy[0]} together with your child each time you hear it.</span></div>` : ''}</div>
  </div>`;
  };

  // the sūrah's campfire, beside its name: how strong it is (tap for what to do)
  const FIRE_WORD = ['Out', 'Embers', 'Low', 'Steady', 'Strong', 'Roaring'];
  function fireChip(s) {
    const lvl = fireOf(s);
    return lvl < 0 ? '' : `<button class="herofire f${lvl}" data-act="fireinfo" data-n="${s.n}" aria-label="Campfire: ${FIRE_WORD[lvl]}">${ART.campfire(lvl)}<small>${FIRE_WORD[lvl]}</small></button>`;
  }
  // tap a campfire (here or on the map): how fresh the sūrah is, and what to do
  function showFire(s) {
    const prof = P(),
      lvl = fireOf(s, prof);
    if (lvl < 0) return;
    const left = Math.max(1, Math.ceil((prof.fire[s.n][0] + 2 * FIRE_WEEK - Date.now()) / 864e5)), // until it's embers
      days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
    const say = [
      `It’s been a while. Practise <b>${s.name}</b> to light it again!`,
      `Only embers are left: time to touch up <b>${s.name}</b>! Play any game in it to relight it.`,
      `<b>${s.name}</b> is fading. Practise it in the next ${days(left)}, before it turns to embers.`,
      `<b>${s.name}</b> is still warm. Practise it in the next ${days(left)} to keep it burning.`,
      `<b>${s.name}</b> is fresh in your heart! Practise it again in about ${days(left)}.`,
      `<b>${s.name}</b> is roaring in your heart, māshāAllāh! Practise it again in about ${days(left)}.`,
    ][lvl];
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card firecard"><button class="cardx" data-act="cno" aria-label="Close">✕</button>
      <div class="fireart f${lvl}">${ART.campfire(lvl)}</div><h3>${['Your campfire is out', 'Only embers are left', 'Your campfire is low', 'Your campfire burns steady', 'Your campfire is strong', 'Your campfire is roaring!'][lvl]}</h3>
      <p class="eldsay">${say}</p>
      <div class="row">${st.view === 'map' ? `<button class="btn ${lvl <= 1 ? 'go' : ''} wide" data-act="firego" data-i="${S.indexOf(s)}">${lvl <= 1 ? '🔥 Practise now' : 'Go there'}</button>` : `<button class="btn go wide" data-act="cno">${lvl <= 1 ? '🔥 Let’s practise!' : 'OK'}</button>`}</div></div>`;
    m.classList.add('show');
  }

  /* ---------- LOOK & REPEAT ---------- */
  V.learn = () => {
    const s = S[st.i],
      c = ctx(),
      k = st.a,
      a = s.ayat[k];
    let body = '';
    if (st.phase === 'chain') {
      const L = chainList(),
        ck = L[Math.min(st.chain, L.length - 1)],
        cur = s.ayat[ck];
      body = `
      ${coach(`🔗 <b>Chain time!</b> Say from ${AY(s)} ${L[0] + 1} all the way to ${AY(s)} ${k + 1}.`, '🦉', toyBtn(s))}
      <div class="lchead chainhead"><span class="lctags">${tag(s, ck)}</span><span class="lcbtns">${speedChip()}${loopBtn()}</span></div>
      <div class="chain">${L.map((x, j) => `<button class="link ${j < st.chain ? 'lit' : j === st.chain ? 'cur' : ''} ${!c.all && st.p > 0 && j === 0 ? 'bridge' : ''}" data-act="chainstep" data-j="${j}" aria-label="Āyah ${x + 1}${j < st.chain ? ', said: tap to go back to it' : ''}"><span class="num">${x + 1}</span>${pics(s.ayat[x])}</button>`).join('')}</div>
      <details class="adult"><summary>👁️ Grown-up check</summary><div class="ar sm" lang="ar">${tajAyah(s, cur)}</div></details>
      <div class="row"><button class="btn go wide" data-act="chainstep">✅ Said it! Next</button></div>`;
    } else {
      const blur = st.phase === 'alone' && !st.peek;
      body = `
      <div class="card lcard">
        <div class="lchead"><span class="lctags">${tag(s, k)}</span><span class="lcbtns">${speedChip()}${loopBtn()}</span></div>
        ${sceneHTML(a)}
        ${arHTML(s, a, k, { blur, quiet: true })}
      </div>`;
      if (st.phase === 'repeat') {
        const n = st.popped.filter(Boolean).length;
        body += `
        ${coach(`📖 Grown-up reads · 🧒 you repeat!<br><span class="sub">Pop a bubble each time you say it: ${3 - n} to go!</span>`, '🦉', toyBtn(s))}
        <div class="bubbles">${st.popped.map((p, b) => (p ? '<span class="bubble popped">⭐</span>' : `<button class="bubble" data-act="pop" data-b="${b}" aria-label="Pop bubble">Say!</button>`)).join('')}</div>`;
      } else {
        body += `
        ${coach(`🙈 Now say it with <b>just the picture</b>!`, '🦉', toyBtn(s))}
        <div class="row">
          <button class="btn wide" data-act="peek">${st.peek ? '🙈 Hide' : '👀 Peek'}</button>
          <button class="btn go wide" data-act="saidit">⭐ Said it!</button>
        </div>`;
      }
    }
    return `<div class="screen" style="${cv(s.color)}">
    ${bar('Look & Repeat', `${s.name} · ${AY(s)} ${k + 1} of ${s.ayat.length}`, 'surah')}
    ${dots(c, k, [...(st.saidA || []), ...(st.savedA || [])])}
    ${body}
  </div>`;
  };

  /* ---------- THE MUṢḤAF: the whole sūrah to read, for children who can read Arabic ---------- */
  /* Hold an āyah to color its words in the same order as Word Steps; tap anywhere else to clear the colors.
     Listen plays the whole sūrah, or only the chosen āyah; the loop button repeats it. */
  V.mushaf = () => {
    const s = S[st.i];
    const ayat = s.ayat
      .map((a, k) => {
        const sel = st.sel === k,
          tw = sel ? null : tajWords(s, a); // (v2.13.0: tajwīd colours; a chosen āyah keeps its word colours)
        const words = wordsOf(a.ar)
          .map((w, j) => (sel ? `<span class="mw" style="${wv(WCOL[j % WCOL.length])}">${w}</span>` : tw ? tw[j] : w))
          .join(' ');
        return `<span class="mayah ${sel ? 'sel' : ''}" data-k="${k}">${words} <span class="mnum">${s.asma ? '✦' : `﴿${toArNum(ayNo(s, k))}﴾`}</span></span>`;
      })
      .join(' ');
    const focus = st.sel != null && st.focus ? focusCard(s, st.sel) : '';
    return `<div class="screen mushafscr" style="${cv(s.color)}" data-act="mclear">
    ${bar(`📖 ${s.name}`, `${s.ayat.length} ${AYS(s)} · ${st.sel === -1 ? (s.opening ? 'the opening chosen' : 'Bismillah chosen') : st.sel != null ? `${AY(s)} ${ayNo(s, st.sel)} chosen` : 'the whole ' + (whole(s) === 'whole sūrah' ? 'sūrah' : 'passage')}`, 'surah')}
    <div class="mtools"><span>${st.sel != null ? (st.focus ? 'Listen plays this āyah. Tap anywhere to close.' : '<b>Tap the āyah again</b> to look closer. Tap anywhere else to clear the colors.') : '<b>Hold an āyah</b> to color its words, like Word Steps.'}</span></div>
    <div class="card mushaf ${focus ? 'focusing' : ''}">
      <div class="mtitle" lang="ar">${sTitle(s)}</div>
      ${s.bism === false && !s.opening ? '' : `<div class="mbism" lang="ar" dir="rtl"><span class="mayah ${st.sel === -1 ? 'sel' : ''}" data-k="-1">${wordsOf(s.opening ? s.opening.ar : BISM)
        .map((w, j, all, tb = !s.opening && st.sel !== -1 && tajBism()) => (st.sel === -1 ? `<span class="mw" style="${wv(WCOL[j % WCOL.length])}">${w}</span>` : tb ? tb[j] : w))
        .join(' ')}</span></div>`}
      <div class="mtext" lang="ar" dir="rtl">${ayat}</div>
    </div>
    ${focus}
  </div>
  <div class="mfloat">${loopBtn()}${speedChip()}</div>`;
  };
  /* one āyah up close: its colored words, with the transliteration over each and the meaning under each
     (as the settings say), and the simple meaning of the whole āyah */
  function focusCard(s, k) {
    const a = k === -1 ? (s.opening ? s.opening : { ar: BISM, kid: 'In the name of Allah, the Most Kind, the Most Merciful' }) : s.ayat[k];
    const words = wordsOf(a.ar)
      .map((w, j) => {
        const ln = wordLines(s.n, k, j);
        return `<span class="fword" style="${wv(WCOL[j % WCOL.length])}">${ln.above}<span class="fwar" lang="ar">${w}</span>${ln.below}</span>`;
      })
      .join('');
    return `<div class="mfocus" role="dialog" aria-label="${k === -1 ? 'Bismillah' : 'Āyah ' + (k + 1)}"><div class="mfcard">
      <div class="mfhead"><span class="ayah-tag">${k === -1 ? (s.opening ? '<span class="num">✦</span>Opening' : '<span class="num">🌙</span>Bismillah') : `<span class="num">${ayNo(s, k)}</span>${s.asma ? 'Line' : 'Āyah'} ${ayNo(s, k)}`}</span><span class="mfbtns">${prefs.translit || prefs.wordmean ? '<button class="mfx" data-act="wordset" aria-label="Word meaning and transliteration settings">⚙️</button>' : ''}<button class="mfx" data-act="mclear" aria-label="Close">✕</button></span></div>
      <div class="mfwords" dir="rtl">${words}</div>
      ${prefs.meaning ? `<div class="mean">💬 ${a.kid}</div>` : ''}
      ${!prefs.translit && !prefs.wordmean ? '<div class="mfhint"><span>See how each word sounds and what it means: switch on transliteration and word meanings.</span><button class="icon-btn sm" data-act="wordset" aria-label="Open the word settings">⚙️</button></div>' : ''}
    </div></div>`;
  }
  // hold an āyah (about half a second) to choose it
  let hold = null;
  document.addEventListener('pointerdown', (e) => {
    if (st.view !== 'mushaf') return;
    const el = e.target.closest('.mayah');
    if (!el) return;
    clearTimeout(hold && hold.t);
    hold = {
      x: e.clientX,
      y: e.clientY,
      fired: false,
      t: setTimeout(() => {
        hold.fired = true;
        st.sel = +el.dataset.k;
        st.focus = false;
        sfx.pop();
        render();
      }, 450),
    };
  });
  document.addEventListener(
    'pointermove',
    (e) => {
      if (hold && !hold.fired && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) {
        clearTimeout(hold.t);
        hold = null;
      }
    },
    { passive: true },
  );
  ['pointerup', 'pointercancel'].forEach((ev) =>
    document.addEventListener(ev, () => {
      if (hold && !hold.fired) {
        clearTimeout(hold.t);
        hold = null;
      }
    }),
  );
  document.addEventListener('contextmenu', (e) => {
    if (st.view === 'mushaf' && e.target.closest('.mushaf')) e.preventDefault(); // a long press chooses an āyah
  });

  /* ---------- each word's transliteration and meaning (words.json: the Quranic Arabic Corpus) ---------- */
  let WORDS = null,
    wordsLoading = null;
  function loadWords() {
    if (WORDS || wordsLoading) return;
    wordsLoading = fetch('words.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && j.surahs) WORDS = j.surahs;
        if (['words', 'mushaf'].includes(st.view)) render();
      })
      .catch(() => {})
      .then(() => (wordsLoading = null));
  }
  const BISM_WORDS = [["bis'mi", 'In (the) name'], ['l-lahi', '(of) Allah'], ['l-raḥmāni', 'the Most Gracious'], ['l-raḥīmi', 'the Most Merciful']]; // Quranic Arabic Corpus 1:1
  const wordInfo = (n, k, j) => (k === -1 ? (BYN[n] && BYN[n].opening ? BYN[n].opening.words : BISM_WORDS)[j] : WORDS && WORDS[n] && WORDS[n][k] && WORDS[n][k][j]) || ['', ''];
  // the lines over and under a word: transliteration above, meaning below (as the settings say)
  function wordLines(n, k, j) {
    const [tr, en] = wordInfo(n, k, j);
    return {
      above: prefs.translit && tr ? `<span class="wtl">${esc(tr)}</span>` : '',
      below: prefs.wordmean && en ? `<span class="wen">${esc(en)}</span>` : '',
    };
  }

  /* ---------- WORD STEPS (tap a word to hear just that word) ---------- */
  /* Every word sits in a box exactly as wide as the word, in practice and from memory alike (a hidden word
     still takes its room, with its number on top), so each colored box stays in the same place. */
  const wbox = (w, j, cls, attrs, ln) =>
    `<${attrs ? 'button' : 'span'} class="wbox ${cls}" style="${wv(WCOL[j % WCOL.length])}" ${attrs || ''}>${ln ? ln.above : ''}<span class="wtx" lang="ar">${w}</span>${ln ? ln.below : ''}<span class="wnum">${j + 1}</span></${attrs ? 'button' : 'span'}>`;
  V.words = () => {
    const s = S[st.i],
      c = ctx(),
      k = st.a,
      a = s.ayat[k],
      pcs = piecesOf(a),
      pc = Math.min(st.pc || 0, pcs.length - 1),
      [w0, w1] = pcs[pc],
      W = wordsOf(a.ar).slice(w0, w1 + 1), // (v2.12.1: a long āyah one piece at a time; j counts within it, w0 + j in the āyah)
      n = W.length;
    const col = (j) => WCOL[j % WCOL.length];
    // (v2.12.1) a long āyah's pieces: little steps beside its number in the tracker
    const pieceBtns = pcs.length > 1 ? `<span class="wpcs" aria-label="Part ${pc + 1} of ${pcs.length}">${pcs.map((_, q) => `<button class="${q === pc ? 'cur' : q < pc ? 'done' : ''}" data-act="wpiece" data-q="${q}" aria-label="Part ${q + 1}">${q < pc ? '✓' : q + 1}</button>`).join('')}</span>` : '';
    const track = `<div class="wlabel">${s.asma ? 'Line' : 'Āyah'} tracker</div><div class="wtrack">${range(c)
      .map((x) => `<button class="${x === k ? 'cur' : st.doneA.includes(x) || (st.savedA || []).includes(x) ? 'done' : ''}" data-act="wjump" data-k="${x}">${x + 1}<small>${toArNum(x + 1)}</small></button>${x === k ? pieceBtns : ''}`)
      .join('')}</div>`;
    const beads = `<div class="beads" aria-label="Word ${Math.min(st.w, n)} of ${n}">${W.map((_, j) => {
      const on = st.phase === 'build' ? j < st.w : st.shown.includes(j);
      const cur = st.phase === 'build' && j === st.w - 1;
      return `<button class="bead ${on ? 'on' : ''} ${cur ? 'cur' : ''}" style="${wv(col(j))}" data-act="wbead" data-j="${j}" aria-label="Word ${j + 1}"></button>`;
    }).join('')}</div>`;
    let stage, controls, note;
    if (st.phase === 'build') {
      stage = `<div class="wflow">${W.map((w, j) =>
        j < st.w
          ? wbox(w, j, `word ${j === st.w - 1 ? 'new' : ''}`, `data-act="sayw" data-n="${s.n}" data-k="${k}" data-w="${w0 + j}"`, wordLines(s.n, k, w0 + j))
          : wbox(w, j, 'word ph', '', wordLines(s.n, k, w0 + j)),
      ).join('')}</div>`;
      note =
        st.w === 1
          ? 'Grown-up reads the first word. Child repeats it. <b>Tap a word to hear it.</b>'
          : `Grown-up reads from the first word up to the new word. Child repeats all ${st.w} words. <b>Tap any word to hear it.</b>`;
      controls = `<button class="btn wide" data-act="wprev" ${st.w <= 1 ? 'disabled' : ''}>‹ Back</button>
      ${st.w < n ? `<button class="btn go wide" data-act="wnext">Next word ›</button>` : `<button class="btn go wide" data-act="wrecall">Say it all ›</button>`}`;
    } else {
      const all = st.shown.length === n;
      stage = `<div class="wflow">${W.map((w, j) =>
        st.shown.includes(j)
          ? wbox(w, j, 'wtile shown', `data-act="sayw" data-n="${s.n}" data-k="${k}" data-w="${w0 + j}"`, wordLines(s.n, k, w0 + j))
          : wbox(w, j, 'wtile', `data-act="wshow" data-j="${j}" aria-label="Word ${j + 1}"`, wordLines(s.n, k, w0 + j)),
      ).join('')}</div>`;
      note = all ? 'Every word in its place. Well done!' : `Child says the whole ${pcs.length > 1 ? 'part' : AY(s)} from memory. Grown-up taps each tile as the word is said.`;
      const last = nextTodo(c, k, [...st.doneA, k]) < 0;
      controls = all
        ? `<button class="btn wide" data-act="whide">Again</button>${pc < pcs.length - 1 ? `<button class="btn go wide" data-act="wpiece" data-q="${pc + 1}">Next part ›</button>` : `<button class="btn go wide" data-act="wdone">${last ? 'Finish part ›' : 'Next āyah ›'}</button>`}`
        : `<button class="btn wide" data-act="wbuild">‹ Practice</button><button class="btn go wide" data-act="wreveal">Show next word</button>`;
    }
    return `<div class="screen" style="${cv(s.color)}">
    ${bar('Word Steps', `${s.name} · ${AY(s)} ${k + 1} of ${s.ayat.length}`, 'surah')}
    ${track}
    <div class="wlabel" style="margin-top:6px">Word order</div>
    ${beads}
    <div class="wstage"><div class="lchead"><div class="wpic"><span class="num">${k + 1}</span>${pics(a)}<b>${a.hook}</b></div><span class="lcbtns">${speedChip()}${loopBtn()}</span></div>${stage}
      <div class="wcount">${st.phase === 'build' ? `Word ${st.w} of ${n}` : `${st.shown.length} of ${n} words`}${pcs.length > 1 ? ` · part ${pc + 1} of ${pcs.length}` : ''}</div></div>
    <div class="wnote">${note}</div>
    <div class="row">${controls}</div>
  </div>`;
  };

  /* ---------- STEPPING STONES ---------- */
  /* Clues for Stepping Stones. It starts with the picture (L 2; the old levels 1 and 3 are gone since v2.4.3),
     and the 💡 hint shows one more word at a time, then the full āyah to hear. */
  function pathClues(s, u, L, h) {
    const W = wordsOf(s.ayat[u.k].ar).slice(u.w ? u.w[0] : 0, u.w ? u.w[1] + 1 : undefined); // (v2.12.2: a stone is an āyah or a piece of a long one)
    const picAt = L === 3 ? 1 : 0; // hint number that shows the picture
    const pic = h >= picAt;
    const words = Math.max(0, Math.min(W.length, (L === 1 ? 1 : 0) + h - picAt));
    return { pic, words, W, full: words >= W.length, steps: picAt + W.length - (L === 1 ? 1 : 0) };
  }
  /* The stones, at most two rows at a time: a long run is split into sets of STONES_PER that swipe sideways
     (dots below jump between sets). After the last stone of a set, the frog hops on to the next set. */
  const STONES_PER = 10;
  function stonesHTML(idx, wi) {
    const stone = (x, j) =>
      j === st.k
        ? `<button class="stone cur" data-j="${j}" data-act="hop" aria-label="Hop to the next stone"><span class="stbg">${ART.stone(wi)}</span><span class="frog">${ART.frog()}</span></button>`
        : `<span class="stone ${j < st.k ? 'done' : ''}${x.q > 0 && !oneAyah(idx) ? ' pc' : ''}" data-j="${j}"><span class="stbg">${ART.stone(wi)}</span><b>${j < st.k ? '✓' : x.q > 0 && !oneAyah(idx) ? '' : unitNum(x, idx)}</b></span>`; // (v2.12.7: a long āyah's later parts, smaller stones with no number)
    const set = (from) => {
      const xs = idx.slice(from, from + STONES_PER);
      return `<div class="stones" style="--cols:${Math.min(5, xs.length)}">${xs.map((x, q) => stone(x, from + q)).join('')}</div>`;
    };
    if (idx.length <= STONES_PER) return set(0);
    const sets = [];
    for (let j = 0; j < idx.length; j += STONES_PER) sets.push(j);
    const cur = Math.floor(st.k / STONES_PER);
    return `<div class="stsets" id="stsets">${sets.map((j) => `<div class="stset">${set(j)}</div>`).join('')}</div>
      <div class="stdots">${sets.map((j, q) => `<button class="${q === cur ? 'on' : ''}" data-act="stset" data-q="${q}" aria-label="Stones ${j + 1} to ${Math.min(idx.length, j + STONES_PER)}"></button>`).join('')}</div>`;
  }
  /* Where the stones lie, in each world: a pond with grassy banks, a forest stream, a lagoon on the beach,
     a river through the canyon, a starlit pool, the open sky with clouds, an icy river between snowbanks.
     A few of the world's own things stand on the banks. */
  const STREAMS = [
    { water: ['#86d9f2', '#3aa5d8'], props: ['meadow-flower-pink', 'meadow-grass', 'meadow-bush', 'meadow-flower-yellow'] },
    { water: ['#7fd0c4', '#2f8f86'], props: ['forest-fern', 'forest-mushroom', 'forest-pine', 'forest-berries'] },
    { water: ['#7ff0ef', '#1fb6cc'], bank: ['#ffe9b0', '#f2c477'], props: ['sands-palm', 'sands-shell', 'sands-crab', 'sands-starfish'] },
    { water: ['#79c4ec', '#2f80c8'], bank: ['#f2a65e', '#c8642e'], props: ['canyon-cactus', 'canyon-flower', 'canyon-mesa', 'canyon-lizard'] },
    { water: ['#5a4bb4', '#2a2270'], bank: ['#7d66c2', '#4f3f8c'], props: ['starry-mushroom', 'starry-crystal', 'starry-lantern', 'starry-star'], stars: true },
    { water: ['#eef5ff', '#c5d6ff'], bank: ['#ffffff', '#dfe6ff'], props: ['sky-balloon', 'sky-kite', 'sky-rainbow', 'sky-cloud'], sky: true },
    { water: ['#bfe8ff', '#7fc0ea'], bank: ['#ffffff', '#d4e6f6'], props: ['peak-pine', 'peak-rock', 'peak-snowman', 'peak-pine'], ice: true },
    { water: ['#8fdcd0', '#3fa596'], bank: ['#9fe08a', '#4fb06a'], props: ['garden-rose', 'garden-jasmine', 'garden-fountain', 'garden-lily'] }, // (v2.12.0) the Hidden Garden's lily pond
  ];
  function streamBack(wi) {
    const W = ART.WORLDS[wi],
      night = isNight(),
      sc = STREAMS[wi],
      g = sc.bank || W.ground;
    const dim = (c) => (night ? mixHex(c, '#151a45', 0.45) : c);
    const id = `stw${wi}${night ? 'n' : ''}`;
    // ripples on water; wisps in the sky; glints on ice; stars in the starlit pool
    const marks = sc.sky
      ? '<path d="M40 96q20-8 40 0M250 130q24-9 48 0M150 70q16-6 32 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/>'
      : sc.stars
        ? [[40, 80], [120, 120], [200, 76], [300, 112], [360, 90], [90, 140], [260, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#fff6c9"/>`).join('')
        : `<path d="M30 90q14-6 28 0M120 130q16-7 32 0M230 84q14-6 28 0M320 128q14-6 28 0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity="${sc.ice ? 0.9 : 0.55}"/>`;
    const bank = (top) =>
      top
        ? `<path d="M0 0H400V30C340 44 300 24 240 34S120 48 60 32 10 38 0 36Z" fill="${dim(g[0])}"/><path d="M0 36C10 38 30 34 60 32S180 46 240 34 340 44 400 30V38C340 52 300 32 240 42S120 56 60 40 10 46 0 44Z" fill="${dim(g[1])}" opacity=".7"/>`
        : `<path d="M0 200H400V166C340 154 290 172 230 162S110 152 60 166 10 160 0 162Z" fill="${dim(g[0])}"/><path d="M0 162C10 160 20 166 60 166S170 152 230 162 340 154 400 166V172C340 162 290 180 230 170S110 160 60 174 10 168 0 170Z" fill="${dim(g[1])}" opacity=".7"/>`;
    const props = [
      [5, 'top', 46],
      [90, 'top', 40],
      [8, 'bot', 42],
      [92, 'bot', 50],
    ]
      .map(([left, at, size], j) => {
        const svg = ART.props[sc.props[j]] || '';
        const tall = /viewBox="0 0 100 150"/.test(svg);
        return svg ? `<span class="stprop ${at}" style="left:${left}%;width:${size}px;height:${tall ? size * 1.5 : size}px">${svg}</span>` : '';
      })
      .join('');
    return `<div class="stback" aria-hidden="true"><svg viewBox="0 0 400 200" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dim(sc.water[0])}"/><stop offset="1" stop-color="${dim(sc.water[1])}"/></linearGradient></defs><rect width="400" height="200" fill="url(#${id})"/>${marks}${bank(true)}${bank(false)}</svg>${props}</div>`;
  }
  /* keep the frog's set in view (only when it changes, so a child can look around), and the dots in step */
  function showStoneSet(smooth) {
    const el = document.getElementById('stsets');
    if (!el) return;
    const q = Math.floor(st.k / STONES_PER);
    if (el._q !== q) {
      el._q = q;
      el.scrollTo({ left: q * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
    }
    const dots = () => {
      const at = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      el.nextElementSibling.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === at));
    };
    dots();
    if (!el._watch) {
      el._watch = true;
      el.addEventListener('scroll', dots, { passive: true });
      el.addEventListener('scroll', placeTap, { passive: true });
    }
  }
  // "tap me!" above the frog: it sits on the stream itself (not among the stones, which scroll sideways and would
  // crop it), placed over the frog's stone, and hidden while that stone is swiped out of view
  function placeTap() {
    const lb = $app.querySelector('.stream > .taplbl'),
      fr = $app.querySelector('.stone.cur:not(.empty) .frog');
    if (!lb) return;
    // (where the frog sits, not where it is in a hop, a bob or a misstep just now: its move taken off)
    const sets = document.getElementById('stsets'),
      r0 = fr && fr.getBoundingClientRect(),
      mv = fr && new DOMMatrixReadOnly(getComputedStyle(fr).transform === 'none' ? undefined : getComputedStyle(fr).transform),
      r = r0 && { left: r0.left - mv.e, right: r0.right - mv.e, top: r0.top - mv.f, width: r0.width },
      box = sets && sets.getBoundingClientRect();
    if (!r || (box && (r.left < box.left - 4 || r.right > box.right + 4))) {
      lb.style.display = 'none';
      return;
    }
    const sr = lb.parentNode.getBoundingClientRect();
    lb.style.display = '';
    lb.style.left = r.left + r.width / 2 - sr.left + 'px';
    lb.style.top = r.top - sr.top + 'px';
  }
  V.path = () => {
    const s = S[st.i],
      c = ctx(),
      idx = units(c),
      u = idx[st.k],
      k = u.k,
      a = bite(s.ayat[k], u.q), // (v2.12.2: a piece of a long āyah has its own pictures)
      L = st.L,
      wi = worldOf(s);
    const cl = pathClues(s, u, L, st.hint);
    const prev = st.k > 0 ? bite(s.ayat[idx[st.k - 1].k], idx[st.k - 1].q) : null,
      name = unitName(u, idx);
    const shown = cl.full
      ? u.q == null
        ? arHTML(s, a, k, { label: '💡 The whole āyah · tap to hear it', sm: true })
        : `<div class="ar-box"><div class="ar-label">💡 The whole part · tap to hear it</div><div class="ar sm" lang="ar" data-act="sayr" data-n="${s.n}" data-k="${k}" data-f="${u.w[0]}" data-t="${u.w[1]}">${cl.W.join(' ')}</div></div>`
      : cl.words
        ? `<div class="first-word" lang="ar">${cl.W.slice(0, cl.words).join(' ')} …</div>`
        : '';
    return `<div class="screen" style="${cv(s.color)}">
    ${bar('Stepping Stones', `${s.name}${c.all ? ' · ' + whole(s) : multi(s) ? ' · ' + partLabel(s, st.p) : ''}`, 'surah')}
    ${heartsBar()}
    <div class="stream w${wi}">${streamBack(wi)}${stonesHTML(idx, wi)}<span class="taplbl" aria-hidden="true">tap me!</span></div>
    <div class="row pathbtns">
      ${heartsOn() ? '<button class="btn wide" data-act="oops">🙈 Not quite</button>' : ''}
      <button class="btn go wide" data-act="hop">✅ Said it!</button>
    </div>
    <div class="card">
      <div class="lchead"><span class="lctags">${cl.pic ? (u.q == null ? tag(s, k) : `<span class="ayah-tag"><span class="num">${unitNum(u, idx)}</span>${a.hook}</span>`) : `<span class="ayah-tag"><span class="num">${unitNum(u, idx)}</span>${name.charAt(0).toUpperCase() + name.slice(1)}</span>`}</span><span class="lcbtns">${speedChip()}${loopBtn()}</span></div>
      ${cl.pic ? sceneHTML(a) : `<div class="mystery-q">?</div>`}
      ${shown}
      ${cl.full ? '' : '<button class="hintbtn" data-act="hint" aria-label="A hint: one more word">💡 Hint</button>'}
    </div>
    ${coach(prev ? `What comes after ${pics(prev)}? Say <b>${name}</b>, then tap the frog!` : `Say <b>${name}</b>, then tap the frog to hop!`, `<span class="frogico">${ART.frog()}</span>`)}
  </div>`;
  };

  /* ---------- PICTURE PUZZLE: a jigsaw ---------- */
  /* Each āyah is a jigsaw piece with its picture. The edges interlock, so a piece only fits in its own place:
     left to right, row by row (or right to left, a Grown-up Corner choice). In the whole sūrah ("Big Puzzle"),
     each checkpoint becomes one big piece, and the big pieces fit together the same way. */
  const PZ_M = 24; // room around a 100-unit piece for its knobs
  const PZ_FILL = ['#ffd9e4', '#d5efff', '#ddf7d2', '#fff0c2', '#e8dcff', '#ffe2c8'];
  /* a piece's colour (v2.9.4): a light tint of the main colour of its pictures, as this phone draws them (each
     phone's emoji look their own): each is drawn small on a hidden canvas, its strong colours counted by hue (not
     greys, outlines or white), and the hue most of it is gets lightened; no colour to go by: the usual pastels */
  const tintCache = {};
  function emojiTint(ems, fallback) {
    const key = ems.join('');
    if (!(key in tintCache)) {
      let out = null;
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 40;
        const g = c.getContext('2d', { willReadFrequently: true }),
          bins = {};
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '30px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ems.forEach((e) => {
          g.clearRect(0, 0, 40, 40);
          g.fillText(e, 20, 22);
          const d = g.getImageData(0, 0, 40, 40).data;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], gr = d[i + 1], b = d[i + 2], mx = Math.max(r, gr, b), mn = Math.min(r, gr, b);
            if (d[i + 3] < 160 || mx < 70 || (mx - mn) / mx < 0.28) continue;
            const h = mx === r ? ((gr - b) / (mx - mn) + 6) % 6 : mx === gr ? (b - r) / (mx - mn) + 2 : (r - gr) / (mx - mn) + 4,
              k = Math.floor(h * 2) % 12,
              x = bins[k] || (bins[k] = [0, 0, 0, 0]);
            x[0] += r, x[1] += gr, x[2] += b, x[3]++;
          }
        });
        const best = Object.values(bins).sort((p, q) => q[3] - p[3])[0];
        if (best && best[3] > 20) out = mixHex('#' + [0, 1, 2].map((i) => Math.round(best[i] / best[3]).toString(16).padStart(2, '0')).join(''), '#ffffff', 0.72);
      } catch (e) {}
      tintCache[key] = out;
    }
    return tintCache[key] || fallback;
  }
  const pzFill = (item, j) => emojiTint(item.ems || [], PZ_FILL[j % PZ_FILL.length]);
  function seeded(n) {
    let a = n >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* The board: n pieces in `cols` columns, each piece's outline path (100 units a side, rounded corners,
     round knobs and holes that differ in size and place from edge to edge) and its cell. */
  const PZ_R = 9; // corner rounding
  function jigsaw(n, cols, seed, rtl) {
    const rnd = seeded(seed),
      rows = Math.ceil(n / cols);
    const at = (r, c) => {
      const j = r * cols + (rtl ? cols - 1 - c : c);
      return r >= 0 && c >= 0 && c < cols && j < n ? j : -1;
    };
    const E = {};
    const edge = (key) =>
      E[key] ||
      (E[key] = { d: rnd() < 0.5 ? 1 : -1, a: 0.4 + rnd() * 0.2, nw: 0.055 + rnd() * 0.025, hw: 0.11 + rnd() * 0.035, h: 0.17 + rnd() * 0.05 });
    // one side, from corner (x0,y0) to corner (x1,y1); out: +1 knob outwards, -1 hole, 0 straight
    const side = (x0, y0, x1, y1, e, out) => {
      const dx = x1 - x0,
        dy = y1 - y0,
        end = `L${x1 - (dx / 100) * PZ_R} ${y1 - (dy / 100) * PZ_R}`;
      if (!e || !out) return end;
      const a = out === e.d ? e.a : 1 - e.a, // the same spot seen from either piece
        { nw, hw, h } = e;
      const pt = (u, v) => `${(x0 + u * dx + v * out * dy).toFixed(1)} ${(y0 + u * dy - v * out * dx).toFixed(1)}`;
      // a neck that opens into a round head
      return (
        `L${pt(a - nw, 0)}C${pt(a - nw, h * 0.3)} ${pt(a - hw, h * 0.38)} ${pt(a - hw, h * 0.66)}` +
        `C${pt(a - hw, h * 1.06)} ${pt(a + hw, h * 1.06)} ${pt(a + hw, h * 0.66)}C${pt(a + hw, h * 0.38)} ${pt(a + nw, h * 0.3)} ${pt(a + nw, 0)}` +
        end
      );
    };
    const R = PZ_R;
    const cells = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const j = at(r, c);
        if (j < 0) continue;
        const up = at(r - 1, c) >= 0 ? edge(`v${r - 1},${c}`) : null,
          right = at(r, c + 1) >= 0 ? edge(`h${r},${c}`) : null,
          down = at(r + 1, c) >= 0 ? edge(`v${r},${c}`) : null,
          left = at(r, c - 1) >= 0 ? edge(`h${r},${c - 1}`) : null;
        const path =
          `M${R} 0` +
          side(0, 0, 100, 0, up, up ? -up.d : 0) +
          `Q100 0 100 ${R}` +
          side(100, 0, 100, 100, right, right ? right.d : 0) +
          `Q100 100 ${100 - R} 100` +
          side(100, 100, 0, 100, down, down ? down.d : 0) +
          `Q0 100 0 ${100 - R}` +
          side(0, 100, 0, 0, left, left ? -left.d : 0) +
          `Q0 0 ${R} 0Z`;
        cells[j] = { r, c, path };
      }
    return { cols, rows, cells, W: cols * 100 + 2 * PZ_M, H: rows * 100 + 2 * PZ_M };
  }
  const pieceSVG = (path, fill) =>
    `<svg class="pz-svg" viewBox="${-PZ_M} ${-PZ_M} ${100 + 2 * PZ_M} ${100 + 2 * PZ_M}" aria-hidden="true"><path d="${path}" fill="${fill}"/></svg>`;
  /* what the puzzle is made of: āyāt (a checkpoint, or a short sūrah) or, for the Big Puzzle, checkpoints */
  /* The Big Puzzle is the biggest puzzle of the sūrah: a long one (6 checkpoints or more) has a piece for
     each checkpoint; a shorter one is cut into about 8–12 even pieces of 1–3 āyāt (a sūrah of 9 āyāt: 9 pieces),
     so it is never just two or three pieces. */
  function bigGroups(s) {
    if (s.P.length >= 6) return s.P.map((P) => range(P));
    const N = s.ayat.length,
      n = Math.ceil(N / Math.ceil(N / 12)),
      out = [];
    for (let j = 0, k = 0; j < n; j++) {
      const size = Math.floor(N / n) + (j < N % n ? 1 : 0);
      out.push(range({ from: k, to: k + size - 1 }));
      k += size;
    }
    return out;
  }
  const groupLabel = (ks) => (ks.length === 1 ? String(ks[0] + 1) : `${ks[0] + 1}–${ks[ks.length - 1] + 1}`);
  function puzzleItems() {
    const s = S[st.i];
    // the pictures sit in the middle of the piece, clear of the holes (a third picture goes on a second row)
    const fit = (a) => `<span class="pics pzpics n${a.scene.length}">${a.scene.map((e) => `<span class="e">${e}</span>`).join('')}</span>`;
    if (st.p === 'all')
      return bigGroups(s).map((ks) =>
        ks.length === 1
          ? { html: fit(s.ayat[ks[0]]), say: ks, label: `${AY(s)} ${ks[0] + 1}`, ems: s.ayat[ks[0]].scene }
          : {
              html: `<span class="pzgroup"><span class="gm">${ks.map((k) => s.ayat[k].scene[0]).join('')}</span><b>${groupLabel(ks)}</b></span>`,
              say: ks,
              label: `āyāt ${groupLabel(ks)}`,
              ems: ks.map((k) => s.ayat[k].scene[0]),
            },
      );
    // (v2.12.2) a long āyah gives a piece for each of its parts, with that part's pictures and words
    const us = units(ctx());
    return us.map((u) => {
      const a = bite(s.ayat[u.k], u.q);
      return u.q == null
        ? { html: fit(a), say: [u.k], label: `${AY(s)} ${u.k + 1}`, num: unitNum(u, us), ar: a.ar, ems: a.scene }
        : { html: fit(a), say: [u.k], play: [[s.n, u.k + 1, u.w[0], u.w[1]]], label: unitName(u, us), num: unitNum(u, us), ar: wordsOf(a.ar).slice(u.w[0], u.w[1] + 1).join(' '), ems: a.scene };
    });
  }
  V.order = () => {
    const s = S[st.i],
      big = st.p === 'all',
      items = puzzleItems(),
      n = items.length;
    const J = jigsaw(n, n <= 4 ? 2 : 3, s.n * 10 + (big ? 9 : st.p), prefs.pzrtl);
    const pct = (v, of) => ((v / of) * 100).toFixed(3) + '%';
    const box = (c, r, pad) => `left:${pct(c * 100 + pad, J.W)};top:${pct(r * 100 + pad, J.H)};width:${pct(100 + 2 * (PZ_M - pad), J.W)};height:${pct(100 + 2 * (PZ_M - pad), J.H)}`;
    const outlines = J.cells
      .map((cl, j) => (st.placed[j] ? '' : `<g data-j="${j}" transform="translate(${cl.c * 100} ${cl.r * 100})"><path class="pz-hole" d="${cl.path}"/><text x="50" y="62" text-anchor="middle">${big ? groupLabel(items[j].say) : items[j].num}</text></g>`))
      .join('');
    const saying = st.say != null ? items[st.say] : null;
    const slots = J.cells
      .map((cl, j) =>
        st.placed[j]
          ? `<button class="pzp" style="${box(cl.c, cl.r, 0)}" data-act="pzsay" data-j="${j}" aria-label="Hear ${items[j].label}">${pieceSVG(cl.path, pzFill(items[j], j))}<span class="pzbody">${items[j].html}</span></button>`
          : `<button class="slot pzslot ${st.sel != null ? 'ready' : ''}" style="${box(cl.c, cl.r, PZ_M)}" data-act="slot" data-j="${j}" aria-label="Place for ${items[j].label}"></button>`,
      )
      .join('');
    const left = st.deck.filter((j) => !st.placed[j]);
    const full = !left.length;
    return `<div class="screen" style="${cv(s.color)}">
    ${bar(big ? 'Big Puzzle' : 'Picture Puzzle', `${s.name}${big ? ' · ' + whole(s) : multi(s) ? ' · ' + partLabel(s, st.p) : ''}`, 'surah')}
    ${heartsBar()}
    ${coach(
      full
        ? 'All in place! 🎉'
        : st.sel != null
          ? 'Now tap the place where it fits!'
          : saying
            ? `🗣️ <b>Say ${saying.label}!</b> Then the next piece.`
            : big
              ? s.P.length >= 6
                ? 'Each checkpoint is a big piece. <b>Drag</b> them together in order!'
                : 'The whole sūrah in one puzzle. <b>Drag</b> every piece into its place!'
              : `<b>Drag</b> each piece to where it fits, and say that ${items.some((it) => it.play) ? 'part' : AY(s)}! Each piece fits in only one place.`,
      '🧩',
    )}
    <div class="pzboard ${full ? 'full' : ''}" style="aspect-ratio:${J.W}/${J.H}">
      <svg class="pz-holes" viewBox="${-PZ_M} ${-PZ_M} ${J.W} ${J.H}" aria-hidden="true">${outlines}</svg>
      ${slots}
    </div>
    <div class="deck pzdeck">${left.map((j) => `<div class="pcard pzt ${st.sel === j ? 'sel' : ''}" data-k="${j}" role="button" aria-label="Puzzle piece">${pieceSVG(J.cells[j].path, pzFill(items[j], j))}<span class="pzbody">${items[j].html}</span></div>`).join('')}</div>
    ${saying && !big ? `<details class="adult"><summary>👁️ Grown-up check · ${saying.label}</summary><div class="ar sm" lang="ar">${saying.ar || tajAyah(s, s.ayat[saying.say[0]])}</div></details>` : ''}
  </div>`;
  };

  /* ---------- DONE ---------- */
  /* the waiting gifts: a small gift box that rattles, with how many are waiting */
  const giftArt = (g, open) => ART.gift({ tier: giftTier(g), open: !!open, kind: g.k === 'i' ? 'item' : 'sticker' });
  function giftIcon(prof, cls) {
    const n = prof.pending.length;
    if (!n) return '';
    return `<button class="icon-btn giftico ${cls || ''}" data-act="opengift" aria-label="${n} gift${n > 1 ? 's' : ''} to open"><span class="rattle">${giftArt(prof.pending[0])}</span><span class="badge">${n}</span></button>`;
  }
  /* The campfire burning up from where it was to roaring, a step at a time (v2.8.4): after practising a memorized
     sūrah, and after passing the Teacher's test; or burning down (to < from, v2.9.0): a test with mistakes. */
  function fireRise(from, to) {
    if (from < 0) return '';
    to = to == null ? 5 : to;
    const lv = [];
    for (let l = Math.min(5, from); to >= from ? l <= to : l >= to; l += to >= from ? 1 : -1) lv.push(l);
    return `<span class="firerise" role="img" aria-label="Campfire: ${FIRE_WORD[to]}">${lv.map((l, j) => `<span class="fr-st ${j === lv.length - 1 ? 'last' : ''} ${j === 0 ? 'first' : ''}" style="--d:${0.3 + j * 0.4}s">${ART.campfire(l)}</span>`).join('')}</span>`;
  }
  // the way to the next prize (v2.10.0): a star slot for each star it takes, the ones won filled and the new one(s)
  // popping in, so a child sees the star they just won counting; a long way: the bar grows from where it was
  function nextPrizeNote(prof, gained) {
    const nx = nextPrize(prof);
    if (!nx) return '';
    const tot = totalStars(prof),
      left = nx.track - tot,
      prev = TRACK.filter((it) => it.track <= tot).slice(-1)[0],
      from = prev ? prev.track : 0,
      need = nx.track - from,
      have = tot - from,
      fresh = Math.min(have, gained || 0);
    const pct = Math.round((have / need) * 100),
      pct0 = Math.round(((have - fresh) / need) * 100);
    const track =
      need <= 12
        ? `<span class="np-slots">${[...Array(need).keys()].map((j) => `<i class="${j < have ? 'on' : ''} ${j >= have - fresh && j < have ? 'new' : ''}" style="--j:${Math.max(0, j - (have - fresh))}">★</i>`).join('')}</span>`
        : `<i class="np-bar"><i class="${fresh ? 'grow' : ''}" style="--from:${pct0}%;width:${pct}%"></i></i>`;
    return `<div class="nextprize"><span class="np-sil">${ART.silhouette(nx.id, prof.look)}</span><span><b>${left} more star${left > 1 ? 's' : ''}</b> to your next prize!${track}</span></div>`;
  }
  function giftTier(g) {
    if (!g) return 1;
    return g.k === 'i' ? Math.max(1, ITEM[g.id].tier || 1) : 1;
  }
  V.done = () => {
    const s = S[st.i];
    const plain = st.plain; // Word Steps keeps its celebration emoji-free
    const nst = st.stars == null ? 1 : st.stars; // the Big Puzzle gives no star
    const stars = plain ? `<span class="tstar">★</span>`.repeat(nst) : '<span>⭐</span>'.repeat(nst);
    const prof = P();
    // a recovered item flies back onto the sad explorer, who then smiles (and shines when nothing else is lost)
    const found =
      st.found && st.found.length
        ? (() => {
            const without = Object.assign(wornOutfit(prof), pinned(prof));
            st.found.forEach((id) => {
              if (without[ITEM[id].slot] === id) delete without[ITEM[id].slot];
            });
            const fly = st.found.map((id, k) => `<span class="rv-fly" style="animation-delay:${0.35 + k * 0.25}s">${itemPic(id)}</span>`).join('');
            return `<div class="found shine"><span class="recov"><span class="rv-sad">${ART.explorer(prof.look, without, { view: 'front', mood: 'sad' })}</span><span class="rv-happy">${explorer({ view: 'front', mood: prof.lost.length ? 'none' : 'shine' })}</span>${fly}</span><span>You got your <b>${st.found.map((id) => itemName(id)).join(' and ')}</b> back!${prof.lost.length ? '' : ' Your explorer is shining again!'}</span></div>`;
          })()
        : '';
    const world = st.world
      ? `<div class="worlddone"><b>🌍 World ${st.world.wi + 1} complete!</b><span>${esc(worldName(st.world.wi))}: a star in every ${st.world.wi === GARDEN_W ? 'stop' : 'sūrah'}.</span>${st.world.heart ? `<span class="hup">${ART.heart(true)} +1 heart! You now have ${st.world.hearts} hearts in review games.</span>` : ''}</div>`
      : '';
    const g = prof.pending[0];
    return `<div class="screen donescr" style="${cv(s.color)}">
    <div class="dtop">
    ${plain ? `<div class="medal"><span>★</span></div>` : `<div class="big">${st.big || FEST_BIG[occasion()] || '🎉'}</div>`}
    <h2>MāshāAllāh!</h2>
    <p>${st.msg}</p>
    <div class="trophy-stars">${st.noStar ? '' : stars}${st.fireFrom >= 0 && (st.noStar || st.fireFrom < 5) ? fireRise(st.fireFrom) : ''}</div>
    </div>
    <div class="dbody">
    ${occasion() ? `<div class="memo gold">${GREET[occasion()]}</div>` : ''}
    ${st.designs ? `<div class="memo gold">🌟 Every sūrah memorized! All ${st.designs} designs are yours. Their colours and patterns keep coming as gifts.</div>` : ''}
    ${st.allStars ? `<div class="memo gold">🌟 Every star in <b>${s.name}</b>! A golden treasure is waiting for you.</div>` : ''}
    ${found}
    ${world}
    ${st.cpGift ? `<div class="memo">🚩 Checkpoint crossed! A little gift for you.</div>` : ''}
    ${st.prizes ? `<div class="memo">⭐ ${totalStars()} stars! ${st.prizes > 1 ? st.prizes + ' prizes' : 'A prize'} for you.</div>` : ''}
    ${st.badge ? `<div class="memo gold">🏅 ${st.badge}! A special badge for you.</div>` : ''}
    ${st.rides ? `<div class="memo gold">🚀 A whole world all golden! A special ride is waiting for you.</div>` : ''}
    ${st.noStar || s.garden ? '' : nextPrizeNote(prof, st.gained)}
    ${g ? `<button class="giftbtn dgift" data-act="opengift"><span class="rattle">${giftArt(g)}</span>${prof.pending.length > 1 ? `<span class="badge">${prof.pending.length}</span>` : ''}<b>${prof.pending.length > 1 ? prof.pending.length + ' gifts' : 'A gift'} for you!</b><small>Tap to open</small></button>` : ''}
    <div class="row drow">
      ${st.nextAct ? `<button class="btn go wide" data-act="${st.nextAct}" ${st.nextP != null ? `data-p="${st.nextP}"` : ''}>${st.nextLabel}</button>` : ''}
      <button class="btn wide" data-act="back" data-to="surah">🧭 Back to ${s.name}</button>
    </div>
    <div class="row"><button class="btn small" data-act="back" data-to="map">🗺️ Map</button>${g ? '<button class="btn small" data-act="savefile">💾 Save progress</button>' : ''}</div>
    </div>
  </div>`;
  };

  /* ---------- MY EXPLORER (wardrobe + collection) ---------- */
  /* newest win first: position in prof.got (higher = newer), -1 if never won */
  const gotAt = (prof, key) => prof.got.indexOf(key);
  // why a Hidden Garden thing was given, on its gift card (v2.12.0)
  const gardenWhy = (it) =>
    it.garden === 'drop'
      ? 'A surprise from the Hidden Garden!'
      : it.garden === 'ride'
        ? 'For making the whole Hidden Garden golden: every star in every stop! Climb aboard!'
        : it.gold
          ? `For every star in ${GS[it.garden - 1].name}. MāshāAllāh!`
          : `For memorizing ${GS[it.garden - 1].name}. MāshāAllāh!`;
  // how a Hidden Garden thing is won (v2.12.0)
  const gardenHint = (it) => (it.garden === 'drop' ? 'A Garden surprise' : it.garden === 'ride' ? 'The whole Garden golden' : it.gold ? `Every star in ${GS[it.garden - 1].name}` : `Memorize ${GS[it.garden - 1].name}`);
  function itemCell(it, prof, worn) {
    const owned = starter(it) || prof.items.includes(it.id);
    const lost = prof.lost.find((x) => x.id === it.id);
    const on = worn[it.slot] === it.id || (!worn[it.slot] && wornByDefault(it));
    if (lost)
      return `<button class="icell lost" data-act="goto" data-i="${BYN[lost.n].idx}"><span class="iart">${itemPic(it.id)}</span><span class="lostbadge">${ART.lostMarker()}</span><small>Lost at ${BYN[lost.n].name}!</small></button>`;
    if (owned)
      return `<button class="icell t${it.tier || 0} ${it.gold ? 'gold' : ''} ${on ? 'on' : ''}" data-act="equip" data-id="${it.id}" aria-pressed="${on}"><span class="iart">${itemPic(it.id)}</span><small>${itemName(it.id)}</small>${prefs.teacher && blocksOf(it.id).length ? `<span class="iblk" aria-label="Blocks ${blocksOf(it.id).map((k) => THROW[k].name).join(', ')}">${blockIcons(blocksOf(it.id))}</span>` : ''}${prof.fresh.includes('i:' + it.id) ? NEWDOT : ''}</button>`;
    return `<div class="icell locked ${it.gold || it.wgold ? 'goldlock' : ''}"><span class="iart">${ART.silhouette(it.id, P().look)}</span><small>${it.garden ? gardenHint(it) : it.wgold ? `World ${it.wgold} all golden` : it.quest === 'staff' ? 'At the summit' : it.quest === 'pics' ? `Name ${it.pics} pictures (🔎 riddles)` : it.quest ? 'Pass your Teacher’s test' : it.feat ? FEAT_HINT[it.feat] : it.drop ? 'A surprise gift' : it.track ? `At ${it.track} ⭐` : it.from === CROWN_N ? (it.gold ? `Every star in ${BYN[it.from].name}, all memorized` : 'Every sūrah memorized') : it.gold ? `Every star in ${BYN[it.from].name}` : `A star in ${BYN[it.from].name}`}</small></div>`;
  }
  function stickerCell(id, prof) {
    const on = prof.badge === id || prof.medal === id;
    return `<button class="scell ${on ? 'on' : ''}" data-act="stick" data-id="${id}" aria-pressed="${on}">${ART.sticker(id)}<small>${STICKER[id].name}</small>${prof.fresh.includes('s:' + id) ? NEWDOT : ''}</button>`;
  }
  // which My Explorer tab a "new" key belongs to (v2.12.16: seen there, it stops being new right away)
  const freshTab = (k) => (k[0] === 's' ? (STICKER[k.slice(2)] && STICKER[k.slice(2)].badge ? 'badges' : 'stickers') : ITEM[k.slice(2)] ? ITEM[k.slice(2)].slot : '');
  const unfresh = (test) => {
    const prof = P(),
      left = prof.fresh.filter((k) => !test(k));
    if (left.length === prof.fresh.length) return;
    prof.fresh = left;
    save();
  };
  /* My Explorer: the explorer always stays in view. Only the bottom part changes: a row of categories
     (a dot marks the ones with something new) and that category's things, newest first, in a row that
     scrolls sideways. */
  V.bag = () => {
    const prof = P(),
      tab = st.tab || 'hat',
      worn = wornOutfit(prof);
    const tabs = [...SLOTS.filter((t) => t !== 'hijab' || kidOf(prof) === 'girl'), 'stickers', 'badges']
      .map((t) => {
        const ic = t === 'stickers' ? '⭐' : t === 'badges' ? '🏅' : t === 'stick' ? STICK_IC : SLOT_INFO[t][0];
        const nm = t === 'stickers' ? 'Stickers' : t === 'badges' ? 'Badges' : SLOT_INFO[t][1];
        const isNew = prof.fresh.some((k) => freshTab(k) === t);
        return `<button class="wtab ${tab === t ? 'on' : ''} ${isNew ? 'hasnew' : ''}" data-act="tab" data-t="${t}"><span>${ic}</span><small>${nm}</small>${isNew ? NEWDOT : ''}</button>`;
      })
      .join('');
    let body;
    if (tab === 'look') body = `<div class="wscroll-v">${lookControls(prof)}</div>`;
    else if (tab === 'stickers') {
      const mine = prof.stickers.slice().sort((a, b) => gotAt(prof, 's:' + b) - gotAt(prof, 's:' + a));
      const locked = REG_STK.filter((x) => !prof.stickers.includes(x.id)),
        bonus = prof.stickers.filter((id) => STICKER[id].fill).length;
      // the ones still to win: the same tiles as things still to find (a ? for a sticker)
      const seasons = nextSeasons().filter((x) => !prof.stickers.includes(x.id)).map((x) => `<div class="icell locked goldlock"><span class="iart sil">${ART.sticker(x.id)}</span><small>${x.season}</small></div>`).join(''); // (v2.9.0)
      body = `<div class="wrow">${mine.filter((id) => !STICKER[id].badge).map((id) => stickerCell(id, prof)).join('')}${locked.map(() => `<div class="icell locked"><span class="iart"><span class="lockq">?</span></span><small>A gift to win</small></div>`).join('')}${seasons}</div>
      <p class="wnote2">${mine.some((id) => !STICKER[id].badge) ? 'Tap a sticker to stick it on. Tap again to take it off.' : 'Finish games to win stickers.'} ${prof.stickers.filter((id) => !STICKER[id].badge && !STICKER[id].season && !STICKER[id].fill).length} of ${REG_STK.length} stickers${bonus ? ` · ${bonus} bonus` : ''}</p>`;
    } else if (tab === 'badges') {
      // (v2.11.0) the badges, worn on the other side of the shirt from the sticker; still to win: a shadow. Star badges
      // for every 100 stars, world badges (v2.11.1) for every world memorized
      const badges = ART.BADGES.map((b) => (prof.stickers.includes(b.id) ? stickerCell(b.id, prof) : `<div class="icell locked goldlock"><span class="iart sil">${ART.sticker(b.id)}</span><small>${b.world ? `Memorize World ${b.world}` : b.streak ? `${b.streak} days in a row` : `At ${b.stars} ⭐`}</small></div>`)).join('');
      body = `<div class="wrow">${badges}</div><p class="wnote2">For stars, worlds and long streaks · tap to pin one on</p>`;
    } else {
      // won things newest first, then the starting clothes, then the ones still to find
      const list = ITEMS.filter((it) => it.slot === tab && forKid(it, prof) && (!it.gold || prof.items.includes(it.id) || prof.items.includes(it.base)));
      const won = list.filter((it) => !starter(it) && prof.items.includes(it.id)).sort((a, b) => gotAt(prof, 'i:' + b.id) - gotAt(prof, 'i:' + a.id));
      const rank = (it) => (starter(it) ? 0 : it.garden ? 3000 + (it.garden === 'drop' ? 10 : 0) : it.drop ? 1500 : it.track ? 2000 + it.track : 1000); // to find: sūrah treasures, surprises, the star track, the Garden's
      const rest = list.filter((it) => !won.includes(it)).sort((a, b) => rank(a) - rank(b));
      body = `<div class="wrow">${[...won, ...rest].map((it) => itemCell(it, prof, worn)).join('')}</div><p class="wnote2">${SLOT_INFO[tab][1]} · won ${winnable(prof, tab).filter((it) => prof.items.includes(it.id)).length} of ${winnable(prof, tab).length} · tap to ${tab === 'stick' || tab === 'shield' ? 'hold' : tab === 'pet' ? 'take along' : 'wear'}${nextPrize(prof) ? ` · next prize at ${nextPrize(prof).track} ⭐` : ''}</p>`;
    }
    const fancy = Object.values(worn).some((id) => !starter(ITEM[id])) || prof.badge || prof.medal;
    const comfy = prof.stash
      ? `<button class="wd-side wd-comfy on" data-act="comfy" aria-label="Put my things back on">✨<small>Back</small></button>`
      : `<button class="wd-side wd-comfy" data-act="comfy" ${fancy ? '' : 'disabled'} aria-label="Just comfy clothes">👕<small>Comfy</small></button>`;
    return `<div class="screen bagscr ${st.fullView && tab !== 'look' ? 'fullv' : ''}">
    ${bar(whoBtn(prof, 'My Explorer'), prof.name || store.profiles.filter((p) => p.made).length > 1 ? 'My Explorer' : '', 'map', giftIcon(prof, 'inbar') + `<button class="btn small editme" data-act="editme" aria-label="Change your explorer: name and look">✏️</button>`)}
    <div class="wd-stage"><button class="wd-ex" data-act="exmove" aria-label="Tap your explorer">${explorer({ view: st.backView && tab !== 'look' ? 'back' : 'front' })}</button>${tab === 'look' ? '' : `${comfy}<button class="wd-side wd-turn" data-act="turn" aria-label="Turn around">↻<small>Turn</small></button><button class="wd-side wd-full" data-act="exfull" aria-label="See your explorer big">${ICON.fsIn}<small>View</small></button><button class="wd-side wd-show" data-act="show" aria-label="My achievements">🏆<small>Awards</small></button>`}</div>
    ${tab === 'look' ? '' : `<div class="wtwrap"><div class="wtabs" id="wtabs">${tabs}</div><button class="cpmore cpless" data-act="wtscroll" data-d="-1" aria-label="Earlier categories">‹</button><button class="cpmore" data-act="wtscroll" data-d="1" aria-label="More categories">›</button></div>`}
    <div class="wbody">${body}</div>
  </div>`;
  };

  // My Explorer: swipe left or right on the explorer to turn them around
  let swipe = null;
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (st.view !== 'bag' || !e.target.closest || !e.target.closest('.wd-stage')) return;
      swipe = { x: e.clientX, y: e.clientY, t: Date.now() };
    },
    { passive: true },
  );
  document.addEventListener(
    'pointerup',
    (e) => {
      const sw0 = swipe;
      swipe = null;
      if (!sw0 || st.view !== 'bag') return;
      const dx = e.clientX - sw0.x,
        dy = e.clientY - sw0.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - sw0.t < 800) {
        sfx.whoosh();
        st.backView = !st.backView;
        swiped = Date.now();
        render();
      }
    },
    { passive: true },
  );
  let swiped = 0;

  /* ---------- MY ACHIEVEMENTS: the explorer in their world, with what they've done ---------- */
  function achievements(prof) {
    let ayat = 0;
    J.forEach((s) => { // (v2.12.8: Juz ʿAmma's āyāt only, as the total is; the Garden's were counted too)
      const r = prof.prog[s.n];
      s.P.forEach((P0, p) => {
        const x = r && r.parts[p];
        if (!x) return;
        if (x.learn) ayat += P0.to - P0.from + 1;
        else for (let b = x.la; b; b >>= 1) ayat += b & 1;
      });
    });
    return {
      stars: totalStars(prof),
      surahs: doneSurahs(prof),
      memorized: J.filter((s) => surahDone(s, prof)).length,
      ayat,
      allAyat: J.reduce((t, s) => t + s.ayat.length, 0),
      items: prof.items.filter((id) => ITEM[id] && !starter(ITEM[id]) && !ITEM[id].garden).length + prof.stickers.filter((id) => !STICKER[id].badge && !STICKER[id].year && !STICKER[id].fill).length,
      allItems: winnable(prof).length + REG_STK.length + ART.SEASONS.filter((x) => !x.year).length, // (v2.8.4: so a child can aim for 100%; a year's special-day stickers are a bonus)
      badges: prof.stickers.filter((id) => STICKER[id].badge).length,
      time: prof.time || 0,
      streak: streakNow(prof),
      found: prof.found.length,
      best: prof.best || 0,
      riddles: (prof.riddle && prof.riddle[1] - (prof.riddle[5] || 0)) || 0, // (v2.14.0: the things found; picture riddles go round and round)
    };
  }
  function fmtTime(sec) {
    const m = Math.round(sec / 60);
    if (m < 1) return sec > 0 ? 'under a minute' : '0 min'; // (v2.12.10: not “not yet”)
    if (m < 60) return `${m} min`;
    return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
  }
  // how much of the quest is done (v2.10.0): āyāt learned 30%, sūrahs memorized 30%, sūrahs golden 40% (the tree's
  // growth without the practice on top), to one decimal, never rounded up to 100 before it is
  function questPct(prof) {
    const a = achievements(prof),
      gold = J.filter((s) => surahStars(s, prof) >= surahMax(s)).length,
      v = 100 * ((0.3 * a.ayat) / a.allAyat + (0.3 * a.memorized) / J.length + (0.4 * gold) / J.length);
    const r = Math.floor(v * 10) / 10;
    return Number.isInteger(r) ? String(r) : r.toFixed(1); // (v2.12.8: 22%, not 22.0%)
  }
  // (v2.10.0) ten boxes, by priority: memorizing (how much, sūrahs, āyāt) and the things won, then stars and star
  // badges, then the side activities (journal, riddles), then days in a row and time
  const ACH_ROWS = (a, prof) => [
    ['🧠', `${questPct(prof)}%`, 'memorized'],
    ['🌸', `${a.memorized}`, `of ${J.length} sūrahs learned`],
    ['🍃', `${a.ayat}`, `of ${a.allAyat} āyāt learned`],
    ['🎁', `${a.items}`, `of ${a.allItems} things won`],
    ['⭐', `${a.stars}`, `of ${MAX_STARS} stars`],
    ['🏅', `${a.badges}`, `of ${ART.BADGES.length} badges`],
    [BOOK_IC, `${a.found}`, `of ${JKEYS.size} journal finds`], // (the map's journal book, v2.10.1)
    ['🔎', `${Math.min(a.riddles, riddleCount('j'))}`, `of ${riddleCount('j')} riddles found`],
    ['🏃', `${a.streak} ${a.streak === 1 ? 'day' : 'days'}`, `in a row · best ${a.best}`],
    ['⏱️', fmtTime(a.time), 'spent learning'],
  ];
  V.show = () => {
    const prof = P(),
      a = achievements(prof);
    return `<div class="screen showscr">
    ${bar(whoBtn(prof, 'My Achievements'), prof.name || store.profiles.filter((p) => p.made).length > 1 ? 'My Achievements' : '', 'bag')}
    <div class="show-stage"><button class="wd-ex" data-act="exmove" aria-label="Tap your explorer">${explorer({ view: 'front' })}</button></div>
    <div class="achgrid">${ACH_ROWS(a, prof)
      .map(([ic, big, sub]) => `<div class="ach"><span class="ach-ic">${ic}</span><b>${big}</b><small>${sub}</small></div>`)
      .join('')}</div>
    <div class="row"><button class="btn go wide" data-act="share">📤 Share</button></div>
    <p class="saveinfo center">Learning time counts while the game is open and being used. It's kept on this device only.</p>
  </div>`;
  };
  /* Share: the achievements page drawn as a picture (an SVG drawn into a canvas), handed to the phone's share
     sheet, or downloaded where sharing files isn't possible. Nothing is uploaded anywhere. */
  let fontData = null;
  function fontURL() {
    if (fontData) return Promise.resolve(fontData);
    return fetch('fonts/baloo-2-latin.woff2')
      .then((r) => r.blob())
      .then((b) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res((fontData = fr.result)); fr.readAsDataURL(b); }))
      .catch(() => '');
  }
  async function shareCard() {
    const prof = P(),
      a = achievements(prof),
      wi = worldOf(S[prof.at] || S[0]),
      W = ART.WORLDS[wi];
    const font = await fontURL();
    const X = 1080,
      Y = 1350;
    const props = (ART.PROPS_BY_WORLD[wi] || [])
      .filter((n) => n !== 'peak-summit')
      .slice(0, 5)
      .map((n, j) => {
        const sv = ART.props[n] || '';
        const tall = /viewBox="0 0 100 150"/.test(sv),
          w = [150, 110, 130, 160, 100][j],
          h = tall ? w * 1.5 : w,
          x = [40, 250, 690, 880, 560][j];
        return sv.replace('<svg ', `<svg x="${x}" y="${720 - h}" width="${w}" height="${h}" `);
      })
      .join('');
    const ex = explorer({ view: 'front' }).replace('<svg ', '<svg x="345" y="180" width="400" height="600" ');
    const rows = ACH_ROWS(a, prof).slice(0, 10); // (five rows of two: the first ten by priority)
    const cells = rows
      .map(([ic, big, sub], j) => {
        const col = j % 2,
          row = Math.floor(j / 2),
          x = 80 + col * 470,
          y = 776 + row * 100; // (five rows of two since v2.10.0: clear of the address at the bottom)
        return `<g transform="translate(${x} ${y})"><rect width="450" height="90" rx="28" fill="#ffffff" fill-opacity=".92"/>${ic[0] === '<' ? ic.replace('<svg ', '<svg x="26" y="22" width="54" height="46" ') : `<text x="30" y="60" font-size="44">${ic}</text>`}<text x="100" y="48" font-size="38" font-weight="800" fill="#2b2340">${esc(big)}</text><text x="100" y="77" font-size="24" font-weight="700" fill="#6b6385">${esc(sub)}</text></g>`;
      })
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${X}" height="${Y}" viewBox="0 0 ${X} ${Y}">
      <style>${font ? `@font-face{font-family:'Baloo 2';src:url(${font}) format('woff2');font-weight:400 800}` : ''}text{font-family:'Baloo 2',ui-rounded,system-ui,sans-serif}</style>
      ${ART.defs().replace(/^<svg[^>]*>|<\/svg>$/g, '')}
      <defs><linearGradient id="shsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${W.sky[0]}"/><stop offset="1" stop-color="${W.sky[1]}"/></linearGradient></defs>
      <rect width="${X}" height="${Y}" fill="url(#shsky)"/>
      <path d="M0 700C220 650 420 690 600 680S900 650 1080 690V${Y}H0Z" fill="${W.ground[0]}"/><path d="M0 760C260 730 520 770 760 750S980 740 1080 760V${Y}H0Z" fill="${W.ground[1]}"/>
      ${props}
      <ellipse cx="540" cy="762" rx="100" ry="15" fill="#2b2340" opacity=".15"/>
      ${ex}
      <text x="540" y="96" text-anchor="middle" font-size="64" font-weight="800" fill="#2b2340">${esc(prof.name || 'Explorer')}</text>
      <text x="540" y="146" text-anchor="middle" font-size="30" font-weight="700" fill="#2b2340" opacity=".75">Little Hafiz Quest · Juz ‘Amma by heart</text>
      ${cells}
      <text x="540" y="1318" text-anchor="middle" font-size="24" font-weight="700" fill="#2b2340" opacity=".7">${esc(location.host + location.pathname.replace(/[^/]*$/, ''))}</text>
    </svg>`;
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
    const cv2 = document.createElement('canvas');
    cv2.width = X;
    cv2.height = Y;
    cv2.getContext('2d').drawImage(img, 0, 0, X, Y);
    const blob = await new Promise((res) => cv2.toBlob(res, 'image/png'));
    const name = `${(prof.name || 'explorer').replace(/[^\w-]+/g, '-')}-little-hafiz-quest.png`;
    card = { blob, name, file: new File([blob], name, { type: 'image/png' }), url: cv2.toDataURL('image/png') };
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [card.file] }));
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card sharecard"><img class="shareimg" src="${card.url}" alt="${esc(prof.name || 'My explorer')} on Little Hafiz Quest">
      <p class="saveinfo center">Share it with family, or save the picture. On a phone you can also press and hold the picture to save it to your photos.</p>
      <div class="row">${canShare ? '<button class="btn go wide" data-act="sharego">📤 Share</button>' : ''}<button class="btn wide ${canShare ? '' : 'go'}" data-act="sharesave">⬇️ Save picture</button></div>
      <div class="row"><button class="btn small" data-act="cno">Close</button></div></div>`;
    m.classList.add('show');
  }
  let card = null; // the last picture made for sharing
  async function shareGo() {
    if (!card) return;
    try {
      await navigator.share({ files: [card.file], title: 'Little Hafiz Quest', text: `${P().name || 'My explorer'} on Little Hafiz Quest` });
    } catch (e) {} // the share sheet was closed
  }
  function shareSave() {
    if (!card) return;
    const u = URL.createObjectURL(card.blob);
    const aEl = document.createElement('a');
    aEl.href = u;
    aEl.download = card.name;
    document.body.appendChild(aEl);
    aEl.click();
    aEl.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    toast('Picture saved to your downloads');
  }

  /* ---------- EXPLORERS: switch, add, share & sync, back up, start again ---------- */
  /* On the start screen, outside the quest. Remove needs a press and hold (the border fills up). */
  const holdBtn = (act, label, data, tip) =>
    `<button class="btn small danger holdbtn" data-hold="${act}" ${data || ''} data-tip="${tip}"><svg class="holdring" aria-hidden="true"><rect width="100%" height="100%" rx="14" pathLength="100"/></svg>${label}</button>`;
  // an explorer's stars and sūrahs, as on the map
  const exStats = (p) => `<small class="exstats"><span aria-label="stars">⭐ ${totalStars(p)}</span><span aria-label="sūrahs">📖 ${doneSurahs(p)}</span></small>`;
  V.explorers = () => {
    const prof = P(),
      nm = prof.name ? esc(prof.name) : 'this explorer';
    const rows = store.profiles
      .map((p) => {
        const on = p.id === store.cur;
        return `<div class="exrow ${on ? 'on' : ''}"><button class="exsel" data-act="pickprof" data-id="${p.id}" aria-pressed="${on}"><span class="phead">${explorer({ view: 'front', cls: 'mini' }, p)}</span><span><b>${p.name ? esc(p.name) : 'Explorer'}</b>${exStats(p)}</span></button>
          <button class="btn small" data-act="editlook" data-id="${p.id}" aria-label="Change look">✏️</button>${holdBtn('delprof', 'Remove', `data-id="${p.id}"`, `Press and hold to remove ${p.name ? esc(p.name) : 'this explorer'}`)}</div>`;
      })
      .join('');
    return `<div class="screen exscr">
    ${bar('Explorers', noExplorers() ? 'Add one for each child (or grown-up)' : `${store.profiles.length} on this phone`, 'splash')}
    <div class="sheet">
      <h3>🧒 Your explorers</h3>
      ${rows}
      ${store.profiles.length < MAX_EXPLORERS ? '<div class="setrow" style="justify-content:center"><button class="btn small" data-act="newprof">➕ Add explorer</button></div>' : `<p class="saveinfo center">${MAX_EXPLORERS} explorers is the most for one phone.</p>`}
    </div>
    ${
      noExplorers()
        ? ''
        : `<div class="sheet">
      <h3>👨‍👩‍👧 Family sync</h3>
      <p class="saveinfo">Practicing on more than one phone? Share everyone's progress in one link or QR code, and the other phone adds it. Nothing is stored online.</p>
      <div class="row"><button class="btn go wide" data-act="syncshare">📤 Share</button><button class="btn wide" data-act="syncpaste">📋 Paste</button></div>
    </div>`
    }
    ${noExplorers() ? `<div class="sheet"><h3>👨‍👩‍👧 Family sync</h3><div class="setrow" style="justify-content:center"><button class="btn small" data-act="syncpaste">📋 Paste from family</button></div></div>` : ''}
    <div class="sheet">
      <h3>💾 Back up everything</h3>
      <p class="saveinfo">Every explorer in one file. Loading it adds to a phone, never takes away.</p>
      <div class="setrow" style="justify-content:center;gap:10px"><button class="btn small" data-act="savefile" ${noExplorers() ? 'disabled' : ''}>💾 Save</button>${canShareFiles() ? `<button class="btn small" data-act="sharefile" ${noExplorers() ? 'disabled' : ''}>📤 Share</button>` : ''}<button class="btn small" data-act="loadfile">📂 Load</button><input type="file" id="loadfile" accept=".json,.txt,application/json,text/plain" hidden></div>
    </div>
  </div>`;
  };
  // press and hold: the border fills up, then the action happens
  const HOLD_MS = 1600;
  let holding = null;
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('[data-hold]');
    if (!b) return;
    b._fired = false;
    b.classList.add('holding');
    holding = { b, t: setTimeout(() => {
      b._fired = true;
      b.classList.remove('holding');
      holding = null;
      runHold(b);
    }, HOLD_MS) };
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
    document.addEventListener(
      ev,
      (e) => {
        if (!holding || (ev === 'pointerleave' && e.target !== holding.b)) return; // only leaving the button itself
        clearTimeout(holding.t);
        holding.b.classList.remove('holding');
        holding = null;
      },
      true,
    ),
  );
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest && e.target.closest('[data-hold]')) e.preventDefault(); // a long press is the hold, not a menu
  });
  function runHold(b) {
    const act = b.dataset.hold;
    if (act === 'delprof') {
      const p = store.profiles.find((x) => x.id === b.dataset.id);
      if (!p) return;
      store.profiles = store.profiles.filter((x) => x.id !== p.id);
      if (store.cur === p.id) store.cur = store.profiles.length ? store.profiles[0].id : '';
      nobody = null;
      save(true);
      toast(`${p.name || 'The explorer'} was removed`);
    }
    sfx.boop();
    render();
  }

  /* ---------- FAMILY SYNC: one explorer, as a link or a QR code (js/sync.js) ---------- */
  const SYNC = window.LHQ_SYNC;
  const syncCtx = () => ({ surahs: S, items: ITEMS, stickers: [...ART.STICKERS, ...ART.BADGES, ...ART.SEASONS], looks: ART.LOOKS, slots: SLOTS, journal: [...JKEYS], journalJuz: JKEYS_JUZ, journalV4: JKEYS_V4, version: VERSION });
  const appURL = () => location.origin + location.pathname.replace(/index\.html$/, '');
  function qrSVG(text, e = 4) {
    const q = window.qrcode(0, 'L');
    q.addData(text, 'Byte');
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return `<svg class="qrsvg" viewBox="${-e} ${-e} ${n + 2 * e} ${n + 2 * e}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect x="${-e}" y="${-e}" width="${n + 2 * e}" height="${n + 2 * e}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }
  // (v2.13.11) everyone on the phone in one link: their faces, then their names
  const allNames = () => {
    const n = store.profiles.map((p) => (p.name ? esc(p.name) : 'Explorer'));
    return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || '';
  };
  V.syncshare = () => {
    const one = store.profiles.length === 1,
      who = one ? allNames() : 'everyone',
      prof = P();
    return `<div class="screen syncscr">
    ${bar('Share progress', one ? allNames() : 'Everyone', 'explorers')}
    <div class="sheet syncsheet">
      ${one ? `<div class="syncwho"><span class="phead">${explorer({ view: 'front', cls: 'mini' })}</span><span><b>${allNames()}</b>${exStats(prof)}</span></div>` : `<div class="syncwho fam"><span class="famheads">${store.profiles.map((p) => `<span class="phead">${explorer({ view: 'front', cls: 'mini' }, p)}</span>`).join('')}</span><span><b>Everyone</b><small>${allNames()}</small></span></div>`}
      ${st.link ? `<button class="qrbox" data-act="qrbig" aria-label="See the QR code bigger">${qrSVG(st.link)}</button>` : '<div class="qrbox wait">Making the code…</div>'}
      <p class="saveinfo center">Point the other phone's camera at the QR code (tap to enlarge), or send the link. Opening it adds ${one ? who + "'s" : "everyone's"} progress to that phone.</p>
      <div class="row"><button class="btn go wide" data-act="synclink" ${st.link ? '' : 'disabled'}>📤 Share</button><button class="btn wide" data-act="synccopy" ${st.link ? '' : 'disabled'}>📋 Copy</button></div>
      <p class="saveinfo center small">The link holds all of ${one ? who + "'s" : "everyone's"} progress. It isn't stored anywhere online.</p>
    </div>
  </div>`;
  };
  function openShare() {
    go('syncshare', { link: '' });
    SYNC.encodeFamily(store.profiles, syncCtx())
      .then((code) => {
        if (st.view === 'syncshare') {
          st.link = `${appURL()}#sync=${code}`;
          render();
        }
      })
      .catch(() => toast("The code couldn't be made on this phone."));
  }
  function copyText(t, done) {
    const ok = () => toast(done || 'Copied');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => prompt('Copy this:', t));
    else prompt('Copy this:', t);
  }
  /* receiving: from a link (#sync=…) or pasted */
  const codeIn = (text) => {
    const m = String(text || '').match(/sync=([A-Za-z0-9_-]{8,})/) || String(text || '').trim().match(/^([A-Za-z0-9_-]{16,})$/);
    return m ? m[1] : '';
  };
  let incoming = null; // { from (cleaned explorer), link, target }
  function openSync(code, link) {
    SYNC.decode(code, syncCtx())
      .then((raw) => {
        if (raw.family) return openFamily(raw, link);
        const from = cleanProfile(raw);
        if (!from) throw new Error('bad');
        from.made = true;
        const match = store.profiles.find((p) => p.id === from.id) || store.profiles.find((p) => p.name && p.name === from.name);
        incoming = { from, link, appV: raw.appV || '', sameThings: raw.sameThings, noColors: raw.look.tee == null, target: match ? match.id : store.profiles.length ? '' : 'new' };
        showSync();
      })
      .catch((e) =>
        toast(
          e && e.message === 'nozip'
            ? 'This browser is too old to read it. Please update the browser.'
            : e && e.appV // (a link from a newer version than this phone: v2.10.0 on, its version is readable)
              ? `This link is from a newer version (v${e.appV}). Update this phone first, then open it again.`
              : "That progress link didn't work. Ask for a new one.",
        ),
      );
  }
  // (v2.13.11) a family link: every explorer at once, merged as a progress file is (filePlan, applyFile)
  let famLink = '';
  function openFamily(raw, link) {
    const list = raw.family.map((x) => cleanProfile(x)).filter(Boolean);
    if (!list.length) throw new Error('bad');
    const vs = raw.appV ? vnum(raw.appV) - vnum(VERSION) : 0,
      m = document.getElementById('modal');
    incoming = null;
    famLink = link || '';
    if (vs > 0) {
      m.innerHTML = `<div class="card synccard"><h3>👨‍👩‍👧 Sync from family</h3><p class="saveinfo syncver">⬆️ This link is from a newer version (v${raw.appV}). Update this phone first, then open the link again.</p>
        <div class="row"><button class="btn wide" data-act="cno">Not now</button><button class="btn go wide" data-act="syncupd">⬆️ Update</button></div></div>`;
      m.classList.add('show');
      return;
    }
    const plan = filePlan(list);
    if (!plan.some((x) => x.changed)) {
      toast('Already up to date: nothing new');
      return;
    }
    pendingYes = () => applyFile(plan, { profiles: list, prefs, cur: list[0].id }, 'Synced ✨');
    m.innerHTML = `<div class="card synccard"><h3>👨‍👩‍👧 Sync from family</h3>
      ${planList(plan)}
      <p class="saveinfo center">Nothing on this phone is taken away.</p>
      ${vs < 0 ? `<p class="saveinfo syncver">⬆️ The other phone has an older version${raw.appV ? ` (v${raw.appV})` : ''}. Update it too, so both phones match.</p>` : ''}
      ${famLink && !STANDALONE ? `<p class="saveinfo">Using the game from your Home Screen? <button class="linkbtn" data-act="synccopyin">Copy this</button>, open the game there, and tap <b>Paste</b>.</p>` : ''}
      <div class="row"><button class="btn wide" data-act="cno">Not now</button><button class="btn go wide" data-act="cyes">✨ Sync</button></div></div>`;
    m.classList.add('show');
  }
  const thingsOf = (p) => p.items.length + p.stickers.length;
  function preview(target) {
    const from = incoming.from;
    if (target === 'new') return { stars: totalStars(from), plus: totalStars(from), things: thingsOf(from) };
    const into = store.profiles.find((p) => p.id === target);
    const copy = JSON.parse(JSON.stringify(into));
    mergeInto(copy, from);
    return { stars: totalStars(copy), plus: totalStars(copy) - totalStars(into), things: thingsOf(copy) - thingsOf(into) };
  }
  function showSync() {
    const m = document.getElementById('modal'),
      from = incoming.from,
      nm = from.name ? esc(from.name) : 'An explorer';
    const choices = [...store.profiles.map((p) => [p.id, p.name ? esc(p.name) : 'Explorer', p]), ...(store.profiles.length < MAX_EXPLORERS ? [['new', '➕ New explorer', null]] : [])];
    // both phones should run the same version (v2.8.4): a newer link waits for this phone's update; an older one
    // still syncs (this phone tidies what it brings), but the other phone should update too
    const vs = incoming.appV ? vnum(incoming.appV) - vnum(VERSION) : -1;
    const pick = vs > 0 ? '' : incoming.target;
    const pv = pick ? preview(pick) : null;
    m.innerHTML = `<div class="card synccard">
      <div class="syncwho big"><span class="phead">${ART.explorer(from.look, Object.assign({}, from.outfit, pinned(from)), { view: 'front', cls: 'mini' })}</span><span><b>Sync ${nm}'s progress?</b><small>⭐ ${totalStars(from)} stars from another phone</small></span></div>
      ${store.profiles.length && vs <= 0 ? `<p class="saveinfo">Which explorer on this phone is ${nm}?</p><div class="synclist">${choices.map(([id, label, p]) => `<button class="syncopt ${pick === id ? 'on' : ''}" data-act="synctarget" data-id="${id}">${p ? `<span class="phead">${explorer({ view: 'front', cls: 'mini' }, p)}</span>` : ''}<span>${label}${p ? `<small>⭐ ${totalStars(p)}</small>` : ''}</span></button>`).join('')}</div>` : ''}
      ${pv ? `<p class="syncsum">${pick === 'new' ? `A new explorer with ⭐ ${pv.stars} stars` : pv.plus > 0 || pv.things > 0 ? `+${pv.plus} star${pv.plus === 1 ? '' : 's'} · ${pv.things} new treasure${pv.things === 1 ? '' : 's'} · ⭐ ${pv.stars} in all` : 'Already up to date: nothing new'}</p>` : ''}
      ${vs > 0 ? `<p class="saveinfo syncver">⬆️ This link is from a newer version (v${incoming.appV}). Update this phone first, then open the link again.</p>` : vs < 0 ? `<p class="saveinfo syncver">⬆️ The other phone has an older version${incoming.appV ? ` (v${incoming.appV})` : ''}. Update it too, then send a new link, so both phones match.</p>` : ''}
      ${incoming.link && !STANDALONE ? `<p class="saveinfo">Using the game from your Home Screen? <button class="linkbtn" data-act="synccopyin">Copy this</button>, open the game there, and tap <b>Paste</b>.</p>` : ''}
      <div class="row"><button class="btn wide" data-act="cno">Not now</button>${vs > 0 ? '<button class="btn go wide" data-act="syncupd">⬆️ Update</button>' : `<button class="btn go wide" data-act="syncdo" ${pick ? '' : 'disabled'}>✨ ${vs < 0 ? 'Sync anyway' : 'Sync'}</button>`}</div></div>`;
    m.classList.add('show');
  }
  /* the best of both phones: stars and āyāt practiced, every treasure, sticker and gift waiting, everything
     found for the journal, the latest campfires and streak; the most recently used phone's look, outfit, place
     on the map, lost things and the Wise Elder's rematches; the higher learning time */
  function mergeInto(into, from) {
    const newer = (from.touched || 0) > (into.touched || 0);
    for (const n in from.prog) mergeProg(into, n, from.prog[n]);
    from.items.forEach((id) => {
      if (!into.items.includes(id)) {
        into.items.push(id);
        gotIt(into, 'i:' + id);
      }
    });
    from.stickers.forEach((id) => {
      if (!into.stickers.includes(id)) {
        into.stickers.push(id);
        gotIt(into, 's:' + id);
      }
    });
    if (newer) {
      if (from.name) into.name = from.name;
      // (a link from a phone before v2.5.3 has no shirt and pants colors: keep this phone's)
      into.look = Object.assign({}, from.look, incoming && incoming.noColors ? { tee: into.look.tee, legs: into.look.legs } : {});
      into.outfit = Object.assign({}, from.outfit);
      into.badge = from.badge;
      into.medal = from.medal || ''; // (its stickers, star badges among them, were added above)
      into.lost = from.lost.filter((x) => into.items.includes(x.id));
      into.fix = from.fix.slice();
      into.at = from.at;
      into.gat = from.gat || 0;
      into.stash = from.stash ? JSON.parse(JSON.stringify(from.stash)) : null;
      into.rematch = from.rematch.slice();
      into.rematchReady = from.rematchReady.slice();
      // stickers the Wise Elder holds stay with him
      into.lostSt = from.lostSt.map((x) => Object.assign({}, x));
      into.stickers = into.stickers.filter((id) => !into.lostSt.some((x) => x.id === id));
      if (into.lostSt.some((x) => x.id === into.badge)) into.badge = '';
      into.teacherAt = Math.max(into.teacherAt || 0, from.teacherAt || 0);
    }
    // gifts still waiting on the other phone wait here too
    from.pending.forEach((g) => {
      const have = g.k === 'i' ? into.items.includes(g.id) : into.stickers.includes(g.id);
      if (!have && !into.pending.some((x) => x.k === g.k && x.id === g.id)) into.pending.push(Object.assign({}, g));
    });
    into.fresh = [...new Set([...into.fresh, ...from.fresh.filter((k) => into.got.includes(k))])];
    ['daily', 'teacherGift'].forEach((k) => (into[k] = (from[k] || '') > (into[k] || '') ? from[k] : into[k]));
    if (from.dayT[0] > into.dayT[0]) into.dayT = from.dayT.slice();
    else if (from.dayT[0] === into.dayT[0]) into.dayT[1] = Math.max(into.dayT[1], from.dayT[1]);
    into.jdone = [...new Set([...into.jdone, ...from.jdone])];
    into.strangers = [...new Set([...into.strangers, ...(from.strangers || [])])];
    ['wdone', 'feats', 'cpg'].forEach((k) => (into[k] = [...new Set([...into[k], ...from[k]])]));
    into.time = Math.max(into.time || 0, from.time || 0);
    for (const n in from.stime) into.stime[n] = Math.max(into.stime[n] || 0, from.stime[n]);
    for (const n in from.fire || {}) if (!into.fire[n] || from.fire[n][0] > into.fire[n][0]) into.fire[n] = [from.fire[n][0], Math.max(from.fire[n][1], (into.fire[n] || [0, 0])[1])];
    into.found = [...new Set([...into.found, ...(from.found || [])])];
    into.best = Math.max(into.best || 0, from.best || 0);
    into.streak = joinStreaks(into.streak, from.streak); // (v2.16.5: the two phones' days in a row joined, not the later one alone)
    into.best = Math.max(into.best, into.streak[1]);
    into.greeted = into.greeted || !!from.greeted;
    // the riddles and the buddies: the later day's, with the higher counts (more stamps, more feeds)
    ['riddle', 'griddle', 'buddy'].forEach((k) => {
      const a = into[k],
        b = from[k],
        late = (b[0] || '') > (a[0] || '') ? b : (a[0] || '') > (b[0] || '') ? a : null;
      into[k] = late ? late.slice() : a.map((x, j) => (j ? Math.max(x, b[j]) : x));
      into[k][1] = Math.max(a[1], b[1]);
      if (k === 'buddy') into[k][2] = Math.max(a[2], b[2]);
      if (k === 'riddle') into[k][5] = Math.min(into[k][1], Math.max(a[5] || 0, b[5] || 0)); // (v2.14.0: the picture riddles found)
    });
    into.carLists = CAR_EMPTY().map((e, j) => {
      const a = carSlot((into.carLists || [])[j]) || e,
        b = carSlot((from.carLists || [])[j]) || e;
      return b.t > a.t ? b : a; // (v2.18.0: each place, the one saved later; a deleted one is empty with its time)
    });
    into.wind = [0, 1].map((j) => (((from.wind || [])[j] || '') > (into.wind[j] || '') ? from.wind[j] : into.wind[j])); // (v2.16.0: the later days)
    // my tree: the more grown
    if (from.grow[1] === into.grow[1]) into.grow = [Math.max(into.grow[0], from.grow[0]), into.grow[1], [...new Set([...into.grow[2], ...from.grow[2]])]];
    else into.grow = (from.grow[1] > into.grow[1] ? [Math.max(into.grow[0], from.grow[0]), from.grow[1], from.grow[2].slice()] : [Math.max(into.grow[0], from.grow[0]), into.grow[1], into.grow[2]]);
    into.touched = Math.max(into.touched || 0, from.touched || 0);
    into.pending = into.pending.filter((g) => (g.k === 'i' ? !into.items.includes(g.id) : !into.stickers.includes(g.id)));
    S.forEach((s) => giveSurahGift(s, into));
    giveTrackPrizes(into);
    giveStarBadges(into);
    giveWorldRides(into);
    unlockDesigns(into);
  }
  /* (v2.16.5) two phones' days in a row, as one: each streak is the run of days up to its last day ([last day, how
     many]); runs that meet or overlap (one phone played yesterday, the other today) make one longer run; apart, the later
     one is the streak. Before, the later one alone was kept: 17 days on one phone and today's first day on the other
     became 1. */
  function joinStreaks(a, b) {
    const dn = (d) => Math.round(Date.parse(d + 'T12:00:00Z') / 864e5);
    if (!a[0] || !a[1]) return b.slice();
    if (!b[0] || !b[1]) return a.slice();
    const [late, early] = dn(a[0]) >= dn(b[0]) ? [a, b] : [b, a],
      end = dn(late[0]),
      lateStart = end - late[1] + 1,
      earlyStart = dn(early[0]) - early[1] + 1;
    return lateStart <= dn(early[0]) + 1 ? [late[0], end - Math.min(lateStart, earlyStart) + 1] : late.slice();
  }
  function doSync() {
    const from = incoming.from;
    let into;
    if (incoming.target === 'new') {
      if (store.profiles.some((p) => p.id === from.id)) from.id = newProfile().id;
      if (incoming.noColors) Object.assign(from.look, starterColors(store.profiles));
      store.profiles.push(from);
      into = from;
      S.forEach((s) => giveSurahGift(s, into));
      giveTrackPrizes(into);
      giveStarBadges(into);
      giveWorldRides(into);
      unlockDesigns(into);
    } else {
      into = store.profiles.find((p) => p.id === incoming.target);
      const before = { stars: totalStars(into), things: thingsOf(into) };
      mergeInto(into, from);
      // next time the two phones recognize this explorer by itself
      if (into.id !== from.id && !store.profiles.some((p) => p.id === from.id)) {
        if (store.cur === into.id) store.cur = from.id;
        into.id = from.id;
      }
      into._gain = { stars: totalStars(into) - before.stars, things: thingsOf(into) - before.things };
    }
    store.cur = into.id;
    const gain = into._gain || { stars: totalStars(into), things: thingsOf(into) };
    delete into._gain;
    save(true);
    incoming = null;
    sfx.win();
    // done: say so, and get out of the way
    hideModal();
    const nm = into.name || 'Your explorer';
    toast(`✨ ${nm} is up to date${gain.stars > 0 || gain.things > 0 ? ` · +${gain.stars} ⭐${gain.things ? ` · ${gain.things} new treasure${gain.things === 1 ? '' : 's'}` : ''}` : ''}`);
    render();
  }
  function showPaste() {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card synccard"><h3>📋 Paste from family</h3>
      <p class="saveinfo">Paste the progress link another phone shared with you.</p>
      <textarea id="pastebox" class="pastebox" rows="3" placeholder="https://…#sync=…" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
      <div class="row">${navigator.clipboard && navigator.clipboard.readText ? '<button class="btn wide" data-act="pastein">📋 Paste</button>' : ''}<button class="btn go wide" data-act="pastego">Next ›</button></div>
      <div class="row"><button class="btn small" data-act="cno">Cancel</button></div></div>`;
    m.classList.add('show');
  }

  /* ================= updates ================= */
  /* A new version downloads in the background (sw.js) and waits. The start screen and the Grown-up Corner
     offer it; Update switches over and reloads. A family can wait, but a week after this phone first saw the
     update it is applied the next time the game is back on the start screen or the map (never mid-lesson).
     Checked when the game opens and whenever it comes back to the screen (at most every 15 minutes). */
  const UPD_SEEN = 'lhq_upd_seen', // when this phone first saw a waiting update
    VER_SEEN = 'lhq_ver'; // the version this phone last ran (to say "Updated to …")
  const vnum = (v) => String(v || '0').split('.').reduce((t, x) => t * 1000 + (parseInt(x, 10) || 0), 0);
  let swReg = null,
    updWanted = false,
    lastCheck = 0,
    changelog = null;
  const upd = { available: false, ready: false, version: '' };
  let justUpdated = false,
    updatedFrom = ''; // the version this phone ran before, so the note can list everything since
  try {
    const seenV = localStorage.getItem(VER_SEEN);
    justUpdated = !!seenV && vnum(seenV) < vnum(VERSION);
    if (justUpdated) updatedFrom = seenV;
    if (!seenV) localStorage.setItem(VER_SEEN, VERSION);
  } catch (e) {}
  // (v2.15.3) just updated: the notes fetched at once for the start screen's "Updated to …" (they waited for the
  // offline worker's first update check, which can come late or not at all, leaving the note without its list)
  if (justUpdated) setTimeout(() => loadChangelog().then(() => justUpdated && st.view === 'splash' && render()), 0);
  function dismissUpdNote() {
    justUpdated = false;
    try {
      localStorage.setItem(VER_SEEN, VERSION);
    } catch (e) {}
    render();
  }
  function loadChangelog() {
    return fetch('changelog.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && Array.isArray(j.versions)) changelog = j;
        return changelog;
      })
      .catch(() => changelog);
  }
  // the notes of version `to`, or of every version after `from` up to `to` (newest first; a note repeated in
  // an older version, like "Small visual tweaks", is listed once)
  function notesHTML(to, from) {
    if (!changelog) return '';
    const list = changelog.versions
      .filter((x) => x.notes && x.notes.length && (from ? vnum(x.v) > vnum(from) && vnum(x.v) <= vnum(to) : x.v === to))
      .sort((a, b) => vnum(b.v) - vnum(a.v));
    if (!list.length) return '';
    const seen = new Set();
    const ul = (notes) => `<ul>${notes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
    const body =
      list.length === 1
        ? ul(list[0].notes)
        : list
            .map((x) => {
              const fresh = x.notes.filter((t) => !seen.has(t));
              fresh.forEach((t) => seen.add(t));
              return fresh.length ? `<div class="wnv">v${esc(x.v)}</div>${ul(fresh)}` : '';
            })
            .join('');
    return `<details class="whatsnew"><summary>What's new${list.length > 1 ? ` since v${esc(from)}` : ''}</summary>${body}</details>`;
  }
  function updatesHTML() {
    const status = upd.available
      ? `<b>${upd.version ? 'v' + esc(upd.version) : 'A new version'} is ready.</b> Update now, or keep playing; it updates by itself within a week.`
      : `You have v${VERSION}${changelog ? ', the latest' : ''}.`;
    return `<div class="updbox"><p class="saveinfo">${status}</p>${upd.available ? notesHTML(upd.version, VERSION) : notesHTML(VERSION)}
      <div class="row">${upd.available ? '<button class="btn go wide" data-act="updnow">✨ Update now</button>' : '<button class="btn wide" data-act="updcheck">🔄 Check for updates</button>'}</div></div>`;
  }
  function showUpdates() {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card updcard"><button class="cardx" data-act="cno" aria-label="Close">✕</button><h3>🧭 Version</h3>${updatesHTML()}</div>`;
    m.classList.add('show');
  }
  // an open Version card changes in place (no second pop-in), and only when something it says changed
  function refreshUpdateUI() {
    if (st.view === 'splash' || st.view === 'settings') render();
    const box = document.querySelector('#modal.show .updcard .updbox');
    if (!box) return;
    const t = document.createElement('div');
    t.innerHTML = updatesHTML();
    const nb = t.firstElementChild,
      open = box.querySelector('details[open]');
    if (open && nb.querySelector('details')) nb.querySelector('details').open = true;
    if (nb.outerHTML !== box.outerHTML) morph(box, nb);
  }
  function checkUpdates(manual) {
    lastCheck = Date.now();
    if (swReg) swReg.update().catch(() => {});
    return loadChangelog().then((j) => {
      if (j && vnum(j.latest) > vnum(VERSION)) {
        upd.available = true;
        upd.version = j.latest;
      }
      if (manual && !upd.available) toast(j ? `You have the latest version (v${VERSION})` : "Couldn't check: no internet?");
      refreshUpdateUI();
      maybeForce();
    });
  }
  function markReady() {
    upd.ready = true;
    upd.available = true;
    if (!upd.version && changelog && vnum(changelog.latest) > vnum(VERSION)) upd.version = changelog.latest;
    try {
      if (!localStorage.getItem(UPD_SEEN)) localStorage.setItem(UPD_SEEN, String(Date.now()));
    } catch (e) {}
    if (updWanted) applyUpdate();
    refreshUpdateUI();
    maybeForce();
  }
  function applyUpdate() {
    updWanted = true;
    try {
      localStorage.removeItem(UPD_SEEN);
    } catch (e) {}
    if (swReg && swReg.waiting) swReg.waiting.postMessage({ type: 'SKIP_WAITING' });
    else if (!swReg) location.reload();
    else {
      toast('Downloading the update…');
      swReg.update().catch(() => {});
    }
  }
  // a week after it was first offered, an update applies itself at a calm moment
  function maybeForce() {
    if (!upd.ready || updWanted || !['splash', 'map'].includes(st.view)) return;
    let since = 0;
    try {
      since = +localStorage.getItem(UPD_SEEN) || 0;
    } catch (e) {}
    if (since && Date.now() - since > 7 * 86400000) applyUpdate();
  }
  function registerOffline() {
    if (!OFFLINE_OK) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('sw.js')
        .then((reg) => {
          swReg = reg;
          if (reg.waiting && navigator.serviceWorker.controller) markReady();
          reg.addEventListener('updatefound', () => {
            const w = reg.installing;
            if (w)
              w.addEventListener('statechange', () => {
                if (w.state === 'installed' && navigator.serviceWorker.controller) markReady();
              });
          });
          checkUpdates(false);
        })
        .catch(() => {});
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (updWanted) location.reload(); // the new version took over: start it
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (Date.now() - lastCheck > 15 * 60000) checkUpdates(false);
      else maybeForce();
    });
  }

  /* ---------- GROWN-UP CORNER ---------- */
  // recitation speed: a slider with a stop for each speed (tap a label to jump to it)
  const speedLabel = (v) => v + '×';
  const speedSlider = () =>
    `<div class="speed" style="--n:${SPEEDS.length}"><input type="range" id="speed" min="0" max="${SPEEDS.length - 1}" step="1" value="${SPEEDS.indexOf(prefs.speed)}" aria-label="Recitation speed" aria-valuetext="${prefs.speed} times">
      <div class="speedticks">${SPEEDS.map((v) => `<button class="${v === prefs.speed ? 'on' : ''}" data-act="set" data-k="speed" data-v="${v}">${speedLabel(v)}</button>`).join('')}</div></div>`;
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'speed') return;
    prefs.speed = SPEEDS[+e.target.value] || 1;
    player.playbackRate = prefs.speed;
    carAudio.playbackRate = prefs.speed; // (v2.18.2: Listen mode's player too)
    e.target.setAttribute('aria-valuetext', prefs.speed + ' times');
    document.querySelectorAll('.speedticks button').forEach((b) => b.classList.toggle('on', +b.dataset.v === prefs.speed));
    document.querySelectorAll('.speedchip').forEach((c) => (c.outerHTML = speedChip()));
    save();
  });
  V.settings = () => {
    const tg = (k, t, d) =>
      `<button class="toggle ${st.flash && st.flash.includes(k) ? 'flash' : ''}" data-act="tog" data-k="${k}"><span>${t}<small>${d}</small></span><span class="sw ${prefs[k] ? 'on' : ''}"></span></button>`;
    const seg = (k, opts) =>
      `<span class="seg">${opts.map(([v, l]) => `<button class="${prefs[k] === v ? 'on' : ''}" data-act="set" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</span>`;
    const recs = RECITERS.map(
      (r) =>
        `<div class="recrow ${r.id === prefs.reciter ? 'on' : ''}"><button class="recpick" data-act="reciter" data-id="${r.id}"><span class="rdot"></span><span>${esc(r.name)}<small>${esc(r.note)}${r.mb ? ` · ${r.mb} MB` : ''}</small></span></button><button class="icon-btn sm" data-act="sample" data-id="${r.id}" aria-label="Hear a sample">${ICON.play}</button></div>`,
    ).join('');
    return `<div class="screen">
    ${bar('Grown-up Corner', `Settings · v${VERSION}`, st.ret ? 'ret' : 'splash', `<button class="icon-btn helpbtn" data-act="help" aria-label="About Little Hafiz Quest: sources and disclaimer">${INFO_ICON}</button>`)}
    <div class="row howrow"><button class="btn wide howbtn" data-act="howto">📘 How to play</button><button class="btn wide howbtn" data-act="shareapp" aria-label="Share the game">📤 Share</button></div>
    <div class="sheet">
      <h3>🎨 Look</h3>
      ${fsSheet()}
      <div class="setrow"><span>Theme<small>Auto turns dim after sunset</small></span>${seg('theme', [
        ['auto', 'Auto'],
        ['light', 'Light'],
        ['dim', 'Dim'],
      ])}</div>
      ${tg('meaning', 'Show simple meaning', 'A kid-friendly sentence under each āyah')}
      ${tg('wordmean', 'Show word meanings', 'The meaning of each word, in Word Steps and Read (📖). From the Quranic Arabic Corpus')}
      ${tg('translit', 'Show transliteration', "Latin letters, for helpers who can't read Arabic: under each āyah, and over each word in Word Steps and Read")}
      ${tg('tajweed', 'Tajwīd colours', 'Colours the Arabic by tajwīd rule, where an āyah is shown to read')}${prefs.tajweed ? TAJ_KEY : ''}
      ${tg('listenBox', 'Listen mode cover box', 'The sūrah’s colour behind its picture. Off: just the picture')}
    </div>
    <div class="sheet">
      <h3>🔊 Sounds</h3>
      ${tg('audio', 'Listen button', 'The orange button at the top plays the reciter')}
      <div class="setrow col"><span>Reciter<small>Tap ▶ to hear a sample</small></span><div class="recs">${recs}</div></div>
      <div class="setrow col ${st.flash && st.flash.includes('speed') ? 'flash' : ''}"><span>Recitation speed<small>Slower helps with a new āyah; the loop button repeats it</small></span>${speedSlider()}</div>
      ${tg('sfx', 'Nature sounds', 'Soft water drops, birdsong and a breeze as you play. Quieter while the reciter plays')}
    </div>
    <div class="sheet">
      <h3>❤️ Game</h3>
      ${tg('hearts', 'Hearts in review games', 'Three hearts, plus one for each finished world (up to 5). Losing them all drops an item, which comes back after trying again')}
      <div class="setrow"><span>Chain the āyāt<small>In Look &amp; Repeat, say them all from the first one: after every new āyah, or every few</small></span>${seg('chain', [
        [1, 'Each'],
        [3, '3'],
        [4, '4'],
        [5, '5'],
      ])}</div>
      ${tg('stranger', 'The Stranger', 'When a world is fully memorized, he tries its elements on your explorer, and finds they can’t be hurt')}
      ${tg('teacher', 'Your Teacher', 'Your Teacher walks the map and, now and then, tests a memorized sūrah: 3 to 7 questions, by its length')}
      ${tg('pzrtl', 'Puzzle from right to left', 'The Picture Puzzle fills from the right, like reading Arabic. Off: left to right, row by row')}
    </div>
    ${offlineSheet()}
    <div class="sheet">
      <h3>🧭 Version</h3>
      ${updatesHTML()}
    </div>
  </div>`;
  };

  /* ================= offline (service worker + saved recitations) ================= */
  const OFFLINE_OK = 'serviceWorker' in navigator && 'caches' in window && /^https?:$/.test(location.protocol);
  const AUDIO_CACHE = 'lhq2-audio'; // must match sw.js
  const audioFiles = (id) => {
    const T = TIM[id];
    const nums = T ? Object.keys(T) : ['1', ...S.filter((s) => !s.voice && !s.silent).map((s) => String(s.n))];
    // (v2.12.2) and the stops with a voice of their own, saved with every reciter
    const own = [...new Set(Object.keys(VOICE).flatMap((n) => [VOICE[n], WVOICE[n]].flatMap((v) => [`audio/${v}/timings.json`, `audio/${v}/${pad(+n)}.mp3`])))];
    return [`audio/${id}/timings.json`, ...nums.filter((n) => !VOICE[n]).map((n) => `audio/${id}/${pad(+n)}.mp3`), ...own];
  };
  let offline = { saved: null, busy: false, done: 0, id: '' };
  function countSavedAudio(id) {
    if (!OFFLINE_OK) return Promise.resolve(0);
    return caches
      .open(AUDIO_CACHE)
      .then((c) => Promise.all(audioFiles(id).map((u) => c.match(new URL(u, location.href).href))))
      .then((list) => list.filter(Boolean).length)
      .catch(() => 0);
  }
  function saveAllAudio() {
    if (!OFFLINE_OK || offline.busy) return;
    const id = reciter().id;
    offline.busy = true;
    offline.done = 0;
    offline.id = id;
    render();
    loadTimings(id)
      .catch(() => null)
      .then(() => caches.open(AUDIO_CACHE))
      .then(async (cache) => {
        const files = audioFiles(id);
        for (const u of files) {
          const href = new URL(u, location.href).href;
          if (!(await cache.match(href))) {
            const res = await fetch(href, { cache: 'no-cache' });
            if (!res.ok || res.status !== 200) throw new Error('download failed');
            await cache.put(href, res);
          }
          offline.done++;
          const el = document.getElementById('offlineProgress');
          if (el) el.textContent = `${offline.done} of ${files.length}`;
        }
      })
      .then(() => {
        offline.busy = false;
        offline.saved = audioFiles(id).length;
        toast('All recitations saved for offline use ✨');
        if (st.view === 'settings') render();
      })
      .catch(() => {
        offline.busy = false;
        offline.saved = null;
        toast('Saving stopped. Check the internet connection and try again.');
        if (st.view === 'settings') render();
      });
  }
  function offlineSheet() {
    if (!OFFLINE_OK) return `<div class="sheet"><h3>⬇️ Download recitations</h3><p class="saveinfo">Open the game from its web link to save the recitations on this device.</p></div>`;
    const r = reciter();
    if (offline.id !== r.id) {
      offline.id = r.id;
      offline.saved = null;
    }
    if (offline.saved == null && !offline.busy)
      countSavedAudio(r.id).then((n) => {
        offline.saved = n;
        if (st.view === 'settings' && !offline.busy) render();
      });
    const total = audioFiles(r.id).length,
      n = offline.saved || 0;
    const status = offline.busy
      ? `Saving… <b id="offlineProgress">${offline.done} of ${total}</b>`
      : n >= total
        ? `All of ${esc(r.name)}'s recitations are saved on this device. Everything works without internet.`
        : `${n} of ${total} files saved for ${esc(r.name)}. Each sūrah downloads the first time it plays; save them all now to use the game without internet.`;
    return `<div class="sheet"><h3>⬇️ Download recitations</h3>
    <p class="saveinfo">${status}</p>
    ${offline.busy || n >= total ? '' : `<div class="setrow" style="justify-content:center"><button class="btn small" data-act="saveaudio">⬇️ Save all recitations${r.mb ? ` (${r.mb} MB)` : ''}</button></div>`}
  </div>`;
  }

  /* ================= fullscreen ================= */
  /* Hides the browser's address bar where the browser allows it (Android, iPad, computers). iPhone Safari
     doesn't let pages go fullscreen; there, Add to Home Screen gives the same. The choice is remembered and
     comes back with the next tap after the game opens; leaving fullscreen with the phone's own controls
     (back, swipe, Esc) switches it off. */
  const docEl = document.documentElement;
  const fsNow = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const FS_OK = !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen) && document.fullscreenEnabled !== false && document.webkitFullscreenEnabled !== false;
  const STANDALONE = (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) || navigator.standalone === true;
  /* Install it like an app: a small banner on the start screen, only in a browser (never in the installed game).
     Chrome, Edge and Samsung Internet (phones and computers) give a real one-tap Install (beforeinstallprompt);
     iPhone/iPad, Safari on a Mac and Firefox on Android can't, so the banner shows their steps instead. ✕ hides it
     for 30 days. */
  const INSTALL_NO = 'lhq_install_no';
  let installEvt = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // our own banner instead of the browser's
    installEvt = e;
    if (st.view === 'splash') render();
  });
  addEventListener('appinstalled', () => {
    installEvt = null;
    if (st.view === 'splash') render();
  });
  const UA = navigator.userAgent || '';
  const IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  // 'prompt' (one tap), 'ios', 'mac' (Safari: File → Add to Dock), 'firefox' (Android), or '' (nothing to offer)
  function installKind() {
    if (STANDALONE) return '';
    try {
      if (Date.now() - (+localStorage.getItem(INSTALL_NO) || 0) < 30 * 864e5) return '';
    } catch (e) {}
    if (installEvt) return 'prompt';
    if (IOS) return 'ios';
    if (/Macintosh/.test(UA) && /Version\/1[7-9]|Version\/[2-9]\d/.test(UA) && /Safari/.test(UA) && !/Chrome|Firefox|Edg/.test(UA)) return 'mac';
    if (/Android/.test(UA) && /Firefox/.test(UA)) return 'firefox';
    return '';
  }
  const PHONE = IOS || /Android|Mobile/.test(UA);
  // (under the version and settings buttons; not while the "Updated to …" note is there)
  const installBar = () => {
    const k = justUpdated ? '' : installKind(),
      where = k === 'mac' ? 'your Dock' : k === 'ios' ? 'your Home Screen' : PHONE ? 'your home screen' : 'your computer';
    return k ? `<div class="installbar"><span class="ib-ic">📲</span><span class="ib-tx"><b>Install the game</b><small>Add it to ${where}. It works offline too.</small></span><button class="btn small go" data-act="install">${k === 'prompt' ? 'Install' : 'How?'}</button><button class="ib-x" data-act="installno" aria-label="Not now">✕</button></div>` : '';
  };
  function showInstallSteps(k) {
    const step = (t) => `<li>${t}</li>`;
    const has = store.profiles.some((p) => totalStars(p) > 0);
    const steps =
      k === 'ios'
        ? step('Tap <b>⋯</b> beside the address bar (or the <b>Share</b> button at the bottom).') + step('Tap <b>Share</b>, then <b>Add to Home Screen</b> (under <b>View More</b> if it isn’t there).') + step('Leave <b>Open as Web App</b> on, and tap <b>Add</b>.')
        : k === 'mac'
          ? step('In the menu bar, choose <b>File</b> → <b>Add to Dock</b>.') + step('Tap <b>Add</b>.')
          : step('Tap <b>⋮</b> at the top right.') + step('Tap <b>Add app to Home screen</b>.');
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card installcard"><button class="cardx" data-act="cno" aria-label="Close">✕</button><h3>📲 Install the game</h3>
      <ol class="installsteps">${steps}</ol>
      <p class="saveinfo">Then open the game from its new icon.${k === 'ios' && has ? ' On iPhone the icon keeps its own progress: to bring your explorers along, use <b>Explorers → Share</b> here, then <b>Paste</b> in the app.' : ''}</p></div>`;
    m.classList.add('show');
  }
  let fsLeaving = false;
  function enterFs() {
    if (!FS_OK || fsNow()) return;
    try {
      const r = docEl.requestFullscreen ? docEl.requestFullscreen({ navigationUI: 'hide' }) : docEl.webkitRequestFullscreen();
      if (r && r.catch) r.catch(() => {});
    } catch (e) {}
  }
  function exitFs() {
    if (!fsNow()) return;
    fsLeaving = true;
    try {
      const r = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
      if (r && r.catch) r.catch(() => {});
    } catch (e) {}
  }
  function onFsChange() {
    if (!fsNow() && !fsLeaving && prefs.fullscreen) {
      prefs.fullscreen = false; // left with the phone's own controls
      save();
    }
    fsLeaving = false;
    if (st.view === 'settings' || st.view === 'splash') render();
  }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);
  // fullscreen needs a tap: when it was chosen before, the first tap brings it back
  document.addEventListener('pointerup', () => {
    if (prefs.fullscreen && !fsNow()) enterFs();
  });
  function fsSheet() {
    if (STANDALONE) return '<div class="setrow"><span>Fullscreen<small>Playing from the Home Screen: there is no address bar to hide</small></span></div>';
    if (!FS_OK)
      return '<div class="setrow"><span>Fullscreen<small>This browser can\'t hide its address bar for websites. On iPhone: in Safari, tap <b>⋯</b> (or Share), then <b>Add to Home Screen</b>, and play from that icon.</small></span></div>';
    const on = fsNow();
    return `<div class="setrow"><span>Fullscreen<small>Hides the address bar. Exit with this button or your device's back / swipe</small></span><button class="btn small" data-act="fs">${on ? ICON.fsOut + ' Exit' : ICON.fsIn + ' Fullscreen'}</button></div>`;
  }

  /* ================= actions ================= */
  function finish(extra) {
    delete heartsLeft[heartKey(st.view, st.i, st.p)]; // (a review game finished: full hearts next time)
    const s = S[st.i];
    const prof = P();
    const giftsBefore = prof.pending.length,
      newStar = st.starsBefore != null && starsOf(s, prof) > st.starsBefore;
    // lost items at this sūrah come back after finishing a review game here
    if (['path', 'order'].includes(st.view)) {
      prof.fix = prof.fix.filter((n) => n !== s.n);
      const back = prof.lost.filter((x) => x.n === s.n).map((x) => x.id);
      if (back.length) {
        prof.lost = prof.lost.filter((x) => x.n !== s.n);
        extra.found = back;
      }
      // stickers the Wise Elder took here come back too, and he returns for a rematch
      if (prof.lostSt.some((x) => x.n === s.n)) extra.wonBack = true;
      prof.lostSt.filter((x) => x.n === s.n).forEach((x) => prof.stickers.includes(x.id) || prof.stickers.push(x.id));
      prof.lostSt = prof.lostSt.filter((x) => x.n !== s.n);
      if (prof.rematch.includes(s.n) && !prof.rematchReady.includes(s.n)) prof.rematchReady.push(s.n); // on his usual timer
    }
    // memorized = Stepping Stones level 3 (the whole sūrah, for one with checkpoints)
    if (st.view === 'path' && (!multi(s) || st.p === 'all') && surahDone(s)) extra.memorized = true;
    if (st.starsBefore != null && !newStar) extra.noStar = true; // a revision: no star this time
    extra.fireFrom = fireOf(s, prof); // the campfire before (it burns up on the done page)
    if (surahDone(s)) stokeFire(s, prof);
    growTree(prof, s); // my tree grows a little (once a sūrah a day)
    const given = giveSurahGift(s);
    if (given === 'gold' || given === 'both') extra.allStars = true;
    if (s.n !== CROWN_N) giveSurahGift(BYN[CROWN_N]); // the last sūrah memorized brings the Summit crown
    // a world with a star in every sūrah: celebrate once (worlds 5 and 6 bring an extra heart)
    const wi = worldOf(s);
    if (!prof.wdone.includes(wi) && worldDone(wi, prof)) {
      const before = maxHearts(prof, wi);
      prof.wdone.push(wi);
      extra.world = { wi, heart: maxHearts(prof) > before, hearts: maxHearts(prof) };
    }
    // crossing a checkpoint's stepping stones for the first time: a small gift (a sticker)
    if (st.view === 'path' && multi(s) && st.p !== 'all' && !s.garden && giveCheckpointGift(s, st.p)) extra.cpGift = true;
    // winning back what fell is the gift: no surprise or level gift on top (prizes won by new stars still come)
    const wonBack = !!(extra.found || extra.wonBack);
    if (!wonBack) giveDailyGift();
    extra.prizes = giveTrackPrizes(prof);
    extra.badge = giveStarBadges(prof);
    extra.rides = giveWorldRides(prof);
    // (v2.11.0) a game finished the first time always brings something: when nothing else came, a surprise, else a
    // bonus sticker (v2.12.0: in the Hidden Garden, one of its own)
    if (!wonBack && (newStar || extra.firstTime) && prof.pending.length === giftsBefore && (s.garden ? giveGardenGift(prof) : giveLevelGift(prof) || giveBonusSticker(prof))) extra.levelGift = true;
    // the summit milestones for the whole Juz
    const feats = Object.keys(FEAT_TEST).filter((f) => !prof.feats.includes(f) && FEAT_TEST[f](prof));
    feats.forEach((f) => {
      prof.feats.push(f);
      if (f === 'once') {
        // everything unlocked at once: every sticker, and every treasure still waiting in a gift box
        ART.STICKERS.forEach((x) => {
          if (!x.foil && !x.garden && !x.wind && !prof.stickers.includes(x.id)) {
            prof.stickers.push(x.id);
            gotIt(prof, 's:' + x.id);
          }
        });
        prof.pending
          .filter((g) => g.k === 'i' && !ITEM[g.id].feat)
          .forEach((g) => {
            if (!prof.items.includes(g.id)) prof.items.push(g.id);
            gotIt(prof, 'i:' + g.id);
          });
        prof.pending = prof.pending.filter((g) => g.k !== 'i' || ITEM[g.id].feat);
      }
      const it = FEAT_ITEM[f];
      if (!prof.items.includes(it.id) && !prof.pending.some((g) => g.id === it.id)) prof.pending.push({ k: 'i', id: it.id });
      if (f === 'once') giveStaff(prof);
    });
    if (feats.length) prof.pending = prof.pending.filter((g) => g.k !== 's' || !prof.stickers.includes(g.id));
    extra.designs = unlockDesigns(prof); // every sūrah memorized: every design at once
    // a checkpoint of a long sūrah: on to the next checkpoint (or the whole sūrah), not the next game
    if (multi(s) && st.p !== 'all' && GAMES.includes(st.view)) {
      Object.assign(extra, nextSuggestion(s, st.p));
    }
    save();
    stopAudio();
    const done = Object.assign({ i: st.i, p: st.p, gained: st.starsBefore != null ? Math.max(0, starsOf(s, prof) - st.starsBefore) : 0 }, extra);
    if (feats.length) {
      go('summit', { i: st.i, feats, after: done });
      return;
    }
    if (extra.plain) bigParty(['★', '✦', '●']);
    else bigParty(FEST_SET[occasion()]);
    go('done', done);
  }
  /* prizes on the star track: everything up to the explorer's star count goes into the gift box */
  function giveTrackPrizes(prof) {
    const t = totalStars(prof);
    let n = 0;
    TRACK.forEach((it) => {
      if (it.track > t || !forKid(it, prof) || prof.items.includes(it.id) || prof.pending.some((g) => g.id === it.id)) return;
      prof.pending.push({ k: 'i', id: it.id });
      n++;
    });
    return n;
  }
  /* a toy ride for each world made fully golden (every star in every sūrah of it), grander further up */
  const RIDES = ITEMS.filter((it) => it.wgold).sort((a, b) => a.wgold - b.wgold);
  const worldGold = (wi, prof) => worldSurahs(wi).every((s) => surahStars(s, prof) >= surahMax(s));
  function giveWorldRides(prof) {
    let n = 0;
    RIDES.forEach((it) => {
      if (!worldGold(it.wgold - 1, prof) || hasOrWaits(it, prof)) return;
      prof.pending.push({ k: 'i', id: it.id });
      n++;
    });
    // (v2.12.0) the Hidden Garden all golden: its ride
    if (GARDEN_RIDE && gardenProgress(prof).gold && !hasOrWaits(GARDEN_RIDE, prof)) {
      prof.pending.push({ k: 'i', id: GARDEN_RIDE.id });
      n++;
    }
    return n;
  }
  const GARDEN_RIDE = ITEMS.find((it) => it.garden === 'ride');
  /* (v2.12.0) The Hidden Garden's own surprises, never held back: when a game there finished the first time brought
     nothing else, a riddle there's every seventh, its journal page complete. Its editions of everyday things first, then
     its stickers, then a gold edition of one collected, then a shimmer edition of a gold one. */
  function giveGardenGift(prof) {
    const things = ITEMS.filter((it) => it.garden === 'drop' && forKid(it, prof) && !hasOrWaits(it, prof));
    if (things.length) {
      prof.pending.push({ k: 'i', id: things[(Math.random() * things.length) | 0].id });
      return true;
    }
    const have = new Set([...prof.stickers, ...prof.pending.filter((g) => g.k === 's').map((g) => g.id), ...(prof.lostSt || []).map((x) => x.id)]),
      left = ART.STICKERS.filter((x) => x.garden && !have.has(x.id));
    const tier = (x) => (!x.foil ? 0 : x.foil === 'gold' ? (have.has(x.of) ? 1 : 3) : have.has('gold-' + x.of) ? 2 : 4),
      best = Math.min(...left.map(tier)),
      pool = left.filter((x) => tier(x) === best);
    if (!pool.length) return false;
    prof.pending.push({ k: 's', id: pool[(Math.random() * pool.length) | 0].id, m: 1 });
    return true;
  }
  /* a star badge for every 100 stars (100 stars, 200 stars …), (v2.11.1) a world badge for every world memorized, and
     (v2.13.0) a streak badge at 30 and at 100 days in a row (the best streak: a long one in the past counts too) */
  function giveStarBadges(prof) {
    const t = totalStars(prof);
    let got = '';
    ART.BADGES.forEach((b) => {
      const due = b.world ? S.filter((s) => worldOf(s) === b.world - 1).every((s) => surahDone(s, prof)) : b.streak ? (prof.best || 0) >= b.streak : b.stars <= t;
      if (!due || prof.stickers.includes(b.id) || prof.pending.some((g) => g.id === b.id)) return;
      prof.pending.push({ k: 's', id: b.id });
      got = b.name;
    });
    return got;
  }
  const nextPrize = (prof) => TRACK.find((it) => it.track > totalStars(prof) && !hasOrWaits(it, prof) && forKid(it, prof)) || null;
  const hasOrWaits = (it, prof) => prof.items.includes(it.id) || prof.pending.some((g) => g.id === it.id);
  /* Every level finished for the first time brings a gift. When nothing else came with it: a sticker not
     collected yet, or once there are none left, the next prize on the star track, early. */
  function giveLevelGift(prof, milestone) {
    if (giveSurprise(prof, true, milestone)) return true;
    if (surprisesGot(prof) < surprisePool(prof)) return false; // surprises are saved for later: nothing pulled early
    const early = TRACK.find((it) => forKid(it, prof) && !hasOrWaits(it, prof));
    if (!early) return false;
    prof.pending.push({ k: 'i', id: early.id });
    return true;
  }
  /* A bonus sticker (v2.11.0), never held back: a new picture from the map first, then a gold edition of one already
     collected, then a shimmer edition of a gold one; a foil edition of one not collected yet last of all. */
  function giveBonusSticker(prof) {
    if (lastKind(prof) === 's' && giveSurprise(prof, true, true)) return true; // (v2.12.3: not two stickers in a row: a thing instead)
    const have = new Set([...prof.stickers, ...prof.pending.filter((g) => g.k === 's').map((g) => g.id), ...(prof.lostSt || []).map((x) => x.id)]),
      left = ART.STICKERS.filter((x) => x.fill && !x.garden && !x.wind && !have.has(x.id));
    const tier = (x) => (!x.foil ? 0 : x.foil === 'gold' ? (have.has(x.of) ? 1 : 3) : have.has('gold-' + x.of) ? 2 : 4),
      best = Math.min(...left.map(tier)),
      pool = left.filter((x) => tier(x) === best);
    if (!pool.length) return false;
    prof.pending.push({ k: 's', id: pool[(Math.random() * pool.length) | 0].id, m: 1 });
    return true;
  }
  function giveCheckpointGift(s, p) {
    const prof = P(),
      key = s.n + ':' + p;
    if (prof.cpg.includes(key) || surpriseRoom(prof) <= 0) return false; // (paced like the other surprises)
    prof.cpg.push(key);
    const have = new Set([...prof.stickers, ...prof.pending.filter((g) => g.k === 's').map((g) => g.id)]);
    const left = REG_STK.filter((x) => !have.has(x.id));
    if (!left.length) return false;
    prof.pending.push({ k: 's', id: left[(Math.random() * left.length) | 0].id, m: 1 });
    return true;
  }
  let pendingYes = null;
  function askConfirm(msg, yesLabel, onYes) {
    pendingYes = onYes;
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card"><div class="h2" style="margin:6px 0 4px;text-align:center">${msg}</div>
    <p class="saveinfo" style="text-align:center">This can't be undone.</p>
    <div class="row"><button class="btn wide" data-act="cno">Cancel</button><button class="btn wide danger" data-act="cyes">${yesLabel}</button></div></div>`;
    m.classList.add('show');
  }
  /* About: the disclaimer, and where to report a problem (How to play is the welcome cards: INTRO) */
  const REPO = 'https://github.com/akramali/little-hafiz-quest';
  const APP_URL = 'https://akramali.github.io/little-hafiz-quest/'; // (v2.12.6: shared when the game runs from a test or local copy)
  const INFO_ICON =
    '<svg class="infoic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.6" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="7.6" r="1.5" fill="currentColor"/><path d="M12 11.2v6.2" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  const ext = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  /* ℹ️ About: who made it, the disclaimer, where everything comes from */
  function showHelp() {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card infocard"><button class="cardx" data-act="cno" aria-label="Close">✕</button>
      <h3>Little Hafiz Quest <small>v${VERSION}</small></h3>
      <p class="made">Developed with <span class="heart" aria-label="love">❤️</span> for little learners and their families. Free and open source: no ads, no accounts, nothing to buy. Progress stays on your phone.</p>
      <div class="notice" role="note">
        <p><b>⚠️ Please check</b> the Qur'an text and recitation against a trusted muṣḥaf or teacher. They come from public sources and may still have mistakes.</p>
        <p>🖼️ The pictures are memory hooks, not images of the meaning.</p>
        <p>💬 The simple meanings are written for young children; see a full tafsīr for detail.</p>
      </div>
      <h4>📚 Sources</h4>
      <ul class="srcs">
        <li><b>Qur'an text</b> (Uthmani): ${ext('https://quranenc.com', 'The Noble Qur\'an Encyclopedia')}, via ${ext('https://github.com/risan/quran-json', 'quran-json')} (CC BY-SA 4.0)</li>
        <li><b>Recitation</b>: Alafasy, Al-Husary, Al-Minshawi and Abdul Basit, from ${ext('https://everyayah.com', 'EveryAyah.com')}; Alafasy (live, California) from ${ext('https://quranicaudio.com', 'QuranicAudio.com')}</li>
        <li><b>Word timings</b>: ${ext('https://quran.com', 'Quran.com')}; for the California recording, ${ext('https://github.com/QUD-Technologies/quranic-universal-audio', 'Qur’anic Universal Audio')} (CC BY 4.0, cut to the game’s āyāt)</li>
        <li><b>Tajwīd colours</b>: ${ext('https://github.com/cpfair/quran-tajweed', 'quran-tajweed')} by Collin Fair (CC BY 4.0), realigned to this text and recoloured</li>
        <li><b>Word-by-word meanings and transliteration</b>: the ${ext('https://corpus.quran.com', 'Quranic Arabic Corpus')} (GNU GPL v3), via the ${ext('https://api-docs.quran.com', 'Quran.com API')}</li>
        <li><b>Simple meanings, memory cues and āyah transliterations</b>: written for this game</li>
        <li><b>Fonts</b>: Amiri Quran and Baloo 2 (SIL Open Font License)</li>
      </ul>
      <h4>🛠️ Open source</h4>
      <div class="infolinks">
        <a class="btn small" href="${REPO}" target="_blank" rel="noopener">💻 The code on GitHub</a>
        <a class="btn small" href="${REPO}/issues" target="_blank" rel="noopener">🐞 Report a problem or idea</a>
      </div>
    </div>`;
    m.classList.add('show');
    m.querySelector('.infocard').scrollTop = 0;
  }
  function showBism() {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card bismcard">
    <div style="font-size:54px" class="bob">🌙</div>
    <div class="ar-label">Begin every sūrah with</div>
    <div class="ar" lang="ar">${BISM}</div>
    ${prefs.translit ? '<div class="tr">Bismillāhir-raḥmānir-raḥīm</div>' : ''}
    ${prefs.meaning ? '<div class="mean">💬 In the name of Allah, the Most Kind, the Most Merciful</div>' : ''}
    <div class="row"><button class="btn small" data-act="bismplay">🔊 Hear it</button><button class="btn go" data-act="closemodal">Bismillah! ✨</button></div>
  </div>`;
    m.classList.add('show');
  }
  /* open the first waiting gift: a wobbling box, tap, it pops open */
  function popGift() {
    const prof = P(),
      g = prof.pending.shift();
    if (!g) return;
    let art, name, sub, wear;
    if (g.k === 'i') {
      const it = ITEM[g.id];
      if (!prof.items.includes(g.id)) prof.items.push(g.id);
      gotIt(prof, 'i:' + g.id);
      art = itemPic(g.id);
      name = itemName(g.id);
      sub = it.garden
        ? gardenWhy(it)
        : it.wgold
        ? `For making World ${it.wgold}, ${WORLDS[it.wgold - 1].name}, all golden: every star in every sūrah! Climb aboard!`
        : it.quest === 'staff'
          ? 'Your Teacher gives you his staff. You are the master now!'
          : it.quest === 'pics'
          ? `For naming ${it.pics} pictures: which sūrah each is from. A real picture detective!`
          : it.quest
          ? 'For passing your Teacher’s test with the Qur’an in your heart. A true hero!'
          : it.feat
        ? FEAT_WHY[it.feat]
        : it.drop
          ? 'A surprise for all your hard work!'
          : it.track
          ? totalStars(prof) < it.track
            ? `An early prize from the star track, for all your hard work!`
            : `A prize for collecting ${it.track} stars!`
          : TIER_LABEL[it.tier || 1] + (it.from === CROWN_N && !it.gold ? ' For memorizing the whole Juz!' : ` From ${BYN[it.from].name}.`);
      wear = true;
    } else {
      if (!prof.stickers.includes(g.id)) prof.stickers.push(g.id);
      gotIt(prof, 's:' + g.id);
      art = ART.sticker(g.id);
      const bd = STICKER[g.id];
      name = bd.badge ? `${bd.name} badge` : bd.name + ' sticker';
      sub = bd.world ? `For memorizing every sūrah of World ${bd.world}! MāshāAllāh! Pin it on your explorer to show it off.` : bd.streak ? `For ${bd.streak} days in a row on the trail! MāshāAllāh! Pin it on your explorer to show it off.` : bd.stars ? `For collecting ${bd.stars} stars! MāshāAllāh! Pin it on your explorer to show it off.` : 'Stick it on your explorer, or keep it in your sticker book.';
    }
    save();
    sfx.open();
    const m = document.getElementById('modal');
    m.classList.add('show');
    const more = prof.pending.length;
    m.innerHTML = `<div class="card giftcard open"><div class="grays"></div><div class="gopen">${ART.gift({ tier: giftTier(g), open: true, kind: g.k === 'i' ? 'item' : 'sticker' })}</div>
      <div class="gitem">${art}</div><h3>${name}</h3><p class="saveinfo">${sub}</p>
      <div class="row">${wear ? `<button class="btn go wide" data-act="wear" data-id="${g.id}">${wearLabel(ITEM[g.id])}</button>` : `<button class="btn go wide" data-act="stick" data-id="${g.id}" data-from="gift">${STICKER[g.id].badge ? '🏅 Pin it on!' : '⭐ Stick it on!'}</button>`}<button class="btn wide" data-act="giftok">${more ? `🎁 Next gift (${more})` : 'Yay! ✨'}</button></div></div>`;
    setTimeout(() => burstAt(m.querySelector('.gitem'), 26, ['🎉', '⭐', '✨', '🎈']), 120);
  }
  function nextSuggestion(s, p) {
    if (p === 'all') return {};
    if (multi(s) && p + 1 < s.P.length) return { nextAct: 'part', nextP: p + 1, nextLabel: `Next checkpoint 🚩 ${p + 2}` };
    if (multi(s)) return { nextAct: 'part', nextP: 'all', nextLabel: `🏁 ${whole(s) === 'whole sūrah' ? 'The whole sūrah' : 'All of it'}` };
    return {};
  }
  function startPath() {
    sfx.tap();
    const p = st.p != null ? st.p : 0;
    go('path', { i: st.i, p, L: 2, k: 0, hint: 0, hints: 0, hearts: heartsFor('path', st.i, p), maxH: maxHearts(P()) });
  }
  function startOrder() {
    sfx.tap();
    const s = S[st.i];
    const p = st.p === 'all' && multi(s) ? 'all' : pnum(st.p);
    st.p = p;
    const n = p === 'all' ? bigGroups(s).length : units(ctx()).length;
    const order = range({ from: 0, to: n - 1 });
    let deck = shuffle(order);
    while (n > 1 && deck.every((v, j) => v === order[j])) deck = shuffle(order);
    go('order', { i: st.i, p, deck, placed: {}, say: null, sel: null, hearts: heartsFor('order', st.i, p), maxH: maxHearts(P()) });
  }
  /* the Big Puzzle opens once every checkpoint's Picture Puzzle is done */
  const bigReady = (s) => multi(s) && s.P.every((_, p) => P().prog[s.n] && P().prog[s.n].parts[p] && P().prog[s.n].parts[p].order);
  function toSurah() {
    go('surah', { i: st.i, p: st.p == null ? 0 : st.p });
  }

  /* ---------- a progress file: every explorer on this phone, saved or shared as a file ----------
     Loading one adds it to what's here, as a family link does (v2.10.5): each explorer joins the one with the same
     name or id, or comes in new; nothing is ever taken away (the most stars, every treasure and find kept), so
     loading an older or smaller file changes nothing. On an empty phone that is the file exactly. */
  const FILE_APP = 'little-hafiz-quest';
  // the date and time in the name, so a second save the same day is a new file (no "download again?" question)
  function progressFile() {
    save();
    const d = new Date(),
      t = [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join('-');
    return { name: `little-hafiz-quest-progress-${today()}_${t}.json`, data: JSON.stringify({ app: FILE_APP, v: 2, version: VERSION, saved: d.toISOString(), store }, null, 1) };
  }
  function saveFile() {
    const f = progressFile();
    const u = URL.createObjectURL(new Blob([f.data], { type: 'application/json' }));
    const aEl = document.createElement('a');
    aEl.href = u;
    aEl.download = f.name;
    document.body.appendChild(aEl);
    aEl.click();
    aEl.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    toast(`Saved ${f.name}`);
  }
  // the share menu with the file, as .txt (v2.10.6: Chrome says it can share a .json file, then refuses it, and a
  // second try isn't allowed without another tap; Load takes .txt the same). If the menu still fails: saved instead
  const canShareFiles = () => !!(navigator.canShare && navigator.share);
  function shareFile() {
    const f = progressFile(),
      file = new File([f.data], f.name.replace(/json$/, 'txt'), { type: 'text/plain' });
    let ok = false;
    try {
      ok = navigator.canShare({ files: [file] });
    } catch (e) {}
    if (!ok) return saveFile();
    navigator.share({ files: [file], title: 'Little Hafiz Quest progress' }).catch((e) => {
      if (!e || e.name !== 'AbortError') saveFile(); // (AbortError: the menu was just closed)
    });
  }
  // what loading would do, explorer by explorer (worked out on copies)
  function filePlan(list) {
    const used = new Set();
    let room = MAX_EXPLORERS - store.profiles.length;
    return list.map((from) => {
      from.made = true;
      const into = store.profiles.find((p) => !used.has(p.id) && p.id === from.id) || store.profiles.find((p) => !used.has(p.id) && p.name && p.name === from.name);
      if (!into) return room-- > 0 ? { from, gain: { stars: totalStars(from), things: thingsOf(from) }, changed: true } : { from, full: true };
      used.add(into.id);
      const copy = JSON.parse(JSON.stringify(into));
      mergeInto(copy, from);
      return { from, into, gain: { stars: totalStars(copy) - totalStars(into), things: thingsOf(copy) - thingsOf(into) }, changed: JSON.stringify(Object.assign(copy, { touched: 0 })) !== JSON.stringify(Object.assign({}, into, { touched: 0 })) }; // (only when it was last played isn't news)
    });
  }
  const planLine = (x) =>
    x.full
      ? `No room (${MAX_EXPLORERS} explorers at most)`
      : !x.into
        ? `New explorer · ⭐ ${x.gain.stars}`
        : x.gain.stars > 0 || x.gain.things > 0
          ? `+${x.gain.stars} ⭐${x.gain.things ? ` · ${x.gain.things} new treasure${x.gain.things === 1 ? '' : 's'}` : ''}`
          : x.changed
            ? 'A few updates'
            : 'Up to date';
  const planList = (plan) =>
    `<div class="synclist">${plan.map((x) => `<div class="syncopt${x.changed ? ' on' : ''}"><span class="phead">${ART.explorer(x.from.look, Object.assign({}, x.from.outfit, pinned(x.from)), { view: 'front', cls: 'mini' })}</span><span>${x.from.name ? esc(x.from.name) : 'Explorer'}<small>${planLine(x)}</small></span></div>`).join('')}</div>`;
  function loadFile(file) {
    if (!file) return;
    const fr = new FileReader();
    fr.onload = () => {
      let o = null;
      try {
        o = JSON.parse(fr.result);
      } catch (e) {}
      if (!o || o.app !== FILE_APP || !o.store || typeof o.store !== 'object') {
        toast("That isn't a Little Hafiz Quest progress file.");
        return;
      }
      // (a newer version's things would be lost here: update first, as with a family link)
      if (o.version && vnum(o.version) > vnum(VERSION)) {
        toast(`This file is from a newer version (v${o.version}). Update this phone first, then load it again.`);
        return;
      }
      const next = cleanStore(o.store);
      if (!next.profiles.length) {
        toast('There are no explorers in that file.');
        return;
      }
      incoming = null; // (mergeInto reads a family link's details: none here)
      const plan = filePlan(next.profiles);
      if (!plan.some((x) => x.changed)) {
        toast('Already up to date: nothing new');
        return;
      }
      pendingYes = () => applyFile(plan, next);
      const m = document.getElementById('modal');
      m.innerHTML = `<div class="card synccard"><h3>📂 Load progress</h3>
        ${planList(plan)}
        <p class="saveinfo center">Nothing on this phone is taken away.</p>
        <div class="row"><button class="btn wide" data-act="cno">Cancel</button><button class="btn go wide" data-act="cyes">✨ Load</button></div></div>`;
      m.classList.add('show');
    };
    fr.readAsText(file);
  }
  function applyFile(plan, next, done) {
    const empty = noExplorers();
    incoming = null;
    plan.forEach((x) => {
      if (x.full || !x.changed) return;
      const from = x.from;
      if (x.into) {
        mergeInto(x.into, from);
        // next time the two phones recognize this explorer by itself (as a family link does)
        if (x.into.id !== from.id && !store.profiles.some((p) => p.id === from.id)) {
          if (store.cur === x.into.id) store.cur = from.id;
          x.into.id = from.id;
        }
        return;
      }
      if (store.profiles.some((p) => p.id === from.id)) from.id = newProfile().id;
      store.profiles.push(from);
      S.forEach((s) => giveSurahGift(s, from));
      giveTrackPrizes(from);
      giveStarBadges(from);
      giveWorldRides(from);
      unlockDesigns(from);
    });
    // an empty phone (a new install): the file's settings and explorer too
    if (empty) {
      prefs = store.prefs = next.prefs;
      if (store.profiles.some((p) => p.id === next.cur)) store.cur = next.cur;
    }
    if (!store.profiles.some((p) => p.id === store.cur)) store.cur = store.profiles[0].id;
    nobody = null;
    save(true);
    sfx.win();
    applyTheme();
    render();
    toast(done || 'Progress loaded ✨');
  }
  document.addEventListener('change', (e) => {
    if (e.target && e.target.id === 'loadfile') {
      loadFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    }
  });

  /* ---------- learning time (for grown-ups) ---------- */
  /* Counted while the game is on screen and has been touched in the last few minutes (or the reciter is
     playing): a 5-second check, nothing running in the background, saved now and then and when the page
     is hidden. Kept per explorer, and per sūrah while inside one. */
  const TIME_IDLE = 180000,
    TIME_VIEWS = ['surah', 'learn', 'words', 'path', 'order', 'mushaf', 'done'];
  let lastTouch = Date.now(),
    lastTick = Date.now(),
    unsavedTime = 0;
  ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, () => (lastTouch = Date.now()), { capture: true, passive: true }));
  // a day with a minute of learning in a sūrah counts: days in a row make a streak (and the longest is kept)
  const dayKey = (t) => {
    const d = new Date(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  // the day before today, by the calendar (not 24 hours ago: the day the clocks change has 23 or 25 hours)
  const yesterday = () => {
    const x = new Date();
    x.setDate(x.getDate() - 1);
    return dayKey(x.getTime());
  };
  function countDay(prof, dt) {
    const d = today();
    if (prof.dayT[0] !== d) prof.dayT = [d, 0];
    if (prof.dayT[1] >= 60) return;
    prof.dayT[1] += dt;
    if (prof.dayT[1] < 60 || prof.streak[0] === d) return;
    prof.streak = [d, prof.streak[0] === yesterday() ? prof.streak[1] + 1 : 1];
    prof.best = Math.max(prof.best, prof.streak[1]);
    // (v2.13.0) 30 and 100 days in a row: a rare streak badge
    const sb = ART.BADGES.find((b) => b.streak === prof.streak[1]);
    if (sb && giveStarBadges(prof)) {
      save();
      toast(`🏅 ${prof.streak[1]} days in a row! A special badge is waiting for you`);
      return;
    }
    // every 7 days in a row on the trail: a little gift
    if (prof.streak[1] % 7 === 0 && (giveSurprise(prof, false, true) || giveLevelGift(prof, true))) {
      save();
      toast(`🏃 ${prof.streak[1]} days in a row on the trail! A gift is waiting for you 🎁`);
    }
  }
  // the streak, from the 🏃 on the start screen
  function showStreak() {
    const prof = P(),
      now = streakNow(prof),
      next = 7 - (now % 7),
      days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card streakcard"><button class="cardx" data-act="cno" aria-label="Close">✕</button>
      <div class="streakart">🏃</div><h3>${days(now)} on the trail!</h3>
      <p class="eldsay">Your best so far: <b>${days(Math.max(prof.best, now))}</b> in a row.</p>
      <p class="saveinfo center">🎁 ${next === 7 && now ? 'A gift for every 7 days in a row. Keep going!' : `${days(next)} more for a gift. Learn a little every day!`}${(prof.best || 0) < 100 ? `<br>🏅 A rare badge at ${(prof.best || 0) < 30 ? 30 : 100} days in a row.` : ''}</p></div>`;
    m.classList.add('show');
  }
  // the streak still alive: learned today or yesterday
  const streakNow = (prof) => (prof.streak[0] === today() || prof.streak[0] === yesterday() ? prof.streak[1] : 0);
  function tickTime() {
    const now = Date.now(),
      dt = Math.min(now - lastTick, 15000) / 1000; // never a long gap (a phone asleep doesn't count)
    lastTick = now;
    if (document.hidden || noExplorers() || !P().made) return;
    if (now - lastTouch > TIME_IDLE && player.paused) return;
    const prof = P();
    prof.time = (prof.time || 0) + dt;
    if (st.i != null && S[st.i] && TIME_VIEWS.includes(st.view)) {
      prof.stime[S[st.i].n] = (prof.stime[S[st.i].n] || 0) + dt;
      countDay(prof, dt);
    }
    unsavedTime += dt;
    if (unsavedTime >= 30) {
      unsavedTime = 0;
      save();
    }
  }
  setInterval(tickTime, 5000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      lastTick = Math.max(lastTick, Date.now() - 5000);
      if (unsavedTime) save();
    } else lastTick = Date.now(); // back again: start counting from now
  });
  window.addEventListener('pagehide', () => {
    if (unsavedTime) save();
  });

  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'exname') {
      P().name = e.target.value.replace(/[\u0000-\u001f<>]/g, '').slice(0, 16);
      save();
    }
  });

  document.addEventListener('click', (e) => {
    // the open list of worlds closes with a tap anywhere outside it
    const rl = document.querySelector('.wrail.open:not(.closing)');
    if (rl && !e.target.closest('.wrail')) {
      closeRail(rl);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    // the "Updated to …" note on the start screen: a tap anywhere else closes it
    if (justUpdated && st.view === 'splash' && !e.target.closest('.updnote, [data-act], #modal.show')) {
      dismissUpdNote();
      return;
    }
    const m = document.getElementById('modal');
    if (e.target === m) {
      // a tap outside closes any card (out of hearts: "Next time"; the Teacher: "Not now"; the welcome comes
      // back the next time the map opens; a download carries on, its progress on the Listen button)
      if (m.querySelector('.dropcard')) {
        dropNext();
        return;
      }
      if (dlAnswer) stopAudio(); // a download question left unanswered: don't download
      pendingYes = null;
      const gift = m.querySelector('.giftcard');
      hideModal();
      if (gift) render(); // a gift opened (or not): the gift buttons on the page show what's still waiting
      return;
    }
    if (document.body.classList.contains('busy') && !e.target.closest('#modal')) return; // the explorer is walking (a gift or card on top still works)
    const hb = e.target.closest('[data-hold]');
    if (hb) {
      if (!hb._fired) toast(hb.dataset.tip || 'Press and hold');
      hb._fired = false;
      return;
    }
    if (!window.PointerEvent && st.view === 'order') {
      const pc = e.target.closest('.pcard');
      if (pc) {
        const k = +pc.dataset.k;
        sfx.tap();
        st.sel = st.sel === k ? null : k;
        render();
        return;
      }
    }
    // (v2.14.4) a duʿā card in the house: a tap anywhere else closes it (and still does what it tapped)
    const hcard = st.view === 'house' && document.querySelector('.hs-dua:not([hidden])');
    if (hcard && !e.target.closest('.hs-dua')) hcard.hidden = true;
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act,
      s = S[st.i];
    if (st.view === 'car' && b.closest('.carscr,.carpick')) carPop(b); // (v2.18.0: Listen mode's buttons bounce)
    // (v2.14.0) a picture riddle on the map: any other button ends it (its stops answer it, they don't open)
    if (riddleOn && riddleOn.pic && st.view === 'map' && !['rhint', 'riddleoff', 'surah'].includes(act)) {
      riddleOn = null;
      const box = document.querySelector('.mriddle');
      if (box) box.remove();
      document.body.classList.remove('riddling');
    }
    switch (act) {
      /* splash, explorers, map */
      case 'begin': {
        sfx.chime();
        if (noExplorers()) {
          // the very first time (or after removing everyone): make an explorer first
          const p = newProfile();
          store.profiles.push(p);
          store.cur = p.id;
          save();
          go('create', { first: true });
          break;
        }
        const prof = P();
        if (!prof.made) {
          go('create', { first: true });
          break;
        }
        // (v2.14.9) asleep in My House: the game goes on from there (in bed, to wake up)
        houseMorning(); // (v2.17.18: a new day: up)
        const to = () => (houseAsleep() ? ((inGarden = true), go('house', { x: houseBedAt().side, fl: 1, face: 1 })) : go('map'));
        const sp = $app.querySelector('.splash');
        if (sp && !reduceMotion) {
          sp.classList.add('leaving');
          setTimeout(to, 520);
        } else to();
        break;
      }
      case 'home': {
        // out of the world: the map fades, then the start screen zooms back out
        sfx.tap();
        const ms = $app.querySelector('.mapscr');
        if (ms && !reduceMotion) {
          ms.classList.add('leaving');
          setTimeout(() => go('splash'), 320);
        } else go('splash');
        break;
      }
      case 'explorers':
        sfx.tap();
        go('explorers');
        break;
      case 'fireinfo':
        sfx.tap();
        if (BYN[+b.dataset.n]) showFire(BYN[+b.dataset.n]);
        break;
      case 'firego':
        hideModal();
        enterSurah(+b.dataset.i);
        break;
      case 'streak':
        sfx.tap();
        showStreak();
        break;
      case 'editme':
        sfx.tap();
        go('create', { back: 'bag' });
        break;
      case 'install': {
        sfx.tap();
        const k = installKind();
        if (k === 'prompt' && installEvt) {
          const e = installEvt;
          installEvt = null;
          e.prompt();
          (e.userChoice || Promise.resolve({}))
            .then((c) => {
              if (c && c.outcome === 'accepted') toast('📲 Installed! Open it from your home screen');
              if (st.view === 'splash') render();
            })
            .catch(() => {});
        } else if (k) showInstallSteps(k);
        break;
      }
      case 'installno':
        sfx.tap();
        try {
          localStorage.setItem(INSTALL_NO, String(Date.now()));
        } catch (e) {}
        render();
        break;
      case 'strnext':
        strangerNext();
        break;
      case 'whopick':
        sfx.tap();
        showWho();
        break;
      case 'pickprof': {
        sfx.tap();
        store.cur = b.dataset.id;
        save(true);
        hideModal();
        render();
        break;
      }
      case 'editlook':
        sfx.tap();
        store.cur = b.dataset.id;
        save(true);
        go('create', { back: 'explorers' });
        break;
      case 'syncshare':
        sfx.tap();
        openShare();
        break;
      case 'synclink':
        if (!st.link) break;
        sfx.tap();
        if (navigator.share) navigator.share({ title: 'Little Hafiz Quest', text: `${store.profiles.length === 1 ? (P().name || 'Our explorer') + "'s" : 'Our family\'s'} progress on Little Hafiz Quest: open it to sync`, url: st.link }).catch(() => {});
        else copyText(st.link, 'Link copied: paste it in a message');
        break;
      case 'qrbig': {
        // (v2.13.13) the QR code big, in a thin white box over the page (blurred); a tap anywhere closes it
        if (!st.link || document.querySelector('.qrzoom')) break;
        sfx.tap();
        const z = document.createElement('div');
        z.className = 'qrzoom';
        z.dataset.act = 'qrzoom';
        z.innerHTML = `<div class="qrzbox">${qrSVG(st.link, 1.5)}</div>`;
        document.body.appendChild(z);
        document.body.classList.add('qrblur');
        break;
      }
      case 'qrzoom':
        b.remove();
        document.body.classList.remove('qrblur');
        break;
      case 'synccopy':
        sfx.tap();
        if (st.link) copyText(st.link, 'Link copied: paste it in a message');
        break;
      case 'syncpaste':
        sfx.tap();
        showPaste();
        break;
      case 'pastein':
        navigator.clipboard
          .readText()
          .then((t) => {
            const box = document.getElementById('pastebox');
            if (box) box.value = t;
          })
          .catch(() => toast('Press and hold in the box, then Paste'));
        break;
      case 'pastego': {
        const code = codeIn((document.getElementById('pastebox') || {}).value);
        if (!code) {
          toast("That doesn't look like a progress link");
          break;
        }
        hideModal();
        openSync(code, '');
        break;
      }
      case 'synctarget':
        sfx.tap();
        incoming.target = b.dataset.id;
        showSync();
        break;
      case 'syncdo':
        if (incoming && incoming.target) doSync();
        break;
      case 'syncupd':
        sfx.tap();
        showUpdates();
        checkUpdates(false);
        break;
      case 'synccopyin':
        if ((incoming && incoming.link) || famLink) copyText((incoming && incoming.link) || famLink, 'Copied: now open the game from your Home Screen, Explorers, and tap Paste');
        break;
      case 'updates':
        sfx.tap();
        showUpdates();
        if (!upd.available && Date.now() - lastCheck > 60000) checkUpdates(false);
        break;
      case 'updcheck':
        sfx.tap();
        checkUpdates(true);
        break;
      case 'updnow':
        sfx.chime();
        applyUpdate();
        break;
      case 'updok':
        sfx.tap();
        dismissUpdNote();
        break;
      case 'newprof': {
        sfx.tap();
        if (store.profiles.length >= MAX_EXPLORERS) break;
        const p = newProfile();
        Object.assign(p.look, starterColors(store.profiles));
        store.profiles.push(p);
        store.cur = p.id;
        save();
        hideModal();
        go('create', { first: true });
        break;
      }
      case 'look': {
        sfx.tap();
        const L = P().look,
          k = b.dataset.k;
        L[k] = k === 'hair' || k === 'kid' ? b.dataset.v : +b.dataset.v;
        if (k === 'kid') {
          // each kind of explorer has their own hair styles; things for the other kind wait unopened no more
          const prof = P(),
            mine = ART.LOOKS.hairFor[L.kid];
          if (!mine.includes(L.hair)) L.hair = mine[0];
          prof.pending = prof.pending.filter((g) => g.k !== 'i' || forKid(ITEM[g.id], prof));
          giveTrackPrizes(prof);
        }
        save();
        const y = scrollY;
        render();
        scrollTo(0, y);
        break;
      }
      case 'cancelnew':
        sfx.tap();
        cancelNew();
        break;
      case 'made': {
        sfx.chime();
        P().made = true;
        save();
        if (st.back === 'explorers') go('explorers');
        else go(st.first ? 'map' : 'bag', st.first ? {} : { tab: 'hat' });
        break;
      }
      case 'surah':
        if (windG && st.view === 'map') {
          // (v2.16.0) putting the signs back: a stop of that world takes the sign picked; the others wait
          const n = S[+b.dataset.i].n;
          if (windG.ns.includes(n)) windTry(n, b);
          break;
        }
        if (st.view === 'map') enterSurah(+b.dataset.i);
        else openSurah(+b.dataset.i);
        break;
      case 'goto':
        sfx.tap();
        setAt(P(), +b.dataset.i);
        inGarden = !!S[+b.dataset.i].garden;
        save();
        go('map');
        break;
      case 'world': {
        closeRail();
        if (inGarden) {
          // (from the Garden: back to the Juz, at that world)
          inGarden = false;
          go('map');
          const w = +b.dataset.w;
          setTimeout(() => mapCtl && mapCtl.scrollToWorld(w), 60);
          break;
        }
        if (mapCtl) mapCtl.scrollToWorld(+b.dataset.w);
        break;
      }
      case 'garden':
        // the gate by the summit: into the Hidden Garden
        closeRail();
        gardenTrip(true, b.classList.contains('mgate8') ? b : document.querySelector('.mgate8'));
        break;
      case 'gardenout':
        // the Garden's gate: back to the summit of Juz ʿAmma
        closeRail();
        spot = '';
        gardenTrip(false, b.classList.contains('mgate8') ? b : document.querySelector('.mgate8'));
        break;
      case 'worlds': {
        // the world-map button opens (or closes) the list of worlds
        sfx.tap();
        const rl = b.closest('.wrail'),
          open = !rl.classList.contains('open') || rl.classList.contains('closing');
        if (open) {
          rl.classList.remove('closing');
          rl.classList.add('open');
          b.setAttribute('aria-expanded', 'true');
          mapRead(true); // (v2.17.18: the explorer takes out a map)
        } else closeRail(rl);
        break;
      }
      case 'bag':
        sfx.tap();
        go('bag', { tab: 'hat' });
        break;
      case 'tab': {
        sfx.tap();
        // (v2.12.16) the things in the tab being left have been seen: no more "new" dots on them or on its tab
        if (st.view === 'bag') unfresh((k) => freshTab(k) === (st.tab || 'hat'));
        st.tab = b.dataset.t;
        render();
        const row = $app.querySelector('.wrow, .wscroll-v');
        if (row) row.scrollTo(0, 0);
        break;
      }
      case 'turn':
        sfx.tap();
        st.backView = !st.backView;
        render();
        break;
      case 'exfull': {
        // (v2.10.0) the explorer and buddy big on the whole page, everything else slides away; again: back
        sfx.tap();
        st.fullView = !st.fullView;
        const scr = $app.querySelector('.bagscr');
        if (scr) scr.classList.toggle('fullv', st.fullView);
        if (st.fullView) scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); // (the page doesn't scroll in it, v2.10.1)
        break;
      }
      case 'equip': {
        const id = b.dataset.id,
          it = ITEM[id];
        if (!it) break;
        sfx.pop();
        P().stash = null;
        unfresh((k) => k === 'i:' + id); // (v2.12.16) tapped: no longer new
        const o = P().outfit;
        if (wornByDefault(it) || o[it.slot] === id) delete o[it.slot];
        else o[it.slot] = id;
        save();
        const y = scrollY;
        render();
        scrollTo(0, y);
        burstAt($app.querySelector('.wd-stage'), 10, ['✨', '⭐']);
        break;
      }
      case 'stick': {
        // put a sticker on the explorer's shirt (tap the one already on to take it off)
        const id = b.dataset.id,
          prof = P();
        if (!STICKER[id] || !prof.stickers.includes(id)) break;
        sfx.pop();
        prof.stash = null;
        unfresh((k) => k === 's:' + id); // (v2.12.16) tapped: no longer new
        const side = STICKER[id].badge ? 'medal' : 'badge'; // (v2.11.0: a badge on the other side)
        prof[side] = prof[side] === id && b.dataset.from !== 'gift' ? '' : id;
        save();
        if (b.dataset.from === 'gift') {
          if (st.view === 'elder') {
            hideModal();
            go('map');
          } else if (prof.pending.length) {
            // more gifts: back to the screen they were opened from, to tap the next one
            hideModal();
            render();
          } else {
            hideModal();
            go('bag', { tab: STICKER[id].badge ? 'badges' : 'stickers' });
            burstAt($app.querySelector('.wd-stage'), 12, ['⭐', '✨']);
          }
          break;
        }
        const y = scrollY;
        render();
        scrollTo(0, y);
        burstAt($app.querySelector('.wd-stage'), 10, ['⭐', '✨']);
        break;
      }
      case 'comfy': {
        // swap between just the comfy clothes and everything the explorer was wearing
        sfx.pop();
        const prof = P();
        if (prof.stash) {
          prof.outfit = Object.assign({}, prof.stash.outfit);
          prof.badge = prof.stash.badge;
          prof.medal = prof.stash.medal || '';
          prof.stash = null;
        } else {
          prof.stash = { outfit: Object.assign({}, prof.outfit), badge: prof.badge, medal: prof.medal };
          prof.outfit = {};
          prof.badge = '';
          prof.medal = '';
        }
        save();
        render();
        burstAt($app.querySelector('.wd-stage'), 10, ['✨', '⭐']);
        break;
      }
      case 'opengift':
        // one tap: the gift opens and shows what's inside
        if (P().pending.length) popGift();
        break;
      case 'progress':
        sfx.tap();
        showProgress(b.dataset.t);
        break;
      case 'jump':
        sfx.tap();
        jumpTo(+b.dataset.i);
        break;
      case 'poke':
        // (v2.12.20) the explorer's buddy tapped (on the map or the start screen): its own move
        if (b.dataset.k === 'explorer' && e.target.closest && e.target.closest('.ex-pet') && petGo(e.target.closest('.ex-pet'))) {
          sfx.pop();
          break;
        }
        if (b.dataset.k === 'explorer') toysGo(b); // (v2.17.19: toys light up and spin)
        poke(b);
        break;
      case 'pal': {
        if (b.dataset.id === 'elder') {
          tapElder(b);
          break;
        }
        // another explorer on this phone: they do a move and say who they are
        const p = palOf(b);
        if (!p) break;
        explorerMove(b.querySelector('svg.ex'), p);
        sayOnMap(b, `${p.name || 'Explorer'} · ⭐ ${totalStars(p)}`, 3200);
        break;
      }
      case 'tree':
        openTree();
        break;
      // (v2.14.1) My House
      case 'house':
        closeRail();
        houseTrip(true, b);
        break;
      case 'hout':
        houseSleep(false); // (going out wakes them)
        houseTrip(false);
        break;
      case 'hgo':
        if (houseAsleep()) houseDua('wake', $app.querySelector('.hs-ex'));
        else houseGo(+b.dataset.d);
        break;
      case 'hfl':
        // (v2.15.0) up the stairs to the loft, or down to the foyer
        if (houseAsleep()) houseDua('wake', $app.querySelector('.hs-ex'));
        else houseFloor();
        break;
      case 'hsleep':
        // (v2.14.9) to bed: comfy clothes, under the quilt, eyes shut; the bedroom's light off
        sfx.chime();
        houseDuaHide();
        houseSleep(true);
        if (!houseLights) houseLights = ART.HOUSE.NAMES.map((_, j) => houseLit(j));
        houseLights[3] = false;
        houseKeep();
        render();
        break;
      case 'hwake':
        sfx.chime();
        houseDuaHide();
        houseSleep(false);
        st.x = houseBedAt().side;
        st.fl = 1;
        st.face = 1;
        if (houseLights) houseLights[3] = true; // (v2.17.18: day or night)
        houseKeep();
        render();
        break;
      case 'hwakeq':
        sfx.tap();
        houseDua('wake', b);
        break;
      case 'hbag':
        // (v2.14.4) from the wardrobe's duʿā: My Explorer, and Back into the house there
        sfx.tap();
        go('bag', { tab: 'hat', ret: { view: 'house', x: st.x, fl: st.fl, face: st.face } });
        break;
      case 'hx':
        houseTap(b);
        break;
      case 'yx': {
        // (v2.14.4) a thing in the home garden: it moves its own way
        const fx = b.dataset.fx || 'hop';
        (sfx[HOUSE_SND[fx]] || sfx.tap)();
        b.classList.remove('fx-' + fx);
        void b.getBoundingClientRect();
        b.classList.add('fx-' + fx);
        clearTimeout(b._fxT);
        b._fxT = setTimeout(() => b.classList.remove('fx-' + fx), 1800);
        if (b.dataset.pop) housePop(b, b.dataset.pop, b.dataset.pd);
        break;
      }
      case 'hdx':
        sfx.tap();
        houseDuaHide();
        break;
      case 'yard':
        // (v2.15.0) the backyard, from the map
        sfx.tap();
        closeRail();
        spot = 'home';
        go('yard');
        break;
      case 'ywater':
      case 'ytap':
      case 'yswing':
      case 'ybench':
      case 'ycan':
        yardAct(act, b, e);
        break;
      case 'yblind':
        // (v2.15.6) the glass door's blind, from outside (the same blind as inside)
        if (yardSeat) {
          yardStand();
          break;
        }
        sfx.rustle();
        patioShut = !patioShut;
        b.classList.toggle('shut', patioShut);
        houseKeep();
        break;
      case 'ybird': {
        // (v2.15.5) a bird at the birdbath, tapped: it flies off, and comes back a little later
        const t = b;
        if (t.classList.contains('away')) break;
        sfx.whoosh();
        t.classList.remove('back');
        t.classList.add('away');
        setTimeout(() => {
          t.classList.remove('away');
          t.classList.add('back');
          setTimeout(() => t.classList.remove('back'), 1600);
        }, 5000 + Math.random() * 3000);
        break;
      }
      case 'yin':
        // (v2.15.3) in by the sliding glass door: the dining room
        sfx.whoosh();
        go('house', { x: ART.HOUSE.PATIO, fl: 0, face: -1, look: 1 }); // (asleep: the view in the dining room, they in bed)
        break;
      case 'eztool':
      case 'ezcol': {
        // (v2.15.0) the easel: a tool, a colour
        sfx.tap();
        let pick = b;
        if (act === 'eztool') {
          let t = b.dataset.t;
          // (v2.17.15) Shapes tapped again: its tray closes, back to the tool before it
          if (t === 'shape' && ezTool === 'shape') (t = ezPrevTool), (pick = $app.querySelector(`.ez-tools [data-t="${t}"]`) || b);
          if (t !== 'shape') ezCommit(); // (v2.17.13: another tool: the floating shape goes onto the page)
          if (ezTool !== 'shape') ezPrevTool = ezTool;
          ezTool = t;
          const bx = $app.querySelector('.ez-box');
          if (bx) bx.classList.toggle('shapes', ezTool === 'shape');
        } else {
          ezCol = b.dataset.c;
          if (ezLive) (ezLive.col = ezCol), ezLiveDraw(); // (v2.17.13: the floating shape takes the colour)
        }
        $app.querySelectorAll(act === 'eztool' ? '.ez-tools .ez-t' : '.ez-c').forEach((x) => {
          const on = x === pick;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', on);
        });
        break;
      }
      case 'ezbook':
        ezToBook(); // (v2.16.0)
        break;
      case 'ezundo':
      case 'ezredo':
        if (ezLive && act === 'ezundo') {
          // (v2.17.13) a shape still floating: taken away first
          ezLive = null;
          sfx.tap();
          ezLiveDraw();
          break;
        }
        ezCommit();
        ezStep(act === 'ezundo');
        break;
      case 'ezshape': {
        // (v2.17.13) a shape from the tray: in the middle of the page, to move, stretch, slant and turn
        sfx.pop();
        ezCommit();
        ezShapeK = b.dataset.k;
        ezLive = ezNewShape(ezShapeK, [300, 360], null);
        ezTrayPaint();
        ezLiveDraw();
        break;
      }
      case 'ezsolid':
        sfx.tap();
        ezSolid = b.dataset.f === '1';
        if (ezLive) ezLive.fill = ezSolid;
        ezTrayPaint();
        ezLiveDraw();
        break;
      case 'ezopenbook':
        // the scrapbook full: open it (the drawing stays on the easel), and back to the easel after
        hideModal();
        easelSave();
        sbSel = -1;
        sbOpen = false;
        go('scrap', { p: 0, ret: { view: 'easel', ret: st.ret } });
        break;
      case 'sbadd':
        sbAdd(b.dataset.id);
        break;
      case 'sbdrawer': {
        const hd = $app.querySelector('.sb-hd');
        if (hd && Date.now() - (hd._sw || 0) < 500) break; // (just swiped)
        sfx.whoosh();
        sbDrawer(!sbOpen);
        break;
      }
      case 'sbpage':
        sfx.tap();
        st.p = Math.max(0, Math.min(scrapGet().length - 1, (st.p | 0) + +b.dataset.d));
        sbSel = -1;
        render();
        break;
      case 'sbclear': {
        const pp = scrapGet()[st.p | 0];
        if (!pp) break;
        if (!pp.st.length) {
          toast('No stickers on this page yet');
          break;
        }
        askConfirm('Take every sticker off this page?', '🧽 Take them off', () => {
          pp.st = [];
          sbSel = -1;
          scrapPut();
          render();
        });
        break;
      }
      case 'sbdel':
        if (!scrapGet()[st.p | 0]) break;
        askConfirm('Take this page out of your scrapbook?', '🗑️ Take it out', () => {
          scrapGet().splice(st.p | 0, 1);
          scrapPut();
          sbSel = -1;
          st.p = Math.max(0, (st.p | 0) - 1);
          render();
        });
        break;
      case 'windgo': {
        hideModal();
        if (windNext == null || st.view !== 'map') break;
        const wi = windNext,
          garden = wi === GARDEN_W;
        if (garden === inGarden) {
          windStart(wi);
          break;
        }
        // (v2.16.6) the Hidden Garden's signs: through its gate to its map first (or back down from it), then the wind
        gardenTrip(garden, garden ? document.querySelector('.mgate8') : null);
        const t0 = Date.now(),
          wait = () => {
            if (st.view === 'map' && inGarden === garden && windNode(worldSurahs(wi)[0].n) && !document.body.classList.contains('busy') && !document.getElementById('modal').classList.contains('show')) return setTimeout(() => st.view === 'map' && !windG && windStart(wi), 300);
            if (st.view === 'map' && Date.now() - t0 < 30000) setTimeout(wait, 150); // (a welcome card there first: after it)
          };
        wait();
        break;
      }
      case 'windx':
        sfx.tap();
        windStop();
        break;
      case 'wpick': {
        if (!windG || Date.now() - (b._drag || 0) < 400) break;
        const n = +b.dataset.n;
        windG.pick = windG.pick === n ? null : n;
        sfx.tap();
        $app.querySelectorAll('.wico').forEach((x) => x.classList.toggle('on', +x.dataset.n === windG.pick));
        break;
      }
      case 'ezclear': {
        sfx.whoosh();
        ezLive = null; // (v2.17.13)
        ezLiveDraw();
        const cv = $app.querySelector('.ez-cv');
        if (cv) {
          ezSnap(cv);
          const g = cv.getContext('2d');
          g.fillStyle = EZ_PAPER;
          g.fillRect(0, 0, cv.width, cv.height);
        }
        break;
      }
      // (v2.18.0) Listen mode
      case 'car':
        sfx.tap();
        // (Memorized the first time, then the playlist last chosen; v2.18.6: the Garden no longer switches it)
        go('car', {});
        break;
      case 'carplay':
        sfx.tap();
        if (car.on && !carAudio.paused) carPause();
        else {
          if (!car.on) car.onlySaved = false; // (a fresh start: from the first ticked, saved or not)
          carStart(car.on ? car.i : carFirst(), car.on);
        }
        break;
      case 'carnext':
      case 'carprev':
        carSkip(act === 'carnext' ? 1 : -1);
        break;
      case 'carat': {
        // a sūrah's name: play it (an unticked one is ticked first)
        if (car.dragged) break;
        sfx.tap();
        const i = +b.dataset.i;
        car.off.delete(car.order[i]);
        carKeepCustom();
        carStart(i, false, 'pick');
        carSheet(false);
        break;
      }
      case 'carsel': {
        // its tick: in or out of this time's playing (the playlist itself unchanged)
        sfx.tap();
        const nn = +b.dataset.n;
        if (car.off.has(nn)) car.off.delete(nn);
        else car.off.add(nn);
        carKeepCustom();
        carPaint();
        break;
      }
      case 'carall':
        sfx.tap();
        if (car.off.size) car.off.clear();
        else car.order.forEach((nn) => car.off.add(nn));
        carKeepCustom();
        carPaint();
        break;
      case 'carpick':
        carPickAsk();
        break;
      case 'carlist':
        sfx.tap();
        prefs.car.list = b.dataset.l;
        save();
        hideModal();
        carOrder(true);
        carList();
        break;
      case 'carrep':
        sfx.tap();
        prefs.car.repeat = { all: 'one', one: 'off', off: 'all' }[prefs.car.repeat];
        save();
        carPaint();
        carPill({ all: 'Repeat all', one: 'Repeat this sūrah', off: 'Play once, in order' }[prefs.car.repeat]);
        break;
      case 'carmix':
        sfx.tap();
        prefs.car.shuffle = !prefs.car.shuffle;
        save();
        carOrder(true, true);
        carList();
        carPill(prefs.car.shuffle ? 'Shuffle on' : 'Shuffle off');
        break;
      case 'cardim':
        sfx.tap();
        car.dim = !car.dim;
        carPaint();
        break;
      case 'carpics':
        sfx.tap();
        prefs.car.pics = !prefs.car.pics;
        save();
        carPaint();
        carPill(prefs.car.pics ? 'Pictures follow each āyah' : 'Pictures off');
        break;
      case 'carpl':
        sfx.tap();
        carSheet(!car.pl);
        break;
      case 'cardlrow':
        sfx.tap();
        carDlOne(+b.dataset.n);
        break;
      case 'carplayas': {
        const f = carPlayAns;
        carPlayAns = null;
        hideModal();
        if (f) f(b.dataset.v || null);
        break;
      }
      case 'cardl': {
        const f = carDlAns;
        carDlAns = null;
        if (!b.dataset.v) hideModal();
        else document.querySelector('#modal .cardl').classList.add('busy');
        if (f) f(b.dataset.v || null);
        break;
      }
      case 'tfruit':
        treeFruit(b);
        break;
      case 'tbird':
        sfx.tap();
        b.classList.remove('fly');
        void b.getBoundingClientRect();
        b.classList.add('fly');
        break;
      case 'tanimal':
        sfx.tap();
        b.classList.remove('hop');
        void b.getBoundingClientRect();
        b.classList.add('hop');
        break;
      case 'tflower':
        flowerTag(b, b.dataset.n);
        break;
      case 'tbud':
        budTap(b);
        break;
      case 'riddlego':
        startRiddle();
        break;
      case 'rhint': {
        // (v2.14.0) the picture riddle's hint, for grown-ups: the sūrah's name in Arabic, small
        sfx.tap();
        if (!riddleOn) break;
        riddleOn.hint = true;
        const old = document.querySelector('.mriddle');
        if (old) {
          old.outerHTML = riddleBar();
          const nb = document.querySelector('.mriddle');
          if (nb) nb.style.animation = 'mrbreathe 3.2s ease-in-out infinite alternate'; // (no pop-in again: it only changed)
        }
        break;
      }
      case 'riddleoff': {
        // (the clue slides away like a card closing, then it's back in the journal)
        sfx.tap();
        const box = b.closest('.mriddle');
        if (box) box.classList.add('closing');
        setTimeout(() => {
          riddleOn = null;
          render();
        }, box && !reduceMotion ? 220 : 0);
        break;
      }
      case 'exmove':
        if (Date.now() - swiped < 400) break; // that was a swipe, not a tap
        // (v2.12.20) the buddy tapped: its own move
        if (e.target.closest && e.target.closest('.ex-pet') && petGo(e.target.closest('.ex-pet'))) {
          sfx.pop();
          break;
        }
        toysGo(b); // (v2.17.19)
        explorerMove(b.querySelector('svg.ex'));
        break;
      case 'summitok': {
        const after = st.after;
        go('done', after);
        bigParty();
        break;
      }
      case 'wear': {
        const it = ITEM[b.dataset.id];
        if (it) {
          P().outfit[it.slot] = it.id;
          save();
        }
        sfx.chime();
        hideModal();
        if (st.view === 'elder') go('map'); // the Wise Elder's gift: on to the world
        else if (P().pending.length) render(); // more gifts: back to where they were opened
        else go('bag', { tab: it ? it.slot : 'hat' });
        break;
      }
      case 'giftok':
        // Yay / Next gift: back to the screen the gift was opened from (from the Wise Elder: on to the world)
        sfx.tap();
        hideModal();
        if (st.view === 'elder') go('map');
        else render();
        break;
      case 'fs':
        sfx.tap();
        if (fsNow()) {
          prefs.fullscreen = false;
          save();
          exitFs();
        } else {
          prefs.fullscreen = true;
          save();
          enterFs();
        }
        break;

      /* sūrah */
      case 'part':
        sfx.tap();
        if (st.view !== 'surah') {
          go('surah', { i: st.i, p: b.dataset.p === 'all' ? 'all' : +b.dataset.p });
          break;
        }
        st.p = b.dataset.p === 'all' ? 'all' : +b.dataset.p;
        st.enter = false;
        render();
        break;
      case 'show':
        sfx.tap();
        go('show');
        break;
      case 'share':
        sfx.tap();
        b.disabled = true;
        shareCard()
          .catch(() => toast("The picture couldn't be made on this device."))
          .then(() => (b.disabled = false));
        break;
      case 'sharego':
        sfx.tap();
        shareGo();
        break;
      case 'sharesave':
        sfx.tap();
        shareSave();
        break;
      case 'savefile':
        sfx.tap();
        saveFile();
        break;
      case 'sharefile':
        sfx.tap();
        shareFile();
        break;
      case 'loadfile':
        sfx.tap();
        document.getElementById('loadfile').click();
        break;
      case 'cpscroll':
      case 'wtscroll': {
        const tr = document.getElementById(act === 'wtscroll' ? 'wtabs' : 'cptrail');
        if (tr) tr.scrollBy({ left: +b.dataset.d * tr.clientWidth * 0.7, behavior: 'smooth' });
        break;
      }
      case 'toy': {
        const kind = s && s.toy ? s.toy[1] : 'chime';
        (sfx[kind] || sfx.chime)();
        burstAt(b, 8, [s && s.toy ? s.toy[0] : '✨', '✨']);
        wobble(b);
        break;
      }
      case 'back': {
        sfx.tap();
        stopAudio();
        if (st.view === 'bedtime') {
          bedTrip(false, b); // (v2.13.3)
          break;
        }
        // (My Explorer in full view: back first brings everything back, v2.10.0)
        if (st.view === 'bag' && st.fullView) {
          st.fullView = false;
          const scr = $app.querySelector('.bagscr');
          if (scr) scr.classList.remove('fullv');
          break;
        }
        if (st.view === 'easel') easelSave(); // (v2.15.0: the drawing stays on the easel)
        const to = b.dataset.to;
        if (to === 'map') go('map');
        else if (to === 'splash') go('splash');
        else if (to === 'bag') go('bag', { tab: 'hat' });
        else if (to === 'explorers') go('explorers');
        else if (to === 'ret' && st.ret) go(st.ret.view, st.ret);
        else if (to === 'new') cancelNew();
        else toSurah();
        break;
      }
      case 'bism':
        sfx.tap();
        if (s) bismSaid = s.n;
        b.classList.remove('breathe');
        showBism();
        break;
      case 'help':
        sfx.tap();
        showHelp();
        break;
      case 'shareapp': {
        // (v2.12.6) share the game itself: the phone's share menu, else the link copied
        sfx.tap();
        const url = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname) ? new URL('./', location.href).href : APP_URL,
          text = 'Little Hafiz Quest: a free game that helps children memorize Juz ʿAmma. No ads, no accounts.';
        if (navigator.share) navigator.share({ title: 'Little Hafiz Quest', text, url }).catch(() => {});
        else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(() => toast('🔗 Link copied: ' + url), () => toast(url));
        else toast(url);
        break;
      }
      case 'howto':
        sfx.tap();
        showIntro(0, true);
        break;
      case 'bismplay':
        playList([[1, 1]], { once: true });
        break;
      case 'closemodal':
        sfx.chime();
        hideModal();
        stopAudio();
        break;
      case 'settings':
        sfx.tap();
        go('settings');
        break;
      case 'speedpop':
        sfx.tap();
        showSpeed();
        break;
      case 'wordset': {
        // from the Read focus card: straight to the word switches, and back to the same āyah after
        sfx.tap();
        go('settings', { ret: Object.assign({}, st), flash: ['wordmean', 'translit'] });
        const t = document.querySelector('[data-act=tog][data-k=wordmean]');
        if (t) t.scrollIntoView({ block: 'center' });
        break;
      }
      case 'tog':
        prefs[b.dataset.k] = !prefs[b.dataset.k];
        save();
        if (prefs.translit || prefs.wordmean) loadWords();
        loadTaj(); // (v2.13.0)
        sfx.tap();
        if (b.dataset.k === 'audio') stopAudio();
        render();
        break;
      case 'set': {
        const k = b.dataset.k;
        prefs[k] = k === 'speed' || k === 'chain' ? +b.dataset.v : b.dataset.v;
        if (k === 'chain') prefs.chainSet = true;
        if (k === 'speed') (player.playbackRate = prefs.speed), (carAudio.playbackRate = prefs.speed); // (v2.18.2: Listen mode's too)
        save();
        sfx.tap();
        if (k === 'theme') applyTheme();
        render();
        if (k === 'speed' && document.querySelector('#modal.show .speedcard')) showSpeed(); // the quick picker stays open
        break;
      }
      case 'reciter':
        sfx.tap();
        stopAudio();
        prefs.reciter = b.dataset.id;
        save();
        loadTimings(prefs.reciter).catch(() => {});
        render();
        break;
      case 'sample':
        if (RECITERS.some((r) => r.id === b.dataset.id)) playList([[1, 1]], { once: true, reciter: b.dataset.id });
        break;
      case 'saveaudio':
        saveAllAudio();
        break;
      case 'cyes': {
        const f = pendingYes;
        pendingYes = null;
        hideModal();
        if (f) f();
        break;
      }
      case 'cno':
        pendingYes = null;
        hideModal();
        break;
      case 'challenge':
        sfx.tap();
        if (heroReady(P()) && !meetElder(true)) teacherBusy(P());
        break;
      case 'intro': {
        const k = +b.dataset.k,
          guide = b.dataset.g === '1';
        if (k < INTRO.length - (guide ? 1 : 0)) {
          sfx.tap();
          showIntro(k, guide);
          break;
        }
        if (guide) {
          sfx.chime();
          hideModal();
          break;
        }
        // the stick is theirs: the quest begins
        P().greeted = true;
        save();
        hideModal();
        sfx.win();
        render();
        setTimeout(() => burstAt(document.querySelector('.mex'), 12, ['✨', '⭐', '🌟']), 300);
        break;
      }
      case 'journal':
        journalTrip(b, { w: Math.max(0, worldOf(S[P().at] || S[0])) }); // (v2.16.0: opened like the scrapbook)
        break;
      case 'jpage':
        turnPage(+b.dataset.w, +b.dataset.w > st.w ? 1 : -1);
        break;
      // (v2.13.0) bedtime by the campfire
      // (v2.13.0) bedtime by the campfire (v2.13.2: from the map's moon after sunset too; out where it began)
      case 'bedtime':
        // (v2.13.4) the Garden's campfire opens it any time; the map's moon is only there after sunset
        sfx.tap();
        bedTrip(true, b);
        break;
      case 'btsaid': {
        if (!BT_STEPS[st.step] || st.wait) break;
        sfx.tap();
        if (btDone(st.step)) {
          // (a finished one shown again: on to the next not said yet)
          st.step = btNext();
          btUpdate(1);
          break;
        }
        st.cnt[st.step]++;
        if (!btDone(st.step)) {
          btUpdate();
          break;
        }
        // (v2.17.7) said in full (every bead, not swiped past): practice, like a game finished in it: a memorized sūrah's
        // campfire burns roaring again (and flares on the map)
        const btq = BYN[BT_STEPS[st.step].n];
        if (btq && surahDone(btq)) {
          stokeFire(btq, P());
          save();
        }
        // all said: the Teacher smiles, "MāshāAllāh!", then on to the next one not said yet
        st.wait = true;
        stopAudio();
        btUpdate();
        setTimeout(() => {
          if (st.view !== 'bedtime' || !st.wait) return;
          st.wait = false;
          st.step = btNext();
          btUpdate(1);
        }, 1600);
        break;
      }
      case 'btgo': {
        const to = +b.dataset.j;
        if (st.wait || to === st.step) break;
        sfx.tap();
        stopAudio();
        const dir = to > st.step ? 1 : -1;
        st.step = to;
        btUpdate(dir);
        break;
      }
      case 'btbye':
        bedTrip(false, b);
        break;
      case 'jhint': {
        const k = b.dataset.k;
        sfx.tap();
        if (P().found.includes(k)) burstAt(b, 5, ['✨']);
        else toast(`Find it on the map in World ${JPAGE.get(k) + 1}, then tap it`);
        break;
      }
      case 'jgo': {
        sfx.tap();
        const i = S.findIndex((x) => x.n === +b.dataset.n);
        if (i >= 0) openSurah(i);
        break;
      }
      case 'eldface':
        hideModal();
        startElder();
        break;
      case 'eldrun':
        sfx.tap();
        hideModal();
        break;
      case 'eldgo':
        sfx.tap();
        st.phase = 'ask';
        render();
        armAsk();
        break;
      case 'eldans':
        elderAnswer(b.dataset.ok === '1');
        break;
      case 'elddone':
        sfx.tap();
        go('map');
        break;
      case 'dropnext':
        sfx.tap();
        dropNext();
        break;
      case 'retry': {
        hideModal();
        const r = pendingRestart;
        pendingRestart = null;
        if (r) restartActivity(r);
        break;
      }

      /* listening */
      case 'fab': {
        if (playing) {
          stopAudio();
          break;
        }
        const t = fabTarget();
        if (t) playList(t.items, t.loop ? { loop: loopN, flow: st.view === 'mushaf' && st.sel == null } : null); // (v2.17.4: Read's whole sūrah flows; one āyah chosen still repeats with a breath between)
        break;
      }
      case 'mushaf':
        sfx.tap();
        if (prefs.translit || prefs.wordmean) loadWords();
        go('mushaf', { i: st.i, p: st.p, sel: null });
        break;
      case 'mclear':
        if (hold && hold.fired) {
          hold = null; // the click that ends a long press
          break;
        }
        if (st.sel != null && !st.focus && e.target.closest('.mayah.sel')) {
          // the colored āyah tapped again: look at it up close
          sfx.pop();
          st.focus = true;
          loadWords();
          render();
          break;
        }
        if (st.sel != null) {
          const card = st.focus && !reduceMotion && document.querySelector('.mfcard');
          if (card) {
            // the card shrinks away the way it came, and the page unblurs, then the colors go
            if (card._closing) break;
            card._closing = true;
            sfx.tap();
            const mu = document.querySelector('.mushaf.focusing');
            if (mu) mu.classList.remove('focusing');
            card.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.2)', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).onfinish = () => {
              if (!card.isConnected || st.view !== 'mushaf') return; // something else happened meanwhile
              st.sel = null;
              st.focus = false;
              render();
            };
            break;
          }
          st.sel = null;
          st.focus = false;
          render();
        }
        break;
      case 'loop':
        sfx.tap();
        loopN = LOOPS[(LOOPS.indexOf(loopN) + 1) % LOOPS.length];
        if (playing && loopRun) {
          // keep playing: the count starts again at the new number, the āyah playing now being the first
          // (between two āyāt nothing is playing: the rest of this pass starts with the next one)
          const at = loopRun.played % loopRun.per;
          queue = loopRun.items.slice(at + (curSeg ? 1 : 0));
          for (let r = 1; r < loopN; r++) queue.push(...loopRun.items);
          loopRun.total = loopN;
          loopRun.played = at;
        } else if (playing) stopAudio();
        drawLoops();
        break;
      case 'dlyes':
      case 'dlno': {
        const f = dlAnswer;
        dlAnswer = null;
        if (act === 'dlno') hideModal();
        else m.querySelector('.dlcard').classList.add('busy');
        if (f) f(act === 'dlyes');
        break;
      }
      case 'say':
        playList([[+b.dataset.n, +b.dataset.k + 1]]);
        break;
      case 'sayw':
        playList([[+b.dataset.n, +b.dataset.k + 1, +b.dataset.w]]);
        wobble(b);
        break;
      case 'sayr': // (v2.12.2) a piece of a long āyah: just its words
        playList([[+b.dataset.n, +b.dataset.k + 1, +b.dataset.f, +b.dataset.t]]);
        break;

      /* look & repeat */
      case 'learn': {
        sfx.tap();
        let a = b.dataset.a != null ? +b.dataset.a : null,
          p = st.p;
        if (a != null) p = partOf(s, a);
        else p = pnum(p);
        const r = startRun(s, p, 'la');
        if (a == null) a = r.first;
        go('learn', { i: st.i, p, a, phase: 'repeat', popped: [false, false, false], peek: false, chain: 0, saidA: r.run, savedA: r.saved });
        break;
      }
      case 'pop': {
        const bi = +b.dataset.b;
        if (st.popped[bi]) break;
        sfx.pop();
        burstAt(b, 12, ['💧', '✨', '⭐']);
        st.popped[bi] = true;
        render();
        if (st.popped.every(Boolean))
          setTimeout(() => {
            if (st.view !== 'learn') return;
            sfx.chime();
            st.phase = 'alone';
            st.peek = false;
            render();
          }, 650);
        break;
      }
      case 'peek':
        sfx.tap();
        st.peek = !st.peek;
        render();
        break;
      case 'saidit': {
        sfx.chime();
        burstAt(b, 20);
        setTimeout(() => {
          if (chainNow()) {
            st.phase = 'chain';
            st.chain = 0;
            render();
          } else learnNext();
        }, 450);
        break;
      }
      case 'ljump': {
        const k = +b.dataset.k;
        if (k === st.a) break;
        sfx.tap();
        Object.assign(st, { a: k, phase: 'repeat', popped: [false, false, false], peek: false, chain: 0 });
        render(true);
        break;
      }
      case 'chainstep': {
        const L = chainList();
        if (st.chain >= L.length) break;
        // tap a link already said: go back to it (it and the ones after it are to be said again)
        if (b.dataset.j != null && +b.dataset.j < st.chain) {
          sfx.boop();
          st.chain = +b.dataset.j;
          const wasPlaying = playing;
          render();
          if (wasPlaying) {
            // Listen was helping: carry on from the āyah gone back to
            stopAudio();
            const t = fabTarget();
            if (t) playList(t.items);
          }
          break;
        }
        sfx.tap();
        st.chain++;
        render();
        const lit = $app.querySelectorAll('.link.lit');
        burstAt(lit[lit.length - 1], 8);
        if (st.chain >= L.length) {
          sfx.chime();
          setTimeout(learnNext, 700);
        }
        break;
      }

      /* word steps */
      case 'words': {
        sfx.tap();
        if (prefs.translit || prefs.wordmean) loadWords();
        const p = pnum(st.p),
          r = startRun(s, p, 'wa');
        go('words', { i: st.i, p, a: r.first, w: 1, phase: 'build', shown: [], doneA: r.run, savedA: r.saved });
        break;
      }
      case 'wnext':
        sfx.tap();
        st.w++;
        render();
        break;
      case 'wprev':
        sfx.tap();
        st.w = Math.max(1, st.w - 1);
        render();
        break;
      case 'wbead': {
        const j = +b.dataset.j;
        sfx.tap();
        if (st.phase === 'build') st.w = j + 1;
        else if (!st.shown.includes(j)) st.shown.push(j);
        render();
        break;
      }
      case 'wrecall':
        sfx.chime();
        st.phase = 'recall';
        st.shown = [];
        render();
        break;
      case 'wbuild':
        sfx.tap();
        st.phase = 'build';
        st.w = 1;
        render();
        break;
      case 'whide':
        sfx.tap();
        st.shown = [];
        render();
        break;
      case 'wshow': {
        const j = +b.dataset.j;
        if (!st.shown.includes(j)) {
          st.shown.push(j);
          sfx.pop();
          render();
          checkWordsAll();
        }
        break;
      }
      case 'wreveal': {
        const n = wordLen();
        for (let j = 0; j < n; j++)
          if (!st.shown.includes(j)) {
            st.shown.push(j);
            break;
          }
        sfx.pop();
        render();
        checkWordsAll();
        break;
      }
      case 'wpiece': // (v2.12.1) the next piece of a long āyah, or one tapped in the tracker
        sfx.tap();
        st.pc = +b.dataset.q;
        st.w = 1;
        st.phase = 'build';
        st.shown = [];
        render(true);
        break;
      case 'wjump':
        sfx.tap();
        st.a = +b.dataset.k;
        st.pc = 0;
        st.w = 1;
        st.phase = 'build';
        st.shown = [];
        render(true);
        break;
      case 'wdone': {
        const c = ctx();
        if (!st.doneA.includes(st.a)) st.doneA.push(st.a);
        markAyah(s, pnum(st.p), 'wa', st.a);
        const nx = nextTodo(c, st.a, st.doneA);
        if (nx >= 0) {
          sfx.chime();
          st.a = nx;
          st.pc = 0;
          st.w = 1;
          st.phase = 'build';
          st.shown = [];
          render(true);
        } else {
          partRec(s.n, st.p).words = 1;
          save();
          finish({
            plain: true,
            msg: `Every word of ${multi(s) ? partLabel(s, st.p).toLowerCase() + ' of ' : ''}${s.name}, in order!`,
            stars: 1,
            nextAct: 'pathpick',
            nextLabel: 'Stepping Stones ›',
          });
        }
        break;
      }

      /* stepping stones */
      case 'pathpick':
        // Stepping Stones starts straight away (from the pictures)
        st.p = b.dataset.p === 'all' ? 'all' : b.dataset.p != null ? +b.dataset.p : st.p != null ? st.p : 0;
        startPath();
        break;
      case 'hint':
        sfx.tap();
        if (pathClues(s, units(ctx())[st.k], st.L, st.hint).full) break;
        st.hint++;
        st.hints++;
        render();
        break;
      case 'oops': {
        // a mistake: the frog misses its hop and falls in, and only then a heart goes and one more clue shows
        // (v2.9.5: the heart after the fall, not before the jump)
        if (oopsAt && Date.now() - oopsAt < 2300) break; // (one misstep at a time)
        oopsAt = Date.now();
        const lose = () => {
          if (st.view !== 'path') return;
          if (loseHeart() && st.hearts > 0) {
            const cl = pathClues(S[st.i], units(ctx())[st.k], st.L, st.hint);
            if (!cl.full) {
              st.hint++;
              st.hints++;
            }
            setTimeout(() => {
              if (st.view === 'path' && st.hearts > 0) render();
            }, 1100);
          }
        };
        if (st.view === 'path' && slipFrog()) setTimeout(lose, 1100);
        else lose();
        break;
      }
      case 'hop':
        hopFrog();
        break;
      case 'stset': {
        const el = document.getElementById('stsets');
        if (el) el.scrollTo({ left: +b.dataset.q * el.clientWidth, behavior: 'smooth' });
        break;
      }

      /* puzzle */
      case 'order':
        startOrder();
        break;
      case 'biglocked':
        sfx.boop();
        wobble(b);
        toast('Finish the Picture Puzzle in every checkpoint first. Then they all fit together here!');
        break;
      case 'slot':
        if (st.sel != null) tryPlace(st.sel, +b.dataset.j, b);
        break;
      case 'pzsay': {
        const it = puzzleItems()[+b.dataset.j];
        if (it) playList(it.play || it.say.map((k) => [s.n, k + 1]));
        break;
      }

    }
  });

  function learnNext() {
    const s = S[st.i],
      c = ctx();
    if (!st.saidA.includes(st.a)) st.saidA.push(st.a);
    markAyah(s, pnum(st.p), 'la', st.a);
    const nx = nextTodo(c, st.a, st.saidA);
    if (nx >= 0) {
      st.a = nx;
      st.phase = 'repeat';
      st.popped = [false, false, false];
      st.peek = false;
      st.chain = 0;
      render(true);
    } else {
      partRec(s.n, st.p).learn = 1;
      save();
      finish({
        big: s.icon,
        msg: `You said ${multi(s) ? partLabel(s, st.p).toLowerCase() + ' of ' : 'all of '}${s.name} with the pictures!`,
        stars: 1,
        nextAct: 'words',
        nextLabel: 'Next: Word Steps ›',
      });
    }
  }
  // the words of Word Steps' piece on screen (the whole āyah, or a piece of a long one)
  const wordPiece = () => {
    const pcs = piecesOf(S[st.i].ayat[st.a]);
    return pcs[Math.min(st.pc || 0, pcs.length - 1)];
  };
  const wordLen = () => wordPiece()[1] - wordPiece()[0] + 1;
  function checkWordsAll() {
    const n = wordLen();
    if (st.shown.length === n) {
      sfx.chime();
      burstAt($app.querySelector('.wstage'), 18, ['★', '✦', '●']);
    }
  }

  /* The explorer's moves in My Explorer: tap them (or wait 15 seconds) and they do one of these. Some use what
     they are wearing (tip the hat, check the watch, raise the shield, tap the stick, play with the buddy);
     those come up more often when there is something to play with. */
  const MOVES = {
    giggle: { run: () => sfx.giggle() },
    twirl: { run: () => sfx.whoosh(), front: true },
    jump: { run: () => sfx.hop() },
    wave: { run: () => sfx.chime(), front: true, noShield: true },
    dance: { run: () => sfx.dance() },
    spin: { run: () => sfx.whoosh(), noPet: true },
    look: { run: () => sfx.chime(), front: true }, // looks around
    march: { run: () => sfx.hop() },
    pethop: { run: () => sfx.pop(), needs: 'pet' },
    petrun: { run: () => sfx.rustle(), needs: 'pet' }, // the buddy runs a lap and comes back
    hattip: { run: () => sfx.chime(), needs: 'hat', front: true },
    watch: { run: () => sfx.tap(), needs: 'watch', front: true },
    stomp: { run: () => [0, 380].forEach((t) => setTimeout(sfx.boop, t)), needs: 'stick', front: true },
    shield: { run: () => sfx.boop(), needs: 'shield', front: true },
    cape: { run: () => sfx.whoosh(), needs: 'cape', front: true },
    glasses: { run: () => sfx.tap(), needs: 'glasses', front: true },
  };
  let lastMove = '';
  /* (v2.12.20) Tap a buddy (beside the explorer on the map, on the start screen, in My Explorer; or at My Tree): its
     "every so often" moves happen now (lights flash, the ladder rises, the trunk lifts, the bird sings…). Each part's
     own delay is kept relative to the earliest, so a pair of lamps still takes turns. */
  function petGo(el) {
    if (!el || reduceMotion) return false;
    const parts = [...el.querySelectorAll('[data-o]')].filter((p) => getComputedStyle(p).animationName !== 'none');
    if (!parts.length) return false;
    const dl = parts.map((p) => parseFloat(getComputedStyle(p).animationDelay) || 0),
      m = Math.min(...dl);
    parts.forEach((p) => (p.style.animation = 'none'));
    void el.getBoundingClientRect();
    parts.forEach((p, j) => {
      p.style.animation = '';
      p.style.animationDelay = n1(dl[j] - m) + 's';
    });
    return true;
  }
  const n1 = (v) => Math.round(v * 100) / 100;
  // (v2.17.19) the explorer tapped: the toys they wear (a spinner watch, a pinwheel, party shades, a twinkle crown, a
  // star-pattern shield, a bubble wand…) light up, spin or blow bubbles now; a buddy keeps its own (tapped itself)
  function toysGo(el) {
    const svg = el && el.querySelector('svg.ex');
    if (!svg) return false;
    const toys = [...svg.querySelectorAll('.pr-mv-spinw, .pr-mv-rgb, .pr-mv-bulb, .pr-mv-tstripe, .pr-mv-bub')].filter((p) => !p.closest('.ex-pet'));
    if (!toys.length || reduceMotion) return false;
    const dl = toys.map((p) => parseFloat(getComputedStyle(p).animationDelay) || 0),
      m = Math.min(...dl);
    toys.forEach((p) => (p.style.animation = 'none'));
    void svg.getBoundingClientRect();
    toys.forEach((p, j) => {
      p.style.animation = '';
      p.style.animationDelay = n1(dl[j] - m) + 's';
    });
    sfx.chime();
    return true;
  }
  function explorerMove(svg, prof, quiet) {
    if (!svg || reduceMotion) return;
    const back = svg.classList.contains('ex-back'),
      worn = wornOutfit(prof);
    const can = Object.keys(MOVES).filter((k) => {
      const m = MOVES[k];
      return k !== lastMove && !(m.needs && !worn[m.needs]) && !(m.noPet && worn.pet) && !(m.noShield && worn.shield) && !(back && m.front);
    });
    const own = can.filter((k) => MOVES[k].needs);
    const pool = own.length && Math.random() < 0.45 ? own : can; // playing with their things, often
    const k = pool[(Math.random() * pool.length) | 0];
    if (!k) return;
    lastMove = k;
    Object.keys(MOVES).forEach((x) => svg.classList.remove('mv-' + x));
    void svg.getBoundingClientRect();
    svg.classList.add('mv-' + k);
    if (!quiet) MOVES[k].run();
    clearTimeout(svg._mv);
    svg._mv = setTimeout(() => svg.classList.remove('mv-' + k), 1700);
    if (k === 'giggle') burstAt(svg, 5, ['😄', '✨']);
    if (k === 'hattip') burstAt(svg, 4, ['✨', '💫']);
  }
  setInterval(() => {
    if (st.view !== 'bag' || document.hidden || document.getElementById('modal').classList.contains('show')) return;
    explorerMove($app.querySelector('.wd-ex svg.ex'));
  }, 15000);

  /* Tap the world: animals hop, plants shake, houses and other things bounce, the explorer jumps for joy. */
  // things that drift off after a few taps (and come back), and what each thing gives off when tapped
  const DRIFT = { 'sands-boat': 'sail', 'sky-airship': 'sail', 'sky-kite': 'float', 'sky-balloon': 'float', 'sky-cloud': 'float', 'canyon-tumbleweed': 'roll' };
  const BURST = [
    [/pond/, ['💧', '🐟', '💦']], [/lantern|lighthouse|observatory/, ['✨', '🌟', '💡']], [/moon|star\b|starry-star/, ['⭐', '✨', '🌙']], [/crystal/, ['💎', '✨']],
    [/shell/, ['✨', '🫧']], [/castle/, ['🐚', '✨', '🚩']], [/umbrella/, ['☀️', '🌊']], [/rainbow/, ['🌈', '✨']], [/kite|balloon|airship|cloud/, ['💨', '☁️']],
    [/boat/, ['🌊', '💧']], [/tumbleweed|dune|mesa|arch|rock/, ['💨', '·']], [/cottage|cabin|igloo|tent/, ['💨', '🏠']], [/sign|fence|flag/, ['✨', '⭐']],
  ];
  const STONE = /rock|mesa|arch|dune/; // they don't move: a little thud and some dust
  const ANIMAL = /sheep|rabbit|fox|owl|deer|squirrel|crab|turtle|camel|lizard|goat|starfish|snowman/,
    PLANT = /tree|pine|oak|bush|grass|flower|fern|palm|cactus|mushroom|berries|crystal|cypress|hedge|tulips|rose|jasmine|urn/;
  function poke(el) {
    const k = el.dataset.k || '';
    // on the start screen the explorer has a few moves of their own
    const spMoves = ['joy', 'spin', 'dance', 'hops'];
    const kind =
      k === 'explorer'
        ? el.closest('.lhq-splash')
          ? spMoves.filter((x) => x !== el._last)[(Math.random() * 3) | 0]
          : 'joy'
        : k === 'flag'
          ? 'flag'
          : k === 'garden-pavilion'
            ? 'shine' // (v2.12.1: the Garden's pavilion lights up; one day a house to go into)
          : k === 'cloud'
            ? 'puff'
            : ANIMAL.test(k)
              ? 'hop'
              : PLANT.test(k)
                ? 'shake'
                : STONE.test(k)
                  ? 'thud'
                  : 'bounce';
    el._last = kind;
    // tap an animal on the map a few times in a row: it runs away, peeks back in, then comes home
    if (kind === 'hop' && el.classList.contains('mprop')) {
      const now = Date.now();
      el._taps = (el._taps || []).filter((t) => now - t < 2500).concat(now);
      if (el._away || el._busy) return; // already running off, or on its way to a fruit
      if (el._taps.length >= 3 && runAway(el)) return;
    }
    el.classList.remove('poke-joy', 'poke-puff', 'poke-hop', 'poke-shake', 'poke-bounce', 'poke-spin', 'poke-dance', 'poke-hops', 'poke-flag', 'poke-thud', 'poke-shine');
    if (el._away) return; // drifting off: it'll be back
    void el.getBoundingClientRect();
    el.classList.add('poke-' + kind);
    clearTimeout(el._pk);
    el._pk = setTimeout(() => el.classList.remove('poke-' + kind), kind === 'flag' || kind === 'shine' ? 1600 : 1100);
    const own = (BURST.find(([re]) => re.test(k)) || [])[1];
    const set = own || { joy: ['⭐', '✨', '💛'], spin: ['✨', '⭐'], dance: ['🎵', '✨'], hops: ['⭐', '✨'], flag: ['🎉', '⭐', '✨'], shine: ['✨', '🌟', '⭐'], puff: ['☁️', '✨'], hop: ['💕', '✨'], shake: ['🍃', '🌸'], bounce: ['✨', '⭐'], thud: ['💨', '·'] }[kind];
    burstAt(el, kind === 'joy' || kind === 'flag' || kind === 'shine' ? 10 : 5, set);
    if (kind === 'shake' && FRUIT_OF[k] && el.classList.contains('mprop')) dropFruit(el);
    // tap a windmill, a cottage, a lighthouse, a flag… a few times in a row: it gets excited
    // a few taps in a row: a boat sails off, a kite or balloon floats away (both come back); a windmill, a
    // cottage, a lighthouse… gets going
    // (v2.16.0) the meadow's windmill, five taps in a row: the wind blows a finished world's signs off
    if (k === 'meadow-windmill' && el.classList.contains('mprop') && st.view === 'map' && !inGarden) {
      const now = Date.now();
      el._wt = (el._wt || []).filter((t) => now - t < 4000).concat(now);
      if (el._wt.length >= 5) {
        el._wt = [];
        setTimeout(() => windBlow(el, false), 300);
      }
    }
    if ((kind === 'bounce' || kind === 'puff') && el.classList.contains('mprop')) {
      const now = Date.now();
      el._taps = (el._taps || []).filter((t) => now - t < 2500).concat(now);
      if (el._taps.length >= 3) {
        el._taps = [];
        if (DRIFT[k]) drift(el, DRIFT[k]);
        else excite(el);
      }
    }
    ({ joy: sfx.hop, spin: sfx.whoosh, dance: sfx.dance, hops: sfx.hop, flag: sfx.win, shine: sfx.chime, puff: sfx.whoosh, hop: sfx.pop, shake: sfx.rustle, bounce: sfx.tap, thud: sfx.boop })[kind]();
  }

  /* A windmill spins fast, a chimney puffs more smoke, a lighthouse beam whirls, flags flap: everything that
     moves in the picture speeds up, then slows back down over a few seconds. Animals nearby scurry off and
     creep back as it calms down. */
  // off it goes, out of sight for a while, and back again from the other side (or from above)
  function drift(el, mode) {
    const who = el.firstElementChild;
    if (!who || !who.animate || reduceMotion || el._away) return;
    el._away = true;
    sfx.whoosh();
    const far = innerWidth * 0.9,
      at = (o, x, y, op, r) => ({ offset: o, opacity: op, transform: `translate(${x}px, ${y}px)${r ? ` rotate(${r}deg)` : ''}` });
    const frames =
      mode === 'float'
        ? [at(0, 0, 0, 1), at(0.3, 30, -420, 0), at(0.7, -20, -300, 0), at(1, 0, 0, 1)]
        : [at(0, 0, 0, 1), at(0.3, far, mode === 'roll' ? 0 : -6, 0, mode === 'roll' ? 900 : 0), at(0.7, -far, 0, 0, mode === 'roll' ? -600 : 0), at(1, 0, 0, 1, 0)];
    const a = who.animate(frames, { duration: 10000, easing: 'ease-in-out' });
    a.onfinish = a.oncancel = () => (el._away = false);
  }
  function excite(el) {
    const anims = el.getAnimations({ subtree: true }).filter((x) => x instanceof CSSAnimation);
    if (!anims.length && !reduceMotion) burstAt(el, 10, ['✨', '⭐', '💫']); // nothing in it moves: a bigger sparkle
    if (!anims.length || reduceMotion) return;
    sfx.whoosh();
    burstAt(el, 8, /cottage|cabin|igloo/.test(el.dataset.k) ? ['💨', '☁️'] : ['✨', '💨', '⭐']);
    const T = 6000,
      t0 = performance.now();
    clearInterval(el._ex);
    el._ex = setInterval(() => {
      const f = Math.min(1, (performance.now() - t0) / T),
        rate = 1 + 5 * (1 - f) * (1 - f); // 6× at first, easing back to normal
      anims.forEach((x) => x.updatePlaybackRate ? x.updatePlaybackRate(rate) : (x.playbackRate = rate));
      if (f >= 1 || !el.isConnected) clearInterval(el._ex);
    }, 120);
    // the animals nearby, in the same world, scurry away and slowly come back
    const ex = +el.dataset.x,
      ey = +el.dataset.y;
    [...el.parentNode.querySelectorAll('.mprop')]
      .filter((a) => EATER.test(a.dataset.k) && !a._away && !a._busy && a.dataset.w === el.dataset.w && Math.hypot(+a.dataset.x - ex, +a.dataset.y - ey) < 240)
      .forEach((a) => scurry(a, ex, ey, T));
  }
  function scurry(a, fx, fy, T) {
    const who = a.firstElementChild;
    if (!who || !who.animate) return;
    a._busy = true;
    const strolls = who.getAnimations().filter((x) => x instanceof CSSAnimation);
    strolls.forEach((x) => x.pause());
    const cs = getComputedStyle(who).transform,
      m0 = cs && cs !== 'none' ? new DOMMatrixReadOnly(cs) : new DOMMatrixReadOnly(),
      x0 = m0.m41,
      face0 = m0.a < 0 ? -1 : 1;
    const ax = +a.dataset.x,
      dir = ax >= fx ? 1 : -1, // away from the noise
      far = dir * (70 + Math.random() * 40),
      nat = ART.FACE_LEFT.includes(a.dataset.k) ? -1 : 1,
      at = (offset, x, y, face) => ({ offset, transform: `translate(${x.toFixed(1)}px, ${y}px) scaleX(${face})` });
    const run = who.animate(
      [at(0, x0, 0, face0), at(0.03, x0 + far * 0.3, -8, dir * nat), at(0.06, x0 + far * 0.65, 0, dir * nat), at(0.09, x0 + far, -6, dir * nat), at(0.12, x0 + far, 0, dir * nat), at(0.55, x0 + far, 0, -dir * nat), at(0.75, x0 + far * 0.5, 0, -dir * nat), at(0.98, x0, 0, -dir * nat), at(1, x0, 0, face0)],
      { duration: T + 1500 },
    );
    run.onfinish = run.oncancel = () => {
      strolls.forEach((x) => x.play());
      a._busy = false;
    };
  }

  /* ---------- the other explorers on the map: standing in their own world, doing their own thing ---------- */
  // a speech bubble over someone on the map, for a moment. Another explorer carries theirs along as they walk
  // (it sits inside what moves); the explorer by their sūrah gets one on the map above them.
  function sayOnMap(el, text, ms) {
    const layer = el.parentNode;
    if (!layer || !mapCtl) return;
    const b = document.createElement('div');
    b.className = 'mbubble';
    b.textContent = text;
    let done;
    if (el.classList.contains('mpal')) {
      const old = el.querySelector('.mbubble');
      if (old) old.remove();
      el.firstElementChild.appendChild(b);
      el.style.zIndex = 7; // over the scenery in front
      done = () => {
        b.remove();
        if (!el.querySelector('.mbubble')) el.style.zIndex = '';
      };
    } else {
      b.classList.add('onmap');
      b.dataset.x = (el.offsetLeft + el.offsetWidth / 2).toFixed(1);
      b.dataset.y = el.dataset.y;
      b.style.left = b.dataset.x + 'px';
      b.style.top = el.offsetTop - 6 + 'px';
      layer.appendChild(b);
      mapCtl.track(b);
      const ctl = mapCtl;
      done = () => {
        ctl.untrack(b);
        b.remove();
      };
    }
    keepOnScreen(b);
    setTimeout(() => {
      b.classList.add('bye');
      setTimeout(done, 400);
    }, ms || 2400);
  }
  // a bubble near the edge of the screen slides back in (it stays above whoever is speaking, just shifted). Its
  // pop-in grows it from the middle, so the middle is where it ends up; its size on screen is its own width times
  // the map's scale there (the curved world), read from what carries it
  function keepOnScreen(b) {
    const fit = () => {
      if (!b.isConnected) return;
      const host = b.classList.contains('onmap') ? null : b.parentNode,
        hr = host && host.getBoundingClientRect(),
        cs = getComputedStyle(b).transform,
        k = host ? hr.width / (host.offsetWidth || hr.width) || 1 : cs && cs !== 'none' ? new DOMMatrixReadOnly(cs).a : 1;
      const r = b.getBoundingClientRect(),
        mid = r.left + r.width / 2,
        half = (b.offsetWidth * k) / 2,
        over = mid - half < 8 ? 8 - (mid - half) : mid + half > innerWidth - 8 ? innerWidth - 8 - (mid + half) : 0;
      if (Math.abs(over) > 0.5) b.style.marginLeft = (parseFloat(b.style.marginLeft) || 0) + over / k + 'px';
    };
    fit();
    requestAnimationFrame(fit); // once more, after the map has placed it
  }
  const onScreen = (el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 90 && r.top < innerHeight - 40 && r.right > 0 && r.left < innerWidth;
  };
  const palOf = (el) => store.profiles.find((p) => p.id === el.dataset.id);
  const palsBusy = new WeakSet();
  // walk a little way (inside .mpal-in, as the map moves the outer element), then call back
  const palPace = (el) => (el.dataset.id === 'elder' ? 34 : 14); // ms per px: the Wise Elder walks slowly
  function palWalk(el, dx, dy, then) {
    const who = el.firstElementChild,
      steps = Math.max(2, Math.round(Math.hypot(dx, dy) / 22)),
      bob = el.dataset.id === 'elder' ? 2 : 4,
      frames = [];
    for (let i = 0; i <= steps; i++) frames.push({ transform: `translate(${((dx * i) / steps).toFixed(1)}px, ${((dy * i) / steps + (i % 2 ? -bob : 0)).toFixed(1)}px)` });
    const a = who.animate(frames, { duration: Math.max(600, Math.hypot(dx, dy) * palPace(el)), fill: 'forwards' });
    a.onfinish = () => then && then(a);
    return a;
  }
  // a wave hello (the explorer by their sūrah waves too)
  function wave(el) {
    const svg = el && el.querySelector('svg.ex');
    if (!svg || reduceMotion) return;
    Object.keys(MOVES).forEach((x) => svg.classList.remove('mv-' + x));
    void svg.getBoundingClientRect();
    svg.classList.add('mv-wave');
    clearTimeout(svg._mv);
    svg._mv = setTimeout(() => svg.classList.remove('mv-wave'), 1700);
  }
  function palIdle() {
    if (st.view !== 'map' || document.hidden || reduceMotion || document.getElementById('modal').classList.contains('show')) return;
    const layer = document.querySelector('#map .mlayer');
    if (!layer) return;
    const pals = [...layer.querySelectorAll('.mpal')].filter((el) => onScreen(el) && !palsBusy.has(el));
    if (!pals.length) return;
    const el = pals[(Math.random() * pals.length) | 0],
      x = +el.dataset.x,
      y = +el.dataset.y,
      w = el.dataset.w;
    // someone close by? say salām (the explorer by their sūrah counts too)
    const near = [...layer.querySelectorAll('.mpal, .mex')].filter((o) => o !== el && onScreen(o) && Math.hypot(+o.dataset.x - x, +o.dataset.y - y) < 170);
    const r = Math.random();
    if (near.length && r < 0.45 && Date.now() - (el._hi || 0) > 20000) {
      const o = near[(Math.random() * near.length) | 0];
      el._hi = o._hi = Date.now();
      wave(el);
      if (el.dataset.id === 'elder' || o.dataset.id === 'elder' || Math.random() < 0.5) {
        // salām, and the answer
        sayOnMap(el, 'As-salāmu ʿalaykum! 👋');
        setTimeout(() => o.isConnected && (wave(o), sayOnMap(o, 'Wa ʿalaykumu s-salām! 😊')), 1300);
      } else {
        // or just a wave back
        sayOnMap(el, '👋', 1600);
        setTimeout(() => o.isConnected && (wave(o), sayOnMap(o, '👋', 1600)), 900);
      }
      return;
    }
    const elder = el.dataset.id === 'elder';
    if (r < 0.75) {
      // go and play with something nearby in the same world: shake a tree, pat an animal, poke a thing
      // (the Wise Elder goes to the animals, and a little further)
      const things = [...layer.querySelectorAll('.mprop')].filter((t) => t.dataset.w === w && !t._away && !t._busy && (!elder || EATER.test(t.dataset.k)) && Math.hypot(+t.dataset.x - x, +t.dataset.y - y) < (elder ? 220 : 150));
      const t = things[(Math.random() * things.length) | 0];
      if (t) {
        palsBusy.add(el);
        const side = +t.dataset.x > x ? -1 : 1,
          dx = +t.dataset.x + side * (t.offsetWidth / 2 + 16) - x,
          dy = +t.dataset.y - y;
        const go1 = palWalk(el, dx, dy, () => {
          poke(t);
          if (elder) sayOnMap(el, ['🤍', 'MāshāAllāh! 🤍', 'Bismillāh 🌿'][(Math.random() * 3) | 0], 1800);
          setTimeout(() => {
            const back = el.firstElementChild.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration: Math.max(600, Math.hypot(dx, dy) * palPace(el)) });
            go1.cancel();
            back.onfinish = () => palsBusy.delete(el);
          }, 1600);
        });
        return;
      }
    }
    if (elder) {
      // or a slow stroll, and back
      palsBusy.add(el);
      const dx = (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 50),
        s1 = palWalk(el, dx, 0, () =>
          setTimeout(() => {
            const back = el.firstElementChild.animate([{ transform: `translate(${dx}px, 0)` }, { transform: 'translate(0, 0)' }], { duration: Math.abs(dx) * palPace(el) });
            s1.cancel();
            back.onfinish = () => palsBusy.delete(el);
          }, 1500),
        );
      return;
    }
    explorerMove(el.querySelector('svg.ex'), palOf(el), true);
  }
  setInterval(palIdle, 3200);
  // when his time in a world is up, the Wise Elder walks on (he is in the next world the next time the map opens)
  setInterval(() => {
    const el = st.view === 'map' && document.querySelector('#map .mpal[data-id="elder"]');
    if (!el || el._leaving || +el.dataset.w === elderWorld()) return;
    el._leaving = true;
    const up = elderWorld() > +el.dataset.w ? -1 : 1;
    palsBusy.add(el);
    const a = el.firstElementChild.animate([{ transform: 'translate(0, 0)', opacity: 1 }, { transform: `translate(0, ${up * 60}px)`, opacity: 0 }], { duration: reduceMotion ? 300 : 3000, fill: 'forwards' });
    a.onfinish = () => (el.style.visibility = 'hidden');
  }, 20000);

  /* Tap a fruit tree, a berry bush, a pine or a cactus on the map: a fruit drops beside it, and the nearest
     animal runs over, eats it in three bites, and goes back to where it was. */
  const FRUIT_OF = {
    'meadow-tree': 'apple',
    'forest-bigtree': 'apple',
    'meadow-bush': 'cherry',
    'forest-berries': 'blueberry',
    'forest-oak': 'acorn',
    'forest-pine': 'pinecone',
    'peak-pine': 'pinecone',
    'sands-palm': 'coconut',
    'canyon-cactus': 'pear',
    'garden-pomtree': 'pomegranate',
    'garden-palm': 'date',
  };
  const EATER = /sheep|rabbit|fox|owl|deer|squirrel|crab|turtle|camel|lizard|goat|peacock|songbird/;
  function dropFruit(tree) {
    const layer = tree.parentNode;
    if (!layer || !mapCtl || reduceMotion || layer.querySelectorAll('.mfruit').length >= 4) return;
    const tx = +tree.dataset.x,
      ty = +tree.dataset.y;
    // the nearest animal that isn't busy, not too far away
    const near = [...layer.querySelectorAll('.mprop')]
      .filter((a) => EATER.test(a.dataset.k) && !a._away && !a._busy && a.dataset.w === tree.dataset.w) // animals stay in their own world
      .map((a) => ({ a, d: Math.hypot(+a.dataset.x - tx, +a.dataset.y - ty) }))
      .filter((o) => o.d < 520)
      .sort((p, q) => p.d - q.d)[0];
    const side = near ? (+near.a.dataset.x < tx ? -1 : 1) : Math.random() < 0.5 ? -1 : 1;
    // (v2.13.0) a little spread out: each fruit lands at its own spot beside the tree, clear of the others there
    const lying = [...layer.querySelectorAll('.mfruit')].map((o) => [+o.dataset.x, +o.dataset.y]);
    // (v2.18.2) spots 24px apart, four on each side (the animal's side first, in random order), each jittered 2px at
    // most: a fruit takes one spot, so with four at most there's always a clear one (random tries could all miss)
    const base = tree.offsetWidth * 0.26 + 8,
      spots = [side, -side].flatMap((sd) => [0, 1, 2, 3].sort(() => Math.random() - 0.5).map((k) => [tx + sd * (base + k * 24), ty - 2 + (k % 2) * 8]));
    const [sx, sy] = spots.find(([x, y]) => lying.every(([lx, ly]) => Math.hypot(lx - x, ly - y) > 18)) || spots[0];
    const fx = sx + (Math.random() - 0.5) * 4,
      fy = sy + (Math.random() - 0.5) * 4;
    const f = document.createElement('div');
    f.className = 'mfruit';
    f.dataset.f = FRUIT_OF[tree.dataset.k];
    f.dataset.x = fx.toFixed(1);
    f.dataset.y = fy.toFixed(1);
    f.style.left = (fx - 12).toFixed(1) + 'px';
    f.style.top = (fy - 24).toFixed(1) + 'px';
    f.innerHTML = `<div class="mf-in">${ART.fruit(FRUIT_OF[tree.dataset.k])}</div>`;
    // at its depth among the scenery (drawn back to front): what stands in front of it is drawn over it
    const scene = [...layer.querySelectorAll('.mprop, .mpal')],
      front = scene.find((el) => +el.dataset.y > fy);
    if (front) layer.insertBefore(f, front);
    else if (scene.length) scene[scene.length - 1].after(f);
    else layer.appendChild(f);
    mapCtl.track(f);
    const ctl = mapCtl,
      gone = () => {
        ctl.untrack(f);
        f.remove();
      };
    if (near) near.a._busy = true; // spoken for, before the fruit lands
    // falls from the branches, with a little bounce
    const fall = f.firstElementChild.animate(
      [
        { transform: `translateY(${-Math.round(tree.offsetHeight * 0.55)}px) rotate(-30deg)`, easing: 'cubic-bezier(.5,0,1,1)' },
        { transform: 'translateY(0) rotate(0)', offset: 0.7, easing: 'ease-out' },
        { transform: 'translateY(-8px) rotate(8deg)', offset: 0.85, easing: 'ease-in' },
        { transform: 'translateY(0) rotate(0)' },
      ],
      { duration: 700 },
    );
    fall.onfinish = () => {
      if (!f.isConnected) return;
      sfx.pop();
      if (near && near.a.isConnected) comeEat(near.a, f, gone);
      else
        setTimeout(() => {
          // nobody hungry nearby: it fades away after a while
          const fade = f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: 2400, fill: 'forwards' });
          fade.onfinish = gone;
        }, 0);
    };
  }
  function comeEat(a, f, gone) {
    const who = a.firstElementChild; // the map moves the prop itself while scrolling, so animate what's inside
    a._busy = true;
    // a walker may be mid-stroll: pause its stroll and start from where it is
    const strolls = who.getAnimations().filter((x) => x instanceof CSSAnimation);
    strolls.forEach((x) => x.pause());
    const cs = getComputedStyle(who).transform,
      m0 = cs && cs !== 'none' ? new DOMMatrixReadOnly(cs) : new DOMMatrixReadOnly(),
      x0 = m0.m41,
      face0 = (m0.a < 0 ? -1 : 1) * (ART.FACE_LEFT.includes(a.dataset.k) ? -1 : 1);
    const ar = a.getBoundingClientRect(),
      fr = f.getBoundingClientRect(),
      k = ar.width / (a.offsetWidth || ar.width) || 1, // things near the horizon are drawn smaller
      feet = ar.left + ar.width / 2 + x0 * k,
      dir = fr.left + fr.width / 2 > feet ? 1 : -1,
      x1 = (fr.left + fr.width / 2 - dir * ar.width * 0.36 - (ar.left + ar.width / 2)) / k, // beside the fruit, facing it
      y1 = (fr.bottom - ar.bottom) / k;
    const flies = /owl/.test(a.dataset.k),
      nat = ART.FACE_LEFT.includes(a.dataset.k) ? -1 : 1; // which way the picture faces
    // face: +1 to look right, -1 to look left (the picture is mirrored as needed)
    const pos = (x, y, face, extra) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scaleX(${face * nat})${extra || ''}`;
    const trip = (xa, ya, xb, yb, face) => {
      const dist = Math.hypot(xb - xa, yb - ya) * k,
        steps = Math.max(2, Math.round(dist / 34)),
        frames = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps,
          lift = flies ? -Math.sin(t * Math.PI) * 46 : i % 2 ? -8 : 0;
        frames.push({ transform: pos(xa + (xb - xa) * t, ya + (yb - ya) * t + lift, face) });
      }
      return who.animate(frames, { duration: Math.max(700, Math.min(2600, dist / 0.3)), fill: 'forwards' });
    };
    const anims = [];
    const done = () => {
      anims.forEach((x) => x.cancel());
      strolls.forEach((x) => x.play());
      a._busy = false;
    };
    sfx.whoosh();
    const go1 = trip(x0, 0, x1, y1, dir);
    anims.push(go1);
    go1.onfinish = () => {
      if (!a.isConnected || !f.isConnected) return done();
      // three bites
      const munch = who.animate(
        [0, 1, 2, 3, 4, 5, 6].map((i) => ({ transform: pos(x1, y1 + (i % 2 ? 3 : 0), dir, ` rotate(${i % 2 ? 6 * dir : 0}deg)`) })),
        { duration: 1500, fill: 'forwards' },
      );
      anims.push(munch);
      const bite = f.firstElementChild.animate(
        [
          { transform: 'scale(1)', opacity: 1, easing: 'steps(1)' },
          { transform: 'scale(.72)', offset: 0.3, easing: 'steps(1)' },
          { transform: 'scale(.45)', offset: 0.62, easing: 'steps(1)' },
          { transform: 'scale(.2)', opacity: 1, offset: 0.9 },
          { transform: 'scale(0)', opacity: 0 },
        ],
        { duration: 1500, fill: 'forwards' },
      );
      [0, 450, 930].forEach((t) => setTimeout(() => f.isConnected && (sfx.tap(), burstAt(f, 2, ['✨'])), t));
      bite.onfinish = () => {
        gone();
        burstAt(a, 4, ['💕', '✨']);
        const back = trip(x1, y1, x0, 0, -dir);
        anims.push(back);
        back.onfinish = () => {
          const settle = who.animate([{ transform: pos(x0, 0, face0) }, { transform: pos(x0, 0, face0) }], { duration: 120, fill: 'forwards' });
          anims.push(settle);
          settle.onfinish = done;
        };
      };
    };
  }

  function runAway(el) {
    const who = el.firstElementChild; // the map moves the prop itself while scrolling, so animate what's inside
    if (!who || !who.animate || reduceMotion) return false;
    el._away = true;
    el._taps = [];
    const r = el.getBoundingClientRect(),
      k = r.width / (el.offsetWidth || r.width) || 1, // things near the horizon are drawn smaller
      dir = r.left + r.width / 2 < innerWidth / 2 ? -1 : 1, // off the nearest side
      out = (dir > 0 ? innerWidth - r.left + 30 : -(r.right + 30)) / k,
      peek = (dir > 0 ? innerWidth - r.left - r.width * 0.55 : -r.left - r.width * 0.45) / k;
    // (it runs facing the way it goes, never backwards: from where its stroll had it, turned the right way; it
    // peeks back and comes home facing in; its stroll waits meanwhile, v2.9.5)
    const strolls = who.getAnimations().filter((x) => x instanceof CSSAnimation);
    strolls.forEach((x) => x.pause());
    const cs = getComputedStyle(who).transform,
      m0 = cs && cs !== 'none' ? new DOMMatrixReadOnly(cs) : new DOMMatrixReadOnly(),
      x0 = m0.m41,
      face0 = m0.a < 0 ? -1 : 1,
      nat = ART.FACE_LEFT.includes(el.dataset.k) ? -1 : 1, // (which way the picture faces)
      fo = dir * nat,
      at = (offset, x, y, f) => ({ offset, transform: `translate(${Math.round(x0 + x)}px, ${y || 0}px) scaleX(${f})` });
    const run = who.animate(
      [
        at(0, 0, 0, face0),
        at(0.03, 0, 0, fo),
        at(0.05, out * 0.18, -16, fo),
        at(0.1, out * 0.4, 0, fo),
        at(0.15, out * 0.66, -12, fo),
        at(0.2, out, 0, fo),
        at(0.42, out, 0, -fo), // gone…
        at(0.5, peek, 0, -fo), // …peeks in from the edge
        at(0.55, peek, -5, -fo),
        at(0.6, peek, 0, -fo),
        at(0.65, peek, -5, -fo),
        at(0.7, peek, 0, -fo),
        at(0.92, 0, 0, -fo), // and comes home
        at(0.96, 0, -10, -fo),
        at(0.99, 0, 0, -fo),
        at(1, 0, 0, face0),
      ],
      { duration: 5600 },
    );
    sfx.whoosh();
    const t = setTimeout(() => sfx.pop(), 5600 * 0.5);
    run.onfinish = run.oncancel = () => {
      clearTimeout(t);
      strolls.forEach((x) => x.play());
      el._away = false;
      if (el.isConnected) burstAt(el, 5, ['💕', '✨']);
    };
    return true;
  }

  /* frog hop: animate from the current stone to the next one, then advance */
  function hopFrog() {
    if (st.hopping) return;
    const s = S[st.i],
      idx = units(ctx());
    const cur = $app.querySelector('.stone.cur'),
      next = $app.querySelector(`.stone[data-j="${st.k + 1}"]`),
      sets = document.getElementById('stsets'),
      turn = sets && next && Math.floor((st.k + 1) / STONES_PER) !== Math.floor(st.k / STONES_PER); // on to the next set
    if (sets && Math.round(sets.scrollLeft / sets.clientWidth) !== sets._q) sets.scrollTo({ left: sets._q * sets.clientWidth }); // back to the frog
    st.hopping = true;
    sfx.hop();
    const advance = () => {
      st.hopping = false;
      if (st.k + 1 >= idx.length) {
        sfx.splash();
        const all = st.p === 'all';
        if (all) rec(s.n).all = 3; // stored as 3 so saves from older versions read the same
        else partRec(s.n, st.p).path = 3;
        save();
        const where = all ? `the whole of ${s.name}` : multi(s) ? `${partLabel(s, st.p).toLowerCase()} of ${s.name}` : s.name;
        finish({
          big: '🐸',
          msg: `You hopped across ${where}, from the pictures!` + (st.hints ? ` (${st.hints} little help${st.hints > 1 ? 's' : ''})` : ' No help needed!'),
          stars: 1,
          ...(all ? {} : { nextAct: 'order', nextLabel: 'Picture Puzzle 🧩' }),
        });
      } else {
        st.k++;
        st.hint = 0;
        render();
      }
    };
    if (!cur || reduceMotion || !Element.prototype.animate) {
      setTimeout(advance, 120);
      return;
    }
    const a = cur.getBoundingClientRect();
    // on to the next set: the next stone is where it will be once that set has slid into view
    const slide = turn ? Math.floor((st.k + 1) / STONES_PER) * sets.clientWidth - sets.scrollLeft : 0,
      nr = turn && next ? next.getBoundingClientRect() : null;
    // the last stone: onto the sandy bank at the side of the water, safe
    const bank = !turn && !next && $app.querySelector('.stream'),
      br = bank && bank.getBoundingClientRect();
    const target = turn
      ? { left: nr.left - slide, top: nr.top, width: nr.width, height: nr.height }
      : next
        ? next.getBoundingClientRect()
        : br
          ? { left: br.right - a.width - 16, top: br.bottom - a.height - 4, width: a.width, height: a.height }
          : { left: a.left + 70, top: a.top + 40, width: a.width, height: a.height };
    if (turn) {
      sets._q = Math.floor((st.k + 1) / STONES_PER);
      sets.scrollTo({ left: sets._q * sets.clientWidth, behavior: 'smooth' });
    }
    const f = document.createElement('div');
    f.className = 'flyfrog';
    f.innerHTML = ART.frog();
    f.style.left = a.left + a.width / 2 + 'px';
    f.style.top = a.top + a.height / 2 + 'px';
    document.body.appendChild(f);
    cur.classList.add('empty');
    const dx = target.left + target.width / 2 - (a.left + a.width / 2),
      dy = target.top + target.height / 2 - (a.top + a.height / 2);
    const anim = f.animate(
      [
        { transform: 'translate(-50%,-60%) translate(0px,0px) scale(1) rotate(0deg)' },
        { transform: 'translate(-50%,-60%) translate(' + Math.round(dx / 2) + 'px,' + Math.round(dy / 2 - 70) + 'px) scale(1.35) rotate(-12deg)' },
        { transform: 'translate(-50%,-60%) translate(' + Math.round(dx) + 'px,' + Math.round(dy) + 'px) scale(1) rotate(0deg)' },
      ],
      { duration: 520, easing: 'ease-in-out' },
    );
    let landed = false;
    setTimeout(() => {
      if (!landed) {
        landed = true;
        f.remove();
        advance();
      }
    }, 900); // safety net if onfinish never fires
    anim.onfinish = () => {
      if (landed) return;
      landed = true;
      if (bank) {
        // safe on the bank: a happy little hop, then on
        sfx.chime();
        burst(target.left + target.width / 2, target.top + target.height / 2, 10, ['⭐', '✨', '🎉']);
        f.animate([{ transform: `translate(-50%,-60%) translate(${Math.round(dx)}px,${Math.round(dy)}px)` }, { transform: `translate(-50%,-60%) translate(${Math.round(dx)}px,${Math.round(dy - 22)}px)` }, { transform: `translate(-50%,-60%) translate(${Math.round(dx)}px,${Math.round(dy)}px)` }], { duration: 420, iterations: 2, fill: 'forwards' });
        setTimeout(() => {
          f.remove();
          advance();
        }, 900);
        return;
      }
      f.remove();
      burst(target.left + target.width / 2, target.top + target.height / 2, 8, ['💦', '💧', '✨']);
      advance();
    };
  }
  // a mistake: a misstep. The frog tries to hop, loses its footing halfway, worried, and drops into the water with a
  // splash; a moment under, then it pops back up onto its stone, smiling again (v2.9.4)
  let oopsAt = 0;
  function slipFrog() {
    const fr = $app.querySelector('.stone.cur .frog');
    if (!fr || reduceMotion) return false;
    fr.animate(
      [
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: 'translate(0,4px) scale(1.08,.9)', opacity: 1, offset: 0.08 },
        { transform: 'translate(14px,-30px) rotate(-6deg)', opacity: 1, offset: 0.24 },
        { transform: 'translate(24px,-22px) rotate(18deg)', opacity: 1, offset: 0.34 },
        { transform: 'translate(30px,34px) rotate(40deg) scale(.8)', opacity: 0.15, offset: 0.52 },
        { transform: 'translate(18px,40px) scale(.75)', opacity: 0, offset: 0.66 },
        { transform: 'translate(0,24px) scale(.8)', opacity: 0.2, offset: 0.74 },
        { transform: 'translate(0,-26px) scale(1.05)', opacity: 1, offset: 0.88 },
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      ],
      { duration: 2200, easing: 'ease-in-out' },
    );
    setTimeout(() => fr.classList.add('sad'), 600); // (it sees it won't make it)
    setTimeout(() => {
      if (!fr.isConnected) return;
      sfx.splash();
      burstAt(fr, 8, ['💦', '💧']);
    }, 1100);
    setTimeout(() => fr.classList.remove('sad'), 1800); // (back on its stone, smiling)
    return true;
  }

  /* ================= CAMPFIRES =================
     Each memorized sūrah has a campfire beside it on the map. It burns down slowly, the same for every sūrah, a
     step every few days (FIRE_STEPS): roaring, strong (from day 3), steady (7), low (10), embers (14: it breathes
     on the map, time to touch up), out (21). Practising the sūrah (any game finished in it, or passing the Teacher's test,
     or saying it in full at bedtime: v2.17.7) relights it, and it
     flares up on the map; each wrong answer in his test burns it down a step. His own visits go to sūrahs whose
     fire is low or out (all burning: he just greets you). prof.fire[n] = [last practised (ms), unused since v2.7.13]. */
  const FIRE_WEEK = 7 * 864e5;
  // the days at which it burns down a step: roaring (5) → strong → steady → low → embers (1) → out (0)
  const FIRE_STEPS = [3, 7, 10, 14, 21];
  function fireOf(s, prof) {
    prof = prof || P();
    const f = prof.fire[s.n];
    if (!f || !surahDone(s, prof)) return -1;
    const days = (Date.now() - f[0]) / 864e5;
    return 5 - FIRE_STEPS.filter((d) => days >= d).length;
  }
  // a mistake in the Teacher's test, or out of hearts in a review game (v2.9.0): the fire goes down to Low from
  // wherever it was; one already low or in embers burns out. Practising relights it.
  function lowFire(s, prof) {
    const f = prof.fire[s.n],
      lvl = fireOf(s, prof);
    if (!f || lvl <= 0) return;
    f[0] = Math.min(f[0], Date.now() - FIRE_STEPS[lvl > 2 ? 2 : 4] * 864e5 - 1000); // just past the step down to low (or out)
  }
  let relit = null; // a sūrah whose fire was just relit: it flares up when the map is back
  // practised: the fire burns strong again; true when it had burned low (so the explorer relit it)
  function stokeFire(s, prof) {
    const f = prof.fire[s.n];
    if (!f) {
      prof.fire[s.n] = [Date.now(), 1];
      return false;
    }
    const low = fireOf(s, prof) <= 1;
    if (dayKey(f[0]) !== today()) f[1] = Math.min(7, (f[1] || 0) + 1); // another day practised: the garden grows
    f[0] = Date.now();
    if (low) relit = s.n;
    return low;
  }
  function flareFire() {
    const s = BYN[relit];
    relit = null;
    const el = s && st.view === 'map' && document.querySelector(`.node[data-i="${S.indexOf(s)}"] .nfire`);
    if (!el || reduceMotion) return;
    sfx.chime();
    el.animate(
      [
        { transform: 'scale(.3)', filter: 'brightness(1)' },
        { transform: 'scale(1.6)', filter: 'brightness(1.6) drop-shadow(0 0 10px #ffb347)', offset: 0.45 },
        { transform: 'scale(1)', filter: 'brightness(1)' },
      ],
      { duration: 1100, easing: 'ease-out' },
    );
    burstAt(el, 10, ['🔥', '✨', '⭐']);
  }

  /* ================= MY TREE (v2.9.1) =================
     One tree for the whole journey (a reminder of the tree promised in Jannah for learning the Qur'an), on a screen of
     its own (the button under the journal's). It grows from a sapling to a big full tree: a leaf for every āyah learned,
     a flower for every sūrah memorized (each its own colour), and branches and fruit from practice: finishing any game
     in a sūrah grows it once that day (`prof.grow`, so going through one sūrah over and over doesn't). No penalties.
     Drawn like a picture-book tree (`ART.tree`): a dark crown behind, the trunk and its limbs, lighter lobes in front
     (more as more āyāt are learned), fruit spread evenly over it, and the flowers in the grass around it.
     Fruit comes in the order of FRUIT_TYPES (dates, figs, olives, pomegranates, grapes, apples, oranges); two berry
     bushes give food from the start. Every buddy (pet) owned lives around
     it: awake, playing or asleep, never sad; one at a time gets hungry for a fruit (tap that fruit: it falls and the
     buddy eats it, fed for the day); the next only 30 seconds after one is fed (`TREE_NEXT`). Nothing happens if they
     aren't fed. */
  const TREE_NEXT = 30000;
  const FLOWER_C = ['#ff8fcf', '#ff6b6b', '#ffb23d', '#c48bff', '#7fd8ff', '#ffffff', '#ff5d8f', '#9df07a'];
  // practising a sūrah grows the tree once a day
  function growTree(prof, s) {
    if (prof.grow[1] !== today()) prof.grow = [prof.grow[0], today(), []];
    if (prof.grow[2].includes(s.n)) return false;
    prof.grow[0]++;
    prof.grow[2] = [...prof.grow[2], s.n].sort((x, y) => x - y);
    return true;
  }
  // how grown my tree is (0-1), and what's on it: a sapling, a plant, blossoms (one a sūrah memorized), then fruit,
  // more and more kinds as it grows (ART.TREE_STAGE)
  function treeInfo(prof, at) {
    let mem = J.filter((s) => surahDone(s, prof));
    const a = achievements(prof),
      gold = J.filter((s) => surahStars(s, prof) >= surahMax(s)).length,
      G = prof.grow[0],
      T = ART.TREE_STAGE;
    // āyāt learned 30%, green sūrahs 30%, golden sūrahs 40% (every one golden: 100%), and practice on top (up to 15%,
    // so it grows sooner, never past 100%)
    let size = Math.min(1, (0.3 * a.ayat) / a.allAyat + (0.3 * mem.length) / J.length + (0.4 * gold) / J.length + 0.15 * Math.min(1, G / 200));
    const forced = at != null ? at : window.__treeSize; // (any size: How to play's growing tree, v2.12.10; and tests)
    if (forced != null) (size = forced), (mem = J.slice(0, Math.round(size * J.length))), (a.ayat = Math.round(size * a.allAyat));
    const ripe = size < T.fruit ? 0 : (size - T.fruit) / (1 - T.fruit),
      nf = size < T.fruit ? 0 : Math.round(2 + ripe * 30),
      kinds = ART.FRUIT_TYPES.slice(0, 1 + Math.floor(Math.min(1, ripe * 1.24) * (ART.FRUIT_TYPES.length - 0.01))), // (v2.12.11: eight kinds, one about every 7.5% from 25%, the last at ~78%)
      nb = size < T.flowers ? 0 : Math.min(mem.length, size < T.fruit ? Math.round(3 + ((size - T.flowers) / (T.fruit - T.flowers)) * 7) : Math.max(2, 8 - Math.floor(nf / 5)));
    return {
      size,
      leaves: a.ayat,
      memorized: mem.length,
      blossoms: mem.slice(0, nb).map((s) => ({ n: s.n, c: FLOWER_C[S.indexOf(s) % FLOWER_C.length] })),
      flowers: mem.map((s) => ({ n: s.n, c: FLOWER_C[S.indexOf(s) % FLOWER_C.length] })), // (one in the grass for each)
      fruits: Array.from({ length: nf }, (_, j) => kinds[j % kinds.length]),
      // (v2.12.0) the Hidden Garden's lanterns, once it is begun: 0 dark, 1 lit (memorized), 2 golden (every star)
      lanterns: gardenStars(prof) ? GS.map((s) => (surahStars(s, prof) >= surahMax(s) ? 2 : surahDone(s, prof) ? 1 : 0)) : [],
    };
  }
  // the buddies around the tree (animals get hungry; rides just park), in a steady order
  const buddiesOf = (prof) => prof.items.filter((id) => ITEM[id] && ITEM[id].slot === 'pet' && !isLost(id, prof)).sort();
  const hungryOnes = (prof) => buddiesOf(prof).filter(animalBuddy);
  // now and then (very rarely) a leaf drifts down from the crown
  let treeDrop = [];
  setInterval(() => !document.hidden && Math.random() < 0.12 && dropLeaf(), 2000);
  function dropLeaf() {
    if (st.view !== 'tree' || reduceMotion || !treeDrop.length) return;
    const svg = document.querySelector('.tsvg.tfront'),
      p = treeDrop[(Math.random() * treeDrop.length) | 0];
    if (!svg) return;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'tfall');
    g.setAttribute('style', `--x:${p[0]}px;--y:${p[1]}px;--dy:${612 - p[1]}px;--dx:${Math.round((Math.random() - 0.5) * 80)}px`);
    g.innerHTML = `<path d="M0 0Q9 -7 18 0Q9 7 0 0Z" fill="${['#5fbf4a', '#8ad96f', '#c9b44a'][(Math.random() * 3) | 0]}" stroke="#2b2340" stroke-width="1.4"/>`;
    svg.appendChild(g);
    setTimeout(() => g.remove(), 7000);
  }
  // now and then a gust: the tree bends a little further with the wind, and a leaf or two comes down (a screen
  // drawn again meanwhile keeps it going: treeGustTill)
  let treeGustTill = 0;
  setInterval(() => {
    if (st.view !== 'tree' || document.hidden || reduceMotion || Math.random() > 0.35) return;
    const sw = document.querySelector('.tstage .tgustw');
    if (!sw || sw.classList.contains('gust')) return;
    sw.classList.add('gust');
    treeGustTill = Date.now() + 6000;
    setTimeout(() => sw.classList.remove('gust'), 6000);
    setTimeout(dropLeaf, 900);
    if (Math.random() < 0.6) setTimeout(dropLeaf, 1500);
  }, 20000);
  // and now and then a squirrel scampers across the ground under a fruiting tree, dropping a fruit on its way (a
  // hungry buddy may eat it)
  setInterval(() => {
    if (st.view !== 'tree' || document.hidden || reduceMotion || Math.random() > 0.25) return;
    const kinds = [...new Set(treeInfo(P()).fruits)],
      svg = document.querySelector('.tsvg.tfront');
    if (!kinds.length || !svg || svg.querySelector('.tsq') || !ART.props['forest-squirrel']) return;
    const ltr = Math.random() < 0.5,
      sq = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    sq.setAttribute('class', 'tsq' + (ltr ? ' ltr' : ''));
    sq.innerHTML = `<g class="tsq-in">${ART.props['forest-squirrel'].replace('<svg ', '<svg x="-22" y="-40" width="44" height="44" ')}</g>`;
    svg.appendChild(sq);
    setTimeout(() => {
      if (!sq.isConnected) return;
      const x = Math.round(ltr ? 120 + Math.random() * 60 : 220 + Math.random() * 60),
        t = kinds[(Math.random() * kinds.length) | 0],
        f = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      f.setAttribute('class', 'tfruit ground');
      f.setAttribute('data-act', 'tfruit');
      f.setAttribute('data-t', t);
      f.innerHTML = ART.fruitIcon(t).replace('<svg ', `<svg x="${x - 10}" y="592" width="20" height="22" `);
      svg.appendChild(f);
      setTimeout(() => f.isConnected && !f.classList.contains('fall') && f.classList.add('gone'), 20000);
    }, 3000);
    setTimeout(() => sq.remove(), 6400);
  }, 12000);
  let treeHungry = null, // { id, want }: the one hungry now
    treeFedAt = 0,
    treeT = 0;
  const seedOf = (str) => {
    let h = 7;
    for (const ch of str) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
    return h;
  };
  // who's hungry now: the next one not fed today (if it's among those around the tree), one at a time, 30 seconds
  // after the last was fed
  function pickHungry(prof) {
    clearTimeout(treeT);
    treeHungry = null;
    const fed = prof.buddy[0] === today() ? prof.buddy[1] : 0,
      id = hungryOnes(prof)[fed];
    if (!id || !(st.buds || []).includes(id)) return;
    const wait = treeFedAt + TREE_NEXT - Date.now();
    if (wait > 0) {
      treeT = setTimeout(() => st.view === 'tree' && (pickHungry(P()), render()), wait + 50);
      return;
    }
    const kinds = [...new Set(treeInfo(prof).fruits)]; // (only what's growing now: none yet, no one's hungry)
    if (!kinds.length) return;
    treeHungry = { id, want: kinds[seedOf(id + today()) % kinds.length] };
  }
  // who's around the tree this visit (more on bigger screens; the one due to be hungry first, the others taking turns)
  // the ground in view, in the picture's units (the whole picture fits the screen; the sky and ground go on beyond it)
  function treeView() {
    const W = innerWidth,
      H = innerHeight,
      k = Math.min(W / 400, H / 900),
      vw = W / k;
    return { x0: 200 - vw / 2, x1: 200 + vw / 2 };
  }
  const budMax = () => (innerWidth < 600 ? 6 : 10); // (up to six on a phone, ten on a bigger screen)
  function pickBuds(prof) {
    const n = budMax(),
      fed = prof.buddy[0] === today() ? prof.buddy[1] : 0,
      next = hungryOnes(prof)[fed],
      turn = Math.floor(Date.now() / 120000),
      others = buddiesOf(prof).filter((id) => id !== next).sort((p, q) => seedOf(p + turn) - seedOf(q + turn));
    return [...(next ? [next] : []), ...others].slice(0, n);
  }
  function openTree(ret) {
    sfx.tap();
    treeFallen = {};
    const prof = P();
    const seen = treeSeen(prof),
      now = treeInfo(prof),
      buds = pickBuds(prof);
    // (v2.12.2) drawn once: who's hungry is worked out first, so the screen is built once (it was drawn twice and
    // built three times, a stutter on phones)
    const was = st.buds;
    st.buds = buds;
    pickHungry(prof);
    st.buds = was;
    go('tree', Object.assign({ seen, buds, budSeed: Date.now() % 100000 }, ret ? { ret } : {}));
    try {
      localStorage.setItem('lhq_tree_' + prof.id, JSON.stringify({ lobes: treeKept ? treeKept.t.lobes : 0, blossoms: now.blossoms.length, flowers: now.flowers.length }));
    } catch (e) {}
  }
  // where each sits: two rows on the ground, a little in front of each other (the front row a little bigger)
  function budSpot(j, n) {
    const v = treeView(),
      lo = Math.max(v.x0, -300) + 66,
      hi = Math.min(v.x1, 700) - 66,
      // (in a line across the ground with a gap at the trunk, every other one a step back, so they overlap just a little)
      gapL = 160,
      gapR = 240,
      span = gapL - lo + (hi - gapR),
      d = n > 1 ? (j / (n - 1)) * span : span * 0.25,
      x = d <= gapL - lo ? lo + d : gapR + (d - (gapL - lo)),
      // (not in neat rows: each its own little shift, depth and size, the same for the whole visit)
      r = (k2) => (seedOf(j + ':' + k2 + ':' + (st.budSeed || 0)) % 1000) / 1000,
      row = r('row') < 0.5 ? 1 : 0,
      jx = (r('x') - 0.5) * Math.min(30, span / Math.max(1, n) * 0.6),
      y = (row ? 606 : 634) + (r('y') - 0.5) * 12;
    return { x: Math.round(Math.max(lo, Math.min(hi, x + jx))), y: Math.round(y), size: Math.round((row ? 46 : 54) + (r('s') - 0.5) * 10) };
  }
  // now and then one buddy wanders off the screen and another walks in (when there are more than fit)
  setInterval(() => {
    if (st.view !== 'tree' || document.hidden || reduceMotion || Math.random() > 0.5) return;
    const prof = P(),
      shown = st.buds || [],
      away = buddiesOf(prof).filter((id) => !shown.includes(id));
    if (!away.length || document.querySelector('.tbud.leave')) return;
    const j = shown.findIndex((id, i) => i === ((Math.random() * shown.length) | 0) && !(treeHungry && treeHungry.id === id));
    const el = j >= 0 && document.querySelector(`.tbud[data-id="${shown[j]}"]`);
    if (!el || el.classList.contains('hid')) return;
    const v = treeView(),
      x = +el.dataset.x,
      out = (x < 200 ? v.x0 - 60 : v.x1 + 60) - x;
    // (a sleeper wakes first, eyes open and its 💤 fading, then walks off)
    const sleepy = el.classList.contains('m-asleep');
    if (sleepy) el.classList.replace('m-asleep', 'm-awake');
    el.style.setProperty('--out', out + 'px');
    setTimeout(() => el.classList.add('leave'), sleepy ? 1000 : 0);
    setTimeout(() => {
      if (st.view !== 'tree' || !el.isConnected) return;
      const nu = away[(Math.random() * away.length) | 0];
      shown[j] = nu;
      const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      tmp.innerHTML = treeBuddy(prof, nu, budSpots(shown.length, treeInfo(prof).size, shown)[j]);
      const g = tmp.firstElementChild;
      g.style.setProperty('--out', out + 'px');
      if (g.classList.contains('m-asleep')) g.classList.replace('m-asleep', 'm-awake'); // (one walking in is awake)
      g.classList.add('enter');
      el.replaceWith(g);
      setTimeout(() => g.classList.remove('enter'), 3500);
    }, sleepy ? 4500 : 3500);
  }, 15000);
  // where all of them sit: one whose spot falls on the big or the tall bush hides in it (one a bush; its head peeks
  // out over the leaves, or a flier perches on top; never the turtle, green in the green), another there steps out
  // in front, to the side
  const FLIER = /^(bee|butterfly|bird|eagle|ladybug)-/;
  function budSpots(n, size, ids = []) {
    const B = ART.treeBushes(size), // (the bushes grow with the tree)
      v = treeView(),
      lo = Math.max(v.x0, -300) + 58,
      hi = Math.min(v.x1, 700) - 58,
      inTop = {}, // bushes with a buddy hiding in them
      atSide = {}; // 'bush:side' with a buddy peeking round it
    const near = (sp, b) => b.w > 0 && Math.abs(sp.x - b.x) < b.w / 2 + sp.size * 0.4; // (a bush not grown yet is not there)
    // a buddy at a bush: in it (its head over the top), else peeking round one of its sides (partly behind it, on
    // the same ground), else simply in front of it (nearer to you)
    const settle = (sp, j) => {
      B.forEach((b, i) => {
        if (sp.at != null || !near(sp, b)) return;
        if (b.hide && !inTop[i] && ids[j] !== 'turtle-buddy') {
          inTop[i] = true;
          return Object.assign(sp, { x: b.x + ((j * 7) % 9) - 4, y: Math.round(b.top + sp.size * (FLIER.test(ids[j] || '') ? 0.12 : 0.5)), at: i });
        }
        const side = sp.x < b.x ? -1 : 1,
          sides = [side, -side];
        for (const sd of sides)
          if (!atSide[i + ':' + sd] && sp.y < 625) {
            atSide[i + ':' + sd] = true;
            return Object.assign(sp, { x: Math.round(b.x + sd * (b.w / 2 + sp.size * 0.12)), y: 612, at: i });
          }
        sp.y = Math.max(sp.y, 638); // (in front of it)
      });
    };
    const sps = Array.from({ length: n }, (_, j) => budSpot(j, n));
    sps.forEach(settle);
    // (the others kept a little apart and on the screen; one that ends up at a bush stands in front of it)
    const open = sps.filter((sp) => sp.at == null).sort((p, q) => p.x - q.x);
    for (let pass = 0; pass < 3; pass++)
      open.forEach((sp, i) => {
        sp.x = Math.max(lo, Math.min(hi, sp.x));
        const nx = open[i + 1];
        if (nx && nx.x - sp.x < 46) nx.x = Math.min(hi, sp.x + 46);
      });
    open.forEach((sp) => B.some((b) => near(sp, b)) && (sp.y = Math.max(sp.y, 638)));
    // (nor on the tree's roots: one there stands in front of them, nearer to you)
    const foot = ART.treeFoot(size);
    open.forEach((sp) => Math.abs(sp.x - 200) < foot + sp.size * 0.45 && (sp.y = Math.max(sp.y, 638)));
    return sps;
  }
  // a buddy on the ground: awake (shuffling a little), playing or asleep, or hungry (a bubble shows what it wants);
  // rides never dance about
  // at night most buddies sleep, but now and then one or two are still up (a few each ten minutes, v2.9.5)
  const nightOwls = (prof) => {
    const win = Math.floor(Date.now() / 600000);
    return buddiesOf(prof).filter((id) => seedOf(id + 'n' + win) % 4 === 0).slice(0, 2);
  };
  function treeBuddy(prof, id, sp) {
    const { x: xx, y, size } = sp;
    const hungry = treeHungry && treeHungry.id === id,
      mood = hungry ? 'hungry' : (isNight() && !nightOwls(prof).includes(id)) || (!isNight() && seedOf(id + Math.floor(Date.now() / 600000)) % 5 === 0) ? 'asleep' : animalBuddy(id) && seedOf(id + 'p' + Math.floor(Date.now() / 600000)) % 3 === 0 ? 'play' : 'awake';
    const pic = ART.item(id).replace('<svg ', `<svg x="${xx - size / 2}" y="${y - size + 6}" width="${size}" height="${size}" `);
    const bubble = hungry
      ? `<g class="tb-want"><ellipse cx="${xx + 22}" cy="${y - size - 6}" rx="15" ry="13" fill="#fff" stroke="#2b2340" stroke-width="2"/><circle cx="${xx + 10}" cy="${y - size + 8}" r="3" fill="#fff" stroke="#2b2340" stroke-width="1.6"/>${ART.fruitIcon(treeHungry.want).replace('<svg ', `<svg x="${xx + 12}" y="${y - size - 17}" width="20" height="22" `)}</g>`
      : mood === 'asleep'
        ? `<text class="tb-zz" x="${Math.round(xx + size * 0.22)}" y="${Math.round(y - size * 0.68)}" font-size="14">💤</text>` // (close by its head)
        : '';
    const d = (seedOf(id) % 40) / 10;
    return `<g class="tbud m-${mood}${sp.at != null ? ' hid' : ''}" data-act="tbud" data-id="${id}" data-x="${xx}"${sp.at != null ? ` data-bush="${sp.at}"` : ''}><g class="tbud-in"><g class="tbud-w" style="animation-delay:-${d}s">${pic}</g></g>${bubble}</g>`;
  }
  // the tree as last drawn, kept while nothing about it changes (redrawing for a hungry buddy costs nothing, v2.10.0)
  let treeKept = null;
  // (v2.12.2) what My Tree is drawn from: the same object (and key) for the screen and for getting it ready early
  const treeOpts = (prof, seen, night) => {
    const info = treeInfo(prof);
    return { seed: seedOf(prof.id), size: info.size, leaves: info.leaves, blossoms: info.blossoms, flowers: info.flowers, fruits: info.fruits, lanterns: info.lanterns, seen, night };
  };
  const treeSeen = (prof) => {
    try {
      return JSON.parse(localStorage.getItem('lhq_tree_' + prof.id) || 'null') || {};
    } catch (e) {
      return {};
    }
  };
  // drawn in a quiet moment on the map, so opening My Tree only has to show it (it stuttered on phones)
  let warmT = 0;
  function warmTree() {
    clearTimeout(warmT);
    warmT = setTimeout(() => {
      const run = () => st.view === 'map' && P() && treeArt(treeOpts(P(), treeSeen(P()), isNight()));
      window.requestIdleCallback ? requestIdleCallback(run, { timeout: 4000 }) : run();
    }, 1500);
  }
  function treeArt(o) {
    const key = JSON.stringify(o);
    if (!treeKept || treeKept.key !== key) treeKept = { key, t: ART.tree(o) };
    return treeKept.t;
  }
  V.tree = () => {
    const prof = P(),
      info = treeInfo(prof),
      night = isNight(),
      t = treeArt(treeOpts(prof, st.seen, night));
    // (a fruit that fell stays off the tree, also when the screen is drawn again, until it grows back)
    const treeG = t.tree.replace(/<g class="tfruit" data-act="tfruit" data-j="(\d+)"/g, (m, j) => (treeFallen[j] ? '<g class="tfruit fall' + (treeFallen[j].gone ? ' gone' : '') + '" data-act="tfruit" data-j="' + j + '"' : m));
    const SV = (cls, inner) => `<svg class="tsvg ${cls}" viewBox="0 -200 400 900" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
    treeDrop = t.drop;
    const buds = st.buds || [];
    // (the back row first, so the front row sits a little in front of it; a bush with a buddy in it drawn again
    // over it, so only its head peeks out)
    const spots = budSpots(buds.length, info.size, buds),
      order = buds.map((id, j) => j).sort((p, q) => spots[p].y - spots[q].y),
      hide = [...new Set(spots.filter((sp) => sp.at != null).map((sp) => sp.at))];
    const sub = `<span class="tstats"><span>🍃 ${info.leaves} āyāt</span><span>🌸 ${info.memorized} sūrahs</span><span>🧠 ${questPct(prof)}%</span></span>`;
    return `<div class="screen treescr${night ? ' night' : ''}">
    ${bar('My Tree', sub, 'map')}
    <p class="tnote">${info.size >= 0.999 ? 'MāshāAllāh! Your tree is fully grown, with a flower for every sūrah.' : 'It grows as you learn and bears fruit as you practise. A flower in the grass for each sūrah.'}</p>
    <div class="tstage">${SV('tback', t.back)}<div class="tgustw${Date.now() < treeGustTill ? ' gust' : ''}">${SV('ttree tsway', treeG)}</div><svg class="tsvg tfront" viewBox="0 -200 400 900" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">${t.front}${order.filter((j) => spots[j].at != null).map((j) => treeBuddy(prof, buds[j], spots[j])).join('')}<g class="tbushfront" pointer-events="none">${hide.map((i) => ART.treeBush(i, info.size, night)).join('')}</g>${order.filter((j) => spots[j].at == null).map((j) => ({ y: spots[j].y, svg: treeBuddy(prof, buds[j], spots[j]) })).concat(t.tufts).sort((p, q) => p.y - q.y).map((e) => e.svg).join('')}</svg></div>
  </div>`;
  };
  // tap a fruit: it falls; the hungry buddy wanting it walks over, eats it, and walks back
  // fruit that fell (eaten or nibbled away) grows back on its branch a little later (TREE_REGROW), small at first
  let treeFallen = {}; // data-j → { at: when it fell, gone: picked up or eaten } (this visit)
  const TREE_REGROW = 30000;
  setInterval(() => {
    if (st.view !== 'tree') return;
    Object.keys(treeFallen).forEach((j) => {
      if (Date.now() - treeFallen[j].at < TREE_REGROW) return;
      delete treeFallen[j];
      const el = document.querySelector(`.tsvg .tfruit[data-j="${j}"]:not(.ground)`);
      if (el) el.classList.remove('fall', 'gone'), el.classList.add('regrow');
    });
  }, 3000);
  function treeFruit(el) {
    if (el.classList.contains('fall')) return;
    sfx.tap();
    el.classList.remove('regrow');
    void el.getBoundingClientRect();
    el.classList.add('fall'); // (one on the ground just stays where it is)
    if (!el.classList.contains('ground')) treeFallen[el.dataset.j] = { at: Date.now(), gone: false };
    const prof = P(),
      want = treeHungry && treeHungry.want === el.dataset.t,
      bud = want && document.querySelector(`.tbud[data-id="${treeHungry.id}"]`);
    setTimeout(() => {
      if (!el.isConnected) return;
      if (!bud) {
        // (no one wanted it: it lies on the ground; sometimes a squirrel or a rabbit comes for it, else it fades)
        if (Math.random() < 0.6) setTimeout(() => critterFor(el), 2500 + Math.random() * 6000);
        setTimeout(() => fruitGone(el), 22000);
        return;
      }
      const bb = el.getBBox ? el.getBBox() : null,
        fx = bb ? bb.x + bb.width / 2 : +bud.dataset.x,
        inn = bud.querySelector('.tbud-in'),
        walk = Math.min(3.5, Math.max(0.9, Math.abs(fx - +bud.dataset.x) / 70)); // (at a walk, not a dash)
      if (inn) inn.style.transitionDuration = walk + 's';
      bud.style.setProperty('--go', fx - +bud.dataset.x + 'px');
      bud.classList.add('eat');
      // (v2.10.2) its thought cloud fades as it sets off, and stays gone: it's on its way to eat
      const cloud = bud.querySelector('.tb-want');
      if (cloud) {
        cloud.classList.add('gone');
        setTimeout(() => cloud.remove(), 500);
      }
      setTimeout(() => {
        fruitGone(el);
        const fed = prof.buddy[0] === today() ? prof.buddy[1] : 0;
        prof.buddy = [today(), fed + 1, prof.buddy[2] + 1];
        treeFedAt = Date.now();
        treeHungry = null;
        save();
        sfx.chime();
        burstAt(inn || bud, 10, ['💛', '✨', '😋']); // (where it is eating, by the fruit)
        bud.classList.add('fed');
        bud.classList.remove('m-hungry'); // (no longer hungry: its bubble goes at once)
        setTimeout(() => bud.classList.remove('eat'), 900); // (then back to its spot, smoothly, at a walk)
        setTimeout(() => {
          if (st.view !== 'tree' && st.view !== 'yard') return; // (v2.15.8: fed in the backyard too)
          if (inn) inn.style.transitionDuration = '';
          if (st.view === 'tree') pickHungry(P());
          render();
        }, 1100 + walk * 1000);
      }, walk * 1000 + 250);
    }, 650);
  }
  // tap a buddy: like on My Explorer, it does something each time (turns around, looks about, jumps, a flip, a
  // wiggle); one hiding in a bush peeks out; a sleeper stirs (its 💤 drift up)
  const BUD_MOVES = ['flip', 'look', 'jump', 'spin', 'wiggle'];
  function budTap(b) {
    if (b.classList.contains('hid') || b.classList.contains('m-asleep')) {
      sfx.tap();
      b.classList.remove('hop');
      void b.getBoundingClientRect();
      b.classList.add('hop');
      return;
    }
    const last = b.dataset.mv,
      pool = BUD_MOVES.filter((m) => m !== last),
      mv = pool[(Math.random() * pool.length) | 0];
    BUD_MOVES.forEach((m) => b.classList.remove('bm-' + m));
    void b.getBoundingClientRect();
    b.dataset.mv = mv;
    b.classList.add('bm-' + mv);
    (mv === 'jump' || mv === 'spin' ? sfx.pop : sfx.tap)();
    petGo(b); // (v2.12.20) and its own move: lights, a trunk, a song…
    clearTimeout(b._mv);
    b._mv = setTimeout(() => b.classList.remove('bm-' + mv), 1500);
  }
  // the sun (or moon) never under the note: how much sky shows above the picture depends on the phone's shape, so
  // where the note would cover it, it moves down just clear of it
  function placeSun() {
    const svg = $app.querySelector('.tsvg'),
      sun = svg && svg.querySelector('.tsun'),
      core = sun && sun.querySelector('.tsun-c'),
      note = $app.querySelector('.tnote'),
      m = svg && svg.getScreenCTM();
    if (!core || !note || !m) return;
    // (the tree's layer sways and bends from its foot: (200, 600) in the picture, here in pixels)
    const stage = svg.closest('.tstage'),
      sr = svg.getBoundingClientRect();
    if (stage) stage.style.cssText = `--tox:${Math.round(m.a * 200 + m.e - sr.left)}px;--toy:${Math.round(m.d * 600 + m.f - sr.top)}px`;
    sun.removeAttribute('transform');
    const nr = note.getBoundingClientRect(),
      cr = core.getBoundingClientRect(),
      gap = nr.bottom + 10 - cr.top;
    if (gap > 0 && cr.left < nr.right - 8) sun.setAttribute('transform', `translate(0 ${Math.round(gap / m.d)})`);
  }
  addEventListener('resize', () => st.view === 'tree' && placeSun());
  // (v2.14.13) pinched in (zoomed): everything keeps moving (children like to look closely), but a phone can leave
  // parts of a moving drawing (an explorer's hair, hat) unpainted at the new size until zoomed back out: so once the
  // zoom settles, and every couple of seconds while zoomed in, each explorer is nudged (an invisible change) to be
  // painted again in full
  if (window.visualViewport) {
    const vv = window.visualViewport;
    let zt = 0,
      zi = 0;
    const repaint = () =>
      document.querySelectorAll('svg.ex').forEach((x) => {
        x.style.opacity = '0.995';
        requestAnimationFrame(() => (x.style.opacity = ''));
      });
    vv.addEventListener('resize', () => {
      clearTimeout(zt);
      zt = setTimeout(() => {
        repaint();
        clearInterval(zi);
        zi = vv.scale > 1.02 ? setInterval(repaint, 2000) : 0;
      }, 220);
    });
  }
  // (v2.14.4) the house: placed again by its new height, the explorer kept in the middle
  addEventListener('resize', () => {
    if (st.view !== 'house') return;
    const v = $app.querySelector('.hs-view'),
      k = houseScale();
    if (v) houseCam(v, k, st.x, houseFeet(st.fl), 'auto');
  });
  // a fallen fruit is gone (eaten, picked up or faded): it stays off the tree until it grows back
  function fruitGone(el) {
    if (!el.isConnected || el.classList.contains('gone')) return;
    el.classList.add('gone');
    if (treeFallen[el.dataset.j]) treeFallen[el.dataset.j].gone = true;
  }
  // a squirrel or a rabbit runs in from the nearer side, picks up the fallen fruit and runs back off
  function critterFor(f) {
    const svg = document.querySelector('.tsvg.tfront'),
      id = Math.random() < 0.5 ? 'forest-squirrel' : 'meadow-rabbit';
    if (st.view !== 'tree' || reduceMotion || !svg || !f.isConnected || f.classList.contains('gone') || svg.querySelector('.tcrit') || !ART.props[id]) return;
    const bb = f.getBBox(),
      fx = bb.x + bb.width / 2,
      v = treeView(),
      dir = fx < 200 ? 1 : -1, // (coming from the left: heading right)
      sx = dir > 0 ? v.x0 - 40 : v.x1 + 40,
      c = document.createElementNS('http://www.w3.org/2000/svg', 'g'),
      at = (x, d) => (c.style.transform = `translate(${x}px, 614px) scaleX(${d > 0 ? -1 : 1})`); // (drawn facing left)
    c.setAttribute('class', 'tcrit');
    c.innerHTML = `<g class="tcrit-in">${ART.props[id].replace('<svg ', '<svg x="-20" y="-36" width="40" height="40" ')}</g>`;
    at(sx, dir);
    svg.appendChild(c);
    void c.getBoundingClientRect();
    const t1 = Math.abs(fx - 14 * dir - sx) / 120;
    c.style.transition = `transform ${t1}s linear`;
    at(fx - 14 * dir, dir);
    setTimeout(() => {
      c.classList.add('stop'); // (it stops, picks it up…)
      setTimeout(() => {
        if (f.isConnected && !f.classList.contains('gone')) fruitGone(f);
        sfx.tap();
      }, 500);
      setTimeout(() => {
        // (…and scampers back the way it came, faster)
        c.classList.remove('stop');
        c.style.transition = `transform ${t1 * 0.6}s linear`;
        at(sx, -dir);
        setTimeout(() => c.remove(), t1 * 600 + 100);
      }, 1100);
    }, t1 * 1000);
  }
  // tap a blossom: its sūrah's name pops out of it, with a few petals
  function flowerTag(el, n) {
    sfx.tap();
    document.querySelectorAll('.tftag').forEach((t) => t.remove()); // (one name at a time, never a pile)
    const r = el.getBoundingClientRect(),
      tag = document.createElement('div');
    tag.className = 'tftag';
    tag.textContent = '🌸 ' + BYN[n].name;
    tag.style.left = r.left + r.width / 2 + 'px';
    tag.style.top = r.top + 'px';
    document.body.appendChild(tag);
    burstAt(el, 6, ['🌸', '✨']);
    setTimeout(() => tag.remove(), 2600);
  }

  /* ================= THE TEACHER'S RIDDLES (v2.9.0; v2.10.0: one and done) =================
     Riddles about things on the map, anywhere on the mountain (its props, fruit to catch, bridges, world signs and the
     sūrah stops): each thing has two riddles, two different clues with the same answer. Each explorer goes through
     every riddle once, in an order of their own (see riddleList), two minutes apart (v2.14.0: no cap a day). A riddle
     counts only once it's opened (the 🔎 in the journal's header: off to the map, its clue at the bottom), so tapping
     about at random never solves one; there are no tries to lose (other taps work as usual). Every seventh found brings
     a gift (the 🔎 shows the way there, 3/7). prof.riddle = [day, stamps, done that day, the next opens at (ms), a gift
     given that day (0/1), picture riddles found (v2.14.0, see picAt)]. */
  // two clues for every thing on the map (v2.9.1: 136 riddles over all seven worlds)
  const RIDDLES = {
    'meadow-windmill': ['Its big arms turn round and round in the wind.', 'A tall white tower with four long sails.'],
    'meadow-grass': ['Green and soft, sheep love to munch it.', 'Tall green blades that sway in the breeze.'],
    'meadow-flower-pink': ['A pink flower in the meadow.', 'Its petals are the colour of candy floss.'],
    'meadow-flower-yellow': ['A yellow flower that smiles at the sun.', 'A flower as yellow as a lemon.'],
    'meadow-flower-blue': ['A blue flower, the colour of the sky.', 'Its petals are as blue as the sea.'],
    'meadow-bush': ['A round bush with little red berries.', 'A green bush you could hide behind, dotted with red.'],
    'meadow-tree': ['A tree with red apples to pick.', 'Its fruit is red and crunchy, and grows up high.'],
    'meadow-fence': ['Wooden posts in a row, to keep the sheep in.', 'You climb over it to get into the field.'],
    'meadow-sign': ['It points the way with an arrow.', 'A wooden board on a post that shows where to go.'],
    'meadow-sheep': ['Fluffy and white, it says baa!', 'Its woolly coat keeps you warm in winter.'],
    'meadow-rabbit': ['Long ears and a fluffy tail: it hops!', 'It loves carrots and hops around the meadow.'],
    'meadow-pond': ['A little water where ducks swim.', 'A small round pool in the meadow.'],
    'meadow-cottage': ['A little house with a red roof.', 'A cosy home with a chimney in the meadow.'],
    'forest-bigtree': ['The biggest, oldest tree in the forest.', 'A giant tree with a wide, wide trunk.'],
    'forest-pine': ['A tall tree shaped like a triangle, green all year.', 'A tree with needles instead of leaves.'],
    'forest-oak': ['A big round tree that grows acorns.', 'Squirrels collect its acorns.'],
    'forest-mushroom': ['Red with white spots, it grows on the forest floor.', 'It looks like a little umbrella growing from the ground.'],
    'forest-log': ['An old tree lying down on the ground.', 'A fallen trunk you could sit on.'],
    'forest-fern': ['A feathery green plant that loves the shade.', 'Its leaves look like long green feathers.'],
    'forest-fox': ['Orange, with a bushy tail and pointy ears.', 'A clever animal with a white-tipped tail.'],
    'forest-owl': ['Big round eyes, it hoots in the forest.', 'A wise-looking bird that sits very still.'],
    'forest-deer': ['It has antlers and soft spots.', 'A gentle animal with long thin legs.'],
    'forest-squirrel': ['It hides nuts away for the winter.', 'A small animal with a big fluffy tail that climbs trees.'],
    'forest-berries': ['Tiny blue fruits on a bush.', 'Little round fruits, purple-blue and sweet.'],
    'sands-lighthouse': ['A tall tower with a light, to guide the boats.', 'Red and white stripes, it shines at night by the sea.'],
    'sands-palm': ['A tall tree by the sea, with big leaves at the top.', 'Coconuts grow on this beach tree.'],
    'sands-shell': ['Hold it to your ear to hear the sea.', 'Something pretty you find on the beach, from the sea.'],
    'sands-starfish': ['It lives in the sea and has five arms.', 'A sea creature shaped like a star.'],
    'sands-castle': ['A castle you build with sand.', 'Towers made with a bucket and spade.'],
    'sands-crab': ['It walks sideways and has two claws.', 'A red beach creature that snips with its pincers.'],
    'sands-rock': ['A grey rock on the sandy beach.', 'A hard grey stone, sitting on the sand.'],
    'sands-umbrella': ['It keeps the sun off you at the beach.', 'A big striped shade stuck in the sand.'],
    'sands-turtle': ['It carries its house on its back.', 'A slow sea animal with a hard shell.'],
    'sands-boat': ['It sails on the water with a white sail.', 'The wind pushes it across the sea.'],
    'canyon-arch': ['A bridge of rock, shaped by the wind.', 'A rock with a big hole you can see through.'],
    'canyon-cactus': ['A spiky plant that needs very little water.', 'Green, prickly and tall, it grows in the desert.'],
    'canyon-mesa': ['A flat-topped hill of red rock.', 'A tall red rock, flat like a table on top.'],
    'canyon-dune': ['A hill made of sand.', 'The wind piles the desert sand into it.'],
    'canyon-lantern': ['It glows to light the way at night in the desert.', 'A little light in a frame, by the tents.'],
    'canyon-flower': ['A flower that grows in the desert.', 'A bright bloom among the hot red rocks.'],
    'canyon-camel': ['It carries heavy loads across the desert, with a hump on its back.', 'It can walk for days without drinking.'],
    'canyon-tent': ['A cloth house for sleeping in the desert.', 'You put it up with poles and ropes.'],
    'canyon-lizard': ['A little reptile that loves the hot sun.', 'It has scales and a long tail, and darts over rocks.'],
    'canyon-tumbleweed': ['A dry ball of twigs that rolls in the wind.', 'It bounces across the desert all by itself.'],
    'starry-observatory': ['A building with a big telescope for looking at the stars.', 'A round dome where people study the sky.'],
    'starry-mushroom': ['A mushroom that glows in the dark.', 'It shines softly on the starry path.'],
    'starry-crystal': ['A shiny stone that sparkles.', 'A pointed gem that glows on the starry path.'],
    'starry-lantern': ['A lantern shaped like a star.', 'A star-shaped light on a post.'],
    'starry-moon': ['It shines in the night sky and changes its shape.', 'Sometimes round, sometimes a thin crescent.'],
    'starry-owl': ['A night bird that is awake while you sleep.', 'It flies quietly through the starry night.'],
    'starry-star': ['It twinkles high in the night sky.', 'A bright point of light with five points.'],
    'starry-pond': ['Water that shows the stars.', 'A pond that sparkles at night.'],
    'sky-castle': ['A castle up in the clouds.', 'Towers and flags floating high in the sky.'],
    'sky-island': ['Land floating in the sky.', 'A piece of ground with grass, up among the clouds.'],
    'sky-rainbow': ['Seven colours across the sky after the rain.', 'A colourful bridge in the sky.'],
    'sky-kite': ['It flies on a string in the wind.', 'You run to make it fly, and it dances in the sky.'],
    'sky-rock': ['A rock floating in the sky.', 'A stone that hangs in the air, high up.'],
    'sky-balloon': ['A big balloon with a basket that carries people up.', 'Hot air lifts it high over the land.'],
    'sky-cloud': ['Soft and white, it floats in the sky.', 'Rain falls from it.'],
    'sky-airship': ['A flying ship, shaped like a long balloon.', 'It sails through the sky with a propeller.'],
    'peak-cabin': ['A wooden house in the snow, with a warm window.', 'A cosy log home high on the mountain.'],
    'peak-pine': ['A tree with snow on its branches.', 'A green tree wearing a white coat of snow.'],
    'peak-rock': ['A big boulder on the snowy mountain.', 'A grey stone with snow on top.'],
    'peak-snowman': ['Made of snow, with a carrot nose.', 'Two big snowballs and a scarf.'],
    'peak-crystal': ['A shiny piece of ice.', 'Cold and clear, it sparkles in the snow.'],
    'peak-flag': ['It waves at the top of the mountain.', 'A cloth on a pole that flutters in the wind.'],
    'peak-igloo': ['A round house made of snow blocks.', 'A cold house with a little round door.'],
    'peak-goat': ['It climbs steep mountains with strong hooves.', 'A sure-footed animal with curly horns.'],
    // (v2.12.0) the Hidden Garden's own riddles (looked for only there)
    'garden-arch': ['A bench under an arch of pink roses.', 'Sit in the shade under its round top of roses.'],
    'garden-pavilion': ['A round shelter with a green dome and pillars, at the very top of the garden.', 'At the end of the garden path: a green dome with a golden star on top.'],
    'garden-fountain': ['Water springs up and splashes into its bowl.', 'It sprays water in the middle of the garden.'],
    'garden-rose': ['A green bush with pink flowers that smell sweet.', 'Its flowers are lovely, but mind the thorns!'],
    'garden-jasmine': ['Little white flowers with five petals.', 'Tiny white blossoms with a sweet smell.'],
    'garden-lily': ['A pink flower floating on a pond.', 'Its big green leaf floats on the water.'],
    'garden-peacock': ['A bird with a giant fan of feathers with eyes on them.', 'It spreads a colourful tail like a fan.'],
    'garden-bench': ['A wooden seat to rest in the garden.', 'Sit on it and look at the flowers.'],
    'garden-birdhouse': ['A little house on a pole, with a round door for a bird.', 'A tiny home where a blue bird peeks out.'],
    'garden-songbird': ['A little brown bird on a branch.', 'A small bird sitting on a twig, with a heart beside it.'],
    'garden-pomtree': ['A tree with round red fruit full of seeds.', 'Its fruit has a little crown on top.'],
    'garden-palm': ['A tall tree that gives sweet brown dates.', 'Its leaves spread out like a big green star.'],
    'garden-lamp': ['A lamp on a tall post, to light the garden at night.', 'It glows on a post when it gets dark.'],
  };
  // (v2.10.0) more to find, beyond the journal's things: fruit that only falls when you tap its tree (catch it before
  // an animal does), the map's own parts, and the sūrah stops by their pictures. Only tappable while a riddle is open.
  const RIDDLE_EXTRA = {
    'x:apple': ['Apple', 'Tap an apple tree and one falls. Catch it before an animal eats it!', 'Red and sweet, it drops when you tap its tree. Be quick!'],
    'x:acorn': ['Acorn', 'Tap an oak tree in the forest, then catch what falls before a squirrel does!', 'A little nut in a cap. Shake an oak and grab one quick!'],
    'x:pinecone': ['Pine cone', 'Tap a pine tree and catch what drops, before an animal gets it!', 'Brown and scaly, it falls from a pine. Catch it fast!'],
    'x:coconut': ['Coconut', 'Tap a palm tree by the sea and catch what falls!', 'Hard and hairy on the outside, it drops from a palm.'],
    'x:cherry': ['Cherry', 'Tap a bush in the meadow and catch the little red fruit!', 'Small, red and round, it falls from a meadow bush.'],
    'x:blueberry': ['Blueberry', 'Tap a berry bush in the forest and catch what drops!', 'Tiny and blue, it falls from a forest bush. Catch it!'],
    'x:pear': ['Cactus fruit', 'Tap a cactus in the canyon and catch the fruit that falls!', 'Even a prickly cactus has fruit. Tap one and catch it!'],
    'x:bridge': ['Bridge', 'A path across the water, from one world to the next.', 'Walk over it to reach a new world!'],
  };
  // (v2.10.0) each world's sign, and every sūrah's stop: by its picture, and by what its name means
  WORLDS.forEach((w, wi) => (RIDDLE_EXTRA['w:' + wi] = [`World ${wi + 1} sign`, `Find the sign of World ${wi + 1}.`, `Which sign says “${w.name}”? Find it!`]));
  J.forEach((x) => (RIDDLE_EXTRA['s:' + x.n] = [x.name, `Find the sūrah with this picture: <span class="rpic">${x.icon}</span>`, `Find the sūrah called “${x.meaning}”.`]));
  // (v2.12.0) the Hidden Garden's extras: its stops, its sign, and its fruit to catch
  const RIDDLE_G = {
    'x:pomegranate': ['Pomegranate', 'Tap a pomegranate tree and catch the fruit that falls!', 'Round and red with a little crown. Tap its tree and catch it!'],
    'x:date': ['Date', 'Tap a date palm and catch what drops, before a bird gets it!', 'Sweet and brown, it falls from a palm. Be quick!'],
    ['w:' + GARDEN_W]: ['World 8 sign', 'Find the sign of World 8.', `Which sign says “${GARDEN_NAME}”? Find it!`],
  };
  GS.forEach((x) => (RIDDLE_G['s:' + x.n] = [x.name, `Find the stop with this picture: <span class="rpic">${x.icon}</span>`, `Find the stop called “${x.meaning.replace(/ \(.*\)$/, '')}”.`]));
  const riddleName = (k) => (RIDDLE_EXTRA[k] || RIDDLE_G[k] ? (RIDDLE_EXTRA[k] || RIDDLE_G[k])[0] : PROP_NAME[k]);
  const RIDDLE_GIFT = 7, // (v2.10.0: a gift for every seven found, however many days that takes; v2.14.0: no cap a day)
    RIDDLE_GAP = 120000; // (v2.10.0: two minutes apart)
  // (v2.10.0) every riddle once, one and done: each thing to find in an order of the explorer's own (seeded by their
  // id), first with its first clue, then the same order again with its second (so a thing comes back only after all
  // the others). The stamps say how far along: nothing is skipped by days missed. A release adding riddles adds a set
  // on the end, so the ones already found stay found. All found: they come round again in a new order (the
  // achievement stays complete), so the gifts keep coming.
  // (built on first use: the journal's pages, JPAGE, are set up further down)
  // (v2.12.0) two sets of riddles, each with its own place in it: Juz ʿAmma's (prof.riddle, 'j') and the Hidden Garden's
  // (prof.griddle, 'g'), looked for only there; which one is the map on screen
  const RZ = () => (inGarden ? 'g' : 'j');
  const rKey = (rz) => (rz === 'g' ? 'griddle' : 'riddle');
  const riddleSets = {};
  const RIDDLE_SETS = (rz) =>
    riddleSets[rz] ||
    (riddleSets[rz] =
      rz === 'g'
        ? [[...Object.keys(RIDDLES).filter((k) => JPAGE.get('p:' + k) === GARDEN_W), ...Object.keys(RIDDLE_G).filter((k) => k !== 's:207')], ['s:207']] // (v2.12.2: the 99 Names' in a set of its own on the end, so no one's order changes)
        : [[...Object.keys(RIDDLES).filter((k) => JPAGE.has('p:' + k) && JPAGE.get('p:' + k) !== GARDEN_W), ...Object.keys(RIDDLE_EXTRA)]]);
  const riddleCount = (rz = RZ()) => RIDDLE_SETS(rz).reduce((n, a) => n + a.length * 2, 0);
  let riddleMemo = null; // [explorer, round, set, list]
  function riddleList(prof, round, rz = RZ()) {
    if (riddleMemo && riddleMemo[0] === prof.id && riddleMemo[1] === round && riddleMemo[2] === rz) return riddleMemo[3];
    let h = 2166136261;
    for (const ch of prof.id + (round ? '#' + round : '') + (rz === 'g' ? '~g' : '')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const rnd = () => (h = (Math.imul(h, 1103515245) + 12345) >>> 0) / 4294967296;
    const list = [];
    RIDDLE_SETS(rz).forEach((set) => {
      const a = set.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      [0, 1].forEach((c) => a.forEach((k) => list.push([k, c])));
    });
    riddleMemo = [prof.id, round, rz, list];
    return list;
  }
  // the riddle after this many stamps: [the thing, its clue]
  function riddleAt(prof, stamps, rz = RZ()) {
    const T = riddleCount(rz),
      [k, c] = riddleList(prof, Math.floor(stamps / T), rz)[stamps % T];
    const x = RIDDLE_EXTRA[k] || RIDDLE_G[k];
    return [k, (x ? x.slice(1) : RIDDLES[k])[c]];
  }
  // today's state (a new day starts afresh, the stamps kept; Juz ʿAmma's also the picture riddles found)
  const riddleToday = (prof, rz = RZ()) => {
    const v = prof[rKey(rz)];
    return v[0] === today() ? v.slice() : rz === 'j' ? [today(), v[1], 0, 0, 0, v[5] || 0] : [today(), v[1], 0, 0, 0];
  };
  /* (v2.14.0) picture riddles, Juz ʿAmma's: an āyah's picture, "which sūrah is it from?", answered by tapping its stop
     on the map (any stop on the whole map can be tapped). Only pictures from sūrahs whose Look & Repeat is done all
     through, or memorized (green or golden). Every other riddle is one, while there are any; the things to find keep
     their own place in their list (stamps less the pictures found). Pictures go in an order of the explorer's own,
     round and round: as more sūrahs are learned, theirs join in. Every picture is unique to its sūrah (js/data.js). */
  const picReady = (s, prof) => surahDone(s, prof) || (!!prof.prog[s.n] && s.P.every((_, q) => prof.prog[s.n].parts[q] && prof.prog[s.n].parts[q].learn));
  let picMemo = null; // [explorer, order]
  function picOrder(prof) {
    if (picMemo && picMemo[0] === prof.id) return picMemo[1];
    let h = 2166136261;
    for (const ch of prof.id + '#pics') h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const rnd = () => (h = (Math.imul(h, 1103515245) + 12345) >>> 0) / 4294967296,
      a = [];
    J.forEach((s) => s.ayat.forEach((_, k) => a.push([s.n, k])));
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    picMemo = [prof.id, a];
    return a;
  }
  function picAt(prof, j) {
    const ok = new Set(J.filter((s) => picReady(s, prof)).map((s) => s.n)),
      list = picOrder(prof).filter(([n]) => ok.has(n));
    return list.length ? list[j % list.length] : null;
  }
  // the riddle waiting now: [thing, clue, picture ([sūrah, āyah]) or nothing], or null (the next opens in a moment)
  function riddleNow(prof, rz = RZ()) {
    const r = riddleToday(prof, rz);
    if (!prof.made || Date.now() < r[3]) return null;
    const pics = rz === 'j' ? r[5] || 0 : 0,
      pic = rz === 'j' && r[1] % 2 === 1 && picAt(prof, pics);
    if (pic) return ['s:' + pic[0], 'Which sūrah is this picture from?', pic];
    return riddleAt(prof, r[1] - pics, rz);
  }
  const riddleOpen = (prof) => !!riddleNow(prof);
  let riddleOn = null; // the riddle opened, while on the map: { k, clue }
  // the riddle in the journal's header (v2.10.0): the way to the next gift (3/7), glowing while a riddle waits; tapped
  // with none waiting, it says when the next comes
  const riddleToGift = (prof) => RIDDLE_GIFT - (prof[rKey(RZ())][1] % RIDDLE_GIFT);
  function riddleBtn(prof) {
    const on = !!riddleNow(prof),
      n = RIDDLE_GIFT - riddleToGift(prof);
    return `<button class="icon-btn jrbtn ${on ? 'on' : ''}" data-act="riddlego" aria-label="Riddles: ${riddleToGift(prof)} more for a gift${on ? ', one waiting' : ''}"><span class="jrb-ic">🔎</span><b>${n}/${RIDDLE_GIFT}</b></button>`;
  }
  // the riddle opened, on the map: its clue at the bottom
  // (v2.12.7) a picture clue's picture stands on its own at the right of the bar, big, clear of the words
  const riddleBar = () => {
    if (!riddleOn) return '';
    // (v2.14.0) a picture riddle: the picture on its own row, big; a hint for grown-ups: the sūrah's name in Arabic
    if (riddleOn.pic) {
      const s = S.find((x) => x.n === riddleOn.pic[0]),
        a = s.ayat[riddleOn.pic[1]];
      return `<div class="mriddle mrpic" role="status"><span class="mr-pics" aria-hidden="true">${a.scene.join('')}</span><span class="mr-ic">🔎</span><span class="mr-tx">${riddleOn.clue}<small>Tap its stop on the map!</small>${riddleOn.hint ? `<span class="mr-ar" lang="ar">سورة ${s.ar}</span>` : '<button class="mr-hint" data-act="rhint" aria-label="A hint for grown-ups">💡 Hint</button>'}</span><button class="mr-x" data-act="riddleoff" aria-label="Stop looking">✕</button></div>`;
    }
    const pic = /<span class="rpic">(.*?)<\/span>/.exec(riddleOn.clue),
      text = pic ? riddleOn.clue.replace(pic[0], '').replace(/:\s*$/, ':') : riddleOn.clue;
    return `<div class="mriddle" role="status"><span class="mr-ic">🔎</span><span class="mr-tx">${text}<small>Find it on the map!</small></span>${pic ? `<span class="mr-pic" aria-hidden="true">${pic[1]}</span>` : ''}<button class="mr-x" data-act="riddleoff" aria-label="Stop looking">✕</button></div>`;
  };
  function startRiddle() {
    const prof = P(),
      now = riddleNow(prof);
    if (!now) {
      // none waiting: all seven done today, or the next in a little while
      const r = riddleToday(prof),
        mins = Math.max(1, Math.ceil((r[3] - Date.now()) / 60000));
      sfx.tap();
      toast(`🔎 The next riddle comes in ${mins} minute${mins > 1 ? 's' : ''}.`);
      return;
    }
    sfx.tap();
    riddleOn = { k: now[0], clue: now[1], pic: now[2] || null, hint: false };
    go('map');
  }
  // found: a stamp, and the next opens in two minutes
  function riddleDone() {
    const prof = P(),
      r = riddleToday(prof);
    r[2]++;
    r[3] = Date.now() + RIDDLE_GAP;
    r[1]++; // (all the stamps ever won: how far along the list, in My Achievements)
    const pic = !!(riddleOn && riddleOn.pic);
    if (pic) r[5] = (r[5] || 0) + 1; // (v2.14.0: a picture riddle)
    let gift = r[1] % RIDDLE_GIFT === 0; // (v2.10.0) every seventh: a gift
    if (gift) r[4] = 1; // (a gift today)
    prof[rKey(RZ())] = r;
    // (v2.14.0) never empty-handed: once every surprise has come (or is saved for further along), a bonus sticker
    if (gift) gift = inGarden ? giveGardenGift(prof) : giveSurprise(prof, false, true) || giveLevelGift(prof, true) || giveBonusSticker(prof);
    // (v2.14.0) the picture detective's things: a cap, a magnifying glass and a coat, for 25, 75 and 150 pictures named
    const det = pic && ITEMS.find((it) => it.quest === 'pics' && r[5] >= it.pics && !hasOrWaits(it, prof));
    if (det) prof.pending.push({ k: 'i', id: det.id });
    riddleOn = null;
    save();
    return { n: r[1], gift: gift || !!det, pic };
  }
  // a tap on a thing on the map while a riddle is open: the answer? (true: solved; anything else carries on as usual)
  function riddleTap(el, k) {
    if (k !== riddleOn.k) return false;
    const res = riddleDone();
    sfx.win();
    burstAt(el, 12, ['🔎', '✨', '⭐']);
    const left = riddleToGift(P()),
      ps = res.pic && S.find((x) => x.n === +k.slice(2)),
      text = `${ps ? `MāshāAllāh! It’s <b>${ps.name}</b>.` : `MāshāAllāh, you found the <b>${riddleName(k)}</b>!`}${!res.pic && res.n - (P().riddle[5] || 0) === riddleCount() ? ' That’s every riddle!' : ''} ${res.gift ? 'A gift for you!' : `${left} more for a gift.`} The next riddle comes in two minutes.`;
    setTimeout(() => {
      if (st.view !== 'map') return;
      render();
      // (a gift won: shown right there, to tap open, v2.10.0)
      if (prefs.teacher || res.gift) teacherNote(text, !!res.gift);
      else toast('🔎 ' + text.replace(/<[^>]+>/g, ''));
    }, 700);
    return true;
  }

  /* ================= SPECIAL DAYS (v2.9.0) =================
     Ramadan, Eid al-Fiṭr (1-3 Shawwāl), Eid al-Aḍḥā (10-13 Dhū al-Ḥijjah) and Jumuʿah (Friday), by the phone's own
     Islamic (Umm al-Qurā) calendar: a garland across the top of the start screen, the map and done pages, a greeting once a day, the Teacher's greeting, a moon or party on the done page with its own confetti,
     and that day's sticker: Jumuʿah's once, Ramadan's and each Eid's once a Hijri year (missed if the game isn't
     opened then). Phones that can't tell the Islamic date just get the Fridays. */
  const FESTIVE_VIEWS = ['splash', 'map', 'done']; // (not a sūrah page: its header would hide it)
  const festiveBar = () => {
    const k = FESTIVE_VIEWS.includes(st.view) && occasion();
    // (the start screen and done pages also get the hilal and lamps, or fireworks, in the corners)
    return k ? `<div class="festive f-${k}" aria-hidden="true">${ART.garland(k)}</div>${st.view !== 'map' && ART.festSky(k) ? `<div class="festsky-wrap" aria-hidden="true">${ART.festSky(k)}</div>` : ''}` : '';
  };
  const FEST_BIG = { ramadan: '🌙', eid: '🎉', 'eid-adha': '🎉', jumuah: '' };
  const FEST_SET = { ramadan: ['🌙', '⭐', '✨'], eid: ['🎉', '🎈', '✨'], 'eid-adha': ['🎉', '🐑', '✨'] };
  // today's Islamic date { y, m, d } (null when the phone can't tell)
  function hijri(d) {
    for (const cal of ['islamic-umalqura', 'islamic']) {
      try {
        const parts = new Intl.DateTimeFormat('en-u-ca-' + cal + '-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d || new Date());
        const v = (t) => parseInt((parts.find((x) => x.type === t) || {}).value, 10) || 0;
        if (v('month')) return { y: v('year') || v('relatedYear'), m: v('month'), d: v('day') };
      } catch (e) {}
    }
    return null;
  }
  function occasion(d) {
    if (window.__occasion != null) return window.__occasion; // (tests only)
    d = d || new Date();
    const h = hijri(d) || { m: 0, d: 0 },
      mo = h.m,
      dy = h.d;
    if (mo === 10 && dy <= 3) return 'eid';
    if (mo === 12 && dy >= 10 && dy <= 12) return 'eid-adha'; // (both Eids: three days)
    if (mo === 9) return 'ramadan';
    return d.getDay() === 5 ? 'jumuah' : '';
  }
  // the special days' stickers still to come: Jumuʿah's, and the next Ramadan and Eids (this Hijri year's, or next)
  function nextSeasons() {
    const h = hijri() || { y: 0, m: 0, d: 0 },
      after = { ramadan: h.m > 9, eid: h.m > 10 || (h.m === 10 && h.d > 3), 'eid-adha': h.m === 12 && h.d > 12 };
    return ART.SEASONS.filter((x) => !x.year || x.year === h.y + (after[x.kind] ? 1 : 0));
  }
  const GREET = { ramadan: '🌙 Ramadan Mubārak!', eid: '🎉 Eid Mubārak!', 'eid-adha': '🐑 Eid Mubārak!', jumuah: '🕌 Jumuʿah Mubārak!' };
  function maybeFestive() {
    const k = occasion(),
      prof = P();
    if (!k || st.view !== 'map' || noExplorers() || !prof.made) return;
    // this year's sticker for Ramadan and the Eids (missed if the game isn't opened then); Jumuʿah's comes once.
    // Per explorer: checked every time the map opens (v2.10.4: it hid behind the phone's once-a-day greeting, so a
    // second explorer never got it)
    const h = hijri(),
      id = k === 'jumuah' ? k : h && h.y ? k + '-' + h.y : '';
    const gift = !!STICKER[id] && !prof.stickers.includes(id) && !prof.pending.some((g) => g.k === 's' && g.id === id);
    if (gift) {
      prof.pending.push({ k: 's', id });
      save();
      render();
    }
    let seen = '';
    try {
      seen = localStorage.getItem('lhq_greet') || '';
    } catch (e) {}
    if (seen === today() + k && !gift) return;
    try {
      localStorage.setItem('lhq_greet', today() + k);
    } catch (e) {}
    toast(GREET[k] + (gift ? ' A special sticker for you 🎁' : ''));
  }

  /* ================= THE JOURNAL =================
     A scavenger hunt in a book: a page for each world, with the things on the map there and the things hidden in
     the pictures of its sūrahs (each listed once, under the first sūrah of the journey that has it). Tap and hold
     one to add it. Things that aren't in the journal (people, hands, signs) do nothing when held. A whole page
     found brings a gift. */
  const PROP_NAME = {
    'meadow-grass': 'Grass', 'meadow-flower-pink': 'Pink flower', 'meadow-flower-yellow': 'Yellow flower', 'meadow-flower-blue': 'Blue flower', 'meadow-bush': 'Berry bush',
    'meadow-tree': 'Apple tree', 'meadow-fence': 'Fence', 'meadow-sign': 'Signpost', 'meadow-sheep': 'Sheep', 'meadow-rabbit': 'Rabbit', 'meadow-pond': 'Pond',
    'meadow-cottage': 'Cottage', 'meadow-windmill': 'Windmill', 'forest-pine': 'Pine tree', 'forest-oak': 'Oak tree', 'forest-mushroom': 'Mushroom', 'forest-log': 'Log',
    'forest-fern': 'Fern', 'forest-fox': 'Fox', 'forest-owl': 'Owl', 'forest-deer': 'Deer', 'forest-squirrel': 'Squirrel', 'forest-berries': 'Berries', 'forest-bigtree': 'Big old tree',
    'sands-palm': 'Palm tree', 'sands-shell': 'Shell', 'sands-starfish': 'Starfish', 'sands-castle': 'Sandcastle', 'sands-crab': 'Crab', 'sands-rock': 'Rock',
    'sands-umbrella': 'Beach umbrella', 'sands-turtle': 'Turtle', 'sands-lighthouse': 'Lighthouse', 'sands-boat': 'Sailboat', 'canyon-cactus': 'Cactus', 'canyon-mesa': 'Mesa',
    'canyon-dune': 'Dune', 'canyon-lantern': 'Lantern', 'canyon-flower': 'Desert flower', 'canyon-camel': 'Camel', 'canyon-tent': 'Tent', 'canyon-lizard': 'Lizard',
    'canyon-tumbleweed': 'Tumbleweed', 'canyon-arch': 'Rock arch', 'starry-mushroom': 'Glowing mushroom', 'starry-crystal': 'Crystal', 'starry-lantern': 'Star lantern',
    'starry-moon': 'Moon', 'starry-owl': 'Night owl', 'starry-star': 'Star', 'starry-pond': 'Starry pond', 'starry-observatory': 'Observatory', 'sky-island': 'Floating island',
    'sky-rainbow': 'Rainbow', 'sky-kite': 'Kite', 'sky-rock': 'Sky rock', 'sky-balloon': 'Hot-air balloon', 'sky-cloud': 'Cloud', 'sky-airship': 'Airship', 'sky-castle': 'Sky castle',
    'peak-pine': 'Snowy pine', 'peak-rock': 'Boulder', 'peak-snowman': 'Snowman', 'peak-crystal': 'Ice crystal', 'peak-flag': 'Flag', 'peak-igloo': 'Igloo', 'peak-goat': 'Mountain goat',
    'peak-cabin': 'Cabin',
    // (v2.12.0) the Hidden Garden
    'garden-arch': 'Rose arbour', 'garden-pavilion': 'Pavilion', 'garden-fountain': 'Fountain', 'garden-rose': 'Rose bush', 'garden-jasmine': 'Jasmine', 'garden-lily': 'Lily pond',
    'garden-peacock': 'Peacock', 'garden-bench': 'Garden bench', 'garden-birdhouse': 'Birdhouse', 'garden-songbird': 'Songbird', 'garden-pomtree': 'Pomegranate tree', 'garden-palm': 'Date palm', 'garden-lamp': 'Garden lamp',
  };
  // the things worth finding in the āyāt's pictures: creatures, nature, food, buildings and objects (no people,
  // hands, faces or signs, and no square scenes like a sunrise, whose shadow would be just a square)
  const JOURNAL_EMOJI = new Set(
    ('🛡️ 👑 🕌 🌍 🦁 🌳 🌑 🧶 🍼 🔍 🔥 💰 🌲 🎒 🏆 🚪 📿 📣 🛤️ 🎁 🐑 ✂️ 🌿 ⚖️ 🍲 📸 🥄 🏘️ 🐪 ❄️ ☀️ 🕋 🍞 🐘 🗺️ 🐦 🧱 🌾 🐄 💵 ' +
      '🧮 🔒 🏛️ ⏳ 🐢 ⏰ 💡 🔭 🍰 🦋 ⛰️ 🌈 🏡 🕳️ 🌡️ 🐎 🌪️ 🎯 🌱 🔓 🌋 🗞️ 📨 📋 🔦 📜 📚 📏 📖 🌙 📅 🔬 ✒️ 📝 🚧 🪃 🧭 🛑 🧢 📞 🔔 🏔️ 🔐 ⭐ ' +
      '🏅 🎈 🐫 📦 🔊 ⛈️ 🌵 🌸 🌤️ 🧺 🍎 🧸 🛷 🧼 🌕 ☁️ 🥇 🥀 🏠 💧 🌩️ 🏚️ 🛣️ ⛓️ 🏜️ 🏰 ⛏️ ⛺ 📌 🗑️ 🍗 🔨 📮 🕊️ 🌊 🍽️ 🌻 🍇 ⛲ 🛋️ 🥤 🎮 ⚡ 🍂 ' +
      '📢 🍃 🍭 🦴 🐣 🌧️ 🃏 🪑 💎 🗒️ 📗 📕 🎉 🏺 🥣 📆 🕰️ 🌞 🏁 🎣 🧩 🍉 🦒 📃 🍌 ☄️ 🌬️ 🦯 🚿 👟 🥬 🫒 🌴 💍 🌏 🎓 🗻 ⚓ 🗂️ 📰 🛏️ 🧥 🪔 📯 🧊 🧾 🎂 🥛 🌀').split(' '),
  );
  const JOURNAL = [...WORLDS, null].map((_, wi) => ({ wi, map: [], suras: [] })); // (v2.12.0: page 8, the Hidden Garden's)
  const JPAGE = new Map(); // key -> world
  const jProps = (wi) => {
    const names = ART.PROPS_BY_WORLD[wi];
    const list = [...new Set([ART.LANDMARKS[wi], ...(names || []), ...(wi === 2 ? ['sands-boat'] : [])])].filter((k) => k && PROP_NAME[k] && ART.props[k]);
    JOURNAL[wi].map = list;
    list.forEach((k) => JPAGE.set('p:' + k, wi));
  };
  // (v2.12.0) things worth finding in the Hidden Garden's pictures that Juz ʿAmma's don't have (only on its page, so the
  // Juz's pages stay as they were)
  const GARDEN_EMOJI = new Set('🌺 🕯️ 🫧 🪨 🪽 🧵 🫖 🍑 🦪 ⛱️ 🍊 🧲 ⌛ 🫙 🧂 🪵 🏕️ 🌷'.split(' '));
  const jPics = (s) => {
    const es = [];
    s.ayat.forEach((a) => a.scene.forEach((e) => (JOURNAL_EMOJI.has(e) || (s.garden && GARDEN_EMOJI.has(e))) && !JPAGE.has('e:' + e) && (JPAGE.set('e:' + e, worldOf(s)), es.push(e))));
    if (es.length) JOURNAL[worldOf(s)].suras.push({ n: s.n, es });
  };
  WORLDS.forEach((_, wi) => jProps(wi));
  [...J].sort((a, b) => b.n - a.n).forEach(jPics); // the journey: An-Nās first
  const JKEYS_JUZ = [...JPAGE.keys()]; // (the list family links knew before the Garden: they still open)
  jProps(GARDEN_W);
  GS.filter((s) => !s.asma).forEach(jPics); // (pictures new to the Garden: the ones from Juz ʿAmma stay on their pages)
  const JKEYS_V4 = [...JPAGE.keys()]; // (the list family links of format 4, v2.12.0–2.12.1, knew: before the 99 Names)
  GS.filter((s) => s.asma).forEach(jPics);
  const JKEYS = new Set(JPAGE.keys());
  const pageKeys = (wi) => [...JPAGE].filter(([, w]) => w === wi).map(([k]) => k);
  const jName = (k) => (k[0] === 'p' ? PROP_NAME[k.slice(2)] : k.slice(2));
  /* A picture goes into the journal only from a checkpoint (the whole of a short sūrah) with a step finished there
     (v2.8.4): the first Look & Repeat of it doesn't count until it's done. */
  const partBegun = (s, q, prof) => {
    const r = (prof || P()).prog[s.n];
    return !!(r && partStars(r.parts[q]) > 0);
  };
  const jEarnable = (key, prof) => S.some((s) => s.P.some((x, q) => partBegun(s, q, prof) && s.ayat.slice(x.from, x.to + 1).some((a) => a.scene.includes(key.slice(2)))));
  function jot(key, el) {
    const prof = P();
    if (!JKEYS.has(key)) return;
    if (prof.found.includes(key)) {
      sfx.tap();
      toast('✓ Already in your journal');
      return;
    }
    prof.found.push(key);
    sfx.chime();
    // it flies into the journal (the book on the map, or up to the top)
    const r = el.getBoundingClientRect(),
      to = document.querySelector('.jbtn, .bar .icon-btn'),
      t = to ? to.getBoundingClientRect() : { left: innerWidth / 2, top: 0, width: 0, height: 0 };
    if (!reduceMotion) {
      const f = document.createElement('div');
      f.className = 'jfly';
      f.innerHTML = key[0] === 'e' ? `<span>${key.slice(2)}</span>` : ART.props[key.slice(2)];
      f.style.left = r.left + r.width / 2 - 24 + 'px';
      f.style.top = r.top + r.height / 2 - 24 + 'px';
      document.body.appendChild(f);
      const a = f.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'translate(0,-40px) scale(1.4)', opacity: 1, offset: 0.3 }, { transform: `translate(${t.left + t.width / 2 - (r.left + r.width / 2)}px, ${t.top + t.height / 2 - (r.top + r.height / 2)}px) scale(.3)`, opacity: 0.2 }], { duration: 900, easing: 'ease-in' });
      a.onfinish = () => f.remove();
    }
    burstAt(el, 6, ['✨', '⭐']);
    const wi = JPAGE.get(key);
    let msg = `📔 ${jName(key)} is in your journal!`;
    if (!prof.jdone.includes(wi) && pageKeys(wi).every((k) => prof.found.includes(k))) {
      prof.jdone.push(wi);
      if (wi === GARDEN_W) giveGardenGift(prof);
      else giveSurprise(prof, false, true) || giveLevelGift(prof, true);
      msg = `📔 The ${worldName(wi)} page is complete! A gift for you 🎁`;
      sfx.win();
    }
    save();
    toast(msg);
  }
  // tap a thing that isn't in the journal yet (on the map, or a picture in a sūrah): an "Add to journal" button
  // pops up beside it for a few seconds; tap it to add, or carry on and it goes away
  let jChip = null;
  function dropChip() {
    if (!jChip) return;
    clearTimeout(jChip.t);
    jChip.el.remove();
    jChip = null;
  }
  // (v2.10.0) a riddle open: the map's bridges, signs, fallen fruit and sūrah stops can be the answer
  document.addEventListener(
    'click',
    (e) => {
      if (!riddleOn || st.view !== 'map' || !e.target.closest) return;
      const el = e.target.closest('.mbridge, .mgate, .msign, .mfruit, .node');
      if (!el) return;
      const k = el.classList.contains('mfruit') ? 'x:' + el.dataset.f : el.classList.contains('msign') ? 'w:' + el.dataset.w : el.classList.contains('node') ? 's:' + (S[+el.dataset.i] || {}).n : 'x:bridge';
      // (v2.14.0) a picture riddle: a stop is an answer, never a way into the sūrah; not this one: try another
      if (riddleOn.pic && el.classList.contains('node') && k !== riddleOn.k) {
        e.preventDefault();
        e.stopPropagation();
        sfx.boop();
        el.classList.remove('rnope');
        void el.offsetWidth;
        el.classList.add('rnope');
        toast('Not that one. Try another sūrah!');
        return;
      }
      if (k !== riddleOn.k) return;
      e.preventDefault();
      e.stopPropagation(); // (a sūrah stop that is the answer doesn't open)
      riddleTap(el, k);
      if (el.classList.contains('mfruit')) el.remove(); // (caught! no animal gets it now)
    },
    true,
  );
  document.addEventListener(
    'click',
    (e) => {
      if (e.target.closest && e.target.closest('.jchip')) return;
      dropChip();
      if (noExplorers() || !P().made || ['elder', 'order'].includes(st.view)) return;
      const el = e.target.closest && e.target.closest('.e, .mprop, .msummit[data-k]'); // (v2.12.1: the Garden's pavilion too)
      const prop = !!el && !el.classList.contains('e');
      // things on the map; pictures only in Look & Repeat itself (not chain time or the other games)
      if (!el || (prop ? st.view !== 'map' : st.view !== 'learn' || st.phase === 'chain')) return;
      const key = prop ? 'p:' + el.dataset.k : 'e:' + el.textContent.trim();
      if (prop && riddleOn && riddleTap(el, el.dataset.k)) return; // a riddle opened: found it!
      if (!JKEYS.has(key) || P().found.includes(key)) return; // not in the journal, or already in it: nothing
      const locked = key[0] === 'e' && !partBegun(S[st.i], st.p || 0); // its checkpoint has no step finished yet
      const r = el.getBoundingClientRect(),
        c = document.createElement('button');
      c.className = 'jchip' + (locked ? ' locked' : '');
      c.innerHTML = locked ? `${BOOK_IC}<span>Finish a step here first</span>` : `${BOOK_IC}<span>Add to journal</span>`;
      c.style.left = Math.max(90, Math.min(innerWidth - 90, r.left + r.width / 2)) + 'px';
      c.style.top = Math.max(120, r.top - 6) + 'px';
      c.addEventListener('click', () => {
        if (!locked) jot(key, c);
        dropChip();
      });
      document.body.appendChild(c);
      jChip = { el: c, t: setTimeout(dropChip, 5000) };
    },
    true,
  );
  addEventListener('scroll', dropChip, { passive: true });
  /* (v2.13.0) Bedtime by the campfire: in the Hidden Garden, after sunset. The Teacher names each of the four Quls in
     turn, to say three times together with a grown-up (✓ Said it fills a bead; Back takes one off, or goes back a
     sūrah), then the duʿā for lying down, then goodnight. Listen (in the bar) plays the sūrah. No gifts, no timer. */
  // (v2.13.2) the map's Bedtime moon (after sunset): a sleepy crescent, its z's floating up (css "the map's moon")
  const MOON_IC = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M24 6A15 15 0 1 0 34 30A12 12 0 1 1 24 6Z" fill="#ffd84d" stroke="#2b2340" stroke-width="2.4" stroke-linejoin="round"/><path d="M11 22Q13.5 24.6 16 22" fill="none" stroke="#2b2340" stroke-width="2" stroke-linecap="round"/><ellipse cx="12" cy="27" rx="2.6" ry="1.6" fill="#ff9fb5" opacity=".7"/></svg>';
  const bedtimeOpen = () => (window.__bedtime != null ? !!window.__bedtime : sunDown());
  // (v2.13.1) the three Quls; each one can be chosen at any time (a dot, or a swipe on the scene). (v2.14.1: the duʿā for
  // sleeping moved to the bed in My House.) (v2.14.4) Āyat al-Kursī and Āmanar-Rasūl (2:285–286) first, once each, from
  // the Hidden Garden's own stops; then the three Quls, three times each
  const BT_STEPS = [{ n: 202, tab: 'Āyat al-Kursī', once: true }, { n: 203, tab: 'Āmanar-Rasūl', once: true }, { n: 112, tab: 'Ikhlāṣ' }, { n: 113, tab: 'Falaq' }, { n: 114, tab: 'Nās' }];
  // the duʿā for sleeping (al-Bukhārī and Muslim, from al-Barā'; v2.13.5: Allāhumma first, as the user prefers)
  const BT_DUA = { ar: 'اللَّهُمَّ بِاسْمِكَ أَمُوتُ وَأَحْيَا', tr: 'Allāhumma bismika amūtu wa aḥyā', en: 'O Allah, in Your name I die and I live.' };
  const BT_AGAIN = ['', 'Once more:', 'One last time:'];
  const btNeed = (j) => (BT_STEPS[j].dua || BT_STEPS[j].once ? 1 : 3);
  const btDone = (j) => st.cnt[j] >= btNeed(j);
  // after one is said in full: the next one not done yet (after this one, then from the start), or goodnight
  const btNext = () => {
    const order = [...BT_STEPS.keys()].map((x) => (st.step + 1 + x) % BT_STEPS.length);
    const j = order.find((x) => !btDone(x));
    return j == null ? BT_STEPS.length : j;
  };
  /* (v2.13.3) The scene is drawn once (render); after that a tap or a swipe changes only the Teacher's words, the panel
     (sliding to the next one), its dots and the Teacher's smile (both his faces are drawn, one fades into the other),
     so the night never jumps: clouds, fireflies and the fire carry on. The panel is the same height for every one. */
  const btSay = () => {
    const b = BT_STEPS[st.step],
      q = b && b.n && BYN[b.n],
      n = b ? Math.min(st.cnt[st.step], btNeed(st.step)) : 0;
    const who = P().name ? esc(P().name) : 'little explorer';
    return !b
      ? `Goodnight, ${who}. Sleep well, in shā’ Allāh. 🌙`
      : st.wait
        ? 'MāshāAllāh!'
        : n >= btNeed(st.step)
          ? b.dua
            ? 'The duʿā is done. MāshāAllāh!'
            : `<b>${q.name}</b> is done. MāshāAllāh!`
          : b.dua
            ? 'Now let’s say the duʿā for sleeping.'
            : n
              ? `${BT_AGAIN[n]} <b>${q.name}</b>`
              : `Let’s say <b>${q.name}</b> together${btNeed(st.step) > 1 ? ', three times' : ''}.`;
  };
  const btBody = () => {
    const b = BT_STEPS[st.step];
    if (!b) return '<div class="btin btgn">🌙<span>Sleep well</span></div>';
    const q = b.n && BYN[b.n],
      need = btNeed(st.step),
      n = Math.min(st.cnt[st.step], need);
    return `<div class="btin">${b.dua ? `<p class="ar" dir="rtl" lang="ar">${BT_DUA.ar}</p><p class="tr">${BT_DUA.tr}</p><p class="en">${BT_DUA.en}</p>` : `<div class="btname"><b>${q.name}</b><span class="ar" dir="rtl" lang="ar">${q.ar}</span></div>`}</div>
      <div class="btbeads" aria-label="${n} of ${need}">${[...Array(need).keys()].map((j) => `<i class="${j < n ? 'on' : ''}"></i>`).join('')}</div>`;
  };
  const btDots = () => BT_STEPS.map((x, j) => `<button class="${j === st.step ? 'on' : ''} ${btDone(j) ? 'done' : ''}" data-act="btgo" data-j="${j}" aria-label="${x.tab}"></button>`).join('');
  const btBtn = () => (BT_STEPS[st.step] ? `<button class="btn go wide" data-act="btsaid" ${st.wait ? 'disabled' : ''}>✓ Said it</button>` : `<button class="btn go wide" data-act="btbye">🌙 Goodnight</button>`);
  V.bedtime = () => {
    const prof = P();
    return `<div class="screen btscr${st.wait || !BT_STEPS[st.step] ? ' happy' : ''}${BT_STEPS[st.step] ? '' : ' btend'}">
    ${bar('Bedtime', '', 'map')}
    <div class="btstage">${ART.bedtime(prof.look, drawnOutfit(prof))}<div class="btsay">${btSay()}</div></div>
    <div class="btpanel">${speedChip()}<div class="btbody">${btBody()}</div><div class="btdots">${btDots()}</div><div class="btbtn">${btBtn()}</div></div>
  </div>`;
  };
  // change what's on the bedtime screen in place; dir: the panel slides in from that side (1 next, -1 back)
  function btUpdate(dir) {
    const scr = $app.querySelector('.btscr');
    if (st.view !== 'bedtime' || !scr) return render();
    scr.classList.toggle('happy', !!st.wait || !BT_STEPS[st.step]);
    scr.classList.toggle('btend', !BT_STEPS[st.step]);
    const say = scr.querySelector('.btsay'),
      words = btSay();
    if (say.innerHTML !== words) {
      say.innerHTML = words;
      say.classList.remove('fresh');
      void say.offsetWidth;
      say.classList.add('fresh');
    }
    const body = scr.querySelector('.btbody');
    body.innerHTML = btBody();
    if (dir) {
      body.classList.remove('slide-next', 'slide-back');
      void body.offsetWidth;
      body.classList.add(dir > 0 ? 'slide-next' : 'slide-back');
    }
    scr.querySelector('.btdots').innerHTML = btDots();
    scr.querySelector('.btbtn').innerHTML = btBtn();
    updateFab();
  }
  // in and out of bedtime: the dusk spreads from what was tapped, stars twinkle in, a sleepy moon rises (then fades)
  function bedTrip(into, from) {
    if (document.body.classList.contains('busy')) return;
    stopAudio();
    // (v2.14.1) back in the Garden: standing at the campfire, a stop of its own
    const swap = () => (into ? go('bedtime', { step: 0, cnt: BT_STEPS.map(() => 0), wait: false }) : ((spot = inGarden ? 'fire' : ''), go('map')));
    if (reduceMotion) return swap();
    const r = from && from.getBoundingClientRect && from.getBoundingClientRect(),
      x = r && r.width ? r.left + r.width / 2 : innerWidth / 2,
      y = r && r.width ? r.top + r.height / 2 : innerHeight / 2;
    document.body.classList.add('busy');
    const ov = document.createElement('div');
    ov.className = 'ntrip ' + (into ? 'in' : 'out');
    ov.style.setProperty('--gx', x + 'px');
    ov.style.setProperty('--gy', y + 'px');
    ov.innerHTML = '<i class="nt-dusk"></i>' + [...Array(18).keys()].map((j) => `<b style="--x:${Math.round(((j * 61.8) % 100) * 0.92 + 3)}%;--y:${Math.round(((j * 38.2 + j * j * 7.3) % 100) * 0.8 + 6)}%;--j:${j}">✦</b>`).join('') + `<span class="nt-moon">${MOON_IC}</span>`;
    document.body.appendChild(ov);
    setTimeout(() => {
      document.body.classList.remove('busy');
      swap();
      requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('done'))); // (the night lifts over what comes next)
      setTimeout(() => ov.remove(), 1300);
    }, 1150);
  }
  /* ================= MY HOUSE (v2.14.1) =================
     Past the Hidden Garden's pavilion, through a gate only the explorer and their buddies go through: a cottage in its
     own garden. Tapped on the map, its door glows and the explorer walks in (and out again, standing by it after).
     Inside: one long strip of eight rooms (ART.house) joined by doorways, a room on the screen at a time; the arrows walk
     to the next (the explorer walks there, the house slides by). Everything there can be tapped: some things just move
     (bubbles pop, the kettle steams, toys hop), the wardrobe opens My Explorer, the journal the Journal, the muṣḥaf on
     its rehal Read, the picture of My Tree My Tree (Back from each comes back into the house, st.ret), and the places
     with a golden 🤲 show their duʿā in a card under the bar: going out (the door), getting dressed (the mirror),
     sleeping or waking up (the bed, by night or by day), going into and out of the bathroom (its door), before and
     after eating (the table). The lamps are lit at night, and the windows show the sky outside. */
  let spot = ''; // where the explorer stands in the Garden when not at a stop: 'fire' (after bedtime) or 'home' (by the house)
  // the duʿās (v2.14.4: coming in, wearing clothes, the mirror): [heading, Arabic, transliteration, meaning]
  const HOUSE_DUA = {
    in: [['Coming home', 'بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى رَبِّنَا تَوَكَّلْنَا', 'Bismillāhi walajnā, wa bismillāhi kharajnā, wa ʿalā rabbinā tawakkalnā', 'In the name of Allah we come in, in the name of Allah we go out, and in our Lord we trust.']],
    out: [['Going out', 'بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', 'Bismillāhi tawakkaltu ʿalallāh, wa lā ḥawla wa lā quwwata illā billāh', 'In the name of Allah, I rely on Allah; there is no power and no strength except with Allah.']],
    clothes: [['Wearing clothes', 'الْحَمْدُ لِلَّهِ الَّذِي كَسَانِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ', 'Alḥamdu lillāhil-ladhī kasānī hādhā wa razaqanīhi min ghayri ḥawlin minnī wa lā quwwah', 'Praise be to Allah, who dressed me in this and gave it to me, without any power or strength of mine.']],
    mirror: [['Looking in the mirror', 'اللَّهُمَّ أَنْتَ حَسَّنْتَ خَلْقِي فَحَسِّنْ خُلُقِي', 'Allāhumma anta ḥassanta khalqī fa-ḥassin khuluqī', 'O Allah, You made me look good: make me good inside too.']],
    sleep: [['Before sleeping', BT_DUA.ar, BT_DUA.tr, BT_DUA.en]],
    wake: [['Waking up', 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ', 'Alḥamdu lillāhil-ladhī aḥyānā baʿda mā amātanā wa ilayhin-nushūr', 'Praise be to Allah, who gave us life after making us die, and to Him we return.']],
    eat: [['Before eating', 'بِسْمِ اللَّهِ', 'Bismillāh', 'In the name of Allah.'], ['After eating', 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ', 'Alḥamdu lillāhil-ladhī aṭʿamanī hādhā wa razaqanīhi min ghayri ḥawlin minnī wa lā quwwah', 'Praise be to Allah, who fed me this and gave it to me, without any power or strength of mine.']],
    // (v2.15.3) the stairs: Allāhu akbar going up, Subḥānallāh going down (Jābir, al-Bukhārī)
    up: [['Going up the stairs', 'اللَّهُ أَكْبَرُ', 'Allāhu akbar', 'Allah is the Greatest.']],
    down: [['Going down the stairs', 'سُبْحَانَ اللَّهِ', 'Subḥānallāh', 'Glory be to Allah.']],
    bath: [['Going into the bathroom', 'بِسْمِ اللَّهِ، اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ', 'Bismillāh. Allāhumma innī aʿūdhu bika minal-khubuthi wal-khabāʾith', 'In the name of Allah. O Allah, I seek Your protection from all evil and bad things.'], ['Coming out', 'غُفْرَانَكَ', 'Ghufrānak', 'I ask for Your forgiveness.']],
  };
  HOUSE_DUA.bathin = [HOUSE_DUA.bath[0]]; // (v2.16.11: on their own, going through the bathroom's door)
  HOUSE_DUA.bathout = [HOUSE_DUA.bath[1]];
  const HOUSE_DUA_AT = { door: 'out', mat: 'in', wardrobe: 'clothes', mirror: 'mirror', bmirror: 'mirror', bathdoor: 'bath', table: 'eat', stairsup: 'up', stairsdown: 'down' };
  // what each kind of thing sounds like when it moves
  const HOUSE_SND = { doors: 'open', flow: 'splash', scrub: 'rustle', hop: 'hop', nudge: 'tap', sway: 'rustle', wiggle: 'rustle', swing: 'whoosh', lampswing: 'bell', bob: 'hop', slide: 'tap', open: 'open', squish: 'boop', fly: 'whoosh', drive: 'drum', roll: 'hop', pop: 'pop', steam: 'whoosh', drip: 'splash', splash: 'splash', glow: 'chime', clock: 'bell', globe: 'whoosh' };
  let houseKept = null; // [key, svg] (the house is a big drawing: drawn again only when the night or the tree changes)
  // (v2.14.9) asleep in bed (this explorer, on this phone); comfy clothes for bed: the ones every explorer starts with
  const houseAsleep = () => !!store && prefs.asleep.includes(P().id);
  function houseSleep(on) {
    const id = P().id;
    if (on === houseAsleep()) return;
    prefs.asleep = on ? [...prefs.asleep, id] : prefs.asleep.filter((x) => x !== id);
    if (on) prefs.sleptAt[id] = Date.now();
    else delete prefs.sleptAt[id];
    save();
  }
  /* (v2.17.18) asleep since before a sunrise (by the sun where the phone is, not the theme): up for the day, by the bed,
     the lights on again (they were put out for the night). From the start, the house and every minute. True when woken. */
  function houseMorning() {
    if (!store || !houseAsleep()) return false;
    const now = Date.now(),
      at = prefs.sleptAt[P().id];
    let rose = at == null ? !sunDown() : now - at > 36 * 3600e3;
    // a sunrise in between: the sun down at some moment after going to bed, and up now
    if (!rose && !sunDown()) for (let t = at; t < now; t += 15 * 60e3) if (sunDown(new Date(t))) (rose = true), (t = now);
    if (!rose) return false;
    houseSleep(false);
    houseLoad();
    houseLights = null; // (every room's light on again)
    houseKeep();
    st.x = houseBedAt().side;
    st.fl = 1;
    st.face = 1;
    return true;
  }
  function sleepWear(prof) {
    const o = Object.assign({}, drawnOutfit(prof), pinned(prof));
    return Object.assign(o, { top: 'basic-shirt', pants: 'basic-pants', shoes: 'basic-shoes', hat: 'none', glasses: 'none', bag: 'none', stick: 'none', shield: 'none', cape: 'none', watch: 'none', pet: 'none', neck: 'none', hands: 'none' });
  }
  // (v2.14.9) something eaten (v2.14.12: anything to eat in the house): it flies to the explorer's mouth (a munch, a
  // smile) and is back where it was a few seconds later
  const houseMouth = (ex, strip) => {
    const er = ex.getBoundingClientRect(),
      sr = strip.getBoundingClientRect();
    return [er.left - sr.left + er.width * (st.face < 0 ? 0.54 : 0.46), er.top - sr.top + er.height * 0.44];
  };
  function houseYum(e) {
    const ex = $app.querySelector('.hs-ex');
    if (!ex) return;
    const y = document.createElement('div');
    y.className = 'hs-yum';
    y.textContent = e;
    ex.appendChild(y);
    setTimeout(() => y.remove(), 1500);
  }
  function houseEat(b, what) {
    if (b.classList.contains('eaten') || houseAsleep()) return;
    const ex = $app.querySelector('.hs-ex'),
      strip = $app.querySelector('.hs-strip');
    if (!ex || !strip) return;
    const r = b.getBoundingClientRect(),
      sr = strip.getBoundingClientRect(),
      x0 = r.left - sr.left + r.width / 2,
      y0 = r.top - sr.top + r.height / 2,
      [mx, my] = houseMouth(ex, strip),
      bite = document.createElement('div');
    bite.className = 'hs-bite';
    bite.textContent = what || b.textContent.trim() || '🍎';
    bite.style.cssText = `left:${x0}px;top:${y0}px;font-size:${Math.max(18, r.height * 0.9)}px`;
    strip.appendChild(bite);
    b.classList.add('eaten');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bite.style.transform = `translate(-50%, -50%) translate(${mx - x0}px, ${my - y0}px) scale(.3)`;
      bite.style.opacity = '.3';
    }));
    setTimeout(() => {
      bite.remove();
      sfx.boop();
      ex.classList.remove('munch');
      void ex.offsetWidth;
      ex.classList.add('munch');
      houseYum('😋');
      setTimeout(() => ex.classList.remove('munch'), 1100);
    }, reduceMotion ? 0 : 460);
    setTimeout(() => b.classList.remove('eaten'), 5000);
  }
  // (v2.14.12) brushing teeth: the toothbrush (with its paste) at the explorer's mouth, scrubbing, a little foam; a sparkle
  function houseBrush(b) {
    const ex = $app.querySelector('.hs-ex');
    if (!ex || houseAsleep() || ex.querySelector('.hs-brushing')) return;
    const c = (b.querySelector('rect') || {}).getAttribute ? b.querySelector('rect').getAttribute('fill') : '#ff6b8a',
      t = document.createElement('div');
    t.className = 'hs-brushing' + (st.face < 0 ? ' left' : '');
    t.innerHTML = `<svg viewBox="0 0 64 22" aria-hidden="true"><rect x="16" y="8" width="46" height="7" rx="3.5" fill="${c}" stroke="#2b2340" stroke-width="1.8"/><rect x="3" y="6" width="16" height="11" rx="3" fill="#fff" stroke="#2b2340" stroke-width="1.8"/><path d="M3 6 q2 -6 7 -3 q4 -5 8 1 z" fill="#fff" stroke="#7fd8ff" stroke-width="1.4"/></svg><i></i><i></i><i></i>`;
    ex.appendChild(t);
    [0, 450, 900, 1350].forEach((ms) => setTimeout(() => sfx.rustle(), ms));
    setTimeout(() => {
      t.remove();
      b.classList.remove('pasted');
      sfx.chime();
      houseYum('✨');
    }, reduceMotion ? 300 : 1800);
  }
  // (v2.14.12) a stick from the stand or a bag from its hook: the explorer takes it (wears it)
  function houseWear(id) {
    const it = ITEM[id],
      prof = P();
    if (!it || !prof.items.includes(id) || houseAsleep()) return;
    prof.outfit[it.slot] = id;
    save();
    const exin = $app.querySelector('.hs-ex .hs-exin');
    if (exin) exin.innerHTML = houseExplorer();
    sfx.chime();
    houseYum('✨');
  }
  // (v2.15.4) sitting down on the sofa, an armchair or a chair: onto its seat, cross-legged (up again when they walk)
  function houseSit(b) {
    const ex = $app.querySelector('.hs-ex'),
      v = $app.querySelector('.hs-view'),
      strip = v && v.querySelector('.hs-strip');
    if (!ex || !strip || houseAsleep()) return;
    const HS = ART.HOUSE,
      k = houseK(v),
      r = b.getBoundingClientRect(),
      sr = strip.getBoundingClientRect(),
      x = (r.left + r.width / 2 - sr.left) / k + HS.IN.x,
      y = (r.top + r.height * 0.56 - sr.top) / k + HS.IN.y;
    ex.style.transition = reduceMotion ? 'none' : 'left 0.3s ease-out, top 0.3s ease-out';
    ex.style.setProperty('--ex', x.toFixed(1));
    ex.style.setProperty('--ey', (y + 16).toFixed(1));
    ex.classList.add('sitting');
    ex.querySelector('.hs-exin').innerHTML = houseExplorer({ sit: true });
    st.x = Math.round(x);
    sfx.boop();
    houseYum('😊');
  }
  // (v2.15.6) a bath: the shower curtain drawn across, splashing behind it; it opens again: the explorer back out (the
  // same clothes), a few drops dripping off and drying, sparkling clean
  function houseBath() {
    const ex = $app.querySelector('.hs-ex'),
      cu = $app.querySelector('.hsvg [data-h=curtain][data-w=shower]');
    if (!ex || !cu || houseAsleep() || ex.classList.contains('bathing')) return;
    cu.classList.add('tog', 'shut');
    sfx.rustle();
    ex.classList.add('bathing');
    [400, 1000, 1600, 2200].forEach((ms) => setTimeout(() => st.view === 'house' && sfx.splash(), ms));
    setTimeout(() => {
      cu.classList.remove('shut');
      sfx.rustle();
      ex.classList.remove('bathing');
      const dr = document.createElement('div');
      dr.className = 'hs-drips';
      dr.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
      ex.appendChild(dr);
      setTimeout(() => {
        dr.remove();
        sfx.chime();
        houseYum('✨');
      }, reduceMotion ? 200 : 1600);
    }, reduceMotion ? 600 : 2800);
  }
  // (v2.15.4) playing with a toy: a happy jump or two, the toy goes again
  function housePlay(b) {
    const ex = $app.querySelector('.hs-ex');
    if (!ex || houseAsleep()) return;
    const fx = b.dataset.fx || 'hop';
    ex.classList.remove('play');
    void ex.offsetWidth;
    ex.classList.add('play');
    b.classList.remove('fx-' + fx);
    void b.getBoundingClientRect();
    b.classList.add('fx-' + fx);
    (sfx[HOUSE_SND[fx]] || sfx.hop)();
    houseYum('🎉');
    setTimeout(() => ex.classList.remove('play'), 1300);
    setTimeout(() => b.classList.remove('fx-' + fx), 1800);
  }
  // (v2.15.4) watering a plant indoors: a little watering can tipped over it, drops, the plant sways, a sparkle
  function houseWaterPlant(b) {
    const ex = $app.querySelector('.hs-ex');
    if (!ex || houseAsleep() || ex.querySelector('.hs-wcan')) return;
    const t = document.createElement('div');
    t.className = 'hs-wcan' + (st.face < 0 ? ' left' : '');
    t.innerHTML = `<svg viewBox="-30 -56 92 76" aria-hidden="true"><path d="M-22 -30 Q0 -52 22 -30" fill="none" stroke="#2b2340" stroke-width="7"/><path d="M-22 -30 Q0 -52 22 -30" fill="none" stroke="#3fae6a" stroke-width="4"/><path d="M20 -14 L52 -40" stroke="#2b2340" stroke-width="8" stroke-linecap="round"/><path d="M20 -14 L52 -40" stroke="#3fae6a" stroke-width="4.4" stroke-linecap="round"/><ellipse cx="55" cy="-43" rx="7" ry="10" transform="rotate(-50 55 -43)" fill="#ffd23f" stroke="#2b2340" stroke-width="2.4"/><rect x="-26" y="-30" width="50" height="46" rx="8" fill="#3fae6a" stroke="#2b2340" stroke-width="3"/><rect x="-22" y="-24" width="6" height="30" rx="3" fill="#fff" opacity=".35"/></svg><i></i><i></i><i></i><i></i>`;
    ex.appendChild(t);
    // (v2.15.5) held up over the plant, however high it stands (a shelf, a dresser): its spout over the pot
    const er = ex.getBoundingClientRect(),
      pr = b.getBoundingClientRect(),
      cw = er.width * 0.46,
      ch = (cw * 76) / 92,
      pcx = pr.left + pr.width / 2 - er.left;
    t.style.left = (st.face < 0 ? pcx - cw * 0.08 : pcx - cw * 0.92).toFixed(1) + 'px';
    t.style.right = 'auto';
    t.style.top = (pr.top - er.top - ch * 0.8).toFixed(1) + 'px';
    [0, 500, 1000].forEach((ms) => setTimeout(() => sfx.splash(), ms));
    setTimeout(() => {
      t.remove();
      b.classList.remove('fx-sway');
      void b.getBoundingClientRect();
      b.classList.add('fx-sway');
      setTimeout(() => b.classList.remove('fx-sway'), 1800);
      sfx.chime();
      houseYum('✨');
    }, reduceMotion ? 300 : 1500);
  }
  // (v2.14.12) the teepee: its flaps open on a buddy inside (a different one each time), and close again
  function houseTent(b) {
    const open = !b.classList.contains('open');
    if (open) {
      const slot = b.querySelector('.htent-pal'),
        prof = P(),
        pals = ITEMS.filter((it) => it.slot === 'pet' && /buddy/.test(it.id) && !it.vof && !it.base),
        mine = pals.filter((it) => prof.items.includes(it.id)),
        list = mine.length >= 2 ? mine : pals;
      let pick = list[Math.floor(Math.random() * list.length)].id;
      if (list.length > 1 && pick === b.dataset.last) pick = list[(list.findIndex((it) => it.id === pick) + 1) % list.length].id;
      b.dataset.last = pick;
      if (slot) slot.innerHTML = ART.item(pick).replace('<svg ', `<svg x="${slot.dataset.x}" y="${slot.dataset.y}" width="${slot.dataset.s}" height="${slot.dataset.s}" `);
    }
    b.classList.add('tog');
    b.classList.toggle('open', open);
    (open ? sfx.open : sfx.tap)();
  }
  // (v2.14.12) something let out of a thing tapped (in the home garden): it rises (a butterfly, a bird, a splash, a
  // leaf) or falls to the ground (fruit from a tree)
  function housePop(el, e, dir) {
    const r = el.getBoundingClientRect(),
      p = document.createElement('div');
    p.className = 'hpop ' + (dir === 'fall' ? 'fall' : 'rise');
    p.textContent = e;
    p.style.left = r.left + r.width / 2 + 'px';
    p.style.top = r.top + r.height * (dir === 'fall' ? 0.35 : 0.3) + 'px';
    p.style.setProperty('--fd', Math.round(r.height * 0.6) + 'px');
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1700);
  }
  // (v2.15.0) a dollhouse of two floors: where things are. The area (room) at x on a floor; where the explorer's feet
  // are on a floor; the areas of a floor, left to right; where the arrows walk to in an area
  const houseFeet = (fl) => (fl ? ART.HOUSE.Yu : ART.HOUSE.Yg) + 794;
  const houseAreas = (fl) => ART.HOUSE.AREAS.filter((a) => a.fl === (fl ? 1 : 0));
  function houseArea(x, fl) {
    const A = houseAreas(fl);
    return (A.find((a) => x >= a.x0 && x < a.x1) || (x < A[0].x0 ? A[0] : A[A.length - 1])).z;
  }
  const houseStop = (a) => (a.col !== 'F' ? a.cx : a.fl ? ART.HOUSE.HOLE[0] - 60 : ART.HOUSE.ENTRY.x + 150);
  // asleep in bed: where the explorer lies, the quilt, the z's (the bedroom's drawing, in the house)
  function houseBedAt() {
    const HS = ART.HOUSE,
      { s, tx, ty } = HS.XF[3],
      B = HS.BED;
    return { ex: tx + (B.x + 117) * s, ey: ty + 750 * s, s, zx: tx + (B.x + 118) * s, zy: ty + (B.top - 236) * s, side: Math.round(tx + (B.x + B.len / 2) * s) };
  }
  // (v2.14.8) the lights, room by room: each room's switch (on at night, off by day, until switched; only while in the house)
  let houseLights = null,
    houseProj = 0; // (v2.16.7) the bedroom's star projector: 0 off, 1 nebula, 2 stars, 3 both
  function houseProjShow() {
    const a = $app.querySelector('.hsvg [data-h=proj]'),
      dk = $app.querySelector('.hsvg .hrdark[data-z="3"]'),
      p = $app.querySelector('.hs-proj');
    if (p) {
      p.className = 'hs-proj m' + houseProj + (houseLit(3) ? ' on' : '');
      houseProjMask(p);
    }
    if (a) a.classList.toggle('lit', houseProj > 0);
    if (dk) dk.classList.remove('pj'); // (v2.16.13: the room stays as dark as it is; only the walls glow)
  }
  // (v2.16.13) the layer's stencil, made once a house is shown (a moment later, not on a tap: made on the tap it held
  // the switch up for seconds); kept as an image URL for as long as the house's drawing is the same
  let houseProjUrl = ['', ''];
  function houseProjMask(p) {
    const pr = houseKept && houseKept[3];
    if (!p || !pr || p._mask) return;
    if (houseProjUrl[0] !== houseKept[0]) {
      // (the room's drawing, read by the page's forgiving parser, written out again as strict XML: an image must be)
      const t = document.createElement('template');
      t.innerHTML = pr.mask;
      houseProjUrl = [houseKept[0], 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(t.content.firstElementChild)) + '")'];
    }
    p._mask = 1;
    p.style.webkitMaskImage = houseProjUrl[1];
    p.style.maskImage = houseProjUrl[1];
  }
  /* (v2.16.12) the star projector's light, as at first (nebula clouds drifting in many colours, stars twinkling, a beam
     from the visor) but in a layer of its own over the house (moved by the phone's compositor: smooth; in the house's
     drawing, moving, it redrew the bedroom every frame and flickered), cut to the bedroom's walls and ceiling by a
     stencil of the room (its furniture cut out): under the explorer, over the room's darkness */
  function houseProjLayer() {
    const pr = houseKept && houseKept[3],
      IN = ART.HOUSE.IN;
    if (!pr) return '';
    let sd = 7;
    const rnd = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280),
      pc = (v) => (v * 100).toFixed(2) + '%';
    const COLS = [['255,95,176', '155,95,255'], ['63,216,255', '61,123,224'], ['95,255,159', '47,184,154'], ['255,122,89', '255,210,63']];
    const blobs = [...Array(12).keys()]
      .map((j) => {
        const [c1, c2] = COLS[j % 4],
          w = 0.26 + rnd() * 0.3,
          h = 0.16 + rnd() * 0.2;
        return `<i class="pjb" style="left:${pc(rnd() * (1 - w))};top:${pc(0.02 + rnd() * (0.62 - h))};width:${pc(w)};height:${pc(h)};background:radial-gradient(closest-side, rgba(${c1},.78), rgba(${c2},.34) 55%, rgba(${c2},0));--d:${(9 + rnd() * 8).toFixed(1)}s;--dl:-${(rnd() * 9).toFixed(1)}s;--r:${Math.round(rnd() * 50 - 25)}deg"></i>`;
      })
      .join('');
    // (v2.16.13) the stars: green laser dots, as such a projector throws (a few white), each layer one still image
    // that only fades in and out (100 painted gradients were slow to draw)
    const SW = 720,
      SH = Math.round((720 * pr.h) / pr.w),
      starImg = (k) => {
        let o = '';
        for (let j = 0; j < 70; j++) {
          const x = (6 + rnd() * (SW - 12)).toFixed(1),
            y = (4 + rnd() * SH * 0.74).toFixed(1),
            r = (1.6 + rnd() * (k === 2 ? 1.6 : 2.6)).toFixed(1),
            c = k === 2 ? '#e8fff2' : ['#3dff7a', '#7dffb0', '#22e06a'][j % 3];
          o += `<circle cx="${x}" cy="${y}" r="${(+r * 2.6).toFixed(1)}" fill="${c}" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
        }
        return `url('data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SW} ${SH}" width="${SW}" height="${SH}">${o}</svg>`)}')`;
      };
    const stars = [0, 1, 2].map((k) => `<i class="pjs" style="--d:${[2.4, 1.8, 3.2][k]}s;--dl:-${k * 0.9}s;background-image:${starImg(k)}"></i>`).join('');
    const lx = (pr.lens[0] - pr.x) / pr.w,
      ly = (pr.lens[1] - pr.y) / pr.h;
    return `<div class="hs-proj m${houseProj}" aria-hidden="true" style="left:${pc((pr.x - IN.x) / IN.w)};top:${pc((pr.y - IN.y) / IN.h)};width:${pc(pr.w / IN.w)};height:${pc(pr.h / IN.h)}"><i class="pjbeam" style="clip-path:polygon(${pc(lx)} ${pc(ly)}, 22% 0%, 96% 0%)"></i><div class="pjneb">${blobs}</div><div class="pjst">${stars}</div></div>`;
  }
  const houseLit = (z) => (houseLights ? houseLights[z] : true); // (v2.15.6: all on to start with; v2.17.5: as left, kept)
  /* (v2.17.5) the house stays as it was left: each room's light, which blinds and curtains are shut (the shower's is the
     bath's own), the star projector; each explorer their own, kept on this phone (prefs.house, like asleep), through a
     redraw (going to bed) and a restart */
  let houseFor = null,
    houseShut = new Set(),
    houseFan = false; // (v2.17.18) the bedroom's tower fan on
  const houseFanShow = () => $app.querySelectorAll('.hsvg [data-h=fan]').forEach((f) => f.classList.toggle('on', houseFan));
  function houseLoad() {
    if (!store || houseFor === P().id) return;
    houseFor = P().id;
    const h = prefs.house[houseFor] || {};
    houseLights = h.l && h.l.length === ART.HOUSE.NAMES.length ? h.l.slice() : null;
    houseShut = new Set(h.c || []);
    houseProj = h.p || 0;
    houseFan = !!h.f;
    patioShut = houseShut.has('patio');
  }
  function houseKeep() {
    if (!store) return;
    houseShut[patioShut ? 'add' : 'delete']('patio');
    const h = {};
    if (houseLights) h.l = houseLights.slice();
    if (houseShut.size) h.c = [...houseShut];
    if (houseProj) h.p = houseProj;
    if (houseFan) h.f = 1;
    prefs.house[P().id] = h;
    houseFor = P().id;
    save();
  }
  // the blinds and curtains as kept (no animation: they're simply that way)
  function houseBlinds() {
    $app.querySelectorAll('.hsvg [data-h=curtain]').forEach((c) => c.dataset.w !== 'shower' && c.classList.toggle('shut', houseShut.has(c.dataset.w)));
  }
  function houseLightsShow() {
    const scr = $app.querySelector('.hscr');
    if (!scr) return;
    scr.querySelectorAll('.hsvg [data-z], .hs-top [data-z]').forEach((el) => el.classList.toggle('on', houseLit(+el.dataset.z)));
    houseProjShow();
    const ex = scr.querySelector('.hs-ex');
    if (ex) ex.classList.toggle('dim', isNight() && !houseLit(houseArea(st.x, st.fl)));
  }
  // (v2.15.0) the drawing on the loft's easel (v2.15.4: kept on this phone, each explorer their own; not in the save
  // or a backup); none (or a blank page): the child's house
  let easelPic = '',
    easelFor = null;
  const EASEL_KEY = () => 'lhq_easel_' + P().id;
  function easelGet() {
    if (easelFor !== P().id) {
      easelFor = P().id;
      try {
        easelPic = localStorage.getItem(EASEL_KEY()) || '';
      } catch (e) {
        easelPic = '';
      }
    }
    return easelPic;
  }
  function houseEasel() {
    const e = $app.querySelector('.hsvg [data-h=easel]'),
      im = e && e.querySelector('.easel-img');
    if (!im || !easelGet()) return;
    im.setAttribute('href', easelPic);
    e.classList.add('drawn');
  }
  // (v2.16.14) indoors the walking stick stands in the barrel by the door (they take it again going out)
  function houseExplorer(opts) {
    const prof = P(),
      o = Object.assign(drawnOutfit(prof), pinned(prof));
    o.stick = 'none'; // ('none': not even the default twig)
    return ART.explorer(prof.look, o, Object.assign({ view: 'front', mood: prof.lost.length || (prof.lostSt || []).length ? 'sad' : '' }, opts));
  }
  // (v2.17.18) the study's world map: each world finished (every stop memorized), and how many of its stops are
  function houseWorldMap(prof) {
    const done = [],
      pins = [];
    for (let w = 0; w <= GARDEN_W; w++) {
      const ss = S.filter((s) => worldOf(s) === w),
        m = ss.filter((s) => surahDone(s, prof)).length;
      done.push(ss.length > 0 && m === ss.length ? 1 : 0);
      pins.push(m);
    }
    return { done, pins };
  }
  function houseSvg(prof, night) {
    const t = treeArt(treeOpts(prof, treeSeen(prof), night)),
      newest = (slot) => [...prof.items].reverse().filter((id) => ITEM[id] && ITEM[id].slot === slot).slice(0, 4),
      carried = drawnOutfit(prof).stick || 'twig', // (no stick chosen: the twig every explorer has)
      sticks = [...new Set([carried, ...newest('stick')].filter((id) => id && ITEM[id]))].slice(0, 4), // (v2.16.14: the one they carry, put in the barrel indoors)
      bags = newest('bag'),
      yk = night + '|' + (treeKept ? treeKept.key : ''),
      pic = yardPic && yardPic[0] === yk ? yardPic[1] : '',
      wm = houseWorldMap(prof), // (v2.17.18) the study's world map: worlds finished, sūrahs memorized
      key = yk + '|' + sticks + '|' + bags + '|' + !!pic + '|' + wm.done + '|' + wm.pins;
    if (!houseKept || houseKept[0] !== key) houseKept = [key, ART.house({ night, tree: t, sticks, bags, yardPic: pic, wmap: ART.worldMap(wm.done, wm.pins) }), ART.houseParts().top || '', ART.houseParts().proj];
    if (!pic) houseYardPic(yk, night, t);
    return houseKept[1];
  }
  // (v2.15.3) the backyard as the windows see it: drawn once into a picture (My Tree and all), put into every window
  // (it was drawn live in each, moving as the house was panned: slow on phones)
  let yardPic = null,
    yardPicBusy = '';
  function houseYardPic(yk, night, t) {
    if (yardPicBusy === yk) return;
    yardPicBusy = yk;
    const svg = ART.houseYard({ night, tree: t }),
      src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
      im = new Image(),
      done = (url) => {
        yardPicBusy = '';
        yardPic = [yk, url];
        document.querySelectorAll('.hsvg .hyimg').forEach((el) => el.setAttribute('href', url));
      };
    im.onload = () => {
      try {
        const k = 1.25, // (v2.15.5: sharper: My Tree looked blurry through the loft's big window)
          c = document.createElement('canvas');
        c.width = Math.round(im.width * k);
        c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        done(c.toDataURL('image/jpeg', 0.84));
      } catch (e) {
        done(src); // (a browser that won't let a drawing become a picture: the drawing itself, still drawn once)
      }
    };
    im.onerror = () => (yardPicBusy = '');
    im.src = src;
  }
  const houseDots = (fl, z) => houseAreas(fl).map((a) => `<i class="${a.z === z ? 'on' : ''}" data-z="${a.z}">${a.icon}</i>`).join('');
  V.house = () => {
    houseLoad();
    houseMorning(); // (v2.17.18)
    const prof = P(),
      night = isNight(),
      HS = ART.HOUSE;
    if (st.x == null) (st.x = HS.ENTRY.x), (st.fl = 0);
    st.fl = st.fl ? 1 : 0;
    const z = houseArea(st.x, st.fl),
      bed = houseBedAt();
    return `<div class="screen hscr${night ? ' night' : ''}">
    <div class="hs-view"><div class="hs-strip" style="--ww:${HS.IN.w};--wh:${HS.IN.h};--ox:${HS.IN.x};--oy:${HS.IN.y}">${houseSvg(prof, night)}${houseProjLayer()}${
      houseAsleep()
        ? `<div class="hs-ex asleep" data-act="hwakeq" role="button" aria-label="Wake up" style="--ex:${bed.ex.toFixed(1)};--ey:${bed.ey.toFixed(1)};--es:${bed.s.toFixed(4)}"><div class="hs-exin">${ART.explorer(prof.look, sleepWear(prof), { view: 'front', mood: 'sleep' })}</div></div>${ART.houseQuilt()}<div class="hs-zzz" style="--zx:${bed.zx.toFixed(1)};--zy:${bed.zy.toFixed(1)}"><i>z</i><i>z</i><i>Z</i></div>`
        : `<div class="hs-ex${st.face < 0 ? ' left' : ''}" style="--ex:${st.x};--ey:${houseFeet(st.fl)}"><div class="hs-exin">${houseExplorer()}</div></div>`
    }${houseKept ? houseKept[2] : ''}</div></div>
    <div class="hs-bar"><button class="icon-btn" data-act="hout" aria-label="Go out">${ICON.back}</button><div class="hs-ttl"><b>${HS.ICONS[z]} ${HS.NAMES[z]}</b><small>My House</small></div><button class="icon-btn hs-fl" data-act="hfl" data-fl="${st.fl}" aria-label="${st.fl ? 'Go downstairs' : 'Go upstairs'}">${st.fl ? '⬇️' : '⬆️'}</button></div>
    <button class="hs-arr l" data-act="hgo" data-d="-1" aria-label="Walk left">‹</button><button class="hs-arr r" data-act="hgo" data-d="1" aria-label="Walk right">›</button>
    <div class="hs-dots" data-fl="${st.fl}" aria-hidden="true">${houseDots(st.fl, z)}</div>
    <div class="hs-dua" role="dialog" hidden></div>
  </div>`;
  };
  // (v2.15.13) the house's zoom: 1, a floor fills the screen's height; pinched out down to the whole house (both floors,
  // its ceiling to its floor) and no further, pinched in to 2.5 for a close look; kept while the game is open
  let houseZ = 1;
  const houseZMin = () => ART.HOUSE.H / ART.HOUSE.IN.h;
  const houseK = (v) => (v.clientHeight / ART.HOUSE.H) * houseZ;
  // after drawing: the view on the explorer; the room's name and dots follow the view; a duʿā when coming in
  let houseScrollT = 0,
    houseRepaintT = 0;
  function houseScale() {
    const scr = $app.querySelector('.hscr'),
      v = scr && scr.querySelector('.hs-view');
    if (!v) return 1;
    houseZ = Math.max(houseZMin(), Math.min(2.5, houseZ));
    const k = houseK(v); // (a floor fills the screen's height, at the zoom of 1)
    scr.style.setProperty('--hk', k.toFixed(5)); // (everything placed by the house's own units on the screen)
    return k;
  }
  // the view on a spot (the explorer's feet): their floor top to bottom, them in the middle
  function houseCam(v, k, x, y, behavior) {
    const IN = ART.HOUSE.IN; // (the view is the inside only: from IN.x, IN.y)
    v.scrollTo({ left: Math.max(0, (x - IN.x) * k - v.clientWidth / 2), top: Math.max(0, (y - 784 - IN.y) * k), behavior });
  }
  // (v2.15.7) the hall's clock tells the real time: its hands set from the phone's clock, the second hand ticking
  let houseClockT = 0;
  function houseClock() {
    clearInterval(houseClockT);
    const set = () => {
      const cs = $app.querySelectorAll('.hsvg [data-h=clock]'); // (v2.15.10: the hall's, and the bedroom's learning clock)
      if (!cs.length || st.view !== 'house') return clearInterval(houseClockT);
      const d = new Date(),
        sec = d.getSeconds(),
        min = d.getMinutes() + sec / 60,
        hr = (d.getHours() % 12) + min / 60;
      cs.forEach((c) => {
        const turn = (sel, a) => c.querySelector(sel).setAttribute('transform', `rotate(${a.toFixed(1)} ${c.dataset.cx} ${c.dataset.cy})`);
        turn('.hclk-h', hr * 30);
        turn('.hclk-m', min * 6);
        turn('.hclk-s', sec * 6);
      });
    };
    set();
    houseClockT = setInterval(set, 1000);
  }
  function houseMount() {
    const v = $app.querySelector('.hs-view');
    if (!v) return;
    const k = houseScale();
    if (houseAsleep() && !st.look) {
      const b = houseBedAt();
      houseCam(v, k, b.side, houseFeet(1), 'auto');
    } else houseCam(v, k, st.x, houseFeet(st.fl), 'auto');
    houseLabel();
    houseLightsShow();
    setTimeout(() => st.view === 'house' && houseProjMask($app.querySelector('.hs-proj')), 900); // (v2.16.13: the projector's stencil, ahead)
    houseEasel();
    houseClock();
    houseBlinds(); // (v2.17.5: every blind as left, the glass door's too)
    houseFanShow(); // (v2.17.18)
    ['touchstart', 'wheel', 'mousedown'].forEach((t) => v.addEventListener(t, () => houseFollow(false), { passive: true }));
    // (v2.15.13) pinch to zoom the house (out to both floors, in for a close look): the spot between the fingers stays put.
    // (v2.15.14: smooth: while the fingers move the drawn house is only scaled as one picture (the graphics card's
    // work, every frame); let go, it's drawn afresh at its new size, sharp, in one go)
    const strip = v.querySelector('.hs-strip');
    let zg = null, zraf = 0;
    const zStart = (cx, cy) => {
      const r = v.getBoundingClientRect();
      zg = { z0: houseZ, ox: v.scrollLeft + cx - r.left, oy: v.scrollTop + cy - r.top, cx: cx - r.left, cy: cy - r.top, s: 1, dx: 0, dy: 0 };
      strip.style.transformOrigin = `${zg.ox}px ${zg.oy}px`;
      strip.style.willChange = 'transform';
    };
    const zShow = () => {
      zraf = 0;
      if (zg) strip.style.transform = `translate(${zg.dx}px, ${zg.dy}px) scale(${zg.s})`;
    };
    const zMove = (s, dx, dy) => {
      zg.s = Math.max(houseZMin(), Math.min(2.5, zg.z0 * s)) / zg.z0;
      zg.dx = dx;
      zg.dy = dy;
      if (!zraf) zraf = requestAnimationFrame(zShow);
    };
    const zEnd = () => {
      if (!zg) return;
      const g = zg;
      zg = null;
      cancelAnimationFrame(zraf);
      zraf = 0;
      const k0 = houseK(v),
        hx = g.ox / k0,
        hy = g.oy / k0;
      houseZ = g.z0 * g.s;
      const k = houseScale();
      strip.style.transform = '';
      strip.style.willChange = '';
      v.scrollLeft = hx * k - (g.cx + g.dx);
      v.scrollTop = hy * k - (g.cy + g.dy);
      houseLabel();
    };
    const two = (e) => [e.touches[0], e.touches[1]],
      dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY),
      mid = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
    let pinch = null;
    v.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 2) return;
      const t = two(e),
        m = mid(t);
      pinch = { d: dist(t), m };
      zStart(m[0], m[1]);
    }, { passive: true });
    v.addEventListener('touchmove', (e) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const t = two(e),
        m = mid(t);
      zMove(dist(t) / pinch.d, m[0] - pinch.m[0], m[1] - pinch.m[1]);
    }, { passive: false });
    const tEnd = (e) => {
      if (pinch && e.touches.length < 2) {
        pinch = null;
        zEnd();
      }
    };
    v.addEventListener('touchend', tEnd, { passive: true });
    v.addEventListener('touchcancel', tEnd, { passive: true });
    // ctrl + wheel (a trackpad's pinch): the same, drawn afresh once the wheel rests
    let wT = 0;
    v.addEventListener('wheel', (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (!zg) zStart(e.clientX, e.clientY);
      zMove(zg.s * Math.exp(-e.deltaY / 200), 0, 0);
      clearTimeout(wT);
      wT = setTimeout(zEnd, 160);
    }, { passive: false });
    v.addEventListener(
      'scroll',
      () => {
        if (houseScrollT) return;
        houseScrollT = requestAnimationFrame(() => {
          houseScrollT = 0;
          houseLabel();
        });
        // (v2.15.4) once the panning stops: the explorer painted afresh (asleep in bed, phones could lose them)
        clearTimeout(houseRepaintT);
        houseRepaintT = setTimeout(() => $app.querySelectorAll('.hs-ex svg.ex').forEach((x) => {
          x.style.opacity = '0.995';
          requestAnimationFrame(() => (x.style.opacity = ''));
        }), 160);
      },
      { passive: true },
    );
    if (st.enter) {
      st.enter = false;
      setTimeout(() => {
        const m = $app.querySelector('.hsvg .hdua[data-h=mat]');
        if (m && st.view === 'house') houseDua('in', m, false, true);
      }, 450);
    }
  }
  // the room in the middle of the view: its name, its floor's dots; the arrows
  function houseLabel() {
    const scr = $app.querySelector('.hscr'),
      v = scr && scr.querySelector('.hs-view');
    if (!v) return;
    const HS = ART.HOUSE,
      k = houseK(v),
      cx = (v.scrollLeft + v.clientWidth / 2) / k + HS.IN.x,
      cy = (v.scrollTop + v.clientHeight / 2) / k + HS.IN.y,
      fl = cy < HS.Yg ? 1 : 0,
      z = houseArea(cx, fl),
      t = scr.querySelector('.hs-ttl b'),
      name = `${HS.ICONS[z]} ${HS.NAMES[z]}`;
    if (t.textContent !== name) t.textContent = name;
    const dots = scr.querySelector('.hs-dots');
    if (dots.dataset.fl !== String(fl)) (dots.dataset.fl = fl), (dots.innerHTML = houseDots(fl, z));
    dots.querySelectorAll('i').forEach((x) => x.classList.toggle('on', +x.dataset.z === z));
    const A = houseAreas(st.fl),
      i = A.findIndex((a) => a.z === houseArea(st.x, st.fl));
    scr.querySelector('.hs-arr.l').disabled = i === 0 && st.x <= houseStop(A[0]) + 1;
    scr.querySelector('.hs-arr.r').disabled = i === A.length - 1 && st.x >= houseStop(A[A.length - 1]) - 1;
    const fb = scr.querySelector('.hs-fl');
    if (fb && fb.dataset.fl !== String(st.fl)) {
      fb.dataset.fl = st.fl;
      fb.textContent = st.fl ? '⬇️' : '⬆️';
      fb.setAttribute('aria-label', st.fl ? 'Go downstairs' : 'Go upstairs');
    }
  }
  // the way from where the explorer is to x on a floor: along the floor; upstairs round the back of the stairwell's
  // opening; between the floors up or down the stairs (from the foyer's front, in, to the back of the loft)
  function houseRoute(x0, y0, x1, f1) {
    const HS = ART.HOUSE,
      S = HS.STAIRS,
      [h0, h1] = HS.HOLE,
      Fu = houseFeet(1),
      Fg = houseFeet(0),
      top = [S.cx1, S.uB - 2],
      foot = [S.cx0, Fg],
      pts = [];
    if (f1 && x1 > h0 && x1 < h1) x1 = x1 < (h0 + h1) / 2 ? h0 : h1; // (not into the stairwell)
    const lane = (xa, xb, f) => {
      if (f && xa <= h0 && xb >= h1) pts.push([h0, Fu], [h0, S.uB], [h1, S.uB], [h1, Fu]);
      else if (f && xa >= h1 && xb <= h0) pts.push([h1, Fu], [h1, S.uB], [h0, S.uB], [h0, Fu]);
      pts.push([xb, f ? Fu : Fg]);
    };
    const offTop = () => {
      const sd = x1 < S.cx1 ? h0 : h1;
      pts.push([sd, S.uB], [sd, Fu]);
      lane(sd, x1, 1);
    };
    const down = () => (pts.push(top, foot), lane(S.cx0, x1, 0));
    if (y0 > Fu + 6 && y0 < Fg - 6) {
      // (on the stairs)
      if (f1) pts.push(top), offTop();
      else pts.push(foot), lane(S.cx0, x1, 0);
    } else if (y0 <= Fu + 6) {
      if (y0 < Fu - 6) {
        // (at the back of the opening, crossing)
        if (f1) {
          const sd = x1 < x0 ? h0 : h1;
          pts.push([sd, S.uB], [sd, Fu]);
          lane(sd, x1, 1);
        } else down();
      } else if (f1) lane(x0, x1, 1);
      else {
        const sd = x0 < S.cx1 ? h0 : h1;
        lane(x0, sd, 1);
        pts.push([sd, S.uB]);
        down();
      }
    } else if (!f1) lane(x0, x1, 0);
    else pts.push(foot, top), offTop();
    return pts;
  }
  // the explorer walks to x on a floor (fl), facing the way they go; the view follows; the doors on the way open as
  // they go through and shut behind them; then (then)
  let houseWalkT = 0;
  // (v2.15.5) the camera: following the explorer smoothly, frame by frame, on a walk the arrows or the stairs button
  // started (a tap on something leaves the view where it is: the explorer walks into it); a touch on the view stops it
  let houseFollowR = 0;
  function houseFollow(on) {
    cancelAnimationFrame(houseFollowR);
    houseFollowR = 0;
    if (!on || reduceMotion) return;
    const tick = () => {
      const v = $app.querySelector('.hs-view'),
        ex = v && v.querySelector('.hs-ex');
      if (!ex || !houseWalkT) return (houseFollowR = 0);
      const k = houseK(v),
        cs = getComputedStyle(ex);
      v.scrollLeft = parseFloat(cs.left) - v.clientWidth / 2;
      v.scrollTop = parseFloat(cs.top) - 504 * k;
      houseFollowR = requestAnimationFrame(tick);
    };
    houseFollowR = requestAnimationFrame(tick);
  }
  function houseWalkTo(x, fl, then, follow) {
    const scr = $app.querySelector('.hscr'),
      v = scr && scr.querySelector('.hs-view'),
      ex = scr && scr.querySelector('.hs-ex');
    if (!ex) return;
    if (ex.classList.contains('sitting')) {
      // (v2.15.4) up off the sofa first
      ex.classList.remove('sitting');
      ex.querySelector('.hs-exin').innerHTML = houseExplorer();
    }
    const HS = ART.HOUSE,
      k = houseK(v),
      A = houseAreas(fl);
    fl = fl ? 1 : 0;
    x = Math.max(A[0].x0 + 110, Math.min(A[A.length - 1].x1 - 110, x));
    // (a walk already going: on from where the explorer is now)
    let px = st.x,
      py = houseFeet(st.fl);
    if (houseWalkT) {
      const cs = getComputedStyle(ex);
      px = parseFloat(cs.left) / k + HS.IN.x;
      py = parseFloat(cs.top) / k + 280 + HS.IN.y;
    }
    clearTimeout(houseWalkT);
    const pts = houseRoute(px, py, x, fl);
    x = pts[pts.length - 1][0];
    // the doors on the way (and one by where they stop)
    const segs = [[px, py], ...pts],
      on = (y) => (y < HS.Yg ? 1 : 0);
    scr.querySelectorAll('.hdoor').forEach((d) => {
      const dx = +d.dataset.door,
        df = +d.dataset.fl,
        hit = segs.some((p, j) => j && on(p[1]) === df && on(segs[j - 1][1]) === df && (segs[j - 1][0] - dx) * (p[0] - dx) <= 0) || (df === fl && Math.abs(x - dx) < 60);
      if (hit) d.classList.remove('closing'), d.classList.add('open');
    });
    // (v2.16.8) through a side wall's door: the explorer walks on as usual, the wall (its cut edge, the side wall and the
    // door) drawn over them as they pass (.hs-top: .hwtop.x), so they go behind it, not over it
    $app.querySelectorAll('.hs-top .hwtop.x').forEach((g) => g.classList.remove('x'));
    scr.querySelectorAll('.hdoor.open:not(.closing)').forEach((d) => {
      const t = scr.querySelector(`.hs-top .hwtop[data-door="${d.dataset.door}"][data-fl="${d.dataset.fl}"]`);
      if (t && segs.some((p, j) => j && (segs[j - 1][0] - +d.dataset.door) * (p[0] - +d.dataset.door) <= 0)) t.classList.add('x');
    });
    const svg = ex.querySelector('.ex');
    if (svg && pts.some((p) => Math.hypot(p[0] - px, p[1] - py) > 2)) svg.classList.add('walk');
    ex.style.transition = 'none';
    ex.style.setProperty('--ex', px.toFixed(1));
    ex.style.setProperty('--ey', py.toFixed(1));
    void ex.offsetWidth;
    st.x = x;
    st.fl = fl;
    let i = 0;
    const step = () => {
      if (i >= pts.length) {
        houseWalkT = 0;
        if (svg) svg.classList.remove('walk');
        scr.querySelectorAll('.hs-top .hwtop.x').forEach((g) => g.classList.remove('x'));
        scr.querySelectorAll('.hdoor.open:not(.closing)').forEach((d) => {
          if (+d.dataset.fl === fl && Math.abs(x - +d.dataset.door) < 60) return;
          d.classList.add('closing'); // (it swings shut, as it swung open)
          setTimeout(() => d.classList.contains('closing') && d.classList.remove('open', 'closing'), reduceMotion ? 0 : 340);
        });
        houseLabel();
        houseLightsShow();
        if (then && st.view === 'house') then();
        return;
      }
      const [nx, ny] = pts[i++],
        dd = Math.hypot(nx - px, ny - py),
        ms = reduceMotion || dd < 2 ? 0 : Math.round(Math.max(160, Math.min(2600, dd * 1.7)));
      if (Math.abs(nx - px) > 2) {
        st.face = nx < px ? -1 : 1;
        ex.classList.toggle('left', st.face < 0);
      }
      // (v2.15.3) on the stairs: the duʿā for going up or down
      if (Math.abs(ny - py) > 300) {
        const up = ny < py,
          m = scr.querySelector(`.hsvg .hdua[data-h=${up ? 'stairsup' : 'stairsdown'}]`);
        if (m) houseDua(up ? 'up' : 'down', m, true, true);
      }
      // (v2.16.11) through the bathroom's door (upstairs, where the wardrobe meets the bathroom): in, or out
      const bx = ART.HOUSE.COL.R2;
      if (ny < ART.HOUSE.Yg && py < ART.HOUSE.Yg && (px - bx) * (nx - bx) < 0) {
        const m = scr.querySelector('.hsvg .hdua[data-h=bathdoor]');
        if (m) houseDua(nx > bx ? 'bathin' : 'bathout', m, true, true);
      }
      ex.style.transition = ms ? `left ${ms}ms linear, top ${ms}ms linear` : 'none';
      ex.style.setProperty('--ex', nx.toFixed(1));
      ex.style.setProperty('--ey', ny.toFixed(1));
      if (follow && reduceMotion) houseCam(v, k, nx, ny, 'auto');
      px = nx;
      py = ny;
      houseWalkT = setTimeout(step, ms + 20);
    };
    step();
    houseFollow(!!follow);
  }
  // the arrows: on to the next room along the floor; the stairs button: up to the loft, or down to the foyer
  function houseGo(d) {
    sfx.tap();
    houseDuaHide();
    const A = houseAreas(st.fl),
      i = A.findIndex((a) => a.z === houseArea(st.x, st.fl)),
      s0 = houseStop(A[i]),
      j = Math.abs(st.x - s0) > 200 && (d < 0 ? st.x > s0 : st.x < s0) ? i : i + d; // (far from its middle: there first)
    if (j < 0 || j >= A.length) return;
    houseWalkTo(houseStop(A[j]), st.fl, null, true);
  }
  function houseFloor() {
    sfx.tap();
    houseDuaHide();
    const HS = ART.HOUSE;
    if (st.fl) houseWalkTo(HS.STAIRS.cx0 - 260, 0, null, true);
    else houseWalkTo(HS.HOLE[0] - 80, 1, null, true);
  }
  function houseDuaHide() {
    const c = $app.querySelector('.hs-dua');
    if (c) c.hidden = true;
  }
  // a duʿā in its card under the bar, pointing at what was tapped (no transliteration when it's switched off)
  // (v2.16.11) one that came up by itself (coming in, the stairs, the bathroom's door) fades away after a while
  let houseDuaT = 0;
  function houseDua(k, el, noBtn, auto) {
    const card = $app.querySelector('.hs-dua'),
      list = HOUSE_DUA[k];
    if (!card || !list) return;
    clearTimeout(houseDuaT);
    card.classList.remove('fade');
    if (auto)
      houseDuaT = setTimeout(() => {
        card.classList.add('fade');
        houseDuaT = setTimeout(() => {
          card.hidden = true;
          card.classList.remove('fade');
        }, 450);
      }, 6500);
    sfx.chime();
    const btn = !noBtn && { out: ['hout', '🚪 Go out'], clothes: ['hbag', '👕 Get dressed'], sleep: ['hsleep', '😴 Go to sleep'], wake: ['hwake', '☀️ Wake up'], up: ['hfl', '⬆️ Go up'], down: ['hfl', '⬇️ Go down'] }[k],
      go2 = btn ? `<div class="row"><button class="btn go wide" data-act="${btn[0]}">${btn[1]}</button></div>` : '';
    card.innerHTML = `<button class="hd-x" data-act="hdx" aria-label="Close">✕</button>${list.map(([h, ar, tr, en]) => `<div class="hd-one"><div class="hd-h">🤲 ${h}</div><p class="ar" dir="rtl" lang="ar">${ar}</p>${prefs.translit ? `<p class="tr">${tr}</p>` : ''}<p class="en">${en}</p></div>`).join('')}${go2}`;
    card.hidden = false;
    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
    const r = el.getBoundingClientRect(),
      c = card.getBoundingClientRect();
    card.style.setProperty('--tx', Math.max(8, Math.min(92, ((r.left + r.width / 2 - c.left) / c.width) * 100)).toFixed(1) + '%');
  }
  // (v2.16.11) a door's thickness: a board along its free edge (the side away from its hinge), its own colour a shade
  // darker, outlined like everything else; shown only open (turned toward you, its edge shows)
  function houseDoorEdge(b) {
    try {
      const bb = b.getBBox(),
        r = b.dataset.hinge === 'r',
        t = Math.max(18, Math.min(44, bb.width * 0.11)),
        big = [...b.querySelectorAll('rect, path')]
          .filter((e) => /^#[0-9a-f]{6}$/i.test(e.getAttribute('fill') || ''))
          .map((e) => [e, e.getBBox()])
          .sort((p, q) => q[1].width * q[1].height - p[1].width * p[1].height)[0],
        base = big ? big[0].getAttribute('fill') : '#c98d4e',
        sh = '#' + [1, 3, 5].map((j) => Math.round(parseInt(base.slice(j, j + 2), 16) * 0.74 + [58, 36, 99][(j - 1) / 2] * 0.26).toString(16).padStart(2, '0')).join(''),
        x = r ? bb.x - t : bb.x + bb.width;
      b.insertAdjacentHTML('beforeend', `<g class="hdedge"><rect x="${x.toFixed(1)}" y="${(bb.y + 2).toFixed(1)}" width="${t.toFixed(1)}" height="${(bb.height - 4).toFixed(1)}" rx="3" fill="${sh}" stroke="#2b2340" stroke-width="2.6"/><rect x="${(x + t * 0.3).toFixed(1)}" y="${(bb.y + 10).toFixed(1)}" width="${(t * 0.18).toFixed(1)}" height="${(bb.height - 20).toFixed(1)}" fill="#fff" opacity=".25"/></g>`);
    } catch (e) {}
  }
  // a tap on anything in the house: it moves at once (each kind its own way, with its sound), the explorer walks over to
  // it, and then the duʿā, or the screen it opens
  function houseTap(b) {
    const k = b.dataset.h,
      fx = b.dataset.fx || 'hop',
      v = $app.querySelector('.hs-view'),
      strip = v && v.querySelector('.hs-strip');
    houseDuaHide();
    if (k === 'switch' || k === 'bedlamp' || k === 'desklamp' || k === 'floorlamp') {
      // (v2.14.8) a room's light switch: that room's lights on or off (v2.14.12: its reading or bedside lamp too)
      const z = +b.dataset.z;
      if (!houseLights) houseLights = ART.HOUSE.NAMES.map((_, j) => houseLit(j));
      houseLights[z] = !houseLights[z];
      sfx.tap();
      houseLightsShow();
      houseKeep();
    } else if (k === 'fan' || k === 'fanremote') {
      // (v2.17.18) the tower fan (or its remote): blowing and turning side to side, or off (kept, like the lights)
      houseFan = !houseFan;
      (houseFan ? sfx.whoosh : sfx.tap)();
      houseFanShow();
      houseKeep();
    } else if (k === 'proj') {
      // (v2.16.7) the star projector: nebula, stars, both, off (kept while the game is open)
      houseProj = (houseProj + 1) % 4;
      (houseProj ? sfx.chime : sfx.tap)();
      houseProjShow();
      houseKeep();
    } else if (fx === 'curtain') {
      // (v2.14.12) curtains: drawn across, or open again (both of a window's together)
      const shut = !b.classList.contains('shut');
      $app.querySelectorAll(`.hsvg [data-h=curtain][data-w="${b.dataset.w}"]`).forEach((c) => (c.classList.add('tog'), c.classList.toggle('shut', shut)));
      if (b.dataset.w === 'patio') patioShut = shut; // (v2.15.6: the glass door's blind, the same seen from the backyard)
      if (b.dataset.w !== 'shower') houseShut[shut ? 'add' : 'delete'](b.dataset.w), houseKeep();
      sfx.rustle();
    } else if (fx === 'tent') {
      houseTent(b);
    } else if (k === 'stove') {
      // (v2.15.4) the hob: its burners on (blue flames, a glow) or off, the knobs turned
      sfx.tap();
      b.classList.toggle('on');
      if (b.classList.contains('on')) sfx.whoosh();
    } else if (fx === 'drink') {
      sfx.tap();
    } else if (k === 'patio') {
      // (v2.15.3) the sliding glass door: it slides open, and the explorer goes out into the backyard
      sfx.open();
      b.classList.add('isopen');
    } else if (fx === 'eat') {
      sfx.tap();
    } else if (k === 'brush') {
      // (v2.14.12) a toothbrush: toothpaste on it, and the explorer brushes their teeth (when they get there)
      sfx.rustle();
      b.classList.add('pasted', 'fx-scrub');
      setTimeout(() => b.classList.remove('fx-scrub'), 900);
    } else if (fx === 'open' || fx === 'slide' || fx === 'doors') {
      // (v2.14.8) a door or a drawer: open (what's inside shows), and shut again with another tap (v2.14.11: the
      // wardrobe's doors too: open at first, shut with a tap)
      (sfx[HOUSE_SND[fx]] || sfx.tap)();
      if (fx === 'open' && !b.querySelector('.hdedge')) houseDoorEdge(b);
      if (fx === 'doors') b.classList.add('tog'), b.classList.toggle('shut');
      else b.classList.toggle('isopen');
      // (v2.16.8) a drawer pulled out comes forward: drawn over the drawer below it (and whatever else is under it)
      if (fx === 'slide' && b.classList.contains('isopen') && b.parentNode) b.parentNode.appendChild(b);
    } else if (!HOUSE_DUA_AT[k] && !['journal', 'mushaf', 'tree', 'easel', 'scrap'].includes(k) && k !== 'bed') {
      (sfx[HOUSE_SND[fx]] || sfx.tap)();
      if (fx === 'pop') {
        // (v2.14.12) a bubble pops, or floats up first and pops up there
        const up = Math.random() < 0.5;
        b.classList.add(up ? 'fx-float' : 'fx-pop');
        setTimeout(() => b.classList.remove('fx-float', 'fx-pop'), 5000);
      } else {
        b.classList.remove('fx-' + fx);
        void b.getBoundingClientRect();
        b.classList.add('fx-' + fx);
        clearTimeout(b._fxT);
        b._fxT = setTimeout(() => b.classList.remove('fx-' + fx), 1800);
      }
    } else sfx.tap();
    // where it is in the house (which floor): the explorer stops beside it, on the near side (the side they come from)
    // (a window or the glass door holds the wide backyard picture, clipped: measured by its frame)
    const r = (b.querySelector('.hyimg') ? b.querySelector('rect') : b).getBoundingClientRect(),
      sr = strip.getBoundingClientRect(),
      HS = ART.HOUSE,
      k2 = houseK(v),
      ox = (r.left + r.width / 2 - sr.left) / k2 + HS.IN.x,
      oy = (r.top + r.height / 2 - sr.top) / k2 + HS.IN.y,
      fl = oy < HS.Yg ? 1 : 0,
      from = fl === st.fl ? st.x : fl ? HS.STAIRS.cx1 : HS.STAIRS.cx0,
      seat = ['sofa', 'armchair', 'chair'].includes(k),
      to = seat ? ox : fl === st.fl && Math.abs(ox - st.x) < 70 ? st.x : ox > from ? ox - 64 : ox + 64;
    const ret = () => ({ view: 'house', x: st.x, fl: st.fl, face: st.face });
    const then = () => {
      if (fx === 'eat') return houseDua('eat', b, true, true), houseEat(b); // (v2.16.14: its duʿā too)
      if (fx === 'drink') return houseDua('eat', b, true, true), houseEat(b, '💧'); // (v2.15.4: a drink of water)
      if (k === 'wdoor' && !b.classList.contains('shut')) return houseDua('clothes', b); // (v2.16.14: the wardrobe opened)
      if (k === 'plant') return houseWaterPlant(b);
      if (k === 'tub') return houseBath();
      if (seat) return houseSit(b);
      if (k === 'ride' || k === 'toy') return housePlay(b);
      if (k === 'brush') return houseBrush(b);
      if (k === 'stick' || k === 'bag') return houseWear(b.dataset.id);
      if (k === 'bed') return houseDua(houseAsleep() ? 'wake' : 'sleep', b);
      if (HOUSE_DUA_AT[k]) return houseDua(HOUSE_DUA_AT[k], b);
      if (k === 'journal') return journalTrip(b, { w: inGarden ? GARDEN_W : Math.max(0, worldOf(S[P().at] || S[0])), ret: ret() }); // (v2.16.0)
      if (k === 'mushaf') return go('mushaf', { i: Math.max(0, Math.min(S.length - 1, P().at || 0)), p: 0, sel: null, ret: ret() });
      if (k === 'tree') return openTree(ret());
      if (k === 'easel') return go('easel', { ret: ret() });
      if (k === 'scrap') return scrapTrip(b, ret()); // (v2.16.0)
      if (k === 'patio') return houseYardTrip(ret());
    };
    if (houseAsleep()) then(); // (asleep: nobody walks)
    else if (['switch', 'bedlamp', 'desklamp', 'floorlamp', 'proj'].includes(k) || fx === 'curtain') return; // (v2.15.5: switched from where you are)
    else houseWalkTo(to, fl, then);
  }
  // (v2.15.0) the loft's easel, full screen: a page to draw on with a marker, a paintbrush, a crayon, a pencil, an eraser
  // and a paint bucket, in twelve colours; 🗑️ for a fresh page. What's drawn stays on the easel while the game is open
  // (not kept: next time it's the child's house again).
  const EZ_TOOLS = [
    ['marker', 'Marker', `<g transform="rotate(35)"><rect x="-6" y="-22" width="12" height="30" rx="3" fill="#9b82ff" stroke="#2b2340" stroke-width="2"/><rect x="-6" y="-24" width="12" height="8" rx="2" fill="#fff" stroke="#2b2340" stroke-width="2"/><path d="M-5 8 h10 l-2 10 h-6z" fill="#7a5cd8" stroke="#2b2340" stroke-width="2"/></g>`],
    ['brush', 'Brush', `<g transform="rotate(35)"><rect x="-3" y="-24" width="6" height="26" rx="3" fill="#c98d4e" stroke="#2b2340" stroke-width="1.8"/><rect x="-5" y="2" width="10" height="6" fill="#c9d2e3" stroke="#2b2340" stroke-width="1.8"/><path d="M-5 8 q5 14 0 18 q5 -4 5 0 q0 -4 5 0 q-5 -4 0 -18z" fill="#3d7be0" stroke="#2b2340" stroke-width="1.8"/></g>`],
    ['crayon', 'Crayon', `<g transform="rotate(35)"><rect x="-6" y="-20" width="12" height="28" rx="2" fill="#ef4b4b" stroke="#2b2340" stroke-width="2"/><rect x="-6" y="-12" width="12" height="12" fill="#fff" opacity=".7"/><path d="M-6 8 l6 12 l6 -12z" fill="#ef4b4b" stroke="#2b2340" stroke-width="2"/></g>`],
    ['pencil', 'Pencil', `<g transform="rotate(35)"><rect x="-5" y="-22" width="10" height="28" fill="#ffd23f" stroke="#2b2340" stroke-width="2"/><rect x="-5" y="-26" width="10" height="6" rx="2" fill="#ff8fbf" stroke="#2b2340" stroke-width="2"/><path d="M-5 6 l5 14 l5 -14z" fill="#f2d3a6" stroke="#2b2340" stroke-width="2"/><path d="M-1.6 16 l1.6 4 l1.6 -4z" fill="#2b2340"/></g>`],
    ['eraser', 'Eraser', `<g transform="rotate(-20)"><rect x="-14" y="-9" width="28" height="18" rx="4" fill="#ff8fbf" stroke="#2b2340" stroke-width="2"/><rect x="-14" y="-9" width="10" height="18" rx="3" fill="#7fc8ff" stroke="#2b2340" stroke-width="2"/></g>`],
    ['fill', 'Fill', `<g><path d="M-14 -6 l12 -12 l16 16 l-12 12z" fill="#c9d2e3" stroke="#2b2340" stroke-width="2"/><path d="M-2 -18 q-10 -8 -14 2" fill="none" stroke="#2b2340" stroke-width="2"/><path d="M14 0 q6 8 0 14 q-6 -6 0 -14z" fill="#3fae6a" stroke="#2b2340" stroke-width="1.6"/></g>`],
  ];
  EZ_TOOLS.push(['shape', 'Shapes', '<g fill="none" stroke="#2b2340" stroke-width="2"><rect x="-17" y="-8" width="16" height="16" rx="2" fill="#7fd8ff"/><circle cx="9" cy="-10" r="8" fill="#ffd23f"/><path d="M8 0L17 14H-1Z" fill="#ff8fbf" stroke-linejoin="round"/></g>']); // (v2.17.13)
  // (v2.16.2) Undo's curved arrow (Redo: the same, mirrored); the buttons are icons only, all in one row
  const EZ_UNDO = ['#2b2340', '#3d7be0'].map((c, j) => `<path d="M-6 -14 L-17 -4 L-6 6 M-16 -4 H6 Q17 -4 17 7 Q17 18 6 18 H-4" fill="none" stroke="${c}" stroke-width="${j ? 3.4 : 8}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  const EZ_COLS = ['#2b2340', '#ffffff', '#ef4b4b', '#ff8a3d', '#ffd23f', '#3fae6a', '#7fd8ff', '#3d7be0', '#9b82ff', '#ff8fbf', '#8a5a35', '#9aa6b8'];
  const EZ_PAPER = '#fffaf0';
  let ezTool = 'marker',
    ezCol = '#ef4b4b';
  V.easel = () => `<div class="screen ezscr">${bar('🎨 My drawing', `Scrapbook ${scrapGet().length} of ${SB_MAX}`, 'ret', '<button class="icon-btn ez-save" data-act="ezbook" aria-label="Save in my scrapbook">📒 Save</button><button class="icon-btn" data-act="ezclear" aria-label="A fresh page">🗑️</button>')}
    <div class="ez-stand"><div class="ez-pad"><canvas class="ez-cv" width="600" height="780" aria-label="The drawing"></canvas><svg class="ez-live" viewBox="0 0 600 780" aria-hidden="true"></svg></div></div>
    <div class="ez-box${ezTool === 'shape' ? ' shapes' : ''}">${ezTray()}<div class="ez-tools">${['ezundo', 'ezredo'].map((a, j) => `<button class="ez-t ez-u" data-act="${a}" aria-label="${j ? 'Redo' : 'Undo'}" title="${j ? 'Redo' : 'Undo'}" disabled><svg viewBox="-23 -22 46 46" aria-hidden="true"><g${j ? ' transform="scale(-1 1)"' : ''}>${EZ_UNDO}</g></svg></button>`).join('')}${EZ_TOOLS.map(([k, nm, art]) => `<button class="ez-t${k === ezTool ? ' on' : ''}" data-act="eztool" data-t="${k}" aria-pressed="${k === ezTool}" aria-label="${nm}" title="${nm}"><svg viewBox="-21 -24 42 42" aria-hidden="true">${art}</svg></button>`).join('')}</div>
    <div class="ez-cols">${EZ_COLS.map((c) => `<button class="ez-c${c === ezCol ? ' on' : ''}" data-act="ezcol" data-c="${c}" style="--c:${c}" aria-label="Colour ${c}" aria-pressed="${c === ezCol}"></button>`).join('')}</div></div>
  </div>`;
  function easelFit() {
    const s = $app.querySelector('.ez-stand'),
      pad = s && s.querySelector('.ez-pad');
    if (!pad) return;
    const k = Math.min((s.clientWidth - 24) / 600, (s.clientHeight - 24) / 780);
    pad.style.width = Math.floor(600 * k) + 'px';
    pad.style.height = Math.floor(780 * k) + 'px';
  }
  function easelMount() {
    const cv = $app.querySelector('.ez-cv');
    if (!cv) return;
    easelFit();
    const g = cv.getContext('2d');
    g.fillStyle = EZ_PAPER;
    g.fillRect(0, 0, cv.width, cv.height);
    ezUndo = [];
    ezRedo = [];
    ezVer = 0;
    ezSavedVer = -1;
    if (easelGet()) {
      const im = new Image();
      im.onload = () => g.drawImage(im, 0, 0, cv.width, cv.height);
      im.src = easelPic;
    }
    let last = null;
    const at = (e) => {
      const r = cv.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height];
    };
    let making = null;
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        cv.setPointerCapture(e.pointerId);
      } catch (er) {}
      const p = at(e);
      if (ezTool === 'shape') {
        ezCommit();
        making = { p0: p, moved: false };
        return;
      }
      ezSnap(cv);
      if (ezTool === 'fill') return ezFill(g, p, ezCol) || ezUnsnap();
      last = p;
      ezStroke(g, p, p);
    });
    cv.addEventListener('pointermove', (e) => {
      if (making) {
        const p = at(e);
        if (!making.moved && Math.hypot(p[0] - making.p0[0], p[1] - making.p0[1]) < 14) return;
        making.moved = true;
        ezLive = ezNewShape(ezShapeK, making.p0, p);
        return ezLiveDraw();
      }
      if (!last) return;
      const p = at(e);
      ezStroke(g, last, p);
      last = p;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => cv.addEventListener(t, () => ((last = null), (making = null))));
    ezLive = null;
    ezLiveMount();
  }
  addEventListener('resize', () => st.view === 'easel' && (easelFit(), ezLiveDraw()));
  /* ================= SHAPES ON THE EASEL (v2.17.13) =================
     Shapes (the last tool) pops up a tray: a line, a rectangle, a circle, a triangle, a star, a heart, an arrow, and
     outline or filled. Tapped, the shape floats in the middle of the page (a drag on the page draws one that size),
     in the colour picked: dragged to move it, its corners stretch it (wider, taller: a circle becomes an oval), the
     pills on its top and side slant it, ↻ turns it, ✕ takes it away; a line or an arrow has a handle at each end. A
     tap on the page (or another tool, Save, leaving) puts it down: then it's part of the drawing (Undo takes it back,
     the eraser and the paint bucket work on it). It's drawn in a layer over the page (.ez-live, the page's own units)
     until then. */
  const EZ_STAR = 'M' + [...Array(10).keys()].map((i) => { const a = ((-90 + i * 36) * Math.PI) / 180, q = i % 2 ? 21 : 52; return (q * Math.cos(a)).toFixed(1) + ' ' + (q * Math.sin(a) + 6).toFixed(1); }).join('L') + 'Z';
  const EZ_SHAPES = {
    rect: 'M-50 -50H50V50H-50Z',
    circle: 'M-50 0A50 50 0 1 0 50 0A50 50 0 1 0 -50 0Z',
    tri: 'M0 -50L50 50H-50Z',
    star: EZ_STAR,
    heart: 'M0 46C-62 6 -50 -52 0 -24C50 -52 62 6 0 46Z',
  };
  const EZ_KINDS = [
    ['line', 'A line', '<path d="M-14 12L14 -12"/>'],
    ['rect', 'A rectangle', '<rect x="-14" y="-11" width="28" height="22" rx="2"/>'],
    ['circle', 'A circle', '<circle r="13"/>'],
    ['tri', 'A triangle', '<path d="M0 -13L14 12H-14Z"/>'],
    ['star', 'A star', '<path d="M0 -15L4 -5L15 -5L6 2L10 13L0 6L-10 13L-6 2L-15 -5L-4 -5Z"/>'],
    ['heart', 'A heart', '<path d="M0 13C-16 2 -14 -12 0 -5C14 -12 16 2 0 13Z"/>'],
    ['arrow', 'An arrow', '<path d="M-14 0H12M4 -8L13 0L4 8"/>'],
  ];
  let ezPrevTool = 'marker', // (v2.17.15: the tool before Shapes, back to it when Shapes is tapped again)
    ezShapeK = 'rect',
    ezSolid = true,
    ezLive = null, // the shape floating over the page: { k, col, fill, cx, cy, w, h, r, kx, ky } or a line's { k, col, p1, p2 }
    ezGrab = null;
  const ezLineK = (k) => k === 'line' || k === 'arrow';
  const ezIcon = (p, solid) => `<svg viewBox="-20 -20 40 40" aria-hidden="true"><g fill="${solid ? '#3d7be0' : 'none'}" stroke="#2b2340" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${p}</g></svg>`;
  const ezTray = () =>
    `<div class="ez-tray">${EZ_KINDS.map(([k, nm, p]) => `<button class="ez-t${k === ezShapeK ? ' on' : ''}" data-act="ezshape" data-k="${k}" aria-label="${nm}">${ezIcon(p, ezSolid && !ezLineK(k))}</button>`).join('')}<i></i>` +
    `<button class="ez-t${ezSolid ? '' : ' on'}" data-act="ezsolid" data-f="0" aria-label="Outline">${ezIcon('<rect x="-12" y="-12" width="24" height="24" rx="3"/>', false)}</button><button class="ez-t${ezSolid ? ' on' : ''}" data-act="ezsolid" data-f="1" aria-label="Filled">${ezIcon('<rect x="-12" y="-12" width="24" height="24" rx="3"/>', true)}</button></div>`;
  function ezTrayPaint() {
    const t = $app.querySelector('.ez-tray');
    if (!t) return;
    t.querySelectorAll('[data-act=ezshape]').forEach((x) => {
      x.classList.toggle('on', x.dataset.k === ezShapeK);
      const g = x.querySelector('g');
      if (g) g.setAttribute('fill', ezSolid && !ezLineK(x.dataset.k) ? '#3d7be0' : 'none');
    });
    t.querySelectorAll('[data-act=ezsolid]').forEach((x) => x.classList.toggle('on', (x.dataset.f === '1') === ezSolid));
  }
  // a new shape: from a to b (a drag), or of its usual size round a (a tap in the tray)
  function ezNewShape(k, a, b) {
    if (ezLineK(k)) return { k, col: ezCol, p1: b ? a.slice() : [a[0] - 110, a[1] + 110], p2: b ? b.slice() : [a[0] + 110, a[1] - 110] };
    const box = b ? [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])] : [220, 220];
    return { k, col: ezCol, fill: ezSolid, cx: b ? (a[0] + b[0]) / 2 : a[0], cy: b ? (a[1] + b[1]) / 2 : a[1], w: Math.max(30, box[0]), h: Math.max(30, box[1]), r: 0, kx: 0, ky: 0 };
  }
  // its frame: placed, turned and slanted (scaled too: the path's -50..50 to its width and height)
  function ezMat(L, scaled) {
    const m = new DOMMatrix().translate(L.cx, L.cy).rotate(L.r).multiply(new DOMMatrix([1, Math.tan((L.ky * Math.PI) / 180), Math.tan((L.kx * Math.PI) / 180), 1, 0, 0]));
    return scaled ? m.scale(L.w / 100, L.h / 100) : m;
  }
  const ezArrowHead = (L) => {
    const a = Math.atan2(L.p2[1] - L.p1[1], L.p2[0] - L.p1[0]),
      len = Math.min(64, Math.hypot(L.p2[0] - L.p1[0], L.p2[1] - L.p1[1]) * 0.45),
      q = (d) => [L.p2[0] - len * Math.cos(a + d), L.p2[1] - len * Math.sin(a + d)];
    return [q(0.5), q(-0.5)];
  };
  function ezLiveDraw() {
    const svg = $app.querySelector('.ez-live');
    if (!svg) return;
    const L = ezLive;
    if (!L) return void (svg.innerHTML = '');
    const u = 600 / (svg.getBoundingClientRect().width || 375), // (page units in one screen pixel: handles the same size on any screen)
      f = (v) => v.toFixed(1),
      hit = (r) => `<circle r="${f(r * u)}" fill="transparent" stroke="none"/>`, // (v2.17.14: a finger-sized touch area round each handle)
      knob = (x, y, h, r) => `<g data-h="${h}" transform="translate(${f(x)} ${f(y)})">${hit(26)}<circle r="${f((r || 13) * u)}" fill="#fff" stroke="#3d7be0" stroke-width="${f(4 * u)}"/></g>`,
      badge = (x, y, h, bg, fg, t) => `<g data-h="${h}" transform="translate(${f(x)} ${f(y)})">${hit(26)}<circle r="${f(17 * u)}" fill="${bg}" stroke="rgba(0,0,0,.2)" stroke-width="${f(2.4 * u)}"/><text y="${f(8 * u)}" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="${f(24 * u)}" fill="${fg}">${t}</text></g>`,
      away = (p, c, d) => {
        const dx = p[0] - c[0],
          dy = p[1] - c[1],
          k = d / (Math.hypot(dx, dy) || 1);
        return [p[0] + dx * k, p[1] + dy * k];
      };
    let o = '';
    if (ezLineK(L.k)) {
      const head = L.k === 'arrow' ? ezArrowHead(L).map((q) => `M${f(L.p2[0])} ${f(L.p2[1])}L${f(q[0])} ${f(q[1])}`).join('') : '',
        mid = [(L.p1[0] + L.p2[0]) / 2, (L.p1[1] + L.p2[1]) / 2];
      o += `<path data-h="move" d="M${f(L.p1[0])} ${f(L.p1[1])}L${f(L.p2[0])} ${f(L.p2[1])}" stroke="transparent" stroke-width="${f(36 * u)}"/>` +
        `<path d="M${f(L.p1[0])} ${f(L.p1[1])}L${f(L.p2[0])} ${f(L.p2[1])}${head}" fill="none" stroke="${L.col}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>` +
        knob(L.p1[0], L.p1[1], 'p1', 15) + knob(L.p2[0], L.p2[1], 'p2', 15);
      const xb = away(L.p1, mid, 34 * u);
      o += badge(xb[0], xb[1], 'x', '#fff', '#ef4b4b', '✕');
    } else {
      const m = ezMat(L, true),
        mt = `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map((v) => v.toFixed(4)).join(' ')})`,
        P = (x, y) => {
          const q = m.transformPoint({ x, y });
          return [q.x, q.y];
        },
        c = [L.cx, L.cy],
        cs = [P(-50, -50), P(50, -50), P(50, 50), P(-50, 50)],
        top = P(0, -50),
        right = P(50, 0),
        rot = away(top, c, 46 * u),
        xb = away(cs[0], c, 30 * u),
        ang = (a, b) => ((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI).toFixed(1),
        pill = (p, a, h) => `<g data-h="${h}" transform="translate(${f(p[0])} ${f(p[1])}) rotate(${a})">${hit(24)}<rect x="${f(-19 * u)}" y="${f(-11 * u)}" width="${f(38 * u)}" height="${f(22 * u)}" rx="${f(11 * u)}" fill="#3d7be0" stroke="#fff" stroke-width="${f(3 * u)}"/><path d="M${f(-10 * u)} 0H${f(10 * u)}M${f(-5 * u)} ${f(-5 * u)}L${f(-10 * u)} 0L${f(-5 * u)} ${f(5 * u)}M${f(5 * u)} ${f(-5 * u)}L${f(10 * u)} 0L${f(5 * u)} ${f(5 * u)}" fill="none" stroke="#fff" stroke-width="${f(2.6 * u)}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
      o += `<path data-h="move" d="${EZ_SHAPES[L.k]}" transform="${mt}" fill="${L.fill ? L.col : 'transparent'}" stroke="${L.col}" stroke-width="12" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` +
        `<path d="${EZ_SHAPES.rect}" transform="${mt}" fill="none" stroke="#3d7be0" stroke-width="${f(2.4 * u)}" stroke-dasharray="${f(9 * u)} ${f(7 * u)}" vector-effect="non-scaling-stroke" pointer-events="none"/>` +
        `<path d="M${f(top[0])} ${f(top[1])}L${f(rot[0])} ${f(rot[1])}" stroke="#3d7be0" stroke-width="${f(3 * u)}" pointer-events="none"/>` +
        cs.map((q, j) => knob(q[0], q[1], 'c' + j)).join('') + pill(top, ang(cs[0], cs[1]), 'sx') + pill(right, ang(cs[1], cs[2]), 'sy') +
        badge(rot[0], rot[1], 'rot', '#3d7be0', '#fff', '↻') + badge(xb[0], xb[1], 'x', '#fff', '#ef4b4b', '✕');
    }
    svg.innerHTML = o;
  }
  // a handle held: the shape follows the finger (listening on the page while it's held: the layer is drawn afresh)
  function ezLiveMount() {
    const svg = $app.querySelector('.ez-live'),
      cv = $app.querySelector('.ez-cv');
    if (!svg || !cv) return;
    ezLiveDraw();
    const at = (e) => {
      const r = cv.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height];
    };
    const move = (e) => {
      const g = ezGrab,
        L = ezLive;
      if (!g || !L || e.pointerId !== g.id) return;
      const p = at(e),
        dx = p[0] - g.p0[0],
        dy = p[1] - g.p0[1],
        L0 = g.L0;
      if (g.h === 'move') {
        if (ezLineK(L.k)) (L.p1 = [L0.p1[0] + dx, L0.p1[1] + dy]), (L.p2 = [L0.p2[0] + dx, L0.p2[1] + dy]);
        else (L.cx = L0.cx + dx), (L.cy = L0.cy + dy);
      } else if (g.h === 'p1' || g.h === 'p2') L[g.h] = p;
      else if (g.h[0] === 'c') {
        // a corner: as wide and tall as the finger is from the middle (in the shape's own slanted, turned frame)
        const q = ezMat(L0, false).inverse().transformPoint({ x: p[0], y: p[1] });
        L.w = Math.max(24, Math.abs(q.x) * 2);
        L.h = Math.max(24, Math.abs(q.y) * 2);
      } else if (g.h === 'sx' || g.h === 'sy') {
        // a pill: slanted sideways (the top one) or up and down (the side one), at most 55°
        const q = new DOMMatrix().translate(L0.cx, L0.cy).rotate(L0.r).inverse().transformPoint({ x: p[0], y: p[1] }),
          deg = (v) => Math.max(-55, Math.min(55, (Math.atan(v) * 180) / Math.PI));
        if (g.h === 'sx') L.kx = deg((-2 * q.x) / L0.h);
        else L.ky = deg((2 * q.y) / L0.w);
      } else if (g.h === 'rot') {
        // ↻: turned to face the finger (snapping straight near 0°, 90°, 180°, 270°)
        let a = (Math.atan2(p[1] - L0.cy, p[0] - L0.cx) * 180) / Math.PI + 90;
        const sn = Math.round(a / 90) * 90;
        if (Math.abs(a - sn) < 6) a = sn;
        L.r = a;
      }
      ezLiveDraw();
    };
    const up = (e) => {
      if (!ezGrab || (e && e.pointerId !== ezGrab.id)) return;
      ezGrab = null;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    };
    svg.addEventListener('pointerdown', (e) => {
      const h = e.target.closest && e.target.closest('[data-h]');
      if (!h || !ezLive) return;
      e.preventDefault();
      e.stopPropagation();
      if (h.dataset.h === 'x') {
        ezLive = null;
        sfx.pop();
        return ezLiveDraw();
      }
      ezGrab = { id: e.pointerId, h: h.dataset.h, p0: at(e), L0: JSON.parse(JSON.stringify(ezLive)) };
      try {
        svg.parentNode.setPointerCapture(e.pointerId); // (v2.17.14)
      } catch (er) {}
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    });
  }
  // the floating shape onto the page: part of the drawing now (Undo takes it back)
  function ezCommit() {
    const L = ezLive,
      cv = $app.querySelector('.ez-cv');
    if (!L) return;
    ezLive = null;
    ezGrab = null;
    ezLiveDraw();
    if (!cv) return;
    ezSnap(cv);
    const g = cv.getContext('2d');
    g.save();
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 12;
    g.strokeStyle = g.fillStyle = L.col;
    g.beginPath();
    if (ezLineK(L.k)) {
      g.moveTo(L.p1[0], L.p1[1]);
      g.lineTo(L.p2[0], L.p2[1]);
      if (L.k === 'arrow') ezArrowHead(L).forEach((q) => (g.moveTo(L.p2[0], L.p2[1]), g.lineTo(q[0], q[1])));
      g.stroke();
    } else {
      const path = new Path2D();
      path.addPath(new Path2D(EZ_SHAPES[L.k]), ezMat(L, true));
      if (L.fill) g.fill(path);
      g.stroke(path);
    }
    g.restore();
    sfx.tap();
  }
  // a stroke from a to b: a marker (bold), a paintbrush (wide, soft-edged), a crayon (waxy specks), a pencil (thin),
  // the eraser (the paper again)
  function ezStroke(g, a, b) {
    const c = ezTool === 'eraser' ? EZ_PAPER : ezCol;
    g.save();
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = g.fillStyle = c;
    if (ezTool === 'crayon') {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.max(1, Math.ceil(d / 2));
      g.globalAlpha = 0.6;
      for (let i = 0; i <= n; i++) {
        const x = a[0] + ((b[0] - a[0]) * i) / n,
          y = a[1] + ((b[1] - a[1]) * i) / n;
        for (let j = 0; j < 6; j++) g.fillRect(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 14, 2.6, 2.6);
      }
    } else {
      g.lineWidth = { marker: 12, brush: 24, pencil: 3, eraser: 44 }[ezTool] || 12;
      if (ezTool === 'brush') (g.shadowColor = c), (g.shadowBlur = 8);
      if (ezTool === 'pencil') g.globalAlpha = 0.9;
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0] + 0.01, b[1]);
      g.stroke();
    }
    g.restore();
  }
  // the paint bucket: the shape tapped (all of the colour touching it, near enough) filled
  function ezFill(g, p, col) {
    const W = g.canvas.width,
      H = g.canvas.height,
      img = g.getImageData(0, 0, W, H),
      d = img.data,
      x0 = Math.max(0, Math.min(W - 1, Math.floor(p[0]))),
      y0 = Math.max(0, Math.min(H - 1, Math.floor(p[1]))),
      i0 = (y0 * W + x0) * 4,
      t = [d[i0], d[i0 + 1], d[i0 + 2]],
      c = [1, 3, 5].map((j) => parseInt(col.slice(j, j + 2), 16));
    if (Math.abs(t[0] - c[0]) + Math.abs(t[1] - c[1]) + Math.abs(t[2] - c[2]) < 10) return false;
    const near = (i) => Math.abs(d[i] - t[0]) + Math.abs(d[i + 1] - t[1]) + Math.abs(d[i + 2] - t[2]) < 120,
      seen = new Uint8Array(W * H),
      stack = [y0 * W + x0];
    while (stack.length) {
      const q = stack.pop();
      if (seen[q]) continue;
      seen[q] = 1;
      const i = q * 4;
      if (!near(i)) continue;
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
      const x = q % W;
      if (x > 0) stack.push(q - 1);
      if (x < W - 1) stack.push(q + 1);
      if (q >= W) stack.push(q - W);
      if (q < W * (H - 1)) stack.push(q + W);
    }
    g.putImageData(img, 0, 0);
    sfx.splash();
    return true;
  }
  function easelSave() {
    const cv = $app.querySelector('.ez-cv');
    if (!cv) return;
    ezCommit(); // (v2.17.13)
    // (a blank page: nothing kept, the easel shows the child's house again)
    const blank = ezBlank(cv);
    easelGet();
    easelPic = blank ? '' : cv.toDataURL('image/png');
    try {
      if (easelPic) localStorage.setItem(EASEL_KEY(), easelPic);
      else localStorage.removeItem(EASEL_KEY());
    } catch (e) {} // (storage full: it stays on the easel while the game is open)
  }
  // (v2.16.0) the easel's Undo and Redo (the page before each stroke, fill or fresh page; at most EZ_STEPS back), and
  // 📒 Save: the drawing becomes a page of the scrapbook
  const EZ_STEPS = 15;
  let ezUndo = [],
    ezRedo = [],
    ezVer = 0, // (each change: a new version; saved in the scrapbook as ezSavedVer, so the same one isn't saved twice)
    ezSavedVer = -1;
  function ezSnap(cv) {
    ezUndo.push(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height));
    if (ezUndo.length > EZ_STEPS) ezUndo.shift();
    ezRedo = [];
    ezVer++;
    ezUR();
  }
  function ezUnsnap() {
    ezUndo.pop(); // (a fill that changed nothing)
    ezUR();
  }
  function ezUR() {
    const u = $app.querySelector('[data-act=ezundo]'),
      r = $app.querySelector('[data-act=ezredo]');
    if (u) u.disabled = !ezUndo.length;
    if (r) r.disabled = !ezRedo.length;
  }
  function ezStep(back) {
    const cv = $app.querySelector('.ez-cv'),
      from = back ? ezUndo : ezRedo,
      to = back ? ezRedo : ezUndo;
    if (!cv || !from.length) return;
    const g = cv.getContext('2d');
    to.push(g.getImageData(0, 0, cv.width, cv.height));
    g.putImageData(from.pop(), 0, 0);
    ezVer++;
    sfx.tap();
    ezUR();
  }
  // nothing drawn: the page all paper
  function ezBlank(cv) {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data,
      pc = [1, 3, 5].map((j) => parseInt(EZ_PAPER.slice(j, j + 2), 16));
    for (let i = 0; i < d.length; i += 16) if (Math.abs(d[i] - pc[0]) + Math.abs(d[i + 1] - pc[1]) + Math.abs(d[i + 2] - pc[2]) > 12) return false;
    return true;
  }
  function ezToBook() {
    const cv = $app.querySelector('.ez-cv');
    if (!cv) return;
    ezCommit(); // (v2.17.13)
    if (ezBlank(cv)) return sfx.boop(), toast('🎨 Draw something first!');
    if (ezSavedVer === ezVer) return toast('📒 It’s in your scrapbook already');
    const pages = scrapGet();
    if (pages.length >= SB_MAX) {
      sfx.boop();
      const m = document.getElementById('modal');
      m.innerHTML = `<div class="card sbfull"><button class="cardx" data-act="cno" aria-label="Close">✕</button><div class="h2">📒 Your scrapbook is full</div><p class="saveinfo">Take a page out to save this one.</p>
      <div class="row"><button class="btn go wide" data-act="ezopenbook">📒 Open it</button><button class="btn wide" data-act="cno">Keep drawing</button></div></div>`;
      m.classList.add('show');
      return;
    }
    pages.push({ img: cv.toDataURL('image/jpeg', 0.8), st: [] });
    if (!scrapPut()) {
      pages.pop();
      return toast('No room on this phone to keep it');
    }
    ezSavedVer = ezVer;
    sfx.chime();
    toast('📒 Saved in your scrapbook!');
    const sub = $app.querySelector('.ezscr .bar-title small');
    if (sub) sub.textContent = `Scrapbook ${pages.length} of ${SB_MAX}`;
  }
  /* ================= MY SCRAPBOOK (v2.16.0) =================
     On the study's desk. Its pages are drawings saved from the easel (📒 Save; at most SB_MAX, and only while the phone's
     storage keeps room for the game's own save: SB_ROOM; empty, the easel's own
     drawing is page 1); the drawer at the
     bottom holds the explorer's stickers: tap one and it lands on the page, to drag anywhere and turn (↻), never
     bigger or smaller; ✕ takes it off. 🧽 takes every sticker off the page, 🗑️ takes the page out. Kept on this phone,
     each explorer their own (localStorage lhq_scrap_<id>, like the easel's drawing: not in the save, backups or links). */
  const SB_MAX = 20, // (v2.17.2: was 10)
    SB_PER = 40; // stickers on one page, at most
  const SCRAP_KEY = () => 'lhq_scrap_' + P().id;
  const sb01 = (v) => (isFinite(v) ? Math.max(0.04, Math.min(0.96, v)) : 0.5);
  let scrapPages = null,
    scrapFor = null,
    sbSel = -1, // the sticker picked on the page (its handles show)
    sbOpen = false; // the drawer pulled up
  function scrapGet() {
    if (scrapFor !== P().id || !scrapPages) {
      scrapFor = P().id;
      try {
        const v = JSON.parse(localStorage.getItem(SCRAP_KEY()) || '[]');
        scrapPages = (Array.isArray(v) ? v : [])
          .filter((pg) => pg && typeof pg.img === 'string' && /^data:image\//.test(pg.img))
          .slice(0, SB_MAX)
          .map((pg) => ({ img: pg.img, st: (Array.isArray(pg.st) ? pg.st : []).filter((x) => Array.isArray(x) && STICKER[x[0]]).slice(0, SB_PER).map((x) => [x[0], sb01(+x[1]), sb01(+x[2]), Math.round(+x[3] || 0) % 360]) }));
      } catch (e) {
        scrapPages = [];
      }
    }
    // nothing in it (or every page taken out): the easel's own drawing is page 1
    if (!scrapPages.length) scrapPages.push({ img: 'data:image/svg+xml,' + encodeURIComponent(ART.easelDraw()), st: [] });
    return scrapPages;
  }
  // (v2.17.2) the scrapbook never fills the phone's storage (about 5 million characters for the whole game): it stops
  // where the game's save still has a good million to grow in (a save that fails is lost without a word)
  const SB_ROOM = 4e6;
  function lsUsed(skip) {
    let n = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k !== skip) n += k.length + (localStorage.getItem(k) || '').length;
      }
    } catch (e) {}
    return n;
  }
  function scrapPut() {
    try {
      const json = JSON.stringify(scrapPages || []);
      if (lsUsed(SCRAP_KEY()) + SCRAP_KEY().length + json.length > SB_ROOM) return false;
      localStorage.setItem(SCRAP_KEY(), json);
      return true;
    } catch (e) {
      return false; // (the phone's storage full)
    }
  }
  // the stickers the explorer has (the newest first; not the star badges)
  const sbMine = () => P().stickers.filter((id) => STICKER[id] && !STICKER[id].badge).reverse();
  const SB_ART = {};
  const sbArt = (id) => SB_ART[id] || (SB_ART[id] = ART.sticker(id));
  const sbCell = (id) => `<button class="sb-s" data-act="sbadd" data-id="${id}" aria-label="${STICKER[id].name}">${sbArt(id)}</button>`;
  const sbList = (all) => (all ? sbMine() : sbMine().slice(0, 16)).map(sbCell).join('') || '<p class="sb-no">Win stickers on your quest!</p>';
  const sbSticker = (x, j) => `<div class="sb-st${j === sbSel ? ' sel' : ''}" data-j="${j}" style="left:${(x[1] * 100).toFixed(2)}%;top:${(x[2] * 100).toFixed(2)}%;--r:${x[3]}deg">${sbArt(x[0])}${j === sbSel ? '<span class="sb-rot" data-h="rot" aria-label="Turn">↻</span><span class="sb-x" data-h="x" aria-label="Take off">✕</span>' : ''}</div>`;
  V.scrap = () => {
    const pages = scrapGet(),
      k = Math.max(0, Math.min(pages.length - 1, st.p | 0)),
      pg = pages[k];
    const tools = pg ? '<button class="icon-btn" data-act="sbclear" aria-label="Take the stickers off this page">🧽</button><button class="icon-btn" data-act="sbdel" aria-label="Take this page out">🗑️</button>' : '';
    return `<div class="screen sbscr${pg ? ' hasdr' : ''}">${bar('📒 My Scrapbook', `Page ${k + 1} of ${pages.length}`, 'ret', tools)}
    <div class="sb-stage"><div class="sb-book"><div class="sb-pg${pg ? '' : ' empty'}" data-k="${k}">${pg ? `<img src="${pg.img}" alt="Drawing ${k + 1}" draggable="false"><div class="sb-sts">${pg.st.map(sbSticker).join('')}</div>` : ''}</div><div class="sb-rings" aria-hidden="true">${'<i></i>'.repeat(9)}</div></div></div>
    ${pages.length > 1 ? `<div class="sb-nav"><button class="sb-arr" data-act="sbpage" data-d="-1" aria-label="The page before"${k ? '' : ' disabled'}>‹</button><span class="sb-dots">${pages.map((_, j) => `<i class="${j === k ? 'on' : ''}"></i>`).join('')}</span><button class="sb-arr" data-act="sbpage" data-d="1" aria-label="The next page"${k < pages.length - 1 ? '' : ' disabled'}>›</button></div>` : ''}
    ${pg ? `<div class="sb-dr${sbOpen ? ' open' : ''}"><button class="sb-hd" data-act="sbdrawer" aria-expanded="${sbOpen}"><i class="sb-grip"></i><b><span class="sb-ar" aria-hidden="true"></span> My stickers</b><small>${sbMine().length}</small></button><div class="sb-list">${sbList(sbOpen)}</div></div>` : ''}
  </div>`;
  };
  function scrapFit() {
    const s = $app.querySelector('.sb-stage'),
      pg = s && s.querySelector('.sb-pg');
    if (!pg) return;
    const k = Math.min((s.clientWidth - 40) / 600, (s.clientHeight - 16) / 780);
    pg.style.width = Math.floor(600 * k) + 'px';
    pg.style.height = Math.floor(780 * k) + 'px';
  }
  addEventListener('resize', () => st.view === 'scrap' && scrapFit());
  // (v2.16.0) opening a book (the scrapbook; the journal, from the desk or the map's button): like going into the house
  // or the Garden, lighter and quicker: what was tapped pops up, a warm paper glow spreads from it with a few sparkles,
  // and the book settles in (.opening on its screen, once)
  function bookTrip(el, open, sel, sparks) {
    const swap = () => {
      open();
      const sc = $app.querySelector(sel);
      if (!sc || reduceMotion) return;
      sc.classList.add('opening');
      setTimeout(() => sc.classList.remove('opening'), 700);
    };
    if (reduceMotion || !el || document.body.classList.contains('busy')) return swap();
    sfx.whoosh();
    const r = el.getBoundingClientRect(),
      ov = document.createElement('div');
    document.body.classList.add('busy');
    el.classList.add('sbpop');
    ov.className = 'gtrip sbtrip in';
    ov.style.setProperty('--gx', r.left + r.width / 2 + 'px');
    ov.style.setProperty('--gy', r.top + r.height / 2 + 'px');
    ov.innerHTML = '<i class="gt-glow"></i>' + (sparks || ['⭐', '💛', '✨', '🌸', '⭐', '✨']).map((c, j) => `<b style="--j:${j};--dx:${Math.round(Math.cos(j * 1.05) * 130)}px;--dy:${Math.round(Math.sin(j * 1.05) * 130)}px">${c}</b>`).join('');
    document.body.appendChild(ov);
    setTimeout(() => {
      document.body.classList.remove('busy');
      el.classList.remove('sbpop');
      swap();
      requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('done')));
      setTimeout(() => ov.remove(), 800);
    }, 620);
  }
  function scrapTrip(el, ret) {
    sbSel = -1;
    sbOpen = false;
    bookTrip(el, () => go('scrap', { p: 0, ret }), '.sbscr');
  }
  const journalTrip = (el, params) => bookTrip(el, () => go('journal', params), '.jscr', ['🔎', '⭐', '✨', '🍃', '⭐', '✨']);
  // the stickers on the page drawn again (one picked, put on, moved, taken off)
  function sbPaint() {
    const pg = $app.querySelector('.sb-pg'),
      box = pg && pg.querySelector('.sb-sts'),
      page = pg && scrapGet()[+pg.dataset.k];
    if (box && page) box.innerHTML = page.st.map(sbSticker).join('');
  }
  // (v2.17.2) the drawer's list: one row tall when down, up to about half the screen when up; its height springs
  // between the two (a tap), or follows a finger on the handle
  function sbRows(list, all) {
    if (all && !list.dataset.all) (list.innerHTML = sbList(true)), (list.dataset.all = 1); // (down, only the first few are drawn)
    const c = list.querySelector('.sb-s, .sb-no'),
      cs = getComputedStyle(list),
      one = Math.ceil((c ? c.offsetHeight : 50) + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom));
    return [one, Math.max(one, Math.min(Math.round(innerHeight * 0.46), list.scrollHeight))];
  }
  function sbDrawer(open, still) {
    sbOpen = open;
    const dr = $app.querySelector('.sb-dr');
    if (!dr) return;
    const list = dr.querySelector('.sb-list'),
      [lo, hi] = sbRows(list, open);
    dr.classList.toggle('still', !!still);
    dr.classList.toggle('open', open);
    dr.querySelector('.sb-hd').setAttribute('aria-expanded', open);
    list.style.height = (open ? hi : lo) + 'px';
    if (!open) list.scrollTop = 0;
    // room under the page for the drawer when it's down (the page arrows clear of it)
    if (still) dr.parentNode.style.paddingBottom = dr.offsetHeight - (open ? hi : lo) + lo + 'px';
  }
  function scrapMount() {
    const pg = $app.querySelector('.sb-pg'),
      hd = $app.querySelector('.sb-hd');
    if (hd && !hd._sb) sbDrawer(sbOpen, true); // (its size first: the page fits above it)
    scrapFit();
    // the drawer: a tap pops it up or down; a finger on its handle pulls it up or down (it follows), and let go it
    // springs the way it was going (v2.17.2)
    if (hd && !hd._sb) {
      hd._sb = 1;
      const list = hd.parentNode.querySelector('.sb-list');
      let g = null;
      hd.addEventListener('pointerdown', (e) => {
        const [lo, hi] = sbRows(list, true);
        g = { y0: e.clientY, h0: list.offsetHeight, lo, hi, moved: false, ly: e.clientY };
        try {
          hd.setPointerCapture(e.pointerId);
        } catch (er) {}
      });
      hd.addEventListener('pointermove', (e) => {
        if (!g) return;
        const dy = e.clientY - g.y0;
        if (!g.moved && Math.abs(dy) < 6) return;
        if (!g.moved) (g.moved = true), hd.parentNode.classList.add('drag');
        g.ly = e.clientY;
        list.style.height = Math.max(g.lo, Math.min(g.hi, g.h0 - dy)) + 'px';
      });
      const end = () => {
        if (!g) return;
        const was = g;
        g = null;
        if (!was.moved) return;
        hd._sw = Date.now();
        hd.parentNode.classList.remove('drag');
        const dy = was.ly - was.y0, // (the way the finger went, a little is enough; hardly moved: the nearer end)
          open = dy < -24 ? true : dy > 24 ? false : list.offsetHeight > (was.lo + was.hi) / 2;
        if (open !== sbOpen) sfx.whoosh();
        sbDrawer(open);
      };
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => hd.addEventListener(t, end));
    }
    if (!pg || pg._sb || pg.classList.contains('empty')) return;
    pg._sb = 1;
    let drag = null;
    const page = () => scrapGet()[+pg.dataset.k];
    pg.addEventListener('pointerdown', (e) => {
      const pp = page(),
        el = e.target.closest('.sb-st'),
        h = e.target.closest('[data-h]');
      if (!pp) return;
      if (sbOpen) sbDrawer(false);
      if (!el) {
        if (sbSel >= 0) (sbSel = -1), sbPaint();
        return;
      }
      e.preventDefault();
      const j = +el.dataset.j,
        x = pp.st[j];
      if (!x) return;
      if (h && h.dataset.h === 'x' && j === sbSel) {
        pp.st.splice(j, 1);
        sbSel = -1;
        scrapPut();
        sfx.pop();
        return sbPaint();
      }
      if (sbSel !== j) {
        sbSel = j;
        sfx.tap();
        sbPaint();
      }
      const r = pg.getBoundingClientRect(),
        cx = r.left + x[1] * r.width,
        cy = r.top + x[2] * r.height;
      drag = h && h.dataset.h === 'rot' ? { j, rot: true, cx, cy, a0: Math.atan2(e.clientY - cy, e.clientX - cx), r0: x[3] } : { j, dx: e.clientX - cx, dy: e.clientY - cy };
      try {
        pg.setPointerCapture(e.pointerId);
      } catch (er) {}
    });
    pg.addEventListener('pointermove', (e) => {
      const pp = page(),
        x = drag && pp && pp.st[drag.j];
      if (!x) return;
      const r = pg.getBoundingClientRect();
      if (drag.rot) x[3] = Math.round(drag.r0 + ((Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx) - drag.a0) * 180) / Math.PI) % 360;
      else (x[1] = sb01((e.clientX - drag.dx - r.left) / r.width)), (x[2] = sb01((e.clientY - drag.dy - r.top) / r.height));
      const el = pg.querySelector(`.sb-st[data-j="${drag.j}"]`);
      if (!el) return;
      el.style.left = (x[1] * 100).toFixed(2) + '%';
      el.style.top = (x[2] * 100).toFixed(2) + '%';
      el.style.setProperty('--r', x[3] + 'deg');
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) =>
      pg.addEventListener(t, () => {
        if (!drag) return;
        drag = null;
        scrapPut();
      }),
    );
  }
  // a sticker from the drawer: on the page (in the middle, picked, to move and turn), and the drawer goes down
  function sbAdd(id) {
    const pg = $app.querySelector('.sb-pg'),
      pp = pg && scrapGet()[+pg.dataset.k];
    if (!pp || !STICKER[id]) return;
    if (pp.st.length >= SB_PER) return sfx.boop(), toast('This page is full of stickers!');
    pp.st.push([id, 0.5, 0.42, 0]);
    sbSel = pp.st.length - 1;
    if (!scrapPut()) {
      pp.st.pop();
      sbSel = -1;
      return toast('No room on this phone to keep it');
    }
    sfx.pop();
    sbDrawer(false);
    sbPaint();
  }
  /* ================= LISTEN MODE (v2.18.0, first called Car mode) =================
     A music player for revision on the way (the speaker on the map; the view is still called 'car'). Each sūrah is ONE
     continuous recording, its reciter's own Basmalah joined on the front (Quran.com's whole-sūrah recordings:
     audio/listen-<reciter>/; the live California one from its own files; built by
     tools/build_car_audio.py). The rest of the game keeps the EveryAyah recordings. Its own player plays whole files
     one after another (no timer: a phone keeps playing with the screen off or the app in the background), and the
     phone's media controls (lock screen, notification, car and headphone buttons) play, pause, skip, seek.
     The playlist is a sheet pulled up over the cover (it follows the finger, like a phone's notification shade);
     its picker is a card like Who's playing; ticks choose what plays this time; rows drag into a new order (this
     time only; v2.18.5: in Custom, every sūrah, its ticks and order kept and synced). Repeat all / one / off, shuffle,
     pictures that follow each āyah (and the seek bar while dragged), dim. (v2.18.4: no minute marks.) The look follows the game's theme. */
  const WHEEL_IC = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 15H13L22 8V32L13 25H7Z" fill="#ffd23f" stroke="#2b2340" stroke-width="2.6" stroke-linejoin="round"/><path d="M27 14Q31 20 27 26M31 10Q38 20 31 30" fill="none" stroke="#2b2340" stroke-width="5" stroke-linecap="round"/><path d="M27 14Q31 20 27 26M31 10Q38 20 31 30" fill="none" stroke="#4a8cff" stroke-width="2.4" stroke-linecap="round"/></svg>';
  // each reciter's Listen folder; (v2.18.2) the live California one from its original whole-sūrah recordings
  // (continuous; the game's own copies are laid out āyah by āyah)
  const LISTEN_OF = { alafasy: 'alafasy', 'alafasy-california': 'alafasy-live', 'husary-muallim': 'husary-muallim', minshawi: 'minshawi', abdulbasit: 'abdulbasit' };
  const carId = () => (LISTEN_OF[reciter().id] ? reciter().id : 'alafasy');
  const carRec = () => 'listen-' + LISTEN_OF[carId()];
  const carRn = () => (RECITERS.find((r) => r.id === carId()) || { name: 'Mishary Rashid Alafasy' }).name;
  const carAudio = new Audio();
  carAudio.preload = 'auto';
  // (v2.18.2) in the page, so the phone treats it as a player (its notification, the lock screen)
  carAudio.setAttribute('aria-hidden', 'true');
  carAudio.style.display = 'none';
  document.body.appendChild(carAudio);
  const car = { on: false, order: [], off: new Set(), i: 0, dim: false, pl: false, seeking: false, seekT: 0, tok: 0, url: '', dragged: false, saved: new Set(), savedFor: '', dling: new Set(), onlySaved: false };
  // the sūrahs of the playlist chosen (the muṣḥaf's order: An-Naba' first; a saved one, its own order)
  function carPool(l) {
    const prof = P();
    l = l || prefs.car.list;
    // (v2.18.2) the muṣḥaf's order: An-Naba' first, An-Nās last; the Garden's passages where they stand in it
    const mus = (a) => a.slice().sort((p, q) => carAt(p) - carAt(q));
    // (v2.18.5) Custom: every sūrah (Juz ʿAmma and the Garden's), the chosen ones first in their order
    if (l === 'custom') {
      const on = carCustom().map((n) => BYN[n]).filter((s) => s && !s.asma);
      return [...on, ...mus([...J, ...CAR_GARDEN()]).filter((s) => !on.includes(s))];
    }
    if (l === 'garden') return mus(CAR_GARDEN());
    if (l === 'all') return mus(J);
    return mus([...J, ...CAR_GARDEN()].filter((s) => (l === 'mem' ? surahDone(s, prof) : !!prof.prog[s.n] && !surahDone(s, prof))));
  }
  // the playlist in playing order (shuffled if asked). Ticks choose which play this time: all ticked to start, and a
  // new playlist ticks all again. Again: the one playing keeps its place, or stops when it left the list
  function carOrder(again, keepTicks) {
    const cur = car.on ? car.order[car.i] : null;
    let o = carPool().map((s) => s.n);
    if (prefs.car.shuffle) for (let k = o.length - 1; k > 0; k--) { const j = (Math.random() * (k + 1)) | 0; [o[k], o[j]] = [o[j], o[k]]; }
    car.order = o;
    if (prefs.car.list === 'custom') {
      // (v2.18.5) Custom's ticks are its choice, kept: the chosen first (in their order, even shuffled), the rest unticked
      const on = carCustom();
      if (!prefs.car.shuffle) car.order = o = [...on.filter((n) => o.includes(n)), ...o.filter((n) => !on.includes(n))];
      car.off = new Set(o.filter((n) => !on.includes(n)));
    } else if (!keepTicks) car.off.clear();
    if (again) {
      const k = cur == null ? -1 : o.indexOf(cur);
      if (k >= 0) car.i = k;
      else if (car.on) carHalt();
    }
  }
  // the next ticked sūrah from here (d: 1 on, -1 back; round: past the end to the start), or -1
  function carStep(d, round) {
    const n = car.order.length;
    for (let k = 1; k <= n; k++) {
      let j = car.i + d * k;
      if (round) j = ((j % n) + n) % n;
      else if (j < 0 || j >= n) return -1;
      if (!car.off.has(car.order[j]) && (!car.onlySaved || car.saved.has(car.order[j]))) return j;
    }
    return -1;
  }
  const carFirst = () => Math.max(0, car.order.findIndex((nn) => !car.off.has(nn) && (!car.onlySaved || car.saved.has(nn))));
  const carPlaying = () => car.order.filter((nn) => !car.off.has(nn));
  // (v2.18.5) Custom: the explorer's own choice of sūrahs, in their order, kept and synced (profile.carLists' first
  // place; a list saved in v2.18.0–4's places opens as it)
  const carCustom = () => ((P().carLists || []).find((c) => c && c.s && c.s.length) || { s: [] }).s.slice();
  function carKeepCustom() {
    if (prefs.car.list !== 'custom') return;
    const prof = P(),
      sel = car.order.filter((n) => !car.off.has(n)),
      old = carCustom(),
      s = prefs.car.shuffle ? [...old.filter((n) => sel.includes(n)), ...sel.filter((n) => !old.includes(n))] : sel; // (shuffled, the order stays as chosen)
    const t = Date.now();
    prof.carLists = [{ name: 'Custom', s, t }, { name: '', s: [], t }, { name: '', s: [], t }];
    save();
  }
  const carAt = (s) => (s.garden ? s.sura : s.n) * 1000 + (s.from || 1); // (a stop's place in the muṣḥaf)
  const CAR_GARDEN = () => S.filter((s) => s.garden && !s.asma && !s.silent); // (v2.18.2) the Hidden Garden's recited stops
  const CAR_LISTS = [['mem', 'Memorized', '🌿'], ['now', 'In progress', '📖'], ['all', 'All Juz ʿAmma', '📚'], ['garden', 'Hidden Garden', '🗝️'], ['custom', 'Custom', '⭐']];
  const carListName = (l) => (CAR_LISTS.find((x) => x[0] === l) || [, 'Memorized'])[1];
  const carLight = () => !isNight();
  const carTime = (t) => (isFinite(t) ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '0:00');
  const ln = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const LOOP = 'M4 11V9Q4 7 6 7H19M16 4L19 7L16 10M20 13V15Q20 17 18 17H5M8 20L5 17L8 14';
  const CAR_IC = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.4 5.2L19 12L8.4 18.8Z" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.4" y="5" width="3.8" height="14" rx="1.4" fill="currentColor"/><rect x="13.8" y="5" width="3.8" height="14" rx="1.4" fill="currentColor"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.6" y="6" width="2.6" height="12" rx="1.1" fill="currentColor"/><path d="M13 12L19.4 6.6V17.4Z M7.6 12L13.8 6.6V17.4Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="16.8" y="6" width="2.6" height="12" rx="1.1" fill="currentColor"/><path d="M11 12L4.6 6.6V17.4Z M16.4 12L10.2 6.6V17.4Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln('M3 7H7Q10 7 12 12T17 17H21M3 17H7Q9 17 10 15.4M14 8.6Q15 7 17 7H21M18 4L21 7L18 10M18 14L21 17L18 20') + '</svg>',
    noshuffle: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln('M3 7H7Q10 7 12 12T17 17H21M3 17H7Q9 17 10 15.4M14 8.6Q15 7 17 7H21') + '</svg>',
    rep_all: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln(LOOP) + '</svg>',
    rep_one: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln(LOOP) + '<text x="12" y="14.6" text-anchor="middle" font-size="7.6" font-weight="900" font-family="Baloo 2, sans-serif" fill="currentColor">1</text></svg>',
    rep_off: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln('M3 12H19M15 8L19 12L15 16') + ln('M3 6.5H11M3 17.5H11', 1.6) + '</svg>',
    list: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln('M3 6H16M3 11H12M3 16H9M17 9V17') + '<circle cx="15" cy="17.4" r="2.4" fill="none" stroke="currentColor" stroke-width="2"/>' + ln('M17 9L21 8') + '</svg>',
    dim: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2.6" width="12" height="18.8" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="11" r="2.6" fill="currentColor" opacity=".55"/>' + ln('M10 18H14') + '</svg>',
    save: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln('M12 4V15M7 10.6L12 15.6L17 10.6M5 20H19') + '</svg>',
    pics: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.6" width="18" height="14.8" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8.6" cy="9.6" r="1.8" fill="currentColor"/>' + ln('M4 17L9.6 12.4L13 15.2L16 12.6L20.4 16.4') + '</svg>',
    all: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>' + ln('M7.6 12.2L10.8 15.4L16.6 8.8', 2.4) + '</svg>',
    dl: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln('M12 5V15M7.5 10.8L12 15.3L16.5 10.8M6 19H18', 2.2) + '</svg>',
    grip: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln('M5 9H19M5 15H19', 2.2) + '</svg>',
    tick: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ln('M6.5 12.5L10.5 16.5L17.5 8.5', 2.8) + '</svg>',
  };
  function carRows() {
    if (!car.order.length) return `<p class="car-none">${prefs.car.list === 'mem' ? 'No sūrahs memorized yet: try All Juz ʿAmma.' : 'Nothing in progress right now.'}</p>`;
    return car.order
      .map((nn, i) => {
        const s = BYN[nn];
        return `<div class="car-row" data-n="${nn}"><button class="car-go" data-act="carat" data-i="${i}"><span class="car-th" style="--sc:${s.color}">${s.icon}</span><span class="car-tx"><b>${s.name}</b><small>${s.garden ? `Sūrah ${s.sura}${s.from ? `:${s.from}${s.ayat.length > 1 ? '–' + (s.from + s.ayat.length - 1) : ''}` : ''}` : `Sūrah ${s.n}`} · ${s.ayat.length} āyāt</small></span></button><button class="car-dl" data-act="cardlrow" data-n="${nn}" aria-label="Download ${s.name}">${CAR_IC.dl}</button><button class="car-chk" data-act="carsel" data-n="${nn}" aria-label="Play ${s.name} this time">${CAR_IC.tick}</button><span class="car-grip" aria-label="Drag to move">${CAR_IC.grip}</span></div>`;
      })
      .join('');
  }
  V.car = () => {
    if (!car.on || !car.order.length) carOrder(false, true);
    const rn = carRn();
    return `<div class="screen carscr${car.dim ? ' dim' : ''}${car.pl ? ' pl' : ''}${carLight() ? ' light' : ''}${prefs.listenBox ? '' : ' nobox'}">
    <div class="car-top"><button class="icon-btn" data-act="back" data-to="map" aria-label="Back">${ICON.back}</button><div class="car-hd"><b>Listen</b></div><div class="car-tools"><button class="car-i" data-act="cardim" aria-label="Dim the screen">${CAR_IC.dim}</button></div></div>
    <div class="car-main">
      <div class="car-face"><div class="car-art"></div><div class="car-title"></div></div>
      <div class="car-sheet" aria-hidden="${!car.pl}"><div class="car-shead"><i class="car-handle"></i><div class="car-count"><button class="car-pickb" data-act="carpick" aria-label="Choose a playlist">${CAR_IC.list}<b>${esc(carListName(prefs.car.list))}</b><span class="car-caret">▾</span></button><b class="car-cnt"></b><button class="car-i car-all" data-act="carall" aria-label="Tick all or none">${CAR_IC.all}</button></div></div>
        <div class="car-list">${carRows()}</div></div>
    </div>
    <div class="car-mid"><div class="car-ml"><button class="car-i car-plb${car.pl ? ' on' : ''}" data-act="carpl" aria-label="Playlist">${CAR_IC.list}</button></div><button class="car-i car-pics${prefs.car.pics ? ' on' : ''}" data-act="carpics" aria-label="Pictures follow each āyah" aria-pressed="${prefs.car.pics}">${CAR_IC.pics}</button><div class="car-mr">${speedChip()}</div></div>
    <div class="car-seek"><b class="car-big"></b><b class="car-skay"></b><div class="car-track"><input class="car-seek-in" type="range" min="0" max="1000" value="0" aria-label="Seek"></div><div class="car-times"><span class="car-t0">0:00</span><span class="car-t1">0:00</span></div></div>
    <div class="car-ctl"><span class="car-pill" aria-live="polite"></span><button class="car-i car-mix" data-act="carmix" aria-label="Shuffle"></button><button class="car-i car-sk" data-act="carprev" aria-label="Back">${CAR_IC.prev}</button><button class="car-pp" data-act="carplay" aria-label="Play or pause"></button><button class="car-i car-sk" data-act="carnext" aria-label="Next">${CAR_IC.next}</button><button class="car-i car-rep" data-act="carrep" aria-label="Repeat"></button></div>
    <div class="car-dim" data-act="cardim"><div class="car-dim-t"></div><button class="car-pp" data-act="carplay" aria-label="Play or pause"></button><small>Tap to brighten</small></div>
  </div>`;
  };
  const carEl = (q) => $app.querySelector(q);
  function carPop(b) {
    b.classList.remove('pop');
    void b.offsetWidth;
    b.classList.add('pop');
  }
  let pillT = 0;
  function carPill(t) {
    const p = carEl('.car-pill');
    if (!p) return;
    p.textContent = t;
    p.classList.add('on');
    clearTimeout(pillT);
    pillT = setTimeout(() => p.classList.remove('on'), 1400);
  }
  // the playlist sheet: up or down (with its slide), the list kept as it is
  function carSheet(open) {
    car.pl = !!open;
    const scr = carEl('.carscr'),
      sh = carEl('.car-sheet');
    if (!scr) return;
    sh.style.transition = '';
    sh.style.transform = '';
    carEl('.car-face').style.opacity = '';
    scr.classList.toggle('pl', car.pl);
    sh.setAttribute('aria-hidden', !car.pl);
    if (car.pl) {
      const now = sh.querySelector('.car-row.now');
      if (now) now.scrollIntoView({ block: 'nearest' });
    }
  }
  // the list drawn again in place (a new playlist, shuffle, a move): the sheet stays where it is
  function carList() {
    const sh = carEl('.car-sheet');
    if (!sh) return;
    sh.querySelector('.car-list').innerHTML = carRows();
    sh.querySelector('.car-pickb b').textContent = carListName(prefs.car.list);
    carPaint();
  }
  // the sheet following a finger: from the cover (up, to open) or its top or a list scrolled to its top (down, to close)
  function carShade(y0) {
    const sh = carEl('.car-sheet'),
      face = carEl('.car-face'),
      H = sh.offsetHeight + 60, // (its closed place: the CSS's translateY(100% + 60px))
      base = car.pl ? 0 : H;
    let off = base,
      last = y0,
      lt = performance.now(),
      v = 0;
    sh.style.transition = 'none';
    return {
      move(y) {
        const now = performance.now();
        v = (y - last) / Math.max(1, now - lt);
        last = y;
        lt = now;
        off = Math.max(0, Math.min(H, base + (y - y0)));
        sh.style.transform = `translateY(${off}px)`;
        face.style.opacity = (0.25 + 0.75 * (off / H)).toFixed(2);
        carEl('.carscr').classList.add('shading');
      },
      end() {
        carEl('.carscr').classList.remove('shading');
        carSheet(v < -0.35 ? true : v > 0.35 ? false : off < H / 2);
      },
    };
  }
  // (v2.18.3) the cover following a finger sideways: far enough (or flicked), it slides off and the next (left) or
  // previous (right) sūrah slides in from the other side; not far enough, it springs back
  function carSwipe(x0) {
    const face = carEl('.car-face');
    let dx = 0,
      last = x0,
      lt = performance.now(),
      v = 0;
    face.style.transition = 'none';
    return {
      x: 1,
      move(x) {
        const now = performance.now();
        v = (x - last) / Math.max(1, now - lt);
        last = x;
        lt = now;
        dx = x - x0;
        face.style.transform = `translateX(${dx}px)`;
        face.style.opacity = (1 - Math.min(0.6, Math.abs(dx) / 420)).toFixed(2);
      },
      end() {
        const go = car.order.length > 1 && (Math.abs(dx) > 80 || Math.abs(v) > 0.5) && Math.sign(dx || v) === Math.sign(v || dx);
        face.style.transition = 'transform 0.22s ease-in, opacity 0.22s';
        if (!go) {
          face.style.transform = '';
          face.style.opacity = '';
          return;
        }
        const d = dx < 0 ? 1 : -1;
        face.style.transform = `translateX(${d * -110}%)`;
        face.style.opacity = '0';
        setTimeout(() => {
          carSkip(d, true);
          const f = carEl('.car-face');
          if (!f) return;
          f.style.transition = 'none';
          f.style.transform = `translateX(${d * 70}%)`;
          void f.offsetWidth;
          f.style.transition = 'transform 0.3s cubic-bezier(0.2, 0.9, 0.25, 1), opacity 0.3s';
          f.style.transform = '';
          f.style.opacity = '';
        }, 220);
      },
    };
  }
  function carMount() {
    const scr = carEl('.carscr');
    if (!scr) return;
    carScan(); // (v2.18.7: which of the playlist are saved: the rows' ⬇)
    const inp = carEl('.car-seek-in'),
      sk = carEl('.car-seek'),
      main = carEl('.car-main'),
      list = carEl('.car-list'),
      sh = carEl('.car-sheet');
    // dragging the seek bar: it thickens, the time shows big and the āyah over its right end; with pictures on, the
    // cover shows that āyah; the recording moves when let go
    const drag = () => {
      car.seeking = true;
      sk.classList.add('scrub');
      car.seekT = carAudio.duration ? (inp.value / 1000) * carAudio.duration : 0;
      const big = sk.querySelector('.car-big');
      big.textContent = carTime(car.seekT);
      big.style.left = (inp.value / 10).toFixed(1) + '%';
      carPaint();
    };
    carPaint();
    if (main._car) return; // (drawn again in place, morphKids keeps the elements: their listeners are there already)
    main._car = 1;
    inp.addEventListener('pointerdown', drag);
    inp.addEventListener('input', drag);
    inp.addEventListener('change', () => {
      if (carAudio.duration) carAudio.currentTime = (inp.value / 1000) * carAudio.duration;
      car.seeking = false;
      sk.classList.remove('scrub');
      carPaint();
    });
    // the shade: a pointer on the cover or the sheet's top; touches on the list when it's at its top
    let sd = null,
      sy = 0,
      sx = 0,
      sid = null;
    main.addEventListener('pointerdown', (e) => {
      if (e.button || e.target.closest('.car-list,.car-grip')) return;
      if (!car.pl && e.target.closest('.car-sheet')) return;
      sy = e.clientY;
      sx = e.clientX;
      sid = e.pointerId;
      sd = null;
    });
    main.addEventListener('pointermove', (e) => {
      if (e.pointerId !== sid) return;
      const dx = e.clientX - sx,
        dy = e.clientY - sy;
      if (!sd && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
        // (v2.18.3) the way it first moves decides: sideways on the cover, a swipe to the next or previous sūrah
        sd = Math.abs(dx) > Math.abs(dy) && !car.pl ? carSwipe(sx) : carShade(sy);
        try {
          main.setPointerCapture(e.pointerId);
        } catch (er) {}
      }
      if (sd) sd.move(sd.x ? e.clientX : e.clientY);
    });
    const up = (e) => {
      if (e.pointerId !== sid) return;
      sid = null;
      if (sd) {
        sd.end();
        sd = null;
        car.dragged = true;
        setTimeout(() => (car.dragged = false), 60);
      }
    };
    main.addEventListener('pointerup', up);
    main.addEventListener('pointercancel', up);
    main.addEventListener('click', (e) => car.dragged && (e.stopPropagation(), e.preventDefault()), true);
    let ty = 0,
      td = null;
    list.addEventListener('touchstart', (e) => ((ty = e.touches[0].clientY), (td = null)), { passive: true });
    list.addEventListener(
      'touchmove',
      (e) => {
        if (car.moving) return;
        const y = e.touches[0].clientY;
        if (!td && list.scrollTop <= 0 && y - ty > 8) td = carShade(ty);
        if (td) {
          e.preventDefault();
          td.move(y);
        }
      },
      { passive: false },
    );
    list.addEventListener('touchend', () => td && (td.end(), (td = null)));
    // a row dragged by its grip into a new place (this time only; saved only by Save as a playlist)
    sh.addEventListener('pointerdown', (e) => {
      const gr = e.target.closest('.car-grip');
      if (!gr) return;
      e.preventDefault();
      carMove(gr.parentNode, e);
    });
  }
  function carMove(row, e) {
    const list = carEl('.car-list'),
      rows = [...list.querySelectorAll('.car-row')],
      from = rows.indexOf(row),
      h = row.offsetHeight,
      y0 = e.clientY,
      s0 = list.scrollTop,
      id = e.pointerId;
    let to = from,
      py = y0,
      raf = 0;
    car.moving = true;
    row.classList.add('moving');
    try {
      row.setPointerCapture(id);
    } catch (er) {}
    const place = () => {
      const dy = py - y0 + (list.scrollTop - s0);
      row.style.transform = `translateY(${dy}px)`;
      to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / h)));
      rows.forEach((r, k) => {
        if (r === row) return;
        r.style.transform = k > from && k <= to ? `translateY(${-h}px)` : k < from && k >= to ? `translateY(${h}px)` : '';
      });
    };
    const roll = () => {
      const r = list.getBoundingClientRect(),
        sp = py < r.top + 44 ? -8 : py > r.bottom - 44 ? 8 : 0;
      if (sp) {
        list.scrollTop += sp;
        place();
      }
      raf = requestAnimationFrame(roll);
    };
    raf = requestAnimationFrame(roll);
    const mv = (ev) => ev.pointerId === id && ((py = ev.clientY), place());
    const end = (ev) => {
      if (ev.pointerId !== id) return;
      cancelAnimationFrame(raf);
      row.removeEventListener('pointermove', mv);
      row.removeEventListener('pointerup', end);
      row.removeEventListener('pointercancel', end);
      car.moving = false;
      if (to !== from) {
        const cur = car.order[car.i],
          [nn] = car.order.splice(from, 1);
        car.order.splice(to, 0, nn);
        car.i = Math.max(0, car.order.indexOf(cur));
        sfx.tap();
        carKeepCustom();
      }
      const st0 = list.scrollTop;
      carList();
      list.scrollTop = st0;
    };
    row.addEventListener('pointermove', mv);
    row.addEventListener('pointerup', end);
    row.addEventListener('pointercancel', end);
  }
  // what's playing, the seek bar, the buttons' state (in place: the screen isn't drawn again)
  function carPaint() {
    const scr = carEl('.carscr');
    if (!scr) return;
    const nn = car.order[car.i],
      s = car.on && BYN[nn],
      show = s || BYN[car.order[carFirst()]],
      playing = car.on && !carAudio.paused,
      T = show && TIM[carRec()] && TIM[carRec()][show.n],
      t = car.seeking ? car.seekT : carAudio.currentTime || 0,
      dur = car.on ? carAudio.duration || 0 : 0,
      k = s && T ? (t < T[0][0] - 0.05 ? -1 : Math.max(0, T.findIndex((a) => t < a[1]))) : -2,
      kk = k >= 0 && T ? (T.findIndex((a) => t < a[1]) < 0 ? T.length - 1 : k) : k,
      rn = carRn();
    scr.classList.toggle('dim', car.dim);
    // the cover: the sūrah's icon and name on its colour; pictures on, this āyah's picture (the seek bar's, dragging)
    const art = scr.querySelector('.car-art'),
      pk = prefs.car.pics && kk >= 0 && show.ayat[kk] ? kk : -1,
      key = show ? `${show.n}:${pk}:${prefs.car.pics ? 1 : 0}` : '-';
    if (art._k !== key || !art.firstElementChild) {
      art._k = key;
      art.style.setProperty('--sc', show ? show.color : '#4a2fa8');
      art.classList.toggle('ayp', pk >= 0);
      art.innerHTML = !show ? `<div class="car-cover">${WHEEL_IC}</div>` : pk >= 0 ? `<div class="car-in">${sceneHTML(show.ayat[pk], 'car-sc')}<small class="car-hook">${show.ayat[pk].hook}</small></div>` : prefs.car.pics ? `<div class="car-in"><div class="car-ic">${show.icon}</div><div class="car-ar big" dir="rtl" lang="ar">${show.ar}</div></div>` : `<div class="car-in"><div class="car-ar big only" dir="rtl" lang="ar">${show.ar}</div></div>`; // (pictures off: just the name)
    }
    const ttl = scr.querySelector('.car-title');
    ttl.innerHTML = show ? `<b>${show.name}</b><small>${esc(rn)}</small><span class="car-ay"></span>` : `<b>Nothing to play</b><small>Pull up the playlist to choose</small><span class="car-ay"></span>`;
    const ayl = kk === -1 ? 'Bismillah' : kk >= 0 && T ? `Āyah ${kk + 1}/${T.length}` : '';
    scr.querySelector('.car-ay').textContent = ayl;
    scr.querySelector('.car-skay').textContent = ayl;
    scr.querySelector('.car-pics').classList.toggle('on', prefs.car.pics);
    scr.querySelector('.car-pics').setAttribute('aria-pressed', prefs.car.pics);
    scr.querySelector('.car-plb').classList.toggle('on', car.pl);
    const cnt = scr.querySelector('.car-cnt');
    cnt.textContent = car.order.length ? `${carPlaying().length}/${car.order.length}` : '';
    scr.querySelector('.car-all').classList.toggle('on', !car.off.size && car.order.length > 0);
    scr.querySelectorAll('.car-row').forEach((r, i) => {
      const on = !car.off.has(+r.dataset.n);
      r.classList.toggle('off', !on);
      r.classList.toggle('now', car.on && i === car.i);
      r.classList.toggle('unsaved', OFFLINE_OK && car.savedFor === carRec() && !car.saved.has(+r.dataset.n));
      r.classList.toggle('dling', car.dling.has(+r.dataset.n));
      const c = r.querySelector('.car-chk');
      c.classList.toggle('on', on);
      c.setAttribute('aria-pressed', on);
    });
    // the seek bar: where it is, the times, a little mark at each minute
    const inp = scr.querySelector('.car-seek-in');
    if (!car.seeking) inp.value = dur ? Math.round((t / dur) * 1000) : 0;
    inp.style.setProperty('--p', (dur ? (t / dur) * 100 : 0).toFixed(2) + '%');
    scr.querySelector('.car-t0').textContent = carTime(t);
    scr.querySelector('.car-t1').textContent = carTime(dur);
    scr.querySelectorAll('[data-act=carplay]').forEach((b) => {
      const ic = playing ? 'pause' : 'play';
      if (b._ic !== ic || !b.firstElementChild) (b._ic = ic), (b.innerHTML = CAR_IC[ic]);
    });
    const rp = scr.querySelector('.car-rep'),
      rk = 'rep_' + prefs.car.repeat;
    if (rp._ic !== rk || !rp.firstElementChild) (rp._ic = rk), (rp.innerHTML = CAR_IC[rk]);
    rp.setAttribute('aria-label', { all: 'Repeat all', one: 'Repeat this sūrah', off: 'Play once, in order' }[prefs.car.repeat]);
    const mx = scr.querySelector('.car-mix'),
      mk = prefs.car.shuffle ? 'shuffle' : 'noshuffle';
    if (mx._ic !== mk || !mx.firstElementChild) (mx._ic = mk), (mx.innerHTML = CAR_IC[mk]);
    mx.classList.toggle('on', prefs.car.shuffle);
    mx.setAttribute('aria-pressed', prefs.car.shuffle);
    const dt = scr.querySelector('.car-dim-t');
    dt.innerHTML = s ? `${prefs.car.pics ? `<div class="car-ic">${s.icon}</div>` : `<div class="car-ar" dir="rtl" lang="ar">${s.ar}</div>`}<b>${s.name}</b><small>${ayl}</small>` : '';
  }
  // a file ready to play: from the phone's store, else downloaded (asked first when big). (v2.18.2) Played by its own
  // address, the service worker serving it from the store (with seeking): a phone shows its media notification for a
  // real file more surely than for a blob; a blob URL only without the service worker
  async function carFile(id, nn, tok, ask) {
    if (!FETCH_OK) return audioHref(id, nn);
    const href = audioHref(id, nn);
    let blob = await storedAudio(href);
    if (!blob) {
      // not saved: tapped or played by hand, one question (this sūrah, or every one in the playlist not saved);
      // reached on its own (the one before ended, maybe with the screen off), just downloaded, never asked
      const miss = [];
      if (ask && OFFLINE_OK) for (const x of carPlaying()) if (x !== nn && !car.saved.has(x)) miss.push(x);
      const how = miss.length ? await carAskDl(nn, miss.length) : 'one';
      if (!how) throw new Error('cancel');
      car.dling.add(nn);
      carPaint();
      try {
        blob = await downloadAudio(id, nn, href, tok, true);
      } finally {
        car.dling.delete(nn);
        closeModal('.cardl');
      }
      car.saved.add(nn);
      if (how === 'all') carSaveAll();
    }
    // (v2.18.7) always played from a copy in memory (a blob): v2.18.2 played a saved one by its own address through the
    // service worker, and on a phone the next sūrah went silent while its time ran on
    return URL.createObjectURL(new Blob([blob], { type: 'audio/mpeg' }));
  }
  // which of the playlist are saved on this phone (for this reciter): the rows' ⬇, Play's question, skipping
  async function carScan() {
    if (!OFFLINE_OK) return;
    const rid = carRec(),
      got = new Set();
    try {
      const keys = await (await caches.open(AUDIO_CACHE)).keys(),
        pre = new URL(`audio/${rid}/`, location.href).href;
      keys.forEach((r) => r.url.startsWith(pre) && got.add(+r.url.slice(pre.length).replace('.mp3', '')));
    } catch (e) {}
    if (car.savedFor === rid) car.saved.forEach((n) => got.add(n)); // (and those just downloaded, maybe still being written)
    car.saved = got;
    car.savedFor = rid;
    carPaint();
  }
  // a row's ⬇: that sūrah downloaded where it stands
  async function carDlOne(nn) {
    if (!OFFLINE_OK || car.dling.has(nn)) return;
    const href = audioHref(carRec(), nn);
    car.dling.add(nn);
    carPaint();
    try {
      if (!(await storedAudio(href))) {
        const r = await fetch(href, { cache: 'no-cache' });
        if (!r.ok) throw new Error();
        await (await caches.open(AUDIO_CACHE)).put(href, r);
      }
      car.saved.add(nn);
    } catch (e) {
      toast(navigator.onLine === false ? 'No internet: try again when you’re online' : 'The download didn’t finish. Try again in a moment.');
    }
    car.dling.delete(nn);
    carPaint();
  }
  // Play pressed with some of the playlist not saved: download them all, play only the saved ones, or not now
  let carPlayAns = null;
  function carAskPlay(miss, haveSome) {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card dlcard cardl"><div class="dlico">⬇️</div><h3>Download this playlist?</h3>
      <p class="saveinfo">${miss} sūrah${miss > 1 ? 's' : ''} in it ${miss > 1 ? 'aren’t' : 'isn’t'} saved on this phone yet.</p>
      <div class="car-dlb"><button class="btn go wide" data-act="carplayas" data-v="all">Download ${miss > 1 ? `all ${miss}` : 'it'}</button>${haveSome ? '<button class="btn wide" data-act="carplayas" data-v="saved">Play the saved ones</button>' : ''}<button class="btn wide" data-act="carplayas" data-v="">Not now</button></div></div>`;
    m.classList.add('show');
    return new Promise((res) => (carPlayAns = res));
  }
  // the next sūrah fetched quietly into the phone's store while this one plays (no question, no wait later)
  function carPrefetch() {
    if (!OFFLINE_OK || !car.order.length || navigator.onLine === false || car.onlySaved) return;
    const j = carStep(1, true),
      nn = car.order[j >= 0 ? j : car.i],
      href = audioHref(carRec(), nn);
    storedAudio(href)
      .then((b) => b || fetch(href, { cache: 'no-cache' }).then((r) => (r.ok && r.status === 200 ? caches.open(AUDIO_CACHE).then((c) => c.put(href, r)).then(() => 1) : Promise.reject())))
      .then(() => (car.saved.add(nn), carPaint()))
      .catch(() => {});
  }
  async function carStart(i, resume, how) {
    if (!car.order.length) return toast('Nothing in this playlist yet');
    if (!carPlaying().length) return toast('Tick a sūrah to play');
    if (!prefs.audio) return toast('The reciter is switched off in the Grown-up Corner');
    if (resume && car.on && carAudio.src) {
      carAudio.play().catch(() => {});
      return carNow();
    }
    stopAudio(); // (the game's own player quiet)
    let at = Math.max(0, Math.min(car.order.length - 1, i | 0));
    car.onlySaved = false;
    let asked = false;
    if (OFFLINE_OK && !how) {
      if (car.savedFor !== carRec()) await carScan();
      const pl = carPlaying(),
        miss = pl.filter((n) => !car.saved.has(n));
      if (miss.length) {
        asked = true;
        const how = await carAskPlay(miss.length, miss.length < pl.length);
        if (!how) return;
        hideModal();
        if (how === 'saved') {
          car.onlySaved = true;
          if (!car.saved.has(car.order[at])) {
            car.i = at;
            const j = car.saved.has(car.order[at]) ? at : carStep(1, true);
            if (j < 0) return;
            at = j;
          }
        } else carSaveAll(at);
      }
    }
    car.on = true;
    car.i = at;
    carLoad(how !== 'quiet' && !asked); // (answered already: no second question)
  }
  async function carLoad(byHand) {
    const tok = ++car.tok,
      nn = car.order[car.i],
      rid = carRec();
    carPaint();
    try {
      await loadTimings(rid).catch(() => {});
      const url = await carFile(rid, nn, playTok, byHand);
      if (tok !== car.tok || !car.on) return url.startsWith('blob:') && URL.revokeObjectURL(url);
      if (car.url && car.url.startsWith('blob:')) URL.revokeObjectURL(car.url);
      car.fails = 0;
      car.url = url;
      carNow(); // (the phone's player details first, then the sound: the notification shows them from the start)
      carAudio.src = url;
      carAudio.defaultPlaybackRate = carAudio.playbackRate = prefs.speed; // (v2.18.2: the game's speed, its chip by the playlist)
      await carAudio.play().catch(() => {});
      keepAwake(true);
      carNow();
      carPrefetch();
    } catch (e) {
      if (tok !== car.tok) return;
      if (e && e.message === 'cancel') return carPause();
      // (v2.18.7) reached on its own and it can't load (no internet, not saved): on to the next, not stuck
      const j = !byHand && (car.fails = (car.fails || 0) + 1) < car.order.length ? carStep(1, prefs.car.repeat === 'all') : -1;
      if (j >= 0 && j !== car.i) return (car.i = j), carLoad();
      toast((e && e.message) || 'The recitation could not play. Try again in a moment.');
      carPause();
    }
  }
  // the end of a sūrah: the next ticked one (repeat all / one / off)
  carAudio.addEventListener('ended', () => {
    if (!car.on) return;
    if (prefs.car.repeat === 'one') return carLoad();
    const j = carStep(1, false);
    if (j >= 0) return (car.i = j), carLoad();
    if (prefs.car.repeat === 'all' && carPlaying().length) {
      if (prefs.car.shuffle) carOrder(false, true), carList();
      car.i = carFirst();
      return carLoad();
    }
    carPause();
    car.on = false;
    carPaint();
  });
  carAudio.addEventListener('timeupdate', () => {
    if (st.view === 'car' && !document.hidden) carPaint();
    if ('mediaSession' in navigator && carAudio.duration && navigator.mediaSession.setPositionState)
      try {
        navigator.mediaSession.setPositionState({ duration: carAudio.duration, position: Math.min(carAudio.currentTime, carAudio.duration), playbackRate: carAudio.playbackRate || 1 });
      } catch (e) {}
  });
  ['play', 'pause'].forEach((t) =>
    carAudio.addEventListener(t, () => {
      carPaint();
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = t === 'play' ? 'playing' : 'paused';
    }),
  );
  function carSkip(d, swipe, quiet) {
    if (!car.order.length) return;
    sfx.tap();
    if (d < 0 && !swipe && car.on && carAudio.currentTime > 4) return (carAudio.currentTime = 0), carAudio.play().catch(() => {}); // (back: the start first, like any player)
    if (!car.on) return carStart(carFirst(), false, quiet ? 'quiet' : undefined);
    const j = carStep(d, prefs.car.repeat !== 'off');
    carStart(j >= 0 ? j : car.i, false, quiet ? 'quiet' : 'pick');
  }
  function carPause() {
    try {
      carAudio.pause();
    } catch (e) {}
    keepAwake(false);
    carPaint();
  }
  // the game's own player starting: Listen mode's stops (one recitation at a time)
  function carHalt() {
    if (!car.on) return;
    car.tok++;
    car.on = false;
    try {
      carAudio.pause();
    } catch (e) {}
    carPaint();
  }
  // the phone's media controls: the sūrah and reciter on the lock screen and the notification; play, pause, next, back
  function carNow() {
    carPaint();
    if (!('mediaSession' in navigator)) return;
    const s = BYN[car.order[car.i]],
      rn = carRn();
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: s ? s.name : 'Little Hafiz Quest', artist: rn, album: 'Little Hafiz Quest · Listen', artwork: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
      const on = (a, f) => {
        try {
          navigator.mediaSession.setActionHandler(a, f);
        } catch (e) {}
      };
      if (carNow.on) return;
      carNow.on = 1;
      on('play', () => carStart(car.i, true, 'quiet'));
      on('pause', () => carPause());
      on('nexttrack', () => carSkip(1, false, true));
      on('previoustrack', () => carSkip(-1, false, true));
      on('seekbackward', () => (carAudio.currentTime = Math.max(0, carAudio.currentTime - 10)));
      on('seekforward', () => (carAudio.currentTime = Math.min(carAudio.duration || 0, carAudio.currentTime + 10)));
      on('stop', () => {
        carPause();
        navigator.mediaSession.playbackState = 'none';
      });
      on('seekto', (e) => e && isFinite(e.seekTime) && (carAudio.currentTime = e.seekTime));
    } catch (e) {}
  }
  // the playlist picker: a card like Who's playing (memorized, in progress, all, the Garden, Custom)
  function carPickAsk() {
    sfx.tap();
    const m = document.getElementById('modal'),
      rows = CAR_LISTS;
    m.innerHTML = `<div class="card whocard carpick"><button class="cardx" data-act="cno" aria-label="Close">✕</button><h3>Playlists</h3><div class="wholist">${rows
      .map(([k, t, ic]) => {
        const n = k === 'custom' ? carCustom().length : carPool(k).length;
        return `<div class="exrow ${k === prefs.car.list ? 'on' : ''}"><button class="exsel" data-act="carlist" data-l="${k}" aria-pressed="${k === prefs.car.list}"><span class="car-pth">${ic}</span><span><b>${esc(t)}</b><small>${k === 'custom' ? (n ? `${n} chosen` : 'Choose any sūrahs') : `${n} sūrah${n === 1 ? '' : 's'}`}</small></span></button></div>`;
      })
      .join('')}</div></div>`;
    m.classList.add('show');
  }
  // (v2.18.2) the first time a sūrah isn't saved: download it, or every one in the playlist not saved yet
  let carDlAns = null;
  function carAskDl(nn, more) {
    const s = BYN[nn],
      m = document.getElementById('modal');
    const nm = s ? s.name : 'this sūrah';
    m.innerHTML = `<div class="card dlcard cardl"><div class="dlico">⬇️</div><h3>Download ${nm}?</h3>
      <p class="saveinfo">It isn't saved on this phone yet.</p>
      <div class="dlprog"><i id="dlbar"></i></div>
      <div class="car-dlb"><button class="btn go wide" data-act="cardl" data-v="one">Just ${nm}</button><button class="btn go wide" data-act="cardl" data-v="all">Whole playlist (${more + 1} sūrahs)</button><button class="btn wide" data-act="cardl" data-v="">Not now</button></div></div>`;
    m.classList.add('show');
    return new Promise((res) => (carDlAns = res));
  }
  // ⬇️ the ticked sūrahs' recordings into the phone's store (for offline)
  async function carSaveAll(from) {
    if (!OFFLINE_OK) return toast('Saving needs the installed app');
    const pl = carPlaying(),
      k = from != null ? Math.max(0, pl.indexOf(car.order[from])) : 0,
      list = [...pl.slice(k), ...pl.slice(0, k)]; // (the one playing first)
    if (!list.length) return;
    let done = 0;
    for (const nn of list) {
      if (car.saved.has(nn) && car.savedFor === carRec()) {
        done++;
        continue;
      }
      while (car.dling.has(nn)) await new Promise((r) => setTimeout(r, 400)); // (already on its way)
      await carDlOne(nn);
      if (car.saved.has(nn)) done++;
    }
    toast(done < list.length ? `Saved ${done} of ${list.length}: try the rest with internet` : `✓ Saved: ${list.length} sūrah${list.length > 1 ? 's' : ''} ready offline`);
  }
  /* ================= THE WINDMILL'S WIND (v2.16.0) =================
     Tap World 1's windmill five times in a row (and once a week it whirls by itself): the wind blows the signs off
     every stop of a world the explorer has finished (each sūrah memorized, golden, or a checkpoint done at least) and
     they put them back: tap a sign in the tray, then its stop (or drag it there); the right one turns green. A sticker
     a day (the windmill's own, then their gold and shimmer editions), as often as they like; ✕ stops any time. */
  // (v2.16.6) any world, the Hidden Garden too, learnt or not: children learn the order before the sūrahs themselves
  const windWorlds = () => [...WORLDS.keys(), GARDEN_W];
  let windG = null, // the game on the map: { wi, ns: the world's sūrahs, tray: their signs mixed up, done: [n…], pick: n }
    windNext = null; // the world the wind just blew (the card's "Put them back" starts it)
  const windNode = (n) => document.querySelector(`#map .node[data-i="${S.indexOf(BYN[n])}"]`);
  function windCard(html, foot) {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card eldmeet windcard"><button class="cardx" data-act="cno" aria-label="Close">✕</button><div class="eldart">${ART.props['meadow-windmill']}</div><p class="eldsay">${html}</p>${foot || '<div class="row"><button class="btn go wide" data-act="cno">👍 OK</button></div>'}</div>`;
    m.classList.add('show');
  }
  function windBlow(mill, weekly) {
    const prof = P(),
      ws = windWorlds();
    if (windG) return;
    const wi = window.__windW != null ? window.__windW : ws[(Math.random() * ws.length) | 0]; // (tests choose the world)
    if (weekly) {
      prof.wind[0] = today();
      save();
    }
    mill = mill || document.querySelector('#map .mprop[data-k="meadow-windmill"]');
    if (mill) excite(mill);
    sfx.whoosh();
    windNext = wi;
    windCard(`Whoosh! 🌬️ The wind blew the signs off the stops in <b>${worldName(wi).replace(/^The /, 'the ')}</b>! Can you put them back?`, '<div class="row"><button class="btn go wide" data-act="windgo">🔎 Put them back</button><button class="btn wide" data-act="cno">Not now</button></div>');
  }
  function windStart(wi) {
    const ns = worldSurahs(wi).map((s) => s.n);
    let tray = shuffle(ns);
    if (ns.length > 1) while (tray.join() === ns.join() || tray.join() === ns.slice().reverse().join()) tray = shuffle(ns);
    windG = { wi, ns, tray, done: [], pick: null };
    sfx.whoosh();
    // the signs fly off, the stops left empty
    ns.forEach((n, j) => {
      const nd = windNode(n),
        ic = nd && nd.querySelector('.nico');
      if (ic && ic.animate && !reduceMotion) ic.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${j % 2 ? 160 : -160}px, -220px) rotate(${j % 2 ? 300 : -300}deg)`, opacity: 0 }], { duration: 700, delay: j * 70, easing: 'ease-in', fill: 'forwards' });
    });
    setTimeout(() => {
      if (!windG) return;
      windPaint();
      // the world's stops in view, above the tray
      const rs = windG.ns.map(windNode).filter(Boolean).map((x) => x.getBoundingClientRect());
      if (rs.length) {
        const top = Math.min(...rs.map((r) => r.top)) + scrollY,
          bot = Math.max(...rs.map((r) => r.bottom)) + scrollY,
          tr = $app.querySelector('.wtray'),
          room = innerHeight - (tr ? tr.offsetHeight + 20 : 180);
        scrollTo({ top: Math.max(0, bot - top < room ? (top + bot) / 2 - room / 2 : bot - room + 20), behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }, reduceMotion ? 0 : 650);
  }
  // the world's stops (empty, or green with their sign back) and the tray of signs left
  function windPaint() {
    const scr = $app.querySelector('.mapscr');
    if (!windG || !scr) return;
    scr.classList.add('windon');
    windG.ns.forEach((n) => {
      const nd = windNode(n),
        ok = windG.done.includes(n);
      if (!nd) return;
      nd.classList.add('wnode');
      nd.classList.toggle('wok', ok);
      nd.classList.toggle('wempty', !ok);
      const ic = nd.querySelector('.nico');
      if (ic && ic.getAnimations) ic.getAnimations().forEach((a) => a.cancel());
    });
    let tray = scr.querySelector('.wtray');
    if (!tray) {
      tray = document.createElement('div');
      tray.className = 'wtray';
      scr.appendChild(tray);
    }
    const left = windG.tray.filter((n) => !windG.done.includes(n));
    tray.innerHTML = `<button class="cardx" data-act="windx" aria-label="Stop">✕</button><p>🌬️ Put the signs back in order</p><div class="wicons">${left.map((n) => `<button class="wico${windG.pick === n ? ' on' : ''}" data-act="wpick" data-n="${n}" aria-label="A sign">${BYN[n].icon}</button>`).join('')}</div><small>Tap a sign, then its stop</small>`;
    tray.querySelectorAll('.wico').forEach(windDrag);
  }
  // dragging a sign to its stop (the map scrolls when it's held near the top or the tray)
  function windDrag(ic) {
    ic.addEventListener('pointerdown', (e) => {
      const n = +ic.dataset.n,
        x0 = e.clientX,
        y0 = e.clientY;
      let ghost = null,
        at = null,
        raf = 0;
      try {
        ic.setPointerCapture(e.pointerId);
      } catch (er) {}
      const roll = () => {
        // (v2.16.17) only while this drag is on, on the map: a drag whose finger-up was missed kept scrolling the
        // window every frame, even on the next screen (a sūrah's page scrolled up and away)
        if (!ghost || !at || !ghost.isConnected || !ic.isConnected || st.view !== 'map' || !windG) return up({ type: 'stop' });
        const tr = $app.querySelector('.wtray'),
          lo = tr ? tr.getBoundingClientRect().top - 30 : innerHeight - 60;
        if (at.clientY < 110) scrollBy(0, -10);
        else if (at.clientY > lo) scrollBy(0, 10);
        raf = requestAnimationFrame(roll);
      };
      const move = (ev) => {
        if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 10) return;
        if (!windG) return;
        if (!ghost) {
          ghost = document.createElement('div');
          ghost.className = 'wghost';
          ghost.textContent = BYN[n].icon;
          document.body.appendChild(ghost);
          windG.pick = n;
          ic.classList.add('on', 'lift');
          raf = requestAnimationFrame(roll);
        }
        at = ev;
        ghost.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
      };
      const up = (ev) => {
        ic.removeEventListener('pointermove', move);
        ic.removeEventListener('pointerup', up);
        ic.removeEventListener('pointercancel', up);
        ic.removeEventListener('lostpointercapture', up);
        cancelAnimationFrame(raf);
        raf = 0;
        if (!ghost) return; // (a tap: the sign is picked by its click)
        const g = ghost;
        ghost = null;
        g.remove();
        if (ev.type === 'stop' || ev.type === 'lostpointercapture') return windG && windPaint();
        ic._drag = Date.now();
        const hit = ev.type === 'pointerup' && document.elementFromPoint(ev.clientX, ev.clientY),
          nd = hit && hit.closest('.node.wnode');
        if (nd && windG) windTry(S[+nd.dataset.i].n, nd);
        else windPaint();
      };
      ic.addEventListener('pointermove', move);
      ic.addEventListener('pointerup', up);
      ic.addEventListener('pointercancel', up);
      ic.addEventListener('lostpointercapture', up);
    });
  }
  function windTry(n, nd) {
    if (!windG || windG.done.includes(n)) return;
    if (windG.pick == null) {
      sfx.tap();
      const t = $app.querySelector('.wtray');
      if (t) t.classList.remove('nudge'), void t.offsetWidth, t.classList.add('nudge');
      return;
    }
    if (windG.pick !== n) {
      sfx.boop();
      nd.classList.remove('wno');
      void nd.offsetWidth;
      nd.classList.add('wno');
      return windPaint();
    }
    windG.done.push(n);
    windG.pick = null;
    sfx.chime();
    windPaint();
    burstAt(nd, 10, ['✨', '⭐', '💚']);
    if (windG.done.length === windG.ns.length) setTimeout(windWin, 900);
  }
  // every sign back: MāshāAllāh, and the day's sticker (one a day)
  function windWin() {
    if (!windG) return;
    const prof = P(),
      wi = windG.wi,
      gift = prof.wind[1] !== today() && windGift(prof);
    if (gift) prof.wind[1] = today();
    windG = null;
    save();
    render();
    sfx.win();
    const g = gift && prof.pending[0];
    windCard(`MāshāAllāh! Every sign in <b>${worldName(wi).replace(/^The /, 'the ')}</b> is back in its place.${gift ? '' : ' Come back tomorrow for a new sticker!'}`, g ? `<button class="giftbtn dgift" data-act="opengift"><span class="rattle">${giftArt(g)}</span><b>A sticker for you!</b><small>Tap to open</small></button>` : '');
  }
  // the windmill's stickers first (a new one, then gold of one won, then shimmer of a gold one); all won: a bonus one
  function windGift(prof) {
    const have = new Set([...prof.stickers, ...prof.pending.filter((g) => g.k === 's').map((g) => g.id)]),
      left = ART.STICKERS.filter((x) => x.wind && !have.has(x.id)),
      tier = (x) => (!x.foil ? 0 : x.foil === 'gold' ? (have.has(x.of) ? 1 : 3) : have.has('gold-' + x.of) ? 2 : 4),
      best = Math.min(...left.map(tier)),
      pool = left.filter((x) => tier(x) === best);
    if (pool.length) {
      prof.pending.unshift({ k: 's', id: pool[(Math.random() * pool.length) | 0].id, m: 1 });
      return true;
    }
    const n = prof.pending.length;
    if (!(giveBonusSticker(prof) || giveSurprise(prof, true, true)) || prof.pending.length === n) return false;
    prof.pending.unshift(prof.pending.pop()); // (it's the one opened now)
    return true;
  }
  function windStop() {
    windG = null;
    document.querySelectorAll('.wghost').forEach((g) => g.remove());
    render();
  }
  // once a week the windmill whirls by itself (when no card is up, and a world is finished)
  function maybeWind() {
    const prof = P(),
      m = document.getElementById('modal'),
      last = prof.made && prof.wind[0];
    if (st.view !== 'map' || inGarden || windG || riddleOn || m.classList.contains('show') || document.body.classList.contains('busy') || noExplorers() || !prof.made || !begun(prof)) return;
    if (last && (Date.parse(today()) - Date.parse(last)) / 864e5 < 7) return;
    windBlow(null, true);
  }
  setInterval(() => !document.hidden && st.view === 'map' && maybeWind(), 20000);
  /* ================= THE BACKYARD (v2.15.0) =================
     Behind My House, fenced all round: My Tree in its own world (as in My Tree), the back of the house, the tap on its
     post. On the map, tap the lawn to come here (the tree itself opens My Tree). Here: tap the tap and the watering
     can fills; tap a flower, a bush or the tree and the explorer walks over and waters it (drops, the earth darker, a
     sparkle). Rabbits and squirrels run across now and then. */
  // My Tree's layers, without their own taps (the backyard has its own)
  function yardLayers(prof, night) {
    const t = treeArt(treeOpts(prof, treeSeen(prof), night)),
      off = (h) => h.replace(/ data-act="[^"]*"/g, '');
    return { far: t.far, near: off(t.near), sky: t.sky, hills: t.hills, bushes: t.bushes, flowers: off(t.flowers), tree: off(t.tree), front: off(t.front) };
  }
  // (v2.15.8) the view's top: just above My Tree's crown (a young tree: down to the house's upstairs window), so the
  // backyard fills the screen as My Tree does, everything as big as there
  const YARD_VB = [-780, -200, 1960, 900];
  let yardTopKept = null;
  function yardTop(t) {
    if (yardTopKept && yardTopKept[0] === t) return yardTopKept[1];
    let top = 140;
    try {
      const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      sv.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:10px;height:10px;visibility:hidden');
      sv.innerHTML = t.tree;
      document.body.appendChild(sv);
      const bb = sv.getBBox();
      sv.remove();
      if (bb.height) top = Math.max(-200, Math.min(140, Math.round(bb.y - 60)));
    } catch (e) {}
    yardTopKept = [t, top];
    return top;
  }
  let yardSt = null, // where the explorer is, which way they face, how full the can is, whether they hold it
    yardBusy = 0,
    yardRunT = 0;
  // (v2.15.4) the rooms as drawn in the house, seen from the backyard: the dining room through the glass door, the play
  // corner through the window upstairs (without their own taps; the glass door itself left out)
  let yardRoomsKept = null;
  function yardRooms(night) {
    const H = ART.houseParts();
    if (!H) return {};
    if (yardRoomsKept && yardRoomsKept[0] === H) return yardRoomsKept[1];
    const clean = (z) => {
      const tp = document.createElement('template'); // (the HTML parser: forgiving, as the page itself is)
      tp.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${H.rooms[z]}</svg>`;
      const sv = tp.content.firstElementChild;
      sv.querySelectorAll('[data-h=patio]' + (night ? '' : ', .hrlit')).forEach((e) => e.remove());
      sv.querySelectorAll('[data-act]').forEach((e) => e.removeAttribute('data-act'));
      return sv.innerHTML;
    };
    const ZW = ART.HOUSE.ZW,
      r = { din: { vb: `${6 * ZW + 330} 300 450 490`, svg: `<defs>${H.defs}</defs><g class="hsvg">${clean(6)}</g>` }, play: { vb: `${7 * ZW + 60} 300 470 480`, svg: `<g class="hsvg">${clean(7)}</g>` } };
    yardRoomsKept = [H, r];
    return r;
  }
  V.yard = () => {
    houseLoad();
    const prof = P(),
      night = isNight(),
      info = treeInfo(prof),
      off = (h) => h.replace(/ data-act="[^"]*"/g, ''),
      offFlowers = (h) => h.replace(/ data-act="tflower"/g, ''); // (the fruit and the buddies keep theirs: feeding)
    houseSvg(prof, night); // (the house drawn, for its rooms through the glass)
    const t = treeArt(treeOpts(prof, treeSeen(prof), night)),
      top = yardTop(t),
      Y = ART.yardScene(null, night, yardRooms(night), top),
      GY = Y.GY;
    YARD_VB[1] = top;
    YARD_VB[3] = 700 - top;
    if (!yardSt) yardSt = { x: -300, face: 1, lvl: 0.2, hold: false };
    const asleep = houseAsleep(); // (asleep in bed: nobody out here, nothing to do)
    yardSeat = null;
    // My Tree's own world, as in My Tree: its sky, far hills, ground and sūrah flowers; the tree; its buddies (some in
    // the bushes), its tufts of grass
    const buds = pickBuds(prof),
      was = st.buds;
    st.buds = buds;
    pickHungry(prof); // (v2.15.8: a hungry buddy, its thought cloud: tap the fruit it wants, it walks over and eats)
    st.buds = was;
    const spots = budSpots(buds.length, info.size, buds),
      order = buds.map((id, j) => j).sort((p, q) => spots[p].y - spots[q].y),
      hide = [...new Set(spots.filter((sp) => sp.at != null).map((sp) => sp.at))];
    const front = offFlowers(`${t.front}${order.filter((j) => spots[j].at != null).map((j) => treeBuddy(prof, buds[j], spots[j])).join('')}<g class="tbushfront" pointer-events="none">${hide.map((i) => ART.treeBush(i, info.size, night)).join('')}</g>${order.filter((j) => spots[j].at == null).map((j) => ({ y: spots[j].y, svg: treeBuddy(prof, buds[j], spots[j]) })).concat(t.tufts).sort((p, q) => p.y - q.y).map((e) => e.svg).join('')}`);
    const can = (cls, lvl) => `<g class="${cls}">${Y.can(lvl)}</g>`;
    return `<div class="screen yscr${night ? ' night' : ''}">${bar('🌳 Backyard', asleep ? 'Asleep in bed 😴' : 'Tap the tap, then a plant', 'map')}
    <div class="ys-view"><svg class="lhq-art ysvg" viewBox="${YARD_VB.join(' ')}" style="aspect-ratio:${YARD_VB[2]} / ${YARD_VB[3]}" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg"><g class="tsvg" data-act="ywater">${off(t.back)}${Y.sky}</g><g class="yruns"></g>${Y.house.replace('class="yblind"', `class="yblind${patioShut ? ' shut' : ''}"`)}${Y.tap}<g data-act="ywater">${Y.bits}</g><g class="ywet"></g><g class="tsvg ytree" data-act="ywater" data-t="tree">${t.tree}</g><g class="tsvg" data-act="ywater">${front}</g>
    <g class="ycan-t${yardSt.hold || asleep ? ' gone' : ''}" data-act="ycan" transform="${yardCanAt(GY)}">${can('', yardSt.lvl)}</g>
    <g class="yex${asleep ? ' gone' : ''}" data-act="ycan" style="transform:translate(${yardSt.x}px,${yardSt.y || GY + 40}px)"><g class="yexf"${yardSt.face < 0 ? ' transform="scale(-1 1)"' : ''}>${explorer({ view: 'front' }).replace('<svg ', '<svg x="-50" y="-150" width="100" height="150" ')}<g class="yhold${yardSt.hold ? '' : ' gone'}" transform="translate(34 -40) scale(.7)"><g class="ypour">${Y.can(yardSt.lvl)}</g></g></g></g>
    <g class="yfx"></g></svg></div>
  </div>`;
  };
  function yardMount() {
    const v = $app.querySelector('.ys-view'),
      svg = v && v.querySelector('.ysvg');
    if (!svg) return;
    const w = (v.clientHeight * YARD_VB[2]) / YARD_VB[3]; // (layout sizes: the screen may still be scaling in)
    v.scrollLeft = Math.max(0, ((200 - YARD_VB[0]) / YARD_VB[2]) * w - v.clientWidth / 2);
    clearTimeout(yardRunT);
    const run = () => {
      yardRunT = setTimeout(() => {
        if (st.view !== 'yard') return;
        yardCritter();
        run();
      }, 7000 + Math.random() * 8000);
    };
    run();
    setTimeout(() => st.view === 'yard' && yardCritter(), 1500);
  }
  // a rabbit or a squirrel runs across the lawn (hopping), from one side to the other
  function yardCritter() {
    const fx = $app.querySelector('.ysvg .yruns'); // (on the grass, behind the bench, the swing, the tree)
    if (!fx || reduceMotion) return;
    const r = Math.random() < 0.5,
      ltr = Math.random() < 0.5,
      k = r ? 'meadow-rabbit' : 'forest-squirrel',
      y = 618 + Math.round(Math.random() * 50),
      sz = r ? 60 : 52,
      g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'yrun' + (ltr ? '' : ' rtl'));
    g.style.setProperty('--y', y + 'px');
    g.innerHTML = `<g class="yrun-h"><g transform="scale(${ltr ? -1 : 1} 1)">${ART.props[k].replace('<svg ', `<svg x="${-sz / 2}" y="${-sz}" width="${sz}" height="${sz}" `)}</g></g>`;
    fx.appendChild(g);
    setTimeout(() => g.remove(), 6500);
  }
  // the explorer walks to x (feet at y), facing the way they go; then (then)
  function yardWalk(x, y, then) {
    const ex = $app.querySelector('.ysvg .yex'),
      f = ex && ex.querySelector('.yexf'),
      svg = ex && ex.querySelector('.ex');
    if (!ex) return;
    const m = (ex.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/) || [0, yardSt.x, 680]).slice(1).map(Number),
      d = Math.hypot(x - m[0], y - m[1]),
      ms = reduceMotion ? 0 : Math.round(Math.max(200, Math.min(2600, d * 2.2)));
    if (Math.abs(x - m[0]) > 4) {
      yardSt.face = x < m[0] ? -1 : 1;
      yardFace(f);
    }
    if (svg && d > 4) svg.classList.add('walk');
    ex.style.transition = `transform ${ms}ms linear`;
    ex.style.transform = `translate(${x}px,${y}px)`;
    yardSt.x = x;
    yardSt.y = y;
    const v = $app.querySelector('.ys-view'),
      w = (v.clientHeight * YARD_VB[2]) / YARD_VB[3];
    v.scrollTo({ left: Math.max(0, ((x - YARD_VB[0]) / YARD_VB[2]) * w - v.clientWidth / 2), behavior: reduceMotion ? 'auto' : 'smooth' });
    setTimeout(() => {
      if (svg) svg.classList.remove('walk');
      if (then && st.view === 'yard') then();
    }, ms + 30);
  }
  // (v2.15.6) what's tapped in the backyard: asleep, nothing; sitting (the bench, the swing), they get up; the tap fills
  // the can; a plant (a flower, a shrub, a bush, the tree) is watered; anywhere else on the grass they walk there; the
  // explorer holding the can puts it down, the can on the grass is picked up
  let yardSeat = null,
    patioShut = false;
  const yardClamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const yardCanAt = (GY) => (yardSt.canX == null ? `translate(-344 ${GY + 30}) scale(.8)` : `translate(${yardSt.canX} ${yardSt.canY}) scale(.8)`);
  function yardAct(act, b, e) {
    if (houseAsleep()) return;
    if (yardSeat) return yardStand();
    if (yardBusy) return;
    sfx.tap();
    if (act === 'ytap') return yardFill();
    if (act === 'yswing' || act === 'ybench') return yardSit(act === 'yswing' ? 'swing' : 'bench', b);
    if (act === 'ycan') return yardCan(b);
    const svg = b.closest('.ysvg'),
      p = svg && new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (!p) return;
    if (b.dataset.t === 'tree') return yardWater(200, 606, true);
    const size = treeInfo(P()).size,
      bush = ART.treeBushes(size).some((bb) => bb.w && Math.abs(p.x - bb.x) < bb.w / 2 && p.y > bb.top - 4 && p.y < 616);
    if (e.target.closest('.tmflower, .yplant, .tbushfront') || bush) return yardWater(yardClamp(p.x, -400, 1150), p.y, false);
    // (v2.16.8) a tap in the tree's crown, between its leaves (the sky shows there): the tree is watered too
    const tg = svg.querySelector('.ytree'),
      tb = tg && tg.getBBox();
    if (tb && tb.width && p.x > tb.x && p.x < tb.x + tb.width && p.y > tb.y && p.y < tb.y + tb.height) return yardWater(200, 606, true);
    if (p.y < 560) return; // (the sky)
    yardWalk(yardClamp(p.x, -560, 1150), yardClamp(p.y + 30, 656, 692));
  }
  // the can: put down where they stand (if they hold it), or picked up where it lies
  function yardCan(b) {
    const svg = $app.querySelector('.ysvg');
    if (b.classList.contains('yex')) {
      if (!yardSt.hold) return;
      yardSt.hold = false;
      yardSt.canX = yardSt.x + (yardSt.face < 0 ? -46 : 46);
      yardSt.canY = (yardSt.y || 680) - 12;
      svg.querySelector('.yhold').classList.add('gone');
      const c = svg.querySelector('.ycan-t');
      c.setAttribute('transform', yardCanAt(640));
      c.classList.remove('gone');
      sfx.boop();
      return;
    }
    if (yardSt.hold) return;
    const cx = yardSt.canX == null ? -344 : yardSt.canX;
    yardWalk(cx + (yardSt.x < cx ? -46 : 46), yardSt.canY != null ? yardSt.canY + 12 : 680, () => {
      yardSt.hold = true;
      svg.querySelector('.ycan-t').classList.add('gone');
      svg.querySelector('.yhold').classList.remove('gone');
      sfx.chime();
    });
  }
  // sitting down: on the swing (it swings until a tap), or on the bench
  function yardSit(kind, el) {
    yardBusy = 1;
    const at = kind === 'swing' ? [760, 684] : [560, 684];
    yardWalk(at[0], at[1], () => {
      const svg = $app.querySelector('.ysvg'),
        ex = svg.querySelector('.yex');
      yardBusy = 0;
      yardSeat = { kind, el };
      if (kind === 'swing') {
        ex.classList.add('gone');
        el.querySelector('.yseat').innerHTML = explorer({ view: 'front', sit: true }).replace('<svg ', '<svg x="-44" y="46" width="88" height="132" ');
        el.classList.add('go');
        sfx.whoosh();
      } else {
        const sv = ex.querySelector('svg.ex');
        ex.style.transition = reduceMotion ? 'none' : 'transform .3s ease-out';
        ex.style.transform = 'translate(560px,660px)';
        sv.outerHTML = explorer({ view: 'front', sit: true }).replace('<svg ', '<svg x="-50" y="-150" width="100" height="150" ');
        sfx.boop();
      }
    });
  }
  function yardStand() {
    const svg = $app.querySelector('.ysvg'),
      ex = svg && svg.querySelector('.yex'),
      sat = yardSeat;
    yardSeat = null;
    if (!ex || !sat) return;
    sfx.hop();
    if (sat.kind === 'swing') {
      sat.el.classList.remove('go');
      sat.el.querySelector('.yseat').innerHTML = '';
      ex.classList.remove('gone');
    } else {
      ex.querySelector('svg.ex').outerHTML = explorer({ view: 'front' }).replace('<svg ', '<svg x="-50" y="-150" width="100" height="150" ');
      ex.style.transform = 'translate(560px,684px)';
    }
    yardSt.x = sat.kind === 'swing' ? 760 : 560;
    yardSt.y = 684;
  }
  // (an SVG group: turned by its attribute, round its own origin, the explorer's feet)
  const yardFace = (f) => (yardSt.face < 0 ? f.setAttribute('transform', 'scale(-1 1)') : f.removeAttribute('transform'));
  const yardLevel = (l) => {
    yardSt.lvl = Math.max(0, Math.min(1, l));
    $app.querySelectorAll('.ysvg .ywl').forEach((el) => el.style.setProperty('--l', yardSt.lvl.toFixed(2)));
  };
  // to the tap: the water runs into the can, and the explorer picks it up
  function yardFill(then) {
    if (yardBusy) return;
    yardBusy = 1;
    const svg = $app.querySelector('.ysvg'),
      put = () => {
        // (put down under the tap first, if they have it; or fetched from where it was left)
        yardSt.hold = false;
        yardSt.canX = yardSt.canY = null;
        svg.querySelector('.yhold').classList.add('gone');
        svg.querySelector('.ycan-t').setAttribute('transform', yardCanAt(640));
        svg.querySelector('.ycan-t').classList.remove('gone');
        sfx.splash();
        svg.querySelector('.ytap').classList.add('on');
        let k = 0;
        const fill = setInterval(() => {
          yardLevel(yardSt.lvl + 0.1);
          if (++k % 4 === 0) sfx.splash();
          if (yardSt.lvl >= 1 || st.view !== 'yard') {
            clearInterval(fill);
            svg.querySelector('.ytap').classList.remove('on');
            setTimeout(() => {
              yardSt.hold = true;
              svg.querySelector('.ycan-t').classList.add('gone');
              svg.querySelector('.yhold').classList.remove('gone');
              sfx.chime();
              yardBusy = 0;
              if (then) then();
            }, 250);
          }
        }, reduceMotion ? 20 : 140);
      };
    yardWalk(-250, 680, () => {
      yardSt.face = -1;
      yardFace(svg.querySelector('.yexf'));
      put();
    });
  }
  // water what was tapped (wx, wy: its foot): over to it, the can tipped, drops, the earth darker, a sparkle
  function yardWater(wx, wy, tree) {
    if (yardBusy) return;
    if (!yardSt.hold || yardSt.lvl < 0.1) return yardFill(() => yardWater(wx, wy, tree));
    yardBusy = 1;
    const left = wx - 110 < -420,
      sx = left ? wx + 110 : wx - 110,
      sy = Math.max(656, Math.min(692, wy + 40)); // (the lawn in view: the explorer's feet on it)
    yardWalk(sx, sy, () => {
      const svg = $app.querySelector('.ysvg'),
        ex = svg.querySelector('.yex');
      yardSt.face = left ? -1 : 1;
      yardFace(svg.querySelector('.yexf'));
      ex.classList.add('pour');
      svg.querySelector('.ypour').setAttribute('transform', 'rotate(36)');
      const fx = svg.querySelector('.yfx'),
        ns = 'http://www.w3.org/2000/svg',
        sp = left ? -1 : 1,
        drops = document.createElementNS(ns, 'g');
      drops.setAttribute('class', 'ydrops');
      drops.innerHTML = [0, 1, 2, 3, 4, 5].map((j) => `<path style="--j:${j}" d="M${sx + sp * (80 + (j % 3) * 7)} ${sy - 44} q-4 9 0 12 q4 -3 0 -12z" fill="#7fd8ff" stroke="#3d7be0" stroke-width="1.4"/>`).join('');
      fx.appendChild(drops);
      [0, 450, 900].forEach((ms) => setTimeout(() => sfx.splash(), ms));
      // (v2.15.4) the earth darkened where the water soaks in: an uneven patch, darker in the middle, a few drops
      // round it, a glint of water
      const wet = document.createElementNS(ns, 'g'),
        wy2 = tree ? 612 : Math.max(612, wy),
        rx = tree ? 74 : 50,
        ry = tree ? 12 : 9,
        blob = (cx, cy, ax, ay, j) => {
          const pts = [...Array(12).keys()].map((i) => {
            const a = (i / 12) * Math.PI * 2,
              q = 0.72 + Math.random() * 0.5 * j;
            return [cx + Math.cos(a) * ax * q, cy + Math.sin(a) * ay * q];
          });
          const mid = (a, b) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
          return `M${mid(pts[11], pts[0])}` + pts.map((p, i) => ` Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pts[(i + 1) % 12])}`).join('') + 'Z';
        };
      wet.setAttribute('class', 'ywetp');
      wet.innerHTML = `<path d="${blob(wx, wy2, rx, ry, 1)}" fill="#6b4426" opacity=".32"/><path d="${blob(wx + (Math.random() - 0.5) * 12, wy2, rx * 0.6, ry * 0.6, 1)}" fill="#4a2e1a" opacity=".3"/>${[0, 1, 2].map(() => { const a = Math.random() * Math.PI * 2; return `<ellipse cx="${(wx + Math.cos(a) * rx * 1.15).toFixed(1)}" cy="${(wy2 + Math.sin(a) * ry * 1.2).toFixed(1)}" rx="${(4 + Math.random() * 5).toFixed(1)}" ry="${(1.6 + Math.random() * 1.6).toFixed(1)}" fill="#6b4426" opacity=".3"/>`; }).join('')}<path d="M${(wx - rx * 0.3).toFixed(1)} ${(wy2 - ry * 0.25).toFixed(1)} q${(rx * 0.2).toFixed(1)} -3 ${(rx * 0.4).toFixed(1)} 0" stroke="#bfe6ff" stroke-width="2.2" fill="none" opacity=".7" stroke-linecap="round"/>`;
      svg.querySelector('.ywet').appendChild(wet);
      setTimeout(() => {
        ex.classList.remove('pour');
        svg.querySelector('.ypour').removeAttribute('transform');
        drops.remove();
        yardLevel(yardSt.lvl - 0.34);
        const t = document.createElementNS(ns, 'text');
        t.setAttribute('class', 'yspark');
        t.setAttribute('x', wx);
        t.setAttribute('y', tree ? 300 : wy - 40);
        t.setAttribute('font-size', tree ? 64 : 44);
        t.setAttribute('text-anchor', 'middle');
        t.textContent = '✨';
        fx.appendChild(t);
        sfx.chime();
        setTimeout(() => t.remove(), 1600);
        setTimeout(() => wet.remove(), 9000);
        yardBusy = 0;
      }, reduceMotion ? 200 : 1500);
    });
  }
  // (v2.15.3) out of the dining room's sliding door into the backyard (Back comes back in), standing by that door
  function houseYardTrip(ret) {
    sfx.whoosh();
    houseDuaHide();
    yardSt = Object.assign(yardSt || { lvl: 0.2, hold: false }, { x: -560, face: 1 });
    go('yard', { ret });
  }
  // in and out of the house: its door glows warm, a glow fills the screen and the other side comes up through it
  function houseTrip(into, el) {
    if (document.body.classList.contains('busy')) return;
    sfx.whoosh();
    houseDuaHide();
    const swap = () => {
      if (into) go('house', { x: ART.HOUSE.ENTRY.x, fl: 0, face: 1, enter: true });
      else {
        spot = 'home';
        inGarden = true;
        go('map');
      }
    };
    if (reduceMotion) return swap();
    const r = el && el.getBoundingClientRect(),
      x = r && r.width ? r.left + r.width / 2 : innerWidth / 2,
      y = r && r.width ? r.top + r.height * 0.78 : innerHeight / 2;
    document.body.classList.add('busy');
    if (into && el) {
      el.innerHTML = ART.cottage(isNight(), true); // (its door opens on a warm light)
      el.classList.add('hzoom');
    }
    const ov = document.createElement('div');
    ov.className = 'gtrip htrip ' + (into ? 'in' : 'out');
    ov.style.setProperty('--gx', x + 'px');
    ov.style.setProperty('--gy', y + 'px');
    ov.innerHTML = '<i class="gt-glow"></i>' + [...Array(12).keys()].map((j) => `<b style="--j:${j};--dx:${Math.round((((j * 37) % 12) - 6) * 28)}px;--dy:${Math.round((((j * 53) % 12) - 6) * 36)}px">✦</b>`).join('');
    document.body.appendChild(ov);
    setTimeout(() => {
      document.body.classList.remove('busy');
      swap();
      requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('done')));
      setTimeout(() => ov.remove(), 1200);
    }, 1150);
  }
  V.journal = () => {
    const prof = P(),
      wi = inGarden ? GARDEN_W : st.w != null && st.w !== GARDEN_W ? st.w : Math.max(0, worldOf(S[prof.at] || S[0])),
      pg = JOURNAL[wi],
      has = (k) => prof.found.includes(k),
      keys = pageKeys(wi),
      got = keys.filter(has).length;
    const tabs = inGarden ? '' : WORLDS.map((_, w) => {
      const done = pageKeys(w).every(has);
      return `<button class="jtab ${w === wi ? 'on' : ''} ${done ? 'done' : ''}" data-act="jpage" data-w="${w}" style="--tc:${ART.WORLDS[w].accent}" aria-label="World ${w + 1}">${ART.props[WORLD_ICON[w]] || ''}${done ? '<i>✓</i>' : ''}</button>`;
    }).join('');
    const things = pg.map
      .map((k) => `<button class="jit ${has('p:' + k) ? 'got' : ''}" data-act="jhint" data-k="p:${k}"><span class="jpic">${ART.props[k]}</span><small>${has('p:' + k) ? PROP_NAME[k] : '?'}</small></button>`)
      .join('');
    // (v2.13.0) beside a sūrah's name: the red "new" dot (as in My Explorer) when some of its pictures can be found
    // now, a faint 🔒 while none can yet (no step finished where they are)
    const jtip = (x) => {
      const left = x.es.filter((e) => !has('e:' + e));
      return left.some((e) => jEarnable('e:' + e, prof)) ? '<i class="newdot jnew" aria-label="New things to find"></i>' : left.length ? '<span class="jlock" aria-label="Finish a step first">🔒</span>' : '';
    };
    const suras = pg.suras
      .map((x) => `<div class="jsura"><button class="jsname" data-act="jgo" data-n="${x.n}">${BYN[x.n].name} ›${jtip(x)}</button><div class="jems">${x.es.map((e) => `<span class="jem ${has('e:' + e) ? 'got' : ''}">${e}</span>`).join('')}</div></div>`)
      .join('');
    return `<div class="screen jscr">
    ${bar(inGarden ? 'The Garden Journal' : 'My Journal', inGarden ? `${got} of ${keys.length} found` : `${prof.found.length} of ${JKEYS.size} found`, 'map', riddleBtn(prof))}
    ${tabs ? `<div class="jtabs">${tabs}</div>` : ''}
    <div class="jbook${inGarden ? ' jgarden' : ''}">
      <div class="jpage" data-w="${wi}">
        <i class="jribbon" aria-hidden="true"></i>
        <div class="jhead"><b>World ${wi + 1}<small>${worldName(wi)}</small></b><span>${got}/${keys.length}${prof.jdone.includes(wi) ? ' ✓' : ' 🎁'}</span></div>
        <div class="jsec">On the map</div>
        <div class="jgrid">${things}</div>
        <div class="jsec">In the sūrahs' pictures</div>
        ${suras}
        ${inGarden ? '<div class="jfoot">🌷 🏮 🌷</div>' : `<div class="jfoot"><span>‹</span> ${wi + 1} / ${WORLDS.length} <span>›</span></div>`}
      </div>
    </div>
    <p class="saveinfo center">Tap a thing on the map, or a picture in Look &amp; Repeat, to add it.</p>
  </div>`;
  };
  // turn the page: tap a tab, or swipe the book left and right
  function turnPage(w, dir) {
    if (inGarden || w < 0 || w >= WORLDS.length || w === st.w) return; // (the Garden's journal: its one page)
    sfx.tap();
    st.w = w;
    render();
    const pg = document.querySelector('.jpage');
    if (pg && !reduceMotion) pg.animate([{ transform: `translateX(${dir * 60}px) rotateY(${dir * 12}deg)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-out' });
  }
  /* Swipe left or right on anything with pages (as well as its buttons): `where(target)` says whether a swipe
     starting there counts, `turn(dir)` goes forward (1) or back (-1). */
  const SWIPES = [];
  function onSwipe(where, turn) {
    SWIPES.push({ where, turn });
  }
  // On a phone the touch events decide (the browser may cancel pointer events once it takes over a gesture, but a
  // touch always ends); with a mouse, the pointer events
  let swipe0 = null;
  const swipeStart = (t, x, y) => {
    const sw = t && t.closest ? SWIPES.find((q) => q.where(t)) : null;
    swipe0 = sw ? { sw, x, y } : null;
  };
  const swipeEnd = (x, y) => {
    if (!swipe0) return;
    const { sw } = swipe0,
      dx = x - swipe0.x,
      dy = y - swipe0.y;
    swipe0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) sw.turn(dx < 0 ? 1 : -1);
  };
  document.addEventListener('touchstart', (e) => (e.touches.length === 1 ? swipeStart(e.target, e.touches[0].clientX, e.touches[0].clientY) : (swipe0 = null)), { passive: true, capture: true });
  document.addEventListener('touchend', (e) => e.changedTouches[0] && swipeEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY), { passive: true, capture: true });
  document.addEventListener('pointerdown', (e) => e.pointerType !== 'touch' && swipeStart(e.target, e.clientX, e.clientY), true);
  document.addEventListener('pointerup', (e) => e.pointerType !== 'touch' && swipeEnd(e.clientX, e.clientY), true);
  // the page slides in from the side it came from
  function slideIn(el, dir) {
    if (el && !reduceMotion) el.animate([{ transform: `translateX(${dir * 60}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' });
  }
  // Look & Repeat: the next āyah or the one before (like tapping the numbers)
  // (v2.13.1) bedtime: swipe the panel (the sūrah's name) to the next one or back (v2.13.3: not the scene)
  onSwipe(
    (t) => st.view === 'bedtime' && !!t.closest('.btbody'),
    (dir) => {
      const from = st.step >= BT_STEPS.length ? BT_STEPS.length : st.step,
        j = Math.max(0, Math.min(BT_STEPS.length - 1, from + dir));
      if (j === st.step || st.wait) return;
      sfx.tap();
      stopAudio();
      st.step = j;
      btUpdate(dir);
    },
  );
  onSwipe(
    (t) => st.view === 'learn' && st.phase !== 'chain' && !!t.closest('.lcard'),
    (dir) => {
      const c = ctx(),
        k = st.a + dir;
      if (k < c.from || k > c.to) return;
      sfx.tap();
      Object.assign(st, { a: k, phase: 'repeat', popped: [false, false, false], peek: false, chain: 0 });
      render(true); // (it slides in: render)
    },
  );
  // Word Steps: the same, from the āyah's picture, beads and words
  onSwipe(
    (t) => st.view === 'words' && !!t.closest('.wstage'),
    (dir) => {
      const c = ctx(),
        q = (st.pc || 0) + dir,
        k = st.a + dir;
      sfx.tap();
      // (v2.12.1) a long āyah: its pieces first, then on to the next āyah
      if (q >= 0 && q < piecesOf(S[st.i].ayat[st.a]).length) Object.assign(st, { pc: q, w: 1, phase: 'build', shown: [] });
      else if (k < c.from || k > c.to) return;
      else Object.assign(st, { a: k, pc: dir < 0 ? piecesOf(S[st.i].ayat[k]).length - 1 : 0, w: 1, phase: 'build', shown: [] });
      render(true); // (it slides in: render)
    },
  );
  // the journal: turn the page
  onSwipe(
    (t) => st.view === 'journal' && !!t.closest('.jbook'),
    (dir) => turnPage(st.w + dir, dir),
  );
  // How to play (and the Teacher's welcome): the next card or the one before
  onSwipe(
    (t) => !!t.closest('#modal.show .intro'),
    (dir) => {
      const c = document.querySelector('#modal.show .intro'),
        k = +c.dataset.k + dir,
        guide = c.dataset.g === '1';
      if (k < 0 || k >= INTRO.length - (guide ? 1 : 0)) return;
      sfx.tap();
      showIntro(k, guide);
      slideIn(document.querySelector('#modal .intro'), dir);
    },
  );


  /* ================= THE STRANGER =================
     Never on the map (that's the children's safe playground). He guards the bridges further up, from World 4 on:
     once every sūrah from An-Nās through World 3 is memorized (green), the first time the explorer sets out from the
     map or the journal for a sūrah in a later world, he meets them at the bridge, with your Teacher at their side:
     "Let's see if you deserve to go past <world>!" He tries that world's elements three times; each one stops short
     (the Qur'an in your heart protects you), he is taken aback, "You're stronger than I thought!", and he goes, and
     on they walk to the sūrah they chose. He comes back once more each time the next world is complete counting from
     the start (Worlds 4, 5 and 6): gaps hold him back, and when several are due at once only the latest comes.
     Nothing is lost and nothing is won. With all 37 memorized, back on the map he comes one last time with every
     element of every world, none reach you, and he wishes you well and never comes again.
     prof.strangers: the gates he has kept (2-5: after Worlds 3-6), 7 = the last. Switch: prefs.stranger. */
  const worldMemorized = (wi, prof) => S.filter((s) => worldOf(s) === wi).every((s) => surahDone(s, prof));
  const allMemorized = (prof) => J.every((s) => surahDone(s, prof)); // (Juz ʿAmma: the Summit crown, the Stranger's farewell)
  const strangerDue = (prof) => WORLDS.map((_, wi) => wi).filter((wi) => worldMemorized(wi, prof));
  // the last world memorized counting from the start, with every one before it memorized too (-1: not even World 1)
  function memorizedUpTo(prof) {
    let g = -1;
    while (g < WORLDS.length - 1 && worldMemorized(g + 1, prof)) g++;
    return g;
  }
  // the gate he keeps before a sūrah in world wi (the world memorized up to), or null
  function strangerGate(prof, wi) {
    if (!prefs.stranger || noExplorers() || !prof.made || !begun(prof)) return null;
    const g = memorizedUpTo(prof);
    if (g < 2 || g >= WORLDS.length - 1 || wi <= g || allMemorized(prof)) return null;
    return prof.strangers.includes(g) ? null : g;
  }
  // the last time: one of each element, as each world has it
  const ALL_THROWS = [['rock', 0], ['acorn', 0], ['vines', 1], ['acorn', 1], ['sand', 2], ['water', 2], ['wind', 4], ['ice', 6]];
  // the last time: back on the map with the whole Juz memorized
  function maybeStranger() {
    const prof = P();
    if (!prefs.stranger || st.view !== 'map' || noExplorers() || !prof.made || !begun(prof) || document.getElementById('modal').classList.contains('show') || document.body.classList.contains('busy')) return;
    if (allMemorized(prof) && !prof.strangers.includes(7)) startStranger(7);
  }
  // then: where the explorer was going (the sūrah), to carry on there after he goes
  function startStranger(w, then) {
    stopAudio();
    sfx.whoosh();
    go('stranger', { w, step: 0, phase: 'talk', hits: 0, then: then || null });
  }
  // the lines, step by step: [who, words, button] (who: 's' the Stranger, 't' your Teacher)
  function strangerScript(w) {
    const nm = P().name ? esc(P().name) : 'this explorer',
      world = w === 7 ? '' : WORLDS[w].name;
    if (w === 7)
      return [
        ['s', `One last time! Let’s see if anything from all seven worlds can reach you.`, 'Next ›'],
        ['t', `${nm} holds the whole of Juz ʿAmma in their heart. Nothing can hurt them now.`, '🛡️ Stand strong!'],
        ['s', `Not even one?! Every world, and nothing reached you…`, 'Next ›'],
        ['s', `MāshāAllāh! The whole Juz in your heart. Go well, little hafiz. I won’t trouble you again.`, 'Walk on ▶'],
      ];
    return [
      ['s', `Halt! Let’s see if you deserve to go past ${world}!`, 'Next ›'],
      ['t', `${nm} memorized every sūrah all the way through ${world}. They’re strong in their heart: you can’t hurt them!`, '🛡️ Stand strong!'],
      ['s', `What?! It didn’t even touch you!`, '🛡️ Stand strong!'],
      ['s', `Impossible! Again…`, '🛡️ Stand strong!'],
      ['s', `Oh wow… you are stronger than I thought!`, 'Walk on ▶'],
    ];
  }
  V.stranger = () => {
    const w = st.w,
      wi = w === 7 ? 6 : w,
      sc = strangerScript(w),
      [who, words, btn] = sc[Math.min(st.step, sc.length - 1)],
      s = S.find((x) => worldOf(x) === wi);
    const last = st.step >= sc.length - 1,
      mood = st.gone || (last && w === 7) ? 'happy' : st.hit || last ? 'hit' : '';
    return `<div class="screen eldscr strscr" style="${cv(s.color)}">
    ${eldWorld(s, w === 7 ? 'summit' : w)}
    <div class="eldtop"><span class="eldtitle">${w === 7 ? 'The whole Juz ʿAmma' : `World ${w + 1} · ${WORLDS[w].name}`}</span></div>
    <div class="arena">
      <div class="eldbubble ${who === 's' ? 'fromright' : ''}"><b class="who">${who === 's' ? 'The Stranger' : 'Your Teacher'}</b>${words}</div>
      <div class="foe"><div class="eldfig">${elderArt(who === 't' ? 'happy' : '')}</div></div>
      <div class="me"><div class="mefig">${explorer({ view: 'front', mood: 'shine' })}</div><i class="strshield"></i></div>
      <div class="strfoe ${st.gone ? 'gone' : ''}"><div class="strfig">${ART.stranger(mood)}</div></div>
    </div>
    <div class="row"><button class="btn go wide" data-act="strnext" ${st.phase === 'anim' ? 'disabled' : ''}>${btn}</button></div>
  </div>`;
  };
  // one throw: the element flies from the Stranger and stops at the shield around the explorer
  function strangerThrow(kind, wi, then) {
    const arena = document.querySelector('.strscr .arena'),
      from = document.querySelector('.strfig svg'),
      me = document.querySelector('.strscr .mefig svg'),
      shield = document.querySelector('.strshield');
    if (!arena || !from || !me) return then();
    const A = arena.getBoundingClientRect(),
      a = from.getBoundingClientRect(),
      b = me.getBoundingClientRect();
    const x0 = a.left - A.left + a.width * 0.25,
      y0 = a.top - A.top + a.height * 0.35,
      x1 = b.left - A.left + b.width * 0.85,
      y1 = b.top - A.top + b.height * 0.4;
    const e = document.createElement('span');
    e.className = 'eldproj';
    e.textContent = throwIc(kind, wi);
    e.style.left = x0 + 'px';
    e.style.top = y0 + 'px';
    arena.appendChild(e);
    sfx.whoosh();
    const fly = e.animate(
      [
        { transform: 'translate(0,0) rotate(0) scale(.8)' },
        { transform: `translate(${(x1 - x0) / 2}px, ${(y1 - y0) / 2 - 60}px) rotate(-160deg) scale(1.1)`, offset: 0.5 },
        { transform: `translate(${x1 - x0}px, ${y1 - y0}px) rotate(-320deg) scale(1)` },
        { transform: `translate(${x1 - x0 + 40}px, ${y1 - y0 - 30}px) rotate(-400deg) scale(.4)`, opacity: 0 },
      ],
      { duration: reduceMotion ? 300 : 1000, easing: 'ease-in-out', fill: 'forwards' },
    );
    setTimeout(() => {
      // it stops short: the shield glows, sparkles, and the Stranger is taken aback
      sfx.boop();
      if (shield && !reduceMotion) shield.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 0.85, transform: 'scale(1.05)', offset: 0.3 }, { opacity: 0, transform: 'scale(1.2)' }], { duration: 700, easing: 'ease-out' });
      burstAt(me, 6, ['✨', '⭐']);
    }, reduceMotion ? 150 : 660);
    setTimeout(() => {
      fly.cancel();
      e.remove();
      then();
    }, reduceMotion ? 320 : 1020); // (a timer, not onfinish: it always comes)
  }
  function strangerNext() {
    const sc = strangerScript(st.w),
      w = st.w,
      wi = w === 7 ? 6 : w;
    if (st.phase === 'anim') return;
    if (st.step >= sc.length - 1) {
      // he goes (happy at the very last), and the walk goes on
      const prof = P();
      // this gate kept, and any before it (when several came due at once, only the latest came); the last: all
      for (let x = 0; x <= Math.min(w, WORLDS.length - 1); x++) prof.strangers.includes(x) || prof.strangers.push(x);
      if (!prof.strangers.includes(w)) prof.strangers.push(w);
      save();
      st.gone = true;
      render();
      sfx.chime();
      const then = st.then;
      setTimeout(() => st.view === 'stranger' && (then ? go(then.view, then) : go('map')), reduceMotion ? 200 : 1100);
      return;
    }
    // the steps after "Stand strong!" are throws: three of the world's elements, or every element at the end
    const throwsNow = w === 7 ? (st.step === 1 ? ALL_THROWS : []) : st.step >= 1 ? [[WORLD_THROWS[wi][(st.step - 1) % 2], wi]] : [];
    if (!throwsNow.length) {
      sfx.tap();
      st.step++;
      render();
      return;
    }
    st.phase = 'anim';
    st.hit = false;
    render();
    let j = 0;
    const one = () => {
      if (st.view !== 'stranger') return;
      if (j >= throwsNow.length) {
        st.phase = 'talk';
        st.hit = true;
        st.step++;
        render();
        return;
      }
      const [k, kw] = throwsNow[j++];
      strangerThrow(k, kw, () => setTimeout(one, 120));
    };
    one();
  }

  /* ================= THE WISE ELDER =================
     Once the game has been open 7 minutes, every 7 minutes there is a 1 in 3 chance that, on the map, the Wise
     Elder (a kind old man who knows the whole Qur'an by heart) joins the explorer on the path and asks 3 to 7 questions (by its length) from one memorized sūrah: what comes after an āyah, or
     finish an āyah. No Listen, no hints: a grown-up taps "Said it!" or "Not quite". He is glad at a right answer and comforts after a miss.
     Every miss costs something. The world sends what it has (two kinds per world, shown on its sign: a rolling rock, rain,
     acorns, wind, sand, vines), and what the explorer wears decides what happens:
       - something worn that blocks that throw takes the hit: ordinary gear falls itself; golden or hero gear
         holds (the next thing on the list falls instead), except in a golden sūrah, where it falls too;
       - nothing that blocks it: the explorer wobbles (no hurting), and the next thing on the list falls.
     The list: worn things (not golden) best first, then other things owned, then one sticker, then golden
     things only when nothing else is left (golden ones too, in a golden sūrah). Star badges and the comfy
     starter clothes are never taken. Everything falls at that sūrah, until a review game there wins it all back;
     then he comes back for a rematch. All three right: safe, and a small gift (a special one in a rematch).
     After the summit, wins earn the hero armor, shield and sword; with all three, the map has a Test button to
     take his test any time. At the summit he gives the explorer his staff and walks without it from then on.
     The Grown-up Corner can switch him off. */
  const APP_OPENED = Date.now();
  const ELDER_EVERY = 7 * 60000; // one chance in each 7 minutes
  let elderRoll = APP_OPENED; // one roll in each 7-minute window
  // he can also turn up while you stay on the map (the 7 minutes count from opening the game, wherever you are)
  setInterval(() => !document.hidden && st.view === 'map' && maybeElder(), 30000);
  const HERO = ['hero-armor', 'hero-shield', 'hero-sword'];
  const heroReady = (prof) => HERO.every((id) => prof.items.includes(id));
  // at the summit he hands the explorer his staff; from then on he walks without it
  const hasStaff = (prof) => prof.items.includes(STAFF) || prof.pending.some((g) => g.id === STAFF);
  const elderArt = (mood) => ART.elder(mood, hasStaff(P()));
  const memorizedList = (prof) => S.filter((s) => surahDone(s, prof));
  function maybeElder() {
    const prof = P(),
      m = document.getElementById('modal');
    if (!prefs.teacher || st.view !== 'map' || windG || m.classList.contains('show') || document.body.classList.contains('busy') || noExplorers() || !prof.made) return;
    // a rematch (once the things are back) comes on the usual timer too, not straight after revising
    const re = prof.rematchReady.length > 0;
    if (!re && !memorizedList(prof).length) return;
    if (window.__elderNow) return meetElder(false, re); // tests only: skip the waiting and the chance
    if (!re && memorizedList(prof).length < 3) return; // he starts coming once three sūrahs are memorized (enough to revise)
    if (Date.now() - elderRoll < ELDER_EVERY || Date.now() - prof.teacherAt < ELDER_EVERY) return;
    elderRoll = Date.now();
    // a campfire burning low or out: he comes more often (1 in 2 instead of 1 in 3)
    const cold = memorizedList(prof).some((x) => !prof.fix.includes(x.n) && fireOf(x, prof) <= 1);
    if (Math.random() < (cold ? 1 / 2 : 1 / 3)) meetElder(false, re);
  }
  // practised today (a game finished there, or his test passed): his round skips it until tomorrow (v2.8.4)
  const practisedToday = (s, prof) => !!prof.fire[s.n] && dayKey(prof.fire[s.n][0]) === today();
  /* His test grows with the sūrah (v2.8.4): 3 questions for the shortest, up to 7 for the longest (by words). */
  function testSize(s) {
    const w = s.ayat.reduce((t, a) => t + wordsOf(a.ar).length, 0);
    return w < 30 ? 3 : w < 50 ? 4 : w < 80 ? 5 : w < 120 ? 6 : 7;
  }
  const NUM_WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
  // what he says in a card of his own (a bubble on the map would run off the screen)
  function teacherNote(text, gift) {
    const m = document.getElementById('modal'),
      g = gift && P().pending[0];
    m.innerHTML = `<div class="card eldmeet"><div class="eldart">${elderArt('happy')}</div><p class="eldsay">“${text}”</p>${g ? `<button class="giftbtn dgift" data-act="opengift"><span class="rattle">${giftArt(g)}</span><b>A gift for you!</b><small>Tap to open</small></button>` : `<div class="row"><button class="btn go wide" data-act="cno">👍 OK</button></div>`}</div>`;
    m.classList.add('show');
  }
  // asked for a test with none to give: everything left is waiting to be won back, or practised already today
  function teacherBusy(prof) {
    const free = memorizedList(prof).filter((x) => !prof.fix.includes(x.n));
    teacherNote(free.length ? 'MāshāAllāh! Every sūrah you know is roaring in your heart today. Come back tomorrow!' : 'Win back your things first, then show me!');
  }
  function meetElder(anytime, rematch) {
    const prof = P(),
      free = memorizedList(prof).filter((x) => !prof.fix.includes(x.n) && !practisedToday(x, prof)), // not where things are waiting, nor practised today
      cold = free.filter((x) => fireOf(x, prof) <= 1); // campfires burning low or out
    // mostly to a cold campfire (3 times in 4 on his own visits; always when you call him), else any sūrah
    const pool = cold.length && (anytime || Math.random() < 0.75) ? cold : free;
    if (!rematch && !pool.length) return false;
    const s = rematch ? BYN[prof.rematchReady[0]] : pool[(Math.random() * pool.length) | 0];
    if (!s) return false;
    prof.teacherAt = Date.now();
    save();
    elderPlan = { i: S.indexOf(s), anytime: !!anytime, rematch: !!rematch };
    sfx.whoosh();
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="card eldmeet"><div class="eldart">${elderArt(rematch ? 'happy' : '')}</div>
      <h3>${rematch ? 'Your Teacher is back!' : anytime ? 'You call your Teacher…' : 'Your Teacher joins you on the path!'}</h3>
      <p class="eldsay">“${occasion() ? GREET[occasion()].replace(/^\S+ /, '') + ' ' : ''}${rematch ? `You found your things! Shall we walk the <b>${s.name}</b> path again?` : fireOf(s, prof) <= 1 ? `Your campfire at <b>${s.name}</b> is getting cold. Show me <b>${s.name}</b>: ${NUM_WORD[testSize(s)]} questions, no help!` : `Let’s walk this stretch together. Show me <b>${s.name}</b>: ${NUM_WORD[testSize(s)]} questions, no help!`}”</p>
      <div class="row"><button class="btn go wide" data-act="eldface">✅ I'm ready!</button><button class="btn wide" data-act="eldrun">🏃 Not now</button></div></div>`;
    m.classList.add('show');
    return true;
  }
  /* He also roams the map: a few minutes in each world, up the mountain and back down, greeting the explorers
     and patting the animals. Tap him to take his test any time (its gift comes once a day). */
  const ELDER_STAY = 4 * 60000;
  function elderWorld() {
    // (v2.12.0) up through all eight worlds and back down: the Hidden Garden too
    const k = Math.floor(Date.now() / ELDER_STAY) % 14;
    return k <= 7 ? k : 14 - k;
  }
  function tapElder(el) {
    const prof = P();
    sfx.tap();
    if (!memorizedList(prof).length && !prof.rematchReady.length) return teacherNote('As-salāmu ʿalaykum! Learn a sūrah by heart, then show me 😊');
    sayOnMap(el, 'As-salāmu ʿalaykum! 😊', 1400);
    setTimeout(() => {
      if (st.view === 'map' && !meetElder(true, prof.rematchReady.length > 0)) teacherBusy(prof);
    }, 700);
  }
  let elderPlan = null;
  /* A new explorer's first steps on the map: the Wise Elder greets them, tells them about the quest, and hands them
     their walking stick (they start without one). With him switched off, they simply get the stick. */
  /* The same cards are How to play (Grown-up Corner), without the walking stick at the end. */
  const INTRO = [
    (nm) => [`<div class="eldart">${noExplorers() ? ART.elder('happy') : elderArt('happy')}</div>`, `As-salāmu ʿalaykum, ${nm}!`, 'I’m your Teacher. I know the whole Qur’an by heart, and I’ll walk with you.'],
    () => [`<div class="intart worlds">${WORLD_ICON.map((k) => ART.props[k] || '').join('')}</div>`, 'Seven worlds to climb', 'From An-Nās to the mountain top, one sūrah at a time.'],
    () => [
      `<div class="intart steps">${[['👀', 'Look &amp; Repeat'], [`<svg viewBox="0 0 48 16" width="48" height="16" aria-hidden="true"><path d="M4 8H44" stroke="#c9c2d9" stroke-width="2"/>${WCOL.slice(0, 4).map((c, j) => `<circle cx="${6 + j * 12}" cy="8" r="5" fill="${c}"/>`).join('')}</svg>`, 'Word Steps'], ['🐸', 'Stepping Stones'], ['🧩', 'Picture Puzzle']].map(([ic, t]) => `<span><i>${ic}</i><small>${t}</small></span>`).join('')}</div>`,
      'Four steps for each sūrah',
      'Two to learn it, then two games to remember it.',
    ],
    () => [
      `<div class="intart listenart"><span class="ls-tap"></span><span class="listen show"><span class="ic"><svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="#fff"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18.3 6.5a7.5 7.5 0 0 1 0 11"/></svg></span><span><b>Listen</b></span></span><span class="readart">📖<small>Read</small></span></div>`,
      'Listen and read',
      'Tap Listen to hear the reciter, as slow and as many times as you like. 📖 Read shows the whole sūrah.',
    ],
    // (v2.12.11) the gift box rattles, is tapped, opens, and the things inside come out
    () => [`<div class="intart giftpop"><span class="gp-box gp-shut">${ART.gift({ tier: 3 })}</span><span class="gp-box gp-open">${ART.gift({ tier: 3, open: true })}</span><span class="gp-tap"></span>${['explorer-cap', 'leaf-cape', 'ladybug-buddy'].map((id, j) => (ITEM[id] ? `<span class="gp-item" style="--j:${j};--x:${[-80, 0, 80][j]}px;--y:${[-10, -60, -10][j]}px">${itemPic(id)}</span>` : '')).join('')}</div>`, 'Gifts at every step', 'Win treasures, then dress up your explorer in My Explorer!'],
    // (v2.12.9) the campfire with its word: (v2.12.11) roaring, burning down to low, then roaring again (practised)
    () => [`<div class="intart cfcycle">${[5, 4, 3, 2, 1, 0].map((l, j) => `<span class="cfstep" style="--j:${j}">${ART.campfire(l)}</span><small class="cfword" style="--j:${j}">${FIRE_WORD[l]}</small>`).join('')}</div>`, 'Keep the campfires burning', 'Every sūrah you learn gets one. Practise it now and then so it never goes out.'],
    // (v2.12.10) a finger taps a sheep on the map, and it flies into the journal
    () => [`<div class="intart jtap"><span class="jt-thing">${ART.props['meadow-sheep'] || ''}</span><span class="jt-fly">${ART.props['meadow-sheep'] || ''}</span><span class="jt-tap"></span><span class="jt-book">${BOOK_IC}<b>+1</b></span></div>`, 'Fill your journal', 'Tap animals and things on the map and in the pictures to collect them.'],
    // (v2.12.10) the explorer's own tree, growing from a seedling to full of fruit
    () => [`<div class="intart treegrow">${growingTree()}</div>`, 'Watch your tree grow', 'It grows with every āyah you learn, blossoms, then bears fruit as you practise.'],
    () => [`<div class="intart clockart">${CLOCK_SVG}</div>`, 'A little every day', '5 to 10 minutes a day is plenty. Stop while it’s still fun!'],
    () => [`<div class="intart">${itemPic('twig')}</div>`, 'Your walking stick', 'Every explorer needs one. Here is yours. Bismillāh!'],
  ];
  // (v2.12.10) How to play's pictures: a stopwatch drawn crisp (the ⏱️ emoji blurred at that size), the growing tree
  const CLOCK_SVG = `<svg viewBox="0 0 100 110" aria-hidden="true"><g stroke="#2b2340" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><rect x="40" y="6" width="20" height="10" rx="4" fill="#ff7a59"/><rect x="45" y="14" width="10" height="10" fill="#c9d2e3"/><path d="M78 24L86 16" fill="none"/><circle cx="50" cy="64" r="40" fill="#ff7a59"/><circle cx="50" cy="64" r="31" fill="#fffaf0"/></g><path d="M50 64L64.5 38.9A29 29 0 0 1 75.1 49.5Z" fill="#5fd27a" opacity=".55"/><g stroke="#2b2340" stroke-width="3" stroke-linecap="round">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => { const r = (a * Math.PI) / 180, k = a % 90 ? 26 : 23; return `<path d="M${(50 + k * Math.sin(r)).toFixed(1)} ${(64 - k * Math.cos(r)).toFixed(1)}L${(50 + 29 * Math.sin(r)).toFixed(1)} ${(64 - 29 * Math.cos(r)).toFixed(1)}"/>`; }).join('')}<path class="clk-hand" d="M50 64L50 40" stroke-width="4"/></g><circle cx="50" cy="64" r="4" fill="#2b2340"/><path d="M60 34Q68 38 72 46" fill="none" stroke="#fff" stroke-width="3" opacity=".6"/></svg>`;
  // (v2.12.11) stages at the campfire's pace, framed to the full tree (no sky above it): the first drawn at once, the rest in quiet moments (each tree is a big
  // drawing), added to the card as they come
  const GROW_AT = [0.03, 0.12, 0.26, 0.45, 0.7, 1]; // (v2.12.15: six, eight felt slow)
  let growKept = null;
  function growStep(prof, j) {
    const sz = GROW_AT[j],
      i = treeInfo(prof, sz),
      t = ART.tree({ seed: growKept.seed, size: sz, leaves: i.leaves, blossoms: i.blossoms, flowers: i.flowers.slice(0, 8), fruits: i.fruits, lanterns: [], seen: {}, night: false });
    return `<svg class="tg-step" style="--j:${j}" viewBox="-40 -92 480 702" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${t.tree}${t.front}</svg>`;
  }
  function growingTree() {
    const prof = P();
    if (!prof) return ART.props['meadow-tree'] || '';
    const seed = seedOf(prof.id);
    if (!growKept || growKept.seed !== seed) growKept = { seed, steps: [], busy: false };
    if (!growKept.steps[0]) growKept.steps[0] = growStep(prof, 0);
    warmGrow();
    return growKept.steps.join('');
  }
  function warmGrow() {
    if (!growKept || growKept.busy || growKept.steps.length >= GROW_AT.length) return;
    growKept.busy = true;
    const run = () => {
      const prof = P(),
        g = growKept;
      g.busy = false;
      if (!prof || seedOf(prof.id) !== g.seed || g.steps.length >= GROW_AT.length) return;
      const j = g.steps.length;
      g.steps[j] = growStep(prof, j);
      const box = document.querySelector('#modal .treegrow');
      if (box && box.querySelectorAll('.tg-step').length === j) box.insertAdjacentHTML('beforeend', g.steps[j]);
      warmGrow();
    };
    window.requestIdleCallback ? requestIdleCallback(run, { timeout: 600 }) : setTimeout(run, 60);
  }
  function maybeIntro() {
    const prof = P();
    if (st.view !== 'map' || noExplorers() || !prof.made || begun(prof) || document.getElementById('modal').classList.contains('show')) return;
    if (!prefs.teacher) {
      prof.greeted = true;
      save();
      render();
      return;
    }
    showIntro(0);
  }
  // guide: How to play (it can be closed, and ends with "Let's play!" instead of the walking stick)
  function showIntro(k, guide) {
    if (P()) growingTree(); // (its growing tree gets drawn while the first cards are read)
    const n = guide ? INTRO.length - 1 : INTRO.length,
      m = document.getElementById('modal'),
      [art, h, p] = INTRO[k](!noExplorers() && P().name ? esc(P().name) : 'explorer');
    const last = k === n - 1;
    m.innerHTML = `<div class="card eldmeet intro" data-k="${k}" data-g="${guide ? 1 : 0}">${guide ? '<button class="cardx" data-act="cno" aria-label="Close">✕</button>' : ''}${art}<h3>${h}</h3><p class="eldsay">${p}</p>
      <div class="introdots">${[...Array(n).keys()].map((j) => `<i class="${j === k ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row">${k ? `<button class="btn introback" data-act="intro" data-k="${k - 1}" ${guide ? 'data-g="1"' : ''} aria-label="Back">‹ Back</button>` : ''}<button class="btn go wide" data-act="intro" data-k="${k + 1}" ${guide ? 'data-g="1"' : ''}>${!last ? 'Next ›' : guide ? 'Let’s play! ▶' : `<span class="btnic">${itemPic('twig')}</span>Take it!`}</button></div></div>`;
    m.classList.add('show');
  }

  /* the throws, what blocks them, and what each world has */
  const THROW = {
    rock: { ic: '🪨', name: 'a rock', slots: ['shield', 'pet'] },
    wind: { ic: '💨', name: 'a gust of wind', slots: ['cape', 'top'] },
    water: { ic: '💧', name: 'a splash of water', slots: ['shoes'] },
    acorn: { ic: '🌰', name: 'a shower of acorns', slots: ['hat', 'hijab'] },
    sand: { ic: '✨', name: 'a swirl of sand', slots: ['glasses'] },
    vines: { ic: '🌿', name: 'a tangle of vines', slots: ['stick'] },
    ice: { ic: '🧊', name: 'a shower of hailstones', slots: ['top', 'hat'] }, // jackets and winter hats
  };
  const WORLD_THROWS = [['rock', 'acorn'], ['vines', 'acorn'], ['sand', 'water'], ['rock', 'sand'], ['wind', 'sand'], ['wind', 'water'], ['wind', 'ice'], ['water', 'acorn']]; // (the Hidden Garden's: its fountain and its fruit trees)
  // the same throw, as each world has it
  // (the meadow's are apples from its apple trees: the same as acorns, stopped by a hat or hijab)
  const THROW_AS = { 0: { acorn: 'a shower of apples' }, 4: { sand: 'a swirl of stardust' }, 5: { water: 'a burst of rain' }, 7: { water: 'a splash from the fountain', acorn: 'a shower of pomegranates' } };
  const THROW_IC = { 0: { acorn: '🍎' }, 7: { water: '⛲', acorn: '🍎' } };
  const throwName = (k, wi) => (THROW_AS[wi] && THROW_AS[wi][k]) || THROW[k].name;
  const throwIc = (k, wi) => (THROW_IC[wi] && THROW_IC[wi][k]) || THROW[k].ic;
  // what a thing blocks, in its tile's corner, all still (v2.9.4): its throw, a second one beside it, and the same
  // throw as another world has it under the first (acorns, and apples in the Meadow); never more than three; a thing
  // that blocks everything shows a sparkle
  function blockIcons(kinds) {
    if (kinds.length > 2) return '<i>✨</i>';
    const ks = kinds.slice().sort((a, b) => (b === 'acorn') - (a === 'acorn')), // (the acorn first: its apple goes under it)
      alt = (k) => Object.values(THROW_IC).map((x) => x[k]).filter((ic) => ic && ic !== THROW[k].ic)[0];
    return ks.map((k, j) => `<i style="grid-area:1/${j + 1}">${THROW[k].ic}</i>`).join('') + (alt(ks[0]) ? `<i style="grid-area:2/1">${alt(ks[0])}</i>` : '');
  }
  const worldThrowIcons = (wi) => (WORLD_THROWS[wi] || []).map((k) => throwIc(k, wi)).join(' ');
  const WINTER_HATS = /beanie|earflap/; // the hats that keep off the hail
  const JACKETS = /jacket|coat|hoodie|cloak|suit|vest|armor/;
  const RIDE_PET = /rocket|car|plane|train|boat|truck|helicopter|bike|ambulance|digger|bus/;
  const animalBuddy = (id) => !!id && ITEM[id] && ITEM[id].slot === 'pet' && !ITEM[id].wgold && !RIDE_PET.test(id);
  // special things block more (a future item only needs its list here)
  const EXTRA_BLOCKS = { 'hero-sword': ['rock'], 'hafiz-crown': ['sand'], 'hero-armor': Object.keys(THROW) };
  // what an item blocks: by its kind, plus any extras (the comfy starter things block nothing)
  function blocksOf(id) {
    const it = ITEM[id];
    if (!it || starter(it)) return [];
    const out = Object.keys(THROW).filter((k) => THROW[k].slots.includes(it.slot) && (it.slot !== 'pet' || animalBuddy(id)) && (it.slot !== 'top' || JACKETS.test(id)) && (k !== 'ice' || it.slot !== 'hat' || WINTER_HATS.test(id)));
    (EXTRA_BLOCKS[id] || []).forEach((k) => out.includes(k) || out.push(k));
    return out;
  }
  const isGolden = (id) => !!ITEM[id] && (!!ITEM[id].gold || ITEM[id].tier >= 4);
  // the explorer's move when a thing blocks
  const MOVE_FOR = { shield: 'shield', pet: 'pethop', cape: 'cape', top: 'look', shoes: 'march', hat: 'hattip', hijab: 'look', glasses: 'glasses', stick: 'stomp' };
  const defendMove = (id) => (id === 'hero-armor' ? 'jump' : MOVE_FOR[ITEM[id].slot] || 'jump');
  /* What happens when a throw comes: { blocker, hurt, falls: {k:'i'|'s', id} | null } */
  function strikeFor(kind, prof, goldSurah) {
    const worn = Object.values(wornOutfit(prof)).filter((id) => !isLost(id, prof));
    const cands = worn.filter((id) => blocksOf(id).includes(kind));
    const blocker = cands.find((id) => !isGolden(id)) || cands[0] || null;
    const falls = blocker && (!isGolden(blocker) || goldSurah) ? { k: 'i', id: blocker } : nextToFall(prof, goldSurah, blocker);
    return { blocker, hurt: !blocker, falls };
  }
  function nextToFall(prof, goldSurah, keep) {
    const worn = Object.values(wornOutfit(prof));
    const rank = (id) => (ITEM[id].tier || 0) * 10000 + Math.max(0, gotAt(prof, 'i:' + id));
    const canGo = (id) => ITEM[id] && !starter(ITEM[id]) && !isLost(id, prof) && id !== keep;
    const ok = (id) => canGo(id) && (goldSurah || !isGolden(id));
    const best = (list) => list.filter(ok).sort((a, b) => rank(b) - rank(a))[0];
    const w = best(worn) || best(prof.items);
    if (w) return { k: 'i', id: w };
    const keepS = (id) => STICKER[id].badge || STICKER[id].season; // (badges and special days' stickers stay)
    const stk = (prof.badge && STICKER[prof.badge] && !keepS(prof.badge) ? prof.badge : '') || prof.stickers.filter((id) => !keepS(id)).slice(-1)[0];
    if (stk) return { k: 's', id: stk };
    // nothing else left: golden things too (worn first), and last of all the one protecting
    const g = [...worn, ...prof.items].find(canGo) || (keep && canGo2(keep) ? keep : null);
    return g ? { k: 'i', id: g } : null;
    function canGo2(id) {
      return ITEM[id] && !starter(ITEM[id]) && !isLost(id, prof);
    }
  }
  // it falls at the sūrah (saved at once), until a review game there wins it back
  function dropThing(prof, f, n) {
    if (f.k === 'i') prof.lost.push({ id: f.id, n });
    else {
      prof.stickers = prof.stickers.filter((x) => x !== f.id);
      if (prof.badge === f.id) prof.badge = '';
      prof.lostSt.push({ id: f.id, n });
    }
    if (!prof.fix.includes(n)) prof.fix.push(n);
    if (!prof.rematch.includes(n)) prof.rematch.push(n);
    prof.rematchReady = prof.rematchReady.filter((x) => x !== n);
    save();
  }
  const thingPic = (f) => (f.k === 'i' ? itemPic(f.id) : ART.sticker(f.id));
  const thingName = (f) => (f.k === 'i' ? itemName(f.id) : STICKER[f.id].name + ' sticker');

  function elderQuestions(s) {
    const A = s.ayat.length,
      ks = shuffle(range({ from: 0, to: A - 1 })),
      wt = WORLD_THROWS[worldOf(s)] || ['rock'],
      qs = [],
      n = testSize(s);
    const pick = () => wt[(Math.random() * wt.length) | 0];
    for (const k of ks) {
      if (qs.length === n) break;
      const words = wordsOf(s.ayat[k].ar);
      const canNext = k < A - 1,
        canFinish = words.length >= 4;
      if (!canNext && !canFinish) continue;
      const kind = canNext && (!canFinish || Math.random() < 0.5) ? 'next' : 'finish';
      qs.push({ k, kind, cut: kind === 'finish' ? Math.ceil(words.length / 2) : 0, throw: pick() });
    }
    while (qs.length < n) qs.push(Object.assign({}, qs[qs.length % Math.max(1, qs.length)] || { k: 0, kind: 'finish', cut: 1 }, { throw: pick() }));
    return qs;
  }
  function startElder() {
    const p = elderPlan;
    if (!p) return;
    stopAudio();
    go('elder', { i: p.i, p: 0, fire0: fireOf(S[p.i], P()), qs: elderQuestions(S[p.i]), q: 0, marks: [], hurt: false, fallen: [], phase: 'intro', anytime: p.anytime, rematch: p.rematch, result: null, ack: '' });
  }
  // he walks with you: glad when you know it, comforting when the path is rough
  const ACKS = ['Well done!', 'MāshāAllāh!', 'Good job!', 'Nice!', 'Well remembered!', 'MāshāAllāh, that’s right!', 'Beautiful!'];
  V.elder = () => {
    const s = S[st.i],
      prof = P(),
      q = st.qs[st.q],
      sad = st.hurt || st.fallen.length > 0;
    const dots = st.qs.map((_, j) => `<span class="elddot ${st.marks[j] === true ? 'ok' : st.marks[j] === false ? 'bad' : j === st.q && st.phase === 'ask' ? 'cur' : ''}">${st.marks[j] === true ? '✓' : st.marks[j] === false ? '✗' : j + 1}</span>`).join('');
    let say, panel;
    if (st.phase === 'intro') {
      say = `Let’s cross this stretch together. Show me <b>${s.name}</b>, and the path stays kind!`;
      panel = `<div class="row"><button class="btn go wide" data-act="eldgo">Ask me!</button></div>`;
    } else if (st.phase === 'end') {
      const r = st.result,
        g = r.win && prof.pending[0];
      say = r.say;
      panel = `<div class="eldend">${r.html}${g ? `<button class="giftbtn dgift" data-act="opengift"><span class="rattle">${giftArt(g)}</span><b>A gift for you!</b><small>Tap to open</small></button>` : ''}</div><div class="row"><button class="btn ${g ? '' : 'go'} wide" data-act="elddone">🗺️ Back to the map</button></div>`;
    } else {
      const a = s.ayat[q.k],
        words = tajWords(s, a) || wordsOf(a.ar);
      const shown = q.kind === 'finish' ? words.slice(0, q.cut).join(' ') + ' …' : tajAyah(s, a);
      const answer = q.kind === 'finish' ? tajAyah(s, a) : tajAyah(s, s.ayat[q.k + 1]);
      say = st.ack || (q.kind === 'next' ? `${s.asma ? 'Line' : 'Āyah'} ${q.k + 1} of ${s.name}… <b>what comes after it?</b>` : `<b>Finish this ${AY(s)}</b> of ${s.name}!`);
      panel = `<div class="card eldq">
        <div class="ar-label">📖 Grown-up reads the question</div>
        <div class="ar sm" lang="ar">${shown}</div>
        ${q.kind === 'next' ? `<div class="eldpics">${a.scene.join(' ')}</div>` : ''}
        <details class="adult"><summary>👁️ Grown-up check (the answer)</summary><div class="ar sm" lang="ar">${answer}</div></details>
        ${st.phase === 'ask' ? `<div class="eldtime" data-q="${st.q}" style="--t:${ASK_MS / 1000}s" aria-hidden="true"><i></i></div>` : ''}
      </div>
      <div class="row"><button class="btn wide" data-act="eldans" data-ok="0" ${st.phase !== 'ask' ? 'disabled' : ''}>🙈 Not quite</button><button class="btn go wide" data-act="eldans" data-ok="1" ${st.phase !== 'ask' ? 'disabled' : ''}>✅ Said it!</button></div>`;
    }
    const ground = st.fallen
      .filter((f) => !f.ran)
      .map((f, j) => `<span class="eldfallen" style="--j:${j}">${thingPic(f)}</span>`)
      .join('');
    return `<div class="screen eldscr ${st.phase === 'end' ? 'ended' : ''}" style="${cv(s.color)}">
    <div class="eldtop"><span class="eldtitle">Test · ${s.name}<span class="elddots ${st.qs.length > 5 ? 'many' : ''}">${dots}</span></span>${LISTEN}</div>
    ${eldWorld(s)}
    <div class="arena">
      <div class="eldbubble ${st.ack ? 'ack' : ''}">${say}</div>
      <div class="foe"><div class="eldfig">${elderArt((st.phase === 'end' && st.result.win) || st.glad ? 'happy' : '')}</div></div>
      <div class="me"><div class="mefig">${explorer({ view: 'front', mood: sad ? 'sad' : undefined })}</div></div>
      <div class="eldground">${ground}</div>
    </div>
    ${panel}
  </div>`;
  };
  /* the world they walk through: hills, a path running ahead to the right, the world's own things beside it.
     The scenery slides back a little with each question, as they walk on together. */
  // edge (the Stranger's screen): the border with the next world across the far right, its bridge, and that
  // world's hills beyond (or, at the very end, the mountain top)
  function eldWorld(s, edge) {
    const wi = worldOf(s),
      w = ART.WORLDS[wi],
      night = isNight(),
      pl = night && w.dim ? Object.assign({}, w, w.dim) : w;
    const names = (ART.PROPS_BY_WORLD[wi] || []).filter((nm) => nm !== 'peak-summit');
    // [left %, bottom %, size px]: far ones small on the hill above their heads, bigger ones ahead on the right
    const spots = [[6, 68, 30], [30, 70, 26], [52, 68, 30], [74, 69, 28], [96, 68, 30], [118, 69, 28], [92, 44, 44], [84, 14, 64], [130, 20, 60]];
    const props = spots
      .map((p, j) => {
        const name = names[(s.n + j * 5) % names.length],
          svg = (name && ART.props[name]) || '',
          h = /viewBox="0 0 100 150"/.test(svg) ? p[2] * 1.5 : p[2];
        return svg && !(edge != null && p[0] > 50) ? `<div class="eldprop" style="left:${p[0]}%;bottom:${p[1]}%;width:${p[2]}px;height:${h}px;z-index:${p[1] < 40 ? 2 : 0}">${svg}</div>` : '';
      })
      .join('');
    let far = '';
    if (edge === 'summit') far = `<div class="eldsummit">${ART.props['peak-summit'] || ''}</div>`;
    else if (edge != null) {
      const nx = ART.WORLDS[edge + 1],
        np = night && nx.dim ? Object.assign({}, nx, nx.dim) : nx;
      far =
        `<svg class="eldbeyond" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100L0 46C40 22 90 34 130 24S185 30 200 20V100Z" fill="${mixHex(np.ground[0], np.sky[1], 0.25)}"/><path d="M0 100L0 70C60 56 140 62 200 50V100Z" fill="${np.ground[0]}"/></svg>` +
        `<div class="eldedge">${ART.border(edge, 240, { up: np.ground[0], down: pl.ground[0], night })}</div>` +
        `<div class="eldbridge ${edge === 3 ? 'gate' : ''}"><div class="ebr-in">${ART.bridge(edge, night)}</div></div>`;
    }
    // and a few close by, at the bottom of the screen
    const near = [[10, 58], [50, 44], [88, 62]]
      .map((p, j) => {
        const svg = ART.props[names[(s.n + j * 3 + 1) % names.length]] || '',
          h = /viewBox="0 0 100 150"/.test(svg) ? p[1] * 1.5 : p[1];
        return svg ? `<div class="eldprop" style="left:${p[0]}%;bottom:calc(14px + env(safe-area-inset-bottom, 0px));width:${p[1]}px;height:${h}px">${svg}</div>` : '';
      })
      .join('');
    return `<div class="eldworld" style="background:linear-gradient(transparent 250px, ${pl.ground[1]} 250px);--walk:${-((st.q || 0) + (st.phase === 'end' ? 1 : 0)) * 4}%">
      <svg class="eldland" viewBox="0 0 400 240" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70 C70 40 140 46 210 64 S330 84 400 52 V240 H0Z" fill="${mixHex(pl.ground[0], pl.sky[1], 0.35)}"/><path d="M0 112 C90 92 170 98 250 110 S350 120 400 100 V240 H0Z" fill="${pl.ground[0]}"/><path d="M0 170 C100 150 200 158 300 166 S370 168 400 156 V240 H0Z" fill="${pl.ground[1]}"/><path d="M-10 200 C120 186 260 168 410 128 L410 138 C330 170 160 214 -10 238Z" fill="${pl.path[0]}" stroke="${pl.path[1]}" stroke-width="2"/></svg>
      ${far}<div class="eldprops">${props}</div>${near}
    </div>`;
  }
  /* 30 seconds for each answer (v2.8.4: 15; v2.9.0: 30): no answer by then counts as "Not quite". The bar under the
     question shrinks meanwhile; a phone put away (the page hidden) gets a fresh 30 seconds on coming back. */
  const ASK_MS = 30000;
  let askT = 0;
  function armAsk() {
    clearTimeout(askT);
    const q = st.q;
    askT = setTimeout(() => {
      if (st.view !== 'elder' || st.phase !== 'ask' || st.q !== q) return;
      if (document.hidden) return armAsk();
      elderAnswer(false);
    }, ASK_MS);
  }
  function elderAnswer(right) {
    if (st.view !== 'elder' || st.phase !== 'ask') return;
    clearTimeout(askT);
    const q = st.qs[st.q],
      s = S[st.i];
    st.marks[st.q] = right;
    st.phase = 'anim';
    const next = () => {
      if (st.view !== 'elder') return;
      st.glad = false;
      st.ack = '';
      if (st.q < st.qs.length - 1) {
        st.q++;
        st.phase = 'ask';
        render();
        armAsk();
      } else endElder();
    };
    if (right) {
      // he smiles and says so, and they take a step forward together
      sfx.chime();
      st.glad = true;
      st.ack = ACKS[(Math.random() * ACKS.length) | 0];
      render();
      burstAt(document.querySelector('.mefig'), 10, ['✨', '⭐']);
      if (!reduceMotion)
        document.querySelectorAll('.arena .foe, .arena .me').forEach((el) =>
          el.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(10px,-8px)', offset: 0.3 }, { transform: 'translate(18px,0)', offset: 0.55 }, { transform: 'translate(0,0)' }], { duration: 1100, easing: 'ease-in-out' }),
        );
      setTimeout(next, 1600);
      return;
    }
    render();
    const prof = P(),
      wi = worldOf(s),
      strike = strikeFor(q.throw, prof, surahStars(s) >= surahMax(s));
    const arena = document.querySelector('.arena'),
      foe = document.querySelector('.eldfig'),
      me = document.querySelector('.mefig'),
      meBox = me.parentNode;
    const A = arena.getBoundingClientRect(),
      a = (foe.querySelector('svg') || foe).getBoundingClientRect(), // the drawings (their boxes are only wrappers)
      b = (me.querySelector('svg') || me).getBoundingClientRect();
    // what comes, comes from the world ahead (the right of the screen), not from the Elder
    const W = A.width,
      head = { x: b.left - A.left + b.width * 0.5, y: b.top - A.top + b.height * 0.22 },
      chest = { x: b.left - A.left + b.width * 0.55, y: b.top - A.top + b.height * 0.45 },
      feet = { x: b.left - A.left + b.width * 0.5, y: b.top - A.top + b.height * 0.9 };
    const P0 = { rock: { x: W - 12, y: 30 }, wind: { x: W + 10, y: chest.y - 10 }, water: { x: chest.x + 40, y: -30 }, acorn: { x: head.x, y: -40 }, ice: { x: head.x, y: -40 }, sand: { x: W + 6, y: head.y }, vines: { x: W - 6, y: feet.y } }[q.throw];
    const bit = (txt, at, size) => {
      const e = document.createElement('span');
      e.className = 'eldproj';
      e.textContent = txt;
      e.style.fontSize = (size || 40) + 'px';
      e.style.left = at.x + 'px';
      e.style.top = at.y + 'px';
      arena.appendChild(e);
      return e;
    };
    const fly = (e, frames, ms, delay, ease) => {
      const f = e.animate(frames, { duration: ms, delay: delay || 0, easing: ease || 'ease-in', fill: 'both' });
      f.onfinish = () => e.remove();
      return f;
    };
    const tr = (from, to, dx, dy, extra) => `translate(${(to.x - from.x) + (dx || 0)}px, ${(to.y - from.y) + (dy || 0)}px)${extra || ''}`;
    sfx.whoosh();
    // the throw: returns how long until it lands
    let ms;
    if (q.throw === 'rock') {
      const r = bit('🪨', P0, 44);
      // pebbles tumble down the slope ahead
      fly(r, [{ transform: 'translate(0,0) rotate(0) scale(.7)' }, { transform: tr(P0, chest, -(chest.x - P0.x) / 3, -20, ' rotate(-300deg) scale(1)') }, { transform: tr(P0, chest, 0, 0, ' rotate(-640deg)') }], 1200, 350, 'ease-in');
      ms = 1550;
    } else if (q.throw === 'wind') {
      ['💨', '🍃', '💨', '🍂', '💨', '🍃'].forEach((t, j) => {
        const yo = (j % 3) * 22 - 22;
        fly(bit(t, P0, 30 + (j % 3) * 8), [{ transform: `translate(0, ${yo}px)`, opacity: 0 }, { transform: tr(P0, chest, -(chest.x - P0.x) / 2, yo - (chest.y - P0.y) / 2), opacity: 1, offset: 0.4 }, { transform: tr(P0, chest, -140, yo + 20), opacity: 0 }], 1700, j * 160, 'ease-in-out');
      });
      ms = 1500;
    } else if (q.throw === 'water') {
      // a raincloud drifts over and splashes down at the explorer's feet
      fly(bit('🌧️', { x: W + 20, y: 20 }, 48), [{ transform: 'translate(0,0)', opacity: 0 }, { transform: `translate(${chest.x - W - 30}px, 0)`, opacity: 1, offset: 0.35 }, { transform: `translate(${chest.x - W - 40}px, 0)`, opacity: 1, offset: 0.85 }, { transform: `translate(${chest.x - W - 60}px, -10px)`, opacity: 0 }], 2000, 0, 'ease-out');
      ['💧', '💧', '💦', '💧', '💧'].forEach((t, j) => {
        const xo = (j - 2) * 16,
          from = { x: chest.x - 10 + xo, y: 50 };
        fly(bit(t, from, 26), [{ transform: 'translate(0,0)', opacity: 0 }, { transform: `translate(0, ${feet.y - 50}px)`, opacity: 1 }], 700, 700 + j * 110);
      });
      ms = 1600;
    } else if (q.throw === 'acorn' || q.throw === 'ice') {
      // a shower of acorns (apples in the meadow, hailstones at the peak) drops from above onto the explorer's head
      [-34, -10, 14, 36, 0].forEach((xo, j) => {
        const top = { x: head.x + xo, y: -40 };
        fly(bit(throwIc(q.throw, wi), top, 28), [{ transform: 'translate(0,0) rotate(0)', opacity: 0 }, { transform: `translate(0, ${head.y + 40}px) rotate(200deg)`, opacity: 1 }], 900, 300 + j * 120);
      });
      ms = 1500;
    } else if (q.throw === 'sand') {
      // a glittering swirl that blows at the eyes
      [0, 1, 2, 3, 4, 5, 6].forEach((j) => {
        const frames = [];
        for (let i = 0; i <= 6; i++) {
          const t = i / 6;
          frames.push({ transform: `translate(${(head.x - P0.x) * t + Math.sin(t * 9 + j) * 14}px, ${(head.y - P0.y) * t + Math.cos(t * 9 + j) * 14}px) scale(${0.6 + t * 0.6})`, opacity: i === 6 ? 0.3 : 1 });
        }
        fly(bit(j % 2 ? '✨' : '·', P0, j % 2 ? 26 : 34), frames, 1400, j * 90, 'linear');
      });
      ms = 1700;
    } else {
      // vines creep along the ground to the explorer's feet
      const g0 = { x: P0.x, y: feet.y };
      [0, 1, 2, 3].forEach((j) => {
        fly(bit('🌿', g0, 30), [{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { transform: tr(g0, feet, 30 - j * 6, -4, ' scale(1.1) rotate(-20deg)'), opacity: 1 }], 1500, j * 140, 'ease-out');
      });
      ms = 1900;
    }
    // defend just before it lands
    if (strike.blocker)
      setTimeout(() => {
        const svg = me.querySelector('svg.ex'),
          mv = defendMove(strike.blocker);
        if (svg && !reduceMotion) {
          svg.classList.add('mv-' + mv);
          setTimeout(() => svg.classList.remove('mv-' + mv), 1700);
        }
      }, ms - 450);
    setTimeout(() => {
      if (st.view !== 'elder') return;
      const note = document.createElement('div');
      note.className = 'eldnote';
      const f = strike.falls,
        held = strike.blocker && f && f.id !== strike.blocker;
      if (strike.blocker) {
        sfx.boop();
        burstAt(me, 8, ['✨', '💥']);
      } else {
        // nothing to block it: a little wobble, a sad face (no hurting)
        sfx.pop();
        st.hurt = true;
        if (!reduceMotion) meBox.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(0)' }], { duration: 600, easing: 'ease-in-out' });
      }
      if (f) dropThing(prof, f, s.n);
      if (!st.fireHit) lowFire(s, prof); // (once a test: by where it was before it)
      st.fireHit = true;
      save();
      const name = f ? thingName(f) : '';
      const ran = f && f.k === 'i' && animalBuddy(f.id) && f.id === strike.blocker;
      note.innerHTML = !f
        ? `<b>Oh! ${throwName(q.throw, wi)}! Nothing fell this time.</b>`
        : ran
          ? `${thingPic(f)}<b>Your ${name} jumped in the way, and ran off!</b>`
          : strike.blocker && !held
            ? `${thingPic(f)}<b>Your ${name} took the hit, and fell!</b>`
            : held
              ? `${thingPic(f)}<b>Your ${itemName(strike.blocker)} held! But your ${name} fell.</b>`
              : `${thingPic(f)}<b>Oh! ${throwName(q.throw, wi).replace(/^a /, 'A ')}. Your ${name} fell!</b>`;
      arena.appendChild(note);
      const bub = arena.querySelector('.eldbubble');
      if (bub)
        bub.innerHTML = !f
          ? 'Don’t worry. Let’s keep going.'
          : ran
            ? `Your ${name} ran off to <b>${s.name}</b>. We’ll find it when you practise!`
            : strike.blocker && !held
              ? `Don’t worry: your ${name} protected you. It’ll wait for you at <b>${s.name}</b>.`
              : held
                ? `Your ${itemName(strike.blocker)} kept you safe! Your ${name} will wait at <b>${s.name}</b>.`
                : `Oh dear! Don’t worry, your ${name} will wait for you at <b>${s.name}</b>.`;
      me.innerHTML = explorer({ view: 'front', mood: 'sad' }); // without what fell
      if (f) {
        // what fell flies off: a buddy runs away, anything else tumbles to the ground between them
        const it = document.createElement('span');
        it.className = 'eldtumble';
        it.innerHTML = thingPic(f);
        it.style.left = chest.x - 20 + 'px';
        it.style.top = chest.y - 20 + 'px';
        arena.appendChild(it);
        const j = st.fallen.filter((x) => !x.ran).length,
          gx = A.width * 0.72 + j * 30,
          gy = A.height - 40;
        st.fallen.push(Object.assign({ ran }, f)); // recorded now; the picture lands when the tumble ends
        const anim = ran
          ? it.animate([0, 1, 2, 3, 4, 5, 6].map((i) => ({ transform: `translate(${i * 40}px, ${i % 2 ? -14 : 0}px)` })), { duration: 1100, fill: 'forwards' })
          : it.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${(gx - chest.x) / 2}px, -70px) rotate(220deg)` }, { transform: `translate(${gx - chest.x + 20}px, ${gy - chest.y + 20}px) rotate(380deg)` }], { duration: 900, easing: 'ease-in', fill: 'forwards' });
        anim.onfinish = () => {
          it.remove();
          const gr = arena.querySelector('.eldground');
          if (gr && !ran && !gr.querySelector(`.eldfallen[style="--j:${j}"]`)) gr.insertAdjacentHTML('beforeend', `<span class="eldfallen" style="--j:${j}">${thingPic(f)}</span>`);
        };
      }
      setTimeout(next, 2300);
    }, ms);
  }
  // "Your cap and boots fell. Your ladybug ran off."
  function elderLoss(fell) {
    const fallen = fell.filter((f) => !f.ran).map(thingName),
      ran = fell.filter((f) => f.ran).map(thingName);
    // (several things: "your things", not a long list; a buddy that ran off has its own sentence, v2.9.1)
    return (fallen.length ? (fallen.length > 1 ? 'Your things fell. ' : `Your ${fallen[0]} fell. `) : '') + ran.map((x) => `Your ${x} ran off. `).join('');
  }
  function endElder() {
    const s = S[st.i],
      prof = P(),
      right = st.marks.filter(Boolean).length,
      all = st.qs.length;
    let r;
    if (right === all) {
      // all right: safe, and a gift (a rematch or a hero win: a special one)
      let gift = '';
      // a test he was asked for (tapped on the map, or the Test button) brings one gift a day
      const asked = st.anytime && !st.rematch,
        noGift = asked && prof.teacherGift === today();
      if (asked && !noGift) prof.teacherGift = today();
      const nextHero = !noGift && prof.feats.includes('once') ? HERO.map((id) => ITEM[id]).find((it) => !hasOrWaits(it, prof)) : null;
      if (noGift) gift = '';
      else if (nextHero) {
        prof.pending.push({ k: 'i', id: nextHero.id });
        gift = `the <b>${nextHero.name}</b>`;
      } else if (st.rematch ? giveSurprise(prof, false, true) || giveLevelGift(prof, true) : giveLevelGift(prof, true)) gift = st.rematch ? 'a special gift' : 'a little gift';
      if (st.rematch) {
        prof.rematch = prof.rematch.filter((n) => n !== s.n);
        prof.rematchReady = prof.rematchReady.filter((n) => n !== s.n);
      }
      const from = fireOf(s, prof);
      stokeFire(s, prof);
      relit = null; // (he shows it burning up right here)
      save();
      sfx.win();
      r = { win: true, say: 'You know it well. The Qur’an is safe in your heart. Walk on!', html: `${fireRise(from)}<p class="memo gold">🏆 All ${NUM_WORD[all]} right!${gift ? ` He left ${gift} for you.` : noGift ? ' (His gift comes once a day.)' : ''}</p>` };
    } else {
      const fell = st.fallen,
        fireNow = fireOf(s, prof),
        down = st.fire0 != null && st.fire0 > fireNow ? fireRise(st.fire0, fireNow) : ''; // a miss sent it down to Low
      sfx.boop();
      r = {
        win: false,
        took: fell.length,
        say: right ? `${right} out of ${all}. Let’s practise <b>${s.name}</b> together, then walk this path again!` : `Let’s practise <b>${s.name}</b> together. You’ll get it!`,
        html: down + (fell.length
          ? `<p class="memo">💔 ${elderLoss(fell)} ${fell.length > 1 ? 'They are' : 'It is'} waiting at <b>${s.name}</b>: finish a review game there to win ${fell.length > 1 ? 'them' : 'it'} back.</p>`
          : `<p class="memo">Nothing was lost this time. Practise <b>${s.name}</b> again!</p>`),
      };
    }
    st.phase = 'end';
    st.result = r;
    render();
  }

  /* puzzle: drag & drop (plus tap a piece, then tap its place) */
  let drag = null;
  function tryPlace(k, j, slotEl) {
    const s = S[st.i],
      items = puzzleItems(),
      big = st.p === 'all';
    // twin āyāt (the same words) may swap places
    if (!st.placed[j] && (k === j || (!big && items[k].ar === items[j].ar))) {
      if (k !== j) st.deck = st.deck.map((x) => (x === j ? k : x === k ? j : x));
      st.placed[j] = true;
      st.say = j;
      st.sel = null;
      sfx.chime();
      render();
      burstAt($app.querySelector(`.pzp[data-j="${j}"]`), 14);
      if (Object.keys(st.placed).length === items.length) {
        const r = rec(s.n),
          first = big && !r.big;
        if (big) r.big = 1;
        else partRec(s.n, st.p).order = 1;
        save();
        setTimeout(() => {
          if (st.view === 'order')
            finish(
              big
                ? { big: '🧩', msg: `You fit all of ${s.name} together, every checkpoint in order!`, stars: 0, firstTime: first }
                : {
                    big: '🧩',
                    msg: `You put ${multi(s) ? partLabel(s, st.p).toLowerCase() + ' of ' : 'all of '}${s.name} in order!`,
                    stars: 1,
                  },
            );
        }, 1500);
      }
    } else {
      // it doesn't fit: the outline of that place blinks red and the piece wiggles back in the pile
      sfx.boop();
      if (st.sel != null) {
        st.sel = null;
        render();
      }
      const hole = $app.querySelector(`.pz-holes g[data-j="${j}"]`),
        piece = $app.querySelector(`.pcard[data-k="${k}"]`);
      if (hole) {
        hole.classList.remove('bad');
        void hole.getBoundingClientRect();
        hole.classList.add('bad');
        setTimeout(() => hole.classList.remove('bad'), 900);
      }
      wobble(piece);
      loseHeart();
    }
  }
  function slotAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.closest('.slot:not(.filled)');
  }
  // the copy of a piece that follows the finger: never left behind (a second finger, a lost touch, a new screen)
  const sweepGhosts = () => document.querySelectorAll('.drag-ghost').forEach((g) => g.remove());
  document.addEventListener('pointerdown', (e) => {
    if (st.view !== 'order' || drag) return; // one piece at a time: a second finger is ignored
    const c = e.target.closest('.pcard');
    if (!c) return;
    e.preventDefault();
    sweepGhosts();
    const r = c.getBoundingClientRect();
    drag = { id: e.pointerId, el: c, k: +c.dataset.k, x0: e.clientX, y0: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top, moved: false, ghost: null };
  });
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
      if (!drag.moved) {
        drag.moved = true;
        sfx.tap();
        const g = drag.el.cloneNode(true);
        g.classList.add('drag-ghost');
        g.classList.remove('sel');
        g.style.width = drag.el.offsetWidth + 'px';
        g.style.margin = '0';
        document.body.appendChild(g);
        drag.ghost = g;
        drag.el.classList.add('lifted');
      }
      drag.ghost.style.left = e.clientX - drag.offX + 'px';
      drag.ghost.style.top = e.clientY - drag.offY + 'px';
      drag.cx = e.clientX;
      drag.cy = e.clientY;
      pzOver();
      if (!drag.raf) drag.raf = requestAnimationFrame(pzRoll);
    },
    { passive: true },
  );
  // the place under the piece lights up
  function pzOver() {
    const slot = drag && slotAt(drag.cx, drag.cy);
    $app.querySelectorAll('.slot.over').forEach((x) => {
      if (x !== slot) x.classList.remove('over');
    });
    if (slot) slot.classList.add('over');
  }
  /* (v2.17.12) a piece held near the top or the bottom of the screen: the page scrolls that way (faster nearer the
     edge), so a place off the screen can be reached, as with the windmill's signs. Only while this drag is on, on the
     puzzle (a loop left running scrolled the next screen away: v2.16.17) */
  function pzRoll() {
    if (!drag || !drag.ghost || !drag.ghost.isConnected || st.view !== 'order') {
      if (drag) drag.raf = 0;
      return;
    }
    const top = 120,
      bot = innerHeight - 90,
      y = drag.cy;
    const v = y < top ? -Math.ceil(14 * Math.min(1, (top - y) / top)) : y > bot ? Math.ceil(14 * Math.min(1, (y - bot) / 90)) : 0;
    if (v) {
      scrollBy(0, v);
      pzOver();
    }
    drag.raf = requestAnimationFrame(pzRoll);
  }
  function endDrag(e, cancel) {
    if (!drag || (e && e.pointerId != null && e.pointerId !== drag.id)) return;
    const d = drag;
    drag = null;
    cancelAnimationFrame(d.raf);
    sweepGhosts();
    d.el.classList.remove('lifted');
    $app.querySelectorAll('.slot.over').forEach((x) => x.classList.remove('over'));
    if (cancel) return;
    if (!d.moved) {
      sfx.tap();
      st.sel = st.sel === d.k ? null : d.k;
      render();
      return;
    }
    const slot = slotAt(e.clientX, e.clientY);
    if (slot) tryPlace(d.k, +slot.dataset.j, slot);
  }
  document.addEventListener('pointerup', (e) => endDrag(e, false));
  document.addEventListener('pointercancel', (e) => endDrag(e, true));
  // the app goes to the background mid-drag: drop the piece back
  addEventListener('blur', () => endDrag(null, true));
  document.addEventListener('visibilitychange', () => document.hidden && endDrag(null, true));

  /* on "Auto", turn dim at sunset and light at sunrise (checked every minute) */
  let nightNow = isNight();
  setInterval(() => {
    if (st.view === 'house' && houseAsleep() && houseMorning()) render(); // (v2.17.18: the sun up while watching: up too)
    if (isNight() === nightNow) return;
    nightNow = isNight();
    applyTheme();
    if (st.view !== 'map') render();
  }, 60000);

  // a long press opens no menu (images, links, text), except in a text box and on the share picture
  document.addEventListener('contextmenu', (e) => {
    if (!(e.target.closest && e.target.closest('input, textarea, [contenteditable], .shareimg'))) e.preventDefault(); // the share picture can still be saved
  });
  document.addEventListener('dragstart', (e) => e.target.closest && !e.target.closest('input, textarea') && e.preventDefault());

  /* ================= start ================= */
  const linkCode = codeIn(location.hash);
  if (linkCode) {
    try {
      history.replaceState(null, '', location.pathname + location.search); // the code stays out of the address bar
    } catch (e) {}
  }
  loadAll();
  applyTheme();
  if (prefs.translit || prefs.wordmean) loadWords();
  document.getElementById('defs').innerHTML = ART.defs();
  render();
  loadTaj(); // (v2.13.0: when the tajwīd colours are on)
  loadReciters().then(() => loadTimings(reciter().id).catch(() => {}));
  registerOffline();
  if (linkCode) setTimeout(() => openSync(linkCode, `${appURL()}#sync=${linkCode}`), 400);
  if (justUpdated) loadChangelog().then(() => st.view === 'splash' && render());
  window.__lhq = { starBadges: giveStarBadges, st: () => st, store: () => store, go, player, elder: { strikeFor, blocksOf, WORLD_THROWS, maybe: maybeElder, world: elderWorld, size: testSize, tap: tapElder }, sunDown, journal: JKEYS, countDay, installSteps: showInstallSteps, cleanStore, cleanProfile, syncCtx, openSync, markNow, fabTarget, riddleNow, riddleCount, occasion, treeInfo, hungry: () => treeHungry, treeReset: () => (treeFedAt = 0), critterFor, riddleSet: (k, clue) => riddleOn && ((riddleOn.k = k), (riddleOn.pic = null), clue && (riddleOn.clue = clue)), riddleKey: () => riddleOn && riddleOn.k, riddlePic: () => riddleOn && riddleOn.pic, picAt, spot: () => spot, houseTrip, bonusSticker: giveBonusSticker, surprise: giveSurprise, levelGift: giveLevelGift, lastKind, garden: (v) => (v != null && (inGarden = !!v), inGarden), gardenGift: giveGardenGift, riddleKeys: (rz) => RIDDLE_SETS(rz).flat(), riddleSets: (rz) => RIDDLE_SETS(rz), pieces: piecesOf, chainNow, prefs: () => prefs, achievements, winnable, mergeInto, joinStreaks, wind: { worlds: () => windWorlds(), game: () => windG, maybe: maybeWind, gift: windGift }, scrap: { pages: () => scrapGet(), reset: () => (scrapPages = null) }, car: { st: () => car, audio: carAudio, tim: loadTimings, askDl: (n, more) => carAskDl(n, more) } }; // for testing in the browser console
})();
