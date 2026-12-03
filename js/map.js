/*
 * Little Hafiz Quest: world map
 * =============================
 * The quest map: one tall, scrolling world with An-Nās (114) at the bottom and An-Naba’ (78) on the
 * mountain top. Seven worlds are stacked bottom → top (meadow, forest, sands, canyon, starry hills,
 * cloud cliffs, snowy peak). Plain browser JavaScript, used by js/game.js through window.LHQ_MAP.
 *
 * How it is organized
 *   - layout()   works out every position in "map space" (pixels, y from the top of the map):
 *                the winding path through all 37 sūrahs, the world bands, the props beside the path.
 *   - mount()    draws the map into an element and returns a small controller (walkTo, scrollToWorld, destroy).
 *   - The "curved world" effect: on every scroll frame, things near the top of the screen shrink and
 *                drift towards the middle (as if the world curves away towards the horizon), things near
 *                the bottom grow a little. Only transforms change, and only for what is on screen.
 *   - The explorer walks along the same path the dots are drawn on (walkTo).
 *
 * Everything shown comes from the bundled data and art (no user text), so building HTML strings is safe.
 */
(function () {
  'use strict';

  const GAP = 156; // vertical distance between two sūrah stops
  const WGAP = 150; // extra room where one world turns into the next
  const START = 300; // room below the first stop (start meadow)
  const TOP = 680; // room above the last stop: the summit, clear of the horizon at the top of the screen
  const HOME_H = 850; // (v2.14.1) more room above the Garden's pavilion: My House in its own garden (v2.15.0: and its backyard)
  const DOT = 30; // distance between the stepping dots of the path
  const EX_FOOT = 33; // the explorer is drawn 72 px wide with its feet at 92/200 of the width
  const BH = 130; // height of the border strip between two worlds (LHQ_ART.BORDER_H)
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* small seeded random generator, so props land in the same places on every visit */
  function seeded(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Catmull-Rom spline through the points, sampled densely, with the running length at each sample */
  function spline(pts) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)],
        p1 = pts[i],
        p2 = pts[i + 1],
        p3 = pts[Math.min(pts.length - 1, i + 2)];
      const steps = 24;
      for (let s = 0; s < steps; s++) {
        const t = s / steps,
          t2 = t * t,
          t3 = t2 * t;
        out.push({
          x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
          y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
        });
      }
    }
    out.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
    let len = 0;
    out.forEach((p, i) => {
      if (i) len += Math.hypot(p.x - out[i - 1].x, p.y - out[i - 1].y);
      p.s = len;
    });
    return out;
  }
  function pointAt(path, s) {
    s = Math.max(0, Math.min(path[path.length - 1].s, s));
    let lo = 0,
      hi = path.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (path[mid].s < s) lo = mid;
      else hi = mid;
    }
    const a = path[lo],
      b = path[hi],
      f = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  function layout(cfg, width) {
    const S = cfg.surahs,
      n = S.length,
      W = cfg.worlds;
    const worldOf = (s) => W.findIndex((w) => s.n <= w.from && s.n >= w.to);
    const HOME = cfg.home ? HOME_H : 0; // (v2.14.1) the Garden: My House and its garden above the pavilion
    const H = START + (n - 1) * GAP + (W.length - 1) * WGAP + TOP + HOME;
    const cx = width / 2,
      amp = Math.min(width * 0.25, 150);
    const nodes = S.map((s, i) => {
      const wi = worldOf(s);
      const yb = START + i * GAP + wi * WGAP;
      // the path swings left and right, a little tighter (steeper) higher up the mountain
      const swing = Math.sin(i * 1.1 + 0.5) * amp * (1 - wi * 0.04);
      return { i, wi, x: cx + swing, y: H - yb };
    });
    const startPt = { x: cx - amp * 0.2, y: H - 70 };
    const summit = { x: cx, y: 410 + HOME };
    const path = spline([startPt, ...nodes, summit]);
    nodes.forEach((nd) => {
      let best = 0,
        bd = 1e9;
      path.forEach((p, k) => {
        const d = Math.hypot(p.x - nd.x, p.y - nd.y);
        if (d < bd) {
          bd = d;
          best = k;
        }
      });
      nd.s = path[best].s;
    });
    // world bands (map-space top/bottom), bottom world first
    const bands = W.map((w, wi) => {
      const first = nodes.find((nd) => nd.wi === wi),
        last = [...nodes].reverse().find((nd) => nd.wi === wi);
      const bottom = wi === 0 ? H : (nodes.find((nd) => nd.wi === wi - 1 && nd.i === first.i - 1).y + first.y) / 2;
      const top = wi === W.length - 1 ? 0 : (last.y + nodes[last.i + 1].y) / 2;
      return { wi, top, bottom, mid: (first.y + last.y) / 2, first: first.i, last: last.i };
    });
    // path x at a given y, used to keep props away from the path. (v2.10.1) The points are kept in 40 px rows by
    // height, so a question looks only at the rows next to it, not the whole path (thousands of questions while
    // the scenery finds its places); the same points come back, in the path's order
    const rows = new Map();
    path.forEach((p, k) => {
      const r = Math.floor(p.y / 40);
      if (!rows.has(r)) rows.set(r, []);
      rows.get(r).push(k);
    });
    const pathXs = (y) => {
      const r = Math.floor(y / 40),
        ks = [];
      for (let j = r - 1; j <= r + 1; j++) for (const k of rows.get(j) || []) if (Math.abs(path[k].y - y) < 40) ks.push(k);
      return ks.sort((a, b) => a - b).map((k) => path[k].x);
    };
    // the borders between worlds and where the path crosses them (center, length across the strip, angle)
    const borders = bands.slice(0, -1).map((b) => {
      const y = b.top,
        on = path.filter((p) => Math.abs(p.y - y) <= BH / 2 + 4);
      const a = on[0] || pointAt(path, 0),
        z = on[on.length - 1] || a,
        mid = pointAt(path, (a.s + z.s) / 2);
      const ang = (Math.atan2(z.x - a.x, a.y - z.y) * 180) / Math.PI; // 0 = straight up the screen
      return { wi: b.wi, y, x: mid.x, len: Math.max(BH, z.s - a.s) + 8, ang };
    });
    return { H, nodes, path, bands, borders, pathXs, cx, amp, summit, startPt };
  }

  function mount(root, cfg) {
    const ART = cfg.art;
    // (v2.12.0) the same map draws the Hidden Garden on its own: its world 0 is the art's world 7, its stops carry
    // the game's own index (idx), and a gate takes you there from beside the summit, and back from its start
    const aw = (wi) => (cfg.artWorld ? cfg.artWorld(wi) : wi);
    const gi = (i) => (cfg.surahs[i] && cfg.surahs[i].idx != null ? cfg.surahs[i].idx : i); // the game's index of a stop
    const li = (i) => {
      const k = cfg.surahs.findIndex((s) => s.idx === i);
      return k < 0 ? i : k;
    };
    const badgeNum = (s) => (cfg.badgeNum ? cfg.badgeNum(s) : s.n);
    let width = Math.max(320, root.clientWidth || innerWidth);
    let L = layout(cfg, width);
    let items = []; // {el, x, y, kind}
    let raf = 0,
      walking = null,
      alive = true;
    const exState = { s: 0, i: cfg.current, face: 1, spot: cfg.spot || '' }; // (v2.14.1) spot: standing by the campfire or the house

    function pal(wi) {
      const w = ART.WORLDS[aw(wi)];
      return cfg.night && w.dim ? Object.assign({}, w, w.dim) : w;
    }

    function build() {
      L = layout(cfg, width);
      exState.s = L.nodes[cfg.current] ? L.nodes[cfg.current].s : 0;
      const html = [];
      // ground bands: each world its own ground (css adds a texture per world); the top one rises into the sky
      L.bands.forEach((b) => {
        const p = pal(b.wi),
          top = b.wi === L.bands.length - 1;
        // (v2.15.0: with the backyard at the top, the sky ends at the foot of its far hills and the ground starts there)
        const hz = top && cfg.home && cfg.backyard ? homeT() - 669 - b.top : 0;
        const st = top
          ? hz > 0
            ? `background:linear-gradient(180deg, ${p.sky[0]} 0px, ${p.sky[1]} ${(hz - 1).toFixed(0)}px, ${p.ground[0]} ${hz.toFixed(0)}px, ${p.ground[1]} 100%)`
            : `background:linear-gradient(180deg, ${p.sky[0]} 0%, ${p.sky[1]} 12%, ${p.ground[0]} 30%, ${p.ground[1]} 100%)`
          : `--g0:${p.ground[0]};--g1:${p.ground[1]}`;
        html.push(
          `<div class="mband mb-${p.key}${top ? ' mb-top' : ''}" style="top:${b.top}px;height:${b.bottom - b.top + 2}px;${st}"><div class="mamb" data-w="${aw(b.wi)}">${ART.ambient(aw(b.wi))}</div></div>`,
        );
      });
      // where one world turns into the next: a river, the sea, a gorge, a wall, the clouds, a frozen river
      L.borders.forEach((bd) => {
        html.push(
          `<div class="mborder" style="top:${(bd.y - BH / 2).toFixed(1)}px;height:${BH}px">${ART.border(bd.wi, Math.round(width), { up: pal(bd.wi + 1).ground[1], down: pal(bd.wi).ground[0], night: !!cfg.night })}</div>`,
        );
      });
      html.push('<div class="mlayer">');
      // the path crosses each border on a bridge (a gate through the wall)
      L.borders.forEach((bd) => {
        // the little sailboat on the sea between the forest and the sands: a thing of its own, to tap
        if (bd.wi === 1) {
          const bx = width * 0.1 + 35,
            by = bd.y - BH / 2 + 80;
          html.push(
            `<div class="mprop mboat" data-act="poke" data-k="sands-boat" data-w="2" data-x="${bx.toFixed(1)}" data-y="${by.toFixed(1)}" style="left:${(bx - 35).toFixed(1)}px;top:${(by - 70).toFixed(1)}px;width:70px;height:70px"><div class="pr-bob">${ART.props['sands-boat'] || ''}</div></div>`,
          );
        }
        if (bd.wi === 3)
          html.push(
            `<div class="mgate" data-x="${bd.x.toFixed(1)}" data-y="${(bd.y + 34).toFixed(1)}" style="left:${(bd.x - 64).toFixed(1)}px;top:${(bd.y + 34 - 128).toFixed(1)}px">${ART.bridge(3, cfg.night)}</div>`,
          );
        else
          html.push(
            `<div class="mbridge" data-x="${bd.x.toFixed(1)}" data-y="${bd.y.toFixed(1)}" style="left:${(bd.x - 28).toFixed(1)}px;top:${(bd.y - bd.len / 2).toFixed(1)}px;height:${bd.len.toFixed(0)}px"><div class="mbr-in" style="transform:rotate(${bd.ang.toFixed(1)}deg)">${ART.bridge(bd.wi, cfg.night)}</div></div>`,
          );
      });
      // path dots
      const nodeS = L.nodes.map((nd) => nd.s);
      const total = L.path[L.path.length - 1].s;
      for (let s = DOT; s < total - 20; s += DOT) {
        if (nodeS.some((ns) => Math.abs(ns - s) < 46)) continue;
        const p = pointAt(L.path, s);
        // keep the dots out from under the name labels, and off the bridges
        if (L.nodes.some((nd) => p.y > nd.y + 30 && p.y < nd.y + 96 && Math.abs(p.x - nd.x) < 72)) continue;
        if (L.borders.some((bd) => Math.abs(p.y - bd.y) < BH / 2 + 6)) continue;
        const wi = Math.max(0, L.bands.findIndex((b) => p.y >= b.top && p.y <= b.bottom));
        const reached = s <= (L.nodes[cfg.reached] ? L.nodes[cfg.reached].s : 0);
        html.push(
          `<i class="mdot ${reached ? 'on' : ''}" data-x="${p.x.toFixed(1)}" data-y="${p.y.toFixed(1)}" style="left:${(p.x - 11).toFixed(1)}px;top:${(p.y - 7).toFixed(1)}px;--pf:${pal(wi).path[0]};--pe:${pal(wi).path[1]}"></i>`,
        );
      }
      // props, seeded per world, kept off the path and the borders: first the world's landmark, then lots more.
      // Nothing is placed where its picture would cover another one (so no animal hides behind a mountain),
      // and everything is drawn back to front, so what stands nearer is drawn over what stands further away.
      const walkers = new Set(ART.WALKERS || []);
      const tall = new Map(), // (each kind looked up once: v2.10.1)
        isTall = (name) => (tall.has(name) ? tall.get(name) : tall.set(name, /viewBox="0 0 100 150"/.test(ART.props[name] || '')).get(name)); // trees, palms, cacti… are drawn 100×150
      const grow = Math.max(1, Math.min(1.35, width / 460)); // props a little bigger on tablets and computers
      const scenery = []; // { y, html }, sorted by y before drawing
      const propHTML = (name, x, y, size, hgt, rnd, wi) => {
        const svg = ART.props[name] || '';
        // walkers stroll to and fro on the spot (css .mwalk)
        const inner = walkers.has(name) ? `<div class="mwalk${(ART.FACE_LEFT || []).includes(name) ? ' lf' : ''}" style="animation-duration:${(7 + rnd() * 6).toFixed(1)}s;animation-delay:-${(rnd() * 8).toFixed(1)}s">${svg}</div>` : svg;
        return `<div class="mprop${walkers.has(name) ? ' walker' : ''}" data-act="poke" data-k="${name}" data-w="${aw(wi)}" data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}" style="left:${(x - size / 2).toFixed(1)}px;top:${(y - hgt).toFixed(1)}px;width:${size}px;height:${hgt}px">${inner}</div>`;
      };
      // a picture's box (a little inside its edges, so things may just touch)
      const boxOf = (x, y, w, h) => ({ x0: x - w * 0.38, x1: x + w * 0.38, y0: y - h * 0.85, y1: y + 4 });
      const hits = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
      const boxes = [];
      // world signs go beside each world's first stop; props keep clear of them
      const signs = L.bands.map((b) => {
        const nd = L.nodes[b.first],
          left = nd.x > L.cx;
        return { x: left ? Math.max(70, nd.x - 150) : Math.min(width - 90, nd.x + 150), y: nd.y + 74 };
      });
      signs.forEach((q) => boxes.push({ x0: q.x - 70, x1: q.x + 70, y0: q.y - 50, y1: q.y + 6 }));
      // (v2.12.11) the Garden's pavilion is drawn big: its lines thinned to match the garden's things around it (its icon keeps them)
      const thinLines = (svg, k) => svg.replace(/stroke-width="([\d.]+)"/g, (m, v) => 'stroke-width="' + +(v * k).toFixed(2) + '"');
      const szS = cfg.topProp ? Math.min(width * 0.6, 260) : Math.min(width * 0.9, 420); // the summit mountain (or the Garden's pavilion)
      boxes.push({ x0: L.summit.x - szS * 0.42, x1: L.summit.x + szS * 0.42, y0: L.summit.y + 60 - szS * 0.8, y1: L.summit.y + 66 });
      // the gate to the Hidden Garden, by the summit (or, in the Garden, the gate back, at its start)
      const gateAt = cfg.gate ? (cfg.gate.at === 'start' ? { x: Math.min(width - 70, L.startPt.x + 110), y: L.startPt.y + 6 } : { x: Math.min(width - 62, L.summit.x + szS * 0.3), y: L.summit.y + 112 }) : null;
      if (gateAt) boxes.push({ x0: gateAt.x - 52, x1: gateAt.x + 52, y0: gateAt.y - 112, y1: gateAt.y + 10 });
      // (v2.13.0) the bedtime campfire beside the pavilion: scenery keeps clear of it
      const fireAt = cfg.bedfire ? { x: L.summit.x - szS * 0.6, y: L.summit.y + 60 } : null;
      if (fireAt) boxes.push({ x0: fireAt.x - 44, x1: fireAt.x + 44, y0: fireAt.y - 70, y1: fireAt.y + 16 });
      if (cfg.home) boxes.push({ x0: -1e4, x1: 1e4, y0: -1e4, y1: homeT() + 12 }); // (v2.14.1) the home garden: nothing else grows there
      const exAt = exPos();
      boxes.push(boxOf(exAt.x, exAt.y, 72, 108));
      // each stop's campfire burns on its outer side once the sūrah is memorized: scenery keeps clear of that spot
      // from the start, so nothing moves when a fire is lit (v2.9.1)
      L.nodes.forEach((nd) => {
        const fx = nd.x > L.cx ? nd.x + 61 : nd.x - 61;
        boxes.push({ x0: fx - 28, x1: fx + 28, y0: nd.y - 24, y1: nd.y + 50 });
      });
      const pals = cfg.others || [];
      L.bands.forEach((b) => {
        const rnd = seeded(97 + b.wi * 131),
          names = [...(ART.PROPS_BY_WORLD[aw(b.wi)] || []), ...((ART.SCENERY_EXTRA || {})[aw(b.wi)] || [])].filter((nm) => nm !== 'peak-summit' && nm !== cfg.topProp);
        if (!names.length) return;
        const lo = b.wi ? b.bottom - BH / 2 - 10 : b.bottom - 30,
          hi = b.wi < L.bands.length - 1 ? b.top + BH / 2 + 96 : b.top + 300;
        const h = lo - hi,
          count = Math.round((h / (aw(b.wi) === 7 ? 34 : 44)) * Math.min(1.8, width / 400)); // (v2.12.1: the Garden a little fuller)
        const placed = signs.map((q) => ({ x: q.x, y: q.y - 30, room: 50 }));
        const free = (x, y, room, box) =>
          !L.pathXs(y).some((px) => Math.abs(px - x) < 70 + room) &&
          !L.nodes.some((nd) => Math.hypot(nd.x - x, nd.y - y) < 92 + room) &&
          !placed.some((q) => Math.hypot(q.x - x, q.y - y) < 48 + room + q.room) &&
          !(width < 700 && x > width - 80 - room) && // leave the worlds and journal buttons clear on phones
          !(box && boxes.some((q) => hits(q, box)));
        const lm = ART.LANDMARKS && ART.LANDMARKS[aw(b.wi)];
        if (lm && ART.props[lm]) {
          const size = Math.round(Math.min(120, width * 0.3) * grow), // grows with the screen too
            hgt = Math.round(isTall(lm) ? size * 1.5 : size);
          for (let t = 0; t < 40; t++) {
            const y = hi + 40 + rnd() * (h - 40),
              px = L.pathXs(y)[0] || L.cx,
              x = px > L.cx ? 30 + rnd() * Math.max(10, px - 190) : px + 120 + rnd() * Math.max(10, width - px - 220),
              box = boxOf(x, y, size, hgt);
            if (x < 40 || x > width - 40 || !free(x, y, 30, box)) continue;
            placed.push({ x, y, room: 40 });
            boxes.push(box);
            scenery.push({ y, html: propHTML(lm, x, y, size, hgt, rnd, b.wi) });
            break;
          }
        }
        // the other explorers who are in this world: each on a free spot of their own, spread out
        const here = pals.filter((q) => q.wi === b.wi);
        here.forEach((q) => {
          const r2 = seeded(7 + [...q.id].reduce((t, c) => t * 31 + c.charCodeAt(0), 0) % 100000);
          // everyone must be in the world: a free spot if there is one, else one that may overlap the
          // scenery (it is placed before the scenery anyway), else anywhere off the path, apart from the others
          // crowded: closer together, but still off the path and the stops, and never over the mountain,
          // a landmark or a sign (their boxes); explorers just need their bodies apart
          const snug = (x, y, gap) =>
            !L.pathXs(y).some((px) => Math.abs(px - x) < 56) &&
            !L.nodes.some((nd) => Math.hypot(nd.x - x, nd.y - y) < 96) &&
            !boxes.some((q) => !q.pal && hits(q, boxOf(x, y, 52, 112))) &&
            !placed.some((p) => p.pal && Math.abs(p.x - x) < gap && Math.abs(p.y - y) < 70);
          const tries = [(x, y) => free(x, y, 16, boxOf(x, y, 80, 120)), (x, y) => snug(x, y, 56), (x, y) => snug(x, y, 44), (x, y) => !L.pathXs(y).some((px) => Math.abs(px - x) < 50)];
          let spot = null;
          for (const ok of tries) {
            for (let t = 0; t < 160 && !spot; t++) {
              const x = 40 + r2() * (width - 80),
                y = hi + 60 + r2() * (h - 60);
              if (ok(x, y)) spot = { x, y };
            }
            if (spot) break;
          }
          const { x, y } = spot;
          placed.push({ x, y, room: 20, pal: true });
          boxes.push({ x0: x - 48, x1: x + 48, y0: y - 120, y1: y + 10, pal: true }); // a little room around each
          scenery.push({
            y,
            // the same size as the explorer by their sūrah, feet at the same point
            // (the Wise Elder is taller: 84×126, his feet at the middle of the bottom)
            html: `<div class="mpal${q.elder ? ' melder' : ''}" data-act="pal" data-id="${q.id}" data-w="${aw(b.wi)}" data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}" style="left:${(x - (q.elder ? 42 : EX_FOOT)).toFixed(1)}px;top:${(y - (q.elder ? 123 : 108)).toFixed(1)}px" aria-label="${q.name}"><div class="mpal-in">${q.svg}</div></div>`,
          });
        });
        // every kind of thing at least once (they're in the journal, to be found), then any of them. Each kind
        // gets its own tries (so one that doesn't fit never holds up the rest), and if it still has no room, a
        // spot that may overlap other scenery (still off the path and the stops)
        const kinds = [...new Set(names)];
        const put = (name, x, y, size, hgt, box) => {
          placed.push({ x, y, room: 0 });
          boxes.push(box);
          scenery.push({ y, html: propHTML(name, x, y, size, hgt, rnd, b.wi) });
        };
        const tryPut = (name, tries, loose) => {
          for (let t = 0; t < tries; t++) {
            const x = 10 + rnd() * (width - 20),
              y = hi + rnd() * h,
              size = Math.round((40 + rnd() * 30 + (isTall(name) ? 10 : 0)) * grow),
              hgt = Math.round(isTall(name) ? size * 1.5 : size),
              box = boxOf(x, y, size, hgt);
            // (a looser spot may overlap other pictures, but nobody's feet may be hidden inside another picture)
            const feetIn = (q, fx, fy) => fx > q.x0 && fx < q.x1 && fy > q.y0 + (q.y1 - q.y0) * 0.15 && fy < q.y1 - 6;
            if (loose ? !free(x, y, 0, null) || boxes.some((q) => feetIn(q, x, y)) || placed.some((q) => feetIn(box, q.x, q.y)) : !free(x, y, 0, box)) continue;
            put(name, x, y, size, hgt, box);
            return true;
          }
          return false;
        };
        kinds.forEach((name) => tryPut(name, 80) || tryPut(name, 80, true));
        for (let t = 0, made = kinds.length; t < count * 12 && made < count; t++) if (tryPut(names[(rnd() * names.length) | 0], 1)) made++;
      });
      scenery.sort((p, q) => p.y - q.y).forEach((it) => html.push(it.html));
      // world signs
      L.bands.forEach((b) => {
        const w = cfg.worlds[b.wi],
          { x, y } = signs[b.wi],
          pr = cfg.worldProgress ? cfg.worldProgress(b.wi) : {};
        html.push(
          `<div class="msign ${pr.gold ? 'gold' : pr.done ? 'done' : ''}" data-w="${aw(b.wi)}" data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}" style="left:${(x - 70).toFixed(1)}px;top:${(y - 50).toFixed(1)}px"><b>World ${aw(b.wi) + 1}</b><span>${w.name}</span>${cfg.worldThrows && cfg.worldThrows(b.wi) ? `<small class="msthrows">${cfg.worldThrows(b.wi)}</small>` : ''}</div>`,
        );
      });
      // start and summit
      html.push(
        `<div class="mstart" data-x="${L.startPt.x.toFixed(1)}" data-y="${(L.startPt.y + 10).toFixed(1)}" style="left:${(L.startPt.x - 60).toFixed(1)}px;top:${(L.startPt.y - 40).toFixed(1)}px">${cfg.startLabel || '🚩 Start'}</div>`,
      );
      const sz = szS; // the summit is drawn 200×160 (the Garden's pavilion 100×100)
      const topH = cfg.topProp ? sz * 1.1 : sz * 0.8; // (v2.12.2: the pavilion in its little garden, 100×110)
      html.push(
        `<div class="msummit${cfg.topProp ? ' mtop-' + cfg.topProp : ''}"${cfg.topProp ? ` data-act="poke" data-k="${cfg.topProp}" role="button" aria-label="Pavilion"` : ''} data-x="${L.summit.x.toFixed(1)}" data-y="${(L.summit.y + 60).toFixed(1)}" style="left:${(L.summit.x - sz / 2).toFixed(1)}px;top:${(L.summit.y + 60 - topH).toFixed(1)}px;width:${sz}px;height:${topH.toFixed(0)}px">${cfg.topProp ? thinLines(ART.props[cfg.topProp] || '', 0.5) : ART.props['peak-summit'] || ''}</div>`,
      );
      // (v2.13.0) the bedtime campfire beside the Garden's pavilion (lit after sunset)
      if (fireAt) {
        const fx = fireAt.x,
          fy = fireAt.y;
        html.push(`<button class="mbedfire${cfg.bedfire.lit ? ' lit' : ''}" data-act="bedtime" data-x="${fx.toFixed(1)}" data-y="${fy.toFixed(1)}" style="left:${(fx - 28).toFixed(1)}px;top:${(fy - 52).toFixed(1)}px" aria-label="The bedtime campfire">${cfg.bedfire.svg}</button>`);
      }
      // (v2.14.1) My House: its garden past a gate above the pavilion, and the house itself (tap it to go in)
      if (cfg.home) {
        const T = homeT();
        if (cfg.backyard) html.push(`<div class="mback" style="left:0;top:${(T - 1400).toFixed(1)}px;width:${width}px;height:1020px">${ART.backyard(L.cx, T, width, cfg.night, cfg.backyard, pal(0).ground[0])}</div>`); // (v2.15.0)
        html.push(`<div class="mhome" data-x="${L.cx.toFixed(1)}" data-y="${(T - 220).toFixed(1)}" style="left:0;top:${(T - 470).toFixed(1)}px;width:${width}px;height:500px" aria-hidden="true">${ART.homeYard(L.cx, T, width, cfg.night)}</div>`);
        html.push(`<button class="mhouse" data-act="house" data-x="${L.cx.toFixed(1)}" data-y="${(T - 316).toFixed(1)}" style="left:${(L.cx - 116).toFixed(1)}px;top:${(T - 532).toFixed(1)}px" aria-label="My House">${ART.cottage(cfg.night)}</button>`);
      }
      if (gateAt)
        html.push(
          `<button class="mgate8 ${cfg.gate.at === 'start' ? 'back' : ''}" data-act="${cfg.gate.act}" data-x="${gateAt.x.toFixed(1)}" data-y="${gateAt.y.toFixed(1)}" style="left:${(gateAt.x - 50).toFixed(1)}px;top:${(gateAt.y - 106).toFixed(1)}px" aria-label="${cfg.gate.label}"><span class="mg8-art">${ART.gardenGate ? ART.gardenGate(cfg.gate.at === 'start') : '🚪'}</span></button>`, // (v2.12.1: no label, just the gate)
        );
      // sūrah stops
      const lostSpots = []; // where lost things lie (so two never land on each other)
      L.nodes.forEach((nd) => {
        const s = cfg.surahs[nd.i],
          st = cfg.status(nd.i);
        const cls = st.done ? 'st-done' : nd.i === cfg.current ? 'st-cur' : st.started ? 'st-part' : 'st-new';
        const pct = st.max ? Math.round((st.stars / st.max) * 100) : 0;
        html.push(
          `<button class="node ${cls} ${st.gold ? 'st-gold' : ''} ${nd.i === cfg.suggest ? 'suggest' : ''}" data-act="surah" data-i="${gi(nd.i)}" data-x="${nd.x.toFixed(1)}" data-y="${nd.y.toFixed(1)}" style="left:${(nd.x - 44).toFixed(1)}px;top:${(nd.y - 44).toFixed(1)}px;--p:${pct}" aria-label="${badgeNum(s)}. ${s.name}${st.done ? ', memorized' : ''}">
            <span class="nring"></span><span class="nplat"><span class="nico">${s.icon}</span></span>
            <span class="nnum">${badgeNum(s)}</span>
            ${st.done ? '<span class="ncheck">✓</span>' : ''}
            ${st.fix ? '<span class="nfix" title="Needs fixing">💔</span>' : ''}
            ${st.fire >= 0 && ART.campfire ? `<span class="nfire ${nd.x > L.cx ? 'fr' : 'fl'} f${st.fire}" data-act="fireinfo" data-n="${s.n}" role="button" aria-label="Campfire">${ART.campfire(st.fire)}</span>` : ''}
            ${st.gift ? `<span class="ngift">${ART.gift({ tier: st.giftTier || 1, open: false, kind: 'item' })}</span>` : ''}
            <span class="nlab"><b>${s.name}</b><small>${st.done ? `✓ ⭐ ${st.stars}/${st.max}` : `⭐ ${st.stars}/${st.max}`}</small></span>
          </button>`,
        );
        // lost things: a little heap beside its stop (each a bit over the one before, so they read as one group
        // that belongs to it), on the nearest free spot: never on a stop, its name or campfire, the explorer or
        // another heap; the side away from the explorer first; kept 50 px in from the sides, as the curved-world
        // effect pushes things near the edges outward a little
        const lost = st.lost || [],
          side = nd.x > L.cx ? 1 : -1,
          step = 32,
          ex = nd.i === cfg.current ? { x: nd.x - side * 52, y: nd.y + 30 } : null;
        const freeAt = (x, y) =>
          x >= 50 &&
          x <= width - 50 &&
          // (a stop with its name, and its campfire on the outer side; this stop's other side has no campfire)
          !L.nodes.some((m) => Math.abs(m.x - x) < (m === nd && (x - nd.x) * side < 0 ? 76 : 106) && y > m.y - 50 && y - 52 < m.y + 90) &&
          !lostSpots.some((q) => Math.abs(q.x - x) < 56 && Math.abs(q.y - y) < 56) &&
          !(ex && Math.abs(ex.x - x) < 70 && Math.abs(ex.y - y) < 80);
        // the heap starts at x0 and grows away from the stop (dir)
        const heap = (x0, y, dir) => lost.map((_, j) => ({ x: x0 + dir * j * step, y: y + (j % 2 ? -5 : 0) }));
        const tries = [];
        [40, -10, 90, 140].forEach((dy) => [0, 1, 2, 3].forEach((k) => [side, -side].forEach((sd) => tries.push({ x0: nd.x + sd * ((sd === side ? 106 : 76) + k * 40), y: nd.y + dy, dir: sd, d: k + Math.abs(dy - 40) / 50 + (sd === side ? 0 : 0.5) }))));
        tries.sort((a, b) => a.d - b.d);
        const t = tries.find((q) => heap(q.x0, q.y, q.dir).every((p) => freeAt(p.x, p.y)));
        const pile = t ? heap(t.x0, t.y, t.dir) : heap(Math.max(50, Math.min(width - 50, nd.x + side * 106)), nd.y + 40, -side);
        pile.forEach((p) => lostSpots.push(p));
        const xs = pile.map((p) => p.x),
          ys = pile.map((p) => p.y);
        lost.forEach((id, j) => {
          const lx = xs[j],
            ly = ys[j];
          html.push(
            `<button class="mlost" data-act="surah" data-i="${gi(nd.i)}" data-x="${lx.toFixed(1)}" data-y="${ly.toFixed(1)}" style="left:${(lx - 26).toFixed(1)}px;top:${(ly - 52).toFixed(1)}px" aria-label="A lost item is waiting here"><span class="mlost-it">${ART.item(id)}</span></button>`,
          );
        });
      });
      // the explorer
      const p0 = exPos();
      html.push(
        `<div class="mex appear" data-act="poke" data-k="explorer" data-x="${p0.x.toFixed(1)}" data-y="${p0.y.toFixed(1)}" style="left:${(p0.x - EX_FOOT).toFixed(1)}px;top:${(p0.y - 108).toFixed(1)}px">${cfg.explorerSVG()}</div>`,
      );
      html.push('</div>');
      root.style.height = L.H + 'px';
      root.innerHTML = html.join('');
      items = [...root.querySelectorAll('[data-x]')].map((el) => ({
        el,
        x: +el.dataset.x,
        y: +el.dataset.y,
        ex: el.classList.contains('mex'),
      }));
      watchAmbient();
    }

    /* where the explorer stands: just beside the current stop */
    // (v2.14.1) the Garden's pavilion (its top, T), its bedtime campfire, and where the explorer stands by them
    const szTop = () => Math.min(width * 0.6, 260);
    const homeT = () => L.summit.y + 60 - szTop() * 1.1;
    function spotPt(k) {
      if (k === 'fire') return { x: L.summit.x - szTop() * 0.6 + 46, y: L.summit.y + 70 };
      if (k === 'home') return { x: L.cx + 46, y: homeT() - 296 };
      return null;
    }
    function exPos() {
      if (exState.spot && spotPt(exState.spot)) return spotPt(exState.spot);
      const nd = L.nodes[exState.i];
      if (!nd) return pointAt(L.path, exState.s);
      const side = nd.x > L.cx ? -1 : 1;
      return { x: nd.x + side * 52, y: nd.y + 30 };
    }

    /* the curved-world effect */
    function frame() {
      raf = 0;
      if (!alive) return;
      const vh = innerHeight,
        top = root.getBoundingClientRect().top,
        cx = width / 2;
      for (const it of items) {
        const sy = it.y + top;
        if (sy < -260 || sy > vh + 260) continue;
        const f = (sy - vh * 0.6) / vh;
        let s, dy;
        if (f < 0) {
          s = Math.max(0.62, 1 + 0.5 * f);
          dy = f * f * vh * 0.22;
        } else {
          s = 1 + 0.12 * f;
          dy = 0;
        }
        const dx = (it.x - cx) * (s - 1);
        it.el.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(${s.toFixed(3)})${it.ex && exState.face < 0 ? ' scaleX(-1)' : ''}`;
      }
      horizon(top);
      rail();
    }
    function kick() {
      if (!raf) raf = requestAnimationFrame(frame);
    }

    /* The horizon: far scenery fixed at the top of the screen, for the world that is meeting the sky there.
       Near a border it fades into the next world's scenery, and it drifts a little as you climb (parallax).
       Together with the curved-world effect, the ground seems to roll over the horizon as you scroll. */
    const hzEl = document.createElement('div');
    hzEl.className = 'mhz';
    hzEl.setAttribute('aria-hidden', 'true');
    hzEl.innerHTML = cfg.worlds
      .map((w, wi) => `<div class="mhz-w" style="--s0:${pal(wi).sky[0]};--s1:${pal(wi).sky[1]}"><div class="mhz-far">${ART.horizon(aw(wi), cfg.night)}</div></div>`)
      .join('');
    const hzLayers = [...hzEl.children];
    let hzH = 0,
      hzKey = '';
    function horizon(top) {
      if (!hzH) hzH = hzEl.offsetHeight || 140;
      const y = hzH + 30 - top; // the map just under the horizon line
      const b = L.bands.find((bb) => y >= bb.top && y <= bb.bottom) || (y < 0 ? L.bands[L.bands.length - 1] : L.bands[0]);
      const d = y - b.top,
        f = b.wi + 1 < L.bands.length && d < 280 ? 1 - d / 280 : 0;
      const prog = Math.max(0, Math.min(1, (b.bottom - y) / (b.bottom - b.top)));
      // (v2.15.4) at the top of the Garden its backyard has its own sky: the horizon fades out over it
      const hzo = cfg.home && cfg.backyard ? Math.max(0, Math.min(1, (y - (homeT() - 640)) / 320)) : 1;
      const key = b.wi + ':' + f.toFixed(2) + ':' + prog.toFixed(2) + ':' + hzo.toFixed(2);
      if (key === hzKey) return;
      hzKey = key;
      hzEl.style.opacity = hzo < 1 ? hzo.toFixed(2) : '';
      hzLayers.forEach((el, wi) => {
        el.style.opacity = wi === b.wi ? 1 : wi === b.wi + 1 ? f.toFixed(2) : 0;
      });
      hzEl.style.setProperty('--hp', prog.toFixed(3));
    }

    /* only animate the ambient layers that are on screen */
    let io = null;
    function watchAmbient() {
      if (io) io.disconnect();
      if (!('IntersectionObserver' in window)) return;
      io = new IntersectionObserver((ents) => ents.forEach((e) => e.target.classList.toggle('paused', !e.isIntersecting)));
      root.querySelectorAll('.mamb').forEach((el) => io.observe(el));
    }

    /* world rail: a floating world-map button (under the settings button) saying which world is on screen;
       it opens a card of every world (each icon on its own sky and ground), and picking one jumps there */
    const railEl = document.createElement('nav');
    railEl.className = 'wrail';
    railEl.setAttribute('aria-label', 'Worlds');
    const MAP_ICON =
      '<svg class="wr-mapic" viewBox="0 0 48 40" aria-hidden="true"><g stroke="#2b2340" stroke-width="2.4" stroke-linejoin="round">' +
      '<path d="M3 8L16 4L32 8L45 4V32L32 36L16 32L3 36Z" fill="#fff3cf"/><path d="M16 4V32M32 8V36" fill="none"/>' +
      '<path d="M16 4L32 8V36L16 32Z" fill="#ffe3a3"/></g>' +
      '<path d="M8 28Q12 20 19 22T29 16Q34 13 38 15" fill="none" stroke="#e8543a" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 4.2"/>' +
      '<path d="M38 7C34.7 7 32.5 9.5 32.5 12.5C32.5 16.5 38 22 38 22S43.5 16.5 43.5 12.5C43.5 9.5 41.3 7 38 7Z" fill="#ff5d6c" stroke="#2b2340" stroke-width="2"/><circle cx="38" cy="12.5" r="2.2" fill="#fff"/>' +
      '<path d="M6 12L10 10M6 16L9 15" stroke="#5fb2ff" stroke-width="2" stroke-linecap="round"/></svg>';
    function drawRail() {
      const cur = Math.max(0, railW);
      railEl.innerHTML =
        `<button class="wr-toggle ${cfg.worldProgress(cur).gold ? 'gold' : cfg.worldProgress(cur).done ? 'done' : ''}" data-act="worlds" aria-expanded="false" aria-label="Worlds: jump to another world">${MAP_ICON}<span class="wr-cur">World ${aw(cur) + 1}</span></button><div class="wr-list">` +
        extraRail('top') +
        cfg.worlds
          .map((w, wi) => {
            const pr = cfg.worldProgress(wi),
              pl = pal(wi);
            const names = ART.PROPS_BY_WORLD[aw(wi)] || [];
            const ic = ART.props[cfg.worldIcon ? cfg.worldIcon(wi) : names[0]] || '';
            const land = `background:linear-gradient(180deg,${pl.sky[0]},${pl.sky[1]} 58%,${pl.ground[0]} 58%,${pl.ground[1]})`;
            const mark = pr.gold ? ' <i class="wr-mark">⭐</i>' : pr.done ? ' <i class="wr-mark">✓</i>' : '';
            return `<button class="wr ${pr.done ? 'done' : ''} ${pr.gold ? 'gold' : ''} ${wi === cur ? 'on' : ''}" data-act="world" data-w="${wi}" style="--wc:${pl.accent};--p:${Math.round(pr.frac * 100)}" aria-label="World ${aw(wi) + 1}: ${w.name}${pr.gold ? ', golden' : pr.done ? ', done' : ''}"><span class="wr-dot"><span class="wr-ic" style="${land}">${ic}</span></span><span class="wr-tx"><b><span>World ${aw(wi) + 1}${mark}</span>${cfg.worldThrows && cfg.worldThrows(wi) ? `<span class="wr-thr" aria-hidden="true">${cfg.worldThrows(wi)}</span>` : ''}</b><small>${w.name}</small></span></button>`;
          })
          .reverse()
          .join('') +
        extraRail('bottom') +
        '</div>';
      document.body.appendChild(railEl);
    }
    // worlds drawn on the other map (each: { pos: 'top'|'bottom', act, w, num, name, art, icon, pr })
    function extraRail(pos) {
      return (cfg.railExtra || [])
        .filter((x) => x.pos === pos)
        .map((x) => {
          const pl = ART.WORLDS[x.art],
            pr = x.pr || {},
            land = `background:linear-gradient(180deg,${pl.sky[0]},${pl.sky[1]} 58%,${pl.ground[0]} 58%,${pl.ground[1]})`,
            mark = pr.gold ? ' <i class="wr-mark">⭐</i>' : pr.done ? ' <i class="wr-mark">✓</i>' : '';
          return `<button class="wr wr-x ${pr.done ? 'done' : ''} ${pr.gold ? 'gold' : ''}" data-act="${x.act}" data-w="${x.w}" style="--wc:${pl.accent};--p:${Math.round((pr.frac || 0) * 100)}" aria-label="World ${x.num}: ${x.name}"><span class="wr-dot"><span class="wr-ic" style="${land}">${ART.props[x.icon] || ''}</span></span><span class="wr-tx"><b><span>World ${x.num}${mark}</span></b><small>${x.name}</small></span></button>`;
        })
        .join('');
    }
    let railW = -1;
    function rail() {
      const vh = innerHeight,
        top = root.getBoundingClientRect().top;
      const mid = vh * 0.55 - top;
      const b = L.bands.find((bb) => mid >= bb.top && mid <= bb.bottom) || L.bands[0];
      if (b.wi === railW) return;
      railW = b.wi;
      railEl.querySelectorAll('.wr:not(.wr-x)').forEach((el) => el.classList.toggle('on', +el.dataset.w === b.wi));
      const cur = railEl.querySelector('.wr-cur');
      if (cur) cur.textContent = 'World ' + (aw(b.wi) + 1);
      const tg = railEl.querySelector('.wr-toggle'),
        pr = cfg.worldProgress ? cfg.worldProgress(b.wi) : {};
      if (tg) {
        tg.classList.toggle('gold', !!pr.gold);
        tg.classList.toggle('done', !!pr.done && !pr.gold);
      }
      if (cfg.onWorld) cfg.onWorld(b.wi);
    }

    function smoothScrollTo(y, ms, done) {
      const from = scrollY,
        to = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
      if (reduceMotion || Math.abs(to - from) < 2) {
        scrollTo(0, to);
        if (done) done();
        return;
      }
      const t0 = performance.now();
      const step = (t) => {
        if (!alive) return;
        const k = Math.min(1, (t - t0) / ms),
          e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        scrollTo(0, from + (to - from) * e);
        if (k < 1) requestAnimationFrame(step);
        else if (done) done();
      };
      requestAnimationFrame(step);
    }
    function mapTop() {
      return root.getBoundingClientRect().top + scrollY;
    }
    function focusNode(i, smooth) {
      const nd = L.nodes[li(i)];
      if (!nd) return;
      const y = mapTop() + nd.y - innerHeight * 0.6;
      if (smooth) smoothScrollTo(y, 700);
      else scrollTo(0, Math.max(0, y));
    }

    /* Tapping a stop: the explorer doesn't trek along the whole path. They vanish in a puff, pop up a few
       steps before the chosen stop, and walk into it. Then done() is called (the map zooms in). */
    function walkTo(gIdx, done) {
      const i = li(gIdx);
      if (walking) return;
      const fromSpot = !!exState.spot;
      exState.spot = ''; // (v2.14.1) off from the campfire or the house: back onto the path
      const ex = items.find((it) => it.ex);
      const target = L.nodes[i];
      if (!ex || !target || reduceMotion) {
        exState.i = i;
        if (ex) moveEx(ex, exPos());
        setTimeout(done, reduceMotion ? 0 : 250);
        return;
      }
      walking = true;
      const svg = ex.el.querySelector('.ex');
      const inside = { x: target.x, y: target.y + 28 }; // standing on the stop's platform
      const s1 = target.s,
        s0 = Math.max(0, s1 - 110);
      const finish = () => {
        exState.i = i;
        if (svg) svg.classList.remove('walk');
        walking = null;
        kick();
        setTimeout(done, 80);
      };
      // walk from point a to point b (straight, or along the path between path lengths sa and sb)
      const stroll = (ms, at, next) => {
        if (svg) svg.classList.add('walk');
        const t0 = performance.now();
        const step = (t) => {
          if (!alive) return;
          const k = Math.min(1, (t - t0) / ms),
            e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const p = at(e);
          exState.face = p.x < ex.x - 0.3 ? -1 : p.x > ex.x + 0.3 ? 1 : exState.face;
          moveEx(ex, p);
          kick();
          if (k < 1) requestAnimationFrame(step);
          else next();
        };
        requestAnimationFrame(step);
      };
      const line = (a, b) => (e) => ({ x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e });
      if (i === exState.i && !fromSpot) {
        // already here: just step onto the stop
        stroll(420, line({ x: ex.x, y: ex.y }, inside), finish);
        return;
      }
      ex.el.classList.remove('appear');
      ex.el.classList.add('vanish');
      puff(ex.x, ex.y);
      let ready = 0;
      const show = () => {
        if (++ready < 2 || !alive) return;
        const from = pointAt(L.path, s0);
        moveEx(ex, from);
        exState.face = pointAt(L.path, s0 + 10).x < from.x ? -1 : 1;
        kick();
        ex.el.classList.remove('vanish');
        void ex.el.offsetWidth;
        ex.el.classList.add('appear');
        puff(from.x, from.y);
        setTimeout(() => {
          const pathPart = (e) => pointAt(L.path, s0 + (s1 - s0) * e);
          stroll(620, pathPart, () => stroll(300, line(pointAt(L.path, s1), inside), finish));
        }, 380);
      };
      setTimeout(show, 260);
      smoothScrollTo(mapTop() + target.y - innerHeight * 0.6, 650, show);
    }
    /* a little sparkle puff on the map where the explorer vanishes or appears */
    function puff(x, y) {
      const layer = root.querySelector('.mlayer');
      if (!layer) return;
      const el = document.createElement('i');
      el.className = 'mpuff';
      el.style.left = x - 40 + 'px';
      el.style.top = y - 90 + 'px';
      layer.appendChild(el);
      setTimeout(() => el.remove(), 800);
    }
    function moveEx(ex, p) {
      ex.x = p.x;
      ex.y = p.y;
      ex.el.style.left = (p.x - EX_FOOT).toFixed(1) + 'px';
      ex.el.style.top = (p.y - 108).toFixed(1) + 'px';
    }

    function scrollToWorld(wi) {
      const b = L.bands[wi];
      if (!b) return;
      smoothScrollTo(mapTop() + b.mid - innerHeight * 0.5, 900);
    }

    /* zoom the whole map into stop i (used just before opening a sūrah) */
    function zoomInto(i, done) {
      const nd = L.nodes[li(i)];
      if (!nd || reduceMotion) {
        done();
        return;
      }
      const r = root.getBoundingClientRect();
      root.style.transformOrigin = `${nd.x}px ${nd.y}px`;
      void r;
      // (v2.12.2) one frame to make it a still layer of its own, then the zoom: smoother on phones
      root.classList.add('prezoom');
      requestAnimationFrame(() => root.classList.add('zooming'));
      setTimeout(done, 460);
    }

    const onScroll = () => kick();
    let rsT = 0;
    const onResize = () => {
      clearTimeout(rsT);
      rsT = setTimeout(() => {
        hzH = 0;
        const w = Math.max(320, root.clientWidth || innerWidth);
        if (Math.abs(w - width) < 8) {
          kick();
          return;
        }
        const keep = exState.i;
        hzH = 0;
        width = w;
        build();
        exState.i = keep;
        focusNode(keep, false);
        kick();
      }, 160);
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onResize);

    build();
    drawRail();
    root.parentNode.insertBefore(hzEl, root); // under the map's top bar
    if (exState.spot && spotPt(exState.spot)) scrollTo(0, Math.max(0, mapTop() + spotPt(exState.spot).y - innerHeight * 0.55));
    else focusNode(cfg.focus != null ? cfg.focus : cfg.current, false);
    kick();

    return {
      walkTo,
      zoomInto,
      scrollToWorld,
      focusNode,
      // something added to the map later (a fallen fruit) gets the curved-world effect too
      track(el) {
        items.push({ el, x: +el.dataset.x, y: +el.dataset.y });
        kick();
      },
      untrack(el) {
        items = items.filter((it) => it.el !== el);
      },
      destroy() {
        alive = false;
        removeEventListener('scroll', onScroll);
        removeEventListener('resize', onResize);
        if (io) io.disconnect();
        if (raf) cancelAnimationFrame(raf);
        railEl.remove();
        hzEl.remove();
      },
    };
  }

  window.LHQ_MAP = { mount, layout };
})();
