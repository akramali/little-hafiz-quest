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
  const feet = () => { const ex = d.querySelector('.hs-ex'), k = +getComputedStyle(d.querySelector('.hscr')).getPropertyValue('--hk'); return (parseFloat(getComputedStyle(ex).top) / k) + 280; };
  L.garden(true);
  // 1. the house: two floors, ten rooms
  L.go('house', { x: HS.ENTRY.x, fl: 0, face: 1 });
  await wait(900);
  const svg = d.querySelector('.hsvg');
  ok('two floors of five: upstairs the bedroom, play corner, loft, wardrobe, bathroom; downstairs the kitchen, dining room, foyer, living room, study', HS.AREAS.filter((a) => a.fl).map((a) => a.id).join() === 'bedroom,play,loft,wardrobe,bathroom' && HS.AREAS.filter((a) => !a.fl).map((a) => a.id).join() === 'kitchen,dining,foyer,living,study');
  ok('…the whole house in one drawing, panned every way', svg.getAttribute('viewBox') === `0 0 ${HS.WW} ${HS.WH}` && getComputedStyle(d.querySelector('.hs-view')).overflowY === 'auto');
  ok('each room a box (its drawing clipped into it), the rooms beside the foyer with a door in their side wall; 8 doors, all shut', svg.querySelectorAll('clipPath[id^=hc]').length === 9 && svg.querySelectorAll('.hdoor').length === 8 && !svg.querySelector('.hdoor.open'));
  ok('the living room: a fireplace (a fire), a sofa, a bookcase; a chimney over it', !!svg.querySelector('[data-h=fireplace] .hflame') && !!svg.querySelector('[data-h=sofa]') && !!svg.querySelector('[data-h=bookcase]') && !!svg.querySelector('.hsmoke'));
  ok('the loft: two armchairs, the easel (a child’s house drawn on it), a floor lamp; plants about the house', svg.querySelectorAll('[data-h=armchair]').length === 2 && !!svg.querySelector('[data-h=easel] .easel-def') && !!svg.querySelector('[data-h=floorlamp]') && svg.querySelectorAll('[data-h=plant]').length >= 10);
  ok('the windows look out on the backyard (My Tree, further off)', svg.querySelectorAll('.hyp').length >= 7 && !!svg.querySelector('#hyard'), svg.querySelectorAll('.hyp').length);
  ok('the bathroom’s door has its duʿā (and only the duʿā places marked)', !!svg.querySelector('.hdua[data-h=bathdoor]') && svg.querySelectorAll('.hdua').length === 8);
  // 2. the backyard moves a little slower than the house as it's panned
  const v = d.querySelector('.hs-view'), yp0 = +d.querySelector('.hscr').style.getPropertyValue('--yp');
  v.scrollLeft += 300;
  await wait(300);
  const yp1 = +d.querySelector('.hscr').style.getPropertyValue('--yp');
  ok('…panned, the backyard follows the view (most of the way): parallax', yp1 > yp0 + 100, yp0 + ' → ' + yp1);
  // 3. up the stairs: the explorer climbs (the same size), arrives in the loft; the dots are the upstairs'
  await tap('[data-act=hfl]', 1600);
  const mid = feet();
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
  // 7. the easel: full screen, drawing tools and colours; the drawing stays on the easel
  await tap('.hsvg [data-h=easel]', 3000);
  ok('the easel: full screen, a page; marker, brush, crayon, pencil, eraser, fill; 12 colours; a fresh page', L.st().view === 'easel' && !!d.querySelector('.ez-cv') && [...d.querySelectorAll('.ez-t small')].map((x) => x.textContent).join() === 'Marker,Brush,Crayon,Pencil,Eraser,Fill' && d.querySelectorAll('.ez-c').length === 12 && !!d.querySelector('[data-act=ezclear]'));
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
  // 9. watering: the tap fills the can; a flower watered
  await tap('.ysvg [data-act=ytap]', 2600);
  const lvl = () => +d.querySelector('.ysvg .yhold .ywl').style.getPropertyValue('--l');
  ok('the tap: the water runs, the can fills, the explorer takes it', lvl() === 1 && !d.querySelector('.ysvg .yhold.gone') && !!d.querySelector('.ysvg .ycan-t.gone'));
  const ys = d.querySelector('.ysvg'), yr = ys.getBoundingClientRect(), M = ys.getScreenCTM(), pt = new w.DOMPoint(250, 640).matrixTransform(M);
  await click(d.querySelector('.ysvg [data-act=ywater]'), 1400, { clientX: pt.x, clientY: pt.y });
  ok('a flower tapped: the explorer walks over and tips the can, drops falling', !!d.querySelector('.ysvg .yex.pour') && !!d.querySelector('.ysvg .ydrops') && d.querySelector('.ysvg .ypour').getAttribute('transform') === 'rotate(36)', yr.width);
  await wait(1600);
  ok('…the earth darker, a sparkle, the can lighter', !!d.querySelector('.ysvg .ywetp') && lvl() < 0.7 && !d.querySelector('.ysvg .yex.pour'));
  ok('…a rabbit or a squirrel runs across now and then', !!d.querySelector('.ysvg .yrun') || (await wait(9000), !!d.querySelector('.ysvg .yrun')));
  await tap('.bar [data-act=back]', 1200);
  ok('Back: the map', L.st().view === 'map');
  ok('no game errors', errs.length === 0, errs.join(' | '));
  done();
})();
