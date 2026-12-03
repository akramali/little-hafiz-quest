// v2.14.9: My House: to bed and up again: the bed's duʿā (before sleeping) with 😴 Go to sleep: the explorer in comfy
// clothes, eyes shut, under the quilt, the bedroom's light off; closing and reopening the game goes on from there;
// waking: the duʿā for waking up with ☀️ Wake up; going out wakes them. Fruit off the table (and the kitchen's bowl):
// eaten (a munch, a smile), back a few seconds later
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  // (v2.15.0) a place in the old one-floor strip of rooms, in the two-floor house
  const HS = w.LHQ_ART.HOUSE, at = (sx) => { const z = Math.min(7, Math.floor(sx / 820)); return { x: Math.round(HS.at(z, sx, 0)[0]), fl: HS.AREAS.find((a) => a.z === z).fl }; };
  w.__occasion = '';
  const errs = watchErrors(w);
  const click = async (el, ms = 400) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const card = () => d.querySelector('.hs-dua:not([hidden])');
  const id = L.store().cur;
  L.prefs().theme = 'light';
  L.garden(true);
  L.go('house', Object.assign(at(2891), { face: 1 }));
  await wait(1000);
  await click(d.querySelector('.hsvg .hdua[data-h=bed]'), 1200);
  ok('awake: the bed’s duʿā is before sleeping, with 😴 Go to sleep', !!card() && /Before sleeping/.test(card().textContent) && !!card().querySelector('[data-act=hsleep]'));
  await click(card().querySelector('[data-act=hsleep]'), 900);
  const ex = d.querySelector('.hs-ex');
  ok('…to bed: lying under the quilt, eyes shut, little z’s floating up', ex.classList.contains('asleep') && !!ex.querySelector('svg.ex.ex-sleep') && !!d.querySelector('.hs-quilt') && d.querySelectorAll('.hs-zzz i').length === 3 && !card());
  ok('…in comfy clothes: no stick, bag or buddy', !ex.querySelector('.ex-pet') && !ex.querySelector('.ex-stick'));
  ok('…the bedroom’s light off', !d.querySelector('.hsvg .hrlit[data-z="3"].on'));
  ok('…remembered on this phone (saved)', L.prefs().asleep.includes(id) && JSON.parse(w.localStorage.getItem('lhq2')).prefs.asleep.includes(id));
  await click(d.querySelector('.hs-arr.r'), 600);
  ok('asleep, the arrows don’t walk them off: the waking duʿā instead', d.querySelector('.hs-ex').classList.contains('asleep') && /Waking up/.test(card().textContent));
  await click(d.querySelector('.hs-ttl'), 200);
  // the game closed and opened again: Continue goes on in bed
  L.garden(false);
  L.go('splash');
  await wait(600);
  await click(d.querySelector('[data-act=begin]'), 1600);
  ok('opening the game again: Continue goes on in My House, still asleep in bed', L.st().view === 'house' && L.garden() && !!d.querySelector('.hs-ex.asleep'));
  await click(d.querySelector('.hs-ex.asleep'), 500);
  ok('tapping the sleeping explorer: the duʿā for waking up, with ☀️ Wake up', /Waking up/.test(card().textContent) && !!card().querySelector('[data-act=hwake]'));
  await click(card().querySelector('[data-act=hwake]'), 800);
  ok('…awake: standing by the bed in their own clothes, no longer remembered as asleep', !d.querySelector('.hs-ex.asleep') && !d.querySelector('.hs-quilt') && !L.prefs().asleep.includes(id) && !!d.querySelector('.hs-ex svg.ex:not(.ex-sleep)'));
  await click(d.querySelector('.hsvg .hdua[data-h=bed]'), 1200);
  ok('…the bed again: before sleeping', /Before sleeping/.test(card().textContent));
  await click(card().querySelector('[data-act=hsleep]'), 900);
  await click(d.querySelector('.hs-bar [data-act=hout]'), 2200);
  ok('going out while asleep wakes them', !L.prefs().asleep.includes(id) && L.st().view === 'map');
  // fruit off the table
  L.go('house', Object.assign(at(5330), { face: 1 }));
  await wait(1000);
  const fruit = [...d.querySelectorAll('.hsvg [data-h=fruit][data-fx=eat]')].find((f) => f.textContent === '🍇');
  ok('fruit on the table to eat (and in the kitchen’s bowl)', d.querySelectorAll('.hsvg [data-h=fruit][data-fx=eat]').length >= 7);
  await click(fruit, 1400);
  ok('a fruit tapped: the explorer walks over and eats it (gone, a munch, a smile)', fruit.classList.contains('eaten') && !!d.querySelector('.hs-ex.munch') && !!d.querySelector('.hs-yum'));
  await wait(4500);
  ok('…back on the table a few seconds later', !fruit.classList.contains('eaten'));
  ok('no game errors', errs.length === 0, errs.join(' | '));
  done();
})();
