// v2.15.0: My House as a dollhouse of two floors (seen from its middle): the rooms as boxes, doors in their side walls
// (shut, open as the explorer goes through), the foyer with the stairs straight up to the loft, the living room, the
// loft's armchairs and easel (draw on it full screen; the drawing stays on the easel), the backyard through the windows
// (a little slower than the house); on the map the backyard behind the cottage (My Tree's world, fenced, rabbits and
// squirrels): tap it for the backyard close up: tap the tap (the can fills), tap a plant (watered)
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  w.__occasion = '';
  w.__bedtime = false;
  const errs = watchErrors(w);
  const HS = w.LHQ_ART.HOUSE;
  const click = async (el, ms = 400, o = {}) => { el.dispatchEvent(new w.MouseEvent('click', Object.assign({ bubbles: true }, o))); await wait(ms); return el; };
  const tap = async (sel, ms) => click(d.querySelector(sel), ms);
  const title = () => d.querySelector('.hs-ttl b').textContent;
  const feet = () => { const ex = d.querySelector('.hs-ex'), k = +getComputedStyle(d.querySelector('.hscr')).getPropertyValue('--hk'); return (parseFloat(getComputedStyle(ex).top) / k) + 280 + HS.IN.y; };
  L.garden(true);
  // 1. the house: two floors, ten rooms
  L.go('house', { x: HS.ENTRY.x, fl: 0, face: 1 });
  await wait(900);
  const svg = d.querySelector('.hsvg');
  ok('two floors of five: upstairs the bedroom, play corner, loft, wardrobe, bathroom; downstairs the kitchen, dining room, foyer, living room, study', HS.AREAS.filter((a) => a.fl).map((a) => a.id).join() === 'bedroom,play,loft,wardrobe,bathroom' && HS.AREAS.filter((a) => !a.fl).map((a) => a.id).join() === 'kitchen,dining,foyer,living,study');
  ok('…the whole house in one drawing, panned every way', getComputedStyle(d.querySelector('.hs-view')).overflowY === 'auto');
  ok('each room a box (its drawing clipped into it), the rooms beside the foyer with a door in their side wall; 8 doors, all shut', svg.querySelectorAll('clipPath[id^=hc]').length === 9 && svg.querySelectorAll('.hdoor').length === 8 && !svg.querySelector('.hdoor.open'));
  ok('the living room: a fireplace (a fire), a sofa, a bookcase', !!svg.querySelector('[data-h=fireplace] .hflame') && !!svg.querySelector('[data-h=sofa]') && !!svg.querySelector('[data-h=bookcase]'));
  const IN = HS.IN;
  ok('only the inside is shown (v2.15.4): wall to wall, ceiling to floor (no roof, sky or lawn)', svg.getAttribute('viewBox') === `${IN.x} ${IN.y} ${IN.w} ${IN.h}` && !svg.querySelector('.hsmoke'));
  ok('every window has curtains or a blind (v2.15.4)', svg.querySelectorAll('[data-h=window]').length <= new Set([...svg.querySelectorAll('[data-h=curtain]')].map((c) => c.dataset.w)).size && svg.querySelectorAll('[data-h=curtain][data-o=b]').length >= 6, svg.querySelectorAll('[data-h=curtain][data-o=b]').length);
  ok('the loft: two armchairs, the easel (a child’s house drawn on it), a floor lamp; plants about the house', svg.querySelectorAll('[data-h=armchair]').length === 2 && !!svg.querySelector('[data-h=easel] .easel-def') && !!svg.querySelector('[data-h=floorlamp]') && svg.querySelectorAll('[data-h=plant]').length >= 10);
  await wait(1500);
  const pics = [...svg.querySelectorAll('.hyimg')];
  ok('the windows look out on the backyard: one still picture of it (v2.15.3: no parallax, nothing drawn live in them)', pics.length >= 7 && pics.every((p) => /^data:image\/(jpeg|svg)/.test(p.getAttribute('href') || '')) && !svg.querySelector('use[href="#hyard"], .hyp'), pics.length);
  const ck = svg.querySelector('[data-h=clock]'), ang = (sel) => +(ck.querySelector(sel).getAttribute('transform') || '').replace(/^rotate\(([-\d.]+).*$/, '$1'), now = new Date();
  ok('a learning clock in the bedroom too, telling the time (v2.15.10)', svg.querySelectorAll('[data-h=clock]').length === 2 && !!svg.querySelectorAll('[data-h=clock]')[1].querySelector('.hclk-s'));
  ok('the hall’s clock tells the real time (v2.15.7): hour, minute and second hands', Math.abs(ang('.hclk-m') - (now.getMinutes() + now.getSeconds() / 60) * 6) < 7 && Math.abs(ang('.hclk-h') - ((now.getHours() % 12) + now.getMinutes() / 60) * 30) < 3 && !!ck.querySelector('.hclk-s'), ang('.hclk-h') + ' ' + ang('.hclk-m'));
  ok('the duʿā places marked (the bathroom door; v2.15.3: the stairs, up and down)', !!svg.querySelector('.hdua[data-h=bathdoor]') && !!svg.querySelector('.hdua[data-h=stairsup]') && !!svg.querySelector('.hdua[data-h=stairsdown]') && svg.querySelectorAll('.hdua').length === 10);
  // 1b. (v2.15.13) zoomed out (a pinch; ctrl + wheel here) to the whole house, both floors, and no further; back in
  const vz = d.querySelector('.hs-view'), strip = () => d.querySelector('.hs-strip');
  for (let i = 0; i < 6; i++) vz.dispatchEvent(new w.WheelEvent('wheel', { deltaY: 400, ctrlKey: true, clientX: 200, clientY: 400, bubbles: true, cancelable: true }));
  await wait(300);
  ok('zoomed out: both floors on the screen, ceiling to floor, no further out (v2.15.13)', Math.abs(strip().getBoundingClientRect().height - vz.clientHeight) < 2 && vz.scrollHeight - vz.clientHeight < 2 && vz.scrollWidth > vz.clientWidth, strip().getBoundingClientRect().height + ' ' + vz.clientHeight);
  for (let i = 0; i < 6; i++) vz.dispatchEvent(new w.WheelEvent('wheel', { deltaY: -400, ctrlKey: true, clientX: 200, clientY: 400, bubbles: true, cancelable: true }));
  await wait(200);
  for (let i = 0; i < 6; i++) vz.dispatchEvent(new w.WheelEvent('wheel', { deltaY: 400, ctrlKey: true, clientX: 200, clientY: 400, bubbles: true, cancelable: true }));
  vz.dispatchEvent(new w.WheelEvent('wheel', { deltaY: -200 * Math.log(2), ctrlKey: true, clientX: 200, clientY: 400, bubbles: true, cancelable: true })); // (×2: from both floors to one)
  await wait(200);
  ok('…and back in: a floor fills the screen again', Math.abs(+getComputedStyle(d.querySelector('.hscr')).getPropertyValue('--hk') - vz.clientHeight / HS.H) < 0.02, getComputedStyle(d.querySelector('.hscr')).getPropertyValue('--hk'));
  // (v2.15.14) a two-finger pinch: smooth while the fingers move (the drawn house only scaled), drawn afresh when let go
  const T = (id, x, y) => new w.Touch({ identifier: id, target: vz, clientX: x, clientY: y }),
    TE = (type, a, b) => vz.dispatchEvent(new w.TouchEvent(type, { touches: a ? [a, b] : [], changedTouches: a ? [a, b] : [], bubbles: true, cancelable: true }));
  const hk0 = +getComputedStyle(d.querySelector('.hscr')).getPropertyValue('--hk');
  TE('touchstart', T(1, 100, 400), T(2, 300, 400));
  for (let i = 1; i <= 5; i++) TE('touchmove', T(1, 100 + i * 10, 400), T(2, 300 - i * 10, 400));
  await wait(100);
  const during = d.querySelector('.hs-strip').style.transform, hkDuring = +getComputedStyle(d.querySelector('.hscr')).getPropertyValue('--hk');
  TE('touchend');
  await wait(150);
  const hk1 = +getComputedStyle(d.querySelector('.hscr')).getPropertyValue('--hk');
  ok('a pinch: while the fingers move the house is only scaled (smooth); let go, it is drawn at its new size (v2.15.14)', /scale\(0\.[0-9]/.test(during) && hkDuring === hk0 && Math.abs(hk1 / hk0 - 0.5) < 0.02 && !d.querySelector('.hs-strip').style.transform, during + ' ' + hk0 + ' ' + hk1);
  vz.dispatchEvent(new w.WheelEvent('wheel', { deltaY: -200 * Math.log(2), ctrlKey: true, clientX: 200, clientY: 400, bubbles: true, cancelable: true }));
  await wait(250);
  // 2. (v2.15.3) the stairs' duʿā: tapped, going up, with ⬆️ Go up
  await click(svg.querySelector('.hdua[data-h=stairsup]'), 1600);
  const card = () => d.querySelector('.hs-dua:not([hidden])');
  ok('the stairs: the duʿā for going up (Allāhu akbar), with ⬆️ Go up', !!card() && /Going up the stairs/.test(card().textContent) && /أَكْبَرُ/.test(card().textContent) && !!card().querySelector('[data-act=hfl]'));
  await click(card().querySelector('[data-act=hfl]'), 50);
  // 3. up the stairs: the explorer climbs (the same size), arrives in the loft; the dots are the upstairs'
  await wait(1550);
  const mid = feet();
  ok('…climbing, the duʿā comes up again (no button)', !!card() && /Going up the stairs/.test(card().textContent) && !card().querySelector('[data-act=hfl]'));
  ok('⬆️: up the stairs (between the floors on the way)', mid < HS.Yg + 780 && mid > HS.Yu + 800, Math.round(mid));
  await wait(4500);
  ok('…in the loft upstairs: named, its floor’s dots, ⬇️ now', L.st().fl === 1 && /Loft/.test(title()) && d.querySelector('.hs-dots i').textContent === '🛏️' && d.querySelector('[data-act=hfl]').textContent === '⬇️' && Math.abs(feet() - (HS.Yu + 794)) < 3);
  ok('…the explorer the same size upstairs', Math.round(d.querySelector('.hs-ex').getBoundingClientRect().height) === Math.round(280 * +getComputedStyle(d.querySelector('.hscr')).getPropertyValue('--hk')));
  // 4. along the loft, round the back of the stairwell, to the wardrobe
  await tap('.hs-arr.r', 3400);
  ok('› across the loft (round the stairwell) into the wardrobe', L.st().fl === 1 && /Wardrobe/.test(title()) && Math.abs(feet() - (HS.Yu + 794)) < 3, L.st().x);
  // 5. something downstairs tapped from upstairs: down the stairs to it
  L.go('house', { x: 2400, fl: 1, face: 1 });
  await wait(800);
  await click(svg.isConnected ? d.querySelector('.hsvg [data-h=sofa]') : d.querySelector('.hsvg [data-h=sofa]'), 7500);
  ok('the sofa tapped from the loft: down the stairs and over to it', L.st().fl === 0 && L.st().x > 3380 && L.st().x < 4200, L.st().fl + ' ' + L.st().x);
  // 6. the loft's lamp is the loft's light
  L.go('house', { x: 2400, fl: 1, face: 1 });
  await wait(800);
  const on0 = !!d.querySelector('.hsvg .hrlit[data-z="9"].on');
  await tap('.hsvg [data-h=floorlamp]', 300);
  ok('the loft’s floor lamp switches the loft’s light', !!d.querySelector('.hsvg .hrlit[data-z="9"].on') !== on0);
  // 6a. (v2.15.5) a light switch or a blind works from where you are (no walk); a tap on something far leaves the view
  // where it is (the explorer walks into it)
  L.go('house', { x: 4610, fl: 0, face: 1 });
  await wait(900);
  const x0 = L.st().x, sw0 = d.querySelector('.hsvg .hsw[data-z="2"]');
  await click(sw0, 300);
  ok('a light switch: switched at once, the explorer stays put (v2.15.5)', L.st().x === x0 && !d.querySelector('.hs-ex svg.ex.walk'));
  const v2 = d.querySelector('.hs-view'), s0 = v2.scrollLeft;
  L.go('house', { x: 4300, fl: 0, face: 1 });
  await wait(900);
  const v3 = d.querySelector('.hs-view'), s1 = v3.scrollLeft;
  await click(d.querySelector('.hsvg [data-h=desk]'), 400);
  ok('…a tap on something: the view stays where it is while the explorer walks over', Math.abs(v3.scrollLeft - s1) < 2, v3.scrollLeft + ' ' + s1);
  await wait(1500);
  // 6b. (v2.15.4) a blind rolls down and up; the stove's burners; a drink of water; a seat; a plant watered
  const bl = d.querySelector('.hsvg [data-h=curtain][data-o=b]');
  await click(bl, 300);
  ok('a blind rolls down with a tap', bl.classList.contains('shut'));
  L.go('house', { x: 650, fl: 0, face: 1 });
  await wait(800);
  const stove = d.querySelector('.hsvg [data-h=stove]');
  await click(stove, 400);
  ok('the stove: its burners on (a glow, blue flames), and off again', stove.classList.contains('on') && getComputedStyle(stove.querySelector('.hob-fire')).opacity !== '0' && (await click(stove, 400), !stove.classList.contains('on')));
  const gl = d.querySelector('.hsvg [data-h=glass]');
  await click(gl, 50);
  let drank = false;
  for (let t = 0; t < 30 && !drank; t++) (await wait(100), (drank = gl.classList.contains('eaten') || !!d.querySelector('.hs-bite')));
  ok('the glass of water: a drink (it flies to the explorer’s mouth)', drank);
  L.go('house', { x: 3790, fl: 0, face: 1 });
  await wait(800);
  await click(d.querySelector('.hsvg [data-h=sofa]'), 1800);
  ok('the sofa: the explorer sits on it, cross-legged', !!d.querySelector('.hs-ex.sitting .ex-sit'));
  await tap('.hs-arr.r', 300);
  ok('…and gets up to walk on', !d.querySelector('.hs-ex.sitting') && !d.querySelector('.hs-ex .ex-sit'));
  L.go('house', { x: 3500, fl: 0, face: 1 });
  await wait(800);
  const near = (el) => { const r = el.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - w.innerWidth / 2, r.top - w.innerHeight / 2); };
  const pl = [...d.querySelectorAll('.hsvg [data-h=plant]')].sort((a, b) => near(a) - near(b))[0];
  await click(pl, 1200);
  ok('a plant: the explorer waters it with a little can', !!d.querySelector('.hs-ex .hs-wcan') || pl.classList.contains('fx-sway'));
  L.go('house', { x: 2400, fl: 1, face: 1 });
  await wait(800);
  // 7. the easel: full screen, drawing tools and colours; the drawing stays on the easel
  await tap('.hsvg [data-h=easel]', 3000);
  ok('the easel: full screen, a page; marker, brush, crayon, pencil, eraser, fill, shapes (v2.17.13); 12 colours; a fresh page', L.st().view === 'easel' && !!d.querySelector('.ez-cv') && [...d.querySelectorAll('.ez-t[data-act=eztool]')].map((x) => x.getAttribute('aria-label')).join() === 'Marker,Brush,Crayon,Pencil,Eraser,Fill,Shapes' && d.querySelectorAll('.ez-tools > .ez-t').length === 9 /* (v2.16.2: icons only, Undo and Redo first, one row) */ && d.querySelectorAll('.ez-c').length === 12 && !!d.querySelector('[data-act=ezclear]'));
  const cv = d.querySelector('.ez-cv'), r = cv.getBoundingClientRect(), P = (x, y, t) => cv.dispatchEvent(new w.PointerEvent(t, { clientX: r.left + r.width * x, clientY: r.top + r.height * y, bubbles: true, pointerId: 1 }));
  P(0.2, 0.5, 'pointerdown');
  for (let k = 0; k <= 10; k++) P(0.2 + k * 0.06, 0.5, 'pointermove');
  P(0.8, 0.5, 'pointerup');
  const px = (x, y) => [...cv.getContext('2d').getImageData(Math.round(cv.width * x), Math.round(cv.height * y), 1, 1).data].slice(0, 3).join();
  ok('…a marker line drawn (red)', px(0.5, 0.5) === '239,75,75', px(0.5, 0.5));
  await tap('[data-act=eztool][data-t=fill]', 100);
  await tap('[data-act=ezcol][data-c="#3d7be0"]', 100);
  P(0.5, 0.2, 'pointerdown');
  ok('…the bucket fills the page round the line (blue; the line still red)', px(0.5, 0.1) === '61,123,224' && px(0.5, 0.5) === '239,75,75', px(0.5, 0.1) + ' / ' + px(0.5, 0.5));
  await tap('.bar [data-act=back]', 1200);
  const ez = d.querySelector('.hsvg [data-h=easel]');
  ok('…back in the loft: the drawing on the easel', L.st().view === 'house' && L.st().fl === 1 && ez.classList.contains('drawn') && /^data:image\/png/.test(ez.querySelector('.easel-img').getAttribute('href')));
  ok('…kept on this phone for next time (v2.15.4)', /^data:image\/png/.test(w.localStorage.getItem('lhq_easel_ptest1') || ''));
  await tap('.hsvg [data-h=easel]', 3000);
  await tap('[data-act=ezclear]', 100);
  await tap('.bar [data-act=back]', 1200);
  ok('…a blank page kept: none, the easel’s house drawing again', !w.localStorage.getItem('lhq_easel_ptest1') && !d.querySelector('.hsvg [data-h=easel].drawn'));
  // 7b. (v2.15.3) the dining room's sliding glass door: it slides open and the explorer goes out into the backyard;
  // Back: the dining room; the backyard's glass door: in, in the dining room
  L.go('house', { x: 1470, fl: 0, face: 1 });
  await wait(900);
  const pat = d.querySelector('.hsvg [data-h=patio]');
  await click(pat, 400);
  ok('the dining room’s sliding glass door (the backyard through it) slides open', pat.classList.contains('isopen') && !!pat.querySelector('.hyimg'));
  await wait(2500);
  ok('…and the explorer goes out into the backyard, by its glass door', L.st().view === 'yard' && !!d.querySelector('.ysvg .ydoor'));
  await tap('.bar [data-act=back]', 1200);
  ok('…Back: the dining room', L.st().view === 'house' && /Dining room/.test(title()), L.st().view + ' ' + L.st().x + ' ' + L.st().fl + ' ' + (d.querySelector('.hs-ttl b') || {}).textContent);
  L.go('yard');
  await wait(900);
  await tap('.ysvg .ydoor', 1200);
  ok('the backyard’s glass door: into the dining room', L.st().view === 'house' && L.st().fl === 0 && /Dining room/.test(title()));
  // 7c. (v2.15.3) the in-game notes have this version
  const cl = await w.fetch('changelog.json').then((r) => r.json()), ver = (await w.fetch('sw.js').then((r) => r.text())).match(/VERSION = '([\d.]+)'/)[1];
  ok('the changelog has this version’s notes (the "Updated to" note lists them)', cl.latest === ver && cl.versions[0].v === cl.latest && cl.versions[0].notes.length > 0, cl.versions[0].v);
  L.store().profiles[0].items.push('kitten-buddy', 'bee-buddy');
  // 8. the map: the backyard behind the cottage; the tree opens My Tree, the lawn the backyard
  L.go('map');
  await wait(1500);
  const mb = d.querySelector('.mback'), hs = d.querySelector('.mhouse');
  ok('on the map, the backyard behind the house: My Tree, its flowers, a fence, a bench, a birdbath, the tap and can, rabbits and squirrels running', !!mb && mb.getBoundingClientRect().top < hs.getBoundingClientRect().top && !!mb.querySelector('[data-act=tree]') && mb.querySelectorAll('.mb-run').length === 2 && !mb.querySelector('.mb-tree [data-act=tfruit]'));
  await click(mb.querySelector('[data-act=tree]'), 1500);
  ok('…its tree opens My Tree', L.st().view === 'tree');
  L.go('map');
  await wait(1500);
  await click(d.querySelector('.mback .mb-yard'), 1200);
  ok('…its lawn: the backyard, close up (My Tree’s world, the house behind, the tap)', L.st().view === 'yard' && !!d.querySelector('.ysvg .ytap') && !!d.querySelector('.ysvg .ytree') && !!d.querySelector('.ysvg [data-act=yin]'));
  ok('…My Tree’s own sky, hills and buddies; no fences; the dining room and the play corner through the glass (v2.15.4)', !!d.querySelector('.ysvg .tsun') && !!d.querySelector('.ysvg .tfar') && !!d.querySelector('.ysvg .ydoor .hsvg [data-h=table]') && !d.querySelector('.ysvg .ydoor [data-h=patio]'));
  ok('…the birdbath’s birds drink and flutter off', getComputedStyle(d.querySelector('.ysvg .ybb-head')).animationName === 'ybbDrink' && getComputedStyle(d.querySelector('.ysvg .ybb-b2')).animationName === 'ybbFly');
  const yv = d.querySelector('.ysvg').getAttribute('viewBox').split(' ').map(Number);
  ok('the backyard as big as My Tree (v2.15.8): the view from just above the tree to the grass', yv[1] > -200 && yv[3] < 900 && yv[1] + yv[3] === 700, yv.join(' '));
  const fr0 = d.querySelector('.ysvg .ytree .tfruit'), bu0 = d.querySelector('.ysvg .tbud');
  ok('…the fruit and the buddies keep their taps: a hungry buddy can be fed there', !!bu0 && bu0.dataset.act === 'tbud' && (!fr0 || fr0.dataset.act === 'tfruit'), !!fr0 + ' ' + !!bu0);
  const bd = d.querySelector('.ysvg [data-act=ybird]');
  await click(bd, 300);
  ok('…a bird tapped flies off (and comes back later, v2.15.5)', bd.classList.contains('away'), bd.isConnected + ' ' + bd.getAttribute('class') + ' ' + L.st().view);
  ok('…the sky all across: clouds, birds; butterflies flapping; shrubs; no fences', d.querySelectorAll('.ysvg .ycloud').length >= 5 && !!d.querySelector('.ysvg .ybirdfly') && d.querySelectorAll('.ysvg .ybf').length >= 4 && !d.querySelector('.ysvg .yfence'));
  await click(d.querySelector('.ysvg [data-act=yswing]'), 200);
  let swung = false;
  for (let t = 0; t < 50 && !swung; t++) (await wait(100), (swung = !!d.querySelector('.ysvg .yswing.go .yseat svg.ex-sit')));
  ok('the swing: the explorer walks over, sits on it and swings (v2.15.5)', swung && !!d.querySelector('.ysvg .yex.gone'));
  await wait(2000);
  ok('…it keeps swinging till a tap (v2.15.6)', !!d.querySelector('.ysvg .yswing.go'));
  await click(d.querySelector('.ysvg [data-act=ywater]'), 400, { clientX: 10, clientY: 10 });
  ok('…a tap anywhere: off again', !d.querySelector('.ysvg .yex.gone') && !d.querySelector('.ysvg .yswing.go'));
  await click(d.querySelector('.ysvg [data-act=ybench]'), 200);
  let sat = false;
  for (let t = 0; t < 50 && !sat; t++) (await wait(100), (sat = !!d.querySelector('.ysvg .yex svg.ex-sit')));
  ok('the bench: the explorer sits on it (v2.15.6)', sat);
  await click(d.querySelector('.ysvg [data-act=ywater]'), 400, { clientX: 10, clientY: 10 });
  ok('…and gets up with a tap', !d.querySelector('.ysvg .yex svg.ex-sit'));
  // 9. watering: the tap fills the can; a flower watered
  await tap('.ysvg [data-act=ytap]', 300);
  const lvl = () => +d.querySelector('.ysvg .yhold .ywl').style.getPropertyValue('--l');
  for (let t = 0; t < 80 && (lvl() !== 1 || d.querySelector('.ysvg .yhold.gone')); t++) await wait(100);
  await wait(300);
  ok('the tap: the water runs, the can fills, the explorer takes it', lvl() === 1 && !d.querySelector('.ysvg .yhold.gone') && !!d.querySelector('.ysvg .ycan-t.gone'));
  const ys = d.querySelector('.ysvg'), yr = ys.getBoundingClientRect(), M = ys.getScreenCTM(), pt = new w.DOMPoint(250, 640).matrixTransform(M);
  const fl = d.querySelector('.ysvg .tmflower') || d.querySelector('.ysvg .yplant'), fr = fl.getBoundingClientRect();
  await click(fl, 1400, { clientX: fr.left + fr.width / 2, clientY: fr.top + fr.height / 2 });
  ok('a flower tapped: the explorer walks over and tips the can, drops falling', !!d.querySelector('.ysvg .yex.pour') && !!d.querySelector('.ysvg .ydrops') && d.querySelector('.ysvg .ypour').getAttribute('transform') === 'rotate(36)', yr.width);
  await wait(1600);
  ok('…the earth darker, a sparkle, the can lighter', !!d.querySelector('.ysvg .ywetp') && lvl() < 0.7 && !d.querySelector('.ysvg .yex.pour'));
  let ran = false;
  for (let t = 0; t < 170 && !ran; t++) (await wait(100), (ran = !!d.querySelector('.ysvg .yruns .yrun')));
  ok('…a rabbit or a squirrel runs across now and then (on the grass, behind things)', ran);
  await tap('.bar [data-act=back]', 1200);
  ok('Back: the map', L.st().view === 'map');
  ok('no game errors', errs.length === 0, errs.join(' | '));
  done();
})();
