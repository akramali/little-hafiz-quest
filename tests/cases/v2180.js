// v2.18.0: Car mode: the speaker on the map; playlists (memorized, in progress, all, three saved, synced; ticks for this time); the reciter's
// Basmalah, then the sūrah as one continuous Quran.com recording; repeat all / one / off, shuffle, next, back, dim;
// the phone's media controls; leaving the screen pauses it
(async () => {
  const full = (parts) => ({ parts: Array.from({ length: parts }, () => ({ learn: 1, words: 1, order: 1, next: 1, path: 3, la: 0, wa: 0 })), all: parts > 1 ? 3 : 0 });
  fixture({ prog: { 114: full(1), 113: full(1), 112: { parts: [{ learn: 1, words: 0, order: 0, next: 0, path: 0, la: 0, wa: 0 }], all: 0 } } });
  const { w, d, L } = await openGame();
  const errs = watchErrors(w);
  const click = async (el, ms = 300) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const C = L.car, A = C.audio;
  const carPauseNow = () => A.pause();
  L.go('map');
  await wait(1000);
  ok('a steering wheel on the map', !!d.querySelector('.cbtn[data-act=car] svg'));
  await click(d.querySelector('.cbtn'), 700);
  ok('it opens Car mode', L.st().view === 'car' && !!d.querySelector('.carscr'));
  const pick = async (v) => { const sel = d.querySelector('.car-sel'); sel.value = v; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(300); };
  const names = () => [...d.querySelectorAll('.car-go b')].map((b) => b.textContent).join(',');
  ok('Memorized: An-Nās, Al-Falaq (the journey’s order)', names() === 'An-Nās,Al-Falaq', names());
  await pick('now');
  ok('In progress: Al-Ikhlāṣ', names() === 'Al-Ikhlāṣ', names());
  await pick('all');
  ok('All Juz ʿAmma: 37', d.querySelectorAll('.car-go').length === 37);
  await pick('mem');
  ok('choosing a playlist keeps the list open', C.st().pl === true);
  await click(d.querySelector('.car-top [data-act=carpl]'));
  // play: the Basmalah (the reciter's own), then the sūrah from the continuous recordings
  await click(d.querySelector('.car-ctl .car-pp'), 1500);
  ok('play: the Basmalah first (Alafasy’s 001)', C.st().on && C.st().part === 0 && !A.paused, A.currentSrc.slice(0, 30));
  ok('the phone’s media controls know it (lock screen, notification)', !('mediaSession' in w.navigator) || (w.navigator.mediaSession.metadata && /An-Nās/.test(w.navigator.mediaSession.metadata.title)));
  A.currentTime = Math.max(0, A.duration - 0.3);
  for (let t = 0; t < 40 && C.st().part === 0; t++) await wait(100);
  await wait(800);
  ok('then An-Nās, one continuous recording (qdc-alafasy), playing', C.st().part === 1 && C.st().order[C.st().i] === 114 && !A.paused && A.duration > 30, A.duration);
  ok('the āyah shows', /Āyah \d+\/6/.test(d.querySelector('.car-ay').textContent), d.querySelector('.car-ay').textContent);
  ok('the seek bar: 6 s, no minute marks; its times', d.querySelectorAll('.car-ticks b').length === 0 && /0:\d\d/.test(d.querySelector('.car-t1').textContent));
  ok('the cover: this āyah’s picture (pictures on)', !!d.querySelector('.car-art .car-sc') && !!d.querySelector('.car-hook'));
  await click(d.querySelector('[data-act=carpics]'));
  ok('…pictures off: the sūrah’s icon', L.prefs().car.pics === false && !!d.querySelector('.car-art .car-ic') && !d.querySelector('.car-art .car-sc'));
  await click(d.querySelector('[data-act=carpics]'));
  ok('…on again', L.prefs().car.pics === true && !!d.querySelector('.car-art .car-sc'));
  const lt = d.querySelector('.carscr').classList.contains('light');
  await click(d.querySelector('[data-act=carlook]'));
  ok('☀️/🌙 the look flips (kept)', d.querySelector('.carscr').classList.contains('light') === !lt && L.prefs().car.light === !lt);
  await click(d.querySelector('[data-act=carlook]'));
  // the seek bar dragged: thicker, the time big (the row above steps aside); let go: the recording moves there
  const inp = d.querySelector('.car-seek-in');
  inp.value = 500;
  inp.dispatchEvent(new w.Event('input', { bubbles: true }));
  await wait(200);
  ok('dragging: the time big, the row above hidden', d.querySelector('.car-seek').classList.contains('scrub') && w.getComputedStyle(d.querySelector('.car-big')).display === 'block' && w.getComputedStyle(d.querySelector('.car-mid')).visibility === 'hidden');
  inp.dispatchEvent(new w.Event('change', { bubbles: true }));
  await wait(300);
  ok('…let go: the recording there', Math.abs(A.currentTime - A.duration / 2) < 2 && !d.querySelector('.car-seek.scrub'), A.currentTime);
  // repeat one: the end of the sūrah plays it again (from its Basmalah)
  await click(d.querySelector('[data-act=carrep]'));
  ok('🔂 Repeat one', L.prefs().car.repeat === 'one' && d.querySelector('.car-rep').classList.contains('one'));
  A.currentTime = A.duration - 0.3;
  for (let t = 0; t < 40 && C.st().part === 1; t++) await wait(100);
  ok('…the end: the same sūrah again', C.st().order[C.st().i] === 114 && C.st().part === 0);
  await click(d.querySelector('[data-act=carrep]'));
  await click(d.querySelector('[data-act=carrep]'));
  ok('back to 🔁 Repeat all', L.prefs().car.repeat === 'all');
  // next: Al-Falaq
  await click(d.querySelector('[data-act=carnext]'), 1200);
  ok('⏭: Al-Falaq', C.st().order[C.st().i] === 113 && C.st().part === 0);
  // no repeat: the end of the last stops
  await click(d.querySelector('[data-act=carrep]'));
  await click(d.querySelector('[data-act=carrep]'));
  ok('➡️ No repeat', L.prefs().car.repeat === 'off');
  A.currentTime = A.duration - 0.3;
  for (let t = 0; t < 40 && C.st().part === 0; t++) await wait(100);
  await wait(900);
  A.currentTime = A.duration - 0.3;
  for (let t = 0; t < 50 && C.st().on; t++) await wait(100);
  ok('…the end of the last: it stops', !C.st().on);
  // ☰ the playlist opens over the cover; ☆ adds the sūrah playing to My list
  await click(d.querySelector('.car-mid [data-act=carpl]'));
  ok('☰ the playlist opens (a dropdown: memorized, in progress, all)', d.querySelector('.carscr').classList.contains('pl') && d.querySelectorAll('.car-sel option').length === 3);
  await click(d.querySelector('.car-top [data-act=carpl]'));
  ok('…the arrow closes it', !d.querySelector('.carscr').classList.contains('pl'));
  // dim; my list
  await click(d.querySelector('.car-top [data-act=cardim]'));
  ok('🌙 Dim: a near-black screen', d.querySelector('.carscr').classList.contains('dim') && w.getComputedStyle(d.querySelector('.car-dim')).display === 'flex');
  await click(d.querySelector('.car-dim'));
  ok('…tapped: bright again', !d.querySelector('.carscr').classList.contains('dim'));
  // ticks: this time only (all ticked to start); tick all / none; save the ticked as a playlist (three places, synced)
  await pick('all');
  ok('All Juz ʿAmma: all ticked', d.querySelectorAll('.car-chk.on').length === 37 && d.querySelector('.car-cnt').textContent === '37/37');
  await click(d.querySelector('[data-act=carall]'));
  ok('tick all → none', d.querySelectorAll('.car-chk.on').length === 0 && d.querySelector('.car-cnt').textContent === '0/37');
  await click(d.querySelector('.car-chk[data-n="113"]'));
  await click(d.querySelector('.car-chk[data-n="112"]'));
  await click(d.querySelector('.car-chk[data-n="1"]') || d.querySelector('.car-chk[data-n="111"]'));
  await click(d.querySelector('.car-chk[data-n="111"]'));
  ok('tapped on and off: 2 of 37 to play', d.querySelector('.car-cnt').textContent === '2/37');
  await click(d.querySelector('.car-ctl .car-pp'), 1500);
  ok('play: the first ticked (Al-Falaq)', C.st().order[C.st().i] === 113);
  await click(d.querySelector('[data-act=carnext]'), 1200);
  ok('⏭: the next ticked (Al-Ikhlāṣ), the unticked passed by', C.st().order[C.st().i] === 112);
  carPauseNow();
  await click(d.querySelector('[data-act=carkeep]'));
  ok('💾 save: a name and three places', !!d.querySelector('#modal .car-name') && d.querySelectorAll('#modal [data-act=carslot]').length === 3);
  d.querySelector('#modal .car-name').value = 'Trip';
  await click(d.querySelector('#modal [data-act=carslot][data-k="1"]'));
  const cl = () => L.store().profiles.find((p) => p.id === L.store().cur).carLists;
  ok('…saved in place 2 and chosen', L.prefs().car.list === 'c1' && cl()[1].name === 'Trip' && JSON.stringify(cl()[1].s) === '[113,112]' && cl()[1].t > 0);
  ok('…in the dropdown; its 2 sūrahs listed', [...d.querySelectorAll('.car-sel option')].some((o) => o.textContent === 'Trip') && d.querySelectorAll('.car-chk').length === 2);
  // synced: through a sync code and back; merged, the later save wins each place
  const prof = L.store().profiles.find((p) => p.id === L.store().cur);
  const back = L.cleanProfile(await w.LHQ_SYNC.decode(await w.LHQ_SYNC.encode(prof, L.syncCtx()), L.syncCtx()));
  ok('a sync code carries the playlists', back && back.carLists[1].name === 'Trip' && JSON.stringify(back.carLists[1].s) === '[113,112]' && Math.abs(back.carLists[1].t - cl()[1].t) < 1000);
  const other = JSON.parse(JSON.stringify(back));
  other.carLists[1] = { name: 'Old', s: [114], t: 1000 };
  other.carLists[2] = { name: 'Park', s: [100, 99], t: Date.now() + 5000 };
  const into = JSON.parse(JSON.stringify(prof));
  L.mergeInto(into, other);
  ok('merged: the newer of each place', into.carLists[1].name === 'Trip' && into.carLists[2].name === 'Park');
  // delete
  await click(d.querySelector('[data-act=carcut]'));
  await click(d.querySelector('#modal [data-act=carcutok]'));
  ok('🗑 deleted: the place empty (its time kept, so a sync keeps it deleted)', !cl()[1].s.length && cl()[1].t > 0 && L.prefs().car.list === 'mem');
  // playing, then leaving: paused
  await click(d.querySelector('.car-ctl .car-pp'), 1500);
  await click(d.querySelector('.car-top [data-act=carpl]'));
  ok('the arrow: first the playlist closes', !C.st().pl && !!d.querySelector('.car-top [data-act=back]'));
  await click(d.querySelector('.car-top [data-act=back]'), 600);
  ok('leaving Car mode pauses it', A.paused && L.st().view === 'map');
  ok('the page no wider than the screen', d.documentElement.scrollWidth <= w.innerWidth);
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
