// v2.14.1, v2.14.4: My House past the Hidden Garden's pavilion: its garden on the map (things to tap), the house to tap;
// inside, one space to swipe through: tapping anything walks the explorer there (facing the way they go), everything
// moves, the duʿās (coming in, going out, clothes, the mirror, sleeping/waking, the bathroom, eating) under the bar, a tap
// outside closes them, no transliteration when it's off; the wardrobe/journal/muṣḥaf/tree and back in; the bathroom's
// doors swing as you pass; the light switch; the campfire a stop; bedtime: Āyat al-Kursī, Āmanar-Rasūl, the three Quls
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  w.__occasion = '';
  const errs = watchErrors(w);
  const X = w.__lhq, prof = L.store().profiles[0];
  const click = async (el, ms = 400) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const tap = async (sel, ms) => click(d.querySelector(sel), ms);
  const card = () => d.querySelector('.hs-dua:not([hidden])');
  const exMid = () => { const r = d.querySelector('.hs-ex').getBoundingClientRect(); return r.left + r.width / 2; };
  const within = (el) => { const r = el.getBoundingClientRect(); return Math.abs(exMid() - (r.left + r.width / 2)) < 140; };
  // 1. the Garden's map: the home garden (things to tap) and the house above the pavilion
  L.garden(true);
  L.go('map');
  await wait(1500);
  const house = d.querySelector('.mhouse'), pav = d.querySelector('.msummit'), yard = d.querySelector('.mhome');
  ok('the Garden: My House in its garden above the pavilion; the campfire as it was (no circle)', !!house && !!yard && house.getBoundingClientRect().bottom < pav.getBoundingClientRect().top && !!d.querySelector('.mbedfire') && !d.querySelector('.mfirestop'));
  ok('…its garden drawn with the Garden’s own things, each to tap', yard.querySelectorAll('svg > g.yx').length >= 18, yard.querySelectorAll('.yx').length);
  const yx = yard.querySelector('.yx[data-fx=wiggle]');
  yx.scrollIntoView({ block: 'center' });
  await click(yx, 150);
  ok('…tapped, a tree wiggles', yx.classList.contains('fx-wiggle'));
  ok('the Garden’s fountain flows, its birdhouse’s bird peeps out, its lamps are lit', /lhq-flow/.test(w.LHQ_ART.props['garden-fountain']) && /lhq-bpeek/.test(w.LHQ_ART.props['garden-birdhouse']) && /lhq-lglow/.test(w.LHQ_ART.props['garden-lamp']) && w.getComputedStyle(yard.querySelector('.lhq-flow')).animationName !== 'none');
  // 2. in: the door glows; inside at the front door, the duʿā for coming home
  house.scrollIntoView({ block: 'center' });
  await wait(300);
  house.click();
  await wait(200);
  ok('tapping the house: its door glows, a warm glow fills the screen', !!d.querySelector('.gtrip.htrip.in') && /#ffd36a/.test(house.innerHTML));
  await wait(2000);
  ok('…inside, at the front door: the duʿā for coming home', L.st().view === 'house' && /Front door/.test(d.querySelector('.hs-ttl').textContent) && !!card() && /Coming home/.test(card().textContent) && /وَلَجْنَا/.test(card().textContent));
  // a tap outside the card closes it
  await click(d.querySelector('.hs-ttl'), 150);
  ok('a tap outside the duʿā card closes it', !card());
  ok('…a long space of eight rooms; only the duʿā places marked (🤲); lots of things to tap', d.querySelectorAll('.hs-dots i').length === 8 && d.querySelectorAll('.hsvg .hdua').length === 7 && d.querySelectorAll('.hsvg .hx').length > 150);
  // 3. the arrows: the explorer walks to the next room (the view follows), facing that way
  await tap('.hs-arr.r', 120);
  const walking = !!d.querySelector('.hs-ex svg.ex.walk');
  await wait(1600);
  ok('› walks into the wardrobe room (walking, the view following, the room named)', walking && L.st().x === 585 && Math.abs(exMid() - w.innerWidth / 2) < 30 && /Wardrobe/.test(d.querySelector('.hs-ttl').textContent));
  await tap('.hs-arr.l', 1500);
  ok('‹ walks back, facing left, and stays facing left after', !!d.querySelector('.hs-ex.left') && L.st().face === -1);
  // 4. tap anything: it moves, and the explorer walks over to it
  L.go('house', { x: 585, face: 1 });
  await wait(700);
  const hat = d.querySelector('.hsvg [data-h=hat]');
  await click(hat, 120);
  ok('a hat in the wardrobe hops at once', hat.classList.contains('fx-hop'));
  // the wardrobe: the duʿā for wearing clothes, then Get dressed: My Explorer, and Back into the house
  await tap('.hsvg .hdua[data-h=wardrobe]', 900);
  ok('the wardrobe: the duʿā for wearing clothes, with 👕 Get dressed', !!card() && /Wearing clothes/.test(card().textContent) && !!card().querySelector('[data-act=hbag]'));
  await click(card().querySelector('[data-act=hbag]'), 500);
  ok('…Get dressed opens My Explorer', L.st().view === 'bag');
  await tap('.bar [data-act=back]', 600);
  ok('…Back: in the house again, by the wardrobe', L.st().view === 'house' && Math.abs(L.st().x - 585) < 140);
  // the mirror's own duʿā; no transliteration when it's switched off
  L.prefs().translit = false;
  await tap('.hsvg .hdua[data-h=mirror]', 1200);
  ok('the mirror: the duʿā for looking in the mirror, no transliteration (switched off)', /Looking in the mirror/.test(card().textContent) && /حَسَّنْتَ/.test(card().textContent) && !card().querySelector('.tr'));
  L.prefs().translit = true;
  // 5. the study: the journal (a real tap lands on it), the muṣḥaf
  L.go('house', { x: 950, face: 1 });
  await wait(700);
  const j = d.querySelector('.hsvg [data-h=journal]'), jr = j.getBoundingClientRect(), under = d.elementFromPoint(jr.left + jr.width / 2, jr.top + jr.height / 2);
  ok('the journal on the desk is what a finger lands on', !!under && !!under.closest('[data-h=journal]'), under && under.tagName);
  await click(j, 1300);
  ok('…it opens the Journal; Back: the study', L.st().view === 'journal' && (await tap('.bar [data-act=back]', 600), L.st().view === 'house' && L.prefs() && Math.abs(L.st().x - 950) < 160));
  await tap('.hsvg [data-h=mushaf]', 1400);
  ok('the muṣḥaf on its rehal opens Read; Back: the study', L.st().view === 'mushaf' && (await tap('.bar [data-act=back]', 600), L.st().view === 'house'));
  // 6. the bedroom: My Tree's picture; the bed by day and by night; the lights
  L.go('house', { x: 1340, face: 1 });
  await wait(700);
  await tap('.hsvg [data-h=tree]', 900);
  ok('the picture of My Tree opens My Tree; Back: the bedroom', L.st().view === 'tree' && (await tap('.bar [data-act=back]', 600), L.st().view === 'house' && Math.abs(L.st().x - 1340) < 160));
  L.prefs().theme = 'light';
  await tap('.hsvg .hdua[data-h=bed]', 1000);
  ok('the bed by day: waking up', /Waking up/.test(card().textContent));
  ok('…by day the lights are off, the switch turns them on', !d.querySelector('.hscr.lit') && (await tap('[data-act=hlight]', 200), !!d.querySelector('.hscr.lit')));
  L.prefs().theme = 'dim';
  L.go('house', { x: 1340, face: 1 });
  await wait(700);
  await tap('.hsvg .hdua[data-h=bed]', 1000);
  ok('…by night: before sleeping (Allāhumma bismika), the lights on', /Before sleeping/.test(card().textContent) && /Allāhumma bismika/.test(card().textContent) && !!d.querySelector('.hscr.night.lit'));
  ok('…the night lights small and soft (no big beams)', !d.querySelector('.hsvg [fill="url(#hbeam)"]') && d.querySelectorAll('.hsvg .hlights ellipse').length > 15);
  L.prefs().theme = 'light';
  // 7. the bathroom's doors: shut, open as the explorer walks through, shut again behind
  L.go('house', { x: 1340, face: 1 });
  await wait(700);
  const door = d.querySelector('.hdoor[data-door="1560"]');
  ok('the bathroom door is shut', !!door && !door.classList.contains('open'));
  await tap('.hs-arr.r', 300);
  ok('…walking through, it swings open', door.classList.contains('open'));
  await wait(1500);
  ok('…the bathroom: going in and coming out, at its door', (await tap('.hsvg .hdua[data-h=bathdoor]', 600), /Going into the bathroom/.test(card().textContent) && /Ghufrānak/.test(card().textContent)));
  const bub = await tap('.hsvg [data-h=bubble]', 150);
  ok('a bubble pops', bub.classList.contains('fx-pop'));
  const drip = await tap('.hsvg [data-h=sink]', 150);
  ok('the sink drips', drip.classList.contains('fx-drip'));
  // 8. the kitchen, the dining room, the play corner
  L.go('house', { x: 1950 + 195, face: 1 });
  await wait(700);
  const fr = await tap('.hsvg [data-h=fridge]', 150), ket = await tap('.hsvg [data-h=kettle]', 150);
  ok('the fridge opens, the kettle steams', fr.classList.contains('fx-open') && ket.classList.contains('fx-steam'));
  L.go('house', { x: 2340 + 195, face: 1 });
  await wait(700);
  const plate = await tap('.hsvg [data-h=plate]', 150);
  ok('a plate spins', plate.classList.contains('fx-spin'));
  await tap('.hsvg .hdua[data-h=table]', 1200);
  ok('the table: before eating and after', /Before eating/.test(card().textContent) && /After eating/.test(card().textContent));
  L.go('house', { x: 2730 + 195, face: 1 });
  await wait(700);
  const rocket = [...d.querySelectorAll('.hsvg [data-h=ride][data-fx=fly]')][0];
  await click(rocket, 150);
  ok('the toy rocket flies', rocket.classList.contains('fx-fly'));
  // 9. out: the door's duʿā, Go out, standing by the house
  L.go('house', { x: 140, face: 1 });
  await wait(700);
  await tap('.hsvg .hdua[data-h=door]', 800);
  ok('the front door: the duʿā for going out, and Go out', /Going out/.test(card().textContent) && !!card().querySelector('[data-act=hout]'));
  card().querySelector('[data-act=hout]').click();
  await wait(2000);
  const ex = d.querySelector('.mex'), hs = d.querySelector('.mhouse');
  const exr = ex.getBoundingClientRect(), hr = hs.getBoundingClientRect();
  ok('…out: the Garden, standing by the house', L.st().view === 'map' && L.garden() && X.spot() === 'home' && Math.abs(exr.bottom - hr.bottom) < 90 && exr.left > hr.left && exr.left < hr.right);
  // 10. bedtime: Āyat al-Kursī and Āmanar-Rasūl (once each), then the three Quls; out, standing at the campfire
  w.__bedtime = true;
  d.querySelector('.mbedfire').click();
  await wait(1700);
  ok('bedtime: Āyat al-Kursī first (once), five in all', L.st().view === 'bedtime' && d.querySelectorAll('.btdots [data-act=btgo]').length === 5 && /Āyat al-Kursī/.test(d.querySelector('.btsay').textContent) && d.querySelectorAll('.btbeads i').length === 1);
  ok('…Listen plays it, no Basmalah before it', JSON.stringify(X.fabTarget().items) === '[[202,1]]', JSON.stringify(X.fabTarget().items));
  d.querySelector('[data-act=btsaid]').click();
  await wait(1900);
  ok('…then Āmanar-Rasūl (once)', /Āmanar-Rasūl/.test(d.querySelector('.btsay').textContent) && d.querySelectorAll('.btbeads i').length === 1);
  d.querySelector('[data-act=btsaid]').click();
  await wait(1900);
  ok('…then Al-Ikhlāṣ, three times', /Al-Ikhlāṣ/.test(d.querySelector('.btsay').textContent) && d.querySelectorAll('.btbeads i').length === 3);
  for (let j2 = 0; j2 < 9; j2++) {
    if (d.querySelector('[data-act=btsaid]:not([disabled])')) d.querySelector('[data-act=btsaid]').click();
    await wait(j2 % 3 === 2 ? 1900 : 120);
  }
  ok('…all said: goodnight', !!d.querySelector('[data-act=btbye]'));
  d.querySelector('[data-act=btbye]').click();
  await wait(2000);
  const fire = d.querySelector('.mbedfire').getBoundingClientRect(), ex2 = d.querySelector('.mex').getBoundingClientRect();
  ok('…back in the Garden, standing at the campfire', L.st().view === 'map' && X.spot() === 'fire' && Math.abs(ex2.left - fire.right) < 60 && Math.abs(ex2.bottom - fire.bottom) < 70);
  ok('the map’s moon a little bigger (76 px), bobbing quicker', (L.go('map'), await wait(1200), !!d.querySelector('.mmoon') && Math.round(d.querySelector('.mmoon').getBoundingClientRect().width) === 76));
  ok('no game errors', errs.length === 0, errs.join(' | '));
  done();
})();
