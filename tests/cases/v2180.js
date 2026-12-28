// v2.18.0–1: Listen mode: the speaker on the map; one continuous recording per sūrah (its reciter's Basmalah joined on);
// playlists (memorized, in progress, all, three saved and synced) picked from a card; ticks for this time; rows moved
// by their grip; repeat all / one / off, shuffle; pictures per āyah (and while seeking); the sheet; dim; media controls
(async () => {
  const full = () => ({ parts: [{ learn: 1, words: 1, order: 1, next: 1, path: 3, la: 0, wa: 0 }], all: 0 });
  fixture({ prog: { 114: full(), 113: full(), 112: { parts: [{ learn: 1, words: 0, order: 0, next: 0, path: 0, la: 0, wa: 0 }], all: 0 } } });
  const { w, d, L } = await openGame();
  const errs = watchErrors(w);
  const click = async (el, ms = 300) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const $ = (q) => d.querySelector(q);
  const C = L.car, A = C.audio, cs = () => C.st();
  const pick = async (l) => { await click($('[data-act=carpick]')); await click($(`#modal [data-act=carlist][data-l="${l}"]`)); };
  const names = () => [...d.querySelectorAll('.car-row .car-tx b')].map((b) => b.textContent).join(',');
  L.go('map');
  await wait(1000);
  ok('a speaker on the map, “Listen”', !!$('.cbtn[data-act=car] svg') && /Listen/.test($('.cbtn').textContent));
  await click($('.cbtn'), 700);
  ok('it opens Listen mode, with the game’s back button', L.st().view === 'car' && !!$('.car-top .icon-btn[data-act=back]'));
  ok('the look follows the game’s theme (no switch)', !$('[data-act=carlook]') && $('.carscr').classList.contains('light') === (d.documentElement.getAttribute('data-mode') !== 'dim'));
  ok('Memorized: An-Nās, Al-Falaq (the journey’s order)', names() === 'An-Nās,Al-Falaq', names());
  // the sheet: ☰ slides it up; its picker is a card
  await click($('.car-plb'), 450);
  ok('☰ the playlist sheet slides up', $('.carscr').classList.contains('pl') && w.getComputedStyle($('.car-sheet')).transform === 'none');
  await click($('[data-act=carpick]'));
  ok('the picker: a card like Who’s playing, with counts', !!$('#modal .carpick') && d.querySelectorAll('#modal [data-act=carlist]').length === 3 && /2 sūrahs/.test($('#modal').textContent));
  await click($('#modal [data-act=carlist][data-l="now"]'));
  ok('In progress: Al-Ikhlāṣ (the sheet stays up)', names() === 'Al-Ikhlāṣ' && cs().pl, names());
  await pick('all');
  ok('All Juz ʿAmma: 37, all ticked', d.querySelectorAll('.car-row').length === 37 && $('.car-cnt').textContent === '37/37');
  await pick('mem');
  await click($('.car-plb'), 450);
  ok('☰ again: down', !cs().pl);
  // play: one recording, the Basmalah in it
  await click($('.car-ctl .car-pp'), 1800);
  ok('play: An-Nās, one recording (listen-alafasy), the Basmalah first', cs().on && cs().order[cs().i] === 114 && !A.paused && /Bismillah/.test($('.car-ay').textContent), $('.car-ay').textContent);
  ok('the phone’s media controls know it', !('mediaSession' in w.navigator) || /An-Nās/.test(w.navigator.mediaSession.metadata.title));
  A.currentTime = 12;
  await wait(700);
  ok('then the āyāt, in the same file', /Āyah \d+\/6/.test($('.car-ay').textContent), $('.car-ay').textContent);
  ok('the cover: this āyah’s picture (pictures on)', !!$('.car-art .car-sc'));
  await click($('[data-act=carpics]'));
  ok('…pictures off: the sūrah’s icon', !prefs().pics && !!$('.car-art .car-ic'));
  await click($('[data-act=carpics]'));
  // seeking: the āyah shown over the bar's right end, the picture following
  const inp = $('.car-seek-in');
  inp.value = 30;
  inp.dispatchEvent(new w.Event('input', { bubbles: true }));
  await wait(200);
  ok('dragging near the start: “Bismillah” over the bar, the time big', $('.car-seek').classList.contains('scrub') && /Bismillah/.test($('.car-skay').textContent) && w.getComputedStyle($('.car-skay')).opacity === '1');
  inp.value = 900;
  inp.dispatchEvent(new w.Event('input', { bubbles: true }));
  await wait(200);
  const k9 = $('.car-skay').textContent;
  ok('dragging on: a later āyah, its picture on the cover', /Āyah [5-6]\/6/.test(k9) && !!$('.car-art .car-sc'), k9);
  inp.dispatchEvent(new w.Event('change', { bubbles: true }));
  await wait(300);
  ok('…let go: the recording there', Math.abs(A.currentTime - A.duration * 0.9) < 2 && !$('.car-seek.scrub'));
  // repeat: all → one → off, its icon and a word
  await click($('.car-rep'));
  ok('🔂 repeat one: the 1 in the middle, “Repeat this sūrah”', prefs().repeat === 'one' && !!$('.car-rep svg text') && /Repeat this/.test($('.car-pill').textContent) && $('.car-pill').classList.contains('on'));
  A.currentTime = A.duration - 0.3;
  for (let t = 0; t < 40 && A.currentTime > 5; t++) await wait(100);
  await wait(500);
  ok('…its end: the same sūrah again', cs().order[cs().i] === 114 && A.currentTime < 5);
  await click($('.car-rep'));
  ok('➡️ play once', prefs().repeat === 'off');
  await click($('[data-act=carnext]'), 1500);
  ok('⏭: Al-Falaq', cs().order[cs().i] === 113);
  A.currentTime = A.duration - 0.3;
  for (let t = 0; t < 50 && cs().on; t++) await wait(100);
  ok('…the end of the last: it stops', !cs().on);
  await click($('.car-rep'));
  ok('🔁 back to repeat all', prefs().repeat === 'all');
  await click($('.car-mix'));
  ok('🔀 shuffle on, its word', prefs().shuffle && /Shuffle on/.test($('.car-pill').textContent));
  await click($('.car-mix'));
  // ticks, reorder, save (synced), delete
  await click($('.car-plb'), 450);
  await pick('all');
  await click($('[data-act=carall]'));
  ok('tick all → none', $('.car-cnt').textContent === '0/37');
  await click($('.car-chk[data-n="113"]'));
  await click($('.car-chk[data-n="112"]'));
  ok('two ticked', $('.car-cnt').textContent === '2/37');
  // move Al-Ikhlāṣ (3rd) above An-Nās (1st) by its grip
  const rows = [...d.querySelectorAll('.car-row')], g3 = rows[2].querySelector('.car-grip'), h = rows[0].offsetHeight, r3 = g3.getBoundingClientRect();
  const pe = (t, y) => new w.PointerEvent(t, { bubbles: true, pointerId: 7, clientX: r3.left + 5, clientY: y, isPrimary: true });
  g3.dispatchEvent(pe('pointerdown', r3.top + 5));
  for (let k = 1; k <= 6; k++) { rows[2].dispatchEvent(pe('pointermove', r3.top + 5 - (2 * h * k) / 6)); await wait(30); }
  rows[2].dispatchEvent(pe('pointerup', r3.top + 5 - 2 * h));
  await wait(300);
  ok('dragged by its grip: Al-Ikhlāṣ first (this time only)', cs().order.slice(0, 3).join() === '112,114,113' && names().startsWith('Al-Ikhlāṣ,An-Nās,Al-Falaq'), cs().order.slice(0, 3).join());
  await click($('[data-act=carkeep]'));
  ok('save as a playlist (up top): a name, three places', !!$('#modal .car-name') && d.querySelectorAll('#modal [data-act=carslot]').length === 3);
  $('#modal .car-name').value = 'Trip';
  await click($('#modal [data-act=carslot][data-k="1"]'));
  const cl = () => L.store().profiles.find((p) => p.id === L.store().cur).carLists;
  ok('…saved in its order and chosen', prefs().list === 'c1' && cl()[1].name === 'Trip' && JSON.stringify(cl()[1].s) === '[112,113]' && $('.car-pickb b').textContent === 'Trip');
  const prof = L.store().profiles.find((p) => p.id === L.store().cur);
  const back = L.cleanProfile(await w.LHQ_SYNC.decode(await w.LHQ_SYNC.encode(prof, L.syncCtx()), L.syncCtx()));
  ok('a sync code carries it', back.carLists[1].name === 'Trip' && JSON.stringify(back.carLists[1].s) === '[112,113]');
  const other = JSON.parse(JSON.stringify(back));
  other.carLists[1] = { name: 'Old', s: [114], t: 1000 };
  other.carLists[2] = { name: 'Park', s: [100], t: Date.now() + 5000 };
  const into = JSON.parse(JSON.stringify(prof));
  L.mergeInto(into, other);
  ok('merged: the newer of each place', into.carLists[1].name === 'Trip' && into.carLists[2].name === 'Park');
  await click($('[data-act=carcut]'));
  await click($('#modal [data-act=carcutok]'));
  ok('🗑 deleted (its time kept for syncing)', !cl()[1].s.length && cl()[1].t > 0 && prefs().list === 'mem');
  await click($('.car-plb'), 450);
  // dim; leaving
  await click($('.car-tools [data-act=cardim]'), 500);
  ok('dim: near black, faded in', w.getComputedStyle($('.car-dim')).visibility === 'visible' && +w.getComputedStyle($('.car-dim')).opacity > 0.9);
  await click($('.car-dim'), 500);
  await click($('.car-ctl .car-pp'), 1500);
  await click($('.car-top [data-act=back]'), 600);
  ok('leaving pauses it', A.paused && L.st().view === 'map');
  ok('the page no wider than the screen', d.documentElement.scrollWidth <= w.innerWidth);
  ok('no errors', !errs.length, errs.join(' | '));
  done();
  function prefs() { return L.prefs().car; }
})();
