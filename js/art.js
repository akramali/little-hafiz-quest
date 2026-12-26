/*
 * Little Hafiz Quest: art library (v2 adventure)
 * ==============================================
 * Every custom picture of the adventure: the little explorer and everything it can wear, gifts,
 * stickers, map props, world colors, ambient decorations and the start-screen scene.
 * Pictures are inline SVG markup built from JavaScript strings: no image files, no fonts, no network,
 * no scripts or event handlers inside the SVG. Animation lives in css/art.css (transform/opacity only).
 *
 * How it is organized
 *   1. Helpers: colors (mix, dk = shadow tone, lt = highlight tone) and shape builders (P, F, E, C, ...).
 *      Shapes are flat colors with one shadow tone and one highlight, outlined in ink (#2b2340).
 *   2. defs(): the shared gradients, inserted once into the page. All ids start with "lhq-".
 *   3. The explorer, drawn in a fixed 200×300 box: feet rest on y≈290 around x=92, the pet stands at
 *      x≈164. BODY parts (head, torso, arms, legs) are constants; hair styles and the hijab come next.
 *   4. ART[itemId]: how each wearable item draws itself on the explorer and as an icon.
 *   5. Icons, silhouettes, stickers, gifts and small game pieces (hearts, flags, frog, stones).
 *   6. Worlds, map props, ambient layers and the splash scene.
 *   7. The public API: window.LHQ_ART.
 *
 * How to add an item
 *   1. Add [id, slot, name, tier, sūrah] to CATALOG.
 *   2. Add ART[id] (see "Items" below): `ex(view, look)` draws it on the explorer in explorer
 *      coordinates; tops, shoes and pets use the small helper objects instead. `ic()` (optional) draws
 *      the icon and `box` = [x0, y0, x1, y1] is the icon's bounding box in those coordinates.
 *   3. Look at it in tools/art-gallery.html on every hair style, front and back, and as an icon.
 */
(function () {
  'use strict';

  /* =================================================================================================
   * 1. Helpers
   * ================================================================================================= */
  const INK = '#2b2340';
  const SW = 3; // outline width at 1x
  let UID = 0;
  const uid = (p) => 'lhq-' + p + '-' + ++UID;
  const n = (v) => Math.round(v * 10) / 10;

  function rgb(h) {
    h = h.slice(1);
    return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
  }
  function mix(a, b, t) {
    const x = rgb(a),
      y = rgb(b);
    return (
      '#' +
      x
        .map((v, i) => {
          const c = Math.max(0, Math.min(255, Math.round(v + (y[i] - v) * t)));
          return (c < 16 ? '0' : '') + c.toString(16);
        })
        .join('')
    );
  }
  const dk = (c, t) => mix(c, '#3a2463', t == null ? 0.26 : t); // shadow tone (a little purple, never gray)
  const lt = (c, t) => mix(c, '#ffffff', t == null ? 0.5 : t); // highlight tone

  // Shapes. P = outlined (stroke comes from the surrounding OUT group), F = fill only, L = line.
  const op = (o) => (o != null && o < 1 ? ' opacity="' + o + '"' : '');
  const P = (d, f, x) => '<path d="' + d + '" fill="' + f + '"' + (x || '') + '/>';
  const F = (d, f, o) => '<path d="' + d + '" fill="' + f + '" stroke="none"' + op(o) + '/>';
  const L = (d, c, w, x) => '<path d="' + d + '" fill="none" stroke="' + (c || INK) + '" stroke-width="' + (w || SW) + '"' + (x || '') + '/>';
  const E = (cx, cy, rx, ry, f, x) => '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + f + '"' + (x || '') + '/>';
  const EF = (cx, cy, rx, ry, f, o) => E(cx, cy, rx, ry, f, ' stroke="none"' + op(o));
  const C = (cx, cy, r, f, x) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + f + '"' + (x || '') + '/>';
  const CF = (cx, cy, r, f, o) => C(cx, cy, r, f, ' stroke="none"' + op(o));
  const G = (inner, x) => '<g' + (x || '') + '>' + inner + '</g>';
  const cls = (c) => ' class="' + c + '"';
  const OUT = (inner, w) =>
    '<g stroke="' + INK + '" stroke-width="' + n(w || SW) + '" stroke-linejoin="round" stroke-linecap="round">' + inner + '</g>';
  const tf = (x, y, s, r) => ' transform="translate(' + n(x) + ' ' + n(y) + ')' + (r ? ' rotate(' + r + ')' : '') + (s != null && s !== 1 ? ' scale(' + s + ')' : '') + '"';
  const sw = (w) => ' stroke-width="' + w + '"';
  // base color + shadow shape + highlight shape + outline on top (crisp outline over the shading)
  const S = (d, c, sh, hl, x) => F(d, c) + (sh ? F(sh, dk(c)) : '') + (hl ? F(hl, lt(c, 0.55), 0.85) : '') + P(d, 'none', x);
  // a "double line": thick ink line with a colored line inside (straps, frames, stems)
  const DL = (d, c, w) => L(d, INK, (w || 4) + 3.4) + L(d, c, w || 4);

  // The part of ellipse (cx,cy,rx,ry) not covered by a copy moved by (-dx,-dy): a soft shadow crescent.
  function crescent(cx, cy, rx, ry, dx, dy) {
    const sx = dx / rx,
      sy = dy / ry,
      l = Math.hypot(sx, sy),
      h = Math.sqrt(Math.max(0, 1 - (l * l) / 4)),
      mx = -sx / 2,
      my = -sy / 2,
      px = -sy / l,
      py = sx / l;
    const a = n(cx + (mx + h * px) * rx) + ' ' + n(cy + (my + h * py) * ry),
      b = n(cx + (mx - h * px) * rx) + ' ' + n(cy + (my - h * py) * ry);
    return 'M' + a + 'A' + rx + ' ' + ry + ' 0 1 0 ' + b + 'A' + rx + ' ' + ry + ' 0 0 1 ' + a + 'Z';
  }
  // A shaded ball / egg.
  function ball(cx, cy, rx, ry, c, o) {
    o = o || {};
    return (
      EF(cx, cy, rx, ry, c) +
      (o.sh === false ? '' : F(crescent(cx, cy, rx, ry, rx * (o.dx || 0.22), ry * (o.dy || 0.28)), o.shc || dk(c))) +
      (o.hl === false ? '' : E(n(cx - rx * 0.4), n(cy - ry * 0.42), n(rx * 0.26), n(ry * 0.16), '#fff', ' stroke="none" opacity="' + (o.hlo || 0.6) + '" transform="rotate(-35 ' + n(cx - rx * 0.4) + ' ' + n(cy - ry * 0.42) + ')"')) +
      E(cx, cy, rx, ry, 'none', o.x)
    );
  }
  // Capsule from (x1,y1) to (x2,y2) with end radii r1, r2 (arms, legs, sticks).
  function limb(x1, y1, x2, y2, r1, r2) {
    const a = Math.atan2(y2 - y1, x2 - x1),
      nx = -Math.sin(a),
      ny = Math.cos(a),
      p = (x, y) => n(x) + ' ' + n(y);
    return (
      'M' + p(x1 + nx * r1, y1 + ny * r1) + 'L' + p(x2 + nx * r2, y2 + ny * r2) + 'A' + r2 + ' ' + r2 + ' 0 0 0 ' + p(x2 - nx * r2, y2 - ny * r2) +
      'L' + p(x1 - nx * r1, y1 - ny * r1) + 'A' + r1 + ' ' + r1 + ' 0 0 0 ' + p(x1 + nx * r1, y1 + ny * r1) + 'Z'
    );
  }
  function star5(cx, cy, R, r, rot) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = (((rot || 0) - 90 + i * 36) * Math.PI) / 180,
        q = i % 2 ? r || R * 0.48 : R;
      d += (i ? 'L' : 'M') + n(cx + q * Math.cos(a)) + ' ' + n(cy + q * Math.sin(a));
    }
    return d + 'Z';
  }
  // 4-point twinkle star
  function star4(cx, cy, r) {
    const k = r * 0.22,
      q = (x, y) => n(x) + ' ' + n(y);
    return (
      'M' + q(cx, cy - r) + 'Q' + q(cx + k, cy - k) + ' ' + q(cx + r, cy) + 'Q' + q(cx + k, cy + k) + ' ' + q(cx, cy + r) +
      'Q' + q(cx - k, cy + k) + ' ' + q(cx - r, cy) + 'Q' + q(cx - k, cy - k) + ' ' + q(cx, cy - r) + 'Z'
    );
  }
  // Bumpy outline through points (clockwise on screen = bumps outward). k = bump height factor.
  function bumps(pts, close, k) {
    let d = 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]);
    const m = pts.length + (close ? 1 : 0);
    for (let i = 1; i < m; i++) {
      const a = pts[i - 1],
        b = pts[i % pts.length],
        r = n(Math.hypot(b[0] - a[0], b[1] - a[1]) * (k || 0.62));
      d += 'A' + r + ' ' + r + ' 0 0 1 ' + n(b[0]) + ' ' + n(b[1]);
    }
    return d + (close ? 'Z' : '');
  }
  function ellPts(cx, cy, rx, ry, a0, a1, cnt) {
    const out = [];
    for (let i = 0; i <= cnt; i++) {
      const a = ((a0 + ((a1 - a0) * i) / cnt) * Math.PI) / 180;
      out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return out;
  }
  // Cloud: flat-ish bottom at y=by, width w, height h, nb bumps on top.
  // (v2.17.9) a snowflake: six arms, each with a little V
  function flakeD(x, y, r) {
    let d = '';
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3,
        c = Math.cos(a),
        s = Math.sin(a),
        p = (t, o) => n(x + c * r * t - s * o) + ' ' + n(y + s * r * t + c * o);
      d += 'M' + x + ' ' + y + 'L' + p(1, 0) + 'M' + p(0.55, -r * 0.28) + 'L' + p(0.72, 0) + 'L' + p(0.55, r * 0.28);
    }
    return d;
  }
  function cloudD(cx, by, w, h, nb) {
    const pts = ellPts(cx, by, w / 2, h, 180, 360, nb || 5);
    return bumps(pts, false, 0.6) + 'Q' + n(cx + w / 2 + 4) + ' ' + n(by + 7) + ' ' + n(cx) + ' ' + n(by + 7) + 'Q' + n(cx - w / 2 - 4) + ' ' + n(by + 7) + ' ' + n(cx - w / 2) + ' ' + n(by) + 'Z';
  }
  // Rounded rectangle path
  function rr(x, y, w, h, r) {
    return 'M' + (x + r) + ' ' + y + 'L' + (x + w - r) + ' ' + y + 'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + r) + 'L' + (x + w) + ' ' + (y + h - r) +
      'Q' + (x + w) + ' ' + (y + h) + ' ' + (x + w - r) + ' ' + (y + h) + 'L' + (x + r) + ' ' + (y + h) + 'Q' + x + ' ' + (y + h) + ' ' + x + ' ' + (y + h - r) +
      'L' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Z';
  }
  // Sun rays: cnt triangles between radius r1 and r2
  function raysD(cx, cy, r1, r2, cnt, wdeg, rot) {
    let d = '';
    for (let i = 0; i < cnt; i++) {
      const a = (((rot || 0) + (i * 360) / cnt) * Math.PI) / 180,
        w = ((wdeg || 9) * Math.PI) / 180;
      d += 'M' + n(cx + r1 * Math.cos(a - w)) + ' ' + n(cy + r1 * Math.sin(a - w)) + 'L' + n(cx + r2 * Math.cos(a)) + ' ' + n(cy + r2 * Math.sin(a)) +
        'L' + n(cx + r1 * Math.cos(a + w)) + ' ' + n(cy + r1 * Math.sin(a + w)) + 'Z';
    }
    return d;
  }
  // Little cute face (eyes + smile + cheeks) used by animals, sun, frog, ...
  function cuteEyes(x1, y1, x2, y2, r, blink) {
    const e = (x, y) => EF(x, y, r, n(r * 1.22), INK) + CF(n(x + r * 0.36), n(y - r * 0.45), n(r * 0.4), '#fff') + CF(n(x - r * 0.3), n(y + r * 0.42), n(r * 0.18), '#fff');
    return G(e(x1, y1) + e(x2, y2), blink ? cls('lhq-blink') : '');
  }
  // a buddy's eyes shut (‿), drawn hidden: shown in place of its open eyes while it sleeps at My Tree (v2.10.4: a
  // squashed eye read as a dot, still open, at that size); [[x, y], …] eye centres, r the eye's radius
  const shut = (pts, r, c) => G(pts.map(([x, y]) => L('M' + n(x - r * 1.15) + ' ' + n(y - r * 0.1) + 'Q' + x + ' ' + n(y + r * 1.1) + ' ' + n(x + r * 1.15) + ' ' + n(y - r * 0.1), c || INK, n(Math.max(1.5, r * 0.62)), ' stroke-linecap="round"')).join(''), cls('lhq-shut') + ' display="none"');
  const smile = (x, y, w, sw0) => L('M' + n(x - w) + ' ' + y + 'Q' + x + ' ' + n(y + w * 0.9) + ' ' + n(x + w) + ' ' + y, INK, sw0 || 2.4);
  const cheeks = (x1, y1, x2, y2, rx, c) => EF(x1, y1, rx, n(rx * 0.6), c || '#ff8fa3', 0.5) + EF(x2, y2, rx, n(rx * 0.6), c || '#ff8fa3', 0.5);
  // tiny flower (daisy)
  function daisy(cx, cy, r, petal, mid) {
    let s = '';
    for (let i = 0; i < 6; i++) {
      const a = (i * 60 * Math.PI) / 180;
      s += E(n(cx + r * 0.62 * Math.cos(a)), n(cy + r * 0.62 * Math.sin(a)), n(r * 0.42), n(r * 0.3), petal, ' transform="rotate(' + i * 60 + ' ' + n(cx + r * 0.62 * Math.cos(a)) + ' ' + n(cy + r * 0.62 * Math.sin(a)) + ')" stroke-width="2"');
    }
    return s + C(cx, cy, n(r * 0.36), mid || '#ffd23f', sw(2));
  }
  // Recolor markup to one flat color (silhouettes, die-cut sticker borders, masks).
  // (v2.13.6) the unseen squares that set a moving part's turning point (mv): never part of an outline or a sticker
  const PIVOT = /<rect x="[^"]*" y="[^"]*" width="[^"]*" height="[^"]*" fill="none" stroke="none"\/>/g;
  function flat(m, col, w) {
    m = m.replace(PIVOT, '');
    m = m.replace(/ (fill|stroke)="(?!none")[^"]*"/g, ' $1="' + col + '"').replace(/ (?:stroke-|fill-)?opacity="[^"]*"/g, '').replace(/ class="[^"]*"/g, '');
    if (w) m = m.replace(/ stroke-width="[^"]*"/g, ' stroke-width="' + w + '"').replace(/ stroke="none"/g, ' stroke="' + col + '"');
    return m;
  }
  // tier effects
  const tw = (x, y, r, delay, c) => '<path class="lhq-tw" d="' + star4(x, y, r) + '" fill="' + (c || '#fff') + '" stroke="#f2b12a" stroke-width="1.2" style="animation-delay:' + delay + 's"/>';
  /* (v2.12.20) a part that moves on its own: only worn on the explorer or as a buddy at My Tree (css/art.css,
     "v2.12.20"); everywhere else (gift tiles, stickers, pictures) it stays as drawn. mv(m, k, x, y, R, a): m in a
     group of class pr-mv-k; with x, y: an unseen square of half-side R centred there makes the group's box, so the
     CSS origin (50% 50%) is that point (R must reach past the part). a: more attributes (HID: hidden until it moves,
     OCC: an "every so often" move that tapping the buddy sets off at once). */
  const mv = (m, k, x, y, R, a) => '<g class="pr-mv-' + k + '"' + (a || '') + '>' + (x == null ? '' : '<rect x="' + n(x - R) + '" y="' + n(y - R) + '" width="' + n(2 * R) + '" height="' + n(2 * R) + '" fill="none" stroke="none"/>') + m + '</g>';
  const star8oct = (cx, cy, r) => 'M' + [...Array(8).keys()].map((i) => { const a = ((i * 45 + 22.5) * Math.PI) / 180; return n(cx + r * Math.cos(a)) + ' ' + n(cy + r * Math.sin(a)); }).join('L') + 'Z';
  const HID = ' opacity="0"',
    OCC = ' data-o="1"';
  const glint = (x, y, r, delay) => '<path class="lhq-glint" d="' + star4(x, y, r) + '" fill="#fff" stroke="#9fd8ff" stroke-width="1.2" style="animation-delay:' + (delay || 0) + 's"/>';
  const aura = (x, y, rx, ry) => '<ellipse class="lhq-aura" cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="url(#lhq-g-aura)" stroke="none"/>';

  /* =================================================================================================
   * 2. Shared defs (inserted once by the game)
   * ================================================================================================= */
  function radial(id, stops) {
    return '<radialGradient id="' + id + '">' + stops.map((s) => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '" stop-opacity="' + s[2] + '"/>').join('') + '</radialGradient>';
  }
  function linear(id, stops, x2, y2) {
    return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (x2 == null ? 0 : x2) + '" y2="' + (y2 == null ? 1 : y2) + '">' + stops.map((s) => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>').join('') + '</linearGradient>';
  }
  function defs() {
    return (
      '<svg width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true" focusable="false"><defs>' +
      radial('lhq-g-aura', [[0, '#fff3a8', 0.95], [0.45, '#ffd84d', 0.5], [1, '#ffc83d', 0]]) +
      radial('lhq-g-glow', [[0, '#ffffff', 0.95], [0.4, '#fff6c8', 0.55], [1, '#fff6c8', 0]]) +
      radial('lhq-g-fly', [[0, '#fbffb0', 1], [0.35, '#e8ff7a', 0.6], [1, '#c8ff5a', 0]]) +
      radial('lhq-g-sun', [[0, '#fffbe0', 1], [0.35, '#fff1a8', 0.8], [1, '#ffd36b', 0]]) +
      radial('lhq-g-moon', [[0, '#ffffff', 0.9], [0.3, '#e6e8ff', 0.45], [1, '#c9c2ff', 0]]) +
      radial('lhq-g-crys', [[0, '#e9fdff', 0.9], [0.5, '#7ff0ff', 0.4], [1, '#7ff0ff', 0]]) +
      radial('lhq-g-mush', [[0, '#e8fffb', 0.85], [0.5, '#7dffe0', 0.35], [1, '#7dffe0', 0]]) +
      linear('lhq-g-dawn', [[0, '#ffb347'], [0.5, '#ff7aa8'], [1, '#9b6cff']]) +
      linear('lhq-foil-gold', [[0, '#fff3b0'], [0.3, '#ffc83d'], [0.55, '#fff7d6'], [0.8, '#e0a21f'], [1, '#ffd96b']], 1, 1) + // (v2.11.0: foil stickers' edges)
      linear('lhq-foil-holo', [[0, '#ff9ad5'], [0.25, '#ffe27a'], [0.5, '#8ff0c8'], [0.75, '#8fc8ff'], [1, '#c79bff']], 1, 1) +
      linear('lhq-g-ray', [[0, '#ffe680', 0.95], [1, '#fff2b0', 0]]) +
      linear('lhq-g-rain', [[0, '#ffffff', 0.9], [1, '#ffffff', 0]]) +
      linear('lhq-g-sky', [[0, '#7fc8ff'], [0.42, '#bfe6ff'], [0.72, '#ffe2c4'], [1, '#ffd0a8']]) +
      linear('lhq-g-skyn', [[0, '#0d0f33'], [0.5, '#1f2160'], [0.85, '#3a2f74'], [1, '#4b3a80']]) +
      linear('lhq-g-lake', [[0, '#7fe3f0'], [1, '#2fb6d0']]) +
      linear('lhq-g-snow', [[0, '#ffffff'], [1, '#d4e6f7']]) +
      linear('lhq-g-haze', [[0, '#ffffff', 0], [1, '#ffffff', 0.55]]) +
      '</defs></svg>'
    );
  }

  /* =================================================================================================
   * 3. The explorer
   * ================================================================================================= */
  const SKIN = ['#ffe1c8', '#f6c49c', '#d99c72', '#a86d48', '#6f452e'];
  const HAIRC = ['#3a2f45', '#5a3726', '#87552f', '#b04a2c'];
  const HIJABC = ['#ff8db6', '#b49cff', '#35c3b0', '#5fb2ff', '#ff9c6e', '#ffcf4d'];
  // Hair styles for each kid; the first one of each list is that kid's default. LOOKS.hair = every style.
  // 'bald' is for everyone (some children have no hair, and should find themselves here too)
  const HAIR_FOR = { boy: ['short', 'curly', 'spiky', 'buzz', 'sidepart', 'wavy', 'bald'], girl: ['ponytail', 'hijab', 'long', 'pigtails', 'bun', 'braid', 'puffs', 'ringlets', 'puff', 'bald'] }; // (v2.17.0: the curly ones; new styles go at the end of LOOKS.hair, which sync counts by place)
  const LOOKS = { skin: SKIN.slice(), hair: HAIR_FOR.boy.concat(HAIR_FOR.girl.filter((h) => HAIR_FOR.boy.indexOf(h) < 0)), hairFor: HAIR_FOR, hairColor: HAIRC.slice(), hijabColor: HIJABC.slice(), kid: ['boy', 'girl'] };
  // boy or girl: chosen by the grown-up; until then any girl's hair style (ponytail, hijab, ...) means girl
  const isGirl = (look) => !!look && (look.kid === 'girl' || (look.kid !== 'boy' && HAIR_FOR.girl.indexOf(look.hair) >= 0 && HAIR_FOR.boy.indexOf(look.hair) < 0));

  // Body geometry (front view; the character's right side is on the viewer's left).
  const MIR = ' transform="matrix(-1 0 0 1 184 0)"'; // mirror around x = 92
  const TORSO = 'M66 162C66 155 72 152 80 152L104 152C112 152 118 155 118 162L124 222C124 228 120 231 114 231L70 231C64 231 60 228 60 222Z';
  const TORSO_SH = 'M104 152C112 152 118 155 118 162L124 222C124 228 120 231 114 231L70 231C65 231 61 229 60.6 225C84 226 104 222 111 212C114 196 112 168 104 152Z';
  const TORSO_HL = 'M70 166C70 160 73 157 77 157C75 170 73 186 71 196C69 186 69 174 70 166Z';
  const SLEEVE = limb(66, 163, 49, 200, 11.5, 9.6);
  const SLEEVE_SH = limb(71, 168, 55.5, 201, 4.6, 3.6);
  const CUFF = limb(51.6, 194, 48.6, 201, 10.8, 10.3);
  const LEG = limb(81, 220, 80, 270, 11.5, 10.8);
  const LEG_SH = limb(86, 224, 86, 268, 4.6, 4.2);
  const HAND = [47, 211, 8.6];
  const STICK_TILT = ' transform="rotate(-7 46 211)"'; // staffs lean out a little so the tops clear the head
  const SHIELD_AT = [141, 200];
  const PET_AT = [164, 291];

  /* ---------- head, face, hair ---------- */
  function ears(sk) {
    const ear = (x, s) => E(x, 118, 7.5, 9.5, sk) + EF(x + s * 1.6, 119, 3.4, 5, dk(sk, 0.2));
    return ear(46, 1) + ear(138, -1);
  }
  function faceShape(sk, hij) {
    return hij
      ? EF(92, 116, 40, 38.5, sk) + F(crescent(92, 116, 40, 38.5, 7, 8), dk(sk, 0.1)) + E(92, 116, 40, 38.5, 'none')
      : EF(92, 112, 47, 43, sk) + F(crescent(92, 112, 47, 43, 8, 9), dk(sk, 0.1)) + E(92, 112, 47, 43, 'none');
  }
  // A girl's face: little eyelashes at the outer corner of each eye (they blink with the eyes) and rosier,
  // rounder cheeks with a tiny shine, so boy and girl look different even with the same hair.
  function lashes(y, r) {
    const one = (x, s) => L('M' + n(x + s * r * 0.86) + ' ' + n(y - r * 0.7) + 'L' + n(x + s * r * 1.5) + ' ' + n(y - r * 1.1) + 'M' + n(x + s * r * 0.42) + ' ' + n(y - r * 1.12) + 'L' + n(x + s * r * 0.8) + ' ' + n(y - r * 1.68), INK, 2.5);
    return one(75, -1) + one(109, 1);
  }
  const rosy = (y, rx, dark) =>
    EF(63, y, rx, n(rx * 0.68), dark ? '#e0607a' : '#ff7f9a', 0.62) + EF(121, y, rx, n(rx * 0.68), dark ? '#e0607a' : '#ff7f9a', 0.62) + CF(n(60 - rx * 0.1), n(y - rx * 0.22), 1.7, '#fff', 0.75) + CF(n(118 - rx * 0.1), n(y - rx * 0.22), 1.7, '#fff', 0.75);
  function face(sk, mood, girl) {
    const dark = sk === SKIN[3] || sk === SKIN[4];
    if (mood === 'sleep')
      // (v2.14.9) asleep: eyes shut (two soft arcs, lashes for a girl), calm brows, a little round mouth
      return (
        L('M68 105.5Q75 103.5 82 105.5', INK, 2.2) + L('M102 105.5Q109 103.5 116 105.5', INK, 2.2) +
        L('M68.5 117Q75 122.5 81.5 117M102.5 117Q109 122.5 115.5 117', INK, 2.8) + (girl ? L('M68.5 117L65 119M115.5 117L119 119', INK, 2.2) : '') +
        (girl ? rosy(131, 8.4, dark) : cheeks(63, 131, 121, 131, 7.6, dark ? '#e0607a' : '#ff8fa3')) +
        E(92, 134, 3.6, 3, '#c0506a', sw(1.8))
      );
    if (mood === 'sad')
      // worried brows, a wobbly frown, a little sweat drop and a smudge on the cheek
      return (
        L('M68 106Q75 104.5 81 100.5', INK, 2.4) + L('M103 100.5Q109 104.5 116 106', INK, 2.4) +
        G(cuteEyes(75, 119, 109, 119, 5.8).replace(/^<g>|<\/g>$/g, '') + (girl ? lashes(119, 5.8) : ''), cls('ex-eyes')) +
        (girl ? rosy(132, 7.4, dark) : cheeks(63, 132, 121, 132, 6.6, dark ? '#c9566e' : '#f4a0b0')) +
        L('M85.5 136Q92 130.5 98.5 136', INK, 2.6) +
        P('M149 96Q145 103 145.5 106Q146.5 110 150 110Q153.5 110 154 106Q154 103 149 96Z', '#9fd8ff', sw(1.8)) + P('M156 116Q154 120 154.3 121.6Q154.8 124 157 124Q159.2 124 159.6 121.6Q159.8 120 156 116Z', '#9fd8ff', sw(1.6)) +
        EF(65, 124, 6, 3.4, '#7a5a3a', 0.28)
      );
    return (
      L('M68 104.5Q75 101 82 104.5', INK, 2.4) + L('M102 104.5Q109 101 116 104.5', INK, 2.4) +
      G(cuteEyes(75, 118, 109, 118, 6.4).replace(/^<g>|<\/g>$/g, '') + (girl ? lashes(118, 6.4) : ''), cls('ex-eyes')) +
      (girl ? rosy(131, 8.4, dark) : cheeks(63, 131, 121, 131, 7.6, dark ? '#e0607a' : '#ff8fa3')) +
      L('M85 132Q92 139.5 99 132', INK, 2.8)
    );
  }
  // scruffy bits for a sad explorer: hair sticking up (not with a hijab) and dusty smudges on the clothes
  function scruffy(look, back) {
    const hc = HAIRC[look.hairColor];
    const hairBits = look.hair === 'hijab' ? '' : DL('M84 64Q78 54 84 46', hc, 2.6) + DL('M98 62Q104 52 112 52', hc, 2.6) + DL('M70 70Q62 64 60 56', hc, 2.4);
    const dust = EF(back ? 104 : 80, 204, 7, 4.2, '#7a5a3a', 0.32) + EF(back ? 74 : 106, 221, 5.4, 3.2, '#7a5a3a', 0.3) + EF(back ? 84 : 98, 252, 5, 3, '#7a5a3a', 0.3);
    return { hair: hairBits, dust };
  }
  // a sticker stuck on the shirt (front view), drawn from the sticker art with its white die-cut edge
  // a sticker on the shirt (the explorer's right, our left); medal: a star badge on the other side (v2.11.0)
  function badge(id, medal) {
    const f = STKBY[id];
    if (!f) return '';
    const art = stillArt(OUT(f())),
      foil = foilOf(id);
    return '<svg x="' + (medal ? 95 : 64) + '" y="' + (medal ? 162 : 163) + '" width="27" height="27" viewBox="0 0 100 100" overflow="visible"><g transform="rotate(' + (medal ? 8 : -10) + ' 50 50)">' + flat(art, foil ? FOIL_EDGE[foil] : '#ffffff', foil ? 16 : 14) + art + '</g></svg>';
  }
  const HAIR = {
    short: 'M47 120C40 104 41 84 55 74C70 62 114 60 129 74C143 84 144 104 137 120C134 108 130 98 124 92Q114 102 104 94Q94 103 82 94Q70 102 62 92C54 98 50 108 47 120Z',
    shortSh: 'M129 74C143 84 144 104 137 120C134 108 130 98 124 92C129 88 131 81 129 74Z',
    pony: 'M47 122C40 104 41 84 55 74C70 62 114 60 129 74C143 84 144 104 137 122C135 108 131 98 125 90C110 102 88 103 70 94C62 98 54 106 47 122Z',
    ponyTail: 'M122 78C146 62 170 86 164 118C161 134 153 146 143 152C148 134 147 116 134 100Z',
    back: 'M43 114C40 84 62 62 92 62C122 62 144 84 141 114C140 130 134 144 122 150Q113 144 104 151Q96 145 88 151Q80 145 72 150Q60 146 50 134C46 128 44 122 43 114Z',
    backSh: 'M120 70C136 80 143 96 141 114C140 130 134 144 122 150Q118 148 114 147C126 132 132 100 120 70Z',
    backPony: 'M43 114C40 84 62 62 92 62C122 62 144 84 141 114C140 132 134 144 124 150Q92 158 60 150C50 144 44 132 43 114Z',
    // (v2.17.0) the drape 85% as wide below the chin, a little shorter (it spread far past the shoulders)
    hijabF: 'M39 112C39 78 62 58 92 58C122 58 145 78 145 112C145 130 132.8 141.9 127.7 149.4Q141.3 160.7 139.6 175.7Q124.3 188.9 92 188.9Q59.7 188.9 44.4 175.7Q42.7 160.7 56.3 149.4C51.2 141.9 39 130 39 112Z',
    hijabB: 'M39 112C39 78 62 58 92 58C122 58 145 78 145 112C145 136 132.8 147.5 129.4 153.2Q143 166.3 137.9 190.8Q115.8 202 92 202Q68.2 202 46.1 190.8Q41 166.3 54.6 153.2C51.2 147.5 39 136 39 112Z',
    // boys
    spiky: 'M47 120C41 106 41 92 47 82L41 70L57 71L58 55L72 63L80 46L91 60L104 46L110 62L125 55L125 71L141 70L137 82C143 92 143 106 137 120C134 108 130 98 124 92L117 101L110 92L101 102L93 92L84 102L76 92L68 100L62 92C54 98 50 108 47 120Z',
    spikySh: 'M137 82C143 92 143 106 137 120C134 108 130 98 124 92C130 89 134 86 137 82Z',
    spikyB: 'M43 114C40 98 42 86 47 78L41 65L57 65L58 50L73 57L82 42L92 55L102 42L111 57L126 50L127 65L143 65L137 78C142 88 143 100 141 114C140 130 134 144 122 150Q113 144 104 151Q96 145 88 151Q80 145 72 150Q60 146 50 134C46 128 44 122 43 114Z',
    buzz: 'M48 110C46 84 66 64 92 64C118 64 138 84 136 110C133 98 128 90 122 86Q92 78 62 86C56 90 51 98 48 110Z',
    buzzSh: 'M116 67C130 74 137 90 136 110C133 98 128 90 122 86C123 80 121 73 116 67Z',
    buzzB: 'M45 114C43 86 64 64 92 64C120 64 141 86 139 114C138 130 133 141 126 147Q92 154 58 147C51 141 46 130 45 114Z',
    side: 'M47 120C40 104 41 84 55 74C66 64 76 60 86 60C100 54 122 58 131 72C144 84 144 104 137 120C135 106 131 97 124 91C106 100 84 96 72 79C67 90 57 98 47 120Z',
    sideB: 'M43 114C40 84 62 62 92 62C122 62 144 84 141 114C140 128 136 140 128 147Q92 155 56 147C48 140 44 128 43 114Z',
    wavy: 'M47 120C40 106 40 90 49 80C50 66 62 58 76 60C82 50 100 48 110 56C124 54 136 64 136 78C143 88 144 104 137 120C135 108 132 100 126 94C126 102 116 106 110 98C106 106 94 106 90 96C84 104 72 104 68 94C62 100 56 98 56 92C51 100 49 110 47 120Z',
    wavySh: 'M136 78C143 88 144 104 137 120C135 108 132 100 126 94C132 90 136 85 136 78Z',
    wavyB: 'M43 114C40 84 62 62 92 62C122 62 144 84 141 114C141 124 139 132 135 138C134 146 126 146 122 150C116 156 108 148 102 153C96 158 88 150 82 153C76 156 68 148 62 150C54 150 52 142 48 136C45 130 43 122 43 114Z',
    // girls
    longBehind: 'M40 112C40 80 62 60 92 60C122 60 144 80 144 112C144 134 146 154 150 170Q152 180 140 180Q128 182 120 176C117 168 116 160 116 150L68 150C68 160 67 168 64 176Q56 182 44 180Q32 180 34 170C38 154 40 134 40 112Z',
    long: 'M92 61C122 61 142 76 144 100C147 118 146 136 142 152Q136 158 130 152C133 136 134 116 128 92Q92 100 56 92C50 116 51 136 54 152Q48 158 42 152C38 136 37 118 40 100C42 76 62 61 92 61Z',
    longSh: 'M128 68C138 76 143 87 144 100C147 118 146 136 142 152Q136 158 130 152C133 136 134 116 128 92C132 84 132 75 128 68Z',
    longB: 'M40 112C40 80 62 60 92 60C122 60 144 80 144 112C144 134 146 156 150 172Q150 184 136 184Q92 190 48 184Q34 184 34 172C38 156 40 134 40 112Z',
    longBSh: 'M122 66C138 76 145 92 144 112C144 134 146 156 150 172Q150 184 136 184Q128 185 120 186C132 170 136 150 136 128C136 104 132 82 122 66Z',
    parted: 'M47 118C40 102 42 84 55 74C70 62 114 60 129 74C142 84 144 102 137 118C134 104 128 94 118 89C108 85 98 81 92 75C86 81 76 85 66 89C56 94 50 104 47 118Z',
    pigtail: 'M53 98C34 94 22 110 23 130C24 144 30 153 38 158C36 142 40 126 52 114Z',
    pigtailSh: 'M29 114C24 124 23 138 27 148C30 153 34 156 38 158C36 146 37 132 41 122Z',
  };
  const curlyFront = (() => {
    const outer = ellPts(92, 106, 54, 47, 160, 380, 11);
    const fr = [[136, 116], [128, 100], [116, 96], [104, 101], [92, 96], [80, 101], [68, 96], [56, 100], [48, 116]];
    return bumps(outer.concat(fr), true, 0.6);
  })();
  const curlyBack = bumps(ellPts(92, 104, 57, 41, 0, 360, 16).slice(0, 16), true, 0.62);
  const curlyFull = bumps(ellPts(92, 106, 55, 48, 0, 360, 16).slice(0, 16), true, 0.62);
  const PONY_TIE = '#ff6fa3';
  const ellD = (cx, cy, rx, ry) => 'M' + (cx - rx) + ' ' + cy + 'A' + rx + ' ' + ry + ' 0 1 0 ' + (cx + rx) + ' ' + cy + 'A' + rx + ' ' + ry + ' 0 1 0 ' + (cx - rx) + ' ' + cy + 'Z';
  const hairShine = (d, hc, w, o) => L(d, lt(hc, 0.32), w || 4, ' opacity="' + (o || 0.7) + '"');
  // A braid: plaits through pts (top to bottom), drawn from the bottom up so each one overlaps the next.
  // end = true finishes it with a hair tie and a little tuft.
  function braid(pts, hc, end) {
    let s = '';
    const z = pts[pts.length - 1];
    if (end) s += S('M' + (z[0] - 5) + ' ' + (z[1] + 4) + 'Q' + (z[0] - 7) + ' ' + (z[1] + 17) + ' ' + z[0] + ' ' + (z[1] + 20) + 'Q' + (z[0] + 7) + ' ' + (z[1] + 17) + ' ' + (z[0] + 5) + ' ' + (z[1] + 4) + 'Z', hc) +
      L('M' + z[0] + ' ' + (z[1] + 8) + 'L' + z[0] + ' ' + (z[1] + 16), dk(hc, 0.35), 1.6) + E(z[0], z[1] + 2, 6.5, 4, PONY_TIE);
    for (let i = pts.length - (end ? 2 : 1); i >= 0; i--) {
      const [x, y] = pts[i],
        r = i % 2 ? 24 : -24;
      s += G(S(ellD(x, y, 9, 7), hc, crescent(x, y, 9, 7, 2.6, 2.6)) + L('M' + (x - 5) + ' ' + (y - 1) + 'Q' + x + ' ' + (y + 2) + ' ' + (x + 5) + ' ' + (y - 1), dk(hc, 0.35), 1.6), ' transform="rotate(' + r + ' ' + x + ' ' + y + ')"');
    }
    return s;
  }
  const ties = (pts) => pts.map((p) => ball(p[0], p[1], 6, 6, PONY_TIE, { hlo: 0.8 })).join('');

  // (v2.17.0) little curl marks, a round bumpy puff, a springy ringlet (curls stacked down through pts)
  const curlMarks = (pts, hc) => L(pts.map(([x, y]) => `M${x - 5} ${y + 1}Q${x - 4} ${y - 5} ${x + 1} ${y - 4}Q${x + 5} ${y - 2} ${x + 3} ${y + 2}`).join(''), dk(hc, 0.35), 2);
  const curlyPuff = (cx, cy, r, hc) => S(bumps(ellPts(cx, cy, r, r * 0.94, 0, 360, 10).slice(0, 10), true, 0.6), hc, crescent(cx, cy, r, r * 0.94, r * 0.24, r * 0.26)) + curlMarks([[cx - r * 0.35, cy - r * 0.2], [cx + r * 0.3, cy + r * 0.25]], hc) + hairShine(`M${n(cx - r * 0.7)} ${n(cy - r * 0.1)}Q${n(cx - r * 0.6)} ${n(cy - r * 0.6)} ${n(cx - r * 0.15)} ${n(cy - r * 0.75)}`, hc, 3.4, 0.6);
  const ringlet = (pts, hc) => pts.slice().reverse().map(([x, y], i) => G(S(ellD(x, y, 5.8, 7.6), hc, crescent(x, y, 5.8, 7.6, 1.8, 2)) + L(`M${x - 3.6} ${y - 2}Q${x + 1} ${y - 6} ${x + 3.4} ${y + 1}`, dk(hc, 0.35), 1.8), ` transform="rotate(${i % 2 ? 26 : -26} ${x} ${y})"`)).join('');
  /* Each hair style:
   *   behind(hc)    hair behind the face in the front view (a ponytail, long hair, a braid, a bun ...)
   *   front(hc, sk) hair over the forehead (drawn after the face)
   *   back(hc)      the back of the head, drawn over the bare head
   *   hat           [y shift, scale] for hats (they are drawn for the short-hair head)
   *   bun           a part that hides under a hat (crowns and tiaras leave it showing)
   * The hijab is drawn on its own (headFront / headBack). */
  const HAIRS = {
    // no hair: just a soft shine on the head
    bald: {
      hat: [3, 0.97],
      front: (hc, sk) => L('M60 92Q64 76 80 70', lt(sk, 0.55), 4.5, ' opacity=".7"') + L('M90 66Q96 65 101 66', lt(sk, 0.55), 3.2, ' opacity=".55"'),
      back: (hc, sk) => L('M58 86Q66 72 82 68', lt(sk, 0.55), 4.5, ' opacity=".7"'),
    },
    short: {
      hat: [0, 1],
      front: (hc) => S(HAIR.short, hc, HAIR.shortSh) + L('M57 82Q69 70 87 67', lt(hc, 0.32), 4.5, ' opacity=".75"') + P('M86 64Q87 52 100 53Q93 58 96 64Z', hc),
      back: (hc) => S(HAIR.back, hc, HAIR.backSh) + L('M96 86Q88 80 86 88Q86 96 95 94', dk(hc, 0.35), 2.4) + L('M58 82Q68 70 82 66', lt(hc, 0.32), 4, ' opacity=".7"'),
    },
    curly: {
      hat: [-6, 1.1],
      behind: (hc) => S(curlyBack, hc, null, null),
      front: (hc) =>
        S(curlyFront, hc, null, null) + L('M64 78Q70 72 76 78', dk(hc), 2.2) + L('M104 70Q110 66 114 72', dk(hc), 2.2) + L('M124 86Q130 84 132 90', dk(hc), 2.2) +
        L('M56 84Q62 74 72 70', lt(hc, 0.32), 4, ' opacity=".7"') + L('M84 66Q90 63 96 64', lt(hc, 0.32), 3.4, ' opacity=".6"'),
      back(hc) {
        const dh = dk(hc, 0.35);
        return S(curlyFull, hc) + L('M70 84Q78 78 84 86', dh, 2.2) + L('M100 96Q108 90 114 98', dh, 2.2) + L('M74 122Q82 116 88 124', dh, 2.2) + L('M106 130Q112 126 118 132', dh, 2.2) + L('M60 82Q68 70 80 66', lt(hc, 0.32), 4, ' opacity=".7"');
      },
    },
    // spikes all over the top, pointing up and out
    spiky: {
      hat: [-7, 1.1],
      front: (hc) => S(HAIR.spiky, hc, HAIR.spikySh) + F('M110 62L125 55L125 71Z', dk(hc)) + L('M91 60L93 74M72 63L76 76M110 62L108 74', dk(hc, 0.35), 2) + hairShine('M57 82Q63 74 72 70', hc, 4.5, 0.75),
      back: (hc) =>
        S(HAIR.spikyB, hc, HAIR.backSh) + F('M111 57L126 50L127 65Z', dk(hc)) + L('M92 55L92 70M73 57L76 72M111 57L108 72', dk(hc, 0.35), 2) + L('M70 100Q76 108 74 118M110 100Q106 110 110 120', dk(hc, 0.35), 2) +
        hairShine('M56 80Q64 70 74 66', hc),
    },
    // a buzz cut: very short all over, the skin shows through a little
    buzz: {
      hat: [3, 0.97],
      front(hc, sk) {
        const b = mix(hc, sk, 0.3);
        return S(HAIR.buzz, b, HAIR.buzzSh) + [[64, 76], [76, 72], [90, 70], [104, 71], [118, 75], [70, 82], [84, 78], [98, 77], [112, 80], [58, 90], [126, 88]].map((p) => CF(p[0], p[1], 1.3, dk(hc, 0.3), 0.7)).join('') +
          hairShine('M58 86Q66 74 80 69', b, 3.6, 0.6);
      },
      back(hc, sk) {
        const b = mix(hc, sk, 0.3);
        return S(HAIR.buzzB, b, 'M118 68C134 78 140 94 139 114C138 130 133 141 126 147Q120 148 116 149C128 132 132 98 118 68Z') +
          [[66, 82], [80, 76], [94, 74], [108, 76], [122, 84], [58, 100], [72, 94], [86, 90], [100, 90], [114, 94], [128, 102], [64, 116], [78, 110], [92, 108], [106, 110], [120, 118], [70, 132], [86, 128], [100, 128], [114, 134]]
            .map((p) => CF(p[0], p[1], 1.3, dk(hc, 0.3), 0.7)).join('') + hairShine('M58 86Q66 74 80 69', b, 3.6, 0.6);
      },
    },
    // neatly combed to one side from a side parting
    sidepart: {
      hat: [0, 1],
      front: (hc, sk) =>
        S(HAIR.side, hc, HAIR.shortSh) + L('M72 79Q69 72 67.5 67', dk(hc, 0.35), 4.6) + L('M72 79Q69 72 67.5 67', sk, 2) + L('M82 76Q102 90 124 87M90 69Q110 78 128 78', dk(hc), 1.8) +
        hairShine('M86 65Q106 61 122 69', hc, 4.5, 0.75) + hairShine('M54 86Q57 80 62 76', hc, 3.6, 0.7),
      back: (hc) =>
        S(HAIR.sideB, hc, 'M120 70C136 80 143 96 141 114C140 128 136 140 128 147Q120 149 114 150C126 132 132 100 120 70Z') + L('M110 64Q118 70 124 78', dk(hc, 0.35), 2.4) +
        L('M108 70Q86 76 66 92M118 84Q100 100 92 126M124 100Q112 120 110 140', dk(hc), 1.8) + hairShine('M58 82Q68 70 82 66', hc),
    },
    // soft waves on top and a wavy fringe
    wavy: {
      hat: [-4, 1.06],
      front: (hc) =>
        S(HAIR.wavy, hc, HAIR.wavySh) + L('M62 76Q70 68 80 72Q88 62 100 66Q110 60 120 68', dk(hc), 2) + L('M68 88Q74 80 84 84M96 84Q104 78 114 82', dk(hc), 1.8) + hairShine('M54 84Q58 72 70 66', hc, 4.2, 0.7) +
        hairShine('M86 58Q96 54 104 58', hc, 3.4, 0.6),
      back: (hc) =>
        S(HAIR.wavyB, hc, 'M120 70C136 80 143 96 141 114C141 124 139 132 135 138C134 146 126 146 122 150Q118 148 114 148C126 132 132 100 120 70Z') +
        L('M60 98Q70 90 80 96Q90 88 100 94Q110 86 122 92M58 120Q68 112 78 118Q88 110 98 116Q108 108 120 114', dk(hc, 0.35), 2) + hairShine('M58 82Q68 70 82 66', hc),
    },
    ponytail: {
      hat: [0, 1],
      behind: (hc) =>
        S(HAIR.ponyTail, hc, 'M150 84C164 96 166 116 160 130C156 140 150 147 143 152C148 134 147 116 140 104C146 98 150 92 150 84Z') + L('M140 92Q156 104 152 132', dk(hc), 2) +
        E(129, 82, 6.5, 8.5, PONY_TIE, ' transform="rotate(-42 129 82)"'),
      front: (hc) => S(HAIR.pony, hc, HAIR.shortSh) + L('M57 82Q69 70 87 67', lt(hc, 0.32), 4.5, ' opacity=".75"') + L('M74 90Q96 84 116 80', dk(hc), 2),
      back(hc) {
        const dh = dk(hc, 0.35);
        return S(HAIR.backPony, hc) + L('M58 96Q76 100 86 99', dh, 2) + L('M126 96Q108 100 98 99', dh, 2) + L('M92 66L92 92', dh, 2) +
          S('M84 100C70 122 76 152 92 182C108 154 114 122 100 100Z', hc, 'M100 100C114 122 108 154 92 182C100 150 100 124 96 102Z') + L('M88 112Q84 140 92 166', dh, 2) +
          E(92, 99, 10, 6.5, PONY_TIE) + L('M58 80Q68 70 82 66', lt(hc, 0.32), 4, ' opacity=".7"');
      },
    },
    // long straight hair with a fringe, falling past the shoulders
    long: {
      hat: [-2, 1.03],
      behind: (hc) => S(HAIR.longBehind, hc, 'M150 170Q152 180 140 180Q128 182 120 176C130 172 140 168 150 170Z') + L('M46 156Q44 166 46 176M138 156Q140 166 138 176M126 158Q126 168 128 176', dk(hc, 0.35), 2),
      front: (hc) => S(HAIR.long, hc, HAIR.longSh) + L('M70 93Q72 84 70 76M92 96Q93 86 92 74M112 94Q112 84 116 76', dk(hc), 1.8) + hairShine('M52 92Q56 74 74 66', hc, 4.5, 0.75) + hairShine('M44 112Q42 126 44 140', hc, 3.4, 0.6),
      back: (hc) =>
        S(HAIR.longB, hc, HAIR.longBSh) + L('M92 64Q90 120 92 186M70 70Q60 120 64 184M114 70Q124 120 120 184', dk(hc, 0.35), 2) + hairShine('M54 90Q60 72 76 64', hc) + hairShine('M46 120Q44 140 46 160', hc, 3.4, 0.6),
    },
    // two pigtails with bobbles, a middle parting
    pigtails: {
      hat: [0, 1],
      behind: (hc) => {
        const t = S(HAIR.pigtail, hc, HAIR.pigtailSh) + L('M42 112Q34 126 36 144', dk(hc, 0.35), 2);
        return t + G(t, MIR);
      },
      front: (hc) => S(HAIR.parted, hc, HAIR.shortSh) + L('M92 75L92 64M84 80Q70 84 60 94M100 80Q114 84 124 94', dk(hc, 0.35), 2) + hairShine('M57 84Q66 72 84 68', hc, 4.5, 0.75) + ties([[49, 104], [135, 104]]),
      back(hc) {
        const t = S(HAIR.pigtail, hc, HAIR.pigtailSh) + L('M42 112Q34 126 36 144', dk(hc, 0.35), 2);
        return t + G(t, MIR) + S(HAIR.backPony, hc, 'M120 70C136 80 143 96 141 114C140 132 134 144 124 150Q118 152 112 153C126 134 132 100 120 70Z') +
          L('M92 63L92 150M88 76Q66 84 54 102M96 76Q118 84 130 102M86 110Q66 108 52 106M98 110Q118 108 132 106', dk(hc, 0.35), 2) + hairShine('M58 82Q68 70 82 66', hc) + ties([[49, 104], [135, 104]]);
      },
    },
    // hair pulled up into a round bun on top
    bun: {
      hat: [0, 1],
      bun: {
        front: (hc) => S(ellD(92, 50, 17, 15), hc, crescent(92, 50, 17, 15, 4, 4)) + L('M80 48Q88 40 98 44Q104 50 96 56', dk(hc, 0.35), 2) + hairShine('M80 44Q84 38 90 37', hc, 3.4, 0.7),
        tie: () => S('M78 66Q92 58 106 66Q106 72 92 72Q78 72 78 66Z', PONY_TIE, null, 'M82 65Q92 60 102 64Q92 63 82 66Z'),
        back: (hc) =>
          S(ellD(92, 56, 19, 16), hc, crescent(92, 56, 19, 16, 4, 4)) + L('M78 54Q86 44 98 48Q106 54 98 62Q90 64 86 58', dk(hc, 0.35), 2) + hairShine('M80 50Q84 44 90 42', hc, 3.4, 0.7) +
          S('M76 72Q92 64 108 72Q108 78 92 78Q76 78 76 72Z', PONY_TIE, null, 'M80 71Q92 66 104 70Q92 69 80 72Z'),
      },
      front: (hc) => S(HAIR.pony, hc, HAIR.shortSh) + hairShine('M57 82Q69 70 87 67', hc, 4.5, 0.75) + L('M72 92Q84 82 90 70M112 88Q102 80 96 70', dk(hc, 0.35), 2),
      back: (hc) =>
        S(HAIR.backPony, hc, 'M120 70C136 80 143 96 141 114C140 132 134 144 124 150Q118 152 112 153C126 134 132 100 120 70Z') +
        L('M60 130Q70 100 84 76M124 130Q114 100 100 76M92 148L92 80M74 146Q78 110 88 78M110 146Q106 110 96 78', dk(hc, 0.35), 2) + hairShine('M58 82Q68 70 82 66', hc),
    },
    // one long braid from behind the ear, over the shoulder; a side-swept fringe
    braid: {
      hat: [0, 1],
      behind: (hc) => braid([[140, 98], [145, 110], [145, 122], [142, 134], [139, 146], [137, 158], [136, 170], [136, 182]], hc, true),
      front: (hc) => S(HAIR.side, hc, HAIR.shortSh) + L('M82 76Q102 88 124 86', dk(hc), 1.8) + hairShine('M84 68Q104 66 120 72', hc, 4.5, 0.75) + hairShine('M54 86Q57 80 62 76', hc, 3.6, 0.7),
      back: (hc) =>
        S(HAIR.backPony, hc, 'M120 70C136 80 143 96 141 114C140 132 134 144 124 150Q118 152 112 153C126 134 132 100 120 70Z') +
        L('M112 66Q86 84 52 118M132 92Q96 108 54 126M124 136Q90 136 56 132', dk(hc, 0.35), 2) + hairShine('M58 82Q68 70 82 66', hc) +
        braid([[48, 122], [43, 133], [42, 145], [45, 157]], hc, false),
    },
    // (v2.17.0) curly styles for girls
    // two curly puffs up on the sides, a middle parting
    puffs: {
      hat: [0, 1],
      behind: (hc) => curlyPuff(46, 84, 21, hc) + G(curlyPuff(46, 84, 21, hc), MIR),
      front: (hc) => S(bumps([[47, 118], [44, 104], [48, 90], [58, 78], [72, 70], [92, 66], [112, 70], [126, 78], [136, 90], [140, 104], [137, 118]], false, 0.6) + 'C134 104 128 94 118 89C108 85 98 81 92 75C86 81 76 85 66 89C56 94 50 104 47 118Z', hc, HAIR.shortSh) +
        L('M92 75L92 64', dk(hc, 0.35), 2) + hairShine('M57 84Q66 72 84 68', hc, 4.5, 0.75) + ties([[56, 96], [128, 96]]),
      back: (hc) => curlyPuff(46, 84, 21, hc) + G(curlyPuff(46, 84, 21, hc), MIR) + S(HAIR.backPony, hc, 'M120 70C136 80 143 96 141 114C140 132 134 144 124 150Q118 152 112 153C126 134 132 100 120 70Z') +
        L('M92 63L92 150', dk(hc, 0.35), 2) + curlMarks([[72, 100], [112, 100], [80, 128], [104, 128]], hc) + hairShine('M58 82Q68 70 82 66', hc) + ties([[50, 100], [134, 100]]),
    },
    // long ringlets, springy curls falling past the shoulders
    ringlets: {
      hat: [-2, 1.03],
      behind: (hc) => S(HAIR.longBehind, hc, null) + ringlet([[42, 118], [38, 132], [40, 146], [38, 160], [42, 174]], hc) + ringlet([[142, 118], [146, 132], [144, 146], [146, 160], [142, 174]], hc) + ringlet([[58, 150], [56, 164], [60, 178]], hc) + ringlet([[126, 150], [128, 164], [124, 178]], hc),
      front: (hc) => S(bumps([[42, 150], [40, 128], [42, 104], [50, 84], [64, 70], [80, 63], [92, 62], [104, 63], [120, 70], [134, 84], [142, 104], [144, 128], [142, 150]], false, 0.6) + 'Q134 152 130 146C134 124 132 106 126 94Q120 102 110 96Q102 104 92 96Q82 104 74 96Q64 102 58 94C52 106 50 124 54 146Q50 152 42 150Z', hc, HAIR.longSh) +
        curlMarks([[64, 82], [92, 74], [118, 82]], hc) + hairShine('M50 96Q54 78 70 68', hc, 4.2, 0.7),
      back: (hc) => S(HAIR.longB, hc, HAIR.longBSh) + ringlet([[44, 150], [40, 164], [44, 178]], hc) + ringlet([[68, 156], [64, 170], [68, 184]], hc) + ringlet([[92, 158], [88, 172], [92, 186]], hc) + ringlet([[116, 156], [120, 170], [116, 184]], hc) + ringlet([[140, 150], [144, 164], [140, 178]], hc) +
        curlMarks([[70, 90], [110, 88], [86, 118], [118, 122], [62, 126]], hc) + hairShine('M54 90Q60 72 76 64', hc),
    },
    // one big curly puff on top (it hides under a hat, like a bun), the rest pulled back smooth
    puff: {
      hat: [0, 1],
      bun: {
        front: (hc) => curlyPuff(92, 44, 27, hc),
        tie: () => S('M76 66Q92 57 108 66Q108 72 92 72Q76 72 76 66Z', PONY_TIE, null, 'M80 65Q92 60 104 64Q92 63 80 66Z'),
        back: (hc) => curlyPuff(92, 48, 28, hc) + S('M74 72Q92 63 110 72Q110 78 92 78Q74 78 74 72Z', PONY_TIE, null, 'M78 71Q92 66 106 70Q92 69 78 72Z'),
      },
      front: (hc) => S(HAIR.pony, hc, HAIR.shortSh) + hairShine('M57 82Q69 70 87 67', hc, 4.5, 0.75) + L('M72 92Q84 82 90 70M112 88Q102 80 96 70', dk(hc, 0.35), 2),
      back: (hc) => S(HAIR.backPony, hc, 'M120 70C136 80 143 96 141 114C140 132 134 144 124 150Q118 152 112 153C126 134 132 100 120 70Z') +
        L('M60 130Q70 100 84 76M124 130Q114 100 100 76M92 148L92 80M74 146Q78 110 88 78M110 146Q106 110 96 78', dk(hc, 0.35), 2) + hairShine('M58 82Q68 70 82 66', hc),
    },
  };
  // with a hat on, a bun hides under it (crowns and tiaras sit around it)
  const bunShows = (hat) => !hat || /crown|visor|headband|tiara|headphones/.test(hat);

  function hairFrontBack(look, hat) {
    // hair drawn behind the face in the front view
    const hc = HAIRC[look.hairColor],
      h = HAIRS[look.hair] || HAIRS.short;
    return (h.bun && bunShows(hat) ? h.bun.front(hc) : '') + (h.behind ? h.behind(hc) : '');
  }
  function hairFront(look, hat) {
    const hc = HAIRC[look.hairColor],
      h = HAIRS[look.hair] || HAIRS.short;
    return h.front(hc, SKIN[look.skin]) + (h.bun && bunShows(hat) ? h.bun.tie() : '');
  }
  // a hijab style's print, kept inside the hijab's outline (hs = { c, pat(view), trim() } from a Hijabs item)
  function hijabPrint(d, hs, v) {
    if (!hs || !hs.pat) return '';
    const id = uid('hj');
    return '<clipPath id="' + id + '"><path d="' + d + '"/></clipPath>' + G(hs.pat(v), ' clip-path="url(#' + id + ')"') + P(d, 'none');
  }
  // hat = the hat item being worn (if any), so a bun can tuck under it
  function headFront(look, mood, hs, hat) {
    const sk = SKIN[look.skin],
      girl = isGirl(look);
    if (look.hair === 'hijab') {
      const hj = hs ? hs.c : HIJABC[look.hijabColor];
      return (
        mv(S(HAIR.hijabF, hj, 'M56.3 149.4Q42.7 160.7 44.4 175.7Q59.7 188.9 92 188.9Q124.3 188.9 139.6 175.7Q141.3 160.7 127.7 149.4Q117.5 166.3 92 166.3Q66.5 166.3 56.3 149.4Z') + hijabPrint(HAIR.hijabF, hs, 'front') +
        L('M53 98Q60 74 84 65', lt(hj, 0.55), 5, ' opacity=".7"') + L('M66.5 168.2Q73.3 177.6 71.6 186.1', dk(hj, 0.35), 2.2) + L('M117.5 168.2Q110.7 177.6 112.4 186.1', dk(hj, 0.35), 2.2), 'hijab', 92, 58, 150) +
        faceShape(sk, true) + face(sk, mood, girl) +
        mv(P('M52 117C52 92 70 77 92 77C114 77 132 92 132 117C128 98 112 84 92 84C72 84 56 98 52 117Z', hs && hs.band ? hs.band : lt(hj, 0.55)) +
        (hs && hs.trim ? hs.trim() : '') + (hs && hs.pin ? hs.pin() : C(132, 152, 4.2, '#fff6dc', sw(2.2)) + CF(130.8, 150.8, 1.4, '#fff')), 'hijab', 92, 58, 150)
      );
    }
    return hairFrontBack(look, hat) + ears(sk) + faceShape(sk, false) + face(sk, mood, girl) + hairFront(look, hat);
  }
  function headBack(look, hs, hat) {
    const sk = SKIN[look.skin],
      hc = HAIRC[look.hairColor];
    if (look.hair === 'hijab') {
      const hj = hs ? hs.c : HIJABC[look.hijabColor];
      return mv(S(HAIR.hijabB, hj, 'M54.6 153.2Q41 166.3 46.1 190.8Q68.2 202 92 202Q115.8 202 137.9 190.8Q143 166.3 129.4 153.2Q119.2 170.1 92 170.1Q64.8 170.1 54.6 153.2Z') + hijabPrint(HAIR.hijabB, hs, 'back') +
        L('M56 92Q64 72 86 64', lt(hj, 0.55), 5, ' opacity=".7"') + L('M92 155Q90.3 177.6 92 200.2', dk(hj, 0.35), 2.2) + L('M69.9 162.6Q64.8 179.5 66.5 195.5', dk(hj, 0.35), 2.2) + L('M114.1 162.6Q119.2 179.5 117.5 195.5', dk(hj, 0.35), 2.2), 'hijab', 92, 58, 150);
    }
    const h = HAIRS[look.hair] || HAIRS.short;
    return ears(sk) + E(92, 112, 46, 43, sk) + h.back(hc, sk) + (h.bun && bunShows(hat) ? h.bun.back(hc) : '');
  }
  // Hats are drawn for the short-hair head; other hair styles move/scale them a little ([y shift, scale]).
  const HATFIT = { hijab: [-6, 1.1] };
  Object.keys(HAIRS).forEach((k) => (HATFIT[k] = HAIRS[k].hat));
  const hatFit = (h) => {
    const f = HATFIT[h] || HATFIT.short;
    return ' transform="translate(92 ' + (92 + f[0]) + ') scale(' + f[1] + ') translate(-92 -92)"';
  };

  /* =================================================================================================
   * 4. Items
   *    CATALOG rows: [id, slot, name, tier, sūrah that awards it (null = owned from the start)]
   * ================================================================================================= */
  const CATALOG = [
    ['basic-shirt', 'top', 'Comfy shirt', 0, null],
    ['basic-pants', 'pants', 'Comfy pants', 0, null],
    ['basic-shoes', 'shoes', 'Little shoes', 0, null],
    ['twig', 'stick', 'Walking stick', 0, null],
    ['everyday-glasses', 'glasses', 'Everyday glasses', 0, null], // owned from the start, worn only when chosen
    ['explorer-cap', 'hat', 'Explorer cap', 1, 114],
    ['sunrise-shades', 'glasses', 'Sunrise glasses', 1, 113],
    ['little-backpack', 'bag', 'Little backpack', 1, 112],
    ['trail-boots', 'shoes', 'Trail boots', 1, 111],
    ['ladybug-buddy', 'pet', 'Ladybug buddy', 1, 110],
    ['green-vest', 'top', 'Explorer vest', 1, 109],
    ['rain-boots', 'shoes', 'River rain boots', 1, 108],
    ['leaf-cape', 'cape', 'Leaf cape', 1, 107],
    ['traveller-jacket', 'top', 'Traveler jacket', 1, 106],
    ['elephant-buddy', 'pet', 'Baby elephant', 1, 105],
    ['ranger-hat', 'hat', 'Ranger hat', 1, 104],
    ['explorer-watch', 'watch', 'Explorer watch', 1, 103],
    ['sea-shades', 'glasses', 'Sea sunglasses', 2, 102],
    ['butterfly-buddy', 'pet', 'Butterfly buddy', 2, 101],
    ['gallop-boots', 'shoes', 'Galloping boots', 2, 100],
    ['sturdy-shield', 'shield', 'Sturdy shield', 2, 99],
    ['crystal-staff', 'stick', 'Trekking pole', 2, 98],
    ['night-cape', 'cape', 'Night-sky cape', 2, 97],
    ['reading-satchel', 'bag', 'Reading satchel', 2, 96],
    ['fig-jacket', 'top', 'Fig-green jacket', 2, 95],
    ['comfy-sneakers', 'shoes', 'Cloud sneakers', 2, 94],
    ['sun-hat', 'hat', 'Sunny hat', 2, 93],
    ['moon-glasses', 'glasses', 'Moon glasses', 2, 92],
    ['sun-shield', 'shield', 'Sun shield', 2, 91],
    ['star-jacket', 'top', 'Star jacket', 3, 90],
    ['dawn-cape', 'cape', 'Dawn cape', 3, 89],
    ['camel-buddy', 'pet', 'Camel buddy', 3, 88],
    ['star-staff', 'stick', 'Rainbow walking stick', 3, 87],
    ['comet-watch', 'watch', 'Comet watch', 3, 86],
    ['star-helmet', 'hat', 'Astronaut helmet', 3, 85],
    ['cloud-boots', 'shoes', 'Cloud boots', 3, 84],
    ['glider-pack', 'bag', 'Jet pack', 3, 83],
    ['starry-shield', 'shield', "Hero's shield", 3, 82],
    ['sun-staff', 'stick', 'Golden hiking staff', 4, 81],
    ['golden-jacket', 'top', 'Golden explorer jacket', 4, 80],
    ['eagle-buddy', 'pet', 'Mountain eagle', 4, 79],
    ['summit-crown', 'hat', 'Summit crown', 4, 78],
  ];
  // The three summit rewards (not from one sūrah): feat = what the whole quest needs
  const FEATS = [
    ['summit-cloak', 'cape', 'Summit cloak', 'once'], // a star in every sūrah
    ['hafiz-crown', 'hat', 'Hafiz crown', 'three'], // three stars in every sūrah
    ['golden-hoopoe', 'pet', 'Golden hoopoe', 'all'], // every star of the whole Juz: one of a kind
  ];
  const ITEMS = CATALOG.map((r) => ({ id: r[0], slot: r[1], name: r[2], tier: r[3], from: r[4] }));
  FEATS.forEach((r) => ITEMS.push({ id: r[0], slot: r[1], name: r[2], tier: 4, from: null, feat: r[3] }));
  // A toy vehicle for each world made fully golden (every star in every sūrah of it): the further the world,
  // the grander the ride (v2.6.0). wgold = the world's index.
  const WORLD_RIDES = [
    ['toy-car', 'Little red car', 3],
    ['toy-train', 'Steam train', 3],
    ['speed-boat', 'Speedboat', 3],
    ['monster-truck', 'Monster truck', 3],
    ['toy-helicopter', 'Helicopter', 4],
    ['toy-plane', 'Propeller plane', 4],
    ['space-rocket', 'Space rocket', 4],
  ];
  WORLD_RIDES.forEach((r, wi) => ITEMS.push({ id: r[0], slot: 'pet', name: r[1], tier: r[2], from: null, wgold: wi + 1 }));
  /* the Wise Elder's test: hero gear won by passing it after the summit (quest: 'hero') */
  [['hero-armor', 'top', 'Hero armor'], ['hero-shield', 'shield', 'Hero shield'], ['hero-sword', 'stick', 'Wooden hero sword']].forEach((r) =>
    ITEMS.push({ id: r[0], slot: r[1], name: r[2], tier: 4, from: null, quest: 'hero' }),
  );
  // (v2.14.0) the picture detective: for naming 25, 75 and 150 of the āyāt's pictures in the journal's picture riddles
  [['detective-cap', 'hat', 'Detective cap', 25], ['magnifier', 'stick', 'Magnifying glass', 75], ['detective-coat', 'top', 'Detective coat', 150]].forEach((r) =>
    ITEMS.push({ id: r[0], slot: r[1], name: r[2], tier: 3, from: null, quest: 'pics', pics: r[3] }),
  );
  // the Wise Elder's own staff: he hands it over at the summit (the explorer is the master now)
  ITEMS.push({ id: 'elder-staff', slot: 'stick', name: 'Teacher’s staff', tier: 4, from: null, quest: 'staff' });
  // names shown to girls, where the drawing changes too
  const GIRL_NAME = { 'summit-crown': 'Summit tiara', 'hafiz-crown': 'Hafiz tiara' };
  // Golden editions: the special reward for every star in a sūrah (id 'gold-<item>', drawn by goldEdition below).
  CATALOG.filter((r) => r[4]).forEach((r) => {
    ITEMS.push({ id: 'gold-' + r[0], slot: r[1], name: (/^golden/i.test(r[2]) ? 'Shining ' + r[2].toLowerCase() : 'Golden ' + r[2].charAt(0).toLowerCase() + r[2].slice(1)), tier: 4, from: r[4], gold: true, base: r[0] });
  });
  GIRL_NAME['gold-summit-crown'] = 'Golden summit tiara';
  ITEMS.forEach((it) => {
    if (GIRL_NAME[it.id]) it.girl = GIRL_NAME[it.id];
  });
  /* ---------- the star track: a prize every few stars (more often at the start), on top of each sūrah's treasure ----------
   * Rows: [id, slot, name] for a new design, or [id, slot, name, base item, hue turn in degrees] for a color version. */
  // ['pair', boy's prize, girl's prize]: at the same star count boys win a kufi and girls a hijab
  const pair = (k, kn, h, hn) => ['pair', [k, 'hat', kn, 'boy'], [h, 'hijab', hn, 'girl']];
  const TRACK_NEW = [
    pair('kufi', 'White kufi', 'hijab-rose', 'Rose hijab'), ['striped-tee', 'top', 'Striped tee'], ['round-specs', 'glasses', 'Round glasses'], ['kitten-buddy', 'pet', 'Kitten buddy'],
    pair('kufi-green', 'Green dotted kufi', 'hijab-dots', 'Polka-dot hijab'), ['bucket-hat', 'hat', 'Bucket hat'], ['hoodie', 'top', 'Cozy hoodie'], ['shepherd-crook', 'stick', "Shepherd's crook"],
    pair('kufi-stripes', 'Striped kufi', 'hijab-stripes', 'Striped hijab'), ['beanie', 'hat', 'Bobble beanie'], ['bird-buddy', 'pet', 'Bluebird buddy'], ['goggles', 'glasses', 'Adventure goggles'],
    pair('kufi-blue', 'Blue diamond kufi', 'hijab-lace', 'Lace-trim hijab'), ['sport-watch', 'watch', 'Sport watch'], ['thobe', 'top', 'Little thobe'],
    ['astro-suit', 'top', 'Astronaut suit'], ['astro-pants', 'pants', 'Astronaut pants'], ['astro-boots', 'shoes', 'Moon boots'], ['toy-rocket', 'pet', 'Toy rocket'],
    pair('kufi-black', 'Black and gold kufi', 'hijab-flowers', 'Daisy hijab'), ['bamboo-stick', 'stick', 'Bamboo stick'], ['book-pouch', 'bag', 'Book pouch'],
    pair('kufi-rainbow', 'Rainbow kufi', 'hijab-waves', 'Ocean wave hijab'), ['turtle-buddy', 'pet', 'Turtle buddy'], ['round-shield', 'shield', 'Wooden round shield'],
    pair('kufi-maroon', 'Maroon velvet kufi', 'hijab-twotone', 'Two-tone hijab'), ['umbrella-stick', 'stick', 'Umbrella cane'], ['bee-buddy', 'pet', 'Bumblebee buddy'],
    pair('kufi-gold', 'Gold-stitched kufi', 'hijab-gold', 'Gold-trim hijab'),
  ];
  const TRACK_COLORS = [
    ['blue', 'explorer-cap', 215], ['green', 'basic-pants', 280], ['blue', 'basic-shoes', 190], ['pink', 'basic-shirt', 128], ['blue', 'little-backpack', 180],
    ['red', 'basic-pants', 139], ['green', 'explorer-cap', 125], ['blue', 'sunrise-shades', 180], ['green', 'basic-shirt', 278], ['red', 'hoodie', 99],
    ['blue', 'beanie', 210], ['green', 'bucket-hat', 80], ['red', 'rain-boots', 148], ['yellow', 'basic-shirt', 210], ['blue', 'explorer-watch', 70],
    ['purple', 'basic-pants', 50], ['blue', 'striped-tee', 200], ['purple', 'explorer-cap', 275], ['green', 'little-backpack', 90], ['pink', 'comfy-sneakers', 125],
    ['red', 'sturdy-shield', 142], ['pink', 'sunrise-shades', 300], ['teal', 'hoodie', 270], ['red', 'crystal-staff', 142], ['blue', 'traveller-jacket', 185],
    ['yellow', 'beanie', 60], ['red', 'basic-shoes', 337], ['purple', 'basic-shirt', 70], ['red', 'leaf-cape', 240], ['yellow', 'rain-boots', 198],
    ['red', 'explorer-watch', 216], ['pink', 'bird-buddy', 130], ['teal', 'basic-pants', 320], ['orange', 'explorer-cap', 30], ['green', 'striped-tee', 120],
    ['red', 'bucket-hat', 320], ['pink', 'little-backpack', 300], ['green', 'sunrise-shades', 100], ['orange', 'hoodie', 130], ['green', 'basic-shoes', 100],
    ['blue', 'leaf-cape', 100], ['green', 'crystal-staff', 260], ['orange', 'basic-shirt', 188], ['green', 'rain-boots', 270], ['purple', 'explorer-watch', 130],
    ['green', 'beanie', 140], ['green', 'sturdy-shield', 260], ['brown', 'basic-pants', 170], ['orange', 'comfy-sneakers', 190], ['blue', 'bucket-hat', 170],
    ['ocean', 'dawn-cape', 120],
  ];
  const baseName = (id) => {
    const it = ITEMS.find((i) => i.id === id);
    if (it) return it.name;
    const r = TRACK_NEW.find((x) => x[0] === id);
    return r ? r[2] : id;
  };
  const colorName = (c, base) => {
    const nm = baseName(base);
    return c.charAt(0).toUpperCase() + c.slice(1) + ' ' + nm.charAt(0).toLowerCase() + nm.slice(1);
  };
  // interleave: a new design, then the color versions in between, spread evenly
  const TRACK = [];
  const per = TRACK_COLORS.length / TRACK_NEW.length;
  let ci = 0;
  TRACK_NEW.forEach((r, k) => {
    TRACK.push(r);
    const upTo = Math.round((k + 1) * per);
    for (; ci < upTo && ci < TRACK_COLORS.length; ci++) {
      const [c, base, deg] = TRACK_COLORS[ci];
      TRACK.push([c + '-' + base, (ITEMS.find((i) => i.id === base) || { slot: (TRACK_NEW.find((x) => x[0] === base) || [])[1] }).slot, colorName(c, base), base, deg]);
    }
  });
  // stars needed for each prize: small steps at first, larger later, the last one at TRACK_TOP (just below
  // the 505 stars of the whole Juz since v2.4.3: 4 stars a checkpoint, 1 for each whole long sūrah)
  const TRACK_TOP = 495;
  let prevT = 0;
  TRACK.forEach((r, k) => {
    const t = Math.max(prevT + 2, Math.round(TRACK_TOP * Math.pow((k + 1) / TRACK.length, 1.25)));
    prevT = t;
    const tier = t < 300 ? 1 : t < 650 ? 2 : 3;
    if (r[0] === 'pair') r.slice(1).forEach((q) => ITEMS.push({ id: q[0], slot: q[1], name: q[2], tier, from: null, track: t, for: q[3] }));
    else ITEMS.push({ id: r[0], slot: r[1], name: r[2], tier, from: null, track: t, vof: r[3] || null, deg: r[4] || 0 });
  });
  /* ---------- everyday accessories: small surprise gifts dropped at random (drop: true) ----------
   * Not starter clothes, not on the star track and not from a sūrah: the game picks them with ITEMS.filter((it) => it.drop).
   * New designs: [id, slot, name]. Color versions: [color word, base item, hue turn in degrees] (like TRACK_COLORS). */
  const DROP_NEW = [
    ['knobbly-branch', 'stick', 'Knobbly branch'], ['knob-cane', 'stick', 'Knob-top cane'], ['flower-stick', 'stick', 'Flower stick'],
    ['drawstring-sack', 'bag', 'Drawstring bag'], ['buckle-satchel', 'bag', 'Buckle satchel'], ['round-pouch', 'bag', 'Little round pouch'],
    ['sun-visor', 'hat', 'Sun visor'], ['earflap-hat', 'hat', 'Earflap hat'],
    ['sandals', 'shoes', 'Summer sandals'], ['frog-boots', 'shoes', 'Froggy rain boots'],
    ['band-watch', 'watch', 'Simple watch'], ['star-buckler', 'shield', 'Star buckler'], ['scarf-cape', 'cape', 'Scarf cape'],
    ['polo-shirt', 'top', 'Polo shirt'], ['square-specs', 'glasses', 'Square glasses'],
    ['pixel-shades', 'glasses', 'Pixel shades'], ['aviator-shades', 'glasses', 'Aviator shades'], ['visor-shades', 'glasses', 'Sport visor'],
    ['star-shades', 'glasses', 'Star shades'], ['heart-shades', 'glasses', 'Heart shades'],
    // v2.8.4: more pants and watches
    ['cargo-pants', 'pants', 'Cargo pants'], ['track-pants', 'pants', 'Track pants'], ['patch-jeans', 'pants', 'Patched jeans'], ['joggers', 'pants', 'Cozy joggers'],
    ['flower-watch', 'watch', 'Flower watch'], ['sun-watch', 'watch', 'Sunny watch'], ['smile-watch', 'watch', 'Smiley watch'], ['leaf-watch', 'watch', 'Leaf watch'],
    ['neon-watch', 'watch', 'Glowing neon watch', 2], ['galaxy-watch', 'watch', 'Glowing galaxy watch', 2], ['lava-watch', 'watch', 'Glowing lava watch', 2], ['moon-watch', 'watch', 'Glowing moon watch', 2],
    ['rainbow-watch', 'watch', 'Rainbow watch'], ['rocket-watch', 'watch', 'Rocket watch'], ['crystal-watch', 'watch', 'Glowing crystal watch', 2], ['ball-watch', 'watch', 'Football watch'],
    // v2.12.1: toy vehicles to ride along
    ['fire-truck', 'pet', 'Fire truck', 2], ['ambulance', 'pet', 'Ambulance', 2], ['police-car', 'pet', 'Police car', 2], ['crane-truck', 'pet', 'Crane truck', 2], ['digger', 'pet', 'Digger', 2], ['school-bus', 'pet', 'School bus', 2],
    // v2.12.3: more cool things, so every explorer's surprises vary (glowing ones tier 2, shiny)
    ['mirror-shades', 'glasses', 'Mirror shades', 2], ['catseye-shades', 'glasses', 'Cat-eye shades'], ['wrap-shades', 'glasses', 'Sport wraparound shades', 2], ['neon-shades', 'glasses', 'Glowing neon shades', 2], ['hex-shades', 'glasses', 'Hexagon shades'],
    ['aurora-watch', 'watch', 'Glowing aurora watch', 2], ['ocean-watch', 'watch', 'Glowing ocean watch', 2], ['thunder-watch', 'watch', 'Glowing thunder watch', 2], ['paw-watch', 'watch', 'Paw print watch'], ['planet-watch', 'watch', 'Planet watch'],
    ['light-pole', 'stick', 'Light-up hiking pole', 2], ['rope-staff', 'stick', 'Rope-wrapped staff'], ['carved-staff', 'stick', 'Carved walking staff'], ['pro-pole', 'stick', 'Pro trekking pole', 2],
    ['trucker-cap', 'hat', 'Mesh trucker cap'], ['glow-cap', 'hat', 'Light-up cap', 2], ['camo-cap', 'hat', 'Camo cap'],
    ['straw-hat', 'hat', 'Straw sun hat'], ['propeller-cap', 'hat', 'Propeller beanie', 2], ['safari-helmet', 'hat', 'Safari helmet'],
    ['lightup-sneakers', 'shoes', 'Light-up sneakers', 2], ['skate-shoes', 'shoes', 'Checkered skate shoes'], ['snow-boots', 'shoes', 'Snow boots'], ['racing-sneakers', 'shoes', 'Racing sneakers', 2],
    ['keychain-pack', 'bag', 'Keychain backpack'], ['belt-bag', 'bag', 'Belt bag'], ['rolltop-pack', 'bag', 'Roll-top backpack'], ['glow-pack', 'bag', 'Light-up backpack', 2],
    // v2.12.4: everyday things (tops, pants, earmuffs, a tote, shoes) and more cool ones (capes, shields, shades, a watch, a rod)
    ['raglan-tee', 'top', 'Raglan tee'], ['rugby-shirt', 'top', 'Rugby shirt'], ['zip-hoodie', 'top', 'Zip-up hoodie'], ['denim-jacket', 'top', 'Denim jacket'], ['knit-sweater', 'top', 'Knit sweater'],
    ['star-pants', 'pants', 'Star-knee pants'], ['zip-pants', 'pants', 'Zip-pocket pants'], ['earmuffs', 'hat', 'Cozy earmuffs'], ['tote-bag', 'bag', 'Canvas tote bag'],
    ['canvas-sneakers', 'shoes', 'Canvas sneakers'], ['slip-ons', 'shoes', 'Slip-on shoes'],
    ['galaxy-cape', 'cape', 'Glowing galaxy cape', 2], ['lightning-cape', 'cape', 'Lightning cape', 2], ['neon-shield', 'shield', 'Glowing neon shield', 2], ['compass-shield', 'shield', 'Compass shield'],
    ['flame-shades', 'glasses', 'Flame shades', 2], ['led-visor', 'glasses', 'Glowing LED visor', 2], ['heart-watch', 'watch', 'Heart watch'], ['fishing-rod', 'stick', 'Fishing rod'],
    // v2.14.3: watches that move on the wrist (blinking, glowing, spinning)
    ['led-watch', 'watch', 'Blinking LED watch', 2], ['firefly-watch', 'watch', 'Blinking firefly watch', 2], ['lantern-watch', 'watch', 'Glowing lantern watch', 2],
    ['star-glow-watch', 'watch', 'Glowing star watch', 2], ['gear-watch', 'watch', 'Spinning gear watch', 2], ['pinwheel-watch', 'watch', 'Spinning pinwheel watch', 2],

    // v2.13.8: more cool hats, tops and pants
    ['pilot-cap', 'hat', 'Pilot cap with goggles'], ['ranch-hat', 'hat', 'Ranch hat'], ['dino-beanie', 'hat', 'Dino spike beanie'], ['fire-helmet', 'hat', 'Firefighter helmet'],
    ['glow-headphones', 'hat', 'Glowing headphones', 2], ['varsity-jacket', 'top', 'Varsity jacket'], ['puffer-jacket', 'top', 'Puffy jacket'], ['sports-jersey', 'top', 'Number 7 jersey'],
    ['rocket-tee', 'top', 'Rocket tee'], ['camo-pants', 'pants', 'Camo pants'], ['cord-pants', 'pants', 'Corduroy pants'], ['neon-pants', 'pants', 'Glowing stripe pants', 2],
    // v2.16.18: winter: scarves round the neck, mittens and gloves on the hands
    ['wool-scarf', 'neck', 'Wool scarf'], ['muffler', 'neck', 'Chunky muffler'], ['snood', 'neck', 'Cozy snood'], ['pom-scarf', 'neck', 'Pom-pom scarf'],
    ['mittens', 'hands', 'Knitted mittens'], ['gloves', 'hands', 'Warm gloves'], ['pom-mittens', 'hands', 'Pom-pom mittens'], ['heart-mittens', 'hands', 'Heart mittens'],
    // v2.17.8: helmets (Hats), the full ones see-through at the face
    ['bike-helmet', 'hat', 'Bike helmet'], ['hard-hat', 'hat', 'Builder’s hard hat'], ['miner-helmet', 'hat', 'Miner’s lamp helmet'], ['knight-helmet', 'hat', 'Knight’s helmet'],
    ['ski-helmet', 'hat', 'Ski helmet'], ['skate-helmet', 'hat', 'Skate helmet'], ['race-helmet', 'hat', 'Racing helmet'], ['riding-helmet', 'hat', 'Riding helmet'],
    ['robot-helmet', 'hat', 'Robot helmet'], ['crest-helmet', 'hat', 'Golden crest helmet'], ['diver-helmet', 'hat', 'Diving helmet'], ['bubble-helmet', 'hat', 'Bubble helmet'],
    ['dragon-helmet', 'hat', 'Dragon helmet'], ['hockey-helmet', 'hat', 'Hockey helmet'], ['jet-helmet', 'hat', 'Jet pilot helmet'],
    // v2.17.9: more of their own (winter ones too)
    ['snow-cape', 'cape', 'Snowflake cape'], ['rainbow-cape', 'cape', 'Rainbow cape'], ['wave-cape', 'cape', 'Ocean wave cape'],
    ['snow-shield', 'shield', 'Snowflake shield'], ['moon-shield', 'shield', 'Crescent moon shield'], ['dragon-shield', 'shield', 'Dragon-scale shield'],
    ['penguin-buddy', 'pet', 'Penguin buddy'], ['polar-cub', 'pet', 'Polar bear cub'], ['puppy-buddy', 'pet', 'Puppy buddy'], ['fox-cub', 'pet', 'Fox cub'],
    ['bandana', 'neck', 'Spotty bandana'], ['bow-tie', 'neck', 'Bow tie'],
    ['snow-mittens', 'hands', 'Snowflake mittens'], ['paw-mittens', 'hands', 'Bear-paw mittens'], ['stripy-gloves', 'hands', 'Stripy gloves'],
    ['fur-boots', 'shoes', 'Fluffy snow boots'], ['ice-skates', 'shoes', 'Ice skates'],
    // v2.17.17: more buddies (a robot, the earth, Saturn, the moon, a rocket pal, a tower crane, a corgi, a bike, and funny ones)
    ['robot-buddy', 'pet', 'Robot buddy'], ['earth-buddy', 'pet', 'Earth buddy'], ['saturn-buddy', 'pet', 'Saturn buddy'], ['moon-buddy', 'pet', 'Sleepy moon'],
    ['rocket-pal', 'pet', 'Rocket pal'], ['tower-crane', 'pet', 'Tower crane'], ['bike-buddy', 'pet', 'Bike buddy'],
    ['blob-buddy', 'pet', 'Blob buddy'], ['cloud-buddy', 'pet', 'Rain cloud'], ['jelly-buddy', 'pet', 'Jelly buddy'],
    ['melon-buddy', 'pet', 'Watermelon buddy'], ['blanket-bear', 'pet', 'Blanket bear'], ['cat-cushion', 'pet', 'Sleepy cat cushion'], ['sunflower-buddy', 'pet', 'Sunflower buddy'], ['bread-buddy', 'pet', 'Bread buddy'],
    // v2.17.19: toys that light up and spin (tap the explorer); (in place of a star wand and a disco shield: not this game's)
    ['spinner-watch', 'watch', 'Spinner watch'], ['pinwheel-stick', 'stick', 'Pinwheel stick'], ['bubble-wand', 'stick', 'Bubble wand'], ['top-buddy', 'pet', 'Spinning top'],
    ['party-shades', 'glasses', 'Party shades'], ['twinkle-crown', 'hat', 'Twinkle crown'], ['tile-shield', 'shield', 'Star-pattern shield'],
    // v2.17.21: more buddies (a phone, a Rubik's cube, a light bulb, a water bottle, a toy jet plane)
    ['phone-buddy', 'pet', 'Phone buddy'], ['cube-buddy', 'pet', 'Puzzle cube buddy'], ['bulb-buddy', 'pet', 'Light bulb buddy'], ['bottle-buddy', 'pet', 'Water bottle buddy'], ['jet-plane', 'pet', 'Jet plane'],
  ];
  const DROP_COLORS = [
    ['red', 'basic-shirt', 153], ['teal', 'basic-shirt', 330], ['olive', 'basic-pants', 199], ['purple', 'basic-shoes', 252], ['green', 'hoodie', 229],
    ['pink', 'striped-tee', 318], ['purple', 'bucket-hat', 236], ['purple', 'beanie', 285], ['red', 'little-backpack', 332],
    ['blue', 'polo-shirt', 65], ['red', 'polo-shirt', 205], ['pink', 'sun-visor', 149], ['purple', 'sun-visor', 90], ['blue', 'earflap-hat', 211], ['green', 'earflap-hat', 136],
    ['pink', 'sandals', 160], ['blue', 'frog-boots', 95], ['red', 'drawstring-sack', 143], ['orange', 'drawstring-sack', 170], ['red', 'buckle-satchel', 338], ['blue', 'buckle-satchel', 190],
    ['orange', 'round-pouch', 130], ['pink', 'band-watch', 113], ['yellow', 'band-watch', 188], ['blue', 'scarf-cape', 185], ['purple', 'scarf-cape', 245], ['red', 'knob-cane', 139],
    // v2.8.4: more of the things there were only a few of (pants, watches, glasses, capes, sticks, shields, hijabs, kufis)
    ['red', 'cargo-pants', 300], ['green', 'cargo-pants', 60], ['red', 'track-pants', 130], ['green', 'track-pants', 250], ['purple', 'joggers', 45],
    ['teal', 'patch-jeans', 320], ['pink', 'joggers', 100], ['brown', 'track-pants', 165],
    ['teal', 'flower-watch', 210], ['blue', 'sun-watch', 175], ['purple', 'smile-watch', 140], ['purple', 'leaf-watch', 260], ['red', 'sport-watch', 345], ['green', 'band-watch', 250],
    ['pink', 'neon-watch', 170], ['blue', 'lava-watch', 200], ['green', 'galaxy-watch', 250], ['purple', 'rocket-watch', 60], ['blue', 'ball-watch', 70],
    ['teal', 'round-specs', 150], ['purple', 'star-shades', 250], ['blue', 'heart-shades', 210], ['red', 'goggles', 160],
    ['purple', 'leaf-cape', 150], ['green', 'night-cape', 250], ['pink', 'scarf-cape', 120], ['yellow', 'scarf-cape', 30],
    ['blue', 'knobbly-branch', 180], ['blue', 'flower-stick', 110], ['purple', 'bamboo-stick', 220], ['green', 'umbrella-stick', 150], ['pink', 'shepherd-crook', 300], ['blue', 'knob-cane', 40],
    ['red', 'star-buckler', 330], ['green', 'round-shield', 90], ['blue', 'sun-shield', 180],
    ['aqua', 'hijab-rose', 200], ['purple', 'hijab-dots', 120], ['green', 'hijab-stripes', 260], ['blue', 'hijab-flowers', 160], ['red', 'hijab-waves', 140], ['pink', 'hijab-lace', 50],
    ['blue', 'kufi-green', 100], ['red', 'kufi-blue', 140], ['purple', 'kufi-blue', 60], ['green', 'kufi-maroon', 120],
    // v2.16.18: the winter things, each in more colours
    ['blue', 'wool-scarf', 210], ['green', 'wool-scarf', 120], ['yellow', 'wool-scarf', 50], ['purple', 'wool-scarf', 270], ['pink', 'wool-scarf', 320],
    // (v2.17.0) the turns from each thing's own colour (they were reckoned from red: a 'blue' muffler came out yellow)
    ['blue', 'muffler', 341], ['green', 'muffler', 268], ['purple', 'muffler', 55], ['orange', 'muffler', 171], ['teal', 'muffler', 315],
    ['blue', 'snood', 45], ['pink', 'snood', 163], ['green', 'snood', 318], ['yellow', 'snood', 243],
    ['blue', 'pom-scarf', 300], ['green', 'pom-scarf', 213], ['purple', 'pom-scarf', 20], ['orange', 'pom-scarf', 116],
    ['blue', 'mittens', 210], ['green', 'mittens', 120], ['yellow', 'mittens', 50], ['purple', 'mittens', 270], ['pink', 'mittens', 320],
    ['blue', 'gloves', 341], ['green', 'gloves', 266], ['purple', 'gloves', 53], ['brown', 'gloves', 166],
    ['blue', 'pom-mittens', 188], ['green', 'pom-mittens', 101], ['purple', 'pom-mittens', 248], ['orange', 'pom-mittens', 14],
    ['blue', 'heart-mittens', 238], ['purple', 'heart-mittens', 298], ['teal', 'heart-mittens', 198],
  ];
  /* Pattern versions (v2.7.22): the same shape with a pattern over it (dots, stripes, stars, stitching, checks,
     zigzags) and its own color, so a surprise looks like a new thing, not just a new color. Two for each of these.
     [pattern, base item, hue turn] */
  const PAT_NAME = { dots: 'Polka-dot', stripes: 'Striped', stars: 'Starry', stitch: 'Stitched', checks: 'Checked', zigzag: 'Zigzag', mosaic: 'Mosaic', vines: 'Vine', rosette: 'Rose' };
  const PAT_BASES = [
    'explorer-cap', 'bucket-hat', 'beanie', 'sun-visor', 'earflap-hat', 'ranger-hat', 'sun-hat',
    'basic-shoes', 'rain-boots', 'comfy-sneakers', 'sandals', 'frog-boots', 'trail-boots',
    'little-backpack', 'drawstring-sack', 'buckle-satchel', 'book-pouch', 'gallop-boots',
    'leaf-cape', 'scarf-cape', 'sturdy-shield', 'round-shield', 'star-buckler', 'sun-shield',
    'basic-pants', 'cargo-pants', 'joggers', 'night-cape', // v2.8.4 (always added at the end: saved ids stay the same)
    'wool-scarf', 'muffler', 'snood', 'mittens', 'pom-mittens', // v2.16.18: knitted winter things in patterns too
  ]; // (not sticks or the little pouch, too thin for a pattern to show, nor white things, where it wouldn't)
  const PATS = ['dots', 'stripes', 'stars', 'stitch', 'checks', 'zigzag']; // (the everyday surprises' six: the Garden's own patterns never change their ids)
  const DROP_PATTERNS = [];
  PAT_BASES.forEach((base, j) => [0, 1].forEach((k) => DROP_PATTERNS.push([PATS[(j * 2 + k * 3) % PATS.length], base, ((j * 97 + k * 151) % 300) + 30])));
  // (v2.17.19) new arrivals: the things added since the winter update (v2.16.18), and their colour and pattern versions,
  // are `fresh`: surprises lean to them (js/game.js giveSurprise), so they turn up among the hundreds there are
  const FRESH_FROM = DROP_NEW.findIndex((r) => r[0] === 'wool-scarf');
  DROP_NEW.forEach((r, j) => ITEMS.push(Object.assign({ id: r[0], slot: r[1], name: r[2], tier: r[3] || 1, from: null, drop: true }, j >= FRESH_FROM ? { fresh: true } : {}))); // (glowing things: tier 2, shiny)
  // (v2.12.5) for girls: hijab styles, cute and cool, and flowery, pastel things (surprises for girls only)
  [['hijab-blossom', 'hijab', 'Cherry blossom hijab'], ['hijab-daisy', 'hijab', 'Lavender daisy hijab'], ['hijab-leaves', 'hijab', 'Mint leaf hijab'], ['hijab-hearts', 'hijab', 'Peach hearts hijab'],
    ['hijab-clouds', 'hijab', 'Sky clouds hijab'], ['hijab-gingham', 'hijab', 'Butter gingham hijab'], ['hijab-strawberry', 'hijab', 'Strawberry hijab'], ['hijab-pastel-rainbow', 'hijab', 'Pastel rainbow hijab'],
    ['hijab-butterfly', 'hijab', 'Butterfly hijab'], ['hijab-tiedye', 'hijab', 'Tie-dye hijab'], ['hijab-bow', 'hijab', 'Big bow hijab'],
    ['hijab-galaxy', 'hijab', 'Galaxy hijab', 2], ['hijab-sunset', 'hijab', 'Sunset ombré hijab', 2], ['hijab-sparkle', 'hijab', 'Sparkle hijab', 2], ['hijab-flowercrown', 'hijab', 'Flower crown hijab', 2], ['hijab-pearls', 'hijab', 'Pearl trim hijab', 2],
    ['flower-crown', 'hat', 'Flower crown', 2], ['ruffle-blouse', 'top', 'Ruffle blouse'], ['pastel-cardigan', 'top', 'Pastel cardigan'], ['floral-pants', 'pants', 'Floral pants'],
    ['flower-purse', 'bag', 'Flower purse'], ['bow-backpack', 'bag', 'Bow backpack'], ['ballet-flats', 'shoes', 'Ballet flats'], ['flower-glasses', 'glasses', 'Flower glasses'],
    ['lace-parasol', 'stick', 'Lace parasol'], ['petal-cape', 'cape', 'Petal cape', 2], ['bow-watch', 'watch', 'Bow watch'],
    // v2.12.6: more for girls
    ['hijab-lemonade', 'hijab', 'Lemonade hijab'], ['hijab-cherries', 'hijab', 'Cherries hijab'], ['hijab-pastel-stars', 'hijab', 'Pastel stars hijab'], ['hijab-watermelon', 'hijab', 'Watermelon hijab'],
    ['hijab-lilac-lace', 'hijab', 'Lilac lace hijab'], ['hijab-moons', 'hijab', 'Moon and stars hijab', 2], ['hijab-rainbow-glitter', 'hijab', 'Rainbow glitter hijab', 2],
    ['heart-purse', 'bag', 'Heart purse'], ['sparkle-sneakers', 'shoes', 'Sparkle sneakers', 2], ['pearl-bracelet', 'watch', 'Pearl bracelet'], ['flower-dress', 'top', 'Flower dress'],
    ['bunny-buddy', 'pet', 'Bunny buddy'], ['flower-basket', 'stick', 'Flower basket'], ['lace-cape', 'cape', 'Lace cape', 2],
    // v2.13.8: more hats, tops and pants for girls
    ['beret', 'hat', 'Pink beret'], ['bow-headband', 'hat', 'Big bow headband'], ['kitty-headband', 'hat', 'Kitty ears headband'], ['floppy-hat', 'hat', 'Floppy sun hat'],
    ['sparkle-tiara', 'hat', 'Sparkle tiara', 2], ['heart-sweater', 'top', 'Heart sweater'], ['pinafore-dress', 'top', 'Pinafore dress'], ['heart-pants', 'pants', 'Heart pants'], ['rainbow-pants', 'pants', 'Rainbow-hem pants'],
  ].forEach((r) => ITEMS.push({ id: r[0], slot: r[1], name: r[2], tier: r[3] || 1, from: null, drop: true, for: 'girl' }));
  DROP_COLORS.forEach(([c, base, deg]) => {
    const b = ITEMS.find((i) => i.id === base);
    ITEMS.push(Object.assign({ id: c + '-' + base, slot: b.slot, name: colorName(c, base), tier: (b.drop && b.tier) || 1, from: null, drop: true, vof: base, deg }, b.for ? { for: b.for } : {}, b.fresh ? { fresh: true } : {}));
  });
  DROP_PATTERNS.forEach(([pat, base, deg]) => {
    const b = ITEMS.find((i) => i.id === base) || { slot: (TRACK_NEW.find((x) => x[0] === base) || [])[1] };
    const nm = baseName(base);
    ITEMS.push(Object.assign({ id: pat + '-' + base, slot: b.slot, name: PAT_NAME[pat] + ' ' + nm.charAt(0).toLowerCase() + nm.slice(1), tier: 1, from: null, drop: true, vof: base, deg, pat }, b.fresh ? { fresh: true } : {}));
  });
  const BYID = Object.create(null);
  /* ---------- THE HIDDEN GARDEN (World 8, v2.12.0): its treasures (one for each sūrah memorized, a golden edition for
     every star), its ride (the whole Garden golden) and its own editions of everyday things (the Garden's surprises) */
  const GARDEN_TREASURES = [
    ['medallion-cape', 'cape', 'Star medallion cape', 1],
    ['guardian-shield', 'shield', 'Guardian shield', 2],
    ['starlight-aviators', 'glasses', 'Starlight aviators', 3],
    ['cave-lantern-staff', 'stick', 'Cave lantern staff', 4],
    ['sky-falcon', 'pet', 'Sky falcon', 5],
    ['pearl-shell-pack', 'bag', 'Pearl shell pack', 6],
    ['tasbih-bracelet', 'watch', 'Tasbīḥ bead bracelet', 7], // (v2.12.2: the 99 Names, stop 207)
  ];
  GARDEN_TREASURES.forEach(([id, slot, name, k]) => {
    ITEMS.push({ id, slot, name, tier: 4, from: null, garden: k });
    ITEMS.push({ id: 'gold-' + id, slot, name: 'Golden ' + name.charAt(0).toLowerCase() + name.slice(1), tier: 4, from: null, gold: true, base: id, garden: k });
  });
  ITEMS.push({ id: 'garden-bike', slot: 'pet', name: 'Garden bike', tier: 4, from: null, garden: 'ride' });
  // two-tone designs in bold colour pairs (the Garden's surprises too): [id, main, second, name]
  const TWO_TONES = [['tealcoral', '#1fa5a0', '#ff7a59', 'Teal and coral'], ['navygold', '#25356e', '#ffc23d', 'Navy and gold'], ['blacklime', '#2b2b33', '#8ee34a', 'Black and lime'],
    ['redwhite', '#e8434a', '#f6f6f8', 'Red and white'], ['purpleorange', '#6b46c8', '#ff9a2b', 'Purple and orange'], ['mintpink', '#7fe0c0', '#ff6fa8', 'Mint and pink']];
  const TWO_DESIGNS = [['snapback', 'hat', 'snapback'], ['hightops', 'shoes', 'high-tops'], ['wayfarers', 'glasses', 'wayfarers'], ['sling-bag', 'bag', 'sling bag'], ['quarter-shield', 'shield', 'quartered shield']];
  TWO_DESIGNS.forEach(([d, slot, nm], j) => TWO_TONES.forEach(([k, , , cn], i) => (i + j) % 2 === 0 || d === 'wayfarers' ? ITEMS.push({ id: d + '-' + k, slot, name: cn + ' ' + nm, tier: 2, from: null, garden: 'drop', two: [d, k] }) : 0));
  const GARDEN_EDITIONS = [];
  ['explorer-cap', 'sun-hat', 'basic-shoes', 'sandals', 'little-backpack', 'buckle-satchel', 'leaf-cape', 'round-shield'].forEach((base, j) =>
    ['mosaic', 'vines', 'rosette'].forEach((pat, k) => GARDEN_EDITIONS.push([pat, base, [150, 300, 40, 190, 330, 90, 260, 20][(j + k * 3) % 8]])),
  );
  GARDEN_EDITIONS.forEach(([pat, base, deg]) => {
    const b = ITEMS.find((i) => i.id === base);
    ITEMS.push({ id: pat + '-' + base, slot: b.slot, name: PAT_NAME[pat] + ' ' + b.name.charAt(0).toLowerCase() + b.name.slice(1), tier: 2, from: null, vof: base, deg, pat, garden: 'drop' });
  });
  // (v2.12.1) more bags, the Garden's surprises too
  [['hiking-pack', 'Hiking backpack'], ['messenger-bag', 'Messenger bag'], ['tassel-pouch', 'Tassel pouch'], ['basket-pack', 'Flower basket pack'], ['duffel-bag', 'Duffel bag']].forEach(([id, name]) =>
    ITEMS.push({ id, slot: 'bag', name, tier: 2, from: null, garden: 'drop' }),
  );
  const twoOf = (k) => TWO_TONES.find((t) => t[0] === k);
  ITEMS.forEach((it) => (BYID[it.id] = it));
  const DEFAULTS = { top: 'basic-shirt', pants: 'basic-pants', shoes: 'basic-shoes', stick: 'twig' };
  const SLOTS = ['hat', 'hijab', 'glasses', 'top', 'pants', 'shoes', 'cape', 'bag', 'stick', 'shield', 'watch', 'pet', 'neck', 'hands']; // (v2.16.18: scarves, gloves)
  const GOLD = '#ffcf3f';
  const ART = Object.create(null);

  /* ---------- hats (drawn on the short-hair head; hatFit() adapts them) ---------- */
  ART['explorer-cap'] = {
    box: [40, 46, 144, 112],
    ex(v) {
      const c = '#ef4b4b';
      if (v === 'back')
        return S('M47 94C45 66 66 52 92 52C118 52 139 66 137 94Q92 101 47 94Z', c, 'M108 54C126 60 139 72 137 94Q126 97 116 97C118 78 116 62 108 54Z', 'M56 78C58 66 66 60 74 58C66 66 62 74 60 84Z') +
          P('M80 97Q80 86 92 86Q104 86 104 97Z', dk(c, 0.45), sw(2.4)) + L('M84 92L100 92', '#fff', 2.4) + C(92, 53, 3.6, dk(c, 0.15));
      return (
        S('M44 92Q92 80 140 92Q146 101 135 104Q92 113 49 104Q38 101 44 92Z', dk(c, 0.12), 'M44 98Q46 102 49 104Q92 113 135 104Q138 103 140 100Q92 110 44 98Z') +
        S('M47 92C45 66 66 52 92 52C118 52 139 66 137 92Q92 85 47 92Z', c, 'M108 54C126 60 139 72 137 92Q126 89 116 88C118 72 116 62 108 54Z', 'M56 78C58 66 66 60 74 58C66 66 62 74 60 84Z') +
        L('M71 58Q66 72 68 87', dk(c, 0.3), 2) + L('M113 58Q118 72 116 87', dk(c, 0.3), 2) + C(92, 53, 3.6, dk(c, 0.15), sw(2.2)) +
        C(92, 72, 9.5, '#fff', sw(2.4)) + P(star5(92, 72.8, 6.2, 2.8), '#ffc83d', sw(1.6))
      );
    },
  };
  ART['ranger-hat'] = {
    box: [26, 42, 158, 108],
    ex() {
      const c = '#d4ae6c',
        b = '#4f8a4a';
      return (
        S('M28 94Q30 82 58 83Q92 88 126 83Q154 82 156 94Q154 104 124 102Q92 106 60 102Q30 104 28 94Z', c, 'M30 97Q44 101 60 100Q92 104 124 100Q142 100 154 97Q152 104 124 103Q92 107 60 103Q32 104 30 97Z', 'M36 88Q44 84 56 85Q46 87 40 91Z') +
        S('M58 89C57 70 62 55 76 51Q92 58 108 51C122 55 127 70 126 89Q92 95 58 89Z', c, 'M108 51C122 55 127 70 126 89Q118 90 112 91C116 76 114 62 108 51Z', 'M66 74C66 64 70 58 75 55C72 62 70 70 70 78Z') +
        L('M80 55Q92 63 104 55', dk(c, 0.3), 2) +
        S('M58 80Q92 86 126 80L126.5 89Q92 95 57.5 89Z', b) +
        mv(S('M112 84Q114 70 128 66Q128 82 112 84Z', '#6ccf5a') + L('M113 83Q120 76 126 69', '#3f8f3a', 1.6), 'leaf', 113, 84, 20)
      );
    },
  };
  ART['sun-hat'] = {
    box: [18, 44, 166, 116],
    fx: [[34, 92], [148, 90], [66, 60]],
    ex(v) {
      const c = '#ffd56b',
        r = '#ff7a59';
      return (
        (v === 'back' ? S('M100 92L114 118L105 121L96 97Z', r) + S('M106 92L126 112L118 116L100 96Z', r) : '') +
        S('M20 97Q20 84 46 83Q70 90 92 89Q114 90 138 83Q164 84 164 97Q164 108 140 107Q120 113 92 111Q64 113 44 107Q20 108 20 97Z', c, 'M22 101Q30 106 44 105Q64 111 92 109Q120 111 140 105Q156 106 163 101Q162 108 140 107Q120 113 92 111Q64 113 44 107Q24 108 22 101Z', 'M28 92Q32 86 44 86Q36 89 32 95Z') +
        S('M56 89C54 64 70 50 92 50C114 50 130 64 128 89Q92 96 56 89Z', c, 'M110 53C124 60 130 72 128 89Q120 91 114 91C118 76 116 62 110 53Z', 'M64 74C64 62 70 56 78 54C72 62 68 70 68 80Z') +
        L('M74 58Q70 70 70 84', dk(c, 0.22), 1.8) + L('M92 52L92 86', dk(c, 0.22), 1.8) + L('M110 58Q114 70 114 84', dk(c, 0.22), 1.8) +
        S('M56 79Q92 86 128 79L128 89Q92 96 56 89Z', r) +
        (v === 'back' ? '' : daisy(120, 83, 13, '#fff', '#ffb000'))
      );
    },
  };
  ART['star-helmet'] = {
    box: [28, 36, 156, 172],
    // the icon has no face behind the visor, so its glass is tinted
    ic: () => ART['star-helmet'].ex('front').replace('fill="#bfe6ff" stroke="none" opacity="0.16"', 'fill="#5fa8e8" stroke="none" opacity="0.75"'),
    fx: [[52, 70], [134, 66], [92, 44]],
    ex(v) {
      const w = '#f4f7fb',
        shell = 'M32 110A60 60 0 1 0 152 110A60 60 0 1 0 32 110Z';
      if (v === 'back')
        return S(shell, w, 'M120 58A60 60 0 0 1 150 128Q140 150 118 164Q138 120 120 58Z', 'M46 92Q52 70 72 58Q58 74 54 96Z') + S(rr(78, 150, 28, 16, 5), '#c9d2e3') + L('M92 50L92 34', INK, 2.4) + ball(92, 32, 4, 4, '#ef4b4b', { hl: false }) +
          P('M36 132Q92 152 148 132', 'none', ' stroke="#ff8a3d" stroke-width="4"');
      const visor = 'M48 116A44 38 0 1 0 136 116A44 38 0 1 0 48 116Z';
      return '<path d="' + shell + visor + '" fill="' + w + '" fill-rule="evenodd" stroke="none"/>' + F('M120 58A60 60 0 0 1 150 128L136 120Q134 84 120 58Z', '#d4dbe8') +
        F(visor, '#bfe6ff', 0.16) + L('M60 98Q66 84 80 80', '#ffffff', 4, ' opacity=".85"') + L('M118 140Q126 134 128 124', '#ffffff', 2.6, ' opacity=".6"') +
        P(shell, 'none') + P(visor, 'none') + P(rr(124, 70, 14, 10, 3), '#ff8a3d', sw(2)) + CF(54, 150, 3, '#ef4b4b') + CF(130, 150, 3, '#3fd08a');
    },
  };
  ART['summit-crown'] = {
    box: [44, 34, 140, 94],
    fx: [[52, 50], [132, 50], [92, 36], [70, 88]],
    aura: [92, 66, 58, 40],
    ex(v, look) {
      const g = '#ffc93a';
      if (isGirl(look))
        return tiara(v, g, '#f5a524', ball(92, 47, 4, 4, '#fff1a8', { sh: false, hlo: 0.9 }),
          ball(92, 66, 4.8, 4.8, '#ff4f7b', { sh: false, hlo: 0.9 }) + ball(76, 82, 3.2, 3.2, '#4aa3ff', { sh: false }) + ball(108, 82, 3.2, 3.2, '#3fd08a', { sh: false }));
      return (
        S('M58 85L52 54L68 66L76 46L86 62L92 40L98 62L108 46L116 66L132 54L126 85Q92 93 58 85Z', g, 'M108 46L116 66L132 54L126 85Q116 88 108 89Q112 70 108 46Z', 'M58 80L55 62L62 68Z') +
        S('M57 76Q92 84 127 76L126 86Q92 94 58 86Z', '#f5a524') +
        [[52, 53], [76, 45], [92, 39], [108, 45], [132, 53]].map((p) => ball(p[0], p[1], 4.6, 4.6, '#fff1a8', { sh: false, hlo: 0.9 })).join('') +
        (v === 'back' ? C(92, 81, 3.6, '#4aa3ff', sw(2)) : ball(92, 80.5, 5.6, 5.6, '#ff4f7b', { sh: false, hlo: 0.9 }) + ball(72, 79, 3.8, 3.8, '#4aa3ff', { sh: false }) + ball(112, 79, 3.8, 3.8, '#3fd08a', { sh: false }))
      );
    },
  };

  // (v2.17.19) a twinkle crown: silver, five little bulbs that light up one after another
  ART['twinkle-crown'] = {
    box: [44, 34, 140, 94],
    ex(v) {
      const bulbs = [[52, 53], [76, 45], [92, 39], [108, 45], [132, 53]],
        cs = ['#ff5d9e', '#ffd23f', '#3fe0ff', '#3fd08a', '#b48cff'];
      return S('M58 85L52 54L68 66L76 46L86 62L92 40L98 62L108 46L116 66L132 54L126 85Q92 93 58 85Z', '#dfe5ee', 'M108 46L116 66L132 54L126 85Q116 88 108 89Q112 70 108 46Z', 'M58 80L55 62L62 68Z') + S('M57 76Q92 84 127 76L126 86Q92 94 58 86Z', '#b9c4d6') +
        bulbs.map(([x, y], j) => ball(x, y, 4.6, 4.6, mix(cs[j], '#ffffff', 0.55), { sh: false, hlo: 0.9 }) + '<g class="pr-mv-bulb" data-o="1" style="animation-delay:' + (3 + j * 0.18).toFixed(2) + 's"><circle cx="' + x + '" cy="' + y + '" r="9" fill="' + cs[j] + '" opacity=".45" stroke="none"/><circle cx="' + x + '" cy="' + y + '" r="4.6" fill="' + cs[j] + '" stroke="#2b2340" stroke-width="1.8"/></g>').join('') +
        (v === 'back' ? '' : ball(92, 80.5, 5, 5, '#7fd8ff', { sh: false, hlo: 0.9 }));
    },
  };
  /* ---------- glasses (front view only) ---------- */
  const ring = (cx, cy, r, c) => C(cx, cy, r, 'none', sw(7.2)) + C(cx, cy, r, 'none', ' stroke="' + c + '" stroke-width="3.8"');
  function glassesBase(c, lens, lensOp, shape) {
    const lensF = shape === 'sq' ? (x) => F(rr(x - 13, 108, 26, 20, 8), lens, lensOp) : (x) => CF(x, 118, 11.2, lens, lensOp);
    const frame = shape === 'sq' ? (x) => P(rr(x - 13, 108, 26, 20, 8), 'none', sw(7.2)) + P(rr(x - 13, 108, 26, 20, 8), 'none', ' stroke="' + c + '" stroke-width="3.8"') : (x) => ring(x, 118, 11.2, c);
    return (
      lensF(75) + lensF(109) + DL('M62 114L50 110', c, 3.6) + DL('M122 114L134 110', c, 3.6) + DL('M86.5 115Q92 110.5 97.5 115', c, 3.6) + frame(75) + frame(109) +
      L('M67 113Q69 109.5 73 108.5', '#fff', 2.2, ' opacity=".8"') + L('M101 113Q103 109.5 107 108.5', '#fff', 2.2, ' opacity=".8"')
    );
  }
  // (v2.17.19) party shades: star-cornered frames, the lenses lighting up through the colours
  ART['party-shades'] = {
    box: [44, 96, 140, 136],
    ex: (v) => (v === 'back' ? '' : glassesBase('#ff5d9e', '#7fd8ff', 0.4) + toyGlow([[75, 118, 11], [109, 118, 11]], 0.6) + P(star5(60, 106, 6, 2.6), '#ffd23f', sw(1.6)) + P(star5(124, 106, 6, 2.6), '#ffd23f', sw(1.6))),
  };
  ART['sunrise-shades'] = { box: [44, 102, 140, 134], ex: (v) => (v === 'back' ? '' : glassesBase('#ff8a2a', '#ffb347', 0.35)) };
  ART['sea-shades'] = {
    box: [44, 102, 140, 134],
    fx: [[64, 108]],
    ex: (v) => (v === 'back' ? '' : glassesBase('#17b3c6', '#1f4f86', 0.72, 'sq') + F('M66 124L80 110L84 110L70 124Z', '#fff', 0.55) + F('M100 124L114 110L118 110L104 124Z', '#fff', 0.55)),
  };
  ART['moon-glasses'] = {
    box: [44, 96, 140, 134],
    fx: [[132, 102]],
    ex: (v) =>
      v === 'back' ? '' : glassesBase('#8b6cff', '#cbb8ff', 0.35) + P('M127 98A7 7 0 1 0 133 110A5.5 5.5 0 1 1 127 98Z', GOLD, sw(2)) + P(star5(57, 104, 4.4), GOLD, sw(1.8)),
  };

  /* ---------- more hats and glasses (prizes on the star track) ---------- */
  /* kufis (for boys): a round cap that covers the top of the head, in several kinds */
  const KUFI = 'M45 99C43 69 63 55 92 55C121 55 141 69 139 99Q92 89 45 99Z',
    KUFI_SH = 'M114 58C130 65 141 79 139 99Q128 96 118 95Q122 74 114 58Z';
  function kufiArt(c, extra) {
    const id = uid('kf');
    return S(KUFI, c, KUFI_SH) + (extra ? '<clipPath id="' + id + '"><path d="' + KUFI + '"/></clipPath>' + G(extra, ' clip-path="url(#' + id + ')"') : '') + P(KUFI, 'none') + L('M46 96Q92 86 138 96', dk(c, 0.18), 2.2);
  }
  const kufiRows = (col, dash) => L('M50 87Q92 78 134 87M55 76Q92 68 129 76M64 65Q92 59 120 65', col, 1.8, dash ? ' stroke-dasharray="' + dash + '"' : '');
  const KUFIS = {
    kufi: ['#f7f3ea', () => kufiRows('#d9cfb8', '2.6 3.2')],
    'kufi-gold': ['#fbf7ee', () => S('M46 96Q92 86 138 96L138.6 88Q92 78 45.6 88Z', '#f1c64a') + L('M50 92L56 88L62 92L68 88L74 92L80 88L86 92L92 88L98 92L104 88L110 92L116 88L122 92L128 88L134 92', '#b8780e', 1.4) + kufiRows('#e6dcc6', '2 3')],
    'kufi-black': ['#2f2a3a', () => [[60, 80], [78, 72], [92, 68], [106, 72], [124, 80], [70, 90], [92, 84], [114, 90]].map((q) => F(star5(q[0], q[1], 3.6, 1.6), '#f1c64a')).join('')],
    'kufi-green': ['#2fa36b', () => [64, 78, 92, 106, 120].map((x, k) => CF(x, 84 - Math.abs(2 - k) * 2, 2.2, '#fff') + CF(x + 7, 72 - Math.abs(2 - k) * 2, 1.8, '#fff')).join('')],
    'kufi-blue': ['#28408f', () => S('M47 92Q92 82 137 92L137.6 84Q92 74 46.6 84Z', '#ffffff') + [56, 68, 80, 92, 104, 116, 128].map((x) => F('M' + x + ' 83L' + (x + 4) + ' 79L' + (x + 8) + ' 83L' + (x + 4) + ' 87Z', '#3f7fe0')).join('')],
    'kufi-maroon': ['#8a2d3b', () => S('M46 96Q92 86 138 96L138.6 90Q92 80 45.6 90Z', '#f1c64a') + L('M70 62Q92 74 114 62', '#f1c64a', 1.8) + CF(92, 58, 2.6, '#f1c64a')],
    'kufi-stripes': ['#f7f3ea', () => [58, 70, 82, 94, 106, 118, 130].map((x, k) => L('M' + x + ' 94Q' + (92 + (x - 92) * 0.55) + ' 70 92 57', ['#ef4b4b', '#2fa36b', '#3f7fe0'][k % 3], 2.6)).join('')],
    'kufi-rainbow': ['#fff1d6', () => ['#ff6b6b', '#ffb43d', '#5fd27a', '#5fb2ff', '#a884ff'].map((c, k) => L('M' + (48 + k * 4) + ' ' + (92 - k * 9) + 'Q92 ' + (82 - k * 10) + ' ' + (136 - k * 4) + ' ' + (92 - k * 9), c, 3.6)).join('')],
  };
  Object.keys(KUFIS).forEach((id) => {
    ART[id] = { box: [42, 52, 142, 100], ex: () => kufiArt(KUFIS[id][0], KUFIS[id][1]()) };
  });
  /* hijab kinds (for girls): a color, a print kept inside the hijab, sometimes lace or a pin */
  const grid = (dx, dy, f) => {
    let o = '';
    for (let y = 60, r = 0; y < 210; y += dy, r++) for (let x = 30 + (r % 2) * (dx / 2); x < 156; x += dx) o += f(x, y);
    return o;
  };
  const HIJABS = {
    'hijab-rose': { c: '#ff8db6', pat: () => grid(18, 16, (x, y) => CF(x, y, 3, '#ff5d8f') + CF(x - 1, y - 1, 1.2, '#ffe3ee')) },
    'hijab-lace': { c: '#b49cff', trim: () => P(bumps(ellPts(92, 118, 43, 41, 192, 348, 12), false, 0.6), 'none', ' stroke="#ffffff" stroke-width="3.2"') },
    'hijab-dots': { c: '#35c3b0', pat: () => grid(16, 15, (x, y) => CF(x, y, 2.6, '#ffffff', 0.9)) },
    'hijab-stripes': { c: '#5fb2ff', pat: () => [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => L('M20 ' + (70 + k * 17) + 'Q92 ' + (58 + k * 17) + ' 164 ' + (70 + k * 17), '#d6ecff', 4)).join('') },
    'hijab-twotone': { c: '#ff9c6e', band: '#fff1d6' },
    'hijab-flowers': { c: '#ffcf4d', pat: () => grid(24, 22, (x, y) => [0, 72, 144, 216, 288].map((a) => CF(n(x + 3.4 * Math.cos((a * Math.PI) / 180)), n(y + 3.4 * Math.sin((a * Math.PI) / 180)), 2.2, '#ffffff')).join('') + CF(x, y, 1.6, '#ff9f1c')) },
    'hijab-gold': { c: '#fbf7ee', trim: () => P('M48 118C48 90 68 72 92 72C116 72 136 90 136 118', 'none', ' stroke="#e8a91e" stroke-width="3"'), pin: () => P(star5(132, 152, 6, 3), '#f1c64a', sw(1.8)) },
    'hijab-waves': { c: '#3d8de8', pat: () => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => L('M24 ' + (74 + k * 18) + 'Q40 ' + (66 + k * 18) + ' 56 ' + (74 + k * 18) + 'T88 ' + (74 + k * 18) + 'T120 ' + (74 + k * 18) + 'T152 ' + (74 + k * 18), '#bfe6ff', 2.6)).join('') },
  };
  // (v2.12.5) more hijab styles: cute and pastel, and cool ones
  const flower5 = (x, y, r, c, mid) => [0, 72, 144, 216, 288].map((a) => CF(n(x + r * Math.cos((a * Math.PI) / 180)), n(y + r * Math.sin((a * Math.PI) / 180)), r * 0.68, c)).join('') + CF(x, y, r * 0.5, mid || '#fff3b0');
  const heartD = (x, y, k) => 'M' + x + ' ' + n(y + 3 * k) + 'C' + n(x - 4.4 * k) + ' ' + y + ' ' + n(x - 3 * k) + ' ' + n(y - 3.4 * k) + ' ' + x + ' ' + n(y - 1.4 * k) + 'C' + n(x + 3 * k) + ' ' + n(y - 3.4 * k) + ' ' + n(x + 4.4 * k) + ' ' + y + ' ' + x + ' ' + n(y + 3 * k) + 'Z';
  const bow = (x, y, c, k) => G(S('M0 0L-9 -6Q-12 0 -9 6Z', c) + S('M0 0L9 -6Q12 0 9 6Z', c) + S('M-1 0L-6 12L-2 11Z', dk(c, 0.1)) + S('M1 0L6 12L2 11Z', dk(c, 0.1)) + ball(0, 0, 3, 3, dk(c, 0.15), { hl: false }), ' transform="translate(' + x + ' ' + y + ') scale(' + (k || 1) + ')"');
  const faceArc = (cnt) => ellPts(92, 118, 43, 41, 192, 348, cnt);
  Object.assign(HIJABS, {
    'hijab-blossom': { c: '#ffc8dd', pat: () => grid(22, 20, (x, y) => flower5(x, y, 3.2, '#ff7aa8')) },
    'hijab-daisy': { c: '#d9c8ff', pat: () => grid(22, 20, (x, y) => flower5(x, y, 3.4, '#ffffff', '#ffd23f')) },
    'hijab-leaves': { c: '#bff0dc', pat: () => grid(18, 16, (x, y) => E(x, y, 4.4, 2, '#5fbf8a', ' stroke="none" transform="rotate(-35 ' + x + ' ' + y + ')"')) },
    'hijab-hearts': { c: '#ffd3b8', pat: () => grid(18, 16, (x, y) => F(heartD(x, y, 1.1), '#ff8a9e')) },
    'hijab-clouds': { c: '#cde8ff', pat: () => grid(32, 24, (x, y) => F(cloudD(x, y + 4, 16, 8, 3), '#ffffff', 0.95)) },
    'hijab-gingham': { c: '#fff7cc', pat: () => [...Array(16).keys()].map((k) => F(rr(24 + k * 9, 50, 4.5, 160, 0), '#ffe066', 0.5) + F(rr(20, 54 + k * 9, 150, 4.5, 0), '#ffe066', 0.5)).join('') },
    'hijab-strawberry': { c: '#ffe3ee', pat: () => grid(22, 20, (x, y) => F('M' + (x - 3.4) + ' ' + (y - 1) + 'Q' + x + ' ' + (y - 3) + ' ' + (x + 3.4) + ' ' + (y - 1) + 'Q' + (x + 3) + ' ' + (y + 4) + ' ' + x + ' ' + (y + 5) + 'Q' + (x - 3) + ' ' + (y + 4) + ' ' + (x - 3.4) + ' ' + (y - 1) + 'Z', '#ff5d6c') + F('M' + (x - 3) + ' ' + (y - 2) + 'L' + x + ' ' + (y - 4.4) + 'L' + (x + 3) + ' ' + (y - 2) + 'Z', '#5fbf4a')) },
    'hijab-pastel-rainbow': { c: '#fff0f5', pat: () => ['#ffc8dd', '#ffe3b0', '#fff3b0', '#c8f0d8', '#cde8ff', '#e0d0ff', '#ffc8dd', '#ffe3b0', '#fff3b0'].map((c, k) => L('M20 ' + (66 + k * 17) + 'Q92 ' + (54 + k * 17) + ' 164 ' + (66 + k * 17), c, 8)).join('') },
    'hijab-butterfly': { c: '#e6d6ff', pat: () => grid(26, 22, (x, y) => E(x - 2.6, y, 2.6, 3.6, '#b48cff', ' stroke="none"') + E(x + 2.6, y, 2.6, 3.6, '#ff9fcf', ' stroke="none"')), pin: () => G(S('M0 0Q-10 -10 -11 -2Q-10 4 0 0Z', '#b48cff') + S('M0 0Q10 -10 11 -2Q10 4 0 0Z', '#ff9fcf') + S('M0 0Q-7 8 -4 9Q0 6 0 0Z', '#b48cff') + S('M0 0Q7 8 4 9Q0 6 0 0Z', '#ff9fcf') + L('M0 -4L0 6', INK, 1.6), ' transform="translate(132 150)"') },
    'hijab-tiedye': { c: '#c8f0ff', pat: () => [[70, 110], [124, 160], [60, 178]].map(([x, y], j) => [26, 19, 12, 5].map((r, k) => C(x, y, r, 'none', ' stroke="' + ['#ffc8dd', '#fff3b0', '#e0d0ff', '#bff0dc'][(k + j) % 4] + '" stroke-width="5"')).join('')).join('') },
    'hijab-bow': { c: '#ff9fcf', band: '#ffe3ee', pin: () => bow(132, 152, '#e8559a', 1.2) },
    'hijab-galaxy': { c: '#2c1f5e', band: '#5b3fd0', pat: () => F('M30 120Q70 90 110 120T170 110L170 150Q120 130 80 160T30 150Z', '#5b3fd0', 0.55) + grid(20, 18, (x, y) => ((x + y) % 3 ? CF(x, y, 1.2, '#ffffff') : F(star4(x, y, 3.2), '#ffe27a'))), pin: () => P(star5(132, 152, 6.4, 3), '#ffe27a', sw(1.8)) },
    'hijab-sunset': { c: '#ff9e7a', pat: () => ['#ffd08a', '#ffb38a', '#ff8fb1', '#e08bd0', '#b48cff'].map((c, k) => F('M10 ' + (60 + k * 30) + 'Q92 ' + (48 + k * 30) + ' 174 ' + (60 + k * 30) + 'L174 ' + (92 + k * 30) + 'Q92 ' + (80 + k * 30) + ' 10 ' + (92 + k * 30) + 'Z', c, 0.85)).join('') },
    'hijab-sparkle': { c: '#25356e', pat: () => grid(14, 13, (x, y) => CF(x, y, (x * y) % 3 ? 1 : 1.8, '#ffd84d', 0.85)), trim: () => P('M48 118C48 90 68 72 92 72C116 72 136 90 136 118', 'none', ' stroke="#ffd84d" stroke-width="2.6"'), pin: () => P(star5(132, 152, 6.6, 3), '#ffd84d', sw(1.8)) + F(star4(140, 144, 2.6), '#fff') },
    'hijab-flowercrown': { c: '#fbf3e4', trim: () => faceArc(9).map((q, j) => (j % 2 ? E(q[0], q[1] - 2, 4, 2, '#5fbf4a', ' stroke="none" transform="rotate(30 ' + q[0] + ' ' + (q[1] - 2) + ')"') : '') + flower5(n(q[0]), n(q[1] - 4), 3.4, ['#ff7aa8', '#ffd23f', '#b48cff'][j % 3])).join(''), pin: () => flower5(132, 152, 4.4, '#ff7aa8') },
    'hijab-pearls': { c: '#f6c9d4', trim: () => faceArc(15).map((q) => C(n(q[0]), n(q[1] - 1), 2.4, '#ffffff', sw(1))).join(''), pin: () => [[0, 0], [5, -4], [6, 3], [-1, 6]].map(([x, y]) => ball(132 + x, 150 + y, 3.2, 3.2, '#ffffff', { shc: '#e8dde8' })).join('') },
  });
  // (v2.12.6) more hijab styles
  Object.assign(HIJABS, {
    'hijab-lemonade': { c: '#fff3b0', pat: () => grid(22, 20, (x, y) => C(x, y, 4.2, '#ffd23f', ' stroke="#f2b84b" stroke-width="1"') + L('M' + (x - 3.4) + ' ' + y + 'L' + (x + 3.4) + ' ' + y + 'M' + x + ' ' + (y - 3.4) + 'L' + x + ' ' + (y + 3.4), '#fff8d0', 1)) },
    'hijab-cherries': { c: '#ffe3ee', pat: () => grid(22, 20, (x, y) => L('M' + (x - 2.4) + ' ' + (y + 1) + 'Q' + x + ' ' + (y - 6) + ' ' + (x + 2) + ' ' + (y - 5) + 'M' + (x + 2.6) + ' ' + (y + 1) + 'L' + (x + 2) + ' ' + (y - 5), '#4caf50', 1) + CF(x - 2.6, y + 2, 2.4, '#e8434a') + CF(x + 2.6, y + 2, 2.4, '#e8434a')) },
    'hijab-pastel-stars': { c: '#e0d0ff', pat: () => grid(20, 18, (x, y) => F(star5(x, y, 3.6, 1.6), ['#fff3b0', '#ffc8dd', '#cde8ff', '#c8f0d8'][((x / 10) | 0) % 4])) },
    'hijab-watermelon': { c: '#c8f0d8', pat: () => grid(24, 20, (x, y) => F('M' + (x - 5) + ' ' + y + 'A5 5 0 0 0 ' + (x + 5) + ' ' + y + 'Z', '#3fae6a') + F('M' + (x - 4) + ' ' + y + 'A4 4 0 0 0 ' + (x + 4) + ' ' + y + 'Z', '#ff6b8a') + CF(x - 1.6, y + 1.6, 0.6, INK) + CF(x + 1.6, y + 1.6, 0.6, INK)) },
    'hijab-lilac-lace': { c: '#e6d6ff', pat: () => grid(24, 22, (x, y) => flower5(x, y, 2.4, '#ffffff', '#ff9fcf')), trim: () => P(bumps(ellPts(92, 118, 43, 41, 192, 348, 12), false, 0.6), 'none', ' stroke="#ffffff" stroke-width="3.2"') },
    'hijab-moons': { c: '#1f2a5e', band: '#34418a', pat: () => grid(26, 22, (x, y) => ((x + y) % 2 ? F(crescent(x, y, 4, 4, -2, 1.4), '#ffd84d') : F(star4(x, y, 2.6), '#fff8d0'))), pin: () => S(crescent(132, 152, 6, 6, -3, 2), '#ffd84d') },
    'hijab-rainbow-glitter': { c: '#fff0f5', band: '#ffd6e6', pat: () => grid(10, 9, (x, y) => CF(x, y, (x * 7 + y) % 3 ? 1.1 : 1.8, ['#ff8fbf', '#ffd23f', '#7fd8ff', '#9be27a', '#c79bff'][((x + y) / 9 | 0) % 5])), pin: () => P(star5(132, 152, 6.4, 3), '#ff8fbf', sw(1.8)) + F(star4(141, 145, 2.4), '#ffd23f') },
  });
  Object.keys(HIJABS).forEach((id) => {
    ART[id] = { box: [34, 56, 150, 194], hj: HIJABS[id] };
  });

  // (v2.13.7) the crown as wide as the head and a broader, softly drooping brim (it sat on top, too small)
  ART['bucket-hat'] = {
    box: [26, 46, 158, 110],
    ex(v) {
      const c = '#f2b84b';
      return S('M48 90C46 62 68 50 92 50C116 50 138 62 136 90Z', c, 'M114 54C130 62 138 74 136 90L124 90Q126 70 114 54Z') + S('M47 80Q92 72 137 80L137 90Q92 82 47 90Z', '#e0773f') +
        S('M30 94Q92 78 154 94Q158 104 146 107Q92 96 38 107Q26 104 30 94Z', c, 'M128 89Q148 91 154 94Q158 104 146 107Q136 104 126 101Z') + (v === 'back' ? '' : L('M42 101Q92 90 142 101', dk(c, 0.25), 1.6, ' stroke-dasharray="3 3"'));
    },
  };
  ART['beanie'] = {
    box: [42, 34, 142, 104],
    ex() {
      const c = '#e85d75';
      return S('M48 96C46 64 66 50 92 50C118 50 138 64 136 96Z', c, 'M114 54C130 62 138 76 136 96L124 96Q126 70 114 54Z') + L('M70 60L66 92M92 52L92 90M114 60L118 92', dk(c, 0.2), 1.6) +
        S('M45 88Q92 80 139 88L139 100Q92 92 45 100Z', dk(c, 0.15)) + L('M58 86L58 97M72 84L72 95M86 83L86 94M100 83L100 94M114 84L114 95M128 86L128 97', dk(c, 0.35), 1.4) + mv(ball(92, 44, 9, 9, '#ffffff', { shc: '#e3e6f0' }), 'pom', 92, 53, 20);
    },
  };
  /* everyday hats (surprise gifts) */
  // a sun visor: just a band and a peak, the hair shows on top (a bun stays out, see bunShows)
  ART['sun-visor'] = {
    box: [40, 62, 144, 114],
    // the icon shows the open band going round behind the peak, so it reads as a visor
    ic: () => DL('M52 88Q48 64 92 64Q136 64 132 88', '#22b8c9', 7) + L('M53 84Q52 68 92 68Q132 68 131 84', '#f4ecdc', 1.6) + ART['sun-visor'].ex('front'),
    ex(v) {
      const c = '#22b8c9',
        w = '#f4ecdc';
      if (v === 'back')
        return S('M49 90Q92 102 135 90L135 99Q92 111 49 99Z', c, 'M112 98Q126 96 135 93L135 99Q126 103 114 104Z') + L('M50 92.6Q92 104.6 134 92.6', w, 1.6) + S(rr(83, 98, 18, 9, 3.5), lt(c, 0.25)) + L('M88 102.5L96 102.5', dk(c, 0.3), 1.6);
      return (
        S('M49 84Q92 74 135 84L135 94Q92 84 49 94Z', c, 'M116 80Q128 81 135 84L135 94Q126 90 116 89Z') + L('M50 86.6Q92 77 134 86.6', w, 1.6) +
        S('M44 93Q92 82 140 93Q146 101 135 105Q92 114 49 105Q38 101 44 93Z', dk(c, 0.1), 'M44 99Q46 103 49 105Q92 114 135 105Q138 104 140 101Q92 111 44 99Z', 'M54 94Q72 89 86 88Q70 92 58 97Z')
      );
    },
  };
  // a knitted hat with ear flaps and little pompom strings
  ART['earflap-hat'] = {
    box: [34, 42, 150, 154],
    ex() {
      const c = '#e8524a',
        w = '#f4ecdc';
      const flap = S('M40 92L39 120Q40 132 49 132Q58 132 59 120L60 94Z', c, 'M52 94L60 94L59 120Q58 132 49 132Q55 124 52 94Z') + L('M42 118Q49 124 57 118', w, 1.8) +
        mv(L('M49 132L50 145', INK, 2) + ball(50, 147.5, 4, 4, w, { shc: '#d9d0c0' }), 'tassel', 49, 132, 20);
      let zig = '';
      for (let x = 50; x < 134; x += 8) zig += (zig ? 'L' : 'M') + x + ' ' + (x % 16 === 2 ? 95 : 89);
      return (
        flap + G(flap, MIR) +
        S('M47 96C45 64 66 50 92 50C118 50 139 64 137 96Z', c, 'M114 54C130 62 139 76 137 96L125 96Q127 70 114 54Z', 'M58 80C59 68 66 61 74 58C68 66 64 74 62 84Z') +
        L('M70 60L66 92M92 52L92 90M114 60L118 92', dk(c, 0.18), 1.5) +
        S('M45 87Q92 79 139 87L139 99Q92 91 45 99Z', w, 'M118 85Q132 85 139 87L139 99Q130 96 120 95Z') + L(zig, c, 2.2) + ball(92, 49, 5, 4.4, dk(c, 0.12), { hl: false })
      );
    },
  };
  // everyday glasses: a thin, plain frame (no thick outline), like a child's own glasses
  const thinGlasses = (c) => {
    const lens = (x) => rr(x - 12.5, 109, 25, 18, 7);
    return (
      F(lens(75), '#e8f6ff', 0.18) + F(lens(109), '#e8f6ff', 0.18) +
      P(lens(75), 'none', ' stroke="' + c + '" stroke-width="2.6"') + P(lens(109), 'none', ' stroke="' + c + '" stroke-width="2.6"') +
      L('M87.5 116Q92 112.5 96.5 116', c, 2.4) + L('M62.5 114L51 111', c, 2.4) + L('M121.5 114L133 111', c, 2.4) +
      L('M67 114Q68.5 111.5 71.5 110.8', '#fff', 1.8, ' opacity=".8"') + L('M101 114Q102.5 111.5 105.5 110.8', '#fff', 1.8, ' opacity=".8"')
    );
  };
  ART['everyday-glasses'] = { box: [44, 102, 140, 134], ex: (v) => (v === 'back' ? '' : thinGlasses('#3d3a5c')) };
  ART['round-specs'] = { box: [44, 102, 140, 134], ex: (v) => (v === 'back' ? '' : glassesBase('#c99a3a', '#e8f6ff', 0.25)) };
  ART['square-specs'] = { box: [44, 102, 140, 134], ex: (v) => (v === 'back' ? '' : glassesBase('#34406b', '#e8f6ff', 0.22, 'sq')) };
  /* cool glasses (surprise gifts, v2.5.8); the eyes are at x 75 and 109, y 118 */
  const temples = (c) => DL('M62 114L50 110', c, 3.6) + DL('M122 114L134 110', c, 3.6);
  const shine = (x) => L('M' + (x - 8) + ' 113Q' + (x - 6) + ' 109.5 ' + (x - 2) + ' 108.5', '#fff', 2.2, ' opacity=".8"');
  ART['pixel-shades'] = {
    box: [44, 102, 140, 134],
    ex(v) {
      if (v === 'back') return '';
      const lens = (x0) => 'M' + x0 + ' 108H' + (x0 + 30) + 'V120H' + (x0 + 26) + 'V124H' + (x0 + 4) + 'V120H' + x0 + 'Z';
      return temples('#22202e') + P('M56 106H128V111H56Z', '#22202e') + P(lens(59), '#22202e') + P(lens(95), '#22202e') +
        F('M64 110H68V114H64ZM68 114H72V118H68Z', '#fff', 0.9) + F('M100 110H104V114H100ZM104 114H108V118H104Z', '#fff', 0.9);
    },
  };
  ART['aviator-shades'] = {
    box: [44, 102, 140, 134],
    ex(v) {
      if (v === 'back') return '';
      // teardrop lenses: a gently arched top, bulging at the outer bottom (d = the outer side: -1 left, 1 right)
      const lens = (x, d) => {
        const inner = x - d * 12,
          outer = x + d * 13;
        return 'M' + inner + ' 108Q' + x + ' 104 ' + outer + ' 108Q' + (outer + d * 2) + ' 122 ' + (x + d * 4) + ' 128Q' + (inner - d) + ' 128 ' + inner + ' 113Z';
      };
      return temples('#d9a520') + P(lens(75, -1), '#3a4a6e', ' stroke="#d9a520" stroke-width="3"') + P(lens(109, 1), '#3a4a6e', ' stroke="#d9a520" stroke-width="3"') +
        L('M87 109Q92 106 97 109M87 113L97 113', '#d9a520', 2.4) + F('M66 120L76 110L80 110L70 120Z', '#9fd3ff', 0.55) + F('M100 120L110 110L114 110L104 120Z', '#9fd3ff', 0.55);
    },
  };
  ART['visor-shades'] = {
    box: [44, 100, 140, 134],
    ex(v) {
      if (v === 'back') return DL('M46 113Q92 121 138 113', '#2d3a66', 4);
      return DL('M46 113L58 112M126 112L138 113', '#2d3a66', 4) + S('M56 110Q92 102 128 110L126 123Q109 128 92 121Q75 128 58 123Z', '#2d3a66') +
        F('M60 113Q92 106 124 113L123 116Q92 110 61 116Z', '#5fd6ff', 0.75) + F('M64 120Q75 123 86 119L87 121Q75 126 63 122Z', '#ff8ad8', 0.5);
    },
  };
  ART['star-shades'] = {
    box: [42, 98, 142, 136],
    fx: [[56, 104], [128, 104]],
    ex: (v) => (v === 'back' ? '' : temples('#ffb31a') + DL('M88 116Q92 112 96 116', '#ffb31a', 3.2) + P(star5(75, 118, 15.5), '#ff5d9e', ' fill-opacity=".75" stroke="#ffb31a" stroke-width="3"') + P(star5(109, 118, 15.5), '#ff5d9e', ' fill-opacity=".75" stroke="#ffb31a" stroke-width="3"') + shine(76) + shine(110)),
  };
  ART['heart-shades'] = {
    box: [44, 100, 140, 134],
    ex(v) {
      if (v === 'back') return '';
      const heart = (x) => 'M' + x + ' 129C' + (x - 18) + ' 119 ' + (x - 13) + ' 103 ' + x + ' 111C' + (x + 13) + ' 103 ' + (x + 18) + ' 119 ' + x + ' 129Z';
      return temples('#e8414f') + DL('M86 115Q92 111 98 115', '#e8414f', 3.2) + P(heart(75), '#ff6b8a', ' fill-opacity=".8" stroke="#e8414f" stroke-width="3"') + P(heart(109), '#ff6b8a', ' fill-opacity=".8" stroke="#e8414f" stroke-width="3"') + shine(74) + shine(108);
    },
  };
  ART['goggles'] = {
    box: [42, 100, 142, 136],
    ex(v) {
      const st = '#ff8a3d';
      if (v === 'back') return DL('M44 114Q92 124 140 114', st, 6);
      return DL('M44 116L60 116M124 116L140 116', st, 6) + S(rr(58, 104, 68, 28, 13), '#5c6680') + F(rr(63, 108, 26, 20, 9), '#7fd6ff', 0.7) + F(rr(95, 108, 26, 20, 9), '#7fd6ff', 0.7) +
        P(rr(63, 108, 26, 20, 9), 'none', sw(2)) + P(rr(95, 108, 26, 20, 9), 'none', sw(2)) + L('M67 114Q69 110 74 110M99 114Q101 110 106 110', '#fff', 2.2, ' opacity=".85"');
    },
  };

  /* ---------- tops: c = body color, sl = sleeves, cf = cuffs, fr / bk = details ---------- */
  const TOP = Object.create(null);
  TOP['basic-shirt'] = { c: '#7cc8f5', fr: () => P(star5(92, 196, 7.5, 3.4), '#ffe066', sw(2)), bk: () => '' };
  TOP['green-vest'] = {
    c: '#7cc8f5',
    fr() {
      const v = '#5ea85a',
        panel = S('M66 162C66 155 72 152 80 152L86 152L84 231L70 231C64 231 60 228 60 222Z', v, 'M60.6 225C64 227 72 227.5 84 227.5L84 231L70 231C64 231 60 228 60.6 225Z') +
          P(rr(65, 194, 15, 14, 3), lt(v, 0.22), sw(2)) + L('M65 199.5L80 199.5', dk(v, 0.3), 1.8) + CF(85, 178, 1.8, '#ffe9a8') + CF(84.6, 200, 1.8, '#ffe9a8');
      return panel + G(panel, MIR) + C(74, 172, 5.2, GOLD, sw(2)) + F('M71.6 174.6L74 168L76.4 174.6Z', '#e84a4a');
    },
    bk() {
      const v = '#5ea85a';
      return S(TORSO, v, TORSO_SH) + L('M92 160L92 226', dk(v, 0.3), 2, ' stroke-dasharray="4 4"') + C(92, 182, 9.5, '#fff1c4', sw(2.2)) + S('M86 187Q87 176 98 176Q97 187 86 187Z', '#4f9d55');
    },
  };
  TOP['traveller-jacket'] = {
    c: '#e8843f',
    fr() {
      const j = '#e8843f',
        half = P('M78 152L92 165L86 175L70 157Z', '#fff1d6', sw(2.4)) + P(rr(65, 199, 15, 15, 3), dk(j, 0.1), sw(2)) + L('M65 204L80 204', dk(j, 0.4), 1.8);
      return half + G(half, MIR) + L('M92 166L92 230', dk(j, 0.45), 2.4) + P(rr(89.5, 177, 5, 8, 2), GOLD, sw(1.8));
    },
    bk() {
      const j = '#e8843f';
      return P('M72 154Q92 166 112 154L113 161Q92 173 71 161Z', '#fff1d6', sw(2.4)) + L('M62 180Q92 186 122 180', dk(j, 0.3), 2) + P(rr(80, 192, 24, 18, 5), '#2fa8a0', sw(2)) + F('M84 207L90 198L94 203L97 199L101 207Z', '#fff');
    },
  };
  // won from the Wise Elder: shining hero armor
  TOP['hero-armor'] = {
    c: '#8fa3c9',
    sl: '#6f84ad',
    cf: GOLD,
    aura: [92, 196, 62, 52],
    fx: [[70, 176], [114, 206]],
    fr() {
      return P('M66 162Q92 150 118 162L114 196Q92 206 70 196Z', '#c9d4ea', sw(2.4)) + P('M92 162L92 202', 'none', ' stroke="' + dk('#8fa3c9', 0.35) + '" stroke-width="2"') +
        P(star5(92, 180, 9, 4), GOLD, sw(2)) + L('M70 214Q92 220 114 214', GOLD, 3) + F('M72 166Q80 160 88 162Q80 168 74 176Z', '#fff', 0.55);
    },
    bk() {
      return P('M66 162Q92 150 118 162L114 200Q92 208 70 200Z', '#c9d4ea', sw(2.4)) + L('M70 214Q92 220 114 214', GOLD, 3);
    },
  };
  TOP['fig-jacket'] = {
    c: '#71ad3e',
    cf: '#8b4fa8',
    fx: [[72, 176], [110, 214]],
    fr() {
      const f = '#71ad3e',
        pu = '#8b4fa8';
      return (
        P('M67 157Q92 182 117 157L119 165Q92 192 65 165Z', dk(f, 0.14), sw(2.4)) +
        L('M92 178L92 230', dk(f, 0.4), 2.2) + [189, 205, 221].map((y) => E(92, y, 5.2, 2.4, '#d1934f', sw(1.8))).join('') +
        P('M107 190C113 193 115 201 113 205C111 210 103 210 101 205C99 201 101 193 107 190Z', pu, sw(2)) + F('M107 190Q104 184 110 184Q111 188 107 190Z', '#3f8a2a') + CF(104.5, 197, 1.6, '#fff', 0.7) +
        F('M71 168C71 162 74 159 78 159C77 172 75 188 73 200C71 190 70 178 71 168Z', '#fff', 0.45)
      );
    },
    bk() {
      const f = '#71ad3e';
      return S('M67 156Q92 147 117 156Q123 188 92 198Q61 188 67 156Z', f, 'M104 151Q116 153 117 156Q123 188 92 198Q110 182 104 151Z') + F('M74 160Q92 154 110 160Q112 181 92 188Q72 181 74 160Z', dk(f, 0.32)) +
        P('M92 206C98 209 100 217 98 221C96 226 88 226 86 221C84 217 86 209 92 206Z', '#8b4fa8', sw(2));
    },
  };
  TOP['star-jacket'] = {
    c: '#4c52cc',
    cf: GOLD,
    fx: [[72, 178], [112, 206], [100, 166]],
    fr() {
      const st = [[74, 182, 5.6], [111, 174, 4.6], [114, 210, 5.6], [72, 213, 4.4], [101, 196, 3.4], [82, 198, 2.8]];
      return DL('M70 157Q92 172 114 157', GOLD, 3.4) + L('M92 167L92 230', GOLD, 2.8) + st.map((s) => P(star5(s[0], s[1], s[2]), GOLD, sw(1.8))).join('') + F('M71 168C71 162 74 159 78 159C77 172 75 188 73 200C71 190 70 178 71 168Z', '#fff', 0.35);
    },
    bk() {
      const st = [[70, 174, 4.4], [114, 176, 5], [72, 214, 4.6], [114, 214, 3.6]];
      return S(star5(92, 192, 17, 8), GOLD, null, star5(88, 186, 5, 2.4)) + st.map((s) => P(star5(s[0], s[1], s[2]), GOLD, sw(1.8))).join('');
    },
  };
  TOP['golden-jacket'] = {
    c: '#ffc83d',
    cf: '#fff8e6',
    fx: [[70, 178], [116, 210], [108, 168], [76, 218]],
    aura: [92, 196, 62, 56],
    fr() {
      const w = '#fff8e6',
        half = P('M76 152L92 166L84 175L68 157Z', w, sw(2.4));
      return (
        F('M60.3 222.5L123.7 222.5L124 222C124 228 120 231 114 231L70 231C64 231 60 228 60 222Z', w) + P(TORSO, 'none') +
        P('M86 162L98 162L99 231L85 231Z', '#ff8a3d', sw(2.4)) + half + G(half, MIR) +
        [180, 198, 216].map((y) => ball(92, y, 3.3, 3.3, '#fff3b0', { sh: false })).join('') +
        P(raysD(110, 187, 6.4, 11.5, 8, 15), '#ff8a3d', sw(1.6)) + ball(110, 187, 6.4, 6.4, '#fff3b0', { sh: false }) +
        F('M71 168C71 162 74 159 78 159C77 172 75 188 73 200C71 190 70 178 71 168Z', '#fff', 0.5)
      );
    },
    bk() {
      return F('M60.3 222.5L123.7 222.5L124 222C124 228 120 231 114 231L70 231C64 231 60 228 60 222Z', '#fff8e6') + P(TORSO, 'none') + P('M70 155Q92 168 114 155L115 162Q92 176 69 162Z', '#fff8e6', sw(2.4)) +
        P(raysD(92, 194, 11, 20, 12, 12), '#ff8a3d', sw(1.8)) + ball(92, 194, 11, 11, '#fff3b0', { sh: false });
    },
  };
  // the torso narrows to the top: its left and right edge at height y (for stripes that stay inside it)
  const torsoX = (y) => [66 - ((y - 162) * 6) / 60, 118 + ((y - 162) * 6) / 60];
  TOP['astro-suit'] = {
    c: '#f1f4fa',
    cf: '#ff8a3d',
    fr: () => P(rr(80, 170, 24, 18, 4), '#c9d2e3', sw(2)) + CF(86, 176, 2.4, '#ef4b4b') + CF(92, 176, 2.4, '#ffd23f') + CF(98, 176, 2.4, '#3fd08a') + F(rr(84, 182, 16, 3, 1.4), '#5c6680') +
      C(108, 168, 6, '#3f7fe0', sw(2)) + P(star5(108, 168, 3.6), '#fff', sw(1)) + L('M61 212L123 212', '#c9d2e3', 3.4) + L('M92 152L92 230', '#d4dbe8', 1.6),
    bk: () => S(rr(68, 160, 48, 52, 8), '#d4dbe8', rr(104, 160, 12, 52, 6)) + L('M76 172L108 172M76 182L108 182', '#8d97b0', 2) + CF(84, 198, 3, '#3fd08a') + CF(100, 198, 3, '#ef4b4b'),
  };
  TOP['thobe'] = {
    c: '#f7f3ea',
    fr() {
      // a long robe over the legs, with a little collar and buttons
      const robe = 'M60 220L55 276Q92 283 129 276L124 220Z';
      return S(robe, '#f7f3ea', 'M110 220L124 220L129 276Q122 278 114 279Q114 248 110 220Z') + P('M84 152Q92 162 100 152L100 158Q92 167 84 158Z', '#e6dcc6', sw(2)) + L('M92 160L92 200', '#d9cfb8', 1.8) + [170, 182, 194].map((y) => C(92, y, 1.8, '#d9cfb8', sw(1))).join('');
    },
    bk() {
      return S('M60 220L55 276Q92 283 129 276L124 220Z', '#f7f3ea', 'M110 220L124 220L129 276Q122 278 114 279Q114 248 110 220Z') + L('M80 156Q92 162 104 156', '#d9cfb8', 2);
    },
  };
  TOP['hoodie'] = {
    c: '#8a63d2',
    fr: () => P('M72 196L112 196L116 222L68 222Z', dk('#8a63d2', 0.12), sw(2)) + L('M86 158L84 180M98 158L100 180', '#ffffff', 2) + CF(84, 181, 1.8, '#fff') + CF(100, 181, 1.8, '#fff'),
    bk: () => S('M68 156Q92 144 116 156Q118 176 92 182Q66 176 68 156Z', dk('#8a63d2', 0.08), 'M104 150Q116 154 116 156Q118 176 92 182Q108 172 104 150Z') + F('M76 158Q92 152 108 158Q108 170 92 174Q76 170 76 158Z', dk('#8a63d2', 0.3)),
  };
  TOP['striped-tee'] = {
    c: '#ffffff',
    sl: '#ff7a59',
    fr() {
      let o = '';
      for (let y = 166; y < 228; y += 14) {
        const a = torsoX(y),
          b = torsoX(y + 6);
        o += F('M' + n(a[0]) + ' ' + y + 'L' + n(a[1]) + ' ' + y + 'L' + n(b[1]) + ' ' + (y + 6) + 'L' + n(b[0]) + ' ' + (y + 6) + 'Z', '#ff7a59');
      }
      return o;
    },
  };
  TOP['striped-tee'].bk = TOP['striped-tee'].fr;
  // a polo shirt (surprise gift): a white collar, a short button strip and white cuffs
  TOP['polo-shirt'] = {
    c: '#3fbf7f',
    cf: '#f4ecdc',
    fr() {
      const c = '#3fbf7f',
        half = P('M80 152L92 160L85 168L73 156Z', '#f4ecdc', sw(2.4));
      return P(rr(88.4, 158, 7.2, 24, 2.6), lt(c, 0.22), sw(2)) + C(92, 166.5, 1.9, '#f4ecdc', sw(1.4)) + C(92, 175, 1.9, '#f4ecdc', sw(1.4)) + half + G(half, MIR) +
        P('M104 184L116 184L116 194Q110 198 104 194Z', dk(c, 0.1), sw(1.8)) + F('M71 168C71 162 74 159 78 159C77 172 75 188 73 200C71 190 70 178 71 168Z', '#fff', 0.35);
    },
    bk: () => P('M71 154Q92 165 113 154L114 161Q92 173 70 161Z', '#f4ecdc', sw(2.4)) + L('M62 221Q92 226 122 221', dk('#3fbf7f', 0.25), 1.8),
  };
  // (v2.12.4) more everyday tops
  const tband = (y, h, c) => { const a = torsoX(y), b = torsoX(y + h); return F('M' + n(a[0]) + ' ' + y + 'L' + n(a[1]) + ' ' + y + 'L' + n(b[1]) + ' ' + (y + h) + 'L' + n(b[0]) + ' ' + (y + h) + 'Z', c); };
  TOP['raglan-tee'] = {
    c: '#f6f6f8',
    sl: '#3d7be0',
    fr: () => L('M70 156L82 172M114 156L102 172', '#3d7be0', 4) + C(92, 190, 9, '#3d7be0', sw(2)) + P(star5(92, 190.6, 5.6, 2.6), '#ffd23f', sw(1.4)),
    bk: () => L('M70 156L82 172M114 156L102 172', '#3d7be0', 4),
  };
  TOP['rugby-shirt'] = {
    c: '#2f5fb8',
    fr() {
      const half = P('M80 152L92 160L85 168L73 156Z', '#f6f6f8', sw(2.4));
      return tband(176, 8, '#ffd23f') + tband(204, 8, '#ffd23f') + P(rr(88.6, 158, 6.8, 16, 2.4), '#f6f6f8', sw(1.8)) + CF(92, 166, 1.6, '#2f5fb8') + half + G(half, MIR);
    },
    bk: () => tband(176, 8, '#ffd23f') + tband(204, 8, '#ffd23f') + P('M71 154Q92 165 113 154L114 161Q92 173 70 161Z', '#f6f6f8', sw(2.4)),
  };
  TOP['zip-hoodie'] = {
    c: '#ff8a3d',
    fr: () => L('M92 158L92 229', '#e8e2d6', 3) + L('M92 160L92 227', dk('#ff8a3d', 0.35), 0.9, ' stroke-dasharray="1.6 1.6"') + P(rr(89.6, 186, 4.8, 7, 1.6), '#c9d2e3', sw(1.4)) +
      P('M70 204L86 204L86 222L72 222Z', dk('#ff8a3d', 0.12), sw(1.8)) + P('M98 204L114 204L112 222L98 222Z', dk('#ff8a3d', 0.12), sw(1.8)) + L('M84 158L82 176M100 158L102 176', '#ffffff', 1.8),
    bk: () => S('M68 156Q92 144 116 156Q118 176 92 182Q66 176 68 156Z', dk('#ff8a3d', 0.08)) + L('M62 221Q92 226 122 221', dk('#ff8a3d', 0.25), 1.8),
  };
  TOP['denim-jacket'] = {
    c: '#5b86c9',
    sl: '#5b86c9',
    cf: '#4a72b0',
    fr() {
      const pk = (x) => P(rr(x - 8, 170, 16, 14, 2.4), dk('#5b86c9', 0.08), sw(1.8)) + P('M' + (x - 8) + ' 170L' + (x + 8) + ' 170L' + (x + 8) + ' 175L' + x + ' 178L' + (x - 8) + ' 175Z', dk('#5b86c9', 0.15), sw(1.6)) + CF(x, 176, 1.4, '#e0a21f');
      return L('M92 156L92 230', dk('#5b86c9', 0.3), 1.8) + [166, 184, 202, 218].map((y) => CF(95.6, y, 1.7, '#e0a21f')).join('') + pk(78) + pk(106) +
        P('M78 152L92 162L84 168L70 156Z', '#4a72b0', sw(2.2)) + P('M106 152L92 162L100 168L114 156Z', '#4a72b0', sw(2.2)) + L('M62 214L122 214', '#e8c77a', 1.2, ' stroke-dasharray="2 2"');
    },
    bk: () => L('M66 172Q92 178 118 172', dk('#5b86c9', 0.3), 1.8) + L('M66 172Q92 178 118 172', '#e8c77a', 1, ' stroke-dasharray="2 2"') + L('M62 214L122 214', '#e8c77a', 1.2, ' stroke-dasharray="2 2"'),
  };
  TOP['knit-sweater'] = {
    c: '#3fae6a',
    fr() {
      let z = 'M' + n(torsoX(180)[0] + 2) + ' 186';
      for (let x = torsoX(180)[0] + 2, k = 0; x < torsoX(180)[1] - 2; x += 5, k++) z += 'L' + n(x + 5) + ' ' + (k % 2 ? 186 : 180);
      return tband(176, 16, '#f6f6f8') + L(z, '#e8434a', 2.2) + [70, 80, 90, 100, 110].map((x) => L('M' + x + ' 222L' + x + ' 230', dk('#3fae6a', 0.25), 1.4)).join('');
    },
    bk: () => tband(176, 16, '#f6f6f8') + [70, 80, 90, 100, 110].map((x) => L('M' + x + ' 222L' + x + ' 230', dk('#3fae6a', 0.25), 1.4)).join(''),
  };
  // (v2.12.5) for girls: a ruffle blouse (a frilled collar and a little bow) and a pastel cardigan with flower buttons
  TOP['ruffle-blouse'] = {
    c: '#ffd6e6',
    cf: '#ffffff',
    fr: () => S(bumps(ellPts(92, 154, 22, 10, 10, 170, 8), false, 0.7) + 'Z', '#ffffff') + G(S('M0 0L-7 -4Q-9 0 -7 4Z', '#ff7aa8') + S('M0 0L7 -4Q9 0 7 4Z', '#ff7aa8') + CF(0, 0, 2, '#e8559a'), ' transform="translate(92 168)"') +
      [186, 202, 218].map((y) => C(92, y, 1.6, '#ffffff', sw(1))).join(''),
    bk: () => S(bumps(ellPts(92, 156, 22, 8, 190, 350, 8), false, 0.7) + 'Z', '#ffffff'),
  };
  TOP['pastel-cardigan'] = {
    c: '#d9c8ff',
    fr: () => S('M84 154L100 154L96 230L88 230Z', '#ffffff') + L('M88 156L86 230M96 156L98 230', dk('#d9c8ff', 0.25), 1.6) +
      [174, 194, 214].map((y) => [0, 72, 144, 216, 288].map((a) => CF(n(84 + 2.4 * Math.cos((a * Math.PI) / 180)), n(y + 2.4 * Math.sin((a * Math.PI) / 180)), 1.6, '#ff9fcf')).join('') + CF(84, y, 1.2, '#ffd23f')).join('') +
      L('M62 222L80 222M104 222L122 222', dk('#d9c8ff', 0.2), 1.4),
    bk: () => L('M62 222L122 222', dk('#d9c8ff', 0.2), 1.4),
  };
  // (v2.12.6) a flower dress: a round white collar and little flowers all over
  TOP['flower-dress'] = {
    c: '#fff1a8',
    sl: '#fff1a8',
    fr: () => [[72, 182], [88, 196], [106, 178], [110, 210], [76, 214], [96, 222], [118, 196], [66, 200]].map(([x, y], j) => flower5(x, y, 2.6, ['#ff8fbf', '#b48cff', '#7fd8ff'][j % 3])).join('') +
      S('M74 154Q74 166 92 166Q92 156 92 154Z', '#ffffff') + S('M110 154Q110 166 92 166Q92 156 92 154Z', '#ffffff'),
    bk: () => [[72, 182], [96, 196], [110, 214], [80, 216], [114, 182]].map(([x, y], j) => flower5(x, y, 2.6, ['#ff8fbf', '#b48cff', '#7fd8ff'][j % 3])).join(''),
  };
  // (v2.14.0) the picture detective's coat: a tan trench coat, two rows of buttons, a belt with a buckle
  TOP['detective-coat'] = {
    c: '#c9a36b',
    cf: '#b08a52',
    fr: () => P('M76 152L92 166L84 178L68 158Z', '#b08a52', sw(2.2)) + P('M108 152L92 166L100 178L116 158Z', '#b08a52', sw(2.2)) + L('M92 166L96 230', dk('#c9a36b', 0.3), 1.6) +
      [176, 190].map((y) => CF(84, y, 2, '#5a3a2a') + CF(102, y, 2, '#5a3a2a')).join('') + tband(203, 7, '#a07a44') + S(rr(86, 201.5, 12, 10, 2), '#e0b84a') + F(rr(89.5, 204.5, 5, 4, 1), '#a07a44'),
    bk: () => S('M66 160Q92 170 118 160L120 176Q92 184 64 176Z', dk('#c9a36b', 0.06)) + tband(203, 7, '#a07a44') + L('M92 210L92 230', dk('#c9a36b', 0.3), 1.6),
  };
  // (v2.13.8) a varsity jacket, a puffy jacket, a number 7 jersey, a rocket tee; for girls a heart sweater and a
  // pinafore dress over a white shirt
  TOP['varsity-jacket'] = {
    c: '#2d3f8f',
    sl: '#f4ecdc',
    cf: '#2d3f8f',
    fr: () => L('M92 160L92 230', dk('#2d3f8f', 0.35), 1.6) + [170, 184, 198].map((y) => CF(95.4, y, 1.8, '#f4ecdc')).join('') + tband(210, 3.6, '#f4ecdc') + tband(217, 3.6, '#f4ecdc') +
      P('M72 153Q92 170 112 153L113 159Q92 176 71 159Z', '#f4ecdc', sw(2)) + L('M72 156Q92 173 112 156', '#2d3f8f', 1.4) + C(108, 176, 8, '#ffd23f', sw(2)) + P(star5(108, 176.6, 5.4, 2.4), '#ef4b4b', sw(1.2)),
    bk: () => tband(210, 3.6, '#f4ecdc') + tband(217, 3.6, '#f4ecdc') + P('M72 154Q92 166 112 154L113 159Q92 171 71 159Z', '#f4ecdc', sw(2)) + C(92, 186, 13, '#ffd23f', sw(2.2)) + P(star5(92, 187, 9, 4), '#ef4b4b', sw(1.4)),
  };
  const quilt = (c) => [174, 192, 210].map((y) => L('M' + n(torsoX(y)[0] + 1) + ' ' + y + 'Q92 ' + (y + 5) + ' ' + n(torsoX(y)[1] - 1) + ' ' + y, dk(c, 0.28), 1.8)).join('');
  TOP['puffer-jacket'] = {
    c: '#ff9a3d',
    fr: () => quilt('#ff9a3d') + L('M92 158L92 229', '#e8e2d6', 2.6) + P(rr(89.6, 172, 4.8, 8, 1.6), '#c9d2e3', sw(1.4)) + S('M74 148Q92 156 110 148L112 160Q92 168 72 160Z', dk('#ff9a3d', 0.08)) + L('M92 155L92 166', '#e8e2d6', 2.2),
    bk: () => quilt('#ff9a3d') + S('M74 148Q92 156 110 148L112 160Q92 168 72 160Z', dk('#ff9a3d', 0.08)),
  };
  const seven = (y, k) => { const d = 'M' + n(92 - 8 * k) + ' ' + y + 'L' + n(92 + 8 * k) + ' ' + y + 'L' + n(92 - 2 * k) + ' ' + n(y + 26 * k); return L(d, INK, 8.6 * k) + L(d, '#ffffff', 5 * k); };
  TOP['sports-jersey'] = {
    c: '#1fa56a',
    cf: '#ffffff',
    fr: () => S('M78 152L92 169L106 152L100 152L92 162L84 152Z', '#ffffff') + seven(180, 0.8) + tband(222, 3, '#ffffff'),
    bk: () => P('M74 153Q92 162 110 153L111 158Q92 168 73 158Z', '#ffffff', sw(2)) + seven(172, 1.2) + tband(222, 3, '#ffffff'),
  };
  const rocketPrint = () => [[72, 172], [113, 168], [70, 208], [115, 210], [110, 190]].map(([x, y]) => F(star5(x, y, 2.8, 1.2), '#ffd23f')).join('') +
    F('M86 197Q92 214 98 197Z', '#ffb03d') + S('M82 188L75 201L83 198Z', '#ef4b4b') + S('M102 188L109 201L101 198Z', '#ef4b4b') + S('M92 164Q103 175 102 198L82 198Q81 175 92 164Z', '#f4f4f8', 'M92 164Q103 175 102 198L95 198Q97 176 92 164Z') + C(92, 182, 4.2, '#7fd8ff', sw(1.6));
  TOP['rocket-tee'] = {
    c: '#2b3a6b',
    fr: rocketPrint,
    bk: () => [[74, 176], [108, 172], [90, 196], [72, 212], [112, 208]].map(([x, y]) => F(star5(x, y, 2.8, 1.2), '#ffd23f')).join(''),
  };
  const ribs = (c) => L('M64 218L120 218', dk(c, 0.22), 1.4) + [68, 74, 80, 86, 92, 98, 104, 110, 116].map((x) => L('M' + x + ' 219.5L' + x + ' 229', dk(c, 0.2), 1.2)).join('');
  TOP['heart-sweater'] = {
    c: '#ffb3cf',
    fr: () => S(heartD(92, 186, 4.2), '#ff5d8f') + CF(84, 179, 2.6, '#ffffff', 0.6) + ribs('#ffb3cf'),
    bk: () => ribs('#ffb3cf'),
  };
  const SKIRT = 'M' + n(torsoX(190)[0]) + ' 190L' + n(torsoX(190)[1]) + ' 190L124 222C124 228 120 231 114 231L70 231C64 231 60 228 60 222Z';
  TOP['pinafore-dress'] = {
    c: '#ffffff',
    cf: '#e8dff8',
    fr: () => P('M80 168L84 168L80 152L75 152Z', '#b9a2f0', sw(2)) + P('M100 168L104 168L109 152L104 152Z', '#b9a2f0', sw(2)) + S(rr(78, 166, 28, 28, 3), '#b9a2f0') + S(SKIRT, '#b9a2f0', 'M106 190L' + n(torsoX(190)[1]) + ' 190L124 222C124 228 120 231 114 231L104 231Q112 210 106 190Z') +
      S(heartD(92, 179, 1.7), '#ff8fbf') + CF(82, 170, 1.8, '#ffd23f') + CF(102, 170, 1.8, '#ffd23f') + L('M66 224Q92 228 118 224', '#ffffff', 1.4, ' stroke-dasharray="3 2"'),
    bk: () => L('M76 154L102 192', INK, 7) + L('M76 154L102 192', '#b9a2f0', 4.4) + L('M108 154L82 192', INK, 7) + L('M108 154L82 192', '#b9a2f0', 4.4) + S(SKIRT, '#b9a2f0') + L('M66 224Q92 228 118 224', '#ffffff', 1.4, ' stroke-dasharray="3 2"'),
  };
  Object.keys(TOP).forEach((id) => {
    const t = TOP[id];
    t.sl = t.sl || t.c;
    t.cf = t.cf || lt(t.c, 0.32);
    ART[id] = { top: t, box: [24, 146, 160, 236], fx: t.fx, aura: t.aura };
  });
  ART['green-vest'].top.sl = '#7cc8f5';

  /* ---------- pants ---------- */
  ART['basic-pants'] = { pants: '#3d5a99', box: [44, 202, 140, 286] };
  ART['astro-pants'] = { pants: '#e6ebf3', box: [44, 202, 140, 286] };
  // v2.8.4: pants with a detail drawn on each leg (leg(): the left leg; the right one is its mirror)
  ART['cargo-pants'] = { pants: '#8d8a4f', box: [44, 202, 140, 286], leg: () => S(rr(69.6, 236, 9.4, 12, 2.2), '#76733f') + L('M70 240.4L79 240.4', '#5f5c31', 1.6) };
  ART['track-pants'] = { pants: '#3a4a8f', box: [44, 202, 140, 286], leg: () => L('M72.4 223L71.8 264', '#ffffff', 2.8) };
  ART['patch-jeans'] = { pants: '#5b86c9', box: [44, 202, 140, 286], leg: () => S(rr(75.5, 239, 11, 10, 2.6), '#f2b866') + P(rr(77.4, 240.9, 7.2, 6.2, 1.6), 'none', ' stroke="#ffffff" stroke-width="1" stroke-dasharray="2 1.6"') + L('M84 222L83.4 234', '#4670ad', 1.4) };
  // (v2.12.4) a star on the knee; a zip pocket on the thigh
  ART['star-pants'] = { pants: '#2f3a92', box: [44, 202, 140, 286], leg: () => P(star5(79, 246, 5.4, 2.4), '#ffd23f', sw(1.4)) };
  ART['zip-pants'] = { pants: '#55566a', box: [44, 202, 140, 286], leg: () => L('M71 228L84 226', '#c9d2e3', 2.2) + P(rr(82.6, 225, 3.2, 6, 1.2), '#c9d2e3', sw(1.2)) + L('M71 252L86 252', dk('#55566a', 0.3), 1.4) };
  ART['floral-pants'] = { pants: '#bfe3d8', box: [44, 202, 140, 286], leg: () => [[76, 226, '#ff8fbf'], [83, 244, '#b48cff'], [74, 262, '#ffd23f'], [82, 214, '#ffffff']].map(([x, y, c]) => [0, 72, 144, 216, 288].map((a) => CF(n(x + 2.2 * Math.cos((a * Math.PI) / 180)), n(y + 2.2 * Math.sin((a * Math.PI) / 180)), 1.5, c)).join('') + CF(x, y, 1, '#fff3b0')).join('') }; // (v2.12.5)
  ART['joggers'] = { pants: '#8a9ad6', box: [44, 202, 140, 286], leg: () => S(rr(70, 257, 21.4, 7.4, 3.4), '#6f7fbd') + L('M75 258.6L75 263M80.6 258.6L80.6 263M86.2 258.6L86.2 263', '#5a69a3', 1.2) };
  // (v2.13.8) camo, corduroy, a glowing stripe; for girls little hearts and a rainbow hem
  ART['camo-pants'] = { pants: '#7d8a52', box: [44, 202, 140, 286], leg: () => F('M72 228Q77 221 84 226Q87 232 79 233Q71 233 72 228Z', '#5b6838') + F('M80 244Q87 239 90 247Q87 254 81 251Z', '#a6b077') + F('M71 258Q77 253 83 259Q79 266 72 264Z', '#5b6838') + F('M83 212Q89 210 90 217Q86 221 83 217Z', '#a6b077') + F('M72 243Q75 240 77 244Q75 248 72 246Z', '#4a5530') };
  ART['cord-pants'] = { pants: '#b0703e', box: [44, 202, 140, 286], leg: () => L('M73.4 214L72.8 264M78 212L77.6 266M82.6 212L82.4 266M87.2 214L87.4 264', dk('#b0703e', 0.2), 1.2) };
  ART['neon-pants'] = { pants: '#24222e', box: [44, 202, 140, 286], leg: () => glowAt(72.2, 243, 5, 22, '#3fffb0') + L('M72.4 223L71.8 264', '#3fffb0', 2.8) };
  ART['heart-pants'] = { pants: '#c6b4ea', box: [44, 202, 140, 286], leg: () => [[77, 224], [85, 238], [76, 252], [84, 263]].map(([x, y]) => F(heartD(x, y, 1.1), '#ff7aa8')).join('') };
  ART['rainbow-pants'] = { pants: '#f4ecdc', box: [44, 202, 140, 286], leg: () => [['#ff7a7a', 246], ['#ffd23f', 251], ['#7fd8a0', 256], ['#7fb8ff', 261]].map(([c, y]) => F('M70.4 ' + y + 'L91.2 ' + y + 'L91.2 ' + (y + 5) + 'L70.4 ' + (y + 5) + 'Z', c)).join('') };
  /* Starter colors: the comfy shirt and pants come in a few soft everyday colors (look.tee, look.legs), so no
     two explorers start out the same. None of them is a prize color: the prizes are bright hue turns. */
  const TEES = ['#7cc8f5', '#f3e6cc', '#c3c8d4', '#a9c79f', '#f7b2cf'];
  const LEGS = ['#3d5a99', '#ae9466', '#55566a', '#7d9fd4', '#c6b4ea', '#9fd8c4'];
  const FEET = ['#8f5b3a', '#f4a3c0', '#c6b4ea']; // the comfy shoes (look.feet, v2.7.2)
  // the pastel ones (a pink shirt, lavender and mint pants, pink and lilac shoes): anyone can pick them; new
  // explorers are given one of the classic colors to start
  const PASTEL = { tee: [4], legs: [4, 5], feet: [1, 2] };
  TEES.forEach((c, k) => {
    if (!k) return;
    ART['basic-shirt~' + k] = Object.assign({}, ART['basic-shirt'], { top: Object.assign({}, ART['basic-shirt'].top, { c, sl: c, cf: lt(c, 0.32) }) });
    BYID['basic-shirt~' + k] = Object.assign({}, BYID['basic-shirt'], { id: 'basic-shirt~' + k });
  });
  LEGS.forEach((c, k) => {
    if (!k) return;
    ART['basic-pants~' + k] = Object.assign({}, ART['basic-pants'], { pants: c });
    BYID['basic-pants~' + k] = Object.assign({}, BYID['basic-pants'], { id: 'basic-pants~' + k });
  });
  // the comfy clothes in this explorer's own starter colors
  const starterOf = (id, look) => {
    const l = normLook(look);
    return id === 'basic-shirt' && l.tee ? 'basic-shirt~' + l.tee : id === 'basic-pants' && l.legs ? 'basic-pants~' + l.legs : id === 'basic-shoes' && l.feet ? 'basic-shoes~' + l.feet : id;
  };

  /* ---------- shoes: drawn for the viewer-left foot, mirrored for the other ---------- */
  const SHOE = Object.create(null);
  const SOLE = 'M63.6 285L94.4 285L94.4 287C94.4 290 92.4 292 89.4 292L68 292C65 292 63.6 290 63.6 287Z';
  const comfyShoe = (c) => () => {
    const d = 'M64 286C62 276 68 270 78 270C88 270 94 274 94 282L94 287C94 290 92 292 89 292L68 292C65 292 64 290 64 286Z';
    return F(d, c) + F(SOLE, dk(c, 0.35)) + EF(73, 275, 5, 2.4, '#fff', 0.45) + CF(84, 276, 1.6, lt(c, 0.4)) + P(d, 'none');
  };
  FEET.forEach((c, k) => {
    SHOE['basic-shoes' + (k ? '~' + k : '')] = comfyShoe(c);
    if (k) BYID['basic-shoes~' + k] = Object.assign({}, BYID['basic-shoes'], { id: 'basic-shoes~' + k });
  });
  const BOOT = (top) => 'M63.6 287C62 279 66 274 68.4 272L68 ' + (top + 5) + 'Q68 ' + top + ' 73 ' + top + 'L87.5 ' + top + 'Q92.6 ' + top + ' 92.6 ' + (top + 5) + 'L92.4 271C95 273.5 95.6 278 95.6 284L95.6 287C95.6 290 93.6 292 90.6 292L68 292C65 292 63.6 290 63.6 287Z';
  SHOE['trail-boots'] = () => {
    const c = '#c98d4e',
      d = BOOT(252);
    return F(d, c) + F('M84 252L87.5 252Q92.6 252 92.6 257L92.4 271C95 273.5 95.6 278 95.6 284L88 284C88 276 86 264 84 252Z', dk(c, 0.18)) + F(SOLE.replace(/94\.4/g, '95.6'), '#5a3a28') +
      F('M68 259L68 257Q68 252 73 252L87.5 252Q92.6 252 92.6 257L92.6 259Z', '#8a5a33') + L('M74 263L86 267M86 263L74 267M74 270L86 274M86 270L74 274', '#ff5d5d', 1.8) + EF(72, 279, 3, 2, '#fff', 0.4) + P(d, 'none') + L('M68 259L92.6 259', INK, 2);
  };
  SHOE['rain-boots'] = () => {
    const c = '#3d8de8',
      d = BOOT(246);
    return F(d, c) + F('M84 246L87.5 246Q92.6 246 92.6 251L92.4 271C95 273.5 95.6 278 95.6 284L88 284C88 276 86 262 84 246Z', dk(c, 0.2)) + F(SOLE.replace(/94\.4/g, '95.6'), '#23447a') +
      F('M68 254L68 251Q68 246 73 246L87.5 246Q92.6 246 92.6 251L92.6 254Z', '#ffd23f') + F(rr(71, 258, 4, 16, 2), '#fff', 0.6) + CF(73, 278, 1.6, '#fff', 0.6) + P(d, 'none') + L('M68 254L92.6 254', INK, 2);
  };
  SHOE['gallop-boots'] = () => {
    const c = '#b4532e',
      d = 'M63 287C61 278 66 273 68 271L67.6 248Q67.6 241 73 241L88 241Q93.6 241 93.6 248L92.6 270C95.6 273 96.6 278 96.6 284L96.6 287C96.6 290 94.6 292 91.6 292L67.6 292C64.6 292 63 290 63 287Z';
    return F(d, c) + F('M85 241L88 241Q93.6 241 93.6 248L92.6 270C95.6 273 96.6 278 96.6 284L89 284C89 272 88 256 85 241Z', dk(c, 0.2)) + F('M63 285L96.6 285L96.6 287C96.6 290 94.6 292 91.6 292L67.6 292C64.6 292 63 290 63 287Z', '#5a2e1e') +
      F(rr(70.5, 256, 3.6, 13, 1.8), '#fff', 0.55) + P(d, 'none') + P('M66.6 240Q80 237 94.6 240L94 252Q80 256 67.4 252Z', '#f0a85a') + P(rr(67, 266, 26.6, 5.6, 2.4), dk(c, 0.4), sw(1.6)) + P(rr(76.6, 264, 7.6, 9.6, 2), GOLD, sw(1.8)) + F(rr(78.8, 266.2, 3.2, 5.2, 1), dk(c, 0.4));
  };
  SHOE['comfy-sneakers'] = () => {
    const d = 'M63.6 284C62 274 69 268 78 268C88 268 94.6 273 94.6 281L94.6 284Z',
      so = 'M62.6 282.6L95.6 282.6L95.6 287C95.6 290 93.6 292 90.6 292L67 292C64 292 62.6 290 62.6 287Z';
    return S(d, '#ffffff', 'M86 269C91 271 94.6 275 94.6 281L94.6 284L88 284C89 278 88 273 86 269Z') + S(so, '#7cc8ff') + L('M62.6 287.4L95.6 287.4', '#fff', 1.6, ' opacity=".7"') +
      P(cloudD(80.5, 280, 13, 5.5, 3), '#ff9fcf', sw(1.6)) + L('M72 272.5L82 271.5M73.5 276.5L83.5 275.5', '#7cc8ff', 2) + EF(70, 276, 2.4, 1.6, '#e8eeff');
  };
  SHOE['cloud-boots'] = () => {
    const pts = [[63.6, 284], [62.6, 273], [65.6, 262], [69.6, 251], [80.6, 246.6], [91, 250], [94, 260], [94.6, 270], [97, 280], [96, 284]],
      d = bumps(pts, false, 0.6) + 'Z',
      so = 'M62.6 282.6L97.4 282.6L97.4 287C97.4 290 95.4 292 92.4 292L67 292C64 292 62.6 290 62.6 287Z';
    return S(d, '#ffffff', 'M88 250Q93 252 94 260L94.6 270L97 280L96 284L88 284Q92 266 88 250Z') + S(so, '#9cc8ff') + CF(73, 258, 3, '#fff', 0.9) + P(star5(80, 268, 5), GOLD, sw(1.8));
  };
  SHOE['astro-boots'] = () => {
    const c = '#f1f4fa',
      d = BOOT(250);
    return F(d, c) + F('M84 250L87.5 250Q92.6 250 92.6 255L92.4 271C95 273.5 95.6 278 95.6 284L88 284C88 276 86 262 84 250Z', '#d4dbe8') + F(SOLE.replace(/94\.4/g, '95.6'), '#8d97b0') +
      F('M68 262L92.6 262L92.6 268L68 268Z', '#ff8a3d') + P(d, 'none') + L('M68 262L92.6 262M68 268L92.6 268', INK, 1.6);
  };
  /* everyday shoes (surprise gifts) */
  // the skin as rgb(): recolored items (color versions, golden editions) only turn #rrggbb colors, so the foot keeps its skin
  const skinRGB = (c) => 'rgb(' + rgb(c).join(',') + ')';
  // sandals show the foot: shoe(sk) gets the explorer's skin (the icon uses a default one)
  SHOE['sandals'] = (sk) => {
    sk = sk || SKIN[1];
    const c = '#2fbfa6',
      foot = 'M65.6 285C64.2 278 66.6 274 70.2 271.6L71 264L90 264L90.4 271.4C92.2 273.6 92.6 278 92.6 282L92.6 285Z',
      so = 'M62.6 283.4L95.4 283.4L95.4 287.4C95.4 290.4 93.4 292 90.4 292L67.6 292C64.6 292 62.6 290.4 62.6 287.4Z';
    return F(foot, skinRGB(sk)) + F('M85.6 264L90 264L90.4 271.4C92.2 273.6 92.6 278 92.6 282L92.6 285L86.6 285Q88 274 85.6 264Z', skinRGB(dk(sk, 0.12))) + P(foot, 'none') +
      S(so, '#ece4d8', 'M62.6 288.4L95.4 288.4C95.4 290.6 93.4 292 90.4 292L67.6 292C64.6 292 62.6 290.6 62.6 288.4Z') +
      L('M74 283.4Q75 281 77 283.4M78.6 283.4Q79.8 281 81.8 283.4M83.4 283.4Q84.6 281.2 86.4 283.4', skinRGB(dk(sk, 0.3)), 1.2) +
      DL('M68.4 273Q78 276 88.8 273', c, 2.2) + DL('M66.8 281.4Q72 277.2 78 277.6Q84 277.2 90.6 281.4', c, 2.6) + C(78, 277.6, 2.2, '#ece4d8', sw(1.6));
  };
  // rain boots with a flared cuff, a round toe and a little frog face
  SHOE['frog-boots'] = () => {
    const c = '#5cc45a',
      d = 'M63.6 287C62 279 66 275 68.2 272.4L67.8 255Q67 250 64.8 245.6Q79 242.6 95 245.6Q93.4 250 92.8 255L92.6 270.6C96.4 273 97 278 97 284L97 287C97 290 95 292 92 292L68 292C65 292 63.6 290 63.6 287Z';
    return F(d, c) + F('M84 244.2Q90 244.6 95 245.6Q93.4 250 92.8 255L92.6 270.6C96.4 273 97 278 97 284L89 284C89 272 87.6 258 84 244.2Z', dk(c, 0.2)) +
      F('M64.8 245.6Q79 242.6 95 245.6Q94 249 93.4 251.4Q79 248.6 66.2 251.4Q65.6 248 64.8 245.6Z', lt(c, 0.3)) + F(rr(70.6, 256, 3.6, 12, 1.8), '#fff', 0.55) +
      F('M63.4 284.6L97 284.6L97 287C97 290 95 292 92 292L68 292C65 292 63.4 290 63.4 287Z', dk(c, 0.45)) + P(d, 'none') + L('M66.2 251.4Q79 248.6 93.4 251.4', INK, 1.8) +
      C(76, 273, 3.6, '#ffffff', sw(1.6)) + C(85, 273, 3.6, '#ffffff', sw(1.6)) + CF(76.6, 273.4, 1.7, INK) + CF(85.6, 273.4, 1.7, INK) + L('M75 279.4Q80.5 283 86 279.4', INK, 1.6);
  };
  const SHOEFX = { 'gallop-boots': [[80, 266]], 'comfy-sneakers': [[70, 272]], 'cloud-boots': [[66, 252], [92, 262]] };
  // (v2.12.0) high-top sneakers: a colour body, a contrasting toe cap, stripe and collar, white laces
  ITEMS.filter((it) => it.two && it.two[0] === 'hightops').forEach((it) => {
    const [, a, b] = twoOf(it.two[1]);
    SHOE[it.id] = () => {
      const d = BOOT(256);
      return F(d, a) + F('M63.6 287C62 279 66 274 72 272L84 272Q94 273 95.6 281L95.6 287Z', b) + F(SOLE.replace(/94\.4/g, '95.6'), '#f6f6f8') + L('M62.8 286L95.8 286', '#cfd2dc', 1.4) +
        F('M68 263L68 261Q68 256 73 256L87.5 256Q92.6 256 92.6 261L92.6 263Z', b) + L('M72 266L86 266M72 270L86 270M73 274L85 274', '#fff', 2) + L('M70 280Q80 270 92 276', b === '#f6f6f8' ? INK : '#fff', 2) + P(d, 'none') + L('M68 263L92.6 263', INK, 1.8);
    };
  });
  // (v2.12.3) more shoes: light-up sneakers (their soles glow), checkered skate shoes, snow boots, racing sneakers
  const LOW = 'M63.6 284C62 274 69 268 78 268C88 268 94.6 273 94.6 281L94.6 284Z',
    LOW_SOLE = 'M62.6 282.6L95.6 282.6L95.6 287C95.6 290 93.6 292 90.6 292L67 292C64 292 62.6 290 62.6 287Z';
  SHOE['lightup-sneakers'] = () =>
    G(EF(79, 289, 21, 6, '#3fffb0', 0.35), cls('wglow')) + S(LOW, '#2b2340', 'M86 269C91 271 94.6 275 94.6 281L94.6 284L88 284C89 278 88 273 86 269Z') + S(LOW_SOLE, '#ffffff') +
    ['#ff5d9e', '#ffd23f', '#3fffb0', '#5fb2ff'].map((c, j) => F(rr(65 + j * 7.4, 285.4, 6, 3.4, 1.4), c)).join('') + L('M72 272.5L82 271.5M73.5 276.5L83.5 275.5', '#3fffb0', 2) +
    mv(EF(79, 288, 24, 8, '#fff6a8', 0.5) + ['#ff9cc4', '#fff099', '#a8ffe0', '#a8d8ff'].map((c, j) => F(rr(65 + j * 7.4, 285.4, 6, 3.4, 1.4), c)).join(''), 'lightup', null, 0, 0, HID);
  SHOE['skate-shoes'] = () => {
    let ch = '';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if ((r + c) % 2) ch += F(rr(70 + c * 5, 271 + r * 4, 5, 4, 0.6), '#2b2340');
    return S(LOW, '#ffffff', 'M86 269C91 271 94.6 275 94.6 281L94.6 284L88 284C89 278 88 273 86 269Z') + ch + S(LOW_SOLE, '#e8434a') + L('M62.6 287.4L95.6 287.4', '#fff', 1.4, ' opacity=".8"');
  };
  SHOE['snow-boots'] = () => {
    const c = '#8a5a35',
      d = BOOT(250);
    return F(d, c) + F('M84 250L87.5 250Q92.6 250 92.6 255L92.4 271C95 273.5 95.6 278 95.6 284L88 284C88 276 86 262 84 250Z', dk(c, 0.2)) + F(SOLE.replace(/94\.4/g, '95.6'), '#3a2f45') + P(d, 'none') +
      L('M74 262L86 266M86 262L74 266M74 270L86 274', '#ffd23f', 1.8) + S(cloudD(80.3, 256, 30, 10, 4), '#f4f0ea');
  };
  SHOE['racing-sneakers'] = () =>
    S(LOW, '#ffd23f', 'M86 269C91 271 94.6 275 94.6 281L94.6 284L88 284C89 278 88 273 86 269Z') + S(LOW_SOLE, '#ffffff') + L('M62.6 287.4L95.6 287.4', '#3d7be0', 1.6) +
    S('M70 281L76 271L76 276L84 270L78 281L78 277Z', '#3d7be0') + L('M80 272.5L88 272', '#2b2340', 1.8);
  // (v2.12.4) everyday shoes: canvas sneakers (a white toe cap and laces), slip-ons (elastic sides)
  SHOE['canvas-sneakers'] = () =>
    S(LOW, '#e8434a', 'M86 269C91 271 94.6 275 94.6 281L94.6 284L88 284C89 278 88 273 86 269Z') + S('M64 284C63 278 66 274 71 273Q72 280 72 284Z', '#f6f6f8') + S(LOW_SOLE, '#f6f6f8') + L('M62.6 287.4L95.6 287.4', '#e8434a', 1.4) +
    L('M76 271.6L86 270.6M77 275.6L87 274.6', '#f6f6f8', 1.8);
  SHOE['slip-ons'] = () =>
    S(LOW, '#2f3a6b', 'M86 269C91 271 94.6 275 94.6 281L94.6 284L88 284C89 278 88 273 86 269Z') + S(rr(76, 269, 8, 8, 2.6), '#4a5592') + L('M77 271L83 271M77 274L83 274', '#22284d', 1) + S(LOW_SOLE, '#f6f6f8');
  // (v2.12.5) ballet flats: low, rounded, with a little bow
  SHOE['ballet-flats'] = () =>
    S('M64 286C63 279 68 276 78 276C88 276 94 279 94 284L94 287C94 290 92 292 89 292L68 292C65 292 64 290 64 286Z', '#ffc8dd', 'M84 276.5C90 277.5 94 280 94 284L94 287L86 287C87 282 86 279 84 276.5Z') +
    F(SOLE, '#e8a0bc') + S('M78 277L73 274L73 281Z', '#ff7aa8') + S('M78 277L83 274L83 281Z', '#ff7aa8') + CF(78, 277.6, 1.4, '#e8559a');
  // (v2.12.6) sparkle sneakers: lilac, glittering, with a glow
  SHOE['sparkle-sneakers'] = () =>
    G(EF(79, 280, 18, 10, '#ff9fcf', 0.3), cls('wglow')) + S(LOW, '#d9c8ff', 'M86 269C91 271 94.6 275 94.6 281L94.6 284L88 284C89 278 88 273 86 269Z') +
    [[70, 274, '#ff8fbf'], [76, 271, '#ffd23f'], [82, 277, '#7fd8ff'], [74, 280, '#ffffff'], [88, 280, '#ff8fbf'], [86, 273, '#ffffff']].map(([x, y, c]) => CF(x, y, 1.2, c)).join('') + S(LOW_SOLE, '#ffffff') + F(star4(90, 268, 3), '#fff');
  /* (v2.12.1) Seen from behind: the shoe's own outline and colour, a darker heel, a seam up the back and the sole; no
     toe caps, laces or faces (they were drawn on the back too). Sandals: the heel of the foot and a strap round it. */
  function shoeBack(m, sandal) {
    const body = /<path d="([^"]+)" fill="([^"]+)" stroke="none"\/>/.exec(m);
    if (!body) return m;
    const d = body[1],
      c = body[2],
      nums = (d.match(/-?\d+(\.\d+)?/g) || []).map(Number),
      pts = [];
    for (let i = 0; i + 1 < nums.length; i += 2) if (nums[i] > 50 && nums[i] < 110 && nums[i + 1] > 225 && nums[i + 1] < 300) pts.push([nums[i], nums[i + 1]]); // (points of the shoe only, not an arc's radii)
    const top = Math.min(...pts.map((q) => q[1])),
      low = pts.filter((q) => q[1] > 278),
      x0 = Math.min(...low.map((q) => q[0])),
      x1 = Math.max(...low.map((q) => q[0])),
      mid = n((x0 + x1) / 2);
    const sole = 'M' + n(x0 - 0.6) + ' 285L' + n(x1 + 0.6) + ' 285L' + n(x1 + 0.6) + ' 287C' + n(x1 + 0.6) + ' 290 ' + n(x1 - 1.4) + ' 292 ' + n(x1 - 4.4) + ' 292L' + n(x0 + 4) + ' 292C' + n(x0 + 1) + ' 292 ' + n(x0 - 0.6) + ' 290 ' + n(x0 - 0.6) + ' 287Z';
    if (sandal) return F(d, c) + P(d, 'none') + S(sole, '#ece4d8') + DL('M' + n(x0 + 3) + ' 279Q' + mid + ' 284 ' + n(x1 - 3) + ' 279', '#2fbfa6', 2.4);
    const dark = c[0] === '#' ? dk(c, 0.22) : c;
    return F(d, c) + EF(mid, 283, n((x1 - x0) * 0.34), 7, dark) + L('M' + mid + ' ' + n(top + 5) + 'L' + mid + ' 277', dark, 1.6) + P(d, 'none') + S(sole, c[0] === '#' ? dk(c, 0.42) : '#5a4a3a');
  }
  // (v2.17.9) snow boots: a fluffy white cuff, a chunky sole; ice skates: a white boot, laces, a shining blade
  SHOE['fur-boots'] = () => {
    const c = '#5a6b8a',
      d = BOOT(250);
    return F(d, c) + F('M84 250L87.5 250Q92.6 250 92.6 255L92.4 271C95 273.5 95.6 278 95.6 284L88 284C88 276 86 264 84 250Z', dk(c, 0.2)) + F(SOLE.replace(/94\.4/g, '95.6'), '#2b2340') +
      P(d, 'none') + L('M66 286H96', '#c9d2e3', 1.6) + P(bumps([[65, 256], [70, 248], [76, 251], [82, 247], [88, 251], [94, 248], [96, 256]], false, 0.6) + 'L96 260Q80 263 65 260Z', '#ffffff', sw(2));
  };
  SHOE['ice-skates'] = () => {
    const c = '#f4f7fb',
      d = BOOT(248);
    return P('M62 297L98 297Q101 297 100 294', 'none', ' stroke="#8d97b0" stroke-width="3.4"') + L('M70 292L70 297M90 292L90 297', '#8d97b0', 2.6) + F(d, c) + F('M84 248L87.5 248Q92.6 248 92.6 253L92.4 271C95 273.5 95.6 278 95.6 284L88 284C88 276 86 262 84 248Z', '#dfe5ee') +
      F(SOLE.replace(/94\.4/g, '95.6'), '#c9d2e3') + P(d, 'none') + L('M74 256L86 260M86 256L74 260M74 263L86 267M86 263L74 267', '#ff5d9e', 1.8) + L('M64 297L96 297', '#ffffff', 1, ' opacity=".9"');
  };
  Object.keys(SHOE).forEach((id) => (ART[id] = { shoe: (sk, back) => (back ? shoeBack(SHOE[id](sk), id === 'sandals') : SHOE[id](sk)), box: [52, 236, 132, 296], fx: SHOEFX[id] }));

  /* ---------- capes: f = front view (behind the body), b = back view (over the back) ---------- */
  const CAPE_F = 'M70 156L114 156C124 186 138 226 152 262Q142 270 132 264Q122 272 112 266Q102 274 92 268Q82 274 72 266Q62 272 52 264Q42 270 32 262C46 226 60 186 70 156Z';
  const CAPE_B = 'M62 158Q92 150 122 158C128 190 134 226 141 262Q131 270 121 264Q111 272 101 266Q92 273 83 266Q73 272 63 264Q53 270 43 262C50 226 56 190 62 158Z';
  const CAPE_B_SH = 'M106 154Q116 155 122 158C128 190 134 226 141 262Q131 270 121 264Q118 266 114 266C118 230 114 186 106 154Z';
  const CAPE_FOLDS = (c) => L('M75 172Q71 214 68 262', c, 2) + L('M92 170L92 264', c, 2) + L('M109 172Q113 214 116 262', c, 2);
  // (v2.17.9) a snowflake cape (icy blue, snowflakes), a rainbow cape (bands of colour), an ocean wave cape
  ART['snow-cape'] = {
    box: [36, 146, 148, 280],
    fx: [[70, 200], [114, 236]],
    ex(v) {
      const c = '#7fc4f0',
        fl = (pts) => pts.map(([x, y, r]) => L(flakeD(x, y, r), '#ffffff', 2)).join('');
      if (v === 'back') return S(CAPE_B, c, CAPE_B_SH, 'M66 170Q62 200 58 236Q56 200 62 166Z') + CAPE_FOLDS(dk(c, 0.3)) + fl([[76, 192, 8], [108, 222, 9], [78, 246, 6], [112, 182, 5], [96, 256, 5]]);
      return S(CAPE_F, '#cfe9ff', null, null) + fl([[46, 244, 6], [138, 244, 6], [40, 262, 4], [146, 262, 4]]);
    },
  };
  ART['rainbow-cape'] = {
    box: [36, 146, 148, 280],
    fx: [[92, 200]],
    ex(v) {
      const id = uid('rbc'),
        d = v === 'back' ? CAPE_B : CAPE_F,
        bands = ['#ef4b4b', '#ff8a3d', '#ffd23f', '#3fae6a', '#3d7be0', '#9b82ff'].map((c, j) => '<rect x="20" y="' + (150 + j * 22) + '" width="150" height="23" fill="' + c + '"/>').join('');
      return '<clipPath id="' + id + '"><path d="' + d + '"/></clipPath><g clip-path="url(#' + id + ')">' + bands + (v === 'back' ? F(CAPE_B_SH, '#000', 0.14) : '') + '</g>' + P(d, 'none') + (v === 'back' ? CAPE_FOLDS('rgba(0,0,0,.18)') : '');
    },
  };
  ART['wave-cape'] = {
    box: [36, 146, 148, 280],
    fx: [[80, 230]],
    ex(v) {
      const c = '#1f6fb8',
        waves = (y0) => L([0, 1, 2].map((k) => `M${48 + k * 2} ${y0 + k * 24}Q60 ${y0 - 8 + k * 24} 72 ${y0 + k * 24}T96 ${y0 + k * 24}T120 ${y0 + k * 24}T140 ${y0 + k * 24}`).join(''), '#bfe6ff', 2.4);
      if (v === 'back') return S(CAPE_B, c, CAPE_B_SH, 'M66 170Q62 200 58 236Q56 200 62 166Z') + waves(206) + CF(80, 186, 3, '#ffffff', 0.7) + CF(104, 178, 2.2, '#ffffff', 0.7);
      return S(CAPE_F, '#2f8ad8', null, null) + L('M36 250Q44 244 52 250M132 250Q140 244 148 250', '#bfe6ff', 2.2);
    },
  };
  ART['leaf-cape'] = {
    box: [36, 146, 148, 286],
    ex(v) {
      const c = '#45b45e',
        vein = lt(c, 0.45);
      if (v === 'back') {
        const d = 'M62 158Q92 150 122 158C128 190 134 226 141 262L134 274L126 267L118 280L110 268L101 281L92 269L83 281L74 268L66 280L58 267L50 274L43 262C50 226 56 190 62 158Z';
        return S(d, c, 'M106 154Q116 155 122 158C128 190 134 226 141 262L134 274L126 267L118 280L114 274C118 236 114 190 106 154Z', 'M66 170Q62 200 58 236Q56 200 62 166Z') +
          L('M92 268L92 168M92 238L76 224M92 238L108 224M92 212L78 200M92 212L106 200M92 188L82 178M92 188L102 178', vein, 2) + L('M66 262L70 236M118 262L114 236', vein, 2);
      }
      const d = 'M70 156L114 156C124 186 138 226 152 262L141 272L132 266L122 279L112 268L102 281L92 270L82 281L72 268L62 279L52 266L43 272L32 262C46 226 60 186 70 156Z';
      return S(d, dk(c, 0.2), null, null) + L('M44 258L56 214M140 258L128 214', lt(c, 0.2), 2);
    },
  };
  ART['night-cape'] = {
    box: [36, 146, 148, 280],
    fx: [[70, 200], [114, 236], [96, 172]],
    ex(v) {
      const c = '#2f3a92',
        stars = (pts) => pts.map((p) => F(p[2] ? star5(p[0], p[1], p[2]) : star4(p[0], p[1], 3.4), p[2] ? GOLD : '#fff')).join('');
      if (v === 'back')
        return S(CAPE_B, c, CAPE_B_SH, 'M66 170Q62 200 58 236Q56 200 62 166Z') + CAPE_FOLDS(dk(c, 0.35)) + stars([[72, 190], [112, 186, 4], [80, 236, 3.6], [106, 244], [120, 214], [64, 222], [98, 214]]) +
          P('M86 172A11 11 0 1 0 100 188A8.5 8.5 0 1 1 86 172Z', GOLD, sw(2.2));
      return S(CAPE_F, '#5a43b8', null, null) + stars([[46, 244], [138, 244], [52, 214, 3.4], [134, 210], [40, 262], [146, 262, 3]]);
    },
  };
  ART['dawn-cape'] = {
    box: [36, 146, 148, 280],
    fx: [[92, 200], [64, 240], [120, 236]],
    ex(v) {
      const sun = (x, y, r) => P(raysD(x, y, r, r + 7, 10, 14), '#fff3b0', sw(1.8)) + ball(x, y, r, r, '#ffe066', { sh: false });
      if (v === 'back')
        return F(CAPE_B, 'url(#lhq-g-dawn)') + F(CAPE_B_SH, '#3a2463', 0.2) + F('M66 170Q62 200 58 236Q56 200 62 166Z', '#fff', 0.45) + CAPE_FOLDS('rgba(58,36,99,.3)') + P(CAPE_B, 'none') + sun(92, 196, 9.5) +
          F(star4(70, 238, 4), '#fff') + F(star4(114, 230, 3.4), '#fff');
      return F(CAPE_F, 'url(#lhq-g-dawn)') + F(CAPE_F, '#3a2463', 0.22) + P(CAPE_F, 'none') + F(star4(44, 246, 3.6), '#fff') + F(star4(140, 246, 3.6), '#fff');
    },
  };

  // a short cape with a scarf collar (surprise gift); over() = the scarf knot drawn over the shirt in the front view
  ART['scarf-cape'] = {
    box: [44, 146, 140, 226],
    // the icon: the cape hanging from a round scarf collar (the neck hole shows), the knotted ends in front
    ic() {
      const c = '#ff8a3d',
        w = '#f4ecdc';
      return ART['scarf-cape'].cape() +
        E(92, 156, 34, 11, dk(c, 0.15)) + EF(92, 159, 33, 7, dk(c, 0.3)) + E(92, 154.6, 22, 5.4, dk(c, 0.62), sw(2.4)) + L('M60 153Q92 170 124 153', w, 2) + G(ART['scarf-cape'].knot(), ' transform="translate(-2 -4)"');
    },
    knot() {
      const c = '#ff8a3d',
        w = '#f4ecdc',
        tail = (d) => S(d, dk(c, 0.15));
      return tail('M101 170L98 198L106 196L108 172Z') + tail('M107 170L114 194L121 189L111 168Z') + L('M99 190L106 189M113 186L119.6 183', w, 2) + ball(106, 170, 6, 5, dk(c, 0.1), { hl: false });
    },
    // the short cape seen from the back, without its collar
    cape() {
      const c = '#ff8a3d',
        d = 'M62 158Q92 150 122 158C125 178 129 196 134 214Q123 222 113 215Q103 223 92 216Q81 223 71 215Q61 222 50 214C55 196 59 178 62 158Z';
      return S(d, c, 'M106 154Q116 155 122 158C125 178 129 196 134 214Q123 222 113 215Q115 186 106 154Z', 'M66 170Q63 186 60 204Q58 186 62 166Z') + L('M77 170Q74 192 72 212M92 168L92 212M107 170Q110 192 112 212', dk(c, 0.3), 1.8);
    },
    ex(v) {
      const c = '#ff8a3d',
        w = '#f4ecdc';
      if (v === 'back') {
        return ART['scarf-cape'].cape() +
          S('M60 151Q92 166 124 151L126 161Q92 178 58 161Z', dk(c, 0.15), 'M108 159Q120 156 125 154L126 161Q118 166 110 168Z') + L('M60 155.6Q92 170.6 124 155.6', w, 2) + L('M59 158.6Q92 173.6 125 158.6', w, 2);
      }
      return S('M70 156L114 156C120 176 127 196 136 214Q124 222 112 214L72 214Q60 222 48 214C57 196 64 176 70 156Z', dk(c, 0.2), null, null);
    },
    over() {
      const c = '#ff8a3d',
        w = '#f4ecdc';
      return S('M66 156Q92 172 118 156L119 164Q92 182 65 164Z', dk(c, 0.15), 'M104 167Q114 163 119 160L119 164Q112 170 104 172Z') + L('M66 159.6Q92 175.6 118 159.6', w, 2) + L('M65.6 162.4Q92 178.4 118.6 162.4', w, 2) +
        ART['scarf-cape'].knot();
    },
  };

  /* ---------- bags: back view = whole bag, front view = straps ---------- */
  ART['little-backpack'] = {
    box: [58, 150, 126, 234],
    ex(v) {
      const c = '#ff9a3c',
        st = dk(c, 0.22);
      if (v !== 'back') return DL('M72 154Q69 188 61.6 206', st, 5) + DL('M112 154Q115 188 122.4 206', st, 5) + P(rr(66.5, 162, 7, 6, 2), GOLD, sw(1.8)) + P(rr(110.5, 162, 7, 6, 2), GOLD, sw(1.8));
      return L('M84 166Q92 152 100 166', INK, 3.6) +
        S('M64 176Q64 164 76 164L108 164Q120 164 120 176L120 222Q120 230 112 230L72 230Q64 230 64 222Z', c, 'M108 164Q120 164 120 176L120 222Q120 230 112 230L104 230Q112 200 108 164Z', 'M69 180Q70 170 78 168Q72 176 72 186Z') +
        S('M71 200L113 200L113 220Q113 226 107 226L77 226Q71 226 71 220Z', '#ffd25a') + L('M78 208L106 208', dk('#ffd25a', 0.35), 1.8) +
        L('M64 184Q92 195 120 184', dk(c, 0.35), 2.2) + C(92, 191, 3.2, '#fff', sw(1.8));
    },
  };
  function satchel(book) {
    const c = '#b8693a';
    return (
      (book ? G(S(rr(108, 186, 15, 20, 2), '#4a8cff') + F(rr(110, 188, 3, 16, 1), '#fff6dc') + P(star5(117.5, 195, 3.4), GOLD, sw(1.4)), ' transform="rotate(-12 115 196)"') : '') +
      S(rr(104, 203, 36, 31, 8), c, 'M132 203Q140 203 140 211L140 226Q140 234 132 234L124 234Q132 220 132 203Z') +
      S('M104 212Q104 203 112 203L132 203Q140 203 140 212L140 220Q122 229 104 220Z', dk(c, 0.1)) + P(rr(118, 216, 8, 9, 2), GOLD, sw(1.8)) + F(rr(120.4, 218.6, 3.2, 3.8, 1), dk(c, 0.3)) + EF(110, 208, 3, 1.6, '#fff', 0.55)
    );
  }
  ART['reading-satchel'] = {
    box: [64, 150, 144, 238],
    fx: [[110, 208]],
    ic: () => DL('M70 156Q78 196 106 212', '#8a4a26', 4.5) + satchel(true),
    ex(v) {
      if (v === 'back') return DL('M114 156L62 212', '#8a4a26', 4.5) + G(satchel(false), MIR);
      return DL('M112 154Q118 184 114 210', '#8a4a26', 4.5) + satchel(true);
    },
  };
  ART['glider-pack'] = {
    box: [60, 150, 124, 258],
    fx: [[70, 170], [114, 170], [92, 244]],
    ex(v) {
      const m = '#c9d2e3',
        r = '#ef4b4b',
        st = '#5c6680';
      if (v !== 'back') return DL('M72 154Q69 188 61.6 206', st, 5) + DL('M112 154Q115 188 122.4 206', st, 5);
      const tank = (x) =>
        S(rr(x - 11, 166, 22, 54, 10), m, rr(x + 3, 166, 8, 54, 4), rr(x - 8, 172, 4, 38, 2)) + S('M' + (x - 11) + ' 176Q' + x + ' 156 ' + (x + 11) + ' 176Z', r) +
        S('M' + (x - 7) + ' 220L' + (x + 7) + ' 220L' + (x + 5) + ' 230L' + (x - 5) + ' 230Z', st) +
        '<g class="pr-flame">' + F('M' + (x - 5) + ' 231Q' + x + ' 258 ' + (x + 5) + ' 231Z', '#ffb347') + F('M' + (x - 2.6) + ' 231Q' + x + ' 247 ' + (x + 2.6) + ' 231Z', '#fff3b0') + '</g>';
      return tank(78) + tank(106) + S(rr(86, 178, 12, 32, 4), st) + CF(92, 186, 2.2, '#3fd08a') + CF(92, 196, 2.2, '#ffd23f');
    },
  };
  /* everyday bags (surprise gifts) */
  const CORD = '#efe6d6';
  // a soft sack, gathered at the top, worn on two cords
  ART['drawstring-sack'] = {
    box: [60, 150, 124, 234],
    ex(v) {
      const c = '#4a8cff';
      if (v !== 'back') return DL('M72 154Q69 188 61.6 206', CORD, 2.4) + DL('M112 154Q115 188 122.4 206', CORD, 2.4);
      const body = 'M72 178Q92 172 112 178Q122 200 117 222Q116 229 108 229L76 229Q68 229 67 222Q62 200 72 178Z';
      return DL('M78 158Q70 192 69 226', CORD, 2.4) + DL('M106 158Q114 192 115 226', CORD, 2.4) +
        S('M74 179Q73 166 81 168Q86 158 92 164Q98 158 103 168Q111 166 110 179Z', c, 'M103 168Q111 166 110 179L104 179Q106 172 103 168Z') + L('M84 170L86 178M92 166L92 177M100 170L98 178', dk(c, 0.3), 1.6) +
        S(body, c, 'M106 177Q113 178 112 178Q122 200 117 222Q116 229 108 229L102 229Q112 204 106 177Z', 'M73 188Q70 200 72 214Q68 200 71 186Z') +
        DL('M71 179Q92 174 113 179', CORD, 2.6) + L('M89 177Q86 186 84 192M95 177Q98 186 100 192', INK, 4.2) + L('M89 177Q86 186 84 192M95 177Q98 186 100 192', CORD, 2) +
        ball(92, 177, 3.6, 3.2, CORD, { hl: false, shc: '#d9cfbd' }) + P(star5(92, 207, 7, 3.2), '#ffffff', sw(1.8));
    },
  };
  // a box-shaped school satchel: a big flap with two buckled straps and a handle on top
  ART['buckle-satchel'] = {
    box: [58, 150, 126, 234],
    ex(v) {
      const c = '#d9783f',
        st = dk(c, 0.25),
        bk = '#e9e2d6';
      const buckle = (x, y) => P(rr(x - 4.6, y - 3.6, 9.2, 7.2, 2), bk, sw(1.6)) + L('M' + x + ' ' + (y - 3.6) + 'L' + x + ' ' + (y + 3.6), INK, 1.4);
      if (v !== 'back') return DL('M72 154Q69 188 61.6 206', st, 4.6) + DL('M112 154Q115 188 122.4 206', st, 4.6) + buckle(69.6, 165) + buckle(114.4, 165);
      return DL('M84 168Q84 157 92 157Q100 157 100 168', st, 3) +
        S(rr(64, 166, 56, 62, 9), c, 'M108 166Q120 166 120 175L120 219Q120 228 111 228L104 228Q112 200 108 166Z') +
        S('M64 175Q64 166 73 166L111 166Q120 166 120 175L120 202Q120 210 112 210L72 210Q64 210 64 202Z', dk(c, 0.1), 'M108 166Q120 166 120 175L120 202Q120 210 112 210L106 210Q112 190 108 166Z', 'M69 186Q69 174 76 171Q72 178 72 190Z') +
        P(rr(74, 194, 8, 24, 2), st, sw(1.8)) + P(rr(102, 194, 8, 24, 2), st, sw(1.8)) + buckle(78, 210) + buckle(106, 210) + L('M70 222L114 222', dk(c, 0.3), 1.6, ' stroke-dasharray="3 3"');
    },
  };
  // a little round pouch on a long cord, worn across the body
  const pouch = (x, y) => {
    const c = '#8a63d2';
    return ball(x, y, 11.5, 11, c, { hl: false }) + S('M' + (x - 11.4) + ' ' + (y - 1.6) + 'Q' + x + ' ' + (y - 12) + ' ' + (x + 11.4) + ' ' + (y - 1.6) + 'Q' + x + ' ' + (y + 8) + ' ' + (x - 11.4) + ' ' + (y - 1.6) + 'Z', lt(c, 0.18)) +
      C(x, y + 3.2, 2.6, '#ffd23f', sw(1.6)) + EF(x - 6, y + 4, 2.4, 1.4, '#fff', 0.5);
  };
  ART['round-pouch'] = {
    box: [66, 150, 132, 230],
    ic: () => DL('M72 156Q80 196 110 206', CORD, 2.4) + DL('M118 156Q122 186 118 202', CORD, 2.4) + pouch(116, 212),
    ex(v) {
      if (v === 'back') return DL('M112 156L70 206', CORD, 2.4) + G(pouch(116, 214), MIR);
      return DL('M112 154Q118 184 112 206', CORD, 2.4) + pouch(116, 214);
    },
  };


  /* (v2.12.1) more bags to win in the Hidden Garden: a hiking backpack with a bedroll, a messenger bag, a tassel pouch, a
     woven basket pack with flowers in it and a duffel bag */
  const twoStraps = (st) => DL('M72 154Q69 188 61.6 206', st, 4.6) + DL('M112 154Q115 188 122.4 206', st, 4.6);
  ART['hiking-pack'] = {
    box: [58, 140, 126, 236],
    ex(v) {
      const c = '#3f9a52', st = '#2f6b3e';
      if (v !== 'back') return twoStraps(st);
      return S(rr(66, 166, 52, 64, 12), c, 'M104 166Q118 166 118 178L118 218Q118 230 106 230L100 230Q110 200 104 166Z', 'M71 182Q71 172 78 170Q74 180 74 194Z') +
        S(rr(60, 152, 64, 16, 8), '#e8894a', rr(104, 152, 20, 16, 8)) + L('M72 152L72 168M112 152L112 168', '#8a4a26', 3) + L('M64 160L120 160', dk('#e8894a', 0.2), 1.4, ' stroke-dasharray="2 3"') +
        S(rr(74, 196, 36, 26, 7), dk(c, 0.12)) + L('M74 204L110 204', st, 1.8) + P(rr(88, 200, 8, 7, 2), GOLD, sw(1.4)) + S(rr(62, 186, 8, 26, 3), dk(c, 0.18)) + S(rr(114, 186, 8, 26, 3), dk(c, 0.18));
    },
  };
  const messenger = () => {
    const c = '#2f7fb8';
    return S(rr(98, 198, 46, 34, 6), c, 'M134 198Q144 198 144 206L144 224Q144 232 136 232L130 232Q138 216 134 198Z') + S('M98 206Q98 198 106 198L136 198Q144 198 144 206L144 216Q121 226 98 216Z', dk(c, 0.12)) +
      L('M102 212Q121 220 140 212', '#ffffff', 1.4, ' stroke-dasharray="3 3"') + S('M114 204L128 204L128 214L121 218L114 214Z', '#ffd23f') + P(star5(121, 210, 3.4), '#ffffff', sw(1));
  };
  ART['messenger-bag'] = {
    box: [64, 150, 148, 236],
    ic: () => DL('M70 156Q80 196 104 204', '#1f5f8a', 4.4) + messenger(),
    ex(v) {
      if (v === 'back') return DL('M114 156L64 210', '#1f5f8a', 4.4) + G(messenger(), MIR);
      return DL('M112 154Q118 184 108 202', '#1f5f8a', 4.4) + messenger();
    },
  };
  const tasselPouch = (x, y) => {
    const c = '#d9483a';
    return S('M' + (x - 11) + ' ' + (y - 10) + 'L' + (x + 11) + ' ' + (y - 10) + 'L' + (x + 12) + ' ' + (y + 8) + 'Q' + x + ' ' + (y + 16) + ' ' + (x - 12) + ' ' + (y + 8) + 'Z', c) + S('M' + (x - 11) + ' ' + (y - 10) + 'L' + (x + 11) + ' ' + (y - 10) + 'L' + x + ' ' + (y + 2) + 'Z', '#ffd23f') +
      P(star8(x, y + 6, 3.4), '#ffffff', sw(1)) + L('M' + x + ' ' + (y + 12) + 'L' + x + ' ' + (y + 18), '#ffd23f', 2) + S('M' + (x - 3) + ' ' + (y + 18) + 'L' + (x + 3) + ' ' + (y + 18) + 'L' + (x + 4) + ' ' + (y + 27) + 'L' + (x - 4) + ' ' + (y + 27) + 'Z', '#ffd23f');
  };
  ART['tassel-pouch'] = {
    box: [66, 150, 132, 244],
    ic: () => DL('M72 156Q80 196 110 200', '#ffd23f', 2.4) + tasselPouch(116, 210),
    ex(v) {
      if (v === 'back') return DL('M112 156L70 202', '#ffd23f', 2.4) + G(mv(tasselPouch(116, 212), 'pouch', 113, 201, 42), MIR);
      return DL('M112 154Q118 184 112 202', '#ffd23f', 2.4) + mv(tasselPouch(116, 212), 'pouch', 113, 201, 42);
    },
  };
  ART['basket-pack'] = {
    box: [58, 140, 126, 234],
    ex(v) {
      const c = '#d9a45a', st = '#8a5a35';
      if (v !== 'back') return twoStraps(st);
      return S(cloudD(92, 172, 50, 26, 4), '#5fbf4a') + [[74, 156, '#ff5d7a'], [86, 150, '#ffffff'], [98, 152, '#ff8fbf'], [110, 158, '#ffd23f'], [92, 160, '#ff5d7a']].map(([x, y, f]) => ball(x, y, 4.4, 4.4, f, { hl: false })).join('') +
        S('M64 170L120 170L116 222Q116 230 108 230L76 230Q68 230 68 222Z', c, 'M106 170L120 170L116 222Q116 230 108 230L102 230Q110 200 106 170Z') +
        L('M66 182L118 182M67 194L117 194M68 206L117 206M68 218L116 218', dk(c, 0.25), 1.6) + L('M76 170L78 230M88 170L89 230M100 170L100 230M110 170L108 230', dk(c, 0.18), 1.4) + S(rr(62, 166, 60, 8, 4), dk(c, 0.1));
    },
  };
  const duffel = () => {
    const c = '#8a63d2';
    return S(rr(96, 202, 50, 26, 13), c, 'M132 202Q146 202 146 215Q146 228 132 228L126 228Q136 214 132 202Z') + C(98, 215, 9, lt(c, 0.25), sw(1.8)) + C(144, 215, 9, lt(c, 0.25), sw(1.8)) +
      L('M104 208L138 208', '#ffd23f', 2) + L('M114 202Q121 192 128 202', dk(c, 0.3), 3);
  };
  ART['duffel-bag'] = {
    box: [64, 150, 152, 234],
    ic: () => DL('M70 156Q82 196 104 206', '#5a3fa0', 4) + duffel(),
    ex(v) {
      if (v === 'back') return DL('M114 156L62 212', '#5a3fa0', 4) + G(duffel(), MIR);
      return DL('M112 154Q118 184 106 206', '#5a3fa0', 4) + duffel();
    },
  };

  /* ---------- sticks: upright at x=46, held by the character's right hand (viewer's left) ---------- */
  /* ---------- the summit rewards ---------- */
  ART['summit-cloak'] = {
    box: [30, 146, 154, 280],
    fx: [[52, 220], [132, 228], [92, 250], [70, 180]],
    aura: [92, 214, 70, 70],
    ex(v) {
      const c = '#1f4fa8',
        lining = '#ffcf3f',
        peak = (x, y, k) => S('M' + n(x - 16 * k) + ' ' + n(y + 12 * k) + 'L' + x + ' ' + n(y - 12 * k) + 'L' + n(x + 16 * k) + ' ' + n(y + 12 * k) + 'Z', '#ffffff', null, null) + F('M' + n(x - 5 * k) + ' ' + n(y - 4.5 * k) + 'L' + x + ' ' + n(y - 12 * k) + 'L' + n(x + 5 * k) + ' ' + n(y - 4.5 * k) + 'Z', '#bfe6ff') + L('M' + x + ' ' + n(y - 12 * k) + 'L' + x + ' ' + n(y - 22 * k), INK, 1.6) + P('M' + x + ' ' + n(y - 22 * k) + 'L' + n(x + 9 * k) + ' ' + n(y - 19 * k) + 'L' + x + ' ' + n(y - 16 * k) + 'Z', '#ff5d6c', sw(1.4));
      const trim = (d) => L(d, lining, 3.4);
      if (v === 'back')
        return S(CAPE_B, c, CAPE_B_SH, 'M66 170Q62 200 58 236Q56 200 62 166Z') + CAPE_FOLDS(dk(c, 0.35)) + trim('M43 262Q53 270 63 264Q73 272 83 266Q92 273 101 266Q111 272 121 264Q131 270 141 262') +
          peak(92, 214, 1.3) + [[66, 186], [118, 190], [72, 244], [114, 248]].map((p) => F(star4(p[0], p[1], 3.6), '#fff3b0')).join('');
      return S(CAPE_F, lining, null, null) + trim('M70 156L114 156') + [[44, 246], [140, 246]].map((p) => F(star4(p[0], p[1], 4), '#ffffff')).join('');
    },
  };
  /* A tiara (for girls, in place of a crown): a thin curved band on top of the head with a raised filigree
     front. top = what sits in the middle (a jewel, or the crescent for the Hafiz tiara); gems = side jewels. */
  function tiara(v, g, band, top, gems) {
    const rim = S('M54 92Q92 70 130 92L128 98Q92 78 56 98Z', g, 'M104 80Q118 84 130 92L128 98Q118 90 106 86Z');
    if (v === 'back') return rim + L('M60 93Q92 76 124 93', band, 2);
    const lace = S('M60 90Q66 76 76 82Q80 66 88 64Q90 52 92 48Q94 52 96 64Q104 66 108 82Q118 76 124 90Q108 80 92 80Q76 80 60 90Z', g, 'M96 64Q104 66 108 82Q118 76 124 90Q114 84 104 82Q102 70 96 64Z', 'M66 86Q70 80 74 82Z');
    return rim + lace + L('M60 91Q92 74 124 91', band, 2.4) + gems + top;
  }
  // a gold crown with an emerald band and a crescent on top (drawn on the short-hair head, like the other hats)
  ART['hafiz-crown'] = {
    box: [44, 10, 140, 98],
    fx: [[50, 48], [134, 48], [70, 30], [114, 30]],
    aura: [92, 62, 60, 46],
    ex(v, look) {
      const g = '#ffc93a',
        band = '#1f9a62';
      if (isGirl(look))
        return tiara(v, g, band, L('M92 50L92 40', INK, 2) + P('M92 24A8 8 0 1 0 100 36A6.2 6.2 0 1 1 92 24Z', g, sw(2)) + P(star5(97.6, 28, 2.8), '#fff6d8', sw(1.2)),
          ball(92, 66, 4.6, 4.2, '#3fd08a', { hlo: 0.9 }) + ball(76, 82, 2.8, 2.8, '#fff6d8', { sh: false }) + ball(108, 82, 2.8, 2.8, '#fff6d8', { sh: false }));
      const body = S('M58 80L52 46Q62 52 70 56L80 34Q86 44 92 46Q98 44 104 34L114 56Q122 52 132 46L126 80Q92 88 58 80Z', g, 'M104 34L114 56Q122 52 132 46L126 80Q116 84 108 85Q114 62 104 34Z', 'M58 74L55 54L62 60Z');
      const ring = S('M56 76Q92 85 128 76L127 92Q92 101 57 92Z', band, 'M110 82Q120 81 128 78L127 92Q120 94 112 95Q114 88 110 82Z') + L('M56.5 79Q92 88 127.5 79M57 89Q92 98 127 89', '#ffe27a', 1.8);
      const tips = [[52, 45], [80, 33], [104, 33], [132, 45]].map((p) => ball(p[0], p[1], 4.2, 4.2, '#fff6d8', { sh: false, hlo: 0.9 })).join('');
      const moon = L('M92 46L92 30', INK, 2.4) + P('M92 12A9 9 0 1 0 101 25A7 7 0 1 1 92 12Z', g, sw(2.2)) + P(star5(98.5, 16.5, 3.2), '#fff6d8', sw(1.4));
      const gems = v === 'back' ? ball(92, 87, 3.6, 3.6, '#fff6d8', { sh: false }) : ball(92, 86.5, 5.4, 4.6, '#3fd08a', { hlo: 0.9 }) + ball(72, 84, 3.4, 3.4, '#fff6d8', { sh: false }) + ball(112, 84, 3.4, 3.4, '#fff6d8', { sh: false });
      return moon + body + tips + ring + gems;
    },
  };
  ART['shepherd-crook'] = {
    box: [14, 116, 60, 292],
    rot: 36,
    fs: 108,
    ex() {
      const w = '#b07a43';
      return DL('M46 286L46 140Q46 122 32 122Q20 122 20 134Q20 140 25 141', w, 4.4) + L('M44 180Q47 182 49 179M44 246Q47 248 49 245', dk(w, 0.4), 1.6) + EF(46, 288, 2.6, 1.6, INK);
    },
  };
  ART['bamboo-stick'] = {
    box: [30, 138, 62, 292],
    rot: 42,
    fs: 108,
    ex() {
      const c = '#8fcf5a';
      let nodes = '';
      for (let y = 170; y < 286; y += 24) nodes += P(rr(41.6, y, 8.8, 4, 2), dk(c, 0.18), sw(1.6));
      return S(limb(46, 148, 46, 287, 3.8, 3.6), c, limb(48, 150, 48, 285, 1.4, 1.4)) + nodes + S('M46 150Q40 138 32 140Q36 148 46 152Z', '#5fbf4a') + EF(46, 288, 2.6, 1.6, INK);
    },
  };
  ART['umbrella-stick'] = {
    box: [26, 190, 62, 292],
    rot: 30,
    fs: 100,
    ex() {
      const c = '#ff5d8f';
      return DL('M46 226L46 206Q46 196 38 196Q31 196 31 203', '#8a5a35', 4) + S('M46 224Q55 236 50 274L46 280L42 274Q37 236 46 224Z', c, 'M46 224Q55 236 50 274L46 280Q50 250 46 224Z') +
        L('M46 228L46 276M43 232Q41 252 44 272', dk(c, 0.3), 1.4) + P(rr(42.6, 224, 6.8, 4, 1.6), '#ffd23f', sw(1.4)) + L('M46 280L46 288', '#8d97b0', 2.6);
    },
  };
  ART['book-pouch'] = {
    box: [64, 150, 120, 232],
    ex(v) {
      const c = '#2fa36b';
      if (v !== 'back') return DL('M72 154Q69 188 61.6 206', dk(c, 0.15), 4.5);
      return DL('M74 156L110 186', dk(c, 0.15), 4.5) + S(rr(70, 176, 44, 44, 9), c, rr(102, 176, 12, 44, 6)) + S('M70 186Q92 200 114 186L114 182Q114 176 108 176L76 176Q70 176 70 182Z', dk(c, 0.15)) +
        C(92, 206, 7.5, 'none', ' stroke="' + GOLD + '" stroke-width="2.2"') + P(star5(92, 206, 4.4), GOLD, sw(1.2)) + L('M92 222L92 230', '#ffd23f', 2) + CF(92, 231, 2.4, '#ffd23f');
    },
  };
  ART['twig'] = {
    box: [26, 140, 60, 292],
    rot: 42,
    fs: 108,
    ex() {
      const w = '#a86b3c';
      return DL('M45 172L36 160', w, 2.8) + S('M38 160Q30 150 38 145Q43 153 38 160Z', '#5fbf4a') +
        S('M43 154Q42 150 46 149Q50 150 49.5 154L49.6 287Q47 290 43.6 287Z', w, 'M47 152Q50 150 49.5 154L49.6 287Q48.4 288.4 47 288.6Z') + L('M43.6 184Q47 186 49 183M43.6 238Q46 240 49.4 237', dk(w, 0.4), 1.8);
    },
  };
  // (v2.17.19) toy sticks: a pinwheel on a stick (it whirls), a star wand (its star turns and glows)
  const toyShaft = (c, c2) => S('M43 154Q42 150 46 149Q50 150 49.5 154L49.6 287Q47 290 43.6 287Z', c, 'M47 152Q50 150 49.5 154L49.6 287Q48.4 288.4 47 288.6Z') + (c2 ? L('M43.6 170L49.4 176M43.6 194L49.4 200M43.6 218L49.4 224M43.6 242L49.4 248M43.6 266L49.4 272', c2, 2.4) : '');
  ART['pinwheel-stick'] = {
    box: [22, 112, 70, 292],
    rot: 42,
    fs: 108,
    ex() {
      const blade = (a, c) => G(S('M0 0L0 -17Q11 -15 13 -4Z', c, null, null), ' transform="rotate(' + a + ')"');
      return toyShaft('#f4ecdc', '#ff8fbf') + G(toyGlow([[0, 0, 22]], 0.4) + mv(blade(0, '#ef4b4b') + blade(90, '#ffd23f') + blade(180, '#4a8cff') + blade(270, '#3fae6a') + ball(0, 0, 3, 3, '#ffffff', { hl: false }), 'spinw', 0, 0, 18, OCC), ' transform="translate(46 140)"');
    },
  };
  ART['bubble-wand'] = {
    box: [24, 104, 70, 292],
    rot: 42,
    fs: 108,
    ex() {
      const bubbles = [[-2, -6, 7.4, 6], [8, -12, 5.4, -10], [-8, -14, 4.6, 14], [4, -4, 6, -4], [-4, -10, 3.8, 10], [10, -6, 4.2, -14]]
        .map(([x, y, r, dx], k) => '<g class="pr-mv-bub" data-o="1" style="animation-delay:' + (3 + k * 0.3).toFixed(2) + 's;--dx:' + dx + 'px">' + C(x, y, r, 'rgba(232,246,255,.55)', ' stroke="#4aa8e8" stroke-width="1.8"') +
          P('M' + n(x - r * 0.7) + ' ' + n(y + r * 0.2) + 'A' + n(r * 0.75) + ' ' + n(r * 0.75) + ' 0 0 1 ' + n(x + r * 0.2) + ' ' + n(y - r * 0.7), 'none', ' stroke="#ff8fbf" stroke-width="1.2" opacity=".8"') + CF(n(x - r * 0.35), n(y - r * 0.4), n(r * 0.26), '#ffffff', 0.95) + '</g>').join('');
      return toyShaft('#3fb8b0', '#ffffff') + G(C(0, 0, 11, 'none', sw(4.8)) + C(0, 0, 11, 'none', ' stroke="#ff8fbf" stroke-width="2.6"') + toyGlow([[0, 0, 9]], 0.25) + CF(0, 0, 9, '#e8f6ff', 0.35) + CF(-3.6, -3.6, 1.8, '#ffffff', 0.9) + bubbles, ' transform="translate(46 138)"');
    },
  };
  // a wooden practice sword, held by its grip (the hand is at 47, 211): the blade points up from the guard
  ART['hero-sword'] = {
    box: [26, 98, 64, 240],
    rot: 42,
    fs: 108,
    aura: [46, 160, 22, 60],
    ex() {
      const wd = '#e0b47a';
      return S('M42 194L42 118L46.5 106L51 118L51 194Z', wd, 'M47 110L51 118L51 194L47 194Z') + L('M46.5 116L46.5 188', dk(wd, 0.3), 1.6) +
        S(rr(34, 193, 25, 7, 3), GOLD) + S(rr(43, 200, 7, 25, 3), '#7a4a2a') + ball(46.5, 229, 5, 5, GOLD);
    },
  };
  ART['crystal-staff'] = {
    box: [30, 150, 62, 292],
    rot: 42,
    fs: 108,
    fx: [[46, 158], [46, 224]],
    ex() {
      const sh = '#5c6680',
        gr = '#3f7fe0';
      return S(limb(46, 160, 46, 286, 3.2, 2.4), sh, limb(47.6, 162, 47.6, 284, 1.2, 1)) + P(rr(42.4, 240, 7.2, 4, 1.6), '#c9d2e3', sw(1.4)) +
        E(46, 270, 8.5, 2.4, '#8d97b0', sw(1.6)) + EF(46, 287.5, 2.4, 1.6, INK) + L('M43 200Q34 214 40 228', gr, 2.4) +
        S(rr(41, 194, 10, 32, 4.5), gr, rr(46.5, 194, 4.5, 32, 2.2)) + L('M41.5 202L50.5 202M41.5 210L50.5 210M41.5 218L50.5 218', dk(gr, 0.3), 1.4) +
        EF(46, 233, 8, 6, 'url(#lhq-g-crys)') + P(rr(42.6, 231, 6.8, 4, 1.6), '#7ff0ff', sw(1.4)) + ball(46, 158, 4.6, 3.8, '#3a3f52', { hl: false });
    },
  };

  ART['star-staff'] = {
    box: [32, 140, 60, 292],
    rot: 42,
    fs: 108,
    fx: [[46, 146], [46, 232]],
    ex() {
      const RB = ['#ff6b6b', '#ffb43d', '#ffe066', '#5fd27a', '#5fb2ff', '#a884ff'],
        d = limb(46, 150, 46, 287, 3.8, 3.2);
      let bands = '';
      for (let y = 150, k = 0; y < 287; y += 12, k++) bands += F(rr(41.8, y, 8.4, 12.4, 0), RB[k % RB.length]);
      return '<g>' + bands + '</g>' + F(limb(48.4, 152, 48.4, 285, 1.2, 1), '#ffffff', 0.35) + P(d, 'none') + ball(46, 146, 6.2, 6.2, '#ffffff') + EF(46, 288, 2.6, 1.6, INK);
    },
  };

  ART['sun-staff'] = {
    box: [32, 128, 60, 292],
    rot: 42,
    fs: 108,
    fx: [[46, 136], [46, 182], [46, 250]],
    aura: [46, 182, 22, 22],
    ex() {
      const g = '#ffc83d';
      return S(limb(46, 150, 46, 287, 3.8, 3.2), g, limb(48, 152, 48, 285, 1.4, 1.2)) + L('M42.4 232L49.6 240M42.4 250L49.6 258M42.4 268L49.6 276', '#e8a91e', 1.8) +
        S(rr(41.4, 196, 9.2, 30, 3.6), '#8a5a35', rr(46.4, 196, 4.2, 30, 2)) + L('M41.6 202L50.8 206M41.6 210L50.8 214M41.6 218L50.8 222', '#5a3a20', 1.4) +
        EF(46, 182, 10, 8, 'url(#lhq-g-sun)') + P(rr(41.6, 179, 8.8, 6, 2.4), '#ffb347', sw(1.8)) +
        S('M39.6 152Q38.6 136 46 132Q53.4 136 52.4 152Z', '#a86b3c', 'M46 132Q53.4 136 52.4 152L47 152Q49 140 46 132Z') + EF(46, 288, 2.6, 1.6, INK);
    },
  };
  // the Wise Elder's staff: a dark wooden shaft topped by his eight-pointed gold star with a green gem
  const star8At = (cx, cy, R, r) => 'M' + [...Array(16).keys()].map((i) => { const a = ((i * 22.5 - 90) * Math.PI) / 180, q = i % 2 ? r : R; return n(cx + q * Math.cos(a)) + ' ' + n(cy + q * Math.sin(a)); }).join('L') + 'Z';
  ART['elder-staff'] = {
    box: [26, 106, 66, 292],
    rot: 42,
    fs: 108,
    fx: [[46, 126], [28, 112], [64, 140]],
    aura: [46, 126, 26, 26],
    ex() {
      const gold = '#ffcf3f';
      return S(limb(46, 142, 46, 287, 4.4, 3.6), '#b07a43', limb(48, 144, 48, 285, 1.4, 1.2)) + L('M41.8 200Q46 203 50.2 200M41.8 206Q46 209 50.2 206', gold, 1.8) +
        P(star8At(46, 126, 19, 12.5), gold, sw(2.2)) + P(star8At(46, 126, 12, 8), '#ffe48a', sw(1.2)) + ball(46, 126, 5, 5, '#3fbf7f') + EF(46, 288, 2.6, 1.6, INK);
    },
  };
  /* everyday sticks (surprise gifts) */
  // a bumpy branch with knots, a cut top and a side shoot with two leaves (on the outer side, away from the
  // explorer: v2.10.3)
  ART['knobbly-branch'] = {
    box: [20, 134, 56, 292],
    rot: 42,
    fs: 108,
    ex() {
      const w = '#9a6436',
        d = 'M42.6 144Q42 139 46 138.6Q50.6 138.6 50 144L49.4 166Q52.6 171 49.8 176L49.6 214Q52.4 219 49.6 224L49.6 254Q52.2 259 49.6 264L49.8 287Q47 290 43.4 287L43.2 262Q40.6 256 43.2 250L43 210Q40.2 204 43 198L42.8 176Q40.4 170 42.8 162Z';
      return DL('M44 192Q36 186 33 176', w, 2.8) + S('M33 176Q36 166 30 160Q26 168 33 176Z', '#5fbf4a') + S('M35 182Q28 180 24 184Q30 190 35 182Z', '#5fbf4a') +
        S(d, w, limb(48, 142, 48, 285, 1.4, 1.2)) + EF(46, 141.6, 3, 1.8, lt(w, 0.45), 0.9) + E(46, 141.6, 3, 1.8, 'none', sw(1.4)) +
        E(45, 232, 1.8, 3, dk(w, 0.35), sw(1.4)) + L('M43.4 186Q46.4 188 48.8 185.4M43.4 274Q46 276 49 273.4', dk(w, 0.4), 1.6) + EF(46, 288, 2.6, 1.6, INK);
    },
  };
  // a straight painted cane with a round wooden knob and a rubber tip
  ART['knob-cane'] = {
    box: [32, 132, 60, 292],
    rot: 42,
    fs: 108,
    ex() {
      const c = '#3f7fe0',
        k = '#efe6d6';
      return S(limb(46, 146, 46, 284, 3.4, 3), c, limb(47.8, 148, 47.8, 282, 1.3, 1.1), limb(44, 160, 44, 230, 0.8, 0.8)) + L('M42.8 160L49.2 160M42.8 166L49.2 166', '#ffffff', 2.2) +
        P(rr(42, 278, 8, 10, 3), '#4a4458', sw(2)) + P(rr(41.6, 147, 8.8, 5, 2), '#c9c2d4', sw(1.6)) + ball(46, 141, 7, 6.6, k, { shc: '#d6ccbb' }) + EF(46, 289, 2.6, 1.4, INK);
    },
  };
  // a green stem with two leaves and a big pink flower on top
  ART['flower-stick'] = {
    box: [28, 128, 64, 292],
    rot: 42,
    fs: 108,
    ex() {
      const g = '#5fbf4a',
        pk = '#ff8fcf';
      return S(limb(46, 150, 46, 287, 2.8, 2.6), g, limb(47.4, 152, 47.4, 285, 1, 1)) + S('M46 214Q36 202 30 208Q34 220 46 218Z', g, 'M46 218Q36 220 31 211Q38 218 46 214Z') +
        S('M46 246Q56 236 62 241Q58 252 46 250Z', g, 'M46 250Q58 252 61 244Q56 250 46 246Z') + L('M46 216L36 209M46 248L57 241', dk(g, 0.3), 1.4) +
        [0, 72, 144, 216, 288].map((a) => { const r = ((a - 90) * Math.PI) / 180; return ball(n(46 + 9 * Math.cos(r)), n(142 + 9 * Math.sin(r)), 6.6, 6.6, pk, { hl: false }); }).join('') +
        ball(46, 142, 6, 6, '#ffd23f', { hl: false }) + CF(44, 140, 1.6, '#fff', 0.8) + EF(46, 288, 2.6, 1.6, INK);
    },
  };


  /* ---------- v2.12.3: more cool things (glasses, watches, sticks, caps, hats, bags) ---------- */
  const glowAt = (x, y, rx, ry, c) => G(EF(x, y, rx, ry, c, 0.3), cls('wglow'));
  ART['mirror-shades'] = {
    box: [44, 102, 140, 134],
    ex: (v) =>
      v === 'back' ? '' : temples('#2b2340') + DL('M88 114Q92 111 96 114', '#2b2340', 3) +
        [75, 109].map((x) => P(rr(x - 13, 108, 26, 19, 7), '#3d7be0', sw(3)) + F(rr(x - 11.5, 109.6, 23, 5, 2.4), '#ff8ad8', 0.75) + F(rr(x - 11.5, 115.4, 23, 5, 2.4), '#ffd23f', 0.6) + shine(x)).join(''),
  };
  ART['catseye-shades'] = {
    box: [42, 98, 142, 134],
    fx: [[56, 104], [128, 104]],
    ex(v) {
      if (v === 'back') return '';
      const lens = (x, d) => 'M' + (x - d * 12) + ' 110L' + (x + d * 10) + ' 107Q' + (x + d * 17) + ' 104 ' + (x + d * 15) + ' 112Q' + (x + d * 11) + ' 126 ' + x + ' 126Q' + (x - d * 12) + ' 126 ' + (x - d * 12) + ' 114Z';
      return temples('#ff5d9e') + DL('M87 113Q92 110 97 113', '#ff5d9e', 3) + P(lens(75, -1), '#2b2340', ' fill-opacity=".85" stroke="#ff5d9e" stroke-width="3"') + P(lens(109, 1), '#2b2340', ' fill-opacity=".85" stroke="#ff5d9e" stroke-width="3"') +
        CF(60, 106, 2, GOLD) + CF(124, 106, 2, GOLD) + shine(76) + shine(108);
    },
  };
  ART['wrap-shades'] = {
    box: [44, 100, 140, 134],
    ex(v) {
      if (v === 'back') return DL('M46 113Q92 121 138 113', '#22202e', 4);
      return DL('M46 113L58 112M126 112L138 113', '#22202e', 4) + S('M54 110Q92 100 130 110L128 122Q110 130 92 122Q74 130 56 122Z', '#ff7a2b') +
        F('M58 112Q92 104 126 112L125 116Q92 109 59 116Z', '#ffd23f', 0.8) + F('M62 121Q74 125 86 120L86 122Q74 128 61 123Z', '#ff3d6e', 0.6) + S('M88 118Q92 113 96 118L96 122Q92 120 88 122Z', '#22202e');
    },
  };
  ART['neon-shades'] = {
    box: [44, 102, 140, 134],
    ex: (v) => (v === 'back' ? '' : glowAt(75, 118, 17, 15, '#3fffb0') + glowAt(109, 118, 17, 15, '#3fffb0') + glassesBase('#3fffb0', '#14162b', 0.85) + CF(70, 114, 1.6, '#3fffb0') + CF(104, 114, 1.6, '#3fffb0')),
  };
  ART['hex-shades'] = {
    box: [44, 102, 140, 134],
    ex(v) {
      if (v === 'back') return '';
      const hex = (x) => [0, 1, 2, 3, 4, 5].map((i) => { const a = (Math.PI / 3) * i; return (i ? 'L' : 'M') + n(x + 13.5 * Math.cos(a)) + ' ' + n(118 + 12 * Math.sin(a)); }).join('') + 'Z';
      return temples('#e0a21f') + DL('M88.5 116Q92 113 95.5 116', '#e0a21f', 3) + P(hex(75), '#7a4fd0', ' fill-opacity=".65" stroke="#e0a21f" stroke-width="3"') + P(hex(109), '#7a4fd0', ' fill-opacity=".65" stroke="#e0a21f" stroke-width="3"') + shine(75) + shine(109);
    },
  };
  ART['aurora-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#24324a', { rim: '#7fffd4', c: '#0d1b2a', glow: '#7fffd4', mini: L('M-3 1Q0 -2 3 1', '#7fffd4', 1) }, L('M-13 4Q-6 -6 0 2Q6 10 13 -2', '#7fffd4', 3) + L('M-13 -3Q-6 -11 0 -5Q6 3 13 -9', '#ff8ad8', 2.4) + F(star4(-6, 9, 2.2), '#fff') + F(star4(8, 8, 1.6), '#fff'), big),
  };
  ART['ocean-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#1f6fb0', { rim: '#5fd6ff', c: '#0b2a4a', glow: '#5fd6ff', mini: L('M-3 0Q-1.5 -1.5 0 0T3 0', '#5fd6ff', 1) }, F('M-15 1Q-7 -5 0 1T15 1Q14 12 0 15Q-14 12 -15 1Z', '#2f9bd8') + L('M-14 1Q-7 -5 0 1T14 1', '#bff4ff', 1.6) + C(-5, -8, 2.2, 'none', ' stroke="#bff4ff" stroke-width="1.2"') + C(4, -11, 1.4, 'none', ' stroke="#bff4ff" stroke-width="1.2"'), big),
  };
  ART['thunder-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#3a3f52', { rim: '#ffd23f', c: '#1a1d33', glow: '#ffd23f', mini: F('M0.6 -3L-1.6 0.6L0 0.6L-0.6 3L1.6 -0.6L0 -0.6Z', '#ffd23f') }, S('M3 -15L-9 2L-1 2L-5 15L9 -3L1 -3Z', '#ffd23f'), big),
  };
  ART['paw-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#ff8fbf', { rim: '#ffffff', c: '#ffe9f3', mini: CF(0, 0.6, 1.8, '#c9487a') }, EF(0, 5, 7, 6, '#c9487a') + [[-8, -4], [-3, -9], [3, -9], [8, -4]].map(([x, y]) => EF(x, y, 2.8, 3.4, '#c9487a')).join(''), big),
  };
  ART['planet-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#6b46c8', { rim: '#c9b8ff', c: '#120e33', mini: CF(0, 0, 1.8, '#ff9f1c') }, ball(0, 0, 7, 7, '#ff9f1c', { hl: false }) + E(0, 0, 14, 4, 'none', ' stroke="#ffd23f" stroke-width="2" transform="rotate(-20)"') + F(star4(-10, -9, 2), '#fff') + CF(9, 10, 1.2, '#fff'), big),
  };
  const STICK = { rot: 42, fs: 108 };
  ART['light-pole'] = Object.assign({}, STICK, {
    box: [30, 128, 62, 292],
    ex: () => S(limb(46, 158, 46, 284, 3, 2.6), '#3a3f52') + glowAt(46, 214, 8, 54, '#3fffb0') + L('M46 168L46 262', '#3fffb0', 2.4) + S(rr(40.6, 136, 10.8, 26, 4.4), '#22202e') + L('M42 144L50 144M42 150L50 150', '#3fffb0', 1.4) +
      DL('M44 140Q34 150 40 162', '#ff5d9e', 2) + E(46, 268, 8, 2.6, 'none', sw(2)) + P(rr(43, 280, 6, 8, 2.4), '#4a4458', sw(1.6)) + EF(46, 289, 2.6, 1.4, INK),
  });
  ART['rope-staff'] = Object.assign({}, STICK, {
    box: [30, 128, 62, 292],
    ex: () => {
      const w = '#b8834a';
      let rope = '';
      for (let y = 168; y < 204; y += 4) rope += L('M42 ' + y + 'L50 ' + (y + 3), '#efe6d6', 2.4);
      return S(limb(46, 140, 46, 287, 3.6, 3), w, limb(47.8, 142, 47.8, 285, 1.3, 1.1)) + rope + L('M42 168L50 168M42 206L50 206', dk('#efe6d6', 0.3), 1.4) + ball(46, 138, 5.6, 5.6, dk(w, 0.15)) + EF(46, 288, 2.6, 1.6, INK);
    },
  });
  ART['carved-staff'] = Object.assign({}, STICK, {
    box: [30, 124, 62, 292],
    ex: () => {
      const w = '#c98a4b';
      let sp = '';
      for (let y = 150; y < 270; y += 12) sp += L('M43 ' + y + 'Q46 ' + (y + 4) + ' 49 ' + (y + 6), dk(w, 0.35), 1.4);
      return S(limb(46, 146, 46, 287, 3.4, 2.8), w, limb(47.6, 148, 47.6, 285, 1.2, 1)) + sp + S('M40 146Q38 132 46 128Q54 132 52 146Z', dk(w, 0.12)) + ball(46, 138, 3.4, 3.4, '#2fb8a8', { hl: false }) + EF(46, 288, 2.6, 1.6, INK);
    },
  });
  ART['pro-pole'] = Object.assign({}, STICK, {
    box: [28, 128, 62, 292],
    ex: () =>
      S(limb(46, 160, 46, 214, 2.8, 2.6), '#ff5d5d') + S(limb(46, 214, 46, 282, 2.2, 2), '#c9d2e3') + P(rr(42, 210, 8, 7, 2), '#3a3f52', sw(1.6)) + S(rr(40.8, 136, 10.4, 28, 4.6), '#22202e') +
      L('M42 146L50 146M42 154L50 154', '#ff5d5d', 1.6) + DL('M43 138Q32 148 40 164', '#3d7be0', 2) + E(46, 270, 9, 2.8, 'none', ' stroke="#3a3f52" stroke-width="2"') + P('M44 282L48 282L46 291Z', '#3a3f52', sw(1.4)),
  });
  // caps on the explorer-cap's shape (and its back), in their own colours and details
  const CAP = 'M47 92C45 66 66 52 92 52C118 52 139 66 137 92Q92 85 47 92Z',
    CAP_SH = 'M108 54C126 60 139 72 137 92Q126 89 116 88C118 72 116 62 108 54Z',
    CAP_BRIM = 'M44 92Q92 80 140 92Q146 101 135 104Q92 113 49 104Q38 101 44 92Z',
    CAP_BACK = 'M47 94C45 66 66 52 92 52C118 52 139 66 137 94Q92 101 47 94Z';
  const capBack = (c, strap) => S(CAP_BACK, c, 'M108 54C126 60 139 72 137 94Q126 97 116 97C118 78 116 62 108 54Z') + P('M80 97Q80 86 92 86Q104 86 104 97Z', dk(c, 0.45), sw(2.4)) + L('M84 92L100 92', strap || '#fff', 2.4) + C(92, 53, 3.6, dk(c, 0.15));
  ART['trucker-cap'] = {
    box: [40, 46, 144, 112],
    ex(v) {
      const c = '#3d7be0';
      let mesh = '';
      for (let x = 52; x < 134; x += 6) for (let y = 66; y < 90; y += 6) if (x < 72 || x > 112) mesh += CF(x, y, 1.1, '#ffffff', 0.7);
      if (v === 'back') return capBack(c) + mesh.replace(/ opacity=".7"/g, ' opacity=".5"');
      return S(CAP_BRIM, c) + S(CAP, c, CAP_SH) + mesh + S('M70 88Q68 64 80 56Q92 52 104 56Q116 64 114 88Q92 84 70 88Z', '#ffffff') + S('M80 80L88 68L92 74L96 68L104 80Z', '#3fae6a') + F('M86 71L88 68L90 71Z', '#fff') + C(92, 53, 3.6, dk(c, 0.15), sw(2.2));
    },
  };
  ART['glow-cap'] = {
    box: [40, 46, 144, 114],
    ex(v) {
      const c = '#22202e';
      if (v === 'back') return capBack(c, '#3fffb0');
      return glowAt(92, 103, 50, 8, '#3fffb0') + S(CAP_BRIM, '#2b2b38') + L('M47 102Q92 111 137 102', '#3fffb0', 2.6) + S(CAP, c, CAP_SH) + glowAt(92, 72, 13, 13, '#3fffb0') + C(92, 72, 9, '#14162b', ' stroke="#3fffb0" stroke-width="2.4"') + F('M90 66L86 74L91 74L88 80L96 70L91 70Z', '#3fffb0') + C(92, 53, 3.6, '#3fffb0', sw(2));
    },
  };
  ART['camo-cap'] = {
    box: [40, 46, 144, 112],
    ex(v) {
      const c = '#6b8f4a',
        spots = [[62, 70, '#4a6b32'], [84, 62, '#8aa866'], [104, 76, '#4a6b32'], [122, 66, '#3a4a2a'], [74, 82, '#3a4a2a'], [112, 86, '#8aa866']].map(([x, y, k]) => F(cloudD(x, y + 5, 14, 9, 3), k)).join('');
      if (v === 'back') return capBack(c) + spots;
      return S(CAP_BRIM, c) + F('M60 100Q72 96 84 100Q72 104 60 100Z', '#4a6b32') + S(CAP, c, CAP_SH) + spots + C(92, 53, 3.6, dk(c, 0.15), sw(2.2));
    },
  };
  // (v2.13.7) the crown as wide as the head, the brim broader (it sat on top, too small)
  ART['straw-hat'] = {
    box: [20, 50, 164, 110],
    ex() {
      const c = '#f2d27a';
      return S('M22 96Q22 84 54 84Q92 90 130 84Q162 84 162 96Q162 106 130 104Q92 108 54 104Q22 106 22 96Z', c, 'M24 99Q38 103 54 102Q92 106 130 102Q150 102 160 99Q160 106 130 105Q92 109 54 105Q24 106 24 99Z') +
        L('M32 95Q54 98 76 97M108 97Q130 98 152 95', dk(c, 0.2), 1.2) + S('M50 92C48 62 68 52 92 52C116 52 136 62 134 92Z', c, 'M114 56C128 63 136 74 134 92L124 92Q126 72 114 56Z') +
        L('M60 64Q92 56 124 64M54 74Q92 66 130 74', dk(c, 0.2), 1.2) + S('M49 82Q92 76 135 82L135 90Q92 84 49 90Z', '#e8434a') + S('M132 84L142 92L136 94Z', '#e8434a');
    },
  };
  ART['propeller-cap'] = {
    box: [44, 26, 140, 104],
    ex() {
      const cs = ['#ef4b4b', '#ffd23f', '#3d7be0', '#3fae6a'];
      return S('M48 96C46 64 66 50 92 50C118 50 138 64 136 96Z', cs[0]) + F('M70 52Q62 70 64 96L80 96Q78 72 82 51Z', cs[1]) + F('M92 50L92 96L108 96Q108 70 102 51Z', cs[2]) + F('M112 54Q122 72 120 96L136 96Q138 70 118 57Z', cs[3]) +
        P('M48 96C46 64 66 50 92 50C118 50 138 64 136 96Z', 'none') + S('M45 90Q92 82 139 90L139 100Q92 92 45 100Z', '#2b2340') + L('M92 50L92 40', INK, 2.4) +
        G(S('M70 38Q81 33 92 38Q81 43 70 38Z', '#ef4b4b') + S('M92 38Q103 33 114 38Q103 43 92 38Z', '#3d7be0'), ' class="pr-spin" style="animation-duration:1.4s"') + ball(92, 38, 3, 3, GOLD, { hl: false });
    },
  };
  ART['safari-helmet'] = {
    box: [30, 40, 154, 108],
    ex() {
      const c = '#e8dcc0';
      // (v2.13.7) a touch bigger, so it sits round the head rather than on top
      return S('M34 92Q92 80 150 92Q152 102 142 104Q92 95 42 104Q32 102 34 92Z', '#d9c9a4', 'M124 88Q144 90 150 92Q152 102 142 104Q130 101 122 98Z') + S('M46 92C44 60 66 46 92 46C118 46 140 60 138 92Z', c, 'M114 50C132 58 140 72 138 92L127 92Q129 68 114 50Z', 'M57 78C59 64 68 57 77 55C68 63 63 72 61 84Z') +
        S('M45 82Q92 76 139 82L139 90Q92 84 45 90Z', '#5a4a3a') + ball(92, 44, 4.6, 3.6, dk(c, 0.15), { hl: false }) + L('M68 55L70 80M116 55L114 80', dk(c, 0.15), 1.2);
    },
  };
  const twoStrapsB = (st) => DL('M72 154Q69 188 61.6 206', st, 4.6) + DL('M112 154Q115 188 122.4 206', st, 4.6);
  ART['keychain-pack'] = {
    box: [58, 150, 126, 246],
    ex(v) {
      const c = '#5fb2ff';
      if (v !== 'back') return twoStrapsB(dk(c, 0.3));
      return S(rr(66, 166, 52, 62, 16), c, 'M104 166Q118 166 118 180L118 214Q118 228 104 228L98 228Q110 200 104 166Z', 'M71 182Q71 172 78 170Q74 180 74 194Z') + S(rr(74, 196, 36, 24, 9), lt(c, 0.2)) + L('M78 204L106 204', dk(c, 0.35), 1.6) +
        mv(L('M88 204L84 222M96 204L100 224', INK, 1.4) + P(star5(84, 226, 4.4), '#ffd23f', sw(1.2)) + ball(100, 228, 3.6, 3.6, '#ff5d9e'), 'dangle', 92, 204, 30) + L('M70 176L114 176', dk(c, 0.3), 1.4, ' stroke-dasharray="3 3"');
    },
  };
  ART['belt-bag'] = {
    box: [64, 150, 128, 214],
    ic: () => DL('M70 156Q90 180 112 188', '#2b2340', 4) + S(rr(84, 178, 40, 22, 10), '#ff9f1c') + L('M88 186L120 186', '#2b2340', 1.6) + CF(118, 186, 1.8, '#fff'),
    ex(v) {
      if (v === 'back') return DL('M112 156L72 206', '#2b2340', 4);
      return DL('M70 156L114 206', '#2b2340', 4) + S(rr(80, 176, 40, 22, 10), '#ff9f1c', rr(108, 176, 12, 22, 6)) + L('M84 184L116 184', '#2b2340', 1.6) + CF(114, 184, 1.8, '#fff') + S(rr(88, 188, 16, 6, 3), lt('#ff9f1c', 0.3));
    },
  };
  ART['rolltop-pack'] = {
    box: [58, 140, 126, 236],
    ex(v) {
      const c = '#e0a21f';
      if (v !== 'back') return twoStrapsB(dk(c, 0.35));
      return S(rr(66, 162, 52, 68, 10), c, 'M106 162Q118 162 118 172L118 220Q118 230 108 230L102 230Q110 200 106 162Z') + S(rr(64, 148, 56, 18, 8), dk(c, 0.12)) + L('M68 154L116 154M68 160L116 160', dk(c, 0.3), 1.2) +
        S(rr(86, 150, 12, 54, 3), '#2b2340') + P(rr(84, 196, 16, 10, 2), '#c9d2e3', sw(1.6)) + S(rr(72, 210, 40, 14, 5), dk(c, 0.1));
    },
  };
  ART['glow-pack'] = {
    box: [58, 150, 126, 236],
    ex(v) {
      const c = '#2b2b38';
      if (v !== 'back') return twoStrapsB('#3a3f52') + CF(70, 165, 2.4, '#3fffb0') + CF(114, 165, 2.4, '#3fffb0');
      return S(rr(66, 166, 52, 62, 14), c, 'M104 166Q118 166 118 180L118 214Q118 228 104 228L98 228Q110 200 104 166Z') + glowAt(92, 198, 22, 20, '#3fffb0') +
        S(rr(76, 182, 32, 32, 8), '#14162b') + [[84, 190], [92, 190], [100, 190], [84, 198], [100, 198], [84, 206], [92, 206], [100, 206]].map(([x, y], j) => CF(x, y, 2.2, ['#3fffb0', '#ff5d9e', '#5fd6ff', '#ffd23f'][j % 4])).join('') + P(star5(92, 198, 4), '#3fffb0', sw(1));
    },
  };

  /* ---------- v2.12.4: more things (capes, earmuffs, a tote, shades, a watch, a fishing rod) ---------- */
  ART['galaxy-cape'] = {
    box: [36, 146, 148, 280],
    fx: [[70, 200], [114, 236]],
    ex(v) {
      const c = '#1d1650',
        stars = (pts) => pts.map((p) => F(p[2] ? star5(p[0], p[1], p[2]) : star4(p[0], p[1], 3), p[2] ? '#ffe27a' : '#fff')).join('');
      if (v === 'back')
        return glowAt(92, 214, 44, 52, '#b48cff') + S(CAPE_B, c, CAPE_B_SH) + F('M62 230Q80 200 104 214Q118 222 120 200Q122 236 96 236Q74 238 62 230Z', '#5b3fd0', 0.6) + F('M70 190Q90 176 108 192Q94 186 80 196Z', '#ff8ad8', 0.45) +
          stars([[72, 182], [110, 180, 4], [84, 244, 3.6], [106, 250], [118, 214], [66, 214], [94, 204, 3]]) + CAPE_FOLDS(dk(c, 0.3));
      return S(CAPE_F, dk(c, 0.15)) + stars([[44, 248], [140, 246, 3.4], [52, 222]]);
    },
  };
  ART['lightning-cape'] = {
    box: [36, 146, 148, 280],
    ex(v) {
      const c = '#ffc23d';
      if (v === 'back') return S(CAPE_B, c, CAPE_B_SH) + S('M98 172L76 214L90 214L82 252L110 202L96 202L106 172Z', '#3d7be0') + CAPE_FOLDS(dk(c, 0.3));
      return S(CAPE_F, dk(c, 0.15)) + S('M50 230L44 248L52 246Z', '#3d7be0');
    },
  };
  // (v2.17.8) the cups over the ears (at the sides of the head, the face clear), a band over the top joining them
  ART['earmuffs'] = {
    box: [26, 42, 158, 134],
    ex() {
      const c = '#ff8fbf',
        cup = (x) => S(bumps(ellPts(x, 118, 11, 12.5, -90, 270, 9).slice(0, 9), true, 0.58), c, crescent(x, 118, 11, 12.5, 3, 3)) + CF(x - 3.4, 113, 3, lt(c, 0.45));
      return DL('M41 106Q38 48 92 46Q146 48 143 106', '#c9d2e3', 4) + cup(41) + cup(143);
    },
  };
  const tote = () => {
    const c = '#e8dcc0';
    return L('M106 202Q108 190 116 190Q124 190 126 202', '#b8834a', 2.6) + S('M100 200L132 200L134 234L98 234Z', c, 'M122 200L132 200L134 234L124 234Z') + S('M112 212Q118 204 122 212Q118 222 112 212Z', '#3fae6a') + L('M117 210L117 224', '#2f8a4c', 1.4);
  };
  ART['tote-bag'] = {
    box: [64, 150, 140, 238],
    ic: () => DL('M70 156Q84 186 106 200', '#b8834a', 3) + tote(),
    ex(v) {
      if (v === 'back') return DL('M114 156L70 204', '#b8834a', 3) + G(tote(), MIR);
      return DL('M112 154Q118 184 108 200', '#b8834a', 3) + tote();
    },
  };
  ART['flame-shades'] = {
    box: [42, 96, 142, 134],
    ex(v) {
      if (v === 'back') return '';
      const flame = (x) => 'M' + (x - 12) + ' 124Q' + (x - 15) + ' 112 ' + (x - 8) + ' 104Q' + (x - 6) + ' 110 ' + (x - 2) + ' 110Q' + (x - 2) + ' 102 ' + (x + 4) + ' 98Q' + (x + 3) + ' 106 ' + (x + 9) + ' 108Q' + (x + 15) + ' 114 ' + (x + 12) + ' 124Q' + x + ' 130 ' + (x - 12) + ' 124Z';
      return temples('#e0a21f') + DL('M88 116Q92 112 96 116', '#e0a21f', 3) + P(flame(75), '#ff5d2b', ' fill-opacity=".85" stroke="#e0a21f" stroke-width="2.6"') + P(flame(109), '#ff5d2b', ' fill-opacity=".85" stroke="#e0a21f" stroke-width="2.6"') +
        F('M69 124Q66 116 71 112Q72 118 75 118Q75 112 79 110Q79 116 82 120Q82 126 69 124Z', '#ffd23f', 0.9) + F('M103 124Q100 116 105 112Q106 118 109 118Q109 112 113 110Q113 116 116 120Q116 126 103 124Z', '#ffd23f', 0.9);
    },
  };
  ART['led-visor'] = {
    box: [44, 100, 140, 134],
    ex(v) {
      if (v === 'back') return DL('M46 113Q92 121 138 113', '#22202e', 4);
      const px = [[66, 114], [70, 114], [68, 118], [64, 118], [72, 118], [68, 122], [100, 114], [104, 114], [102, 118], [98, 118], [106, 118], [102, 122], [116, 116], [84, 116]];
      return DL('M46 113L58 112M126 112L138 113', '#22202e', 4) + glowAt(92, 117, 38, 10, '#ff5d9e') + S('M56 108Q92 102 128 108L127 125Q92 130 57 125Z', '#14162b') +
        px.map(([x, y], j) => F(rr(x - 1.6, y - 1.6, 3.2, 3.2, 0.6), j < 12 ? '#ff5d9e' : '#3fffb0')).join('');
    },
  };
  ART['heart-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#ff6b8a', { rim: '#ffd6e0', c: '#ffffff', mini: F('M0 2C-3 0 -2.4 -2.6 0 -1.2C2.4 -2.6 3 0 0 2Z', '#e8414f') }, S('M0 12C-16 2 -12 -14 0 -5C12 -14 16 2 0 12Z', '#ff5d7a') + F('M-6 -6Q-3 -8 -1 -5', '#fff', 0.6), big),
  };
  ART['fishing-rod'] = {
    box: [16, 120, 64, 292],
    rot: 42,
    fs: 108,
    ex: () =>
      S(limb(46, 132, 46, 287, 1.6, 3.2), '#3d7be0', limb(47, 134, 47, 285, 0.6, 1)) + S(rr(42, 232, 8, 26, 3), '#2b2340') + C(52, 222, 5, '#c9d2e3', sw(1.6)) + L('M52 222L56 222', INK, 1.6) +
      L('M46 132Q30 150 28 186', '#ffffff', 1) + ball(28, 190, 3.6, 4, '#e8434a', { hl: false }) + F('M24.6 190L31.4 190Q31.4 194 28 194Q24.6 194 24.6 190Z', '#ffffff') + EF(46, 288, 2.6, 1.6, INK),
  };

  /* ---------- v2.12.5: flowery, pastel things for girls ---------- */
  ART['flower-crown'] = {
    box: [40, 54, 144, 96],
    ex() {
      const pts = ellPts(92, 92, 46, 26, 196, 344, 9);
      return L('M' + pts.map((q) => n(q[0]) + ' ' + n(q[1])).join('L'), '#5fbf4a', 3) + pts.map((q, j) => (j % 2 ? E(q[0], q[1] + 3, 4, 2, '#6cc65a', ' stroke="none" transform="rotate(-25 ' + q[0] + ' ' + (q[1] + 3) + ')"') : '') + flower5(n(q[0]), n(q[1]), j % 2 ? 3.4 : 4.4, ['#ff7aa8', '#ffd23f', '#b48cff', '#ffffff'][j % 4])).join('');
    },
  };
  const purse = (x, y) => S('M' + (x - 12) + ' ' + y + 'Q' + (x - 13) + ' ' + (y + 18) + ' ' + x + ' ' + (y + 18) + 'Q' + (x + 13) + ' ' + (y + 18) + ' ' + (x + 12) + ' ' + y + 'Z', '#ffc8dd') + S(rr(x - 12, y - 3, 24, 5, 2.4), '#ff9fcf') + flower5(x, y + 9, 3.6, '#ffffff', '#ffd23f');
  ART['flower-purse'] = {
    box: [64, 150, 134, 232],
    ic: () => DL('M72 156Q80 194 112 200', '#ff9fcf', 2.4) + purse(116, 204),
    ex(v) {
      if (v === 'back') return DL('M112 156L70 200', '#ff9fcf', 2.4) + G(mv(purse(116, 204), 'pouch', 114, 200, 26), MIR);
      return DL('M112 154Q118 184 112 200', '#ff9fcf', 2.4) + mv(purse(116, 204), 'pouch', 114, 200, 26);
    },
  };
  ART['bow-backpack'] = {
    box: [58, 150, 126, 234],
    ex(v) {
      const c = '#ffd6e6';
      if (v !== 'back') return DL('M72 154Q69 188 61.6 206', '#ff9fcf', 4.4) + DL('M112 154Q115 188 122.4 206', '#ff9fcf', 4.4);
      return S(rr(66, 166, 52, 62, 16), c, 'M104 166Q118 166 118 180L118 214Q118 228 104 228L98 228Q110 200 104 166Z') + S(rr(74, 196, 36, 24, 9), '#fff0f5') + bow(92, 176, '#ff7aa8', 1.3) + L('M78 204L106 204', '#ff9fcf', 1.4, ' stroke-dasharray="3 3"');
    },
  };
  ART['flower-glasses'] = {
    box: [42, 100, 142, 136],
    ex: (v) => (v === 'back' ? '' : temples('#ff7aa8') + DL('M88 117Q92 113 96 117', '#ff7aa8', 3) + [75, 109].map((x) => [0, 60, 120, 180, 240, 300].map((a) => C(n(x + 11 * Math.cos((a * Math.PI) / 180)), n(118 + 11 * Math.sin((a * Math.PI) / 180)), 6, '#ffc8dd', sw(1.6))).join('') + CF(x, 118, 10, '#fff6fb', 0.75) + C(x, 118, 10, 'none', ' stroke="#ff7aa8" stroke-width="1.6"') + shine(x)).join('')),
  };
  ART['lace-parasol'] = {
    box: [26, 120, 66, 292],
    rot: 42,
    fs: 108,
    ex: () =>
      S(limb(46, 196, 46, 286, 2, 2), '#f6f6f8') + S('M46 128L36 196Q46 202 56 196Z', '#ffc8dd', 'M46 128L56 196Q52 199 48 199Z') + P(bumps([[35, 196], [40, 200], [46, 201], [52, 200], [57, 196]], false, 0.8), 'none', ' stroke="#ffffff" stroke-width="2.4"') +
      L('M46 132L42 196M46 132L50 196', dk('#ffc8dd', 0.2), 1.2) + bow(46, 206, '#ff7aa8', 0.7) + ball(46, 126, 2.6, 2.6, '#ffd23f', { hl: false }) + S('M46 286Q46 292 40 292', 'none') + L('M46 286Q46 292 40 291', '#f6f6f8', 3),
  };
  ART['petal-cape'] = {
    box: [36, 146, 148, 286],
    ex(v) {
      const c = '#ffc8dd',
        petals = (y0) => [44, 58, 72, 86, 100, 114, 128].map((x, j) => E(x, y0 + (j % 2) * 3, 8, 11, j % 2 ? '#ffb0cc' : c)).join('');
      if (v === 'back')
        return S(CAPE_B, c, CAPE_B_SH) + petals(262) + [[74, 190], [110, 196], [92, 222], [70, 236], [114, 238]].map(([x, y], j) => flower5(x, y, 4, ['#ffffff', '#ff7aa8', '#ffd23f'][j % 3])).join('') + CAPE_FOLDS(dk(c, 0.2));
      return S(CAPE_F, dk(c, 0.1)) + flower5(44, 244, 3.6, '#ffffff');
    },
  };
  ART['bow-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#d9c8ff', { rim: '#ffc8dd', c: '#ffffff', mini: F('M0 0L-2.4 -1.6L-2.4 1.6ZM0 0L2.4 -1.6L2.4 1.6Z', '#ff7aa8') }, bow(0, -1, '#ff7aa8', 1.2) + [0, 90, 180, 270].map((a) => CF(n(14 * Math.cos((a * Math.PI) / 180)), n(14 * Math.sin((a * Math.PI) / 180)), 1.4, '#b48cff')).join(''), big),
  };

  /* ---------- v2.12.6: more for girls ---------- */
  const heartPurse = (x, y) => S(heartD(x, y + 6, 4.4), '#ff6b8a') + F(heartD(x - 3, y + 2, 1.2), '#fff', 0.6) + L('M' + (x - 8) + ' ' + (y + 2) + 'L' + (x + 8) + ' ' + (y + 2), dk('#ff6b8a', 0.25), 1.2);
  ART['heart-purse'] = {
    box: [64, 150, 136, 236],
    ic: () => DL('M72 156Q80 194 112 204', '#ff9fcf', 2.4) + heartPurse(116, 208),
    ex(v) {
      if (v === 'back') return DL('M112 156L70 204', '#ff9fcf', 2.4) + G(mv(heartPurse(116, 210), 'pouch', 113, 203, 30), MIR);
      return DL('M112 154Q118 184 112 204', '#ff9fcf', 2.4) + mv(heartPurse(116, 210), 'pouch', 113, 203, 30);
    },
  };
  ART['pearl-bracelet'] = {
    box: [-27, -46, 27, 46],
    w: (big) => {
      const bead = (x, y, r, j) => ball(n(x), n(y), r, r, j % 3 === 1 ? '#ffc8dd' : '#ffffff', { shc: '#e8dde8' });
      if (!big || big === 'back') return [-9.6, -6.4, -3.2, 0, 3.2, 6.4, 9.6].map((x, j) => bead(x, 0, 2.2, j)).join('');
      let g = '';
      for (let j = 0; j < 16; j++) {
        const a = (j / 16) * Math.PI * 2;
        g += bead(18 * Math.cos(a), 18 * Math.sin(a) * 0.9, 4.4, j);
      }
      return g + heartPurse(0, -6).replace(/#ff6b8a/g, '#ff9fcf');
    },
  };
  ART['flower-basket'] = {
    box: [20, 196, 72, 266],
    rot: 0,
    fs: 90,
    ex: () =>
      L('M38 232Q46 200 54 232', '#b8834a', 3) + [[38, 228, '#ff7aa8'], [46, 224, '#ffd23f'], [54, 228, '#b48cff'], [42, 222, '#ffffff'], [50, 222, '#ff9fcf']].map(([x, y, c]) => flower5(x, y, 3.2, c)).join('') +
      S('M34 230L58 230L55 250Q46 254 37 250Z', '#d9a45a', 'M50 230L58 230L55 250Q52 252 49 252Z') + L('M35 236L57 236M36 243L56 243M42 230L42 251M50 230L50 252', dk('#d9a45a', 0.2), 1.2),
  };
  ART['lace-cape'] = {
    box: [36, 146, 148, 286],
    ex(v) {
      const c = '#fbf7f2',
        hem = (y) => P(bumps([[42, y], [56, y + 6], [70, y + 2], [84, y + 7], [100, y + 2], [114, y + 7], [128, y + 2], [142, y]], false, 0.7), 'none', ' stroke="#ffffff" stroke-width="5"');
      if (v === 'back')
        return S(CAPE_B, c, CAPE_B_SH) + hem(262) + grid(16, 16, (x, y) => (y > 170 && y < 256 && x > 52 && x < 132 ? C(x, y, 2.4, 'none', ' stroke="#e8dde8" stroke-width="1.2"') : '')) + flower5(92, 200, 5, '#ffc8dd') + CAPE_FOLDS('#e8dde8');
      return S(CAPE_F, '#efe9e2') + hem(258);
    },
  };

  /* ---------- v2.14.0: the picture detective's cap and magnifying glass ---------- */
  // a deerstalker: checked cloth, a peak at the front and the back, its ear flaps tied up on top with a bow
  ART['detective-cap'] = {
    box: [36, 36, 148, 116],
    ex(v) {
      const c = '#b08a5a',
        ln = L('M60 66Q62 80 60 94M76 54Q78 74 76 92M92 50L92 90M108 54Q106 74 108 92M124 66Q122 80 124 94M50 78Q92 70 134 78', dk(c, 0.28), 1.4);
      const peak = (y, d) => S('M58 ' + y + 'Q92 ' + (y + 10 * d) + ' 126 ' + y + 'Q122 ' + (y + 14 * d) + ' 92 ' + (y + 18 * d) + 'Q62 ' + (y + 14 * d) + ' 58 ' + y + 'Z', dk(c, 0.1));
      const dome = S('M47 95C45 63 66 49 92 49C118 49 139 63 137 95Z', c, 'M114 53C130 61 139 75 137 95L125 95Q127 69 114 53Z', 'M57 80C58 67 66 60 74 57C67 65 63 73 61 84Z') + ln;
      const bow = S('M92 48Q82 38 76 44Q78 52 92 50Z', dk(c, 0.15)) + S('M92 48Q102 38 108 44Q106 52 92 50Z', dk(c, 0.15)) + C(92, 48, 3.4, dk(c, 0.3));
      const flaps = S('M52 72Q62 58 74 60L72 70Q62 70 56 80Z', dk(c, 0.06)) + S('M132 72Q122 58 110 60L112 70Q122 70 128 80Z', dk(c, 0.06));
      return v === 'back' ? dome + flaps + peak(93, 1) + bow : dome + flaps + peak(93, 1) + bow;
    },
  };
  // a magnifying glass: a wooden handle and a brass ring round a glinting lens
  ART['magnifier'] = {
    box: [18, 128, 74, 244],
    rot: 30,
    fs: 100,
    ex: () =>
      S(rr(42, 182, 9, 52, 4.2), '#8a5a35', rr(47, 182, 4, 52, 2)) + S(rr(40, 178, 13, 8, 3), '#e0b84a') + C(46.5, 156, 23, '#e0b84a', sw(2.6)) + C(46.5, 156, 17, '#cfeeff', sw(2)) +
      F('M36 150Q40 140 50 139Q42 144 40 154Z', '#ffffff', 0.85) + CF(56, 165, 2.4, '#ffffff', 0.7),
  };

  /* ---------- v2.13.8: more cool hats (and some for girls) ---------- */
  // a leather pilot cap: goggles on top, flaps over the ears
  ART['pilot-cap'] = {
    box: [34, 40, 150, 140],
    ex(v) {
      const c = '#9a6236';
      const flap = S('M44 90L42 118Q43 130 52 130Q61 130 62 118L62 92Z', c, 'M55 92L62 92L62 118Q61 130 52 130Q58 122 55 92Z') + L('M52 130L54 138', dk(c, 0.3), 2.4);
      const dome = S('M46 96C44 62 66 48 92 48C118 48 140 62 138 96Z', c, 'M114 52C130 60 140 74 138 96L126 96Q128 70 114 52Z', 'M57 80C58 66 66 59 75 56C67 64 63 72 61 84Z') + L('M92 49L92 88', dk(c, 0.25), 1.6);
      const strap = L('M46 78Q92 62 138 78', '#5a3a2a', 4.4);
      if (v === 'back') return flap + G(flap, MIR) + dome + strap + S(rr(86, 63, 12, 7, 2), '#c9d2e3');
      const lens = (x) => C(x, 70, 10.5, '#5c6680', sw(2.4)) + C(x, 70, 7, '#8fd3ff', sw(1.4)) + CF(x - 2.6, 67.4, 2, '#ffffff', 0.85);
      return flap + G(flap, MIR) + dome + S('M45 89Q92 81 139 89L139 99Q92 91 45 99Z', '#f4ecdc', 'M118 87Q132 87 139 89L139 99Q130 96 120 95Z') + strap + lens(75) + lens(109) + L('M85.5 70L98.5 70', '#5c6680', 3);
    },
  };
  // a ranch hat: a dented crown, a band, a wide brim curling up at the sides
  ART['ranch-hat'] = {
    box: [16, 38, 168, 114],
    ex() {
      const c = '#b07a43';
      return S('M50 98C48 68 56 48 70 46Q82 54 92 50Q102 54 114 46C128 48 136 68 134 98Z', c, 'M114 46C128 48 136 68 134 98L122 98Q124 64 114 46Z', 'M58 80C58 66 62 56 68 52C64 62 62 72 62 84Z') + L('M92 52L92 68', dk(c, 0.3), 1.6) +
        S('M50 84Q92 78 134 84L134 94Q92 88 50 94Z', '#5a3a2a') + C(66, 88.6, 2.6, '#ffd23f', sw(1.4)) +
        S('M20 82Q24 94 46 96Q92 100 138 96Q160 94 164 82Q170 96 156 104Q92 114 28 104Q14 96 20 82Z', dk(c, 0.06), 'M22 94Q30 102 48 104Q92 110 136 104Q154 102 162 94Q160 104 146 107Q92 115 38 107Q24 104 22 94Z');
    },
  };
  // a green beanie with orange dino spikes along the top
  ART['dino-beanie'] = {
    box: [40, 28, 144, 104],
    ex() {
      const c = '#5cc46a';
      let sp = '';
      [[-60, 8], [-30, 10.5], [0, 11.5], [30, 10.5], [60, 8]].forEach(([a, w]) => {
        const t = (a * Math.PI) / 180,
          s = Math.sin(t),
          k = Math.cos(t),
          bx = 92 + 40 * s,
          by = 96 - 40 * k;
        sp += S('M' + n(bx - w * k) + ' ' + n(by - w * s) + 'L' + n(92 + (66 - Math.abs(a) / 8) * s) + ' ' + n(96 - (66 - Math.abs(a) / 8) * k) + 'L' + n(bx + w * k) + ' ' + n(by + w * s) + 'Z', '#ffb347');
      });
      return sp + S('M48 96C46 64 66 50 92 50C118 50 138 64 136 96Z', c, 'M114 54C130 62 138 76 136 96L124 96Q126 70 114 54Z', 'M58 80C59 68 66 61 74 58C68 66 64 74 62 84Z') +
        CF(72, 72, 4, lt(c, 0.35)) + CF(104, 64, 3, lt(c, 0.35)) + CF(116, 78, 3.6, lt(c, 0.35)) + S('M45 88Q92 80 139 88L139 100Q92 92 45 100Z', dk(c, 0.15)) + L('M58 86L58 97M72 84L72 95M86 83L86 94M100 83L100 94M114 84L114 95M128 86L128 97', dk(c, 0.35), 1.4);
    },
  };
  // a red firefighter's helmet: a ridge, a gold badge, a long brim at the back
  ART['fire-helmet'] = {
    box: [30, 36, 154, 112],
    ex(v) {
      const c = '#e8392f';
      const dome = S('M46 94C44 60 66 44 92 44C118 44 140 60 138 94Z', c, 'M114 48C132 56 140 72 138 94L127 94Q129 66 114 48Z', 'M57 78C59 63 68 55 77 53C68 61 63 71 61 83Z') + S('M87 45Q92 42 97 45L98 92L86 92Z', dk(c, 0.12));
      if (v === 'back') return dome + S('M34 88Q92 102 150 88L154 101Q92 122 30 101Z', dk(c, 0.1), 'M120 96Q142 92 152 95L154 101Q140 108 122 111Z');
      return S('M36 92Q92 80 148 92Q152 102 140 104Q92 95 44 104Q32 102 36 92Z', dk(c, 0.1), 'M124 88Q144 90 148 92Q152 102 140 104Q130 101 122 98Z') + dome +
        S('M79 58L105 58L107 73Q92 90 77 73Z', '#ffd23f', 'M100 58L105 58L107 73Q100 82 94 84Q102 72 100 58Z') + P(star5(92, 70, 6.4, 2.8), '#ef4b4b', sw(1.2));
    },
  };
  /* (v2.17.8) helmets (Hats): drawn over the head like the firefighter's; the full ones have a see-through visor, so the
     face and glasses show through it. Front and back. */
  const HELM_DOME = 'M46 94C44 60 66 44 92 44C118 44 140 60 138 94Z',
    HELM_SH = 'M114 48C132 56 140 72 138 94L127 94Q129 66 114 48Z',
    HELM_HL = 'M57 78C59 63 68 55 77 53C68 61 63 71 61 83Z',
    HELM_FULL = 'M36 112C34 70 60 46 92 46C124 46 150 70 148 112C148 142 142 160 128 168L56 168C42 160 36 142 36 112Z',
    HELM_FULL_SH = 'M128 54C142 66 148 86 148 112C148 142 142 160 128 168L121 168Q137 142 137 112Q136 80 128 54Z',
    HELM_WIN = 'M50 94Q92 80 134 94L136 134Q92 158 48 134Z';
  const helmDome = (c, d) => S(d || HELM_DOME, c, d ? null : HELM_SH, d ? null : HELM_HL);
  // a whole-head helmet: the shell round a window (win), the window glass tinted (see-through), glints on it
  const helmFull = (c, glass, op, win, shell) => {
    const sh = shell || HELM_FULL,
      w = win || HELM_WIN;
    return '<path d="' + sh + w + '" fill="' + c + '" fill-rule="evenodd" stroke="none"/>' + (shell ? '' : F(HELM_FULL_SH, dk(c))) + F(w, glass, op) +
      L('M60 104Q66 92 80 88', '#ffffff', 4, ' opacity=".75"') + L('M120 132Q126 126 128 116', '#ffffff', 2.4, ' opacity=".55"') + P(sh, 'none') + P(w, 'none');
  };
  const helmBack = (c, shell) => S(shell || HELM_FULL, c, shell ? null : HELM_FULL_SH, 'M50 96Q54 72 70 58Q58 76 56 100Z');
  // 1 a bike helmet: streamlined, air vents, a little peak
  ART['bike-helmet'] = {
    box: [36, 36, 148, 104],
    ex(v) {
      const c = '#3d7be0',
        d = 'M44 96C40 62 64 42 94 42C124 42 146 62 140 92Q118 86 92 87Q66 88 44 96Z',
        top = S(d, c, 'M118 48C136 58 146 74 140 92L130 89Q134 68 118 48Z', 'M56 80C58 64 66 56 74 53C66 62 62 72 60 84Z') +
          F('M70 50Q66 62 68 76L74 76Q72 62 76 49Z M89 45Q87 58 88 72L96 72Q96 58 96 45Z M110 49Q114 62 112 76L118 76Q120 62 116 50Z', dk(c, 0.35)) + L('M48 90Q92 78 138 88', lt(c, 0.4), 2.4);
      return top + (v === 'back' ? S('M80 88Q92 94 104 88L104 98Q92 104 80 98Z', '#2b2340') : S('M56 90Q92 80 128 88L126 98Q92 90 58 100Z', '#2b2340'));
    },
  };
  // 2 a builder's hard hat: a ridge on top, a brim all round
  ART['hard-hat'] = {
    box: [30, 40, 154, 106],
    ex(v) {
      const c = '#ffc928';
      return S('M34 94Q92 83 150 94Q153 102 142 104Q92 95 42 104Q31 102 34 94Z', dk(c, 0.08), 'M126 90Q146 91 150 94Q153 102 142 104Q132 101 124 99Z') + helmDome(c) + S('M86 47Q92 44 98 47L99 93L85 93Z', dk(c, 0.1)) + (v === 'back' ? '' : L('M66 92Q64 74 72 60M118 92Q120 74 112 60', dk(c, 0.18), 1.8));
    },
  };
  // 3 a miner's helmet with a lamp that shines
  ART['miner-helmet'] = {
    box: [30, 34, 154, 106],
    ex(v) {
      const c = '#f08a24';
      return S('M36 94Q92 84 148 94Q151 101 141 103Q92 95 43 103Q33 101 36 94Z', dk(c, 0.15)) + helmDome(c) + L('M48 84Q92 72 136 84', dk(c, 0.25), 3) +
        (v === 'back' ? '' : glowAt(92, 70, 26, 20, '#fff3a8') + S(rr(80, 60, 24, 20, 6), '#5c6680') + C(92, 70, 7.4, '#fff3a8', sw(2)) + CF(90, 68, 2.4, '#ffffff'));
    },
  };
  // 4 a knight's helmet: silver, the visor down (a see-through grille), a red plume
  ART['knight-helmet'] = {
    box: [30, 6, 154, 170],
    ex(v) {
      const c = '#c9d2e3',
        plume = S('M90 48Q80 26 96 10Q98 24 108 22Q102 34 106 46Z', '#ef4b4b', 'M98 18Q104 28 106 46L98 47Q102 32 98 18Z') + L('M94 44Q90 32 96 18', dk('#ef4b4b', 0.3), 1.6);
      if (v === 'back') return plume + helmBack(c) + L('M92 48L92 166', dk(c, 0.2), 2);
      return plume + helmFull(c, '#8a94aa', 0.28) + L('M58 104H126M56 116H128M58 128H126', '#5c6680', 2.2, ' opacity=".8"') + L('M92 48L92 88', dk(c, 0.2), 2) + CF(46, 112, 2.4, dk(c, 0.3)) + CF(138, 112, 2.4, dk(c, 0.3));
    },
  };
  // 5 a ski helmet, its goggles down over the eyes (orange, see-through)
  ART['ski-helmet'] = {
    box: [36, 40, 148, 132],
    ex(v) {
      const c = '#2fb89a',
        d = 'M44 100C42 60 64 44 92 44C120 44 142 60 140 100Z';
      if (v === 'back') return helmDome(c, d) + DL('M42 112Q92 104 142 112', '#ff5d9e', 5);
      return helmDome(c, d) + DL('M42 114L56 112M128 112L142 114', '#ff5d9e', 5) + S(rr(54, 98, 76, 32, 15), '#2b2340', null, null).replace('fill="#2b2340"', 'fill="#2b2340" fill-opacity=".35"') +
        F(rr(58, 101, 32, 26, 12), '#ff9a3c', 0.4) + F(rr(94, 101, 32, 26, 12), '#ff9a3c', 0.4) + L('M64 108Q68 104 74 104M100 108Q104 104 110 104', '#fff', 2.6, ' opacity=".8"');
    },
  };
  // 6 a skate helmet: round and shiny, stickers on it
  ART['skate-helmet'] = {
    box: [36, 38, 148, 104],
    ex(v) {
      const c = '#ff5d9e',
        dome = S('M44 98C40 60 64 42 92 42C120 42 144 60 140 98Q92 88 44 98Z', c, 'M118 48C136 58 146 76 140 98L130 95Q134 70 118 48Z', 'M54 84C56 64 66 54 78 50C66 60 60 72 58 88Z');
      if (v === 'back') return dome + P(star5(92, 68, 8, 3.6), '#ffd23f', sw(1.6));
      return dome + P(star5(70, 66, 7, 3.2), '#ffd23f', sw(1.6)) + P('M106 54L98 70L105 70L100 84L114 64L106 64L110 54Z', '#7fd8ff', sw(1.6)) + C(118, 82, 5, '#ffffff', sw(1.6)) + CF(118, 82, 2.2, '#3fae6a');
    },
  };
  // 7 a racing helmet: the whole head, a clear visor, two stripes over the top
  ART['race-helmet'] = {
    box: [30, 40, 154, 172],
    ex(v) {
      const c = '#ffffff',
        stripes = F('M80 47Q84 46 88 46L88 92L80 94Z M96 46Q100 46 104 47L104 94L96 92Z', '#ef4b4b');
      if (v === 'back') return helmBack(c) + F('M80 47Q84 46 88 46L88 166L80 166Z M96 46Q100 46 104 47L104 166L96 166Z', '#ef4b4b') + P(HELM_FULL, 'none');
      return helmFull(c, '#7fd8ff', 0.22) + stripes + P(HELM_FULL, 'none') + P(HELM_WIN, 'none') + F(rr(84, 150, 16, 8, 3), '#2b2340');
    },
  };
  // 8 a riding helmet: dark velvet, a short peak, a little bow at the back
  ART['riding-helmet'] = {
    box: [36, 40, 148, 108],
    ex(v) {
      const c = '#3a3550',
        dome = helmDome(c) + L('M92 46L92 90', lt(c, 0.25), 1.6);
      if (v === 'back') return dome + S('M80 90Q86 80 92 90Q98 80 104 90Q98 98 92 92Q86 98 80 90Z', '#ff8fbf') + CF(92, 91, 3, '#ff8fbf');
      return dome + S('M56 92Q92 84 128 92L132 102Q92 94 52 102Z', dk(c, 0.2));
    },
  };
  // 9 a robot helmet: a silver box, a glowing see-through screen, bolts, an antenna with a light
  ART['robot-helmet'] = {
    box: [30, 16, 154, 172],
    ex(v) {
      const c = '#b8c4d6',
        shell = 'M38 70Q38 50 58 50L126 50Q146 50 146 70L146 150Q146 168 126 168L58 168Q38 168 38 150Z',
        win = 'M52 92Q52 84 60 84L124 84Q132 84 132 92L132 136Q132 146 122 146L62 146Q52 146 52 136Z',
        ant = L('M92 50L92 30', '#5c6680', 3) + glowAt(92, 27, 9, 9, '#ff5d5d') + ball(92, 27, 5, 5, '#ef4b4b', { hl: false }),
        bolts = [[50, 62], [134, 62], [50, 158], [134, 158]].map(([x, y]) => C(x, y, 2.6, dk(c, 0.2), sw(1.4))).join('');
      if (v === 'back') return ant + helmBack(c, shell) + bolts + L('M56 80H128M56 96H128M56 112H128', dk(c, 0.2), 1.8);
      return ant + helmFull(c, '#3fe0ff', 0.26, win, shell) + bolts + L('M52 92H132', '#3fe0ff', 1.6, ' opacity=".7"') + S(ellD(38, 112, 7, 11), '#5c6680') + S(ellD(146, 112, 7, 11), '#5c6680');
    },
  };
  // 10 a golden helmet with a red brush crest
  ART['crest-helmet'] = {
    box: [36, 8, 148, 110],
    ex(v) {
      const c = '#ffc928';
      return S('M66 52Q70 16 92 12Q114 16 118 52Z', '#ef4b4b', 'M104 16Q118 24 118 52L108 52Q110 30 104 16Z') + L('M76 46Q78 26 88 18M92 46L92 16M108 46Q106 26 96 18', dk('#ef4b4b', 0.3), 1.6) +
        helmDome(c) + S('M48 86Q92 76 136 86L136 96Q92 86 48 96Z', dk(c, 0.15)) + (v === 'back' ? '' : CF(92, 88, 3.4, '#ef4b4b'));
    },
  };
  // 11 a diving helmet: brass, a round glass window, bolts round it
  ART['diver-helmet'] = {
    box: [26, 40, 158, 176],
    ex(v) {
      const c = '#d89a3a',
        shell = 'M30 116A62 62 0 1 0 154 116A62 62 0 1 0 30 116Z',
        win = 'M50 116A42 40 0 1 0 134 116A42 40 0 1 0 50 116Z',
        collar = S(rr(52, 162, 80, 14, 6), dk(c, 0.15)) + [64, 80, 104, 120].map((x) => CF(x, 169, 2.4, '#fff3c4')).join('');
      if (v === 'back') return helmBack(c, shell) + collar + C(92, 80, 9, dk(c, 0.2), sw(2));
      return helmFull(c, '#7fd8ff', 0.25, win, shell) + C(92, 116, 44, 'none', ' stroke="' + dk(c, 0.25) + '" stroke-width="4"') + [[92, 70], [136, 116], [92, 162], [48, 116], [124, 84], [60, 84], [124, 148], [60, 148]].map(([x, y]) => CF(x, y, 2.6, '#fff3c4')).join('') + collar;
    },
  };
  // 12 a bubble helmet: all glass, a coloured ring round the neck
  ART['bubble-helmet'] = {
    box: [26, 40, 158, 176],
    ex(v) {
      const g = 'M30 112A62 62 0 1 0 154 112A62 62 0 1 0 30 112Z',
        ring = S('M44 160Q92 182 140 160L142 170Q92 192 42 170Z', '#ff5d9e', null, null) + [60, 80, 104, 124].map((x, j) => CF(x, j % 2 ? 175 : 173, 2.4, ['#ffd23f', '#3fe0ff'][j % 2])).join('');
      return F(g, '#bfe6ff', v === 'back' ? 0.3 : 0.18) + L('M46 92Q54 64 80 54', '#ffffff', 5, ' opacity=".8"') + L('M132 140Q140 128 142 112', '#ffffff', 3, ' opacity=".55"') + P(g, 'none') + ring;
    },
  };
  // 13 a dragon helmet: green scales, spikes along the top, an amber see-through visor
  ART['dragon-helmet'] = {
    box: [30, 18, 154, 172],
    ex(v) {
      const c = '#3fae6a',
        spikes = S('M62 58L66 34L76 52L84 28L92 48L100 28L108 52L118 34L122 58Z', '#ffd23f', null, null),
        scales = L('M58 70Q64 64 70 70M76 62Q82 56 88 62M96 62Q102 56 108 62M114 70Q120 64 126 70', dk(c, 0.25), 1.8);
      if (v === 'back') return spikes + helmBack(c) + scales + L('M70 90Q76 84 82 90M102 90Q108 84 114 90M84 120Q90 114 96 120', dk(c, 0.25), 1.8);
      return spikes + helmFull(c, '#ffb347', 0.3) + scales + S('M40 100L30 92L42 90Z', '#ffd23f') + S('M144 100L154 92L142 90Z', '#ffd23f');
    },
  };
  // 14 a hockey helmet with a clear face shield
  ART['hockey-helmet'] = {
    box: [36, 40, 148, 160],
    ex(v) {
      const c = '#3a3f52',
        dome = helmDome(c, 'M42 104C40 62 62 44 92 44C122 44 144 62 142 104L132 104Q130 96 92 92Q54 96 52 104Z') + F('M66 52Q70 62 68 72L74 72Q74 62 72 50Z M112 50Q110 62 110 72L116 72Q118 62 118 52Z', dk(c, 0.4));
      if (v === 'back') return helmDome(c, 'M42 104C40 62 62 44 92 44C122 44 144 62 142 104Q92 112 42 104Z') + F(rr(84, 84, 16, 10, 4), '#ffffff');
      const shield = 'M50 98Q92 88 134 98L132 134Q92 146 52 134Z';
      return dome + F(shield, '#d8f1ff', 0.22) + P(shield, 'none') + L('M58 104Q66 98 76 98', '#ffffff', 3, ' opacity=".8"') + CF(48, 104, 3, '#c9d2e3') + CF(136, 104, 3, '#c9d2e3');
    },
  };
  // 15 a jet pilot's helmet: the tinted visor half down (see-through), a mask hose
  ART['jet-helmet'] = {
    box: [30, 40, 154, 170],
    ex(v) {
      const c = '#e8eef6',
        visor = 'M46 92Q92 74 138 92L136 124Q92 112 48 124Z';
      if (v === 'back') return helmBack(c) + F('M86 46Q92 45 98 46L98 166L86 166Z', '#3d7be0') + P(HELM_FULL, 'none');
      return helmFull(c, '#bfe6ff', 0.14) + F('M86 46Q92 45 98 46L98 80L86 82Z', '#3d7be0') + F(visor, '#ffb347', 0.38) + P(visor, 'none') + L('M56 96Q70 88 86 86', '#ffffff', 3, ' opacity=".8"') + CF(42, 110, 3.4, '#c9d2e3') + CF(142, 110, 3.4, '#c9d2e3');
    },
  };
  // headphones with glowing rings
  ART['glow-headphones'] = {
    box: [28, 40, 156, 136],
    ex() {
      const g = '#3fe0ff',
        cup = (x) => glowAt(x, 112, 16, 20, g) + S(rr(x - 11, 96, 22, 32, 9), '#2b2b38') + C(x, 112, 7, '#14162b', ' stroke="' + g + '" stroke-width="2.4"') + CF(x, 112, 2.4, g);
      return DL('M48 104Q44 48 92 46Q140 48 136 104', '#3a3a4a', 5) + L('M56 66Q68 52 90 50', g, 1.6) + cup(46) + cup(138);
    },
  };
  // (for girls) a pink beret with a heart pin
  ART['beret'] = {
    box: [36, 36, 152, 104],
    ex() {
      const c = '#ff8fbf';
      return L('M92 52L94 42', INK, 3) + C(94, 41, 2.8, c, sw(2)) + S('M48 92Q34 72 56 58Q78 46 112 50Q148 56 148 76Q146 92 126 94Q92 98 48 92Z', c, 'M120 52Q148 58 148 76Q146 92 126 94Q134 74 120 52Z', 'M58 66Q70 56 86 54Q70 60 62 70Z') +
        S('M50 86Q92 80 134 86L134 96Q92 90 50 96Z', dk(c, 0.15)) + S(heartD(118, 72, 1.9), '#ff4f7b') + CF(115.6, 69.6, 1.2, '#fff', 0.7);
    },
  };
  const headband = (c) => DL('M50 98Q46 52 92 50Q138 52 134 98', c, 4.4);
  // a headband with a big bow
  ART['bow-headband'] = {
    box: [36, 30, 148, 104],
    ex() {
      const c = '#ff6b8a',
        bow = S('M-2 2L-11 17L-4 16L1 6Z', dk(c, 0.1)) + S('M2 2L11 17L4 16L-1 6Z', dk(c, 0.1)) + S('M0 0C-6 -15 -25 -17 -25 -2C-25 11 -8 8 0 0Z', c, null, 'M-20 -6Q-19 -12 -13 -11Q-18 -8 -18 -3Z') + S('M0 0C6 -15 25 -17 25 -2C25 11 8 8 0 0Z', c) + C(0, 0, 4.6, dk(c, 0.12));
      return headband(c) + G(bow, ' transform="translate(68 56) rotate(-18)"');
    },
  };
  // a headband with kitty ears
  ART['kitty-headband'] = {
    box: [36, 26, 148, 104],
    ex() {
      const c = '#3a3346',
        ear = S('M56 66L57 32L80 54Z', c) + F('M61 58L61.4 41L73 53Z', '#ffb3cf');
      return ear + G(ear, MIR) + headband(c);
    },
  };
  // a floppy lilac sun hat with a ribbon and a flower
  ART['floppy-hat'] = {
    box: [10, 44, 174, 118],
    ex() {
      const c = '#cdb6ff';
      return S('M50 96C48 62 68 50 92 50C116 50 136 62 134 96Z', c, 'M114 54C130 62 136 76 134 96L124 96Q126 70 114 54Z', 'M58 80C59 68 66 61 74 58C68 66 64 74 62 84Z') + S('M49 78Q92 70 135 78L136 88Q92 80 48 88Z', '#ff8fbf') +
        S('M14 98Q22 84 48 90Q92 78 136 90Q162 84 170 98Q174 110 154 110Q136 116 118 110Q92 106 66 110Q48 116 30 110Q10 110 14 98Z', c, 'M140 92Q162 88 170 98Q174 110 154 110Q136 116 118 110Q140 104 140 92Z', 'M26 96Q36 90 48 93Q36 96 30 102Z') + flower5(122, 80, 4.8, '#ffffff', '#ffd23f');
    },
  };
  // a silver sparkle tiara with pink and lilac gems
  ART['sparkle-tiara'] = {
    box: [44, 40, 140, 96],
    ex(v) {
      if (v === 'back') return S('M56 88L54 70L66 77L74 60L84 73L92 48L100 73L110 60L118 77L130 70L128 88Q92 80 56 88Z', '#d4dbe8') + L('M57 84Q92 76 127 84', '#c9d2e3', 1.6);
      return S('M56 88L54 70L66 77L74 60L84 73L92 48L100 73L110 60L118 77L130 70L128 88Q92 80 56 88Z', '#e4e9f4', 'M100 73L110 60L118 77L130 70L128 88Q112 84 98 83Z') + L('M57 84Q92 76 127 84', '#c9d2e3', 1.6) +
        C(92, 66, 4.6, '#ff7aa8', sw(1.6)) + C(74, 73, 3, '#b48cff', sw(1.4)) + C(110, 73, 3, '#b48cff', sw(1.4)) + CF(61, 80, 2, '#7fd8ff') + CF(123, 80, 2, '#7fd8ff') + CF(90.6, 64.4, 1.4, '#fff', 0.8) +
        glint(80, 56, 4.4, 0) + glint(112, 52, 3.6, 1.1);
    },
  };

  /* ---------- shields: local coordinates around (0,0), worn on the other arm ---------- */
  const KITE = 'M0 -26Q16 -26 23 -20Q23 6 0 27Q-23 6 -23 -20Q-16 -26 0 -26Z';
  const KITE_IN = 'M0 -19.5Q12 -19.5 17.5 -15Q17.5 4.5 0 20.5Q-17.5 4.5 -17.5 -15Q-12 -19.5 0 -19.5Z';
  const KITE_SH = 'M0 -26Q16 -26 23 -20Q23 6 0 27Q12 6 10 -24Z';
  /* (v2.10.0) a shield seen from behind (the explorer's back view): plain, its rim's colour, a darker panel, an arm
     strap and the grip the hand holds (greyish leather, so colour versions keep it brown) */
  const shieldBack = (R, c, k) =>
    S(R, c) + G(F(R, dk(c, 0.18)), ' transform="scale(' + (k || 0.8) + ')"') +
    [-11, 9].map((y) => S('M-15 ' + y + 'Q0 ' + (y - 2) + ' 15 ' + y + 'L15 ' + (y + 6) + 'Q0 ' + (y + 4) + ' -15 ' + (y + 6) + 'Z', '#6e5c50') + CF(-12.5, y + 3, 1.4, '#c9d2e3') + CF(12.5, y + 3, 1.4, '#c9d2e3')).join('');
  const SUN_R = 'M0 -25A25 25 0 1 0 0.01 -25Z';
  ART['sturdy-shield'] = {
    box: [-26, -29, 26, 30],
    fx: [[-10, -14]],
    bk: () => shieldBack(KITE, '#d5dceb'),
    sh() {
      return S(KITE, '#d5dceb', KITE_SH) + S(KITE_IN, '#3f7fe0', 'M0 -19.5Q12 -19.5 17.5 -15Q17.5 4.5 0 20.5Q9 4 7.5 -18Z') + P('M-11 -7L0 3L11 -7L11 1L0 11L-11 1Z', '#fff', sw(2)) +
        [[-17, -20], [17, -20], [0, 22.5]].map((p) => CF(p[0], p[1], 1.8, '#8d97b0')).join('') + F('M-14 -14Q-12 -17 -8 -17Q-12 -10 -13 -2Z', '#fff', 0.6);
    },
  };
  ART['hero-shield'] = {
    box: [-26, -29, 26, 30],
    fx: [[-10, -14], [12, 8]],
    aura: [0, 0, 34, 36],
    bk: () => shieldBack(KITE, GOLD),
    sh() {
      return S(KITE, GOLD, KITE_SH) + S(KITE_IN, '#7a5cff', 'M0 -19.5Q12 -19.5 17.5 -15Q17.5 4.5 0 20.5Q9 4 7.5 -18Z') + P(star5(0, -1, 9.5, 4.2), GOLD, sw(2)) +
        F('M-14 -14Q-12 -17 -8 -17Q-12 -10 -13 -2Z', '#fff', 0.6);
    },
  };
  ART['sun-shield'] = {
    box: [-27, -27, 27, 27],
    fx: [[-12, -12]],
    bk: () => shieldBack(SUN_R, '#ff9f1c'),
    sh() {
      return ball(0, 0, 25, 25, '#ff9f1c', { hl: false }) + ball(0, 0, 19, 19, '#ffd23f', { hl: false }) + P(raysD(0, 0, 9.5, 17, 8, 15), '#ff8a3d', sw(1.6)) +
        ball(0, 0, 10, 10, '#fff1a8', { sh: false }) + cuteEyes(-3.6, -1, 3.6, -1, 1.6) + smile(0, 3, 3, 1.6) + F('M-18 -9Q-15 -16 -9 -18Q-14 -12 -15 -5Z', '#fff', 0.6);
    },
  };
  ART['starry-shield'] = {
    box: [-26, -29, 26, 30],
    fx: [[-12, -12], [12, 10], [0, -22]],
    bk: () => shieldBack(KITE, '#d5dceb'),
    sh() {
      return S(KITE, '#d5dceb', KITE_SH) + S(KITE_IN, '#2f5fc4', 'M0 -19.5Q12 -19.5 17.5 -15Q17.5 4.5 0 20.5Q9 4 7.5 -18Z') +
        // a red bird with stepped feathers, its head turned to one side, and a fanned tail
        P('M-2 -3L-15 -11L-13.5 -7L-16 -5L-11.5 -2.6L-13 0.6L-5 0.6L-3.4 5L-6 10L0 7.6L6 10L3.4 5L5 0.6L13 0.6L11.5 -2.6L16 -5L13.5 -7L15 -11L2 -3Z', '#e8433f', sw(1.5)) +
        C(0, -5.6, 3.2, '#e8433f', sw(1.4)) + P('M2.6 -7L6.6 -6.4L3 -4.6Z', '#ffd23f', sw(1)) + CF(0.8, -6.4, 0.9, '#fff') +
        P('M0 -17.6L2.6 -14.4L0 -11.4L-2.6 -14.4Z', '#ffd23f', sw(1.3)) + [[-17, -20], [17, -20], [0, 22.5]].map((p) => CF(p[0], p[1], 1.8, '#8d97b0')).join('') + F('M-14 -14Q-12 -17 -8 -17Q-12 -10 -13 -2Z', '#fff', 0.5);
    },
  };

  ART['round-shield'] = {
    box: [-26, -26, 26, 26],
    fx: [[-10, -12]],
    bk: () => shieldBack('M0 -24A24 24 0 1 0 0.01 -24Z', '#b9844e') + L('M-12 -21L-12 -11M-12 -5L-12 9M-12 15L-12 21M0 -24L0 -13M0 -7L0 7M0 13L0 24M12 -21L12 -11M12 -5L12 9M12 15L12 21', dk('#b9844e', 0.45), 1.4),
    sh() {
      const R = 'M0 -24A24 24 0 1 0 0.01 -24Z';
      return S(R, '#b9844e', 'M8 -22A24 24 0 0 1 0.01 24Q14 4 8 -22Z') + L('M-12 -21L-12 21M0 -24L0 24M12 -21L12 21', dk('#b9844e', 0.3), 1.6) + C(0, 0, 19.5, 'none', ' stroke="#8d97b0" stroke-width="2.6"') +
        ball(0, 0, 6, 6, '#c9d2e3') + [0, 90, 180, 270].map((a) => CF(n(15 * Math.cos((a * Math.PI) / 180)), n(15 * Math.sin((a * Math.PI) / 180)), 1.8, '#8d97b0')).join('');
    },
  };
  // a small wooden buckler with a painted star (surprise gift)
  ART['star-buckler'] = {
    box: [-21, -21, 21, 21],
    bk: () => shieldBack('M0 -19A19 19 0 1 0 0.01 -19Z', '#b9844e', 0.74),
    sh() {
      const w = '#b9844e',
        R = 'M0 -19A19 19 0 1 0 0.01 -19Z',
        I = 'M0 -13.6A13.6 13.6 0 1 0 0.01 -13.6Z';
      return S(R, w, 'M7 -17.6A19 19 0 0 1 0.01 19Q12 4 7 -17.6Z') + S(I, '#3f7fe0', 'M5 -12.6A13.6 13.6 0 0 1 0.01 13.6Q9 3 5 -12.6Z') + P(star5(0, 0.6, 9, 4.2), '#ffd23f', sw(1.8)) +
        [45, 135, 225, 315].map((a) => CF(n(16.3 * Math.cos((a * Math.PI) / 180)), n(16.3 * Math.sin((a * Math.PI) / 180)), 1.5, dk(w, 0.4))).join('') + F('M-11 -7Q-9 -11 -5 -12Q-9 -7 -10 -2Z', '#fff', 0.5);
    },
  };
  // (v2.12.4) a glowing neon shield (its rim lit) and a round compass shield
  ART['neon-shield'] = {
    box: [-27, -30, 27, 30],
    bk: () => shieldBack(KITE, '#22202e'),
    sh: () => G(F(KITE, '#3fffb0', 0.3), cls('wglow') + ' transform="scale(1.18)"') + S(KITE, '#22202e') + P(KITE_IN, 'none', ' stroke="#3fffb0" stroke-width="2.6"') + S('M3 -15L-8 3L-1 3L-4 16L8 -2L1 -2Z', '#3fffb0'),
  };
  ART['compass-shield'] = {
    box: [-21, -21, 21, 21],
    bk: () => shieldBack('M0 -19A19 19 0 1 0 0.01 -19Z', '#a86b3c', 0.74),
    sh: () => S('M0 -19A19 19 0 1 0 0.01 -19Z', '#a86b3c', 'M7 -17.6A19 19 0 0 1 0.01 19Q12 4 7 -17.6Z') + S('M0 -14A14 14 0 1 0 0.01 -14Z', '#f4ecdc') +
      F('M0 -12L3 0L-3 0Z', '#e8434a') + F('M0 12L3 0L-3 0Z', '#3a3f52') + F('M-12 0L0 -2.4L0 2.4Z', '#c9b28a') + F('M12 0L0 -2.4L0 2.4Z', '#c9b28a') + CF(0, 0, 1.8, GOLD),
  };
  // (v2.12.0) Āyat al-Kursī's treasure: a gold-rimmed crest with an eight-pointed star and a pearl
  const GUARD = 'M0 -28L23 -19Q25 9 0 29Q-25 9 -23 -19Z',
    GUARD_IN = 'M0 -21.5L17.4 -14.6Q18.6 6.6 0 21.8Q-18.6 6.6 -17.4 -14.6Z';
  ART['guardian-shield'] = {
    box: [-27, -30, 27, 31],
    fx: [[-14, -14], [14, 10], [0, -24]],
    bk: () => shieldBack(GUARD, GOLD),
    sh: () =>
      S(GUARD, GOLD, 'M0 -28L23 -19Q25 9 0 29Q13 6 11 -22Z') + S(GUARD_IN, '#1f8f8a', 'M0 -21.5L17.4 -14.6Q18.6 6.6 0 21.8Q9 4 7 -18Z') +
      P(star8(0, 0, 13, 9.8), '#ffd23f', sw(1.6)) + P(star8(0, 0, 8.4, 6.4), '#fff3b0', sw(1.2)) + ball(0, 0, 3.8, 3.8, '#ffffff', { sh: false }) +
      [[-11, -13], [11, -13], [0, 16]].map(([x, y]) => CF(x, y, 1.6, '#7ff0d8')).join('') + F('M-15 -12Q-13 -17 -8 -18Q-12 -13 -12 -7Z', '#fff', 0.5),
  };
  // (v2.12.0) quartered shields: a round shield in two bold colours, a gold star at its boss
  ITEMS.filter((it) => it.two && it.two[0] === 'quarter-shield').forEach((it) => {
    const [, a, b] = twoOf(it.two[1]);
    ART[it.id] = {
      box: [-27, -27, 27, 27],
      fx: [[-12, -12]],
      bk: () => shieldBack('M0 -25A25 25 0 1 0 0.01 -25Z', a),
      sh: () => ball(0, 0, 25, 25, a, { hl: false }) + F('M0 0L0 -25A25 25 0 0 1 25 0Z', b) + F('M0 0L0 25A25 25 0 0 1 -25 0Z', b) + C(0, 0, 25, 'none') + L('M0 -25L0 25M-25 0L25 0', INK, 2) +
        C(0, 0, 20, 'none', ' stroke="' + GOLD + '" stroke-width="2"') + ball(0, 0, 8, 8, GOLD) + P(star5(0, 0.4, 5, 2.3), '#fff3b0', sw(1.4)) + F('M-17 -10Q-14 -17 -8 -19Q-13 -12 -14 -5Z', '#fff', 0.45),
    };
  });
  // (v2.17.9) a snowflake shield (round, icy), a crescent moon shield, a dragon-scale shield
  ART['snow-shield'] = {
    box: [-21, -21, 21, 21],
    bk: () => shieldBack('M0 -19A19 19 0 1 0 0.01 -19Z', '#9fd8ff', 0.74),
    sh() {
      const R = 'M0 -19A19 19 0 1 0 0.01 -19Z';
      return S(R, '#9fd8ff', 'M7 -17.6A19 19 0 0 1 0.01 19Q12 4 7 -17.6Z') + C(0, 0, 14.6, 'none', ' stroke="#ffffff" stroke-width="2" opacity=".7"') + L(flakeD(0, 0, 11), '#ffffff', 2.4) + CF(0, 0, 2.4, '#3d7be0') + F('M-11 -7Q-9 -11 -5 -12Q-9 -7 -10 -2Z', '#fff', 0.6);
    },
  };
  ART['moon-shield'] = {
    box: [-26, -29, 26, 30],
    bk: () => shieldBack(KITE, '#2f3a92'),
    sh() {
      return S(KITE, '#2f3a92', KITE_SH) + P('M2 -12A12 12 0 1 0 8 10A9.4 9.4 0 1 1 2 -12Z', '#ffd23f', sw(1.8)) + F(star5(10, -8, 3.4), '#fff3b0') + F(star4(-10, 12, 3), '#ffffff') + F(star4(12, 8, 2.4), '#ffffff') + F('M-14 -14Q-12 -17 -8 -17Q-12 -10 -13 -2Z', '#fff', 0.4);
    },
  };
  ART['dragon-shield'] = {
    box: [-26, -29, 26, 30],
    bk: () => shieldBack(KITE, '#3fae6a'),
    sh() {
      const sc = [-14, -4, 6, 16].map((y, r) => [...Array(4 - (r > 2 ? 2 : 0)).keys()].map((k) => {
        const x = -12 + k * 8 + (r % 2 ? 4 : 0) + (r > 2 ? 8 : 0);
        return `M${x - 4} ${y}Q${x} ${y + 6} ${x + 4} ${y}`;
      }).join('')).join('');
      return S(KITE, '#3fae6a', KITE_SH) + L(sc, dk('#3fae6a', 0.3), 1.8) + P('M0 -6L-5 2L0 10L5 2Z', '#ffd23f', sw(1.6)) + F('M-14 -14Q-12 -17 -8 -17Q-12 -10 -13 -2Z', '#fff', 0.45);
    },
  };
  // (v2.17.19) a star-pattern shield: an eight-pointed star (two squares crossed, as marks the quarters in a muṣḥaf)
  // on a teal field, ringed by little tiles that light up in turn
  ART['tile-shield'] = {
    box: [-22, -22, 22, 22],
    bk: () => shieldBack('M0 -20A20 20 0 1 0 0.01 -20Z', '#1f8a8a', 0.74),
    sh() {
      const R = 'M0 -20A20 20 0 1 0 0.01 -20Z',
        star8 = (R) => 'M' + [...Array(16).keys()].map((i) => { const a = ((i * 22.5 - 90) * Math.PI) / 180, q = i % 2 ? R * 0.766 : R; return n(q * Math.cos(a)) + ' ' + n(q * Math.sin(a)); }).join('L') + 'Z',
        cs = ['#ff5d9e', '#3fe0ff', '#ffd23f', '#3fd08a', '#b48cff', '#ff9f1c', '#7fd8ff', '#ff8fbf'],
        tiles = [...Array(8).keys()].map((k) => {
          const a = ((k * 45 + 22.5) * Math.PI) / 180,
            x = n(16.2 * Math.cos(a)),
            y = n(16.2 * Math.sin(a));
          return CF(x, y, 2.6, mix(cs[k], '#1f8a8a', 0.5)) + '<g class="pr-mv-bulb" data-o="1" style="animation-delay:' + (3 + k * 0.14).toFixed(2) + 's"><circle cx="' + x + '" cy="' + y + '" r="5" fill="' + cs[k] + '" opacity=".4" stroke="none"/><circle cx="' + x + '" cy="' + y + '" r="2.6" fill="' + cs[k] + '" stroke="none"/></g>';
        }).join('');
      return S(R, '#1f8a8a', 'M7 -18.6A20 20 0 0 1 0.01 20Q12 4 7 -18.6Z') + C(0, 0, 18.6, 'none', ' stroke="#ffd23f" stroke-width="1.4"') + tiles + P(star8(13.4), '#ffd23f', sw(1.8)) + P(star8(7.4), '#1f8a8a', sw(1.2)) + P(star8oct(0, 0, 3.2), '#fff6c8', sw(1)) +
        F('M-12 -8Q-10 -13 -5 -14Q-9 -8 -10 -2Z', '#fff', 0.45) + toyGlow([[0, 0, 12]], 0.3);
    },
  };
  const SHIELDS = () => Object.keys(ART).filter((id) => ART[id].sh);
  SHIELDS().forEach((id) => (ART[id].ex = () => G(OUT(ART[id].sh(), SW / 0.85), tf(SHIELD_AT[0], SHIELD_AT[1], 0.85))));
  // its back, where the shield sits seen from behind (mirrored by the explorer's back view)
  const shieldBackAt = (a) => G(OUT(a.bk ? a.bk() : a.sh(), SW / 0.85), tf(SHIELD_AT[0], SHIELD_AT[1], 0.85));

  /* ---------- watches: ex = small band on the wrist, ic = big icon ---------- */
  function watch(band, face, inner, big) {
    // a glowing watch (face.glow): a soft halo around its face that breathes (v2.8.4)
    const halo = (r) => (face.glow ? G(CF(0, 0, r, face.glow, 0.22) + CF(0, 0, r * 0.8, face.glow, 0.3), cls('wglow')) : '');
    // (v2.10.1) from behind: the band and its buckle, no face
    if (big === 'back') return P(rr(-11.6, -4.4, 23.2, 8.8, 3.4), band) + P(rr(-3.4, -3.4, 6.8, 6.8, 1.4), 'none', ' stroke="#c9d2e3" stroke-width="1.8"') + L('M0 -3.4L0 3.4', '#c9d2e3', 1.4);
    // (v2.11.0) on the wrist: the real face, scaled down, on a bigger dial (a stand-in symbol, face.mini, used to be
    // drawn there: the smiley was half a smile, the rocket an arrow); clipped to the dial
    if (!big) return halo(12) + P(rr(-11.6, -4.4, 23.2, 8.8, 3.4), band) + ball(0, 0, 7.5, 7.5, face.rim, { sh: false, hl: false }) + C(0, 0, 5.6, face.c, sw(1.1)) + G(inner, ' transform="scale(' + n(5.6 / 18) + ')"');
    return halo(36) + S(rr(-12, -44, 24, 88, 10), band, rr(4, -44, 8, 88, 4)) + [-34, -26, 26, 34].map((y) => CF(0, y, 2, dk(band, 0.4))).join('') +
      ball(0, 0, 24, 24, face.rim, { hl: false }) + C(0, 0, 18, face.c) + inner + F('M-14 -8Q-12 -14 -6 -16Q-11 -9 -12 -2Z', '#fff', 0.55);
  }
  const WATCH_AT = ' transform="translate(48.6 202) rotate(25) scale(1.15)"';
  ART['explorer-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#3fae6a', { rim: GOLD, c: '#fff', mini: F('M0 -3.2L1.2 0L-1.2 0Z', '#ef4b4b') }, mv(F('M0 -14L4 0L-4 0Z', '#ef4b4b') + F('M0 14L4 0L-4 0Z', '#4a6cff'), 'needle', 0, 0, 16) + CF(0, 0, 2.4, INK) + L('M0 -17L0 -15M17 0L15 0M0 17L0 15M-17 0L-15 0', INK, 2), big),
  };
  // (v2.12.2) the 99 Names' treasure: a tasbīḥ of wooden beads round the wrist, with a little tassel; big: the whole
  // string of beads in a loop
  ART['tasbih-bracelet'] = {
    box: [-27, -46, 27, 46],
    w: (big) => {
      const c = '#c98a4b',
        bead = (x, y, r) => ball(n(x), n(y), r, r, c, { hlo: 0.5 });
      if (!big || big === 'back')
        return [-9.6, -6.4, -3.2, 0, 3.2, 6.4, 9.6].map((x) => bead(x, 0, 2.2)).join('') + (big ? '' : L('M0 2L0 7', '#2fb8a8', 1.4) + ball(0, 8.6, 2, 2, GOLD, { sh: false }));
      let g = '';
      for (let j = 0; j < 18; j++) {
        const a = (j / 18) * Math.PI * 2 + Math.PI / 2;
        g += bead(20 * Math.cos(a), -6 + 20 * Math.sin(a) * 0.92, 4.6);
      }
      return g + S('M-4 16L4 16L3 24L-3 24Z', GOLD) + L('M-2 24L-4 40M0 24L0 42M2 24L4 40', '#2fb8a8', 2.4) + ball(0, 14, 4.4, 4.4, '#2fb8a8');
    },
  };
  ART['comet-watch'] = {
    box: [-27, -46, 27, 46],
    fx: [[-14, -14], [14, 12]],
    w: (big) => watch('#7a5cd6', { rim: '#c9b8ff', c: '#2c2f7a', mini: F(star4(0, 0, 2.6), '#ffe066') }, F('M-12 10Q-2 2 4 -4L8 0Q0 6 -12 10Z', '#9fd8ff', 0.8) + P(star5(5, -5, 6.5), GOLD, sw(1.6)) + F(star4(-8, -8, 2.4), '#fff') + F(star4(9, 9, 2), '#fff'), big),
  };
  ART['sport-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#ff5d5d', { rim: '#3a3f52', c: '#c8f7d4', mini: F(rr(-2, -1, 4, 2, 1), '#2b2340') }, F(rr(-11, -5, 22, 10, 2), '#2b2340', 0.85) + F(rr(-8, -2, 4, 4, 1), '#3fd08a') + F(rr(-2, -2, 4, 4, 1), '#3fd08a') + F(rr(4, -2, 4, 4, 1), '#3fd08a'), big),
  };
  // a plain watch with a white face and two hands (surprise gift)

  /* ---------- v2.16.18: winter. Neck things (round the neck, drawn over the shirt and a hijab's drape) and hand things
     (over each hand, the staff's grip too). ex(v): on the explorer; ic(): the icon. ---------- */
  const knitRibs = (x0, x1, y0, y1, c, step) => L([...Array(Math.max(1, Math.round((x1 - x0) / (step || 5)))).keys()].map((k) => 'M' + n(x0 + (k + 0.5) * (step || 5)) + ' ' + y0 + 'V' + y1).join(''), dk(c, 0.22), 1.3);
  const scarfBand = (c, y, h) => S('M62 ' + (y - 2) + 'Q92 ' + (y + 10) + ' 122 ' + (y - 2) + 'L123 ' + (y + h - 2) + 'Q92 ' + (y + h + 12) + ' 61 ' + (y + h - 2) + 'Z', c, 'M110 ' + (y + 3) + 'Q118 ' + (y + 1) + ' 122 ' + (y - 2) + 'L123 ' + (y + h - 2) + 'Q116 ' + (y + h + 3) + ' 108 ' + (y + h + 5) + 'Z');
  ART['wool-scarf'] = {
    box: [56, 140, 128, 214],
    ex(v) {
      const c = '#e8434f',
        w = '#fff3e0';
      const band = scarfBand(c, 150, 12) + L('M66 152Q92 164 118 152M65 158Q92 170 119 158', w, 1.6, ' opacity=".7"');
      if (v === 'back') return band;
      const tail = S('M98 160L100 206L112 204L110 160Z', c, 'M106 160L110 160L112 204L108 205Z') + L('M99 176L111 175M99 186L111 185M100 196L111 195', w, 2.4) + L('M101 206v5M104 206v6M107 205v6M110 204v5', c, 1.6);
      return tail + band + ball(104, 162, 6, 5, dk(c, 0.08), { hl: false });
    },
    ic() { return ART['wool-scarf'].ex('front'); },
  };
  ART['muffler'] = {
    box: [52, 138, 132, 214],
    ex(v) {
      const c = '#3d7be0';
      const band = S('M58 148Q92 166 126 148Q130 160 124 170Q92 186 60 170Q54 160 58 148Z', c, 'M114 156Q124 152 126 148Q130 160 124 170Q114 176 104 178Q118 168 114 156Z') + knitRibs(62, 122, 154, 170, c, 6);
      if (v === 'back') return band;
      const ends = S('M70 166L64 208L76 210L80 168Z', c, 'M76 168L80 168L76 210L73 209Z') + S('M80 166L82 204L93 202L90 166Z', dk(c, 0.06)) + knitRibs(66, 78, 176, 204, c, 4) + L('M65 210v5M69 210v6M73 210v6M83 204v5M87 203v6M91 202v5', c, 1.8);
      return ends + band + ball(80, 168, 8, 6.5, dk(c, 0.1), { hl: false });
    },
    ic() { return ART['muffler'].ex('front'); },
  };
  ART['snood'] = {
    box: [56, 136, 128, 190],
    ex(v) {
      const c = '#2fb89a';
      return S('M62 144Q92 156 122 144L124 168Q92 184 60 168Z', c, 'M112 150Q120 148 122 144L124 168Q116 174 108 176Z') +
        L('M70 150Q74 156 70 162Q66 168 70 172M84 154Q88 160 84 166Q80 172 84 176M100 154Q104 160 100 166Q96 172 100 176M114 150Q118 156 114 162Q110 168 114 172', dk(c, 0.25), 1.8) +
        L('M64 146Q92 158 120 146', lt(c, 0.4), 2);
    },
    ic() { return ART['snood'].ex('front'); },
  };
  ART['pom-scarf'] = {
    box: [54, 140, 130, 216],
    ex(v) {
      const c = '#9b59d6',
        band = scarfBand(c, 150, 11) + L('M66 154Q92 166 118 154', lt(c, 0.45), 2, ' opacity=".8"');
      if (v === 'back') return band;
      const tails = S('M96 160L92 196L101 197L103 161Z', c) + S('M104 160L110 192L118 189L110 159Z', dk(c, 0.06)) + ball(96, 202, 7, 7, '#ffd23f') + ball(114, 196, 7, 7, '#ff8fbf');
      return tails + band + ball(103, 161, 6, 5, dk(c, 0.1), { hl: false });
    },
    ic() { return ART['pom-scarf'].ex('front'); },
  };
  // hand things (v2.17.0): drawn as the hand itself, a fist in their colour coming out of the sleeve (no bare hand under
  // it), with a cuff; seen from behind, the back of the fist peeking out below the sleeve (drawn under it)
  // (v2.17.9) neck things: a spotty bandana (a triangle in front, knotted behind), a bow tie
  ART['bandana'] = {
    box: [56, 138, 128, 194],
    ex(v) {
      const c = '#ef4b4b',
        dots = (pts) => pts.map(([x, y]) => CF(x, y, 1.8, '#ffffff')).join('');
      if (v === 'back') return S('M62 144Q92 156 122 144L122 153Q92 165 62 153Z', c) + S('M88 152Q92 146 96 152Q96 158 92 160Q88 158 88 152Z', dk(c, 0.12)) + S('M90 158L80 178L88 176Z', c) + S('M94 158L104 178L96 176Z', c) + dots([[72, 151], [110, 151]]);
      return S('M64 145Q92 158 120 145L114 156Q100 176 92 188Q84 176 70 156Z', c, 'M104 152Q112 150 120 145L114 156Q102 172 92 188Q102 168 104 152Z') + dots([[80, 160], [92, 168], [104, 160], [86, 176], [98, 176], [92, 155]]);
    },
    ic() { return ART['bandana'].ex('front'); },
  };
  ART['bow-tie'] = {
    box: [70, 140, 114, 168],
    ex(v) {
      if (v === 'back') return '';
      const c = '#3d7be0';
      return S('M92 154L74 144Q72 154 74 164Z', c, 'M74 156Q73 160 74 164L92 154Z') + S('M92 154L110 144Q112 154 110 164Z', c, 'M110 156Q111 160 110 164L92 154Z') + S(rr(87, 149, 10, 10, 3), dk(c, 0.15)) + CF(80, 151, 1.6, '#fff', 0.7) + CF(104, 151, 1.6, '#fff', 0.7);
    },
    ic() { return ART['bow-tie'].ex('front'); },
  };
  // drawn in the arm's own frame: from the wrist (0 0, at the sleeve's end) down along the arm (it leans 20deg), the
  // thumb on the side towards the body (+x); a knit cuff in the mitten's colour over the sleeve's end, a fluffy roll
  // where it meets the sleeve. From behind: where a bare hand is (over the sleeve's end), no thumb and no picture
  const MITT_AT = ' transform="translate(49.2 201) rotate(20) scale(1 0.86)"';
  const mittDraw = (m, v) => {
    const c = m.c,
      back = v === 'back',
      wd = 9.4,
      body = m.glove
        ? `M${-wd + 0.4} 3L${-wd} 14Q${-wd} 21 -6 23Q-3.4 24.6 -1.6 22.6Q0 24.8 2 22.8Q4.4 24.4 6 22Q${wd} 20 ${wd} 14L${wd - 0.4} 3Z`
        : `M${-wd + 0.4} 3L${-wd} 14Q${-wd} 23.5 0 23.5Q${wd} 23.5 ${wd} 14L${wd - 0.4} 3Z`,
      shade = `M4 3L${wd - 0.4} 3L${wd} 14Q${wd} 22.5 0 23.5Q6 19.5 4.6 3Z`,
      thumb = back ? '' : S(`M${wd - 2} 6Q${wd + 5} 5 ${wd + 5} 11.6Q${wd + 4.4} 16.4 ${wd - 1.6} 15.4Z`, c, `M${wd + 1} 14.6Q${wd + 4.6} 13 ${wd + 5} 10Q${wd + 5.2} 15.6 ${wd - 1.6} 15.4Z`),
      hl = back ? '' : E(-4.6, 9.6, 2, 4, '#fff', ' stroke="none" opacity="0.45"'),
      fingers = m.glove && !back ? L('M-3.6 14.6L-3.8 21.6M0.2 15.4L0.2 22.8M4 14.6L4.2 21.4', dk(c, 0.35), 1.4) : '',
      motif = m.motif && !back ? G(m.motif, ' transform="translate(-0.6 14) scale(0.8)"') : '',
      stripes = m.stripes ? F('M-9.3 8.6H9.3V11.4H-9.3Z M-9.4 15H9.4V17.8H-9.4Z', m.stripes) : '', // (v2.17.9)
      knit = dk(c, m.glove ? 0.12 : 0.06),
      cuff = S('M-10.6 -3Q-10.6 -5 -8.6 -5L8.6 -5Q10.6 -5 10.6 -3L10.6 3.6Q10.6 5.8 8.4 5.8L-8.4 5.8Q-10.6 5.8 -10.6 3.6Z', knit) + L('M-6.4 -2V4.4M-2.1 -2V4.4M2.1 -2V4.4M6.4 -2V4.4', dk(knit, 0.28), 1.2) +
        P(bumps(ellPts(0, -4.6, 12.4, 3.8, 0, 360, 11), true, 0.56), '#ffffff', sw(1.8)) + F('M-9.4 -3.6Q0 0.2 9.4 -3.6Q0 -1.8 -9.4 -3.6Z', '#e8e1d0'),
      pom = m.pom ? G(ball(0, 0, 4.8, 4.8, '#ffffff', { shc: '#e8e1d0' }), ` transform="translate(${back ? -11 : 12} -5)"`) : '';
    return G(S(body, c, shade) + stripes + P(body, 'none') + hl + fingers + motif + thumb + cuff + pom, MITT_AT);
  };
  const MITTS = {
    mittens: { c: '#e8434f', cuff: '#fff3e0', motif: P(star5(0, 0, 4.4, 2), '#fff3e0', sw(1)) },
    gloves: { c: '#5a6b8a', glove: true },
    'pom-mittens': { c: '#ff8a3d', cuff: '#fff3e0', pom: true },
    'heart-mittens': { c: '#ff8fbf', cuff: '#ffffff', motif: P('M0 4C-5 1 -4 -4 0 -1.6C4 -4 5 1 0 4Z', '#e8434f', sw(1.2)) },
    // (v2.17.9)
    'snow-mittens': { c: '#5a9fe8', cuff: '#ffffff', motif: L(flakeD(0, 0, 5), '#ffffff', 1.6) },
    'paw-mittens': { c: '#a0703c', cuff: '#e8d2b0', motif: F('M-3.8 3Q0 -0.8 3.8 3Q3.8 6.2 0 6.2Q-3.8 6.2 -3.8 3Z', '#ffb0c4') + CF(-4.4, -2, 1.7, '#ffb0c4') + CF(0, -3.6, 1.7, '#ffb0c4') + CF(4.4, -2, 1.7, '#ffb0c4') },
    'stripy-gloves': { c: '#9b59d6', glove: true, stripes: '#ffd23f' },
  };
  Object.keys(MITTS).forEach((k) => {
    ART[k] = { box: [31, 190, 91, 227], ex: (v) => mittDraw(MITTS[k], v), ic: () => mittDraw(MITTS[k], 'front') + G(mittDraw(MITTS[k], 'front'), ' transform="matrix(-1 0 0 1 122 0)"') };
  });
  ART['band-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#4a8cff', { rim: '#e4e1ec', c: '#fff', mini: L('M0 0L0 -2.6M0 0L2 0.6', INK, 1) }, [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => CF(n(14.6 * Math.cos((a * Math.PI) / 180)), n(14.6 * Math.sin((a * Math.PI) / 180)), a % 90 ? 1.1 : 1.8, INK)).join('') +
      mv(L('M0 0L0 -10.5', INK, 2.6), 'wmin', 0, 0, 12) + mv(L('M0 0L6.6 3.4', INK, 2.6), 'whour', 0, 0, 12) + CF(0, 0, 2.2, '#ff5d5d'), big),
  };
  // v2.8.4: four more faces
  ART['flower-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#ff8fcf', { rim: '#ffffff', c: '#fff6fb', mini: CF(0, 0, 1.6, '#ffd23f') }, [0, 72, 144, 216, 288].map((a) => { const r = ((a - 90) * Math.PI) / 180; return ball(n(9 * Math.cos(r)), n(9 * Math.sin(r)), 6, 6, '#ff8fcf', { hl: false, sh: false }); }).join('') + ball(0, 0, 5.6, 5.6, '#ffd23f', { hl: false, sh: false }), big),
  };
  ART['sun-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#ffb23d', { rim: '#ff8a3d', c: '#fff3c4', mini: CF(0, 0, 2, '#ff9f1c') }, P(raysD(0, 0, 9, 15.5, 10, 10), '#ff9f1c') + ball(0, 0, 9, 9, '#ffd23f', { hl: false, sh: false }) + CF(-3, -1.4, 1.3, INK) + CF(3, -1.4, 1.3, INK) + L('M-3.2 2.6Q0 5 3.2 2.6', INK, 1.4), big),
  };
  ART['smile-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#5fd27a', { rim: '#3d9a57', c: '#ffe066', mini: L('M-2 0.6Q0 2.2 2 0.6', INK, 0.9) }, EF(-5.6, -4.4, 2.2, 3, INK) + EF(5.6, -4.4, 2.2, 3, INK) + L('M-8.6 3.4Q0 11.6 8.6 3.4', INK, 2.4) + EF(-10, 3, 2.6, 1.6, '#ff8fa3', 0.8) + EF(10, 3, 2.6, 1.6, '#ff8fa3', 0.8), big),
  };
  ART['leaf-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#9a6b44', { rim: '#c9a25a', c: '#eef8e6', mini: F('M-2 2Q-2 -2 2 -2Q2 2 -2 2Z', '#45b45e') }, S('M-10 10Q-12 -8 10 -10Q12 8 -10 10Z', '#5fd27a', 'M10 -10Q12 8 -10 10Q6 4 10 -10Z') + L('M-8 8L8 -8', '#3d9a57', 1.6), big),
  };
  // cool ones and glowing ones (v2.8.4)
  const seg7 = (x, c) => F(rr(x - 3, -7, 6, 1.8, 0.8), c) + F(rr(x - 3, -0.9, 6, 1.8, 0.8), c) + F(rr(x - 3, 5.2, 6, 1.8, 0.8), c) + F(rr(x + 2.2, -6.4, 1.8, 6, 0.8), c) + F(rr(x + 2.2, 0.4, 1.8, 6, 0.8), c);
  ART['neon-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#3a3f52', { rim: '#2b2340', c: '#14162b', glow: '#3fffb0', mini: F(rr(-2.4, -0.8, 4.8, 1.6, 0.8), '#3fffb0') }, seg7(-7, '#3fffb0') + CF(0, -2.6, 1.2, '#3fffb0') + CF(0, 2.6, 1.2, '#3fffb0') + seg7(7, '#3fffb0'), big),
  };
  ART['galaxy-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#5b3fd0', { rim: '#b48cff', c: '#1d1650', glow: '#b48cff', mini: F(star4(0, 0, 2.4), '#fff') }, L('M-10 6Q-12 -8 2 -10Q12 -8 10 2Q6 10 -2 6Q-6 0 0 -2', '#b48cff', 2.6) + F(star4(6, -8, 3), '#fff') + F(star4(-8, -6, 2.2), '#ffe066') + CF(8, 8, 1.4, '#fff') + CF(-6, 10, 1.1, '#9fd8ff') + CF(0, 0, 2.2, '#ffe066'), big),
  };
  ART['lava-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#4a3434', { rim: '#ff7a2b', c: '#2a1414', glow: '#ff7a2b', mini: CF(0, 0, 2, '#ff9f1c') }, S('M-12 10Q-14 -2 -6 -6Q-6 2 0 -12Q8 -2 6 4Q10 0 12 -4Q14 8 6 12Q-6 16 -12 10Z', '#ff5d2b', null, 'M-6 8Q-6 0 0 -6Q4 2 2 8Z') + F('M-4 9Q-4 3 0 -1Q3 4 2 9Z', '#ffd23f'), big),
  };
  ART['moon-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#2c2f7a', { rim: '#ffe27a', c: '#151a4a', glow: '#ffe27a', mini: CF(0, 0, 1.8, '#ffe27a') }, S(crescent(-2, 0, 12, 12, -6, 4), '#ffe27a') + F(star4(9, -8, 2.6), '#fff') + F(star4(8, 9, 2), '#fff') + CF(12, 1, 1, '#fff'), big),
  };
  ART['rainbow-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#ff6b6b', { rim: '#ffd23f', c: '#e9f6ff', mini: F('M-2.6 1A2.6 2.6 0 0 1 2.6 1Z', '#ff6b6b') }, ['#ff6b6b', '#ffb43d', '#ffe066', '#5fd27a', '#5fb2ff'].map((c, i) => { const r = 14 - i * 2.4; return L('M' + n(-r) + ' 6A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(r) + ' 6', c, 2.6); }).join('') + EF(-9, 8, 5, 3, '#fff') + EF(9, 8, 5, 3, '#fff'), big),
  };
  ART['rocket-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#4a8cff', { rim: '#c3c8d4', c: '#0f1a3d', mini: F('M0 -3L1.6 1.6L-1.6 1.6Z', '#fff') }, G(S('M0 -13Q6 -6 5 4L-5 4Q-6 -6 0 -13Z', '#f3f3f7') + C(0, -4, 2.4, '#5fb2ff', sw(1.4)) + S('M-5 0L-9 7L-5 5Z', '#ff5d5d') + S('M5 0L9 7L5 5Z', '#ff5d5d') + F('M-3 5Q0 14 3 5Z', '#ffb23d'), ' transform="rotate(30)"') + CF(-9, -6, 1, '#fff') + CF(10, -9, 1.2, '#fff') + CF(-7, 10, 0.9, '#fff'), big),
  };
  ART['crystal-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#7fd8ff', { rim: '#e8fbff', c: '#e8fbff', glow: '#7fe3ff', mini: F('M0 -2.6L2.2 0L0 2.6L-2.2 0Z', '#5fc9e8') }, S('M-9 -3L-4 -10L4 -10L9 -3L0 11Z', '#7fe3ff', 'M4 -10L9 -3L0 11Z', 'M-4 -10L-1 -3L-9 -3Z') + L('M-9 -3L9 -3M-1 -3L0 11M-1 -3L-4 -10M-1 -3L4 -10', '#4aaecd', 1.2), big),
  };
  ART['ball-watch'] = {
    box: [-27, -46, 27, 46],
    w: (big) => watch('#2fbf71', { rim: '#ffffff', c: '#ffffff', mini: CF(0, 0, 1.6, INK) }, F('M0 -5L4.8 -1.6L3 4L-3 4L-4.8 -1.6Z', INK) + L('M0 -5L0 -12M4.8 -1.6L11.4 -3.8M3 4L7 10M-3 4L-7 10M-4.8 -1.6L-11.4 -3.8', INK, 1.6) + F('M-2 -17L2 -17L3.6 -12.6L0 -11L-3.6 -12.6Z', INK) + F('M16 -4L17 2L13 3L11.6 -1.6Z', INK) + F('M-16 -4L-17 2L-13 3L-11.6 -1.6Z', INK), big),
  };
  // (v2.14.3) watches that move on the wrist: blinking (wblink, wblink2: lights on and off in turn), glowing (wpulse: a
  // glow that swells and fades), spinning (wspin, wspinr: round and round, one way and the other)
  ART['led-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#2b2b38', { rim: '#ff5dcf', c: '#12121e', glow: '#ff5dcf' }, seg7(-7, '#ff5dcf') + mv(CF(0, -2.6, 1.3, '#ff5dcf') + CF(0, 2.6, 1.3, '#ff5dcf'), 'wblink') + seg7(7, '#ff5dcf') +
      mv(CF(-12, -10, 2, '#7fffd4') + CF(12, 10, 2, '#7fffd4'), 'wblink2') + mv(CF(12, -10, 2, '#ffe066') + CF(-12, 10, 2, '#ffe066'), 'wblink'), big),
  };
  ART['firefly-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#2f5a3a', { rim: '#d8ff5a', c: '#14233a', glow: '#d8ff5a' }, L('M-14 12Q-12 6 -10 12M-6 14Q-5 6 -2 14M8 13Q10 7 12 13', '#3fae6a', 1.8) + F(star4(-9, -9, 2), '#fff') + F(star4(10, -11, 1.6), '#fff') +
      L('M-8 4Q-12 -2 -6 -6', '#d8ff5a', 1, ' stroke-dasharray="1.4 2" opacity=".7"') + E(0, -6, 3.4, 2.2, '#e8f6ff', ' opacity=".8" stroke-width="1"') + E(-3, -5, 3, 2, '#e8f6ff', ' opacity=".8" stroke-width="1"') +
      ball(-2, -2, 3.4, 2.8, '#5a4a2a', { sh: false, hl: false }) + CF(-4, -3, 0.9, '#fff') + mv(CF(3, 1, 5.6, '#d8ff5a', 0.35) + CF(3, 1, 3, '#f4ffb0'), 'wblink'), big),
  };
  ART['lantern-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#8a5a35', { rim: '#ffc24d', c: '#2a1d4a', glow: '#ffc24d' }, L('M0 -15V-12', INK, 1.4) + C(0, -16, 1.8, 'none', sw(1.2)) + S(rr(-6, -12, 12, 3, 1.2), '#c0634a') +
      mv(CF(0, 2, 9, '#ffc24d', 0.3) + CF(0, 2, 5.5, '#ffe9a6', 0.6), 'wpulse', 0, 2, 9.5) + S(rr(-5, -9, 10, 20, 2.4), '#ffe9a6', null, null, ' fill-opacity=".85"') + F('M0 -2Q4 3 0 8Q-4 3 0 -2Z', '#ff9f1c') + F('M0 2Q2 5 0 7Q-2 5 0 2Z', '#fff3c4') +
      L('M-5 -2H5M-5 5H5', '#c0634a', 1.2) + S(rr(-6.4, 11, 12.8, 3, 1.2), '#c0634a'), big),
  };
  ART['star-glow-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#3d4fb0', { rim: '#ffe066', c: '#1d2a5a', glow: '#ffe066' }, F(star4(-11, -9, 1.8), '#fff') + F(star4(11, 10, 1.6), '#fff') + CF(10, -11, 1, '#fff') +
      mv(CF(0, 0, 13, '#ffe066', 0.25) + P(star5(0, 0.6, 11.5, 5), '#ffe066', sw(1.6)) + CF(-2.6, -0.6, 1.1, INK) + CF(2.6, -0.6, 1.1, INK) + L('M-2.4 2.6Q0 4.4 2.4 2.6', INK, 1.1), 'wpulse', 0, 0, 13.5), big),
  };
  const gearD = (cx, cy, r, k) => {
    let d = '';
    for (let j = 0; j < k * 4; j++) {
      const a = (j / (k * 4)) * Math.PI * 2,
        rr2 = j % 4 < 2 ? r + 2.4 : r;
      d += (j ? 'L' : 'M') + n(cx + rr2 * Math.cos(a)) + ' ' + n(cy + rr2 * Math.sin(a));
    }
    return d + 'Z';
  };
  ART['gear-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#5c6680', { rim: '#c9d2e3', c: '#eef1f7' }, mv(S(gearD(-4, -3, 8, 8), '#c9d2e3') + C(-4, -3, 2.6, '#8a93a8', sw(1.2)), 'wspin', -4, -3, 11) +
      mv(S(gearD(6.5, 6.5, 5.4, 6), '#e0b84a') + C(6.5, 6.5, 1.8, '#b08a2a', sw(1.2)), 'wspinr', 6.5, 6.5, 8.2), big),
  };
  ART['pinwheel-watch'] = {
    box: [-37, -46, 37, 46],
    w: (big) => watch('#ff8fbf', { rim: '#ffffff', c: '#fff6dc' }, L('M0 0L2 16', '#a8703f', 2.2) +
      mv(['#ff5d6c', '#ffd23f', '#3fae6a', '#4a8cff'].map((c, j) => G(P('M0 0L0 -12Q8 -12 8 -4Z', c, sw(1.2)), ' transform="rotate(' + j * 90 + ')"')).join(''), 'wspin', 0, 0, 13) + CF(0, 0, 1.8, '#fff') + C(0, 0, 1.8, 'none', sw(1)), big),
  };
  // (v2.17.19) a toy's glow: circles in currentColor (the animation turns them through the colours), hidden at rest
  const toyGlow = (pts, k) => '<g class="pr-mv-rgb" data-o="1">' + pts.map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="currentColor" stroke="none" opacity="' + (k || 0.55) + '"/>').join('') + '</g>';
  // (v2.17.19) a spinner watch (like the family's own): a see-through green spinner of three curled arms, a gem on each
  // and a purple one in the middle; tapped (the explorer), it spins fast, slows down and glows through the colours
  const spinner = (k) => {
    const arm = (a) => G(S('M0 -2Q' + -5 * k + ' ' + -3 * k + ' ' + -4 * k + ' ' + -8.4 * k + 'Q' + -1 * k + ' ' + -12.6 * k + ' ' + 3.6 * k + ' ' + -10.4 * k + 'Q' + 6.4 * k + ' ' + -8.6 * k + ' ' + 4.4 * k + ' ' + -6 * k + 'Q' + 2.4 * k + ' ' + -3.6 * k + ' 0 -2Z', '#7be07a', null, null).replace('fill="#7be07a"', 'fill="#7be07a" fill-opacity=".9"') + ball(0.4 * k, -8.6 * k, 2 * k, 2 * k, ['#ef4b4b', '#ffd23f', '#ff8fbf'][a / 120], { hl: false, sh: false }) + CF(-0.2 * k, -9.4 * k, 0.6 * k, '#ffffff', 0.8), ' transform="rotate(' + a + ')"');
    return toyGlow([[0, 0, 13 * k]], 0.5) + mv([0, 120, 240].map(arm).join('') + ball(0, 0, 3.4 * k, 3.4 * k, '#7c4dd8', { hl: false }) + CF(-0.8 * k, -0.9 * k, 0.9 * k, '#ffffff', 0.9), 'spinw', 0, 0, 13 * k, OCC);
  };
  ART['spinner-watch'] = {
    box: [-27, -30, 27, 30],
    w: (big) => (big === 'back' ? P(rr(-11.6, -4.4, 23.2, 8.8, 3.4), '#5fd07a') : big ? S(rr(-12, -30, 24, 60, 10), '#5fd07a', rr(4, -30, 8, 60, 4)) + spinner(2.2) : P(rr(-11.6, -4.4, 23.2, 8.8, 3.4), '#5fd07a') + G(spinner(1), ' transform="scale(.82)"')),
  };
  const WATCHES = () => Object.keys(ART).filter((id) => ART[id].w);
  WATCHES().forEach((id) => {
    ART[id].ex = () => G(OUT(ART[id].w(false), 2.2), WATCH_AT);
    ART[id].ic = () => ART[id].w(true);
    ART[id].fxIn = true;
  });

  /* ---------- pets: local coordinates, feet on y=0, centered on x=0, about 80 wide ---------- */
  const eye1 = (x, y, r) => EF(x, y, r, n(r * 1.2), INK) + CF(n(x + r * 0.35), n(y - r * 0.45), n(r * 0.42), '#fff') + CF(n(x - r * 0.3), n(y + r * 0.45), n(r * 0.18), '#fff');
  const PET = Object.create(null);
  PET['ladybug-buddy'] = {
    box: [-38, -50, 34, 3],
    d() {
      const h = '#3d3352';
      return L('M-12 -5L-15 0M2 -3L1 1M15 -5L19 -1', INK, 3.2) +
        mv(E(14, -42, 16, 5.6, '#e6f4ff', ' stroke-width="1.6" opacity=".9" transform="rotate(-28 14 -42)"') + E(24, -34, 15, 5, '#e6f4ff', ' stroke-width="1.6" opacity=".9" transform="rotate(-8 24 -34)"'), 'lbwing', 6, -32, 34, HID + OCC) +
        mv(ball(6, -20, 26, 19, '#f04848', { dx: 0.18, dy: 0.24 }) + L('M-10 -36Q8 -24 26 -6', INK, 2.4) +
        [[-2, -27, 4.6], [14, -31, 4], [20, -15, 4.6], [4, -12, 3.6], [-8, -16, 3]].map((p) => CF(p[0], p[1], p[2], h)).join(''), 'lbshell', -14, -6, 52, OCC) +
        L('M-22 -27Q-27 -39 -34 -41', INK, 2.4) + ball(-34, -41, 3.2, 3.2, h, { sh: false, hl: false }) + L('M-13 -28Q-11 -41 -4 -45', INK, 2.4) + ball(-4, -45, 3.2, 3.2, h, { sh: false, hl: false }) +
        ball(-18, -16, 14.5, 13, h, { dx: 0.15, dy: 0.2 }) + G(E(-24, -18.5, 5.4, 6.2, '#fff', sw(1.6)) + E(-12, -19.5, 5.4, 6.2, '#fff', sw(1.6)) + CF(-23, -17.4, 3, INK) + CF(-11, -18.4, 3, INK) + CF(-22, -18.8, 1.1, '#fff') + CF(-10, -19.8, 1.1, '#fff'), cls('lhq-blink')) +
        shut([[-24, -18.5], [-12, -19.5]], 3.4, '#fff') +
        L('M-23 -9.5Q-18.5 -6 -14 -9.5', '#ff9fb5', 2.2) + EF(-29, -11, 3, 1.8, '#ff8fa3', 0.7) + EF(-7.5, -12, 3, 1.8, '#ff8fa3', 0.7);
    },
  };
  PET['elephant-buddy'] = {
    box: [-42, -68, 42, 3],
    d() {
      const c = '#a9b8dc',
        ear = ball(-25, -44, 15, 17, c, { hl: false }) + EF(-24, -43, 9, 11, '#ffb7c9');
      return ball(0, -20, 22, 18, c, { hl: false }) + ball(-11, -5, 8.5, 6.5, c, { sh: false, hl: false }) + ball(11, -5, 8.5, 6.5, c, { sh: false, hl: false }) +
        [-14, -11, -8, 8, 11, 14].map((x) => CF(x, -2.6, 1.4, '#fff4e0')).join('') + ear + G(ear, ' transform="scale(-1 1)"') +
        ball(0, -44, 21, 19, c) + L('M-3 -63Q0 -69 3 -64M0 -63Q3 -68 6 -63', INK, 2) +
        G(cuteEyes(-8.5, -47, 8.5, -47, 3.8), cls('lhq-blink')) + shut([[-8.5, -47], [8.5, -47]], 3.8) + cheeks(-14, -38, 14, -38, 4.4) + L('M-9 -30Q-6 -28 -4 -30', INK, 2) +
        mv(DL('M0 -39Q-1.6 -27 3 -22.5Q7 -19.5 9.4 -24.5', c, 6.6) + mv([[13, -27, 2], [16, -22, 1.6], [11, -20, 1.4], [17, -28, 1.3]].map(([x, y, r]) => EF(x, y, r, r * 1.2, '#7fd6ff')).join(''), 'espray', 14, -24, 7, HID + OCC), 'trunk', 0, -39, 28, OCC);
    },
  };
  PET['butterfly-buddy'] = {
    box: [-48, -102, 48, 4],
    d() {
      const wl = S('M-3 -66C-16 -94 -46 -90 -42 -68C-40 -56 -18 -56 -3 -60Z', '#ff8fcf', 'M-3 -60C-14 -58 -30 -58 -38 -62C-40 -56 -18 -56 -3 -60Z') + CF(-28, -76, 5.4, '#ffe066') + CF(-17, -69, 3, '#fff', 0.8) +
        S('M-3 -58C-16 -56 -34 -46 -26 -36C-18 -30 -6 -42 -3 -54Z', '#b99cff') + CF(-18, -45, 3.6, '#7fd6ff');
      return EF(0, -1, 14, 3.4, INK, 0.13) +
        mv(G(G(wl, cls('lhq-flap')) + G(G(wl, cls('lhq-flap')), ' transform="scale(-1 1)"') + S(limb(0, -70, 0, -42, 4.6, 3.4), '#5b4a8a') +
          L('M-3 -86Q-8 -97 -13 -95', INK, 2.2) + ball(-13, -95, 2.6, 2.6, '#6c5aa0', { sh: false, hl: false }) + L('M3 -86Q8 -97 13 -95', INK, 2.2) + ball(13, -95, 2.6, 2.6, '#6c5aa0', { sh: false, hl: false }) +
          ball(0, -78, 11, 10, '#7b68b4') + G(cuteEyes(-4, -79, 4, -79, 2.4), cls('lhq-blink')) + shut([[-4, -79], [4, -79]], 2.4) + smile(0, -74.4, 2.4, 1.6) + cheeks(-7, -74, 7, -74, 2.4), cls('lhq-hover')), 'bfly', 0, -70, 50, OCC);
    },
  };
  PET['camel-buddy'] = {
    box: [-46, -78, 44, 3],
    d() {
      const c = '#e3b26e',
        b = '#ff5d6c',
        far = dk(c, 0.14),
        hoof = (x) => EF(x, -2, 4.6, 2.4, dk(c, 0.45));
      return S(limb(20, -22, 22, -3, 4.6, 4), far) + S(limb(-8, -22, -10, -3, 4.6, 4), far) + hoof(22) + hoof(-10) +
        L('M35 -33Q42 -28 40 -20', INK, 2.4) + E(40, -19, 2.4, 3.6, dk(c, 0.3), sw(1.6)) +
        S('M-20 -30C-20 -42 -10 -46 -2 -46C0 -62 24 -64 26 -46C34 -46 38 -38 36 -30C34 -20 22 -18 8 -18C-8 -18 -20 -20 -20 -30Z', c, 'M24 -46C32 -46 38 -38 36 -30C34 -20 22 -18 8 -18C20 -24 26 -34 24 -46Z', 'M4 -52Q8 -58 14 -58Q8 -54 7 -49Z') +
        S('M-6 -44Q9 -38 25 -45L28 -28Q9 -22 -9 -28Z', b) + L('M-8.4 -31Q9 -25 27 -31', '#2fc4b2', 2.6) + [-6, 3, 12, 21].map((x) => C(x, -24 - (x > 10 ? 1.4 : 0), 2.2, GOLD, sw(1.4))).join('') +
        S(limb(-16, -24, -16, -3, 5, 4.6), c) + S(limb(13, -24, 14, -3, 5, 4.6), c) + hoof(-16) + hoof(14) +
        mv(S(limb(-13, -34, -24, -55, 7.6, 6.4), c) + P('M-19 -68Q-15 -75 -13 -66Z', c) +
        ball(-28, -61, 12.5, 10.4, c) + G(eye1(-27, -64, 2.8), cls('lhq-blink')) + shut([[-27, -64]], 2.8) + EF(-22, -56, 3, 1.8, '#ff8fa3', 0.6) +
        mv(ball(-37.5, -56.5, 7.6, 6.4, lt(c, 0.28), { sh: false, hl: false }) + CF(-41, -58, 1.3, INK) + L('M-41.5 -52.5Q-38 -50 -34.5 -52.5', INK, 1.8), 'chew', -37.5, -55, 10, OCC), 'nod', -13, -34, 42);
    },
  };
  PET['eagle-buddy'] = {
    box: [-46, -80, 46, 3],
    aura: [0, -36, 46, 46],
    d() {
      const br = '#8b5a36',
        g = GOLD,
        wg = S('M-14 -42C-32 -46 -44 -30 -40 -10C-36 -14 -32 -12 -30 -16C-28 -10 -22 -12 -22 -16C-18 -12 -14 -16 -14 -20Z', br, null, 'M-30 -40Q-38 -36 -38 -26Q-34 -34 -28 -38Z') +
          F('M-40 -10C-36 -14 -32 -12 -30 -16C-28 -10 -22 -12 -22 -16C-18 -12 -14 -16 -14 -20L-15 -24C-24 -22 -34 -20 -40 -14Z', g) + P('M-14 -42C-32 -46 -44 -30 -40 -10C-36 -14 -32 -12 -30 -16C-28 -10 -22 -12 -22 -16C-18 -12 -14 -16 -14 -20Z', 'none');
      return G(mv(G(wg, cls('lhq-wing-l')), 'flap', -14, -30, 34, OCC) + G(mv(G(wg, cls('lhq-wing-l')), 'flap', -14, -30, 34, OCC), ' transform="scale(-1 1)"')) +
        P('M-12 -3Q-8 -9 -4 -3Q-6 0 -8 0Q-10 0 -12 -3Z', '#ffb23d', sw(2)) + P('M12 -3Q8 -9 4 -3Q6 0 8 0Q10 0 12 -3Z', '#ffb23d', sw(2)) +
        ball(0, -25, 18, 22, br) + EF(0, -19, 11, 13, '#e8c99a') + L('M-6 -24Q-3 -21 0 -24Q3 -21 6 -24M-5 -16Q-2.5 -13 0 -16Q2.5 -13 5 -16', dk('#e8c99a', 0.3), 1.6) +
        S('M-4 -62Q-7 -73 -1 -76Q2 -69 0 -62Z', g) + S('M3 -62Q4 -72 10 -73Q10 -66 5 -61Z', g) +
        ball(0, -50, 15.5, 14.5, '#fffaf0') + G(cuteEyes(-6.4, -52, 6.4, -52, 3.4), cls('lhq-blink')) + shut([[-6.4, -52], [6.4, -52]], 3.4) + L('M-11 -59Q-7 -61 -3 -59M3 -59Q7 -61 11 -59', INK, 1.8) + cheeks(-11, -45, 11, -45, 3.4) +
        S('M-5.4 -47Q0 -50.4 5.4 -47Q6 -41 0 -37Q-6 -41 -5.4 -47Z', '#ffc23d') + ball(0, -35.5, 3.6, 3.6, g, { sh: false });
    },
  };
  // the golden hoopoe (hud-hud): a crest of golden feathers, striped wings, a long thin beak
  PET['golden-hoopoe'] = {
    box: [-46, -96, 46, 3],
    aura: [0, -40, 50, 50],
    d() {
      const b = '#ffb347',
        g = GOLD,
        wing = S('M-12 -40C-28 -44 -40 -30 -38 -12C-30 -14 -22 -16 -12 -22Z', '#3a2f45', null, null) + L('M-34 -18L-16 -28M-36 -26L-16 -34M-30 -36L-14 -40', '#ffffff', 2.6),
        crest = [-24, -12, 0, 12, 24].map((a) => G(S('M-3 0Q-5 -16 0 -22Q5 -16 3 0Z', a % 24 ? g : '#ff8a3d') + CF(0, -19, 2.2, INK), ' transform="translate(0 -60) rotate(' + a + ')"')).join('');
      return G(mv(G(wing, cls('lhq-wing-l')), 'flap', -12, -30, 32, OCC) + G(mv(G(wing, cls('lhq-wing-l')), 'flap', -12, -30, 32, OCC), ' transform="scale(-1 1)"')) +
        L('M-6 -2L-8 -12M6 -2L8 -12', '#5a4a7a', 2.6) + mv(crest, 'crest', 0, -60, 30, OCC) + ball(0, -26, 16, 19, b) + EF(0, -21, 10, 11, '#ffe2b0') +
        ball(0, -48, 14, 13, b) + G(cuteEyes(-5.6, -50, 5.6, -50, 3.2), cls('lhq-blink')) + shut([[-5.6, -50], [5.6, -50]], 3.2) + cheeks(-10, -43, 10, -43, 3) +
        P('M-2 -43Q0 -46 2 -43L1 -30Q0 -28 -1 -30Z', '#5a4a7a', sw(1.6)) + tw(-30, -70, 6, 0) + tw(30, -64, 5, 0.9);
    },
  };
  const PET_S = 0.76;
  // buddies drawn from the sticker art (bottom of the sticker on the ground)
  [['kitten-buddy', 'cat'], ['bird-buddy', 'bird'], ['turtle-buddy', 'turtle'], ['bee-buddy', 'bee']].forEach(([id, st]) => {
    PET[id] = { box: [-46, -84, 46, 2], d: () => G(STKBY[st](), tf(-45, -82.8, 0.9)) };
  });
  // (v2.12.20) a music note for the bird (a filled head, a stem and a flag)
  const note = (x, y) => EF(x, y, 3.2, 2.4, INK, null) + L('M' + n(x + 2.8) + ' ' + y + 'L' + n(x + 2.8) + ' ' + (y - 11), INK, 1.6) + L('M' + n(x + 2.8) + ' ' + (y - 11) + 'Q' + n(x + 7) + ' ' + (y - 9) + ' ' + n(x + 6.4) + ' ' + (y - 5), INK, 1.6);
  PET['bird-buddy'].d = () => mv(G(STKBY.bird(), tf(-45, -82.8, 0.9)), 'bhop', 0, -40, 60, OCC) + mv(note(40, -58), 'note', 42, -63, 9, HID + OCC);
  PET['bee-buddy'].d = () => mv(G(STKBY.bee(), tf(-45, -82.8, 0.9)), 'bloop', 0, -42, 62, OCC);
  PET['toy-rocket'] = {
    box: [-24, -88, 24, 4],
    d() {
      const r = '#ef4b4b';
      return EF(0, 0, 14, 3.4, INK, 0.14) + mv('<g class="pr-bob">' + mv(F('M-8 -22Q0 14 8 -22Z', '#ff9f1c') + F('M-4 -22Q0 0 4 -22Z', '#fff3b0'), 'boost', null, 0, 0, HID + OCC) + '<g class="pr-flame">' + F('M-6 -22Q0 2 6 -22Z', '#ffb347') + F('M-3 -22Q0 -8 3 -22Z', '#fff3b0') + '</g>' +
        S('M-10 -26L-20 -14L-10 -34Z', r) + S('M10 -26L20 -14L10 -34Z', r) + S('M-10 -24Q-12 -60 0 -84Q12 -60 10 -24Z', '#ffffff', 'M4 -78Q12 -60 10 -24L4 -24Q8 -56 4 -78Z') +
        S('M-6.6 -70Q0 -86 6.6 -70Z', r) + C(0, -50, 6, '#7fd6ff', sw(2.2)) + CF(-2, -52, 1.8, '#fff', 0.8) + S(rr(-9, -28, 18, 5, 2), '#c9d2e3') + '</g>', 'lift', null, 0, 0, OCC);
    },
  };
  /* ---------- the world rides (ground at y 0, about 80 wide) ---------- */
  // (v2.12.20) the hub has a cross on it, so it can be seen turning while the explorer walks
  const wheel = (x, r) => ball(x, -r, r, r, '#3a2f45', { hl: false }) + mv(C(x, -r, n(r * 0.42), '#c9d2e3', sw(2)) + L('M' + n(x - r * 0.3) + ' ' + -r + 'L' + n(x + r * 0.3) + ' ' + -r + 'M' + x + ' ' + n(-r * 1.3) + 'L' + x + ' ' + n(-r * 0.7), '#6f7891', 1.4), 'wheel', x, -r, n(r * 0.5));
  const shadow = (w) => EF(0, 0, w, 3.6, INK, 0.14);
  PET['toy-car'] = {
    box: [-42, -54, 42, 2],
    d: () =>
      shadow(36) + S('M-20 -30Q-15 -48 -2 -48L12 -48Q22 -48 27 -30Z', '#ef4b4b', 'M14 -48Q22 -48 27 -30L18 -30Q18 -42 14 -48Z') +
      F('M-14 -32Q-11 -44 -3 -44L3 -44L3 -32Z', '#bfe8ff') + F('M7 -44L12 -44Q18 -44 21 -32L7 -32Z', '#bfe8ff') +
      S(rr(-38, -32, 76, 20, 8), '#ef4b4b', rr(14, -32, 24, 20, 8)) + F(rr(-34, -28, 10, 5, 2.5), '#fff', 0.55) + C(33, -24, 3, '#ffe066', sw(1.6)) + wheel(-22, 10) + wheel(22, 10) +
      mv(ball(-44, -17, 4.4, 4, '#eef0f6', { hl: false, sh: false }) + ball(-50, -21, 3.2, 3, '#eef0f6', { hl: false, sh: false }), 'puff', -46, -19, 10, HID + OCC),
  };
  PET['toy-train'] = {
    box: [-44, -78, 44, 2],
    d: () =>
      shadow(40) + mv(G(ball(-27, -66, 7, 6, '#ffffff', { hl: false }) + ball(-20, -74, 9, 7, '#ffffff', { hl: false }), cls('pr-bob')), 'smoke', -24, -70, 20, OCC) +
      S(rr(-31, -56, 10, 20, 2), '#3a2f45') + S(rr(-38, -40, 46, 24, 11), '#3d7be0', rr(-38, -28, 46, 12, 6)) + S(rr(6, -58, 30, 44, 4), '#ef4b4b', rr(26, -58, 10, 44, 3)) +
      S(rr(2, -62, 38, 6, 3), '#3a2f45') + F(rr(12, -52, 16, 12, 3), '#bfe8ff') + S('M-38 -16L-44 -6L-30 -16Z', '#3a2f45') + C(-10, -28, 3, GOLD, sw(1.6)) +
      wheel(-28, 9) + wheel(-6, 9) + wheel(22, 11),
  };
  PET['speed-boat'] = {
    box: [-44, -64, 44, 4],
    d: () =>
      F('M-44 -2Q-30 -8 -16 -2T12 -2T44 -2V4H-44Z', '#5fc9e8', 0.85) + L('M-36 -4Q-28 -9 -20 -4M10 -4Q18 -9 26 -4', '#fff', 2) + mv(L('M-42 -9Q-46 -13 -50 -9M-46 -3Q-51 -7 -56 -3', '#ffffff', 1.8), 'wake', null) +
      mv(S('M-40 -20L38 -20Q32 0 -28 0Z', '#ffffff', 'M8 -20L38 -20Q32 0 6 0Z') + S('M-40 -20L38 -20L34 -13L-38 -13Z', '#ff8a3d') +
      S('M-12 -20L-4 -36L14 -36L18 -20Z', '#bfe8ff') + L('M-16 -20L-16 -60', INK, 3) + S('M-16 -60L4 -54L-16 -48Z', '#ef4b4b') + C(24, -10, 3, '#3d7be0', sw(1.6)), 'rock', 0, -6, 64, OCC),
  };
  PET['monster-truck'] = {
    box: [-46, -70, 46, 2],
    d: () =>
      shadow(42) + mv(S(rr(-30, -54, 50, 16, 5), '#4fb36b', rr(4, -54, 16, 16, 4)) + F(rr(-26, -51, 18, 10, 3), '#bfe8ff') + F(rr(-4, -51, 16, 10, 3), '#bfe8ff') +
      S(rr(-40, -40, 80, 16, 6), '#4fb36b', rr(18, -40, 22, 16, 6)) + L('M-28 -54L-20 -66L10 -66L18 -54', '#3a2f45', 3.4) + C(36, -32, 3, '#ffe066', sw(1.6)) +
      F(rr(-36, -36, 14, 4, 2), '#ffe066'), 'mbody', 0, -24, 50, OCC) + wheel(-24, 15) + wheel(24, 15),
  };
  PET['toy-helicopter'] = {
    box: [-46, -78, 46, 2],
    aura: [0, -40, 52, 44],
    d: () =>
      shadow(30) + mv(L('M-22 -4L22 -4M-14 -4L-12 -14M14 -4L12 -14', '#3a2f45', 3.4) +
      S('M14 -40L42 -46L44 -38L16 -30Z', '#ffcf3f') + S('M38 -54L46 -54L44 -36L38 -38Z', '#ff8a3d') +
      ball(-4, -34, 26, 19, '#ffcf3f') + S('M-28 -38Q-24 -52 -8 -52L-6 -32L-26 -30Z', '#bfe8ff') + L('M-4 -53L-4 -62', INK, 3.4) +
      G(L('M-40 -63L32 -63', '#3a2f45', 3.6), ' class="pr-spin" style="animation-duration:.6s"') + CF(-4, -63, 3.4, INK), 'heli', 0, -34, 70, OCC),
  };
  PET['toy-plane'] = {
    box: [-46, -66, 46, 2],
    aura: [0, -36, 52, 40],
    d: () =>
      shadow(34) + mv(L('M-8 -10L-10 -2M12 -10L14 -2', '#3a2f45', 3) + C(-10, -3, 3.4, '#3a2f45') + C(14, -3, 3.4, '#3a2f45') +
      S('M14 -36L40 -46L42 -40L18 -30Z', '#3d7be0') + S('M30 -44L38 -60L44 -58L40 -42Z', '#3d7be0') +
      S('M-36 -30Q-36 -44 -18 -44L22 -40Q30 -36 22 -30Q0 -22 -24 -22Q-36 -22 -36 -30Z', '#ffffff', 'M22 -40Q30 -36 22 -30Q8 -25 -6 -23Q14 -30 22 -40Z') +
      S('M-14 -32L8 -32L26 -14L18 -12Z', '#ef4b4b') + [-22, -14, -6].map((x) => C(x, -36, 2.4, '#7fd6ff', sw(1.4))).join('') +
      CF(-38, -33, 3, INK) + G(L('M-39 -48L-39 -18', '#3a2f45', 3), ' class="pr-spin" style="animation-duration:.5s"'), 'loop', 0, -32, 58, OCC),
  };
  PET['space-rocket'] = {
    box: [-34, -104, 34, 4],
    aura: [0, -52, 44, 60],
    d: () =>
      EF(0, 0, 20, 3.6, INK, 0.14) + '<g class="pr-mv-lift" data-o="1"><g class="pr-bob">' + mv(F('M-12 -24Q0 18 12 -24Z', '#ff9f1c') + F('M-6 -24Q0 2 6 -24Z', '#fff3b0'), 'boost', null, 0, 0, HID + OCC) + '<g class="pr-flame">' + F('M-9 -24Q0 6 9 -24Z', '#ffb347') + F('M-5 -24Q0 -6 5 -24Z', '#fff3b0') + '</g>' +
      S('M-13 -30L-28 -14L-13 -44Z', '#7a5cff') + S('M13 -30L28 -14L13 -44Z', '#7a5cff') +
      S('M-14 -26Q-17 -74 0 -102Q17 -74 14 -26Z', '#f4f6fb', 'M6 -96Q17 -74 14 -26L6 -26Q11 -66 6 -96Z') + S('M-9 -84Q0 -104 9 -84Z', GOLD) +
      C(0, -62, 7.5, '#7fd6ff', ' stroke="' + GOLD + '" stroke-width="3"') + CF(-2.6, -64.6, 2.2, '#fff', 0.8) + S(rr(-14, -32, 28, 6, 3), GOLD) +
      P(star5(0, -44, 4.6), GOLD, sw(1.6)) + tw(-24, -78, 6, 0) + tw(24, -60, 5, 1) + '</g></g>',
  };
  /* ---------- the Hidden Garden's treasures (v2.12.0) ---------- */
  // Al-Fātiḥah: a star medallion cape, deep teal with a gold mosaic hem and an eight-pointed star on the back
  const HEM_F = 'M32 262Q42 270 52 264Q62 272 72 266Q82 274 92 268Q102 274 112 266Q122 272 132 264Q142 270 152 262',
    HEM_B = 'M43 262Q53 270 63 264Q73 272 83 266Q92 273 101 266Q111 272 121 264Q131 270 141 262';
  ART['medallion-cape'] = {
    box: [36, 146, 148, 280],
    fx: [[92, 196], [52, 250], [132, 250]],
    ex(v) {
      const c = '#1f6f6a';
      if (v === 'back')
        return S(CAPE_B, c, CAPE_B_SH, 'M66 170Q62 200 58 236Q56 200 62 166Z') + L(HEM_B, GOLD, 5) + L('M47 254Q92 262 137 254', GOLD, 2.4) + [56, 74, 92, 110, 128].map((x) => P(star8(x, 258, 3.4), '#fff3b0', sw(1))).join('') +
          C(92, 200, 19, GOLD, sw(2.4)) + C(92, 200, 15, '#2a8f88', sw(1.6)) + P(star8(92, 200, 12), GOLD, sw(1.6)) + P(star8(92, 200, 7.4), '#fff3b0', sw(1.2)) + ball(92, 200, 3.2, 3.2, '#ffffff', { sh: false }) + L('M62 160L122 160', GOLD, 3);
      return S(CAPE_F, c, null, null) + L(HEM_F, GOLD, 5) + [44, 140].map((x) => P(star8(x, 252, 3.6), '#fff3b0', sw(1))).join('');
    },
  };
  // Al-Baqarah's last two āyāt: starlight aviators, gold frames and night-sky lenses
  ART['starlight-aviators'] = {
    box: [44, 102, 140, 134],
    fx: [[54, 104], [130, 104]],
    ex(v) {
      if (v === 'back') return '';
      const lens = (x, d) => {
        const inner = x - d * 12,
          outer = x + d * 13;
        return 'M' + inner + ' 108Q' + x + ' 104 ' + outer + ' 108Q' + (outer + d * 2) + ' 122 ' + (x + d * 4) + ' 128Q' + (inner - d) + ' 128 ' + inner + ' 113Z';
      };
      const sky = (x, d) => P(lens(x, d), '#1d2a6b', ' stroke="' + GOLD + '" stroke-width="3.2"') + F(star4(x - d * 3, 116, 3), '#fff') + CF(x + d * 5, 121, 1.2, '#fff3b0') + CF(x - d * 6, 123, 0.9, '#9fd8ff') + F('M' + (x - 9) + ' 120L' + (x + 1) + ' 110L' + (x + 4) + ' 110L' + (x - 6) + ' 120Z', '#9fd3ff', 0.4);
      return temples(GOLD) + sky(75, -1) + sky(109, 1) + L('M87 109Q92 106 97 109M87 113L97 113', GOLD, 2.4);
    },
  };
  // (v2.12.0) wayfarers: a bold upper frame in one colour, the lower rims in another, dark lenses
  ITEMS.filter((it) => it.two && it.two[0] === 'wayfarers').forEach((it) => {
    const [, a, b] = twoOf(it.two[1]);
    ART[it.id] = {
      box: [44, 102, 140, 134],
      ex(v) {
        if (v === 'back') return '';
        const lens = (x) => 'M' + (x - 14) + ' 108L' + (x + 14) + ' 108L' + (x + 12) + ' 124Q' + (x + 11) + ' 128 ' + (x + 6) + ' 128L' + (x - 7) + ' 128Q' + (x - 12) + ' 128 ' + (x - 13) + ' 123Z';
        return temples(a) + P(lens(75), '#2b3245', ' stroke="' + b + '" stroke-width="3.2"') + P(lens(109), '#2b3245', ' stroke="' + b + '" stroke-width="3.2"') +
          S(rr(59, 104, 32, 8, 3), a) + S(rr(93, 104, 32, 8, 3), a) + DL('M90 110L94 110', a, 3) + F('M67 122L77 112L81 112L71 122Z', '#9fd3ff', 0.45) + F('M101 122L111 112L115 112L105 122Z', '#9fd3ff', 0.45);
      },
    };
  });
  // (v2.12.0) snapbacks: the front panel in one colour, the crown and flat brim in the other
  ITEMS.filter((it) => it.two && it.two[0] === 'snapback').forEach((it) => {
    const [, a, b] = twoOf(it.two[1]);
    ART[it.id] = {
      box: [40, 46, 150, 112],
      ex(v) {
        if (v === 'back')
          return S('M47 94C45 66 66 52 92 52C118 52 139 66 137 94Q92 101 47 94Z', b, 'M108 54C126 60 139 72 137 94Q126 97 116 97C118 78 116 62 108 54Z') + P('M80 97Q80 86 92 86Q104 86 104 97Z', '#2b2b33', sw(2.4)) + L('M82 92L102 92', a, 2.6) + C(92, 53, 3.6, a);
        return S('M47 92C45 66 66 52 92 52C118 52 139 66 137 92Q92 85 47 92Z', b, 'M108 54C126 60 139 72 137 92Q126 89 116 88C118 72 116 62 108 54Z') + S('M70 88Q68 66 80 56Q92 52 104 56Q116 66 114 88Q92 85 70 88Z', a) +
          S('M42 90Q92 82 146 92Q148 100 140 102Q92 96 46 100Q38 98 42 90Z', b, 'M46 98Q92 94 140 100Q146 99 146 96Q92 90 46 98Z') + C(92, 53, 3.6, a, sw(2.2)) + P(star8(92, 72, 6), '#fff3b0', sw(1.4));
      },
    };
  });
  // (v2.12.0) sling bags: a strap across the body to a little pouch at the hip, in two colours
  ITEMS.filter((it) => it.two && it.two[0] === 'sling-bag').forEach((it) => {
    const [, a, b] = twoOf(it.two[1]);
    ART[it.id] = {
      box: [58, 150, 132, 236],
      ex(v) {
        const pouch = (x) => S(rr(x - 15, 210, 30, 20, 8), a) + S(rr(x - 15, 210, 30, 8, 4), b) + L('M' + (x - 9) + ' 222L' + (x + 9) + ' 222', b, 2) + P(rr(x - 3, 216, 6, 4, 1.5), GOLD, sw(1.2));
        return v === 'back' ? DL('M114 158L72 214', b, 5) + mv(pouch(70), 'pouch', 71, 210, 26) : DL('M72 158L112 214', b, 5) + mv(pouch(114), 'pouch', 113, 210, 26);
      },
      // (its icon: the strap as a loop over the pouch, so it reads as a bag)
      ic: () => DL('M78 216Q70 160 92 156Q114 160 106 216', b, 5) + S(rr(70, 206, 44, 30, 11), a) + S(rr(70, 206, 44, 12, 6), b) + L('M80 224L104 224', b, 2.4) + P(rr(88, 214, 8, 6, 2), GOLD, sw(1.4)),
    };
  });
  // Al-Kahf: a crook staff with a lantern hanging from it, glowing
  ART['cave-lantern-staff'] = {
    box: [30, 100, 94, 292],
    rot: 28,
    fs: 104,
    fx: [[72, 150], [40, 240]],
    ex() {
      const wd = '#8a5a35';
      return S(limb(46, 132, 46, 287, 3.8, 3.2), wd) + L('M43 160L49 168M43 190L49 198M43 220L49 228M43 250L49 258', dk(wd, 0.3), 1.6) + DL('M46 136Q46 112 62 112Q74 114 72 128', wd, 4.4) +
        L('M72 128L72 136', INK, 2) + G(G(EF(72, 150, 20, 20, '#ffe27a', 0.35), cls('pr-glow')) + S('M62 140Q72 132 82 140Z', GOLD) + S(rr(63, 140, 18, 21, 5), '#fff3b0') +
        F('M72 158Q66 152 70 146Q72 150 74 146Q78 152 72 158Z', '#ff9f1c') + L('M69 141L69 160M75 141L75 160', GOLD, 1.6) + S(rr(62, 160, 20, 4.6, 2), GOLD), ' transform="translate(72 134) scale(1.35) translate(-72 -134)"') + EF(46, 288, 2.6, 1.6, INK);
    },
  };
  // Al-Wāqiʿah: an open shell on the back, a pearl glowing inside (from the front: its straps)
  ART['pearl-shell-pack'] = {
    box: [56, 160, 128, 250],
    fx: [[92, 168]],
    ex(v) {
      const c = '#ffc8dd',
        st = '#e889ad';
      if (v !== 'back') return DL('M72 154Q69 188 61.6 206', st, 5) + DL('M112 154Q115 188 122.4 206', st, 5) + ball(70, 165, 3.4, 3.4, '#ffffff', { sh: false }) + ball(114, 165, 3.4, 3.4, '#ffffff', { sh: false });
      return L('M84 166Q92 156 100 166', INK, 3.4) + S('M66 214Q68 180 92 174Q116 180 118 214Q92 204 66 214Z', '#f9b3cf') + L('M92 176L92 206M80 180L86 206M104 180L98 206M70 192L80 208M114 192L104 208', st, 1.6) +
        G(EF(92, 214, 17, 15, '#fff6fb', 0.6), cls('pr-glow')) + ball(92, 213, 10, 10, '#ffffff', { shc: '#e8e0f0' }) +
        S('M60 218Q92 210 124 218Q124 244 92 248Q60 244 60 218Z', c, 'M110 214Q124 218 124 224Q122 244 92 248Q114 236 110 214Z') + L('M92 248L92 222M80 246L76 220M104 246L108 220M70 240L64 222M114 240L120 222', st, 1.6);
    },
  };
  // Al-Mulk: a sky falcon, its wings the night sky (“the birds above them, spreading their wings”)
  PET['sky-falcon'] = {
    box: [-46, -86, 46, 3],
    aura: [0, -40, 48, 48],
    d() {
      const b = '#3b4fb8',
        g = GOLD,
        wg = S('M-12 -44C-30 -48 -44 -32 -40 -10C-34 -14 -28 -12 -24 -16C-22 -10 -16 -12 -14 -16Z', '#2a3a90', null, 'M-30 -42Q-38 -36 -38 -26Q-34 -34 -28 -40Z') +
          [[-30, -30, 2.8], [-24, -40, 2.2], [-35, -20, 2.4], [-20, -24, 1.8]].map(([x, y, r]) => F(star4(x, y, r), '#fff3b0')).join('');
      return G(mv(G(wg, cls('lhq-wing-l')), 'flap', -12, -32, 36, OCC) + G(mv(G(wg, cls('lhq-wing-l')), 'flap', -12, -32, 36, OCC), ' transform="scale(-1 1)"')) +
        P('M-12 -3Q-8 -9 -4 -3Q-6 0 -8 0Q-10 0 -12 -3Z', g, sw(2)) + P('M12 -3Q8 -9 4 -3Q6 0 8 0Q10 0 12 -3Z', g, sw(2)) +
        ball(0, -25, 17, 21, b) + EF(0, -19, 10, 12.5, '#cfd8ff') + L('M-6 -24Q-3 -21 0 -24Q3 -21 6 -24M-5 -16Q-2.5 -13 0 -16Q2.5 -13 5 -16', '#8fa0e8', 1.6) +
        S('M-3 -63Q-6 -74 0 -78Q3 -71 1 -63Z', g) + S('M4 -62Q6 -72 12 -73Q11 -66 6 -61Z', g) + S('M-6 -61Q-12 -70 -10 -75Q-5 -69 -3 -62Z', g) +
        ball(0, -50, 15, 14, b) + G(cuteEyes(-6, -52, 6, -52, 3.3), cls('lhq-blink')) + shut([[-6, -52], [6, -52]], 3.3) + L('M-12 -58Q-7 -60 -3 -58M3 -58Q7 -60 12 -58', '#fff3b0', 1.6) +
        cheeks(-10, -45, 10, -45, 3) + S('M-5.4 -47Q0 -50.4 5.4 -47Q5.6 -40 0 -36Q-5.6 -40 -5.4 -47Z', '#ffc23d') + F(star4(-30, -70, 4), '#fff3b0') + F(star4(30, -62, 3.4), '#fff3b0');
    },
  };
  // the whole Garden golden: a garden bike, a basket of pomegranates in front
  PET['garden-bike'] = {
    box: [-48, -58, 50, 3],
    aura: [0, -26, 54, 36],
    d() {
      const f = '#1fa5a0',
        wheel = (x) => C(x, -14, 13, 'none', sw(4.6)) + C(x, -14, 13, 'none', ' stroke="#3a3f52" stroke-width="2.4"') + mv(L('M' + (x - 9) + ' -14L' + (x + 9) + ' -14M' + x + ' -23L' + x + ' -5M' + (x - 6.4) + ' -20.4L' + (x + 6.4) + ' -7.6M' + (x - 6.4) + ' -7.6L' + (x + 6.4) + ' -20.4', '#cfd2dc', 1.2) + CF(x, -14, 2.2, '#3a3f52'), 'wheel', x, -14, 10);
      return shadow(34) + wheel(-25) + wheel(25) + DL('M-25 -14L-6 -16L10 -36L-16 -36L-25 -14M-6 -16L-16 -36M10 -36L25 -14', f, 3.6) + DL('M-16 -36L-18 -42M10 -36L12 -46L18 -48', f, 3.2) +
        S('M-26 -45Q-18 -48 -10 -45L-12 -42Q-18 -43 -24 -42Z', '#3a2f45') + L('M15 -49L22 -50', '#3a2f45', 3.6) + CF(-6, -16, 3, GOLD) +
        S('M18 -44L38 -44L35 -30L21 -30Z', '#c98d4e', null, null) + L('M20 -40L36 -40M21 -35L35 -35', '#9a6a3a', 1.4) + [[23, -46], [30, -48], [36, -46]].map(([x, y]) => ball(x, y, 4, 4, '#d8344a', { hl: false })).join('') + S('M28 -52Q32 -58 37 -56Q33 -51 29 -51Z', '#5fae3a') +
        mv(P(star4(13, -58, 6), '#ffffff', ' stroke="#f2b12a" stroke-width="1.2"'), 'ding', 13, -58, 7, HID + OCC);
    },
  };
  /* (v2.12.1) more toy vehicles to win (everyday surprises): a fire truck, an ambulance, a police car, a crane truck,
     a digger and a school bus. (v2.12.20) Their lights are off most of the time and now and then flash in turn, with a
     glow (`pr-siren`, css/art.css); all the time while the explorer walks. d: this lamp's delay (a pair alternates). */
  const flash = (x, y, c, d, second) => S(rr(x - 4, y - 3, 8, 6, 2.4), mix(c, '#5a5370', 0.45)) + G(EF(x, y, 13, 10, c, 0.45) + S(rr(x - 4, y - 3, 8, 6, 2.4), c) + F(rr(x - 2.6, y - 2, 3, 1.8, 0.9), '#fff', 0.85), cls('pr-siren') + OCC + (second ? ' data-l="2"' : '') + (d ? ' style="animation-delay:' + d + 's"' : ''));
  PET['fire-truck'] = {
    box: [-46, -66, 46, 2],
    d: () =>
      shadow(42) + S(rr(-42, -36, 60, 24, 4), '#e8433a', rr(8, -36, 10, 24, 3)) + S('M16 -36L16 -54Q16 -58 20 -58L32 -58Q38 -58 41 -48L44 -36Z', '#e8433a', 'M32 -58Q38 -58 41 -48L44 -36L36 -36Q36 -50 32 -58Z') + F('M22 -54L32 -54Q35 -54 37 -46L22 -46Z', '#bfe8ff') +
      S(rr(16, -36, 28, 24, 5), '#e8433a', rr(34, -36, 10, 24, 4)) + L('M-40 -22L42 -22', '#ffffff', 2.6) +
      mv(S(rr(-38, -48, 50, 6, 2), '#c9d2e3') + L('M-32 -48L-32 -42M-22 -48L-22 -42M-12 -48L-12 -42M-2 -48L-2 -42M8 -48L8 -42', '#8d97b0', 1.6) +
        mv([[-44, -49, 2.2], [-49, -45, 1.8], [-46, -41, 1.6], [-52, -50, 1.4]].map(([x, y, r]) => EF(x, y, r, r * 1.2, '#7fd6ff')).join(''), 'spray', -47, -46, 8, HID + OCC), 'ladder', 12, -45, 72, OCC) +
      S(rr(-30, -32, 16, 12, 3), '#b8302a') + C(-22, -26, 3.4, '#ffd23f', sw(1.4)) + flash(26, -61, '#ff4f4f', 0) + C(41, -26, 2.6, '#ffe066', sw(1.4)) + wheel(-26, 10) + wheel(28, 10),
  };
  PET['ambulance'] = {
    box: [-46, -66, 46, 2],
    d: () =>
      shadow(40) + S(rr(-40, -54, 58, 42, 6), '#ffffff', rr(6, -54, 12, 42, 5)) + S('M18 -42L32 -42Q38 -42 41 -34L42 -24Q42 -12 36 -12L18 -12Z', '#ffffff', 'M32 -42Q38 -42 41 -34L42 -24Q42 -12 36 -12L32 -12Q36 -28 32 -42Z') + F('M22 -38L31 -38Q35 -38 37 -30L22 -30Z', '#bfe8ff') +
      L('M-40 -24L42 -24', '#ef4b4b', 3.4) + S('M-16 -46L-10 -46L-10 -40L-4 -40L-4 -34L-10 -34L-10 -28L-16 -28L-16 -34L-22 -34L-22 -40L-16 -40Z', '#ef4b4b') + F(rr(-36, -50, 12, 8, 3), '#bfe8ff') +
      flash(-28, -58, '#4a8cff', 2.4) + flash(4, -58, '#ff4f4f', 2.85, true) + C(38, -18, 2.6, '#ffe066', sw(1.4)) + wheel(-24, 10) + wheel(26, 10),
  };
  PET['police-car'] = {
    box: [-44, -64, 44, 2],
    d: () =>
      shadow(36) + S('M-20 -30Q-15 -48 -2 -48L12 -48Q22 -48 27 -30Z', '#2b3a6b', 'M14 -48Q22 -48 27 -30L18 -30Q18 -42 14 -48Z') + F('M-14 -32Q-11 -44 -3 -44L3 -44L3 -32Z', '#bfe8ff') + F('M7 -44L12 -44Q18 -44 21 -32L7 -32Z', '#bfe8ff') +
      S(rr(-38, -32, 76, 20, 8), '#ffffff', rr(14, -32, 24, 20, 8)) + F('M-38 -24L38 -24L38 -18Q38 -12 30 -12L-30 -12Q-38 -12 -38 -18Z', '#2b3a6b') + P(star5(0, -25, 5), GOLD, sw(1.4)) +
      S(rr(-8, -54, 16, 6, 2), '#3a2f45') + flash(-4, -57, '#4a8cff', 4.8) + flash(5, -57, '#ff4f4f', 5.25, true) + C(33, -26, 3, '#ffe066', sw(1.6)) + wheel(-22, 10) + wheel(22, 10),
  };
  PET['crane-truck'] = {
    box: [-46, -88, 46, 2],
    d: () =>
      shadow(42) + mv(L('M-26 -34L18 -78', '#e0a21f', 6.4) + L('M-26 -34L18 -78', INK, 1.2, ' stroke-dasharray="4 5"') + mv(L('M18 -78L18 -52', '#3a2f45', 1.8) + P('M15 -52Q15 -46 18 -46Q22 -46 22 -50', 'none', sw(2.4)), 'hook', 18, -78, 36), 'boom', -26, -34, 106, OCC) +
      S(rr(-42, -36, 56, 22, 4), '#ffc23d', rr(4, -36, 10, 22, 3)) + S('M14 -36L14 -50Q14 -54 18 -54L30 -54Q36 -54 39 -44L42 -36Z', '#ffc23d', 'M30 -54Q36 -54 39 -44L42 -36L34 -36Q34 -48 30 -54Z') + F('M19 -50L30 -50Q33 -50 35 -42L19 -42Z', '#bfe8ff') +
      S(rr(14, -36, 28, 22, 5), '#ffc23d', rr(32, -36, 10, 22, 4)) + S(rr(-32, -42, 14, 10, 3), '#3a2f45') + CF(-26, -34, 3.4, '#c9d2e3') + L('M-40 -22L12 -22', '#3a2f45', 2, ' stroke-dasharray="6 4"') + flash(24, -57, '#ff9f1c', 1.2) + wheel(-28, 10) + wheel(-6, 10) + wheel(28, 10),
  };
  PET['digger'] = {
    box: [-46, -70, 46, 2],
    d: () =>
      shadow(42) + S(rr(-40, -16, 56, 16, 8), '#3a2f45') + [-30, -18, -6, 6].map((x) => mv(C(x, -8, 4, '#8d97b0', sw(1.6)) + L('M' + (x - 2.4) + ' -8L' + (x + 2.4) + ' -8', '#5a6278', 1.2), 'wheel', x, -8, 4.5)).join('') +
      S(rr(-36, -40, 46, 24, 4), '#ffc23d', rr(-4, -40, 14, 24, 3)) + S('M-34 -40L-34 -62Q-34 -66 -30 -66L-12 -66Q-8 -66 -8 -62L-8 -40Z', '#ffc23d') + F(rr(-30, -62, 18, 16, 3), '#bfe8ff') +
      mv(L('M6 -34L26 -56L40 -36', '#ffc23d', 7) + L('M6 -34L26 -56L40 -36', INK, 1.2, ' opacity=".4"') + CF(26, -56, 3, '#3a2f45') + S('M34 -38L46 -36L44 -24Q38 -22 32 -28Z', '#8d97b0') + L('M36 -24L36 -20M40 -24L40 -20', INK, 1.6), 'scoop', 6, -34, 46, OCC) + flash(-21, -69, '#ff9f1c', 3.6),
  };
  PET['school-bus'] = {
    box: [-48, -66, 48, 2],
    d: () =>
      shadow(44) + S('M-44 -54Q-44 -58 -40 -58L30 -58Q38 -58 40 -50L44 -30L44 -16Q44 -12 40 -12L-40 -12Q-44 -12 -44 -16Z', '#ffc23d', 'M30 -58Q38 -58 40 -50L44 -30L44 -16Q44 -12 40 -12L32 -12Q38 -34 30 -58Z') +
      [-38, -24, -10, 4].map((x) => F(rr(x, -52, 11, 12, 2.4), '#bfe8ff')).join('') + F('M20 -52L30 -52Q35 -52 37 -46L39 -38L20 -38Z', '#bfe8ff') + L('M-44 -32L44 -32', '#3a2f45', 2.4) + L('M-44 -26L44 -26', '#3a2f45', 1.4) +
      C(40, -20, 2.6, '#ffe066', sw(1.4)) + CF(-44, -40, 2.4, '#ef4b4b') + wheel(-26, 10) + wheel(28, 10) +
      [[-41, -54], [38, -54]].map(([x, y]) => S(rr(x - 3, y - 2.4, 6, 4.8, 2), '#c98a1e', null, null, sw(1.4)) + mv(EF(x, y, 7, 6, '#ffb020', 0.45) + S(rr(x - 3, y - 2.4, 6, 4.8, 2), '#ffc23d', null, null, sw(1.4)), 'haz', null, 0, 0, HID + OCC)).join('') +
      L('M-4 -39L-4 -33', INK, 2) + mv(P(star8oct(4, -36, 6.4), '#ef4b4b', sw(1.6)) + P(star8oct(4, -36, 4.6), 'none', ' stroke="#ffffff" stroke-width="1"') + L('M1 -36L7 -36', '#ffffff', 1.8), 'stop', -4, -36, 14, OCC),
  };
  // (v2.12.6) a pastel bunny with a little bow (girls only)
  PET['bunny-buddy'] = {
    box: [-40, -76, 40, 2],
    d: () => {
      const c = '#fff6fb',
        p = '#ffc8dd';
      return shadow(28) + mv(mv(S('M-12 -52Q-16 -76 -8 -78Q0 -74 -4 -52Z', c) + F('M-9 -54Q-11 -70 -8 -72Q-5 -68 -6 -54Z', p), 'earl', -8, -52, 28, OCC) + mv(S('M4 -52Q2 -76 10 -78Q16 -72 10 -50Z', c) + F('M6 -52Q6 -70 9 -72Q12 -68 8 -52Z', p), 'earr', 7, -51, 28, OCC) +
        ball(0, -18, 18, 17, c, { shc: '#eadfee' }) + ball(18, -8, 6, 6, c, { shc: '#eadfee', hl: false }) + ball(0, -44, 14, 13, c, { shc: '#eadfee' }) +
        cuteEyes(-5, -46, 6, -46, 2.4, true) + shut([[-5, -46], [6, -46]], 2.4) + mv(F('M-1 -40L3 -40L1 -37.6Z', '#ff8fa3'), 'nose', 1, -39, 4, OCC) + EF(-9, -40, 3, 1.8, '#ffb0c4', 0.7) + EF(10, -40, 3, 1.8, '#ffb0c4', 0.7) +
        bow(9, -56, '#b48cff', 0.6) + EF(-8, -1, 6, 3, c) + EF(8, -1, 6, 3, c), 'bunhop', null);
    },
  };
  // (v2.17.9) a penguin (in a little red scarf), a polar bear cub, a puppy (floppy ears, a patch), a fox cub
  PET['penguin-buddy'] = {
    box: [-30, -64, 30, 4],
    d: () => {
      const b = '#2b3a5a';
      return shadow(20) + mv(S('M-16 -30Q-26 -20 -22 -8Q-16 -14 -13 -20Z', b) + S('M16 -30Q26 -20 22 -8Q16 -14 13 -20Z', b) + ball(0, -27, 17, 24, b, { hl: false }) + EF(0, -21, 11.6, 17, '#ffffff') +
        EF(-7, -1, 6, 2.6, '#ff9a3c') + EF(7, -1, 6, 2.6, '#ff9a3c') + S('M-10 -36Q0 -31 10 -36L11 -31Q0 -26 -11 -31Z', '#ef4b4b') + S('M5 -32L9 -20L3 -22Z', '#ef4b4b') +
        cuteEyes(-5.4, -42, 5.4, -42, 2.4, true) + shut([[-5.4, -42], [5.4, -42]], 2.4) + P('M-3 -38L3 -38L0 -34Z', '#ff9a3c', sw(1.4)) + cheeks(-10, -37, 10, -37, 2.6), 'bhop', 0, -30, 50, OCC);
    },
  };
  PET['polar-cub'] = {
    box: [-34, -66, 34, 4],
    d: () => {
      const c = '#fbfbf7',
        sh = { shc: '#e1e5ee' };
      return shadow(26) + mv(ball(0, -17, 20, 17, c, sh) + ball(-11, -2, 6.4, 4.6, c, Object.assign({ hl: false }, sh)) + ball(11, -2, 6.4, 4.6, c, Object.assign({ hl: false }, sh)) +
        ball(-11, -55, 5.6, 5.6, c, Object.assign({ hl: false }, sh)) + ball(11, -55, 5.6, 5.6, c, Object.assign({ hl: false }, sh)) + ball(0, -42, 15, 13.6, c, sh) + EF(0, -37, 6.6, 5, '#ffffff') +
        EF(0, -39.4, 2.8, 2, INK) + cuteEyes(-5.4, -45, 5.4, -45, 2.2, true) + shut([[-5.4, -45], [5.4, -45]], 2.2) + cheeks(-10, -39, 10, -39, 2.6), 'bunhop', null);
    },
  };
  PET['puppy-buddy'] = {
    box: [-36, -66, 36, 4],
    d: () => {
      const c = '#e8b878',
        e = '#8a5a35';
      return shadow(26) + mv(S('M18 -20Q30 -28 30 -38Q24 -30 16 -26Z', c) + ball(0, -17, 18, 16, c, { hl: false }) + EF(0, -12, 9, 9, '#fff3dc') + ball(-9, -2, 5.6, 4, c, { hl: false }) + ball(9, -2, 5.6, 4, c, { hl: false }) +
        ball(0, -42, 15, 13.6, c) + EF(5.6, -45.6, 5, 4.4, e, 0.85) + S('M-13 -52Q-22 -44 -18 -32Q-12 -36 -10 -46Z', e) + S('M13 -52Q22 -44 18 -32Q12 -36 10 -46Z', e) + EF(0, -37.6, 6, 4.4, '#fff3dc') + EF(0, -40, 2.8, 2, INK) +
        cuteEyes(-5.4, -45, 5.4, -45, 2.2, true) + shut([[-5.4, -45], [5.4, -45]], 2.2) + F('M-1.6 -34Q0 -30 1.6 -34Z', '#ff8fa3') + S(rr(-9, -30.6, 18, 4, 2), '#ef4b4b') + CF(0, -26, 2.4, '#ffd23f'), 'bunhop', null);
    },
  };
  PET['fox-cub'] = {
    box: [-38, -68, 38, 4],
    d: () => {
      const c = '#ff8a3d';
      return shadow(26) + mv(S('M14 -14Q34 -16 34 -36Q30 -24 20 -22Q26 -30 18 -30Z', c) + S('M30 -32Q34 -34 34 -36Q36 -28 30 -26Z', '#ffffff') + ball(0, -17, 17, 15, c, { hl: false }) + EF(0, -13, 8, 10, '#fffaf0') +
        ball(-8, -2, 5.6, 4, '#3a2f45', { hl: false }) + ball(8, -2, 5.6, 4, '#3a2f45', { hl: false }) + S('M-14 -48L-12 -64L-4 -54Z', c) + S('M14 -48L12 -64L4 -54Z', c) + F('M-12.6 -60L-12 -64L-9.4 -61Z M12.6 -60L12 -64L9.4 -61Z', '#3a2f45') +
        ball(0, -42, 15, 13, c) + S('M-14 -40Q-6 -40 0 -32Q6 -40 14 -40Q12 -30 0 -28Q-12 -30 -14 -40Z', '#fffaf0') + EF(0, -34, 2.6, 1.9, INK) + cuteEyes(-5.6, -45, 5.6, -45, 2.2, true) + shut([[-5.6, -45], [5.6, -45]], 2.2), 'bunhop', null);
    },
  };
  /* (v2.17.17) more buddies: a robot (it waves), an earth ball (its lands go round), Saturn (its ring rocks), a sleepy
     moon, a rocket pal (lift-off), a tower crane (its hook swings), a bike (its wheels turn),
     and funny ones: a wobbly blob, a rain cloud, a jiggly jelly. bf: a cute face (eyes, cheeks, a smile) at y. */
  const bf = (y, r, gap, ck) => cuteEyes(-(gap || 6), y, gap || 6, y, r || 2.4, true) + shut([[-(gap || 6), y], [gap || 6, y]], r || 2.4) + cheeks(-(gap || 6) - 5, y + 5.6, (gap || 6) + 5, y + 5.6, 2.6, ck) + L('M-3 ' + n(y + 5.6) + 'Q0 ' + n(y + 8.6) + ' 3 ' + n(y + 5.6), INK, 1.6);
  PET['robot-buddy'] = {
    box: [-34, -86, 36, 2],
    d: () => {
      const m = '#b8c4d6';
      return shadow(22) + S(rr(-13, -14, 9, 14, 3), '#8d97b0') + S(rr(4, -14, 9, 14, 3), '#8d97b0') + S(limb(-18, -34, -26, -18, 4.4, 4.4), m) + ball(-26, -17, 4.6, 4.6, '#5c6680', { hl: false }) +
        S(rr(-19, -42, 38, 30, 9), m, 'M10 -42Q19 -42 19 -33L19 -21Q19 -12 10 -12Z') + S(rr(-10, -36, 20, 12, 3), '#2b2340') + CF(-5, -30, 2.2, '#ff5d5d') + CF(0, -30, 2.2, '#ffd23f') + CF(5, -30, 2.2, '#3fd08a') +
        mv(S(limb(18, -36, 28, -52, 4.4, 4.4), m) + ball(29, -55, 4.8, 4.8, '#5c6680', { hl: false }), 'wave', 18, -36, 24, OCC) +
        L('M0 -68L0 -77', '#5c6680', 2.4) + glowAt(0, -80, 7, 7, '#ff5d5d') + ball(0, -80, 3.8, 3.8, '#ff5d5d', { hl: false }) +
        CF(-17, -55, 3.4, '#8d97b0') + CF(17, -55, 3.4, '#8d97b0') + S(rr(-16, -68, 32, 26, 9), '#dfe5ee', 'M8 -68Q16 -68 16 -60L16 -50Q16 -42 8 -42Z') + S(rr(-12, -63, 24, 15, 6), '#2b2340') +
        G(CF(-5.4, -56.6, 2.8, '#3fe0ff') + CF(5.4, -56.6, 2.8, '#3fe0ff'), cls('lhq-blink')) + shut([[-5.4, -56.6], [5.4, -56.6]], 2.6, '#3fe0ff') + L('M-3.4 -51.6Q0 -49.4 3.4 -51.6', '#3fe0ff', 1.6);
    },
  };
  PET['earth-buddy'] = {
    box: [-26, -46, 26, 3],
    d: () => {
      const id = uid('erth'),
        land = F('M-19 -32Q-12 -40 -5 -35Q-1 -29 -8 -25Q-15 -26 -19 -30Z M3 -16Q10 -22 17 -14Q15 -5 7 -7Z M-15 -13Q-9 -16 -6 -10Q-10 -5 -15 -9Z M8 -38Q13 -40 16 -35Q12 -32 8 -34Z', '#5fc25a') + F('M-14 -39Q-6 -43 2 -41L0 -39Q-7 -40 -14 -37Z', '#ffffff', 0.9);
      const limbs = S(limb(-6, -6, -7, -1, 3, 3), '#2b6cc0') + S(limb(6, -6, 7, -1, 3, 3), '#2b6cc0') + EF(-8, -1, 4.6, 2.4, '#2b6cc0') + EF(8, -1, 4.6, 2.4, '#2b6cc0') +
        S(limb(-18, -20, -26, -14, 2.6, 2.6), '#2b6cc0') + ball(-26.6, -13.4, 3.2, 3.2, '#3d8de8', { hl: false }) + mv(S(limb(18, -24, 26, -32, 2.6, 2.6), '#2b6cc0') + ball(26.6, -32.6, 3.2, 3.2, '#3d8de8', { hl: false }), 'wave', 18, -24, 14, OCC);
      return shadow(18) + limbs + '<clipPath id="' + id + '"><circle cx="0" cy="-23" r="20"/></clipPath>' + EF(0, -23, 20, 20, '#3d8de8') +
        G(mv(land + G(land, ' transform="translate(40 0)"') + G(land, ' transform="translate(-40 0)"'), 'erth'), ' clip-path="url(#' + id + ')"') + F(crescent(0, -23, 20, 20, 5, 5), '#1f5fb0', 0.45) +
        E(-8, -32, 4.6, 2.6, '#fff', ' stroke="none" opacity=".55" transform="rotate(-35 -8 -32)"') + E(0, -23, 20, 20, 'none') + bf(-24, 2.4, 6.4);
    },
  };
  PET['saturn-buddy'] = {
    box: [-38, -54, 38, 3],
    d: () => {
      const ring = (front) => G(P(front ? 'M-31 0A31 7.6 0 0 0 31 0' : 'M-31 0A31 7.6 0 0 1 31 0', 'none', ' stroke="' + INK + '" stroke-width="7.4"') + P(front ? 'M-31 0A31 7.6 0 0 0 31 0' : 'M-31 0A31 7.6 0 0 1 31 0', 'none', ' stroke="#c9a6ff" stroke-width="4.4"') + P(front ? 'M-25 0A25 5.6 0 0 0 25 0' : 'M-25 0A25 5.6 0 0 1 25 0', 'none', ' stroke="#f1e4ff" stroke-width="1.4"'), ' transform="translate(0 -30) rotate(-14)"');
      const arms = S(limb(-14, -24, -21, -18, 2.4, 2.4), '#e08a3a') + ball(-21.6, -17.4, 3, 3, '#f2b56b', { hl: false }) + S(limb(14, -24, 21, -18, 2.4, 2.4), '#e08a3a') + ball(21.6, -17.4, 3, 3, '#f2b56b', { hl: false }),
        legs = S(limb(-5, -15, -6, -6, 2.4, 2.4), '#e08a3a') + S(limb(5, -15, 6, -6, 2.4, 2.4), '#e08a3a') + EF(-7, -5, 3.8, 2.2, '#c9a6ff') + EF(7, -5, 3.8, 2.2, '#c9a6ff');
      return shadow(16) + mv(legs + mv(ring(false), 'rock', 0, -30, 6) + arms + ball(0, -30, 17, 17, '#f2b56b') + F('M-16 -36Q0 -32 16 -36L16.6 -33Q0 -29 -16.6 -33Z M-15 -22Q0 -18 15 -22L14 -19Q0 -15 -14 -19Z', '#e08a3a', 0.6) + bf(-31, 2.3, 6) + mv(ring(true), 'rock', 0, -30, 6) + tw(-30, -48, 4.4, 0) + tw(30, -14, 3.6, 1.1), 'bloop', 0, -30, 40, OCC);
    },
  };
  PET['moon-buddy'] = {
    box: [-26, -62, 28, 3],
    d: () => {
      const c = '#ffe9a8';
      return shadow(16) + mv(ball(0, -26, 18, 18, c, { shc: '#f0cf72' }) + EF(-9, -16, 3.4, 2.4, '#f0cf72') + EF(9, -34, 2.6, 2, '#f0cf72') + EF(11, -16, 2, 1.6, '#f0cf72') +
        L('M-9 -28Q-6 -25.6 -3 -28M3 -28Q6 -25.6 9 -28', INK, 1.8) + cheeks(-11, -23, 11, -23, 2.6) + L('M-2.4 -21.6Q0 -19.6 2.4 -21.6', INK, 1.5) +
        S('M-14 -38Q-4 -56 16 -50Q10 -45 8 -40Q-4 -44 -14 -38Z', '#3d5ab8', 'M8 -40Q10 -45 16 -50Q14 -44 12 -40Z') + ball(17, -50, 3.6, 3.6, '#ffffff', { hl: false }) + tw(-22, -44, 4, 0.4), 'bloop', 0, -28, 34, OCC) +
        mv(L('M14 -60L19 -60L14 -54L19 -54', INK, 1.4), 'yawn', 16, -57, 5, HID + OCC);
    },
  };
  PET['rocket-pal'] = {
    box: [-26, -84, 26, 6],
    d: () =>
      EF(0, 0, 16, 3.4, INK, 0.14) + '<g class="pr-mv-lift" data-o="1"><g class="pr-bob"><g class="pr-flame">' + F('M-8 -18Q0 8 8 -18Z', '#ffb347') + F('M-4 -18Q0 -4 4 -18Z', '#fff3b0') + '</g>' +
      S('M-13 -40L-22 -22L-12 -24Z', '#ef4b4b') + S('M13 -40L22 -22L12 -24Z', '#ef4b4b') +
      S('M0 -80Q17 -64 17 -38Q17 -18 0 -18Q-17 -18 -17 -38Q-17 -64 0 -80Z', '#ffffff', 'M8 -72Q17 -60 17 -38Q17 -20 4 -18Q12 -40 8 -72Z') + S('M0 -80Q9 -73 12 -64Q0 -68 -12 -64Q-9 -73 0 -80Z', '#ef4b4b') +
      S(rr(-15, -30, 30, 5, 2), '#3d7be0') + bf(-45, 2.6, 6.4) + C(0, -60, 4.4, '#7fd6ff', sw(1.8)) + CF(-1.4, -61.4, 1.4, '#fff', 0.8) + '</g></g>',
  };
  PET['tower-crane'] = {
    box: [-40, -92, 42, 2],
    d: () => {
      const y = '#ffc23d';
      return shadow(20) + S(rr(-14, -7, 28, 7, 2), '#5c6680') + S(rr(-4.6, -82, 9.2, 76, 1.6), y) + L('M-4.6 -74L4.6 -66L-4.6 -58L4.6 -50L-4.6 -42L4.6 -34L-4.6 -26L4.6 -18L-4.6 -10', dk(y, 0.35), 1.4) +
        S(rr(-36, -88, 76, 6, 1.4), y) + L('M-30 -88L-26 -82L-22 -88L-18 -82L-14 -88M14 -88L18 -82L22 -88L26 -82L30 -88L34 -82', dk(y, 0.35), 1.2) + S(rr(-38, -84, 12, 11, 2), '#8d97b0') +
        mv(L('M32 -82L32 -54', '#3a2f45', 1.6) + P('M29 -54Q29 -47 32 -47Q36 -47 36 -51', 'none', sw(2.4)) + S(rr(27, -47, 10, 7, 2), '#3fae6a'), 'hook', 32, -82, 34) +
        S(rr(-11, -80, 22, 17, 5), y, rr(4, -80, 7, 17, 3)) + F(rr(-8, -77, 16, 10, 3), '#bfe8ff') + cuteEyes(-3.6, -72.6, 3.6, -72.6, 1.8, true) + shut([[-3.6, -72.6], [3.6, -72.6]], 1.8) + flash(0, -92, '#ff9f1c', 1.6);
    },
  };
  PET['bike-buddy'] = {
    box: [-36, -56, 38, 3],
    d: () => {
      const f = '#ef4b4b',
        wheel = (x) => C(x, -12, 11, 'none', sw(4.4)) + C(x, -12, 11, 'none', ' stroke="#3a3f52" stroke-width="2.2"') + mv(L('M' + (x - 7.6) + ' -12L' + (x + 7.6) + ' -12M' + x + ' -19.6L' + x + ' -4.4', '#cfd2dc', 1.2) + CF(x, -12, 2, '#3a3f52'), 'wheel', x, -12, 9);
      return shadow(30) + wheel(-20) + wheel(20) + DL('M-20 -12L-4 -13L8 -30L-12 -30L-20 -12M-4 -13L-12 -30M8 -30L20 -12', f, 3.4) + DL('M-12 -30L-14 -36M8 -30L10 -40L16 -42', f, 3) +
        S('M-22 -39Q-14 -42 -6 -39L-8 -36Q-14 -37 -20 -36Z', '#3a2f45') + L('M13 -43L20 -44', '#3a2f45', 3.4) + CF(-4, -13, 2.6, GOLD) +
        S('M14 -40L34 -40L32 -24L16 -24Z', '#c98d4e') + cuteEyes(19.6, -33.6, 28.4, -33.6, 2, true) + L('M21.6 -29Q24 -27 26.4 -29', INK, 1.4) + EF(17.6, -29, 2, 1.2, '#ff8fa3', 0.6) + EF(30.4, -29, 2, 1.2, '#ff8fa3', 0.6) +
        mv(P(star4(12, -50, 5.4), '#ffffff', ' stroke="#f2b12a" stroke-width="1.2"'), 'ding', 12, -50, 6, HID + OCC);
    },
  };
  PET['blob-buddy'] = {
    box: [-28, -48, 28, 3],
    d: () => {
      const c = '#7ad36a';
      return shadow(22) + mv(S('M-22 -2Q-26 -20 -15 -33Q-4 -46 9 -40Q24 -33 23 -15Q24 -3 15 -1Q12 3 8 -1L-6 -1Q-10 3 -13 -1Q-20 1 -22 -2Z', c, 'M9 -40Q24 -33 23 -15Q24 -3 15 -1Q12 3 9 0Q18 -18 9 -40Z', 'M-15 -28Q-12 -36 -4 -38Q-10 -32 -12 -24Z') +
        cuteEyes(-7, -22, 7, -22, 3.4, true) + shut([[-7, -22], [7, -22]], 3.4) + S('M-5 -13Q0 -7 5 -13Z', '#3a2f45') + CF(-16, -16, 1.6, lt(c, 0.5)) + CF(17, -10, 1.2, lt(c, 0.5)), 'wob', 0, 0, 2);
    },
  };
  PET['cloud-buddy'] = {
    box: [-32, -62, 32, 3],
    d: () => {
      const drops = [-10, 0, 10].map((x, j) => '<g class="pr-mv-rain" data-o="1" style="animation-delay:' + j * 0.35 + 's">' + P('M' + x + ' -16Q' + (x - 3) + ' -11 ' + x + ' -9Q' + (x + 3) + ' -11 ' + x + ' -16Z', '#7fc8ff', sw(1.2)) + '</g>').join('');
      return shadow(18) + drops + mv(S(cloudD(0, -26, 52, 26, 5), '#ffffff', null, null) + F('M-26 -26Q0 -18 26 -26L26 -22Q0 -14 -26 -22Z', '#e2e9f5') + bf(-36, 2.4, 7), 'bloop', 0, -36, 30, OCC);
    },
  };
  PET['jelly-buddy'] = {
    box: [-24, -40, 24, 3],
    d: () => {
      const c = '#ff8fc8';
      return shadow(20) + S(rr(-21, -5, 42, 5, 2.4), '#ffffff') + mv(S('M-17 -2Q-19 -26 -14 -30Q0 -34 14 -30Q19 -26 17 -2Z', c, 'M8 -32Q14 -30 16 -26Q19 -16 17 -2L10 -2Q14 -18 8 -32Z', 'M-12 -24Q-11 -28 -6 -29Q-10 -24 -10 -16Z') +
        F('M-14 -30Q0 -26 14 -30Q0 -34 -14 -30Z', lt(c, 0.35)) + bf(-15, 2.4, 6), 'wob', 0, 0, 2);
    },
  };
  // (v2.17.17) from the family's own toys: a watermelon slice (big shiny eyes, seeds), a blanket bear (a little bear's
  // head and arms on a soft blanket), a sleepy cat cushion (round, eyes shut, whiskers), a sunflower in a pot
  PET['melon-buddy'] = {
    box: [-30, -60, 30, 3],
    d: () => {
      const seed = (x, y, r) => P('M' + x + ' ' + (y - 3.4) + 'Q' + (x + 2.6) + ' ' + (y + 0.6) + ' ' + x + ' ' + (y + 2.4) + 'Q' + (x - 2.6) + ' ' + (y + 0.6) + ' ' + x + ' ' + (y - 3.4) + 'Z', '#2b2340', sw(0.8)).replace('<path', '<path transform="rotate(' + (r || 0) + ' ' + x + ' ' + y + ')"');
      return shadow(24) + mv(S('M-26 -8Q-28 -4 -24 -3L24 -3Q28 -4 26 -8Z', '#7ccf5a', 'M10 -8L26 -8Q28 -4 24 -3L10 -3Z') + S('M0 -56Q4 -56 6 -52L26 -11Q27 -7 23 -7L-23 -7Q-27 -7 -26 -11L-6 -52Q-4 -56 0 -56Z', '#ff7d8f', 'M6 -52L26 -11Q27 -7 23 -7L14 -7Q22 -10 6 -52Z', 'M-4 -50Q-8 -40 -12 -30Q-10 -42 -6 -50Z') +
        seed(-4, -44, -20) + seed(6, -46, 15) + seed(-14, -18, -10) + seed(-4, -14, 0) + seed(8, -16, 10) + seed(16, -22, 20) + seed(-10, -28, 0) + seed(14, -32, 0) +
        C(-6.6, -29, 4.6, '#ffffff', sw(1.4)) + C(6.6, -30, 5, '#ffffff', sw(1.4)) + G(CF(-6.6, -29, 3.4, '#2b2340') + CF(6.6, -30, 3.8, '#2b2340') + CF(-5.4, -30.4, 1.3, '#ffffff') + CF(8, -31.6, 1.5, '#ffffff'), cls('lhq-blink')) + shut([[-6.6, -29], [6.6, -30]], 4) + L('M-2.6 -23Q0 -20.6 2.6 -23', INK, 1.6), 'bhop', 0, -30, 40, OCC);
    },
  };
  PET['blanket-bear'] = {
    box: [-34, -64, 34, 3],
    d: () => {
      const w = '#fbf7ee',
        b = '#cfe0ee';
      return shadow(26) + mv(S('M-20 -36Q-30 -20 -28 -4Q-24 0 -18 -3Q-12 1 -6 -3Q0 1 6 -3Q12 1 18 -3Q24 0 28 -4Q30 -20 20 -36Q0 -30 -20 -36Z', b, 'M14 -34Q22 -26 26 -6Q22 -2 18 -3Q20 -20 14 -34Z') + L('M-12 -28Q-16 -16 -14 -6M4 -26Q6 -14 2 -4M16 -26Q18 -16 14 -8', dk(b, 0.12), 1.6), 'rock', 0, -36, 6) +
        S(limb(-12, -38, -26, -30, 5, 5), w, null, null) + S(limb(12, -38, 26, -30, 5, 5), w, null, null) +
        ball(-11, -58, 5.4, 5.4, w, { hl: false }) + ball(11, -58, 5.4, 5.4, w, { hl: false }) + EF(-11, -58, 3, 3, b) + EF(11, -58, 3, 3, b) + ball(0, -46, 14, 13, w, { shc: '#ece4d4' }) +
        G(CF(-5.6, -48, 1.8, '#5c6680') + CF(5.6, -48, 1.8, '#5c6680'), cls('lhq-blink')) + shut([[-5.6, -48], [5.6, -48]], 1.8, '#5c6680') + EF(0, -40.6, 2.6, 2, '#5c6680') + L('M0 -38.6L0 -37', '#5c6680', 1.2);
    },
  };
  PET['cat-cushion'] = {
    box: [-30, -60, 30, 3],
    d: () => {
      const c = '#e6dccb',
        e = '#3a3f58';
      return shadow(24) + mv(S('M-22 -38L-25 -56L-10 -48Z', e) + S('M22 -38L25 -56L10 -48Z', e) + ball(0, -26, 25, 24, c, { shc: '#d4c8b2', hl: false }) + E(0, -26, 22.6, 21.6, 'none', ' stroke="#d4c8b2" stroke-width="1.6"') +
        L('M-14 -30Q-10 -32.4 -5 -30.6M14 -30Q10 -32.4 5 -30.6', e, 2.6) + S('M-3.4 -22.6L3.4 -22.6L0 -18.6Z', e) + L('M0 -18.6L0 -15.6', e, 1.6) +
        L('M-20 -21L-10 -20.4M-20 -17L-9 -17.4M-18 -13.4L-10 -14.4M20 -21L10 -20.4M20 -17L9 -17.4M18 -13.4L10 -14.4', e, 1.6), 'wob', 0, 0, 2);
    },
  };
  PET['bread-buddy'] = {
    box: [-30, -56, 30, 3],
    d: () => {
      const crust = '#d99a4e',
        soft = '#fbe7bd',
        d = (k) => 'M' + -18 * k + ' ' + -2 * k + 'L' + -18 * k + ' ' + -30 * k + 'Q' + -26 * k + ' ' + -34 * k + ' ' + -24 * k + ' ' + -42 * k + 'Q' + -20 * k + ' ' + -54 * k + ' 0 ' + -54 * k + 'Q' + 20 * k + ' ' + -54 * k + ' ' + 24 * k + ' ' + -42 * k + 'Q' + 26 * k + ' ' + -34 * k + ' ' + 18 * k + ' ' + -30 * k + 'L' + 18 * k + ' ' + -2 * k + 'Z';
      return shadow(22) + mv(S(limb(-18, -20, -25, -13, 2.6, 2.6), crust) + ball(-25.6, -12.4, 3, 3, soft, { hl: false }) + S(limb(18, -20, 25, -13, 2.6, 2.6), crust) + ball(25.6, -12.4, 3, 3, soft, { hl: false }) +
        S(d(1), crust, null, null) + G(F(d(0.82), soft), ' transform="translate(0 -2.4)"') + CF(-9, -38, 0.9, '#e0b878') + CF(8, -14, 0.9, '#e0b878') + CF(11, -40, 0.9, '#e0b878') + CF(-11, -12, 0.9, '#e0b878') +
        bf(-26, 2.6, 6.6), 'bhop', 0, -28, 40, OCC);
    },
  };
  PET['sunflower-buddy'] = {
    box: [-30, -76, 30, 3],
    d: () => {
      // (bright: plump petals with a thin line, a warm golden-brown middle)
      const petals = [...Array(11).keys()].map((k) => G(P('M0 -7Q-6.4 -15 0 -23Q6.4 -15 0 -7Z', '#ffd23f', ' stroke-width="1.1"'), ' transform="translate(0 -52) rotate(' + n(k * (360 / 11)) + ')"')).join('') +
        [...Array(11).keys()].map((k) => G(F('M0 -8Q-3 -13 0 -18Q3 -13 0 -8Z', '#ffe98a'), ' transform="translate(0 -52) rotate(' + n(k * (360 / 11)) + ')"')).join('');
      return shadow(16) + S('M-12 -14L12 -14L9 0L-9 0Z', '#e07a4a', 'M4 -14L12 -14L9 0L5 0Z') + S(rr(-14, -18, 28, 6, 2), '#c8603a') +
        mv(L('M0 -18L0 -40', '#5fae4a', 3.4) + S('M0 -26Q-12 -34 -16 -26Q-8 -22 0 -26Z', '#6cc45a') + S('M0 -32Q12 -40 16 -32Q8 -28 0 -32Z', '#6cc45a') + petals + ball(0, -52, 9.4, 9.4, '#c07a32', { hl: false, shc: '#a8662c' }) +
          [[-4, -57], [4, -57], [-6, -50], [6, -50], [0, -46.6]].map(([x, y]) => CF(x, y, 0.9, '#ffd23f', 0.9)).join('') + cuteEyes(-3.6, -53.6, 3.6, -53.6, 1.8, true) + shut([[-3.6, -53.6], [3.6, -53.6]], 1.8) + L('M-2 -49.6Q0 -48 2 -49.6', '#2b2340', 1.3), 'rock', 0, -18, 4);
    },
  };
  PET['top-buddy'] = {
    box: [-30, -64, 30, 3],
    d: () => {
      const id = uid('top'),
        body = 'M0 -2L-22 -30Q-24 -40 -14 -44L14 -44Q24 -40 22 -30Z',
        // (a long band of stripes, 7 colours to a 56-wide repeat: it whirls 10 repeats along and ends looking the same)
        stripes = [...Array(84).keys()].map((k) => F(rr(-30 + k * 8, -46, 4.6, 46, 1), ['#ef4b4b', '#ffd23f', '#3fae6a', '#4a8cff', '#b48cff', '#ff8fbf', '#ff9f1c'][k % 7])).join('');
      return shadow(16) + mv(toyGlow([[0, -26, 26]], 0.4) + F(body, '#ffffff') + '<clipPath id="' + id + '"><path d="' + body + '"/></clipPath>' + G('<g class="pr-mv-tstripe" data-o="1">' + stripes + '</g>', ' clip-path="url(#' + id + ')"') +
        F(crescent(0, -24, 22, 24, 6, 6), '#000', 0.12) + P(body, 'none') + S(rr(-3, -56, 6, 12, 2), '#8a5a35') + ball(0, -57, 4, 4, '#ef4b4b', { hl: false }) + bf(-30, 2.2, 6.4), 'rock', 0, -2, 4);
    },
  };
  // (v2.17.21) a phone (it rings: a buzz and a wiggle, its screen lit with a heart), a Rubik's cube (its top row twists),
  // a light bulb (it lights up), a water bottle (bubbles rise in it), a toy jet plane (it floats, its exhaust flickers)
  PET['phone-buddy'] = {
    box: [-30, -64, 30, 3],
    d: () =>
      shadow(18) + EF(-7, -1, 4.6, 2.4, '#3a3f58') + EF(7, -1, 4.6, 2.4, '#3a3f58') +
      '<g class="pr-mv-ring" data-o="1">' + S(rr(-15, -60, 30, 58, 8), '#3a3f58', rr(8, -60, 7, 58, 4)) + F(rr(-12, -55, 24, 46, 4), '#bfe8ff') + F(rr(-4, -58, 8, 2, 1), '#2b2340') + F(rr(-5, -6.6, 10, 1.6, 0.8), '#8d97b0') +
      '<g class="pr-mv-glow" data-o="1">' + F(rr(-12, -55, 24, 46, 4), '#fff6b0', 0.85) + P('M0 -15C-8 -21 -7 -28 0 -24.4C7 -28 8 -21 0 -15Z', '#ff5d7a', sw(1.2)) + L('M-20 -46Q-24 -40 -20 -34M-25 -50Q-31 -40 -25 -30M20 -46Q24 -40 20 -34M25 -50Q31 -40 25 -30', '#4a8cff', 1.8) + '</g>' +
      bf(-40, 2.4, 5.6) + '</g>',
  };
  PET['cube-buddy'] = {
    box: [-30, -56, 30, 3],
    d: () => {
      const id = uid('cube'),
        C6 = ['#ef4b4b', '#ffd23f', '#3fae6a', '#4a8cff', '#ff9f1c', '#ffffff'],
        tile = (x, y, c) => F(rr(x + 0.8, y + 0.8, 10.4, 10.4, 2), c),
        front = [[0, 1, 2], [3, 4, 5], [1, 3, 0]],
        topRow = [3, 0, 4, 2, 5, 1, 3, 0, 4, 2, 5, 1].map((c, k) => tile(-18 + k * 12, -40, C6[c])).join('');
      return shadow(22) + mv(S('M-18 -40L-10 -48H26L18 -40Z', '#2b2340') + [0, 1, 2].map((k) => F('M' + (-16 + k * 12) + ' -41L' + (-11 + k * 12) + ' -46H' + (-2 + k * 12) + 'L' + (-7 + k * 12) + ' -41Z', C6[(k + 2) % 6])).join('') +
        S('M18 -40L26 -48V-12L18 -4Z', '#2b2340') + [0, 1, 2].map((k) => F('M19.4 ' + (-38 + k * 12) + 'L24.6 ' + (-44 + k * 12) + 'V' + (-35 + k * 12) + 'L19.4 ' + (-29 + k * 12) + 'Z', C6[(k + 4) % 6])).join('') +
        S(rr(-18, -40, 36, 36, 3), '#2b2340') + '<clipPath id="' + id + '"><rect x="-18" y="-40" width="36" height="12"/></clipPath><g clip-path="url(#' + id + ')"><g class="pr-mv-twist" data-o="1">' + topRow + '</g></g>' +
        front.slice(1).map((row, r) => row.map((c, k) => tile(-18 + k * 12, -28 + r * 12, C6[c])).join('')).join('') + bf(-18, 2.2, 6.4), 'bhop', 0, -22, 30, OCC);
    },
  };
  PET['bulb-buddy'] = {
    box: [-30, -64, 30, 3],
    d: () =>
      shadow(14) + '<g class="pr-mv-glow" data-o="1">' + CF(0, -36, 26, '#ffe26a', 0.45) + L('M0 -66V-72M-20 -56L-25 -61M20 -56L25 -61M-26 -36H-32M26 -36H32', '#ffc93a', 2.6) + '</g>' +
      S(rr(-7, -18, 14, 12, 3), '#b8c4d6', rr(2, -18, 5, 12, 2)) + L('M-7 -14H7M-7 -10H7', '#8d97b0', 1.2) + S(rr(-4, -7, 8, 4, 2), '#5c6680') +
      P('M-10 -20Q-16 -28 -15 -38Q-14 -52 0 -52Q14 -52 15 -38Q16 -28 10 -20Z', 'rgba(255,248,214,.9)', sw(2.2)) + '<g class="pr-mv-glow" data-o="1">' + F('M-10 -20Q-16 -28 -15 -38Q-14 -52 0 -52Q14 -52 15 -38Q16 -28 10 -20Z', '#ffe26a', 0.85) + '</g>' +
      L('M-4 -20L-4 -27Q0 -30 4 -27L4 -20', '#c9a24a', 1.4) + E(-7, -44, 3, 5, '#fff', ' stroke="none" opacity=".7" transform="rotate(-25 -7 -44)"') + bf(-36, 2.2, 5.4),
  };
  PET['bottle-buddy'] = {
    box: [-26, -66, 26, 3],
    d: () => {
      const bubbles = [[-3, -12, 1.8, 0], [3, -16, 1.4, 0], [0, -10, 1.2, 0]].map(([x, y, r], k) => '<g class="pr-mv-bub" data-o="1" style="animation-delay:' + (3 + k * 0.5).toFixed(2) + 's">' + C(x, y, r, 'rgba(255,255,255,.7)', ' stroke="#ffffff" stroke-width="0.8"') + '</g>').join('');
      return shadow(14) + mv(S(rr(-7, -62, 14, 9, 3), '#2fb89a') + S(rr(-12, -54, 24, 52, 9), '#e8f6ff', rr(5, -54, 7, 52, 4)) + F('M-10 -34Q-5 -37 0 -34Q5 -31 10 -34V-11Q10 -4 3 -4H-3Q-10 -4 -10 -11Z', '#5fc0f0', 0.85) + bubbles +
        F(rr(-9, -50, 4, 30, 2), '#ffffff', 0.6) + S(rr(-12, -30, 24, 9, 1), '#ffffff', null, null) + bf(-42, 2.2, 5), 'rock', 0, -2, 4);
    },
  };
  PET['jet-plane'] = {
    box: [-40, -60, 42, 3],
    d: () =>
      EF(0, 0, 22, 3.4, INK, 0.12) +
      mv('<g class="pr-flame">' + F('M-30 -31Q-40 -28 -30 -25Z', '#ffb347') + F('M-30 -30Q-35 -28 -30 -26Z', '#fff3b0') + '</g>' + S('M-30 -34L-38 -50L-28 -50L-18 -36Z', '#3d7be0') +
        S('M-30 -34Q-30 -22 -14 -22L22 -22Q36 -24 38 -30Q34 -36 20 -38L-14 -38Q-30 -38 -30 -34Z', '#7fc8ff', 'M-30 -30Q-28 -22 -14 -22L22 -22Q36 -24 38 -30Q20 -27 -30 -30Z') + L('M-24 -31H30', '#ffffff', 2.2) +
        S('M-4 -28L-16 -10L-6 -10L10 -28Z', '#3d7be0') + S('M-6 -36L4 -44L10 -36Z', '#3d7be0') + S('M8 -38Q12 -46 22 -42Q26 -39 24 -37Z', '#d8f1ff') + cuteEyes(15, -39.4, 20.6, -40, 1.5, true) + F('M30 -29Q34 -30 37 -30', '#ef4b4b'), 'bloop', 0, -30, 40, OCC),
  };
  Object.keys(PET).forEach((id) => (ART[id] = { pet: PET[id], box: PET[id].box, aura: PET[id].aura }));

  /* ---------- tier effects on the explorer ---------- */
  const PETFX = { 'butterfly-buddy': [[-34, -88], [36, -70]], 'camel-buddy': [[8, -66], [30, -50], [-40, -72]], 'eagle-buddy': [[-30, -56], [32, -46], [0, -84], [-20, -8]] };
  PETFX['sky-falcon'] = [[-34, -80], [36, -60], [0, -88]]; // (v2.12.0: the Hidden Garden's)
  PETFX['garden-bike'] = [[-40, -48], [44, -56]];
  function fxm(tier, spots, k) {
    if (!spots || !spots.length || tier < 2) return '';
    k = k || 1;
    const dl = (p, i) => n(((Math.abs(p[0] * 7 + p[1] * 3) % 23) / 10 + i * 0.6) % 3);
    if (tier === 2) return glint(spots[0][0], spots[0][1], n(8 * k), dl(spots[0], 0));
    return spots.map((p, i) => tw(p[0], p[1], n((i % 2 ? 5.5 : 7.5) * k), dl(p, i), tier === 4 && i % 2 ? '#fff3a8' : '#fff')).join('') + (tier === 4 ? glint(spots[0][0], spots[0][1], n(9 * k), 1.3) : '');
  }
  SHIELDS().forEach((id) => {
    const a = ART[id];
    a.ex = () => G(OUT(a.sh() + fxm(BYID[id].tier, a.fx), SW / 0.85), tf(SHIELD_AT[0], SHIELD_AT[1], 0.85));
    a.exb = () => shieldBackAt(a);
  });
  WATCHES().forEach((id) => {
    const a = ART[id];
    a.ex = () => G(OUT(a.w(false) + fxm(BYID[id].tier, [[-9, -8], [9, 7]], 0.8), 2.2), WATCH_AT);
    a.exb = () => G(OUT(a.w('back'), 2.2), WATCH_AT); // (seen from behind, v2.10.1)
  });

  /* ---------- explorer assembly ---------- */
  /* ---------- golden editions: the same drawing, recoloured in gold (light stays light, dark stays dark) ---------- */
  const GOLD_RAMP = ['#7a4a06', '#b8780e', '#e8a91e', '#ffcf3f', '#ffe48a', '#fff6d2'];
  const goldMemo = Object.create(null);
  function goldC(c) {
    const k = c.toLowerCase();
    if (k === INK || goldMemo[k]) return goldMemo[k] || c;
    const [r, g, b] = rgb(k),
      l = Math.min(0.999, (0.299 * r + 0.587 * g + 0.114 * b) / 255),
      f = l * (GOLD_RAMP.length - 1),
      i = Math.floor(f);
    return (goldMemo[k] = mix(GOLD_RAMP[i], GOLD_RAMP[i + 1], f - i));
  }
  const goldify = (m) => m.replace(/#[0-9a-fA-F]{6}\b/g, goldC);
  // recolor an item's art description (colors in strings, functions that draw, nested objects) with f(color)
  function recolorOf(v, f) {
    if (typeof v === 'function') return (...a) => { const r = v(...a); return typeof r === 'string' ? r.replace(/#[0-9a-fA-F]{6}\b/g, (c) => f(c.toLowerCase())) : r; };
    if (typeof v === 'string') return /^#[0-9a-fA-F]{6}$/.test(v) ? f(v.toLowerCase()) : v;
    if (Array.isArray(v)) return v.map((x) => recolorOf(x, f));
    if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = recolorOf(v[k], f); return o; }
    return v;
  }
  const goldOf = (v) => recolorOf(v, goldC);
  // turn a color's hue by deg (greys, whites and the ink outline stay as they are)
  function hueTurn(c, deg) {
    const [r, g, b] = rgb(c).map((x) => x / 255),
      mx = Math.max(r, g, b),
      mn = Math.min(r, g, b),
      d = mx - mn,
      l = (mx + mn) / 2;
    if (d < 0.12 || c === INK) return c;
    const sat = d / (1 - Math.abs(2 * l - 1));
    let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + deg + 360) % 360;
    const C2 = (1 - Math.abs(2 * l - 1)) * sat,
      X = C2 * (1 - Math.abs(((h / 60) % 2) - 1)),
      m = l - C2 / 2;
    const q = h < 60 ? [C2, X, 0] : h < 120 ? [X, C2, 0] : h < 180 ? [0, C2, X] : h < 240 ? [0, X, C2] : h < 300 ? [X, 0, C2] : [C2, 0, X];
    return '#' + q.map((v) => { const k = Math.max(0, Math.min(255, Math.round((v + m) * 255))); return (k < 16 ? '0' : '') + k.toString(16); }).join('');
  }
  // where the golden sparkle twinkles appear on the explorer, by slot
  const GOLD_FX = { hat: [[64, 74], [118, 62]], glasses: [[52, 104], [132, 100]], top: [[72, 176], [112, 206]], pants: [[76, 244], [108, 262]], shoes: [[68, 276], [114, 280]], cape: [[44, 240], [140, 236]], bag: [[58, 172], [126, 176]], stick: [[40, 118], [52, 160]] };
  // color versions on the star track
  ITEMS.filter((it) => it.vof).forEach((it) => {
    ART[it.id] = recolorOf(ART[it.vof], (c) => hueTurn(c, it.deg));
    if (it.slot === 'pet') PETFX[it.id] = PETFX[it.vof];
  });
  /* a pattern laid over an item's own shape (its fills: a mask of the drawing with the outlines left out), white
     with a soft dark edge so it shows on light and dark colors alike */
  const PATTERNS = {
    dots: (c) => CF(4, 4, 2, c) + CF(12, 12, 2, c),
    stripes: (c) => '<path d="M-4 4L4 -4M0 16L16 0M12 20L20 12" stroke="' + c + '" stroke-width="2.8" fill="none"/>',
    stars: (c) => '<path d="' + star5(8, 8, 4, 1.8) + '" fill="' + c + '"/>',
    stitch: (c) => '<path d="M0 5H16M0 13H16" stroke="' + c + '" stroke-width="1.6" stroke-dasharray="3.2 2.4" fill="none"/>',
    checks: (c) => '<rect x="0" y="0" width="8" height="8" fill="' + c + '"/><rect x="8" y="8" width="8" height="8" fill="' + c + '"/>',
    zigzag: (c) => '<path d="M0 10L4 5L8 10L12 5L16 10" stroke="' + c + '" stroke-width="2.2" fill="none"/>',
    // (v2.12.0) the Hidden Garden's own
    mosaic: (c) => '<path d="' + star8(8, 8, 6.2, 4.6) + '" fill="' + c + '"/>',
    vines: (c) => '<path d="M0 12Q4 6 8 12T16 12" stroke="' + c + '" stroke-width="1.8" fill="none"/><ellipse cx="4" cy="6.4" rx="2.6" ry="1.4" fill="' + c + '" transform="rotate(-30 4 6.4)"/><ellipse cx="12" cy="16.4" rx="2.6" ry="1.4" fill="' + c + '" transform="rotate(30 12 16.4)"/>',
    rosette: (c) => [[8, 4.6], [11.4, 8], [8, 11.4], [4.6, 8]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="2.2" fill="' + c + '"/>').join('') + '<circle cx="8" cy="8" r="1.4" fill="' + c + '"/>',
  };
  function patterned(out, pat) {
    if (typeof out !== 'string' || !/<(path|ellipse|circle|rect|polygon)\b/.test(out)) return out;
    out = out.replace(/ class="pr-mv-[a-z]+"/g, ''); // (v2.12.20)
    const id = uid('pt'),
      m = uid('pm'),
      shape = flat(out, '#ffffff').replace(/ stroke="#ffffff"/g, ' stroke="#000000"');
    return out + '<defs><pattern id="' + id + '" width="16" height="16" patternUnits="userSpaceOnUse"><g transform="translate(.9 .9)" opacity=".35">' + PATTERNS[pat](INK) + '</g>' + PATTERNS[pat]('#ffffff') + '</pattern>' +
      '<mask id="' + m + '" maskUnits="userSpaceOnUse" x="-100" y="-100" width="400" height="500">' + shape + '</mask></defs><rect x="-100" y="-100" width="400" height="500" fill="url(#' + id + ')" mask="url(#' + m + ')" opacity=".62" stroke="none" pointer-events="none"/>'; // (a mask hides it, but not from taps)
  }
  const DRAWS = ['ex', 'shoe', 'sh', 'ic'];
  function patternOf(v, pat) {
    const o = {};
    for (const k in v) o[k] = DRAWS.includes(k) && typeof v[k] === 'function' ? ((f) => (...a) => patterned(f(...a), pat))(v[k]) : v[k];
    if (v.pants) o.pat = pat; // pants are a color on the leg: legOf lays the pattern over it
    return o;
  }
  // one leg of the pants: its color, its detail (pockets, a stripe…), and its pattern
  function legOf(a) {
    const m = S(LEG, a.pants, LEG_SH) + (a.leg ? a.leg() : '');
    return a.pat ? patterned(m, a.pat) : m;
  }
  ITEMS.filter((it) => it.pat).forEach((it) => (ART[it.id] = patternOf(ART[it.id], it.pat)));
  ITEMS.filter((it) => it.gold).forEach((it) => {
    const a = goldOf(ART[it.base]);
    a.fx = a.fx || GOLD_FX[it.slot];
    if (it.slot === 'pet') PETFX[it.id] = PETFX[it.base];
    ART[it.id] = a;
  });
  function normLook(l) {
    l = l || {};
    const i = (v, m) => (Number.isInteger(+v) && +v >= 0 && +v < m ? +v : 0);
    return { skin: i(l.skin, 5), hair: LOOKS.hair.indexOf(l.hair) >= 0 ? l.hair : 'short', hairColor: i(l.hairColor, 4), hijabColor: i(l.hijabColor, 6), kid: LOOKS.kid.indexOf(l.kid) >= 0 ? l.kid : '', tee: i(l.tee, TEES.length), legs: i(l.legs, LEGS.length), feet: i(l.feet, FEET.length) };
  }
  function normOutfit(o, look) {
    const out = {};
    SLOTS.forEach((s) => {
      const id = o && o[s];
      out[s] = id === 'none' ? null : id && BYID[id] && BYID[id].slot === s ? id : DEFAULTS[s] || null; // 'none': nothing there (not even the default)
    });
    if (look) ['top', 'pants', 'shoes'].forEach((s) => (out[s] = out[s] && starterOf(out[s], look)));
    return out;
  }
  /* (v2.12.20) worn things that catch the light now and then: a shine sweeps across a shield, glowing shades or a
     crystal watch (a mask of the thing's own shape, its outlines left out), and a sparkle pops at a staff's tip */
  const rootOf = (id) => {
    let it = BYID[id];
    while (it && (it.vof || it.base)) it = BYID[it.vof || it.base];
    return it ? it.id : id;
  };
  const SHINY = new Set(['mirror-shades', 'neon-shades', 'led-visor', 'starlight-aviators', 'wrap-shades', 'crystal-watch', 'neon-watch']);
  const TIPS = { 'crystal-staff': [46, 158], 'star-staff': [46, 146], 'sun-staff': [46, 136], 'elder-staff': [46, 126], 'hero-sword': [46.5, 106] };
  function shineOn(art, x0, y0, x1, y1) {
    const m = uid('sh'),
      w = x1 - x0,
      h = y1 - y0;
    return '<mask id="' + m + '" maskUnits="userSpaceOnUse" x="' + n(x0 - 30) + '" y="' + n(y0 - 30) + '" width="' + n(w + 60) + '" height="' + n(h + 60) + '">' + flat(art, '#ffffff').replace(/ stroke="#ffffff"/g, ' stroke="#000000"') + '</mask>' +
      G(G('<rect class="pr-mv-shine" data-o="1" x="' + n(x0 - 16) + '" y="' + n(y0 - 14) + '" width="8" height="' + n(h + 28) + '" fill="#ffffff" opacity=".85" stroke="none" style="--d:' + n(w + 32) + 'px"/>', ' transform="rotate(16 ' + n(x0 + w / 2) + ' ' + n(y0 + h / 2) + ')"'), ' mask="url(#' + m + ')" pointer-events="none"');
  }
  const tipSpark = (id) => {
    const t = TIPS[rootOf(id)];
    return t ? '<path class="pr-mv-spark" data-o="1" d="' + star4(t[0], t[1], 7) + '" fill="#ffffff" stroke="#f2b12a" stroke-width="1.2" opacity="0"/>' : '';
  };
  function explorerInner(look, outfit, back, mood, sit) {
    look = normLook(look);
    const hjId = outfit && outfit.hijab && ART[outfit.hijab] && ART[outfit.hijab].hj ? outfit.hijab : null,
      hs = hjId ? ART[hjId].hj : null;
    if (hs) look = Object.assign({}, look, { hair: 'hijab' });
    const sad = mood === 'sad',
      mess = sad ? scruffy(look, back) : null;
    const o = normOutfit(outfit, look),
      v = back ? 'back' : 'front',
      _sit = sit && !back && Object.assign(o, { stick: null, shield: null, cape: null }), // (v2.13.0) sitting by the campfire: the staff, shield and cape put down
      sk = SKIN[look.skin],
      T = (s) => (o[s] ? BYID[o[s]].tier : 0),
      fxOf = (s) => (o[s] ? fxm(T(s), ART[o[s]].fx) : ''),
      top = ART[o.top].top,
      hf = HATFIT[look.hair];
    // tier-4 glow behind everything
    let auras = '';
    SLOTS.forEach((s) => {
      const id = o[s];
      let a = id && T(s) === 4 && ART[id].aura;
      if (!a) return;
      if (s === 'pet') a = [PET_AT[0] + a[0] * PET_S, PET_AT[1] + a[1] * PET_S, a[2] * PET_S, a[3] * PET_S];
      else if (s === 'hat') a = [92 + (a[0] - 92) * hf[1], 92 + hf[0] + (a[1] - 92) * hf[1], a[2] * hf[1], a[3] * hf[1]];
      else if (s === 'stick' && back) a = [184 - a[0], a[1], a[2], a[3]];
      auras += aura(n(a[0]), n(a[1]), n(a[2]), n(a[3]));
    });
    const leg = legOf(ART[o.pants]) + ART[o.shoes].shoe(sk, back) + (back ? '' : fxOf('shoes')); // (v2.12.1: from behind, the heels)
    const legs = _sit ? '' : back ? G(leg, cls('ex-leg-l')) + G(G(leg, MIR), cls('ex-leg-r')) : G(leg, cls('ex-leg-r')) + G(G(leg, MIR), cls('ex-leg-l'));
    // (v2.13.0) sitting cross-legged: the legs crossed in front (the pants' colour), the shoes tucked in at the middle
    const pc = (ART[o.pants] && ART[o.pants].pants) || '#3d5a9e',
      shin = S('M44 282Q42 262 62 256Q84 251 99 262Q106 272 98 284Q72 294 44 282Z', pc, 'M86 256Q99 262 99 268Q104 276 96 284Q90 286 84 287Q100 276 86 256Z'),
      lap = _sit ? G(ART[o.shoes].shoe(sk), ' transform="translate(38 108) scale(0.6)"') + G(G(ART[o.shoes].shoe(sk), ' transform="translate(38 108) scale(0.6)"'), MIR) + shin + G(shin, MIR) + L('M92 262L92 284', dk(pc, 0.3), 1.6) : '';
    const sleeve = S(SLEEVE, top.sl, SLEEVE_SH) + S(CUFF, top.cf);
    const hand = ball(HAND[0], HAND[1], HAND[2], HAND[2], sk, { hl: false, dx: 0.2, dy: 0.25 });
    const stickArt = o.stick ? G(G(ART[o.stick].ex() + fxOf('stick') + tipSpark(o.stick), STICK_TILT), cls('ex-stick')) : '',
      watchArt = o.watch ? (back && ART[o.watch].exb ? ART[o.watch].exb() : ART[o.watch].ex() + (SHINY.has(rootOf(o.watch)) ? shineOn(ART[o.watch].ex(), 40, 193, 57, 211) : '')) : '';
    const glove = o.hands && ART[o.hands] ? ART[o.hands].ex(v) + fxOf('hands') : ''; // (v2.16.18: mittens, gloves; v2.17.0: in place of the hand, from behind too)
    const stickHand = stickArt + (glove || hand + L('M41.6 207.6Q46 205.4 50.6 207', dk(sk, 0.35), 1.6)) + watchArt;
    const shb = o.shield && ART[o.shield].box,
      otherHand = G(glove || hand, MIR) + (o.shield ? ART[o.shield].ex() + shineOn(ART[o.shield].ex(), SHIELD_AT[0] + shb[0] * 0.85, SHIELD_AT[1] + shb[1] * 0.85, SHIELD_AT[0] + shb[2] * 0.85, SHIELD_AT[1] + shb[3] * 0.85) : ''); // the free hand, on the other side from the staff
    // (v2.10.0) seen from the back, what the hands hold is on the far side of the explorer: the staff and the shield
    // (its back: straps, no picture) behind the sleeves and the body, only the hands (the back of the fist, no curl
    // of the fingers) in front. The free arm is on the viewer's left, so its hand is too (not mirrored, unlike the
    // front view; drawing it mirrored left a second hand on the stick whenever the stick arm moved)
    const armsEarly = back
      ? G(G(stickArt + sleeve, MIR), cls('ex-arm-r')) + G((o.shield ? G((ART[o.shield].exb || ART[o.shield].ex)(), MIR) : '') + sleeve, cls('ex-arm-l'))
      : G(sleeve, cls('ex-arm-r')) + G(G(sleeve, MIR), cls('ex-arm-l'));
    const armsLate = back ? G(G((glove || hand) + watchArt, MIR), cls('ex-arm-r')) + G(glove || hand, cls('ex-arm-l')) : G(stickHand, cls('ex-arm-r')) + G(otherHand, cls('ex-arm-l'));
    const torso = S(TORSO, top.c, TORSO_SH, TORSO_HL) + (back ? top.bk() : top.fr()) + fxOf('top') + (mess ? mess.dust : '');
    const cape = o.cape ? G(ART[o.cape].ex(v) + fxOf('cape'), cls('ex-cape')) : '';
    const bag = o.bag ? ART[o.bag].ex(v) + fxOf('bag') : '',
      neck = o.neck && ART[o.neck] ? ART[o.neck].ex(v) + fxOf('neck') : ''; // (v2.16.18)
    const hat = o.hat ? G(G(ART[o.hat].ex(v, look) + fxOf('hat'), hatFit(look.hair)), cls('ex-hat')) : '';
    let head;
    if (back) head = (mess ? mess.hair : '') + headBack(look, hs, o.hat) + hat;
    else head = (mess ? mess.hair : '') + headFront(look, mood, hs, o.hat) + (o.glasses ? G(ART[o.glasses].ex('front') + fxOf('glasses') + (SHINY.has(rootOf(o.glasses)) && ART[o.glasses].box ? shineOn(ART[o.glasses].ex('front'), ...ART[o.glasses].box) : ''), cls('ex-glasses')) : '') + hat;
    if (sad) head = G(head, ' transform="translate(0 3) rotate(-3 92 150)"'); // a droopy head
    const pet = o.pet ? G(G(OUT(ART[o.pet].pet.d() + fxm(T('pet'), PETFX[o.pet] || [[-30, -50], [30, -36]], 1.4), SW / PET_S), tf(PET_AT[0], PET_AT[1], PET_S)), cls('ex-pet')) : '';
    const wingsF = '';
    const stk = (!back && outfit && outfit.sticker ? badge(outfit.sticker) : '') + (!back && outfit && outfit.medal ? badge(outfit.medal, true) : '');
    // (v2.10.0) the sleeves go behind the body, so each arm comes out from its side, not from the chest
    // (v2.16.18) the head first (with a hijab's drape), then the cape, the bag and a scarf over it: they hang over the
    // drape, not under it
    const body = back
      ? armsEarly + torso + G(head, cls('ex-head')) + cape + neck + bag + armsLate
      : look.hair === 'hijab' // (v2.17.6) in a hijab, from the front, the straps come out from under its drape (from behind the bag is over it)
        ? armsEarly + torso + bag + G(head, cls('ex-head')) + (o.cape && ART[o.cape].over ? ART[o.cape].over() : '') + neck + stk + armsLate
        : armsEarly + torso + G(head, cls('ex-head')) + (o.cape && ART[o.cape].over ? ART[o.cape].over() : '') + neck + bag + stk + armsLate; // (v2.17.0: the bag over everything, the scarf too; v2.17.5: a sticker and a badge over its straps) // (v2.12.4: the sticker and badge over a hijab's drape, not under it)
    // shining again: a warm glow and twinkles all around
    const shine = mood === 'shine' ? tw(34, 70, 9, 0) + tw(156, 96, 8, 0.6) + tw(26, 200, 7, 1.2) + tw(166, 186, 9, 0.3) + tw(98, 40, 7, 0.9) + tw(150, 250, 6, 1.6) : '';
    if (mood === 'shine') auras = aura(92, 170, 90, 120) + auras;
    return OUT(
      G(auras, cls('ex-aura')) + EF(92, 291, 36, 5.5, INK, 0.16) + (o.pet ? EF(PET_AT[0], 291, 24, 4.5, INK, 0.14) : '') +
        G((back ? '' : cape + wingsF) + legs + (_sit ? G(G(body, cls('ex-body')), ' transform="translate(0 30)"') + lap : G(body, cls('ex-body'))), cls('ex-all')) + pet + (shine ? OUT(shine, 1.2) : '')
    );
  }
  function explorer(look, outfit, opts) {
    opts = opts || {};
    const back = opts.view === 'back',
      extra = String(opts.cls || '').replace(/[^\w -]/g, '');
    const mood = opts.mood === 'sad' || opts.mood === 'shine' || opts.mood === 'sleep' ? opts.mood : '';
    return '<svg class="ex lhq-art ex-' + (back ? 'back' : 'front') + (opts.walk ? ' walk' : '') + (opts.sit ? ' ex-sit' : '') + (mood ? ' ex-' + mood : '') + (extra ? ' ' + extra : '') + '" viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      explorerInner(look, outfit, back, mood, !!opts.sit) + '</svg>';
  }

  /* The Wise Elder: a kind elder who knows the whole Qur'an by heart (viewBox 0 0 200 300, feet at the bottom like
     the explorer): a white kufi and beard, a midnight-blue robe with a gold trim and a woven belt, and a staff
     topped by an eight-pointed star (as marks the quarters in a muṣḥaf) with a green gem. His robe sways gently.
     mood: '' | 'hit' (surprised, he staggers) | 'happy' (eyes smiling). noStaff: he gave it away (hands tucked in his sleeves). */
  function elder(mood, noStaff, sit) {
    const skin = '#f6c49c',
      robeC = '#2c3f7a',
      gold = '#ffcf3f',
      happy = mood === 'happy',
      hit = mood === 'hit';
    const eyes = happy ? L('M84.8 96Q89 90 93.2 96M106.8 96Q111 90 115.2 96', INK, 3) : cuteEyes(89, 96, 111, 96, 4.2, true);
    const mouth = hit ? EF(100, 126, 2.8, 3.4, INK) : happy ? P('M94 124Q100 131 106 124Z', '#c2455c', sw(2.2)) : smile(100, 124, 4.8);
    const star8 = (R, r) => 'M' + [...Array(16).keys()].map((i) => { const a = ((i * 22.5 - 90) * Math.PI) / 180, q = i % 2 ? r : R; return n(150 + q * Math.cos(a)) + ' ' + n(58 + q * Math.sin(a)); }).join('L') + 'Z';
    const staff = DL('M150 292L150 74', '#8a5a35', 4) + G(EF(150, 58, 22, 20, gold, 0.25), cls('pr-glow')) + P(star8(16, 11), gold, sw(2)) + P(star8(10.5, 7.2), '#ffe48a', sw(1.2)) + ball(150, 58, 4.6, 4.6, '#3fbf7f');
    const robe =
      S('M62 288Q54 200 66 150Q78 124 100 122Q122 124 134 150Q146 200 138 288Z', robeC, 'M118 128Q146 160 138 288L114 288Q128 200 118 128Z') + L('M100 128L100 286', gold, 3) +
      S('M60 182Q100 194 140 182L141 196Q100 208 59 196Z', '#7a2e3a') + L('M62 186Q100 198 138 186M62 193Q100 205 138 193', gold, 1.4) +
      [70, 82, 94, 106, 118, 130].map((x) => P('M' + x + ' ' + (189 + (x - 100) * (x - 100) * -0.0016 + 8) + 'l3 -3l3 3l-3 3Z', gold, sw(0.8))).join('') +
      P('M92 192l8 -8l8 8l-8 8Z', gold, sw(1.6)) + P('M94 186h12v12h-12Z', gold, sw(1.6)) + CF(100, 192, 2.6, '#3fbf7f');
    const g =
      EF(100, 292, 46, 6, INK, 0.16) +
      // (his other arm hanging at his side, behind the robe so it comes out from his side, v2.10.0)
      (noStaff ? '' : S('M74 146Q50 150 44 196L57 203Q60 176 82 158Z', robeC, 'M52 162Q45 178 44 196L50 199Q50 180 52 162Z') + L('M57 202L44 195', gold, 3) + ball(50, 205, 7.5, 7.5, skin, { hl: false }) +
        // (his staff arm's sleeve behind the robe too, coming out from his side like the other one)
        S('M126 146Q150 148 156 168L145 181Q139 165 118 158Z', robeC, 'M146 154Q154 160 156 168L150 175Q150 164 146 154Z') + L('M145 180L156 167', gold, 3)) +
      G(robe, cls('robe-sway')) +
      S('M58 152Q58 128 100 126Q142 128 142 152Q122 142 100 142Q78 142 58 152Z', robeC, 'M120 132Q142 138 142 152Q132 146 120 144Z') +
      (noStaff
        ? // both hands tucked into his sleeves, in front: the sleeves fold across and their gold cuffs meet
          S('M60 150Q50 176 62 186Q80 184 100 182L100 164Q86 166 78 150Z', robeC, 'M60 168Q58 182 64 186L72 185Q62 178 60 168Z') +
          S('M140 150Q150 176 138 186Q120 184 100 182L100 164Q114 166 122 150Z', robeC, 'M140 168Q142 182 136 186L128 185Q138 178 140 168Z') +
          S('M88 165Q94 164 100 164L100 182Q94 183 88 184Z', gold) + S('M112 165Q106 164 100 164L100 182Q106 183 112 184Z', gold) +
          L('M100 164L100 182', dk(gold, 0.35), 1.6)
        : // (v2.10.0) his staff arm (its sleeve behind the robe, above): the staff over the sleeve and his fist over
          // the staff, gripping it
          staff +
          ball(150, 177, 8, 8.6, skin, { hl: false })) +
      ball(73, 104, 7, 10, '#eeeae0', { hl: false }) + ball(127, 104, 7, 10, '#eeeae0', { hl: false }) + ball(100, 98, 30, 31, skin) +
      S('M70 88Q70 64 100 62Q130 64 130 88Q100 78 70 88Z', '#f4f1ea', 'M112 64Q130 70 130 88Q122 84 114 82Z') + L('M76 80Q100 72 124 80', '#d8d2c2', 1.6) +
      S('M74 104Q74 150 100 156Q126 150 126 104Q114 120 100 120Q86 120 74 104Z', '#f4f1ea', 'M112 116Q126 112 126 104Q126 146 104 155Q122 136 112 116Z') +
      cheeks(83, 104, 117, 104, 6) + eyes + S('M80 86Q88 80 96 86Q88 84 80 89Z', '#eeeae0') + S('M120 86Q112 80 104 86Q112 84 120 89Z', '#eeeae0') +
      P('M88 116Q94 110 100 114Q106 110 112 116Q106 118 100 116Q94 118 88 116Z', '#e7e2d6', sw(1.8)) + mouth;
    // (v2.13.0) sitting cross-legged by the campfire: lower down, his robe folded over his lap
    const seated = sit ? EF(100, 294, 58, 6, INK, 0.16) + G(g, ' transform="translate(0 42)"') +
      S('M46 294Q42 268 66 260Q100 253 134 260Q158 268 154 294Q100 300 46 294Z', robeC, 'M126 258Q158 268 154 294Q144 296 132 297Q150 280 126 258Z') + L('M54 282Q100 272 146 282', gold, 2) : '';
    return '<svg class="lhq-art elder ' + (mood || '') + (sit ? ' elder-sit' : '') + '" viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(sit ? seated : g) + '</svg>';
  }

  /* The Stranger (v2.7.24, back from v2.6.0–2.6.10): a hooded figure in a starry cloak with glowing eyes and a staff
     with a blue orb. He comes when a world is fully memorized, tries the world's elements on the explorer, and finds
     they can't hurt them. mood: '' | 'hit' (taken aback) | 'happy'. */
  function stranger(mood) {
    const cloak = '#4b3a7a';
    const eyes = mood === 'happy' ? L('M78 108Q84 103 90 108M110 108Q116 103 122 108', '#ffe27a', 3.6) : CF(84, 107, 5, '#ffe27a') + CF(116, 107, 5, '#ffe27a') + CF(85.5, 105.5, 1.6, '#fff');
    const mouth = mood === 'happy' ? L('M90 124Q100 132 110 124', '#ffe27a', 3) : mood === 'hit' ? P('M93 124Q100 119 107 124Q100 129 93 124Z', '#ffe27a', sw(1.6)) : L('M92 125L108 125', '#ffe27a', 2.6);
    const g =
      EF(100, 292, 46, 6, INK, 0.16) +
      DL('M150 292L150 70', '#8a5a35', 4) + G(ball(150, 64, 9, 9, '#7fd6ff') + CF(147, 61, 3, '#fff', 0.8), cls('lhq-pulse')) +
      S('M62 288Q54 200 66 150Q78 120 100 118Q122 120 134 150Q146 200 138 288Z', cloak, 'M118 124Q146 160 138 288L114 288Q128 200 118 124Z') +
      P(star5(80, 236, 5), '#ffe27a', sw(1.4)) + P(star5(118, 260, 4), '#ffe27a', sw(1.4)) + P(star5(96, 196, 3.6), '#ffe27a', sw(1.2)) +
      S('M130 170Q146 186 150 200L144 206Q132 192 122 182Z', cloak) + ball(147, 203, 8, 8, '#8d7a6a', { hl: false }) +
      S('M58 120Q56 64 100 58Q144 64 142 120Q134 150 100 150Q66 150 58 120Z', cloak, 'M118 64Q144 74 142 120Q136 140 118 147Q132 110 118 64Z') +
      F('M72 118Q72 86 100 84Q128 86 128 118Q122 140 100 140Q78 140 72 118Z', '#241c3a') + eyes + mouth;
    return '<svg class="lhq-art stranger ' + (mood || '') + '" viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(g) + '</svg>';
  }

  /* Special days (v2.9.0): the art of Ramadan and the Eids. A fanous (the Ramadan lamp, glass panes in a brass
     frame), the hilal (the new crescent with a star), and the eight-pointed star (two squares, as in the Rub el Hizb). */
  function star8(cx, cy, r) {
    let d = '';
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2,
        rr2 = i % 2 ? r * 0.765 : r;
      d += (i ? 'L' : 'M') + n(cx + rr2 * Math.cos(a + (i % 2 ? 0 : 0))) + ' ' + n(cy + rr2 * Math.sin(a));
    }
    return d + 'Z';
  }
  // a fanous hanging from (0 0), about 40 tall at size 1
  const fanous = (glass, k) =>
    G(L('M0 0L0 5', INK, 1.4) + C(0, 6.6, 1.8, 'none', sw(1.4)) + S('M-6.5 16Q-6 10.5 0 8.6Q6 10.5 6.5 16Z', '#e8a23a') + S(rr(-8, 15.4, 16, 3, 1.2), '#c8862a') +
      EF(0, 24, 13, 13, glass, 0.25) + S('M-8 18.4L8 18.4L6.4 31L-6.4 31Z', glass, null, 'M-6 20L-4.6 20L-4 29L-5.4 29Z') + L('M-2.6 18.4L-2.2 31M2.6 18.4L2.2 31', '#c8862a', 1.2) +
      S(rr(-7.4, 30.4, 14.8, 2.8, 1.2), '#c8862a') + S('M-5.4 33.2L5.4 33.2L0 40Z', '#e8a23a'), k ? ' transform="scale(' + k + ')"' : '');
  const hilal = (r, c) => S(crescent(0, 0, r, r, -r * 0.55, r * 0.35), c || '#ffd84d') + P(star5(r * 0.62, -r * 0.2, r * 0.3, r * 0.13), c || '#ffd84d', sw(1.4));
  const GLASS = ['#ff8f6b', '#7fd8ff', '#ffd23f', '#9df07a', '#ff8fcf'];
  /* the garland across the top of the screen (viewBox 0 0 400 60): fanous lamps, eight-pointed stars and little
     hilals with a big hilal in the middle in Ramadan; bunting with hilals and stars on the Eids; gold stars on a Friday */
  function garland(kind) {
    const yAt = (x) => {
      const t = (x % 200) / 200;
      return (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * 48 + t * t * 4; // (the wire's own curve, so everything hangs from it: v2.12.1)
    };
    const xs = [];
    for (let x = 14; x < 400; x += 28) xs.push(x);
    let g = L('M0 4Q100 48 200 4Q300 48 400 4', INK, 1.6);
    const hang = (x, m) => G(m, ' transform="translate(' + x + ' ' + n(yAt(x)) + ')"');
    const drop = (len, m) => L('M0 0L0 ' + len, INK, 1.2) + G(m, ' transform="translate(0 ' + len + ')"');
    if (kind === 'ramadan')
      g += xs.map((x, j) => (Math.abs(x - 200) < 20 ? '' : hang(x, j % 3 === 0 ? fanous(GLASS[(j / 3) % GLASS.length | 0], 0.62) : j % 3 === 1 ? drop(5, P(star8(0, 6, 6), '#ffd23f', sw(1.4))) : drop(7, G(hilal(5.4), ' transform="translate(0 5)"'))))).join('') +
        hang(200, drop(4, G(hilal(11), ' transform="translate(0 12)"')));
    else if (kind === 'jumuah')
      // (v2.12.1) each star on its own string from the wire, a little its own size, with a soft glow
      g += xs.map((x, j) => {
        const r = [5.4, 4.2, 6, 4.6, 5, 3.9, 5.6][j % 7], len = [3, 7, 4, 8, 2, 6, 5][j % 7];
        return hang(x, L('M0 -1L0 ' + (len + 1), INK, 1.2) + EF(0, len + r, r * 1.9, r * 1.9, 'url(#lhq-g-aura)', 0.55) + P(star5(0, len + r, r, r * 0.45), '#ffd23f', sw(1.3)));
      }).join('');
    else {
      const cs = kind === 'eid-adha' ? ['#3fae6a', '#ffd23f', '#ffffff', '#5fc9b6'] : ['#ff6b6b', '#ffd23f', '#5fb2ff', '#5fd27a', '#ff8fcf'];
      g += xs.map((x, j) => hang(x, j % 2 ? (j % 4 === 1 ? drop(6, G(hilal(5.4), ' transform="translate(0 5)"')) : drop(4, P(star8(0, 6, 6), '#ffd23f', sw(1.4)))) : P('M-9 0L9 0L0 16Z', cs[(j / 2) % cs.length | 0], sw(1.4)))).join('');
    }
    return '<svg class="lhq-art garland" viewBox="0 0 400 60" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(g, 1.6) + '</svg>';
  }
  /* the corners of the start screen and done pages on Ramadan and the Eids (viewBox 0 0 400 300, drawn over the
     sky): a glowing hilal with stars, and two fanous lamps hanging down the sides in Ramadan; small fireworks on Eid */
  function festSky(kind) {
    if (kind !== 'ramadan' && kind !== 'eid' && kind !== 'eid-adha') return '';
    let g = EF(52, 74, 30, 30, '#fff3b0', 0.35) + G(hilal(20), ' transform="translate(52 74)"') + [[96, 52, 3.4], [22, 120, 2.6], [110, 104, 2.2]].map((p) => F(star4(p[0], p[1], p[2]), '#fff3b0')).join('');
    if (kind === 'ramadan')
      // (each sways from where it hangs: the swaying group sits inside the one that places it)
      g += [[12, 60, '#ff8f6b', 1, ''], [386, 40, '#7fd8ff', 1.1, ' fs-b'], [360, 30, '#ffd23f', 0.8, '']]
        .map(([x, len, c, k, b]) => G(G(L('M0 0L0 ' + len, INK, 1.4) + G(fanous(c, k), ' transform="translate(0 ' + len + ')"'), ' class="fs-sway' + b + '"'), ' transform="translate(' + x + ' 0)"'))
        .join('');
    else {
      const burst = (x, y, r, c) => G([0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const t = (a * Math.PI) / 180; return L('M' + n(x + r * 0.35 * Math.cos(t)) + ' ' + n(y + r * 0.35 * Math.sin(t)) + 'L' + n(x + r * Math.cos(t)) + ' ' + n(y + r * Math.sin(t)), c, 2.6); }).join('') + CF(x, y, 2.4, c), ' class="fs-pop"');
      g += burst(340, 60, 26, '#ff8fcf') + burst(372, 118, 18, '#ffd23f') + burst(306, 112, 14, '#7fd8ff') + P(star8(370, 30, 8), '#ffd23f', sw(1.4));
    }
    return '<svg class="lhq-art festsky" viewBox="0 0 400 300" preserveAspectRatio="xMidYMin meet" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(g, 1.6) + '</svg>';
  }

  /* My tree (v2.9.1): one tree for the whole journey, like the tree promised in Jannah for good deeds and the Qur'an.
     viewBox 0 0 400 700, the ground at y=600. o = { seed, size (0-1: a sapling to a big full tree), leaves (one an
     āyah learned), flowers: [{ n, c }] (one a sūrah memorized, its own colour), fruits: [type] (practice), birds,
     decor: [sticker ids hung on it], seen: { leaves, flowers, fruits } (how many there were last time: the rest pop
     in) }. Returns { svg, fruits: [{ x, y, t }] } (the berries on the two bushes come first: food from the start). */
  // (v2.12.14) a banana finger (a little slimmer than before) and its shading
  const BAN_FINGER = 'M-0.9 0Q-1.3 2.6 -2.2 4.6Q-5 9.6 0.6 15Q3.4 16.4 4.3 14.2Q1.6 9.6 2 4.6Q1.4 2.6 0.9 0Z',
    BAN_SHADE = 'M2 4.6Q1.6 9.6 4.3 14.2Q3.4 16.4 2.6 15.6Q0.8 9.6 1.3 4.6Z';
  // (v2.12.14) a grape bunch of 13, hand-placed and uneven as real bunches hang, leaning a little, one grape lower: [x, y, r]
  const GRAPES = [[-5, -5, 2.4], [-2, -6.4, 2.6], [1.4, -6.6, 2.6], [4.6, -5.2, 2.5], [6.4, -2.4, 2.2], [-4, -1.8, 2.5], [-0.6, -2.8, 2.7], [2.8, -2, 2.6], [-2.4, 1.4, 2.5], [1, 1.2, 2.6], [3.8, 1.8, 2.3], [-0.2, 4.4, 2.4], [1.2, 7.2, 2.1]];
  // (v2.12.14) bananas: three fingers fanned from a short stalk, each narrowing to a green neck where they meet (the stalk
  // drawn over the necks hides their outlines crossing); thinner outlines, as three overlapping fingers looked heavy
  const BN = '#7a5230',
    finger = (a, tx, ty) => G(F(BAN_FINGER, '#ffd23f') + F(BAN_SHADE, dk('#ffd23f')) + F('M-0.9 0Q-1.3 2.6 -1.9 4.1Q0 4.9 1.8 4.1Q1.4 2.6 0.9 0Z', '#a9c93a') + CF(3.3, 14.5, 0.9, BN) + P(BAN_FINGER, 'none', sw(0.9)), ' transform="translate(' + n(tx) + ' ' + n(ty) + ') rotate(' + a + ')"');
  const FRUIT = {
    // (v2.10.0) a little bunch of three plump, glossy amber dates hanging from a stalk (it read as a "V" before)
    date: (x, y) => L('M' + x + ' ' + (y - 8) + 'Q' + (x + 0.6) + ' ' + (y - 4) + ' ' + x + ' ' + (y - 2.6), '#6a4a2a', 1.4) + [[-3.4, 1.6, 18], [3.4, 1.6, -18], [0, 3.6, 0]].map((d) => G(ball(0, 0, 3.4, 5.4, '#c8742d', { sh: true }), ' transform="translate(' + n(x + d[0]) + ' ' + n(y + d[1]) + ') rotate(' + d[2] + ')"')).join(''),
    // (v2.12.11) a brighter fig, plump at the bottom with a pink opening and a little green stem: it was a dark drop
    // that disappeared in the leaves, at night above all
    fig: (x, y) => S('M' + x + ' ' + (y - 6.4) + 'Q' + (x + 3) + ' ' + (y - 3) + ' ' + (x + 6.4) + ' ' + (y + 2) + 'Q' + (x + 7) + ' ' + (y + 7.6) + ' ' + x + ' ' + (y + 7.6) + 'Q' + (x - 7) + ' ' + (y + 7.6) + ' ' + (x - 6.4) + ' ' + (y + 2) + 'Q' + (x - 3) + ' ' + (y - 3) + ' ' + x + ' ' + (y - 6.4) + 'Z', '#b25fd0', null, 'M' + (x - 3.6) + ' ' + (y + 2) + 'Q' + (x - 3.4) + ' ' + (y - 1.6) + ' ' + (x - 1) + ' ' + (y - 3.4) + 'Z') +
      F('M' + (x - 1.4) + ' ' + (y + 7) + 'Q' + x + ' ' + (y + 5.4) + ' ' + (x + 1.4) + ' ' + (y + 7) + 'Z', '#ffb3d9') + S('M' + (x - 1.6) + ' ' + (y - 6) + 'L' + x + ' ' + (y - 9) + 'L' + (x + 1.6) + ' ' + (y - 6) + 'Z', '#6cc65a'),
    olive: (x, y) => ball(x, y, 4, 5.4, '#7fa63a', { sh: false }),
    // (v2.12.14) a deeper wine red, so it doesn't look like the apples
    pomegranate: (x, y) => ball(x, y + 1, 6.4, 6, '#b3264d') + S('M' + (x - 2.6) + ' ' + (y - 4) + 'L' + (x - 3) + ' ' + (y - 8) + 'L' + (x - 1) + ' ' + (y - 6) + 'L' + x + ' ' + (y - 8.6) + 'L' + (x + 1) + ' ' + (y - 6) + 'L' + (x + 3) + ' ' + (y - 8) + 'L' + (x + 2.6) + ' ' + (y - 4) + 'Z', '#86193a'),
    // (v2.12.14) a fuller, uneven bunch (13 grapes of the same size, a few darker) on a little curved stem
    grape: (x, y) => L('M' + x + ' ' + (y - 11) + 'Q' + (x + 0.8) + ' ' + (y - 9) + ' ' + x + ' ' + (y - 7.4), '#6a4a2a', 1.4) + GRAPES.map((d, j) => ball(n(x + d[0]), n(y + d[1]), d[2], d[2], (j * 7) % 5 === 1 ? '#6a40b0' : '#7b4fc4', { sh: false })).join(''),
    apple: (x, y) => ball(x, y + 1, 6.2, 5.8, '#ef4b4b') + S('M' + (x + 1) + ' ' + (y - 5) + 'Q' + (x + 6) + ' ' + (y - 9) + ' ' + (x + 7) + ' ' + (y - 5) + 'Q' + (x + 4) + ' ' + (y - 3) + ' ' + (x + 1) + ' ' + (y - 5) + 'Z', '#5fbf4a'),
    orange: (x, y) => ball(x, y + 1, 6.2, 6.2, '#ff9a2b') + S('M' + x + ' ' + (y - 5) + 'Q' + (x - 5) + ' ' + (y - 9) + ' ' + (x - 6) + ' ' + (y - 5) + 'Q' + (x - 3) + ' ' + (y - 3) + ' ' + x + ' ' + (y - 5) + 'Z', '#5fbf4a'),
    berry: (x, y) => ball(x, y, 3.6, 3.6, '#5b6fd8', { sh: false }),
    // (v2.12.11) the last to come: a little bunch of bananas (the talḥ of Al-Wāqiʿah 56:29)
    banana: (x, y) => [-22, 0, 22].map((a) => finger(a, x, y - 6.6)).join('') + S('M' + (x - 0.9) + ' ' + (y - 5) + 'L' + (x - 0.8) + ' ' + (y - 8.6) + 'Q' + x + ' ' + (y - 9.3) + ' ' + (x + 0.8) + ' ' + (y - 8.6) + 'L' + (x + 0.9) + ' ' + (y - 5) + 'Q' + x + ' ' + (y - 4.3) + ' ' + (x - 0.9) + ' ' + (y - 5) + 'Z', BN, null, null, sw(0.8)),
  };
  const FRUIT_TYPES = ['date', 'fig', 'olive', 'pomegranate', 'grape', 'apple', 'orange', 'banana']; // the order they come in (v2.12.11: bananas last)
  // (v2.12.13) on the tree, each kind a little nearer its real size (not all the way: small ones must still show):
  // olives and dates smallest, then figs, grapes, apples and oranges, pomegranates, and a bunch of bananas the biggest
  const FRUIT_K = { olive: 0.9, date: 0.9, fig: 0.85, grape: 1.05, apple: 1.18, orange: 1.18, pomegranate: 1.25, banana: 1.35 };
  const fruitIcon = (t) => '<svg class="lhq-art" viewBox="-10 -12 20 22" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + OUT(FRUIT[t](0, 0), 1.6) + '</svg>';
  /* My tree grows as one plant, from a seed to a full tree, every part only ever getting bigger: one structure, the
     same at every size (seeded by the explorer), that it grows into. The stem lengthens and thickens into a trunk;
     side branches bud along it, each at its own time, and lengthen; leaves grow along them (never smaller than the
     sprout's first two); the oldest wood drops its leaves as it matures; leafy clusters swell at the branch tips and
     merge into a crown; blossoms come once the crown forms (one a sūrah memorized), then fruit. size 0-1 (from the
     explorer's progress) is eased into growth g = size^0.6, so the early steps show. TREE_STAGE: the sizes where
     blossoms and fruit begin. */
  const TREE_STAGE = { flowers: 0.15, fruit: 0.25 }; // (v2.12.11: sooner: blossoms from 15%, fruit from 25%)
  /* the sky behind my tree (well past the sides, so a screen of any shape is filled): by day a sun, a few small birds
     flying (some far off) and pale clouds drifting slowly; at night a moon, tiny stars (some dim, some bright, a few
     twinkling) and darker clouds. Nothing busy. */
  function treeSky(night, sd) {
    let seed = (sd >>> 0) + 99 || 99;
    const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
    const gid = uid('tsky'),
      cs = night ? ['#141a3f', '#262d68', '#3d4a72'] : ['#8fd0ff', '#cdeeff', '#f2fbea'];
    // (one solid colour from the picture's top up, the screen's own background and the phone's status bar the same)
    let m = '<defs><linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="0" y1="-200" x2="0" y2="620"><stop offset="0" stop-color="' + cs[0] + '"/><stop offset="0.6" stop-color="' + cs[1] + '"/><stop offset="1" stop-color="' + cs[2] + '"/></linearGradient></defs>' +
      '<rect x="-3000" y="-900" width="6400" height="1520" fill="url(#' + gid + ')"/>';
    if (night) {
      for (let i = 0; i < 46; i++) {
        const x = n(-120 + rnd() * 640),
          y = n(-200 + rnd() * 560),
          r = n(0.6 + rnd() * 1.2),
          o = n(0.35 + rnd() * 0.65);
        m += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff8d8" opacity="' + o + '"' + (i % 5 === 0 ? ' class="ttwk" style="animation-delay:-' + n(rnd() * 4) + 's"' : '') + '/>';
      }
      // (the moon's glow fades softly out into the night, like the sun's)
      const mg = uid('tmoon');
      m += '<defs><radialGradient id="' + mg + '"><stop offset="0.3" stop-color="#fff3b0" stop-opacity="0.3"/><stop offset="0.6" stop-color="#fff3b0" stop-opacity="0.12"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></radialGradient></defs>' +
        '<g class="tsun" opacity="0.95">' + CF(336, -64, 48, 'url(#' + mg + ')') + G(F(crescent(336, -64, 20, 20, -11, 6), '#fff3b0'), ' class="tsun-c"') + '</g>';
    } else {
      // (the sun's glow fades softly out into the sky)
      const sg = uid('tsun');
      m += '<defs><radialGradient id="' + sg + '"><stop offset="0.3" stop-color="#fff6c0" stop-opacity="0.95"/><stop offset="0.6" stop-color="#fff6c0" stop-opacity="0.45"/><stop offset="1" stop-color="#fff6c0" stop-opacity="0"/></radialGradient></defs>' +
        '<g class="tsun">' + CF(338, -64, 60, 'url(#' + sg + ')') + G(CF(338, -64, 22, '#ffe066'), ' class="tsun-c"') + '</g>';
      // a few birds, far and near, flapping slowly across
      [[0.5, 40, 34, 0], [0.7, 160, 46, 14], [0.4, -40, 40, 27]].forEach(([k, y, d, dl]) => {
        m += '<g class="tflyb" style="--y:' + y + 'px;animation-duration:' + d + 's;animation-delay:-' + dl + 's"><g transform="scale(' + k + ')"><path class="tflap" d="M-10 0Q-5 -6 0 0Q5 -6 10 0" fill="none" stroke="#2b2340" stroke-width="2.2" stroke-linecap="round"/></g></g>';
      });
    }
    // clouds drifting slowly (darker at night)
    [[0.9, -60, 150, 0], [0.6, 160, 190, 70], [0.75, -150, 170, 120]].forEach(([k, y, d, dl]) => {
      m += '<g class="tcloud" style="--y:' + y + 'px;animation-duration:' + d + 's;animation-delay:-' + dl + 's"><g transform="scale(' + k + ')">' + F(cloudD(0, 0, 120, 34, 5), night ? '#4a5585' : '#ffffff', night ? 0.55 : 0.75) + '</g></g>';
    });
    return m;
  }
  // three bushes, each its own: a big round one with pink flowers, a tall leafy one, a little low one with white
  // flowers. A buddy may hide in the big or the tall one (`hide`: drawn again over it, only its head showing).
  // how far the trunk's foot (its roots, or the sapling's mound) spreads either side of the middle, by the tree's size
  function treeFoot(size) {
    const t = Math.pow(Math.max(0, Math.min(1, size)), 0.7),
      W0 = 48 * (0.04 + 0.96 * Math.pow(Math.min(1, t / 0.95), 1.9)),
      hw = 36 - 64 * t;
    return Math.round(Math.max(W0 > 10 ? W0 * 1.3 : W0 / 2, hw > W0 * 0.8 + 3 ? hw : 0) + 4);
  }
  // far off behind the garden, faint in the haze: soft mountains, green hills one behind another, a river winding
  // down towards the garden with reeds along it, rows of round trees and grassy clumps: a wide world beyond (dim blue
  // at night)
  function treeFar(night) {
    const c = night
      ? { haze: '#36406c', mt: '#2a3366', cap: '#3d4878', h1: '#2c3664', h2: '#2f3d68', tr: '#243258', gr: '#2b3d62', riv: ['#38467a', '#3d5592'], glint: '#7f8fc4' }
      : { haze: '#eef8f2', mt: '#cddcf0', cap: '#f1f6fd', h1: '#d9efdc', h2: '#bfe2c4', tr: '#8cc497', gr: '#9acfa4', riv: ['#d4eef8', '#94d0ee'], glint: '#ffffff' };
    // (the further back, the paler: each thing fades into the haze by how far off it stands)
    const far = (col, y) => mix(c.haze, col, 0.25 + 0.75 * Math.max(0, Math.min(1, (y - 546) / 58)));
    const trees = (list, y0, k) => list.map((x, i) => { const r = (4 + ((i * 7) % 4)) * k, y = y0 + ((i * 5) % 4) * k; const tc = far(c.tr, y); return F('M' + n(x - 0.8 * k) + ' ' + n(y) + 'L' + n(x + 0.8 * k) + ' ' + n(y) + 'L' + n(x + 0.8 * k) + ' ' + n(y - r) + 'L' + n(x - 0.8 * k) + ' ' + n(y - r) + 'Z', tc) + CF(n(x), n(y - r - r * 0.7), n(r), tc); }).join('');
    const grass = (list, k) => list.map(([x, y], i) => F('M' + n(x - 4 * k) + ' ' + y + 'Q' + n(x - 4 * k) + ' ' + n(y - 5 * k) + ' ' + n(x - 6 * k) + ' ' + n(y - 9 * k) + 'Q' + n(x - 1 * k) + ' ' + n(y - 5 * k) + ' ' + n(x) + ' ' + n(y - (10 + (i % 3) * 2) * k) + 'Q' + n(x + 1 * k) + ' ' + n(y - 5 * k) + ' ' + n(x + 6 * k) + ' ' + n(y - 8 * k) + 'Q' + n(x + 4 * k) + ' ' + n(y - 4 * k) + ' ' + n(x + 4 * k) + ' ' + y + 'Z', far(c.gr, y))).join('');
    // (the river: a smooth winding ribbon, thin far off and wider as it comes nearer, its width varying a little;
    // a soft lighter current down its middle catches the sky)
    const smoothThrough = (pts) => pts.slice(1).map((p, i) => {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p3 = pts[Math.min(pts.length - 1, i + 2)];
      return 'C' + n(p1[0] + (p[0] - p0[0]) / 6) + ' ' + n(p1[1] + (p[1] - p0[1]) / 6) + ' ' + n(p[0] - (p3[0] - p1[0]) / 6) + ' ' + n(p[1] - (p3[1] - p1[1]) / 6) + ' ' + n(p[0]) + ' ' + n(p[1]);
    }).join('');
    const ribbon = (pts, k, off) => {
      const side = (sg) => pts.map((p, i) => {
        const q0 = pts[Math.max(0, i - 1)], q1 = pts[Math.min(pts.length - 1, i + 1)],
          dx = q1[0] - q0[0], dy = q1[1] - q0[1], L0 = Math.hypot(dx, dy) || 1;
        return [p[0] + (-dy / L0) * p[2] * (off + sg * k), p[1] + (dx / L0) * p[2] * (off + sg * k)];
      });
      const l = side(1), r = side(-1).reverse();
      return 'M' + n(l[0][0]) + ' ' + n(l[0][1]) + smoothThrough(l) + 'L' + n(r[0][0]) + ' ' + n(r[0][1]) + smoothThrough(r) + 'Z';
    };
    const rv = [[182, 549, 0.5], [164, 554, 1.2], [140, 560, 1.8], [126, 567, 2.6], [134, 574, 3], [158, 580, 3.8], [174, 587, 4.4], [164, 594, 5.6], [140, 600, 7.4], [116, 606, 9]];
    const river = ribbon(rv, 1, 0),
      current = ribbon(rv.slice(3), 0.22, 0.18),
      rg = uid('triv'),
      cg = uid('tcur');
    return '<g class="tfar"><defs><linearGradient id="' + rg + '" gradientUnits="userSpaceOnUse" x1="0" y1="549" x2="0" y2="606"><stop offset="0" stop-color="' + c.riv[0] + '"/><stop offset="1" stop-color="' + c.riv[1] + '"/></linearGradient>' +
      // (the light on the water fades out far off)
      '<linearGradient id="' + cg + '" gradientUnits="userSpaceOnUse" x1="0" y1="566" x2="0" y2="606"><stop offset="0" stop-color="' + c.glint + '" stop-opacity="0"/><stop offset="1" stop-color="' + c.glint + '" stop-opacity="' + (night ? 0.3 : 0.55) + '"/></linearGradient></defs>' +
      // mountains, far and pale, with a little snow
      F('M-160 566L-40 520Q-30 512 -18 520L60 548L120 506Q132 496 144 506L250 566Z', c.mt, 0.9) + F('M238 566L330 524Q342 515 354 524L470 566Z', c.mt, 0.75) +
      F('M110 513L120 506Q132 496 144 506L154 513Q146 510 140 515Q132 509 124 515Q118 510 110 513Z M-28 525L-40 520Q-30 512 -18 520L-10 525Q-16 522 -20 526Q-24 522 -28 525Z', c.cap, 0.9) +
      F('M-3000 606L-3000 552Q-1900 530 -800 556Q-620 530 -440 552Q-260 522 -80 548Q40 528 150 550Q270 520 390 546Q540 518 700 548Q920 530 1200 556Q2300 534 3400 552L3400 606Z', c.h1, 0.9) +
      trees([-60, -44, 8, 26, 64, 214, 238, 300, 318, 336, 420, 438, 470, 560], 552, 0.8) +
      F('M-3000 606L-3000 584Q-1900 570 -800 584Q-560 568 -360 582Q-180 566 -10 580Q110 570 220 584Q370 568 500 582Q760 568 1200 586Q2300 572 3400 584L3400 606Z', c.h2, 0.9) +
      F(river, 'url(#' + rg + ')') + F(current, 'url(#' + cg + ')') +
      grass([[112, 600], [96, 604], [186, 591], [196, 596], [160, 582], [118, 570], [138, 560]], 0.7) +
      grass([[-40, 590], [20, 592], [60, 588], [250, 592], [290, 590], [330, 594], [380, 590], [440, 592]], 0.9) +
      trees([-120, -96, -30, 40, 58, 92, 232, 262, 372, 398, 452, 500], 590, 1) + '</g>';
  }
  // the garden's three bushes (each its own shape), growing with the tree: the big flowering one, a tall leafy one
  // with a smaller clump at its side, and a little one in flower. x, w, top: where a buddy can hide in it or peek round
  // the garden by night: its greens and browns a little darker and bluer (the ground, the bushes, the mound, the
  // grass tufts; v2.9.5), like the far hills in the dark
  const nightTint = (svg, night) => (night ? svg.replace(/#[0-9a-fA-F]{6}\b/g, (c) => mix(c, '#1b2350', 0.36)) : svg);
  function treeBushes(size) {
    const grow = (s0) => (size < s0 ? 0 : 0.3 + 0.7 * Math.min(1, (size - s0) / 0.7)), // (none at first; each comes up in its turn)
      bud = (x, y, r, c) => CF(n(x), n(y), r, c) + CF(n(x), n(y), r * 0.4, '#ffd23f');
    let k = grow(0.06);
    const big = (() => {
      const w = 84 * k, h = 42 * k;
      return { x: 56, w, top: n(606 - h), hide: k > 0.7, d: S(cloudD(56, 606, w, h, 6), '#4fae3e', 'M' + n(56 + w * 0.29) + ' ' + n(606 - h * 0.8) + 'Q' + n(56 + w * 0.52) + ' ' + n(606 - h * 0.6) + ' ' + n(56 + w * 0.48) + ' 604L' + n(56 + w * 0.33) + ' 604Q' + n(56 + w * 0.4) + ' ' + n(606 - h * 0.48) + ' ' + n(56 + w * 0.29) + ' ' + n(606 - h * 0.8) + 'Z') +
        [[-0.26, 0.52], [0.02, 0.76], [0.26, 0.43], [-0.12, 0.24]].map((q) => bud(56 + q[0] * w, 606 - q[1] * h, 3.4 * Math.sqrt(k), '#ff8fcf')).join('') };
    })();
    k = grow(0.2);
    const tall = (() => {
      const w = 54 * k, h = 46 * k, sw = 34 * k, sh = 24 * k;
      return { x: 358, w: w + sw * 0.5, top: n(608 - h), hide: k > 0.7, d: S(cloudD(358, 608, w, h, 7), '#3f9a35', 'M' + n(358 + w * 0.2) + ' ' + n(608 - h * 0.85) + 'Q' + n(358 + w * 0.48) + ' ' + n(608 - h * 0.5) + ' ' + n(358 + w * 0.42) + ' 606L' + n(358 + w * 0.26) + ' 606Q' + n(358 + w * 0.34) + ' ' + n(608 - h * 0.5) + ' ' + n(358 + w * 0.2) + ' ' + n(608 - h * 0.85) + 'Z') +
        S(cloudD(n(358 - w * 0.45), 610, sw, sh, 4), '#4fae3e') + [[0.1, 0.62], [-0.18, 0.4], [0.24, 0.28]].map((q) => CF(n(358 + q[0] * w), n(608 - q[1] * h), 2.4 * Math.sqrt(k), '#e8434f')).join('') };
    })();
    k = grow(0.12);
    const small = (() => {
      const w = 40 * k, h = 18 * k;
      return { x: 290, w, top: n(608 - h), hide: false, d: S(cloudD(290, 608, w, h, 4), '#6cc84f') + [[-0.25, 0.45], [0.1, 0.68], [0.3, 0.33]].map((q) => bud(290 + q[0] * w, 608 - q[1] * h, 2.6 * Math.sqrt(k), '#ffffff')).join('') };
    })();
    return [big, tall, small].map((b) => (b.w ? b : { x: b.x, w: 0, top: 606, hide: false, d: '' }));
  }
  function tree(o) {
    let seed = o.seed >>> 0 || 7;
    const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
    const size = Math.max(0, Math.min(1, o.size || 0)),
      t = Math.pow(size, 0.7),
      seen = o.seen || {},
      GY = 600,
      cx = 200;
    const clamp = (x) => Math.max(0, Math.min(1, x)),
      ease = (x) => 1 - Math.pow(1 - clamp(x), 2),
      smooth = (x) => clamp(x) * clamp(x) * (3 - 2 * clamp(x));
    const isNew = (j, was) => (j >= (was == null ? 9999 : was) ? ' class="tnew"' : '');
    // the structure: a leader carrying on at the tip of each branch, side branches along it (some skipped, each its
    // own length, angle and bend), and whether it grows in front of the crown or behind it
    const nodes = [];
    const make = (parent, at, ang, lenF, wF, depth, birth, back) => {
      // (the trunk nearly straight, a leader a little bent, the side branches each their own bend, some a lot)
      // (a side branch never points straight up: it leans out, away from the middle)
      if (depth >= 1 && at < 1 && Math.abs(ang + Math.PI / 2) < 0.38) ang = -Math.PI / 2 + (ang + Math.PI / 2 >= 0 ? 0.38 : -0.38) + (rnd() - 0.5) * 0.1;
      const nd = { parent, at, ang, lenF, wF, depth, birth, back, bend: (rnd() - 0.5) * (depth === 0 ? 0.06 : at === 1 ? 0.16 : 0.25 + rnd() * 0.6) };
      nodes.push(nd);
      if (depth >= 4) return;
      make(nd, 1, ang + (rnd() - 0.5) * 0.22, lenF * (0.62 + rnd() * 0.16), wF * 0.68, depth + 1, birth + 0.1 + rnd() * 0.05, back);
      const sides = depth === 0 ? 4 : 2;
      for (let i = 0; i < sides; i++) {
        if (depth >= 2 && rnd() < 0.25) continue;
        const side = (i + depth) % 2 ? 1 : -1,
          a2 = 0.38 + (0.5 * (i + 1)) / (sides + 1) + (rnd() - 0.5) * 0.1;
        make(nd, a2, ang + side * (0.55 + rnd() * 0.5), lenF * (0.42 + rnd() * 0.3), wF * 0.5, depth + 1, birth + 0.06 + a2 * 0.14 + depth * 0.03 + rnd() * 0.05, back || (depth >= 1 && rnd() < 0.35));
      }
    };
    make(null, 0, -Math.PI / 2 + (rnd() - 0.5) * 0.03, 236, 48, 0, 0, false); // (fully grown its top is level with the sun and moon)
    // the crown's rough outline at this growth: a branch reaching past it stops short, each at its own point inside,
    // so the crown is round and uneven, never cut straight
    const Ht = 40 + 625 * t,
      ex = { cx: cx, cy: GY - Ht * 0.6, rx: Math.min(186, 30 + 170 * t), ry: Ht * 0.44 };
    const inside = (x, y, lim) => Math.pow((x - ex.cx) / ex.rx, 2) + Math.pow((y - ex.cy) / ex.ry, 2) <= lim;
    // a point along a branch: a gentle curve from its foot to its tip
    const along = (q, f) => {
      const u = 1 - f;
      return [u * u * q[0] + 2 * u * f * q[6] + f * f * q[2], u * u * q[1] + 2 * u * f * q[7] + f * f * q[3]];
    };
    nodes.forEach((nd) => {
      // (each part grows on right up to a full tree; a sapling's side shoots come early, so its leaves spread out)
      const bb = nd.at < 1 && nd.depth ? nd.birth * (nd.depth === 1 ? 0.5 : nd.depth === 2 ? 0.75 : 1) : nd.birth,
        p = (t - bb) / Math.max(0.35, 1 - bb);
      if ((nd.depth && p <= 0) || (nd.parent && !nd.parent.seg)) return (nd.seg = null); // (the stem is always there)
      // (a seedling is only leaves from the ground: its stem shows from about 1.5% and rises from there)
      let len = nd.depth ? 6 + (nd.lenF - 6) * ease(p * 1.25) : nd.lenF * Math.pow(clamp((t - 0.053) / 0.947), 0.72); // (a sapling tall and slim, its shoots out early)
      let w1 = Math.max(nd.depth ? 1.4 : 2.6, nd.wF * (0.04 + 0.96 * Math.pow(clamp((t - bb) / 0.95), 1.9))); // (slim for long, thickening as it matures)
      // (a branch starts a little inside its parent, so they join without a seam)
      const [px, py] = nd.parent ? along(nd.parent.seg, nd.at) : [cx, GY - 2 - Math.max(0, (36 - 64 * t) * 0.4 - 4)], // (on the mound's top while there is one)
        x1 = nd.parent && nd.at < 1 ? px - Math.cos(nd.ang) * w1 * 0.45 : px,
        y1 = nd.parent && nd.at < 1 ? py - Math.sin(nd.ang) * w1 * 0.45 : py;
      // (never wider at its foot than its parent where it grows from: no step)
      if (nd.parent) w1 = Math.min(w1, nd.parent.seg[4] + (nd.parent.seg[5] - nd.parent.seg[4]) * nd.at);
      const lim = 0.72 + rnd() * 0.28;
      let x2 = x1 + len * Math.cos(nd.ang),
        y2 = y1 + len * Math.sin(nd.ang);
      for (let k = 0; k < 12 && nd.depth && t > 0.2 && !inside(x2, y2, lim); k++) {
        len *= 0.86;
        x2 = x1 + len * Math.cos(nd.ang);
        y2 = y1 + len * Math.sin(nd.ang);
      }
      const nx = -(y2 - y1) / (len || 1),
        ny = (x2 - x1) / (len || 1),
        b = nd.bend * len;
      nd.seg = [x1, y1, x2, y2, w1, Math.max(1, w1 * 0.6), (x1 + x2) / 2 + nx * b, (y1 + y2) / 2 + ny * b];
      nd.len = len;
      nd.dir = nd.ang;
    });
    const live = nodes.filter((nd) => nd.seg);
    // the ground and two bushes (still), then the plant (swaying a little in the wind), from a soil mound
    const ground = OUT(F('M-3000 606Q-1900 594 -800 606Q-300 590 -40 604Q100 586 200 600Q300 586 440 604Q700 590 1200 606Q2300 594 3400 606L3400 1100L-3000 1100Z', '#7acb6a') + F('M-3000 642Q-1900 630 -800 642Q-300 628 -40 640Q120 624 230 640Q330 628 440 642Q700 630 1200 644Q2300 632 3400 644L3400 1100L-3000 1100Z', '#69bb59') +
      treeBushes(size).map((b) => b.d).join(''), 2),
      groundN = nightTint(ground, o.night);
    // a flower in the grass for every sūrah memorized (its own colour; tap: its name), from the very first
    // (three loose rows, wide enough apart that each is easy to tap on its own)
    const meadow = (o.flowers || [])
      .map((q, j) => {
        const row = j % 3,
          k = Math.floor(j / 3),
          x = n(34 + k * 26.5 + row * 8.8),
          y = n(646 + row * 15);
        return '<g class="tmflower" data-act="tflower" data-n="' + q.n + '"' + isNew(j, seen.flowers) + '><rect x="' + n(x - 12) + '" y="' + n(y - 8) + '" width="24" height="16" fill="transparent" stroke="none"/>' +
          // (a soft shadow where it is planted)
          EF(x, n(y + 8.8), 6.4, 2, '#2f6b2a', 0.38) +
          L('M' + x + ' ' + y + 'L' + x + ' ' + (y + 8), '#3f9a35', 1.6) +
          [0, 72, 144, 216, 288].map((a) => { const r = (a * Math.PI) / 180; return CF(n(x + 3.8 * Math.cos(r)), n(y + 3.8 * Math.sin(r)), 3.2, q.c); }).join('') + CF(x, y, 2.3, '#ffd23f') + '</g>';
      })
      .join('');
    let g = '';
    // the wood: each branch a curved tapering shape, shaded on the side away from the light (the right), each drawn
    // with its shade before the branches growing from it; the ones behind the crown darker
    const shape = (q) => {
      const dx = q[2] - q[0],
        dy = q[3] - q[1],
        L0 = Math.hypot(dx, dy) || 1,
        nx = -dy / L0,
        ny = dx / L0,
        a = q[4] / 2,
        b = q[5] / 2;
      return 'M' + n(q[0] + nx * a) + ' ' + n(q[1] + ny * a) + 'Q' + n(q[6] + nx * (a + b) / 2) + ' ' + n(q[7] + ny * (a + b) / 2) + ' ' + n(q[2] + nx * b) + ' ' + n(q[3] + ny * b) + 'A' + n(b) + ' ' + n(b) + ' 0 0 1 ' + n(q[2] - nx * b) + ' ' + n(q[3] - ny * b) +
        'Q' + n(q[6] - nx * (a + b) / 2) + ' ' + n(q[7] - ny * (a + b) / 2) + ' ' + n(q[0] - nx * a) + ' ' + n(q[1] - ny * a) + 'Z'; // (its foot is flat: hidden inside its parent, or in the ground)
    };
    const shade = (q) => {
      const dx = q[2] - q[0],
        dy = q[3] - q[1],
        L0 = Math.hypot(dx, dy) || 1,
        sg = -dy / L0 >= 0 ? 1 : -1,
        nx = (sg * -dy) / L0,
        ny = (sg * dx) / L0,
        a = q[4] / 2,
        b = q[5] / 2;
      return 'M' + n(q[0] + nx * a * 0.12) + ' ' + n(q[1] + ny * a * 0.12) + 'Q' + n(q[6] + nx * (a + b) * 0.06) + ' ' + n(q[7] + ny * (a + b) * 0.06) + ' ' + n(q[2] + nx * b * 0.12) + ' ' + n(q[3] + ny * b * 0.12) +
        'L' + n(q[2] + nx * b * 0.92) + ' ' + n(q[3] + ny * b * 0.92) + 'Q' + n(q[6] + nx * (a + b) * 0.46) + ' ' + n(q[7] + ny * (a + b) * 0.46) + ' ' + n(q[0] + nx * a * 0.92) + ' ' + n(q[1] + ny * a * 0.92) + 'Z';
    };
    // the wood, limb by limb: a branch and the stem carrying on from its tip are one smooth tapering shape (no seam
    // where one part meets the next), side branches start inside their parent; outlines, then wood, then the shading
    // on the side away from the light
    const limbsOf = (list) =>
      list
        .filter((nd) => nd.seg && !(nd.at === 1 && nd.parent && list.includes(nd.parent)))
        .map((nd) => {
          const chain = [nd];
          for (let c = nd, nx; (nx = list.find((k) => k.parent === c && k.at === 1 && k.seg)); c = nx) chain.push(nx);
          return chain;
        });
    const limbPaths = (chain) => {
      const pts = [];
      let wPrev = chain[0].seg[4];
      chain.forEach((nd, i) => {
        const q = nd.seg,
          wa = i ? Math.min(wPrev, q[4]) : q[4],
          wb = Math.min(wa, q[5]);
        for (let k = i ? 1 : 0; k <= 6; k++) {
          const f = k / 6,
            [x, y] = along(q, f),
            [x2, y2] = along(q, Math.min(1, f + 0.02)),
            [x0, y0] = along(q, Math.max(0, f - 0.02)),
            dl = Math.hypot(x2 - x0, y2 - y0) || 1;
          pts.push({ x, y, nx: -(y2 - y0) / dl, ny: (x2 - x0) / dl, w: wa + (wb - wa) * f });
        }
        wPrev = wb;
      });
      const sg = pts[0].nx >= 0 ? 1 : -1, // (the side facing right)
        Lp = pts.map((p) => [p.x + p.nx * p.w / 2, p.y + p.ny * p.w / 2]),
        Rp = pts.map((p) => [p.x - p.nx * p.w / 2, p.y - p.ny * p.w / 2]),
        tip = pts[pts.length - 1].w / 2;
      const body = 'M' + Lp.map((p) => n(p[0]) + ' ' + n(p[1])).join('L') + 'A' + n(tip) + ' ' + n(tip) + ' 0 0 1 ' + Rp.slice().reverse().map((p) => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z';
      const sh = pts.map((p) => [p.x + sg * p.nx * p.w * 0.06, p.y + sg * p.ny * p.w * 0.06]),
        se = pts.map((p) => [p.x + sg * p.nx * p.w * 0.46, p.y + sg * p.ny * p.w * 0.46]);
      const shade = 'M' + sh.map((p) => n(p[0]) + ' ' + n(p[1])).join('L') + 'L' + se.slice().reverse().map((p) => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z';
      return { body, shade, w: chain[0].seg[4], a: pts[0], b: pts[pts.length - 1] };
    };
    // the wood's colour: young and thin it is green, turning brown as it thickens and the tree ages, smoothly with
    // every bit of growth; a limb shades from its foot's colour to its tip's, and a twig is the colour of the wood
    // it grows from
    const mixC = (c1, c2, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c1.substr(i, 2), 16) * (1 - k) + parseInt(c2.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
    const g0 = 0.3 + 3.4 * (1 - t),
      ripe = (w) => Math.max(smooth((w - g0) / 3), smooth((t - 0.5) / 0.45)), // (all of it brown by the time the tree is grown)
      WOOD = { f: ['#79b443', '#9a6a40', '#5f9a35', '#7a5232'], b: ['#5f9a35', '#7a5536', '#4c8229', '#5f412a'] },
      woodC = (w, back, sh) => { const c = WOOD[back ? 'b' : 'f']; return mixC(c[sh ? 2 : 0], c[sh ? 3 : 1], ripe(w)); };
    const wood = (list, back) => {
      const ls = limbsOf(list.filter((nd) => nd.len >= 1.5)).map(limbPaths); // (no stem yet on a seedling)
      let defs = '';
      const fill = (l, sh) => {
        const ca = woodC(l.a.w, back, sh),
          cb = woodC(l.b.w, back, sh);
        if (ca === cb) return ca;
        const id = uid('tw');
        defs += '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + n(l.a.x) + '" y1="' + n(l.a.y) + '" x2="' + n(l.b.x) + '" y2="' + n(l.b.y) + '"><stop offset="0" stop-color="' + ca + '"/><stop offset="1" stop-color="' + cb + '"/></linearGradient>';
        return 'url(#' + id + ')';
      };
      // (the outer branches first, each with its shading, so the limb they grow from covers their foot: they come
      // out from under its edge, with no end showing on it)
      const body = ls.slice().reverse().map((l) => F(l.body, fill(l, false)) + (l.w >= 4 ? F(l.shade, fill(l, true)) : '')).join('');
      return '<defs>' + defs + '</defs>' + ls.map((l) => P(l.body, INK, ' stroke="' + INK + '" stroke-width="3.4"')).join('') + body;
    };
    const W0 = live[0].seg[4],
      // (the roots meet the trunk exactly at its edges, a little up from the ground: no step, no extra line there)
      rq = live[0].seg,
      rf = Math.min(0.5, (W0 * 1.1) / (live[0].len || 1)),
      [rx, ry] = along(rq, rf),
      rw = (rq[4] + (rq[5] - rq[4]) * rf) / 2,
      rl = rx - rw,
      rr2 = rx + rw,
      rootL = 'M' + n(cx - W0 * 1.3) + ' 602Q' + n(rl) + ' 598 ' + n(rl) + ' ' + n(ry),
      rootR = 'M' + n(rr2) + ' ' + n(ry) + 'Q' + n(rr2) + ' 598 ' + n(cx + W0 * 1.3) + ' 602',
      roots = W0 > 10 ? rootL + 'L' + n(rl) + ' ' + n(ry - 1.5) + 'L' + n(rr2) + ' ' + n(ry - 1.5) + 'L' + n(rr2) + ' ' + n(ry) + 'Q' + n(rr2) + ' 598 ' + n(cx + W0 * 1.3) + ' 602Z' : '';
    const backW = live.filter((nd) => nd.back),
      frontW = live.filter((nd) => !nd.back);
    // the crown's growth (cr): where leaves can grow widens around the branches as the tree matures
    const cr = smooth((t - 0.3) / 0.6);
    const ends = live.filter((nd) => nd.depth >= 2);
    // a leaf's outline at its place (no transform: v2.10.0 draws them with fewer elements, the same picture)
    const leafD = (x, y, a, len) => {
      const ca = Math.cos(a),
        sa = Math.sin(a),
        Pt = (u, v) => n(x + u * ca - v * sa) + ' ' + n(y + u * sa + v * ca);
      return 'M' + Pt(0, 0) + 'Q' + Pt(len * 0.45, -len * 0.36) + ' ' + Pt(len, 0) + 'Q' + Pt(len * 0.45, len * 0.36) + ' ' + Pt(0, 0) + 'Z';
    };
    // a fresh leaf: one shape with its fill and outline, and its vein
    const leafAt = (x, y, a, len, c) =>
      '<path d="' + leafD(x, y, a, len) + '" fill="' + c + '" stroke-width="1.4"/>' + L('M' + n(x + Math.cos(a) * len * 0.12) + ' ' + n(y + Math.sin(a) * len * 0.12) + 'L' + n(x + Math.cos(a) * len * 0.72) + ' ' + n(y + Math.sin(a) * len * 0.72), '#3f9a35', 1);
    // every leaf hangs on wood: twigs grow off the young branches (not the bare old wood), alternating sides, leaning
    // up and out, longer as the crown fills; each leaf grows from a point on a twig or a branch, pointing away from it.
    // The darker leaves behind hang on their own twigs (the other side, reaching a little further)
    // (as it grows the older wood drops its leaves bit by bit, from the inside out: first the stem, then the big
    // limbs, then their branches; never all at once)
    const bare = (nd) => (nd.depth > 2 ? 0 : smooth((t - [0.16, 0.38, 0.62][nd.depth]) / 0.3));
    const sprout = (flip, far) => {
      const twigs = [],
        buds = [];
      live.forEach((nd) => {
        if (!nd.seg) return;
        const q = nd.seg,
          gone = bare(nd),
          reach = (9 + 5 * (1 - cr) + (17 + 7 * (4 - nd.depth)) * cr) * far, // (a sapling's leaves spread out on longer shoots)
          steps = Math.max(1, Math.round(nd.len / 8));
        for (let k = 1; k <= steps; k++) {
          const f = k / steps;
          if (f <= gone) continue;
          const [x, y] = along(q, f),
            [x2, y2] = along(q, Math.min(1, f + 0.03)),
            [x0, y0] = along(q, Math.max(0, f - 0.03)),
            da = nd.len < 2 ? nd.ang : Math.atan2(y2 - y0, x2 - x0), // (a seedling's shoots rise straight from the ground)
            side = (k + flip) % 2 ? 1 : -1;
          if (k % 2) buds.push([x, y, da + side * (0.4 + rnd() * 0.4), -1]); // (now and then a leaf right on the branch)
          // (a twig with leaves along it and one at its tip; the branch's end gets a little fan of them)
          const fan = k === steps ? [-1, 0, 1] : k % 3 && !flip ? [side] : [side, -side];
          fan.forEach((sd) => {
            const ta = da + (sd ? sd * (0.4 + rnd() * 0.45) : (rnd() - 0.5) * 0.4),
              tl = reach * (0.55 + rnd() * 0.45),
              ti = twigs.length;
            twigs.push([x, y, ta, tl]);
            for (let d = 6, j = 0; d < tl - 3; d += 6 + rnd() * 3, j++) buds.push([x + Math.cos(ta) * d, y + Math.sin(ta) * d, ta + (j % 2 ? 1 : -1) * (0.35 + rnd() * 0.4), ti, d]);
            buds.push([x + Math.cos(ta) * tl, y + Math.sin(ta) * tl, ta + (rnd() - 0.5) * 0.5, ti, tl]);
          });
        }
      });
      return { twigs, buds };
    };
    // pick the leaves mostly evenly over the crown (as a tree has them: no bunch and no bare patch, but not a grid)
    const Lf = 36 * (size < 0.1 ? 0.27 + 0.2675 * (size / 0.1) : size < 0.4 ? 0.45 + 0.35 * (size / 0.4) : 0.8 + 0.2 * clamp((size - 0.4) / 0.2)), // (tiny leaves on a seedling, small on a sapling, 4/5 grown at 40%, full grown from 60%)
      CELL = 6;
    // (no leaf down by the ground on a tree; a seedling's own leaves are right at it)
    const leafFloor = GY - 24 + (live[0].seg[1] - 2 - (GY - 24)) * (1 - smooth((t - 0.1) / 0.2));
    const spread = (set, want, k, avoid = [], fill = 1e9) => {
      const list = set.buds.map((b) => {
          const len = Lf * (0.8 + 0.4 * (rnd() + rnd()) / 2), // (sizes vary a little)
            // (each leaf leans a little towards the light, a young plant's more: none sticks straight out sideways)
            up = Math.atan2(Math.sin(-Math.PI / 2 - b[2]), Math.cos(-Math.PI / 2 - b[2])),
            a = b[2] + up * (0.1 + 0.2 * (1 - cr));
          return { b, a, len, cx: b[0] + Math.cos(a) * len * 0.5, cy: b[1] + Math.sin(a) * len * 0.5 };
        }).filter((c) => c.cy < leafFloor),
        A = new Set(list.map((c) => Math.floor(c.cx / CELL) + ',' + Math.floor(c.cy / CELL))).size * CELL * CELL,
        cnt = Math.min(want, list.length, Math.max(size < 0.03 ? 2 + Math.round(size * 300) : 0, Math.round((A * fill) / (Lf * Lf)))), // (a seedling: a pair of leaves, a few more as it grows)
        out = [],
        used = new Set(),
        hash = new Map();
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      // (as far apart as they can be: if they don't all fit, again a little closer, until every one has a place)
      let dmin = Math.sqrt(A / Math.max(1, cnt)) * k;
      for (let pass = 0; pass < 7 && out.length < cnt; pass++, dmin *= 0.8) {
        const H = Math.max(1, dmin);
        hash.clear();
        avoid.concat(out).forEach((c) => {
          const key = Math.floor(c.cx / H) + ',' + Math.floor(c.cy / H);
          hash.set(key, [...(hash.get(key) || []), c]);
        });
        list.forEach((c, ci) => {
          if (out.length >= cnt || used.has(ci)) return;
          const hx = Math.floor(c.cx / H),
            hy = Math.floor(c.cy / H),
            dd = H * (0.75 + rnd() * 0.25); // (mostly even: some sit a little closer)
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const q of hash.get(hx + dx + ',' + (hy + dy)) || []) if (Math.hypot(q.cx - c.cx, q.cy - c.cy) < dd) return;
          used.add(ci);
          out.push(c);
          const key = hx + ',' + hy;
          hash.set(key, [...(hash.get(key) || []), c]);
        });
      }
      return out;
    };
    // a twig is drawn out to the farthest leaf it carries (and none where no leaf grows)
    const twigLines = (set, list, c) => {
      const far = new Map();
      list.forEach((l) => l.b[3] >= 0 && far.set(l.b[3], Math.max(far.get(l.b[3]) || 0, l.b[4])));
      // (all of them as one shape: v2.10.0)
      const d = [...far].map(([ti, dd]) => {
        const w = set.twigs[ti];
        return 'M' + n(w[0]) + ' ' + n(w[1]) + 'L' + n(w[0] + Math.cos(w[2]) * dd) + ' ' + n(w[1] + Math.sin(w[2]) * dd);
      }).join('');
      return d ? L(d, c, 2) : '';
    };
    const nLeaves = o.leaves > 0 ? Math.max(2, Math.min(564, Math.round(o.leaves))) : 0; // a leaf for every āyah learned (none yet: just the seed in its mound)
    // the area kept for blossoms and fruit (the leafy patches at the branch ends)
    const area = cr > 0.02 ? ends.map((nd) => [nd.seg[2], nd.seg[3], 9 + (14 + 6 * (4 - nd.depth)) * cr, nd.back]) : [];
    // 1. the wood behind (darker), 2. the darker leaves behind, 3. the trunk and the wood in front, 4. the fresh
    // light leaves in front, a leaf for every āyah, spread evenly
    g += wood(backW, true);
    const DARK = ['#2f7a2a', '#3a8a32', '#33802e'],
      LIGHT = ['#5fbf4a', '#6cc84f', '#7ad366', '#55b543'];
    // (the light ones first; the darker ones behind fill the gaps between them, coming in slowly as the crown thickens)
    const frontSet = sprout(0, 1),
      // (no more than the crown has room for, the rest shading into the dark crown behind; a little airy as it
      // spreads out (55% on), filling out thick again near the end)
      fill = (size < 0.15 ? 3.5 + 23 * size : 7) - 1.5 * smooth((size - 0.45) / 0.25) + 3.5 * smooth((size - 0.75) / 0.25), // (a seedling: just a few)
      light = spread(frontSet, Math.round(nLeaves * (1 - 0.25 * smooth((size - 0.3) / 0.7))), 0.8, [], fill),
      backSet = sprout(1, 1.3),
      dark = size > 0.1 ? spread(backSet, Math.max(size < 0.45 ? nLeaves - light.length : 0, Math.round(nLeaves * 0.85 * smooth((size - 0.15) / 0.85))), 0.6, light, fill * 0.75) : [];
    g += '<g class="tleaves">' + twigLines(backSet, dark, woodC(2, true)) + DARK.map((c, k) => { const d = dark.filter((_, i) => i % 3 === k).map((p, i) => leafD(p.b[0], p.b[1], p.a, p.len * (k ? 1 : 0.8))).join(''); return d ? F(d, c) : ''; }).join(''); // (the darker ones, no outline: one shape a shade)
    g += wood(frontW, false) +
      // the roots flaring at the foot, over the trunk, blending into its edges (outlined only on their curves)
      (roots ? L(rootL + rootR, INK, 3.4, ' stroke-linecap="butt"') + F(roots, '#9a6a40') + F('M' + n(rx + rw * 0.12) + ' ' + n(ry - 1.5) + 'L' + n(rx + rw * 0.92) + ' ' + n(ry - 1.5) + 'L' + n(rx + rw * 0.92) + ' ' + n(ry) + 'Q' + n(rx + rw * 0.92) + ' 598 ' + n(cx + W0 * 1.3) + ' 602L' + n(cx + W0 * 0.3) + ' 602Z', '#7a5232') : ''); // (outlined like the trunk: half the line under the wood, so the two meet as one)
    let li = 0;
    // (new leaves since the last visit pop in; a big jump, the newest 40 only, v2.10.0)
    const popFrom = seen.lobes == null ? null : Math.max(seen.lobes, light.length - 40);
    g += twigLines(frontSet, light, woodC(2, false)) + light.map((p) => { const nw = isNew(li++, popFrom), leaf = leafAt(p.b[0], p.b[1], p.a, p.len, LIGHT[li % 4]); return nw ? '<g' + nw + '>' + leaf + '</g>' : leaf; }).join('') + '</g>';
    // blossoms, then fruit, spread evenly over the crown (never in a bunch)
    const spots = [],
      want = (o.blossoms || []).length + (o.fruits || []).length;
    if (want && area.length) {
      const tot = area.reduce((s2, b) => s2 + b[2] * b[2], 0),
        dmin = Math.max(17, Math.sqrt((Math.PI * tot * 0.5) / want) * 0.8);
      for (let k = 0; k < 2500 && spots.length < want; k++) {
        const b = area[Math.floor(rnd() * area.length)],
          a = rnd() * Math.PI * 2,
          r = Math.sqrt(rnd()) * b[2] * 0.75,
          x = b[0] + Math.cos(a) * r,
          y = b[1] + Math.sin(a) * r;
        if (y < GY - 40 && spots.every((q) => Math.hypot(q[0] - x, q[1] - y) >= dmin)) spots.push([n(x), n(y)]);
      }
    }
    const bl = o.blossoms || [];
    bl.forEach((q, j) => {
      const p = spots[j];
      if (!p) return;
      g += '<g' + isNew(j, seen.blossoms) + '>' + [0, 72, 144, 216, 288].map((a) => { const r = (a * Math.PI) / 180; return CF(n(p[0] + 3.6 * Math.cos(r)), n(p[1] + 3.6 * Math.sin(r)), 3.2, q.c); }).join('') + CF(p[0], p[1], 2.4, '#ffd23f') + '</g>';
    });
    const fruits = [];
    (o.fruits || []).forEach((tp, j) => {
      const p = spots[bl.length + j];
      if (p) fruits.push({ x: p[0], y: p[1], t: tp, k: n(1.6 * (0.7 + 0.45 * smooth((size - 0.3) / 0.7)) * (0.88 + rnd() * 0.24) * (rnd() < 0.15 ? 1.2 : 1)) }); // (growing with the tree, each a little its own size, a few bigger; v2.17.10: all 1.6× bigger, easier to see and tap)
    });
    g += fruits
      .map((q, j) => '<g class="tfruit" data-act="tfruit" data-j="' + j + '" data-t="' + q.t + '" style="--dy:' + n(612 - q.y) + 'px"><circle cx="' + q.x + '" cy="' + q.y + '" r="' + n(Math.max(13, 11 * q.k * (FRUIT_K[q.t] || 1))) + '" fill="transparent" stroke="none"/>' + G(L('M' + q.x + ' ' + (q.y - 9) + 'L' + q.x + ' ' + (q.y - 4), '#6a4a2a', 1.4) + OUT(FRUIT[q.t](q.x, q.y), 1.4), ' transform="translate(' + q.x + ' ' + q.y + ') scale(' + n(q.k * (FRUIT_K[q.t] || 1)) + ') translate(' + -q.x + ' ' + -q.y + ')"') + '</g>')
      .join('');
    // (v2.12.0) the Hidden Garden's lanterns: one for each of its stops memorized (golden with every star; v2.12.1: only
    // the lit ones, none waiting dark). They hang from the lowest leafy branches, spread out; while the tree is too young
    // for that, they stand in the grass about its foot, glowing
    const LN = (o.lanterns || []).filter((v) => v > 0);
    let posts = '';
    if (LN.length) {
      const low = area.filter((b) => b[1] < GY - 80).map((b) => [n(b[0]), n(b[1] + b[2] * 0.45)]).sort((p2, q2) => q2[1] - p2[1]);
      const pick = [];
      for (const p2 of low) if (pick.length < LN.length && pick.every((q2) => Math.hypot(q2[0] - p2[0], q2[1] - p2[1]) > 44)) pick.push(p2);
      const lk = n(1 + 0.9 * Math.max(0, size - 0.35)); // (v2.12.2: they grow with the tree, so a big tree's aren't tiny)
      if (size >= 0.35 && pick.length >= LN.length) g += pick.sort((p2, q2) => p2[0] - q2[0]).map((p2, j) => G(L('M' + p2[0] + ' ' + (p2[1] - 18) + 'L' + p2[0] + ' ' + (p2[1] - 7), '#6a4a2a', 1.4) + treeLantern(p2[0], p2[1], LN[j]), ' transform="translate(' + p2[0] + ' ' + (p2[1] - 18) + ') scale(' + lk + ') translate(' + -p2[0] + ' ' + -(p2[1] - 18) + ')"')).join('');
      else {
        const Wf = live[0].seg[4];
        posts = [[-1, 2], [1, 6], [-1, 10], [1, -2], [-1, -4], [1, 12], [-1, 8]].slice(0, LN.length).map(([sd, dy], j) => {
          const x = n(cx + sd * (Math.max(Wf, 10) * 0.5 + 24 + Math.floor(j / 2) * 24)), y = 600 + dy;
          return EF(x, y + 9, 10, 2.6, INK, 0.15) + G(treeLantern(x, y - 3, LN[j]), ' transform="translate(' + x + ' ' + (y + 9) + ') scale(1.3) translate(' + -x + ' ' + -(y + 9) + ')"');
        }).join('');
      }
    }
    // where a leaf may fall from now and then: points in the crown (none on a young plant)
    const drop = area.slice(0, 40).map((b) => [n(b[0]), n(b[1])]);
    // the sapling's mound of earth (in front of its foot: the stem grows out of it), smaller as the trunk thickens,
    // until only the trunk is left
    const Wb = live[0].seg[4],
      hw = 36 - 64 * t,
      mound = hw > Wb * 0.8 + 3 ? S('M' + n(cx - hw) + ' 606Q' + n(cx - hw * 0.5) + ' ' + n(604 - hw * 0.4) + ' ' + cx + ' ' + n(604 - hw * 0.4) + 'Q' + n(cx + hw * 0.5) + ' ' + n(604 - hw * 0.4) + ' ' + n(cx + hw) + ' 606Z', '#9a6b44', null,
        'M' + n(cx - hw * 0.62) + ' ' + n(603 - hw * 0.1) + 'Q' + n(cx - hw * 0.45) + ' ' + n(603 - hw * 0.3) + ' ' + n(cx - hw * 0.2) + ' ' + n(603 - hw * 0.33) + 'Q' + n(cx - hw * 0.4) + ' ' + n(603 - hw * 0.22) + ' ' + n(cx - hw * 0.5) + ' ' + n(603 - hw * 0.05) + 'Z') : '';
    // little tufts of grass at the trunk's foot (in front of it, beside the mound) and about the garden, more as the
    // tree grows, each its own: two to four blades, their own heights, leans and greens
    const hsh = (i, j) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
    const tuft = (x, y, k, i) => {
      const nb = 2 + Math.floor(hsh(i, 1) * 3),
        span = (6 + nb * 3) * k;
      const col = ['#5fba52', '#6cc65a', '#57ad4a', '#7ad366'][Math.floor(hsh(i, 4) * 4)];
      let d = '';
      for (let j = 0; j < nb; j++) {
        const bx = x - span / 2 + (span * (j + 0.5)) / nb + (hsh(i, j + 9) - 0.5) * 3 * k,
          h = (8 + hsh(i, j + 2) * 11) * k,
          lean = ((j - (nb - 1) / 2) * 3 + (hsh(i, j + 5) - 0.5) * 6) * k,
          w = (4.4 + hsh(i, j + 7) * 2) * k;
        d += S('M' + n(bx - w / 2) + ' ' + y + 'Q' + n(bx - w / 2 + lean * 0.25) + ' ' + n(y - h * 0.6) + ' ' + n(bx + lean) + ' ' + n(y - h) + 'Q' + n(bx + w / 2 + lean * 0.3) + ' ' + n(y - h * 0.5) + ' ' + n(bx + w / 2) + ' ' + y + 'Z', j % 2 ? mix(col, '#3f9a35', 0.25) : col); // (each blade on its own, in front of the one before)
      }
      return d;
    };
    const tufts = [[-0.9, 0, 0.02], [0.75, 4, 0.02], [-0.25, 7, 0.25], [1.5, 1, 0.35], [-1.6, 5, 0.5], [0.3, 9, 0.65]]
      .filter((q) => size >= q[2])
      .map((q, i) => [n(cx + Math.sign(q[0]) * Math.max(Math.min(Math.abs(q[0]) * Math.max(8, Wb), Wb * 0.5 + 24), mound ? hw + 4 + i * 2 : 0)), 604 + q[1], 0.75 + 0.35 * t + hsh(i, 3) * 0.25, i])
      .concat([[118, 612, 0.15], [312, 608, 0.3], [150, 628, 0.45], [234, 632, 0.6], [392, 628, 0.75], [-14, 620, 0.85]].filter((q) => size >= q[2]).map((q, i) => [q[0], q[1], 0.8 + hsh(i + 20, 3) * 0.35, i + 20]))
      .filter((q) => treeBushes(size).every((b) => Math.abs(q[0] - b.x) > b.w / 2 + 8)) // (never out of a bush)
      .map((q) => ({ y: q[1], svg: nightTint(OUT(tuft(q[0], q[1], q[2], q[3]), 1.1), o.night) })); // (drawn among the buddies, nearer ones in front)
    // (v2.10.0) in three layers, so the swaying tree can move on its own: back (sky, far off, ground, flowers), the
    // tree, front (the mound; the screen adds the buddies and tufts there)
    const far = treeSky(o.night, o.seed) + treeFar(o.night),
      near = groundN + OUT(meadow, 1.4), // (v2.15.0: apart too, for the backyard: its fence between them)
      back = far + near,
      tree = OUT(g, 2),
      front = nightTint(OUT(mound, 2), o.night) + (posts ? OUT(posts, 1.6) : ''); // (the young tree's lanterns stand in the grass, in front)
    // (v2.15.0: for the backyard on the map: the far hills without the sky; the bushes and flowers without the ground)
    const hills = treeFar(o.night),
      bushes = nightTint(OUT(treeBushes(size).map((b) => b.d).join(''), 2), o.night),
      flowers = OUT(meadow, 1.4);
    return { back, far, near, hills, bushes, flowers, sky: treeSky(o.night, o.seed), tree, front, svg: back + '<g class="tgustw"><g class="tsway">' + tree + '</g></g>' + front, tufts, fruits, lobes: li, drop };
  }

  // a little lantern for My Tree (centred at x, y): 0 dark, 1 lit, 2 golden (v2.12.0)
  function treeLantern(x, y, v) {
    const frame = v === 2 ? GOLD : '#c9a25a',
      glass = v ? '#fff3b0' : '#5d6a8c';
    return (v ? G(EF(x, y, 22, 22, 'url(#lhq-g-aura)', v === 2 ? 0.95 : 0.8), cls('pr-glow')) : '') + S('M' + (x - 6) + ' ' + (y - 8) + 'Q' + x + ' ' + (y - 15) + ' ' + (x + 6) + ' ' + (y - 8) + 'Z', frame) +
      S(rr(x - 6, y - 8, 12, 15, 3.5), glass) + (v ? F('M' + x + ' ' + (y + 4) + 'Q' + (x - 3.6) + ' ' + y + ' ' + (x - 0.6) + ' ' + (y - 4) + 'Q' + x + ' ' + (y - 1) + ' ' + (x + 1.4) + ' ' + (y - 4) + 'Q' + (x + 3.6) + ' ' + y + ' ' + x + ' ' + (y + 4) + 'Z', '#ff9f1c') : '') +
      L('M' + (x - 2) + ' ' + (y - 7) + 'L' + (x - 2) + ' ' + (y + 6) + 'M' + (x + 2) + ' ' + (y - 7) + 'L' + (x + 2) + ' ' + (y + 6), frame, 1.2) + S(rr(x - 7, y + 6, 14, 3.6, 1.6), frame) +
      (v === 2 ? F(star4(x + 10, y - 10, 3.4), '#fff') : '');
  }

  // the Hidden Garden's gate (100×110; v2.12.1): an iron gate of upright bars between two stone pillars. By the summit
  // it is shut, snow drifted up its feet, a boulder and ice crystals creeping up it, and the garden's green glimpsed
  // through the bars; in the Garden (back) it stands open, roses climbing it and the snowy peak seen through it
  function gardenGate(back, open) {
    if (open == null) open = back; // (open: swung open, as one goes through it)
    const IRON = '#3a3550', ST = '#bfc6d4', STD = '#939bb0';
    const archY = (x) => { const t = (x - 26) / 48; return n((1 - t) * (1 - t) * 48 + 2 * (1 - t) * t * 24 + t * t * 48); };
    const pillar = (x) =>
      S(rr(x, 32, 16, 76, 2), ST, 'M' + (x + 11) + ' 32L' + (x + 16) + ' 32L' + (x + 16) + ' 108L' + (x + 11) + ' 108Z') +
      L('M' + x + ' 52L' + (x + 16) + ' 52M' + x + ' 74L' + (x + 16) + ' 74M' + x + ' 94L' + (x + 16) + ' 94M' + (x + 8) + ' 32L' + (x + 8) + ' 52M' + (x + 5) + ' 52L' + (x + 5) + ' 74M' + (x + 10) + ' 74L' + (x + 10) + ' 94', STD, 1.2) +
      S(rr(x - 3, 26, 22, 8, 2), ST, rr(x + 12, 26, 7, 8, 2)) + ball(x + 8, 20, 5.4, 5.4, ST, { shc: STD });
    // what is seen through the gate: the garden (green, a little tree, roses) or, from inside, the snowy peak
    const view = back && open
      ? F('M26 108L26 48Q50 24 74 48L74 108Z', '#d9ecfb') + F('M26 90L40 62L50 74L60 58L74 84L74 108L26 108Z', '#ffffff') + F('M40 62L50 74L45 74Z', '#c6dcf0') + F('M26 98Q50 90 74 98L74 108L26 108Z', '#eef6ff')
      : F('M26 108L26 48Q50 24 74 48L74 108Z', '#c8f0c0') + EF(50, 70, 22, 22, 'url(#lhq-g-glow)', 0.9) + F('M26 92Q50 82 74 92L74 108L26 108Z', '#6cc65a') + F(cloudD(42, 90, 18, 16, 3), '#4fb06a') + CF(36, 84, 2, '#ff5d7a') + CF(46, 80, 2, '#ffd23f') + CF(62, 86, 2, '#ff8fcf') + F(rr(57, 70, 2.4, 14, 1), '#8a5a35') + F(cloudD(58, 72, 14, 14, 3), '#5fbf6a');
    const bars = (x0, x1, open) => {
      let d = '', tips = '';
      const cnt = open ? 3 : 4;
      for (let q = 0; q <= cnt; q++) {
        const x = n(x0 + ((x1 - x0) * q) / cnt), top = open ? 50 : archY(x) + 2;
        d += 'M' + x + ' ' + top + 'L' + x + ' 106';
        tips += 'M' + n(x - 1.8) + ' ' + (top + 1) + 'L' + x + ' ' + (top - 4) + 'L' + n(x + 1.8) + ' ' + (top + 1) + 'Z';
      }
      return L(d, IRON, 2.2) + L('M' + x0 + ' 64L' + x1 + ' 64M' + x0 + ' 98L' + x1 + ' 98', IRON, 2.2) + P(tips, IRON, sw(1));
    };
    const gate = open
      ? bars(27, 35, true) + bars(65, 73, true) // (swung open against the pillars)
      : bars(27, 49, false) + bars(51, 73, false) + L('M50 ' + archY(50) + 'L50 106', IRON, 3) + C(43, 80, 3, 'none', ' stroke="' + IRON + '" stroke-width="1.6"') + C(57, 80, 3, 'none', ' stroke="' + IRON + '" stroke-width="1.6"') + S(rr(47, 76, 6, 8, 2), GOLD);
    const arch = L('M26 48Q50 24 74 48', IRON, 3.4) + L('M34 40Q38 34 44 36Q40 40 44 42M66 40Q62 34 56 36Q60 40 56 42', IRON, 1.6) + P(star8(50, 30, 5), GOLD, sw(1.2));
    // around it: snow, a boulder and ice (by the summit), or climbing roses and bushes (in the Garden)
    const around = back
      ? L('M14 106Q8 86 16 70Q22 56 14 40M86 106Q92 88 84 72Q78 58 86 42', '#3f9a52', 2.2) +
        [[13, 92, -30], [18, 76, 30], [14, 58, -30], [86, 94, 30], [82, 78, -30], [86, 60, 30]].map(([x, y, a]) => E(x, y, 4, 2.2, '#5fd27a', ' transform="rotate(' + a + ' ' + x + ' ' + y + ')"')).join('') +
        [[16, 66], [12, 48], [84, 68], [88, 50], [18, 86]].map(([x, y]) => ball(x, y, 3.4, 3.4, '#ff5d7a', { hl: false })).join('') +
        S(cloudD(10, 110, 26, 16, 3), '#4fb06a') + S(cloudD(90, 110, 26, 16, 3), '#4fb06a')
      : S('M-4 110Q-2 96 8 88Q14 80 22 84Q26 92 24 100L26 110Z', '#9aa6bf', 'M14 84Q22 82 24 92Q24 102 26 110L18 110Q20 96 14 84Z') + F('M2 92Q10 82 22 85Q14 86 8 92Z', '#ffffff') +
        S('M76 108L79 84L84 96L88 74L93 98L96 90L98 108Z', '#d8f6ff', 'M88 74L93 98L90 108L86 108Z') + L('M79 84L80 100M88 74L88 96', '#ffffff', 1.2) + S('M72 86L74 72L78 86Z', '#bfefff') +
        P('M26 50L28 56L30 50M33 44L34.5 49L36 44M64 44L65.5 49L67 44M70 50L72 55L74 50', '#e9fbff', sw(1)) +
        S('M7 34Q16 28 25 34Q18 30 7 34Z', '#ffffff') + F('M6 34Q8 26 16 26Q24 26 26 34Z', '#ffffff') + F('M74 34Q76 26 84 26Q92 26 94 34Z', '#ffffff') + CF(16, 16, 3, '#ffffff') + CF(84, 16, 3, '#ffffff') +
        S('M-6 110Q2 98 16 100Q24 94 34 102Q44 98 52 104Q62 98 72 102Q84 96 92 102Q100 98 106 110Z', '#ffffff', 'M72 102Q84 96 92 102Q100 98 106 110L80 110Q90 104 72 102Z');
    return svg100x('-6 0 112 110', OUT(view + gate + arch + pillar(10) + pillar(74) + around));
  }
  const svg100x = (vb, inner) => '<svg class="lhq-art" viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + inner + '</svg>';

  /* A campfire beside each memorized sūrah on the map (viewBox 0 0 60 60, standing on y=54). It burns down over
     three weeks until the sūrah is practised: 5 roaring (a big fire, side flames, sparks), 4 strong, 3 steady,
     2 low, 1 embers, 0 out (grey logs, a wisp of smoke). */
  function campfire(lvl, noGlow) {
    const logs = (c1, c2) => S(limb(10, 52, 50, 44, 4.2, 4.2), c1) + S(limb(10, 44, 50, 52, 4.2, 4.2), c2) + EF(30, 55, 22, 3, INK, 0.15);
    const flame = (k, dx) =>
      G(
        S('M30 6Q46 24 43 38Q41 50 30 50Q19 50 17 38Q14 24 30 6Z', '#ff7a3d', null, 'M24 40Q22 30 28 20Q26 32 28 42Z') + F('M30 22Q39 34 37 42Q35 49 30 49Q25 49 23 42Q21 34 30 22Z', '#ffd23f'),
        ' transform="translate(' + (30 + (dx || 0)) + ' 50) scale(' + k + ') translate(-30 -50)"',
      );
    // a roaring fire: the strong flame grown bigger, with a tall tip and a smaller second tip on its shoulder,
    // and tiny embers rising off the tips
    const roar = () =>
      S('M32 -8Q18 14 16 33Q16 50 30 50Q44 50 45 33Q46 18 38.5 4.5Q37 13 32.8 12.8Q28.6 3 32 -8Z', '#ff7a3d', null, 'M22 40Q20 28 27 16Q24 30 26 42Z') +
      F('M31 13Q42 28 39 40Q37 49 30 49Q23 49 21 40Q19 28 31 13Z', '#ffd23f');
    const embers = [[31, -13], [41, 1], [20, 4], [35, -19], [25, -6]].map(([x, y], j) => '<circle class="cf-spark" cx="' + x + '" cy="' + y + '" r="1.5" fill="' + (j % 2 ? '#ffb347' : '#ffd23f') + '" stroke="none" style="animation-delay:' + [0, 0.5, 0.9, 1.3, 0.25][j] + 's;--dx:' + [3, -4, 5, -2, -5][j] + 'px"/>').join('');
    const glow = (ry, o) => (noGlow ? '' : EF(30, 50 - ry * 0.55, ry * 1.3, ry, '#ffb347', o)); // (v2.13.0: the bedtime scene has its own light)
    // (v2.17.3) smoke: soft puffs (feathered edges: a radial fade) rising off the logs one after another, each drifting
    // its own way, swelling and fading; a thin trail rising through them, fading as it goes. k: how big (the embers'
    // is thinner)
    const smoke = (k, cnt) => {
      const sp = uid('cfs'),
        st = uid('cft');
      return '<defs><radialGradient id="' + sp + '"><stop offset="0" stop-color="#a49db4" stop-opacity="0.92"/><stop offset="0.55" stop-color="#bdb7c9" stop-opacity="0.55"/><stop offset="1" stop-color="#d3cedc" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="' + st + '" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#a9a2b8" stop-opacity="0.85"/><stop offset="1" stop-color="#c9c3d4" stop-opacity="0"/></linearGradient></defs>' +
        '<path class="cf-wisp" d="M30 45Q25 36 30 29Q35 22 29.5 14Q26 8 30 1" fill="none" stroke="url(#' + st + ')" stroke-width="' + n(2.6 * k) + '"/>' +
        [...Array(cnt || 6).keys()].map((j) => '<circle class="cf-puff" cx="30" cy="40" r="' + n(8 * k) + '" fill="url(#' + sp + ')" stroke="none" style="animation-delay:' + n((-j * 4.5) / (cnt || 6)) + 's;--dx:' + [9, -7, 11, -4, 6, -9][j] + 'px"/>').join('');
    };
    let g;
    if (lvl >= 5) g = glow(28, 0.38) + logs('#8a5a35', '#a86b3c') + G(roar(), cls('cf-flick')) + embers;
    else if (lvl === 4) g = glow(22, 0.3) + logs('#8a5a35', '#a86b3c') + G(flame(1), cls('cf-flick'));
    else if (lvl === 3) g = glow(17, 0.24) + logs('#8a5a35', '#a86b3c') + G(flame(0.8), cls('cf-flick'));
    else if (lvl === 2) g = glow(12, 0.18) + logs('#7f5438', '#9a6440') + G(flame(0.5), cls('cf-flick'));
    // (v2.17.3) embers: a bed of coals breathing with heat, glowing cracks in the logs, coals flickering, now and then
    // a spark drifting up, a thin smoke
    else if (lvl === 1)
      g = smoke(0.7, 3) + logs('#6a4430', '#7a5038') +
        G(EF(30, 47.4, 13, 4.6, '#ff5d3d', 0.8) + EF(30, 47, 7, 2.4, '#ffd23f', 0.9), cls('cf-coal')) +
        G(L('M16 50.2L21 49.2M39 46.4L44 45.4M17 45.4L22 46.4M39 49.8L44 50.8', '#ff6a2a', 1.1), cls('cf-glint')) +
        [[23, 46, 2, '#ffb347', 0], [35, 45.4, 1.7, '#ffd23f', 0.7], [29, 48.6, 1.5, '#fff1a8', 1.3], [39, 48, 1.4, '#ff8a3d', 0.4]].map(([x, y, r, c, d]) => '<circle class="cf-glint" cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '" stroke="none" style="animation-delay:' + d + 's"/>').join('') +
        [[27, 42, 0, 4], [34, 41, 1.6, -5], [30, 43, 2.9, 3]].map(([x, y, d, dx]) => '<circle class="cf-mote" cx="' + x + '" cy="' + y + '" r="1.1" fill="#ffd23f" stroke="none" style="animation-delay:' + d + 's;--dx:' + dx + 'px"/>').join('');
    else g = smoke(1) + logs('#8f8a96', '#a39fab'); // burned out: grey logs, smoke rising off them
    return '<svg class="lhq-art campfire" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(g, 2.2) + '</svg>';
  }

  /* (v2.17.18) the world map on the study's wall (viewBox 0 0 360 240, in a wooden frame), drawn like an old adventure
     map: a paper-toned sea (waves, a compass, a little ship) and every world a land of its own, shaped like what's in
     it (a flower meadow, a pine-tree forest, a curved dune, a split mesa, a crescent moon with star islets, the clouds,
     a mountain range, the Hidden Garden's heart island): an inked coast, the shallows round it, its own things drawn on
     it; the Sky Kingdom floats over the sea, its shadow below. No trail: each world stands alone. done: [world]
     finished (a green tick, else its number); pins: [world] its sūrahs memorized (a red pin each). */
  function sBlob(cx, cy, rx, ry, seed, cnt, jit) {
    let sd = seed;
    const r = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280),
      pts = [...Array(cnt).keys()].map((k) => {
        const a = (k / cnt) * Math.PI * 2,
          f = 1 + (r() - 0.5) * 2 * jit;
        return [cx + Math.cos(a) * rx * f, cy + Math.sin(a) * ry * f];
      }),
      mid = (p, q) => n((p[0] + q[0]) / 2) + ' ' + n((p[1] + q[1]) / 2);
    return 'M' + mid(pts[cnt - 1], pts[0]) + pts.map((p, k) => 'Q' + n(p[0]) + ' ' + n(p[1]) + ' ' + mid(p, pts[(k + 1) % cnt])).join('') + 'Z';
  }
  const MAPI = {
    pine: (x, y, c) => S('M' + x + ' ' + (y - 12) + 'L' + (x + 5.6) + ' ' + y + 'L' + (x - 5.6) + ' ' + y + 'Z', c || '#2f7a3e') + L('M' + x + ' ' + y + 'V' + (y + 3), '#6a4a2a', 1.4),
    tree: (x, y, c) => L('M' + x + ' ' + y + 'V' + (y + 4), '#6a4a2a', 1.6) + S(ellD(x, y - 4, 5.4, 5.4), c || '#5fae56'),
    flower: (x, y, c) => [0, 72, 144, 216, 288].map((a) => CF(n(x + 2.2 * Math.cos((a * Math.PI) / 180)), n(y + 2.2 * Math.sin((a * Math.PI) / 180)), 1.6, c)).join('') + CF(x, y, 1.2, '#ffd23f'),
    tuft: (x, y) => L('M' + (x - 3) + ' ' + y + 'L' + (x - 1) + ' ' + (y - 4) + 'M' + x + ' ' + y + 'L' + x + ' ' + (y - 5) + 'M' + (x + 3) + ' ' + y + 'L' + (x + 1) + ' ' + (y - 4), '#4f8a3a', 1.2),
    dune: (x, y, w) => L('M' + (x - w) + ' ' + y + 'Q' + x + ' ' + (y - w * 0.6) + ' ' + (x + w) + ' ' + y, '#c08a34', 1.6),
    palm: (x, y) => L('M' + x + ' ' + y + 'Q' + (x + 1) + ' ' + (y - 8) + ' ' + (x - 1) + ' ' + (y - 13), '#8a5a35', 1.8) + S('M' + (x - 1) + ' ' + (y - 13) + 'Q' + (x - 8) + ' ' + (y - 17) + ' ' + (x - 11) + ' ' + (y - 11) + 'Q' + (x - 6) + ' ' + (y - 14) + ' ' + (x - 1) + ' ' + (y - 12) + 'Q' + (x + 6) + ' ' + (y - 18) + ' ' + (x + 10) + ' ' + (y - 12) + 'Q' + (x + 5) + ' ' + (y - 14) + ' ' + (x - 1) + ' ' + (y - 13) + 'Z', '#3fae6a'),
    mesa: (x, y, w, h) => S('M' + (x - w) + ' ' + y + 'L' + (x - w * 0.72) + ' ' + (y - h) + 'L' + (x + w * 0.72) + ' ' + (y - h) + 'L' + (x + w) + ' ' + y + 'Z', '#c4592c', 'M' + (x + w * 0.2) + ' ' + (y - h) + 'L' + (x + w * 0.72) + ' ' + (y - h) + 'L' + (x + w) + ' ' + y + 'L' + (x + w * 0.4) + ' ' + y + 'Z') + L('M' + (x - w * 0.8) + ' ' + (y - h * 0.4) + 'H' + (x + w * 0.85), '#9a4020', 1.2),
    peak: (x, y, w, h) => S('M' + (x - w) + ' ' + y + 'L' + x + ' ' + (y - h) + 'L' + (x + w) + ' ' + y + 'Z', '#a8bcd8', 'M' + x + ' ' + (y - h) + 'L' + (x + w) + ' ' + y + 'L' + (x + w * 0.2) + ' ' + y + 'Z') + F('M' + (x - w * 0.34) + ' ' + (y - h * 0.66) + 'L' + x + ' ' + (y - h) + 'L' + (x + w * 0.34) + ' ' + (y - h * 0.66) + 'L' + (x + w * 0.1) + ' ' + (y - h * 0.58) + 'L' + (x - w * 0.12) + ' ' + (y - h * 0.68) + 'Z', '#ffffff'),
    windmill: (x, y) => S('M' + (x - 3.6) + ' ' + y + 'L' + (x - 2.4) + ' ' + (y - 12) + 'L' + (x + 2.4) + ' ' + (y - 12) + 'L' + (x + 3.6) + ' ' + y + 'Z', '#f4ecdc') + L('M' + (x - 7) + ' ' + (y - 19) + 'L' + (x + 7) + ' ' + (y - 5) + 'M' + (x + 7) + ' ' + (y - 19) + 'L' + (x - 7) + ' ' + (y - 5), '#8a5a35', 1.8) + CF(x, y - 12, 1.4, '#8a5a35'),
    castle: (x, y) => S('M' + (x - 9) + ' ' + y + 'V' + (y - 10) + 'H' + (x - 6) + 'V' + (y - 8) + 'H' + (x - 3) + 'V' + (y - 16) + 'L' + x + ' ' + (y - 21) + 'L' + (x + 3) + ' ' + (y - 16) + 'V' + (y - 8) + 'H' + (x + 6) + 'V' + (y - 10) + 'H' + (x + 9) + 'V' + y + 'Z', '#ffeaf6') + F(rr(x - 1.4, y - 6, 2.8, 6, 1.2), '#c98dbd'),
    gate: (x, y) => S('M' + (x - 5) + ' ' + y + 'V' + (y - 7) + 'Q' + x + ' ' + (y - 13) + ' ' + (x + 5) + ' ' + (y - 7) + 'V' + y + 'H' + (x + 2.6) + 'V' + (y - 6) + 'Q' + x + ' ' + (y - 9) + ' ' + (x - 2.6) + ' ' + (y - 6) + 'V' + y + 'Z', '#e8d5b0'),
  };
  // the lands: [shape, colour, where its mark goes]
  const WLANDS = [
    [bumps(ellPts(74, 176, 34, 27, -90, 270, 6).slice(0, 6), true, 0.54), '#a6d97a', [74, 176]],
    ['M92 46L116 78L106 78L128 106L117 106L138 138L46 138L67 106L56 106L78 78L68 78Z', '#6cb85e', [92, 112]],
    ['M122 214Q152 164 204 172Q232 178 240 204Q208 188 180 194Q150 200 122 214Z', '#f2d27a', [180, 190]],
    ['M180 100L196 96L198 86L216 86L220 96L240 100L244 118L234 120L238 142L218 144L214 132L204 132L200 148L184 146L186 128L178 124Z', '#ef9a5a', [210, 118]],
    ['M174 24A34 34 0 1 0 174 92A58 58 0 0 1 174 24Z', '#b0a0e8', [154, 58]],
    [cloudD(278, 54, 82, 34, 5), '#f4f8ff', [278, 42]],
    ['M264 210L268 182L280 162L289 173L299 132L312 158L321 147L334 180L340 210Q302 220 264 210Z', '#e4eefb', [302, 190]],
    ['M330 124C312 112 315 94 330 103C345 94 348 112 330 124Z', '#8fdc9a', [330, 109]],
  ];
  function mapMarks(at, done, pins) {
    let g = '';
    at.forEach(([cx, cy], w) => {
      const k = Math.min(pins[w] || 0, 8);
      for (let j = 0; j < k; j++) {
        const a = (j / Math.max(k, 5)) * Math.PI * 2 - 1.3,
          x = n(cx + Math.cos(a) * (w === 7 ? 11 : 18)), // (the Garden's island is small: its pins close round its middle)
          y = n(cy + Math.sin(a) * (w === 7 ? 9 : 13));
        g += S('M' + x + ' ' + y + 'L' + n(x - 3) + ' ' + n(y - 5.4) + 'A3.6 3.6 0 1 1 ' + n(x + 3) + ' ' + n(y - 5.4) + 'Z', '#ef4b4b') + CF(x, n(y - 7.6), 1.2, '#ffffff');
      }
      g += w === 7 ? G(C(0, 0, 7, '#2fb89a', sw(1.8)) + MAPI.flower(0, 0, '#ffffff'), ' transform="translate(' + cx + ' ' + cy + ')"') :
        G(C(0, 0, 7, done[w] ? '#3fae6a' : '#fff6dc', sw(1.8)) + (done[w] ? L('M-3.4 0.4L-1 2.8L3.8 -2.4', '#ffffff', 2.2) : '<text y="3.6" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="10" fill="#6b4a2a" stroke="none">' + (w + 1) + '</text>'), ' transform="translate(' + cx + ' ' + cy + ')"');
    });
    return g;
  }
  function worldMap(done, pins) {
    done = done || [];
    pins = pins || [];
    const I = MAPI,
      vg = uid('wmv');
    let g = '<defs><radialGradient id="' + vg + '"><stop offset=".6" stop-color="#c9a46a" stop-opacity="0"/><stop offset="1" stop-color="#a87a3a" stop-opacity=".45"/></radialGradient></defs>' +
      '<rect x="0" y="0" width="360" height="240" fill="#e9d6a8"/><rect x="0" y="0" width="360" height="240" fill="#a9d6cc" opacity=".6"/>' +
      L([[40, 28], [124, 22], [240, 96], [26, 104], [268, 226], [100, 226], [344, 100], [214, 30], [52, 64], [304, 120], [150, 150]].map(([x, y]) => 'M' + x + ' ' + y + 'q4 -4 8 0q4 4 8 0').join(''), '#5f9a94', 1.2, ' opacity=".85"');
    // star islets by the moon, rocks off the coasts
    g += [[200, 40, 5], [200, 66, 3.6], [116, 38, 3.2]].map(([x, y, r]) => P(star4(x, y, r), '#cdbff6', sw(1.2))).join('') + [[40, 150], [110, 222], [252, 84], [252, 168]].map(([x, y]) => P(sBlob(x, y, 4, 3, x + y, 6, 0.3), '#c9b896', sw(1.1))).join('');
    // the Sky Kingdom's shadow on the sea, under it
    g += EF(278, 92, 40, 6, '#3a5a5a', 0.16);
    WLANDS.forEach(([d, c], w) => {
      g += '<path d="' + d + '" fill="none" stroke="#d8efe9" stroke-width="10" stroke-linejoin="round"' + (w === 5 ? ' opacity="0"' : '') + '/>' + S(d, c, null, null);
    });
    // what's on each land
    g += I.windmill(62, 172) + I.flower(84, 168, '#ff7aa8') + I.flower(90, 186, '#ffffff') + I.flower(68, 192, '#ffd23f') + I.tuft(54, 186) + I.tuft(96, 176);
    g += I.pine(92, 72, '#2f7a3e') + I.pine(80, 96) + I.pine(104, 96) + I.tree(70, 124, '#4f9a52') + I.pine(92, 126) + I.tree(114, 124, '#4f9a52');
    g += I.dune(146, 200, 9) + I.dune(204, 186, 10) + I.palm(222, 192) + F(ellD(232, 196, 4.4, 2), '#5fc0e0');
    g += I.mesa(196, 108, 9, 10) + I.mesa(226, 134, 8, 11) + L('M204 126L208 140', '#9a4020', 1.8);
    g += [[150, 44], [162, 78], [146, 64]].map(([x, y], k) => F(star4(x, y, k ? 2.2 : 3), '#fff6c8')).join('');
    g += I.castle(278, 50) + CF(300, 44, 2.4, '#ffd23f');
    g += I.peak(280, 200, 10, 16) + I.peak(320, 202, 10, 14) + L('M299 132V124', '#5c6680', 1.4) + F('M299 124L306 127L299 130Z', '#ef4b4b');
    g += I.gate(330, 118);
    // a compass, a little ship
    g += G(C(0, 0, 13, '#f6e8c6', sw(1.6)) + F('M0 -16L3 0L0 16L-3 0Z', '#6b4a2a') + F('M-16 0L0 3L16 0L0 -3Z', '#a87a3a') + F('M0 -16L3 0L-3 0Z', '#ef4b4b') + '<text y="-18" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="8" fill="#6b4a2a" stroke="none">N</text>', ' transform="translate(34 210)"') +
      S('M24 46L42 46L38 52L28 52Z', '#a87a3a') + L('M33 46V32', '#6b4a2a', 1.2) + F('M33 33L42 42L33 42Z', '#fff6dc');
    g += mapMarks(WLANDS.map((l) => l[2]), done, pins) + '<rect x="0" y="0" width="360" height="240" fill="url(#' + vg + ')"/>' +
      P(rr(3, 3, 354, 234, 10), 'none', ' stroke="#8a5a35" stroke-width="8"') + P(rr(3, 3, 354, 234, 10), 'none', ' stroke="#c98d4e" stroke-width="4"');
    return '<svg class="lhq-art worldmap" viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(g, 1.6) + '</svg>';
  }
  // the folded map the explorer holds open in both hands (drawn over the body, the hands over its edges)
  function mapSheet() {
    const panel = (x0, x1, c) => S('M' + x0 + ' 184L' + x1 + ' 184L' + (x1 + (x1 > 92 ? 3 : -3) * 0) + ' 226L' + x0 + ' 226Z', c, null, null);
    return panel(40, 75, '#f6e8c6') + panel(75, 109, '#efdcb2') + panel(109, 144, '#f6e8c6') +
      F('M46 214Q56 200 68 208Q78 196 88 206L86 220L48 220Z', '#a6e07a') + F('M94 190Q106 188 112 196Q104 206 96 202Z', '#3f9a52') + F('M114 206Q126 198 138 206L138 220L114 220Z', '#f2d27a') + F('M118 188Q130 186 136 192Q128 198 120 196Z', '#cfe8ff') +
      P('M50 212Q70 196 92 204T132 196', 'none', ' stroke="#8a5a35" stroke-width="1.8" stroke-dasharray="1 4" stroke-linecap="round"') + L('M128 192L134 198M134 192L128 198', '#ef4b4b', 2.2) +
      L('M75 184L75 226M109 184L109 226', dk('#efdcb2', 0.2), 1.6) + P('M40 184L144 184L144 226L40 226Z', 'none');
  }
  /* (v2.13.0) Bedtime by the campfire, in the Hidden Garden after sunset: a night sky (moon, stars, slow clouds, now
     and then birds flying home), trees and bushes in the firelight, soft grass; the explorer sitting on a mat on one
     side, the Teacher on his rug on the other, a gentle campfire between them, fireflies. viewBox 0 0 400 440.
     (moving parts: css/game.css "bedtime"; the explorer's buddy beside them moves as it does everywhere) */
  function bedtime(look, outfit, happy) {
    const nest = (svg, x, y, w, h, vis) => svg.replace('<svg ', '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (vis ? ' overflow="visible"' : ' style="overflow:hidden"') + ' ');
    const sky = uid('bts'),
      fire = uid('btf'),
      moon = uid('btm');
    // (v2.13.3) a fuller night: the sky's glow, far mountains, a row of little trees standing on the hills, a meadow in
    // three bands; trees and bushes rooted (shadows, bushes at their feet), lit by the moon above and the fire within
    const stars = [[30, 40, 1.6], [76, 22, 1.2], [118, 58, 1.8], [160, 30, 1.1], [204, 64, 1.5], [246, 24, 1.3], [270, 104, 1.1], [362, 40, 1.4], [384, 112, 1.2], [20, 118, 1.2], [92, 100, 1], [146, 132, 1.3], [226, 140, 1], [352, 160, 1.1], [58, 168, 1], [190, 12, 1], [296, 150, 0.9], [12, 70, 1.1], [132, 176, 0.9], [236, 188, 1]];
    const vig = uid('btv');
    const tree = (x, by, w, h, c) =>
      EF(x, by + 2, w * 0.52, 7, '#0c1a1a', 0.45) + S('M' + (x - 5) + ' ' + (by + 1) + 'Q' + (x - 3) + ' ' + (by - 20) + ' ' + (x - 4) + ' ' + (by - h * 0.42) + 'L' + (x + 4) + ' ' + (by - h * 0.42) + 'Q' + (x + 3) + ' ' + (by - 20) + ' ' + (x + 6) + ' ' + (by + 1) + 'Z', '#3a2c2a', null, null, sw(1.6)) +
      S(cloudD(x, by - h * 0.32, w, h, 6), c, null, null, sw(1.6)) + F(crescent(x, by - h * 0.32 - h * 0.45, w * 0.46, h * 0.52, w * 0.1, h * 0.14), dk(c, 0.22)) +
      F(cloudD(x + w * 0.16, by - h * 0.32 - h * 0.62, w * 0.36, h * 0.22, 3), lt(c, 0.18), 0.7); // (moonlight on its top)
    const bush = (x, by, w, c) => EF(x, by + 2, w * 0.5, 4, '#0c1a1a', 0.4) + S(cloudD(x, by, w, w * 0.5, 4), c, null, null, sw(1.6)) + F(cloudD(x + w * 0.1, by - w * 0.3, w * 0.4, w * 0.14, 3), lt(c, 0.16), 0.6);
    const tuft = (x, y, c) => L('M' + x + ' ' + y + 'l-3 -8M' + x + ' ' + y + 'l1 -10M' + x + ' ' + y + 'l4 -7', c, 1.6);
    const flower = (x, y, c) => L('M' + x + ' ' + y + 'l0 -7', '#3f6b4a', 1.4) + [0, 72, 144, 216, 288].map((a) => CF(n(x + 2.4 * Math.cos((a * Math.PI) / 180)), n(y - 8 + 2.4 * Math.sin((a * Math.PI) / 180)), 1.6, c)).join('') + CF(x, y - 8, 1, '#ffe9a8');
    // the row of little trees far off, on the hills
    let far = '';
    for (let x = -8, k = 0; x < 412; x += 15 + (k % 3) * 4, k++) {
      const h = 12 + ((k * 7) % 11),
        yb = 252 + Math.round(6 * Math.sin(x / 40));
      far += k % 2 ? F('M' + (x - h * 0.4) + ' ' + yb + 'L' + x + ' ' + (yb - h * 1.3) + 'L' + (x + h * 0.4) + ' ' + yb + 'Z', '#13283a') : F(cloudD(x, yb, h * 1.1, h, 3), '#152c3c');
    }
    const land =
      // far mountains, the hills with their little trees
      F('M0 236L42 206L78 224L122 192L168 226L214 200L262 228L302 204L348 224L400 202V270H0Z', '#1d2352') + F('M122 192L134 202L128 206L142 212L122 204Z', '#2b3270', 0.8) + F('M302 204L312 212L306 216L320 220L300 212Z', '#2b3270', 0.8) +
      F('M0 250Q60 234 120 244Q190 230 250 246Q320 232 400 248V280H0Z', '#172a44') + far +
      // the meadow: far, middle, near
      F('M0 262Q100 250 200 256Q300 250 400 262V440H0Z', '#1e3b34') + F('M0 300Q110 284 200 292Q300 282 400 300V440H0Z', '#234539') + F('M0 368Q200 350 400 368V440H0Z', '#284d40') +
      // trees, each with bushes at its foot
      tree(42, 300, 94, 112, '#1f4a40') + tree(116, 288, 58, 70, '#245548') + tree(360, 302, 98, 120, '#1f4a40') + tree(290, 288, 60, 76, '#245548') + // (v2.13.5: taller)
      bush(18, 306, 50, '#2a5a46') + bush(70, 304, 40, '#2c5c48') + bush(132, 292, 36, '#2c5c48') + bush(266, 294, 40, '#2c5c48') + bush(330, 306, 44, '#2a5a46') + bush(388, 308, 50, '#2a5a46') +
      // night flowers, pebbles, grass
      [[30, 336, '#c8b6ff'], [64, 350, '#f3d6ff'], [150, 322, '#c8b6ff'], [252, 324, '#f3d6ff'], [338, 340, '#c8b6ff'], [372, 352, '#f3d6ff'], [96, 372, '#e8dcff'], [306, 376, '#e8dcff']].map(([x, y, c]) => flower(x, y, c)).join('') +
      [[52, 384], [348, 390], [178, 336], [226, 340]].map(([x, y]) => EF(x, y, 4, 2.4, '#4a5566', 0.9)).join('') +
      [[46, 352], [120, 330], [292, 334], [356, 356], [190, 318], [236, 322], [16, 380], [384, 384], [140, 360], [262, 362]].map(([x, y]) => tuft(x, y, '#4f7a4a')).join('');
    const g =
      '<defs><linearGradient id="' + sky + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0e2e"/><stop offset=".6" stop-color="#20245f"/><stop offset="1" stop-color="#3d3574"/></linearGradient>' +
      '<radialGradient id="' + fire + '" cx="200" cy="392" r="250" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffb05a" stop-opacity=".55"/><stop offset=".35" stop-color="#ff9a4a" stop-opacity=".22"/><stop offset="1" stop-color="#ff9a4a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + moon + '"><stop offset="0" stop-color="#fff3b0" stop-opacity=".35"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + vig + '" cx="200" cy="300" r="300" gradientUnits="userSpaceOnUse"><stop offset=".55" stop-color="#05061a" stop-opacity="0"/><stop offset="1" stop-color="#05061a" stop-opacity=".55"/></radialGradient></defs>' +
      '<rect x="-2000" width="4400" height="440" fill="url(#' + sky + ')" stroke="none"/>' +
      F('M-10 170Q140 120 300 150Q360 160 420 140L420 176Q360 190 300 182Q140 156 -10 206Z', '#8f8ad6', 0.07) + // (the sky's soft band)
      stars.map(([x, y, r], j) => '<circle class="bt-star" cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff6d8" stroke="none" style="animation-delay:-' + (j * 0.7) % 5 + 's"/>').join('') +
      // the moon, its glow breathing slowly
      '<circle class="bt-moonglow" cx="322" cy="78" r="58" fill="url(#' + moon + ')" stroke="none"/>' + S(crescent(322, 78, 22, 22, -9, 5), '#ffe9a8', null, null, sw(1.6)) +
      // clouds drifting slowly
      G(F(cloudD(110, 92, 120, 30, 5), '#323a7c', 0.85) + F(cloudD(104, 86, 70, 16, 3), '#3d4689', 0.8), cls('bt-cloud')) +
      G(F(cloudD(280, 150, 110, 24, 4), '#2c3372', 0.8), ' class="bt-cloud bt-cloud2"') +
      // a few birds flying home, now and then
      G(L('M0 0q5 -5 10 0q5 -5 10 0M26 -10q4 -4 8 0q4 -4 8 0M18 12q4 -4 8 0q4 -4 8 0', '#1a1d45', 1.8), ' class="bt-birds"') +
      land +
      // (v2.16.14) on a wide screen the land goes on both sides: copies of it, every other one mirrored (edges meet), with
      // still stars over them
      [-2, -1, 1, 2].map((k) => G(stars.map(([x, y, r]) => CF(x, y, r, '#fff6d8', 0.8)).join('') + land, ' transform="translate(' + (k % 2 ? 400 * (k + 1) : 400 * k) + ' 0)' + (k % 2 ? ' scale(-1 1)' : '') + '"')).join('') +
      // the fire's warm light over the trees, bushes and grass; the edges darker, all one night
      '<rect class="bt-glow" x="-2000" width="4400" height="440" fill="url(#' + fire + ')" stroke="none"/>' + '<rect x="-2000" width="4400" height="440" fill="url(#' + vig + ')" stroke="none"/>' +
      // the explorer's mat, the Teacher's rug
      S('M8 426Q6 416 26 414L128 414Q148 416 146 426Q146 438 128 438L26 438Q8 438 8 426Z', '#8a5fb0', null, null, sw(1.8)) + L('M20 420L134 420M20 432L134 432', '#c3a6e0', 1.6) +
      S(rr(250, 410, 146, 26, 8), '#9a2f3e', null, null, sw(1.8)) + P(rr(256, 414, 134, 18, 5), 'none', ' stroke="#ffcf3f" stroke-width="1.6"') +
      // stones round the fire, the fire, its warm glow on the ground
      [[150, 418], [166, 426], [186, 430], [212, 430], [234, 426], [250, 418]].map(([x, y]) => S(rr(x - 9, y - 6, 18, 11, 5), '#6f6880', null, null, sw(1.6))).join('') +
      nest(campfire(4, true), 140, 300, 120, 120, true) +
      // the Teacher and the explorer, sitting
      // (the Teacher a grown-up, the explorer a child: he is drawn about a third bigger)
      G(nest(elder('', true, true), 214, 116, 214, 321), cls('bt-eld-n')) + G(nest(elder('happy', true, true), 214, 116, 214, 321), cls('bt-eld-h')) + // (v2.13.3: both faces; the smile fades in)
      nest(explorer(look, outfit, { sit: true }), 0, 198, 160, 240) +
      // fireflies
      [[60, 250], [124, 212], [300, 214], [352, 262], [94, 300], [328, 312], [200, 236], [260, 270]].map(([x, y], j) => '<g class="bt-fly" style="animation-delay:-' + n(j * 1.7) + 's"><circle cx="' + x + '" cy="' + y + '" r="6" fill="#f3ff9a" opacity=".25" stroke="none"/><circle cx="' + x + '" cy="' + y + '" r="2" fill="#f7ffb8" stroke="none"/></g>').join('');
    return '<svg class="lhq-art btscene" viewBox="0 0 400 440" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(g, 2) + '</svg>';
  }

  /* =================================================================================================
   * 5. Icons and silhouettes (viewBox 0 0 100 100)
   * ================================================================================================= */
  function topIcon(t) {
    const sl = S(SLEEVE, t.sl, SLEEVE_SH) + S(CUFF, t.cf);
    return G(sl, ' transform="rotate(26 66 163)"') + G(G(sl, MIR), ' transform="rotate(-26 118 163)"') + S(TORSO, t.c, TORSO_SH, TORSO_HL) + P('M80 152.6Q92 166 104 152.6Z', dk(t.c, 0.35)) + t.fr();
  }
  function itemArt(id, look) {
    const a = ART[id],
      it = BYID[id];
    if (a.ic) return a.ic();
    switch (it.slot) {
      case 'top':
        return topIcon(a.top);
      case 'pants':
        return legOf(a) + G(legOf(a), MIR) + S(rr(66, 207, 52, 13, 5), a.pants) + L('M76 208L76 219M108 208L108 219', dk(a.pants, 0.3), 2) + P(rr(87, 210, 10, 7, 2), GOLD, sw(1.6));
      case 'shoes':
        return G(a.shoe(), ' transform="translate(-7 0)"') + G(G(a.shoe(), MIR), ' transform="translate(7 0)"');
      case 'pet':
        return a.pet.d();
      case 'hijab':
        return headFront({ skin: 1, hair: 'hijab', hijabColor: 0, hairColor: 0 }, '', a.hj);
      case 'shield':
        return a.sh();
      case 'cape':
      case 'bag':
        return a.ex('back');
      default:
        return a.ex('front', look);
    }
  }
  function fit(box, rot, size) {
    const w = box[2] - box[0],
      h = box[3] - box[1],
      cx = (box[0] + box[2]) / 2,
      cy = (box[1] + box[3]) / 2,
      r = ((rot || 0) * Math.PI) / 180,
      W = Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r)),
      H = Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r)),
      s = Math.min((size || 82) / W, (size || 82) / H);
    return { s, t: ' transform="translate(50 50)' + (rot ? ' rotate(' + rot + ')' : '') + ' scale(' + Math.round(s * 1000) / 1000 + ') translate(' + n(-cx) + ' ' + n(-cy) + ')"' };
  }
  function iconArt(id, look) {
    const a = ART[id],
      f = fit(a.box, a.rot, a.fs);
    return G(OUT(itemArt(id, look), Math.min(5.5, SW / f.s)), f.t);
  }
  const svg100 = (c, inner, label) => '<svg class="lhq-art ' + c + '" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"' + (label ? ' role="img" aria-label="' + label + '"' : ' aria-hidden="true"') + ' focusable="false">' + inner + '</svg>';
  function sweep(art) {
    const m = uid('m');
    return '<mask id="' + m + '" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">' + flat(art, '#fff') + '</mask>' +
      G('<g transform="rotate(24 50 50)"><rect class="lhq-sweep" x="-34" y="-40" width="15" height="180" fill="#fff" opacity=".7"/></g>', ' mask="url(#' + m + ')"');
  }
  function sparkles(t) {
    if (t < 3) return '';
    return tw(15, 20, 9.5, 0, t === 4 ? '#fff3a8' : '#fff') + tw(86, 26, 7, 0.9) + tw(82, 84, 8, 1.7, t === 4 ? '#fff3a8' : '#fff') + (t === 4 ? tw(18, 80, 6.5, 0.5) + tw(52, 8, 6, 2.2, '#fff3a8') : '');
  }
  function item(id, look) {
    id = starterOf(id, look);
    const it = BYID[id];
    if (!it) return '';
    const t = it.tier,
      art = iconArt(id, look);
    const back = t === 4 ? aura(50, 52, 50, 50) : '';
    const front = (t >= 2 ? sweep(art) : '') + (t === 2 ? glint(24, 24, 8, 0.4) : '') + (t >= 3 ? OUT(sparkles(t), 1.2) : '');
    return svg100('lhq-item lhq-t' + t, back + art + front, (isGirl(look) && it.girl ? it.girl : it.name).replace(/"/g, ''));
  }
  function silhouette(id, look) {
    id = starterOf(id, look);
    if (!BYID[id]) return '';
    return svg100('lhq-item lhq-sil', flat(iconArt(id, look), '#cdc5dc') +
      '<text x="50" y="66" text-anchor="middle" font-family="Baloo 2, ui-rounded, system-ui, sans-serif" font-weight="800" font-size="44" fill="#fff" stroke="#a99fbd" stroke-width="3" paint-order="stroke" stroke-linejoin="round">?</text>');
  }

  /* ---------- stickers (daily gifts): die-cut look = white border + soft shadow ---------- */
  const face2 = (x, y, r) => cuteEyes(x - r * 2.3, y, x + r * 2.3, y, r) + smile(x, y + r * 2.2, r * 1.3, 2.2) + cheeks(x - r * 4, y + r * 1.9, x + r * 4, y + r * 1.9, r * 1.3);
  const STK = [
    ['moon', 'Crescent moon', () => S(crescent(46, 52, 34, 34, -22, 16), '#ffd84d', null, null) + F(crescent(46, 52, 34, 34, -22, 16), '#fff', 0) + L('M30 60Q34 64 38 60', INK, 2.4) + EF(28, 68, 4, 2.4, '#ff8fa3', 0.6) + L('M36 74Q42 76 46 72', INK, 2.2) + F('M24 40Q26 30 34 24Q28 34 28 44Z', '#fff', 0.6) + P(star5(76, 26, 7), '#fff3b0', sw(2)) + P(star5(82, 54, 5), '#fff3b0', sw(2))],
    ['star', 'Star', () => S(star5(50, 53, 40, 20), '#ffd23f', 'M50 53L50 13L61.8 36.8L88 40.6L69 59.2L73.5 85.4L50 73Z', star5(40, 40, 7, 3.4)) + face2(50, 54, 3)],
    ['sun', 'Sun', () => P(raysD(50, 50, 26, 44, 12, 12), '#ff9f1c') + ball(50, 50, 28, 28, '#ffd23f') + face2(50, 49, 3.2)],
    ['rainbow', 'Rainbow', () => ['#ff6b6b', '#ffb43d', '#ffe066', '#5fd27a', '#5fb2ff'].map((c, i) => { const r = 38 - i * 6; return P('M' + (50 - r) + ' 66A' + r + ' ' + r + ' 0 0 1 ' + (50 + r) + ' 66L' + (44 + r) + ' 66A' + (r - 6) + ' ' + (r - 6) + ' 0 0 0 ' + (56 - r) + ' 66Z', c); }).join('') + S(cloudD(20, 72, 26, 12, 3), '#ffffff') + S(cloudD(80, 72, 26, 12, 3), '#ffffff')],
    ['kite', 'Kite', () => L('M50 76Q40 84 50 90Q60 96 52 100', INK, 2) + P('M44 86L50 82L50 90Z', '#ff6b6b', sw(1.6)) + P('M24 36L50 12L50 44Z', '#ff6b6b') + P('M50 12L76 36L50 44Z', '#ffd23f') + P('M24 36L50 44L50 78Z', '#5fb2ff') + P('M76 36L50 78L50 44Z', '#5fd27a') + P('M50 12L76 36L50 78L24 36Z', 'none') + L('M24 36L76 36M50 12L50 78', INK, 2) + face2(50, 40, 2.4)],
    ['lantern', 'Lantern', () => L('M50 6L50 14', INK, 3) + C(50, 10, 4, 'none') + EF(50, 54, 30, 30, '#ffe27a', 0.35) + S('M36 22Q50 12 64 22L60 28L40 28Z', '#e8a23a') + S('M38 28L62 28Q72 50 62 76L38 76Q28 50 38 28Z', '#ffcf5a', null, 'M40 34Q36 50 40 68Q36 50 40 34Z') + L('M44 30Q40 52 44 74M56 30Q60 52 56 74M50 28L50 76', '#c8862a', 2) + F('M44 40Q50 36 56 40L56 64Q50 68 44 64Z', '#fff6c8', 0.9) + S(rr(36, 76, 28, 8, 3), '#e8a23a') + S('M44 84L56 84L52 92L48 92Z', '#c8862a')],
    ['mosque', 'Mosque dome', () => P('M50 6A6 6 0 1 0 55 16A4.6 4.6 0 1 1 50 6Z', GOLD, sw(2)) + L('M50 18L50 26', INK, 3) + S('M24 54Q22 30 50 24Q78 30 76 54Z', '#5fc9b6', 'M50 24Q78 30 76 54L64 54Q66 34 50 24Z', 'M32 46Q32 34 44 28Q36 36 36 48Z') + S(rr(20, 54, 60, 34, 4), '#fff1d6', 'M66 54L80 54L80 84Q80 88 76 88L66 88Z') + P('M42 88L42 72Q42 64 50 64Q58 64 58 72L58 88Z', '#3d8de8') + P('M26 66Q26 60 30 60Q34 60 34 66L34 74L26 74Z', '#3d8de8', sw(2)) + P('M66 66Q66 60 70 60Q74 60 74 66L74 74L66 74Z', '#3d8de8', sw(2)) + S(rr(16, 86, 68, 6, 3), '#e8c48f')],
    ['palm', 'Palm tree', () => S('M14 86Q50 70 86 86Q86 92 80 92L20 92Q14 92 14 86Z', '#ffe08a') + S('M48 84Q46 56 54 32L60 33Q54 58 56 84Z', '#b8834a') + L('M48 74L56 74M49 62L56 63M50 50L57 51', dk('#b8834a', 0.3), 2) + ['M56 32Q40 18 18 28Q36 26 56 34Z', 'M56 32Q66 14 88 20Q70 24 58 34Z', 'M56 32Q30 36 22 54Q38 40 57 35Z', 'M57 33Q82 34 86 52Q74 40 56 36Z', 'M56 32Q52 14 64 6Q60 20 58 33Z'].map((d) => S(d, '#45b45e')).join('') + ball(52, 38, 4.6, 4.6, '#8a5a35', { hl: false }) + ball(61, 38, 4.6, 4.6, '#8a5a35', { hl: false })],
    ['camel', 'Camel', () => G(OUT(PET['camel-buddy'].d(), 3 / 1.05), tf(52, 88, 1.05))],
    ['cat', 'Cat', () => { const c = '#ffad5a'; return mv(L('M66 80Q90 80 84 58Q82 50 76 52', INK, 9) + L('M66 80Q90 80 84 58Q82 50 76 52', c, 5.4), 'tail', 66, 80, 34) + S('M30 88Q26 62 50 58Q74 62 70 88Z', c, 'M60 60Q74 66 70 88L62 88Q66 70 60 60Z') + EF(50, 80, 9, 7, '#fff1d6') + P('M28 32L30 12L44 24Z', c) + mv(P('M72 32L70 12L56 24Z', c) + F('M69 26L68 17L61 23Z', '#ff9fb5'), 'ear', 64, 28, 20, OCC) + F('M31 26L32 17L39 23Z', '#ff9fb5') + ball(50, 40, 25, 21, c) + L('M44 22L46 28M50 21L50 27M56 22L54 28', dk(c, 0.3), 2.2) + cuteEyes(41, 40, 59, 40, 3.6, true) + shut([[41, 40], [59, 40]], 3.6) + P('M47.6 46L52.4 46L50 49Z', '#ff8fa3', sw(1.6)) + L('M45 52Q47.5 54 50 51Q52.5 54 55 52', INK, 2) + mv(E(50, 53, 3.6, 4.4, '#c2455c', sw(1.8)) + EF(50, 55, 2, 1.4, '#ff8fa3'), 'yawn', 50, 53, 6, HID + OCC) + cheeks(35, 48, 65, 48, 4) + L('M24 46L34 47M24 52L34 50M76 46L66 47M76 52L66 50', INK, 1.6); }],
    ['bird', 'Bird', () => { const c = '#5fb2ff'; return L('M38 84L36 92M50 84L50 92', '#ff9f1c', 3) + S('M18 62Q14 34 44 28Q72 26 80 50Q86 74 56 84Q24 88 18 62Z', c, 'M76 46Q86 74 56 84Q40 86 30 80Q62 82 76 46Z', 'M26 50Q28 38 38 34Q30 42 30 52Z') + EF(46, 66, 16, 11, '#e8f4ff') + S('M30 56Q46 52 56 64Q44 74 30 66Z', dk(c, 0.15)) + P('M80 44L94 48L80 54Z', '#ffb23d') + G(eye1(66, 42, 3.6), cls('lhq-blink')) + shut([[66, 42]], 3.6) + EF(72, 52, 3.6, 2.2, '#ff8fa3', 0.6) + S('M40 30Q40 18 50 18Q46 24 48 29Z', c);
    }],
    ['butterfly', 'Butterfly', () => G(OUT(PET['butterfly-buddy'].d().replace(/<ellipse cx="0" cy="-1"[^>]*>/, ''), 3 / 0.95), tf(50, 102, 0.95))],
    ['flower', 'Flower', () => S('M48 60Q46 76 50 92L54 92Q50 76 52 60Z', '#45b45e') + S('M50 80Q34 70 26 76Q36 86 50 82Z', '#5fd27a') + S('M52 74Q66 62 76 68Q66 80 52 76Z', '#5fd27a') + [0, 72, 144, 216, 288].map((a) => { const r = (a - 90) * Math.PI / 180; return ball(n(50 + 19 * Math.cos(r)), n(38 + 19 * Math.sin(r)), 13, 13, '#ff8fcf', { hl: false }); }).join('') + ball(50, 38, 13, 13, '#ffd23f', { hl: false }) + cuteEyes(45, 36, 55, 36, 2.2) + smile(50, 41, 3, 1.8)],
    ['cloud', 'Cloud', () => S(cloudD(50, 66, 76, 34, 5), '#ffffff', 'M78 52Q90 56 88 66Q86 74 76 73L30 73Q48 70 62 66Q76 62 78 52Z') + face2(50, 56, 3)],
    ['mountain', 'Mountain', () => S('M8 86L36 34L52 58L66 40L92 86Z', '#8f9fd8', 'M66 40L92 86L70 86Q74 64 66 40Z') + S('M36 34L46 52L40 48L34 54L28 48Z', '#ffffff') + S('M66 40L76 58L70 55L64 60L59 51Z', '#ffffff') + L('M36 34L36 18', INK, 2.4) + P('M36 18L48 22L36 27Z', '#ff5d6c', sw(2)) + S(rr(6, 84, 88, 8, 4), '#5fd27a')],
    ['compass', 'Compass', () => ball(50, 52, 38, 38, '#ffc83d', { hl: false }) + C(50, 52, 30, '#fffaf0') + L('M50 26L50 30M50 74L50 78M24 52L28 52M72 52L76 52', INK, 2.4) + S('M50 28L58 52L42 52Z', '#ff5d6c') + S('M50 76L58 52L42 52Z', '#5fb2ff') + C(50, 52, 4, '#fff', sw(2)) + S(rr(44, 6, 12, 10, 4), '#ffc83d') + F('M30 40Q34 30 44 26Q36 34 34 44Z', '#fff', 0.7)],
    ['map', 'Map', () => S('M10 24L34 16L66 24L90 16L90 78L66 86L34 78L10 86Z', '#fff1c4', 'M66 24L90 16L90 78L66 86Z') + L('M34 16L34 78M66 24L66 86', dk('#fff1c4', 0.25), 2) + L('M20 70Q30 50 46 58Q60 66 64 46Q66 36 74 34', '#ff5d6c', 2.6, ' stroke-dasharray="4 5"') + L('M70 28L80 38M80 28L70 38', '#ff5d6c', 3.4) + S('M20 34Q24 28 30 32Q32 40 24 42Q18 40 20 34Z', '#5fd27a')],
    ['tent', 'Tent', () => L('M50 14L50 4', INK, 2.4) + P('M50 4L62 8L50 12Z', '#ffd23f', sw(2)) + S('M10 86L50 14L90 86Z', '#ff7a59', 'M50 14L90 86L64 86Q62 50 50 14Z') + S('M36 86L50 46L64 86Z', '#7a3f2a') + P('M50 46L64 86L56 86Q54 66 50 46Z', '#ffad8a', sw(2)) + L('M30 52L50 14L70 52', lt('#ff7a59', 0.4), 2.2) + S(rr(4, 84, 92, 7, 3), '#5fd27a')],
    ['boat', 'Little boat', () => L('M48 14L48 66', INK, 3) + S('M50 16L80 58L50 58Z', '#ffffff', 'M64 36L80 58L60 58Z') + S('M46 22L46 58L22 58Z', '#ffd23f') + S('M14 62L86 62Q80 80 64 80L36 80Q20 80 14 62Z', '#ff6b6b', 'M86 62Q80 80 64 80L54 80Q72 76 86 62Z') + C(36, 70, 3, '#fff', sw(1.8)) + C(50, 70, 3, '#fff', sw(1.8)) + C(64, 70, 3, '#fff', sw(1.8)) + P('M8 86Q18 80 28 86Q38 92 50 86Q62 80 72 86Q82 92 92 86L92 92L8 92Z', '#5fc9e8')],
    ['fish', 'Fish', () => { const c = '#ff9f3d'; return S('M70 50L92 32Q96 50 92 68Z', dk(c, 0.1)) + S('M10 50Q24 20 54 22Q76 26 78 50Q76 74 54 78Q24 80 10 50Z', c, 'M74 40Q78 50 76 60Q70 76 50 78Q66 66 74 40Z', 'M22 40Q30 28 44 26Q32 32 26 44Z') + S('M40 26Q50 10 62 24Z', dk(c, 0.1)) + L('M50 34Q56 50 50 66M60 36Q66 50 60 64', '#ffd08a', 2.4) + G(eye1(28, 46, 4), cls('lhq-blink')) + EF(26, 58, 4, 2.4, '#ff8fa3', 0.7) + L('M14 54Q18 58 22 56', INK, 2.2) + C(86, 18, 4, '#cfeeff', sw(1.8)) + C(78, 8, 2.6, '#cfeeff', sw(1.6)); }],
    ['turtle', 'Turtle', () => { const c = '#8ad16b', sh = '#3f9a52'; return S(limb(28, 72, 24, 86, 6, 5), c) + S(limb(68, 72, 74, 86, 6, 5), c) + mv(S('M82 62Q96 58 94 46Q90 38 82 44Z', c) + G(eye1(88, 50, 2.6), cls('lhq-blink')) + shut([[88, 50]], 2.6) + L('M86 56Q89 58 92 56', INK, 1.8), 'thead', 88, 50, 20, OCC) + S('M14 72Q14 34 50 32Q86 34 86 72Z', sh, 'M64 36Q86 44 86 72L72 72Q74 50 64 36Z', 'M24 56Q26 42 38 38Q30 46 28 58Z') + L('M38 36L32 72M62 36L68 72M22 54L78 54', dk(sh, 0.25), 2.2) + S(rr(10, 68, 80, 8, 4), '#c9a25a'); }],
    ['bee', 'Bee', () => {
      const y = '#ffd23f',
        body = 'M34 62Q34 38 62 38Q90 40 90 62Q90 84 62 86Q34 86 34 62Z';
      return mv(S('M52 40Q42 12 60 12Q70 16 62 40Z', '#e8f6ff', null, 'M54 34Q50 20 58 16Z') + S('M66 42Q70 12 86 18Q92 30 72 44Z', '#e8f6ff'), 'buzz', 64, 41, 32) +
        S(body, y, 'M80 44Q90 52 90 62Q90 84 62 86Q82 74 80 44Z') + F('M54 39.6L64 38.2L64 85.8L54 85.2Z', INK, 0.85) + F('M74 40.4L82 44L82 80.6L74 83.6Z', INK, 0.85) + P(body, 'none') + L('M90 62L97 62', INK, 3) +
        L('M20 42Q16 30 10 28M30 40Q32 28 40 24', INK, 2.4) + CF(10, 28, 3, INK) + CF(40, 24, 3, INK) +
        ball(26, 58, 18, 18, y) + cuteEyes(20, 56, 32, 56, 2.6, true) + shut([[20, 56], [32, 56]], 2.6) + smile(26, 64, 3, 1.8) + cheeks(15, 63, 37, 63, 3);
    }],
    ['apple', 'Apple', () => L('M50 26Q50 16 56 10', '#8a5a35', 3.6) + S('M54 20Q62 8 76 12Q68 24 54 20Z', '#5fd27a') + S('M50 26Q30 16 18 32Q8 52 22 74Q34 92 50 84Q66 92 78 74Q92 52 82 32Q70 16 50 26Z', '#ff5d5d', 'M78 34Q90 54 78 74Q66 90 50 84Q72 76 78 34Z', 'M24 40Q28 30 38 28Q30 36 28 46Z') + face2(50, 54, 3)],
    ['heart', 'Heart', () => S('M50 86C34 74 10 60 10 38C10 22 22 12 34 12C42 12 48 18 50 24C52 18 58 12 66 12C78 12 90 22 90 38C90 60 66 74 50 86Z', '#ff5d8f', 'M70 14C82 18 90 26 90 38C90 60 66 74 50 86C64 70 76 50 70 14Z', 'M18 34Q20 22 30 20Q24 28 24 38Z') + face2(50, 46, 3)],
  ];
  // v2.8.4: sixteen more, drawn from the map's own animals and things (props, defined further down: drawn when needed)
  const propSticker = (k) => () => {
    const svg = props[k],
      vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/) || [0, 100, 100],
      wd = +vb[1],
      h = +vb[2],
      sc = Math.min(1, 100 / wd, 94 / h); // (v2.11.0: wide ones, like the summit, fit too)
    const inner = svg
      .replace(/^<svg[^>]*>|<\/svg>$/g, '')
      .replace(new RegExp('<ellipse[^>]*fill="' + INK + '" stroke="none" opacity="0?\\.1[0-9]*"/>', 'g'), '') // (not its shadow)
      .replace(/<ellipse class="pr-glow"[^>]*\/>|<(ellipse|circle)[^>]*opacity="0?\.[0-3][0-9]*"[^>]*\/>/g, ''); // (nor a glow: a sticker's white edge would make it a blob)
    return G(inner, ' transform="translate(' + n(50 - (wd * sc) / 2) + ' ' + n(50 - (h * sc) / 2) + ') scale(' + n(sc) + ')"');
  };
  [['p-sheep', 'Sheep', 'meadow-sheep'], ['p-rabbit', 'Rabbit', 'meadow-rabbit'], ['p-fox', 'Fox', 'forest-fox'], ['p-owl', 'Owl', 'forest-owl'], ['p-squirrel', 'Squirrel', 'forest-squirrel'],
    ['p-mushroom', 'Mushroom', 'forest-mushroom'], ['p-crab', 'Crab', 'sands-crab'], ['p-starfish', 'Starfish', 'sands-starfish'], ['p-castle', 'Sandcastle', 'sands-castle'], ['p-shell', 'Shell', 'sands-shell'],
    ['p-cactus', 'Cactus', 'canyon-cactus'], ['p-snowman', 'Snowman', 'peak-snowman'], ['p-igloo', 'Igloo', 'peak-igloo'], ['p-balloon', 'Hot-air balloon', 'sky-balloon'], ['p-goat', 'Mountain goat', 'peak-goat'], ['p-windmill', 'Windmill', 'meadow-windmill'],
  ].forEach(([id, name, k]) => STK.push([id, name, propSticker(k)]));
  // v2.11.0: more of the map's things as stickers, so every game finished the first time can bring one
  [['p-flowerpink', 'Pink flower', 'meadow-flower-pink'], ['p-appletree', 'Apple tree', 'meadow-tree'], ['p-cottage', 'Cottage', 'meadow-cottage'], ['p-pond', 'Pond', 'meadow-pond'], ['p-berrybush', 'Berry bush', 'meadow-bush'],
    ['p-pine', 'Pine tree', 'forest-pine'], ['p-oak', 'Oak tree', 'forest-oak'], ['p-deer', 'Deer', 'forest-deer'], ['p-berries', 'Berries', 'forest-berries'], ['p-bigtree', 'Big old tree', 'forest-bigtree'], ['p-log', 'Log', 'forest-log'], ['p-fern', 'Fern', 'forest-fern'],
    ['p-lighthouse', 'Lighthouse', 'sands-lighthouse'], ['p-umbrella', 'Beach umbrella', 'sands-umbrella'],
    ['p-mesa', 'Mesa', 'canyon-mesa'], ['p-lantern', 'Desert lantern', 'canyon-lantern'], ['p-desertflower', 'Desert flower', 'canyon-flower'], ['p-lizard', 'Lizard', 'canyon-lizard'], ['p-tumbleweed', 'Tumbleweed', 'canyon-tumbleweed'], ['p-arch', 'Rock arch', 'canyon-arch'], ['p-dune', 'Dune', 'canyon-dune'],
    ['p-glowshroom', 'Glowing mushroom', 'starry-mushroom'], ['p-crystal', 'Crystal', 'starry-crystal'], ['p-starlantern', 'Star lantern', 'starry-lantern'], ['p-nightowl', 'Night owl', 'starry-owl'], ['p-observatory', 'Observatory', 'starry-observatory'], ['p-starpond', 'Starry pond', 'starry-pond'],
    ['p-island', 'Floating island', 'sky-island'], ['p-skycastle', 'Sky castle', 'sky-castle'], ['p-airship', 'Airship', 'sky-airship'],
    ['p-icecrystal', 'Ice crystal', 'peak-crystal'], ['p-flag', 'Summit flag', 'peak-flag'], ['p-cabin', 'Mountain cabin', 'peak-cabin'], ['p-summit', 'The summit', 'peak-summit'], ['p-snowpine', 'Snowy pine', 'peak-pine'],
  ].forEach(([id, name, k]) => STK.push([id, name, propSticker(k)]));
  // v2.11.1: thirty-five new drawings for the bonus stickers (food, animals, nature, space and everyday things)
  const tent8 = (c, d, w) => DL(d, c, w || 7);
  // a waffle's criss-cross lines, kept inside a triangle (slope ±m, every gap px)
  const waffle = (T, m, gap) => {
    let d = '';
    [m, -m].forEach((sl) => {
      for (let c = -120; c <= 220; c += gap) {
        const pts = [];
        T.forEach((a, i) => {
          const b = T[(i + 1) % 3],
            dx = b[0] - a[0],
            dy = b[1] - a[1],
            den = dy - sl * dx;
          if (Math.abs(den) < 1e-9) return;
          const t = (sl * (a[0] - 50) + c - a[1]) / den; // (the line y = sl·(x − 50) + c)
          if (t > 0.001 && t < 0.999) pts.push([a[0] + t * dx, a[1] + t * dy]);
        });
        if (pts.length === 2) d += 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]) + 'L' + n(pts[1][0]) + ' ' + n(pts[1][1]);
      }
    });
    return d;
  };
  [
    ['d-dates', 'Dates', () => L('M50 8Q47 18 50 26', '#6b8a3a', 3.4) + L('M50 26L38 36M50 26L62 34M50 26L30 56M50 26L50 52M50 26L70 54M50 26L42 72M50 26L60 72', '#8a6a3a', 2) +
      [[38, 42], [62, 40], [30, 62], [50, 58], [70, 60], [41, 80], [60, 79]].map(([x, y]) => ball(x, y, 9, 12.5, '#9a4f2c', { hlo: 0.45 })).join('') + S('M50 24Q38 14 28 20Q40 28 50 24Z', '#7fbf4a') + S('M50 24Q62 12 72 18Q60 28 50 24Z', '#5fae3a')],
    ['d-melon', 'Watermelon', () => S('M6 34A44 44 0 0 0 94 34Z', '#4caf50') + F('M12 34A38 38 0 0 0 88 34Z', '#fff3df') + S('M16 34A34 34 0 0 0 84 34Z', '#ff5d6c', 'M84 34A34 34 0 0 1 50 68Q74 58 80 34Z') +
      [[30, 46], [44, 52], [58, 52], [70, 44], [38, 60], [62, 60]].map(([x, y]) => EF(x, y, 1.8, 3, INK)).join('') + cuteEyes(42, 40, 58, 40, 2.4) + smile(50, 45, 2.6, 1.8)],
    ['d-orange', 'Orange', () => ball(50, 56, 34, 32, '#ffa23d') + [[34, 46], [62, 40], [68, 64], [40, 72], [54, 78]].map(([x, y]) => CF(x, y, 1.2, '#e07f1a')).join('') + L('M50 24Q50 16 54 12', '#7a5230', 3.2) + S('M52 22Q64 8 78 14Q68 26 52 22Z', '#5fd27a') + face2(50, 56, 3.2)],
    ['d-strawberry', 'Strawberry', () => S('M50 92C30 78 14 58 18 42Q24 26 50 30Q76 26 82 42Q86 58 50 92Z', '#ff4f5e', 'M80 42Q86 60 50 92Q72 70 74 44Z', 'M26 46Q28 36 38 34Q30 40 30 50Z') +
      [[32, 52], [44, 46], [58, 46], [70, 54], [38, 66], [52, 62], [64, 68], [48, 78]].map(([x, y]) => EF(x, y, 1.4, 2.2, '#ffe066')).join('') + S('M28 34L38 22L45 30L50 16L55 30L62 22L72 34Q50 42 28 34Z', '#5fd27a') + L('M50 16L50 8', '#3f9a52', 3) + face2(50, 54, 2.4)],
    ['d-honey', 'Honey pot', () => ball(50, 62, 32, 28, '#e8a23a', { hlo: 0.5 }) + S(rr(22, 30, 56, 12, 6), '#c97f22') + S('M24 40Q26 50 32 48Q34 58 40 54Q44 62 48 54Q54 60 58 52Q64 58 68 48Q74 50 76 40Z', '#ffd23f') +
      L('M68 32L86 10', '#b8834a', 4) + ball(86, 10, 4, 4, '#b8834a', { hl: false }) + face2(50, 70, 3)],
    ['d-cupcake', 'Cupcake', () => S('M26 56L74 56L66 92L34 92Z', '#5fb2ff', 'M62 56L74 56L66 92L58 92Z') + L('M38 58L41 90M50 58L50 90M62 58L59 90', dk('#5fb2ff', 0.2), 2) + S(cloudD(50, 60, 56, 26, 3), '#ffb3d1') + S(cloudD(50, 40, 34, 16, 2), '#ffc8de') +
      ball(50, 20, 7, 7, '#ff3d55') + L('M50 13Q52 6 58 5', '#3f9a52', 2) + [[34, 46, '#ffe066'], [44, 38, '#5fd27a'], [60, 44, '#7fd8ff'], [68, 52, '#ffe066'], [40, 52, '#b48cff']].map(([x, y, c]) => F(rr(x - 3, y - 1.2, 6, 2.4, 1.2), c)).join('')],
    ['d-icecream', 'Ice cream', () => S('M32 52L68 52L50 96Z', '#e8b26a', 'M60 52L68 52L50 96Z') + L(waffle([[32, 52], [68, 52], [50, 96]], 1.3, 9), dk('#e8b26a', 0.3), 1.6) + P('M32 52L68 52L50 96Z', 'none') + ball(50, 48, 22, 15, '#8ff0c8') + ball(50, 28, 18, 16, '#ff9fc4') + face2(50, 28, 2.4) + CF(42, 14, 1.4, '#fff') + F(rr(56, 16, 5, 2, 1), '#ffe066')],
    ['d-whale', 'Whale', () => S('M84 50Q94 32 98 38Q92 48 98 60Q92 64 84 58Z', '#4f8ae8') + S('M8 60Q10 32 46 32Q80 32 86 58Q86 78 54 80Q18 82 8 60Z', '#5f9fff', 'M86 58Q86 78 54 80Q76 70 80 52Z') + F('M14 66Q40 80 74 72Q60 82 40 80Q20 78 14 66Z', '#cfe6ff') +
      L('M44 30Q40 18 32 14M46 30Q46 16 46 10M48 30Q54 18 62 14', '#7fd8ff', 3) + cuteEyes(30, 52, 44, 52, 2.8) + smile(37, 60, 4, 2) + cheeks(24, 60, 50, 60, 3)],
    ['d-octopus', 'Octopus', () => ['M28 56Q18 70 26 84', 'M38 60Q34 76 40 90', 'M50 62Q50 78 50 92', 'M62 60Q66 76 60 90', 'M72 56Q82 70 74 84'].map((d) => tent8('#b48cff', d)).join('') + ball(50, 40, 30, 28, '#c48cff') + face2(50, 44, 3.2) + CF(36, 26, 2.4, '#e6d4ff') + CF(66, 30, 1.8, '#e6d4ff')],
    ['d-penguin', 'Penguin', () => EF(38, 92, 9, 4, '#ff9f1c') + EF(62, 92, 9, 4, '#ff9f1c') + S('M20 56Q14 70 22 74Q28 66 26 56Z', '#3a3f52') + S('M80 56Q86 70 78 74Q72 66 74 56Z', '#3a3f52') + ball(50, 56, 28, 36, '#3a3f52', { hlo: 0.3 }) + EF(50, 64, 18, 26, '#ffffff') + E(50, 64, 18, 26, 'none') +
      ball(50, 40, 15, 13, '#ffffff', { sh: false, hl: false }) + cuteEyes(44, 38, 56, 38, 2.6) + P('M45 45L55 45L50 52Z', '#ffb23d') + cheeks(38, 46, 62, 46, 2.6)],
    ['d-dolphin', 'Dolphin', () => S('M80 54Q88 38 98 36Q94 46 97 56Q90 53 84 59Z', '#5f9fd6') + S('M48 36Q54 20 66 17Q62 28 63 36Z', '#5f9fd6') +
      S('M5 62Q8 55 18 53Q30 34 56 34Q78 35 87 50Q88 56 84 59Q74 57 66 63Q52 74 30 72Q12 70 5 62Z', '#7fb8e6', 'M87 50Q88 56 84 59Q74 57 66 63Q52 74 30 72Q56 64 72 48Z') + F('M9 64Q28 69 50 66Q38 73 26 72Q14 70 9 64Z', '#e6f4ff') + S('M38 60Q46 60 52 64Q46 70 36 74Q38 66 38 60Z', '#5f9fd6') +
      cuteEyes(24, 52, 24, 52, 2.6) + L('M7 62Q13 64 19 61', INK, 2) + EF(28, 59, 3.4, 2, '#ff8fa3', 0.6) + CF(78, 18, 2.6, '#cfeeff') + CF(86, 9, 1.8, '#cfeeff')],
    ['d-frog', 'Frog', () => EF(28, 86, 12, 5, '#3f9a52') + EF(72, 86, 12, 5, '#3f9a52') + ball(50, 62, 36, 26, '#5fd27a') + ball(32, 36, 12, 12, '#5fd27a', { sh: false }) + ball(68, 36, 12, 12, '#5fd27a', { sh: false }) +
      C(32, 36, 7, '#fff', sw(2)) + C(68, 36, 7, '#fff', sw(2)) + CF(33, 37, 3.6, INK) + CF(69, 37, 3.6, INK) + CF(34, 35, 1.2, '#fff') + CF(70, 35, 1.2, '#fff') + L('M30 60Q50 76 70 60', INK, 2.6) + cheeks(22, 58, 78, 58, 4.4)],
    ['d-snail', 'Snail', () => S('M8 84Q12 70 26 72L82 76Q92 84 80 88L18 90Q8 90 8 84Z', '#ffd9a6', null, 'M20 78Q40 76 70 79Q40 80 20 80Z') + S('M20 76Q14 56 22 44Q28 38 32 46Q30 60 32 74Z', '#ffd9a6') +
      L('M22 44Q16 30 12 26M26 44Q28 30 32 24', INK, 2.2) + CF(12, 26, 2.8, INK) + CF(32, 24, 2.8, INK) + cuteEyes(22, 54, 30, 54, 1.8) + L('M22 62Q26 64 30 62', INK, 1.8) + ball(60, 54, 26, 26, '#e8a26a') + L('M60 54Q66 50 66 58Q64 66 56 66Q46 64 46 54Q48 40 62 38Q78 40 80 56', dk('#e8a26a', 0.35), 2.6)],
    ['d-panda', 'Panda', () => ball(24, 26, 11, 11, '#3a3f52', { hl: false }) + ball(76, 26, 11, 11, '#3a3f52', { hl: false }) + ball(50, 56, 36, 32, '#ffffff', { shc: '#e3e1ea' }) +
      E(36, 52, 7.5, 10, '#3a3f52', ' transform="rotate(30 36 52)"') + E(64, 52, 7.5, 10, '#3a3f52', ' transform="rotate(-30 64 52)"') + CF(37, 51, 2.6, '#fff') + CF(63, 51, 2.6, '#fff') + E(50, 64, 5, 3.6, INK) + L('M44 72Q50 76 56 72', INK, 2.2) + cheeks(28, 68, 72, 68, 4)],
    ['d-lion', 'Lion cub', () => P(raysD(50, 52, 28, 44, 14, 22), '#e8902a') + ball(50, 52, 30, 28, '#ffc96a') + ball(26, 30, 8, 8, '#ffc96a', { hl: false }) + ball(74, 30, 8, 8, '#ffc96a', { hl: false }) +
      EF(50, 64, 13, 9, '#fff3d6') + P('M45 58L55 58L50 64Z', '#8a4b2a') + L('M50 64L50 68M50 68Q46 72 42 70M50 68Q54 72 58 70', INK, 2) + cuteEyes(40, 48, 60, 48, 3) + L('M30 64L40 64M30 70L40 68M70 64L60 64M70 70L60 68', INK, 1.4)],
    ['d-hedgehog', 'Hedgehog', () => P('M10 76L8 62L16 64L14 48L24 54L26 38L34 46L40 30L46 42L54 28L58 42L66 32L68 46L76 40L76 54L84 52L80 66L88 72Q60 82 10 76Z', '#8a5a35') + S('M60 56Q84 52 94 70Q86 80 64 80Q52 74 60 56Z', '#ffe0b0') +
      ball(94, 70, 4, 4, INK, { hl: false, sh: false }) + cuteEyes(76, 62, 76, 62, 2.6) + EF(70, 72, 3.6, 2.2, '#ff8fa3', 0.6) + EF(30, 82, 6, 3.6, '#7a5230') + EF(64, 84, 6, 3.6, '#7a5230')],
    ['d-duck', 'Duck', () => L('M8 84Q30 78 50 84Q70 90 92 84', '#5fb2ff', 3.4) + S('M20 70Q22 52 50 54Q82 54 86 66Q80 84 50 84Q22 84 20 70Z', '#ffe066', 'M86 66Q80 84 50 84Q72 76 80 60Z') + S('M50 62Q60 56 76 60Q74 70 62 74Q54 74 50 62Z', '#ffd23f') + L('M58 64Q64 66 70 64', dk('#ffd23f', 0.3), 1.6) +
      ball(34, 38, 17, 16, '#ffe066') + P('M14 40Q8 44 14 48L24 46Q20 40 14 40Z', '#ff9f1c') + cuteEyes(32, 34, 32, 34, 2.6) + EF(38, 44, 3.4, 2, '#ff8fa3', 0.6) + L('M36 20Q40 14 46 18', INK, 2.4)],
    ['d-parrot', 'Parrot', () => L('M10 74L90 70', '#9a6b44', 6) + S('M54 64Q60 84 56 96L48 96Q50 82 46 66Z', '#5fb2ff') + ball(50, 50, 18, 24, '#ff5d5d') + S('M56 40Q74 50 66 72Q58 66 56 50Z', '#4caf50') + ball(48, 24, 15, 14, '#ff5d5d') +
      S('M34 20Q24 22 26 32Q30 30 36 30Z', '#ffd23f') + C(48, 22, 5, '#fff', sw(2)) + CF(49, 22, 2.4, INK) + EF(42, 74, 3, 3, '#ffb23d') + EF(54, 74, 3, 3, '#ffb23d') + L('M46 8Q50 2 56 6M50 10Q56 4 60 10', '#ff5d5d', 3)],
    ['d-ladybird', 'Ladybird', () => L('M30 30Q22 18 16 18M70 30Q78 18 84 18', INK, 2.6) + CF(16, 18, 3, INK) + CF(84, 18, 3, INK) + ball(50, 34, 20, 14, '#3a3f52', { hl: false }) + CF(42, 32, 3, '#fff') + CF(58, 32, 3, '#fff') + CF(42, 33, 1.4, INK) + CF(58, 33, 1.4, INK) +
      ball(50, 60, 34, 32, '#f04848') + L('M50 30L50 92', INK, 2.4) + [[34, 50, 5], [66, 50, 5], [30, 70, 4.4], [70, 70, 4.4], [42, 82, 3.6], [58, 82, 3.6]].map(([x, y, r]) => CF(x, y, r, '#3a3f52')).join('')],
    ['d-snowflake', 'Snowflake', () => [0, 60, 120].map((a) => G(DL('M50 8L50 92', '#bfefff', 6) + DL('M50 24L40 14M50 24L60 14M50 76L40 86M50 76L60 86', '#bfefff', 4.4), ' transform="rotate(' + a + ' 50 50)"')).join('') + ball(50, 50, 9, 9, '#e8fbff', { sh: false }) + F(star4(78, 20, 6), '#fff')],
    ['d-sunflower', 'Sunflower', () => L('M50 60Q48 80 50 96', '#45b45e', 5) + S('M50 82Q30 72 22 80Q34 92 50 86Z', '#5fd27a') + Array.from({ length: 12 }, (_, i) => E(50, 22, 7, 15, '#ffd23f', ' transform="rotate(' + i * 30 + ' 50 42)"')).join('') +
      ball(50, 42, 15, 15, '#8a5a35', { hlo: 0.3 }) + [[44, 36], [52, 34], [58, 42], [44, 46], [52, 48]].map(([x, y]) => CF(x, y, 1.4, '#5a3a20')).join('') + face2(50, 42, 1.8)],
    ['d-tulip', 'Tulip', () => L('M50 50Q52 74 50 96', '#45b45e', 5) + S('M50 92Q22 82 24 54Q38 66 50 80Z', '#5fd27a') + S('M50 92Q80 80 74 58Q62 72 52 82Z', '#4caf50') +
      S('M28 22Q32 54 50 58Q68 54 72 22L62 32L50 16L38 32Z', '#ff6b9a', 'M72 22Q68 54 50 58Q64 46 62 32Z', 'M32 30Q34 44 40 50Q34 42 34 30Z')],
    ['d-acorn', 'Acorn', () => ball(50, 62, 24, 28, '#c9834a') + S('M22 46Q24 26 50 24Q76 26 78 46Q50 54 22 46Z', '#8a5a35') + L('M30 34L42 46M40 28L56 46M52 26L66 44M28 42L36 30M66 30L58 48', dk('#8a5a35', 0.3), 1.6) + L('M50 24Q50 14 56 10', '#7a5230', 3.6) + face2(50, 66, 2.8)],
    ['d-leaf', 'Autumn leaf', () => S('M50 8Q88 28 82 62Q74 88 50 92Q26 88 18 62Q12 28 50 8Z', '#ff8a3d', 'M82 62Q74 88 50 92Q70 76 74 44Z', 'M26 50Q26 30 40 20Q30 34 32 52Z') + L('M50 12L50 98M50 34L32 24M50 34L68 24M50 52L28 42M50 52L72 42M50 70L30 62M50 70L70 62', '#d85a1a', 2)],
    ['d-raindrop', 'Raindrop', () => S('M50 6Q80 46 78 64Q76 90 50 92Q24 90 22 64Q20 46 50 6Z', '#5fb2ff', 'M78 64Q76 90 50 92Q70 80 70 58Z', 'M34 52Q36 36 44 26Q38 42 38 56Z') + face2(50, 64, 3)],
    ['d-rocket', 'Rocket', () => S('M36 70Q44 92 50 96Q56 92 64 70Z', '#ffb23d') + F('M42 70Q46 84 50 88Q54 84 58 70Z', '#ffe066') + S('M34 50L18 76L34 70Z', '#ff5d5d') + S('M66 50L82 76L66 70Z', '#ff5d5d') +
      S('M50 6Q72 24 68 72L32 72Q28 24 50 6Z', '#f3f3f7', 'M50 6Q72 24 68 72L60 72Q64 30 50 6Z') + C(50, 38, 9, '#7fd8ff', sw(3)) + F('M45 34Q47 30 51 30Q47 34 47 38Z', '#fff') + S(rr(44, 66, 12, 8, 3), '#ff5d5d')],
    ['d-planet', 'Ringed planet', () => DL('M6 56A44 13 0 0 1 94 56', '#ffd23f', 6) + ball(50, 50, 28, 28, '#ff9fc4') + L('M28 40Q50 34 72 42M24 56Q50 50 76 58', dk('#ff9fc4', 0.15), 3) + DL('M6 56A44 13 0 0 0 94 56', '#ffd23f', 6) + face2(50, 50, 2.6) + P(star5(16, 20, 6), '#fff3b0', sw(2)) + P(star5(84, 84, 5), '#fff3b0', sw(2))],
    ['d-comet', 'Shooting star', () => ['#ff6b6b', '#ffb43d', '#5fd27a', '#5fb2ff'].map((c, i) => L('M' + (12 + i * 2) + ' ' + (92 - i * 10) + 'Q36 ' + (70 - i * 8) + ' ' + (52 + i * 2) + ' ' + (54 - i * 6), c, 5)).join('') + S(star5(64, 38, 30, 14), '#ffd23f', null, star5(56, 30, 6, 3)) + face2(64, 40, 2.6)],
    ['d-plane', 'Paper plane', () => L('M8 82Q22 74 18 66M26 90Q36 86 34 78', '#9fd8ff', 2.4) + P('M8 46L92 12L56 88L44 60Z', '#ffffff') + P('M92 12L44 60L38 80L50 64Z', '#cfe6ff') + L('M92 12L44 60', INK, 2)],
    ['d-gem', 'Gem', () => S('M18 36L34 14L66 14L82 36L50 90Z', '#7fe3ff', 'M66 14L82 36L50 90Z') + F('M18 36L82 36L50 90Z', '#5fc9e8', 0.6) + L('M18 36L82 36M34 14L42 36L50 90M66 14L58 36L50 90M42 36L50 14L58 36', '#2f9ac0', 1.8) + P('M18 36L34 14L66 14L82 36L50 90Z', 'none') + F('M38 18L46 18L40 32L32 32Z', '#fff', 0.7) + F(star4(64, 26, 5), '#fff')],
    ['d-trophy', 'Trophy', () => S(rr(28, 84, 44, 10, 3), '#8a5a35') + S(rr(36, 76, 28, 10, 2), GOLD) + S(rr(44, 60, 12, 18, 2), GOLD) + L('M24 24Q8 26 12 40Q16 52 32 50M76 24Q92 26 88 40Q84 52 68 50', '#e0a21f', 5) +
      S('M22 16L78 16Q78 60 50 64Q22 60 22 16Z', '#ffc83d', 'M64 16L78 16Q78 60 50 64Q66 52 64 16Z', 'M30 22Q30 40 38 50Q32 40 32 22Z') + P(star5(50, 36, 10), '#fff3b0', sw(2))],
    ['d-prayermat', 'Prayer mat', () => G(S(rr(26, 8, 48, 84, 4), '#2f9a6a') + F(rr(31, 13, 38, 74, 2), '#3fb47c') + S('M36 46Q36 26 50 20Q64 26 64 46L64 76L36 76Z', '#ffd23f') + F('M40 48Q40 32 50 26Q60 32 60 48L60 72L40 72Z', '#c9363e') +
      L('M36 82L64 82M36 86L64 86', '#ffd23f', 2) + L('M30 92L30 98M38 92L38 98M46 92L46 98M54 92L54 98M62 92L62 98M70 92L70 98', '#ffd23f', 2) + F(star5(50, 40, 5), '#ffd23f'), ' transform="rotate(-8 50 50)"')],
    ['d-teapot', 'Teapot', () => L('M42 22Q36 14 42 6M54 22Q60 14 54 6', '#cfd8e8', 2.6) + L('M74 48Q92 46 88 62Q84 72 74 70', '#3fa596', 5) + S(limb(26, 62, 10, 40, 5.5, 3.6), '#5fc9b6') + ball(48, 62, 30, 26, '#5fc9b6') +
      S('M28 40Q48 30 68 40Z', '#3fa596') + ball(48, 30, 5, 5, '#ffd23f') + L('M24 74Q48 84 72 74', '#ffffff', 3) + face2(48, 58, 2.8)],
    ['d-backpack', 'Backpack', () => L('M38 26Q38 10 50 10Q62 10 62 26', '#c9483a', 5) + S(rr(24, 24, 52, 68, 16), '#ff7a59', rr(60, 24, 16, 68, 8)) + S(rr(32, 58, 36, 26, 9), '#e85a3e') + L('M32 68L68 68', '#ffd23f', 2.4) + CF(50, 68, 2.4, '#ffd23f') +
      F(rr(30, 30, 6, 22, 3), '#fff', 0.35)],
    ['d-crayons', 'Crayons', () => [[-22, '#5fb2ff'], [0, '#ff5d6c'], [22, '#5fd27a']].map(([a, c]) => G(S('M44 30L56 30L56 92L44 92Z', c) + S('M44 30L50 10L56 30Z', '#fff3df') + F('M47.4 18L50 10L52.6 18Z', c) + F(rr(44, 46, 12, 4, 0), dk(c, 0.25)) + F(rr(44, 76, 12, 4, 0), dk(c, 0.25)) + P('M44 30L56 30L56 92L44 92Z', 'none'), ' transform="rotate(' + a + ' 50 92)"')).join('')],
  ].forEach(([id, name, f]) => STK.push([id, name, f]));
  // (v2.11.0) the stickers from here on are bonus ones (`fill`): one comes when a game finished the first time brought
  // nothing else; the first 40 stay the surprise gifts. Every sticker also has a gold and a shimmer (rainbow foil) edition
  const FIRST_STK = 40;
  const STICKERS = STK.map((s, j) => Object.assign({ id: s[0], name: s[1] }, j >= FIRST_STK ? { fill: true } : {}));
  const lc1 = (t) => t[0].toLowerCase() + t.slice(1);
  STK.slice().forEach((s) =>
    [['gold', 'Gold '], ['holo', 'Shimmer ']].forEach(([foil, nm]) => {
      STK.push([foil + '-' + s[0], nm + lc1(s[1]), s[2]]);
      STICKERS.push({ id: foil + '-' + s[0], name: nm + lc1(s[1]), fill: true, foil, of: s[0] });
    }),
  );
  // stickers stay still (only buddies move): drop the flapping, blinking and swaying from their art
  // (v2.12.7) every motion stripped (a spinning windmill's blades turned away from the sticker's white edge, which is a
  // still copy); the hidden shut eyes stay hidden by their display attribute
  const stillArt = (m) => m.replace(/ class="(?:lhq-(?!art\b)[a-z-]+|pr-[a-z-]+|cf-[a-z-]+|wglow)"/g, '').replace(PIVOT, '');
  /* Star badges: one for every 100 stars, each its own color. Earned, never given at random. */
  const BADGE_C = ['#d9905a', '#b9c6d8', '#ffc83d', '#5fd27a', '#5fb2ff']; // 100 … 500 (the Juz has 505 stars)
  const badgeArt = (m, c) =>
    P('M36 56L26 94L37 88L45 97L52 60Z', '#ff5d6c') + P('M64 56L74 94L63 88L55 97L48 60Z', '#5fb2ff') +
    ball(50, 44, 36, 36, c) + C(50, 44, 27, lt(c, 0.45), sw(2)) +
    P(star5(50, 31, 8.5, 3.8), '#fff', sw(2)) +
    '<text x="50" y="59" text-anchor="middle" font-family="\'Baloo 2\', ui-rounded, system-ui, sans-serif" font-weight="800" font-size="' + (m >= 1000 ? 17 : 21) + '" fill="#2b2340" stroke="none">' + m + '</text>';
  const BADGES = BADGE_C.map((c, j) => ({ id: 'stars' + (j + 1) * 100, name: (j + 1) * 100 + ' stars', stars: (j + 1) * 100, c, badge: true }));
  /* World badges (v2.11.1): a crest for each world memorized (every sūrah's Stepping Stones), in the world's own sky
     and ground, its emblem in the middle, a gold rim and the world's number on a ribbon. */
  const WORLD_BADGE_NAMES = ['First Steps', 'Little Treasures', 'Shining Sands', 'Sun & Moon', 'Starry Path', 'Sky Kingdom', 'The Great Climb'];
  WORLD_BADGE_NAMES.forEach((nm, wi) => BADGES.push({ id: 'world' + (wi + 1), name: nm, world: wi + 1, badge: true }));
  BADGES.push({ id: 'world8', name: 'The Hidden Garden', world: 8, badge: true }); // (v2.12.0)
  // (v2.13.0) streak badges, rare: 30 and 100 days in a row on the trail (the best streak counts)
  BADGES.push({ id: 'streak30', name: '30 days in a row', streak: 30, badge: true }, { id: 'streak100', name: '100 days in a row', streak: 100, badge: true });
  const STREAK_C = { 30: '#ff7a3d', 100: '#7a5cd6' };
  // a gold rosette, ribbons, the badge's colour inside, a flame and the number of days
  const streakBadgeArt = (d) => {
    const c = STREAK_C[d],
      ros = 'M' + [...Array(32).keys()].map((i) => { const a = (i * Math.PI) / 16 - Math.PI / 2, r = i % 2 ? 34.5 : 39; return n(50 + r * Math.cos(a)) + ' ' + n(44 + r * Math.sin(a)); }).join('L') + 'Z';
    return P('M34 60L24 96L36 90L44 99L50 64Z', c) + P('M66 60L76 96L64 90L56 99L50 64Z', dk(c, 0.18)) +
      S(ros, GOLD, null, null, sw(2)) + ball(50, 44, 29, 29, c) + C(50, 44, 24, 'none', ' stroke="' + lt(c, 0.5) + '" stroke-width="1.8"') +
      S('M50 16Q63 28 59 40Q66 37 65 29Q74 42 67 52Q61 59 50 59Q39 59 34 51Q29 41 39 31Q40 39 46 41Q41 28 50 16Z', '#ffb02e', 'M60 33Q74 42 67 52Q61 59 52 59Q66 50 60 33Z') +
      F('M50 34Q57 42 55 48Q53 55 50 55Q45 55 44 50Q43 44 47 40Q48 45 51 45Q47 39 50 34Z', '#fff3b0') +
      S(rr(33, 58, 34, 13, 6), '#fffaf0', null, null, sw(1.8)) +
      '<text x="50" y="68.6" text-anchor="middle" font-family="\'Baloo 2\', ui-rounded, system-ui, sans-serif" font-weight="800" font-size="' + (d >= 100 ? 11.5 : 12.5) + '" fill="#2b2340" stroke="none">' + d + '</text>';
  };
  const GARDEN_PAL = { sky: ['#ffe2a8', '#d9f5e4'], ground: ['#9fe08a', '#4fb06a'], accent: '#2fb89a' };
  const CREST = 'M50 8L84 20Q86 60 50 92Q14 60 16 20Z',
    CREST_IN = 'M50 15.5L77.4 25.4Q78 57.6 50 83.6Q22 57.6 22.6 25.4Z';
  const WORLD_EMBLEM = [
    () => propSticker('meadow-sheep')(),
    () => propSticker('forest-owl')(),
    () => propSticker('sands-castle')(),
    () => propSticker('canyon-camel')(),
    () => S(crescent(46, 52, 32, 32, -20, 14), '#ffe27a') + face2(34, 58, 2.6) + P(star5(76, 30, 9), '#fff3b0', sw(2)) + P(star5(80, 62, 6), '#fff3b0', sw(2)) + F(star4(60, 16, 6), '#fff'),
    () => propSticker('sky-balloon')(),
    () => propSticker('peak-summit')(),
    // the Hidden Garden: its arched gate, a lantern hanging in it, roses either side
    () => S('M18 94L18 46Q18 14 50 10Q82 14 82 46L82 94Z', '#f5e6c8', 'M66 14Q82 22 82 46L82 94L72 94L72 46Q72 26 66 14Z') + F('M28 94L28 50Q28 26 50 22Q72 26 72 50L72 94Z', '#7fd0a8') + P('M28 94L28 50Q28 26 50 22Q72 26 72 50L72 94', 'none') +
      L('M50 22L50 36', INK, 2) + S('M43 40Q50 33 57 40Z', GOLD) + S(rr(44, 40, 12, 15, 4), '#fff3b0') + F('M50 52Q46 48 49 44Q50 47 51 44Q54 48 50 52Z', '#ff9f1c') + S(rr(43, 55, 14, 3.6, 1.8), GOLD) +
      S(cloudD(14, 94, 26, 18, 3), '#4fb06a') + S(cloudD(86, 94, 26, 18, 3), '#4fb06a') + [[8, 84], [18, 80], [82, 82], [92, 86]].map(([x, y]) => CF(x, y, 3, '#ff5d7a')).join(''),
  ];
  const EMBLEM_AT = { 6: ' transform="translate(28.5 21) scale(.43)"' }; // (the summit is wide: smaller, so it stays inside the crest)
  const worldBadgeArt = (wi) => {
    const w = WORLDS[wi] || GARDEN_PAL;
    return S(CREST, GOLD, 'M50 8L84 20Q86 60 50 92Q72 60 72 22Z', 'M22 24L48 14L24 30Z') +
      F(CREST_IN, w.sky[1]) + F('M50 15.5L77.4 25.4Q77.6 34 76.6 40Q50 30 23.4 40Q22.4 34 22.6 25.4Z', w.sky[0]) + F('M23.4 56Q50 44 76.6 56Q72 70 50 83.6Q28 70 23.4 56Z', w.ground[1]) + F('M28 64Q50 54 72 64Q66 74 50 83.6Q34 74 28 64Z', w.ground[0], 0.7) + P(CREST_IN, 'none', sw(2)) +
      G(WORLD_EMBLEM[wi](), EMBLEM_AT[wi] || ' transform="translate(24.5 19) scale(.51)"') +
      S('M30 71L70 71L65 79.5L70 88L30 88L35 79.5Z', w.accent, 'M33.8 82L66.2 82L70 88L30 88Z') +
      '<text x="50" y="84.2" text-anchor="middle" font-family="\'Baloo 2\', ui-rounded, system-ui, sans-serif" font-weight="800" font-size="12" fill="#fff" stroke="#2b2340" stroke-width="2.6" paint-order="stroke">' + (wi + 1) + '</text>' +
      P(star5(50, 9, 8, 3.8), '#fff3b0', sw(2));
  };
  /* Special days (v2.9.0): one sticker each, given on the day (never at random): Ramadan, the two Eids, Jumuʿah. */
  const SEASON_ART = {
    ramadan: () =>
      S(crescent(40, 46, 30, 30, -18, 12), '#ffd84d') + L('M30 54Q34 58 38 54', INK, 2.2) + EF(26, 62, 3.6, 2.2, '#ff8fa3', 0.6) +
      L('M72 8L72 30', INK, 2.4) + S('M62 34Q72 26 82 34L80 38L64 38Z', '#e8a23a') + S('M64 38L80 38Q86 54 80 70L64 70Q58 54 64 38Z', '#ffcf5a', null, 'M66 42Q63 54 66 66Q63 54 66 42Z') +
      F('M67 44Q72 41 77 44L77 64Q72 67 67 64Z', '#fff6c8', 0.9) + S(rr(62, 70, 20, 6, 2.4), '#e8a23a') + P(star5(20, 22, 6), '#fff3b0', sw(2)) + P(star5(84, 84, 5), '#fff3b0', sw(2)),
    eid: () =>
      [[34, 40, '#ff6b6b'], [66, 36, '#5fb2ff'], [50, 28, '#ffd23f']].map(([x, y, c]) => L('M' + x + ' ' + (y + 22) + 'Q' + (x + 4) + ' ' + (y + 40) + ' 50 92', INK, 1.8) + ball(x, y, 15, 19, c) + P('M' + (x - 3) + ' ' + (y + 19) + 'L' + (x + 3) + ' ' + (y + 19) + 'L' + x + ' ' + (y + 24) + 'Z', c, sw(1.6))).join('') +
      P(star5(16, 18, 6), '#ffd23f', sw(2)) + P(star5(86, 64, 5), '#ff8fcf', sw(2)),
    'eid-adha': () => {
      const w = '#f6f3ee';
      return L('M36 70L34 92M48 72L48 92M62 72L62 92M74 70L76 92', '#5a4a52', 4.4) +
        S(cloudD(56, 62, 50, 30, 7), w) + ball(26, 52, 12, 13, '#5a4a52', { hl: false }) + EF(17, 46, 6, 3.4, '#5a4a52') + cuteEyes(22, 50, 31, 50, 2.2) + EF(26, 58, 3.4, 2, '#ff8fa3', 0.7) +
        S('M36 58Q42 52 46 60Q42 66 36 58Z', '#ff5d6c') + S('M46 60Q52 52 56 58Q52 66 46 60Z', '#ff5d6c') + C(46, 60, 3, '#ff8f9a', sw(1.8)) + P(star5(80, 22, 6), '#ffd23f', sw(2));
    },
    jumuah: () =>
      S(rr(22, 10, 56, 80, 6), '#3fae6a', rr(62, 10, 16, 80, 6)) + S('M32 84L32 40Q32 24 50 20Q68 24 68 40L68 84Z', '#2f8a53') + P('M38 78L38 42Q38 30 50 27Q62 30 62 42L62 78Z', 'none', ' stroke="#ffd23f" stroke-width="2.2"') +
      F(star4(50, 46, 5), '#ffd23f') + L('M26 92L26 97M34 92L34 97M42 92L42 97M50 92L50 97M58 92L58 97M66 92L66 97M74 92L74 97', '#e8c48f', 2.2) + L('M28 16L72 16', '#ffd23f', 1.6, ' stroke-dasharray="3 3"'),
  };
  // Jumuʿah's sticker comes once; Ramadan and the two Eids have one for each Hijri year ('ramadan-1448'…), in that
  // year's own colours with the year on a ribbon: only on the day (or month) itself, missed until next year's
  const SEASON_NAME = { ramadan: ['Ramadan', 'In Ramadan'], eid: ['Eid al-Fiṭr', 'On Eid al-Fiṭr'], 'eid-adha': ['Eid al-Aḍḥā', 'On Eid al-Aḍḥā'] };
  const SEASONS = [{ id: 'jumuah', name: 'Jumuʿah prayer mat', season: 'On a Friday' }];
  // the next ten years from v2.9.0 (1448-1458 AH, a little over ten solar years); after that no more drops (the game
  // goes on working) until a later version adds more
  for (let y = 1448; y <= 1458; y++)
    Object.keys(SEASON_NAME).forEach((k) => SEASONS.push({ id: k + '-' + y, name: SEASON_NAME[k][0] + ' ' + y, season: SEASON_NAME[k][1] + ' ' + y, kind: k, year: y }));
  const yearArt = (k, y) => {
    const deg = ((y - 1448) * 67 + 360 * 4) % 360;
    return SEASON_ART[k]().replace(/#[0-9a-fA-F]{6}\b/g, (c) => hueTurn(c.toLowerCase(), deg)) +
      S(rr(24, 80, 52, 17, 7), '#ffffff') + '<text x="50" y="93.6" text-anchor="middle" font-family="\'Baloo 2\', ui-rounded, system-ui, sans-serif" font-weight="800" font-size="15" fill="#2b2340" stroke="none">' + y + '</text>';
  };
  const STKBY = Object.create(null);
  STK.forEach((s) => (STKBY[s[0]] = s[2]));
  BADGES.forEach((b) => (STKBY[b.id] = b.world ? () => worldBadgeArt(b.world - 1) : b.streak ? () => streakBadgeArt(b.streak) : () => badgeArt(b.stars, b.c)));
  SEASONS.forEach((x) => (STKBY[x.id] = x.year ? () => yearArt(x.kind, x.year) : SEASON_ART[x.id]));
  /* ---------- the Hidden Garden's stickers (v2.12.0): its journal, riddles and surprises (with gold and shimmer editions) ---------- */
  const GARDEN_STK = [
    ['g-pomegranate', 'Pomegranate', () => ball(50, 58, 32, 30, '#d8344a') + S('M40 30L42 18L48 26L52 16L56 26L60 18L62 30Q50 34 40 30Z', '#b8283c') + S('M56 22Q66 10 78 14Q70 24 58 26Z', '#5fd27a') + face2(50, 60, 3)],
    ['g-fig', 'Fig', () => L('M50 14Q50 8 55 5', '#7a5230', 3) + S('M50 14Q58 30 72 44Q86 62 76 80Q66 94 50 94Q34 94 24 80Q14 62 28 44Q42 30 50 14Z', '#8a4f9c', 'M72 44Q86 62 76 80Q66 94 50 94Q70 80 70 50Z') + S('M52 14Q66 6 76 14Q66 22 54 18Z', '#5fae3a') + face2(50, 66, 3)],
    ['g-olive', 'Olive branch', () => L('M14 86Q44 60 88 16', '#7a6a3a', 3.6) + [[28, 70, -50], [40, 58, 20], [52, 48, -60], [62, 38, 10], [74, 28, -55], [84, 22, 30], [36, 74, 40], [58, 52, 60]].map(([x, y, a]) => E(x, y, 4, 11, '#9cb86a', ' transform="rotate(' + a + ' ' + x + ' ' + y + ')"')).join('') +
      [[46, 66], [68, 44], [30, 84]].map(([x, y], i) => ball(x, y, 6, 7.4, i % 2 ? '#7a8c3a' : '#4a5b2a')).join('')],
    ['g-grapes', 'Grapes', () => L('M50 8Q48 16 52 22', '#7a5230', 3.4) + S('M52 20Q66 8 80 14Q72 26 56 26Z', '#5fae3a') + [[38, 32], [52, 30], [66, 32], [32, 46], [46, 46], [60, 46], [74, 46], [40, 60], [54, 60], [68, 60], [46, 74], [60, 74], [52, 87]].map(([x, y]) => ball(x, y, 8, 8, '#8f5fc4', { hlo: 0.5 })).join('')],
    ['g-rose', 'Rose', () => L('M50 56Q48 76 52 96', '#45b45e', 4.4) + S('M50 76Q32 66 24 74Q36 86 50 80Z', '#5fd27a') + S('M52 70Q68 58 78 64Q68 76 52 74Z', '#4caf50') + ball(50, 36, 24, 22, '#ff5d7a') +
      L('M50 30Q58 28 58 36Q56 44 48 42Q40 40 42 32Q46 22 58 24Q68 28 66 40', '#c9364e', 2.4) + L('M30 40Q34 54 50 56Q66 54 70 40', '#c9364e', 2)],
    ['g-jasmine', 'Jasmine', () => L('M20 88Q40 64 50 40M50 40Q56 30 70 26M50 40Q42 30 28 30', '#45b45e', 3) + [[30, 30, 12], [70, 26, 13], [50, 52, 12]].map(([x, y, r]) =>
      [0, 72, 144, 216, 288].map((a) => E(x, y - r * 0.55, r * 0.34, r * 0.6, '#ffffff', ' transform="rotate(' + a + ' ' + x + ' ' + y + ')"')).join('') + CF(x, y, r * 0.18, '#ffd23f')).join('') + S('M30 76Q20 68 26 60Q34 66 34 76Z', '#5fd27a')],
    ['g-lily', 'Water lily', () => S('M8 72Q8 56 50 54Q92 56 92 72Q92 88 50 90Q8 88 8 72Z', '#4caf50', 'M92 72Q92 88 50 90Q76 84 86 66Z') + P('M50 72L64 56', 'none') +
      [[-50, '#ffb3d1'], [-25, '#ff8fbf'], [0, '#ffb3d1'], [25, '#ff8fbf'], [50, '#ffb3d1']].map(([a, c]) => P('M50 66Q40 46 50 26Q60 46 50 66Z', c, ' transform="rotate(' + a + ' 50 66)"')).join('') + ball(50, 62, 6, 5, '#ffd23f')],
    ['g-fountain', 'Fountain', () => L('M50 24Q43 10 36 33M50 24Q57 10 64 33M31 38Q22 44 22 66M69 38Q78 44 78 66', '#7fd8ff', 3.4) + S('M10 70Q10 62 50 62Q90 62 90 70L84 88Q50 94 16 88Z', '#cfd8e8', 'M84 70L84 88Q50 94 16 88Q60 86 84 70Z') + F('M16 68Q50 62 84 68Q50 74 16 68Z', '#7fd8ff') +
      S(rr(44, 38, 12, 26, 3), '#e6e1ec') + S('M30 38Q50 46 70 38L66 32Q50 36 34 32Z', '#cfd8e8') + CF(50, 26, 4, '#bfefff')],
    ['g-tile', 'Star tile', () => S(rr(14, 14, 72, 72, 6), '#1f6fb0') + P(star8(50, 50, 30), '#ffffff', sw(2)) + P(star8(50, 50, 18), '#2fb8a8', sw(1.8)) + CF(50, 50, 6, '#ffd23f') + [[22, 22], [78, 22], [22, 78], [78, 78]].map(([x, y]) => P(star4(x, y, 5), '#ffd23f', sw(1.2))).join('')],
    ['g-arch', 'Garden arch', () => S('M14 94L14 46Q14 12 50 8Q86 12 86 46L86 94Z', '#f5e6c8', 'M70 12Q86 22 86 46L86 94L76 94L76 46Q76 24 70 12Z') + F('M26 94L26 50Q26 24 50 20Q74 24 74 50L74 94Z', '#2fb89a') + P('M26 94L26 50Q26 24 50 20Q74 24 74 50L74 94', 'none') +
      L('M50 60L50 94', dk('#2fb89a', 0.3), 2) + CF(44, 76, 2.4, GOLD) + CF(56, 76, 2.4, GOLD) + [[18, 30], [14, 56], [82, 34], [86, 60], [50, 8]].map(([x, y]) => ball(x, y, 5.4, 5.4, '#ff5d7a', { hl: false })).join('')],
    ['g-lamp', 'Garden lamp', () => L('M50 4L50 16', INK, 2.4) + S('M34 28Q50 12 66 28Z', '#e0a21f') + G(EF(50, 50, 30, 30, '#ffe27a', 0.35), '') + S('M32 28L68 28L72 68L28 68Z', '#ffd36b', 'M60 28L68 28L72 68L62 68Z') +
      [[42, 44], [58, 44], [50, 58]].map(([x, y]) => P(star8(x, y, 5), '#fff6c8', sw(1.2))).join('') + S('M26 68L74 68L66 80L34 80Z', '#e0a21f') + L('M50 80L50 92', INK, 2.4) + CF(50, 94, 3, '#e0a21f')],
    // (v2.12.1 → v2.12.2) a peacock with its tail spread as one full fan of feathers (no loose lines): two rows of
    // feathers, each with its eye, a slender blue neck and a little crest
    ['g-peacock', 'Peacock', () => {
      const feather = (a, len, w, eye) => G(F('M50 70Q' + (50 - w) + ' ' + (70 - len * 0.55) + ' 50 ' + (70 - len) + 'Q' + (50 + w) + ' ' + (70 - len * 0.55) + ' 50 70Z', '#2f9a6a') + P('M50 70Q' + (50 - w) + ' ' + (70 - len * 0.55) + ' 50 ' + (70 - len) + 'Q' + (50 + w) + ' ' + (70 - len * 0.55) + ' 50 70Z', 'none', sw(1.4)) +
        (eye ? E(50, 70 - len + 9, 5.6, 7.4, '#ffd23f', sw(1.2)) + EF(50, 70 - len + 9.6, 3.8, 5, '#2fb8a8') + EF(50, 70 - len + 10.4, 2, 2.8, '#1f4f9a') : ''), ' transform="rotate(' + a + ' 50 70)"');
      return S('M8 70Q8 18 50 14Q92 18 92 70Z', '#3fae7a', null, null) + [-80, -60, -40, -20, 0, 20, 40, 60, 80].map((a) => feather(a, 56, 9, true)).join('') + [-70, -50, -30, -10, 10, 30, 50, 70].map((a) => feather(a, 40, 7, true)).join('') +
        S('M42 90Q38 74 44 62Q47 54 47 46Q47 40 51 38Q56 38 56 44Q55 54 58 64Q62 76 58 90Q50 96 42 90Z', '#1f6fb0', 'M56 44Q55 54 58 64Q62 76 58 90Q54 93 52 93Q58 74 54 58Q53 48 56 44Z') +
        EF(52, 78, 5, 9, '#2fb8a8', 0.55) + P('M56 41L62 43L56 45Z', '#ffb23d') + cuteEyes(52, 41, 52, 41, 1.8) +
        L('M50 38L47 30M52 37L52 29M54 38L57 30', INK, 1.2) + CF(47, 29, 1.8, '#2fb8a8') + CF(52, 28, 1.8, '#2fb8a8') + CF(57, 29, 1.8, '#2fb8a8') + L('M46 92L45 97M54 92L55 97', '#ffb23d', 2.2);
    }],
    ['g-songbird', 'Songbird', () => L('M10 78Q50 70 92 76', '#8a5a35', 4) + S('M80 52Q94 46 96 56Q88 58 84 60Z', '#c9834a') + S('M24 60Q22 36 48 32Q70 30 80 48Q82 66 60 72Q34 76 24 60Z', '#e8a26a', 'M80 48Q82 66 60 72Q74 60 72 44Z') + EF(46, 60, 14, 9, '#fff3df') +
      S('M44 46Q60 40 70 52Q58 60 44 54Z', '#c9834a') + P('M24 42L12 44L24 48Z', '#ffd23f') + cuteEyes(32, 42, 32, 42, 2.6) + EF(36, 50, 3.4, 2, '#ff8fa3', 0.6) + L('M44 74L42 80M56 72L56 79', '#ffb23d', 2.2) + P('M4 22C4 16 12 16 12 22C12 16 20 16 20 22C20 28 12 32 12 34C12 32 4 28 4 22Z', '#ff5d7a', sw(1.6))],
    ['g-koi', 'Koi fish', () => C(50, 50, 40, '#9fe0f0', sw(2.4)) + G(S('M50 18Q66 30 64 50Q62 70 50 78Q38 70 36 50Q34 30 50 18Z', '#ffffff') + F('M50 18Q60 24 62 36Q52 40 44 30Q46 22 50 18Z', '#ff7a2b') + F('M40 52Q50 46 60 56Q54 64 44 62Z', '#ff7a2b') + S('M50 76Q40 88 44 94Q50 86 56 94Q60 88 50 76Z', '#ff9a52') + E(40, 44, 6, 3, '#ffffff', ' transform="rotate(30 40 44)"') + E(60, 44, 6, 3, '#ffffff', ' transform="rotate(-30 60 44)"') + CF(45, 28, 1.6, INK) + CF(55, 28, 1.6, INK), ' transform="rotate(20 50 50)"') + C(24, 30, 3, 'none', sw(1.6)) + C(78, 72, 2.4, 'none', sw(1.6))],
    ['g-ewer', 'Water jug', () => L('M66 34Q88 30 86 52Q84 66 70 66', '#b8834a', 4.6) + S('M30 38Q46 32 50 22Q20 20 8 30Q18 34 30 38Z', '#e0a21f') + S('M34 30L66 30Q70 48 74 60Q78 84 50 90Q22 84 26 60Q30 48 34 30Z', '#2fb8a8', 'M66 30Q70 48 74 60Q78 84 50 90Q68 74 62 30Z') +
      S(rr(36, 22, 28, 9, 4), '#e0a21f') + ball(50, 18, 5, 5, '#e0a21f') + L('M30 56Q50 64 70 56', '#ffd23f', 2.4) + P(star8(50, 72, 6), '#ffd23f', sw(1.2))],
    ['g-pearl', 'Pearl shell', () => S('M14 52Q16 18 50 12Q84 18 86 52Q50 42 14 52Z', '#ffc8dd') + L('M50 14L50 44M34 18L40 46M66 18L60 46M22 32L30 48M78 32L70 48', '#e889ad', 1.8) + G(EF(50, 56, 18, 18, '#fff6fb', 0.55), '') + ball(50, 56, 12, 12, '#ffffff', { shc: '#e8e0f0' }) +
      S('M10 56Q50 48 90 56Q86 86 50 92Q14 86 10 56Z', '#ffb3cf', 'M74 54Q90 56 88 64Q82 86 50 92Q76 74 74 54Z') + L('M50 92L50 62M34 90L28 60M66 90L72 60', '#e889ad', 1.8)],
    ['g-honeycomb', 'Honeycomb', () => [[30, 30], [50, 30], [70, 30], [40, 47], [60, 47], [80, 47], [20, 47], [30, 64], [50, 64], [70, 64], [40, 81], [60, 81]].map(([x, y]) => S('M' + (x - 10) + ' ' + y + 'L' + (x - 5) + ' ' + (y - 9) + 'L' + (x + 5) + ' ' + (y - 9) + 'L' + (x + 10) + ' ' + y + 'L' + (x + 5) + ' ' + (y + 9) + 'L' + (x - 5) + ' ' + (y + 9) + 'Z', '#ffc83d', null, null)).join('') + F('M64 88Q66 96 64 98Q60 96 62 88Z', '#ffb23d') + face2(50, 64, 2.6)],
    ['g-dragonfly', 'Dragonfly', () => [[-1, -30], [-1, 20], [1, -30], [1, 20]].map(([sx, a]) => E(50 + sx * 20, 40 + (a > 0 ? 12 : 0), 20, 7, '#bfefff', ' opacity=".9" transform="rotate(' + sx * a + ' ' + (50 + sx * 20) + ' ' + (40 + (a > 0 ? 12 : 0)) + ')"')).join('') +
      S(limb(50, 40, 50, 92, 5, 2.6), '#2fb8a8') + L('M45 56L55 56M45 66L55 66M46 76L54 76', '#1f8f8a', 1.6) + ball(50, 32, 9, 8, '#2fb8a8') + cuteEyes(46, 31, 54, 31, 2)],
    ['g-wateringcan', 'Watering can', () => L('M66 40Q72 22 58 18Q44 16 40 34', '#3f9a52', 5) + S(limb(26, 56, 8, 30, 4, 3), '#5fd27a') + S('M24 44L74 44L80 86Q50 94 20 86Z', '#5fd27a', 'M64 44L74 44L80 86Q70 89 62 90Q68 66 64 44Z') +
      [[6, 22], [2, 34], [12, 16], [10, 40]].map(([x, y]) => P('M' + x + ' ' + (y - 4) + 'Q' + (x + 3) + ' ' + y + ' ' + x + ' ' + (y + 3) + 'Q' + (x - 3) + ' ' + y + ' ' + x + ' ' + (y - 4) + 'Z', '#7fd8ff', sw(1.2))).join('') + face2(50, 64, 2.8)],
    ['g-bench', 'Garden bench', () => S(rr(12, 30, 76, 10, 3), '#c9834a') + S(rr(12, 44, 76, 10, 3), '#c9834a') + S(rr(8, 58, 84, 10, 3), '#b8693a') + L('M20 68L18 92M80 68L82 92M20 30L20 68M80 30L80 68', '#5a3a28', 4.4) + L('M18 80L82 80', '#5a3a28', 3)],
    ['g-pavilion', 'Pavilion', () => S('M50 6Q54 12 52 16Q50 18 48 16Q46 12 50 6Z', GOLD) + S('M20 44Q20 18 50 16Q80 18 80 44Z', '#2fb8a8', 'M64 18Q80 24 80 44L68 44Q70 28 64 18Z') + S(rr(14, 42, 72, 8, 3), '#e0a21f') +
      [22, 40, 60, 78].map((x) => S(rr(x - 3, 50, 6, 34, 2), '#f5e6c8')).join('') + S(rr(10, 84, 80, 8, 3), '#d9c49b') + P(star8(50, 32, 6), '#ffd23f', sw(1.2))],
    ['g-lemon', 'Lemon', () => L('M30 18Q46 20 54 30', '#7a5230', 3) + S('M30 18Q20 4 8 8Q14 22 30 18Z', '#5fae3a') + S('M54 30Q78 24 88 46Q94 70 74 84Q50 96 30 82Q14 70 18 52Q24 30 54 30Z', '#ffe066', 'M88 46Q94 70 74 84Q60 92 46 90Q76 78 80 44Z', 'M30 52Q32 40 44 36Q34 44 34 56Z') + face2(54, 60, 3)],
    ['g-birdhouse', 'Birdhouse', () => L('M50 64L50 96', '#8a5a35', 6) + S('M18 40L50 10L82 40Z', '#ff7a59') + S(rr(24, 38, 52, 32, 4), '#ffd27a', rr(62, 38, 14, 32, 4)) + C(50, 52, 9, '#5a3a28', sw(2.4)) + ball(50, 54, 7, 6, '#5fb2ff', { hl: false }) + cuteEyes(47, 52, 53, 52, 1.6) + L('M44 72L56 72', INK, 2.4) + CF(50, 64, 1.8, INK)],
    ['g-key', 'Garden key', () => G(C(30, 30, 18, 'none', sw(8)) + C(30, 30, 18, 'none', ' stroke="' + GOLD + '" stroke-width="4.6"') + P(star8(30, 30, 9), '#2fb8a8', sw(1.4)) + DL('M43 43L82 82', GOLD, 7) + DL('M70 70L62 78M78 78L70 86', GOLD, 6), '') +
      L('M14 46Q10 60 18 70', '#ff5d7a', 3) + CF(18, 72, 3.4, '#ff5d7a')],
  ];
  GARDEN_STK.forEach((x) => (STKBY[x[0]] = x[2]));
  [['gold', 'Gold '], ['holo', 'Shimmer ']].forEach(([foil, nm]) => GARDEN_STK.slice().forEach((x) => (STKBY[foil + '-' + x[0]] = x[2])));
  // in the sticker list too (garden: found only in the Garden; never Juz ʿAmma's surprises or bonus ones)
  GARDEN_STK.forEach((x) => STICKERS.push({ id: x[0], name: x[1], fill: true, garden: true }));
  [['gold', 'Gold '], ['holo', 'Shimmer ']].forEach(([foil, nm]) => GARDEN_STK.forEach((x) => STICKERS.push({ id: foil + '-' + x[0], name: nm + x[1].charAt(0).toLowerCase() + x[1].slice(1), fill: true, garden: true, foil, of: x[0] })));
  // (v2.16.0) the windmill's stickers: won (one a day) by putting the map's signs back after the wind blows them off;
  // their own gold and shimmer editions too (never surprises, bonus stickers or the "everything" unlock)
  const BUNT = [0, 1, 2, 3, 4].map((k) => { const t = 0.1 + k * 0.2, x = 6 + 88 * t, y = (1 - t) * (1 - t) * 22 + 2 * (1 - t) * t * 44 + t * t * 22; return [n(x), n(y)]; });
  const WIND_STK = [
    ['w-pinwheel', 'Pinwheel', () => DL('M50 52L50 96', '#c98d4e', 4) + ['#ff5d6c', '#ffd23f', '#5fb2ff', '#5fd27a'].map((c, i) => G(S('M50 50L50 10Q76 12 74 36Z', c, 'M50 50L74 36Q70 44 50 50Z'), ' transform="rotate(' + i * 90 + ' 50 50)"')).join('') + C(50, 50, 5.4, '#fff', sw(2.4))],
    ['w-dandelion', 'Dandelion', () => L('M50 46Q44 72 50 96', '#45b45e', 4.4) + S('M48 80Q30 70 24 78Q34 88 48 84Z', '#5fd27a') +
      Array.from({ length: 16 }, (_, i) => { const a = (i * 22.5 * Math.PI) / 180; return L('M50 40L' + n(50 + 24 * Math.cos(a)) + ' ' + n(40 + 24 * Math.sin(a)), '#cfd8e8', 1.6) + C(n(50 + 26 * Math.cos(a)), n(40 + 26 * Math.sin(a)), 3.4, '#ffffff', sw(1.4)); }).join('') +
      ball(50, 40, 7, 7, '#e8e1d0', { hl: false }) + L('M80 14L86 6', '#cfd8e8', 1.4) + C(87, 5, 2.6, '#fff', sw(1.2)) + L('M90 30L96 24', '#cfd8e8', 1.4) + C(97, 23, 2.4, '#fff', sw(1.2))],
    ['w-feather', 'Feather', () => G(S('M50 8Q76 30 68 68Q60 84 50 90Q40 84 32 68Q24 30 50 8Z', '#ff9fc4', 'M50 8Q76 30 68 68Q60 84 50 90Q62 60 50 8Z') + L('M38 40L46 46M34 56L46 62M62 40L54 46M66 56L54 62', '#fff', 2) + L('M50 14L50 98', INK, 2.6), ' transform="rotate(-28 50 54)"')],
    ['w-bubbles', 'Bubbles', () => [[36, 58, 26], [72, 32, 16], [74, 76, 12]].map(([x, y, r]) => C(x, y, r, '#dff4ff', sw(2.4)) + L('M' + n(x - r * 0.6) + ' ' + n(y - r * 0.2) + 'A' + n(r * 0.66) + ' ' + n(r * 0.66) + ' 0 0 1 ' + n(x - r * 0.1) + ' ' + n(y - r * 0.64), '#fff', n(Math.max(2, r / 6))) + EF(n(x + r * 0.3), n(y + r * 0.4), n(r * 0.3), n(r * 0.18), '#ffb3d1', 0.55)).join('') + P(star4(16, 22, 7), '#fff', sw(1.4))],
    ['w-paperboat', 'Paper boat', () => L('M4 86Q18 80 32 86Q46 92 60 86Q74 80 96 86', '#5fb2ff', 3.4) + S('M50 14L50 62L22 62Z', '#ffffff') + S('M50 14L78 62L50 62Z', '#e1e6f0') + S('M8 60L92 60L76 82L24 82Z', '#ffffff', 'M92 60L76 82L60 82L80 60Z')],
    ['w-umbrella', 'Umbrella', () => DL('M50 50L50 84Q50 94 41 92Q35 90 36 84', '#8a5a35', 4) + S('M8 54Q10 14 50 12Q90 14 92 54Q82 46 71 54Q61 46 50 54Q39 46 29 54Q18 46 8 54Z', '#ff5d6c') +
      F('M50 12Q40 30 39 50Q45 48 50 54Q55 48 61 50Q60 30 50 12Z', '#ffd23f') + L('M50 12Q40 30 39 50M50 12Q60 30 61 50', INK, 2) + L('M50 4L50 12', INK, 3)],
    ['w-windsock', 'Windsock', () => DL('M16 96L16 8', '#9aa6b8', 4) + [0, 1, 2, 3].map((k) => { const x0 = 18 + k * 18, x1 = x0 + 18, t0 = 18 + k * 2, t1 = t0 + 2, b0 = 44 - k * 2.4, b1 = b0 - 2.4; return S('M' + x0 + ' ' + t0 + 'L' + x1 + ' ' + t1 + 'L' + x1 + ' ' + n(b1) + 'L' + x0 + ' ' + n(b0) + 'Z', k % 2 ? '#ffffff' : '#ff5d4a'); }).join('') + EF(90, 31, 2, 7, dk('#ff5d4a'), 0.6) + L('M30 60Q46 56 60 62M40 74Q54 70 68 76', '#7fd8ff', 3)],
    ['w-sailboat', 'Sailboat', () => L('M4 88Q20 82 36 88Q52 94 68 88Q82 82 96 88', '#5fb2ff', 3.4) + L('M50 70L50 10', INK, 3) + S('M53 12L53 64L86 64Z', '#ffffff', 'M53 40L53 64L70 64Z') + S('M47 22L47 64L18 64Z', '#ffd23f') + S('M50 10L62 6L50 2Z', '#ff5d6c') + S('M12 66L88 66L76 84L24 84Z', '#c9834a', 'M88 66L76 84L62 84L76 66Z')],
    ['w-vane', 'Weathervane', () => DL('M50 44L50 96', '#5a5f74', 3.4) + DL('M14 66L84 66', '#5a5f74', 3) + P('M92 66L80 58L80 74Z', '#e0a21f') + P('M14 66L6 56L20 58L22 66L20 74L6 76Z', '#e0a21f') + C(50, 66, 4, '#e0a21f', sw(2)) +
      S('M36 32Q18 12 24 4Q36 14 40 28Z', '#5fd27a') + S('M34 36Q12 30 12 18Q26 22 38 32Z', '#ff5d6c') + S('M38 30Q28 20 34 12Q42 20 42 28Z', '#5fb2ff') + ball(50, 34, 18, 12, '#ffc83d') + L('M44 46L44 50M54 46L54 50', '#ff9f1c', 2.4) +
      S('M60 14Q59 7 63 9Q65 4 68 9Q72 8 70 15Z', '#ff5d6c') + ball(65, 22, 9, 9, '#ffc83d', { hl: false }) + P('M73 21L81 23L73 26Z', '#ff9f1c') + S('M70 27Q73 33 68 32Z', '#ff5d6c') + CF(67, 20, 1.8, INK)],
    ['w-cloud', 'Windy cloud', () => L('M70 50Q82 46 96 50M72 60Q84 58 94 64M68 40Q80 34 90 36', '#7fd8ff', 3.4) + S(cloudD(40, 64, 66, 28, 5), '#ffffff', 'M8 64Q40 74 72 64Q66 70 40 71Q14 70 8 64Z') + cuteEyes(30, 50, 46, 50, 2.6) + C(58, 56, 4, '#ff8fa3', sw(2)) + EF(26, 57, 4, 2.6, '#ff8fa3', 0.55)],
    ['w-mapleseed', 'Maple seed', () => S('M50 62Q20 54 10 22Q32 22 52 56Z', '#d9b27a', 'M50 62Q20 54 10 22Q28 44 52 56Z') + S('M50 62Q80 54 90 22Q68 22 48 56Z', '#e8c48a', 'M50 62Q80 54 90 22Q72 44 48 56Z') + L('M20 30Q32 44 48 58M80 30Q68 44 52 58', dk('#d9b27a', 0.2), 1.6) + ball(50, 64, 10, 9, '#a8703f') + L('M8 74Q18 68 22 78M80 82Q90 80 94 88', '#9aa6b8', 2.4)],
    ['w-balloons', 'Balloons', () => L('M30 52Q40 78 50 94M70 46Q60 76 50 94M50 40Q48 70 50 94', INK, 1.6) + [[30, 34, '#ff5d6c'], [70, 30, '#5fb2ff'], [50, 24, '#ffd23f']].map(([x, y, c]) => P('M' + (x - 4) + ' ' + (y + 22) + 'L' + (x + 4) + ' ' + (y + 22) + 'L' + x + ' ' + (y + 16) + 'Z', c) + ball(x, y, 16, 19, c, { hlo: 0.7 })).join('')],
    ['w-chime', 'Wind chime', () => L('M50 2L50 12', INK, 2.4) + L('M28 14L28 34M42 14L42 48M58 14L58 42M72 14L72 30M50 14L50 70', INK, 1.6) + [[28, 34, 30], [42, 48, 34], [58, 42, 32], [72, 30, 28]].map(([x, y, h], i) => S(rr(x - 4, y, 8, h, 3), ['#bfc8d8', '#d6dbe6', '#bfc8d8', '#d6dbe6'][i], rr(x + 1, y, 3, h, 1.5))).join('') +
      DL('M20 14L80 14', '#c98d4e', 5) + S('M42 72L58 72L56 92L44 92Z', '#ff8fbf') + P(star4(84, 58, 6), '#fff6c8', sw(1.2)) + P(star4(14, 64, 5), '#fff6c8', sw(1.2))],
    ['w-dragonfly', 'Dragonfly', () => [[-1, -20, 24], [1, -20, 24], [-1, 10, 20], [1, 10, 20]].map(([sx, a, len]) => E(50 + sx * (len / 2 + 6), a < 0 ? 38 : 50, len / 2 + 6, 8, '#dff4ff', ' opacity=".9" transform="rotate(' + sx * a + ' ' + (50 + sx * (len / 2 + 6)) + ' ' + (a < 0 ? 38 : 50) + ')"')).join('') +
      S(limb(50, 34, 50, 92, 6, 3), '#3fb8a8') + L('M45 56L55 56M46 66L54 66M47 76L53 76', dk('#3fb8a8', 0.3), 1.6) + ball(50, 24, 11, 10, '#3fb8a8') + cuteEyes(45, 22, 55, 22, 2.4) + smile(50, 28, 3, 1.6)],
    ['w-bunting', 'Bunting', () => L('M4 21Q50 45 96 21', INK, 2.4) + BUNT.map(([x, y], i) => S('M' + n(x - 9) + ' ' + n(y - 1) + 'L' + n(x + 9) + ' ' + n(y + 1) + 'L' + n(x + 1) + ' ' + n(y + 26) + 'Z', ['#ff5d6c', '#ffd23f', '#5fd27a', '#5fb2ff', '#c48cff'][i])).join('') +
      L('M4 61Q50 85 96 61', INK, 2.4) + BUNT.map(([x, y], i) => S('M' + n(x - 9) + ' ' + n(y + 39) + 'L' + n(x + 9) + ' ' + n(y + 41) + 'L' + n(x + 1) + ' ' + n(y + 64 > 98 ? 98 : y + 64) + 'Z', ['#c48cff', '#5fb2ff', '#5fd27a', '#ffd23f', '#ff5d6c'][i])).join('')],
    ['w-signpost', 'Signpost', () => S('M30 94Q34 86 40 92Q44 84 50 92Q56 84 60 92Q66 86 70 94Z', '#5fd27a') + DL('M50 26L50 94', '#a8703f', 6) + S('M18 18L72 18L84 27L72 36L18 36Z', '#ffd27a', 'M18 32L72 32L77 36L18 36Z') + S('M82 44L28 44L16 53L28 62L82 62Z', '#ffb36b', 'M82 58L28 58L22 62L82 62Z') +
      P(star5(36, 27, 6), '#ff5d6c', sw(1.4)) + P('M64 58C56 52 57 46 64 49C71 46 72 52 64 58Z', '#ff5d6c', sw(1.4)) + CF(50, 27, 2, INK) + CF(50, 53, 2, INK)],
    ['w-whirl', 'Whirlwind', () => S('M12 16Q50 6 88 16Q84 30 66 32Q78 40 68 52Q58 60 62 72Q58 84 52 94Q44 82 48 70Q38 62 44 52Q28 44 38 34Q16 30 12 16Z', '#cfe6ff', 'M88 16Q84 30 66 32Q78 40 68 52Q58 60 62 72Q58 84 52 94Q54 70 64 52Q70 40 62 32Q80 28 88 16Z') +
      L('M22 20Q50 26 78 20M40 36Q54 40 66 36M48 56Q56 58 62 54', '#8fb8e8', 2.2) + face2(52, 42, 2.2) + F('M8 50Q14 40 20 48Q14 52 8 50Z', '#5fd27a') + F('M84 62Q92 54 96 62Q90 66 84 62Z', '#ff8a3d') + L('M8 50L20 48M84 62L96 62', INK, 1.2)],
    ['w-hat', 'Sun hat', () => G(E(50, 62, 42, 13, '#f5d78a') + S('M28 60Q28 28 50 28Q72 28 72 60Z', '#ffe3a3', 'M60 30Q72 36 72 60L64 60Q64 40 60 30Z') + S('M28 50Q50 58 72 50L72 59Q50 67 28 59Z', '#ff5d6c') + P(star8(36, 56, 6), '#fff', sw(1.2)) + CF(36, 56, 2.2, '#ffd23f'), ' transform="rotate(-14 50 50)"') + L('M2 34Q10 28 18 36M4 48Q12 42 18 50', '#7fd8ff', 3)],
    ['w-letter', 'Letter', () => L('M4 40Q10 36 16 42M2 54Q8 50 14 56', '#7fd8ff', 3) + G(S(rr(18, 28, 66, 46, 5), '#ffffff', 'M18 66L84 66L84 69Q84 74 79 74L23 74Q18 74 18 69Z') + L('M20 31L51 56L82 31', INK, 2.4) + L('M20 72L42 52M82 72L60 52', '#d8cdb0', 2) + P('M51 66C40 58 42 49 51 53C60 49 62 58 51 66Z', '#ff5d6c', sw(1.6)), ' transform="rotate(-8 50 50)"')],
    ['w-nest', 'Bird nest', () => E(50, 56, 38, 11, '#8a5a35') + ball(36, 50, 9, 12, '#bfe6ff', { hlo: 0.8 }) + ball(64, 50, 9, 12, '#bfe6ff', { hlo: 0.8 }) + ball(50, 46, 10, 13, '#dff4ff', { hlo: 0.8 }) + CF(53, 40, 1.4, '#7fb8e6') + CF(66, 46, 1.2, '#7fb8e6') +
      S('M10 54Q12 86 50 88Q88 86 90 54Q70 64 50 64Q30 64 10 54Z', '#c9834a', 'M90 54Q88 86 50 88Q78 76 82 58Z') + L('M16 66Q40 74 62 70M22 78Q46 82 74 76M58 60Q72 68 86 62', dk('#c9834a', 0.3), 1.8) + L('M10 54L2 48M90 54L98 50', '#8a5a35', 2.4)],
    ['w-seagull', 'Seagull', () => L('M2 90Q16 84 30 90Q44 96 58 90', '#5fb2ff', 3) + S('M24 58Q26 40 48 40Q70 40 80 54L94 50L86 62Q74 72 48 72Q28 72 24 58Z', '#ffffff', 'M86 62Q74 72 48 72Q70 64 80 54Z') + S('M44 48Q58 20 84 22Q72 42 60 56Z', '#cfd8e8') +
      ball(30, 42, 13, 12, '#ffffff', { hl: false }) + P('M18 42L6 46L18 49Z', '#ffb23d') + cuteEyes(28, 39, 28, 39, 2.4) + L('M40 72L38 82M52 72L52 82', '#ffb23d', 2.4)],
    ['w-blossom', 'Blossom', () => [0, 72, 144, 216, 288].map((a) => G(S('M50 50Q34 34 40 18Q50 12 60 18Q66 34 50 50Z', '#ffc1da', 'M50 50Q66 34 60 18Q64 30 50 50Z'), ' transform="rotate(' + a + ' 50 50)"')).join('') + ball(50, 50, 9, 9, '#ffd23f') + [[46, 46], [54, 47], [50, 54]].map(([x, y]) => CF(x, y, 1.2, '#e0a21f')).join('') +
      G(S('M84 82Q78 76 82 70Q88 72 90 78Q88 84 84 82Z', '#ffc1da'), '') + G(S('M14 84Q10 78 14 74Q20 76 20 82Q18 86 14 84Z', '#ffc1da'), '')],
    ['w-top', 'Spinning top', () => L('M4 74Q0 62 6 52M96 74Q100 62 94 52', '#9aa6b8', 2.4) + S(rr(44, 12, 12, 26, 4), '#5fb2ff') + S('M12 46Q50 28 88 46Q76 74 50 94Q24 74 12 46Z', '#ff8a3d', 'M88 46Q76 74 50 94Q70 70 74 44Z') + F('M16 52Q50 40 84 52Q82 58 79 62Q50 50 21 62Q18 58 16 52Z', '#ffd23f') + L('M50 94L50 98', INK, 3)],
    ['w-cocoa', 'Hot cocoa', () => L('M34 30Q28 22 34 14Q40 6 34 0M50 30Q44 22 50 14', '#cfd8e8', 2.6) + DL('M68 52Q86 52 84 66Q82 78 68 76', '#5fb2ff', 5) + S(rr(18, 36, 52, 54, 10), '#5fb2ff', rr(56, 36, 14, 54, 7)) + EF(44, 40, 23, 5, '#8a5a35') + S(rr(30, 32, 10, 8, 2), '#ffffff') + S(rr(46, 30, 10, 8, 2), '#ffe3ef') + face2(44, 62, 2.6)],
    ['w-scarf', 'Scarf', () => S('M14 26Q50 44 86 26L84 42Q50 60 16 42Z', '#ff5d6c', 'M84 34Q50 52 16 34L16 42Q50 60 84 42Z') + S('M56 46L72 88L56 92L48 50Z', '#ff5d6c', 'M66 72L72 88L64 90Z') + F('M60 58L64 68L55 70L52 60Z', '#fff', 0.85) + F('M14 30Q50 48 86 30L86 33Q50 51 14 33Z', '#fff', 0.85) +
      L('M58 92L56 98M62 91L61 97M66 90L66 96M70 89L71 95', '#ff5d6c', 2.4)],
    ['w-boots', 'Rain boots', () => EF(50, 92, 46, 6, '#7fd8ff', 0.8) + [[10, '#ffd23f'], [44, '#ffc21f']].map(([x, c]) => S('M' + x + ' 22L' + (x + 24) + ' 22L' + (x + 24) + ' 64Q' + (x + 38) + ' 64 ' + (x + 44) + ' 74L' + (x + 44) + ' 84L' + x + ' 84Z', c, 'M' + (x + 18) + ' 22L' + (x + 24) + ' 22L' + (x + 24) + ' 64L' + (x + 18) + ' 64Z') + S(rr(x - 2, 80, 48, 8, 3), '#3a3f52') + S(rr(x - 2, 16, 28, 8, 3), dk(c, 0.15))).join('')],
    ['w-pinecone', 'Pine cone', () => S('M44 12Q50 4 56 12L54 20L46 20Z', '#7a5230') + ball(50, 56, 28, 38, '#a8703f', { hlo: 0.3 }) + [26, 36, 46, 56, 66, 76, 86].map((y, r) => { const half = Math.sqrt(Math.max(0, 1 - ((y - 56) / 38) ** 2)) * 26, k = Math.max(2, Math.round(half / 7)); let d = ''; for (let j = 0; j < k; j++) { const x0 = 50 - half + (j * 2 * half) / k, x1 = x0 + (2 * half) / k; d += 'M' + n(x0) + ' ' + y + 'Q' + n((x0 + x1) / 2) + ' ' + (y + 8) + ' ' + n(x1) + ' ' + y; } return L(d, dk('#a8703f', 0.35), 2); }).join('')],
    ['w-caterpillar', 'Caterpillar', () => [[16, 70], [30, 64], [44, 70], [58, 64]].map(([x, y], i) => L('M' + (x - 3) + ' ' + (y + 12) + 'L' + (x - 4) + ' ' + (y + 18) + 'M' + (x + 3) + ' ' + (y + 12) + 'L' + (x + 4) + ' ' + (y + 18), INK, 2) + ball(x, y, 11, 11, i % 2 ? '#9fe08a' : '#5fd27a')).join('') +
      L('M72 38Q68 24 62 20M82 38Q86 24 92 20', INK, 2.2) + CF(62, 20, 3, '#ff5d6c') + CF(92, 20, 3, '#ff5d6c') + ball(77, 52, 15, 15, '#5fd27a') + cuteEyes(72, 50, 82, 50, 2.4) + smile(77, 57, 3.6, 1.8) + cheeks(68, 57, 86, 57, 2.6)],
    ['w-lollipop', 'Lollipop', () => DL('M50 58L50 96', '#ffffff', 4) + ball(50, 36, 30, 30, '#ff8fbf', { hl: false }) + L('M50 36m-3 0a3 3 0 1 1 6 0a7 7 0 1 1 -14 0a11 11 0 1 1 22 0a15 15 0 1 1 -30 0a19 19 0 1 1 38 0a23 23 0 1 1 -46 0', '#ffffff', 3.4) + S('M50 62L38 56L38 70Z', '#5fb2ff') + S('M50 62L62 56L62 70Z', '#5fb2ff') + CF(50, 62, 3, '#5fb2ff')],
    ['w-yarn', 'Yarn ball', () => DL('M74 74Q92 82 86 92Q78 98 66 94', '#c48cff', 3) + ball(50, 50, 32, 32, '#c48cff', { hlo: 0.4 }) + L('M24 36Q50 50 74 30M20 52Q50 66 80 46M26 70Q50 80 76 64M40 20Q30 50 42 82M58 18Q72 50 60 82', dk('#c48cff', 0.25), 2.2)],
  ];
  WIND_STK.forEach((x) => (STKBY[x[0]] = x[2]));
  [['gold', 'Gold '], ['holo', 'Shimmer ']].forEach(([foil]) => WIND_STK.forEach((x) => (STKBY[foil + '-' + x[0]] = x[2])));
  WIND_STK.forEach((x) => STICKERS.push({ id: x[0], name: x[1], fill: true, wind: true }));
  [['gold', 'Gold '], ['holo', 'Shimmer ']].forEach(([foil, nm]) => WIND_STK.forEach((x) => STICKERS.push({ id: foil + '-' + x[0], name: nm + x[1].charAt(0).toLowerCase() + x[1].slice(1), fill: true, wind: true, foil, of: x[0] })));
  // (v2.16.0) the easel's own drawing (a child's house, a tree, the sun), in the loft and as an empty scrapbook's page 1
  const easelDef = (E0, Fy) => `
      <circle cx="${E0 + 106}" cy="${Fy - 270}" r="12" fill="none" stroke="#ffb020" stroke-width="3"/>${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M${(E0 + 106 + 16 * Math.cos((a * Math.PI) / 180)).toFixed(1)} ${(Fy - 270 + 16 * Math.sin((a * Math.PI) / 180)).toFixed(1)} l${(6 * Math.cos((a * Math.PI) / 180)).toFixed(1)} ${(6 * Math.sin((a * Math.PI) / 180)).toFixed(1)}" stroke="#ffb020" stroke-width="2.4"/>`).join('')}
      <path d="M${E0 + 28} ${Fy - 160} v-44 l26 -24 l26 24 v44 z" fill="none" stroke="#ef4b4b" stroke-width="3.4" stroke-linejoin="round"/><path d="M${E0 + 46} ${Fy - 160} v-18 h14 v18" fill="none" stroke="#3d7be0" stroke-width="3"/><rect x="${E0 + 64}" y="${Fy - 196}" width="10" height="10" fill="none" stroke="#3d7be0" stroke-width="2.4"/><path d="M${E0 + 104} ${Fy - 160} v-34" stroke="#8a5a35" stroke-width="4"/><circle cx="${E0 + 104}" cy="${Fy - 204}" r="15" fill="none" stroke="#3fae6a" stroke-width="4"/><path d="M${E0 + 16} ${Fy - 158} q30 -6 56 0 t52 0" fill="none" stroke="#3fae6a" stroke-width="3"/>`;
  const easelDraw = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 -298 128 166" width="600" height="778" preserveAspectRatio="xMidYMid meet"><rect x="0" y="-320" width="140" height="200" fill="#fffaf0"/><g stroke-linecap="round">${easelDef(0, 0)}</g></svg>`;
  // a foil sticker's shining edge and a few still twinkles (v2.11.0)
  const FOIL_EDGE = { gold: 'url(#lhq-foil-gold)', holo: 'url(#lhq-foil-holo)' };
  const foilOf = (id) => (/^(gold|holo)-/.exec(id) || [])[1];
  const foilTw = (foil) => [[12, 14, 7], [88, 22, 5.5], [84, 86, 6.5]].map(([x, y, r]) => P(star4(x, y, r), '#fff', ' stroke="' + (foil === 'gold' ? '#e0a21f' : '#b48cff') + '" stroke-width="1.4"')).join('');
  function sticker(id) {
    const f = STKBY[id];
    if (!f) return '';
    const art = stillArt(OUT(f())),
      foil = foilOf(id);
    return svg100('lhq-sticker', G(flat(art, INK, 12), ' opacity=".16" transform="translate(1.5 3)"') + flat(art, foil ? FOIL_EDGE[foil] : '#ffffff', foil ? 13 : 11) + art + (foil ? foilTw(foil) : ''), (STICKERS.find((s) => s.id === id) || BADGES.find((s) => s.id === id) || SEASONS.find((s) => s.id === id) || { name: (GARDEN_STK.find((x) => x[0] === id.replace(/^(gold|holo)-/, '')) || [])[1] }).name);
  }

  /* ---------- gifts, hearts, markers, flags, frog, stepping stones ---------- */
  const GIFTC = { 1: ['#5fb2ff', '#ffd23f'], 2: ['#ff7aa8', '#ffffff'], 3: ['#8a63d2', GOLD], 4: ['#ffc83d', '#ff4f7b'] };
  function gift(opts) {
    opts = opts || {};
    const t = Math.max(1, Math.min(4, opts.tier | 0 || 1)),
      c = GIFTC[t],
      box = c[0],
      rib = c[1],
      stk = opts.kind === 'sticker',
      open = !!opts.open;
    const dots = stk ? [[30, 64], [46, 80], [62, 62], [70, 82], [36, 84]].map((p) => CF(p[0], p[1], 3.4, '#fff', 0.7)).join('') : '';
    const body = S(rr(18, 52, 64, 40, 7), box, 'M64 52L75 52Q82 52 82 59L82 85Q82 92 75 92L64 92Z', 'M24 58Q24 56 28 56L32 56L28 76Q24 70 24 58Z') + dots + S(rr(44, 52, 12, 40, 1), rib);
    const lid = S(rr(12, 38, 76, 16, 6), lt(box, 0.12), 'M66 38L82 38Q88 38 88 44L88 48Q88 54 82 54L66 54Z') + S(rr(43, 38, 14, 16, 1), rib);
    const bow = S('M50 38Q30 18 26 30Q24 40 50 38Z', rib) + S('M50 38Q70 18 74 30Q76 40 50 38Z', rib) + ball(50, 37, 6, 5, rib, { hl: false }) + (stk ? '' : '');
    const tag = stk ? G(S(rr(-9, -9, 18, 18, 5), '#fff') + F(star5(0, 0, 6), '#ffd23f'), ' transform="translate(76 70) rotate(12)"') : '';
    let inner;
    if (!open) inner = G(EF(50, 93, 36, 5, INK, 0.15) + body + lid + bow + tag + (t >= 3 ? tw(14, 30, 6, 0) + tw(88, 22, 5, 1.1) : '') + (t >= 2 ? glint(24, 44, 6, 0.6) : ''), cls('lhq-wobble'));
    else
      inner = EF(50, 50, 46, 40, 'url(#lhq-g-glow)') + G('<path d="' + raysD(50, 50, 4, 66, 12, 8) + '" fill="url(#lhq-g-ray)" stroke="none"/>', cls('lhq-rays')) + (t === 4 ? aura(50, 50, 50, 46) : '') + EF(50, 93, 36, 5, INK, 0.15) + body +
        G(lid + bow, ' class="lhq-lid" transform="translate(-4 -17) rotate(-16 14 46)"') + EF(50, 52, 26, 5, '#fff8d0', 0.85) + tw(30, 30, 6, 0) + tw(70, 24, 7, 0.7) + tw(52, 10, 5, 1.3);
    return svg100('lhq-gift lhq-t' + t + (open ? ' open' : ''), OUT(inner));
  }
  const HEART_D = 'M50 86C34 74 10 60 10 38C10 22 22 12 34 12C42 12 48 18 50 24C52 18 58 12 66 12C78 12 90 22 90 38C90 60 66 74 50 86Z';
  function heart(full) {
    return svg100('lhq-heart' + (full ? ' full' : ' empty'), OUT(full ? S(HEART_D, '#ff4f7b', 'M70 14C82 18 90 26 90 38C90 60 66 74 50 86C64 70 76 50 70 14Z', 'M18 34Q20 22 30 20Q24 28 24 38Z') + EF(30, 32, 6, 4, '#fff', 0.7) : P(HEART_D, '#e9e3f2') + F('M70 14C82 18 90 26 90 38C90 60 66 74 50 86C64 70 76 50 70 14Z', '#d8d0e6'), 5));
  }
  function lostMarker() {
    return svg100('lhq-lost', OUT(EF(50, 92, 18, 4.5, INK, 0.18) + G(EF(50, 90, 24, 7, '#fff6a8', 0.5), cls('lhq-pulse')) +
      G(S('M50 84C40 70 24 60 24 40C24 24 36 12 50 12C64 12 76 24 76 40C76 60 60 70 50 84Z', '#ffc83d', 'M62 16C72 22 76 32 76 40C76 60 60 70 50 84C58 66 68 46 62 16Z', 'M32 34Q34 22 44 18Q36 26 36 38Z') +
        C(50, 40, 18, '#fff', sw(2.4)) + S(rr(46.5, 26, 7, 17, 3.4), '#ff5d6c') + C(50, 50, 3.8, '#ff5d6c'), cls('lhq-bounce')) + tw(18, 24, 6, 0) + tw(82, 30, 5, 0.8) + tw(80, 68, 4.5, 1.6)));
  }
  function flag(color) {
    const c = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#ff5d6c';
    return svg100('lhq-flagp', OUT(EF(34, 93, 16, 4, INK, 0.16) + S('M24 92Q24 84 34 84Q44 84 44 92Z', '#b3ab99') + S(rr(31, 10, 6, 80, 3), '#d7deea', rr(34.6, 10, 2.4, 80, 1.2)) +
      G(S('M37 14Q56 8 66 16Q76 24 88 18L84 34L88 50Q76 56 66 48Q56 42 37 48Z', c, 'M66 48Q76 56 88 50L84 34L88 18Q80 30 66 40Z', 'M42 20Q52 15 60 18Q50 20 44 26Z') + P(star5(56, 31, 7), '#fff', sw(2)), cls('lhq-wave')) + ball(34, 9, 5.5, 5.5, GOLD, { sh: false })));
  }
  function frog() {
    const g = '#6fd06a',
      b = '#d8f7b0';
    return svg100('lhq-frog', OUT(EF(50, 93, 30, 5, INK, 0.16) + G(
      S('M18 88Q8 84 14 74Q20 68 30 74Z', g) + S('M82 88Q92 84 86 74Q80 68 70 74Z', g) +
      S('M20 82Q16 46 50 42Q84 46 80 82Q78 92 50 92Q22 92 20 82Z', g, 'M72 52Q82 62 80 82Q78 92 50 92Q70 84 72 52Z') + EF(50, 76, 18, 12, b) +
      S('M14 52Q12 32 30 28Q36 18 44 26Q50 24 56 26Q64 18 70 28Q88 32 86 52Q84 66 50 66Q16 66 14 52Z', g, 'M76 34Q88 40 86 52Q84 66 50 66Q74 58 76 34Z') +
      ball(34, 28, 11, 11, g, { sh: false }) + ball(66, 28, 11, 11, g, { sh: false }) + C(34, 28, 7.2, '#fff', sw(2)) + C(66, 28, 7.2, '#fff', sw(2)) + G(CF(35, 29, 4.4, INK) + CF(67, 29, 4.4, INK) + CF(36.6, 27, 1.6, '#fff') + CF(68.6, 27, 1.6, '#fff'), cls('lhq-blink')) +
      // (its smile, and a worried face kept hidden for a misstep: a frown and tilted brows, v2.9.4)
      G(L('M38 50Q50 58 62 50', INK, 2.6), cls('lhq-frog-m')) + G(L('M40 55Q50 48 60 55', INK, 2.6) + L('M24 18L36 13M76 18L64 13', INK, 2.4), cls('lhq-frog-sad')) + EF(26, 48, 5, 3, '#ff8fa3', 0.6) + EF(74, 48, 5, 3, '#ff8fa3', 0.6) +
      S('M30 90Q24 80 34 78Q40 84 38 90Z', g) + S('M70 90Q76 80 66 78Q60 84 62 90Z', g) + F('M24 40Q26 32 32 30Q28 36 28 42Z', '#fff', 0.6), cls('lhq-frog-b'))));
  }
  // Stepping stones: viewBox 0 0 100 60, top surface centered at (50, 28) (where the frog lands).
  const STONES = [
    () => S('M8 30Q8 14 50 12Q92 14 92 30Q92 46 50 48Q8 46 8 30Z', '#5fc95a', 'M70 16Q92 20 92 30Q92 46 50 48Q78 40 70 16Z', 'M18 26Q20 18 34 16Q22 22 22 30Z') + F('M50 30L60 12L70 14Z', '#bfe6ff') + L('M50 30L50 14M50 30L24 22M50 30L28 40M50 30L72 40M50 30L80 26', dk('#5fc95a', 0.25), 1.8) + daisy(76, 32, 8, '#ffb3d1'),
    () => S('M12 30L12 44Q12 52 50 52Q88 52 88 44L88 30Z', '#a86b3c', 'M70 32L88 30L88 44Q88 52 60 52Q74 44 70 32Z') + L('M30 36L30 50M62 38L62 51', dk('#a86b3c', 0.3), 2) + S('M12 30Q12 18 50 18Q88 18 88 30Q88 42 50 42Q12 42 12 30Z', '#e8c08a') + E(50, 30, 24, 7, 'none', ' stroke="#c99a5a" stroke-width="2"') + E(50, 30, 12, 3.4, 'none', ' stroke="#c99a5a" stroke-width="2"') + S('M80 22Q86 10 94 14Q90 24 80 22Z', '#5fbf4a'),
    () => S('M10 34Q12 16 50 14Q88 16 90 34Q88 48 50 50Q12 48 10 34Z', '#c9d3dc', 'M72 18Q90 24 90 34Q88 48 50 50Q78 40 72 18Z', 'M20 28Q24 20 34 18Q26 24 24 32Z') + G(S('M0 0Q-9 -10 -5 -14Q0 -18 5 -14Q9 -10 0 0Z', '#ffb3c7') + L('M0 0L-3 -12M0 0L0 -14M0 0L3 -12', dk('#ffb3c7', 0.3), 1.4), ' transform="translate(70 34)"') + P(star5(32, 32, 7), '#ff9f6b', sw(2)),
    () => S('M8 36Q8 18 30 14Q50 10 72 14Q92 18 92 36Q90 50 50 50Q10 50 8 36Z', '#f2a65e', 'M72 14Q92 18 92 36Q90 50 50 50Q80 40 72 14Z', 'M18 28Q22 18 34 16Q24 22 24 32Z') + L('M14 36Q50 42 86 36M20 28Q50 32 82 28', dk('#f2a65e', 0.22), 2) + CF(30, 22, 2, '#fff', 0.6),
    () => EF(50, 34, 46, 22, 'url(#lhq-g-crys)') + S('M14 34L26 20L50 14L74 20L86 34L74 46L50 50L26 46Z', '#8fe8ff', 'M50 32L74 20L86 34L74 46L50 50Z', 'M26 20L50 14L50 32Z') + L('M14 34L50 32L86 34M26 20L50 32L74 20M26 46L50 32L74 46M50 14L50 50', '#4fc0e0', 1.6) + G(F(star4(30, 26, 5), '#fff'), cls('lhq-tw')),
    () => S(cloudD(50, 40, 80, 22, 5), '#ffffff', 'M74 26Q90 30 88 40L62 40Q78 36 74 26Z') + EF(30, 30, 6, 3, '#ffd6ea', 0.8) + EF(70, 30, 6, 3, '#ffd6ea', 0.8),
    () => S('M12 22L88 22L84 48Q50 54 16 48Z', '#bfe6ff', 'M70 22L88 22L84 48Q76 50 66 50Q72 36 70 22Z') + S('M12 22Q16 12 50 12Q84 12 88 22Q84 30 50 30Q16 30 12 22Z', '#e8f6ff') + F('M22 34L28 28L30 44L24 46Z', '#fff', 0.7) + F('M36 18L50 16L46 22Z', '#fff', 0.9),
  ];
  function stone(w) {
    w = Math.max(0, Math.min(6, w | 0));
    return '<svg class="lhq-art lhq-stone" viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(EF(50, 52, 40, 6, INK, 0.14) + STONES[w]()) + '</svg>';
  }

  /* =================================================================================================
   * 6. Worlds, map props, ambient layers
   * ================================================================================================= */
  const NIGHT = '#151a45';
  const dimC = (c) => mix(c, NIGHT, 0.52);
  const WORLDS = [
    ['meadow', 'First Steps', ['#bfe6ff', '#e9f9d8'], ['#a6e07a', '#69c25a'], ['#f6e2ad', '#d8b97a'], '#ff7aa8'],
    ['forest', 'Little Treasures', ['#b2e6d3', '#bfe6ff'], ['#7acb6a', '#3f9a52'], ['#e6c595', '#b8915e'], '#ff9f1c'],
    ['sands', 'Shining Sands', ['#ffe2b4', '#a6e6ee'], ['#ffe6a6', '#f2c477'], ['#fff6dc', '#e6cc92'], '#22c3c9'],
    ['canyon', 'Sun & Moon', ['#f7a08e', '#ffd9a6'], ['#f2a65e', '#d4733e'], ['#ffe2b0', '#dba468'], '#e8543a'],
    ['starry', 'Starry Path', ['#5f4fb0', '#e48fb2'], ['#7d66c2', '#4f3f8c'], ['#cbb8f4', '#9a84d6'], '#ffd84d'],
    ['sky', 'Sky Kingdom', ['#cfe8ff', '#b9a8f0'], ['#ffffff', '#d9e2ff'], ['#ffeaf6', '#efb3d4'], '#ff8fc8'],
    ['peak', 'The Great Climb', ['#92d0ff', '#d6ecff'], ['#f6fbff', '#c6dcf0'], ['#ffffff', '#a7c4e0'], '#4aa3ff'],
    ['garden', 'The Hidden Garden', ['#ffe2a8', '#d9f5e4'], ['#9fe08a', '#4fb06a'], ['#f5e6c8', '#d9c49b'], '#2fb89a'], // (v2.12.0: World 8, through its gate by the summit)
  ].map((w) => ({ key: w[0], name: w[1], sky: w[2], ground: w[3], path: w[4], accent: w[5], dim: { sky: w[2].map(dimC), ground: w[3].map(dimC), path: w[4].map(dimC) } }));

  // Props: bottom-center anchored (the point (50, height) stands on the ground).
  const prop = (h, inner, c) => '<svg class="lhq-art lhq-prop' + (c ? ' ' + c : '') + '" viewBox="0 0 100 ' + h + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(inner) + '</svg>';
  const shad = (h, w) => EF(50, h - 4, w, 4.5, INK, 0.14);
  const sway = (m, d) => '<g class="pr-sway"' + (d ? ' style="animation-delay:' + d + 's"' : '') + '>' + m + '</g>';
  const bob = (m, d) => '<g class="pr-bob"' + (d ? ' style="animation-delay:' + d + 's"' : '') + '>' + m + '</g>';
  const glow = (x, y, rx, ry, g) => '<ellipse class="pr-glow" cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + (g || 'lhq-g-glow') + ')" stroke="none"/>';
  const crown = (cx, by, w, h, c, nb) => S(cloudD(cx, by, w, h, nb || 6), c, null, null) + F(crescent(cx, by - h * 0.45, w * 0.46, h * 0.52, w * 0.1, h * 0.14), dk(c, 0.18)) + P(cloudD(cx, by, w, h, nb || 6), 'none');
  function flower(c, mid) {
    return sway(L('M50 96Q48 76 50 58', '#3f9a52', 3.4) + S('M50 82Q36 72 30 78Q38 88 50 84Z', '#6cc65a') + S('M50 76Q62 66 70 70Q64 80 50 78Z', '#6cc65a') +
      [0, 72, 144, 216, 288].map((a) => { const r = ((a - 90) * Math.PI) / 180; return ball(n(50 + 10.5 * Math.cos(r)), n(50 + 10.5 * Math.sin(r)), 7.6, 7.6, c, { hl: false }); }).join('') + ball(50, 50, 7, 7, mid || '#ffd23f', { hl: false }));
  }
  function owl(c, belly, eyeGlow) {
    return S('M30 86Q24 50 50 40Q76 50 70 86Q50 94 30 86Z', c, 'M64 50Q76 62 70 86Q60 90 52 90Q70 74 64 50Z') + P('M32 46L30 30L44 40Z', c) + P('M68 46L70 30L56 40Z', c) + EF(50, 70, 13, 14, belly) +
      L('M44 66Q47 69 50 66Q53 69 56 66M44 74Q47 77 50 74Q53 77 56 74', dk(belly, 0.3), 1.6) + S('M30 60Q22 70 30 82Q36 74 36 62Z', dk(c, 0.15)) + S('M70 60Q78 70 70 82Q64 74 64 62Z', dk(c, 0.15)) +
      C(41, 52, 8.5, eyeGlow || '#fff', sw(2.2)) + C(59, 52, 8.5, eyeGlow || '#fff', sw(2.2)) + G(CF(42, 53, 4.6, INK) + CF(60, 53, 4.6, INK) + CF(43.6, 51, 1.7, '#fff') + CF(61.6, 51, 1.7, '#fff'), cls('lhq-blink')) +
      S('M46.6 58L53.4 58L50 64Z', '#ffb23d') + L('M42 88L42 92M48 89L48 93M52 89L52 93M58 88L58 92', '#ffb23d', 2.4);
  }
  const PINE = (cx, by, s, c) => S(rr(cx - 5 * s, by - 18 * s, 10 * s, 18 * s, 3 * s), '#8a5a35') + [0, 1, 2].map((i) => { const w = (40 - i * 9) * s, y = by - 14 * s - i * 26 * s; return S('M' + n(cx - w) + ' ' + n(y) + 'Q' + n(cx) + ' ' + n(y + 8 * s) + ' ' + n(cx + w) + ' ' + n(y) + 'L' + n(cx + 4 * s) + ' ' + n(y - 36 * s) + 'Q' + cx + ' ' + n(y - 40 * s) + ' ' + n(cx - 4 * s) + ' ' + n(y - 36 * s) + 'Z', c, 'M' + n(cx + 2 * s) + ' ' + n(y - 36 * s) + 'L' + n(cx + w) + ' ' + n(y) + 'Q' + n(cx + w * 0.5) + ' ' + n(y + 5 * s) + ' ' + n(cx + 4 * s) + ' ' + n(y + 6 * s) + 'Z'); }).join('');
  const snowCap = (cx, by, s) => [0, 1, 2].map((i) => { const w = (40 - i * 9) * s, y = by - 14 * s - i * 26 * s; return P('M' + n(cx - w * 0.55) + ' ' + n(y - 17 * s) + 'L' + n(cx + 4 * s) + ' ' + n(y - 36 * s) + 'Q' + cx + ' ' + n(y - 40 * s) + ' ' + n(cx - 4 * s) + ' ' + n(y - 36 * s) + 'L' + n(cx - w * 0.55) + ' ' + n(y - 17 * s) + 'Q' + n(cx - w * 0.3) + ' ' + n(y - 12 * s) + ' ' + n(cx - w * 0.1) + ' ' + n(y - 17 * s) + 'Q' + n(cx + w * 0.15) + ' ' + n(y - 11 * s) + ' ' + n(cx + w * 0.5) + ' ' + n(y - 18 * s) + 'L' + n(cx + 4 * s) + ' ' + n(y - 36 * s) + 'Z', '#ffffff', sw(2.4)); }).join('');
  const ROCK = (c) => S('M14 94Q10 72 30 64Q40 50 58 56Q82 56 88 80Q90 94 80 96L22 96Q14 96 14 94Z', c, 'M66 58Q86 62 88 80Q90 94 80 96L64 96Q76 80 66 58Z', 'M24 74Q28 64 38 62Q30 68 28 78Z');
  const props = {
    // meadow
    'meadow-grass': prop(100, shad(100, 20) + sway(S('M30 96Q26 74 34 62Q38 80 42 96Z', '#6cc65a') + S('M40 96Q40 64 52 50Q50 76 56 96Z', '#7ad366') + S('M52 96Q58 70 72 62Q64 80 64 96Z', '#5fba52') + L('M48 90Q48 72 51 60', lt('#7ad366', 0.4), 2))),
    'meadow-flower-pink': prop(100, shad(100, 16) + flower('#ff8fcf')),
    'meadow-flower-yellow': prop(100, shad(100, 16) + flower('#ffd23f', '#ff8a3d')),
    'meadow-flower-blue': prop(100, shad(100, 16) + flower('#7fb6ff')),
    'meadow-bush': prop(100, shad(100, 40) + crown(50, 94, 80, 46, '#5fbf4a', 6) + [[34, 70], [56, 62], [68, 78], [44, 84]].map((p) => ball(p[0], p[1], 4, 4, '#ff5d6c', { sh: false })).join('')),
    'meadow-tree': prop(150, shad(150, 34) + S('M44 146Q46 112 42 96L58 96Q54 112 56 146Z', '#a86b3c', 'M52 96L58 96Q54 112 56 146L52 146Z') + sway(crown(50, 104, 84, 74, '#5fbf4a', 7) + [[34, 74], [60, 58], [66, 88], [44, 92], [50, 72]].map((p) => ball(p[0], p[1], 4.4, 4.4, '#ff5d6c', { sh: false })).join(''))),
    'meadow-fence': prop(100, shad(100, 44) + S(rr(10, 62, 80, 9, 3), '#e0a86a') + S(rr(10, 78, 80, 9, 3), '#e0a86a') + [16, 50, 84].map((x) => S('M' + (x - 6) + ' 96L' + (x - 6) + ' 56L' + x + ' 50L' + (x + 6) + ' 56L' + (x + 6) + ' 96Z', '#c98a4b', 'M' + (x + 1) + ' 52L' + (x + 6) + ' 56L' + (x + 6) + ' 96L' + (x + 1) + ' 96Z')).join('')),
    'meadow-sign': prop(100, shad(100, 18) + S(rr(46, 40, 8, 56, 3), '#a86b3c') + S('M18 30L70 30L84 41L70 52L18 52Q14 52 14 48L14 34Q14 30 18 30Z', '#e0a86a', 'M18 46L76 46L70 52L18 52Q14 52 14 48Z') + P('M26 41L50 41M42 35L50 41L42 47', 'none', ' stroke="#fff" stroke-width="3.4"') + S('M40 96Q38 88 46 88Q52 84 58 90Q64 92 62 96Z', '#6cc65a')),
    'meadow-sheep': prop(100, shad(100, 30) + L('M34 82L34 94M44 84L44 95M58 84L58 95M68 82L68 94', INK, 5) + S(bumps(ellPts(52, 66, 30, 20, 0, 360, 12).slice(0, 12), true, 0.6), '#ffffff', 'M76 58Q84 68 78 80Q66 88 50 86Q72 78 76 58Z') + S('M14 54Q12 40 26 40Q38 40 38 54Q38 66 26 66Q14 66 14 54Z', '#4a3c55') + S('M14 46Q8 42 10 50Z', '#4a3c55') + E(36, 44, 5, 3, '#4a3c55', ' transform="rotate(30 36 44)"') + S(bumps(ellPts(26, 40, 10, 6, 180, 360, 4), false, 0.6) + 'Z', '#ffffff') + cuteEyes(21, 52, 31, 52, 2.4) + EF(18, 59, 2.6, 1.6, '#ff8fa3', 0.7) + EF(34, 59, 2.6, 1.6, '#ff8fa3', 0.7)),
    // forest
    'forest-pine': prop(150, shad(150, 30) + sway(PINE(50, 146, 1, '#2f9a5c'))),
    'forest-oak': prop(150, shad(150, 36) + S('M42 146Q46 116 40 96L60 96Q54 116 58 146Z', '#8a5a35', 'M52 96L60 96Q54 116 58 146L52 146Z') + L('M50 112L40 100M52 120L62 104', '#8a5a35', 4) + sway(crown(50, 106, 92, 80, '#3f9a52', 8) + CF(30, 70, 6, '#fff', 0.15))),
    'forest-mushroom': prop(100, shad(100, 28) + S('M62 96L64 78L74 78L76 96Z', '#fff1d6') + S('M56 80Q56 64 69 64Q82 64 82 80Z', '#ff9f3d') + S('M36 96Q34 78 38 64L56 64Q60 78 58 96Z', '#fff1d6', 'M50 64L56 64Q60 78 58 96L52 96Q54 78 50 64Z') + S('M18 68Q18 36 47 36Q76 36 76 68Q76 72 70 72L24 72Q18 72 18 68Z', '#ef4b4b', 'M60 40Q76 48 76 68Q76 72 70 72L62 72Q66 52 60 40Z', 'M26 56Q28 44 38 40Q32 48 30 58Z') + [[34, 52, 5], [50, 46, 4], [62, 58, 5.4], [44, 64, 3.4]].map((p) => CF(p[0], p[1], p[2], '#fff')).join('')),
    'forest-log': prop(100, shad(100, 42) + S('M14 66L78 62Q90 62 90 78Q90 94 78 94L14 94Z', '#a86b3c', 'M14 86L80 88Q86 88 88 84Q86 94 78 94L14 94Z') + L('M28 72L60 70M24 84L52 82', dk('#a86b3c', 0.3), 2) + S('M6 80Q6 64 16 64Q26 64 26 80Q26 96 16 96Q6 96 6 80Z', '#e8c08a') + E(16, 80, 5, 8, 'none', ' stroke="#c99a5a" stroke-width="2"') + S('M40 64Q46 54 56 60Q62 56 66 62Z', '#6cc65a') + ball(72, 58, 5, 4, '#ef4b4b', { sh: false }) + L('M72 62L72 66', '#fff1d6', 3)),
    'forest-fern': prop(100, shad(100, 30) + sway(['M50 96Q40 60 16 46', 'M50 96Q48 56 40 30', 'M50 96Q58 56 70 34', 'M50 96Q66 66 88 54'].map((d) => DL(d, '#45b45e', 3.4)).join('') + [[24, 52], [30, 60], [42, 40], [44, 52], [64, 44], [60, 56], [78, 58], [70, 66]].map((p) => S('M' + p[0] + ' ' + p[1] + 'q-4 -8 4 -10q4 6 -4 10Z', '#5fd27a')).join(''))),
    'forest-fox': prop(100, shad(100, 30) + S('M60 92Q90 92 88 66Q86 54 76 58Q82 70 72 80Q62 86 60 92Z', '#ff8a3d') + S('M80 62Q86 54 88 62Q90 70 86 72Q84 66 80 62Z', '#fff4e0') + S('M30 94Q26 66 46 60Q66 64 66 94Z', '#ff8a3d', 'M58 66Q68 74 66 94L58 94Q62 78 58 66Z') + EF(46, 82, 9, 11, '#fff4e0') + P('M26 36L28 16L42 28Z', '#ff8a3d') + P('M66 36L64 16L50 28Z', '#ff8a3d') + F('M29 30L30 21L37 27Z', '#5a3a28') + F('M63 30L62 21L55 27Z', '#5a3a28') + S('M22 40Q22 26 46 26Q70 26 70 40Q70 54 46 62Q22 54 22 40Z', '#ff8a3d') + F('M46 62Q36 58 32 48Q40 46 46 50Q52 46 60 48Q56 58 46 62Z', '#fff4e0') + P('M43 50L49 50L46 54Z', INK, sw(1.6)) + cuteEyes(37, 40, 55, 40, 3) + EF(32, 47, 3, 1.8, '#ff8fa3', 0.7) + EF(60, 47, 3, 1.8, '#ff8fa3', 0.7)),
    'forest-owl': prop(100, shad(100, 30) + owl('#a8754a', '#f2d9b0')),
    // sands
    'sands-palm': prop(150, shad(150, 30) + sway(S('M44 146Q40 104 54 66L62 68Q52 104 56 146Z', '#b8834a') + L('M44 130L56 130M44 114L56 115M46 98L57 100M50 84L59 86', dk('#b8834a', 0.3), 2) + ['M58 66Q38 46 10 56Q32 54 58 70Z', 'M58 66Q72 42 98 50Q74 52 60 70Z', 'M58 66Q28 72 20 96Q36 76 59 70Z', 'M59 68Q86 72 90 96Q78 76 58 70Z', 'M58 66Q56 40 72 28Q64 48 60 68Z'].map((d) => S(d, '#45b45e')).join('') + ball(54, 72, 5.4, 5.4, '#8a5a35', { hl: false }) + ball(64, 72, 5.4, 5.4, '#8a5a35', { hl: false }))),
    'sands-shell': prop(100, shad(100, 24) + S('M50 92L26 80Q18 56 50 44Q82 56 74 80Z', '#ffb3c7', 'M50 44Q82 56 74 80L50 92Q68 74 50 44Z') + L('M50 90L50 48M50 90L36 54M50 90L64 54M50 90L28 70M50 90L72 70', dk('#ffb3c7', 0.25), 1.8) + S('M42 94Q50 86 58 94Z', '#ff9fb5')),
    'sands-starfish': prop(100, shad(100, 26) + S(star5(50, 66, 30, 15, 0), '#ff9f6b', null, null) + [[50, 46], [66, 62], [60, 80], [40, 80], [34, 62]].map((p) => CF(p[0], p[1], 2, '#ffd08a')).join('') + cuteEyes(45, 64, 55, 64, 2.4) + smile(50, 70, 2.6, 1.8)),
    'sands-castle': prop(100, shad(100, 40) + S(rr(20, 56, 60, 40, 4), '#f2c477', 'M66 56L76 56Q80 56 80 60L80 92Q80 96 76 96L66 96Z') + S(rr(12, 42, 20, 54, 3), '#ffe08a') + S(rr(68, 42, 20, 54, 3), '#ffe08a') + S(rr(38, 30, 24, 30, 3), '#ffe08a') + L('M12 42L12 36L18 36L18 42M26 42L26 36L32 36L32 42M68 42L68 36L74 36L74 42M82 42L82 36L88 36L88 42', INK, 2.4) + P('M42 96L42 82Q42 74 50 74Q58 74 58 82L58 96Z', '#a86b3c') + L('M50 30L50 14', INK, 2.4) + P('M50 14L62 18L50 22Z', '#ff5d6c', sw(2)) + CF(22, 64, 2.4, '#fff', 0.7) + CF(76, 70, 2.4, '#fff', 0.7)),
    'sands-crab': prop(100, shad(100, 30) + L('M30 80L18 92M34 84L26 94M70 80L82 92M66 84L74 94', INK, 3.4) + DL('M32 70Q20 60 22 46', '#ef4b4b', 4) + DL('M68 70Q80 60 78 46', '#ef4b4b', 4) + S('M14 42Q10 30 22 28Q30 30 26 40Q22 36 20 42Z', '#ef4b4b') + S('M86 42Q90 30 78 28Q70 30 74 40Q78 36 80 42Z', '#ef4b4b') + S('M22 78Q20 58 50 56Q80 58 78 78Q76 90 50 90Q24 90 22 78Z', '#ef4b4b', 'M68 60Q80 66 78 78Q76 90 50 90Q70 82 68 60Z', 'M30 66Q34 60 42 59Q34 64 33 70Z') + L('M42 58L40 48M58 58L60 48', INK, 2.2) + C(40, 46, 4.4, '#fff', sw(2)) + C(60, 46, 4.4, '#fff', sw(2)) + CF(40.6, 46.6, 2.2, INK) + CF(60.6, 46.6, 2.2, INK) + smile(50, 74, 4, 2)),
    'sands-boat': prop(100, STKBY.boat()),
    'sands-rock': prop(100, shad(100, 40) + ROCK('#b9c3cf') + S('M70 96Q72 80 66 70Q78 80 76 96Z', '#45b45e') + S('M78 96Q84 84 88 82Q86 90 84 96Z', '#5fd27a')),
    // canyon
    'canyon-cactus': prop(150, shad(150, 24) + S('M38 146L38 50Q38 36 50 36Q62 36 62 50L62 146Z', '#4fb36b', 'M54 38Q62 40 62 50L62 146L54 146Z', 'M42 54Q42 44 47 40Q44 48 45 60Z') + S('M38 100L28 100Q18 100 18 88L18 70Q18 62 25 62Q32 62 32 70L32 86L38 86Z', '#4fb36b') + S('M62 88L72 88Q82 88 82 76L82 62Q82 54 75 54Q68 54 68 62L68 74L62 74Z', '#4fb36b') + L('M46 56L46 140M54 56L54 140', dk('#4fb36b', 0.25), 1.8) + daisy(50, 36, 9, '#ff8fcf', '#ffd23f')),
    'canyon-mesa': prop(100, shad(100, 46) + S('M4 96L16 44Q18 36 28 36L74 36Q82 36 84 44L96 96Z', '#e0773f', 'M74 36Q82 36 84 44L96 96L76 96Q80 64 74 36Z', 'M18 50Q20 42 28 40Q22 46 22 56Z') + F('M10 70L90 70L92 78L8 78Z', '#f2a65e') + F('M14 54L86 54L87 58L13 58Z', '#c25e34') + P('M4 96L16 44Q18 36 28 36L74 36Q82 36 84 44L96 96Z', 'none') + S('M16 36Q30 28 50 30Q70 28 84 36Z', '#ffb36b')),
    'canyon-dune': prop(100, shad(100, 46) + S('M2 96Q26 54 56 58Q84 62 98 96Z', '#ffd08a', 'M56 58Q84 62 98 96L60 96Q70 74 56 58Z', 'M18 80Q30 64 44 62Q30 68 24 82Z') + L('M24 84Q44 74 64 80M40 92Q60 84 78 90', dk('#ffd08a', 0.22), 2)),
    'canyon-lantern': prop(100, shad(100, 20) + glow(50, 56, 34, 30) + G(STKBY.lantern(), ' transform="translate(50 96) scale(.92) translate(-50 -92)"')),
    'canyon-flower': prop(100, shad(100, 30) + sway(S('M50 96Q30 84 20 70Q36 72 50 88Z', '#7fbf5a') + S('M50 96Q70 84 80 70Q64 72 50 88Z', '#7fbf5a') + L('M50 96L50 60M50 80L36 54M50 80L66 52', '#5a9a4a', 3) + daisy(50, 54, 11, '#ff7a59', '#ffd23f') + daisy(34, 52, 8, '#ff9fcf', '#ffd23f') + daisy(68, 50, 8, '#ffb43d', '#fff3b0'))),
    'canyon-camel': prop(100, shad(100, 34) + G(OUT(PET['camel-buddy'].d(), 3 / 1.15), tf(54, 96, 1.15))),
    // starry
    'starry-mushroom': prop(100, shad(100, 30) + glow(48, 56, 44, 34, 'lhq-g-mush') + S('M62 96L63 80L71 80L72 96Z', '#e8f6ff') + S('M54 82Q54 68 67 68Q80 68 80 82Z', '#5fe8d0') + S('M38 96Q36 76 40 62L54 62Q58 76 56 96Z', '#e8f6ff') + S('M20 66Q20 38 47 38Q74 38 74 66Q74 70 68 70L26 70Q20 70 20 66Z', '#3fd6c4', 'M60 42Q74 50 74 66Q74 70 68 70L62 70Q66 52 60 42Z', 'M28 54Q30 44 38 41Q32 48 31 56Z') + [[34, 54, 4], [50, 48, 3.4], [60, 58, 4.4]].map((p) => CF(p[0], p[1], p[2], '#d8fff6')).join('')),
    'starry-crystal': prop(100, shad(100, 34) + glow(50, 58, 44, 40, 'lhq-g-crys') + S('M26 96L20 60L32 46L40 62L38 96Z', '#b99cff', 'M32 46L40 62L38 96L32 96Z') + S('M62 96L64 56L76 44L84 62L76 96Z', '#8fe8ff', 'M76 44L84 62L76 96L72 96Z') + S('M36 96L38 40L50 18L62 40L64 96Z', '#d6b8ff', 'M50 18L62 40L64 96L52 96Z', 'M42 44L48 28L46 60Z') + G(F(star4(46, 30, 6), '#fff'), cls('lhq-tw'))),
    'starry-lantern': prop(100, shad(100, 20) + DL('M50 96L50 30Q50 16 64 16Q74 16 74 26', '#5a4a7a', 3) + L('M74 26L74 34', INK, 2) + glow(74, 52, 26, 26) + S('M66 34L82 34L84 40L64 40Z', '#5a4a7a') + S('M65 40L83 40Q86 52 82 64L66 64Q62 52 65 40Z', '#ffe27a', null, 'M68 44Q66 52 68 60Q66 52 68 44Z') + S('M66 64L82 64L80 69L68 69Z', '#5a4a7a')),
    'starry-moon': prop(100, bob(S(cloudD(50, 90, 76, 22, 5), '#e9e2ff', 'M74 76Q86 80 86 88L60 90Q76 86 74 76Z') + glow(50, 50, 40, 36, 'lhq-g-moon') + S(crescent(48, 52, 28, 28, -18, 12), '#fff3b0') + L('M34 58Q37 61 40 58', INK, 2.2) + EF(32, 64, 3, 2, '#ff8fa3', 0.6))),
    'starry-owl': prop(100, shad(100, 30) + owl('#7a62b8', '#c9b8f2', '#fff6c8')),
    'starry-star': prop(100, shad(100, 16) + S(rr(47, 60, 6, 36, 3), '#5a4a7a') + bob(glow(50, 40, 40, 36) + G(OUT(STKBY.star(), 3 / 0.62), ' transform="translate(50 40) scale(.62) translate(-50 -52)"'))),
    // sky
    'sky-island': prop(100, bob(S('M14 54Q50 44 86 54L66 80Q56 96 50 98Q44 96 34 80Z', '#b98a62', 'M60 52L86 54L66 80Q56 96 50 98Q62 74 60 52Z') + L('M30 66L40 74M56 70L62 62', dk('#b98a62', 0.3), 2) + S('M12 54Q14 44 50 42Q86 44 88 54Q86 60 50 60Q14 60 12 54Z', '#7ad366') + S(rr(30, 30, 5, 14, 2), '#8a5a35') + crown(32, 34, 26, 22, '#5fbf4a', 4) + PINE(64, 50, 0.32, '#3f9a52'))),
    'sky-rainbow': prop(100, G(STKBY.rainbow(), ' transform="translate(0 22)"')),
    'sky-kite': prop(150, L('M50 146Q40 120 52 96Q62 74 56 66', INK, 1.8) + sway(G(STKBY.kite(), ' transform="translate(6 -6) scale(.8)"'))),
    'sky-rock': prop(100, bob(S('M18 50Q30 34 52 38Q76 36 84 52L62 82Q52 92 44 84Z', '#a7a3c8', 'M66 40Q80 42 84 52L62 82Q56 88 52 88Q70 64 66 40Z', 'M26 48Q32 40 42 40Q32 44 30 52Z') + S('M40 44L44 22L52 16L56 36L50 46Z', '#8fe8ff') + S('M56 44L62 30L68 34L64 46Z', '#d6b8ff') + G(F(star4(46, 26, 4.6), '#fff'), cls('lhq-tw')))),
    'sky-balloon': prop(150, bob(L('M34 96L42 118M66 96L58 118', INK, 2) + S(rr(40, 118, 20, 18, 4), '#c98a4b') + L('M40 124L60 124', dk('#c98a4b', 0.3), 1.8) + F('M50 10C24 10 14 32 18 54C22 76 38 90 50 98C62 90 78 76 82 54C86 32 76 10 50 10Z', '#ff6b6b') + F('M50 10C40 12 34 32 36 54C38 76 44 90 50 98C56 90 62 76 64 54C66 32 60 12 50 10Z', '#ffd23f') + F('M50 10C47 14 45 32 46 54C47 76 48 90 50 98C52 90 53 76 54 54C55 32 53 14 50 10Z', '#5fb2ff') + F(crescent(50, 52, 33, 44, 8, 0), '#3a2463', 0.15) + F('M26 36Q30 20 42 16Q32 26 30 40Z', '#fff', 0.55) + P('M50 10C24 10 14 32 18 54C22 76 38 90 50 98C62 90 78 76 82 54C86 32 76 10 50 10Z', 'none') + L('M36 54Q38 76 50 98Q62 76 64 54M50 10L50 98', INK, 1.8, ' opacity=".5"'))),
    'sky-cloud': prop(100, bob(S(cloudD(50, 80, 86, 44, 6), '#ffffff', 'M80 62Q94 68 92 80L60 82Q80 76 80 62Z') + EF(30, 72, 5, 3, '#ffd6ea', 0.8))),
    // peak
    'peak-pine': prop(150, shad(150, 30) + sway(PINE(50, 146, 1, '#2f8a6a') + snowCap(50, 146, 1))),
    'peak-rock': prop(100, shad(100, 40) + ROCK('#9aa6bf') + S('M20 70Q26 60 34 62Q40 50 58 56Q76 56 84 70Q76 66 66 70Q58 64 48 70Q38 64 30 70Q24 68 20 70Z', '#ffffff')),
    'peak-snowman': prop(100, shad(100, 30) + ball(50, 76, 24, 20, '#ffffff', { shc: '#cfe0f2' }) + ball(50, 44, 17, 16, '#ffffff', { shc: '#cfe0f2' }) + S('M34 52Q50 60 66 52L66 58Q50 66 34 58Z', '#ff5d6c') + S('M58 56L66 74L58 74L54 58Z', '#ff5d6c') + cuteEyes(44, 40, 56, 40, 2.6) + P('M50 45L62 48L50 50Z', '#ff9f3d', sw(2)) + EF(40, 47, 3, 2, '#ff8fa3', 0.7) + EF(60, 47, 3, 2, '#ff8fa3', 0.7) + CF(50, 70, 2.4, INK) + CF(50, 80, 2.4, INK) + DL('M28 70L14 58', '#8a5a35', 2.4) + DL('M72 70L86 58', '#8a5a35', 2.4) + S('M38 30L62 30L60 26Q50 20 40 26Z', '#4a6cff') + S(rr(36, 28, 28, 5, 2), '#3d5a99')),
    'peak-crystal': prop(100, shad(100, 32) + glow(50, 60, 40, 36, 'lhq-g-crys') + S('M24 96L22 66L32 54L40 70L38 96Z', '#bfe6ff', 'M32 54L40 70L38 96L32 96Z') + S('M60 96L62 62L72 52L80 66L74 96Z', '#d6f0ff', 'M72 52L80 66L74 96L70 96Z') + S('M36 96L38 44L50 22L62 44L62 96Z', '#e8f8ff', 'M50 22L62 44L62 96L52 96Z', 'M42 46L48 30L46 62Z') + G(F(star4(46, 34, 5.4), '#fff'), cls('lhq-tw')) + S('M16 96Q30 86 50 90Q70 86 84 96Z', '#ffffff')),
    'peak-flag': prop(100, shad(100, 24) + S('M30 96Q36 84 50 86Q64 84 70 96Z', '#ffffff') + S(rr(46, 14, 6, 80, 3), '#d7deea') + G(S('M52 18Q68 12 76 20Q84 26 94 22L90 36L94 50Q84 54 76 48Q68 42 52 48Z', '#4aa3ff', 'M76 48Q84 54 94 50L90 36L94 22Q86 32 76 40Z') + P(star5(70, 33, 6), '#fff', sw(2)), cls('lhq-wave')) + ball(49, 13, 5, 5, GOLD, { sh: false })),
  };
  /* ---------- v2.1: more life on the map: landmarks (one big feature per world) and little walkers ---------- */
  // m is drawn around (0, 0) and turns about its own center, placed at (cx, cy)
  const spin = (m, cx, cy, d) => '<g transform="translate(' + cx + ' ' + cy + ')"><g class="pr-spin"' + (d ? ' style="animation-duration:' + d + 's"' : '') + '>' + m + '</g></g>';
  const bunny = (c) => S('M30 92Q24 70 44 64Q66 62 70 82Q72 94 56 94Z', c, 'M60 66Q72 74 70 86Q68 94 58 94Q66 80 60 66Z') + ball(72, 84, 6, 6, '#ffffff', { sh: false, hl: false }) +
    S('M38 52Q30 26 38 22Q46 22 46 50Z', c) + F('M39 46Q35 32 39 28Q42 30 42 46Z', '#ffb3c7') + S('M48 50Q48 22 56 22Q64 26 54 52Z', c) + F('M51 46Q52 30 55 28Q58 32 53 46Z', '#ffb3c7') +
    ball(44, 62, 16, 14, c) + cuteEyes(38, 60, 50, 60, 2.6) + P('M42.5 65.5L45.5 65.5L44 67.5Z', '#ff8fa3', sw(1.4)) + cheeks(34, 66, 54, 66, 3);
  Object.assign(props, {
    // meadow: a windmill with turning sails, a cottage, a duck pond, bunnies
    'meadow-windmill': prop(150, shad(150, 34) + S('M34 146L40 60L60 60L66 146Z', '#fff1d6', 'M54 60L60 60L66 146L56 146Z') + S('M34 62Q50 36 66 62Z', '#ef6b5b', 'M50 44Q60 50 66 62L56 62Q56 52 50 44Z') +
      P('M44 146L44 124Q44 116 50 116Q56 116 56 124L56 146Z', '#a86b3c') + P(rr(45, 82, 10, 12, 3), '#7fc8ff', sw(2.2)) +
      spin([0, 90, 180, 270].map((a) => G(S('M-3 -4L-3 -48L12 -48L12 -4Z', '#ffffff', null, null) + L('M-3 -14L12 -14M-3 -26L12 -26M-3 -38L12 -38', '#d8cbb8', 1.6) + S(rr(-3, -50, 3, 48, 1.5), '#a86b3c'), ' transform="rotate(' + a + ')"')).join('') + C(0, 0, 5, '#ffd23f'), 50, 54, 9)),
    'meadow-cottage': prop(100, shad(100, 42) + S('M16 96L16 56L84 56L84 96Z', '#ffe8c2', 'M70 56L84 56L84 96L70 96Z') + S('M8 58L50 22L92 58Z', '#ef6b5b', 'M50 22L92 58L74 58Q70 40 50 22Z', 'M20 52L46 30L28 52Z') + S(rr(64, 26, 10, 18, 2), '#c98a4b') +
      '<g class="pr-smoke">' + CF(69, 18, 5, '#ffffff', 0.8) + CF(74, 8, 6.5, '#ffffff', 0.6) + '</g>' + P('M42 96L42 74Q42 68 50 68Q58 68 58 74L58 96Z', '#a86b3c') + P(rr(22, 64, 14, 12, 2), '#7fc8ff', sw(2)) + P(rr(66, 64, 12, 12, 2), '#7fc8ff', sw(2)) + S('M14 96Q20 86 28 92Q34 84 40 96Z', '#6cc65a') + daisy(24, 88, 4, '#ff8fcf')),
    'meadow-pond': prop(100, S('M6 82Q8 64 50 62Q92 64 94 82Q92 98 50 98Q8 98 6 82Z', '#5fc9e8', null, 'M18 76Q30 68 48 68Q30 72 22 80Z') + G(L('M24 86Q32 82 40 86M58 90Q66 86 74 90', '#ffffff', 2.2, ' opacity=".8"'), cls('pr-ripple')) +
      S('M66 78Q60 72 68 70Q78 70 80 76Q76 82 66 78Z', '#5fbf4a') + bob(S('M28 80Q26 70 36 70Q38 62 46 64Q50 68 46 72Q52 74 50 80Q40 84 28 80Z', '#ffffff') + P('M46 66L54 67L46 70Z', '#ffb23d', sw(1.6)) + CF(43, 66, 1.6, INK))),
    'meadow-rabbit': prop(100, shad(100, 26) + bunny('#f4efe9')),
    // forest: a deer, a squirrel, a giant old tree with a door, berry bushes
    'forest-deer': prop(100, shad(100, 30) + L('M38 76L36 96M48 78L48 96M66 76L68 96M74 74L78 96', INK, 4.4) + L('M38 76L36 96M48 78L48 96M66 76L68 96M74 74L78 96', '#b8743f', 2.2) +
      S('M30 70Q30 56 50 56Q80 54 82 66Q84 78 66 80L40 80Q30 80 30 70Z', '#c9834a', 'M74 58Q84 64 82 72Q80 80 66 80Q76 70 74 58Z') + [[50, 64], [60, 62], [66, 70], [54, 72]].map((q) => CF(q[0], q[1], 2.2, '#fff3dc', 0.9)).join('') +
      S('M28 70Q20 52 26 40L36 42Q36 56 40 66Z', '#c9834a') + L('M26 28Q22 18 16 16M26 28Q28 18 34 14M30 26Q36 22 40 24M22 24Q16 26 14 22', '#8a5a35', 2.6) + ball(30, 38, 11, 10, '#c9834a') + EF(25, 43, 5, 4, '#fff3dc') + CF(22, 42, 2, INK) + G(eye1(31, 35, 2.4), cls('lhq-blink')) + S('M38 30Q46 26 44 34Z', '#c9834a')),
    'forest-squirrel': prop(100, shad(100, 22) + S('M58 92Q86 90 84 62Q82 42 68 46Q76 56 70 70Q64 80 58 92Z', '#d9813f', 'M80 56Q86 70 80 82Q72 90 60 92Q78 80 80 56Z') + S('M30 94Q26 74 42 68Q60 68 60 94Z', '#d9813f') + EF(42, 84, 8, 9, '#ffe8c8') + ball(40, 58, 13, 12, '#d9813f') + P('M30 50L30 40L38 46Z', '#d9813f') + P('M48 48L50 38L42 44Z', '#d9813f') + cuteEyes(35, 58, 45, 58, 2.4) + CF(40, 63, 1.6, INK) + ball(52, 78, 5, 5, '#8a5a35', { hl: false }) + S('M48 74Q52 70 56 74Z', '#5a3a28')),
    // (v2.12.11) a big old apple tree: one full leafy crown (light clumps, a shaded underside, leaf marks), branches into
    // it, red apples all over and one fallen; short roots tucked under the trunk, the door and window kept
    'forest-bigtree': prop(150, shad(150, 46) + S('M34 126Q32 142 22 146L44 146Z', '#8a5a35') + S('M66 126Q68 142 78 146L56 146Z', '#7a5232') +
      S('M30 146Q38 116 34 84L66 84Q62 116 70 146Z', '#8a5a35', 'M56 84L66 84Q62 116 70 146L58 146Q60 112 56 84Z') + L('M38 120Q41 112 39 104M61 132Q59 124 61 116', '#6e4527', 1.8) +
      P('M42 146L42 124Q42 114 50 114Q58 114 58 124L58 146Z', '#5a3a28') + CF(55, 132, 1.8, GOLD) + P(rr(44, 100, 12, 9, 4.5), '#ffe27a', sw(2)) +
      sway(S('M38 92Q30 82 20 74L25 69Q34 78 43 86Z', '#8a5a35') + S('M62 90Q71 80 80 72L75 67Q67 77 57 84Z', '#8a5a35') +
        F(cloudD(50, 88, 100, 82, 9), '#3f9a52') + F(cloudD(50, 88, 92, 28, 7), '#2f8445') + F(cloudD(38, 62, 54, 40, 5), '#4fb45e') + F(cloudD(70, 54, 40, 32, 4), '#4fb45e') +
        F(cloudD(24, 80, 30, 18, 3), '#4fb45e') + F(cloudD(78, 80, 28, 16, 3), '#4fb45e') + F(cloudD(36, 40, 26, 16, 3), '#6cc96f', 0.9) + F(cloudD(66, 34, 20, 12, 3), '#6cc96f', 0.9) +
        L('M20 58q3-3 6 0M32 74q3-3 6 0M48 50q3-3 6 0M62 66q3-3 6 0M78 46q3-3 6 0M84 70q3-3 6 0M28 36q3-3 6 0M54 26q3-3 6 0M44 82q3-3 6 0', '#2f8445', 1.6) +
        P(cloudD(50, 88, 100, 82, 9), 'none') +
        [[22, 66], [32, 46], [46, 30], [62, 40], [80, 58], [44, 62], [60, 74], [76, 80], [26, 84], [54, 50], [88, 74], [70, 24], [14, 52]].map((q) => ball(q[0], q[1], 3.8, 3.6, '#ef3b4b', { x: sw(1.8) }) + L('M' + q[0] + ' ' + (q[1] - 3.4) + 'l0.8 -2', '#5a3a28', 1.4)).join('')) +
      ball(84, 142, 3.6, 3.4, '#ef3b4b', { x: sw(1.8) })),
    'forest-berries': prop(100, shad(100, 36) + crown(50, 94, 76, 44, '#3f9a52', 6) + [[30, 76], [40, 68], [56, 64], [66, 76], [48, 82], [62, 86], [36, 86]].map((q) => ball(q[0], q[1], 4, 4, '#6b5bd6', { sh: false })).join('')),
    // sands: a lighthouse with a turning beam, a beach umbrella, a turtle
    'sands-lighthouse': prop(150, shad(150, 30) + S('M28 146Q30 136 50 134Q70 136 72 146Z', '#b9c3cf') + S('M34 136L40 56L60 56L66 136Z', '#ffffff', 'M54 56L60 56L66 136L56 136Z') + F('M37.6 104L62.4 104L63.8 120L36.2 120Z', '#ef4b4b') + F('M39.4 72L60.6 72L61.6 86L38.4 86Z', '#ef4b4b') + P('M34 136L40 56L60 56L66 136Z', 'none') +
      S(rr(36, 48, 28, 8, 2), '#5a4a7a') + S(rr(40, 30, 20, 18, 3), '#fff6c8') + glow(50, 39, 30, 22) + S('M38 30Q50 14 62 30Z', '#ef4b4b') + CF(50, 16, 3, GOLD) +
      '<g class="pr-beam"><path d="M50 39L100 24L100 54Z" fill="#fff6c8" stroke="none" opacity=".5"/><path d="M50 39L0 24L0 54Z" fill="#fff6c8" stroke="none" opacity=".5"/></g>'),
    'sands-umbrella': prop(150, shad(150, 30) + S('M48 146L50 60L54 60L52 146Z', '#f3efe6') + S('M10 70Q14 34 52 32Q90 34 94 70Q82 62 72 70Q62 62 52 70Q42 62 32 70Q22 62 10 70Z', '#ff6b6b', null, null) + F('M32 70Q36 40 52 32Q44 44 42 66Z', '#ffffff', 0.85) + F('M72 70Q68 40 52 32Q62 44 62 66Z', '#ffffff', 0.85) + P('M10 70Q14 34 52 32Q90 34 94 70Q82 62 72 70Q62 62 52 70Q42 62 32 70Q22 62 10 70Z', 'none') + S(rr(14, 136, 40, 8, 3), '#5fb2ff') + S('M58 146Q60 132 74 132Q88 132 90 146Z', '#ffd23f')),
    'sands-turtle': prop(100, shad(100, 30) + G(STKBY.turtle(), ' transform="translate(50 96) scale(.8) translate(-50 -92)"')),
    // canyon: a great stone arch, a tent with a pennant, a lizard, a rolling tumbleweed
    'canyon-arch': prop(100, shad(100, 48) + S('M4 96L10 44Q14 26 34 22L66 22Q86 26 90 44L96 96L74 96L72 62Q68 44 50 44Q32 44 28 62L26 96Z', '#e0773f', 'M66 22Q86 26 90 44L96 96L80 96Q84 50 66 22Z', 'M14 50Q18 32 32 26Q20 36 18 56Z') + L('M12 70L24 70M78 64L92 64M16 56L28 54', '#c25e34', 2.4) + S('M34 22Q50 14 66 22Z', '#ffb36b')),
    'canyon-tent': prop(100, shad(100, 40) + G(STKBY.tent(), ' transform="translate(50 96) scale(.9) translate(-50 -91)"')),
    'canyon-lizard': prop(100, shad(100, 30) + S('M14 86Q30 76 50 80Q70 76 86 84Q70 92 50 90Q30 92 14 86Z', '#6fbf5a', 'M50 90Q70 92 86 84Q70 86 50 88Z') + L('M30 84L24 94M40 86L40 96M62 86L66 96M72 84L80 92', '#4f9a42', 3) + L('M14 86Q6 84 4 78', '#6fbf5a', 3) + ball(84, 82, 8, 6, '#6fbf5a', { hl: false }) + G(eye1(86, 79, 2), cls('lhq-blink')) + [[40, 82], [52, 81], [64, 82]].map((q) => CF(q[0], q[1], 2.2, '#ffd23f')).join('')),
    'canyon-tumbleweed': prop(100, shad(100, 26) + '<g class="pr-roll">' + C(50, 72, 22, '#d9b06a') + L('M32 62Q50 52 68 64M30 78Q50 88 70 76M40 54Q36 72 42 92M60 52Q66 70 58 92M28 70L72 72', '#a8823e', 2) + '</g>'),
    // starry: an observatory with a telescope, a glowing pond
    'starry-observatory': prop(150, shad(150, 40) + S('M18 146L18 92L82 92L82 146Z', '#c9b8f2', 'M70 92L82 92L82 146L70 146Z') + S('M14 94Q14 56 50 54Q86 56 86 94Z', '#e9e2ff', 'M64 58Q86 66 86 94L72 94Q72 70 64 58Z') + F('M46 56L56 56L60 94L42 94Z', '#3a2f74') +
      G(S(rr(-6, -30, 12, 40, 4), '#ffd23f', null, null) + S(rr(-8, -34, 16, 8, 3), '#5a4a7a'), ' transform="translate(52 70) rotate(28)"') + P('M42 146L42 122Q42 114 50 114Q58 114 58 122L58 146Z', '#5a4a7a') + P(rr(26, 104, 10, 10, 5), '#ffe27a', sw(2)) + P(rr(64, 104, 10, 10, 5), '#ffe27a', sw(2)) + tw(80, 30, 7, 0) + tw(20, 40, 5, 1.3)),
    'starry-pond': prop(100, glow(50, 82, 50, 22, 'lhq-g-mush') + S('M6 82Q8 66 50 64Q92 66 94 82Q92 96 50 96Q8 96 6 82Z', '#3a5c8a', null, 'M18 76Q30 70 48 70Q30 74 22 80Z') + [[30, 82], [56, 78], [72, 88], [44, 90]].map((q, i) => '<path class="lhq-tw" d="' + star4(q[0], q[1], 4) + '" fill="#fff8d0" stroke="none" style="animation-delay:-' + i * 0.7 + 's"/>').join('') + G(F(crescent(64, 84, 6, 6, -3, 2), '#fff3b0'), cls('pr-ripple'))),
    // sky: a floating castle and a little airship
    'sky-castle': prop(150, bob(S(cloudD(50, 134, 96, 34, 6), '#ffffff', 'M80 116Q96 122 94 134L64 136Q84 128 80 116Z') + S(rr(24, 74, 52, 52, 3), '#ffeaf6', 'M64 74L76 74L76 126L64 126Z') + S(rr(14, 56, 18, 70, 3), '#ffd6ea') + S(rr(68, 56, 18, 70, 3), '#ffd6ea') + S(rr(40, 46, 20, 40, 3), '#ffeaf6') +
      S('M12 58L23 32L34 58Z', '#8a63d2') + S('M66 58L77 32L88 58Z', '#8a63d2') + S('M38 48L50 18L62 48Z', '#ff8fc8') + L('M50 18L50 6', INK, 2) + G(P('M50 6L62 9L50 13Z', '#ffd23f', sw(1.8)), cls('lhq-wave')) + P('M42 126L42 106Q42 98 50 98Q58 98 58 106L58 126Z', '#8a63d2') + P(rr(18, 72, 9, 12, 4), '#7fc8ff', sw(2)) + P(rr(73, 72, 9, 12, 4), '#7fc8ff', sw(2)) + S(cloudD(30, 132, 46, 16, 4), '#ffffff'), 0)),
    'sky-airship': prop(100, bob(S('M14 40Q14 20 50 18Q86 20 86 40Q86 58 50 60Q14 58 14 40Z', '#ffb36b', 'M70 22Q86 28 86 40Q86 58 50 60Q78 50 70 22Z', 'M22 34Q26 24 40 22Q28 28 26 38Z') + L('M24 40L76 40', dk('#ffb36b', 0.2), 2) + S('M84 36L96 28L96 52L84 44Z', '#ff6b6b') + L('M34 58L38 72M66 58L62 72', INK, 2) + S('M30 72L70 72L64 86L36 86Z', '#a86b3c') + C(44, 79, 3, '#7fc8ff', sw(1.6)) + C(56, 79, 3, '#7fc8ff', sw(1.6)) + spin(S('M-1.5 -9L1.5 -9L1.5 9L-1.5 9Z', '#d7deea'), 22, 79, 0.6), 0.7)),
    // peak: an igloo, a mountain goat, a snowy cabin with a warm window
    'peak-igloo': prop(100, shad(100, 44) + S('M8 96Q8 46 50 44Q92 46 92 96Z', '#ffffff', 'M66 48Q92 58 92 96L74 96Q76 66 66 48Z') + L('M12 80L88 80M18 64L82 64M30 50L70 50M30 64L26 80M54 64L50 80M76 64L72 80M42 50L38 64M62 50L60 64', '#c6dcf0', 2) + S('M38 96L38 78Q38 66 50 66Q62 66 62 78L62 96Z', '#e8f6ff') + F('M43 96L43 80Q43 72 50 72Q57 72 57 80L57 96Z', '#3a5c8a')),
    'peak-goat': prop(100, shad(100, 30) + L('M38 76L36 96M48 78L48 96M64 76L66 96M72 74L76 96', INK, 4.4) + L('M38 76L36 96M48 78L48 96M64 76L66 96M72 74L76 96', '#e8e2d6', 2.2) + S(bumps(ellPts(56, 66, 26, 14, 0, 360, 10).slice(0, 10), true, 0.6), '#f6f3ee', 'M78 60Q86 68 78 78Q66 82 56 80Q74 74 78 60Z') +
      S('M30 64Q24 50 30 42L40 46Q38 56 42 62Z', '#f6f3ee') + ball(32, 42, 10, 9, '#f6f3ee', { shc: '#d6d0c4' }) + L('M28 36Q22 24 30 20M36 34Q40 24 46 26', '#8a7a62', 3) + G(eye1(34, 40, 2.2), cls('lhq-blink')) + S('M26 48Q28 58 32 52Z', '#d6d0c4')),
    'peak-cabin': prop(100, shad(100, 44) + S(rr(16, 56, 68, 40, 2), '#a86b3c', 'M70 56L84 56L84 96L70 96Z') + L('M16 66L84 66M16 76L84 76M16 86L84 86', '#7a4a28', 2) + S('M8 60L50 26L92 60Z', '#ffffff', 'M50 26L92 60L76 60Q70 42 50 26Z') + S(rr(64, 30, 10, 18, 2), '#7a4a28') + '<g class="pr-smoke">' + CF(69, 22, 5, '#ffffff', 0.8) + CF(74, 12, 6.5, '#ffffff', 0.6) + '</g>' + glow(34, 78, 18, 14) + P(rr(26, 70, 16, 14, 2), '#ffe27a', sw(2)) + P('M56 96L56 78Q56 72 62 72Q68 72 68 78L68 96Z', '#5a3a28')),
  });
  // (v2.12.0) the Hidden Garden's scenery: its stickers' pictures standing on the ground (they are its journal's finds too)
  const gArt = (id) => (GARDEN_STK.find((x) => x[0] === id) || [])[2];
  const gProp = (id, w, h, k) => prop(h || 100, shad(h || 100, w) + G(gArt(id)(), tf(50 - 50 * (k || 1), (h || 100) - 98 * (k || 1), k || 1)));
  // (v2.12.14) the Garden's pavilion on its lawn: it stands right on its steps (there was a gap: it floated), two glowing
  // lanterns either side and rose bushes, every outline about the pavilion's own (the hedges and roses were heavier)
  const pavilion = () => prop(110, EF(50, 106, 50, 5, INK, 0.12) + S('M1 99Q3 89 50 87Q97 89 99 99Q97 109 50 109Q3 109 1 99Z', '#6fc062', 'M1 99Q3 103 50 104Q97 103 99 99Q97 109 50 109Q3 109 1 99Z', null, sw(2.2)) + F('M10 96Q18 90.6 50 89.6Q82 90.6 90 96Q70 93 50 93Q30 93 10 96Z', '#94dc7f') +
      [8, 92].map((x) => S(cloudD(x, 92, 16, 22, 4), '#4caf50', null, null, sw(1.8)) + F(cloudD(x - 2, 78, 7, 5, 2), '#6cc96f', 0.9) + [[-3, -12], [3, -8], [-2, -2], [4, -17]].map(([dx, dy]) => CF(x + dx, 92 + dy, 1.8, '#ff5d7a')).join('')).join('') +
      [16, 84].map((x) => '<g class="pr-glow">' + CF(x, 58.5, 11, '#ffe98a', 0.3) + CF(x, 58.5, 7, '#fff2a8', 0.5) + '</g>' + S(rr(x - 1.4, 63, 2.8, 33, 1), '#4a4a5e', null, null, sw(1.6)) + S(rr(x - 3, 95, 6, 3, 1), '#4a4a5e', null, null, sw(1.6)) +
        S(rr(x - 4, 54, 8, 9.4, 2), '#ffe27a', null, null, sw(1.6)) + F(rr(x - 2.4, 55.6, 4.8, 6.2, 1.4), '#fffbe0') + CF(x, 58.6, 1.4, '#ffb020') + S('M' + (x - 5) + ' 54.4L' + x + ' 48.6L' + (x + 5) + ' 54.4Z', '#2fb8a8', null, null, sw(1.6)) + CF(x, 47.6, 1.2, GOLD)).join('') +
      G(gArt('g-pavilion')(), tf(14, 22, 0.72)) + F('M24 103Q26 98.6 50 98Q74 98.6 76 103Q50 106 24 103Z', '#ece0c2') + S(rr(20, 88, 60, 6, 2), '#e6d6b4', rr(66, 88, 14, 6, 2), null, sw(2)) + S(rr(28, 94, 44, 6, 2), '#d9c49b', rr(62, 94, 10, 6, 2), null, sw(2)) +
      S(cloudD(18, 98, 22, 11, 3), '#4caf50', null, null, sw(1.8)) + S(cloudD(82, 98, 22, 11, 3), '#4caf50', null, null, sw(1.8)) +
      [[11, 93], [18, 89], [24, 94], [76, 94], [82, 89], [89, 93]].map(([x, y]) => ball(x, y, 2.2, 2.2, '#ff5d7a', { hl: false, x: sw(1.3) })).join('') +
      L('M5 101l1-3.4l1 3.4M14 104.6l1-3.4l1 3.4M34 106.6l1-3.4l1 3.4M64 106.6l1-3.4l1 3.4M85 104.6l1-3.4l1 3.4M93 101l1-3.4l1 3.4', '#3f9a52', 1.6) +
      [[9, 99, '#fff'], [22, 103.6, '#ffd23f'], [44, 107, '#ff8fbf'], [56, 107, '#fff'], [78, 103.6, '#ffd23f'], [91, 99, '#ff8fbf']].map(([x, y, c]) => CF(x, y, 1.3, c)).join(''));
  Object.assign(props, {
    'garden-fountain': gProp('g-fountain', 36),
    // (v2.12.1) a rose arbour with a bench under it (it was an arch with a door: it looked like a second gate)
    'garden-arch': prop(110, shad(110, 42) +
      S(rr(14, 40, 8, 66, 2), '#f5efe2', rr(19, 40, 3, 66, 1.5)) + S(rr(78, 40, 8, 66, 2), '#f5efe2', rr(83, 40, 3, 66, 1.5)) +
      L('M14 56L22 64M22 56L14 64M14 76L22 84M22 76L14 84M78 56L86 64M86 56L78 64M78 76L86 84M86 76L78 84', '#d8ccb4', 1.2) +
      S('M14 46Q14 10 50 8Q86 10 86 46L78 46Q78 18 50 16Q22 18 22 46Z', '#f5efe2') +
      S(rr(30, 62, 40, 6, 2), '#c9834a') + S(rr(28, 76, 44, 7, 2.4), '#b8693a') + L('M33 68L33 76M67 68L67 76M32 83L30 102M68 83L70 102', '#5a3a28', 3.4) +
      L('M18 104Q12 86 20 70Q26 56 18 44M82 104Q88 88 80 72Q74 58 82 44', '#3f9a52', 2.2) +
      [[16, 90, -30], [22, 76, 30], [17, 60, -30], [84, 92, 30], [78, 78, -30], [84, 62, 30]].map(([x, y, a]) => E(x, y, 4.4, 2.4, '#5fd27a', ' transform="rotate(' + a + ' ' + x + ' ' + y + ')"')).join('') +
      [[18, 40], [22, 24], [34, 12], [50, 8], [66, 12], [78, 24], [82, 40]].map(([x, y]) => S(cloudD(x, y + 8, 22, 16, 3), '#4caf50')).join('') +
      [[20, 34], [30, 16], [44, 6], [58, 8], [72, 18], [82, 32], [26, 26], [66, 6], [16, 70], [84, 76]].map(([x, y], j) => ball(x, y, 3.8, 3.8, j % 3 ? '#ff5d7a' : '#ff8fbf', { hl: false })).join('')),
    // (v2.12.2) on the map, the pavilion stands in its own little garden: cypresses behind, stone steps, hedges and roses
    // (v2.12.13) it stands on a lawn of its own (outlined, lit on top, grass and little flowers along it, a paved
    // landing at the steps) so it no longer floats; rounded cypresses (pointed ones looked like spikes)
    'garden-pavilion': pavilion(),
    'garden-rose': prop(100, shad(100, 34) + crown(50, 94, 74, 44, '#4caf50', 6) + [[32, 70], [52, 60], [68, 74], [42, 84], [60, 86]].map((q) => ball(q[0], q[1], 5.4, 5.4, '#ff5d7a', { hlo: 0.5 })).join('')),
    'garden-jasmine': gProp('g-jasmine', 22),
    'garden-lily': prop(100, shad(100, 40) + EF(50, 86, 44, 11, '#5fb2ff') + E(50, 86, 44, 11, 'none') + G(gArt('g-lily')(), tf(20, 40, 0.6))),
    'garden-peacock': gProp('g-peacock', 30),
    'garden-bench': gProp('g-bench', 40, 100, 0.9),
    'garden-birdhouse': gProp('g-birdhouse', 16, 110, 1.05),
    'garden-songbird': gProp('g-songbird', 30),
    'garden-pomtree': props['meadow-tree'].replace(/#ff5d6c/g, '#c9283c'),
    'garden-palm': props['sands-palm'],
    'garden-lamp': prop(150, shad(150, 16) + S(rr(47, 40, 6, 102, 2), '#3f4f47') + S(rr(40, 138, 20, 8, 3), '#3f4f47') + S(rr(43, 130, 14, 9, 3), '#4f6157') + L('M42 64Q50 58 58 64', '#3f4f47', 2.4) + G(gArt('g-lamp')(), tf(26, 0, 0.48))), // (v2.12.1: the post holds the lamp: no gap)
  });
  // (v2.12.1) more of the Garden, to fill it out like the other worlds: just scenery (not journal finds)
  const tulip = (x, y, c) => L('M' + x + ' ' + (y + 12) + 'L' + x + ' ' + y, '#3f9a52', 1.8) + S('M' + (x - 4.4) + ' ' + y + 'Q' + (x - 5) + ' ' + (y - 9) + ' ' + (x - 2) + ' ' + (y - 8) + 'L' + x + ' ' + (y - 5) + 'L' + (x + 2) + ' ' + (y - 8) + 'Q' + (x + 5) + ' ' + (y - 9) + ' ' + (x + 4.4) + ' ' + y + 'Q' + x + ' ' + (y + 4) + ' ' + (x - 4.4) + ' ' + y + 'Z', c);
  Object.assign(props, {
    'garden-cypress': prop(150, shad(150, 18) + S(rr(46, 128, 8, 18, 2), '#8a5a35') + sway(S('M50 10Q66 42 66 84Q66 124 50 132Q34 124 34 84Q34 42 50 10Z', '#2f8a4c', 'M50 10Q66 42 66 84Q66 124 50 132Q60 100 56 60Q54 30 50 10Z', 'M44 50Q42 70 44 96Q40 70 44 50Z') + L('M44 66Q50 70 56 64M42 92Q50 98 58 90M44 116Q50 120 56 114', dk('#2f8a4c', 0.25), 1.4))),
    // (v2.12.14) a low leafy hedge with a bumpy top and little white flowers (a flat green box looked out of place)
    'garden-hedge': prop(100, shad(100, 46) + S(cloudD(50, 88, 88, 30, 7), '#4caf50', null, null) + F(cloudD(50, 88, 80, 10, 6), '#3f9a52') + F(cloudD(36, 72, 34, 10, 3), '#6cc96f', 0.9) +
      L('M22 78q3-2.6 6 0M40 70q3-2.6 6 0M58 78q3-2.6 6 0M74 70q3-2.6 6 0', '#2f8445', 1.6) + [[20, 66], [34, 60], [52, 62], [66, 60], [80, 66], [44, 76], [70, 80]].map(([x, y]) => CF(x, y, 2.4, '#ffffff') + CF(x, y, 0.9, '#ffd23f')).join('')),
    'garden-tulips': prop(100, shad(100, 44) + S('M8 82Q8 64 50 62Q92 64 92 82Q92 96 50 96Q8 96 8 82Z', '#d9c49b') + F('M16 82Q16 70 50 69Q84 70 84 82Q84 90 50 90Q16 90 16 82Z', '#8a5a35') +
      [[24, 74, '#ff5d7a'], [36, 70, '#ffd23f'], [50, 68, '#ff8fbf'], [64, 70, '#ff5d7a'], [76, 74, '#ffd23f'], [30, 82, '#ff8fbf'], [44, 80, '#ff5d7a'], [58, 80, '#ffd23f'], [70, 82, '#ff8fbf']].map(([x, y, c]) => tulip(x, y - 4, c)).join('')),
    'garden-orangetree': prop(150, shad(150, 24) + S('M30 120L70 120L64 146L36 146Z', '#d9733a', 'M58 120L70 120L64 146L56 146Z') + S(rr(26, 114, 48, 9, 3), '#e8894a') + S('M47 114Q48 96 46 82L54 82Q52 96 53 114Z', '#a86b3c') +
      sway(crown(50, 90, 70, 62, '#45a84a', 7) + [[32, 62], [56, 50], [66, 74], [42, 80], [50, 64], [72, 56], [28, 80]].map((q) => ball(q[0], q[1], 5, 5, '#ff9f1c', { sh: false })).join(''))),
    'garden-urn': prop(100, shad(100, 22) + S('M32 62Q30 76 38 88L36 94L64 94L62 88Q70 76 68 62Z', '#d9733a', 'M60 62L68 62Q70 76 62 88L64 94L58 94Q64 76 60 62Z') + S(rr(28, 56, 44, 8, 3), '#e8894a') + L('M36 76L64 76', '#b85a2a', 1.6) +
      S(cloudD(50, 58, 46, 26, 4), '#5fbf4a') + [[36, 44], [50, 38], [64, 44], [44, 50], [58, 50]].map(([x, y], j) => ball(x, y, 4, 4, ['#ff5d7a', '#ffffff', '#ff8fbf', '#ffd23f', '#ff5d7a'][j], { hl: false })).join('') + L('M30 58Q22 66 26 76M70 58Q78 66 74 78', '#3f9a52', 1.8)),
  });
  const WALKERS = ['meadow-sheep', 'meadow-rabbit', 'forest-fox', 'forest-deer', 'forest-squirrel', 'sands-crab', 'sands-turtle', 'canyon-camel', 'canyon-lizard', 'canyon-tumbleweed', 'peak-goat', 'peak-snowman', 'garden-peacock'];
  // animals drawn facing left (their head or face on the left); the rest face right or straight ahead
  const FACE_LEFT = ['meadow-sheep', 'meadow-rabbit', 'forest-fox', 'forest-deer', 'forest-squirrel', 'canyon-camel', 'peak-goat'];
  const LANDMARKS = ['meadow-windmill', 'forest-bigtree', 'sands-lighthouse', 'canyon-arch', 'starry-observatory', 'sky-castle', 'peak-cabin', 'garden-arch'];
  props['peak-summit'] = '<svg class="lhq-art lhq-prop" viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(
    EF(100, 154, 90, 6, INK, 0.12) + glow(110, 34, 50, 40) + S('M4 156L70 52Q86 30 104 46L120 62Q132 50 146 66L196 156Z', '#9aa6bf', 'M104 46L120 62Q132 50 146 66L196 156L130 156Q136 100 104 46Z', 'M24 132L62 72Q50 100 34 136Z') +
    S('M52 82L70 52Q86 30 104 46L120 62Q132 50 146 66L158 86Q146 80 136 88Q124 78 112 90Q98 76 86 88Q72 78 62 88Q56 82 52 82Z', '#ffffff', 'M104 46L120 62Q132 50 146 66L158 86Q146 80 136 88Q124 78 118 84Q120 64 104 46Z') +
    S(rr(105, 4, 5, 40, 2.4), '#d7deea') + G(S('M110 6Q124 2 132 8Q140 14 150 10L146 22L150 34Q140 38 132 32Q124 26 110 32Z', '#ff5d6c', 'M132 32Q140 38 150 34L146 22L150 10Q142 20 132 26Z') + P(star5(128, 19, 5.4), '#fff', sw(2)), cls('lhq-wave')) + ball(107.5, 4, 4.4, 4.4, GOLD, { sh: false }) + tw(84, 24, 6, 0) + tw(150, 46, 5, 1) +
    // (v2.12.2) its foot in the snow: drifts over the straight edge, rocks, little snowy pines and a bit of mist, so
    // the mountain stands in the world instead of on it
    F('M0 150Q40 132 80 142Q100 136 124 142Q160 130 200 148L200 160L0 160Z', '#eef4fb', 0.85) +
    S('M30 156Q26 144 38 142Q48 140 52 150L54 156Z', '#8f9bb5', 'M44 142Q52 144 54 156L46 156Q48 148 44 142Z') + S('M150 156Q148 146 158 145Q166 146 168 156Z', '#8f9bb5') +
    PINE(14, 158, 0.42, '#2f8a5c') + PINE(186, 158, 0.36, '#2f8a5c') + PINE(172, 160, 0.3, '#3f9a6c') +
    [[14, 0.42], [186, 0.36], [172, 0.3]].map(([x, k]) => F('M' + n(x - 9 * k) + ' ' + n(160 - 14 * k - 66 * k) + 'Q' + x + ' ' + n(160 - 14 * k - 80 * k) + ' ' + n(x + 9 * k) + ' ' + n(160 - 14 * k - 66 * k) + 'Z', '#ffffff')).join('') +
    F('M-4 162Q10 148 30 152Q46 146 62 154Q84 146 104 154Q124 146 142 154Q164 146 182 152Q196 148 204 162Z', '#ffffff') + L('M30 152Q46 146 62 154M104 154Q124 146 142 154', '#d6e2f0', 1.6)
  ) + '</svg>';
  const PROPS_BY_WORLD = [
    ['meadow-grass', 'meadow-flower-pink', 'meadow-flower-yellow', 'meadow-flower-blue', 'meadow-bush', 'meadow-tree', 'meadow-fence', 'meadow-sign', 'meadow-sheep', 'meadow-rabbit', 'meadow-pond', 'meadow-cottage', 'meadow-sheep', 'meadow-rabbit', 'meadow-tree'],
    ['forest-pine', 'forest-oak', 'forest-mushroom', 'forest-log', 'forest-fern', 'forest-fox', 'forest-owl', 'forest-deer', 'forest-squirrel', 'forest-berries', 'forest-pine', 'forest-pine', 'forest-oak'],
    ['sands-palm', 'sands-shell', 'sands-starfish', 'sands-castle', 'sands-crab', 'sands-rock', 'sands-umbrella', 'sands-turtle', 'sands-palm', 'sands-crab', 'sands-shell'],
    ['canyon-cactus', 'canyon-mesa', 'canyon-dune', 'canyon-lantern', 'canyon-flower', 'canyon-camel', 'canyon-tent', 'canyon-lizard', 'canyon-tumbleweed', 'canyon-cactus'],
    ['starry-mushroom', 'starry-crystal', 'starry-lantern', 'starry-moon', 'starry-owl', 'starry-star', 'starry-pond', 'starry-mushroom', 'starry-crystal'],
    ['sky-island', 'sky-rainbow', 'sky-kite', 'sky-rock', 'sky-balloon', 'sky-cloud', 'sky-airship', 'sky-cloud', 'sky-balloon'],
    ['peak-pine', 'peak-rock', 'peak-snowman', 'peak-crystal', 'peak-flag', 'peak-igloo', 'peak-goat', 'peak-pine', 'peak-summit'],
    ['garden-pomtree', 'garden-rose', 'garden-fountain', 'garden-jasmine', 'garden-lily', 'garden-peacock', 'garden-bench', 'garden-birdhouse', 'garden-songbird', 'garden-palm', 'garden-lamp', 'garden-rose', 'garden-pomtree', 'garden-jasmine', 'garden-pavilion'],
  ];
  // (v2.12.1) the Garden's scenery that isn't in its journal: placed with the rest, more of it, so the Garden is as full as
  // the other worlds (kept apart from PROPS_BY_WORLD, which the journal reads)
  const SCENERY_EXTRA = { 7: ['garden-cypress', 'garden-hedge', 'garden-tulips', 'garden-orangetree', 'garden-urn', 'garden-cypress', 'garden-hedge', 'garden-tulips', 'garden-cypress', 'garden-urn'] };

  /* ---------- ambient layers: small, slow, low-contrast decorations over a world ---------- */
  function rnd(seed) {
    let x = seed * 9301 + 49297;
    return () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  }
  const mini = (vb, inner) => '<svg viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" focusable="false">' + inner + '</svg>';
  const AMB = {
    bfly: (c) => mini('-20 -20 40 40', OUT(G(S('M-1 -2C-8 -16 -20 -12 -17 -3C-15 3 -7 2 -1 0Z', c) + S('M-1 1C-8 2 -14 8 -9 12C-5 14 -2 8 -1 3Z', lt(c, 0.3)), cls('lhq-flap')) + G(G(S('M-1 -2C-8 -16 -20 -12 -17 -3C-15 3 -7 2 -1 0Z', c) + S('M-1 1C-8 2 -14 8 -9 12C-5 14 -2 8 -1 3Z', lt(c, 0.3)), cls('lhq-flap')), ' transform="scale(-1 1)"') + P(limb(0, -6, 0, 9, 2.2, 1.8), '#5b4a8a'), 2)),
    tuft: (c) => mini('0 0 60 40', OUT(G(S('M14 40Q12 24 18 14Q20 28 24 40Z', c) + S('M22 40Q24 16 32 6Q30 26 34 40Z', lt(c, 0.15)) + S('M32 40Q38 20 48 14Q42 28 42 40Z', c), cls('pr-sway')), 2)),
    leaf: (c) => mini('-12 -12 24 24', OUT(S('M0 -10Q10 -6 8 4Q4 10 0 10Q-4 10 -8 4Q-10 -6 0 -10Z', c) + L('M0 -8L0 10', dk(c, 0.3), 1.2), 1.6)),
    bird: (c) => mini('-24 -16 48 32', OUT(G(L('M-20 -4Q-10 -12 -2 0', INK, 2.4) + L('M20 -4Q10 -12 2 0', INK, 2.4), cls('pr-flap')) + ball(0, 2, 6, 4.6, c, { hl: false }), 2)),
    gull: () => mini('-24 -16 48 32', G(L('M-20 0Q-10 -10 0 0Q10 -10 20 0', '#ffffff', 3.4), cls('pr-flap'))),
    hawk: () => mini('-40 -16 80 32', G(F('M0 -2Q-14 -12 -36 -6Q-20 -2 -12 4L0 2L12 4Q20 -2 36 -6Q14 -12 0 -2Z', '#8a5a36', 0.8) + F('M-4 0Q0 -6 4 0L2 10L-2 10Z', '#8a5a36', 0.8))),
    wave: () => mini('0 0 200 20', L('M0 10Q12 2 25 10T50 10T75 10T100 10T125 10T150 10T175 10T200 10', '#ffffff', 2.6)),
    dot: (g) => mini('-10 -10 20 20', '<circle r="10" fill="url(#' + g + ')"/>'),
    star: () => mini('-10 -10 20 20', '<path d="' + star4(0, 0, 9) + '" fill="#fff8d0"/>'),
    cloud: () => mini('0 0 200 80', F(cloudD(100, 66, 180, 56, 5), '#ffffff', 0.85)),
    flake: () => mini('-10 -10 20 20', L('M0 -8L0 8M-7 -4L7 4M-7 4L7 -4', '#ffffff', 2.2) + CF(0, 0, 2.4, '#ffffff')),
  };
  function ambient(w) {
    w = Math.max(0, Math.min(7, w | 0));
    const r = rnd(w + 3),
      p = (a, b) => n(a + (b - a) * r());
    let h = '';
    const el = (c, st, svg) => (h += '<span class="amb ' + c + '" style="' + st + '">' + svg + '</span>');
    const across = (svg, wpx, hpx, top, dur, inner) => el('amb-across', 'top:' + top + '%;width:' + wpx + 'px;height:' + hpx + 'px;animation-duration:' + dur + 's;animation-delay:-' + p(0, dur) + 's', '<span class="amb ' + (inner || 'amb-bob') + '">' + svg + '</span>');
    const fall = (svg, sz, dur, inner) => el('amb-fall', 'left:' + p(2, 94) + '%;width:' + sz + 'px;height:' + sz + 'px;animation-duration:' + dur + 's;animation-delay:-' + p(0, dur) + 's', '<span class="amb ' + (inner || 'amb-swayx') + '" style="animation-delay:-' + p(0, 3) + 's">' + svg + '</span>');
    const spot = (c, svg, sz, l, t, dur) => el(c, 'left:' + l + '%;' + (t > 80 ? 'top:auto;bottom:' + n(100 - t) + '%' : 'top:' + t + '%') + ';width:' + sz + 'px;height:' + sz + 'px;animation-duration:' + dur + 's;animation-delay:-' + p(0, dur) + 's', svg);
    const key = WORLDS[w].key;
    if (key === 'meadow') {
      across(AMB.bfly('#ff8fcf'), 26, 26, p(30, 50), 38);
      across(AMB.bfly('#ffd23f'), 22, 22, p(55, 75), 46);
      [[2, 99], [20, 100], [74, 99.5], [90, 98.5]].forEach((q) => spot('amb-still', AMB.tuft(q[0] % 3 ? '#6cc65a' : '#7ad366'), 54, q[0], q[1], 4));
    } else if (key === 'forest') {
      for (let i = 0; i < 5; i++) fall(AMB.leaf(['#ffb43d', '#7ad366', '#ff8a3d'][i % 3]), 18, p(16, 24));
      across(AMB.bird('#5fb2ff'), 34, 24, p(14, 30), 30, 'amb-bob');
    } else if (key === 'sands') {
      spot('amb-wavex', AMB.wave(), 220, 6, 90, 7);
      spot('amb-wavex', AMB.wave(), 220, 58, 96, 9);
      across(AMB.gull(), 40, 26, p(12, 26), 34);
    } else if (key === 'canyon') {
      for (let i = 0; i < 6; i++) spot('amb-drift', AMB.dot('lhq-g-sun'), p(6, 11), p(4, 94), p(30, 90), p(9, 14));
      across(AMB.hawk(), 70, 28, p(12, 24), 44);
    } else if (key === 'starry') {
      for (let i = 0; i < 8; i++) spot('amb-drift amb-glow', AMB.dot('lhq-g-fly'), p(12, 18), p(4, 94), p(40, 92), p(8, 13));
      for (let i = 0; i < 6; i++) spot('amb-twk', AMB.star(), p(8, 13), p(4, 94), p(4, 34), p(2.6, 4.2));
    } else if (key === 'sky') {
      across(AMB.cloud(), 180, 72, p(10, 22), 70, 'amb-still');
      across(AMB.cloud(), 140, 56, p(40, 55), 90, 'amb-still');
      across(AMB.cloud(), 120, 48, p(70, 82), 80, 'amb-still');
      across(AMB.bird('#ff8fc8'), 30, 22, p(26, 36), 32);
      across(AMB.bird('#ffd23f'), 26, 20, p(30, 40), 36);
    } else if (key === 'garden') {
      across(AMB.bfly('#ff8fcf'), 26, 26, p(30, 50), 38);
      across(AMB.bfly('#7fe0c0'), 22, 22, p(55, 75), 46);
      for (let i = 0; i < 5; i++) fall(AMB.leaf(['#ffb3d1', '#ffffff', '#ff8fbf'][i % 3]), 16, p(18, 26));
      across(AMB.bird('#2fb89a'), 32, 22, p(14, 28), 32, 'amb-bob');
      across(AMB.bfly('#ffd23f'), 20, 20, p(70, 88), 52); // (v2.12.1: a little fuller, like the Meadow)
      [[4, 99], [24, 100], [46, 99], [70, 99.5], [88, 98.5]].forEach((q) => spot('amb-still', AMB.tuft(q[0] % 3 ? '#5fba52' : '#6cc65a'), 54, q[0], q[1], 4));
    } else {
      for (let i = 0; i < 12; i++) fall(AMB.flake(), p(9, 15), p(12, 20));
      across(AMB.hawk().replace(/#8a5a36/g, '#6b4a30'), 80, 32, p(10, 22), 50);
    }
    return '<div class="lhq-amb lhq-art lhq-amb-' + key + '" aria-hidden="true">' + h + '</div>';
  }

  /* ---------- v2.1: borders between worlds, their bridges, and the horizon ----------
   * border(i, w, o): the strip (w × 130 px) between world i (below) and world i + 1 (above): a river, a sea
   *   inlet, a gorge, a stone wall, a gap in the clouds, a frozen river. o.up / o.down = the ground colors
   *   above and below, o.night dims it. The path crosses it on bridge(i): drawn 60 wide along the path
   *   (viewBox 0 0 60 100, stretched to the crossing length), except the gate (i = 3), which stands upright.
   * horizon(i, night): far scenery for the top of the map while world i meets the sky (viewBox 0 0 400 120).
   */
  const BORDER_H = 130;
  // a wavy band edge across the strip: y0 ± amp, k waves
  function wavy(w, y0, amp, k, phase) {
    let d = '';
    for (let j = 0; j <= 40; j++) {
      const x = (w * j) / 40;
      d += (j ? 'L' : 'M') + n(x) + ' ' + n(y0 + Math.sin((j / 40) * Math.PI * 2 * k + (phase || 0)) * amp);
    }
    return d;
  }
  function band(w, top, bot, amp, k, ph) {
    return wavy(w, top, amp, k, ph) + 'L' + w + ' ' + n(bot) + wavy(w, bot, amp, k, (ph || 0) + 1.3).replace(/^M/, 'L').split('L').slice(1).reverse().map((q) => 'L' + q).join('') + 'Z';
  }
  function border(i, w, o) {
    o = o || {};
    const N = (c) => (o.night ? dimC(c) : c),
      up = o.up || '#ffffff',
      down = o.down || '#ffffff',
      r = rnd(i * 7 + 5),
      H = BORDER_H;
    let g = F('M0 0H' + w + 'V' + n(H / 2) + 'H0Z', up) + F('M0 ' + n(H / 2) + 'H' + w + 'V' + H + 'H0Z', down);
    const reeds = (x, y, c) => G(OUT(S('M-6 0Q-8 -14 -4 -22Q-2 -10 -1 0Z', c) + S('M0 0Q2 -20 8 -28Q6 -12 5 0Z', lt(c, 0.12)) + L('M2 -12L2 -26', '#8a5a35', 2) + EF(2, -28, 2.6, 5, '#8a5a35'), 2.2), tf(x, y, 1));
    if (i === 0) {
      // a river: grassy banks, blue water, ripples drifting along, reeds
      g += F(band(w, 40, 92, 6, 2.2, 0.4), N('#8fd07a')) + F(band(w, 48, 86, 5, 2.2, 0.8), N('#4fb8e8')) + F(band(w, 56, 78, 4, 2.2, 1.1), N('#7fd3f5'), 0.6);
      for (let j = 0; j < 6; j++) g += '<path class="bd-flow" style="animation-delay:-' + n(r() * 6) + 's" d="M' + n(r() * w) + ' ' + n(58 + r() * 20) + 'q8 -4 16 0t16 0" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>';
      [[0.08, 40], [0.3, 92], [0.62, 40], [0.9, 94]].forEach((q) => { g += reeds(n(q[0] * w), q[1], N('#5fba52')); });
    } else if (i === 1) {
      // a sea inlet: forest bank below, a sandy beach above, waves rolling in
      g += F(band(w, 30, 100, 5, 1.6, 0.2), N('#ffe8b0')) + F(band(w, 40, 92, 6, 1.6, 0.6), N('#22b8d0')) + F(band(w, 44, 70, 5, 1.6, 0.9), N('#5fd8e8'), 0.7);
      for (let j = 0; j < 5; j++) g += '<path class="bd-wave" style="animation-delay:-' + n(r() * 4) + 's" d="' + wavy(w, 48 + j * 9, 2.4, 3 + j, j) + '" fill="none" stroke="#ffffff" stroke-width="2" opacity=".75"/>';
      // (its little sailboat is drawn by the map, as a thing to tap: js/map.js)
    } else if (i === 2) {
      // a deep gorge with layered rock walls
      g += F(band(w, 38, 98, 7, 2.6, 0.5), N('#c25e34')) + F(band(w, 46, 90, 6, 2.6, 0.9), N('#6a2f3a')) + F(band(w, 56, 82, 4, 2.6, 1.4), N('#3d1c2e')) +
        L(wavy(w, 40, 6, 2.6, 0.5), N('#ffb36b'), 3) + L(wavy(w, 48, 5, 2.6, 0.9), N('#e0773f'), 3, ' opacity=".8"');
      for (let j = 0; j < 7; j++) g += EF(n(r() * w), n(30 + r() * 6), n(3 + r() * 4), 2.6, N('#f2a65e'), 0.9);
    } else if (i === 3) {
      // a stone wall with glowing lanterns; the path goes through the gate (drawn by bridge(3))
      g += F('M0 56H' + w + 'V92H0Z', N('#9a8fc2')) + F('M0 50H' + w + 'V58H0Z', N('#c9c1e6'));
      let st = '';
      for (let row = 0; row < 3; row++) for (let x = (row % 2) * -14; x < w; x += 28) st += P(rr(x + 1, 58 + row * 11, 26, 10, 3), N(row % 2 ? '#8a7fb6' : '#a499cc'), sw(1.6));
      g += OUT(st, 1.6) + F('M0 92H' + w + 'V98H0Z', '#3a2463', 0.15);
      for (let x = 40; x < w - 20; x += 120) g += glow(x, 44, 22, 18) + OUT(S(rr(x - 3, 30, 6, 22, 2), N('#5a4a7a')) + S('M' + (x - 7) + ' 18H' + (x + 7) + 'L' + (x + 8) + ' 30H' + (x - 8) + 'Z', '#ffe27a'), 2);
    } else if (i === 4) {
      // a gap in the clouds: far below, the sky; fluffy cloud banks on both sides
      g += F(band(w, 44, 90, 6, 2, 0.3), N('#bfe6ff')) + F(band(w, 60, 86, 4, 2, 0.6), N('#e2f2ff'), 0.8);
      for (let x = -20; x < w + 40; x += 46) {
        g += OUT(S(cloudD(x, 52, 70, 22, 4), N('#ffffff')), 2) + OUT(S(cloudD(x + 22, 100, 72, 18, 4), N('#ffeaf6')), 2);
      }
      for (let j = 0; j < 3; j++) g += '<g class="pr-bob" style="animation-delay:-' + j + 's">' + F(cloudD(n(r() * w), 76, 40, 10, 3), '#ffffff', 0.85) + '</g>';
    } else {
      // a frozen river: snow banks, blue ice with cracks and shine, icicles
      g += F(band(w, 38, 94, 5, 2, 0.2), N('#ffffff')) + F(band(w, 46, 86, 5, 2, 0.6), N('#a8dcf5')) + F(band(w, 52, 72, 4, 2, 1), N('#d6f0ff'), 0.8);
      for (let j = 0; j < 6; j++) { const x = r() * w; g += L('M' + n(x) + ' ' + n(54 + r() * 10) + 'l' + n(8 + r() * 10) + ' 8l-4 10l10 6', '#7fb8d8', 1.6); }
      for (let x = 10; x < w; x += 22) g += F('M' + x + ' 44l4 0l-2 ' + n(6 + r() * 8) + 'Z', N('#e8f8ff'));
      for (let j = 0; j < 5; j++) g += '<path class="lhq-tw" d="' + star4(n(r() * w), n(56 + r() * 26), 4) + '" fill="#ffffff" stroke="none" style="animation-delay:-' + n(r() * 3) + 's"/>';
    }
    return '<svg class="lhq-art lhq-border" viewBox="0 0 ' + w + ' ' + H + '" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + g + '</svg>';
  }
  /* a fruit that falls from a tree, bush or cactus on the map (viewBox 0 0 40 40, resting on y 38) */
  function fruit(kind) {
    const leaf = (x, y, r) => S('M' + x + ' ' + y + 'q7 -7 12 -3q-5 6 -12 3Z', '#5fbf4a', null, null, r ? ' transform="rotate(' + r + ' ' + x + ' ' + y + ')"' : '');
    let g;
    if (kind === 'apple') g = ball(20, 26, 12, 11, '#ff5d6c') + L('M20 15Q20 10 23 7', '#8a5a35', 3) + leaf(22, 11);
    else if (kind === 'cherry') g = L('M12 26Q14 14 22 8M28 28Q28 16 22 8', '#5a8a35', 2.2) + ball(12, 30, 7, 7, '#e8414f') + ball(28, 31, 7, 7, '#e8414f') + leaf(22, 9, -20);
    else if (kind === 'blueberry') g = ball(13, 30, 7, 7, '#6b5bd6') + ball(27, 30, 7, 7, '#6b5bd6') + ball(20, 21, 7.4, 7.4, '#7a6be2') + L('M18 17L20 15L22 17', INK, 1.6);
    else if (kind === 'acorn') g = ball(20, 27, 9, 11, '#d9a05b') + S('M9 22Q9 12 20 12Q31 12 31 22Z', '#8a5a35') + L('M13 18L27 18M12 21L28 21', dk('#8a5a35', 0.3), 1.4) + L('M20 12L21 7', '#8a5a35', 3);
    else if (kind === 'pinecone') g = S('M20 6Q32 14 30 26Q28 38 20 38Q12 38 10 26Q8 14 20 6Z', '#a86b3c') + L('M12 18Q20 22 28 18M11 25Q20 30 29 25M13 32Q20 36 27 32M20 8L20 37', dk('#a86b3c', 0.35), 1.6);
    else if (kind === 'pomegranate') g = ball(20, 26, 12, 11.4, '#c9283c') + S('M15 16L16 10L19 14L20 8L21 14L24 10L25 16Q20 18 15 16Z', '#a01f30'); // (v2.12.0: the Hidden Garden's)
    else if (kind === 'date') g = L('M20 6L14 16M20 6L26 16', '#8a6a3a', 2) + ball(14, 26, 6, 10, '#9a4f2c', { hlo: 0.45 }) + ball(26, 26, 6, 10, '#9a4f2c', { hlo: 0.45 });
    else if (kind === 'coconut') g = ball(20, 26, 12, 11.4, '#8a5a35', { hl: false }) + CF(15, 21, 1.8, '#3a2463') + CF(20, 19, 1.8, '#3a2463') + CF(25, 21, 1.8, '#3a2463');
    else g = ball(20, 25, 10, 13, '#e0457b') + [[15, 20], [24, 18], [18, 29], [25, 30]].map((q) => CF(q[0], q[1], 1.2, '#ffd23f')).join('') + S('M14 13Q16 6 20 10Q24 6 26 13Z', '#4fb36b');
    return '<svg class="lhq-art lhq-fruit" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(g, 2.6) + '</svg>';
  }
  function bridge(i, night) {
    const N = (c) => (night ? dimC(c) : c);
    let g;
    if (i === 3) {
      // the moon gate: an upright stone arch with a lantern on top (viewBox 0 0 120 100)
      g = S('M8 98L8 40Q8 6 60 6Q112 6 112 40L112 98L86 98L86 48Q86 26 60 26Q34 26 34 48L34 98Z', N('#b3a9d8'), 'M86 98L86 48Q86 26 60 26L60 6Q112 6 112 40L112 98Z', 'M14 44Q16 18 40 12Q22 24 20 46Z') +
        L('M8 60L34 60M86 60L112 60M8 80L34 80M86 80L112 80M30 14L36 28M90 14L84 28M60 6L60 26', N('#8a7fb6'), 2) + glow(60, 0, 26, 22) + S(rr(54, -10, 12, 14, 3), '#ffe27a') + S('M52 -10L68 -10L60 -18Z', N('#5a4a7a')) +
        tw(14, 20, 5, 0) + tw(106, 24, 5, 1.1);
      return '<svg class="lhq-art lhq-gate" viewBox="0 -20 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(g, 3) + '</svg>';
    }
    const planks = (c, ec, gap) => { let o = ''; for (let y = 4; y < 98; y += gap || 7) o += P(rr(9, y, 42, (gap || 7) - 2, 1.4), c, sw(1.4) + ' stroke="' + ec + '"'); return o; };
    if (i === 0) g = S(rr(8, 0, 44, 100, 3), N('#c98a4b')) + planks(N('#e0a86a'), INK) + DL('M6 0L6 100', N('#a86b3c'), 3) + DL('M54 0L54 100', N('#a86b3c'), 3);
    else if (i === 1) g = S(rr(8, 0, 44, 100, 3), N('#b8834a')) + planks(N('#d9b07a'), INK, 9) + [0, 50, 100].map((y) => ball(6, y, 3.4, 3.4, N('#8a5a35'), { hl: false }) + ball(54, y, 3.4, 3.4, N('#8a5a35'), { hl: false })).join('') + L('M6 0Q2 25 6 50Q2 75 6 100M54 0Q58 25 54 50Q58 75 54 100', N('#e8d6b0'), 2);
    else if (i === 2) g = planks(N('#d9a46a'), INK, 8) + L('M6 0Q14 50 6 100M54 0Q46 50 54 100', N('#c9a36a'), 3) + L('M6 0Q14 50 6 100M54 0Q46 50 54 100', INK, 1, ' opacity=".5"') + [0, 100].map((y) => S(rr(2, y - 5, 8, 10, 2), N('#8a5a35')) + S(rr(50, y - 5, 8, 10, 2), N('#8a5a35'))).join('');
    else if (i === 4) g = ['#ff6b6b', '#ffb43d', '#ffe066', '#5fd27a', '#5fb2ff', '#a884ff'].map((c, j) => F(rr(8 + j * 7.4, 0, 7.4, 100, 0), N(c))).join('') + P(rr(8, 0, 44, 100, 3), 'none') + [20, 50, 80].map((y, j) => '<path class="lhq-tw" d="' + star4(30, y, 4) + '" fill="#ffffff" stroke="none" style="animation-delay:-' + j + 's"/>').join('');
    else g = S(rr(8, 0, 44, 100, 10), N('#e8f8ff'), null, 'M14 8L22 8L18 92L14 92Z') + L('M30 6L26 30L34 50L28 74L32 96', '#a8dcf5', 1.6) + [10, 30, 50, 70, 90].map((y) => F('M8 ' + y + 'l-5 3l5 3Z', N('#d6f0ff')) + F('M52 ' + y + 'l5 3l-5 3Z', N('#d6f0ff'))).join('');
    return '<svg class="lhq-art lhq-bridge" viewBox="0 0 60 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + OUT(g, 2.4) + '</svg>';
  }
  function horizon(i, night) {
    const w = WORLDS[i],
      N = (c) => (night ? dimC(c) : c),
      far = (c) => N(mix(c, w.sky[1], 0.55)),
      midc = (c) => N(mix(c, w.sky[1], 0.25)),
      key = w.key;
    let g = '';
    const hills = (y, amp, k, c, ph) => F(wavy(400, y, amp, k, ph) + 'L400 120L0 120Z', c);
    if (key === 'meadow') {
      g = hills(64, 8, 1.6, far('#69c25a'), 0.3) + hills(84, 7, 2.2, midc('#7acb6a'), 1) + G(OUT(props['meadow-windmill'].replace(/^<svg[^>]*>|<\/svg>$/g, ''), 3 / 0.22), tf(300, 52, 0.22)) +
        [60, 120, 200, 250, 350].map((x, j) => F(cloudD(x, 70 + (j % 2) * 8, 26, 14, 3), midc('#3f9a52'))).join('');
    } else if (key === 'forest') {
      g = hills(70, 6, 2, far('#3f9a52'), 0.5);
      for (let x = -10; x < 410; x += 18) { const h = 22 + ((x * 7) % 17); g += F('M' + (x - 10) + ' 96L' + x + ' ' + (92 - h) + 'L' + (x + 10) + ' 96Z', midc(x % 36 ? '#2f8a5a' : '#3a9a5c')); }
      g += hills(94, 3, 3, N('#7acb6a'), 0);
    } else if (key === 'sands') {
      g = F('M0 70H400V120H0Z', N('#22c3c9')) + F('M0 70H400V76H0Z', '#ffffff', 0.5) + F('M300 70Q320 54 344 56Q356 50 368 70Z', far('#45b45e')) + '<g class="pr-bob">' + G(OUT(STKBY.boat(), 3 / 0.22), tf(120, 52, 0.22)) + '</g>' + hills(96, 4, 2, N('#ffe6a6'), 0.4);
    } else if (key === 'canyon') {
      g = hills(76, 4, 1, far('#f2a65e'), 0) + [[20, 120, 50], [150, 210, 60], [260, 380, 44]].map((m) => F('M' + m[0] + ' 100L' + (m[0] + 12) + ' ' + m[2] + 'L' + (m[1] - 12) + ' ' + m[2] + 'L' + m[1] + ' 100Z', midc('#d4733e')) + F('M' + (m[0] + 6) + ' ' + (m[2] + 14) + 'H' + (m[1] - 6) + 'V' + (m[2] + 18) + 'H' + (m[0] + 6) + 'Z', midc('#ffb36b'))).join('') + hills(98, 3, 2, N('#f2a65e'), 0.6);
    } else if (key === 'starry') {
      g = [[40, 20], [120, 34], [200, 14], [260, 40], [330, 22], [380, 44], [80, 50]].map((q, j) => '<path class="lhq-tw" d="' + star4(q[0], q[1], 4) + '" fill="#fff8d0" stroke="none" style="animation-delay:-' + j * 0.5 + 's"/>').join('') + F(crescent(330, 40, 14, 14, -7, 5), '#fff3b0') + hills(70, 10, 1.5, far('#4f3f8c'), 0.2) + hills(90, 6, 2.4, midc('#7d66c2'), 1);
    } else if (key === 'sky') {
      g = [[60, 70, 120], [210, 80, 150], [350, 66, 110], [130, 96, 160], [300, 100, 170]].map((c) => F(cloudD(c[0], c[1], c[2], c[2] * 0.3, 5), N(c[1] > 90 ? '#ffffff' : '#ffeaf6'), 0.95)).join('') + '<g class="pr-bob">' + G(OUT(props['sky-island'].replace(/^<svg[^>]*>|<\/svg>$/g, ''), 3 / 0.3), tf(260, 30, 0.3)) + '</g>';
    } else if (key === 'garden') {
      // (v2.15.12) the Hidden Garden's distance is My Tree's own (its mountains, hills, river and trees: the same as
      // seen behind the tree and the backyard), not a masjid that appeared nowhere else
      return '<svg class="lhq-art lhq-horizon" viewBox="-200 480 800 126" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + treeFar(night) + '</svg>';
    } else {
      g = F('M0 100L60 44L100 70L170 20L230 66L290 34L350 70L400 50L400 120L0 120Z', far('#a7c4e0')) + F('M150 38L170 20L190 38L180 34L170 42L160 34Z', '#ffffff') + F('M272 50L290 34L306 48L296 46L290 52Z', '#ffffff') + hills(94, 5, 2, N('#f6fbff'), 0.3);
    }
    return '<svg class="lhq-art lhq-horizon" viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + g + '</svg>';
  }

  /* ---------- the start-screen scene ---------- */
  // viewBox 0 0 1600 1000, preserveAspectRatio xMidYMid slice. Safe column for portrait phones: x 570…1030.
  // Explorer feet at (670, 722); summit at (888, 186); bottom 30% (y > 700) is plain rock for the title and button.
  // Catmull-Rom samples through pts (k per segment), each with its direction (tx, ty).
  function smooth(pts, k) {
    const sm = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t;
        sm.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
      }
    }
    sm.push(pts[pts.length - 1].slice());
    return sm.map((p, i) => {
      const a = sm[Math.max(0, i - 1)], b = sm[Math.min(sm.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { x: p[0], y: p[1], tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l };
    });
  }
  // A walking trail through pts that narrows from w0 (near) to w1 (far): an edge, the packed earth, a worn
  // lighter middle and pebbles along both sides (o.stones).
  // Drawn as round-capped strokes in short chunks (all edges first, then the fill), so hairpin bends stay clean.
  function trail(pts, w0, w1, o) {
    o = o || {};
    const sm = smooth(pts, 10),
      last = sm.length - 1,
      wAt = (i) => w0 + ((w1 - w0) * i) / last,
      C = o.N || ((c) => c);
    // one smooth ribbon, tapering as it goes (no joins, no steps); its ends round, or flat where it meets
    // another stretch of the same trail (o.flat: 'start' / 'end')
    const ribbon = (k, add) => {
      const side = (sg) => sm.map((p, i) => { const h = (wAt(i) * k + add) / 2; return [n(p.x - p.ty * sg * h), n(p.y + p.tx * sg * h)]; });
      const l = side(1), r = side(-1).reverse(),
        hEnd = (wAt(last) * k + add) / 2,
        hStart = (w0 * k + add) / 2;
      return 'M' + l.map((q) => q[0] + ' ' + q[1]).join('L') + (o.flat === 'end' || o.flat === 'both' ? 'L' : 'A' + n(hEnd) + ' ' + n(hEnd) + ' 0 0 1 ') + r[0][0] + ' ' + r[0][1] + 'L' + r.slice(1).map((q) => q[0] + ' ' + q[1]).join('L') +
        (o.flat === 'start' || o.flat === 'both' ? 'Z' : 'A' + n(hStart) + ' ' + n(hStart) + ' 0 0 1 ' + l[0][0] + ' ' + l[0][1] + 'Z');
    };
    let extra = '', side = 1;
    for (let i = 4; o.stones && i < last; i += o.stoneGap || 5) {
      const p = sm[i], w = wAt(i);
      side = -side;
      const r = Math.max(1.6, w * 0.13), x = n(p.x - p.ty * side * (w / 2 + r * 0.9)), y = n(p.y + p.tx * side * (w / 2 + r * 0.9));
      extra += E(x, y, n(r * 1.3), n(r), C(i % 3 ? '#c9c3b8' : '#b3aca0'), sw(n(Math.max(1.2, w * 0.05))));
    }
    return (o.noEdge ? '' : F(ribbon(1, 6), C(o.edge || '#b8875a'))) + F(ribbon(1, 0), C(o.fill || '#f2d9a4')) + F(ribbon(0.34, 0), C(o.mid || '#fff3d4'), 0.75) + extra;
  }
  // a small pennant on a pole (the trail's checkpoints), standing at (x, y), scaled by s
  function pennant(x, y, s, c) {
    return G(OUT(EF(0, 0, 9, 2.6, INK, 0.18) + S(rr(-1.8, -40, 3.6, 40, 1.8), '#f3efe6') + G(S('M1.8 -39Q12 -42 20 -36L14 -31L20 -25Q12 -21 1.8 -24Z', c), cls('lhq-wave')) + ball(0, -41, 2.8, 2.8, GOLD, { sh: false, hl: false }), 2.4 / s), tf(x, y, s));
  }
  // the switchback trail up the mountain face on the start screen (and the summit celebration)
  const CLIMB = [[905, 512], [902, 462], [900, 420], [960, 398], [1000, 380], [930, 358], [790, 340], [860, 318], [960, 300], [900, 280], [842, 262], [880, 246], [912, 232], [892, 214], [888, 198]];
  function splash(look, outfit, opts) {
    opts = opts || {};
    const night = !!opts.night,
      N = (c) => (night ? mix(c, '#1b1f52', 0.5) : c),
      NF = (d, c, o) => F(d, N(c), o),
      rand = rnd(11),
      rp = (a, b) => n(a + (b - a) * rand());
    let s = '<rect width="1600" height="1000" fill="url(#' + (night ? 'lhq-g-skyn' : 'lhq-g-sky') + ')"/>';
    if (night) {
      for (let i = 0; i < 34; i++) s += '<path class="lhq-tw" d="' + star4(rp(20, 1580), rp(30, 470), rp(3, 8)) + '" fill="#fff8e0" style="animation-delay:-' + rp(0, 3) + 's;animation-duration:' + rp(2.4, 4.6) + 's"/>';
      s += EF(1050, 300, 200, 200, 'url(#lhq-g-moon)') + F(crescent(1050, 300, 52, 52, -26, 18), '#fff6d6');
    } else s += EF(1230, 300, 200, 190, 'url(#lhq-g-sun)') + CF(1230, 300, 54, '#fff4c2', 0.95);
    // big friendly clouds (drifting)
    [[230, 262, 360, 96, 90], [1280, 214, 400, 110, 110], [660, 318, 230, 64, 80], [1500, 340, 250, 70, 100], [20, 380, 200, 56, 70]].forEach((c, i) => {
      s += '<g class="sp-poke" data-act="poke" data-k="cloud"><g class="sp-cloud" style="animation-duration:' + c[4] + 's;animation-delay:-' + (i * 17) + 's">' + NF(cloudD(c[0], c[1] + 8, c[2] * 0.96, c[3] * 0.5, 5), '#e2d6ff', night ? 0.2 : 0.8) + NF(cloudD(c[0], c[1], c[2], c[3], 6), '#ffffff', night ? 0.22 : 0.95) + '</g></g>';
    });
    // birds
    if (!night) s += [[240, 30, 0], [300, 38, -14], [270, 46, -30]].map((b) => '<g class="sp-bird" style="animation-duration:' + b[1] + 's;animation-delay:' + b[2] + 's"><g transform="translate(-60 ' + b[0] + ')">' + G(L('M-14 -2Q-7 -10 0 0Q7 -10 14 -2', '#4a4170', 3.2), cls('pr-flap')) + '</g></g>').join('');
    // far ranges and the great peak
    s += NF('M-10 580L-10 430Q80 390 170 410Q270 340 370 392Q450 360 530 408L660 580Z', '#c6c0f0') + NF('M170 410Q200 392 230 396L210 410Q190 404 170 410ZM270 340Q300 350 320 366L292 360L270 372Z', '#ffffff', 0.9) +
      NF('M1090 580L1230 392Q1310 350 1390 388Q1470 336 1550 376L1610 366L1610 580Z', '#c6c0f0') + NF('M1470 336Q1500 348 1520 362L1494 358L1472 368ZM1310 350Q1340 360 1356 372L1330 370Z', '#ffffff', 0.9);
    const PEAK = 'M600 610L780 300Q830 212 870 190Q888 180 906 194L962 258Q990 238 1012 262L1230 610Z';
    s += NF(PEAK, '#a9abe3') + NF('M906 194L962 258Q990 238 1012 262L1230 610L1010 610Q1000 420 906 194Z', '#8f90d2') +
      NF('M758 336L780 300Q830 212 870 190Q888 180 906 194L962 258Q990 238 1012 262L1044 304Q1014 292 994 308Q972 288 950 306Q930 284 906 302Q890 282 870 300Q850 282 830 302Q802 292 792 312Q772 322 758 336Z', '#ffffff') +
      NF('M906 194L962 258Q990 238 1012 262L1044 304Q1014 292 994 308Q972 288 950 306Q940 296 928 296Q930 240 906 194Z', '#dfe6ff') + NF('M800 300Q830 230 860 204Q836 250 822 300Z', '#ffffff', 0.8);
    // rocky crags and a few hardy pines on the slopes, then the switchback trail up the mountain face
    s += L('M700 520Q716 488 742 470M1120 520Q1100 470 1060 440M820 300Q806 330 812 360M980 290Q996 320 990 350', N('#8f90d2'), 4, ' opacity=".7"');
    [[668, 560, 0.42], [700, 548, 0.36], [1130, 540, 0.4], [1166, 566, 0.46], [744, 512, 0.3]].forEach((t) => { s += G(OUT(PINE(0, 0, 1, N('#4f8f7a')), 3 / t[2]), tf(t[0], t[1], t[2])); });
    s += trail(CLIMB, 17, 4, { N, fill: '#f6e6c4', edge: '#9f86b8', mid: '#fffaf0', flat: 'start' });
    // summit beacon + flag
    s += '<g class="sp-beacon">' + EF(888, 176, 110, 100, 'url(#lhq-g-aura)') + '</g>' + '<g class="sp-poke" data-act="poke" data-k="flag">' + OUT(S(rr(885, 128, 6, 56, 3), N('#e6ebf5')) + G(S('M891 132Q910 124 922 134Q934 142 948 136L942 152L948 168Q934 174 922 166Q910 158 891 166Z', N('#ff5d6c')) + P(star5(918, 150, 6.4), '#fff', sw(2)), cls('lhq-wave')) + ball(888, 127, 6, 6, '#ffe066', { sh: false }), 3) + '</g>' +
      '<path class="lhq-tw" d="' + star4(888, 126, 20) + '" fill="#fffbe0" style="animation-duration:2.2s"/>';
    // cloud cliffs (sky kingdom) + floating island + small rainbow
    s += G(['#ff6b6b', '#ffb43d', '#ffe066', '#5fd27a', '#5fb2ff'].map((c, i) => L('M640 470A' + (84 - i * 9) + ' ' + (84 - i * 9) + ' 0 0 1 ' + (808 - i * 18) + ' 470', N(c), 9)).join(''), ' transform="translate(' + (36) + ' 0)" opacity="' + (night ? 0.4 : 0.75) + '"');
    s += NF(cloudD(700, 486, 320, 72, 6), '#ffffff', 0.96) + NF(cloudD(1110, 474, 340, 84, 6), '#ffffff', 0.96) + NF(cloudD(1120, 486, 300, 30, 5), '#ffd6ea', 0.5) + NF(cloudD(700, 494, 280, 26, 5), '#e2d6ff', 0.6);
    s += '<g class="pr-bob">' + NF('M1236 370Q1270 360 1304 370L1284 398Q1272 412 1270 412Q1264 410 1256 398Z', '#c79a72') + NF('M1232 370Q1270 352 1308 370Q1270 380 1232 370Z', '#7ad366') + NF('M1262 366L1266 340L1274 340L1278 366Z', '#8a5a35') + NF(cloudD(1270, 346, 40, 26, 4), '#5fbf4a') + '</g>';
    // starry hills (twilight purple) with glowing mushrooms
    s += NF('M-10 610L-10 530Q120 494 260 520Q400 482 560 515Q700 482 840 510Q980 482 1120 510Q1280 482 1440 512Q1530 500 1610 516L1610 610Z', '#8f7bd6') + NF('M-10 610L-10 560Q300 540 600 556Q900 540 1200 556Q1400 546 1610 558L1610 610Z', '#7a66c4');
    [[180, 520], [420, 512], [1180, 516], [1380, 510], [990, 508]].forEach((m, i) => { s += '<g class="pr-glow" style="animation-delay:-' + i + 's">' + EF(m[0], m[1] + 4, 26, 18, 'url(#lhq-g-mush)') + '</g>' + NF('M' + (m[0] - 9) + ' ' + (m[1] + 6) + 'Q' + m[0] + ' ' + (m[1] - 8) + ' ' + (m[0] + 9) + ' ' + (m[1] + 6) + 'Z', '#5fe8d0') + NF(rr(m[0] - 2, m[1] + 5, 4, 7, 2), '#e8f6ff'); });
    // desert canyon mesas
    s += NF('M-10 650L-10 600Q400 584 800 596Q1200 584 1610 600L1610 650Z', '#f2b27a');
    [[-40, 230, 566], [360, 560, 560], [1030, 1240, 562], [1380, 1640, 568]].forEach((m) => {
      s += NF('M' + m[0] + ' 620L' + (m[0] + 24) + ' ' + m[2] + 'L' + (m[1] - 24) + ' ' + m[2] + 'L' + m[1] + ' 620Z', '#e88752') + NF('M' + (m[0] + 12) + ' ' + (m[2] + 22) + 'L' + (m[1] - 12) + ' ' + (m[2] + 22) + 'L' + (m[1] - 9) + ' ' + (m[2] + 30) + 'L' + (m[0] + 9) + ' ' + (m[2] + 30) + 'Z', '#ffb47a') + NF('M' + (m[1] - 70) + ' ' + m[2] + 'L' + (m[1] - 24) + ' ' + m[2] + 'L' + m[1] + ' 620L' + (m[1] - 60) + ' 620Z', '#cf6c3f', 0.6);
    });
    // sparkling lake with a sandy shore
    s += NF('M520 652Q560 618 760 616Q900 610 1070 620Q1200 628 1210 650Q1130 672 860 672Q600 672 520 652Z', '#ffe6a6') + F('M552 650Q600 626 760 626Q900 620 1060 630Q1170 636 1180 652Q1100 664 860 664Q630 664 552 650Z', night ? '#3a5c8a' : 'url(#lhq-g-lake)') +
      [[640, 640], [760, 634], [980, 642], [1090, 646], [880, 652]].map((q, i) => '<path class="lhq-tw" d="' + star4(q[0], q[1], 7) + '" fill="#ffffff" style="animation-delay:-' + i * 0.6 + 's"/>').join('') + L('M600 646Q640 640 680 646M820 640Q860 634 900 640M1000 652Q1040 646 1080 652', '#ffffff', 2.4, ' opacity=".7"');
    // forest band with pines
    s += NF('M-10 740L-10 668Q200 644 420 662Q600 650 700 664Q760 672 820 668Q980 650 1140 666Q1380 644 1610 664L1610 740Z', '#4fae5f');
    [40, 110, 170, 250, 320, 390, 460, 1180, 1250, 1320, 1400, 1470, 1540, 1600].forEach((x, i) => {
      const y = 672 + (i % 3) * 8,
        hgt = 46 + (i % 4) * 8,
        c = i % 2 ? '#2f8a5a' : '#3a9a5c';
      s += NF('M' + (x - hgt * 0.36) + ' ' + y + 'L' + x + ' ' + (y - hgt) + 'L' + (x + hgt * 0.36) + ' ' + y + 'Z', c) + NF('M' + x + ' ' + (y - hgt) + 'L' + (x + hgt * 0.36) + ' ' + y + 'L' + (x + 4) + ' ' + y + 'Z', '#27704c', 0.6);
    });
    // meadow hills with flowers
    s += NF('M-10 800L-10 722Q220 690 460 712Q700 694 900 714Q1140 690 1380 710Q1500 702 1610 714L1610 800Z', '#8fdc6a') + NF('M-10 800L-10 752Q400 728 800 744Q1200 728 1610 748L1610 800Z', '#7ccf5c');
    [[120, 726, '#ff8fcf'], [260, 716, '#ffd23f'], [380, 724, '#ffffff'], [1240, 716, '#ff8fcf'], [1340, 724, '#ffd23f'], [1480, 718, '#ffffff'], [1060, 726, '#7fb6ff'], [560, 720, '#7fb6ff']].forEach((f) => { s += CF(f[0], f[1], 5, N(f[2])) + CF(f[0], f[1], 2, N('#ffb000')); });
    // the trail from our ledge to the mountain: across the meadow, over a little bridge on the lake,
    // up through the canyon and the starry hills; a pennant in each world's color at every bend
    const lowA = [[742, 786], [860, 752], [972, 716], [948, 688], [931, 664]],
      lowB = [[918, 620], [892, 600], [866, 584], [884, 552], [904, 530]];
    // (it carries on up over the hill's top into the climb behind it, meeting it at the same point and width)
    const climbSm = smooth(CLIMB, 10),
      climbAt = climbSm[6],
      climbW = n(17 - (13 * 6) / (climbSm.length - 1));
    s += trail(lowA, 46, 26, { N, stones: true, stoneGap: 4 }) + trail(lowB.concat([[905, 512], [climbAt.x, climbAt.y]]), 21, climbW, { N, stones: true, stoneGap: 6, fill: '#f6e6c4', edge: '#9f86b8', mid: '#fffaf0', flat: 'end' }); // (the same path as the climb it carries on into, without a seam)
    // (and the climb's first stretch laid again over the join, without its edges: no line across the path there)
    s += trail(CLIMB.slice(0, 3), 17, n(17 - (13 * 20) / (climbSm.length - 1)), { N, fill: '#f6e6c4', mid: '#fffaf0', flat: 'both', noEdge: true });
    // the bridge: a plank deck narrowing into the distance, with rails and posts standing in the water
    const BR = [[931, 666, 15], [918, 618, 11.5]],
      bx = (t, side) => n(BR[0][0] + (BR[1][0] - BR[0][0]) * t + side * (BR[0][2] + (BR[1][2] - BR[0][2]) * t)),
      by = (t) => n(BR[0][1] + (BR[1][1] - BR[0][1]) * t);
    let planks = '', posts = '';
    for (let k = 0; k <= 8; k++) { const t = k / 8; planks += L('M' + bx(t, -1) + ' ' + by(t) + 'L' + bx(t, 1) + ' ' + by(t), N('#8a5a35'), 1.6); }
    [0, 0.5, 1].forEach((t) => { [-1, 1].forEach((sd) => { posts += S(rr(bx(t, sd * 1.05) - 2, by(t) - 12 + t * 3, 4, 14 - t * 3, 1.5), N('#8a5a35')); }); });
    s += F('M' + bx(0, -1.3) + ' ' + (by(0) + 3) + 'Q931 676 ' + bx(0, 1.3) + ' ' + (by(0) + 3), '#ffffff', 0.4) +
      OUT(S('M' + bx(0, -1) + ' ' + by(0) + 'L' + bx(1, -1) + ' ' + by(1) + 'L' + bx(1, 1) + ' ' + by(1) + 'L' + bx(0, 1) + ' ' + by(0) + 'Z', N('#d9a46a'), 'M' + bx(0, 0.55) + ' ' + by(0) + 'L' + bx(1, 0.55) + ' ' + by(1) + 'L' + bx(1, 1) + ' ' + by(1) + 'L' + bx(0, 1) + ' ' + by(0) + 'Z') + planks + posts +
        L('M' + bx(0, -1.05) + ' ' + (by(0) - 11) + 'L' + bx(1, -1.05) + ' ' + (by(1) - 9), N('#a86b3c'), 2.4) + L('M' + bx(0, 1.05) + ' ' + (by(0) - 11) + 'L' + bx(1, 1.05) + ' ' + (by(1) - 9), N('#a86b3c'), 2.4), 2.2);
    // a signpost where the trail starts, and lanterns along the way
    s += G(OUT(S(rr(-4, -64, 8, 64, 3), N('#a86b3c')) + S(rr(-46, -62, 80, 24, 4), N('#e0a86a'), 'M-46 -44L34 -44L34 -42Q34 -38 30 -38L-42 -38Q-46 -38 -46 -42Z') +
      '<text x="-6" y="-44" text-anchor="middle" font-family="Baloo 2, ui-rounded, system-ui, sans-serif" font-weight="800" font-size="17" fill="#fff8e6" stroke="none">Summit</text>' + S('M-18 2Q-16 -8 -6 -6Q2 -12 10 -4Q18 -4 16 2Z', N('#6cc65a')), 3 / 0.72), tf(1006, 704, 0.72));
    [[1040, 760, 0.85], [858, 610, 0.55]].forEach((q, i) => {
      s += '<g class="pr-glow" style="animation-delay:-' + i + 's">' + EF(q[0], q[1] - 40 * q[2], 34 * q[2], 30 * q[2], 'url(#lhq-g-aura)') + '</g>' +
        G(OUT(S(rr(-2.5, -46, 5, 46, 2), N('#5a4a7a')) + S('M-8 -54L8 -54L10 -48L-10 -48Z', N('#5a4a7a')) + S('M-9 -48L9 -48Q12 -40 8 -32L-8 -32Q-12 -40 -9 -48Z', '#ffe27a') + S('M-7 -32L7 -32L5 -28L-5 -28Z', N('#5a4a7a')), 3 / q[2]), tf(q[0], q[1], q[2]));
    });
    [[906, 712, 1], [838, 586, 0.8], [935, 512, 0.62], [1026, 382, 0.5], [770, 344, 0.46], [984, 300, 0.4], [826, 264, 0.36]].forEach((f, i) => { s += pennant(f[0], f[1], f[2], N(WORLDS[i].accent)); });
    // foreground rocky ledge (the explorer stands on it); the lower part stays calm for the title
    const LEDGE = 'M-20 1010L-20 772Q120 742 300 750Q470 726 560 726Q660 712 780 724Q860 732 920 760Q980 788 1060 790Q1260 776 1620 800L1620 1010Z';
    s += OUT(S(LEDGE, N('#b79c8a'), 'M-20 1010L-20 880Q500 846 1000 866Q1300 872 1620 890L1620 1010Z') + NF('M-20 780Q120 750 300 758Q470 734 560 734Q660 720 780 732Q860 740 920 768Q980 796 1060 798Q1260 784 1620 808L1620 790Q1260 768 1060 782Q980 780 920 752Q860 724 780 716Q660 704 560 718Q470 718 300 742Q120 734 -20 764Z', '#6cc65a') +
      L('M300 820Q340 830 380 822M1180 850Q1220 860 1260 852M620 800Q650 808 680 800', N('#8c7262'), 3, ' opacity=".6"'), 4);
    [[430, 734, 0], [800, 734, 1], [1010, 790, 2], [210, 758, 0.5], [1380, 792, 1.5]].forEach((t) => { s += '<g class="sp-poke" data-act="poke" data-k="grass"><g class="sp-grass" style="animation-delay:-' + t[2] + 's"><g transform="translate(' + t[0] + ' ' + t[1] + ')">' + OUT(S('M-14 4Q-16 -14 -10 -26Q-6 -10 -4 4Z', N('#6cc65a')) + S('M-6 4Q-4 -24 6 -36Q4 -14 6 4Z', N('#7ad366')) + S('M4 4Q10 -16 22 -22Q14 -8 14 4Z', N('#5fba52')), 3) + '</g></g></g>'; });
    s += G(OUT(flower('#ff8fcf').replace('class="pr-sway"', 'class="sp-grass"'), 3), ' transform="translate(300 668) scale(.8)"') + G(OUT(flower('#ffd23f', '#ff8a3d').replace('class="pr-sway"', 'class="sp-grass"'), 3), ' transform="translate(1100 712) scale(.8)"');
    // the explorer, seen from behind
    // The explorer is never still: they hop with excitement, raise the staff at the summit, look around, and
    // now and then turn round to wave at us (css/art.css .sp-ex*). Both views are drawn; the animation swaps them.
    const mood = opts.mood === 'sad' ? 'sad' : '';
    const exv = (back) => '<svg x="560" y="374" width="240" height="360" viewBox="0 0 200 300" class="ex ex-' + (back ? 'back' : 'front') + (mood ? ' ex-sad' : '') + ' lhq-art" overflow="visible">' + explorerInner(look, outfit, back, mood) + '</svg>';
    if (opts.climb) {
      // the summit celebration: the explorer walks the whole trail (getting smaller far away), then stands
      // on the top with both arms in the air
      const T = opts.still ? 0.01 : 8;
      const route = smooth(lowA.concat(lowB, CLIMB), 8).map((p, i) => (i ? 'L' : 'M') + n(p.x) + ' ' + n(p.y)).join('');
      s += '<g><animateMotion dur="' + T + 's" fill="freeze" path="' + route + '"/><g><animateTransform attributeName="transform" type="scale" from="1" to="0.32" dur="' + T + 's" fill="freeze"/>' +
        '<svg x="-46" y="-145" width="100" height="150" viewBox="0 0 200 300" class="ex ex-back walk lhq-art" overflow="visible">' + explorerInner(look, outfit, true) + '</svg></g>' +
        '<set attributeName="opacity" to="0" begin="' + T + 's" fill="freeze"/></g>' +
        '<g opacity="0"><set attributeName="opacity" to="1" begin="' + T + 's" fill="freeze"/>' +
        '<svg x="806" y="76" width="80" height="120" viewBox="0 0 200 300" class="ex ex-front ex-win lhq-art" overflow="visible">' + explorerInner(look, outfit, false) + '</svg></g>';
    } else s += '<g class="sp-poke" data-act="poke" data-k="explorer"><g class="sp-ex"><g class="sp-exb">' + exv(true) + '</g><g class="sp-exf">' + exv(false) + '</g></g></g>';
    if (night) {
      s += '<rect width="1600" height="1000" fill="#141a4a" opacity=".22"/>' + '<g class="sp-beacon">' + EF(888, 176, 90, 80, 'url(#lhq-g-glow)') + '</g>';
      for (let i = 0; i < 9; i++) s += '<g class="amb-drift" style="animation-duration:' + rp(8, 13) + 's;animation-delay:-' + rp(0, 8) + 's">' + EF(rp(120, 1480), rp(690, 790), 9, 9, 'url(#lhq-g-fly)') + '</g>';
    }
    return '<svg class="lhq-art lhq-splash' + (night ? ' night' : '') + '" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + s + '</svg>';
  }

  /* =================================================================================================
   * 7. Public API
   * ================================================================================================= */

  /* ---------- v2.14.1: MY HOUSE, past the Hidden Garden's pavilion ----------
     house(o): the inside, one long strip of eight rooms joined by doorways (a door on each side of the bathroom), each
     room 390 wide: the front door, the wardrobe, the study, the bedroom, the bathroom, the kitchen, the dining room, the
     play corner. o = { night, tree: tree() of the explorer's My Tree, for its picture }. Things that do something are
     groups with data-act="hx" and data-h (their key); the ones with a duʿā carry a small golden 🤲 (class hdua).
     cottage(night, glow): the house from outside. homeYard(cx, T, width, night): its garden, past a gate above the
     pavilion (T: the pavilion's top), only for the explorer and their buddies. */
  // (v2.15.0) My House on two floors, a dollhouse seen from its middle (one vanishing point, VP): each room's drawing
  // (as in the strip that house() draws, whole) is the back of a box: a ceiling and a floor going back to it, and the one
  // side wall you can see (left rooms their left, right rooms their right: a door to the next room, or a window on an
  // outside wall); the foyer in the middle (the hall's front door, sticks and bags; the stairs straight in and up to the
  // loft); the roof over it all (a chimney over the living room's fireplace). Geometry only (the same for every drawing).
  const HOUSE = (() => {
    const ZW = 820, H = 844, AT = 56, AB = 814, OT = 40, OB = 814, FW = 1500, MX = 240, RY = 640;
    const HW = 4 * ZW + FW, WW = HW + 2 * MX, Yu = RY, Yg = RY + H, WH = Yg + H + 240, VP = MX + HW / 2;
    const COL = { L2: MX, L1: MX + ZW, F: MX + 2 * ZW, R1: MX + 2 * ZW + FW, R2: MX + 3 * ZW + FW };
    const AREAS = [
      ['kitchen', 'Kitchen', '🍳', 5, 0, 'L2'], ['dining', 'Dining room', '🍽️', 6, 0, 'L1'], ['foyer', 'Foyer', '🚪', 0, 0, 'F'], ['living', 'Living room', '🛋️', 8, 0, 'R1'], ['study', 'Study', '📖', 2, 0, 'R2'],
      ['bedroom', 'Bedroom', '🛏️', 3, 1, 'L2'], ['play', 'Play corner', '🧸', 7, 1, 'L1'], ['loft', 'Loft', '🎨', 9, 1, 'F'], ['wardrobe', 'Wardrobe', '👕', 1, 1, 'R1'], ['bathroom', 'Bathroom', '🛁', 4, 1, 'R2'],
    ].map(([id, name, icon, z, fl, col]) => {
      const x0 = COL[col], x1 = x0 + (col === 'F' ? FW : ZW), y0 = fl ? Yu : Yg;
      return { id, name, icon, z, fl, col, x0, x1, y0, cx: (x0 + x1) / 2, feet: y0 + 794, side: col[0] === 'L' ? -1 : col[0] === 'R' ? 1 : 0 };
    });
    // where each room's drawing (strip room z) stands in the house: its scale, its offset (house = strip * s + t)
    const XF = {};
    AREAS.forEach((a) => {
      if (a.col === 'F') return;
      const dist = a.side < 0 ? VP - a.x0 : a.x1 - VP, dpt = dist * 0.05, s = (ZW - dpt) / ZW, bx = a.side < 0 ? a.x0 + dpt : a.x0, bb = a.y0 + OB, by = bb - (AB - AT) * s;
      XF[a.z] = { s, tx: bx - a.z * ZW * s, ty: by - AT * s, bx, by, bb, bx1: bx + ZW * s, dpt };
    });
    XF[0] = { s: 1, tx: COL.F + 40, ty: Yg, bx: COL.F + 40, by: Yg + AT, bb: Yg + AB, bx1: COL.F + 860, dpt: 0 }; // (v2.15.5: all of it, clear of the foyer's side wall) // (the hall, as it is, in the foyer)
    const fx0 = COL.F, cx0 = fx0 + 1080, STAIRS = { cx0, gF: Yg + OB - 6, cx1: cx0 + (VP - cx0) * 0.4, uB: Yu + 746, N: 16, w0: 340, w1: 200 };
    const at = (z, x, y) => [XF[z].tx + x * XF[z].s, XF[z].ty + y * XF[z].s]; // (a point of a room's drawing, in the house)
    const BED = { x: 2656, top: 632, len: 470 }; // (in the bedroom's own drawing: XF[3] puts it in the house)
    // the stairwell's opening in the loft's floor (walked round, at its back), and where the explorer comes in (the mat)
    const tO = (STAIRS.gF - (Yu + OB)) / (STAIRS.gF - STAIRS.uB), cO = cx0 + (STAIRS.cx1 - cx0) * tO, wO = STAIRS.w0 + (STAIRS.w1 - STAIRS.w0) * tO;
    const HOLE = [Math.min(STAIRS.cx1 - STAIRS.w1 / 2, cO - wO / 2) - 56, Math.max(STAIRS.cx1 + STAIRS.w1 / 2, cO + wO / 2) + 56];
    const byZ = [...AREAS].sort((a, b) => a.z - b.z);
    return { ZW, H, AT, AB, OT, OB, FW, MX, RY, HW, WW, Yu, Yg, WH, VP, COL, AREAS, XF, STAIRS, HOLE, BED, at, ENTRY: { x: Math.round(at(0, 250, 0)[0]), fl: 0 }, PATIO: Math.round(at(6, 6 * ZW + 554, 0)[0]), IN: { x: MX - 20, y: Yu + 6, w: HW + 40, h: Yg + OB + 36 - Yu - 6 }, NAMES: byZ.map((a) => a.name), ICONS: byZ.map((a) => a.icon), NA: AREAS.length };
  })();
  // (v2.15.0) the backyard behind My House, in the house's units (v2.15.3: its own function: drawn into the house
  // without My Tree, behind it; and with My Tree once as a picture for the windows, ART.houseYard)
  function houseYardArt(o) {
    const night = !!o.night,
      { MX, HW, Yu, Yg, WW, WH, VP } = HOUSE;
    // the backyard: the sky (the sun, or the moon and stars), the hills, My Tree behind the middle of the house (further
    // off), bushes, a picket fence, the lawn
    const YB = Yg + 300,
      TH = 1000,
      TWd = (TH * 480) / 702;
    const bush = (x, y, r) => `<path d="M${x - r} ${y} q0 -${r} ${n(r * 0.6)} -${n(r * 0.9)} q${n(r * 0.4)} -${n(r * 0.6)} ${n(r * 0.9)} -${n(r * 0.1)} q${n(r * 0.7)} -${n(r * 0.3)} ${n(r * 0.9)} ${n(r * 0.5)} q${n(r * 0.4)} ${n(r * 0.3)} ${n(r * 0.2)} ${n(r * 0.5)}Z" fill="${night ? '#2f6a44' : '#4caf50'}" stroke="${INK}" stroke-width="4"/>`;
    const picket = (x0, x1, y) => `<path d="M${x0} ${y - 40} H${x1} M${x0} ${y - 14} H${x1}" stroke="${night ? '#a8a0b8' : '#e8dcc0'}" stroke-width="9"/>${[...Array(Math.ceil((x1 - x0) / 34)).keys()].map((k) => `<path d="M${x0 + k * 34} ${y} V${y - 60} l8 -10 l8 10 V${y}Z" fill="${night ? '#c9c2d8' : '#fffaf0'}" stroke="#a8977a" stroke-width="2"/>`).join('')}`;
    let yard = `<rect x="-3000" y="-3000" width="${WW + 6000}" height="${WH + 6000}" fill="${night ? '#232c66' : '#bfe6ff'}"/>`;
    yard += night
      ? `${[...Array(70).keys()].map((k) => `<circle${k % 3 ? '' : ' class="htwinkle"'} cx="${(k * 977) % (WW + 2000) - 1000}" cy="${Yu - 700 + ((k * 613) % (YB - Yu + 400))}" r="${2 + (k % 3)}" fill="#fff8d8"/>`).join('')}<circle cx="${WW - 700}" cy="${Yu - 260}" r="74" fill="#fff3c4"/><circle cx="${WW - 668}" cy="${Yu - 284}" r="64" fill="#232c66"/>`
      : `<circle cx="${WW - 700}" cy="${Yu - 260}" r="92" fill="#ffd23f"/><circle cx="${WW - 700}" cy="${Yu - 260}" r="130" fill="#ffd23f" opacity=".25"/>`;
    yard += `<path d="M-3000 ${YB - 160} Q${MX + HW * 0.25} ${YB - 330} ${MX + HW * 0.55} ${YB - 150} T${WW + 3000} ${YB - 220} V${YB + 400} H-3000Z" fill="${night ? '#3b5a6a' : '#b9e3a2'}"/><rect x="-3000" y="${YB - 20}" width="${WW + 6000}" height="1400" fill="${night ? '#2f5a4a' : '#9bd987'}"/>`;
    yard += [-300, 500, 1300, 3400, 4200, 5000].map((x, k) => bush(MX + x, YB - 4, 70 + (k % 3) * 14)).join('');
    const treeSvg = o.tree ? `<svg x="${n(VP - TWd / 2)}" y="${n(YB + 10 - TH * 0.93)}" width="${n(TWd)}" height="${TH}" viewBox="-40 -92 480 702" overflow="visible">${o.tree.tree}${o.tree.front || ''}</svg>` : '';
    // (v2.15.10: no fence: the lawn goes on, flowers dotted in the grass)
    yard += `<rect x="-3000" y="${YB + 120}" width="${WW + 6000}" height="1400" fill="${night ? '#2f5a4a' : '#9bd987'}"/>${[...Array(60).keys()].map((k) => { const x = MX - 200 + ((k * 397) % (HW + 400)), y = YB + 40 + ((k * 151) % 260), c = ['#ff7aa8', '#ffd23f', '#b48cff', '#ff8a3d', '#7fd8ff'][k % 5]; return `<path d="M${x} ${y} q2 -10 0 -18" stroke="#3f9a44" stroke-width="3" fill="none"/><circle cx="${x}" cy="${y - 20}" r="7" fill="${night ? '#8a7aa8' : c}" stroke="#2b2340" stroke-width="1.6"/><circle cx="${x}" cy="${y - 20}" r="2.4" fill="#fff3c4"/>`; }).join('')}`;
    return { base: yard, tree: treeSvg, YB };
  }
  // the picture the windows look out on (a band of the backyard, My Tree in it): YARD_PIC its place in the house
  const YARD_PIC = { x: HOUSE.MX, y: HOUSE.Yg - 120, w: HOUSE.HW, h: 940 };
  function houseYard(o) {
    const Y = houseYardArt(o || {}),
      P = YARD_PIC;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${P.x} ${P.y} ${P.w} ${P.h}" width="${P.w}" height="${P.h}">${Y.base}${Y.tree}</svg>`;
  }
  let houseLast = null;
  function house(o) {
    o = o || {};
    const night = !!o.night,
      ZW = 820,
      NZ = 9,
      W = ZW * NZ,
      H = 844,
      FL = 740,
      FB = 760,
      FF = H - 30,
      CE = 70;
    const nest = (svg, x, y, wd, ht) => svg.replace('<svg ', `<svg x="${x}" y="${y}" width="${wd}" height="${ht}" `);
    const R = (x, y, wd, ht, f, rx, ex) => `<rect x="${x}" y="${y}" width="${wd}" height="${ht}" rx="${rx || 0}" fill="${f}" stroke="${INK}" stroke-width="3"${ex || ''}/>`;
    const RF = (x, y, wd, ht, f, rx, op) => `<rect x="${x}" y="${y}" width="${wd}" height="${ht}" rx="${rx || 0}" fill="${f}"${op != null ? ` opacity="${op}"` : ''}/>`;
    const Ci = (x, y, r, f, ex) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${INK}" stroke-width="3"${ex || ''}/>`;
    const El = (x, y, rx, ry, f, ex) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${INK}" stroke-width="3"${ex || ''}/>`;
    const Pa = (dd, f, ex) => `<path d="${dd}" fill="${f}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"${ex || ''}/>`;
    const Fi = (dd, f, op) => `<path d="${dd}" fill="${f}"${op != null ? ` opacity="${op}"` : ''}/>`;
    const Ln = (dd, c, w2, ex) => `<path d="${dd}" fill="none" stroke="${c || INK}" stroke-width="${w2 || 3}" stroke-linecap="round" stroke-linejoin="round"${ex || ''}/>`;
    const Tx = (x, y, t, sz, ex) => `<text x="${x}" y="${y}" font-size="${sz}" text-anchor="middle"${ex || ''}>${t}</text>`;
    const shadow = (x, y, rx, ry = 7) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#3a2463" opacity=".2"/>`;
    // light from above: a soft sheen over a shape (lit top, shaded foot), and across round things (lit left, shaded right)
    const sheen = (x, y, wd, ht, rx = 0) => `<rect x="${x}" y="${y}" width="${wd}" height="${ht}" rx="${rx}" fill="url(#hsheen)" pointer-events="none"/>`;
    const sheenX = (x, y, wd, ht, rx = 0) => `<rect x="${x}" y="${y}" width="${wd}" height="${ht}" rx="${rx}" fill="url(#hsheenx)" pointer-events="none"/>`;
    // a thing to tap: k its key, fx what it does (hop, nudge, sway, swing, lampswing, bob, slide (a drawer: out and in),
    // open (a door: open and shut), squish, fly, drive, roll, pop, steam, drip, splash, glow, clock)
    const hx = (k, inner, fx = 'hop', ex = '') => `<g class="hx" data-act="hx" data-h="${k}" data-fx="${fx}"${ex}>${inner}</g>`;
    const duaMark = (k, x, y) => `<g class="hdua" data-act="hx" data-h="${k}" data-fx="glow"><circle cx="${x}" cy="${y}" r="17" fill="#ffd23f" opacity=".35"/><circle cx="${x}" cy="${y}" r="12.5" fill="#fff8d8" stroke="#e0a21f" stroke-width="2.6"/><text x="${x}" y="${y + 5}" font-size="14" text-anchor="middle">🤲</text></g>`;
    // wood: a board with its grain (along its length), a lit top edge, the sheen
    const grain = (x, y, wd, ht, c) => {
      if (wd < 34 || ht < 14) return '';
      let p = '';
      if (ht > wd * 1.3) for (let i = 0, k = Math.max(1, Math.round(wd / 28)); i < k; i++) { const xx = n(x + ((i + 0.5) * wd) / k); p += `M${xx} ${y + 8} q${i % 2 ? 3 : -3} ${n(ht * 0.25)} 0 ${n(ht * 0.5)} t0 ${n(ht * 0.42)}`; }
      else for (let i = 0, k = Math.max(1, Math.round(ht / 26)); i < k; i++) { const yy = n(y + ((i + 0.5) * ht) / k); p += `M${x + 8} ${yy} q${n(wd * 0.22)} ${i % 2 ? 3 : -3} ${n(wd * 0.45)} 0 t${n(wd * 0.42)} 0`; }
      return Ln(p, dk(c, 0.12), 1.4, ' opacity=".6"');
    };
    const wood = (x, y, wd, ht, c, rx = 6) => `${R(x, y, wd, ht, c, rx)}${grain(x, y, wd, ht, c)}${sheen(x, y, wd, ht, rx)}${wd > 20 ? Ln(`M${x + rx + 3} ${y + 3.5} H${x + wd - rx - 3}`, lt(c, 0.45), 2) : ''}`;
    // a panelled front (a door, a drawer, a cupboard): a raised inner panel, lit top and left, shaded bottom and right
    const panel = (x, y, wd, ht, c, ins = 10, rx = 5) => `${R(x, y, wd, ht, c, rx)}${grain(x, y, wd, ht, c)}${R(x + ins, y + ins, wd - 2 * ins, ht - 2 * ins, lt(c, 0.06), Math.max(2, rx - 2), ' stroke-width="1.6"')}${Ln(`M${x + ins + 2.5} ${y + ht - ins - 3} V${y + ins + 2.5} H${x + wd - ins - 3}`, lt(c, 0.42), 2)}${Ln(`M${x + ins + 3} ${y + ht - ins - 2} H${x + wd - ins - 2} V${y + ins + 3}`, dk(c, 0.2), 2)}${sheen(x, y, wd, ht, rx)}`;
    const pull = (x, y, wd = 34) => `${R(x - wd / 2, y - 4, wd, 8, '#e0b84a', 4, ' stroke-width="2"')}${Ln(`M${x - wd / 2 + 5} ${y - 1.5} H${x + wd / 2 - 5}`, '#fff3c4', 1.8)}`;
    const vpull = (x, y, ht = 60) => `${R(x - 4, y - ht / 2, 8, ht, '#c9d2e3', 4, ' stroke-width="2"')}${Ln(`M${x - 1.5} ${y - ht / 2 + 5} V${y + ht / 2 - 5}`, '#fff', 1.8)}`;
    const knob = (x, y, c = '#e0b84a') => `${Ci(x, y, 5.5, c, ' stroke-width="2"')}<circle cx="${x - 1.8}" cy="${y - 1.8}" r="1.8" fill="#fff"/>`;
    const leg = (x, y, ht, c = '#8a5a35', w = 12) => `${R(x, y, w, ht, c, 3)}${RF(x + w - 4.5, y + 3, 3, ht - 6, dk(c, 0.2))}${RF(x + 2.5, y + 3, 2, ht - 6, lt(c, 0.3))}`;
    // a turned leg: rings and a taper
    const tleg = (x, y, ht, c = '#a8703f') => `${Pa(`M${x - 7} ${y} H${x + 7} L${x + 6} ${y + 14} Q${x + 10} ${y + 22} ${x + 6} ${y + 30} L${x + 4} ${y + ht - 6} H${x - 4} L${x - 6} ${y + 30} Q${x - 10} ${y + 22} ${x - 6} ${y + 14}Z`, c, ' stroke-width="2.4"')}${Ln(`M${x - 6} ${y + 14} H${x + 6} M${x - 6} ${y + 30} H${x + 6}`, dk(c, 0.2), 1.6)}${R(x - 6, y + ht - 8, 12, 8, dk(c, 0.1), 2, ' stroke-width="2"')}${RF(x - 3, y + 34, 2, ht - 44, lt(c, 0.35))}`;
    // the shoes: a shoe icon is drawn with its sole at 84% down its box: set down so the sole is on the floor or the shelf
    const shoe = (id, x, bottom, wd) => hx('shoes', `${shadow(x + wd / 2, bottom, wd * 0.36, 3.6)}${nest(item(id), x, n(bottom - wd * 0.84), wd, wd)}`, 'hop');
    // the view from a window: sky (a sun and drifting clouds, or a moon and stars), far hills, a tree
    // (v2.15.0) a window's view: the backyard (My Tree, far off), seen through it where the window is in the house (a
    // place-holder here: the house puts the view in, moving a little as the house is panned)
    const sky = (x, y, wd, ht) => `${RF(x, y, wd, ht, night ? '#2a3570' : '#bfe6ff')}<!--W${n(x)}|${n(y)}|${n(wd)}|${n(ht)}-->`;
    // a window: a moulded casing, the glass (the view, two soft reflections), glazing bars, a sill on brackets; a
    // brass rod with finials and rings, and two curtains in pleats, tied back (cur: their colour; none: a valance)
    const windowC = (x, y, wd, ht, cur) => {
      const mx = x + wd / 2,
        my = n(y + ht * 0.42);
      let o2 = `${R(x - 18, y - 18, wd + 36, ht + 30, '#fffaf0', 6, ' stroke-width="2.6"')}${Ln(`M${x - 10} ${y + ht + 6} V${y - 10} H${x + wd + 10}`, '#e6d8bf', 2.4)}${Ln(`M${x + wd + 10} ${y - 8} V${y + ht + 6}`, '#f6efe2', 2)}
        ${hx('window', `${RF(x - 6, y - 6, wd + 12, ht + 12, '#d8c9ad')}${sky(x, y, wd, ht)}${Fi(`M${n(x + wd * 0.08)} ${y + ht} L${n(x + wd * 0.38)} ${y} H${n(x + wd * 0.5)} L${n(x + wd * 0.2)} ${y + ht}Z`, '#fff', night ? 0.06 : 0.2)}${Fi(`M${n(x + wd * 0.56)} ${y + ht} L${n(x + wd * 0.78)} ${y} H${n(x + wd * 0.84)} L${n(x + wd * 0.62)} ${y + ht}Z`, '#fff', night ? 0.05 : 0.15)}${R(x, y, wd, ht, 'none', 3, ' stroke-width="2.6"')}${R(mx - 5, y, 10, ht, '#fffaf0', 2, ' stroke-width="2"')}${R(x, my - 5, wd, 10, '#fffaf0', 2, ' stroke-width="2"')}${Ln(`M${mx + 3} ${y + 3} V${y + ht - 3} M${x + 3} ${my + 3} H${x + wd - 3}`, '#d9cbb0', 1.6)}`, 'glow')}
        ${R(x - 28, y + ht + 10, wd + 56, 16, '#fffaf0', 4, ' stroke-width="2.6"')}${Ln(`M${x - 24} ${y + ht + 13} H${x + wd + 24}`, '#fff', 2)}${RF(x - 22, y + ht + 26, wd + 44, 6, '#3a2463', 0.12)}${[x - 6, x + wd - 14].map((bx) => Pa(`M${bx} ${y + ht + 26} h20 l-10 18z`, '#f2e8d6', ' stroke-width="2"')).join('')}`;
      // (v2.15.4) no curtains: a roller blind (tap: down, tap: up again), under the valance
      const valance = `${Pa(`M${x - 22} ${y - 30} H${x + wd + 22} V${y + 4} ${[...Array(6).keys()].map((k) => `Q${n(x + wd + 22 - ((k + 0.5) * (wd + 44)) / 6)} ${y + 20} ${n(x + wd + 22 - ((k + 1) * (wd + 44)) / 6)} ${y + 4}`).join(' ')}Z`, '#ef8a5a', ' stroke-width="2.4"')}${Ln(`M${x - 18} ${y - 22} H${x + wd + 18}`, '#fff', 2.4, ' stroke-dasharray="7 6" opacity=".7"')}`;
      const blind = hx('curtain', `<rect x="${x - 22}" y="${y - 30}" width="${wd + 44}" height="${ht + 30}" fill="transparent"/><g class="cu-shut">${R(x - 3, y - 2, wd + 6, ht + 4, '#f6e2b8', 2, ' stroke-width="2.4"')}${Ln([...Array(Math.floor((ht - 8) / 16)).keys()].map((k) => `M${x} ${y + 14 + k * 16} H${x + wd}`).join(' '), '#e2c994', 1.6)}${Fi(`M${x} ${y} H${x + wd * 0.3} L${x} ${y + ht * 0.6}Z`, '#fff', 0.18)}${R(x - 7, y + ht - 6, wd + 14, 10, '#c98d4e', 4, ' stroke-width="2"')}${Ln(`M${x + wd - 16} ${y + ht + 4} v24`, '#8a7a5a', 1.6)}${Ci(x + wd - 16, y + ht + 31, 4, '#c98d4e', ' stroke-width="1.4"')}</g><g class="cu-open">${R(x - 9, y - 12, wd + 18, 18, '#f6e2b8', 9, ' stroke-width="2.4"')}${Ln(`M${x - 4} ${y - 6} H${x + wd + 4}`, '#e2c994', 1.6)}${R(x - 7, y + 4, wd + 14, 8, '#c98d4e', 3, ' stroke-width="2"')}${Ln(`M${x + wd - 16} ${y + 12} v24`, '#8a7a5a', 1.6)}${Ci(x + wd - 16, y + 39, 4, '#c98d4e', ' stroke-width="1.4"')}</g>${valance}`, 'curtain', ` data-o="b" data-w="${x}"`);
      if (!cur) return o2 + blind;
      const ty = n(y + ht * 0.56),
        bot = y + ht + 48;
      o2 = `${Ln(`M${x - 52} ${y - 36} H${x + wd + 52}`, '#8a5a35', 8)}${Ln(`M${x - 52} ${y - 38.5} H${x + wd + 52}`, '#c98d4e', 2)}${[x - 58, x + wd + 58].map((fx) => `${Ci(fx, y - 36, 9, '#e0b84a', ' stroke-width="2.4"')}<circle cx="${fx - 3}" cy="${y - 39}" r="2.6" fill="#fff3c4"/>`).join('')}` + o2;
      o2 += [0, 1].map((s) => {
        const sx = s ? x + wd + 44 : x - 44,
          dr = s ? -1 : 1,
          cw = 58,
          d = `M${sx} ${y - 30} H${sx + dr * cw} Q${sx + dr * (cw - 8)} ${ty - 40} ${sx + dr * 28} ${ty} Q${sx + dr * 36} ${ty + 52} ${sx + dr * (cw - 2)} ${bot} H${sx} Z`;
        const ie = x + wd / 2 - dr * 4,
          ds = `M${sx} ${y - 30} H${ie} V${bot - 8} Q${n((sx + ie) / 2)} ${bot + 6} ${sx} ${bot - 2} Z`;
        return hx('curtain', `<g class="cu-shut">${[0, 1, 2, 3, 4, 5].map((k) => Ci(n(sx + ((ie - sx) * (k + 0.5)) / 6), y - 36, 4.6, '#e0b84a', ' stroke-width="1.8"')).join('')}${Pa(ds, cur, ' stroke-width="2.6"')}<path d="${ds}" fill="url(#hpleat)"/>${Ln([0.2, 0.4, 0.6, 0.8].map((f) => `M${n(sx + (ie - sx) * f)} ${y - 26} V${bot - 6}`).join(' '), dk(cur, 0.2), 2)}</g><g class="cu-open">${[0, 1, 2, 3].map((k) => Ci(sx + dr * (8 + k * 15), y - 36, 4.6, '#e0b84a', ' stroke-width="1.8" fill-opacity=".9"')).join('')}${Pa(d, cur, ' stroke-width="2.6"')}<path d="${d}" fill="url(#hpleat)"/>${Ln(`M${sx + dr * 14} ${y - 26} Q${sx + dr * 12} ${ty} ${sx + dr * 12} ${bot - 4} M${sx + dr * 32} ${y - 26} Q${sx + dr * 24} ${ty - 16} ${sx + dr * 20} ${ty - 4} M${sx + dr * 22} ${ty + 8} Q${sx + dr * 30} ${ty + 54} ${sx + dr * 36} ${bot - 4}`, dk(cur, 0.22), 2)}${Pa(`M${sx + dr * 4} ${ty - 6} Q${sx + dr * 22} ${ty - 10} ${sx + dr * 32} ${ty + 2} Q${sx + dr * 20} ${ty + 10} ${sx + dr * 4} ${ty + 8}Z`, '#e0b84a', ' stroke-width="2"')}${Ci(sx + dr * 32, ty + 2, 4, '#c9a24a', ' stroke-width="1.6"')}</g>`, 'curtain', ` data-o="${s ? 'r' : 'l'}" data-w="${x}"`);
      }).join('');
      return o2;
    };
    // a framed picture: a hanging wire, a moulded frame (lit top and left), a mat, a little shadow under it
    const frame = (k, x, y, wd, ht, inner, mat) => hx(k, `${Ln(`M${x + wd / 2 - 18} ${y + 4} L${x + wd / 2} ${y - 20} L${x + wd / 2 + 18} ${y + 4}`, '#6b6385', 1.8)}<circle cx="${x + wd / 2}" cy="${y - 20}" r="3.4" fill="#c9a24a" stroke="${INK}" stroke-width="1.6"/>${RF(x + 8, y + ht, wd - 8, 8, '#3a2463', 0.1)}${R(x, y, wd, ht, '#c98d4e', 4)}${Ln(`M${x + 4} ${y + ht - 4} V${y + 4} H${x + wd - 4}`, '#ecc58e', 2.6)}${Ln(`M${x + 5} ${y + ht - 3.5} H${x + wd - 4} V${y + 5}`, '#8a5a35', 2)}${R(x + 11, y + 11, wd - 22, ht - 22, '#a8703f', 2, ' stroke-width="1.8"')}${R(x + 16, y + 16, wd - 32, ht - 32, mat || '#fffaf0', 2, ' stroke-width="1.6"')}${inner}`, 'swing');
    // a pot plant: glazed pot with a rim and soil, leaves with their middle veins
    const plant = (x, y, s = 1) => hx('plant', `${shadow(x, y + 24 * s, 26 * s, 5)}<g transform="translate(${x} ${y}) scale(${s})">${[['M0 -10 Q-30 -36 -36 -72 Q-8 -56 0 -12', '#4caf50', 'M-2 -14 Q-20 -40 -32 -66'], ['M0 -10 Q26 -42 36 -78 Q6 -58 0 -12', '#5fbf4a', 'M2 -14 Q20 -44 32 -72'], ['M0 -10 Q-8 -56 4 -96 Q14 -54 0 -10', '#3f9a44', 'M2 -16 Q2 -56 4 -90'], ['M0 -12 Q-18 -24 -24 -48 Q-4 -36 0 -14', '#6cc65a', 'M-2 -16 Q-12 -28 -20 -44'], ['M0 -12 Q18 -26 26 -46 Q6 -36 0 -14', '#56b84e', 'M2 -16 Q12 -30 22 -42']].map(([dd, c, v]) => Pa(dd, c, ' stroke-width="2.4"') + Ln(v, dk(c, 0.18), 1.4)).join('')}${Pa('M-22 -12 H22 L17 24 Q0 28 -17 24Z', '#e0794a')}<path d="M-22 -12 H22 L17 24 Q0 28 -17 24Z" fill="url(#hsheenx)"/>${R(-26, -19, 52, 11, '#c45f36', 4, ' stroke-width="2.4"')}${El(0, -19, 22, 3.4, '#6b4426', ' stroke-width="1.6"')}${Ln('M-15 4 H15', dk('#e0794a'), 2)}</g>`, 'sway');
    // a rug: a border, an inner band, a diamond in the middle, a fringe
    const rugR = (k, x, y, wd, ht, c1, c2) => hx(k, `${[...Array(Math.floor(wd / 12)).keys()].map((k2) => Ln(`M${x + 8 + k2 * 12} ${y + ht} v7 M${x + 8 + k2 * 12} ${y} v-6`, '#f4ead8', 2)).join('')}${R(x, y, wd, ht, c1, 8)}${R(x + 8, y + 6, wd - 16, ht - 12, 'none', 5, ` stroke="${c2}" stroke-width="3" stroke-dasharray="10 5"`)}${Fi(`M${x + wd / 2 - 34} ${y + ht / 2} L${x + wd / 2} ${y + 7} L${x + wd / 2 + 34} ${y + ht / 2} L${x + wd / 2} ${y + ht - 7}Z`, c2, 0.75)}${[-1, 1].map((sd) => Fi(`M${x + wd / 2 + sd * 70 - 10} ${y + ht / 2} l10 -8 l10 8 l-10 8z`, c2, 0.6)).join('')}`, 'squish');
    // a wall shelf: a board on two brackets
    const shelf = (x, y, wd) => `${wood(x, y, wd, 14, '#c98d4e', 3)}${RF(x + 4, y + 14, wd - 8, 5, '#3a2463', 0.12)}${[x + 14, x + wd - 14].map((bx) => Pa(`M${bx - 4} ${y + 14} h8 v6 q-2 14 -12 20 h-2 v-4 q8 -6 6 -16z`, '#8a5a35', ' stroke-width="2"')).join('')}`;
    const BOOK = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><path d="M9 4H38Q41 4 41 7V36H12Q9 36 9 33Z" fill="#c0703a"/><path d="M12 30H41V36H12Q9 36 9 33Q9 30 12 30Z" fill="#fff6dc"/></g><path d="M31 4V15L34 12.5L37 15V4Z" fill="#ff5d6c" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M15 12H25M15 17H23M15 22H26" stroke="#ffe3a3" stroke-width="2.4" stroke-linecap="round"/><path d="M13 32H39" stroke="#d8cdb0" stroke-width="1.2"/></g>`;
    const emo = (k, x, y, e, sz, fx) => hx(k, Tx(x, y, e, sz), fx);
    // books standing on a shelf or a desk: spines of different heights and colours, a band each
    const books = (x, y, list) => { let bx = x; return list.map(([w2, h2, c]) => { const o3 = `${R(bx, y - h2, w2, h2, c, 2, ' stroke-width="2"')}${RF(bx + 2, y - h2 + 8, w2 - 4, 4, '#fff', 0.55)}${RF(bx + 2, y - 14, w2 - 4, 3, '#fff', 0.4)}`; bx += w2 + 1; return o3; }).join(''); };
    // the lights: each room's lamps (LAMPS) and smaller lights (LIGHTS: x, y, r, room); each room's switch
    const LAMPS = [],
      LIGHTS = [],
      zOf = (x) => Math.max(0, Math.min(NZ - 1, Math.floor(x / ZW))),
      WINS = [];
    const pendant = (x, y) => (LAMPS.push([x, y]), hx('lamp', `<rect x="${x - 34}" y="${CE}" width="68" height="${y - CE + 10}" fill="none" stroke="none"/>${Ln(`M${x} ${CE + 2} V${y - 44}`, '#6b6385', 2.2)}${R(x - 7, y - 50, 14, 10, '#c9a24a', 3, ' stroke-width="2"')}${Pa(`M${x - 38} ${y} Q${x - 34} ${y - 42} ${x} ${y - 44} Q${x + 34} ${y - 42} ${x + 38} ${y}Z`, '#f4b860')}<path class="hshade" d="M${x - 38} ${y} Q${x - 34} ${y - 42} ${x} ${y - 44} Q${x + 34} ${y - 42} ${x + 38} ${y}Z" fill="#fff3c4"/><path d="M${x - 38} ${y} Q${x - 34} ${y - 42} ${x} ${y - 44} Q${x + 34} ${y - 42} ${x + 38} ${y}Z" fill="url(#hsheenx)"/>${Ln(`M${x - 30} ${y - 9} H${x + 30}`, dk('#f4b860', 0.2), 2)}<ellipse class="hbulb" cx="${x}" cy="${y + 4}" rx="14" ry="5" fill="#fffbe0"/>`, 'lampswing', ` data-z="${zOf(x)}"`));
    const lswitch = (x, y) => `<g class="hx hsw" data-act="hx" data-h="switch" data-fx="glow" data-z="${zOf(x)}">${RF(x - 15, y - 23, 34, 50, '#3a2463', 0.1, 3)}${R(x - 16, y - 25, 32, 48, '#fffaf0', 6, ' stroke-width="2.4"')}${R(x - 8, y - 15, 16, 28, '#efe5d2', 3, ' stroke-width="2"')}<rect class="hsw-t" x="${x - 6}" y="${y - 13}" width="12" height="12" rx="2.5" fill="#c9bfa8" stroke="${INK}" stroke-width="1.6"/><circle cx="${x}" cy="${y - 20}" r="1.8" fill="#b8ad96"/><circle cx="${x}" cy="${y + 18}" r="1.8" fill="#b8ad96"/></g>`;
    const WALL = [['#fdf1dc', '#f3dfbd'], ['#efe6fb', '#ddd0f2'], ['#e6f4e2', '#cfe6c7'], ['#e3eefb', '#cddff4'], ['#e8f7f7', '#cdeceb'], ['#fff3cf', '#f6e2a6'], ['#fde7dc', '#f5d1c1'], ['#e2f6ea', '#c8ead6']];
    let defs = WALL.map(([a, b], i) => { const s = [34, 28, 40, 36, 30, 32, 30, 40][i]; return `<pattern id="hwp${i}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><rect width="100%" height="100%" fill="${a}"/>${[`<rect x="0" y="0" width="12" height="34" fill="${b}"/><rect x="15" y="0" width="2" height="34" fill="${b}"/>`, `<circle cx="14" cy="14" r="3.4" fill="${b}"/><circle cx="0" cy="0" r="2" fill="${b}"/><circle cx="28" cy="28" r="2" fill="${b}"/>`, `<path d="M20 8 l4 8 -4 8 -4 -8z" fill="${b}"/><path d="M0 0 l3 6 -3 6 -3 -6z M40 30 l3 6 -3 6 -3 -6z" fill="${b}"/>`, `<circle cx="9" cy="9" r="2" fill="${b}"/><path d="M27 22 l2 5 5 1 -4 3 1 5 -4 -3 -4 3 1 -5 -4 -3 5 -1z" fill="${b}"/>`, '', `<rect x="0" y="0" width="16" height="16" fill="${b}"/><rect x="16" y="16" width="16" height="16" fill="${b}"/>`, `<path d="M15 5 q5 5 0 10 q-5 -5 0 -10z M15 15 q5 5 0 10 q-5 -5 0 -10z" fill="${b}"/><circle cx="0" cy="15" r="2" fill="${b}"/>`, `<path d="M0 20 Q10 10 20 20 T40 20" fill="none" stroke="${b}" stroke-width="4"/>`][i]}</pattern>`; }).join('');
    defs += `<radialGradient id="hglow"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".55"/><stop offset=".5" stop-color="#ffd27a" stop-opacity=".18"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
      <linearGradient id="hfloorfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2463" stop-opacity=".18"/><stop offset=".25" stop-color="#3a2463" stop-opacity="0"/></linearGradient>
      <pattern id="hplanks" width="420" height="84" patternUnits="userSpaceOnUse"><rect width="420" height="28" fill="#dcaa70"/><rect y="28" width="420" height="28" fill="#d39f63"/><rect y="56" width="420" height="28" fill="#deb077"/><path d="M0 27.5H420M0 55.5H420M0 83.5H420M150 0V28M360 0V28M60 28V56M270 28V56M200 56V84M400 56V84" stroke="#b47f46" stroke-width="2"/><path d="M20 10 q40 -4 90 2 M190 18 q50 -3 120 3 M90 40 q30 -3 80 1 M300 46 q40 -3 100 2 M30 70 q60 -4 140 1 M240 66 q40 -3 120 2" stroke="#c79257" stroke-width="1.4" fill="none"/></pattern>
      <pattern id="htiles" width="28" height="26" patternUnits="userSpaceOnUse"><rect width="28" height="26" fill="#fff"/><rect width="14" height="13" fill="#dcf3f3"/><rect x="14" y="13" width="14" height="13" fill="#dcf3f3"/><path d="M0 0.5H28M0.5 0V26" stroke="#bfe0e0" stroke-width="1"/></pattern>
      <pattern id="hftiles" width="40" height="20" patternUnits="userSpaceOnUse"><rect width="40" height="20" fill="#eaf4f4"/><path d="M0 0.5H40M0.5 0V20M20 0V20" stroke="#c3dcdc" stroke-width="1.4"/></pattern>`;
    // (v2.14.7) drawn to scale, like a side-scrolling game's cut-away house: about 230 units to a metre (the explorer, a
    // child, is 280 tall); a shallow floor (the back wall's foot FL, things stand at FB, the explorer at the front, FF);
    // a 2.5 m ceiling (CE) under the upstairs' floor; doors 2 m high; rooms 3.5 m wide
    defs += `<linearGradient id="hsheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".22" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#3a2463" stop-opacity="0"/><stop offset="1" stop-color="#3a2463" stop-opacity=".16"/></linearGradient>
      <linearGradient id="hsheenx"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".68" stop-color="#3a2463" stop-opacity="0"/><stop offset="1" stop-color="#3a2463" stop-opacity=".2"/></linearGradient>
      <linearGradient id="hpleat"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".18" stop-color="#3a2463" stop-opacity=".14"/><stop offset=".38" stop-color="#fff" stop-opacity=".16"/><stop offset=".58" stop-color="#3a2463" stop-opacity=".14"/><stop offset=".78" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#3a2463" stop-opacity=".16"/></linearGradient>
      <linearGradient id="hdsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc6ff"/><stop offset="1" stop-color="#dcf2ff"/></linearGradient>
      <linearGradient id="hnsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141a46"/><stop offset="1" stop-color="#2f3a7a"/></linearGradient>
      <linearGradient id="hmirror" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${night ? '#a9bde0' : '#eef9ff'}"/><stop offset="1" stop-color="${night ? '#6f86b6' : '#a9d6ee'}"/></linearGradient>
      <linearGradient id="hporc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9e3ee"/></linearGradient>
      <linearGradient id="hchrome"><stop offset="0" stop-color="#f4f7fb"/><stop offset=".45" stop-color="#b3bdcc"/><stop offset="1" stop-color="#eef2f7"/></linearGradient>
      <linearGradient id="hfridge"><stop offset="0" stop-color="#ffffff"/><stop offset=".8" stop-color="#eef2f8"/><stop offset="1" stop-color="#d9e0ea"/></linearGradient>
      <linearGradient id="hcold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4fbff"/><stop offset="1" stop-color="#cfe5f2"/></linearGradient>
      <linearGradient id="hinside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2418"/><stop offset=".12" stop-color="#5a3a24"/><stop offset="1" stop-color="#6b4a30"/></linearGradient>
      <linearGradient id="hcup" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9c09a"/><stop offset=".15" stop-color="#f3e3c8"/><stop offset="1" stop-color="#ecd8b6"/></linearGradient>
      <linearGradient id="hovenw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1c26"/><stop offset="1" stop-color="#3b3340"/></linearGradient>
      <radialGradient id="hroom"><stop offset="0" stop-color="#ffe6a6" stop-opacity=".4"/><stop offset=".55" stop-color="#ffd27a" stop-opacity=".16"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
      <linearGradient id="hcone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".26"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient>`;
    // (v2.15.0) the living room's paper: a soft stripe
    WALL.push(['#f0dcc2', '#e8d2b6']);
    defs += `<pattern id="hwp8" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#f4e6d4"/><rect x="5" width="10" height="30" fill="#ecdcc5"/></pattern>`;
    // a raised panel inside a frame: its edge, lit top and left, shaded bottom and right
    const inset = (x, y, wd, ht, c) => `${R(x, y, wd, ht, lt(c, 0.06), 3, ' stroke-width="1.8"')}${Ln(`M${x + 3} ${y + ht - 3} V${y + 3} H${x + wd - 3}`, lt(c, 0.42), 2)}${Ln(`M${x + 3} ${y + ht - 2.5} H${x + wd - 2.5} V${y + 3}`, dk(c, 0.2), 2)}`;
    let g = '';
    // (v2.15.0) each room's own background (its drawing is the back of a box in the dollhouse): its paper (the bathroom
    // tiled), a dado of panels under a rail, the floor, the skirting, the ceiling's cornice; its light (HLIT)
    const bgFor = (i) => {
      const x = i * ZW;
      return `<rect x="${x}" y="${CE}" width="${ZW}" height="${FL - CE}" fill="url(#${i === 4 ? 'htiles' : 'hwp' + i})"/>${i === 4 ? '' : `${RF(x, FL - 190, ZW, 190, WALL[i][1])}${[...Array(Math.floor(ZW / 68)).keys()].map((k) => inset(x + 14 + k * 68, FL - 176, 58, 156, WALL[i][0])).join('')}${R(x - 2, FL - 198, ZW + 4, 10, '#fffaf0', 3, ' stroke-width="2"')}${RF(x, FL - 188, ZW, 4, '#3a2463', 0.08)}`}<rect x="${x}" y="${FL}" width="${ZW}" height="${FF - FL}" fill="url(#${i === 4 ? 'hftiles' : 'hplanks'})"/><rect x="${x}" y="${FL}" width="${ZW}" height="${FF - FL}" fill="url(#hfloorfade)"/>${R(x - 4, FL - 14, ZW + 8, 18, '#fffaf0', 0, ' stroke-width="2.4"')}${Ln(`M${x} ${FL - 9} H${x + ZW}`, '#efe4d0', 2)}${RF(x - 4, FL - 1, ZW + 8, 3, '#d9c9a8')}<!--HLIT${i}--><rect x="${x}" y="0" width="${ZW}" height="${CE}" fill="#efe6d6"/>${R(x - 4, CE - 44, ZW + 8, 30, '#7a5a3e', 0, ' stroke-width="2.6"')}${R(x - 4, CE - 14, ZW + 8, 18, '#fffaf0', 0, ' stroke-width="2.4"')}${Ln(`M${x} ${CE - 6} H${x + ZW}`, '#e6d8bf', 2)}${RF(x, CE + 4, ZW, 6, '#3a2463', 0.07)}`;
    };
    // what's in each room, kept apart (SEC[k]: in its own drawing's place along the old strip)
    const SEC = {};
    let secK = -1;
    const sec = (k) => {
      if (secK >= 0) SEC[secK] = g;
      g = '';
      secK = k;
    };


    sec(0);
    // 0 · the hall: the front door (going out), the mat (coming in), the Bismillāh frame, a clock (v2.15.7: the real
    // time, set by the game: houseClock); the explorer's
    // newest sticks in a stand and bags on hooks; a shoe bench; a plant
    const DX = 250,
      DT0 = FL - 462;
    g += `${R(DX - 130, DT0 - 24, 260, FL - DT0 + 24, '#fffaf0', 6, ' stroke-width="2.6"')}${Ln(`M${DX - 120} ${FL} V${DT0 - 14} H${DX + 120} V${FL}`, '#e6d8bf', 2.4)}${Ln(`M${DX + 122} ${DT0 - 12} V${FL}`, '#f6efe2', 2)}
      ${hx('door', `${wood(DX - 106, DT0, 212, FL - DT0, '#9a5f32', 4)}${Pa(`M${DX - 84} ${DT0 + 92} Q${DX} ${DT0 + 8} ${DX + 84} ${DT0 + 92}Z`, night ? 'url(#hnsky)' : 'url(#hdsky)', ' stroke-width="2.6"')}${Ln(`M${DX} ${DT0 + 92} V${DT0 + 50} M${DX} ${DT0 + 92} L${DX - 50} ${DT0 + 62} M${DX} ${DT0 + 92} L${DX + 50} ${DT0 + 62}`, '#9a5f32', 3)}${Fi(`M${DX - 60} ${DT0 + 84} Q${DX - 40} ${DT0 + 50} ${DX - 16} ${DT0 + 42} L${DX - 30} ${DT0 + 84}Z`, '#fff', night ? 0.08 : 0.3)}
        ${inset(DX - 84, DT0 + 108, 76, 140, '#9a5f32')}${inset(DX + 8, DT0 + 108, 76, 140, '#9a5f32')}${inset(DX - 84, DT0 + 282, 76, 140, '#9a5f32')}${inset(DX + 8, DT0 + 282, 76, 140, '#9a5f32')}
        ${R(DX - 36, DT0 + 258, 72, 14, '#e0b84a', 3, ' stroke-width="2"')}${Ln(`M${DX - 30} ${DT0 + 265} H${DX + 30}`, '#a8822a', 2)}${R(DX - 100, FL - 30, 200, 26, '#e0b84a', 2, ' stroke-width="2.2"')}${Ln(`M${DX - 96} ${FL - 25} H${DX + 96}`, '#fff3c4', 2)}
        ${R(DX + 86, DT0 + 222, 14, 50, '#e0b84a', 5, ' stroke-width="2"')}${knob(DX + 93, DT0 + 236)}<circle cx="${DX + 93}" cy="${DT0 + 258}" r="2.4" fill="${INK}"/>`, 'glow')}
      ${Pa(`M${DX - 136} ${FL} H${DX + 136} L${DX + 146} ${FL + 12} H${DX - 146}Z`, '#c9b79a')}${hx('mat', `${Pa(`M${DX - 100} ${FL + 22} H${DX + 100} L${DX + 112} ${FL + 44} H${DX - 112}Z`, '#3fae6a')}${Ln(`M${DX - 92} ${FL + 33} H${DX + 92}`, '#2f8a4c', 2, ' stroke-dasharray="6 4"')}${[...Array(16).keys()].map((k) => Ln(`M${DX - 104 + k * 14} ${FL + 44} v5`, '#2f8a4c', 1.6)).join('')}`, 'squish')}
      ${duaMark('door', DX + 112, DT0 - 2)}${duaMark('mat', DX, FL + 33)}${lswitch(DX + 168, FB - 250)}
      ${frame('frame', 560, 250, 220, 124, Tx(670, 326, 'بِسْمِ اللَّهِ', 32, ' font-family="Amiri Quran, serif" fill="#2a7a4e"'))}
      ${hx('clock', `${Ci(470, 300, 40, '#a8703f')}${Ln('M438 276 Q470 252 502 276', '#c98d4e', 3)}${Ci(470, 300, 31, '#fffaf0', ' stroke-width="2"')}${[...Array(12).keys()].map((k) => `<circle cx="${n(470 + 25 * Math.sin((k * Math.PI) / 6))}" cy="${n(300 - 25 * Math.cos((k * Math.PI) / 6))}" r="${k % 3 ? 1.4 : 2.6}" fill="${INK}"/>`).join('')}<g class="hhand"><rect x="440" y="270" width="60" height="60" fill="none" stroke="none"/><g class="hclk-h">${Ln('M470 302V284', INK, 4)}</g><g class="hclk-m">${Ln('M470 303V275', INK, 3)}</g><g class="hclk-s">${Ln('M470 306V274', '#ef4b4b', 1.4)}</g></g><circle cx="470" cy="300" r="3.4" fill="#e0b84a"/><path d="M450 284 Q458 276 468 274" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>`, 'clock', ' data-cx="470" data-cy="300"')}
      ${pendant(470, 210)}`;
    // the stick stand (the newest sticks, standing in it) and the hooks (the newest bags; a coat on a spare one)
    const sticks = (o.sticks || []).slice(0, 4),
      bags = (o.bags || []).slice(0, 4),
      SC = 476;
    // (v2.16.8) the stand as a little barrel: its inside first (dark), the sticks standing in it, then its front over their
    // ends, bulging a little, its gold bands and grain curving round it, its rim's front lip over the sticks
    const bw = (y) => 36 + 5 * Math.sin(((FB - 4 - y) / 88) * Math.PI), // (its half-width at y: widest in the middle)
      band = (y, h) => { const w = bw(y), d = `M${n(SC - w)} ${y} A${n(w)} 7 0 0 0 ${n(SC + w)} ${y}`; return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${h + 4}"/><path d="${d}" fill="none" stroke="#e0b84a" stroke-width="${h}"/><path d="M${n(SC - w + 4)} ${y - 2} A${n(w - 4)} 6 0 0 0 ${n(SC + w - 4)} ${y - 2}" fill="none" stroke="#fff3c4" stroke-width="1.4"/>`; },
      barrelBack = `${shadow(SC, FB + 2, 46, 6)}<ellipse cx="${SC}" cy="${FB - 92}" rx="36" ry="7" fill="#3a2418" stroke="${INK}" stroke-width="2.4"/>`,
      barrelFront = `<path d="M${SC - 36} ${FB - 92} Q${SC - 46} ${FB - 48} ${SC - 35} ${FB - 6} A35 6 0 0 0 ${SC + 35} ${FB - 6} Q${SC + 46} ${FB - 48} ${SC + 36} ${FB - 92} A36 7 0 0 1 ${SC - 36} ${FB - 92}Z" fill="#8a5a35" stroke="${INK}" stroke-width="3"/>` +
        [-22, -8, 8, 22].map((dx) => `<path d="M${SC + dx} ${FB - 86} Q${SC + dx * 1.18} ${FB - 48} ${SC + dx} ${FB - 4}" fill="none" stroke="#6e4528" stroke-width="2"/>`).join('') +
        `<path d="M${SC - 28} ${FB - 84} Q${SC - 36} ${FB - 50} ${SC - 28} ${FB - 14}" fill="none" stroke="#fff" stroke-width="3" opacity=".22"/>` + band(FB - 76, 8) + band(FB - 22, 8) +
        `<path d="M${SC - 36} ${FB - 92} A36 7 0 0 0 ${SC + 36} ${FB - 92}" fill="none" stroke="#a8703f" stroke-width="5"/><path d="M${SC - 36} ${FB - 92} A36 7 0 0 0 ${SC + 36} ${FB - 92}" fill="none" stroke="${INK}" stroke-width="2"/>`;
    g += `${barrelBack}${sticks.map((id, j) => { const a = ART[id] || ART[rootOf(id)]; return a && a.ex ? hx('stick', `<g transform="rotate(${n((j - (sticks.length - 1) / 2) * 9)} ${SC} ${FB - 40})"><g transform="translate(${n(SC - 47 * 1.15 + (j - (sticks.length - 1) / 2) * 12)} ${n(FB - 16 - 290 * 1.15)}) scale(1.15)">${a.ex()}</g></g>`, 'hop', ` data-id="${id}"`) : ''; }).join('')}
      ${barrelFront}
      ${wood(540, 420, 252, 18, '#a8703f', 4)}${[576, 636, 696, 756].map((hk, j) => `${Ln(`M${hk} 438 v12 q0 10 10 10`, '#e0a21f', 4.4)}${Ci(hk, 432, 4, '#e0b84a', ' stroke-width="1.6"')}${bags[j] ? hx('bag', nest(item(bags[j]), hk - 48, 446, 96, 120), 'swing', ` data-id="${bags[j]}"`) : j === bags.length ? hx('coat', nest(item('traveller-jacket'), hk - 58, 448, 116, 150), 'swing') : ''}`).join('')}
      ${shadow(666, FB + 2, 128)}${wood(540, FB - 108, 252, 22, '#c98d4e', 5)}${wood(552, FB - 44, 228, 14, '#a8703f', 3)}${leg(546, FB - 86, 86)}${leg(774, FB - 86, 86)}${[0, 1, 2].map((k) => Ln(`M${620 + k * 50} ${FB - 86} V${FB - 44}`, '#a8703f', 5)).join('')}
      ${shoe('rain-boots', 560, FB - 108, 66)}${shoe('comfy-sneakers', 640, FB - 108, 64)}${shoe('frog-boots', 566, FB - 44, 60)}${shoe('sandals', 650, FB - 44, 58)}${shoe('canvas-sneakers', 714, FB - 44, 58)}
      ${plant(76, FB - 32, 1.1)}`;
    sec(1);
    // 1 · the wardrobe (wearing clothes, then My Explorer): a crown, a cornice, a plinth, its doors wide open; full of
    // the newest things; a standing mirror (its duʿā)
    const X1 = ZW,
      WX = X1 + 170,
      WW = 330,
      WT = FB - 470,
      MM = X1 + 664;
    const tops = ['heart-sweater', 'pinafore-dress', 'varsity-jacket', 'rocket-tee', 'puffer-jacket', 'sports-jersey'], hats = ['beret', 'pilot-cap', 'floppy-hat', 'dino-beanie'];
    g += `${lswitch(X1 + 70, FB - 250)}${rugR('rug', X1 + 150, FL + 16, 380, 34, '#5a8fd8', '#fff')}
      ${hx('wardrobe', `${shadow(WX + WW / 2, FB + 2, 200, 9)}${Pa(`M${WX - 6} ${WT + 12} Q${WX + WW / 2} ${WT - 40} ${WX + WW + 6} ${WT + 12} V${WT + 22} H${WX - 6}Z`, '#a8703f')}${Ln(`M${WX + 30} ${WT + 8} Q${WX + WW / 2} ${WT - 26} ${WX + WW - 30} ${WT + 8}`, '#c98d4e', 2.4)}${Ci(WX + WW / 2, WT - 12, 9, '#e0b84a', ' stroke-width="2"')}${R(WX - 12, WT + 18, WW + 24, 16, '#8a5a35', 3, ' stroke-width="2.6"')}${Ln(`M${WX - 8} ${WT + 22} H${WX + WW + 8}`, '#a8703f', 2)}
        ${wood(WX, WT + 32, WW, FB - WT - 54, '#c98d4e', 4)}${R(WX - 10, FB - 26, WW + 20, 22, '#a8703f', 4)}${[WX - 2, WX + WW - 22].map((fx) => R(fx, FB - 6, 24, 8, '#8a5a35', 2, ' stroke-width="2"')).join('')}
        <rect x="${WX + 14}" y="${WT + 44}" width="${WW - 28}" height="278" rx="5" fill="url(#hinside)" stroke="${INK}" stroke-width="3"/>${wood(WX + 14, WT + 104, WW - 28, 10, '#c98d4e', 2)}${Ln(`M${WX + 20} ${WT + 132}H${WX + WW - 20}`, '#9aa6b8', 7)}${Ln(`M${WX + 20} ${WT + 130.5}H${WX + WW - 20}`, '#f4f7fb', 2)}
        <rect x="${WX + 14}" y="${WT + 330}" width="${WW - 28}" height="${FB - WT - 360}" rx="5" fill="url(#hinside)" stroke="${INK}" stroke-width="3"/>${wood(WX + 14, WT + 392, WW - 28, 8, '#c98d4e', 2)}`, 'glow')}
      ${hats.map((id, j) => hx('hat', nest(item(id), WX + 22 + j * 72, WT + 32, 72, 72))).join('')}
      ${tops.map((id, j) => hx('top', Ln(`M${WX + 50 + j * 46} ${WT + 138} q0 -9 6 -9 q6 0 6 6`, '#8a8fa8', 2.4) + nest(item(id), WX + j * 46, WT + 134, 112, 140), 'swing')).join('')}
      ${['rainbow-pants', 'heart-pants', 'camo-pants', 'floral-pants', 'cord-pants'].map((id, j) => hx('pants', nest(item(id), WX + 24 + j * 54, WT + 214, 66, 112), 'swing')).join('')}
      ${['sparkle-sneakers', 'ballet-flats', 'lightup-sneakers', 'frog-boots'].map((id, j) => shoe(id, WX + 22 + j * 72, WT + 392, 62)).join('')}${['sandals', 'skate-shoes', 'snow-boots', 'canvas-sneakers'].map((id, j) => shoe(id, WX + 22 + j * 72, FB - 30, 60)).join('')}
      ${hx('wdoor', `<g class="wd-open">${[0, 1].map((s) => { const e = s ? WX + WW : WX, d = s ? 1 : -1; return `${Pa(`M${e} ${WT + 34} L${e + d * 44} ${WT + 52} V${FB - 46} L${e} ${FB - 28}Z`, '#e0a96a')}<path d="M${e} ${WT + 34} L${e + d * 44} ${WT + 52} V${FB - 46} L${e} ${FB - 28}Z" fill="url(#hsheenx)"/>${Ln(`M${e + d * 10} ${WT + 74} L${e + d * 34} ${WT + 84} V${WT + 250} L${e + d * 10} ${WT + 246}Z M${e + d * 10} ${WT + 272} L${e + d * 34} ${WT + 276} V${FB - 70} L${e + d * 10} ${FB - 60}Z`, dk('#e0a96a', 0.25), 2)}${knob(e + d * 8, WT + 262)}`; }).join('')}</g>${[0, 1].map((s) => { const x = s ? WX + WW / 2 : WX + 2, w2 = WW / 2 - 2; return `<g class="wd-shut wd-${s ? 'r' : 'l'}">${panel(x, WT + 34, w2, FB - WT - 62, '#e0a96a', 14, 4)}${inset(x + 26, WT + 64, w2 - 52, 160, '#e0a96a')}${inset(x + 26, WT + 250, w2 - 52, FB - WT - 330, '#e0a96a')}${knob(s ? x + 12 : x + w2 - 12, WT + 240)}</g>`; }).join('')}`, 'doors')}
      ${duaMark('wardrobe', WX + WW / 2, WT - 14)}
      ${hx('mirror', `${shadow(MM, FB + 2, 80, 6)}${Ln(`M${MM - 58} ${FB} L${MM - 34} ${FB - 160} M${MM + 58} ${FB} L${MM + 34} ${FB - 160}`, INK, 13)}${Ln(`M${MM - 58} ${FB} L${MM - 34} ${FB - 160} M${MM + 58} ${FB} L${MM + 34} ${FB - 160}`, '#a8703f', 8)}${Ln(`M${MM - 46} ${FB - 64} H${MM + 46}`, '#8a5a35', 6)}
        ${El(MM, FB - 222, 88, 164, '#e0b84a')}${El(MM, FB - 222, 80, 156, '#c9a24a', ' stroke-width="1.6"')}${El(MM, FB - 222, 73, 150, 'url(#hmirror)', ' stroke-width="2"')}${Fi(`M${MM - 50} ${FB - 300} Q${MM - 44} ${FB - 340} ${MM - 14} ${FB - 358} L${MM - 6} ${FB - 342} Q${MM - 32} ${FB - 326} ${MM - 34} ${FB - 292}Z`, '#fff', 0.6)}${Fi(`M${MM + 30} ${FB - 116} q24 -22 30 -56 l8 4 q-6 34 -30 56z`, '#fff', 0.35)}
        ${Ci(MM - 88, FB - 222, 7, '#e0b84a', ' stroke-width="2"')}${Ci(MM + 88, FB - 222, 7, '#e0b84a', ' stroke-width="2"')}${Pa(`M${MM - 10} ${FB - 380} Q${MM} ${FB - 398} ${MM + 10} ${FB - 380}Z`, '#e0b84a', ' stroke-width="2"')}`, 'glow')}${duaMark('mirror', MM, FB - 410)}
      ${pendant(MM, 230)}`;
    sec(2);
    // 2 · the study: the desk under the window (drawers, books, the journal, pencils, a reading lamp), its chair; a
    // majlis with the muṣḥaf open on its rehal; (v2.17.18) the world map where the "Iqraʾ" frame was
    const X2 = ZW * 2,
      DK = FB - 172;
    const cushion = (x, y, wd, ht, c) => `${Pa(`M${x + 12} ${y} H${x + wd - 12} Q${x + wd} ${y} ${x + wd} ${y + 12} V${y + ht - 10} Q${x + wd} ${y + ht} ${x + wd - 12} ${y + ht} H${x + 12} Q${x} ${y + ht} ${x} ${y + ht - 10} V${y + 12} Q${x} ${y} ${x + 12} ${y}Z`, c)}<path d="M${x + 12} ${y} H${x + wd - 12} Q${x + wd} ${y} ${x + wd} ${y + 12} V${y + ht - 10} Q${x + wd} ${y + ht} ${x + wd - 12} ${y + ht} H${x + 12} Q${x} ${y + ht} ${x} ${y + ht - 10} V${y + 12} Q${x} ${y} ${x + 12} ${y}Z" fill="url(#hsheen)"/>${Ln(`M${x + 8} ${y + 7} H${x + wd - 8}`, '#e0b84a', 2.4)}${Ln(`M${x + 8} ${y + ht - 7} H${x + wd - 8}`, '#e0b84a', 2.4)}${[0.2, 0.4, 0.6, 0.8].map((f) => `<circle cx="${n(x + wd * f)}" cy="${y + ht / 2}" r="3.6" fill="#e0b84a" stroke="${dk(c, 0.3)}" stroke-width="1"/>${Ln(`M${n(x + wd * f - 10)} ${y + ht / 2 - 8} L${n(x + wd * f)} ${y + ht / 2} L${n(x + wd * f + 10)} ${y + ht / 2 - 8}`, dk(c, 0.18), 1.4)}`).join('')}`;
    const tassel = (x, y) => `${Ln(`M${x} ${y} v10`, '#e0b84a', 2)}<path d="M${x - 5} ${y + 10} h10 l-1 12 h-8z" fill="#e0b84a" stroke="${INK}" stroke-width="1.4"/>`;
    const MX = X2 + 610,
      RB = FB + 30,
      MY = RB - 64;
    const mushaf = `${shadow(MX, RB, 50, 5)}${Ln(`M${MX - 30} ${RB} L${MX + 30} ${MY - 8} M${MX + 30} ${RB} L${MX - 30} ${MY - 8}`, INK, 11)}${Ln(`M${MX - 30} ${RB} L${MX + 30} ${MY - 8} M${MX + 30} ${RB} L${MX - 30} ${MY - 8}`, '#c98d4e', 7)}${Ci(MX, MY + 26, 5, '#e0b84a', ' stroke-width="2"')}
      ${Pa(`M${MX - 52} ${MY - 2} L${MX - 2} ${MY + 10} L${MX - 2} ${MY - 34} L${MX - 46} ${MY - 46}Z`, '#1f6b46')}${Pa(`M${MX + 52} ${MY - 2} L${MX + 2} ${MY + 10} L${MX + 2} ${MY - 34} L${MX + 46} ${MY - 46}Z`, '#1f6b46')}
      ${Pa(`M${MX - 46} ${MY - 6} L${MX} ${MY + 4} L${MX} ${MY - 36} L${MX - 41} ${MY - 44}Z`, '#fffaf0', ' stroke-width="2"')}${Pa(`M${MX + 46} ${MY - 6} L${MX} ${MY + 4} L${MX} ${MY - 36} L${MX + 41} ${MY - 44}Z`, '#fffaf0', ' stroke-width="2"')}
      ${[0, 1, 2, 3, 4].map((k) => Ln(`M${MX - 40 + k * 1.2} ${MY - 36 + k * 7} L${MX - 6} ${MY - 30 + k * 7} M${MX + 6} ${MY - 30 + k * 7} L${MX + 40 - k * 1.2} ${MY - 36 + k * 7}`, '#9b8fb8', 1.6)).join('')}${R(MX - 44, MY - 47, 6, 6, '#e0b84a', 1, ' stroke-width="1.4"')}${R(MX + 38, MY - 47, 6, 6, '#e0b84a', 1, ' stroke-width="1.4"')}${Ln(`M${MX} ${MY - 36} V${MY + 4}`, '#e0b84a', 2.4)}${Ln(`M${MX + 6} ${MY - 36} q4 18 0 40`, '#ef4b4b', 2)}`;
    // (v2.16.7) a star projector on the bedside table: a little astronaut on a moon rock, a lens glowing in its visor
    // (tap: nebula, stars, both, off: houseProj; the light it throws, .hproj, is drawn over the room's darkness)
    const astro = (x, y) => hx('proj', `<ellipse cx="${x}" cy="${y - 2}" rx="24" ry="5" fill="#3a2463" opacity=".2"/>
      <path d="M${x - 22} ${y} Q${x - 24} ${y - 12} ${x - 10} ${y - 13} H${x + 12} Q${x + 24} ${y - 12} ${x + 22} ${y}Z" fill="#b9b6c6" stroke="${INK}" stroke-width="2.2"/>${[[-11, -6, 3], [4, -8, 2.4], [13, -4, 2]].map(([dx, dy, r]) => `<ellipse cx="${x + dx}" cy="${y + dy}" rx="${r}" ry="${r * 0.6}" fill="#8f8ca0"/>`).join('')}
      <rect x="${x - 17}" y="${y - 52}" width="10" height="20" rx="3" fill="#e9e8f0" stroke="${INK}" stroke-width="2"/>
      <path d="M${x - 8} ${y - 13} V${y - 24} M${x + 6} ${y - 13} V${y - 24}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M${x - 8} ${y - 13} V${y - 24} M${x + 6} ${y - 13} V${y - 24}" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
      <rect x="${x - 12}" y="${y - 46}" width="24" height="25" rx="8" fill="#ffffff" stroke="${INK}" stroke-width="2.2"/><rect x="${x - 4}" y="${y - 40}" width="9" height="7" rx="1.5" fill="#d9d6e4" stroke="${INK}" stroke-width="1"/><path d="M${x - 10} ${y - 27} h6 M${x + 4} ${y - 27} h6" stroke="#e0b84a" stroke-width="3"/>
      <path d="M${x + 10} ${y - 40} q10 -6 8 -16" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M${x + 10} ${y - 40} q10 -6 8 -16" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M${x - 14} ${y - 50} q-8 6 -6 18" fill="none" stroke="#cfcbd9" stroke-width="2" stroke-dasharray="2 2"/>
      <circle cx="${x}" cy="${y - 64}" r="18" fill="#ffffff" stroke="${INK}" stroke-width="2.4"/><rect x="${x - 23}" y="${y - 70}" width="7" height="12" rx="2" fill="#e9e8f0" stroke="${INK}" stroke-width="1.6"/><rect x="${x + 16}" y="${y - 70}" width="7" height="12" rx="2" fill="#e9e8f0" stroke="${INK}" stroke-width="1.6"/>
      <ellipse cx="${x + 2}" cy="${y - 64}" rx="13" ry="11" fill="#1d1a33" stroke="${INK}" stroke-width="1.6"/><path d="M${x - 6} ${y - 70} q3 -3 7 -3" stroke="#fff" stroke-width="1.6" opacity=".6" fill="none"/>
      <circle class="hpj-lens" cx="${x + 5}" cy="${y - 62}" r="4.4" fill="#5a5f8a" stroke="#9aa6d8" stroke-width="1.2"/>`, 'proj');
    // (v2.16.7) a drawer: its inside in its own slot, behind its front (dark, what's kept there peeking up); pulled out,
    // the front comes forward and down a little and the inside shows in the gap above it (it was a box drawn above the
    // drawer, over whatever was there)
    let drawerN = 0;
    const drawer = (x, y, wd, ht, c, inside) => {
      const id = 'hdc' + drawerN++;
      return hx('drawer', `<g class="hdin"><clipPath id="${id}"><rect x="${x}" y="${y}" width="${wd}" height="${ht}" rx="3"/></clipPath><g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${wd}" height="${ht}" fill="#3a2418"/><rect x="${x}" y="${y}" width="${wd}" height="5" fill="#2a180f"/><g transform="translate(0 18)">${inside || ''}</g></g><rect x="${x}" y="${y}" width="${wd}" height="${ht}" rx="3" fill="none" stroke="${INK}" stroke-width="2.6"/></g><g class="hdfr">${R(x, y, wd, ht, c, 3, ' stroke-width="2.6"')}${inset(x + 7, y + 6, wd - 14, ht - 12, c)}${pull(x + wd / 2, y + ht / 2, Math.min(36, wd * 0.36))}${sheen(x, y, wd, ht, 3)}</g>`, 'slide');
    };
    g += `${lswitch(X2 + 40, FB - 250)}${windowC(X2 + 112, 290, 200, 200, '#7fc8a0')}${o.wmap ? hx('worldmap', `${RF(X2 + 450, 290, 330, 222, '#3a2463', 0.12)}${Ln(`M${X2 + 520} 288 L${X2 + 608} 252 L${X2 + 696} 288`, '#8a7a5a', 1.6)}<circle cx="${X2 + 608}" cy="252" r="4" fill="#c9a24a" stroke="${INK}" stroke-width="1.6"/>${o.wmap.replace('<svg ', `<svg x="${X2 + 442}" y="282" width="330" height="220" `)}`, 'glow') : ''}
      ${shadow(X2 + 226, FB + 2, 180)}${RF(X2 + 180, DK + 22, 190, 70, '#a8703f')}${Ln(`M${X2 + 180} ${DK + 92} H${X2 + 370}`, INK, 2.4)}${R(X2 + 372, DK + 22, 20, FB - DK - 22, '#c98d4e', 3)}${RF(X2 + 386, DK + 26, 4, FB - DK - 30, dk('#c98d4e', 0.2))}
      ${R(X2 + 64, DK + 22, 116, FB - DK - 22, '#c98d4e', 3)}${[0, 1, 2].map((k) => drawer(X2 + 70, DK + 28 + k * 46, 104, 42, '#e0a96a', Tx(X2 + 100 + k * 20, DK + 22 + k * 46, ['✏️', '📏', '🖍️'][k], 18))).join('')}${R(X2 + 64, FB - 12, 116, 12, '#a8703f', 2, ' stroke-width="2"')}
      ${hx('desk', `${wood(X2 + 56, DK, 340, 22, '#c98d4e', 5)}${Ln(`M${X2 + 60} ${DK + 15} H${X2 + 392}`, dk('#c98d4e', 0.15), 2)}`, 'nudge')}
      ${hx('books', books(X2 + 66, DK, [[14, 60, '#ef4b4b'], [12, 52, '#3d7be0'], [16, 66, '#3fae6a'], [11, 48, '#ffb347']]), 'nudge')}
      ${hx('journal', BOOK(X2 + 152, DK - 74, 2), 'hop')}<g transform="translate(-86 0)">${hx('pencils', `${Ln(`M${X2 + 226} ${DK - 44} l-6 -26 M${X2 + 234} ${DK - 44} l2 -30 M${X2 + 242} ${DK - 44} l8 -24`, '#ffd23f', 4)}${Ln(`M${X2 + 220} ${DK - 70} l-1 -5 M${X2 + 236} ${DK - 74} l0 -5 M${X2 + 250} ${DK - 68} l1 -5`, '#3a2463', 3)}${R(X2 + 220, DK - 46, 30, 46, '#7fc8ff', 5, ' stroke-width="2.4"')}${RF(X2 + 224, DK - 40, 6, 34, '#fff', 0.45)}`, 'hop')}</g><g transform="translate(16 0)">${hx('scrap', `<g transform="rotate(-5 ${X2 + 256} ${DK})">${RF(X2 + 232, DK - 80, 58, 80, '#3a2463', 6, 0.15)}${R(X2 + 232, DK - 78, 56, 76, '#fffaf0', 4, ' stroke-width="2.4"')}${R(X2 + 226, DK - 80, 58, 78, '#d9925a', 5, ' stroke-width="2.6"')}${RF(X2 + 229, DK - 77, 52, 5, '#fff', 0.3)}
        ${[0, 1, 2, 3, 4].map((k) => Ci(X2 + 227, DK - 70 + k * 15, 3.4, '#d6dbe6', ' stroke-width="2"')).join('')}${R(X2 + 238, DK - 70, 38, 16, '#fffaf0', 3, ' stroke-width="2"')}${Ln(`M${X2 + 244} ${DK - 64} h26 M${X2 + 244} ${DK - 59} h18`, '#c9b79a', 2)}
        <rect x="${X2 + 232}" y="${DK - 74}" width="16" height="6" fill="#ffd23f" opacity=".85" transform="rotate(-24 ${X2 + 240} ${DK - 71})"/>${Pa(`M${X2 + 247} ${DK - 44} l3.5 7 l7.6 1 l-5.6 5.2 l1.4 7.6 l-6.9 -3.7 l-6.9 3.7 l1.4 -7.6 l-5.6 -5.2 l7.6 -1z`, '#ffd23f', ' stroke-width="2"')}
        ${Pa(`M${X2 + 268} ${DK - 16} c-10 -7 -9 -15 0 -11 c9 -4 10 4 0 11z`, '#ff5d6c', ' stroke-width="2"')}${Ci(X2 + 272, DK - 40, 6, '#7fd8ff', ' stroke-width="2"')}</g>`, 'hop')}</g>
      <g transform="translate(44 0)">${hx('desklamp', `${El(X2 + 312, DK - 6, 26, 7, '#3d7be0', ' stroke-width="2.4"')}${Ln(`M${X2 + 312} ${DK - 10} L${X2 + 326} ${DK - 78} L${X2 + 284} ${DK - 112}`, INK, 6)}${Ln(`M${X2 + 312} ${DK - 10} L${X2 + 326} ${DK - 78} L${X2 + 284} ${DK - 112}`, '#5f8fe8', 3)}${Ci(X2 + 326, DK - 78, 5, '#e0b84a', ' stroke-width="2"')}${Pa(`M${X2 + 296} ${DK - 126} L${X2 + 252} ${DK - 108} L${X2 + 270} ${DK - 80} L${X2 + 300} ${DK - 104}Z`, '#3d7be0')}<ellipse class="hbulb" cx="${X2 + 262}" cy="${DK - 94}" rx="8" ry="5" fill="#fffbe0" transform="rotate(-30 ${X2 + 262} ${DK - 94})"/>`, 'glow', ' data-z="2"')}</g>
      <g transform="translate(46 0)">${hx('chair', `${shadow(X2 + 232, FB + 2, 52, 6)}${R(X2 + 262, FB - 236, 14, 236, '#a8703f', 5)}${R(X2 + 254, FB - 240, 30, 14, '#8a5a35', 5, ' stroke-width="2.4"')}${[0, 1, 2].map((k) => Ln(`M${X2 + 266} ${FB - 222 + k * 36} q-10 4 -14 8`, '#8a5a35', 3)).join('')}${wood(X2 + 190, FB - 112, 90, 16, '#e0a96a', 4)}${Pa(`M${X2 + 194} ${FB - 112} Q${X2 + 234} ${FB - 128} ${X2 + 274} ${FB - 112}Z`, '#3fa86a', ' stroke-width="2.2"')}${leg(X2 + 196, FB - 96, 96, '#a8703f', 11)}`, 'nudge')}</g>
      ${rugR('rug', X2 + 420, FL + 14, 376, 38, '#b3473f', '#ffd23f')}
      ${hx('cushion', `${cushion(X2 + 432, FB - 194, 176, 120, '#2a7a4e')}${tassel(X2 + 438, FB - 80)}`, 'squish')}${hx('cushion', `${cushion(X2 + 612, FB - 194, 176, 120, '#2a7a4e')}${tassel(X2 + 782, FB - 80)}`, 'squish')}${hx('cushion', cushion(X2 + 426, FB - 78, 368, 72, '#3fa86a'), 'squish')}${[X2 + 432, X2 + 788].map((bx) => El(bx, FB - 40, 16, 34, '#2a7a4e', ' stroke-width="2.4"') + El(bx, FB - 40, 6, 14, '#e0b84a', ' stroke-width="1.6"')).join('')}
      ${hx('mushaf', mushaf, 'glow')}${pendant(X2 + 606, 220)}`;
    LIGHTS.push([X2 + 306, DK - 90, 40]); // (v2.16.3: the lamp moved along the wider desk)
    sec(3);
    // 3 · the bedroom: the bed, side on (sleeping or waking up): a carved headboard, a mattress, a pillow, a patchwork
    // quilt, a teddy; a bedside table (drawers, a lamp); the window; My Tree's picture; a string of little lights
    const X3 = ZW * 3;
    // (v2.15.10) a children's learning clock on the wall: a wooden rim, the minutes 0–59 round the edge (each five in
    // its hour's colour), the hours in rainbow circles, the quarters coloured round the middle; a red hour hand, a blue
    // minute hand, a green second hand (the real time, houseClock)
    const lclock = (cx, cy, r) => {
      const HC = ['#e8433f', '#e8533f', '#f0884a', '#f2a74a', '#3fa34a', '#2f8f5a', '#3a7a6a', '#3a4a7a', '#3d5aa0', '#4a3f8a', '#6a3a7a', '#8a3050'],
        at = (a, d) => [n(cx + d * Math.sin(a)), n(cy - d * Math.cos(a))],
        arc = (a0, a1, d) => { const p0 = at(a0, d), p1 = at(a1, d); return `M${p0[0]} ${p0[1]} A${d} ${d} 0 0 1 ${p1[0]} ${p1[1]}`; };
      let o = `${shadow(cx + 4, cy + r + 4, r * 0.7, 4)}<circle cx="${cx + 3}" cy="${cy + 4}" r="${r}" fill="#3a2463" opacity=".12"/>${Ci(cx, cy, r, '#d9b48a')}${Ci(cx, cy, r * 0.9, '#3a3a48', ' stroke-width="2"')}${Ci(cx, cy, r * 0.86, '#fffefa', ' stroke-width="1.6"')}<path d="${arc(-0.9, 0.6, r * 0.95)}" stroke="#f0d6b0" stroke-width="2" fill="none" opacity=".8"/>`;
      for (let m = 0; m < 60; m++) {
        const a = (m / 60) * Math.PI * 2,
          [x, y] = at(a, r * 0.78);
        o += m % 5 ? `<circle cx="${x}" cy="${y}" r="${n(r * 0.022)}" fill="#6b6385"/>` : `<rect x="${n(x - r * 0.05)}" y="${n(y - r * 0.05)}" width="${n(r * 0.1)}" height="${n(r * 0.1)}" rx="1" fill="${HC[m / 5]}" transform="rotate(${m * 6} ${x} ${y})"/>`;
      }
      HC.forEach((c, h) => {
        const [x, y] = at((h / 12) * Math.PI * 2, r * 0.6);
        o += `<circle cx="${x}" cy="${y}" r="${n(r * 0.135)}" fill="${c}"/><text x="${x}" y="${n(y + r * 0.075)}" font-size="${n(r * (h ? 0.2 : 0.17))}" font-weight="800" fill="#fff" text-anchor="middle">${h || 12}</text>`;
      });
      ['#f0884a', '#3fa34a', '#3a4a7a', '#6a3a7a'].forEach((c, q) => (o += `<path d="${arc((q * Math.PI) / 2 + 0.05, ((q + 1) * Math.PI) / 2 - 0.05, r * 0.3)}" stroke="${c}" stroke-width="${n(r * 0.08)}" fill="none"/>`));
      o += `<g class="hhand"><rect x="${cx - r * 0.7}" y="${cy - r * 0.7}" width="${r * 1.4}" height="${r * 1.4}" fill="none" stroke="none"/><g class="hclk-h"><rect x="${n(cx - r * 0.045)}" y="${n(cy - r * 0.42)}" width="${n(r * 0.09)}" height="${n(r * 0.48)}" rx="${n(r * 0.04)}" fill="#e8433f" stroke="${INK}" stroke-width="1.2"/></g><g class="hclk-m"><rect x="${n(cx - r * 0.035)}" y="${n(cy - r * 0.7)}" width="${n(r * 0.07)}" height="${n(r * 0.78)}" rx="${n(r * 0.03)}" fill="#3d6ad0" stroke="${INK}" stroke-width="1.2"/></g><g class="hclk-s">${Ln(`M${cx} ${n(cy + r * 0.14)} V${n(cy - r * 0.74)}`, '#3fbf4a', 1.4)}</g></g>${Ci(cx, cy, n(r * 0.06), '#3fbf4a', ' stroke-width="1.4"')}`;
      return hx('clock', o, 'clock', ` data-cx="${cx}" data-cy="${cy}"`);
    };
    const pillow = (x, y, wd, ht, c, dots) => `${Pa(`M${x + 6} ${y + 4} Q${x + wd / 2} ${y - 6} ${x + wd - 6} ${y + 4} Q${x + wd + 6} ${y + ht / 2} ${x + wd - 6} ${y + ht - 2} Q${x + wd / 2} ${y + ht + 8} ${x + 6} ${y + ht - 2} Q${x - 6} ${y + ht / 2} ${x + 6} ${y + 4}Z`, c)}${Ln(`M${x + 14} ${y + 8} Q${x + wd / 2} ${y + 2} ${x + wd - 14} ${y + 8} Q${x + wd - 6} ${y + ht / 2} ${x + wd - 14} ${y + ht - 6} Q${x + wd / 2} ${y + ht} ${x + 14} ${y + ht - 6} Q${x + 6} ${y + ht / 2} ${x + 14} ${y + 8}`, dk(c, 0.15), 1.6, ' stroke-dasharray="4 3"')}${dots ? [0, 1, 2].map((k) => `<circle cx="${x + wd * (0.3 + k * 0.2)}" cy="${y + ht / 2 + (k % 2 ? 4 : -2)}" r="3" fill="${dots}"/>`).join('') : ''}${Fi(`M${x + 12} ${y + 10} q10 -4 22 -2 q-12 4 -16 10z`, '#fff', 0.7)}`;
    const bulbs = [...Array(15).keys()].map((k) => [X3 + 40 + k * 52, CE + 44 + Math.sin((k / 14) * Math.PI) * 30]);
    const BX = X3 + 196,
      BL = 470,
      BT = FB - 128;
    // (v2.17.18) a tower fan: a tall white column on a round base, a dark front (the fan's slats, the heater's mesh), a
    // little display at the top; tapped (or its remote on the bedside table) it blows (breezes drifting out) and turns
    // slowly side to side, the display lit; tapped again it stops
    const FN = X3 + 750, // (by the bed's foot, the plant in front of it)
      fan = hx('fan', `${shadow(FN, FB + 2, 42, 6)}${El(FN, FB - 6, 36, 10, '#eef1f5')}${RF(FN - 34, FB - 8, 68, 4, '#ffffff', 2, 0.7)}
        <g class="hfan-air">${[FB - 270, FB - 236, FB - 202, FB - 168, FB - 134].map((y, k) => Ln(`M${FN - 16} ${y} q-36 -10 -72 0 t-72 0`, '#9fd8ff', 4.4, ` style="animation-delay:${k * 0.22}s"`)).join('')}</g>
        ${R(FN - 22, FB - 314, 44, 300, '#f4f6f9', 20)}${RF(FN + 8, FB - 300, 10, 272, '#dfe3ea', 4)}${RF(FN - 18, FB - 300, 5, 272, '#ffffff', 2, 0.9)}
        <g class="hfan-osc">${R(FN - 11, FB - 294, 22, 188, '#2b2b35', 6, ' stroke-width="2"')}${Ln([...Array(9).keys()].map((k) => `M${FN - 7} ${FB - 280 + k * 20} H${FN + 7}`).join(''), '#4a4a58', 2)}${RF(FN - 9, FB - 103, 18, 3, '#ef4b4b', 1.4)}
          ${R(FN - 11, FB - 96, 22, 74, '#3a3a46', 5, ' stroke-width="2"')}${[...Array(24).keys()].map((k) => `<circle cx="${FN - 6 + (k % 4) * 4}" cy="${FB - 88 + Math.floor(k / 4) * 11}" r="1.2" fill="#5a5a6a"/>`).join('')}</g>
        ${R(FN - 15, FB - 310, 30, 13, '#1f1f28', 4, ' stroke-width="2"')}<text class="hfan-num" x="${FN + 2}" y="${FB - 300}" font-size="10" font-weight="800" fill="#ff7a6a" text-anchor="middle">72</text><circle class="hfan-dot" cx="${FN - 9}" cy="${FB - 304}" r="1.6" fill="#3fd08a"/>`, 'fan'),
      remote = hx('fanremote', `${RF(X3 + 92, FB - 134, 18, 3, '#3a2463', 0.15)}<g transform="rotate(-10 ${X3 + 100} ${FB - 134})">${R(X3 + 94, FB - 166, 13, 32, '#e6e9ee', 5, ' stroke-width="2"')}${RF(X3 + 96, FB - 162, 9, 12, '#2b2b35', 2)}${[0, 1, 2].map((k) => `<circle cx="${X3 + 98 + (k % 2) * 4}" cy="${FB - 158 + k * 3}" r="1" fill="${['#4a8cff', '#ef4b4b', '#3fd08a'][k]}"/>`).join('')}</g>`, 'fan');
    g += `${lclock(X3 + 132, 350, 62)}${lswitch(X3 + 60, FB - 300)}${windowC(X3 + 270, 290, 190, 180, '#b48cff')}${o.tree ? hx('tree', `${RF(X3 + 548, 470, 166, 8, '#3a2463', 0.1)}${R(X3 + 540, 290, 174, 174, '#c98d4e', 4)}${Ln(`M${X3 + 544} ${460} V${294} H${X3 + 710}`, '#ecc58e', 2.6)}${R(X3 + 550, 300, 154, 154, '#fffaf0', 2, ' stroke-width="2"')}<svg x="${X3 + 556}" y="306" width="142" height="142" viewBox="-40 -92 480 702" preserveAspectRatio="xMidYMax slice"><rect x="-40" y="-92" width="480" height="702" fill="${night ? '#33407a' : '#cfeaff'}"/><rect x="-40" y="520" width="480" height="100" fill="#7bcf6a"/>${o.tree.tree}${o.tree.front || ''}</svg>${Ln(`M${X3 + 609} 290 L${X3 + 627} 268 L${X3 + 645} 290`, '#6b6385', 1.8)}<circle cx="${X3 + 627}" cy="268" r="3.4" fill="#c9a24a" stroke="${INK}" stroke-width="1.6"/>`, 'swing') : ''}
      ${Ln(`M${X3 + 14} ${CE + 26} Q${X3 + ZW / 2} ${CE + 84} ${X3 + ZW - 14} ${CE + 26}`, '#8a7a5a', 1.6)}${bulbs.map(([x, y], k) => hx('bulb', `${R(x - 3, y - 10, 6, 6, '#c9bfa8', 1, ' stroke-width="1.2"')}<circle cx="${x}" cy="${y}" r="6.5" fill="${['#ffd23f', '#ff8fbf', '#7fd8ff'][k % 3]}" stroke="${INK}" stroke-width="1.6"/><circle cx="${x - 2}" cy="${y - 2}" r="2" fill="#fff" opacity=".7"/>`, 'glow')).join('')}
      ${rugR('rug', X3 + 230, FL + 16, 380, 34, '#ff8fbf', '#fff')}
      ${shadow(BX + BL / 2, FB + 2, 260, 9)}${hx('bed', `${Pa(`M${BX - 26} ${FB} V${FB - 240} Q${BX - 26} ${FB - 268} ${BX - 4} ${FB - 268} Q${BX + 16} ${FB - 268} ${BX + 16} ${FB - 240} V${FB}Z`, '#a8703f')}${R(BX - 18, FB - 230, 26, 100, 'none', 3, ' stroke-width="1.8"')}${Ci(BX - 5, FB - 276, 11, '#e0b84a', ' stroke-width="2"')}<circle cx="${BX - 8}" cy="${FB - 279}" r="3" fill="#fff3c4"/>
        ${Pa(`M${BX + BL - 12} ${FB} V${FB - 180} Q${BX + BL + 4} ${FB - 200} ${BX + BL + 22} ${FB - 180} V${FB}Z`, '#a8703f')}${Ci(BX + BL + 5, FB - 202, 9, '#e0b84a', ' stroke-width="2"')}
        ${wood(BX + 10, FB - 94, BL - 22, 42, '#c98d4e', 6)}${inset(BX + 30, FB - 86, BL - 62, 26, '#c98d4e')}${tleg(BX + 24, FB - 52, 52)}${tleg(BX + BL - 30, FB - 52, 52)}
        ${R(BX + 10, BT, BL - 22, 46, '#fffaf0', 12)}${Ln(`M${BX + 20} ${BT + 23} H${BX + BL - 22}`, '#e6dccb', 2, ' stroke-dasharray="6 5"')}${sheen(BX + 10, BT, BL - 22, 46, 12)}`, 'glow')}
      ${hx('pillow', pillow(BX + 22, BT - 44, 120, 54, '#ffffff', '#ff8fbf'), 'squish')}
      ${hx('bed', `${Pa(`M${BX + 146} ${BT - 12} Q${BX + 300} ${BT - 28} ${BX + BL - 14} ${BT - 10} V${BT + 74} Q${BX + 300} ${BT + 86} ${BX + 136} ${BT + 74}Z`, '#7c5cf0')}${[...Array(14).keys()].map((k) => RF(BX + 152 + (k % 7) * 44, BT - 4 + Math.floor(k / 7) * 38, 40, 34, ['#9b82ff', '#ff8fbf', '#ffd23f', '#7fd8ff', '#9b82ff'][(k + Math.floor(k / 7)) % 5], 4, 0.85)).join('')}${[...Array(14).keys()].map((k) => R(BX + 152 + (k % 7) * 44, BT - 4 + Math.floor(k / 7) * 38, 40, 34, 'none', 4, ' stroke="#fff" stroke-width="1.6" stroke-dasharray="4 3"')).join('')}<path d="M${BX + 146} ${BT - 12} Q${BX + 300} ${BT - 28} ${BX + BL - 14} ${BT - 10} V${BT + 74} Q${BX + 300} ${BT + 86} ${BX + 136} ${BT + 74}Z" fill="url(#hsheen)"/>${Pa(`M${BX + 136} ${BT - 12} H${BX + 176} V${BT + 74} H${BX + 136}Z`, '#fffaf0', ' stroke-width="2.4"')}${Ln(`M${BX + 146} ${BT - 4} V${BT + 66}`, '#e6dccb', 2)}`, 'glow')}
      ${emo('teddy', BX + 226, BT - 14, '🧸', 46, 'squish')}${duaMark('bed', BX + 74, BT - 178)}
      ${shadow(X3 + 88, FB + 2, 80, 7)}${wood(X3 + 10, FB - 132, 152, 114, '#c98d4e', 6)}${drawer(X3 + 18, FB - 124, 136, 46, '#c98d4e', Tx(X3 + 66, FB - 124, '📕', 18))}${drawer(X3 + 18, FB - 72, 136, 46, '#c98d4e', Tx(X3 + 100, FB - 72, '🔦', 18))}${tleg(X3 + 22, FB - 18, 18)}${tleg(X3 + 150, FB - 18, 18)}
      ${astro(X3 + 132, FB - 132)}${remote}${fan}<g transform="translate(-50 0)">${hx('bedlamp', `${Pa(`M${X3 + 90} ${FB - 132} Q${X3 + 78} ${FB - 150} ${X3 + 92} ${FB - 168} H${X3 + 114} Q${X3 + 128} ${FB - 150} ${X3 + 116} ${FB - 132}Z`, '#7fc8ff', ' stroke-width="2.4"')}<path d="M${X3 + 90} ${FB - 132} Q${X3 + 78} ${FB - 150} ${X3 + 92} ${FB - 168} H${X3 + 114} Q${X3 + 128} ${FB - 150} ${X3 + 116} ${FB - 132}Z" fill="url(#hsheenx)"/>${Ln(`M${X3 + 103} ${FB - 168} V${FB - 180}`, INK, 3)}${Pa(`M${X3 + 72} ${FB - 178} L${X3 + 84} ${FB - 228} H${X3 + 122} L${X3 + 134} ${FB - 178}Z`, '#ffd6a0')}${Ln([0, 1, 2, 3, 4].map((k) => `M${X3 + 80 + k * 12} ${FB - 180} L${X3 + 88 + k * 7.5} ${FB - 226}`).join(' '), dk('#ffd6a0', 0.15), 1.4)}<path d="M${X3 + 72} ${FB - 178} L${X3 + 84} ${FB - 228} H${X3 + 122} L${X3 + 134} ${FB - 178}Z" fill="url(#hsheenx)"/><ellipse class="hbulb" cx="${X3 + 103}" cy="${FB - 176}" rx="16" ry="9" fill="#fffbe0" opacity=".9"/>`, 'glow', ' data-z="3"')}</g>`;
    LIGHTS.push([X3 + 53, FB - 200, 44], ...bulbs.map(([x, y]) => [x, y, 14]));
    sec(4);
    // 4 · the bathroom: a pedestal sink (it drips) under a mirror and a shelf (a cup, soap); a claw-foot tub of bubbles
    // with a duck (it splashes); its curtain (v2.15.6: in front of the tub, drawn round a bath); towels; a mat; a plant
    const X4 = ZW * 4,
      SX = X4 + 300,
      SB = FB - 196,
      TX = X4 + 420,
      TL = 360,
      TT = FB - 150;
    g += `${lswitch(X4 + 60, FB - 250)}${hx('bmirror', `${R(SX - 68, 326, 136, 176, '#e0b84a', 62)}${R(SX - 60, 334, 120, 160, '#c9a24a', 56, ' stroke-width="1.6"')}${R(SX - 55, 339, 110, 150, 'url(#hmirror)', 52, ' stroke-width="2"')}${Fi(`M${SX - 36} 400 Q${SX - 30} 366 ${SX - 8} 356 L${SX - 4} 368 Q${SX - 22} 378 ${SX - 26} 404Z`, '#fff', 0.6)}`, 'glow')}${duaMark('bmirror', SX + 58, 334)}
      ${shelf(SX - 72, 512, 144)}${R(SX - 54, 482, 26, 30, '#7fd8ff', 5, ' stroke-width="2"')}${RF(SX - 50, 486, 6, 22, '#fff', 0.5)}${hx('brush', `${R(SX - 50, 438, 7, 52, '#ff6b8a', 3, ' stroke-width="2"')}${R(SX - 52, 424, 11, 18, '#fff', 3, ' stroke-width="1.8"')}${Ln(`M${SX - 49} 427 v12 M${SX - 46.5} 427 v12 M${SX - 44} 427 v12`, '#7fd8ff', 1.6)}<path class="hpaste" d="M${SX - 54} 425 q2 -10 8 -6 q4 -6 9 2 q2 6 -4 6 h-11z" fill="#fff" stroke="#7fd8ff" stroke-width="1.6"/>`, 'scrub')}${hx('brush', `${R(SX - 38, 444, 7, 46, '#5fbf4a', 3, ' stroke-width="2"')}${R(SX - 40, 430, 11, 18, '#fff', 3, ' stroke-width="1.8"')}${Ln(`M${SX - 37} 433 v12 M${SX - 34.5} 433 v12 M${SX - 32} 433 v12`, '#ffd23f', 1.6)}<path class="hpaste" d="M${SX - 42} 431 q2 -10 8 -6 q4 -6 9 2 q2 6 -4 6 h-11z" fill="#fff" stroke="#ff8fbf" stroke-width="1.6"/>`, 'scrub')}${hx('paste', `${Pa(`M${SX - 20} 510 L${SX - 14} 478 H${SX + 10} L${SX + 16} 510Z`, '#fffaf0', ' stroke-width="2.2"')}${RF(SX - 14, 488, 24, 8, '#3d7be0')}${RF(SX - 12, 498, 20, 4, '#ef4b4b')}${R(SX - 7, 468, 10, 11, '#3d7be0', 2, ' stroke-width="2"')}`, 'squish')}${hx('soap', `${El(SX + 38, 507, 20, 6, '#fff', ' stroke-width="2"')}${El(SX + 38, 502, 13, 6, '#ffb3cf', ' stroke-width="2"')}<circle cx="${SX + 50}" cy="494" r="4" fill="#fff" stroke="#bfe0ff" stroke-width="1.4"/>`, 'nudge')}
      ${hx('sink', `${shadow(SX, FB + 2, 48, 7)}${Pa(`M${SX - 22} ${FB} Q${SX - 12} ${SB + 80} ${SX - 11} ${SB + 44} H${SX + 11} Q${SX + 12} ${SB + 80} ${SX + 22} ${FB} Z`, 'url(#hporc)')}<path d="M${SX - 22} ${FB} Q${SX - 12} ${SB + 80} ${SX - 11} ${SB + 44} H${SX + 11} Q${SX + 12} ${SB + 80} ${SX + 22} ${FB} Z" fill="url(#hsheenx)"/>${El(SX, FB - 2, 32, 7, '#fff', ' stroke-width="2.4"')}
        ${Pa(`M${SX - 74} ${SB} H${SX + 74} Q${SX + 72} ${SB + 54} ${SX} ${SB + 58} Q${SX - 72} ${SB + 54} ${SX - 74} ${SB}Z`, 'url(#hporc)')}${El(SX, SB + 2, 76, 11, '#ffffff')}${El(SX, SB + 3, 64, 6, '#d6eef8', ' stroke-width="1.6"')}<circle cx="${SX}" cy="${SB + 4}" r="3" fill="#9aa6b8"/>${Ln(`M${SX - 58} ${SB + 16} Q${SX - 50} ${SB + 44} ${SX - 16} ${SB + 50}`, '#fff', 4)}
        ${Pa(`M${SX - 7} ${SB - 6} V${SB - 32} Q${SX - 7} ${SB - 42} ${SX + 4} ${SB - 42} H${SX + 20} V${SB - 33} H${SX + 6} V${SB - 6}Z`, 'url(#hchrome)', ' stroke-width="2.4"')}${R(SX - 14, SB - 8, 28, 6, 'url(#hchrome)', 2, ' stroke-width="2"')}${Ci(SX - 28, SB - 10, 6.5, '#ef4b4b', ' stroke-width="2"')}${Ci(SX + 32, SB - 10, 6.5, '#3d7be0', ' stroke-width="2"')}<g class="hflow"><rect x="${SX + 11}" y="${SB - 33}" width="7" height="${36}" rx="3" fill="#9fe0ff"/><path class="hflowd" d="M${SX + 14.5} ${SB - 32} V${SB + 2}" stroke="#fff" stroke-width="2" stroke-dasharray="4 6" fill="none"/><ellipse cx="${SX + 14}" cy="${SB + 4}" rx="14" ry="3" fill="none" stroke="#fff" stroke-width="2"/></g>`, 'flow')}
      ${Ln(`M${TX - 12} 300 H${TX + TL + 12}`, '#9aa6b8', 7)}${Ln(`M${TX - 12} 298.5 H${TX + TL + 12}`, '#f4f7fb', 2)}
      ${Ln(`M${TX + 126} 396 H${TX + 304}`, '#9aa6b8', 7)}${Ln(`M${TX + 126} 394.5 H${TX + 304}`, '#f4f7fb', 2)}${[TX + 122, TX + 308].map((cx) => Ci(cx, 396, 6, 'url(#hchrome)', ' stroke-width="2"')).join('')}${hx('towel', `${R(TX + 138, 396, 70, 130, '#ff8fbf', 6)}${RF(TX + 138, 396, 70, 14, dk('#ff8fbf', 0.12))}${Ln(`M${TX + 140} 498 H${TX + 206} M${TX + 140} 506 H${TX + 206}`, '#fff', 3)}${[...Array(7).keys()].map((k) => Ln(`M${TX + 144 + k * 10} 526 v6`, '#ff8fbf', 2)).join('')}${sheen(TX + 138, 396, 70, 130, 6)}`, 'swing')}${hx('towel', `${R(TX + 216, 396, 64, 108, '#7fc8ff', 6)}${RF(TX + 216, 396, 64, 14, dk('#7fc8ff', 0.12))}${Ln(`M${TX + 218} 484 H${TX + 278}`, '#fff', 3)}${sheen(TX + 216, 396, 64, 108, 6)}`, 'swing')}
      ${hx('tub', `${shadow(TX + TL / 2, FB + 2, TL / 2, 8)}${[[TX + 34, 0], [TX + TL - 34, 1]].map(([x, s]) => Pa(`M${x} ${FB - 26} q${s ? 12 : -12} 12 ${s ? 6 : -6} 26 h${s ? 14 : -14} q${s ? -2 : 2} -16 ${s ? -8 : 8} -26z`, '#e0b84a', ' stroke-width="2.4"')).join('')}
        ${Pa(`M${TX} ${TT} H${TX + TL} Q${TX + TL + 4} ${FB - 22} ${TX + TL - 62} ${FB - 20} H${TX + 62} Q${TX - 4} ${FB - 22} ${TX} ${TT}Z`, 'url(#hporc)')}<path d="M${TX} ${TT} H${TX + TL} Q${TX + TL + 4} ${FB - 22} ${TX + TL - 62} ${FB - 20} H${TX + 62} Q${TX - 4} ${FB - 22} ${TX} ${TT}Z" fill="url(#hsheen)"/>${Ln(`M${TX + 18} ${TT + 26} Q${TX + 30} ${FB - 34} ${TX + 84} ${FB - 30}`, '#fff', 5)}${El(TX + TL / 2, TT, TL / 2 + 4, 13, '#fffaf0')}${El(TX + TL / 2, TT + 1, TL / 2 - 10, 7, '#9fd8ff', ' stroke-width="1.6"')}
        <g class="hsplash">${[[90, 10], [150, 0], [220, 14], [270, 4]].map(([x, d]) => `<path d="M${TX + x} ${TT - 30 - d} q-4 8 0 11 q4 -3 0 -11z" fill="#7fd8ff" stroke="#3d7be0" stroke-width="1.2"/>`).join('')}</g>`, 'splash')}
      ${hx('tap', `${Pa(`M${TX + TL - 16} ${TT} V${TT - 54} Q${TX + TL - 16} ${TT - 74} ${TX + TL - 36} ${TT - 74} H${TX + TL - 48} V${TT - 62} H${TX + TL - 38} Q${TX + TL - 28} ${TT - 62} ${TX + TL - 28} ${TT - 52} V${TT}Z`, 'url(#hchrome)', ' stroke-width="2.4"')}${Ci(TX + TL - 40, TT - 36, 5.5, '#ef4b4b', ' stroke-width="2"')}${Ci(TX + TL - 18, TT - 36, 5.5, '#3d7be0', ' stroke-width="2"')}<g class="hflow"><rect x="${TX + TL - 51}" y="${TT - 62}" width="7" height="56" rx="3" fill="#9fe0ff"/><path class="hflowd" d="M${TX + TL - 47.5} ${TT - 60} V${TT - 6}" stroke="#fff" stroke-width="2" stroke-dasharray="4 6" fill="none"/></g>`, 'flow')}
      ${[[40, -8, 16], [76, -18, 22], [120, -10, 17], [166, -22, 24], [212, -8, 15], [252, -18, 20], [290, -8, 14], [100, -36, 10], [200, -40, 9], [146, -44, 7]].map(([x, y, r]) => hx('bubble', `<circle cx="${TX + x}" cy="${TT + y}" r="${r}" fill="#f2fbff" stroke="#9fd8ff" stroke-width="2.4"/><circle cx="${TX + x - r * 0.35}" cy="${TT + y - r * 0.35}" r="${r * 0.24}" fill="#fff"/><path d="M${TX + x + r * 0.3} ${TT + y + r * 0.5} a${r * 0.6} ${r * 0.6} 0 0 0 ${r * 0.3} -${r * 0.4}" stroke="#c6b8ff" stroke-width="1.4" fill="none"/>`, 'pop')).join('')}${emo('duck', TX + 232, TT - 4, '🦆', 34, 'hop')}
      ${hx('curtain', `<g class="cu-shut">${[...Array(12).keys()].map((k) => Ci(TX + 8 + k * 31, 300, 4.6, '#fff', ' stroke-width="1.6"')).join('')}${Pa(`M${TX} 304 H${TX + TL} V${FB - 40} ${[...Array(6).keys()].map((k) => `Q${n(TX + TL - (k + 0.5) * (TL / 6))} ${FB - 24} ${n(TX + TL - (k + 1) * (TL / 6))} ${FB - 40}`).join(' ')} Z`, '#9fd8ff', ' stroke-width="2.4"')}<path d="M${TX} 304 H${TX + TL} V${FB - 36} H${TX}Z" fill="url(#hpleat)"/>${[...Array(5).keys()].map((k) => `<circle cx="${TX + 40 + k * 70}" cy="${400 + (k % 2) * 70}" r="7" fill="#fff" opacity=".8"/>`).join('')}</g><g class="cu-open">${[0, 1, 2, 3, 4, 5].map((k) => Ci(TX + 4 + k * 13, 300, 4.6, '#fff', ' stroke-width="1.6"')).join('')}${Pa(`M${TX} 304 Q${TX + 10} 440 ${TX + 2} ${TT + 10} Q${TX + 36} ${TT + 18} ${TX + 66} ${TT + 8} Q${TX + 50} 440 ${TX + 74} 304Z`, '#9fd8ff', ' stroke-width="2.4"')}<path d="M${TX} 304 Q${TX + 10} 440 ${TX + 2} ${TT + 10} Q${TX + 36} ${TT + 18} ${TX + 66} ${TT + 8} Q${TX + 50} 440 ${TX + 74} 304Z" fill="url(#hpleat)"/>${[360, 430, 500, 570].map((y, k) => `<circle cx="${TX + 22 + (k % 2) * 22}" cy="${y}" r="6" fill="#fff" opacity=".85"/>`).join('')}</g>`, 'curtain', ' data-o="t" data-w="shower"')}
      ${hx('mat', `${Pa(`M${TX + 70} ${FL + 22} H${TX + 290} L${TX + 300} ${FL + 44} H${TX + 60}Z`, '#ffd23f')}${Ln(`M${TX + 76} ${FL + 33} H${TX + 284}`, '#e0a21f', 2, ' stroke-dasharray="5 4"')}${[...Array(16).keys()].map((k) => Ln(`M${TX + 66 + k * 15} ${FL + 44} v6`, '#e0a21f', 2)).join('')}`, 'squish')}${plant(X4 + 158, FB - 28, 0.95)}${pendant(X4 + 420, 210)}`;
    sec(5);
    // 5 · the kitchen: a tall fridge (its doors open: shelves of food), cupboards (they open: plates, cups, jars, pots),
    // drawers (spoons), a marble worktop, a hob with a pot and a kettle (they steam), an oven (it lights up), a window
    const X5 = ZW * 5,
      KT = FB - 210,
      FT = FB - 414,
      FXL = X5 + 64;
    const EAT = new Set(['🍦', '🧇', '🥛', '🧃', '🧀', '🍮', '🍓', '🥕', '🥦', '🍎', '🍵', '🍯', '🍲', '🧁', '🍪', '🥧', '🍊', '🍌', '🍇', '🫓', '🌴']);
    const food = (x, y, e, sz = 30) => hx('food', Tx(x, y, e, sz), EAT.has(e) ? 'eat' : 'hop');
    const plates = (x, y, k) => [...Array(k).keys()].map((j) => El(x, y - j * 6, 30, 6, '#fff', ' stroke-width="2"')).join('') + El(x, y - (k - 1) * 6 - 1, 20, 3, '#e6eef7', ' stroke-width="1.2"');
    const cupboard = (x, y, wd, ht, hinge, inside, c = '#e0a96a') => `<g>${R(x + 3, y + 3, wd - 6, ht - 6, 'url(#hcup)', 3, ' stroke-width="2.4"')}${inside}</g>${hx('cupboard', `${R(x, y, wd, ht, c, 5, ' stroke-width="2.6"')}${inset(x + 12, y + 12, wd - 24, ht - 24, c)}${knob(hinge === 'l' ? x + wd - 14 : x + 14, y + ht / 2)}${sheen(x, y, wd, ht, 5)}`, 'open', ` data-hinge="${hinge}"`)}`;
    g += `${lswitch(X5 + 36, FB - 250)}${RF(X5 + 262, KT - 156, 516, 156, '#fff')}${[...Array(10).keys()].map((r) => [...Array(22).keys()].map((c) => { const tx = X5 + 262 + c * 24 + (r % 2) * 12; return tx + 24 > X5 + 778 ? '' : `<rect x="${tx}" y="${KT - 156 + r * 16}" width="24" height="16" fill="none" stroke="#f0d68a" stroke-width="1"/>`; }).join('')).join('')}
      ${shadow(FXL + 86, FB + 2, 96, 8)}${R(FXL, FT, 172, FB - FT - 8, '#d9e0ea', 16)}${leg(FXL + 10, FB - 10, 10, '#6b6385')}${leg(FXL + 150, FB - 10, 10, '#6b6385')}
      <g>${R(FXL + 8, FT + 8, 156, 114, 'url(#hcold)', 8, ' stroke-width="2"')}${Ln(`M${FXL + 12} ${FT + 80} H${FXL + 160}`, '#a9cde4', 3)}${food(FXL + 50, FT + 74, '🧊', 28)}${food(FXL + 118, FT + 74, '🍦', 30)}${food(FXL + 84, FT + 114, '🧇', 26)}
        ${R(FXL + 8, FT + 138, 156, FB - FT - 160, 'url(#hcold)', 8, ' stroke-width="2"')}${RF(FXL + 30, FT + 142, 112, 6, '#fff', 0.9, 3)}${[FT + 214, FT + 288].map((y) => Ln(`M${FXL + 12} ${y} H${FXL + 160}`, '#a9cde4', 4) + Ln(`M${FXL + 12} ${y - 2} H${FXL + 160}`, '#fff', 1.4)).join('')}
        ${food(FXL + 44, FT + 208, '🥛', 34)}${food(FXL + 88, FT + 208, '🧃', 30)}${food(FXL + 130, FT + 208, '🧀', 30)}${food(FXL + 44, FT + 282, '🥚', 28)}${food(FXL + 88, FT + 282, '🍮', 28)}${food(FXL + 130, FT + 282, '🍓', 28)}
        ${R(FXL + 16, FT + 304, 140, FB - FT - 334, '#e3f3fb', 6, ' stroke-width="2" fill-opacity=".8"')}${food(FXL + 46, FB - 42, '🥕', 28)}${food(FXL + 86, FB - 40, '🥦', 30)}${food(FXL + 126, FB - 42, '🍎', 28)}</g>
      ${hx('fridge', `${R(FXL, FT, 172, 130, 'url(#hfridge)', 16)}${Ln(`M${FXL + 8} ${FT + 124} H${FXL + 164}`, '#c9d2e3', 2)}${vpull(FXL + 154, FT + 70, 64)}${hx('magnet', Ci(FXL + 40, FT + 40, 8, '#ef4b4b', ' stroke-width="2"'), 'hop')}`, 'open', ' data-hinge="l"')}
      ${hx('fridge', `${R(FXL, FT + 130, 172, FB - FT - 138, 'url(#hfridge)', 16)}${vpull(FXL + 154, FT + 210, 110)}${hx('drawing', `${R(FXL + 22, FT + 156, 66, 62, '#fff', 3, ' stroke-width="2"')}${Tx(FXL + 55, FT + 198, '🌈', 32)}`, 'swing')}${hx('magnet', Ci(FXL + 55, FT + 156, 6, '#3fae6a', ' stroke-width="2"'), 'hop')}${hx('drawing', `${R(FXL + 40, FT + 236, 64, 74, '#fff', 3, ' stroke-width="2"')}${Tx(FXL + 72, FT + 284, '🐱', 32)}`, 'swing')}${hx('magnet', Ci(FXL + 72, FT + 236, 6, '#ffb347', ' stroke-width="2"'), 'hop')}`, 'open', ' data-hinge="l"')}
      ${cupboard(X5 + 270, 236, 112, 168, 'l', `${RF(X5 + 276, 316, 100, 6, '#c98d4e')}${plates(X5 + 326, 310, 5)}${food(X5 + 300, 392, '☕', 30)}${food(X5 + 350, 392, '🍵', 28)}`)}${cupboard(X5 + 386, 236, 112, 168, 'r', `${RF(X5 + 392, 316, 100, 6, '#c98d4e')}${food(X5 + 416, 308, '🫙', 30)}${food(X5 + 466, 308, '🍯', 28)}${food(X5 + 440, 392, '🥣', 30)}`)}
      ${windowC(X5 + 556, 250, 170, 150)}${shelf(X5 + 282, 440, 212)}${['🧂', '🫙', '🍯', '🧄', '🌶️'].map((e, j) => emo('spice', X5 + 306 + j * 41, 436, e, 30, 'hop')).join('')}
      ${shadow(X5 + 520, FB + 2, 258, 8)}${RF(X5 + 264, KT + 20, 270, FB - KT - 36, '#c98d4e')}
      ${drawer(X5 + 270, KT + 28, 128, 40, '#e0a96a', `${Tx(X5 + 310, KT + 26, '🥄', 18)}${Tx(X5 + 350, KT + 26, '🍴', 18)}`)}${drawer(X5 + 402, KT + 28, 128, 40, '#e0a96a', Tx(X5 + 460, KT + 26, '🧁', 18))}
      ${cupboard(X5 + 270, KT + 74, 128, FB - KT - 94, 'l', `${RF(X5 + 276, KT + 130, 116, 6, '#c98d4e')}${food(X5 + 334, KT + 126, '🍲', 32)}${food(X5 + 334, FB - 28, '🫕', 30)}`)}${cupboard(X5 + 402, KT + 74, 128, FB - KT - 94, 'r', `${RF(X5 + 408, KT + 130, 116, 6, '#c98d4e')}${food(X5 + 466, KT + 126, '🥣', 30)}${food(X5 + 466, FB - 28, '🍳', 30)}`)}
      ${hx('oven', `${R(X5 + 538, KT + 22, 236, FB - KT - 40, '#4a4a5a', 6)}${RF(X5 + 542, KT + 26, 228, 34, '#5c5c6e', 4)}${[0, 1, 2, 3].map((k) => Ci(X5 + 570 + k * 40, KT + 43, 8, '#d9e0ea', ' stroke-width="2"') + Ln(`M${X5 + 570 + k * 40} ${KT + 37} V${KT + 43}`, INK, 2)).join('')}${R(X5 + 556, KT + 72, 200, 10, 'url(#hchrome)', 5, ' stroke-width="2"')}${R(X5 + 560, KT + 92, 192, 82, 'url(#hovenw)', 6, ' stroke-width="2.4"')}<rect class="hovenl" x="${X5 + 566}" y="${KT + 98}" width="180" height="70" rx="4" fill="#ffb347" opacity="0"/>${Ln(`M${X5 + 574} ${KT + 158} H${X5 + 738}`, '#9aa6b8', 2)}${Fi(`M${X5 + 572} ${KT + 168} L${X5 + 600} ${KT + 98} H${X5 + 620} L${X5 + 592} ${KT + 168}Z`, '#fff', 0.1)}${sheen(X5 + 538, KT + 22, 236, FB - KT - 40, 6)}`, 'glow')}${food(X5 + 620, KT + 156, '🥧', 34)}${food(X5 + 692, KT + 154, '🍪', 30)}
      ${RF(X5 + 262, FB - 18, 516, 16, '#8a5a35')}${R(X5 + 256, KT, 528, 24, '#f4f4f8', 5)}${Ln(`M${X5 + 300} ${KT + 8} q40 6 80 0 t90 4 M${X5 + 560} ${KT + 14} q50 -6 110 2`, '#c9d2e3', 1.6)}${RF(X5 + 262, KT + 20, 516, 4, '#c9d2e3')}${sheen(X5 + 256, KT, 528, 24, 5)}
      ${hx('stove', `${R(X5 + 568, KT - 10, 186, 12, '#2b2b38', 4)}${[610, 712].map((x) => `<ellipse cx="${X5 + x}" cy="${KT - 8}" rx="26" ry="3.8" fill="none" stroke="#6b6b7a" stroke-width="2"/><g class="hob-fire"><ellipse cx="${X5 + x}" cy="${KT - 12}" rx="36" ry="11" fill="#ff8a3d" opacity=".28"/><ellipse cx="${X5 + x}" cy="${KT - 8}" rx="26" ry="3.8" fill="none" stroke="#ef4b4b" stroke-width="2.8"/>${[-16, -6, 4, 14].map((dx) => `<path d="M${X5 + x + dx} ${KT - 9} q-3 -7 0 -11 q3 4 0 11z" fill="#4fa8ff"/>`).join('')}</g>${Ci(X5 + x, KT + 12, 7, '#d9e0ea', ' stroke-width="2"')}<path class="hob-knob" d="M${X5 + x} ${KT + 12} V${KT + 6}" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" style="transform-origin:${X5 + x}px ${KT + 12}px"/>`).join('')}`, 'stove')}
      ${hx('water', `${shadow(X5 + 470, KT + 1, 46, 4)}<path d="M${X5 + 446} ${KT} V${KT - 60} Q${X5 + 446} ${KT - 70} ${X5 + 456} ${KT - 72} H${X5 + 484} Q${X5 + 494} ${KT - 70} ${X5 + 494} ${KT - 60} V${KT}Z" fill="#e8f6ff" fill-opacity=".6" stroke="${INK}" stroke-width="2.6"/><path d="M${X5 + 448} ${KT - 2} V${KT - 44} H${X5 + 492} V${KT - 2}Z" fill="#7fd8ff" opacity=".7"/><path d="M${X5 + 494} ${KT - 60} q16 0 16 16 v14 q0 10 -14 10" fill="none" stroke="${INK}" stroke-width="2.6"/><path d="M${X5 + 446} ${KT - 66} l-10 -6" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M${X5 + 452} ${KT - 56} V${KT - 14}" stroke="#fff" stroke-width="3" opacity=".7"/>`, 'hop')}${hx('glass', `<path d="M${X5 + 516} ${KT} L${X5 + 512} ${KT - 40} H${X5 + 542} L${X5 + 538} ${KT}Z" fill="#e8f6ff" fill-opacity=".6" stroke="${INK}" stroke-width="2.4"/><path d="M${X5 + 516} ${KT - 2} L${X5 + 514} ${KT - 26} H${X5 + 540} L${X5 + 538} ${KT - 2}Z" fill="#7fd8ff" opacity=".75"/><path d="M${X5 + 518} ${KT - 34} V${KT - 8}" stroke="#fff" stroke-width="2.4" opacity=".7"/>`, 'drink')}
      ${hx('pot', `${Pa(`M${X5 + 578} ${KT - 10} V${KT - 56} Q${X5 + 578} ${KT - 64} ${X5 + 586} ${KT - 64} H${X5 + 638} Q${X5 + 646} ${KT - 64} ${X5 + 646} ${KT - 56} V${KT - 10}Z`, '#c0634a')}<path d="M${X5 + 578} ${KT - 10} V${KT - 56} Q${X5 + 578} ${KT - 64} ${X5 + 586} ${KT - 64} H${X5 + 638} Q${X5 + 646} ${KT - 64} ${X5 + 646} ${KT - 56} V${KT - 10}Z" fill="url(#hsheenx)"/>${El(X5 + 612, KT - 64, 36, 7, '#d9725a', ' stroke-width="2.4"')}${Ln(`M${X5 + 566} ${KT - 48} H${X5 + 578} M${X5 + 646} ${KT - 48} H${X5 + 658}`, INK, 5)}${Ci(X5 + 612, KT - 74, 5.5, '#2b2b38', ' stroke-width="2"')}<g class="hsteam">${[0, 1].map((j) => Ln(`M${X5 + 602 + j * 18} ${KT - 84} q-6 -14 0 -28`, '#c9d2e3', 4)).join('')}</g>`, 'steam')}
      ${hx('kettle', `${Pa(`M${X5 + 690} ${KT - 10} Q${X5 + 684} ${KT - 58} ${X5 + 714} ${KT - 62} Q${X5 + 744} ${KT - 58} ${X5 + 738} ${KT - 10}Z`, '#3fbcd8')}<path d="M${X5 + 690} ${KT - 10} Q${X5 + 684} ${KT - 58} ${X5 + 714} ${KT - 62} Q${X5 + 744} ${KT - 58} ${X5 + 738} ${KT - 10}Z" fill="url(#hsheenx)"/>${Ln(`M${X5 + 694} ${KT - 48} Q${X5 + 714} ${KT - 78} ${X5 + 734} ${KT - 48}`, INK, 3.4)}${Ln(`M${X5 + 738} ${KT - 30} L${X5 + 756} ${KT - 46}`, INK, 4.4)}${Ci(X5 + 714, KT - 64, 4, '#2b2b38', ' stroke-width="1.6"')}<g class="hsteam">${[0, 1, 2].map((j) => Ln(`M${X5 + 758 + j * 7} ${KT - 52} q-6 -14 0 -28`, '#c9d2e3', 4)).join('')}</g>`, 'steam')}
      ${hx('bowl', Pa(`M${X5 + 300} ${KT - 6} Q${X5 + 340} ${KT + 6} ${X5 + 380} ${KT - 6} Z`, '#c98d4e', ' stroke-width="2.4"'), 'hop')}${[[362, 24, '🍌'], [322, 10, '🍎'], [346, 12, '🍊']].map(([x, y, e]) => emo('fruit', X5 + x, KT - y, e, 26, 'eat')).join('')}${pendant(X5 + 420, 190)}`;
    LIGHTS.push([X5 + 652, KT + 132, 30]);
    sec(6);
    // 6 · the dining room: a sideboard (its doors open: plates and glasses) with a teapot and a plant; the Kaʿbah
    // picture; the table (before and after eating): a cloth, plates of food, a glass of milk, dates; chairs at its ends
    const X6 = ZW * 6,
      TB = FB - 172;
    const chair = (x, s) => `${shadow(x + 30 * s, FB + 2, 40, 6)}${R(x - 8, FB - 236, 16, 236, '#a8703f', 5)}${R(x - 12, FB - 242, 24, 16, '#8a5a35', 6, ' stroke-width="2.4"')}${[0, 1, 2].map((k) => Ln(`M${x + s * 7} ${FB - 216 + k * 34} q${s * 10} 4 ${s * 14} 10`, '#8a5a35', 3)).join('')}${wood(Math.min(x, x + s * 74) - 4, FB - 114, 82, 16, '#e0a96a', 4)}${Pa(`M${Math.min(x, x + s * 74)} ${FB - 114} Q${x + s * 37} ${FB - 130} ${Math.max(x, x + s * 74)} ${FB - 114}Z`, '#e86a5a', ' stroke-width="2.2"')}${leg(x + s * 62 - (s < 0 ? 11 : 0), FB - 98, 98, '#a8703f', 11)}${Ln(`M${x} ${FB - 40} H${x + s * 62}`, '#8a5a35', 4)}`;
    // (v2.15.3) the sliding glass door to the backyard, behind the table: the backyard through its glass; tapped, its
    // right panel slides open and the explorer goes out (into the backyard)
    const PX0 = X6 + 404,
      PW = 300,
      PT = 280,
      PH = FL - PT - 12;
    const gpanel = (x, w, handle) => `<rect x="${x}" y="${PT}" width="${w}" height="${PH}" fill="#e8f6ff" fill-opacity=".14" stroke="${INK}" stroke-width="14"/><rect x="${x}" y="${PT}" width="${w}" height="${PH}" fill="none" stroke="#c9d2e3" stroke-width="9"/>${Fi(`M${x + 14} ${PT + PH * 0.55} L${x + w * 0.55} ${PT + 14} H${x + w * 0.72} L${x + 14} ${PT + PH * 0.75}Z`, '#fff', night ? 0.06 : 0.22)}${handle ? vpull(x + 18, PT + PH * 0.55, 70) : ''}`;
    const patio = hx('patio', `${R(PX0 - 20, PT - 20, PW + 40, FL - PT + 22, '#fffaf0', 4, ' stroke-width="2.6"')}${Ln(`M${PX0 - 12} ${FL} V${PT - 12} H${PX0 + PW + 12}`, '#e6d8bf', 2.4)}${sky(PX0, PT, PW, PH)}<g class="hpatio-l">${gpanel(PX0, PW / 2 + 6)}</g><g class="hpatio-r">${gpanel(PX0 + PW / 2 - 6, PW / 2 + 6, true)}</g>${R(PX0 - 6, FL - 12, PW + 12, 12, '#9aa6b8', 3, ' stroke-width="2"')}`, 'patio');
    // (v2.15.9) its venetian blind, down over the glass: its slats tilt edge on (horizontal: the backyard seen
    // through, a tap on the glass goes out) or flat (closed); the head rail and the wand tilt them, as do the slats shut
    // (v2.16.7) vertical slats, as a sliding door has, hanging all the way down to the door's foot (tilt edge on: open)
    const VSN = Math.floor((PW + 8) / 17),
      vslats = [...Array(VSN).keys()].map((k) => `<g class="vbs">${R(PX0 - 4 + k * 17, PT + 18, 14, PH - 20, '#f4ead8', 2, ' stroke-width="1.4"')}${RF(PX0 + 2 + k * 17, PT + 20, 3, PH - 24, '#d9c9a8')}</g>`).join('');
    const vblind = hx('curtain', `${Ln(`M${PX0 - 2} ${PT + PH - 10} H${PX0 + PW + 2}`, '#c9b79a', 1.6, ' pointer-events="none"')}<g class="vbsl">${vslats}</g><rect x="${PX0 - 12}" y="${PT - 16}" width="${PW + 24}" height="44" fill="transparent"/>${R(PX0 - 8, PT + 2, PW + 16, 16, '#e8dcc0', 4, ' stroke-width="2"')}${Ln(`M${PX0 + 16} ${PT + 18} v90`, '#c9d2e3', 4)}${Ln(`M${PX0 + 16} ${PT + 18} v90`, '#8a8f9e', 1.2)}`, 'curtain', ' data-o="v" data-w="patio"');
    g += `${lswitch(X6 + 44, FB - 250)}${frame('frame', X6 + 100, 290, 196, 140, Tx(X6 + 198, 384, '🕋', 66))}${patio}${vblind}
      ${shadow(X6 + 190, FB + 2, 124, 7)}${wood(X6 + 80, FB - 192, 220, 18, '#a8703f', 5)}${R(X6 + 86, FB - 176, 208, 150, '#c98d4e', 3)}
      ${cupboard(X6 + 92, FB - 170, 100, 138, 'l', `${wood(X6 + 96, FB - 100, 92, 7, '#c98d4e', 2)}${RF(X6 + 96, FB - 43, 92, 6, '#a8703f')}${plates(X6 + 142, FB - 106, 4)}${food(X6 + 142, FB - 47, '🥛', 26)}`, '#c98d4e')}${cupboard(X6 + 196, FB - 170, 100, 138, 'r', `${wood(X6 + 200, FB - 100, 92, 7, '#c98d4e', 2)}${RF(X6 + 200, FB - 43, 92, 6, '#a8703f')}${food(X6 + 226, FB - 104, '🍵', 26)}${food(X6 + 266, FB - 104, '🫖', 26)}${food(X6 + 246, FB - 47, '🍽️', 26)}`, '#c98d4e')}
      ${tleg(X6 + 96, FB - 26, 26)}${tleg(X6 + 284, FB - 26, 26)}${emo('teapot', X6 + 132, FB - 196, '🫖', 44, 'hop')}${emo('plant', X6 + 250, FB - 196, '🪴', 50, 'sway')}
      ${hx('chair', chair(X6 + 348, 1), 'nudge')}${hx('chair', chair(X6 + 758, -1), 'nudge')}
      ${shadow(X6 + 552, FB + 2, 200, 9)}${hx('table', `${wood(X6 + 380, TB, 344, 18, '#c98d4e', 6)}${Pa(`M${X6 + 386} ${TB - 2} H${X6 + 718} L${X6 + 712} ${TB + 60} ${[...Array(12).keys()].map((k) => `Q${n(X6 + 712 - (k + 0.5) * 27)} ${TB + 74} ${n(X6 + 712 - (k + 1) * 27)} ${TB + 60}`).join(' ')} Z`, '#fffaf0', ' stroke-width="2.4"')}${Ln([0, 1, 2, 3].map((k) => `M${X6 + 430 + k * 80} ${TB + 4} q6 26 0 52`).join(' '), '#e6dccb', 2)}${[...Array(15).keys()].map((k) => `<path d="M${X6 + 396 + k * 21} ${TB + 44} l8 9 l8 -9z" fill="#ef4b4b"/>`).join('')}${RF(X6 + 470, TB - 3, 164, 8, '#3fae6a', 2, 0.8)}${tleg(X6 + 402, TB + 62, FB - TB - 62)}${tleg(X6 + 702, TB + 62, FB - TB - 62)}`, 'glow')}
      ${hx('plate', `${El(X6 + 552, TB - 8, 56, 12, '#fff')}${El(X6 + 552, TB - 10, 46, 7, '#f4f4f8', ' stroke-width="1.6"')}`, 'hop')}${[[528, 14, '🍎'], [554, 16, '🍇'], [580, 14, '🍌']].map(([x, y, e]) => emo('fruit', X6 + x, TB - y, e, 28, 'eat')).join('')}
      ${hx('plate', El(X6 + 436, TB - 4, 40, 10, '#fff', ' stroke-width="2.4"'), 'hop')}${emo('food', X6 + 436, TB - 10, '🍲', 32, 'eat')}${hx('plate', El(X6 + 668, TB - 4, 40, 10, '#fff', ' stroke-width="2.4"'), 'hop')}${emo('food', X6 + 668, TB - 10, '🫓', 30, 'eat')}${emo('fruit', X6 + 618, TB - 6, '🌴', 24, 'eat')}${emo('food', X6 + 486, TB - 6, '🥛', 28, 'eat')}
      ${duaMark('table', X6 + 552, TB - 76)}${pendant(X6 + 552, 230)}`;
    sec(7);
    // 7 · the play corner: a teepee with bunting, a window, shelves of toys, the toy buddies (they drive, fly and launch), a plane on a string, a rug
    const X7 = ZW * 7,
      T7 = X7 + 220;
    g += `${lswitch(X7 + 44, FB - 250)}${windowC(X7 + 420, 270, 160, 160, '#ffd23f')}${shelf(X7 + 632, 440, 140)}${shelf(X7 + 632, 570, 140)}${[['🧩', 'hop'], ['🪀', 'bob'], ['📚', 'nudge'], ['🎨', 'hop']].map(([e, fx], j) => emo('toy', X7 + 652 + j * 34, 566, e, 28, fx)).join('')}${[['⚽', 'roll'], ['🎲', 'hop']].map(([e, fx], j) => emo('toy', X7 + 720 + j * 32, 436, e, 26, fx)).join('')}
      ${rugR('rug', X7 + 300, FL + 14, 420, 40, '#7fd8ff', '#fff')}
      ${hx('teepee', `${shadow(T7, FB + 2, 146, 8)}${Pa(`M${T7 - 140} ${FB} L${T7} ${FB - 340} L${T7 + 140} ${FB}Z`, '#ffb347')}${[...Array(4).keys()].map((k) => Fi(`M${T7} ${FB - 340} L${T7 - 140 + k * 70} ${FB} H${T7 - 105 + k * 70}Z`, '#ffd28a', 0.6)).join('')}${[0, 1, 2].map((k) => Ln(`M${T7 - 110 + k * 18} ${FB - 60 - k * 70} H${T7 + 110 - k * 18}`, '#ff8fbf', 3, ' stroke-dasharray="2 10"')).join('')}${Pa(`M${T7} ${FB - 310} Q${T7 - 30} ${FB - 150} ${T7 - 58} ${FB} H${T7 + 58} Q${T7 + 30} ${FB - 150} ${T7} ${FB - 310}Z`, '#4a3450')}<g class="htent-pal" data-x="${T7 - 48}" data-y="${FB - 100}" data-s="96"></g>${[-1, 1].map((sd) => `<g class="htf htf-${sd < 0 ? 'l' : 'r'}">${Pa(`M${T7} ${FB - 310} Q${T7 + sd * 30} ${FB - 150} ${T7 + sd * 58} ${FB} H${T7}Z`, '#ff8fbf', ' stroke-width="2.4"')}${Ln(`M${T7 + sd * 6} ${FB - 250} Q${T7 + sd * 26} ${FB - 130} ${T7 + sd * 40} ${FB - 4}`, '#ff6fa8', 2)}${Ci(T7 + sd * 12, FB - 150, 4, '#fff', ' stroke-width="1.6"')}</g>`).join('')}${Ln(`M${T7 - 22} ${FB - 370} L${T7} ${FB - 340} L${T7 + 24} ${FB - 372} M${T7} ${FB - 340} v-34`, '#8a5a35', 4)}<path d="M${T7 - 140} ${FB} L${T7} ${FB - 340} L${T7 + 140} ${FB}Z" fill="url(#hsheenx)"/>${Ln(`M${T7 - 70} ${FB - 170} Q${T7} ${FB - 150} ${T7 + 70} ${FB - 170}`, '#8a7a5a', 1.4)}${[-50, -25, 0, 25, 50].map((dx, k) => Fi(`M${T7 + dx - 8} ${FB - 166 + Math.abs(dx) * -0.1} l8 14 l8 -14z`, ['#ef4b4b', '#3d7be0', '#3fae6a', '#ffd23f', '#9b82ff'][k])).join('')}`, 'tent')}
      ${[[340, FB - 90, 130, 104, 'toy-train', 'drive'], [490, FB - 84, 110, 88, 'fire-truck', 'drive'], [620, FB - 64, 88, 70, 'toy-car', 'drive']].map(([x, y, wd, ht, id, fx]) => hx('ride', shadow(X7 + x + wd / 2, y + ht - 6, wd * 0.42, 6) + nest(item(id), X7 + x, y, wd, ht), fx)).join('')}${hx('ride', nest(item('toy-rocket'), X7 + 636, 340, 66, 112), 'fly')}${Ln(`M${X7 + 340} ${CE} V246`, '#8a7a5a', 1.6)}${hx('ride', nest(item('toy-plane'), X7 + 288, 236, 104, 80), 'swing')}${pendant(X7 + 500, 196)}`;
    sec(8);
    // 8 · the living room (v2.15.0): a fireplace (bricks, a mantel on corbels, logs burning, a stone hearth, things on
    // the mantel) under the chimney, a sofa (tufted cushions, rolled arms, pillows, a knitted throw), a bookcase, a rug
    const X8 = ZW * 8;
    {
      const F = FB,
        I = INK;
      const R = (x, y, w2, h2, f, rx = 0, sw = 3) => `<rect x="${x}" y="${y}" width="${w2}" height="${h2}" rx="${rx}" fill="${f}" stroke="${I}" stroke-width="${sw}"/>`;
      const sh = (x, y, w2, h2, rx = 0) => `<rect x="${x}" y="${y}" width="${w2}" height="${h2}" rx="${rx}" fill="url(#hsheen)" pointer-events="none"/>`;
      let o = '';
      // the fireplace: a brick chimney breast, a carved wooden mantel on corbels, an arched firebox with logs and a fire, a stone hearth, things on the mantel
      o += R(60, 140, 250, F - 140, '#c0634a', 0);
      for (let r = 0; r < 17; r++) for (let c = 0; c < 6; c++) { const bx = 60 + c * 44 + (r % 2) * 22 - 22, by = 140 + r * 34; if (bx < 60 || bx + 40 > 310 || by > F - 30) continue; o += `<rect x="${bx + 2}" y="${by + 2}" width="40" height="30" rx="3" fill="${['#c96a4f', '#b85a40', '#cf7458'][(r + c) % 3]}"/>`; }
      o += sh(60, 140, 250, F - 140);
      o += `${R(36, F - 350, 298, 26, '#8a5a35', 4)}${R(44, F - 330, 282, 14, '#a8703f', 3, 2.4)}${[56, 300].map((x) => `<path d="M${x - 10} ${F - 316} h20 v14 q-4 24 -10 30 q-6 -6 -10 -30z" fill="#8a5a35" stroke="${I}" stroke-width="2.4"/>`).join('')}<path d="M40 ${F - 346} H330" stroke="#c98d4e" stroke-width="3"/>`;
      o += `<path d="M100 ${F} V${F - 150} Q185 ${F - 236} 270 ${F - 150} V${F}Z" fill="#c9b79a" stroke="${I}" stroke-width="3"/><path d="M116 ${F} V${F - 144} Q185 ${F - 214} 254 ${F - 144} V${F}Z" fill="#2a1a12" stroke="${I}" stroke-width="2.4"/><ellipse cx="185" cy="${F - 40}" rx="70" ry="40" fill="#ff9a3a" opacity=".25"/>`;
      o += `<g class="hflame"><path d="M150 ${F - 18} Q158 ${F - 90} 182 ${F - 126} Q190 ${F - 76} 214 ${F - 108} Q228 ${F - 56} 214 ${F - 18}Z" fill="#ff8a3d"/><path d="M162 ${F - 18} Q172 ${F - 74} 188 ${F - 92} Q196 ${F - 56} 206 ${F - 70} Q212 ${F - 40} 204 ${F - 18}Z" fill="#ffd23f"/><path d="M176 ${F - 18} Q182 ${F - 48} 190 ${F - 56} Q196 ${F - 36} 194 ${F - 18}Z" fill="#fff3c4"/></g>`;
      o += `${R(132, F - 30, 110, 16, '#8a5a35', 8, 2.4)}${R(146, F - 40, 84, 14, '#a8703f', 7, 2.4)}<circle cx="138" cy="${F - 22}" r="6" fill="#c98d4e" stroke="${I}" stroke-width="1.6"/><circle cx="236" cy="${F - 22}" r="6" fill="#c98d4e" stroke="${I}" stroke-width="1.6"/>`;
      o += `${R(30, F - 14, 310, 18, '#bfb3a0', 3, 2.4)}<path d="M80 ${F - 6} h40 M170 ${F - 6} h50 M260 ${F - 6} h40" stroke="#a89c88" stroke-width="2"/>`;
      o += `<g transform="translate(82 ${F - 352})"><rect x="0" y="-44" width="30" height="44" rx="4" fill="#a8703f" stroke="${I}" stroke-width="2"/><circle cx="15" cy="-26" r="10" fill="#fffaf0" stroke="${I}" stroke-width="1.8"/><path d="M15 -26 v-6 M15 -26 l4 3" stroke="${I}" stroke-width="1.6"/></g><g transform="translate(150 ${F - 352})"><rect x="-6" y="-34" width="12" height="34" rx="2" fill="#fffaf0" stroke="${I}" stroke-width="1.8"/><path d="M0 -34 q-5 -10 0 -18 q5 8 0 18z" fill="#ffd23f"/><rect x="14" y="-26" width="12" height="26" rx="2" fill="#fffaf0" stroke="${I}" stroke-width="1.8"/><path d="M20 -26 q-5 -9 0 -15 q5 7 0 15z" fill="#ffd23f"/></g>${R(206, F - 400, 48, 48, '#c98d4e', 3, 2)}<rect x="212" y="${F - 394}" width="36" height="36" fill="#bfe6ff"/><circle cx="224" cy="${F - 380}" r="6" fill="#ffd23f"/><path d="M212 ${F - 362} q12 -10 36 -6 v10 h-36z" fill="#7bcf6a"/>`;
      o += plant(286, F - 352 - 13, 0.55); // (v2.15.6: the house's own detailed pot plant)
      const fire = o;
      o = '';
      // the bookcase: a crown, a plinth, five shelves of books (some leaning), a globe, a little plant, a photo, boxes
      o += `${R(570, F - 470, 220, 470, '#8a5a35', 4)}${R(560, F - 490, 240, 24, '#a8703f', 4)}${R(566, F - 22, 228, 22, '#a8703f', 3)}${R(584, F - 452, 192, 430, '#5a3a24', 2, 2)}`;
      const shelfY = [F - 452, F - 366, F - 280, F - 194, F - 108];
      shelfY.forEach((y, r) => { o += R(584, y + 80, 192, 8, '#a8703f', 2, 2); });
      const BK = ['#ef4b4b', '#3d7be0', '#3fae6a', '#ffd23f', '#9b82ff', '#ff8a3d', '#2a7a4e', '#c0703a'];
      shelfY.forEach((y, r) => {
        let x = 590;
        const nb = [7, 4, 6, 3, 6][r];
        for (let k = 0; k < nb; k++) { const bw = 14 + ((k * 7 + r * 3) % 9), bh = 52 + ((k * 13 + r * 5) % 24), c = BK[(k + r * 3) % BK.length]; o += `${R(x, y + 80 - bh, bw, bh, c, 2, 1.6)}<rect x="${x + 2}" y="${y + 80 - bh + 8}" width="${bw - 4}" height="4" fill="#fff" opacity=".55"/><rect x="${x + 2}" y="${y + 80 - 14}" width="${bw - 4}" height="3" fill="#fff" opacity=".4"/>`; x += bw + 1; }
        if (r === 0) o += `<path d="M${x + 4} ${y + 80} l30 -56 l12 4 l-30 56z" fill="#3d7be0" stroke="${I}" stroke-width="1.6"/>`;
        if (r === 1) {
          // (v2.16.7) a proper globe: a brass half-ring on a stand, the earth tilted on its axis, seas shaded, lines of
          // latitude and longitude, its lands going round behind the edge when it spins (tap it: .fx-globe)
          const gx = x + 40,
            gy = y + 48,
            land = (ox) => `<path d="M${ox - 30} -10 q5 -9 14 -7 q8 2 6 9 q-2 7 -9 6 q-2 9 -8 8 q-5 -2 -4 -9 q-4 -1 1 -7z" /><path d="M${ox - 10} 2 q6 -4 11 1 q3 7 -3 13 q-5 5 -8 -1 q-3 -6 0 -13z" /><path d="M${ox + 6} -16 q9 -5 18 -1 q6 4 3 9 q4 2 2 7 q-5 4 -10 1 q-6 3 -9 -2 q-6 -6 -4 -14z" /><path d="M${ox + 20} 9 q6 -2 9 3 q-1 6 -7 6 q-4 -3 -2 -9z" />`;
          o += `<g class="hx" data-act="hx" data-h="globe" data-fx="globe">
            <ellipse cx="${gx}" cy="${y + 79}" rx="18" ry="4.5" fill="#c9a24a" stroke="${I}" stroke-width="2"/><path d="M${gx - 3} ${y + 78} L${gx - 2} ${y + 70} H${gx + 2} L${gx + 3} ${y + 78}Z" fill="#a8703f" stroke="${I}" stroke-width="1.6"/>
            <g transform="translate(${gx} ${gy}) rotate(-20)">
              <path d="M0 -27 A27 27 0 0 1 0 27" fill="none" stroke="${I}" stroke-width="6"/><path d="M0 -27 A27 27 0 0 1 0 27" fill="none" stroke="#e0b84a" stroke-width="3"/>
              <clipPath id="hglc"><circle r="21"/></clipPath>
              <circle r="21" fill="#4fa6f0"/>
              <g clip-path="url(#hglc)"><g class="hgl-land" fill="#5fbf4a" stroke="#2e7d4a" stroke-width="1">${[0, 70, 140, 210].map(land).join('')}</g>
                ${[-12, -4, 4, 12].map((ly) => `<ellipse cx="0" cy="${ly}" rx="${n(Math.sqrt(441 - ly * ly))}" ry="3" fill="none" stroke="#fff" stroke-width=".7" opacity=".16"/>`).join('')}<ellipse rx="9" ry="21" fill="none" stroke="#fff" stroke-width=".7" opacity=".14"/><path d="M0 -21 V21" stroke="#fff" stroke-width=".7" opacity=".14"/>
                <path d="M2 -21 A21 21 0 0 1 2 21 A14 21 0 0 0 2 -21Z" fill="#2b2a5a" opacity=".22"/><ellipse cx="-8" cy="-10" rx="6" ry="3.6" fill="#fff" opacity=".5" transform="rotate(-35 -8 -10)"/></g>
              <circle r="21" fill="none" stroke="${I}" stroke-width="2"/>${[-27, 27].map((py) => `<circle cy="${py}" r="2.6" fill="#e0b84a" stroke="${I}" stroke-width="1.2"/>`).join('')}
            </g></g>`;
        }
        if (r === 2) o += plant(x + 30, y + 80 - 13, 0.55);
        if (r === 3) o += `${R(x + 10, y + 30, 50, 50, '#c98d4e', 3, 1.8)}<rect x="${x + 16}" y="${y + 36}" width="38" height="38" fill="#ffe3a3"/><circle cx="${x + 35}" cy="${y + 52}" r="9" fill="#f6c49c"/><path d="M${x + 22} ${y + 74} q13 -16 26 0" fill="#7fc8ff"/>`;
        if (r === 4) o += `${R(x + 4, y + 44, 70, 36, '#ff8fbf', 4, 1.8)}<path d="M${x + 4} ${y + 56} h70" stroke="#fff" stroke-width="2"/>`;
      });
      o += sh(570, F - 470, 220, 470, 4);
      const bc = o;
      o = '';
      // the sofa: rolled arms with piping, three back cushions (tufted), three seat cushions, wooden feet, cushions, a knitted throw
      const SX = 330, SY = F - 196, SW = 250;
      o += `<ellipse cx="${SX + SW / 2}" cy="${F + 2}" rx="${SW / 2 + 30}" ry="9" fill="#3a2463" opacity=".2"/>`;
      o += R(SX + 6, SY, SW - 12, 120, '#3f7fc8', 22);
      [0, 1, 2].forEach((k) => { const bx = SX + 22 + k * 70; o += `${R(bx, SY + 12, 68, 96, '#5f9be0', 16, 2.4)}${[0, 1].map((j) => `<circle cx="${bx + 34}" cy="${SY + 40 + j * 36}" r="3" fill="#2f6fb8"/><path d="M${bx + 22} ${SY + 32 + j * 36} L${bx + 34} ${SY + 40 + j * 36} L${bx + 46} ${SY + 32 + j * 36}" stroke="#4a88d0" stroke-width="1.6" fill="none"/>`).join('')}`; });
      [0, 1, 2].forEach((k) => (o += `${R(SX + 20 + k * 72, SY + 104, 72, 44, '#6aa6ea', 12, 2.4)}<path d="M${SX + 26 + k * 72} ${SY + 112} H${SX + 86 + k * 72}" stroke="#9cc6f4" stroke-width="2.4"/>`));
      o += R(SX + 4, SY + 140, SW - 8, 30, '#3f7fc8', 8);
      [[SX - 14, -1], [SX + SW - 30, 1]].forEach(([ax]) => { o += `${R(ax, SY + 60, 44, 110, '#3f7fc8', 16)}<ellipse cx="${ax + 22}" cy="${SY + 62}" rx="22" ry="12" fill="#5f9be0" stroke="${I}" stroke-width="2.4"/><ellipse cx="${ax + 22}" cy="${SY + 62}" rx="10" ry="5" fill="none" stroke="#2f6fb8" stroke-width="2"/>`; });
      o += `${R(SX + 6, F - 24, 14, 24, '#6b4426', 3, 2)}${R(SX + SW - 20, F - 24, 14, 24, '#6b4426', 3, 2)}`;
      o += `<path d="M${SX + 36} ${SY + 98} q6 -36 40 -40 q20 18 6 48z" fill="#ffd23f" stroke="${I}" stroke-width="2.4"/><circle cx="${SX + 60}" cy="${SY + 84}" r="6" fill="#ff8a3d"/><path d="M${SX + 178} ${SY + 98} q6 -40 44 -40 q16 22 0 48z" fill="#ff8fbf" stroke="${I}" stroke-width="2.4"/><path d="M${SX + 190} ${SY + 80} l22 -6 M${SX + 192} ${SY + 92} l22 -6" stroke="#fff" stroke-width="2.4"/>`;
      o += `<path d="M${SX + 150} ${SY + 8} q20 -6 44 2 v120 q-22 6 -44 -2z" fill="#f2e6c8" stroke="${I}" stroke-width="2.4"/>${[0, 1, 2, 3, 4].map((k) => `<path d="M${SX + 152} ${SY + 24 + k * 22} q20 -6 40 2" stroke="#d9c49a" stroke-width="2" fill="none"/>`).join('')}${[0, 1, 2, 3].map((k) => `<path d="M${SX + 156 + k * 10} ${SY + 128} v10" stroke="#d9c49a" stroke-width="2"/>`).join('')}`;
      o += sh(SX - 14, SY, SW + 28, 170, 16);
      const sofa = o;
      o = '';
      // a rug, a little side table with a lamp
      o += `<rect x="320" y="${F + 12}" width="290" height="36" rx="10" fill="#b3473f" stroke="${I}" stroke-width="3"/><rect x="334" y="${F + 18}" width="262" height="24" rx="6" fill="none" stroke="#ffd23f" stroke-width="3" stroke-dasharray="10 5"/><path d="M445 ${F + 30} l20 -10 l20 10 l-20 10z" fill="#ffd23f"/>`;
      LIGHTS.push([X8 + 185, F - 70, 70]);
      g += `${windowC(X8 + 380, 214, 140, 150)}${lswitch(X8 + 350, FB - 250)}${pendant(X8 + 450, 150)}<g transform="translate(${X8} 0)">${hx('fireplace', fire, 'glow')}${hx('bookcase', bc, 'nudge')}${hx('rug', o, 'nudge')}${hx('sofa', sofa, 'squish')}</g>`;
    }
    sec(-1);
    {
    // (v2.15.0) MY HOUSE AS A DOLLHOUSE: two floors, seen from the middle of the house (one vanishing point, VP). Each
    // room's drawing above (a strip room, whole, a little smaller the further out it is) is the back wall of its box; the
    // box's ceiling and floor go back to it, and the one side wall you see: left of the foyer a room's left wall, right
    // of it its right wall: a door in it to the next room (shut, open as the explorer goes through), or a window outside.
    // The foyer (the hall as it was: the front door, the sticks, the bags) has the stairs going straight in and up, to
    // the loft (two armchairs, the easel). Behind it all the backyard (My Tree), seen through every window (.hyp).
    const lp = (a, b, t) => a + (b - a) * t,
      q4 = (v) => Math.round(v * 1e4) / 1e4,
      P = (pts, f, ex = '') => `<path d="M${pts.map((p) => n(p[0]) + ' ' + n(p[1])).join(' L')} Z" fill="${f}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"${ex}/>`;
    const { AT, AB, OT, OB, FW, MX, HW, Yu, Yg, WW, WH, VP, COL, AREAS, XF, STAIRS } = HOUSE;
    const YA = houseYardArt(o),
      yard = YA.base;
    // (v2.15.3: no parallax, no live drawing in every window, it was slow: one picture of the backyard, put in by the
    // game once it's made, o.yardPic; until then the window's sky)
    const YARD = `<image class="hyimg" x="${YARD_PIC.x}" y="${YARD_PIC.y}" width="${YARD_PIC.w}" height="${YARD_PIC.h}" preserveAspectRatio="none"${o.yardPic ? ` href="${o.yardPic}"` : ''}/>`;
    // a window's view (in a room's drawing): the backyard, where the window is in the house
    // (upstairs, looking down on it: the backyard a little higher in the window, its hills and My Tree in view)
    const UPV = `<g transform="translate(0 ${-Math.round((Yg - Yu) * 0.75)})">${YARD}</g>`;
    const view = (z, x, y, wd, ht) => {
      const { s, tx, ty } = XF[z];
      return `<svg x="${x}" y="${y}" width="${wd}" height="${ht}" viewBox="${x} ${y} ${wd} ${ht}" pointer-events="none"><g transform="matrix(${q4(1 / s)} 0 0 ${q4(1 / s)} ${q4(-tx / s)} ${q4(-ty / s)})">${AREAS.find((a) => a.z === z).fl ? UPV : YARD}</g></svg>`;
    };
    // each room's drawing: its background, its light (behind the furniture, v2.14.10), what's in it, the views
    const ROOM = {};
    for (let i = 0; i < NZ; i++) {
      const lamps = LAMPS.filter(([x]) => zOf(x) === i),
        lights = LIGHTS.filter(([x]) => zOf(x) === i),
        lit = `<g class="hrlit" data-z="${i}" pointer-events="none"><ellipse cx="${i * ZW + ZW / 2}" cy="${FL - 200}" rx="${ZW * 0.6}" ry="420" fill="url(#hroom)"/>${lamps.map(([x, y]) => `<path d="M${x - 34} ${y + 4} L${x - 170} ${FF} H${x + 170} L${x + 34} ${y + 4}Z" fill="url(#hcone)"/><ellipse cx="${x}" cy="${y + 6}" rx="74" ry="58" fill="url(#hglow)"/>`).join('')}${lights.map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.7}" ry="${r * 1.5}" fill="url(#hglow)"/>`).join('')}</g>`;
      ROOM[i] = (bgFor(i).replace(`<!--HLIT${i}-->`, lit) + SEC[i]).replace(/<!--W([-\d.]+)\|([-\d.]+)\|([-\d.]+)\|([-\d.]+)-->/g, (m, x, y, wd, ht) => view(i, +x, +y, +wd, +ht));
    }
    houseLast = { rooms: ROOM, defs }; // (v2.15.4: the rooms as drawn, for the backyard's glass door and window)
    let clips = AREAS.filter((a) => a.col !== 'F')
      .map((a) => { const f = XF[a.z]; return `<clipPath id="hc${a.z}"><rect x="${n(f.bx)}" y="${n(f.by)}" width="${n(ZW * f.s)}" height="${n((AB - AT) * f.s)}"/></clipPath>`; })
      .join('');
    clips += `<clipPath id="hc0"><rect x="${COL.F + 40}" y="${Yg + AT}" width="820" height="${AB - AT}"/></clipPath>`;
    const roomG = (z) => `<g clip-path="url(#hc${z})"><g transform="matrix(${q4(XF[z].s)} 0 0 ${q4(XF[z].s)} ${n(XF[z].tx)} ${n(XF[z].ty)})">${ROOM[z]}</g></g>`;
    // the doors in the side walls, in perspective, panelled like the front door (a knob, hinges, a casing): shut, or open
    // (swung into the room) while the explorer goes through (.hdoor.open)
    const casing = (a0, b0, b1, a1) => { const d = `M${n(a1[0])} ${n(a1[1])} V${n(a0[1])} L${n(b0[0])} ${n(b0[1])} V${n(b1[1])}`; return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="16" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fffaf0" stroke-width="11" stroke-linejoin="round"/>`; };
    const dknob = (k) => `<rect x="${n(k[0] - 4)}" y="${n(k[1] - 12)}" width="8" height="24" rx="3" fill="#e0b84a" stroke="${INK}" stroke-width="1.6"/><circle cx="${n(k[0])}" cy="${n(k[1] - 2)}" r="5" fill="#e0b84a" stroke="${INK}" stroke-width="2"/>`;
    const hinge = (h) => `<rect x="${n(h[0] - 3)}" y="${n(h[1] - 10)}" width="6" height="20" rx="2" fill="#c9a24a" stroke="${INK}" stroke-width="1.4"/>`;
    const dpanels = (Q, u0, u1) => [[0.06, 0.42], [0.5, 0.94]].map(([v0, v1]) => { const p = [Q(u0, v0), Q(u1, v0), Q(u1, v1), Q(u0, v1)]; return P(p, '#bd8650', ' stroke-width="1.8"') + `<path d="M${p[3].map(n).join(' ')} L${p[0].map(n).join(' ')} L${p[1].map(n).join(' ')}" fill="none" stroke="#d9a56c" stroke-width="2"/>`; }).join('');
    const doorShut = (a0, b0, b1, a1) => {
      const Q = (u, v) => [lp(lp(a0[0], b0[0], u), lp(a1[0], b1[0], u), v), lp(lp(a0[1], b0[1], u), lp(a1[1], b1[1], u), v)];
      return casing(a0, b0, b1, a1) + P([a0, b0, b1, a1], '#b07a45') + dpanels(Q, 0.16, 0.84) + dknob(Q(0.1, 0.47)) + [0.12, 0.86].map((v) => hinge(Q(0.98, v))).join('');
    };
    // (v2.16.7) through the open door, the next room: its wall's colour, its floorboards, a skirting board, a little shade
    // (it was a dark hole)
    // (v2.16.8) the next room's own wall: its wallpaper and its wainscot, a little in shadow (one flat colour and a strip
    // of floor read as somewhere else)
    const peekV = (a0, b0, b1, a1, z) => {
      const Qd = (u, v) => [lp(lp(a0[0], b0[0], u), lp(a1[0], b1[0], u), v), lp(lp(a0[1], b0[1], u), lp(a1[1], b1[1], u), v)],
        wp = WALL[z] ? (z === 4 ? 'url(#htiles)' : `url(#hwp${z})`) : '#f6ecd8',
        wn = WALL[z] ? WALL[z][1] : '#e8d8b8';
      return P([a0, b0, b1, a1], wp, ' stroke="none"') + (z === 4 ? '' : P([Qd(0, 0.62), Qd(1, 0.62), b1, a1], wn, ' stroke="none"') + `<path d="M${Qd(0, 0.62).map(n).join(' ')} L${Qd(1, 0.62).map(n).join(' ')}" stroke="#fffaf0" stroke-width="6"/>`) + P([a0, b0, b1, a1], '#3a2463', ' stroke="none" opacity=".14"');
    };
    const door3 = (a0, b0, b1, a1, side, peek, noLeaf) => {
      const sw = -side * 52,
        Q = (u, v) => [lp(b0[0], b0[0] + sw, u), lp(lp(b0[1], b0[1] - 16, u), lp(b1[1], b1[1] + 14, u), v)];
      const frame = (peek === null ? '' : peekV(a0, b0, b1, a1, peek)) + P([b0, b1, [b1[0] - side * 10, b1[1] - 6], [b0[0] - side * 10, b0[1] + 6]], '#4a3a40', ' stroke-width="1.6"') + casing(a0, b0, b1, a1) + `<path d="M${n(a1[0] + side * 3)} ${n(a1[1])} V${n(a0[1] + 5)} L${n(b0[0] - side * 2)} ${n(b0[1] + 4)}" fill="none" stroke="#e6d8bf" stroke-width="2.4"/>`;
      if (noLeaf) return frame; // (v2.16.14)
      return frame + P([Q(0, 0), Q(1, 0), Q(1, 1), Q(0, 1)], '#b07a45') + `<path d="M${Q(0.5, 0.05).map(n).join(' ')} L${Q(0.5, 0.95).map(n).join(' ')}" stroke="#a06a3a" stroke-width="1.4" opacity=".7"/>` + dpanels(Q, 0.2, 0.8) + dknob(Q(0.86, 0.46)) + [0.12, 0.86].map((v) => hinge(Q(0.02, v))).join('');
    };
    // (v2.16.7) data-cx, data-cy: the doorway's foot, where the explorer goes through
    const hdoor = (x, fl, a0, b0, b1, a1, side, peek) => `<g class="hdoor" data-door="${n(x)}" data-fl="${fl}" data-cx="${n((a1[0] + b1[0]) / 2)}" data-cy="${n((a1[1] + b1[1]) / 2)}" pointer-events="none"><g class="hd-shut">${doorShut(a0, b0, b1, a1)}</g><g class="hd-open">${door3(a0, b0, b1, a1, side, peek)}</g></g>`;
    // the room on a door's other side: its wall colour
    const peekOf = (fl, col) => { const a = AREAS.find((q) => q.fl === fl && q.col === col); return a ? a.z : -1; };
    // (v2.16.8) what's drawn over the explorer: each side wall with its door open (shown while they go through it: .x)
    const TOPW = [];
    let PROJ = null; // (v2.16.12) the bedroom's box and stencil for the star projector's light
    // a room's box: its drawing as the back wall, the ceiling, the floor and the side wall going back to it (its rail,
    // skirting and cornice), a door in it (the inner rooms) or a window (the outer)
    const roomBox = (a) => {
      const { s, bx, by, bx1 } = XF[a.z],
        { x0, x1, y0, side } = a,
        bb = y0 + OB,
        fl = bb - (AB - 740) * s,
        fx = side < 0 ? x0 : x1,
        bxs = side < 0 ? bx : bx1;
      let r = roomG(a.z);
      r += P([[x0, y0 + OT], [x1, y0 + OT], [side < 0 ? x1 : bx1, by], [side < 0 ? bx : x0, by]], '#f6efe2');
      r += P([[fx, bb], [bxs, bb], [bxs, fl]], 'url(#hplanks)', ' stroke="none"');
      const sideW = P([[fx, y0 + OT], [bxs, by], [bxs, fl], [fx, bb]], WALL[a.z][1]);
      r += sideW;
      const railsAt = r.length;
      r += `<path d="M${fx} ${bb - 196} L${n(bxs)} ${n(fl - 190 * s)}" stroke="#fffaf0" stroke-width="7"/><path d="M${fx} ${bb - 9} L${n(bxs)} ${n(fl - 6 * s)}" stroke="#fffaf0" stroke-width="${n(14 * s)}"/><path d="M${fx} ${bb} L${n(bxs)} ${n(fl)}" stroke="${INK}" stroke-width="2.4"/><path d="M${fx} ${y0 + OT + 8} L${n(bxs)} ${n(by + 6)}" stroke="#fffaf0" stroke-width="10"/>`;
      const pt = (t, f) => [lp(fx, bxs, t), lp(lp(y0 + OT, by, t), lp(bb, fl, t), f)];
      if (a.col === 'L1' || a.col === 'R1') {
        r += hdoor(fx, a.fl, pt(0.2, 0.36), pt(0.85, 0.36), pt(0.85, 1), pt(0.2, 1), side, peekOf(a.fl, a.col === 'L1' ? 'L2' : 'R2'));
        // (the top copy: the side wall with its doorway cut out, its rails, the door open, the doorway left clear)
        const dq = [pt(0.2, 0.36), pt(0.85, 0.36), pt(0.85, 1), pt(0.2, 1)],
          wq = [[fx, y0 + OT], [bxs, by], [bxs, fl], [fx, bb]],
          rails = r.slice(railsAt, r.indexOf('<g class="hdoor"', railsAt));
        // (v2.16.15) only the wall nearer than the doorway: the rest is deeper in the room than they are as they go through
        const fq = `M${[pt(0, 0), pt(0.2, 0), pt(0.2, 1), pt(0, 1)].map((q) => q.map(n).join(' ')).join(' L')}Z`;
        TOPW.push(`<g class="hwtop" data-door="${n(fx)}" data-fl="${a.fl}" data-z="${a.z}"><path d="${fq}" fill="${WALL[a.z][1]}" stroke="none"/><g clip-path="url(#hwc${a.z})">${rails}</g><clipPath id="hwc${a.z}"><path d="${fq}"/></clipPath><path d="M${pt(0, 0).map(n).join(' ')} L${pt(0.2, 0).map(n).join(' ')} M${pt(0, 1).map(n).join(' ')} L${pt(0.2, 1).map(n).join(' ')}" stroke="${INK}" stroke-width="3"/></g>`); // (v2.16.15: no frame either: its near post was a white band they walked behind)
        if (a.z === 1) { const m = pt(0.525, 0.25); r += duaMark('bathdoor', n(m[0]), n(m[1])); } // (the bathroom's door: its duʿā)
      } else {
        const a0 = pt(0.25, 0.25), a1 = pt(0.25, 0.6), b0 = pt(0.75, 0.25), b1 = pt(0.75, 0.6);
        r += casing(a0, b0, b1, a1).replace(/stroke-width="16"/, 'stroke-width="14"') + P([a0, b0, b1, a1], night ? '#2a3570' : '#bfe6ff') + `<path d="M${n((a0[0] + b0[0]) / 2)} ${n((a0[1] + b0[1]) / 2)} L${n((a1[0] + b1[0]) / 2)} ${n((a1[1] + b1[1]) / 2)}" stroke="#fffaf0" stroke-width="6"/>`;
        // (v2.15.4) its roller blind, in perspective: rolled up, or down (tap)
        const bl = (f) => [pt(0.25, 0.25), pt(0.75, 0.25), pt(0.75, f), pt(0.25, f)];
        r += hx('curtain', `${P(bl(0.62), 'transparent', ' stroke="none"')}<g class="cu-shut">${P(bl(0.6), '#f6e2b8', ' stroke-width="2.2"')}${[0.33, 0.41, 0.49].map((f) => `<path d="M${pt(0.25, f).map(n).join(' ')} L${pt(0.75, f).map(n).join(' ')}" stroke="#e2c994" stroke-width="1.6"/>`).join('')}${P([pt(0.22, 0.585), pt(0.78, 0.585), pt(0.78, 0.61), pt(0.22, 0.61)], '#c98d4e', ' stroke-width="1.8"')}</g><g class="cu-open">${P([pt(0.22, 0.235), pt(0.78, 0.235), pt(0.78, 0.275), pt(0.22, 0.275)], '#f6e2b8', ' stroke-width="2"')}</g>`, 'curtain', ` data-o="b" data-w="side${a.z}"`);
      }
      // (v2.16.12) the bedroom: where the star projector's light falls (its ceiling, its walls fading to the floor), with
      // everything in the room cut out (drawn black in a mask): an image for the light's own layer over the house
      if (a.z === 3) {
        const pd = (q) => 'M' + q.map((p) => p.map(n).join(' ')).join(' L') + 'Z',
          cp = [[x0, y0 + OT], [x1, y0 + OT], [side < 0 ? x1 : bx1, by], [side < 0 ? bx : x0, by]],
          wq = [[fx, y0 + OT], [bxs, by], [bxs, fl], [fx, bb]],
          wn = [pt(0.25, 0.25), pt(0.75, 0.25), pt(0.75, 0.6), pt(0.25, 0.6)],
          W = x1 - x0;
        PROJ = {
          x: x0,
          y: y0,
          w: W,
          h: OB,
          lens: HOUSE.at(3, ZW * 3 + 137, FB - 194),
          mask: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${W} ${OB}" width="${W}" height="${OB}" preserveAspectRatio="none"><defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><style>.k *{fill:#000 !important;stroke:#000 !important}</style><mask id="m" maskUnits="userSpaceOnUse" x="${x0}" y="${y0}" width="${W}" height="${OB}"><rect x="${x0}" y="${y0}" width="${W}" height="${OB}" fill="#000"/><path d="${pd(cp)}" fill="#fff"/><path d="${pd(wq)}" fill="url(#f)"/><rect x="${n(bx)}" y="${n(by)}" width="${n(bx1 - bx)}" height="${n(fl - by)}" fill="url(#f)"/><path d="${pd(wn)}" fill="#000"/><g class="k" transform="matrix(${q4(XF[3].s)} 0 0 ${q4(XF[3].s)} ${n(XF[3].tx)} ${n(XF[3].ty)})">${SEC[3]}</g></mask></defs><rect x="${x0}" y="${y0}" width="${W}" height="${OB}" fill="#fff" mask="url(#m)"/></svg>`,
        };
      }
      return r;
    };
    // the foyer: its paper both floors high, a dado of panels, the skirting, the floors; the hall (as it was) at the
    // back downstairs; a window onto My Tree upstairs; its side walls, a door in each, on both floors
    const fx0 = COL.F,
      fx1 = fx0 + FW,
      fd = (VP - fx0) * 0.05;
    let foyer = `<rect x="${fx0}" y="${Yu + OT}" width="${FW}" height="${Yg + OB - Yu - OT}" fill="url(#hwp0)"/>`;
    [Yu, Yg].forEach((y0) => {
      foyer += `${RF(fx0, y0 + 550, FW, 190, '#f3dfbd')}${[...Array(Math.floor(FW / 68)).keys()].map((k) => inset(fx0 + 14 + k * 68, y0 + 564, 58, 156, '#fdf1dc')).join('')}${R(fx0 - 2, y0 + 542, FW + 4, 10, '#fffaf0', 3, ' stroke-width="2"')}`;
      foyer += `<rect x="${fx0}" y="${y0 + 740}" width="${FW}" height="${OB - 740}" fill="url(#hplanks)"/><rect x="${fx0}" y="${y0 + 740}" width="${FW}" height="${OB - 740}" fill="url(#hfloorfade)"/>${R(fx0 - 4, y0 + 726, FW + 8, 18, '#fffaf0', 0, ' stroke-width="2.4"')}`;
    });
    foyer += `${R(fx0 + 860, Yg + AT, FW - 860, 18, '#fffaf0', 0, ' stroke-width="2.4"')}${R(fx0 - 4, Yu + OT, FW + 8, 18, '#fffaf0', 0, ' stroke-width="2.4"')}`;
    foyer += `<g class="hrlit" data-z="0" pointer-events="none"><ellipse cx="${fx0 + 1100}" cy="${Yg + 540}" rx="520" ry="420" fill="url(#hroom)"/></g><g class="hrlit" data-z="9" pointer-events="none"><ellipse cx="${fx0 + 640}" cy="${Yu + 540}" rx="720" ry="420" fill="url(#hroom)"/><path d="M${fx0 + 680} ${Yu + 530} L${fx0 + 560} ${Yu + 790} H${fx0 + 840} L${fx0 + 720} ${Yu + 530}Z" fill="url(#hcone)"/><ellipse cx="${fx0 + 700}" cy="${Yu + 510}" rx="80" ry="64" fill="url(#hglow)"/></g>`;
    foyer += roomG(0);
    // (v2.15.4) the loft's big window: curtains, as every window (the backyard through it, looking down)
    foyer += windowC(fx0 + 600, Yu + 200, 300, 340, '#9b82ff').replace(/<!--W([-\d.]+)\|([-\d.]+)\|([-\d.]+)\|([-\d.]+)-->/g, (m, x, y, wd, ht) => `<svg x="${x}" y="${y}" width="${wd}" height="${ht}" viewBox="${x} ${y} ${wd} ${ht}" pointer-events="none">${UPV}</svg>`);
    const fwall = (y0, fl) => {
      const by = y0 + OT + fd * 0.8,
        bb = y0 + 740;
      return [[fx0, fx0 + fd, -1], [fx1, fx1 - fd, 1]]
        .map(([xf, xb, sd]) => {
          const pt = (t, f) => [lp(xf, xb, t), lp(lp(y0 + OT, by, t), lp(y0 + OB, bb, t), f)];
          const wall = P([[xf, y0 + OT], [xb, by], [xb, bb], [xf, y0 + OB]], '#f3dfbd'),
            dp = [pt(0.05, 0.36), pt(0.95, 0.36), pt(0.95, 1), pt(0.05, 1)];
          const wq = [[xf, y0 + OT], [xb, by], [xb, bb], [xf, y0 + OB]];
          TOPW.push(`<g class="hwtop" data-door="${n(xf)}" data-fl="${fl}" data-z="${fl ? 9 : 0}"><path d="M${[pt(0, 0), pt(0.05, 0), pt(0.05, 1), pt(0, 1)].map((q) => q.map(n).join(' ')).join(' L')}Z" fill="#f3dfbd" stroke="none"/></g>`); // (v2.16.15: no frame either: its near post was a white band they walked behind)
          return wall + hdoor(xf, fl, ...dp, sd, peekOf(fl, sd < 0 ? 'L1' : 'R1'));
        })
        .join('');
    };
    // the stairs: one flight from the front of the foyer straight in and up, through the ceiling, coming up through an
    // opening at the back of the loft's floor (a railing either side of it)
    const { cx0, gF, cx1, uB, N, w0, w1 } = STAIRS;
  const st = [...Array(N + 1).keys()].map((k) => { const t = k / N, c = lp(cx0, cx1, t), wd = lp(w0, w1, t); return { t, y: lp(gF, uB, t), xl: c - wd / 2, xr: c + wd / 2, s: lp(1, 0.62, t) }; });
  const atY = (y) => { const t = (gF - y) / (gF - uB), c = lp(cx0, cx1, t), wd = lp(w0, w1, t); return [c - wd / 2, c + wd / 2, lp(1, 0.62, t)]; };
  let stairs = '';
  for (let k = N - 1; k >= 0; k--) { const a = st[k], b = st[k + 1], ry = (a.y - b.y) * 0.6; stairs += P([[a.xl, a.y], [a.xr, a.y], [a.xr, a.y - ry], [a.xl, a.y - ry]], '#a8703f', ' stroke-width="2"') + P([[a.xl, a.y - ry], [a.xr, a.y - ry], [b.xr, b.y], [b.xl, b.y]], '#d9a86c', ' stroke-width="2"') + `<path d="M${a.xl + 4} ${a.y - ry + 2} H${a.xr - 4}" stroke="#f0c48a" stroke-width="2"/>`; }
  const rail = (side) => { const pts = st.map((p) => [side < 0 ? p.xl : p.xr, p.y - 200 * p.s]); let o = `<path d="M${pts.map((q) => q.join(' ')).join(' L')}" fill="none" stroke="#2b2340" stroke-width="14" stroke-linecap="round"/><path d="M${pts.map((q) => q.join(' ')).join(' L')}" fill="none" stroke="#a8703f" stroke-width="9" stroke-linecap="round"/>`; st.forEach((p, k) => { if (k % 2 || k === N) return; const x = side < 0 ? p.xl : p.xr; o += `<path d="M${x} ${p.y - 4} V${p.y - 200 * p.s}" stroke="#2b2340" stroke-width="6"/><path d="M${x} ${p.y - 4} V${p.y - 200 * p.s}" stroke="#fffaf0" stroke-width="3"/>`; }); const p0 = st[0], x0 = side < 0 ? p0.xl : p0.xr; return o + `<rect x="${x0 - 12}" y="${p0.y - 240}" width="24" height="240" rx="4" fill="#a8703f" stroke="#2b2340" stroke-width="3"/><circle cx="${x0}" cy="${p0.y - 250}" r="14" fill="#e0b84a" stroke="#2b2340" stroke-width="3"/>`; };
  const [ol, or_] = atY(Yu + OB);
  let walk = `<rect x="${fx0}" y="${Yu + 740}" width="${FW}" height="${OB - 740}" fill="url(#hplanks)"/>` + P([[st[N].xl - 16, uB - 2], [st[N].xr + 16, uB - 2], [or_ + 16, Yu + OB], [ol - 16, Yu + OB]], '#2e2228');
  const upRail = (side) => { const xb = side < 0 ? st[N].xl - 16 : st[N].xr + 16, xf = side < 0 ? ol - 16 : or_ + 16; let o = ''; for (let k = 0; k <= 5; k++) { const x = lp(xf, xb, k / 5), y = lp(Yu + OB, uB, k / 5), hh = lp(200, 140, k / 5); o += `<path d="M${x} ${y} V${y - hh}" stroke="#2b2340" stroke-width="6"/><path d="M${x} ${y} V${y - hh}" stroke="#fffaf0" stroke-width="3"/>`; } o += `<path d="M${xf} ${Yu + OB - 200} L${xb} ${uB - 140}" stroke="#2b2340" stroke-width="14" stroke-linecap="round"/><path d="M${xf} ${Yu + OB - 200} L${xb} ${uB - 140}" stroke="#a8703f" stroke-width="9" stroke-linecap="round"/><rect x="${xf - 12}" y="${Yu + OB - 230}" width="24" height="230" rx="4" fill="#a8703f" stroke="#2b2340" stroke-width="3"/><circle cx="${xf}" cy="${Yu + OB - 238}" r="13" fill="#e0b84a" stroke="#2b2340" stroke-width="3"/>`; return o; };
    // the loft (the top of the stairs): two wingback armchairs either side of a little table, on a rug; a picture and a
    // shelf above; a floor lamp; the easel (tap it to draw: the drawing stays on it for now), a tin of crayons; plants
    const armchair = (AX, F, c1, c2, c3, pc, flip) => {
    const I = '#2b2340', W2 = 150, SY = F - 190;
    const R = (x, y, w2, h2, f, rx = 0, sw = 3) => `<rect x="${x}" y="${y}" width="${w2}" height="${h2}" rx="${rx}" fill="${f}" stroke="${I}" stroke-width="${sw}"/>`;
    let o = `<ellipse cx="${AX + W2 / 2}" cy="${F + 2}" rx="${W2 / 2 + 16}" ry="7" fill="#3a2463" opacity=".2"/>`;
    // the wingback: a high back with its wings, buttoned
    o += `<path d="M${AX + 14} ${SY + 110} V${SY + 26} Q${AX + 14} ${SY - 6} ${AX + 46} ${SY - 8} H${AX + W2 - 46} Q${AX + W2 - 14} ${SY - 6} ${AX + W2 - 14} ${SY + 26} V${SY + 110}Z" fill="${c1}" stroke="${I}" stroke-width="3"/>`;
    o += R(AX + 30, SY + 8, W2 - 60, 98, c2, 18, 2.4) + [[0.3, 0.32], [0.7, 0.32], [0.5, 0.6], [0.3, 0.86], [0.7, 0.86]].map(([u, v]) => `<circle cx="${AX + 30 + (W2 - 60) * u}" cy="${SY + 8 + 98 * v}" r="3" fill="${c1}"/>`).join('') + `<path d="M${AX + 39} ${SY + 39} L${AX + 75} ${SY + 67} L${AX + 111} ${SY + 39} M${AX + 39} ${SY + 92} L${AX + 75} ${SY + 67} L${AX + 111} ${SY + 92}" stroke="${c1}" stroke-width="1.4" fill="none" opacity=".7"/>`;
    // the seat cushion, the front rail, rolled arms with piping, turned legs
    o += `${R(AX + 22, SY + 104, W2 - 44, 40, c3, 12, 2.4)}<path d="M${AX + 30} ${SY + 112} H${AX + W2 - 30}" stroke="#fff" stroke-opacity=".5" stroke-width="2.4"/>${R(AX + 10, SY + 140, W2 - 20, 28, c1, 8)}`;
    [AX - 2, AX + W2 - 34].forEach((ax) => (o += `${R(ax, SY + 62, 36, 106, c1, 14)}<ellipse cx="${ax + 18}" cy="${SY + 64}" rx="18" ry="11" fill="${c2}" stroke="${I}" stroke-width="2.4"/><ellipse cx="${ax + 18}" cy="${SY + 64}" rx="8" ry="4.6" fill="none" stroke="${c1}" stroke-width="2"/>`));
    o += [AX + 16, AX + W2 - 28].map((lx) => `<path d="M${lx} ${F - 22} h12 l-2 22 h-8z" fill="#6b4426" stroke="${I}" stroke-width="2"/><circle cx="${lx + 6}" cy="${F - 18}" r="3" fill="#8a5a35"/>`).join('');
    // a cushion, and on one a little knitted throw
    o += `<path d="M${AX + (flip ? 84 : 38)} ${SY + 104} q6 -34 30 -38 q16 16 4 40z" fill="${pc}" stroke="${I}" stroke-width="2.4"/><circle cx="${AX + (flip ? 104 : 58)}" cy="${SY + 88}" r="4" fill="#fff" opacity=".6"/>`;
    if (flip) o += `<path d="M${AX + 26} ${SY + 100} q20 -6 40 2 v50 q-20 6 -40 -2z" fill="#f2e6c8" stroke="${I}" stroke-width="2"/>${[0, 1, 2].map((k) => `<path d="M${AX + 28} ${SY + 112 + k * 12} q18 -5 36 2" stroke="#d9c49a" stroke-width="1.8" fill="none"/>`).join('')}`;
    return o + `<rect x="${AX - 2}" y="${SY - 8}" width="${W2 + 4}" height="176" rx="18" fill="url(#hsheen)"/>`;
  };
    const Fy = Yu + 760,
      L0 = fx0 + 40,
      I = INK;
    let loft = '';
    loft += hx('picture', `<rect x="${L0 + 40}" y="${Yu + 330}" width="120" height="90" rx="4" fill="#c98d4e" stroke="${I}" stroke-width="3"/><rect x="${L0 + 50}" y="${Yu + 340}" width="100" height="70" fill="#bfe6ff"/><path d="M${L0 + 50} ${Yu + 410} l30 -30 l20 18 l18 -14 l32 26z" fill="#7bcf6a"/><circle cx="${L0 + 128}" cy="${Yu + 356}" r="8" fill="#ffd23f"/>`, 'swing');
    // (v2.15.5) the shelf over the armchairs, drawn like the house's: a board on brackets, books (tap: they hop), a
    // little plant (it can be watered)
    loft += `${shelf(L0 + 180, Yu + 400, 210)}${hx('books', books(L0 + 192, Yu + 400, [[16, 46, '#ef4b4b'], [14, 40, '#3d7be0'], [18, 50, '#3fae6a'], [13, 38, '#ffd23f'], [16, 44, '#9b82ff']]) + `<path d="M${L0 + 276} ${Yu + 400} l26 -40 l10 4 l-26 40z" fill="#ff8a3d" stroke="${INK}" stroke-width="2"/>`, 'hop')}${plant(L0 + 352, Yu + 385, 0.62)}`;
    // the rug, then the two sofas and the little table between them
    loft += hx('rug', `<rect x="${L0}" y="${Fy + 8}" width="640" height="40" rx="12" fill="#5a8fd8" stroke="${I}" stroke-width="3"/><rect x="${L0 + 14}" y="${Fy + 14}" width="612" height="28" rx="8" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="12 6"/>`, 'nudge');
    loft += hx('armchair', armchair(L0 + 90, Fy, '#c9653f', '#e0794a', '#f08a5a', '#ffd23f', false), 'squish');
    loft += hx('armchair', armchair(L0 + 392, Fy, '#2a7a4e', '#3fa86a', '#5fbf7a', '#ff8fbf', true), 'squish');
    loft += hx('ltable', `<ellipse cx="${L0 + 316}" cy="${Fy + 2}" rx="56" ry="7" fill="#3a2463" opacity=".2"/><rect x="${L0 + 262}" y="${Fy - 74}" width="108" height="16" rx="5" fill="#c98d4e" stroke="${I}" stroke-width="2.6"/><path d="M${L0 + 274} ${Fy - 58} v58 M${L0 + 358} ${Fy - 58} v58" stroke="${I}" stroke-width="8"/><path d="M${L0 + 274} ${Fy - 58} v58 M${L0 + 358} ${Fy - 58} v58" stroke="#a8703f" stroke-width="4"/><rect x="${L0 + 270}" y="${Fy - 30}" width="92" height="8" rx="3" fill="#a8703f" stroke="${I}" stroke-width="2"/>${[0, 1, 2].map((k) => `<rect x="${L0 + 282 + k * 6}" y="${Fy - 98 + k * 8}" width="40" height="8" rx="2" fill="${['#ef4b4b', '#3d7be0', '#ffd23f'][k]}" stroke="${I}" stroke-width="1.4"/>`).join('')}${plant(L0 + 344, Fy - 74 - 10, 0.42)}`, 'nudge');
    // a floor lamp
    loft += hx('floorlamp', `<path d="M${L0 + 660} ${Fy} v-230" stroke="${I}" stroke-width="7"/><path d="M${L0 + 660} ${Fy} v-230" stroke="#c9a24a" stroke-width="3"/><ellipse cx="${L0 + 660}" cy="${Fy - 2}" rx="26" ry="7" fill="#c9a24a" stroke="${I}" stroke-width="2.4"/><path d="M${L0 + 630} ${Fy - 230} l10 -50 h40 l10 50z" fill="#fff1c4" stroke="${I}" stroke-width="2.6"/>${[0, 1, 2, 3].map((k) => `<path d="M${L0 + 642 + k * 12} ${Fy - 232} l3 -46" stroke="#ead9a8" stroke-width="1.6"/>`).join('')}`, 'glow', ' data-z="9"');
    // the easel with its drawing (a child's house), its tray, a tin of crayons, a beanbag
    const E0 = fx0 + 1190;
    // (v2.15.3) the easel stands on three proper legs: flat boards splayed out, the back one behind, a hinge at the top,
    // a brace between the front two, rubber feet, its shadow on the floor
    const eleg = (xt, xb, w, c) => `<path d="M${xt - w / 2} ${Fy - 334} L${xb - w * 0.7} ${Fy - 4} H${xb + w * 0.7} L${xt + w / 2} ${Fy - 334}Z" fill="${c}" stroke="${I}" stroke-width="2.6" stroke-linejoin="round"/><path d="M${xt - w / 6} ${Fy - 326} L${xb - w * 0.2} ${Fy - 12}" stroke="#e0b07a" stroke-width="1.8" opacity=".8"/><rect x="${xb - w * 0.8 - 3}" y="${Fy - 8}" width="${w * 1.6 + 6}" height="10" rx="4" fill="#4a3a40" stroke="${I}" stroke-width="2"/>`;
    loft += hx('easel', `<ellipse cx="${E0 + 72}" cy="${Fy + 2}" rx="96" ry="8" fill="#3a2463" opacity=".2"/>${eleg(E0 + 74, E0 + 112, 12, '#a8703f')}<path d="M${E0 + 24} ${Fy - 92} L${E0 + 106} ${Fy - 60}" stroke="${I}" stroke-width="7" stroke-linecap="round"/><path d="M${E0 + 24} ${Fy - 92} L${E0 + 106} ${Fy - 60}" stroke="#8a5a35" stroke-width="3.4" stroke-linecap="round"/>${eleg(E0 + 64, E0 + 4, 16, '#c98d4e')}${eleg(E0 + 76, E0 + 138, 16, '#c98d4e')}<path d="M${E0 + 20} ${Fy - 74} H${E0 + 122}" stroke="${I}" stroke-width="8" stroke-linecap="round"/><path d="M${E0 + 20} ${Fy - 74} H${E0 + 122}" stroke="#c98d4e" stroke-width="4.4" stroke-linecap="round"/><rect x="${E0 + 58}" y="${Fy - 346}" width="24" height="18" rx="5" fill="#c9a24a" stroke="${I}" stroke-width="2.4"/><circle cx="${E0 + 70}" cy="${Fy - 337}" r="3" fill="${I}"/><rect x="${E0 + 4}" y="${Fy - 132}" width="132" height="14" rx="3" fill="#a8703f" stroke="${I}" stroke-width="2.4"/>${['#ef4b4b', '#ffd23f', '#3d7be0'].map((c, k) => `<rect x="${E0 + 16 + k * 18}" y="${Fy - 142}" width="14" height="10" rx="3" fill="${c}" stroke="${I}" stroke-width="1.4"/>`).join('')}` + `<g class="easel-pad"><rect x="${E0 + 10}" y="${Fy - 300}" width="120" height="166" rx="3" fill="#fffaf0" stroke="${I}" stroke-width="2.8"/>${[...Array(7).keys()].map((k) => `<circle cx="${E0 + 20 + k * 17}" cy="${Fy - 298}" r="3" fill="none" stroke="#9aa6b8" stroke-width="1.6"/>`).join('')}<g class="easel-def">${easelDef(E0, Fy)}</g><image class="easel-img" x="${E0 + 14}" y="${Fy - 290}" width="112" height="150" preserveAspectRatio="xMidYMid meet" href=""/></g>`, 'nudge');
    loft += hx('crayons', `<rect x="${E0 + 150}" y="${Fy - 34}" width="40" height="34" rx="4" fill="#7fc8ff" stroke="${I}" stroke-width="2.4"/>${['#ef4b4b', '#ffd23f', '#3fae6a', '#9b82ff'].map((c, k) => `<path d="M${E0 + 156 + k * 9} ${Fy - 34} v-18 l3 -6 l3 6 v18" fill="${c}" stroke="${I}" stroke-width="1.4"/>`).join('')}`, 'hop');
    loft += lswitch(fx0 + 480, Yu + 460).replace(/data-z="\d+"/, 'data-z="9"');
    // little plants about the house, in pots and a fern
    // little plants about the house (v2.15.6: all the house's own detailed pot plant)
    const plants = [plant(COL.L2 + 720, Yg + 780, 0.9), plant(COL.L1 + 760, Yg + 780, 1), plant(fx0 + 830, Yg + 780, 1), plant(COL.R1 + 80, Yg + 778, 1.1), plant(COL.R2 + 700, Yg + 778, 1.1), plant(COL.L2 + 760, Yu + 780, 0.9), plant(COL.L1 + 750, Yu + 780, 1), plant(fx0 + 1120, Yu + 780, 0.9), plant(fx0 + 1430, Yu + 778, 1.1), plant(COL.R1 + 80, Yu + 780, 0.9)].join('');
    // at night a room with its lights off stays dim (.hrdark), and lit, it's bright (css)
    const dark = AREAS.map((a) => `<rect class="hrdark" data-z="${a.z}" x="${a.x0}" y="${a.y0 + OT}" width="${a.x1 - a.x0}" height="${OB - OT}" fill="#1a1442" pointer-events="none"/>`).join('');
    // cut through: the roof's base, the floor between, the outside walls and the walls between rooms
    const cutH = (y, h) => `<rect x="${MX - 24}" y="${y}" width="${HW + 48}" height="${h}" fill="#7a5a3e" stroke="${INK}" stroke-width="3"/>`;
    const cutV = (x) => `<rect x="${x - 20}" y="${Yu + 30}" width="40" height="${Yg + OB - Yu - 30}" fill="#5a4636" stroke="${INK}" stroke-width="2.4"/>${Ln(`M${x - 12} ${Yu + 40} V${Yg + OB - 8}`, '#7a6250', 2)}`;
    const cuts = `<g pointer-events="none">${cutH(Yu + 6, OT - 2)}${cutH(Yu + OB, Yg + OT - Yu - OB)}${[COL.L2, COL.L1, COL.F, COL.R1, COL.R2, MX + HW].map(cutV).join('')}${[...Array(Math.ceil(HW / 150)).keys()].map((k) => Ln(`M${MX + k * 150 + 30} ${Yu + OB + 14} h70`, '#664a32', 2)).join('')}</g>`;
    // the roof: shingles, a round window; the chimney (over the living room's fireplace), smoke by day
    const chx = n(HOUSE.at(8, ZW * 8 + 185, 0)[0]);
    const roof = `<path d="M${MX - 140} ${Yu + OT - 40} L${VP} ${Yu - 560} L${MX + HW + 140} ${Yu + OT - 40} Z" fill="#2fb8a8" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>${[...Array(8).keys()].map((r) => { const y = Yu - 470 + r * 64, half = ((y - Yu + 560) / (OT + 520)) * (HW / 2 + 140); return `<path d="M${n(VP - half + 30)} ${y} H${n(VP + half - 30)}" stroke="#1d8f83" stroke-width="5" stroke-dasharray="40 14"/>`; }).join('')}<circle cx="${VP}" cy="${Yu - 280}" r="84" fill="#fdf1dc" stroke="${INK}" stroke-width="7"/><circle cx="${VP}" cy="${Yu - 280}" r="58" fill="${night ? '#ffd36a' : '#bfe6ff'}" stroke="${INK}" stroke-width="5"/><path d="M${VP} ${Yu - 338} V${Yu - 222} M${VP - 58} ${Yu - 280} H${VP + 58}" stroke="#fffaf0" stroke-width="8"/>`;
    const chimney = `<rect x="${chx - 70}" y="${Yu - 470}" width="140" height="300" fill="#c0634a" stroke="${INK}" stroke-width="6"/>${[...Array(7).keys()].map((r) => `<path d="M${chx - 70} ${Yu - 430 + r * 40} H${chx + 70} M${chx + (r % 2 ? -20 : 20)} ${Yu - 470 + r * 40} V${Yu - 430 + r * 40}" stroke="#9a4a36" stroke-width="3"/>`).join('')}<rect x="${chx - 86}" y="${Yu - 490}" width="172" height="34" rx="5" fill="#a8503c" stroke="${INK}" stroke-width="5"/>${night ? '' : `<g class="hsmoke"><circle cx="${chx + 10}" cy="${Yu - 540}" r="34" fill="#fff" opacity=".85"/><circle cx="${chx + 50}" cy="${Yu - 600}" r="44" fill="#fff" opacity=".65"/><circle cx="${chx + 110}" cy="${Yu - 650}" r="34" fill="#fff" opacity=".45"/></g>`}`;
    // the stone base, the front steps, the lawn
    const base = `<rect x="${MX - 70}" y="${Yg + OB}" width="${HW + 140}" height="62" fill="#c9b79a" stroke="${INK}" stroke-width="4"/>${[...Array(Math.ceil((HW + 140) / 90)).keys()].map((k) => Ln(`M${MX - 40 + k * 90} ${Yg + OB + 8} V${Yg + OB + 54}`, '#a8977a', 2)).join('')}<path d="M${fx0 + 140} ${Yg + OB} H${fx0 + 400} L${fx0 + 430} ${Yg + OB + 62} H${fx0 + 110}Z" fill="#d8c8a8" stroke="${INK}" stroke-width="3"/><rect x="-10" y="${Yg + OB + 62}" width="${WW + 20}" height="${WH - Yg - OB - 52}" fill="${night ? '#2a5040' : '#7bcf6a'}"/>${[...Array(40).keys()].map((k) => { const x = 40 + ((k * 431) % (WW - 80)), y = Yg + OB + 100 + ((k * 197) % 120); return Ln(`M${x} ${y} q-4 -16 -10 -22 M${x} ${y} q2 -18 0 -28 M${x} ${y} q6 -14 12 -20`, night ? '#3f7a5a' : '#4caf50', 4); }).join('')}`;
    const rooms = AREAS.filter((a) => a.col !== 'F').map(roomBox).join('');
    // (v2.15.4: only the inside is shown, wall to wall, ceiling to floor: HOUSE.IN; no roof, sky or lawn)
    const IN = HOUSE.IN,
      fw0 = fwall(Yg, 0),
      fw1 = fwall(Yu, 1); // (before the top layer: their walls go in it too)
    // (v2.16.8) over the explorer: the walls' cut edges between rooms (always), and a side wall with its door while they
    // go through it (the explorer is drawn over the house, so it walked over walls and doors)
    houseLast.proj = PROJ;
    houseLast.top = `<svg class="lhq-art hs-top" viewBox="${IN.x} ${IN.y} ${IN.w} ${IN.h}" width="${IN.w}" height="${IN.h}" xmlns="http://www.w3.org/2000/svg" pointer-events="none" aria-hidden="true">${TOPW.join('')}${[COL.L1, COL.F, COL.R1, COL.R2].map(cutV).join('')}</svg>`;
    return `<svg class="lhq-art hsvg" viewBox="${IN.x} ${IN.y} ${IN.w} ${IN.h}" width="${IN.w}" height="${IN.h}" xmlns="http://www.w3.org/2000/svg" font-family="'Baloo 2',sans-serif"><defs>${defs}${clips}</defs>${foyer}${fw0}${walk}${loft}${fw1}${stairs}${rail(-1)}${rail(1)}${rooms}${plants}${dark}${cuts}${upRail(-1)}${upRail(1)}${duaMark('stairsup', n(st[0].xl - 36), n(gF - 276))}${duaMark('stairsdown', n(ol - 56), Yu + OB - 272)}${base}</svg>`;
    }
  }
  // (v2.14.9) the quilt over the explorer asleep in bed: drawn over them (the house's own quilt is under them), puffed
  // up where they lie, the same patchwork, a folded-back top edge
  function houseQuilt() {
    const { x: BX, top: BT, len: BL } = HOUSE.BED,
      x0 = BX + 100,
      y0 = BT - 150,
      w = BL - 100,
      h = 240,
      d = `M${BX + 112} ${BT - 6} C${BX + 116} ${BT - 70} ${BX + 150} ${BT - 132} ${BX + 214} ${BT - 130} C${BX + 274} ${BT - 128} ${BX + 296} ${BT - 70} ${BX + 336} ${BT - 32} C${BX + 366} ${BT - 14} ${BX + 420} ${BT - 14} ${BX + BL - 14} ${BT - 10} V${BT + 74} Q${BX + 300} ${BT + 86} ${BX + 116} ${BT + 74} Z`,
      edge = `M${BX + 112} ${BT - 6} C${BX + 116} ${BT - 70} ${BX + 150} ${BT - 132} ${BX + 214} ${BT - 130}`,
      cols = ['#9b82ff', '#ff8fbf', '#ffd23f', '#7fd8ff'];
    let patches = '';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) patches += `<rect x="${BX + 120 + c * 40}" y="${BT - 140 + r * 38}" width="36" height="34" rx="4" fill="${cols[(r + c) % 4]}" opacity=".85"/><rect x="${BX + 120 + c * 40}" y="${BT - 140 + r * 38}" width="36" height="34" rx="4" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="4 3"/>`;
    const { s: qs, tx: qtx, ty: qty } = HOUSE.XF[3]; // (v2.15.0: the bedroom's drawing, in the house)
    return `<svg class="hs-quilt lhq-art" viewBox="${x0} ${y0} ${w} ${h}" style="--qx:${n(qtx + x0 * qs)};--qy:${n(qty + y0 * qs)};--qw:${n(w * qs)};--qh:${n(h * qs)}" aria-hidden="true"><defs><clipPath id="hqclip"><path d="${d}"/></clipPath><linearGradient id="hqshade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#3a2463" stop-opacity=".2"/></linearGradient></defs><path d="${d}" fill="#7c5cf0"/><g clip-path="url(#hqclip)">${patches}<rect x="${BX + 100}" y="${BT - 160}" width="${BL}" height="250" fill="url(#hqshade)"/></g><path d="${d}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="${edge}" fill="none" stroke="${INK}" stroke-width="20" stroke-linecap="round"/><path d="${edge}" fill="none" stroke="#fffaf0" stroke-width="15" stroke-linecap="round"/><path d="${edge}" fill="none" stroke="#c9bfa8" stroke-width="1.6" stroke-dasharray="5 5"/></svg>`;
  }
  // the house from outside: a stone base, half-timbering, a shingled roof with a round window, a brick chimney, shuttered windows with flower boxes, a porch with lanterns and steps, ivy
  function cottage(night, glow) {
    const lit = night ? '#ffd36a' : '#bfe6ff';
    const shingles = [...Array(5).keys()].map((r) => [...Array(14).keys()].map((c) => { const y = 54 + r * 12, x0 = 110 - (y - 30) * 1.5, x1 = 110 + (y - 30) * 1.5, x = x0 + 6 + c * 12 + (r % 2) * 6; return x < x1 - 6 ? `<path d="M${x - 6} ${y} q6 8 12 0" fill="none" stroke="#1d8f83" stroke-width="2"/>` : ''; }).join('')).join('');
    const win = (x) => `<rect x="${x - 12}" y="98" width="12" height="40" rx="2" fill="#2fb8a8" stroke="${INK}" stroke-width="2.4"/><rect x="${x + 36}" y="98" width="12" height="40" rx="2" fill="#2fb8a8" stroke="${INK}" stroke-width="2.4"/><path d="M${x - 9} 104h6M${x - 9} 112h6M${x - 9} 120h6M${x - 9} 128h6M${x + 39} 104h6M${x + 39} 112h6M${x + 39} 120h6M${x + 39} 128h6" stroke="#1d8f83" stroke-width="2"/>
      <rect x="${x}" y="98" width="36" height="40" rx="5" fill="${lit}" stroke="${INK}" stroke-width="3"/><path d="M${x + 18} 98V138M${x} 117H${x + 36}" stroke="#fffaf0" stroke-width="3.4"/>${night ? '' : `<path d="M${x + 5} 112 q4 -8 10 -9" stroke="#fff" stroke-width="2.4" fill="none"/>`}
      <rect x="${x - 4}" y="138" width="44" height="10" rx="3" fill="#a8703f" stroke="${INK}" stroke-width="2.4"/>${['#ff7aa8', '#ffd23f', '#b48cff', '#ff7aa8'].map((c, j) => `<path d="M${x + 2 + j * 11} 139 q-4 -8 2 -10" stroke="#3fae6a" stroke-width="2" fill="none"/><circle cx="${x + 5 + j * 11}" cy="134" r="4.4" fill="${c}" stroke="${INK}" stroke-width="1.4"/>`).join('')}`;
    return `<svg class="lhq-art lhq-cottage" viewBox="-6 -26 232 246" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
      <ellipse cx="110" cy="208" rx="108" ry="9" fill="#2b4a2a" opacity=".2"/>
      <rect x="146" y="16" width="24" height="46" fill="#c0634a" stroke="${INK}" stroke-width="3"/>${[24, 34, 44, 54].map((y, j) => `<path d="M146 ${y}H170M${j % 2 ? 158 : 152} ${y - 10}V${y}" stroke="#9a4a36" stroke-width="1.6"/>`).join('')}<rect x="142" y="10" width="32" height="9" rx="2" fill="#a8503c" stroke="${INK}" stroke-width="2.4"/>${night ? '' : '<g class="csmoke"><circle cx="160" cy="0" r="7" fill="#fff" opacity=".85"/><circle cx="170" cy="-12" r="9" fill="#fff" opacity=".65"/><circle cx="184" cy="-20" r="7" fill="#fff" opacity=".45"/></g>'}
      <rect x="24" y="86" width="172" height="104" fill="#fdf1dc" stroke="${INK}" stroke-width="3"/>
      <path d="M24 86H196M24 150H82M138 150H196M40 86V190M180 86V190M24 100L40 86M196 100L180 86" stroke="#a8703f" stroke-width="4"/>
      <path d="M4 96 L110 22 L216 96 Q214 104 204 100 L110 36 L16 100 Q6 104 4 96Z" fill="#2fb8a8" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/><path d="M16 92 L110 28 L204 92Z" fill="#2fb8a8"/>${shingles}<path d="M4 96 L110 22 L216 96" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/><path d="M100 26h20" stroke="#e0b84a" stroke-width="5" stroke-linecap="round"/>
      <circle cx="110" cy="62" r="13" fill="#fdf1dc" stroke="${INK}" stroke-width="3"/><circle cx="110" cy="62" r="8.5" fill="${lit}" stroke="${INK}" stroke-width="2"/><path d="M110 54V70M102 62H118" stroke="#fffaf0" stroke-width="2"/>
      ${win(48)}${win(136)}
      <rect x="18" y="186" width="184" height="16" rx="3" fill="#c9b79a" stroke="${INK}" stroke-width="2.6"/>${[30, 56, 82, 108, 134, 160, 186].map((x) => `<path d="M${x} 188 V200" stroke="#a8977a" stroke-width="1.6"/>`).join('')}
      <path d="M76 132 L110 112 L144 132Z" fill="#2fb8a8" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M82 132V186M138 132V186" stroke="#a8703f" stroke-width="5"/>
      <path d="M92 190 V154 Q110 136 128 154 V190Z" fill="${glow ? '#ffd36a' : '#8a5a35'}" stroke="${INK}" stroke-width="3"/>${glow ? '' : `<path d="M101 190V150M110 190V144M119 190V150" stroke="#6b4426" stroke-width="2"/><circle cx="121" cy="170" r="3" fill="#ffd23f" stroke="${INK}" stroke-width="1.4"/><path d="M104 152 q6 -6 12 0" fill="none" stroke="${INK}" stroke-width="2"/>`}
      <rect x="86" y="190" width="48" height="8" rx="2" fill="#d8c8a8" stroke="${INK}" stroke-width="2.4"/><rect x="80" y="198" width="60" height="8" rx="2" fill="#c9b79a" stroke="${INK}" stroke-width="2.4"/>
      ${[78, 142].map((x) => `<path d="M${x} 150 v-6" stroke="${INK}" stroke-width="2"/><rect x="${x - 5}" y="150" width="10" height="13" rx="2" fill="${night ? '#ffe38a' : '#fff3c4'}" stroke="${INK}" stroke-width="2"/>${night ? `<circle cx="${x}" cy="156" r="14" fill="#ffe38a" opacity=".35"/>` : ''}`).join('')}
      <path d="M26 190 Q20 160 30 140 Q24 120 34 100" fill="none" stroke="#3f9a44" stroke-width="3"/>${[[28, 176], [24, 160], [30, 146], [26, 130], [32, 114], [36, 102]].map(([x, y], j) => `<path d="M${x} ${y} q${j % 2 ? 8 : -8} -4 ${j % 2 ? 10 : -10} 4 q${j % 2 ? -6 : 6} 4 ${j % 2 ? -10 : 10} -4z" fill="#5fbf4a" stroke="${INK}" stroke-width="1.4"/>`).join('')}
      ${night ? '<ellipse cx="110" cy="150" rx="64" ry="44" fill="#ffd98a" opacity=".18"/>' : ''}</svg>`;
  }
  /* ---------- v2.15.0: THE BACKYARD, behind My House: My Tree's own world (its far hills, its ground with the sūrah
     flowers and the bushes, the tree, its buddies), a picket fence all round, grass, a bench, a birdbath, stepping
     stones, the garden tap on its post with a bucket and the watering can; rabbits and squirrels now and then ---------- */
  const ynum = (v) => Math.round(v * 10) / 10;
  // a watering can (lvl: how full, 0 to 1), its handle, spout and rose
  const wcan = (lvl = 0.6) => `<path d="M-22 -30 Q0 -52 22 -30" fill="none" stroke="${INK}" stroke-width="9"/><path d="M-22 -30 Q0 -52 22 -30" fill="none" stroke="#3fae6a" stroke-width="5"/><path d="M20 -14 L52 -40" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M20 -14 L52 -40" stroke="#3fae6a" stroke-width="5" stroke-linecap="round"/><ellipse cx="55" cy="-43" rx="7" ry="10" transform="rotate(-50 55 -43)" fill="#ffd23f" stroke="${INK}" stroke-width="2.4"/><rect x="-26" y="-30" width="50" height="46" rx="8" fill="#3fae6a" stroke="${INK}" stroke-width="3"/><g class="ywl" style="--l:${lvl}"><rect x="-20" y="-24" width="8" height="34" rx="3" fill="#7fd8ff"/></g><rect x="-22" y="-24" width="6" height="30" rx="3" fill="#fff" opacity=".35"/>`;
  // a picket, and a row of them along a rail (from x0,y0 to x1,y1; s their size)
  const ypk = (x, y, s) => `<path d="M${ynum(x)} ${ynum(y)} V${ynum(y - 15 * s)} l${ynum(2.6 * s)} ${ynum(-3.4 * s)} l${ynum(2.6 * s)} ${ynum(3.4 * s)} V${ynum(y)}Z" fill="#fffaf0" stroke="#a8977a" stroke-width="${ynum(0.9 * Math.max(1, s / 2))}"/>`;
  const yrow = (x0, y0, x1, y1, s, nn) => `<path d="M${ynum(x0)} ${ynum(y0 - 11 * s)} L${ynum(x1)} ${ynum(y1 - 11 * s)} M${ynum(x0)} ${ynum(y0 - 4 * s)} L${ynum(x1)} ${ynum(y1 - 4 * s)}" stroke="#e8dcc0" stroke-width="${ynum(2.6 * s)}"/>${[...Array(nn + 1).keys()].map((k) => ypk(x0 + ((x1 - x0) * k) / nn, y0 + ((y1 - y0) * k) / nn, s)).join('')}`;
  const ytuft = (x, y, s2, c) => `<path d="M${ynum(x - 4 * s2)} ${ynum(y)} q${ynum(s2)} ${ynum(-6 * s2)} ${ynum(-s2)} ${ynum(-11 * s2)} M${ynum(x)} ${ynum(y)} q0 ${ynum(-8 * s2)} ${ynum(s2)} ${ynum(-14 * s2)} M${ynum(x + 4 * s2)} ${ynum(y)} q${ynum(-s2)} ${ynum(-6 * s2)} ${ynum(2 * s2)} ${ynum(-10 * s2)}" stroke="${c}" stroke-width="${ynum(1.6 * s2)}" fill="none" stroke-linecap="round"/>`;
  // the bench: a slatted seat and back, curled iron arms and legs (s: its size)
  const ybench = (s) => `<g transform="scale(${s})"><ellipse cx="0" cy="2" rx="36" ry="4" fill="#2b4a2a" opacity=".2"/>${[0, 1, 2].map((k) => `<rect x="-32" y="${-34 + k * 6}" width="64" height="4.4" rx="2" fill="${k % 2 ? '#b8834a' : '#c98d4e'}" stroke="${INK}" stroke-width=".9"/>`).join('')}${[0, 1].map((k) => `<rect x="-32" y="${-14 + k * 5}" width="64" height="4.4" rx="2" fill="${k % 2 ? '#b8834a' : '#c98d4e'}" stroke="${INK}" stroke-width=".9"/>`).join('')}${[-1, 1].map((sd) => `<path d="M${sd * 34} -36 q${sd * 4} 10 0 22 q${sd * -4} 6 ${sd * -2} 14 M${sd * 30} -8 q${sd * 4} 4 ${sd * 2} 8 M${sd * 30} -4 v4 M${sd * 26} -4 v4" fill="none" stroke="#3a3a48" stroke-width="2.2" stroke-linecap="round"/><circle cx="${sd * 36}" cy="-28" r="2" fill="none" stroke="#3a3a48" stroke-width="1.4"/>`).join('')}</g>`;
  // the birdbath: a fluted pedestal on a base, a bowl of water, a bird on its rim
  const ybath = (s) => `<g transform="scale(${s})"><ellipse cx="0" cy="2" rx="18" ry="3.6" fill="#2b4a2a" opacity=".2"/><path d="M-11 0 h22 l-3 -5 h-16z" fill="#d6dbe6" stroke="${INK}" stroke-width="1.2"/><path d="M-5 -5 q-3 -10 0 -20 h10 q3 10 0 20z" fill="#e6ebf3" stroke="${INK}" stroke-width="1.2"/><path d="M-2 -6 v-18 M2 -6 v-18" stroke="#c9d2e3" stroke-width="1"/><path d="M-18 -26 q18 10 36 0 l-2 -4 h-32z" fill="#e6ebf3" stroke="${INK}" stroke-width="1.3"/><ellipse cx="0" cy="-30" rx="17" ry="3.6" fill="#7fd8ff" stroke="${INK}" stroke-width="1.1"/><path d="M-8 -30.5 q4 -1.6 8 0" stroke="#fff" stroke-width="1" fill="none"/><g class="ybird" transform="translate(12 -36)"><ellipse cx="0" cy="0" rx="5" ry="3.6" fill="#ff8a3d" stroke="${INK}" stroke-width=".9"/><circle cx="4" cy="-3" r="2.6" fill="#ff8a3d" stroke="${INK}" stroke-width=".9"/><path d="M6.4 -3 l2.4 .8 l-2.4 .8z" fill="#ffd23f"/><circle cx="4.6" cy="-3.4" r=".6" fill="${INK}"/></g></g>`;
  // the garden tap on its post (a brass spout, a red handle), the bucket beside it (s: its size)
  const ytap = (s, drip = true) => `<g transform="scale(${s})"><ellipse cx="6" cy="2" rx="22" ry="4" fill="#2b4a2a" opacity=".2"/><rect x="-4" y="-40" width="8" height="40" rx="2" fill="#a8703f" stroke="${INK}" stroke-width="1.2"/><rect x="-5" y="-43" width="10" height="5" rx="1.6" fill="#8a5a35" stroke="${INK}" stroke-width="1"/><path d="M4 -32 h7 q3 0 3 3 v4" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M4 -32 h7 q3 0 3 3 v4" fill="none" stroke="#e0b84a" stroke-width="2.4" stroke-linecap="round"/><circle class="ytap-h" cx="8" cy="-36" r="3" fill="#ef4b4b" stroke="${INK}" stroke-width=".9"/>${drip ? '<path class="ydrip" d="M14 -22 q-1 2 0 3 q1 -1 0 -3z" fill="#7fd8ff"/>' : ''}<path d="M20 0 l2 -9 h10 l2 9z" fill="#9aa6b8" stroke="${INK}" stroke-width="1"/><path d="M22 -9 q5 -5 10 0" fill="none" stroke="${INK}" stroke-width="1"/></g>`;
  const yprop = (k, x, y, sz, flip) => `<g transform="translate(${ynum(x)} ${ynum(y)})${flip ? ' scale(-1 1)' : ''}">${props[k].replace('<svg ', `<svg x="${ynum(-sz / 2)}" y="${-sz}" width="${sz}" height="${sz}" `)}</g>`;
  // the backyard on the map (behind the cottage, at the top of the home garden; T: the home garden's top; cx: the
  // middle): its lawn seen from above and in front; My Tree's world clipped to it (L: My Tree's layers, without their
  // taps); tap the lawn for the backyard, the tree for My Tree
  // (v2.15.5) a flowering shrub (s: its size), a clump of flowers, a garden swing (A-frame, ropes, a seat: the part that
  // swings is .yswing-s, round its top)
  const yshrub = (x, y, s, c = '#4fae3e', f = '#ff8fcf') => `<g class="yplant" transform="translate(${ynum(x)} ${ynum(y)}) scale(${s})"><ellipse cx="0" cy="2" rx="40" ry="6" fill="#2b4a2a" opacity=".2"/><path d="M-38 0 q-6 -24 14 -30 q4 -22 26 -18 q16 -14 30 4 q20 2 14 26 q6 14 -6 18z" fill="${c}" stroke="${INK}" stroke-width="2.4"/><path d="M-20 -24 q10 -6 20 0 M8 -30 q10 -4 16 4" stroke="${lt(c, 0.25)}" stroke-width="3" fill="none" stroke-linecap="round"/>${[[-28, -10], [-14, -26], [2, -34], [18, -30], [30, -16], [-20, -2], [-2, -14], [14, -6], [32, -2]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="4.2" fill="${f}" stroke="${INK}" stroke-width="1.2"/><circle cx="${a}" cy="${b}" r="1.5" fill="#ffd23f"/>`).join('')}</g>`;
  const yflowers = (x, y, s, cols = ['#ff7aa8', '#ffd23f', '#b48cff', '#ff8a3d']) => `<g class="yplant" transform="translate(${ynum(x)} ${ynum(y)}) scale(${s})">${[...Array(7).keys()].map((k) => { const fx = -24 + k * 8, fy = -14 - ((k * 7) % 3) * 6; return `<path d="M${fx} 0 q2 ${fy / 2} 0 ${fy}" stroke="#3f9a44" stroke-width="2" fill="none"/><circle cx="${fx}" cy="${fy}" r="4.4" fill="${cols[k % cols.length]}" stroke="${INK}" stroke-width="1.2"/><circle cx="${fx}" cy="${fy}" r="1.5" fill="#fff3c4"/>`; }).join('')}</g>`;
  const yswing = (seat = '') => `<ellipse cx="0" cy="4" rx="110" ry="10" fill="#2b4a2a" opacity=".2"/>${[-1, 1].map((sd) => `<path d="M${sd * 96} 0 L${sd * 70} -230 L${sd * 44} 0" fill="none" stroke="${INK}" stroke-width="13" stroke-linejoin="round"/><path d="M${sd * 96} 0 L${sd * 70} -230 L${sd * 44} 0" fill="none" stroke="#a8703f" stroke-width="8" stroke-linejoin="round"/><path d="M${sd * 86} -70 H${sd * 54}" stroke="${INK}" stroke-width="7"/><path d="M${sd * 86} -70 H${sd * 54}" stroke="#c98d4e" stroke-width="3.6"/>`).join('')}<rect x="-86" y="-240" width="172" height="18" rx="6" fill="#8a5a35" stroke="${INK}" stroke-width="3"/><path d="M-80 -236 H80" stroke="#c98d4e" stroke-width="2.4"/><g transform="translate(0 -222)"><g class="yswing-s"><g class="ysw-ropes"><path d="M-34 0 V170 M34 0 V170" stroke="#e8dcc0" stroke-width="4"/><path d="M-34 0 V170 M34 0 V170" stroke="#a8977a" stroke-width="1.4" stroke-dasharray="4 4"/></g><g class="ysw-seat"><rect x="-46" y="166" width="92" height="12" rx="4" fill="#c0634a" stroke="${INK}" stroke-width="2.6"/><path d="M-40 169 H40" stroke="#e0907a" stroke-width="2"/>${seat}</g></g>${[-34, 34].map((x) => `<circle cx="${x}" cy="0" r="4" fill="#9aa6b8" stroke="${INK}" stroke-width="1.6"/>`).join('')}</g>`;
  function backyard(cx, T, width, night, L, gcol = '#9fe08a') {
    const W = width,
      ct = T - 532, // (the cottage's top: 232 × 246 at cx)
      yb = ct + 103,
      yt = yb - 250,
      xl = Math.max(18, cx - 360),
      xr = Math.min(W - 18, cx + 360),
      ins = 34,
      oy = T - 1400;
    // (My Tree's far hills, no sky of their own: the map's sky behind, its ground from their foot down, map.js)
    // (v2.15.4) above them My Tree's own sky (the sun or the moon and stars, clouds drifting, birds), up to the map's top
    const skyTop = T - 1400,
      sky = `<svg x="0" y="${skyTop}" width="${W}" height="${yt + 12 - skyTop}" viewBox="-200 -260 800 ${606 + 260 - 140}" preserveAspectRatio="xMidYMax slice" style="overflow:hidden"><g class="tsvg">${L.sky}</g></svg>`; // (v2.16.7: clipped: on a wide screen its sky, scaled up, ran far below the frame as a pale band over the grass and the front garden)
    // (v2.16.7) the hills at the phone's size (their 400 high in 330), side by side across a wide screen, every other one
    // mirrored so their edges meet; one, scaled to the width, showed only its pale foot, a thick band over the grass
    const HK = 330 / 400,
      HW = 800 * HK,
      HN = Math.ceil(W / 2 / HW) + 1;
    const hills = sky + [...Array(HN * 2 + 1).keys()].map((j) => { const i = j - HN; return `<svg x="${ynum(cx - HW / 2 + i * HW)}" y="${yt - 300}" width="${ynum(HW)}" height="330" viewBox="-200 230 800 400" preserveAspectRatio="xMidYMax meet" style="overflow:hidden">${i % 2 ? `<g transform="translate(400 0) scale(-1 1)">${L.hills}</g>` : L.hills}</svg>`; }).join('');
    // (v2.15.5) no fences: grass all the way across, from the hills' foot (their colour there, by night a dark blue)
    // down into the map's own ground (fading into it behind the house)
    const gtop = night ? '#2f4268' : '#8fd07c',
      gmid = night ? '#3a5a4a' : '#7acb6a',
      gb = yb + 40; // (faded out behind the cottage's roof, above the front garden)
    const grass = `<defs><linearGradient id="mbgrass" gradientUnits="userSpaceOnUse" x1="0" y1="${yt + 4}" x2="0" y2="${gb}"><stop offset="0" stop-color="${gtop}"/><stop offset=".3" stop-color="${gmid}"/><stop offset=".78" stop-color="${gcol}"/><stop offset="1" stop-color="${gcol}" stop-opacity="0"/></linearGradient></defs><rect x="0" y="${yt + 4}" width="${W}" height="${gb - yt - 4}" fill="url(#mbgrass)"/>`;
    let g = '';
    const tw = 160,
      ty = yt + (yb - yt) * 0.44 - 820 * 0.4;
    g += `<defs><clipPath id="mbclip"><rect x="0" y="${yt - 400}" width="${W}" height="${yb - yt + 400}"/></clipPath></defs><g clip-path="url(#mbclip)"><svg x="${cx - tw / 2}" y="${ynum(ty)}" width="${tw}" height="${(tw * 900) / 400}" viewBox="0 -200 400 900" overflow="visible"><!--TREE--></svg></g>`;
    for (let k = 0; k < 80; k++) {
      const t = ((k * 37) % 100) / 100,
        u = ((k * 61) % 100) / 100,
        y = yt + 20 + u * (yb - yt - 30),
        x = 10 + t * (W - 20);
      if (Math.abs(x - cx) < 70 && y < yt + 170) continue; // (not over the tree's foot)
      g += ytuft(x, y, 0.7 + u * 0.5, k % 3 ? '#5fae4e' : '#4c9a3e');
    }
    // a rabbit and a squirrel running across now and then, from one side to the other (on the ground, behind things)
    g += `<g class="mb-run" style="--run:${W + 80}px"><g class="mb-hop">${yprop('meadow-rabbit', -40, yt + 196, 30)}</g></g><g class="mb-run b" style="--run:${-(W + 80)}px"><g class="mb-hop">${yprop('forest-squirrel', W + 40, yt + 120, 26, true)}</g></g>`;
    // shrubs and flowers about, the swing
    g += yshrub(xl + 26, yt + 40, 0.5) + yshrub(xr - 24, yt + 60, 0.55, '#3f9a35', '#e8434f') + yshrub(xl + 12, yb - 40, 0.6, '#4fae3e', '#b48cff') + yshrub(xr - 14, yb - 70, 0.5) + yshrub(cx + 120, yt + 30, 0.4, '#3f9a35', '#ffd23f');
    g += yflowers(xl + 150, yt + 214, 0.7) + yflowers(xr - 150, yt + 214, 0.7, ['#ff5d7a', '#fff3c4', '#ffb23d']) + yflowers(cx - 150, yt + 60, 0.6, ['#7fd8ff', '#ff8fcf', '#ffd23f']);
    g += `<g transform="translate(${xl + 70} ${yt + 96}) scale(.32)">${yswing()}</g>`;
    g += `<g transform="translate(${xl + 74} ${yt + 156})">${ybench(1)}</g><g transform="translate(${xr - 82} ${yt + 150})">${ybath(1)}</g>`;
    g += [...Array(6).keys()].map((k) => `<ellipse cx="${xr - 50 - k * 22}" cy="${yb - 14 - k * 16}" rx="9.5" ry="4.4" fill="#d8c8a8" stroke="#a8977a" stroke-width="1"/><path d="M${xr - 54 - k * 22} ${yb - 15 - k * 16} q3 -1.4 7 0" stroke="#efe4cc" stroke-width="1" fill="none"/>`).join('');
    g += `<g transform="translate(${xl + 52} ${yt + 226})">${ytap(1)}<g transform="translate(40 0) scale(.36)">${wcan(0.6)}</g></g>`;
    // the rabbits and squirrels: some about, one now and then running across
    g += yprop('meadow-rabbit', xl + 110, yt + 210, 34) + yprop('meadow-rabbit', xr - 110, yt + 100, 28, true) + yprop('forest-squirrel', cx + 70, yt + 120, 30, true) + yprop('forest-squirrel', xl + 70, yt + 4, 24);

    // the stepping stones round the side of the house
    g += `${[0, 1, 2, 3].map((k) => `<ellipse cx="${xr - 44 + (k % 2) * 6}" cy="${yb + 14 + k * 18}" rx="9" ry="4" fill="#d8c8a8" stroke="#a8977a" stroke-width="1"/>`).join('')}`;
    // (by night the backyard's own things a little darker and bluer, like My Tree's; its layers are already)
    g = nightTint(g, night).replace('<!--TREE-->', `${L.bushes}${L.flowers}<g class="mb-tree" data-act="tree" role="button" aria-label="My Tree">${L.tree}</g>${L.front}`);
    return `<svg class="lhq-art mback-svg${night ? ' night' : ''}" viewBox="0 ${oy} ${W} 1020" width="${W}" height="1020" xmlns="http://www.w3.org/2000/svg">${hills}<g class="mb-yard" data-act="yard" role="button" aria-label="The backyard">${grass}${g}</g></svg>`;
  }
  // the backyard, close up (its own screen): My Tree's world wide (its far hills, a fence along the back, its ground, a
  // fence down each side), the back of the house on the left (two floors, its back door, the tap on its wall), a
  // stepping-stone path, the birdbath, the bench, butterflies; the tree, its buddies; the front fence (GY: the lawn's
  // front, in My Tree's units)
  function yardScene(L, night, R2 = {}, top = -200) {
    // (v2.15.4: no fences: My Tree's own world, as in My Tree, just wider; R2: the dining room and the play corner, as
    // drawn in the house, seen through the glass door and the window upstairs)
    const GY = 640;
    // (v2.15.2) the back of the house, as the cottage is drawn: cream walls with half-timbering, a stone base, the
    // roof's teal shingles up to its ridge, the brick chimney; shuttered windows with flower boxes (lit by night), the
    // back door (planked, arched, a little window) on its step with a lantern, a gutter and downpipe, ivy climbing
    const HX0 = -800,
      HX1 = -440,
      WT = GY - 470,
      FLR = GY - 230,
      lit = night ? 'rgb(255,214,110)' : '#bfe6ff'; // (lit: kept bright by night, not tinted)
    let house = `<rect x="${HX0}" y="${WT}" width="${HX1 - HX0}" height="${GY + 40 - WT}" fill="#fdf1dc" stroke="${INK}" stroke-width="4"/>`;
    // the timbers: the top plate, the floor beam, the posts
    house += `<path d="M${HX0} ${WT + 12} H${HX1 - 6} M${HX0} ${FLR} H${HX1 - 6} M${HX1 - 14} ${WT + 6} V${GY - 10} M${HX0 + 220} ${WT + 6} V${FLR}" stroke="#a8703f" stroke-width="12" stroke-linecap="square"/><path d="M${HX0} ${WT + 8} H${HX1 - 6} M${HX0} ${FLR - 4} H${HX1 - 6}" stroke="#c98d4e" stroke-width="2.4"/>`;
    // the stone base
    house += `<rect x="${HX0}" y="${GY - 18}" width="${HX1 - HX0 + 6}" height="58" rx="4" fill="#c9b79a" stroke="${INK}" stroke-width="3"/>${[...Array(9).keys()].map((k) => `<path d="M${HX0 + 20 + k * 44 + (k % 2) * 10} ${GY - 18} v${k % 2 ? 28 : 58} M${HX0 + k * 44} ${GY + 10} h40" stroke="#a8977a" stroke-width="2"/>`).join('')}`;
    // windows: shutters (louvred), a sill, a flower box; lit by night
    const win = (x, y, inner) => {
      const sh = (sx) => `<rect x="${sx}" y="${y}" width="30" height="128" rx="3" fill="#2fb8a8" stroke="${INK}" stroke-width="3"/>${[...Array(7).keys()].map((k) => `<path d="M${sx + 5} ${y + 12 + k * 16} h20" stroke="#1d8f83" stroke-width="3"/>`).join('')}`;
      return `${sh(x - 36)}${sh(x + 116)}<rect x="${x - 6}" y="${y - 6}" width="122" height="140" rx="8" fill="#fffaf0" stroke="${INK}" stroke-width="3"/><rect x="${x}" y="${y}" width="110" height="128" rx="5" fill="${lit}" stroke="${INK}" stroke-width="3"/>${inner ? `<svg x="${x}" y="${y}" width="110" height="128" viewBox="${inner.vb}" preserveAspectRatio="xMidYMid slice">${inner.svg}</svg><rect x="${x}" y="${y}" width="110" height="128" rx="5" fill="none" stroke="${INK}" stroke-width="3"/>` : ''}${inner ? '' : night ? `<rect x="${x}" y="${y}" width="110" height="128" rx="5" fill="rgb(255,236,170)" opacity=".5"/>` : `<path d="M${x + 12} ${y + 50} q8 -20 26 -26" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>`}<path d="M${x + 55} ${y} V${y + 128} M${x} ${y + 62} H${x + 110}" stroke="#fffaf0" stroke-width="7"/>
        <rect x="${x - 14}" y="${y + 128}" width="138" height="14" rx="3" fill="#fffaf0" stroke="${INK}" stroke-width="2.6"/>${[0, 1, 2, 3, 4, 5].map((k) => `<path d="M${x + 2 + k * 21} ${y + 160} q-6 -12 2 -20" stroke="#3fae6a" stroke-width="3" fill="none"/><circle cx="${x + 6 + k * 21}" cy="${y + 140}" r="8" fill="${['#ff7aa8', '#ffd23f', '#b48cff', '#ff8a3d', '#7fd8ff', '#ff7aa8'][k]}" stroke="${INK}" stroke-width="1.6"/><circle cx="${x + 6 + k * 21}" cy="${y + 140}" r="2.6" fill="#ffd23f"/>`).join('')}<rect x="${x - 8}" y="${y + 146}" width="126" height="26" rx="4" fill="#a8703f" stroke="${INK}" stroke-width="2.6"/><path d="M${x - 4} ${y + 154} h118" stroke="#c98d4e" stroke-width="2"/>`;
    };
    house += win(HX0 + 76, WT + 70, R2.play); // (upstairs: the play corner, through its window)
    // a pot of lavender on the ground beside the step
    house += `<g transform="translate(${HX0 + 104} ${GY + 52}) scale(.58)"><ellipse cx="0" cy="4" rx="54" ry="8" fill="#3a2463" opacity=".2"/>${[...Array(9).keys()].map((k) => `<path d="M${-36 + k * 9} -60 q${(k - 4) * 2} -40 ${(k - 4) * 5} -78" stroke="#5a9a5a" stroke-width="3" fill="none"/>${[0, 1, 2, 3].map((j) => `<ellipse cx="${-36 + k * 9 + (k - 4) * (1 + j)}" cy="${-110 - j * 9 - (k % 3) * 6}" rx="4" ry="6" fill="#9b82ff" stroke="${INK}" stroke-width="1"/>`).join('')}`).join('')}<path d="M-44 -64 H44 L34 0 Q0 6 -34 0Z" fill="#e0794a" stroke="${INK}" stroke-width="3"/><rect x="-50" y="-74" width="100" height="16" rx="5" fill="#e0794a" stroke="${INK}" stroke-width="3"/><path d="M-30 -36 h60" stroke="#c9653f" stroke-width="3"/></g>`;
    // the roof: teal shingles from the eaves up to the ridge (off to the left), its verge board; the chimney
    const rx0 = HX1 + 40,
      ry0 = WT + 14,
      rTop = WT - 330,
      rx1 = rx0 - 330 * 1.25;
    house += `<defs><clipPath id="yroof"><path d="M${rx0} ${ry0} L${rx1} ${rTop} L${HX0 - 60} ${rTop} L${HX0 - 60} ${ry0}Z"/></clipPath></defs><rect x="${HX0 + 60}" y="${rTop - 40}" width="70" height="210" fill="#c0634a" stroke="${INK}" stroke-width="4"/>${[...Array(5).keys()].map((r) => `<path d="M${HX0 + 60} ${rTop - 10 + r * 34} H${HX0 + 130} M${HX0 + (r % 2 ? 84 : 104)} ${rTop - 40 + r * 34} V${rTop - 10 + r * 34}" stroke="#9a4a36" stroke-width="3"/>`).join('')}<rect x="${HX0 + 50}" y="${rTop - 56}" width="90" height="20" rx="4" fill="#a8503c" stroke="${INK}" stroke-width="4"/>`;
    house += `<path d="M${rx0} ${ry0} L${rx1} ${rTop} L${HX0 - 60} ${rTop} L${HX0 - 60} ${ry0}Z" fill="#2fb8a8"/><g clip-path="url(#yroof)">${[...Array(12).keys()].map((r) => `<path d="M${HX0 - 60} ${ry0 - 8 - r * 30} ${[...Array(16).keys()].map(() => 'q15 14 30 0').join(' ')}" fill="none" stroke="#1d8f83" stroke-width="3"/>`).join('')}</g><path d="M${HX0 - 60} ${ry0} H${rx0} L${rx1} ${rTop}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M${rx0 + 6} ${ry0 + 4} L${rx1 - 2} ${rTop - 8}" stroke="#a8703f" stroke-width="12" stroke-linecap="round"/><path d="M${rx0 + 6} ${ry0 + 4} L${rx1 - 2} ${rTop - 8}" stroke="${INK}" stroke-width="2" stroke-dasharray="0 0" opacity=".3"/>`;
    // the gutter and downpipe at the corner
    house += `<rect x="${HX0 - 10}" y="${ry0}" width="${HX1 - HX0 + 50}" height="12" rx="6" fill="#9aa6b8" stroke="${INK}" stroke-width="2.4"/><path d="M${HX1 + 22} ${ry0 + 10} V${GY + 14} q0 10 12 10" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M${HX1 + 22} ${ry0 + 10} V${GY + 14} q0 10 12 10" fill="none" stroke="#b8c2d2" stroke-width="8" stroke-linecap="round"/>`;
    // the sliding glass door (the dining room's, v2.15.3): the dining room seen through it (v2.15.4: the dining room
    // itself, as drawn in the house); its step; a lamp beside it
    const SX0 = HX1 - 222,
      SW = 196,
      ST = GY - 200,
      SB = GY + 10,
      inside = night ? 'rgb(255,222,170)' : '#f5d1c1';
    house += `<g class="ydoor" data-act="yin" role="button" aria-label="Into the house"><rect x="${SX0 - 12}" y="${ST - 12}" width="${SW + 24}" height="${SB - ST + 12}" rx="4" fill="#fffaf0" stroke="${INK}" stroke-width="3"/>${R2.din ? `<svg x="${SX0}" y="${ST}" width="${SW}" height="${SB - ST}" viewBox="${R2.din.vb}" preserveAspectRatio="xMidYMax slice">${R2.din.svg}</svg>` : `<rect x="${SX0}" y="${ST}" width="${SW}" height="${SB - ST}" fill="${inside}"/>`}${[0, 1].map((k) => { const px = SX0 + k * (SW / 2 - 4); return `<rect x="${px}" y="${ST}" width="${SW / 2 + 4}" height="${SB - ST - 6}" fill="#e8f6ff" fill-opacity=".18" stroke="${INK}" stroke-width="12"/><rect x="${px}" y="${ST}" width="${SW / 2 + 4}" height="${SB - ST - 6}" fill="none" stroke="#c9d2e3" stroke-width="7"/><path d="M${px + 10} ${ST + 110} L${px + 62} ${ST + 10} H${px + 76} L${px + 10} ${ST + 140}Z" fill="#fff" opacity="${night ? 0.1 : 0.35}"/>`; }).join('')}<g class="yblind" data-act="yblind" role="button" aria-label="The blind"><g class="vbsl">${[...Array(Math.floor((SW - 4) / 15)).keys()].map((k) => `<rect class="vbs" x="${SX0 + 2 + k * 15}" y="${ST + 14}" width="12" height="${SB - ST - 24}" rx="2" fill="#f4ead8" stroke="${INK}" stroke-width="1.2"/>`).join('')}</g><rect x="${SX0 - 6}" y="${ST - 14}" width="${SW + 12}" height="40" fill="transparent"/><rect x="${SX0}" y="${ST + 2}" width="${SW}" height="12" rx="3" fill="#e8dcc0" stroke="${INK}" stroke-width="1.6"/></g><rect x="${SX0 + SW / 2 + 12}" y="${ST + 80}" width="7" height="46" rx="3" fill="#c9d2e3" stroke="${INK}" stroke-width="1.8"/><rect x="${SX0 - 4}" y="${SB - 8}" width="${SW + 8}" height="9" rx="3" fill="#9aa6b8" stroke="${INK}" stroke-width="1.8"/></g><rect x="${SX0 - 30}" y="${SB}" width="${SW + 60}" height="18" rx="5" fill="#d8c8a8" stroke="${INK}" stroke-width="2.6"/><rect x="${SX0 - 16}" y="${SB + 18}" width="${SW + 32}" height="14" rx="4" fill="#c9b79a" stroke="${INK}" stroke-width="2.4"/>`;
    house += `<path d="M${SX0 - 40} ${ST - 20} v-12" stroke="${INK}" stroke-width="3"/><rect x="${SX0 - 52}" y="${ST - 20}" width="24" height="34" rx="5" fill="${night ? 'rgb(255,227,138)' : '#fff3c4'}" stroke="${INK}" stroke-width="2.6"/><path d="M${SX0 - 56} ${ST - 20} h32 l-4 -8 h-24z" fill="#3a3a48"/>${night ? `<circle cx="${SX0 - 40}" cy="${ST - 2}" r="40" fill="rgb(255,227,138)" opacity=".3"/>` : ''}`;
    // ivy up the wall
    house += `<path d="M${HX1 - 4} ${GY - 12} Q${HX1 - 12} ${GY - 180} ${HX1 - 2} ${GY - 330} Q${HX1 - 12} ${GY - 400} ${HX1 - 4} ${WT + 20}" fill="none" stroke="#3f9a44" stroke-width="3.4"/>${[...Array(12).keys()].map((k) => `<path d="M${HX1 - 8 + (k % 2) * 8} ${GY - 20 - k * 38} q${k % 2 ? 10 : -10} -6 ${k % 2 ? 14 : -14} 4 q${k % 2 ? -8 : 8} 6 ${k % 2 ? -14 : 14} -4z" fill="#5fbf4a" stroke="${INK}" stroke-width="1.4"/>`).join('')}`;
    // stepping stones from the glass door out towards the tree, the bench, the birdbath (birds drinking, flying off and
    // back), butterflies; the tap on its post by the house, its bucket
    let bits = [...Array(7).keys()].map((k) => `<ellipse cx="${-420 + k * 66}" cy="${ynum(GY + 34 + Math.sin(k * 1.3) * 5)}" rx="${26 - (k % 2) * 3}" ry="9" fill="#d8c8a8" stroke="#a8977a" stroke-width="2"/><path d="M${-430 + k * 66} ${ynum(GY + 31 + Math.sin(k * 1.3) * 5)} q8 -3 16 0" stroke="#efe4cc" stroke-width="2" fill="none"/>`).join('');
    bits += `<g transform="translate(1000 ${GY + 42})"><g class="yx" data-act="yx" data-fx="hop">${ybath2()}</g></g><g transform="translate(560 ${GY + 46})"><g class="ybench" data-act="ybench" role="button" aria-label="The bench">${ybench(2.2)}</g></g>`;
    // (v2.15.5) butterflies (wings that flap), shrubs and flowers about, the swing (tap: the explorer has a go)
    const bfly = (c, c2) => `<g class="ybf"><path d="M0 0 C-4 -16 -22 -22 -24 -10 C-25 -2 -12 2 0 0Z M0 0 C4 -16 22 -22 24 -10 C25 -2 12 2 0 0Z" fill="${c}" stroke="${INK}" stroke-width="1.4"/><path d="M0 1 C-6 10 -16 14 -16 6 C-16 2 -8 1 0 1Z M0 1 C6 10 16 14 16 6 C16 2 8 1 0 1Z" fill="${c2}" stroke="${INK}" stroke-width="1.4"/><circle cx="-12" cy="-10" r="2.6" fill="#fff" opacity=".8"/><circle cx="12" cy="-10" r="2.6" fill="#fff" opacity=".8"/></g><ellipse cx="0" cy="0" rx="2" ry="8" fill="${INK}"/><path d="M-1 -7 q-4 -8 -8 -9 M1 -7 q4 -8 8 -9" stroke="${INK}" stroke-width="1.4" fill="none"/>`;
    bits += [[120, GY - 140, '#ffb347', '#ffd23f'], [700, GY - 100, '#9b82ff', '#ff8fcf'], [1120, GY - 170, '#ff7aa8', '#ffd23f'], [-240, GY - 200, '#7fd8ff', '#b48cff']].map(([x, y, c, c2], j) => `<g transform="translate(${x} ${y})"><g class="ybird-t ybut" data-act="ybird" role="button" aria-label="A butterfly"><circle r="44" fill="transparent"/><g class="yfly" style="--j:${j}">${bfly(c, c2)}</g></g></g>`).join(''); // (v2.16.8: tapped, it flies off and comes back, as the birds do)
    bits += yshrub(-250, GY + 20, 1.3) + yshrub(400, GY + 6, 1.1, '#3f9a35', '#e8434f') + yshrub(1150, GY + 14, 1.4, '#4fae3e', '#b48cff') + yshrub(-470, GY + 64, 0.9, '#3f9a35', '#ffd23f');
    bits += yflowers(-140, GY + 50, 1.6) + yflowers(660, GY + 46, 1.5, ['#ff5d7a', '#fff3c4', '#ffb23d']) + yflowers(1080, GY + 56, 1.4, ['#7fd8ff', '#ff8fcf', '#ffd23f']) + yflowers(300, GY + 60, 1.3, ['#b48cff', '#ffd23f', '#ff7aa8']);
    bits += `<g transform="translate(830 ${GY + 52})"><g class="yswing" data-act="yswing" role="button" aria-label="The swing">${yswing('<g class="yseat"></g>')}</g></g>`;
    const tap = `<g class="ytap" data-act="ytap" role="button" aria-label="The tap" transform="translate(-380 ${GY + 30})">${ytap(2.6, false)}<path class="ystream" d="M36 -58 q2 30 -2 56" fill="none" stroke="#7fd8ff" stroke-width="7" stroke-linecap="round"/></g>`;
    const nt = (h) => nightTint(h, night); // (by night the backyard's own things darker and bluer, like My Tree's)
    return { GY, house: `<g transform="translate(0 -40)">${nt(house)}</g>`, bits: nt(bits), tap: nt(tap), sky: ySky(night, top), can: wcan };
  }
  // (v2.15.5) the backyard's sky, all the way across (My Tree's own is only round the tree): clouds drifting, birds
  // flying over, by night stars twinkling
  function ySky(night, top = -200) {
    let o = '';
    const sh = (h) => n(Math.max(0, (480 - top) / 680) * h); // (the sky's own height in view)
    if (night) for (let k = 0; k < 110; k++) o += `<circle${k % 4 ? '' : ' class="ttwk"'} cx="${-780 + ((k * 617) % 1960)}" cy="${n(top + 10 + ((k * 389) % 560) * ((470 - top) / 560))}" r="${(0.8 + ((k * 7) % 5) * 0.35).toFixed(1)}" fill="#fff8d8" opacity="${(0.4 + ((k * 13) % 6) / 10).toFixed(2)}"/>`;
    if (top > -110) o += night ? `<g class="tsun"><circle cx="330" cy="${top + 70}" r="44" fill="#fff3b0" opacity=".18"/><path d="${crescent(330, top + 70, 20, 20, -11, 6)}" fill="#fff3b0"/></g>` : `<g class="tsun"><circle cx="330" cy="${top + 70}" r="56" fill="#fff6c0" opacity=".45"/><circle cx="330" cy="${top + 70}" r="22" fill="#ffe066"/></g>`;
    o += [[top + 60, 0.9, 210, 0], [top + 30 + sh(140), 0.7, 260, 70], [top + 20, 1.1, 300, 150], [top + 40 + sh(200), 0.6, 230, 40], [top + 30 + sh(90), 0.8, 280, 200]].map(([y, k, d, dl]) => `<g class="ycloud" style="--y:${y}px;animation-duration:${d}s;animation-delay:-${dl}s"><g transform="scale(${k})">${F(cloudD(0, 0, 120, 34, 5), night ? '#4a5585' : '#fff')}</g></g>`).join('');
    if (!night) o += [[top + 50, 0.6, 46, 0], [top + 40 + sh(180), 0.8, 58, 20], [top + 30 + sh(80), 0.5, 52, 35]].map(([y, k, d, dl]) => `<g class="ybirdfly" style="--y:${y}px;animation-duration:${d}s;animation-delay:-${dl}s"><g transform="scale(${k})"><path class="tflap" d="M-10 0Q-5 -6 0 0Q5 -6 10 0" fill="none" stroke="#3a3a48" stroke-width="2.4" stroke-linecap="round"/></g></g>`).join('');
    return o;
  }
  // (v2.15.4) the birdbath, close up: a fluted pedestal on its base (a little moss), a scalloped bowl, water with
  // ripples; two birds on the rim: one dips to drink, the other hops, flutters off and comes back
  function ybath2() {
    const bird = (c, wing, flip) => `<g transform="scale(${flip ? -1 : 1} 1)"><path d="M-14 -2 l-12 -6 l4 8z" fill="${wing}" stroke="${INK}" stroke-width="1.6"/><ellipse cx="0" cy="0" rx="15" ry="11" fill="${c}" stroke="${INK}" stroke-width="2"/><path class="ybb-wing" d="M-8 -4 q8 -8 16 0 q-8 6 -16 0z" fill="${wing}" stroke="${INK}" stroke-width="1.4"/><g class="ybb-head"><circle cx="12" cy="-10" r="8" fill="${c}" stroke="${INK}" stroke-width="2"/><path d="M19 -11 l7 2 l-7 2z" fill="#ffb23d" stroke="${INK}" stroke-width="1"/><circle cx="14" cy="-12" r="1.8" fill="${INK}"/></g><path d="M-3 10 v6 M3 10 v6" stroke="#e0794a" stroke-width="2"/></g>`;
    return `<ellipse cx="0" cy="6" rx="62" ry="11" fill="#2b4a2a" opacity=".22"/>
      <path d="M-42 4 h84 l-8 -16 h-68z" fill="#d6dbe6" stroke="${INK}" stroke-width="2.6"/><rect x="-30" y="-24" width="60" height="12" rx="4" fill="#e6ebf3" stroke="${INK}" stroke-width="2.4"/>${[-28, 18, 30].map((x) => `<ellipse cx="${x}" cy="-1" rx="7" ry="3" fill="#7fb069" opacity=".8"/>`).join('')}
      <path d="M-17 -24 q-8 -44 0 -88 h34 q8 44 0 88z" fill="#e6ebf3" stroke="${INK}" stroke-width="2.6"/>${[-9, -3, 3, 9].map((x) => `<path d="M${x} -30 q${x > 0 ? 2 : -2} -38 0 -76" stroke="#c9d2e3" stroke-width="2" fill="none"/>`).join('')}<rect x="-24" y="-122" width="48" height="12" rx="4" fill="#d6dbe6" stroke="${INK}" stroke-width="2.4"/>
      <path d="M-66 -136 q66 44 132 0 l-6 -10 h-120z" fill="#e6ebf3" stroke="${INK}" stroke-width="2.6"/>${[...Array(9).keys()].map((k) => `<path d="M${-62 + k * 15.5} -138 q7.7 7 15.5 0" fill="none" stroke="#c9d2e3" stroke-width="2"/>`).join('')}
      <ellipse cx="0" cy="-146" rx="64" ry="12" fill="#d6dbe6" stroke="${INK}" stroke-width="2.4"/><ellipse cx="0" cy="-146" rx="54" ry="8" fill="#7fd8ff"/><path d="M-30 -148 q12 -3 22 0" stroke="#fff" stroke-width="2.4" fill="none" opacity=".8"/>
      <ellipse class="ybb-rip" cx="20" cy="-146" rx="8" ry="2" fill="none" stroke="#fff" stroke-width="1.6"/><ellipse class="ybb-rip b" cx="-16" cy="-145" rx="8" ry="2" fill="none" stroke="#fff" stroke-width="1.6"/>
      <g transform="translate(40 -160)"><g class="ybird-t" data-act="ybird" role="button" aria-label="A bird"><g class="ybb-b1">${bird('#ff8a3d', '#d96a2a', true)}</g></g></g><g transform="translate(-44 -160)"><g class="ybird-t" data-act="ybird" role="button" aria-label="A bird"><g class="ybb-b2">${bird('#5fb2ff', '#3d7be0', false)}</g></g></g>`;
  }
  // the home garden, past the gate above the pavilion (T: the pavilion's top in map space; cx: the middle): a flagstone walkway
  // with an edging of stones, raised beds of the Garden's flowers, a vegetable bed, its lamps, bench, birdhouse, fountain, fruit trees,
  // cypresses, a picket fence with hedges and an open gate under an arch of roses; the cottage itself is drawn apart (a button)
  function homeYard(cx, T, width, night) {
    const px = (x) => cx + (x - 195),
      top = T;
    const pr0 = (k, x, y, wd, ht) => props[k].replace('<svg ', `<svg x="${px(x)}" y="${y}" width="${wd}" height="${ht}" `);
    // (v2.14.4) each a thing to tap: it moves its own way (yx: the house's reactions, on the map)
    const YFX = { 'garden-cypress': 'sway', 'garden-orangetree': 'sway', 'garden-pomtree': 'sway', 'garden-tulips': 'sway', 'garden-rose': 'sway', 'garden-jasmine': 'sway', 'garden-bench': 'nudge', 'garden-lamp': 'lampswing', 'garden-birdhouse': 'nudge', 'garden-fountain': 'glow', 'garden-hedge': 'squish' };
    // (v2.14.12) what each thing lets out when tapped: fruit falls from a fruit tree, a butterfly rises from the flowers,
    // a bird from its house, a splash from the fountain, a leaf from the cypress or the hedge
    const YPOP = { 'garden-orangetree': '🍊', 'garden-pomtree': '🍎', 'garden-tulips': '🦋', 'garden-rose': '🦋', 'garden-jasmine': '🦋', 'garden-birdhouse': '🐦', 'garden-fountain': '💧', 'garden-cypress': '🍃', 'garden-hedge': '🍃' };
    const pr = (k, x, y, wd, ht) => `<g class="yx" data-act="yx" data-fx="${YFX[k] || 'hop'}"${YPOP[k] ? ` data-pop="${YPOP[k]}"${/tree/.test(k) ? ' data-pd="fall"' : ''}` : ''}>${pr0(k, x, y, wd, ht)}</g>`;
    const sh = (x, y, rx, ry = 5) => `<ellipse cx="${px(x)}" cy="${y}" rx="${rx}" ry="${ry}" fill="#2b4a2a" opacity=".18"/>`;
    const flag = (x, y, s, k) => { const pts = [[-1, -0.6], [-0.2, -1], [0.9, -0.7], [1, 0.3], [0.3, 1], [-0.8, 0.8]].map(([a, b], j) => `${n(px(x) + a * s * (1 + ((k + j) % 3) * 0.08))} ${n(y + b * s * 0.55)}`).join(' L'); return `<path d="M${pts}Z" fill="#e8dcc0" stroke="#a8977a" stroke-width="2"/><path d="M${n(px(x) - s * 0.4)} ${n(y - s * 0.1)} q${n(s * 0.3)} -4 ${n(s * 0.6)} 0" stroke="#d3c4a4" stroke-width="1.4" fill="none"/>`; };
    const pathPts = [[195, top - 22], [184, top - 58], [200, top - 94], [212, top - 132], [198, top - 168], [184, top - 204], [196, top - 240], [205, top - 274]];
    const path = pathPts.map(([x, y], k) => flag(x, y, 22, k)).join('');
    const edge = pathPts.map(([x, y], k) => [-38, 38].map((dx) => `<circle cx="${px(x + dx)}" cy="${y + (k % 2 ? 4 : -4)}" r="4" fill="#c9b79a" stroke="#8a7a5a" stroke-width="1.4"/><circle cx="${n(px(x + dx * 0.95))}" cy="${y + 14}" r="3.4" fill="#d8c8a8" stroke="#8a7a5a" stroke-width="1.2"/>`).join('')).join('');
    const bed = (x, y, wd, ks) => `${sh(x + wd / 2, y + 10, wd / 2)}<rect x="${px(x)}" y="${y - 14}" width="${wd}" height="22" rx="4" fill="#a8703f" stroke="${INK}" stroke-width="2.6"/><path d="M${n(px(x + wd / 3))} ${y - 14}V${y + 8}M${n(px(x + (wd * 2) / 3))} ${y - 14}V${y + 8}" stroke="#8a5a35" stroke-width="2"/><rect x="${px(x + 4)}" y="${y - 18}" width="${wd - 8}" height="8" rx="3" fill="#6b4426"/>` + ks.map((k, j) => pr(k, n(x + j * (wd / ks.length) - 4), y - 62, n(wd / ks.length + 10), n(wd / ks.length + 10))).join('');
    const vx = px(270),
      vy = top - 104;
    const veg0 = `${sh(320, vy + 34, 54)}<rect x="${vx}" y="${vy}" width="100" height="34" rx="4" fill="#a8703f" stroke="${INK}" stroke-width="2.6"/><rect x="${vx + 4}" y="${vy - 4}" width="92" height="10" rx="3" fill="#6b4426"/>
      ${[0, 1, 2].map((j) => `<path d="M${vx + 14 + j * 12} ${vy - 2} l-4 -14 M${vx + 14 + j * 12} ${vy - 2} l0 -16 M${vx + 14 + j * 12} ${vy - 2} l4 -14" stroke="#3fae6a" stroke-width="2.4"/><path d="M${vx + 10 + j * 12} ${vy + 2} l4 8 l4 -8z" fill="#ff8a3d" stroke="${INK}" stroke-width="1.2"/>`).join('')}
      ${[54, 74].map((c) => `<circle cx="${vx + c}" cy="${vy - 4}" r="10" fill="#7fcf6a" stroke="${INK}" stroke-width="2"/><path d="M${vx + c} ${vy - 14} V${vy + 6} M${vx + c - 8} ${vy - 8} q8 4 16 0" stroke="#4caf50" stroke-width="1.6" fill="none"/>`).join('')}
      <path d="M${vx + 90} ${vy + 2} V${vy - 40}" stroke="#a8703f" stroke-width="3"/><path d="M${vx + 90} ${vy - 4} q-10 -12 -2 -30 q10 12 2 30" fill="#5fbf4a" stroke="${INK}" stroke-width="1.6"/>${[[84, -24], [94, -16], [86, -10]].map(([a, b]) => `<circle cx="${vx + a}" cy="${vy + b}" r="4" fill="#ef4b4b" stroke="${INK}" stroke-width="1.4"/>`).join('')}`;
    const veg = `<g class="yx" data-act="yx" data-fx="hop" data-pop="🥕">${veg0}</g>`;
    const fenceY = top - 30;
    const picket = (x1, x2, y) => { let o = `<path d="M${x1} ${y - 16}H${x2}M${x1} ${y - 4}H${x2}" stroke="#d9cdb4" stroke-width="5"/>`; for (let x = x1; x <= x2; x += 12) o += `<path d="M${x - 4} ${y + 8} V${y - 24} l4 -6 l4 6 V${y + 8}Z" fill="#fffaf0" stroke="${INK}" stroke-width="2"/>`; for (let x = x1 + 30; x < x2; x += 60) o += `<rect x="${x - 6}" y="${y - 32}" width="12" height="42" rx="2" fill="#fffaf0" stroke="${INK}" stroke-width="2.4"/><rect x="${x - 8}" y="${y - 36}" width="16" height="6" rx="2" fill="#e8dcc0" stroke="${INK}" stroke-width="2"/>`; return o; };
    const tufts = [...Array(30).keys()].map((k) => { const x = (k * 97) % Math.max(380, width - 10) + 6, y = top - 330 + ((k * 61) % 310); return Math.abs(x - cx) < 54 ? '' : `<path d="M${x} ${y} l-3 -8 M${x} ${y} l0 -10 M${x} ${y} l3 -8" stroke="${night ? '#3f6a40' : '#7fbf5a'}" stroke-width="2" stroke-linecap="round"/>`; }).join('');
    const gate = `${pr('garden-hedge', -14, fenceY - 64, 92, 92)}${pr('garden-hedge', 316, fenceY - 64, 92, 92)}
      <rect x="${px(148)}" y="${fenceY - 70}" width="16" height="78" rx="3" fill="#fffaf0" stroke="${INK}" stroke-width="2.6"/><rect x="${px(226)}" y="${fenceY - 70}" width="16" height="78" rx="3" fill="#fffaf0" stroke="${INK}" stroke-width="2.6"/>
      <path d="M${px(152)} ${fenceY - 66} Q${px(195)} ${fenceY - 118} ${px(238)} ${fenceY - 66}" fill="none" stroke="#3f9a44" stroke-width="10"/><path d="M${px(152)} ${fenceY - 66} Q${px(195)} ${fenceY - 118} ${px(238)} ${fenceY - 66}" fill="none" stroke="#5fbf4a" stroke-width="5"/>
      ${[...Array(9).keys()].map((j) => { const t = j / 8, x = px(152 + t * 86), y = n(fenceY - 66 - Math.sin(t * Math.PI) * 26); return `<path d="M${x} ${y} q-6 -2 -8 -8 q6 0 8 8z" fill="#4caf50" stroke="${INK}" stroke-width="1.2"/><circle cx="${x + 2}" cy="${y - 4}" r="4.6" fill="${['#ff7aa8', '#ffd23f', '#fff', '#ff7aa8'][j % 4]}" stroke="${INK}" stroke-width="1.4"/>`; }).join('')}
      <g class="yx" data-act="yx" data-fx="open"><path d="M${px(164)} ${fenceY + 6} L${px(186)} ${fenceY + 16} V${fenceY - 30} L${px(164)} ${fenceY - 38}Z" fill="#fffaf0" stroke="${INK}" stroke-width="2.4"/></g><g class="yx" data-act="yx" data-fx="open" style="transform-origin:100% 50%"><path d="M${px(226)} ${fenceY + 6} L${px(204)} ${fenceY + 16} V${fenceY - 30} L${px(226)} ${fenceY - 38}Z" fill="#fffaf0" stroke="${INK}" stroke-width="2.4"/></g>
      ${[156, 234].map((x) => `<rect x="${px(x) - 7}" y="${fenceY - 90}" width="14" height="16" rx="3" fill="${night ? '#ffe38a' : '#fff3c4'}" stroke="${INK}" stroke-width="2"/>${night ? `<circle cx="${px(x)}" cy="${fenceY - 82}" r="20" fill="#ffe38a" opacity=".3"/>` : ''}`).join('')}`;
    return `<svg class="lhq-art lhq-yard" viewBox="0 ${top - 470} ${width} 500" width="${width}" height="500" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
      ${tufts}${edge}${path}
      ${pr('garden-cypress', 36, top - 440, 46, 92)}${pr('garden-cypress', 310, top - 440, 46, 92)}
      ${sh(60, top - 252, 34)}${pr('garden-orangetree', 18, top - 352, 84, 120)}${sh(336, top - 246, 34)}${pr('garden-pomtree', 294, top - 346, 84, 120)}
      ${bed(14, top - 176, 120, ['garden-tulips', 'garden-rose', 'garden-tulips'])}${bed(256, top - 176, 120, ['garden-jasmine', 'garden-tulips', 'garden-rose'])}
      ${veg}${sh(64, top - 76, 30)}${pr('garden-bench', 22, top - 134, 84, 70)}
      ${pr('garden-lamp', 128, top - 140, 40, 70)}${pr('garden-lamp', 222, top - 140, 40, 70)}${pr('garden-lamp', 128, top - 270, 40, 70)}${pr('garden-lamp', 222, top - 270, 40, 70)}
      ${pr('garden-birdhouse', 104, top - 330, 40, 50)}${pr('garden-fountain', 266, top - 300, 60, 60)}
      ${picket(-Math.round(width * 0.4), px(140), fenceY)}${picket(px(250), Math.round(width * 1.4), fenceY)}${gate}
    </svg>`;
  }

  // (v2.14.4) the Garden's fountain flows (water along its jets, ripples in its bowl), its birdhouse's bird peeps out and
  // flies a little loop now and then, its lamps are lit (a soft glow round the lantern); lhq-* classes: still in stickers
  const addTo = (k, extra) => (props[k] = props[k].replace(/<\/g><\/svg>$/, extra + '</g></svg>'));
  addTo('garden-fountain', '<g transform="translate(0 2)"><path class="lhq-flow" d="M50 24Q43 10 36 33M50 24Q57 10 64 33M31 38Q22 44 22 66M69 38Q78 44 78 66" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 7" opacity=".9"/>' +
    '<ellipse class="lhq-ripple" cx="50" cy="68" rx="14" ry="2.6" fill="none" stroke="#ffffff" stroke-width="1.4"/><ellipse class="lhq-ripple r2" cx="50" cy="68" rx="14" ry="2.6" fill="none" stroke="#ffffff" stroke-width="1.4"/>' +
    '<circle class="lhq-drop" cx="22" cy="52" r="1.6" fill="#bfefff" stroke="none"/><circle class="lhq-drop r2" cx="78" cy="52" r="1.6" fill="#bfefff" stroke="none"/></g>');
  addTo('garden-birdhouse', '<g transform="translate(-2.5 7.1) scale(1.05)"><circle cx="50" cy="52" r="7.4" fill="#3a2418" stroke="none"/><g class="lhq-bpeek"><rect x="36" y="38" width="28" height="28" fill="none" stroke="none"/>' +
    '<ellipse cx="50" cy="53" rx="6.6" ry="5.6" fill="#5fb2ff" stroke="#2b2340" stroke-width="1.6"/><path d="M45 54Q50 60 55 54Q50 57 45 54Z" fill="#3f8ad6" stroke="none"/><circle cx="47.6" cy="51.6" r="1.2" fill="#2b2340" stroke="none"/><circle cx="52.4" cy="51.6" r="1.2" fill="#2b2340" stroke="none"/><path d="M48.8 54.2L50 56.4L51.2 54.2Z" fill="#ffb23d" stroke="none"/></g></g>');
  addTo('garden-lamp', '<g class="lhq-lglow"><circle cx="50" cy="24" r="22" fill="#ffe27a" stroke="none" opacity=".28"/><circle cx="50" cy="24" r="13" fill="#fff3c4" stroke="none" opacity=".45"/></g>');
  window.LHQ_ART = {
    defs,
    house, // (v2.14.1) My House: the inside, its outside, its garden
    houseQuilt,
    HOUSE,
    cottage,
    homeYard,
    houseYard,
    houseParts: () => houseLast,
    backyard,
    yardScene,
    gardenGate,
    // (v2.12.0, not given yet) the Hidden Garden's treasures, ride, editions of everyday things, stickers
    GARDEN: { treasures: GARDEN_TREASURES.map((r) => r[0]), ride: 'garden-bike', editions: GARDEN_EDITIONS.map((r) => r[0] + '-' + r[1]), twoTones: ITEMS.filter((it) => it.two).map((it) => it.id), stickers: GARDEN_STK.map((x) => ({ id: x[0], name: x[1] })) },
    LOOKS,
    ITEMS,
    DROPS: ITEMS.filter((it) => it.drop), // everyday accessories given as random surprise gifts (also flagged drop: true)
    SLOTS,
    DEFAULTS,
    TEES,
    LEGS,
    FEET,
    PASTEL,
    explorer,
    item,
    silhouette,
    STICKERS,
    BADGES,
    SEASONS,
    sticker,
    easelDraw,
    gift,
    heart,
    lostMarker,
    flag,
    frog,
    stone,
    WORLDS,
    props,
    PROPS_BY_WORLD,
    SCENERY_EXTRA,
    WALKERS,
    FACE_LEFT,
    LANDMARKS,
    FEATS,
    isGirl,
    ambient,
    border,
    BORDER_H,
    bridge,
    fruit,
    elder,
    bedtime,
    stranger,
    campfire,
    worldMap,
    mapSheet,
    garland,
    festSky,
    tree,
    treeBush: (i, size, night) => nightTint(OUT(treeBushes(size)[i].d, 2), night),
    treeBushes,
    treeFoot,
    fruitIcon,
    FRUIT_TYPES,
    TREE_STAGE,
    horizon,
    splash,
  };
})();
