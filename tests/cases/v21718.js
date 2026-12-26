// v2.17.18: the bedroom's tower fan (tapped, or its remote on the bedside table: blowing and turning side to side, the
// display lit; again: off; kept like the lights); and 16 new buddies among the surprises, each drawn
(async () => {
  fixture();
  let { w, d, L } = await openGame();
  const errs = watchErrors(w);
  const click = async (el, ms = 400) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const A = w.LHQ_ART, HS = A.HOUSE, a = HS.AREAS.find((x) => x.z === 3);
  L.garden(true);
  L.go('house', { x: Math.round(HS.at(3, 3 * HS.ZW + 560, 0)[0]), fl: a.fl, face: 1 });
  await wait(1200);
  const fan = () => d.querySelector('.hsvg [data-h=fan]');
  ok('a tower fan in the bedroom, its remote on the bedside table; off', !!fan() && !!d.querySelector('.hsvg [data-h=fanremote]') && !fan().classList.contains('on'));
  await click(fan());
  ok('tapped: on (blowing, turning; kept on this phone)', fan().classList.contains('on') && w.getComputedStyle(fan().querySelector('.hfan-air')).opacity === '1' && L.prefs().house[L.store().cur].f === 1);
  await click(d.querySelector('.hsvg [data-h=fanremote]'));
  ok('the remote: off', !fan().classList.contains('on') && !L.prefs().house[L.store().cur].f);
  await click(d.querySelector('.hsvg [data-h=fanremote]'));
  ({ w, d, L } = await openGame());
  await wait(300);
  await click(d.querySelector('[data-act=begin]'), 1600);
  if (L.st().view !== 'house') { L.garden(true); L.go('house', { x: Math.round(HS.at(3, 3 * HS.ZW + 560, 0)[0]), fl: a.fl, face: 1 }); await wait(1200); }
  ok('the game opened again: still on', !!fan() && fan().classList.contains('on'));
  const B = ['robot-buddy', 'earth-buddy', 'saturn-buddy', 'moon-buddy', 'rocket-pal', 'tower-crane', 'bike-buddy', 'blob-buddy', 'cloud-buddy', 'jelly-buddy', 'melon-buddy', 'blanket-bear', 'cat-cushion', 'sunflower-buddy', 'bread-buddy', 'phone-buddy', 'cube-buddy', 'bulb-buddy', 'bottle-buddy', 'jet-plane']; // (v2.17.21: + 5)
  const A2 = w.LHQ_ART, plain = A2.explorer({}, {}, { view: 'front' });
  const bad = B.filter((id) => { const it = A2.ITEMS.find((x) => x.id === id); return !it || !it.drop || it.slot !== 'pet' || A2.explorer({}, { pet: id }, { view: 'front' }) === plain || !/<path/.test(A2.item(id)); });
  ok('20 new buddies among the surprises (v2.17.21: + a phone, a cube, a bulb, a bottle, a jet), each drawn and walking beside the explorer (no corgi: the puppy is one)', !bad.length && !A2.ITEMS.some((x) => x.id === 'corgi-buddy'), bad.join());
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
