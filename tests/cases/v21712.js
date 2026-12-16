// v2.17.12: the puzzle: a piece held near the top or the bottom of the screen scrolls the page that way (to reach a
// place off the screen), and stops when it's let go
(async () => {
  const full = (parts) => ({ parts: Array.from({ length: parts }, () => ({ learn: 1, words: 1, order: 1, next: 1, path: 3, la: 0, wa: 0 })), all: 0 });
  fixture({ prog: { 78: full(4) } });
  let { w, d, L, idx } = await openGame();
  const np = w.LHQ_DATA.surahs[idx(78)].parts ? w.LHQ_DATA.surahs[idx(78)].parts.length : 0;
  if (np && np !== 4) { fixture({ prog: { 78: full(np) } }); ({ w, d, L, idx } = await openGame()); }
  const errs = watchErrors(w);
  L.go('surah', { i: idx(78), p: 'all' });
  await wait(200);
  d.querySelector('.qstep[data-act=order]').click();
  await wait(900);
  const H = w.innerHeight;
  ok('the puzzle is taller than the screen', d.documentElement.scrollHeight > H + 100, d.documentElement.scrollHeight + ' vs ' + H);
  w.scrollTo(0, 400);
  await wait(100);
  const card = d.querySelector('.pcard'), r = card.getBoundingClientRect();
  const pe = (t, x, y, el) => (el || d).dispatchEvent(new w.PointerEvent(t, { pointerId: 9, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const cx = r.left + r.width / 2;
  pe('pointerdown', cx, r.top + 10, card);
  pe('pointermove', cx, r.top + 40);
  pe('pointermove', cx, 30);
  const y0 = w.scrollY;
  await wait(500);
  const y1 = w.scrollY;
  ok('held near the top: the page scrolls up', y1 < y0 - 40, y0 + ' → ' + y1);
  pe('pointermove', cx, H - 10);
  await wait(500);
  const y2 = w.scrollY;
  ok('held near the bottom: it scrolls down', y2 > y1 + 40, y1 + ' → ' + y2);
  pe('pointermove', cx, H / 2);
  await wait(300);
  const y3 = w.scrollY;
  await wait(300);
  ok('in the middle: it stays', Math.abs(w.scrollY - y3) < 2);
  pe('pointermove', cx, H - 10);
  await wait(200);
  pe('pointerup', cx, H - 10);
  const y4 = w.scrollY;
  await wait(500);
  ok('let go: the scrolling stops', Math.abs(w.scrollY - y4) < 2 && !d.querySelector('.drag-ghost'));
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
