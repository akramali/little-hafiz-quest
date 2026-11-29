// v2.14.1: My House past the Hidden Garden's pavilion (its garden on the map, the house to tap, eight rooms inside, the
// arrows to walk, duʿās, things to tap, the wardrobe/journal/muṣḥaf/tree and back in), the campfire a stop of its own,
// bedtime with the three Quls only
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  w.__occasion = '';
  const errs = watchErrors(w);
  const X = w.__lhq, prof = L.store().profiles[0];
  const tap = async (sel, ms = 500) => { const el = d.querySelector(sel); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  // 1. the Garden's map: the home garden and the house above the pavilion
  L.garden(true);
  L.go('map');
  await wait(1500);
  const house = d.querySelector('.mhouse'), pav = d.querySelector('.msummit'), yard = d.querySelector('.mhome');
  ok('the Garden: My House in its garden above the pavilion; the campfire as it was (no circle round it, v2.14.2)', !!house && !!yard && house.getBoundingClientRect().bottom < pav.getBoundingClientRect().top && !!d.querySelector('.mbedfire') && !d.querySelector('.mfirestop'));
  ok('…its garden drawn with the Garden’s own things (lamps, roses, tulips, a fountain, a bench, trees: 18 of them)', yard.querySelectorAll('svg > svg').length >= 18, yard.querySelectorAll('svg > svg').length);
  // 2. in: the door glows, then the house, at the front door
  house.scrollIntoView({ block: 'center' });
  await wait(300);
  house.click();
  await wait(200);
  ok('tapping the house: its door glows, a warm glow fills the screen', !!d.querySelector('.gtrip.htrip.in') && /#ffd36a/.test(house.innerHTML));
  await wait(1500);
  ok('…inside: the front door room, the explorer, the arrows', L.st().view === 'house' && /Front door/.test(d.querySelector('.hs-ttl').textContent) && !!d.querySelector('.hs-ex svg.ex') && d.querySelector('.hs-arr.l').disabled && !d.querySelector('.hs-arr.r').disabled);
  ok('…eight rooms; only the duʿā places marked (🤲), no other labels', d.querySelectorAll('.hs-dots i').length === 8 && d.querySelectorAll('.hsvg .hdua').length === 5);
  // 3. walking: the arrow walks to the next room, the house slides by
  await tap('.hs-arr.r', 150);
  const walking = d.querySelector('.hs-ex svg.ex.walk');
  await wait(1000);
  ok('› walks to the wardrobe (the explorer walking, the strip moving)', !!walking && L.st().z === 1 && d.querySelector('.hscr').style.getPropertyValue('--z') === '1' && /Wardrobe/.test(d.querySelector('.hs-ttl').textContent) && d.querySelectorAll('.hs-dots i.on').length === 1 && d.querySelectorAll('.hs-dots i')[1].classList.contains('on'));
  // 4. the wardrobe: My Explorer, and Back into the house, at the wardrobe
  await tap('.hsvg [data-h=wardrobe]', 400);
  ok('the wardrobe opens My Explorer', L.st().view === 'bag');
  await tap('.bar [data-act=back]', 400);
  ok('…Back: in the house again, at the wardrobe', L.st().view === 'house' && L.st().z === 1);
  // 5. the mirror: the duʿā for getting dressed, in its card under the bar
  await tap('.hsvg .hdua[data-h=mirror]', 300);
  const card = () => d.querySelector('.hs-dua:not([hidden])');
  ok('the mirror: the duʿā for getting dressed, high up (under the bar)', !!card() && /Getting dressed/.test(card().textContent) && /كَسَانِي/.test(card().textContent) && card().getBoundingClientRect().top < 140);
  await tap('.hs-dua .hd-x', 200);
  ok('…✕ closes it', !card());
  // 6. the study: the journal, the muṣḥaf on its rehal
  await tap('.hs-arr.r', 1000);
  await tap('.hsvg [data-h=journal]', 400);
  ok('the journal on the desk opens the Journal; Back: the study', L.st().view === 'journal' && (await tap('.bar [data-act=back]', 400), L.st().view === 'house' && L.st().z === 2));
  await tap('.hsvg [data-h=mushaf]', 400);
  ok('the muṣḥaf on its rehal opens Read; Back: the study', L.st().view === 'mushaf' && (await tap('.bar [data-act=back]', 400), L.st().view === 'house' && L.st().z === 2));
  // 7. the bedroom: My Tree's picture, the bed's duʿā (waking up by day, sleeping by night)
  await tap('.hs-arr.r', 1000);
  await tap('.hsvg [data-h=tree]', 600);
  ok('the picture of My Tree opens My Tree; Back: the bedroom', L.st().view === 'tree' && (await tap('.bar [data-act=back]', 400), L.st().view === 'house' && L.st().z === 3));
  L.prefs().theme = 'light';
  await tap('.hsvg [data-h=bed]', 300);
  ok('the bed by day: waking up', /Waking up/.test(card().textContent) && /أَحْيَانَا/.test(card().textContent));
  L.prefs().theme = 'dim';
  L.go('house', { z: 3 });
  await wait(600);
  await tap('.hsvg [data-h=bed]', 300);
  ok('…by night: before sleeping (Allāhumma bismika), the lamps lit', /Before sleeping/.test(card().textContent) && /Allāhumma bismika/.test(card().textContent) && !!d.querySelector('.hscr.night') && /hbeam/.test(d.querySelector('.hsvg').innerHTML));
  L.prefs().theme = 'light';
  // 8. the bathroom (its door: going in and coming out), bubbles; the kitchen's kettle; the dining table (before and after eating)
  L.go('house', { z: 4 });
  await wait(600);
  await tap('.hsvg .hdua[data-h=bathdoor]', 300);
  ok('the bathroom’s door: going in, and coming out (Ghufrānak)', /Going into the bathroom/.test(card().textContent) && /Ghufrānak/.test(card().textContent));
  const bub = await tap('.hsvg [data-h=bubble]', 200);
  ok('a bubble pops', bub.classList.contains('popped'));
  L.go('house', { z: 5 });
  await wait(600);
  const ket = await tap('.hsvg [data-h=kettle]', 200);
  ok('the kettle puffs steam', ket.classList.contains('hsteam-on'));
  L.go('house', { z: 6 });
  await wait(600);
  await tap('.hsvg .hdua[data-h=table]', 300);
  ok('the table: before eating (Bismillāh) and after', /Before eating/.test(card().textContent) && /After eating/.test(card().textContent) && /أَطْعَمَنِي/.test(card().textContent));
  const toy = (L.go('house', { z: 7 }), await wait(600), await tap('.hsvg [data-h=ride]', 200));
  ok('a toy in the play corner hops', toy.classList.contains('hbounce'));
  // 9. out: the door's duʿā, Go out, standing by the house
  L.go('house', { z: 0 });
  await wait(600);
  await tap('.hsvg [data-h=door]', 300);
  ok('the front door: the duʿā for going out, and Go out', /Going out/.test(card().textContent) && !!card().querySelector('[data-act=hout]'));
  card().querySelector('[data-act=hout]').click();
  await wait(2000);
  const ex = d.querySelector('.mex'), hs = d.querySelector('.mhouse');
  const exr = ex.getBoundingClientRect(), hr = hs.getBoundingClientRect();
  ok('…out: the Garden, standing by the house', L.st().view === 'map' && L.garden() && X.spot() === 'home' && Math.abs(exr.bottom - hr.bottom) < 90 && exr.left > hr.left && exr.left < hr.right, [exr.left, exr.bottom, hr.left, hr.right, hr.bottom].map(Math.round).join(','));
  // 10. bedtime: three Quls only; out, standing at the campfire
  w.__bedtime = true;
  d.querySelector('.mbedfire').click();
  await wait(1700);
  ok('bedtime: the three Quls only (three dots, no duʿā)', L.st().view === 'bedtime' && d.querySelectorAll('.btdots [data-act=btgo]').length === 3 && !/bismika/i.test(d.querySelector('.btscr').textContent));
  for (let j = 0; j < 9; j++) {
    if (d.querySelector('[data-act=btsaid]:not([disabled])')) d.querySelector('[data-act=btsaid]').click();
    await wait(j % 3 === 2 ? 1800 : 120);
  }
  ok('…all three said: goodnight', !!d.querySelector('[data-act=btbye]'));
  d.querySelector('[data-act=btbye]').click();
  await wait(2000);
  const fr = d.querySelector('.mbedfire').getBoundingClientRect(), ex2 = d.querySelector('.mex').getBoundingClientRect();
  ok('…back in the Garden, standing at the campfire', L.st().view === 'map' && X.spot() === 'fire' && Math.abs(ex2.left - fr.right) < 60 && Math.abs(ex2.bottom - fr.bottom) < 70, [ex2.left, ex2.bottom, fr.right, fr.bottom].map(Math.round).join(','));
  ok('no game errors', errs.length === 0, errs.join(' | '));
  done();
})();
