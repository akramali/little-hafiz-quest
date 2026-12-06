// v2.16.5: syncing joins the two phones' days in a row (one phone 17 days up to yesterday, the other today's first day:
// 18), instead of keeping only the later phone's
(async () => {
  fixture();
  const { w, L } = await openGame();
  const errs = watchErrors(w);
  const day = (k) => { const x = new Date(Date.now() - k * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const J = (a, b) => JSON.stringify(L.joinStreaks(a, b));
  ok('17 up to yesterday + 1 today = 18 today', J([day(1), 17], [day(0), 1]) === JSON.stringify([day(0), 18]), J([day(1), 17], [day(0), 1]));
  ok('…either way round', J([day(0), 1], [day(1), 17]) === JSON.stringify([day(0), 18]));
  ok('overlapping runs: from the first day of either to the last', J([day(0), 10], [day(2), 17]) === JSON.stringify([day(0), 19]));
  ok('the same day: the longer', J([day(0), 3], [day(0), 5]) === JSON.stringify([day(0), 5]));
  ok('a gap between them: the later run only', J([day(5), 4], [day(0), 2]) === JSON.stringify([day(0), 2]));
  ok('one phone with none: the other’s', J(['', 0], [day(1), 6]) === JSON.stringify([day(1), 6]) && J([day(1), 6], ['', 0]) === JSON.stringify([day(1), 6]));
  // a real merge (a family link or a backup loaded on the other phone)
  const p = L.store().profiles[0];
  const a = L.cleanProfile(JSON.parse(JSON.stringify(p))), b = L.cleanProfile(JSON.parse(JSON.stringify(p)));
  a.streak = [day(1), 17]; a.best = 17;
  b.streak = [day(0), 1]; b.best = 4;
  L.mergeInto(b, a);
  ok('merging the 17-day phone into today’s: 18 days, best 18', JSON.stringify(b.streak) === JSON.stringify([day(0), 18]) && b.best === 18, JSON.stringify(b.streak) + ' ' + b.best);
  const c = L.cleanProfile(JSON.parse(JSON.stringify(p)));
  c.streak = [day(1), 17]; c.best = 17;
  const d2 = L.cleanProfile(JSON.parse(JSON.stringify(p)));
  d2.streak = [day(0), 1];
  L.mergeInto(c, d2);
  ok('…and the other way: the 17-day phone gets 18 too (not 1)', JSON.stringify(c.streak) === JSON.stringify([day(0), 18]));
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
