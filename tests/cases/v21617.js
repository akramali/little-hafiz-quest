// v2.16.17: a windmill sign held near the tray (the map scrolling under it) whose finger-up never comes: opening a
// sūrah, its page stays at the top (the drag's scrolling stops off the map; it went on every frame and scrolled the
// sūrah's page up and away)
(async () => {
  fixture();
  const { w, d, L, idx } = await openGame();
  w.__occasion = '';
  w.__bedtime = false;
  w.__windW = 0;
  const errs = watchErrors(w);
  const click = async (el, ms = 200) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); };
  L.go('map');
  await wait(1500);
  const mill = () => d.querySelector('#map .mprop[data-k="meadow-windmill"]');
  mill().scrollIntoView({ block: 'center' });
  for (let i = 0; i < 5; i++) await click(mill(), 120);
  await wait(700);
  await click(d.querySelector('[data-act=windgo]'), 1500);
  const ic = d.querySelector('.wtray .wico'), r = ic.getBoundingClientRect();
  const pe = (t, x, y) => ic.dispatchEvent(new w.PointerEvent(t, { pointerId: 7, clientX: x, clientY: y, bubbles: true }));
  pe('pointerdown', r.left + 20, r.top + 20);
  pe('pointermove', r.left + 20, w.innerHeight - 15); // (held low, by the tray: the map scrolls)
  await wait(400);
  const y0 = w.scrollY;
  await wait(300);
  ok('(the sign held near the tray scrolls the map)', w.scrollY !== y0 || d.documentElement.scrollHeight - w.innerHeight - w.scrollY < 5);
  // no finger-up: a sūrah is opened
  L.go('surah', { i: idx(113), p: 0 });
  await wait(200);
  const ys = [];
  for (let k = 0; k < 8; k++) { ys.push(Math.round(w.scrollY)); await wait(150); }
  ok('the sūrah’s page stays at the top (no scrolling left over from the drag)', ys.every((y) => y === 0), ys.join(','));
  ok('…and the sign being dragged is gone', !d.querySelector('.wghost'));
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
