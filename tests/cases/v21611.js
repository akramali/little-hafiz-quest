// v2.16.11: the star projector's light holds still (only small sparkles twinkle); doors open show their thickness, a
// board drawn along the free edge; the duʿā cards that come up by themselves (stairs, the bathroom's door) fade away
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  w.__occasion = '';
  w.__bedtime = false;
  const errs = watchErrors(w);
  const HS = w.LHQ_ART.HOUSE;
  const click = async (el, ms = 300) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  L.garden(true);
  const bed = HS.AREAS.find((a) => a.z === 3);
  L.go('house', { x: Math.round(bed.x0 + 400), fl: 1, face: -1 });
  await wait(1200);
  for (let i = 0; i < 3; i++) await click(d.querySelector('.hsvg [data-h=proj]'), 200);
  await wait(400);
  const pl = d.querySelector('.hs-proj'), moving = [...pl.querySelectorAll('i')].filter((e) => getComputedStyle(e).animationName !== 'none');
  ok('the projector on (v2.16.12): its light in a layer of its own over the house, drifting and twinkling there (not in the house’s drawing)', !d.querySelector('.hsvg .hproj') && getComputedStyle(pl).display === 'block' && moving.length >= 12, moving.length);
  ok('…cut to the bedroom’s walls and ceiling by a stencil of the room (an image)', /^url\("data:image\/svg\+xml/.test(pl.style.webkitMaskImage || pl.style.maskImage) && +getComputedStyle(pl).zIndex < +getComputedStyle(d.querySelector('.hs-ex')).zIndex);
  // a cupboard / fridge door: its edge
  const kit = HS.AREAS.find((a) => a.z === 5);
  L.go('house', { x: Math.round(kit.x0 + 300), fl: 0, face: -1 });
  await wait(1200);
  const door = d.querySelector(".hsvg .hx[data-fx='open']");
  await click(door, 300);
  const edge = door.querySelector('.hdedge');
  ok('a door opened shows its thickness: a board along its free edge', !!edge && door.classList.contains('isopen') && getComputedStyle(edge).display !== 'none' && edge.querySelector('rect').getAttribute('stroke') === '#2b2340');
  await click(door, 300);
  ok('…shut again: the edge hidden', getComputedStyle(edge).display === 'none');
  // the stairs: the duʿā comes up by itself, and goes away by itself
  L.go('house', { x: HS.ENTRY.x + 300, fl: 0, face: 1 });
  await wait(1200);
  await click(d.querySelector('[data-act=hfl]'), 100);
  const card = d.querySelector('.hs-dua');
  const t0 = Date.now();
  while ((card.hidden || !/Going up/.test(card.textContent)) && Date.now() - t0 < 12000) await wait(100);
  ok('going up the stairs: its duʿā comes up by itself', !card.hidden && /Going up/.test(card.textContent));
  while (!card.hidden && Date.now() - t0 < 25000) await wait(200);
  ok('…and goes away by itself a few seconds later', card.hidden);
  // the bathroom's door, upstairs: going in, coming out
  const ward = HS.AREAS.find((a) => a.z === 1), bath = HS.AREAS.find((a) => a.z === 4);
  L.go('house', { x: Math.round(ward.x0 + 300), fl: 1, face: 1 });
  await wait(1200);
  let sawIn = false, sawOut = false;
  const watch = setInterval(() => { if (!card.hidden && /Going into the bathroom/.test(card.textContent)) sawIn = true; if (!card.hidden && /Coming out/.test(card.textContent)) sawOut = true; }, 50);
  await click(d.querySelector('[data-act=hgo][data-d="1"]'), 100);
  const t1 = Date.now();
  while (!sawIn && Date.now() - t1 < 8000) await wait(100);
  ok('through the bathroom’s door: “Going into the bathroom” by itself', sawIn);
  while (d.querySelector('.hs-ex .walk') && Date.now() - t1 < 12000) await wait(100);
  await wait(300);
  await click(d.querySelector('[data-act=hgo][data-d="-1"]'), 100);
  const t2 = Date.now();
  while (!sawOut && Date.now() - t2 < 8000) await wait(100);
  clearInterval(watch);
  ok('…and “Coming out” on the way back', sawOut);
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
