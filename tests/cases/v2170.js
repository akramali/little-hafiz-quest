// v2.17.0: curly hair for girls (the newest styles at the end of LOOKS.hair, which sync counts by place); mittens and
// gloves drawn as the hand itself, front and back (over the sleeve's end where a bare hand is)
(async () => {
  fixture();
  const { w, L } = await openGame();
  const errs = watchErrors(w);
  const X = w.__lhq, A = w.LHQ_ART, SY = w.LHQ_SYNC;
  const OLD = ['short', 'curly', 'spiky', 'buzz', 'sidepart', 'wavy', 'bald', 'ponytail', 'hijab', 'long', 'pigtails', 'bun', 'braid'];
  ok('older hair styles keep their places', JSON.stringify(A.LOOKS.hair.slice(0, OLD.length)) === JSON.stringify(OLD), A.LOOKS.hair.join(','));
  ['puffs', 'ringlets', 'puff'].forEach((h) => ok(h + ': a girl style', A.LOOKS.hairFor.girl.includes(h) && !A.LOOKS.hairFor.boy.includes(h)));
  ok('bald still last for girls', A.LOOKS.hairFor.girl[A.LOOKS.hairFor.girl.length - 1] === 'bald');
  ok('fits the link (under 32 styles)', A.LOOKS.hair.length < 32, A.LOOKS.hair.length);
  const p = L.store().profiles[0];
  for (const h of ['puffs', 'ringlets', 'puff']) {
    p.look = Object.assign({}, p.look, { kid: 'girl', hair: h });
    const got = X.cleanProfile(await SY.decode(await SY.encode(p, X.syncCtx()), X.syncCtx()));
    ok(h + ' comes back through a family link', got.look.hair === h, got.look.hair);
  }
  const boy = { skin: 3, hair: 'short', hairColor: 0, kid: 'boy' };
  const at = (s) => (s.match(/translate\(49\.2 201\) rotate\(20\)/g) || []).length;
  for (const v of ['front', 'back']) {
    const bare = A.explorer(boy, { stick: 'twig' }, { view: v }), m = A.explorer(boy, { stick: 'twig', hands: 'mittens' }, { view: v });
    ok(v + ': a mitten on each hand', at(m) === 2, at(m));
    ok(v + ': no bare hand under it (the hand\'s colour gone)', (m.match(/#a86d48/gi) || []).length < (bare.match(/#a86d48/gi) || []).length);
    // the mitten drawn after the sleeve (over its end), like a bare hand
    ok(v + ': over the sleeve and the body', m.indexOf('translate(49.2 201) rotate(20)') > m.indexOf('M66 162C66 155'));
  }
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
