// v2.16.14: indoors the walking stick stands in the barrel (the explorer without it); eating (and drinking) brings its
// duʿā, opening the wardrobe the clothes' one; the overlay over the explorer has the walls and frames, not the door
// itself (they pass in front of it), cleared when they arrive; bedtime fills a wide screen
(async () => {
  fixture({ items: ['twig', 'crystal-staff'], outfit: { stick: 'crystal-staff' } });
  const { w, d, L } = await openGame();
  w.__occasion = '';
  w.__bedtime = false;
  const errs = watchErrors(w);
  const HS = w.LHQ_ART.HOUSE;
  const click = async (el, ms = 300) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  L.garden(true);
  L.go('house', { x: HS.ENTRY.x + 300, fl: 0, face: 1 });
  await wait(1200);
  const sticks = [...d.querySelectorAll('.hsvg [data-h=stick]')].map((x) => x.dataset.id);
  ok('indoors the stick they carry stands first in the barrel by the door', sticks[0] === 'crystal-staff', sticks.join());
  ok('…and the explorer has none in hand', !d.querySelector('.hs-ex .hs-exin').innerHTML.includes('crystal') && L.store().profiles[0].outfit.stick === 'crystal-staff');
  ok('the walls over the explorer: no door panel in them (they go in front of an open door)', [...d.querySelectorAll('.hs-top .hwtop')].every((g) => !g.innerHTML.includes('#b07a45')));
  // the wardrobe opened: the clothes' duʿā
  const wd = d.querySelector('.hsvg [data-h=wdoor]');
  if (wd && !wd.classList.contains('shut')) await click(wd, 300); // (shut it first)
  await click(wd, 100);
  const card = d.querySelector('.hs-dua');
  const t0 = Date.now();
  while ((card.hidden || !/Wearing clothes/.test(card.textContent)) && Date.now() - t0 < 9000) await wait(100);
  ok('opening the wardrobe: the duʿā for clothes', !card.hidden && /Wearing clothes/.test(card.textContent));
  // eating: its duʿā
  await click(d.querySelector('.hd-x') || card, 200);
  const food = d.querySelector(".hsvg .hx[data-fx='eat']");
  await click(food, 100);
  const t1 = Date.now();
  while ((card.hidden || !/Before eating/.test(card.textContent)) && Date.now() - t1 < 9000) await wait(100);
  ok('eating: the duʿā before (and after) eating', !card.hidden && /Before eating/.test(card.textContent) && /After eating/.test(card.textContent));
  ok('…which goes away by itself', await (async () => { const t = Date.now(); while (!card.hidden && Date.now() - t < 12000) await wait(200); return card.hidden; })());
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
