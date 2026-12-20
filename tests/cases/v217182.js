// v2.17.18: the study's world map (each world its own land; a tick on each finished, a pin on each sūrah memorized);
// the explorer reads a map while the world list is open; asleep since before a sunrise: up, the lights on again
(async () => {
  const full = (parts) => ({ parts: Array.from({ length: parts }, () => ({ learn: 1, words: 1, order: 1, next: 1, path: 3, la: 0, wa: 0 })), all: parts > 1 ? 3 : 0 });
  const prog = {};
  [114, 113, 112, 111, 110, 109, 108].forEach((n) => (prog[n] = full(1)));
  fixture({ prog });
  let { w, d, L } = await openGame();
  const errs = watchErrors(w);
  const click = async (el, ms = 400) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const HS = w.LHQ_ART.HOUSE, at = (z) => ({ x: Math.round(HS.at(z, z * HS.ZW + 400, 0)[0]), fl: HS.AREAS.find((x) => x.z === z).fl, face: 1 });
  L.garden(true);
  L.go('house', at(2));
  await wait(1200);
  const wm = d.querySelector('.hsvg [data-h=worldmap] .worldmap');
  ok('the study has a world map', !!wm);
  const ticks = wm ? wm.querySelectorAll('path[d^="M-3.4 0.4"]').length : 0, pins = wm ? wm.querySelectorAll('path[fill="#ef4b4b"][d*="A3.6 3.6 0 1 1"]').length : 0;
  ok('a tick on the world finished (First Steps), a pin for each sūrah memorized (7)', ticks === 1 && pins === 7, ticks + ' ticks, ' + pins + ' pins');
  // reading a map while the world list is open
  L.garden(false);
  L.go('map');
  await wait(1200);
  await click(d.querySelector('[data-act=worlds]'), 500);
  ok('the world list open: the explorer holds a map open (under their hands), the stick away', d.querySelector('.mex').classList.contains('reading') && !!d.querySelector('.mex .ex-mapread') && w.getComputedStyle(d.querySelector('.mex .ex-stick')).opacity === '0');
  await click(d.querySelector('[data-act=worlds]'), 600);
  ok('closed: the map folded away', !d.querySelector('.mex').classList.contains('reading') && !d.querySelector('.mex .ex-mapread'));
  // asleep since before a sunrise (40 hours ago): the game opened again, they're up, the lights on
  const id = L.store().cur;
  L.prefs().asleep = [id];
  L.prefs().sleptAt = { [id]: Date.now() - 40 * 3600e3 };
  L.prefs().house = { [id]: { l: [true, true, true, false, true, true, true, true, true].slice(0, HS.NAMES.length) } };
  L.save && L.save();
  w.localStorage.setItem('lhq2', JSON.stringify(Object.assign(JSON.parse(w.localStorage.getItem('lhq2')), { prefs: L.prefs() })));
  ({ w, d, L } = await openGame());
  await wait(300);
  await click(d.querySelector('[data-act=begin]'), 1600);
  ok('a sunrise since bedtime: up (not in bed), every light on again', !L.prefs().asleep.includes(id) && !(L.prefs().house[id] || {}).l && L.st().view !== 'house');
  // gone to bed just now: still asleep when the game opens again
  L.prefs().asleep = [id];
  L.prefs().sleptAt = { [id]: Date.now() - 60e3 };
  w.localStorage.setItem('lhq2', JSON.stringify(Object.assign(JSON.parse(w.localStorage.getItem('lhq2')), { prefs: L.prefs() })));
  ({ w, d, L } = await openGame());
  await wait(300);
  await click(d.querySelector('[data-act=begin]'), 1600);
  ok('gone to bed a minute ago: still asleep in My House', L.prefs().asleep.includes(id) && L.st().view === 'house' && !!d.querySelector('.hs-ex.asleep'));
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
