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
  ok('Memorized: Al-Falaq, An-Nās (the muṣḥaf’s order, An-Nās last)', names() === 'Al-Falaq,An-Nās', names());
  // the sheet: ☰ slides it up; its picker is a card
  await click($('.car-plb'), 450);
  ok('☰ the playlist sheet slides up', $('.carscr').classList.contains('pl') && w.getComputedStyle($('.car-sheet')).transform === 'none');
  await click($('[data-act=carpick]'));
  ok('the picker: a card like Who’s playing, with counts', !!$('#modal .carpick') && d.querySelectorAll('#modal [data-act=carlist]').length === 5 && /2 sūrahs/.test($('#modal').textContent));
  await click($('#modal [data-act=carlist][data-l="now"]'));
  ok('In progress: Al-Ikhlāṣ (the sheet stays up)', names() === 'Al-Ikhlāṣ' && cs().pl, names());
  await pick('all');
  ok('All Juz ʿAmma: 37, all ticked', d.querySelectorAll('.car-row').length === 37 && $('.car-cnt').textContent === '37/37');
  await pick('garden');
  ok('Hidden Garden: its six recited stops (not the 99 Names)', d.querySelectorAll('.car-row').length === 6 && /Āyat al-Kursī/.test(names()) && /Sūrah 2:255/.test($('.car-list').textContent), names());
  await pick('mem');
  await click($('.car-plb'), 450);
  ok('☰ again: down', !cs().pl);
  // play: one recording, the Basmalah in it
  await click($('.car-ctl .car-pp'), 900);
  // the first time, not saved: one question, this sūrah or all the playlist's (answered: all, saved in the background)
  if ($('#modal .cardl')) {
    ok('not saved yet: one question, this sūrah or the whole playlist', !!$('#modal [data-act=cardl][data-v=all]') && !!$('#modal [data-act=cardl][data-v=one]'));
    await click($('#modal [data-act=cardl][data-v=all]'), 2500);
  }
  ok('play: Al-Falaq, one recording (listen-alafasy), the Basmalah first', cs().on && cs().order[cs().i] === 113 && !A.paused && /Bismillah/.test($('.car-ay').textContent), $('.car-ay').textContent);
  ok('the phone’s media controls know it', !('mediaSession' in w.navigator) || /Al-Falaq/.test(w.navigator.mediaSession.metadata.title));
  A.currentTime = 12;
  await wait(700);
  ok('then the āyāt, in the same file', /Āyah \d+\/5/.test($('.car-ay').textContent), $('.car-ay').textContent);
  ok('the cover: this āyah’s picture (pictures on)', !!$('.car-art .car-sc'));
  await click($('[data-act=carpics]'));
  ok('…pictures off: just the sūrah’s Arabic name', !prefs().pics && !!$('.car-art .car-ar.only') && !$('.car-art .car-ic'));
  await click($('[data-act=carpics]'));
  // speed: the game's chip beside the playlist button, live on this player
  await click($('.carscr .speedchip'));
  await click($('#modal .speedticks [data-v="0.75"]') || $('#modal .speedticks button'));
  ok('speed: its chip, the player follows', !!$('#modal .speedcard') && Math.abs(A.playbackRate - L.prefs().speed) < 0.01 && L.prefs().speed !== 1, A.playbackRate);
  await click($('#modal .speedticks [data-v="1"]'));
  await click($('#modal [data-act=cno]'));
  // the cover box: on by default; off in Settings: just the picture
  ok('the cover box on by default', L.prefs().listenBox === true && w.getComputedStyle($('.car-art')).backgroundImage !== 'none');
  L.prefs().listenBox = false;
  L.go('car', {});
  await wait(300);
  ok('…off (Settings): no box, no shadow', $('.carscr').classList.contains('nobox') && w.getComputedStyle($('.car-art')).backgroundImage === 'none' && w.getComputedStyle($('.car-art')).boxShadow === 'none');
  L.prefs().listenBox = true;
  L.go('car', {});
  await wait(300);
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
  ok('dragging on: a later āyah, its picture on the cover', /Āyah [4-5]\/5/.test(k9) && !!$('.car-art .car-sc'), k9);
  inp.dispatchEvent(new w.Event('change', { bubbles: true }));
  await wait(300);
  ok('…let go: the recording there', Math.abs(A.currentTime - A.duration * 0.9) < 2 && !$('.car-seek.scrub'));
  // repeat: all → one → off, its icon and a word
  await click($('.car-rep'));
  ok('🔂 repeat one: the 1 in the middle, “Repeat this sūrah”', prefs().repeat === 'one' && !!$('.car-rep svg text') && /Repeat this/.test($('.car-pill').textContent) && $('.car-pill').classList.contains('on'));
  A.currentTime = A.duration - 0.3;
  for (let t = 0; t < 40 && A.currentTime > 5; t++) await wait(100);
  await wait(500);
  ok('…its end: the same sūrah again', cs().order[cs().i] === 113 && A.currentTime < 5);
  await click($('.car-rep'));
  ok('➡️ play once', prefs().repeat === 'off');
  await click($('[data-act=carnext]'), 1500);
  ok('⏭: An-Nās', cs().order[cs().i] === 114);
  A.currentTime = A.duration - 0.3;
  for (let t = 0; t < 50 && cs().on; t++) await wait(100);
  ok('…the end of the last: it stops', !cs().on);
  await click($('.car-rep'));
  ok('🔁 back to repeat all', prefs().repeat === 'all');
  // swiping the cover: left, the next sūrah; right, the previous; a little way, it springs back
  const swipe = async (dx) => {
    const m = $('.car-main'), r = $('.car-art').getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
    const pe = (t, x) => new w.PointerEvent(t, { bubbles: true, pointerId: 9, clientX: x, clientY: y0, isPrimary: true, button: 0 });
    m.dispatchEvent(pe('pointerdown', x0));
    for (let k = 1; k <= 8; k++) { m.dispatchEvent(pe('pointermove', x0 + (dx * k) / 8)); await wait(40); }
    m.dispatchEvent(pe('pointerup', x0 + dx));
    await wait(1400);
  };
  await click($('.car-ctl .car-pp'), 1200);
  const at0 = cs().i;
  await swipe(-40);
  ok('a short swipe: springs back, the same sūrah', cs().i === at0 && !$('.car-face').style.transform);
  await swipe(-160);
  ok('swipe left: the next sūrah', cs().i === at0 + 1, cs().i);
  await swipe(160);
  ok('swipe right: the previous', cs().i === at0, cs().i);
  await click($('.car-mix'));
  ok('🔀 shuffle on, its word', prefs().shuffle && /Shuffle on/.test($('.car-pill').textContent));
  await click($('.car-mix'));
  // ticks and moves (this time only), then Custom (kept, synced)
  await click($('.car-plb'), 450);
  await pick('all');
  await click($('[data-act=carall]'));
  ok('tick all → none', $('.car-cnt').textContent === '0/37');
  await click($('.car-chk[data-n="113"]'));
  await click($('.car-chk[data-n="112"]'));
  ok('two ticked', $('.car-cnt').textContent === '2/37');
  // move ʿAbasa (3rd) above An-Naba' (1st) by its grip
  const rows = [...d.querySelectorAll('.car-row')], g3 = rows[2].querySelector('.car-grip'), h = rows[0].offsetHeight, r3 = g3.getBoundingClientRect();
  const pe = (t, y) => new w.PointerEvent(t, { bubbles: true, pointerId: 7, clientX: r3.left + 5, clientY: y, isPrimary: true });
  g3.dispatchEvent(pe('pointerdown', r3.top + 5));
  for (let k = 1; k <= 6; k++) { rows[2].dispatchEvent(pe('pointermove', r3.top + 5 - (2 * h * k) / 6)); await wait(30); }
  rows[2].dispatchEvent(pe('pointerup', r3.top + 5 - 2 * h));
  await wait(300);
  ok('dragged by its grip: ʿAbasa first (this time only)', cs().order.slice(0, 3).join() === '80,78,79' && $('.car-row').dataset.n === '80', cs().order.slice(0, 3).join());
  ok('no save-as or delete buttons now', !$('[data-act=carkeep]') && !$('[data-act=carcut]'));
  // Custom: every sūrah (Juz ʿAmma and the Garden's), choose any; its ticks and order kept and synced
  await click($('[data-act=carpick]'));
  ok('the picker: five, Custom last', [...d.querySelectorAll('#modal [data-act=carlist]')].map((b) => b.dataset.l).join() === 'mem,now,all,garden,custom' && /Choose any/.test($('#modal [data-l=custom]').textContent));
  await click($('#modal [data-act=carlist][data-l="custom"]'));
  ok('Custom: all 43, none chosen yet', d.querySelectorAll('.car-row').length === 43 && $('.car-cnt').textContent === '0/43');
  await click($('.car-chk[data-n="112"]'));
  await click($('.car-chk[data-n="202"]'));
  const cl = () => L.store().profiles.find((p) => p.id === L.store().cur).carLists;
  ok('ticks in Custom are kept (in the list’s order)', JSON.stringify(cl()[0].s) === '[202,112]' && cl()[0].t > 0, JSON.stringify(cl()[0].s));
  await pick('mem');
  await pick('custom');
  ok('…back to Custom: the chosen first, still ticked', [...d.querySelectorAll('.car-row')].slice(0, 2).map((r) => r.dataset.n).join() === '202,112' && $('.car-cnt').textContent === '2/43');
  const prof = L.store().profiles.find((p) => p.id === L.store().cur);
  const back = L.cleanProfile(await w.LHQ_SYNC.decode(await w.LHQ_SYNC.encode(prof, L.syncCtx()), L.syncCtx()));
  ok('a sync code carries Custom (the Garden’s stops too)', JSON.stringify(back.carLists[0].s) === '[202,112]');
  const other = JSON.parse(JSON.stringify(back));
  other.carLists[0] = { name: 'Custom', s: [114], t: Date.now() + 5000 };
  const into = JSON.parse(JSON.stringify(prof));
  L.mergeInto(into, other);
  ok('merged: the later Custom wins', JSON.stringify(into.carLists[0].s) === '[114]');
  await click($('.car-plb'), 450);
  // dim; leaving
  await click($('.car-tools [data-act=cardim]'), 500);
  ok('dim: near black, faded in, its lines stacked', w.getComputedStyle($('.car-dim')).visibility === 'visible' && +w.getComputedStyle($('.car-dim')).opacity > 0.9 && w.getComputedStyle($('.car-dim-t')).flexDirection === 'column');
  await click($('.car-dim'), 500);
  await click($('.car-ctl .car-pp'), 1500);
  await click($('.car-top [data-act=back]'), 600);
  ok('leaving pauses it', A.paused && L.st().view === 'map');
  // the playlist folds away on leaving; the last playlist is kept for next time
  L.go('car', {});
  await wait(500);
  await pick('custom');
  await click($('.car-plb'), 450);
  if (!cs().pl) await click($('.car-plb'), 450);
  L.go('map');
  await wait(600);
  ok('leaving: the playlist sheet folds away', !cs().pl);
  L.go('car', {});
  await wait(500);
  ok('…back again: closed, on the playlist last chosen', !$('.carscr').classList.contains('pl') && prefs().list === 'custom' && $('.car-pickb b').textContent === 'Custom');
  await pick('mem');
  L.go('map');
  await wait(600);
  // the Hidden Garden's map has the speaker too, and opens its playlist
  L.garden(true);
  L.go('map');
  await wait(1200);
  ok('the Garden’s map: the speaker too', !!$('.cbtn[data-act=car]'));
  await click($('.cbtn'), 700);
  ok('…it opens the playlist last chosen (not switched)', prefs().list === 'mem');
  await click($('.car-top [data-act=back]'), 600);
  L.garden(false);
  ok('the page no wider than the screen', d.documentElement.scrollWidth <= w.innerWidth);
  ok('no errors', !errs.length, errs.join(' | '));
  done();
  function prefs() { return L.prefs().car; }
})();
