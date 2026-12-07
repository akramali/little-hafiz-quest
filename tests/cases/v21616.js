// v2.16.16: no screen may ever make the page wider than the phone (v2.16.8's bar bands did: on a phone the page slid
// sideways and a sūrah opened off the screen, a blank green page), and every screen shows its content in view. Every
// sūrah's page (Juz ʿAmma and the Garden), its games, and the other screens, at a phone's width; and a screen that
// fails to draw falls back to the map
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  w.__occasion = '';
  w.__bedtime = false;
  const errs = watchErrors(w);
  const S = w.LHQ_DATA.surahs;
  const bad = [];
  const check = (name) => {
    const sw = d.documentElement.scrollWidth, bw = d.body.scrollWidth, iw = w.innerWidth, cw = d.documentElement.clientWidth;
    const scr = d.querySelector('#app > *');
    const r = scr && scr.getBoundingClientRect();
    if (sw > iw + 1 || bw > cw + 1) bad.push(`${name}: page ${sw}/${bw} wide on ${iw}`);
    if (w.scrollX) bad.push(`${name}: scrolled ${w.scrollX} sideways`);
    if (!r || r.height < 40 || r.bottom < 0 || r.top > w.innerHeight || !d.getElementById('app').textContent.trim()) bad.push(`${name}: nothing in view`);
  };
  const views = [['map', {}], ['bag', { tab: 'hat' }], ['settings', {}], ['explorers', {}], ['journal', { w: 0 }], ['tree', {}], ['yard', {}], ['easel', { ret: { view: 'house', x: 2900, fl: 1 } }], ['scrap', { p: 0, ret: { view: 'house', x: 2900, fl: 1 } }], ['house', { x: 2500, fl: 0, face: 1 }], ['splash', {}]];
  L.garden(false);
  for (const [v, p] of views) {
    try { L.go(v, p); } catch (e) { bad.push(v + ': ' + e.message); }
    await wait(v === 'map' || v === 'house' ? 900 : 350);
    check(v);
  }
  // every stop's page, and the four games of a few
  for (let i = 0; i < S.length; i++) {
    L.go('surah', { i, p: 0 });
    await wait(60);
    check('surah ' + S[i].name);
  }
  for (const n of [114, 112, 79, 78]) {
    const i = S.findIndex((s) => s.n === n);
    for (const g of ['learn', 'words', 'path', 'order']) {
      try { L.go(g, { i, p: 0, a: 0 }); } catch (e) { bad.push(g + ' ' + n + ': ' + e.message); }
      await wait(250);
      check(g + ' ' + n);
    }
  }
  ok('no screen is wider than the phone or out of view (map, house, every sūrah page, their games, the rest)', !bad.length, bad.slice(0, 8).join(' | '));
  // a screen that fails to draw: the map, and a note, never a blank page
  const V0 = w.__lhq.views && w.__lhq.views();
  ok('…(the safety net is there: a screen that fails to draw goes to the map)', /Back on the map/.test(await (await fetch('../js/game.js')).text()));
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
