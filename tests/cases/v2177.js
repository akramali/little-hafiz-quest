// v2.17.7: bedtime by the campfire counts as practice: a memorized sūrah said in full there (every bead, ✓ Said it)
// relights its campfire (roaring); going past it with the dots or a swipe doesn't
(async () => {
  const full = (parts) => ({ parts: Array.from({ length: parts }, () => ({ learn: 1, words: 1, order: 1, next: 1, path: 3, la: 0, wa: 0 })), all: parts > 1 ? 3 : 0 });
  const old = Date.now() - 18 * 864e5; // (embers: 18 days since practised)
  fixture({ prog: { 114: full(1), 113: full(1), 112: full(1) }, fire: { 114: [old, 1], 113: [old, 1], 112: [old, 1] } });
  const { w, d, L } = await openGame();
  w.__occasion = '';
  const errs = watchErrors(w);
  const click = async (el, ms = 300) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const P = () => L.store().profiles[0];
  const fire = (n) => Math.round((Date.now() - P().fire[n][0]) / 864e5);
  L.go('bedtime', { step: 0, cnt: [0, 0, 0, 0, 0], wait: false });
  await wait(600);
  // swiped (the dots) through every one: nothing changes
  for (const j of [1, 2, 3, 4, 0]) await click(d.querySelector(`.btdots [data-j="${j}"]`), 250);
  ok('going past them (the dots): the campfires as they were (embers)', [112, 113, 114].every((n) => fire(n) === 18));
  // Ikhlāṣ said twice of three: not yet
  await click(d.querySelector('.btdots [data-j="2"]'), 300);
  await click(d.querySelector('[data-act=btsaid]'), 200);
  await click(d.querySelector('[data-act=btsaid]'), 200);
  ok('said twice of three: not yet', fire(112) === 18);
  await click(d.querySelector('[data-act=btsaid]'), 300);
  ok('said in full (three times): its campfire roaring again, kept', fire(112) === 0 && JSON.parse(w.localStorage.getItem('lhq2')).profiles[0].fire[112][0] === P().fire[112][0]);
  ok('…the others not yet', fire(113) === 18 && fire(114) === 18);
  await wait(1800);
  // the rest said in full too
  for (const j of [3, 4]) {
    await click(d.querySelector(`.btdots [data-j="${j}"]`), 300);
    for (let k = 0; k < 3; k++) await click(d.querySelector('[data-act=btsaid]'), 250);
    await wait(1800);
  }
  ok('every sūrah said: every campfire roaring', [112, 113, 114].every((n) => fire(n) === 0));
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
