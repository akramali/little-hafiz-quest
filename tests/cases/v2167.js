// v2.16.7: My House: through a side wall's door (into the doorway, out of sight, back on the other side), the next room
// seen through an open door; a globe that spins; the teepee's flaps tied back; drawers open in their own slot; doors
// swung out past their hinges; a wider bedside table with a star projector (nebula, stars, both, off); the glass door's
// vertical blind. The Garden's home on a wide screen: no pale band, the fence edge to edge
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  w.__occasion = '';
  w.__bedtime = false;
  const errs = watchErrors(w);
  const HS = w.LHQ_ART.HOUSE;
  const click = async (el, ms = 300) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  L.garden(true);
  const liv = HS.AREAS.find((a) => a.z === 8);
  L.go('house', { x: Math.round(liv.x0 + 300), fl: 0, face: 1 });
  await wait(1200);
  const doors = [...d.querySelectorAll('.hsvg .hdoor')];
  ok('every side wall door knows its doorway’s foot', doors.length === 8 && doors.every((x) => isFinite(+x.dataset.cx) && isFinite(+x.dataset.cy)));
  ok('…and shows the next room through it when open: its own wallpaper (v2.16.8; not a dark hole)', !d.querySelector('.hsvg .hd-open').innerHTML.includes('#2e2228') && /url\(#hwp\d\)|url\(#htiles\)/.test(d.querySelector('.hsvg .hd-open').innerHTML));
  // walk from the living room into the study: out of sight in the doorway a moment
  const ex = d.querySelector('.hs-ex');
  let hid = false;
  const study = HS.AREAS.find((a) => a.z === 2);
  const t0 = Date.now();
  const iv = setInterval(() => (d.querySelector('.hs-top .hwtop.x') && (hid = true)) || (ex.classList.contains('thru') && (hid = 'faded')), 30);
  const arrow = d.querySelector('[data-act=hgo][data-d="1"]') || d.querySelector('.hs-next');
  if (arrow) await click(arrow, 100);
  while (L.st().x < study.x0 && Date.now() - t0 < 8000) await wait(100);
  await wait(300);
  while (d.querySelector('.hs-ex .walk') && Date.now() - t0 < 12000) await wait(100); // (till they get there)
  await wait(300);
  clearInterval(iv);
  ok('walking into the next room: through the door, behind the wall and its cut edge (drawn over the explorer: v2.16.8), never fading', hid === true && L.st().x > study.x0 && !d.querySelector('.hs-top .hwtop.x'), L.st().x + ' ' + hid);
  ok('the walls’ cut edges are always drawn over the explorer (v2.16.8)', d.querySelectorAll('.hs-top > rect').length >= 4 && +getComputedStyle(d.querySelector('.hs-top')).zIndex > +getComputedStyle(ex).zIndex);
  const gl = d.querySelector('.hsvg [data-h=globe]');
  ok('a globe of its own on the bookcase: a ring, lines, lands that go round', !!gl && gl.querySelectorAll('.hgl-land path').length >= 12 && !!gl.querySelector('clipPath'));
  // drawers: the inside in its own slot
  const dr = d.querySelector('.hsvg [data-h=drawer]');
  ok('a drawer’s inside sits in its slot, behind its front (no box above it)', !!dr.querySelector('.hdin clipPath') && !!dr.querySelector('.hdfr'));
  // the bedroom: the projector
  const bed = HS.AREAS.find((a) => a.z === 3);
  L.go('house', { x: Math.round(bed.x0 + 400), fl: 1, face: -1 });
  await wait(1200);
  const pj = d.querySelector('.hsvg [data-h=proj]'), cls = () => d.querySelector('.hs-proj').className; // (v2.16.12: its own layer)
  ok('a star projector on the bedside table, off to start with', !!pj && /\bm0\b/.test(cls()));
  const seen = [];
  for (let i = 0; i < 4; i++) { await click(pj, 200); seen.push((cls().match(/m(\d)/) || [])[1]); }
  ok('tapped: nebula, stars, both, off', seen.join() === '1,2,3,0', seen.join());
  await click(pj, 200);
  await click(pj, 200);
  await click(pj, 200);
  ok('its light is faint with the lights on…', getComputedStyle(d.querySelector('.hs-proj')).opacity < 0.5 && /\bon\b/.test(cls()));
  await click(d.querySelector('.hsvg [data-h=switch][data-z="3"]'), 300);
  ok('…light off: the room’s own (with the night it glows)', !/\bon\b/.test(cls()));
  // the dining room's glass door
  L.go('house', { x: HS.PATIO, fl: 0, face: -1 });
  await wait(1000);
  const sl = d.querySelector(".hsvg [data-w='patio'] .vbs rect");
  ok('the glass door’s blind: vertical slats down to the floor', !!sl && +sl.getAttribute('height') > +sl.getAttribute('width') * 10);
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
