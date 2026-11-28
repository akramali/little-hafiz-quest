// v2.13.11: one family link for every explorer on the phone (format 6): the Explorers page has one Share (everyone) and
// Paste; the Share page shows everyone; opening the link merges every explorer at once, as a progress file does
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  const errs = watchErrors(w);
  const X = w.__lhq, SY = w.LHQ_SYNC, ctx = X.syncCtx(), st = L.store();
  const a = st.profiles[0];
  a.name = 'Aisha';
  const b = X.cleanProfile(Object.assign(JSON.parse(JSON.stringify(a)), { id: 'pyusuf7', name: 'Yusuf' })); // (a copy: its gifts match its stars)
  const c = X.cleanProfile(Object.assign(JSON.parse(JSON.stringify(a)), { id: 'pmaryam3', name: 'Maryam Abdulaziz', prog: {} }));
  st.profiles.push(b, c);
  // 1. the Explorers page: one Share, Paste beside it
  L.go('explorers');
  await wait(200);
  const fs = [...d.querySelectorAll('.sheet')].find((s) => /Family sync/.test(s.textContent));
  ok('Family sync: 📤 Share and 📋 Paste side by side, no one explorer\'s share', !!fs && fs.querySelectorAll('.row button').length === 2 && /Share/.test(fs.querySelector('[data-act=syncshare]').textContent) && !!fs.querySelector('[data-act=syncpaste]') && !/Aisha/.test(fs.querySelector('h3').textContent));
  // 2. the Share page: everyone
  fs.querySelector('[data-act=syncshare]').click();
  for (let t = 0; t < 30 && !L.st().link; t++) await wait(100);
  const link = L.st().link, code = link.split('#sync=')[1];
  const raw = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
  log('family link', link.length, 'chars');
  ok('the link is a family code (format 6) with the version up front', raw[0] === 6 && raw[2] * 1000 + raw[3] >= 2013, raw.slice(0, 5).join(','));
  const who = d.querySelector('.syncwho.fam');
  ok('the Share page: every face, "Everyone", every name', !!who && who.querySelectorAll('.famheads .phead').length === 3 && /Everyone/.test(who.querySelector('b').textContent) && /Aisha, Yusuf and Maryam Abdulaziz/.test(who.querySelector('small').textContent) && !!d.querySelector('.qrbox svg'));
  const sheet = d.querySelector('.syncsheet').getBoundingClientRect(), nm = who.querySelector('small').getBoundingClientRect();
  ok('…the names stay inside the card (they wrap)', nm.left >= sheet.left && nm.right <= sheet.right, [nm.left, nm.right, sheet.left, sheet.right].map(Math.round).join(','));
  // (v2.13.12) the QR code as wide as the card
  const small = d.querySelector('.qrbox').getBoundingClientRect().width;
  ok('the QR code is as wide as the card', small >= sheet.width - 40, Math.round(small) + ' / ' + Math.round(sheet.width));
  // (v2.13.13) tapped: bigger, in a thin white box over the blurred page; a tap anywhere closes it
  d.querySelector('[data-act=qrbig]').click();
  await wait(250);
  const zb = d.querySelector('.qrzoom .qrzbox'), zr = zb && zb.getBoundingClientRect();
  ok('…tapped: a bigger code in a thin white box, the page blurred', !!zb && zr.width > small + 20 && d.body.classList.contains('qrblur') && /^-1\.5 /.test(zb.querySelector('.qrsvg').getAttribute('viewBox')), zr && Math.round(zr.width) + ' vs ' + Math.round(small));
  d.querySelector('.qrzoom').click();
  await wait(150);
  ok('…a tap anywhere closes it', !d.querySelector('.qrzoom') && !d.body.classList.contains('qrblur') && L.st().view === 'syncshare');
  // 3. decoding: every explorer, every field
  const dec = await SY.decode(code, ctx);
  ok('it decodes to all three explorers', dec.family && dec.family.length === 3 && dec.family.map((p) => p.name).join() === 'Aisha,Yusuf,Maryam Abdulaziz');
  const SETS = ['items', 'stickers', 'found', 'fresh', 'jdone', 'wdone', 'feats', 'cpg', 'fix', 'rematch', 'rematchReady'];
  const norm = (k, v) => (SETS.includes(k) && Array.isArray(v) ? [...v].sort() : v);
  const one = await SY.decode(await SY.encode(b, ctx), ctx);
  const diff = (x, y) => Object.keys(y).filter((k) => !['made', 'appV', 'sameThings'].includes(k) && JSON.stringify(norm(k, x[k])) !== JSON.stringify(norm(k, y[k])));
  const df = diff(X.cleanProfile(dec.family[1]), X.cleanProfile(one));
  ok('…each exactly as its own link would bring it', !df.length, df.join(','));
  // 4. opening it on the same phone: nothing new
  X.openSync(code, '');
  await wait(300);
  ok('opening it where it was made: "Already up to date"', /Already up to date/.test(d.getElementById('toast').textContent) && !d.querySelector('#modal.show'));
  // 5. another phone: Aisha behind, no Yusuf or Maryam
  const keep = JSON.parse(JSON.stringify(st.profiles));
  st.profiles = [X.cleanProfile(Object.assign(JSON.parse(JSON.stringify(a)), { prog: {}, touched: 1 }))];
  st.cur = st.profiles[0].id;
  X.openSync(code, '');
  await wait(400);
  const card = d.querySelector('#modal.show .synccard');
  ok('opening it on another phone: one card with every explorer', !!card && /Sync from family/.test(card.querySelector('h3').textContent) && card.querySelectorAll('.syncopt').length === 3, card && card.textContent.slice(0, 200));
  card.querySelector('[data-act=cyes]').click();
  await wait(500);
  ok('…Sync: Aisha caught up, Yusuf and Maryam added', st.profiles.length === 3 && Object.keys(st.profiles.find((p) => p.name === 'Aisha').prog).length === Object.keys(a.prog).length && st.profiles.some((p) => p.id === 'pyusuf7') && /Synced/.test(d.getElementById('toast').textContent));
  // 6. an old one-explorer link still opens the one-explorer card
  st.profiles = keep;
  X.openSync(await SY.encode(b, ctx), '');
  await wait(400);
  ok('an old one-explorer link still opens its own card', !!d.querySelector('#modal.show [data-act=syncdo]'));
  d.querySelector('#modal.show [data-act=cno]').click();
  await wait(200);
  // 7. a family link from a newer version: update first
  const newer = raw.slice();
  newer[3] = 99;
  X.openSync(btoa(String.fromCharCode(...newer)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), '');
  await wait(400);
  ok('a family link from a newer version: update first', !!d.querySelector('#modal.show [data-act=syncupd]') && /newer version/.test(d.querySelector('#modal.show').textContent));
  ok('no game errors', errs.length === 0, errs.join(' | '));
  done();
})();
