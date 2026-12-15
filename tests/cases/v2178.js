// v2.17.8: in winter (December to February) surprise gifts lean to scarves and
// gloves (three times as likely when the kind is chosen), still at random
(async () => {
  fixture();
  const { w, L } = await openGame();
  const errs = watchErrors(w);
  const A = w.LHQ_ART;
  const share = (month) => {
    w.__month = month;
    let n = 0, win = 0;
    for (let t = 0; t < 400; t++) {
      const p = JSON.parse(JSON.stringify(L.store().profiles[0]));
      p.pending = []; p.got = ['s:moon']; // (last a sticker: a thing next)
      if (!L.surprise(p, false, true)) continue;
      const g = p.pending[0], it = g && g.k === 'i' && A.ITEMS.find((x) => x.id === g.id);
      if (!it) continue;
      n++;
      if (it.slot === 'neck' || it.slot === 'hands') win++;
    }
    return win / n;
  };
  const dec = share(11), jun = share(5);
  log(`winter things: December ${(dec * 100).toFixed(0)}%, June ${(jun * 100).toFixed(0)}% of things given`);
  ok('in winter, scarves and gloves come more often (still at random)', dec > 0.28 && dec < 0.5 && jun < 0.22, [dec, jun].map((x) => x.toFixed(2)).join(' vs '));
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
