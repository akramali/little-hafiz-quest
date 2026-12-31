// v2.18.7: Listen mode's downloads: each sūrah played from a copy in memory (the next one too: on a phone the next went
// silent when played through the service worker); a ⬇ on the rows not saved (tap: downloads there); Play asks once
// when some aren't saved (download all / play the saved ones / not now); the saved ones only skip the rest
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  const errs = watchErrors(w);
  const $ = (q) => d.querySelector(q);
  const click = async (el, ms = 300) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  const C = L.car, A = C.audio, cs = () => C.st();
  const cache = await w.caches.open('lhq2-audio');
  for (const r of await cache.keys()) if (/listen-alafasy\/11[0-2]/.test(r.url)) await cache.delete(r);
  const prof = L.store().profiles.find((p) => p.id === L.store().cur);
  prof.carLists = [{ name: 'Custom', s: [112, 111, 110], t: Date.now() }, { name: '', s: [], t: 0 }, { name: '', s: [], t: 0 }];
  L.prefs().car.list = 'custom';
  L.go('car', {});
  await wait(900);
  const row = (n) => $(`.car-row[data-n="${n}"]`);
  ok('rows not saved: a ⬇', row(112).classList.contains('unsaved') && row(110).classList.contains('unsaved') && w.getComputedStyle(row(110).querySelector('.car-dl')).display !== 'none');
  await click(row(110).querySelector('.car-dl'), 100);
  ok('…tapped: it downloads there (a ring, or done already)', row(110).classList.contains('dling') || !row(110).classList.contains('unsaved'));
  for (let t = 0; t < 50 && row(110).classList.contains('dling'); t++) await wait(100);
  ok('…saved: the ⬇ goes', !row(110).classList.contains('unsaved') && !!(await cache.match(new URL('audio/listen-alafasy/110.mp3', w.location.href).href)));
  // Play: two not saved → one question; the saved ones only
  await click($('.car-ctl .car-pp'), 600);
  ok('Play: one question (download all / the saved ones / not now)', !!$('#modal [data-act=carplayas][data-v=all]') && !!$('#modal [data-act=carplayas][data-v=saved]') && /2 sūrahs/.test($('#modal').textContent));
  await click($('#modal [data-act=carplayas][data-v=saved]'), 1500);
  ok('…the saved ones: An-Naṣr plays, from memory', cs().order[cs().i] === 110 && !A.paused && /^blob:/.test(A.currentSrc), A.currentSrc.slice(0, 20));
  A.currentTime = A.duration - 0.4;
  await wait(2500);
  ok('…its end: the unsaved passed by (An-Naṣr again, repeat all)', cs().order[cs().i] === 110 && !(await cache.match(new URL('audio/listen-alafasy/112.mp3', w.location.href).href)));
  // again from the start: download all
  C.audio.pause();
  cs().on = false;
  await click($('.car-ctl .car-pp'), 600);
  ok('Play again: asked again', !!$('#modal [data-act=carplayas]'));
  await click($('#modal [data-act=carplayas][data-v=all]'), 2500);
  ok('…download all: Al-Ikhlāṣ plays first', cs().order[cs().i] === 112 && !A.paused);
  const left = () => d.querySelector('.car-row:not(.off).unsaved, .car-row:not(.off).dling');
  for (let t = 0; t < 60 && left(); t++) await wait(150);
  ok('…every ticked row saved (no ⬇ left; the unticked keep theirs)', !left() && !!d.querySelector('.car-row.off.unsaved'));
  // the next sūrah: from memory too, and its sound decoding (the phone's silent second sūrah)
  A.currentTime = A.duration - 0.4;
  for (let t = 0; t < 40 && cs().order[cs().i] === 112; t++) await wait(100);
  await wait(1500);
  const b0 = A.webkitAudioDecodedByteCount;
  await wait(2000);
  ok('the next (Al-Masad): from memory, its sound playing', cs().order[cs().i] === 111 && /^blob:/.test(A.currentSrc) && !A.paused && (b0 == null || A.webkitAudioDecodedByteCount > b0), A.currentSrc.slice(0, 20) + ' ' + b0 + '→' + A.webkitAudioDecodedByteCount);
  A.pause();
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
