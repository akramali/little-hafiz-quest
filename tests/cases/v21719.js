// v2.17.19: toys that light up and spin (a spinner watch, a pinwheel, a bubble wand, a spinning top, party shades, a
// twinkle crown, a star-pattern shield): tapping the explorer sets them off at once; and new arrivals turn up among surprises
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  const errs = watchErrors(w);
  w.__month = 5;
  const A = w.LHQ_ART, plain = A.explorer({}, {}, { view: 'front' });
  const T = [['spinner-watch', 'watch'], ['pinwheel-stick', 'stick'], ['bubble-wand', 'stick'], ['top-buddy', 'pet'], ['party-shades', 'glasses'], ['twinkle-crown', 'hat'], ['tile-shield', 'shield']];
  const bad = T.filter(([id, slot]) => { const it = A.ITEMS.find((x) => x.id === id); return !it || !it.drop || it.slot !== slot || !it.fresh || A.explorer({}, { [slot]: id }, { view: 'front' }) === plain || !/<path/.test(A.item(id)) || !/pr-mv-(spinw|rgb|bulb|tstripe|bub)/.test(A.explorer({}, { [slot]: id }, { view: 'front' })); });
  ok('7 toys among the surprises, each drawn and able to light up or spin', !bad.length, bad.map((x) => x[0]).join());
  // a star wand or a disco shield won before (they gave way): the new ones in their place, worn as they were
  const X = w.__lhq, old = Object.assign(JSON.parse(JSON.stringify(L.store().profiles[0])), { items: ['star-wand', 'disco-shield'], got: ['i:star-wand'], outfit: { stick: 'star-wand', shield: 'disco-shield' } });
  const cp = X.cleanProfile(old);
  ok('a star wand and a disco shield won before: a bubble wand and a star-pattern shield now, still worn', cp.items.includes('bubble-wand') && cp.items.includes('tile-shield') && cp.outfit.stick === 'bubble-wand' && cp.outfit.shield === 'tile-shield' && cp.got.includes('i:bubble-wand'), JSON.stringify([cp.items, cp.outfit]));
  // wearing the spinner watch, tapped in My Explorer: it spins and glows now (its show started over)
  const p = L.store().profiles[0];
  p.items.push('spinner-watch');
  p.outfit.watch = 'spinner-watch';
  L.go('bag', { tab: 'watch' });
  await wait(800);
  const ex = d.querySelector('[data-act=exmove]'), sp = () => ex.querySelector('.pr-mv-spinw');
  ok('the spinner watch is on the wrist (its spinner and glow)', !!sp() && !!ex.querySelector('.pr-mv-rgb'));
  const before = w.getComputedStyle(sp()).animationDelay;
  ex.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(150);
  ok('tapped: the toy shows now (its delay reset)', w.getComputedStyle(sp()).animationDelay === '0s' && before !== '0s', before + ' → ' + w.getComputedStyle(sp()).animationDelay);
  // new arrivals: about half the things given are new ones (they're a small share of all there is)
  let n = 0, fr = 0;
  for (let t = 0; t < 400; t++) {
    const q = JSON.parse(JSON.stringify(L.store().profiles[0]));
    q.pending = []; q.got = ['s:moon']; q.items = [];
    if (!L.surprise(q, false, true)) continue;
    const g = q.pending[0], it = g && g.k === 'i' && A.ITEMS.find((x) => x.id === g.id);
    if (!it) continue;
    n++;
    if (it.fresh) fr++;
  }
  const all = A.ITEMS.filter((x) => x.drop && x.for !== 'girl'), share = all.filter((x) => x.fresh).length / all.length;
  log(`new arrivals: ${(share * 100).toFixed(0)}% of the things there are, ${((fr / n) * 100).toFixed(0)}% of the things given`);
  ok('new arrivals turn up far more often than their share', fr / n > 0.45 && fr / n > share + 0.15, (fr / n).toFixed(2));
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
