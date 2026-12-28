/*
 * Little Hafiz Quest: family sync code
 * ====================================
 * Packs one explorer into a short code that travels inside a link (after the "#", which browsers never send
 * to a server) or a QR code, and unpacks it again on the other phone. No server, no account: the code is the
 * progress. Plain browser JavaScript, used by js/game.js through window.LHQ_SYNC.
 *
 * The code is a few hundred characters: everything is yes/no or small numbers, written bit by bit, then
 * compressed (deflate) and written in URL-safe base64. Treasures and stickers are a bitmap over the game's
 * list of things, sorted by id; a checksum of that list says whether both phones have the same list (they
 * do when both run the same version). If they don't, the things that come from stars are given again from
 * the stars, and only the rest waits until both phones are updated.
 *
 *   encode(profile, ctx) → Promise<string>        decode(code, ctx) → Promise<profile-like object>
 *   encodeFamily(profiles, ctx) → Promise<string> (v2.13.11: every explorer; decode gives { family: [...], appV })
 *   ctx = { surahs, items, stickers, looks, slots, journal } (from js/game.js)
 *
 * Since v2.7.1 the code ends with an extras block (a marker byte, then everything else an explorer has: where
 * they are, gifts waiting, the order things were won and which are new, the comfy-clothes swap, the daily
 * dates, streaks, campfires, the journal, and the Wise Elder's rematches and stickers he holds), so the other
 * phone shows the explorer exactly as they are. Phones from before v2.7.1 stop reading before it, and still
 * get the rest. Since v2.8.4 it ends with the game version (codes from before have none: an older version).
 */
(function () {
  'use strict';

  // 2 (v2.5.3): adds the starter shirt and pants colors. 3 (v2.10.0): about half as long (the order things were won
  // kept for the newest 30, campfires in hours, time per sūrah in 10 s steps) and the game version up front, outside
  // the compressed part, so a phone can always tell a link from a newer version. Format 1 and 2 codes still open.
  // 4 (v2.12.0): the Hidden Garden's six stops after An-Naba' in every list by sūrah, its world (8) in the worlds and
  // journal pages done; extras 7 add where the explorer stands in the Garden and its riddles. Older codes still open
  // (read with Juz ʿAmma's 37 sūrahs, seven worlds and its journal).
  // 5 (v2.12.2): the 99 Names (stop 207) after the Garden's six, in every list by sūrah, and its journal finds; format 4
  // codes still open (read without it).
  const FORMAT = 5;
  const FAMILY = 6; // (v2.13.11) the family code: every explorer at once
  const RECENT = 30; // how many of the newest wins keep their order (older ones follow the game's own order)

  /* ---------- bits ---------- */
  function writer() {
    const bytes = [];
    let cur = 0,
      n = 0;
    const bit = (b) => {
      cur = (cur << 1) | (b ? 1 : 0);
      if (++n === 8) {
        bytes.push(cur);
        cur = 0;
        n = 0;
      }
    };
    const w = {
      bit,
      num(v, bits) {
        for (let i = bits - 1; i >= 0; i--) bit((v >> i) & 1);
      },
      // a whole number of any size: 7 bits at a time, with a "more" bit
      big(v) {
        v = Math.max(0, Math.floor(v));
        do {
          const part = v % 128;
          v = Math.floor(v / 128);
          bit(v > 0);
          w.num(part, 7);
        } while (v > 0);
      },
      text(s) {
        const u = new TextEncoder().encode(s || '');
        w.num(Math.min(u.length, 255), 8);
        u.slice(0, 255).forEach((b) => w.num(b, 8));
      },
      done() {
        if (n) bytes.push(cur << (8 - n));
        return new Uint8Array(bytes);
      },
    };
    return w;
  }
  function reader(bytes) {
    let pos = 0;
    const bit = () => {
      const by = bytes[pos >> 3];
      if (by == null) throw new Error('short');
      const b = (by >> (7 - (pos & 7))) & 1;
      pos++;
      return b;
    };
    const r = {
      bit,
      left: () => bytes.length * 8 - pos,
      num(bits) {
        let v = 0;
        for (let i = 0; i < bits; i++) v = (v << 1) | bit();
        return v >>> 0;
      },
      big() {
        let v = 0,
          mul = 1,
          more;
        do {
          more = bit();
          v += r.num(7) * mul;
          mul *= 128;
        } while (more);
        return v;
      },
      text() {
        const len = r.num(8),
          u = new Uint8Array(len);
        for (let i = 0; i < len; i++) u[i] = r.num(8);
        return new TextDecoder().decode(u);
      },
    };
    return r;
  }

  /* ---------- compression (where the browser has it) and URL-safe base64 ---------- */
  const CAN_ZIP = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  async function pipe(bytes, stream) {
    const buf = await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
    return new Uint8Array(buf);
  }
  const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (s) => {
    const t = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(t, (c) => c.charCodeAt(0));
  };

  /* ---------- the game's list of things: items and stickers, sorted by id ---------- */
  function listOf(keys) {
    const list = [...keys].sort();
    let h = 0;
    list.forEach((k) => {
      for (let i = 0; i < k.length; i++) h = (Math.imul(h, 31) + k.charCodeAt(i)) | 0;
    });
    return { list, at: new Map(list.map((k, j) => [k, j])), sum: h & 0xffff };
  }
  const catalog = (ctx) => listOf([...ctx.items.map((it) => 'i:' + it.id), ...ctx.stickers.map((x) => 's:' + x.id)]);
  // dates travel as day numbers (days since 1970 in UTC, so the same date comes back on any time zone)
  const dayNum = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? Math.floor(Date.parse(d + 'T12:00:00Z') / 864e5) : 0);
  const dayStr = (n) => (n ? new Date(n * 864e5).toISOString().slice(0, 10) : '');
  const EXTRAS = 0xa5; // marks the extras block
  // (v2.16.18) the outfit's places in a code's main part: always these twelve (as every version before); places added
  // since (the neck, the hands) go in the extras block, so older codes read the same and older phones skip them
  const BASE_SLOTS = ['hat', 'hijab', 'glasses', 'top', 'pants', 'shoes', 'cape', 'bag', 'stick', 'shield', 'watch', 'pet'];
  const moreSlots = (ctx) => ctx.slots.filter((sl) => !BASE_SLOTS.includes(sl));

  function bodyOf(p, ctx) {
    const w = writer(),
      cat = catalog(ctx),
      L = ctx.looks;
    w.text(p.id);
    w.text(p.name);
    w.big(Math.round((p.touched || 0) / 1000));
    w.num(p.look.skin, 4);
    w.num(Math.max(0, L.hair.indexOf(p.look.hair)), 5);
    w.num(p.look.hairColor, 4);
    w.num(p.look.hijabColor, 4);
    w.num(p.look.kid === 'boy' ? 1 : p.look.kid === 'girl' ? 2 : 0, 2);
    w.num(p.look.tee || 0, 3);
    w.num(p.look.legs || 0, 3);
    // treasures and stickers
    w.num(cat.sum, 16);
    w.num(cat.list.length, 12);
    const own = new Set([...p.items.map((id) => 'i:' + id), ...p.stickers.map((id) => 's:' + id)]);
    cat.list.forEach((k) => w.bit(own.has(k)));
    const ref = (k) => (cat.at.has(k) ? cat.at.get(k) + 1 : 0);
    BASE_SLOTS.forEach((sl) => w.num(p.outfit[sl] ? ref('i:' + p.outfit[sl]) : 0, 12));
    w.num(p.badge ? ref('s:' + p.badge) : 0, 12);
    // progress, checkpoint by checkpoint
    ctx.surahs.forEach((s) => {
      const r = p.prog[s.n];
      s.P.forEach((P0, q) => {
        const x = (r && r.parts[q]) || {};
        const size = P0.to - P0.from + 1;
        w.bit(x.learn);
        w.bit(x.words);
        w.num(x.path || 0, 2);
        w.bit(x.order);
        w.num(x.la || 0, size);
        w.num(x.wa || 0, size);
      });
      if (s.P.length > 1) {
        w.num((r && r.all) || 0, 2);
        w.bit(r && r.big);
      }
    });
    // lost things, broken hearts, worlds, the summit, checkpoint gifts, learning time
    const lost = (p.lost || []).filter((x) => cat.at.has('i:' + x.id)).slice(0, 63);
    w.num(lost.length, 6);
    lost.forEach((x) => {
      w.num(ref('i:' + x.id), 12);
      w.num(ctx.surahs.findIndex((s) => s.n === x.n), 6);
    });
    ctx.surahs.forEach((s) => w.bit((p.fix || []).includes(s.n)));
    for (let wi = 0; wi < 8; wi++) w.bit((p.wdone || []).includes(wi));
    ['once', 'three', 'all'].forEach((f) => w.bit((p.feats || []).includes(f)));
    ctx.surahs.forEach((s) => s.P.forEach((_, q) => w.bit((p.cpg || []).includes(s.n + ':' + q))));
    w.big(p.time || 0);
    ctx.surahs.forEach((s) => w.big(Math.round(((p.stime && p.stime[s.n]) || 0) / 10))); // (in 10 s steps)
    // the extras block (v2.7.1): everything else, so the other phone shows the explorer exactly as they are
    w.num(EXTRAS, 8);
    w.num(12, 8); // its version (12: v2.18.2 the playlists' sūrahs in 8 bits, the Garden's too; 11: v2.18.0 Listen mode's three playlists; 10: v2.16.18 the outfit's newer places, worn and put aside; 9: v2.16.0 the windmill's days; 8: v2.14.0 the picture riddles found; 2: v2.7.2 adds the comfy shoes' color; 3: v2.7.24 the Stranger's visits; 4: v2.8.4 the app version; 5: v2.9.1 the riddles, the buddies and my tree; 6: v2.11.0 the star badge pinned on, and the one put aside with the comfy clothes; 7: v2.12.0 the Hidden Garden: where in it, its riddles)
    w.num(Math.max(0, p.at || 0), 6);
    w.bit(!!p.greeted);
    const kOf = (g) => (g.k === 'i' ? 'i:' : 's:') + g.id;
    const pend = (p.pending || []).filter((g) => cat.at.has(kOf(g))).slice(0, 255);
    w.num(pend.length, 8);
    pend.forEach((g) => {
      w.num(ref(kOf(g)), 12);
      w.bit(!!g.m);
    });
    // the order things were won: the newest RECENT (and any still new) in order, each as its place among the
    // things owned; the others are older and follow the game's own order on the other phone
    const ownList = cat.list.filter((k) => own.has(k)),
      ownAt = new Map(ownList.map((k, j) => [k, j])),
      ob = Math.max(1, Math.ceil(Math.log2(ownList.length + 1))),
      got = (p.got || []).filter((k) => ownAt.has(k)),
      firstNew = got.findIndex((k) => (p.fresh || []).includes(k)),
      from = Math.max(0, Math.min(got.length - RECENT, firstNew < 0 ? got.length : firstNew)),
      recent = got.slice(from);
    w.big(recent.length);
    recent.forEach((k) => {
      w.num(ownAt.get(k), ob);
      w.bit((p.fresh || []).includes(k));
    });
    w.bit(!!p.stash);
    if (p.stash) {
      BASE_SLOTS.forEach((sl) => w.num(p.stash.outfit && p.stash.outfit[sl] ? ref('i:' + p.stash.outfit[sl]) : 0, 12));
      w.num(p.stash.badge ? ref('s:' + p.stash.badge) : 0, 12);
    }
    const sk = p.streak || ['', 0],
      dt = p.dayT || ['', 0];
    [dayNum(p.daily), dayNum(p.teacherGift), dayNum(sk[0]), sk[1] || 0, p.best || 0, dayNum(dt[0]), Math.round(dt[1] || 0), Math.floor((p.teacherAt || 0) / 60000)].forEach((v) => w.big(v));
    ctx.surahs.forEach((s) => {
      w.bit((p.rematch || []).includes(s.n));
      w.bit((p.rematchReady || []).includes(s.n));
    });
    const held = (p.lostSt || []).filter((x) => cat.at.has('s:' + x.id)).slice(0, 63);
    w.num(held.length, 6);
    held.forEach((x) => {
      w.num(ref('s:' + x.id), 12);
      w.num(ctx.surahs.findIndex((s) => s.n === x.n), 6);
    });
    // campfires: when each was last practised, in hours before now (a fire changes only at whole days)
    const hr = Math.floor(Date.now() / 3.6e6);
    w.big(hr);
    ctx.surahs.forEach((s) => {
      const f = p.fire && p.fire[s.n];
      w.bit(!!f);
      if (f) {
        w.num(Math.max(0, Math.min(1023, hr - Math.floor(f[0] / 3.6e6))), 10);
        w.num(f[1], 3);
      }
    });
    const jl = listOf(ctx.journal || []);
    w.num(jl.sum, 16);
    w.num(jl.list.length, 12);
    jl.list.forEach((k) => w.bit((p.found || []).includes(k)));
    for (let wi = 0; wi < 8; wi++) w.bit((p.jdone || []).includes(wi));
    ctx.surahs.forEach((s) => s.P.forEach((_, q) => w.bit(p.prog[s.n] && p.prog[s.n].parts[q] && p.prog[s.n].parts[q].next)));
    w.num(p.look.feet || 0, 3);
    for (let k = 0; k <= 7; k++) w.bit((p.strangers || []).includes(k));
    // the game version that made the code, so a phone on another version can ask for an update first
    String(ctx.version || '0.0.0').split('.').slice(0, 3).forEach((x) => w.num(Math.min(255, parseInt(x, 10) || 0), 8));
    const rd = p.riddle || ['', 0, 0, 0, 0],
      bd = p.buddy || ['', 0, 0],
      gr = p.grow || [0, '', []];
    [dayNum(rd[0]), rd[1] || 0, rd[2] || 0, Math.round((rd[3] || 0) / 1000), rd[4] ? 1 : 0, dayNum(bd[0]), bd[1] || 0, bd[2] || 0, gr[0] || 0, dayNum(gr[1])].forEach((v) => w.big(v));
    ctx.surahs.forEach((s) => w.bit((gr[2] || []).includes(s.n)));
    w.num(p.medal ? ref('s:' + p.medal) : 0, 12);
    w.num(p.stash && p.stash.medal ? ref('s:' + p.stash.medal) : 0, 12);
    w.num(Math.max(0, Math.min(7, p.gat || 0)), 3);
    const gq = p.griddle || ['', 0, 0, 0, 0];
    [dayNum(gq[0]), gq[1] || 0, gq[2] || 0, Math.round((gq[3] || 0) / 1000), gq[4] ? 1 : 0].forEach((v) => w.big(v));
    w.big(rd[5] || 0); // (extras 8, v2.14.0: the picture riddles found)
    const wd = p.wind || ['', ''];
    [dayNum(wd[0]), dayNum(wd[1])].forEach((v) => w.big(v)); // (extras 9, v2.16.0: the windmill blew, its sticker won)
    // (extras 10, v2.16.18) the outfit's newer places (the neck, the hands): how many, then each worn, then each put aside
    const ms = moreSlots(ctx);
    w.num(ms.length, 6);
    ms.forEach((sl) => w.num(p.outfit[sl] ? ref('i:' + p.outfit[sl]) : 0, 12));
    ms.forEach((sl) => w.num(p.stash && p.stash.outfit && p.stash.outfit[sl] ? ref('i:' + p.stash.outfit[sl]) : 0, 12));
    // (extras 11, v2.18.0) Listen mode's three playlists: each when saved (seconds), its name, its sūrahs as n − 78
    // (extras 12, v2.18.2: 8 bits each, for the Hidden Garden's stops 201–206 too; 11 had 6, Juz ʿAmma only)
    [0, 1, 2].forEach((j) => {
      const c = (p.carLists || [])[j] || { name: '', s: [], t: 0 },
        ss = (c.s || []).filter((n) => (n >= 78 && n <= 114) || (n >= 201 && n <= 206)).slice(0, 63);
      w.big(Math.round((c.t || 0) / 1000));
      w.text(c.name || '');
      w.num(ss.length, 6);
      ss.forEach((n) => w.num(n - 78, 8));
    });
    return w.done();
  }
  async function wrap(fmt, body, ctx) {
    const zip = CAN_ZIP ? await pipe(body, new CompressionStream('deflate-raw')) : body;
    const ver = String(ctx.version || '0.0.0').split('.').slice(0, 3).map((x) => Math.min(255, parseInt(x, 10) || 0));
    const head = new Uint8Array(5 + zip.length);
    head.set([fmt, CAN_ZIP ? 1 : 0, ...ver]);
    head.set(zip, 5);
    return b64(head);
  }
  const encode = (p, ctx) => wrap(FORMAT, bodyOf(p, ctx), ctx);
  // (v2.13.11) a family code: every explorer on the phone in one link, compressed together (format 6: how many, then
  // each explorer as a format 5 code's inside, with its length in two bytes)
  function encodeFamily(list, ctx) {
    const bodies = list.slice(0, 255).map((p) => bodyOf(p, ctx)),
      all = new Uint8Array(1 + bodies.reduce((t, b) => t + 2 + b.length, 0));
    let o = 0;
    all[o++] = bodies.length;
    bodies.forEach((b) => {
      all[o++] = b.length >> 8;
      all[o++] = b.length & 255;
      all.set(b, o);
      o += b.length;
    });
    return wrap(FAMILY, all, ctx);
  }

  async function decode(code, ctx) {
    const raw = unb64(String(code).trim());
    const fmt = raw[0];
    // a newer format than this phone knows: from v2.10.0 on its version is up front, so it can say "update first"
    if (fmt > FAMILY || !fmt) {
      const e = new Error('format');
      if (raw.length > 4) e.appV = [raw[2], raw[3], raw[4]].join('.');
      throw e;
    }
    const headV = fmt >= 3 ? [raw[2], raw[3], raw[4]].join('.') : '';
    let body = raw.slice(fmt >= 3 ? 5 : 2);
    if (raw[1] & 1) {
      if (!CAN_ZIP) throw new Error('nozip');
      body = await pipe(body, new DecompressionStream('deflate-raw'));
    }
    if (fmt === FAMILY) {
      const family = [];
      let o = 1;
      for (let j = 0; j < body[0]; j++) {
        const len = (body[o] << 8) | body[o + 1];
        if (o + 2 + len > body.length) throw new Error('bad');
        family.push(readOne(body.slice(o + 2, o + 2 + len), FORMAT, ctx, headV));
        o += 2 + len;
      }
      return { family, appV: headV };
    }
    return readOne(body, fmt, ctx, headV);
  }
  // one explorer, from the inside of a code of that format
  function readOne(body, fmt, ctx, headV) {
    // (before format 4: Juz ʿAmma's sūrahs only, seven worlds)
    const SS = fmt >= 5 ? ctx.surahs : fmt >= 4 ? ctx.surahs.filter((s) => !s.asma) : ctx.surahs.filter((s) => !s.garden),
      NW = fmt >= 4 ? 8 : 7;
    const r = reader(body),
      cat = catalog(ctx),
      L = ctx.looks;
    const p = { id: r.text(), name: r.text() };
    p.touched = r.big() * 1000;
    p.look = { skin: r.num(4), hair: L.hair[r.num(5)] || 'short', hairColor: r.num(4), hijabColor: r.num(4), kid: ['', 'boy', 'girl'][r.num(2)] || '' };
    if (fmt >= 2) Object.assign(p.look, { tee: r.num(3), legs: r.num(3) });
    const sum = r.num(16),
      count = r.num(12);
    const same = sum === cat.sum && count === cat.list.length; // the same list of things on both phones
    const owned = [];
    for (let j = 0; j < count; j++) if (r.bit()) owned.push(j);
    const key = (j) => (same && j > 0 ? cat.list[j - 1] : null);
    const ids = (pre) => (same ? owned.map((j) => cat.list[j]).filter((k) => k.startsWith(pre)).map((k) => k.slice(2)) : []);
    p.items = ids('i:');
    p.stickers = ids('s:');
    p.outfit = {};
    BASE_SLOTS.forEach((sl) => {
      const k = key(r.num(12));
      if (k && k.startsWith('i:')) p.outfit[sl] = k.slice(2);
    });
    const bk = key(r.num(12));
    p.badge = bk && bk.startsWith('s:') ? bk.slice(2) : '';
    p.prog = {};
    SS.forEach((s) => {
      const parts = s.P.map((P0) => {
        const size = P0.to - P0.from + 1;
        return { learn: r.bit(), words: r.bit(), path: r.num(2), order: r.bit(), next: 0, la: r.num(size), wa: r.num(size) };
      });
      const multi = s.P.length > 1;
      const all = multi ? r.num(2) : 0,
        big = multi ? r.bit() : 0;
      if (parts.some((x) => x.learn || x.words || x.path || x.order || x.la || x.wa) || all || big) p.prog[s.n] = { parts, all, big };
    });
    const lostN = r.num(6);
    p.lost = [];
    for (let j = 0; j < lostN; j++) {
      const k = key(r.num(12)),
        s = SS[r.num(6)];
      if (k && s && k.startsWith('i:')) p.lost.push({ id: k.slice(2), n: s.n });
    }
    p.fix = SS.filter(() => r.bit()).map((s) => s.n);
    p.wdone = [...Array(NW).keys()].filter(() => r.bit());
    p.feats = ['once', 'three', 'all'].filter(() => r.bit());
    p.cpg = [];
    SS.forEach((s) => s.P.forEach((_, q) => r.bit() && p.cpg.push(s.n + ':' + q)));
    p.time = r.big();
    p.stime = {};
    SS.forEach((s) => {
      const t = r.big() * (fmt >= 3 ? 10 : 1);
      if (t) p.stime[s.n] = t;
    });
    // the extras block (v2.7.1), when the code has one
    if (r.left() >= 16 && r.num(8) === EXTRAS) {
      const xv = r.num(8); // its version
      p.at = r.num(6);
      p.greeted = !!r.bit();
      p.pending = [];
      for (let j = r.num(8); j > 0; j--) {
        const k = key(r.num(12)),
          m = r.bit();
        if (k) p.pending.push(Object.assign({ k: k[0], id: k.slice(2) }, m ? { m: 1 } : {}));
      }
      p.got = [];
      p.fresh = [];
      if (fmt >= 3) {
        // the newest wins in order; the older ones (everything else owned) before them, in the game's own order
        const ownList = owned.map((j) => cat.list[j]),
          ob = Math.max(1, Math.ceil(Math.log2(ownList.length + 1))),
          recent = [];
        for (let j = r.big(); j > 0; j--) {
          const k = same ? ownList[r.num(ob)] : (r.num(ob), null),
            nw = r.bit();
          if (k) {
            recent.push(k);
            if (nw) p.fresh.push(k);
          }
        }
        if (same) p.got = [...ownList.filter((k) => !recent.includes(k)), ...recent];
      } else
        for (let j = r.big(); j > 0; j--) {
          const k = key(r.num(12)),
            nw = r.bit();
          if (k) {
            p.got.push(k);
            if (nw) p.fresh.push(k);
          }
        }
      if (r.bit()) {
        p.stash = { outfit: {}, badge: '' };
        BASE_SLOTS.forEach((sl) => {
          const k = key(r.num(12));
          if (k && k.startsWith('i:')) p.stash.outfit[sl] = k.slice(2);
        });
        const b = key(r.num(12));
        if (b && b.startsWith('s:')) p.stash.badge = b.slice(2);
      }
      const [daily, eg, sd, sn, best, td, ts, ea] = [0, 0, 0, 0, 0, 0, 0, 0].map(() => r.big());
      Object.assign(p, { daily: dayStr(daily), teacherGift: dayStr(eg), streak: [dayStr(sd), sn], best, dayT: [dayStr(td), ts], teacherAt: ea * 60000 });
      p.rematch = [];
      p.rematchReady = [];
      SS.forEach((s) => {
        if (r.bit()) p.rematch.push(s.n);
        if (r.bit()) p.rematchReady.push(s.n);
      });
      p.lostSt = [];
      for (let j = r.num(6); j > 0; j--) {
        const k = key(r.num(12)),
          s = SS[r.num(6)];
        if (k && s && k.startsWith('s:')) p.lostSt.push({ id: k.slice(2), n: s.n });
      }
      p.fire = {};
      const hr = fmt >= 3 ? r.big() : 0;
      SS.forEach((s) => {
        if (r.bit()) p.fire[s.n] = fmt >= 3 ? [(hr - r.num(10)) * 3.6e6, r.num(3)] : [r.big() * 60000, r.num(3)];
      });
      const jl = listOf((fmt >= 5 ? ctx.journal : fmt >= 4 ? ctx.journalV4 || ctx.journal : ctx.journalJuz || ctx.journal) || []),
        jsum = r.num(16),
        jn = r.num(12),
        jsame = jsum === jl.sum && jn === jl.list.length;
      p.found = [];
      for (let j = 0; j < jn; j++) if (r.bit() && jsame) p.found.push(jl.list[j]);
      p.jdone = [...Array(NW).keys()].filter(() => r.bit());
      SS.forEach((s) => s.P.forEach((_, q) => r.bit() && p.prog[s.n] && (p.prog[s.n].parts[q].next = 1)));
      if (xv >= 2) p.look.feet = r.num(3);
      if (xv >= 3) p.strangers = [0, 1, 2, 3, 4, 5, 6, 7].filter(() => r.bit());
      if (xv >= 4) p.appV = [r.num(8), r.num(8), r.num(8)].join('.');
      if (xv >= 5) {
        const [rd, rn, rdone, rat, rgift, bd, bn, ball, gn, gd] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0].map(() => r.big());
        const gs = SS.filter(() => r.bit()).map((s) => s.n);
        Object.assign(p, { riddle: [dayStr(rd), rn, rdone, rat * 1000, rgift], buddy: [dayStr(bd), bn, ball], grow: [gn, dayStr(gd), gs] });
      }
      if (xv >= 6) {
        const m = key(r.num(12)),
          sm = key(r.num(12));
        p.medal = m && m.startsWith('s:') ? m.slice(2) : '';
        if (p.stash) p.stash.medal = sm && sm.startsWith('s:') ? sm.slice(2) : '';
      }
      if (xv >= 7) {
        p.gat = r.num(3);
        const [gd, gn, gdone, gat, ggift] = [0, 0, 0, 0, 0].map(() => r.big());
        p.griddle = [dayStr(gd), gn, gdone, gat * 1000, ggift];
      }
      if (xv >= 8 && p.riddle) p.riddle[5] = r.big(); // (v2.14.0: the picture riddles found)
      if (xv >= 9) p.wind = [dayStr(r.big()), dayStr(r.big())]; // (v2.16.0)
      if (xv >= 10) {
        // (v2.16.18) the outfit's newer places, in the order they were written (this phone's names for them)
        const cnt = r.num(6),
          ms = moreSlots(ctx);
        const worn = [...Array(cnt).keys()].map(() => key(r.num(12))),
          aside = [...Array(cnt).keys()].map(() => key(r.num(12)));
        ms.slice(0, cnt).forEach((sl, j) => {
          if (worn[j] && worn[j].startsWith('i:')) p.outfit[sl] = worn[j].slice(2);
          if (p.stash && aside[j] && aside[j].startsWith('i:')) p.stash.outfit[sl] = aside[j].slice(2);
        });
      }
      if (xv >= 11)
        p.carLists = [0, 1, 2].map(() => {
          const t = r.big() * 1000,
            name = r.text(),
            ss = [];
          for (let k = r.num(6); k > 0; k--) ss.push(r.num(xv >= 12 ? 8 : 6) + 78);
          return { name, s: ss, t };
        });
    }
    if (headV) p.appV = headV;
    p.made = true;
    p.sameThings = same;
    return p;
  }

  window.LHQ_SYNC = { encode, encodeFamily, decode, canZip: CAN_ZIP };
})();
