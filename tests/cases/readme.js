// README screenshots: ?t=readme&shot=<name>
(async () => {
  const full = (n) => ({ parts: Array.from({ length: n }, () => ({ learn: 1, words: 1, order: 1, next: 1, path: 3, la: 0, wa: 0 })), all: n > 1 ? 3 : 0 });
  const prog = { 114: full(1), 113: full(1), 112: full(1), 111: full(1), 110: full(1), 109: full(1), 108: full(1), 107: full(1),
    106: { parts: [{ learn: 1, words: 1, order: 0, next: 0, path: 2, la: 0, wa: 0 }], all: 0 }, 99: { parts: [{ learn: 1, words: 1, order: 1, next: 0, path: 3, la: 0, wa: 0 }, { learn: 0, words: 0, order: 0, next: 0, path: 0, la: 3, wa: 0 }], all: 0 } };
  const stime = { 114: 1520, 113: 1310, 112: 840, 111: 1460, 110: 980, 109: 1700, 108: 760, 107: 1210, 106: 690, 99: 1830 };
  const p = { id: 'pyusuf1', name: 'Yusuf', look: { skin: 2, hair: 'curly', hairColor: 0, hijabColor: 0, kid: 'boy' },
    outfit: { hat: 'kufi', top: 'green-vest', shoes: 'trail-boots', bag: 'little-backpack', pet: 'ladybug-buddy', glasses: 'everyday-glasses' },
    prog, items: ['kufi', 'green-vest', 'trail-boots', 'little-backpack', 'ladybug-buddy', 'explorer-cap', 'rain-boots', 'leaf-cape'], stickers: ['star', 'moon', 'rainbow'], badge: 'star', pending: [], lost: [], made: true, at: 8, daily: '2099-01-01', wind: ['2099-01-01', ''], time: 12310, stime };
  localStorage.setItem('lhq2', JSON.stringify({ v: 2, cur: p.id, profiles: [p], prefs: { theme: 'light', sfx: false } }));
  const { w, d, L, idx } = await openGame();
  w.__bedtime = false; // (daytime pictures, whatever the clock says)
  w.__occasion = '';
  const prof = L.store().profiles[0];
  // own everything already earned, with nothing waiting in the gift box
  prof.items = [...new Set([...prof.items, ...prof.pending.filter((g) => g.k === 'i').map((g) => g.id)])];
  prof.stickers = [...new Set([...prof.stickers, ...prof.pending.filter((g) => g.k === 's').map((g) => g.id)])];
  prof.pending = []; prof.fresh = [];
  const shot = Q.get('shot');
  if (shot === 'splash') L.go('splash');
  else if (shot === 'map' || shot === 'progress') {
    L.go('map'); await wait(1200);
    if (shot === 'progress') d.querySelector('[data-act=progress][data-t=stars]').click();
    else { w.scrollBy(0, 230); await wait(400); } // the world's sign, with its throws, in view
  } else if (shot === 'surah') L.go('surah', { i: idx(99), p: 1 });
  else if (shot === 'explorer') L.go('bag', { tab: 'hat' });
  else if (shot === 'summit') L.go('summit', { i: idx(78), feats: ['once'], after: { i: idx(78), p: 'all', msg: '', stars: 1 } });
  else if (shot === 'puzzle') {
    L.go('order', { i: idx(78), p: 1, deck: [3, 0, 4, 1, 5, 2], placed: { 0: true, 1: true, 2: true }, say: 2, sel: null, hearts: 4, maxH: 4 });
  } else if (shot === 'mushaf') {
    Object.assign(L.store().prefs, { translit: true, wordmean: true, meaning: true });
    L.go('surah', { i: idx(112), p: 0 }); await wait(300);
    d.querySelector('[data-act=mushaf]').click(); await wait(1500);
    L.go('mushaf', Object.assign({}, L.st(), { sel: 1, focus: true }));
  }
  else if (shot === 'awards') L.go('show');
  else if (shot === 'learn') L.go('learn', { i: idx(113), p: 0, a: 1, phase: 'repeat', popped: [true, false, false], peek: false, chain: 0, saidA: [0], savedA: [] });
  else if (shot === 'words') {
    Object.assign(L.store().prefs, { translit: true, wordmean: true });
    L.go('surah', { i: idx(112), p: 0 }); await wait(200);
    d.querySelector('[data-act=words]').click(); await wait(1500);
    L.go('words', Object.assign({}, L.st(), { a: 0, w: 3, phase: 'build' }));
  } else if (shot === 'tree') {
    // My Tree well grown, with buddies around it
    prof.items.push('kitten-buddy', 'elephant-buddy', 'turtle-buddy', 'bee-buddy', 'toy-car');
    prof.strangers = [0, 1, 2, 3, 4, 5, 6, 7];
    w.__treeSize = 0.72;
    L.go('map'); await wait(800);
    d.querySelector('[data-act=tree]').click();
  } else if (shot === 'journal' || shot === 'riddle') {
    // the journal with a few finds and today's riddle waiting; riddle: on the map, looking for it
    prof.found = [...w.__lhq.journal].filter((k) => /forest/.test(k)).slice(0, 7).concat([...w.__lhq.journal].slice(0, 6)); // (some of World 2's, where the journal opens)
    prof.riddle = ['', 0, 0, 0, 0];
    L.go('map'); await wait(1200);
    d.querySelector('[data-act=journal]').click(); await wait(1400); // (v2.16.1: it opens with a short glow)
    if (shot === 'riddle') { d.querySelector('[data-act=riddlego]').click(); await wait(1200); }
  } else if (shot === 'elderend') {
    // (v2.10.0) the end of the Teacher's test, all right: his words, the campfire rising, the gift to open
    prof.fire[113] = [Date.now() - 12 * 864e5, 0];
    L.go('elder', { i: idx(113), p: 0, fire0: 1, qs: [{ k: 0, kind: 'next', cut: 0, throw: 'rock' }, { k: 1, kind: 'next', cut: 0, throw: 'rock' }, { k: 2, kind: 'next', cut: 0, throw: 'rock' }], q: 0, marks: [], hurt: false, fallen: [], phase: 'ask', anytime: true, rematch: false, result: null, ack: '' });
    for (let q = 0; q < 3; q++) {
      for (let t = 0; t < 40 && !d.querySelector('[data-act=eldans]:not([disabled])'); t++) await wait(100);
      d.querySelector('[data-act=eldans][data-ok="1"]').click(); await wait(300);
    }
    for (let t = 0; t < 80 && L.st().phase !== 'end'; t++) await wait(100);
  } else if (shot === 'elder') {
    prof.prog[100] = full(2);
    L.go('elder', { i: idx(100), p: 0, qs: [{ k: 2, kind: 'next', cut: 0, throw: 'sand' }, { k: 4, kind: 'next', cut: 0, throw: 'water' }, { k: 6, kind: 'next', cut: 0, throw: 'sand' }], q: 1, marks: [true], hurt: false, fallen: [], phase: 'ask', anytime: false, rematch: false, result: null, ack: '' });
  }
  else if (shot === 'house' || shot === 'kitchen' || shot === 'sleep' || shot === 'loft') {
    // (v2.14.9) My House: (v2.15.0: two floors) the foyer (the front door, the newest sticks in their stand, bags on
    // hooks, the stairs up); the kitchen, the fridge and a cupboard open; asleep in bed; the loft (armchairs, the easel)
    const HS = w.LHQ_ART.HOUSE;
    prof.items.push('crystal-staff', 'star-staff', 'reading-satchel', 'book-pouch');
    if (shot === 'sleep') L.prefs().asleep = [prof.id];
    L.garden(true);
    L.go('house', { house: { x: 2700, fl: 0 }, kitchen: { x: Math.round(HS.at(5, 4380, 0)[0]), fl: 0 }, sleep: { x: Math.round(HS.at(3, 2770, 0)[0]), fl: 1 }, loft: { x: 2950, fl: 1 } }[shot]);
    await wait(1200);
    if (shot === 'kitchen') d.querySelectorAll('.hsvg [data-h=fridge]')[1].classList.add('isopen'), d.querySelector('.hsvg [data-h=cupboard][data-hinge=r]').classList.add('isopen');
  } else if (shot === 'backyard') {
    // (v2.15.0) on the map, the backyard behind the house: My Tree's world, fenced, the tap, rabbits and squirrels
    w.__treeSize = 0.72;
    prof.items.push('kitten-buddy', 'bee-buddy', 'turtle-buddy');
    L.garden(true);
    L.go('map');
    await wait(1500);
    d.querySelector('.mback').scrollIntoView({ block: 'start' });
    w.scrollBy(0, 60);
  } else if (shot === 'water') {
    // (v2.15.0) the backyard close up: watering a flower (the can tipped, drops, the earth darker, a sparkle)
    w.__treeSize = 0.72;
    prof.items.push('kitten-buddy', 'bee-buddy', 'turtle-buddy');
    L.garden(true);
    L.go('yard');
    await wait(1200);
    // (framed by its viewBox, not by scrolling: screenshots don't scroll reliably)
    const v = d.querySelector('.ys-view'), svg = v.querySelector('.ysvg'), ex = svg.querySelector('.yex');
    svg.setAttribute('viewBox', '-40 -200 400 900');
    svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    svg.style.cssText = 'width:100%;height:100%';
    const cx = 40;
    svg.querySelector('.yhold').classList.remove('gone');
    svg.querySelector('.ycan-t').classList.add('gone');
    ex.style.transition = 'none';
    ex.style.transform = `translate(${cx}px,676px)`;
    svg.querySelector('.ypour').setAttribute('transform', 'rotate(36)');
    svg.querySelector('.yexf').removeAttribute('transform');
    svg.querySelectorAll('.ywl').forEach((e) => e.style.setProperty('--l', '.7'));
    svg.querySelector('.yfx').innerHTML = `<g>${[0, 1, 2, 3, 4, 5].map((j) => `<path d="M${cx + 82 + (j % 3) * 7} ${634 + j * 8} q-4 9 0 12 q4 -3 0 -12z" fill="#7fd8ff" stroke="#3d7be0" stroke-width="1.4"/>`).join('')}</g><text x="${cx + 120}" y="590" font-size="40" text-anchor="middle">✨</text>`;
    svg.querySelector('.ywet').innerHTML = `<path d="M${cx + 70} 650 q20 -9 46 -6 q22 2 18 8 q-6 7 -34 7 q-30 0 -30 -9z" fill="#6b4426" opacity=".34"/><path d="M${cx + 84} 650 q14 -4 26 -2 q8 3 -4 6 q-18 2 -22 -4z" fill="#4a2e1a" opacity=".3"/>`;
  }
  else if (shot === 'listen' || shot === 'playlist') {
    // (v2.18.1) Listen mode: Al-Falaq playing, its third āyah's picture on the cover; playlist: the sheet pulled up
    L.go('car', {});
    await wait(400);
    const C = L.car, A = C.audio;
    await C.tim('listen-alafasy');
    C.st().on = true;
    C.st().i = C.st().order.indexOf(113);
    if (shot === 'listen') {
      A.src = 'audio/listen-alafasy/113.mp3';
      for (let t = 0; t < 80 && !(A.duration > 0); t++) await wait(100);
    }
    A.currentTime = (w.__lhq.car.st().order.length, 17);
    L.go('car', {});
    await wait(600);
    if (shot === 'playlist') {
      d.querySelector('.car-plb').click(); await wait(600);
      d.querySelector('.car-chk[data-n="109"]').click();
    }
  } else if (shot === 'study') {
    // (v2.17.18) the study: the world map on the wall, a tick on each world done, pins on its sūrahs
    L.garden(true);
    L.go('house', { x: Math.round(w.LHQ_ART.HOUSE.at(2, 2255, 0)[0]), fl: 0 });
    await wait(1200);
  }
  await wait(shot === 'summit' ? 9000 : 1500);
  done();
})();
