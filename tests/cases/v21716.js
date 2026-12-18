// v2.17.16: Read plays the sūrah straight through: the recordings have quiet between āyāt (the teaching reciter's is
// about 2.8 s, for repeating); flowing, the player jumps over it, so the next āyah follows a breath after the voice
(async () => {
  fixture();
  const { w, d, L, idx } = await openGame();
  const errs = watchErrors(w);
  L.store().prefs.reciter = 'husary-muallim';
  L.go('mushaf', { i: idx(113), p: 0, sel: null });
  await wait(500);
  const T = await (await fetch('../audio/husary-muallim/timings.json')).json(), sp = T.speech['113'];
  ok('timings.json knows where the voice is in each āyah', Array.isArray(sp) && sp.length === 5 && sp.every((x) => x[1] > x[0]));
  const at = {};
  d.querySelector('.listen').click();
  for (let t = 0; t < 900 && d.querySelector('.listen b').textContent === 'Stop'; t++) {
    await wait(50);
    const now = d.querySelector('.mayah.now'), k = now ? +now.dataset.k : null;
    if (k != null && k >= 0 && at[k] == null) at[k] = performance.now() / 1000;
  }
  const gaps = [1, 2, 3, 4].map((k) => at[k] - at[k - 1] - (sp[k - 1][1] - sp[k - 1][0]));
  log('beyond each āyah’s voice before the next lit (s): ' + gaps.map((x) => x.toFixed(2)).join(' '));
  ok('each āyah follows a breath after the last (under 0.8 s, not the 2.8 s quiet)', gaps.every((x) => x > 0 && x < 0.8), gaps.map((x) => x.toFixed(2)).join(' '));
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
