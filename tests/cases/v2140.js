// v2.14.0: picture riddles in the journal ("which sūrah is this picture from?", tap its stop on the map), every
// picture unique to its sūrah, no cap on riddles a day, never an empty gift, and the picture detective's things
(async () => {
  fixture();
  const { w, d, L, idx } = await openGame();
  w.__occasion = '';
  const errs = watchErrors(w);
  const X = w.__lhq, A = w.LHQ_ART, SY = w.LHQ_SYNC, S = w.LHQ_DATA.surahs, prof = L.store().profiles[0], m = d.getElementById('modal');
  const today = (() => { const x = new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); })();
  const BY = (n) => S.find((s) => s.n === n);
  // 1. the pictures: none shared by two sūrahs, none just another sūrah's map icon
  const J = S.filter((s) => !s.garden), by = {}, icon = {};
  J.forEach((s) => (icon[s.icon] = s.n));
  const asIcon = [];
  J.forEach((s) => s.ayat.forEach((a, k) => { const p = a.scene.join(''); (by[p] = by[p] || new Set()).add(s.n); if (icon[p] && icon[p] !== s.n) asIcon.push(s.n + ':' + (k + 1)); }));
  const shared = Object.entries(by).filter(([, v]) => v.size > 1).map(([p]) => p);
  ok('every āyah picture belongs to one sūrah only', !shared.length, shared.join(' '));
  ok('…and no picture is just another sūrah’s map icon', !asIcon.length, asIcon.join(' '));
  ok('…e.g. 89:18 👥🍲🤲, 79:6 💥🌍〰️, 92:2 🌄✨', BY(89).ayat[17].scene.join('') === '👥🍲🤲' && BY(79).ayat[5].scene.join('') === '💥🌍〰️' && BY(92).ayat[1].scene.join('') === '🌄✨');
  // 2. which pictures: Look & Repeat done all through, or memorized (green or golden)
  const full = (s, o) => ({ parts: s.P.map(() => Object.assign({ learn: 1, words: 0, order: 0, next: 1, path: 0, la: 0, wa: 0 }, o)), all: 0, big: 0 });
  prof.prog = { 114: full(BY(114)), 113: full(BY(113), { learn: 0, path: 3 }), 112: { parts: [{ learn: 0, words: 1, order: 0, next: 0, path: 0, la: 0, wa: 0 }], all: 0, big: 0 } };
  const seen = new Set();
  for (let j = 0; j < 40; j++) seen.add(X.picAt(prof, j)[0]);
  ok('pictures only from sūrahs learned in Look & Repeat (114) or memorized (113), not 112 (only Word Steps)', seen.has(114) && seen.has(113) && !seen.has(112) && seen.size === 2, [...seen].join());
  const n0 = BY(114).ayat.length + BY(113).ayat.length, firsts = new Set();
  for (let j = 0; j < n0; j++) firsts.add(X.picAt(prof, j).join(':'));
  ok('…each of their pictures once before any comes again', firsts.size === n0);
  // 3. every other riddle is a picture (the things keep their own place in their list)
  prof.riddle = [today, 4, 0, 0, 0, 2];
  const r4 = L.riddleNow(prof);
  prof.riddle = [today, 5, 0, 0, 0, 2];
  const r5 = L.riddleNow(prof);
  ok('an even turn: a thing to find, the next in its list (4 found, 2 of them pictures: the 3rd)', !r4[2] && r4.join('|') === (prof.riddle = [today, 2, 0, 0, 0, 0], L.riddleNow(prof)).join('|'));
  ok('an odd turn: a picture riddle, its answer a sūrah stop', !!r5[2] && /^s:11[34]$/.test(r5[0]) && /Which sūrah/.test(r5[1]));
  prof.riddle = [today, 5, 0, 0, 0, 2];
  // 4. opened from the journal: the picture on its own row, a hint for grown-ups
  L.go('journal', { w: 0 });
  await wait(300);
  d.querySelector('.jrbtn.on').click();
  await wait(1600);
  const bar = d.querySelector('.mriddle.mrpic'), ans = X.riddlePic(), s = BY(ans[0]);
  ok('on the map: the picture big on its own row, "Which sūrah is this picture from?"', !!bar && bar.querySelector('.mr-pics').textContent === s.ayat[ans[1]].scene.join('') && /Which sūrah is this picture from\?/.test(bar.textContent) && /Tap its stop/.test(bar.textContent));
  ok('…the picture row across the whole bar, above the words', bar.querySelector('.mr-pics').getBoundingClientRect().width > bar.getBoundingClientRect().width - 40 && bar.querySelector('.mr-pics').getBoundingClientRect().bottom <= bar.querySelector('.mr-tx').getBoundingClientRect().top + 1);
  bar.querySelector('[data-act=rhint]').click();
  await wait(150);
  ok('the hint: the sūrah’s name in Arabic, small', d.querySelector('.mriddle .mr-ar') && d.querySelector('.mriddle .mr-ar').textContent.includes(s.ar) && !d.querySelector('.mriddle [data-act=rhint]') && !!X.riddlePic());
  // 5. a wrong stop: never into the sūrah, try again
  const wrongN = ans[0] === 114 ? 113 : 114;
  const wrong = d.querySelector(`.node[data-i="${idx(wrongN)}"]`);
  wrong.scrollIntoView({ block: 'center' });
  await wait(300);
  wrong.click();
  await wait(500);
  ok('a wrong stop: still on the map, still asking, "Not that one"', L.st().view === 'map' && !!X.riddlePic() && /Not that one/.test(d.getElementById('toast').textContent) && prof.riddle[1] === 5);
  // 6. the right one: solved, the map stays
  const right = d.querySelector(`.node[data-i="${idx(ans[0])}"]`);
  right.scrollIntoView({ block: 'center' });
  await wait(300);
  right.click();
  await wait(1300);
  ok('the right stop: solved ("It’s …"), a picture counted, the map stays', L.st().view === 'map' && prof.riddle[1] === 6 && prof.riddle[5] === 3 && new RegExp('It’s ' + s.name).test(m.textContent + d.getElementById('toast').textContent), JSON.stringify(prof.riddle));
  m.querySelector('[data-act=cno]') && m.querySelector('[data-act=cno]').click();
  await wait(200);
  // 7. any other button ends a picture riddle (its stops answer it, they don't open)
  prof.riddle = [today, 7, 0, 0, 0, 3];
  L.go('journal', { w: 0 });
  await wait(300);
  d.querySelector('.jrbtn.on').click();
  await wait(1600);
  ok('(another picture riddle open)', !!X.riddlePic() && !!d.querySelector('.mriddle.mrpic'));
  d.querySelector('[data-act=tree]').click();
  await wait(600);
  ok('another button (My Tree): the riddle ends, that button works', !X.riddlePic() && L.st().view === 'tree');
  // 8. no cap a day: the 8th today still comes
  prof.riddle = [today, 30, 7, 0, 0, 10];
  ok('no cap a day: seven done today, the next one waits', !!L.riddleNow(prof));
  // 9. a gift every seventh, never empty: once every surprise is won, a bonus sticker
  prof.items = [...new Set([...prof.items, ...A.ITEMS.filter((it) => it.drop || it.track).map((it) => it.id)])];
  prof.stickers = [...new Set([...prof.stickers, ...A.STICKERS.filter((x) => !x.fill).map((x) => x.id)])];
  prof.pending = [];
  prof.riddle = [today, 13, 1, 0, 0, 6];
  L.go('journal', { w: 0 });
  await wait(300);
  d.querySelector('.jrbtn.on').click();
  await wait(1600);
  X.riddleSet('s:' + 114);
  const n114 = d.querySelector(`.node[data-i="${idx(114)}"]`);
  n114.scrollIntoView({ block: 'center' });
  await wait(300);
  n114.click();
  await wait(1300);
  ok('the 14th, every surprise won: still a gift (a bonus sticker)', prof.riddle[1] === 14 && prof.pending.length === 1 && prof.pending[0].k === 's' && A.STICKERS.find((x) => x.id === prof.pending[0].id).fill && /A gift for you/.test(m.textContent), JSON.stringify(prof.pending));
  m.querySelector('[data-act=cno]') && m.querySelector('[data-act=cno]').click();
  await wait(200);
  // 10. the picture detective: a cap at 25 pictures named
  prof.pending = [];
  prof.riddle = [today, 49, 0, 0, 0, 24];
  L.go('journal', { w: 0 });
  await wait(300);
  d.querySelector('.jrbtn.on').click();
  await wait(1600);
  const a25 = X.riddlePic(), n25 = d.querySelector(`.node[data-i="${idx(a25[0])}"]`);
  n25.scrollIntoView({ block: 'center' });
  await wait(300);
  n25.click();
  await wait(1300);
  ok('25 pictures named: the detective cap', prof.riddle[5] === 25 && prof.pending.some((g) => g.id === 'detective-cap'), JSON.stringify(prof.pending));
  ok('…the magnifying glass at 75, the coat at 150 (winnable, drawn)', ['detective-cap', 'magnifier', 'detective-coat'].every((id) => X.winnable(prof).some((it) => it.id === id) && A.item(id).length > 200));
  m.querySelector('[data-act=cno]') && m.querySelector('[data-act=cno]').click();
  // 11. the picture riddles found travel in a family link and merge (the higher count)
  prof.riddle = [today, 40, 2, 0, 0, 17];
  const back = X.cleanProfile(await SY.decode(await SY.encode(prof, X.syncCtx()), X.syncCtx()));
  ok('a family link carries the picture riddles found', back.riddle[5] === 17 && back.riddle[1] === 40);
  const into = JSON.parse(JSON.stringify(prof));
  into.riddle = [today, 41, 2, 0, 0, 12];
  X.mergeInto(into, back);
  ok('…merged: the higher counts', into.riddle[1] === 41 && into.riddle[5] === 17);
  ok('an old save (five numbers) gets none found yet', X.cleanProfile(Object.assign({}, prof, { riddle: [today, 9, 2, 0, 0] })).riddle[5] === 0);
  ok('no game errors', errs.length === 0, errs.join(' | '));
  done();
})();
