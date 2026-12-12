// v2.17.5: My House stays as it was left: lights switched off, blinds shut and the star projector stay that way when
// the explorer goes to bed (the house drawn again) and when the game is closed and opened again; each explorer their own
(async () => {
  fixture();
  let { w, d, L } = await openGame();
  const errs = watchErrors(w);
  const click = async (el, ms = 400) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const HS = w.LHQ_ART.HOUSE, at = (z) => { const a = HS.AREAS.find((x) => x.z === z); return { x: Math.round(HS.at(z, z * HS.ZW + 400, 0)[0]), fl: a.fl }; };
  const id = L.store().cur;
  L.garden(true);
  L.go('house', Object.assign(at(3), { face: 1 }));
  await wait(1000);
  // in the bedroom: its blind shut, the projector on, the hall's light off
  const blind = () => d.querySelector('.hsvg [data-h=curtain]:not([data-w=shower]):not([data-w=patio])');
  const w0 = blind().dataset.w;
  await click(blind(), 300);
  ok('a blind shut', blind().classList.contains('shut'));
  const pj = d.querySelector('.hsvg [data-h=proj]');
  await click(pj, 300);
  const sw = [...d.querySelectorAll('.hsvg [data-h=switch]')].find((s) => +s.dataset.z !== 3);
  const z0 = +sw.dataset.z;
  await click(sw, 300);
  ok('kept on this phone', JSON.stringify(L.prefs().house[id].c) === JSON.stringify([w0]) && L.prefs().house[id].p === 1 && L.prefs().house[id].l[z0] === false);
  // to bed: the house is drawn again; the blind stays shut
  await click(d.querySelector('.hsvg .hdua[data-h=bed]'), 1200);
  await click(d.querySelector('.hs-dua:not([hidden]) [data-act=hsleep]'), 900);
  ok('to bed: the blind still shut (it opened as the house was drawn again)', !!d.querySelector('.hs-ex.asleep') && d.querySelector(`.hsvg [data-h=curtain][data-w="${w0}"]`).classList.contains('shut'));
  ok('…the bedroom dark, the other light still off', L.prefs().house[id].l[3] === false && L.prefs().house[id].l[z0] === false);
  // the game closed and opened again
  ({ w, d, L } = await openGame());
  const errs2 = watchErrors(w);
  await wait(300);
  await click(d.querySelector('[data-act=begin]'), 1600);
  ok('opened again: still asleep in My House', L.st().view === 'house' && !!d.querySelector('.hs-ex.asleep'));
  ok('…the blind still shut', d.querySelector(`.hsvg [data-h=curtain][data-w="${w0}"]`).classList.contains('shut'));
  const lit = (z) => { const el = d.querySelector(`.hsvg [data-z="${z}"]`); return el && el.classList.contains('on'); };
  ok('…the lights as left: the bedroom’s and that room’s off, the others on', lit(3) === false && lit(z0) === false && [0, 1, 2, 4, 5, 6, 7].filter((z) => z !== z0).every((z) => lit(z) !== false));
  ok('…the projector still on', d.querySelector('.hs-proj').classList.contains('m1'));
  ok('no errors', !errs2.length, errs2.join(' | '));
  done();
})();
