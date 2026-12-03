// v2.14.12: My House, more to do: curtains drawn and opened (a window's two together; the shower curtain too); the
// teepee's flaps open on a buddy (a different one each time); a toothbrush: paste, then brushing teeth; anything to eat
// flies to the explorer's mouth; a stick or a bag by the door taken; the reading/bedside lamps switch their room's
// light; bath bubbles pop or float up; the home garden lets things out (fruit falls, a butterfly rises); zoomed in, the
// drawings keep moving (v2.14.13: nothing paused), the house pans every way
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  // (v2.15.0) a place in the old one-floor strip of rooms, in the two-floor house
  const HS = w.LHQ_ART.HOUSE, at = (sx) => { const z = Math.min(7, Math.floor(sx / 820)); return { x: Math.round(HS.at(z, sx, 0)[0]), fl: HS.AREAS.find((a) => a.z === z).fl }; };
  w.__occasion = '';
  const errs = watchErrors(w);
  const click = async (el, ms = 400) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const prof = L.store().profiles[0];
  prof.items.push('crystal-staff', 'book-pouch', 'kitten-buddy', 'bee-buddy', 'turtle-buddy');
  L.prefs().theme = 'light';
  L.garden(true);
  // curtains
  L.go('house', Object.assign(at(2050), { face: 1 }));
  await wait(900);
  const cs = () => [...d.querySelectorAll('.hsvg [data-h=curtain][data-w="' + d.querySelector('.hsvg [data-h=curtain]').dataset.w + '"]')];
  await click(cs()[0], 600);
  ok('curtains: a tap draws both across the window', cs().length === 2 && cs().every((c) => c.classList.contains('shut')) && w.getComputedStyle(cs()[1].querySelector('.cu-shut')).display !== 'none');
  await click(cs()[1], 600);
  ok('…another opens them', cs().every((c) => !c.classList.contains('shut')));
  // the reading lamp switches the study's light
  const lit0 = !!d.querySelector('.hsvg .hrlit[data-z="2"].on');
  await click(d.querySelector('.hsvg [data-h=desklamp]'), 300);
  ok('the reading lamp switches the study’s light', !!d.querySelector('.hsvg .hrlit[data-z="2"].on') !== lit0);
  // the teepee
  L.go('house', Object.assign(at(6000), { face: 1 }));
  await wait(900);
  const tp = d.querySelector('.hsvg [data-h=teepee]');
  await click(tp, 700);
  const pal1 = tp.dataset.last;
  ok('the teepee: its flaps open on a buddy inside', tp.classList.contains('open') && !!tp.querySelector('.htent-pal svg') && /buddy/.test(pal1 || ''));
  await click(tp, 500);
  await click(tp, 700);
  ok('…closed and opened again: a different buddy', tp.classList.contains('open') && tp.dataset.last !== pal1, pal1 + ' → ' + tp.dataset.last);
  // brushing teeth
  L.go('house', Object.assign(at(3560), { face: -1 }));
  await wait(900);
  const brush = d.querySelector('.hsvg [data-h=brush]');
  await click(brush, 250);
  ok('a toothbrush: toothpaste on it', brush.classList.contains('pasted') && w.getComputedStyle(brush.querySelector('.hpaste')).opacity !== '0');
  await wait(600);
  ok('…and the explorer brushes their teeth (the brush at their mouth, foam)', !!d.querySelector('.hs-ex .hs-brushing svg') && d.querySelectorAll('.hs-ex .hs-brushing i').length === 3);
  await wait(1800);
  ok('…then a sparkle, the paste used up', !d.querySelector('.hs-brushing') && !brush.classList.contains('pasted'));
  // bubbles
  const bubs = [...d.querySelectorAll('.hsvg [data-h=bubble]')];
  for (const b of bubs.slice(0, 6)) await click(b, 50);
  const kinds = bubs.slice(0, 6).map((b) => (b.classList.contains('fx-float') ? 'f' : b.classList.contains('fx-pop') ? 'p' : '?'));
  ok('bath bubbles pop, or float up first', !kinds.includes('?'), kinds.join(''));
  // eating: the food flies to the mouth
  L.go('house', Object.assign(at(4300), { face: 1 }));
  await wait(900);
  d.querySelectorAll('.hsvg [data-h=fridge]').forEach((f) => f.classList.add('isopen'));
  const milk = [...d.querySelectorAll('.hsvg [data-fx=eat]')].find((f) => f.textContent === '🥛');
  await click(milk, 500);
  ok('the fridge’s milk can be drunk: it flies to the explorer’s mouth', milk.classList.contains('eaten') && !!d.querySelector('.hs-strip .hs-bite'));
  await wait(700);
  ok('…gone in: a munch, a smile', !d.querySelector('.hs-bite') && !!d.querySelector('.hs-ex.munch') && !!d.querySelector('.hs-yum'));
  ok('lots to eat around the house (the fridge, cupboards, the oven, the tables)', d.querySelectorAll('.hsvg [data-fx=eat]').length >= 25, d.querySelectorAll('.hsvg [data-fx=eat]').length);
  // a stick from the stand
  L.go('house', Object.assign(at(400), { face: 1 }));
  await wait(900);
  const stick = d.querySelector('.hsvg [data-h=stick][data-id="crystal-staff"]');
  await click(stick, 900);
  ok('a stick from the stand: the explorer takes it', prof.outfit.stick === 'crystal-staff');
  const bag = d.querySelector('.hsvg [data-h=bag][data-id="book-pouch"]');
  await click(bag, 1200);
  ok('…a bag from its hook: worn', prof.outfit.bag === 'book-pouch');
  // the home garden
  L.go('map');
  await wait(1200);
  const tree = d.querySelector('.mhome .yx[data-pd=fall]'), fl = d.querySelector('.mhome .yx[data-pop="🦋"]');
  tree.scrollIntoView({ block: 'center' });
  await click(tree, 200);
  ok('the home garden: a fruit tree drops a fruit', !!d.querySelector('.hpop.fall'));
  await click(fl, 200);
  ok('…flowers let out a butterfly', [...d.querySelectorAll('.hpop.rise')].some((p) => p.textContent === '🦋'));
  // (v2.14.13) zoomed in: everything keeps moving (no pause); the house pans every way
  const head = d.querySelector('svg.ex .ex-head');
  ok('the explorer’s moving parts keep moving (nothing paused for zooming)', !!head && w.getComputedStyle(head).animationName !== 'none' && !d.documentElement.classList.contains('vvzoom'));
  L.go('house', Object.assign(at(400), { face: 1 }));
  await wait(600);
  ok('in My House, a zoomed-in page can pan up and down as well as sideways', /^(manipulation|auto)$|pan-x pan-y/.test(w.getComputedStyle(d.querySelector('.hs-view')).touchAction));
  ok('no game errors', errs.length === 0, errs.join(' | '));
  done();
})();
