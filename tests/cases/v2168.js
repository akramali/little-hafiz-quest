// v2.16.8: the backyard's butterflies fly off when tapped and come back; a tap in the tree's crown (between its leaves)
// waters it; My Tree's sky, hills and grass reach any screen's edges; the top bar's colour runs edge to edge
(async () => {
  const full = (parts) => ({ parts: Array.from({ length: parts }, () => ({ learn: 1, words: 1, order: 1, next: 1, path: 3, la: 0, wa: 0 })), all: parts > 1 ? 3 : 0 });
  const prog = {};
  for (let n = 78; n <= 114; n++) prog[n] = full(1);
  fixture({ prog, grow: [400, '', []] });
  const { w, d, L, idx } = await openGame();
  w.__occasion = '';
  w.__bedtime = false;
  const errs = watchErrors(w);
  L.garden(true);
  L.go('yard');
  await wait(1500);
  const bf = d.querySelector('.ysvg .ybut');
  ok('the backyard’s butterflies can be tapped', d.querySelectorAll('.ysvg .ybut').length === 4 && bf.dataset.act === 'ybird');
  bf.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(200);
  ok('tapped: it flies off (and comes back later, as the birds do)', bf.classList.contains('away'));
  const tr = d.querySelector('.ysvg .ytree'), r = tr.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.3;
  const el = d.elementFromPoint(x, y);
  ok('(the tap lands between the leaves, on the sky)', !el.closest('.ytree'));
  el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
  const t0 = Date.now();
  while (!d.querySelector('.ysvg .ywetp') && Date.now() - t0 < 9000) await wait(100);
  ok('a tap in the tree’s crown waters the tree', !!d.querySelector('.ysvg .ywetp'));
  // My Tree: its far scenery is wide enough for a very wide screen (7:1)
  const t = w.LHQ_ART.tree({ size: 0.5, night: false, seed: 1 }) || {};
  ok('My Tree’s sky, hills and grass reach x −3000…3400 (a 7:1 screen)', /x="-3000"[^>]*width="6400"/.test(t.back || '') && /M-3000 606/.test(t.back || '') && /3400 1100L-3000 1100Z/.test(t.back || ''));
  // the top bar
  L.go('surah', { i: idx(79), p: 0 });
  await wait(1000);
  const bar = d.querySelector('.bar'), bi = getComputedStyle(bar).borderImageSource, bo = getComputedStyle(bar).borderImageOutset;
  ok('the top bar’s colour runs to both edges of a wide screen (v2.16.16: a border image reaching out, which never widens the page)', /gradient/.test(bi) && /vmax|px/.test(bo) && d.documentElement.scrollWidth <= w.innerWidth, bi + ' ' + bo);
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
