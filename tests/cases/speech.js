// (a tool, not a test) where the voice starts and ends in each āyah of every recording; after rebuilding the audio:
//   tests/run.sh speech 600 && python3 tools/merge_speech.py   (writes timings.json "speech", used by Read's flow)
(async () => {
  fixture();
  await openGame();
  for (const rid of ['alafasy', 'minshawi', 'abdulbasit', 'husary-muallim', 'alafasy-california']) {
    const T = (await (await fetch(`../audio/${rid}/timings.json`)).json()).surahs, out = {};
    for (const n of Object.keys(T)) {
      const buf = await new OfflineAudioContext(1, 44100, 44100).decodeAudioData(await (await fetch(`../audio/${rid}/${String(n).padStart(3, '0')}.mp3`)).arrayBuffer());
      const d = buf.getChannelData(0), R = buf.sampleRate, win = Math.round(R * 0.02);
      const loud = (t) => { const i = Math.max(0, Math.round(t * R)); let s = 0; for (let j = i; j < i + win && j < d.length; j++) s += d[j] * d[j]; return Math.sqrt(s / win) > 0.008; };
      out[n] = T[n].map(([a, b]) => {
        let s = a; while (s < b && !loud(s)) s += 0.01;
        let e = b; while (e > s && !loud(e)) e -= 0.01;
        return s < e ? [+s.toFixed(2), +(e + 0.02).toFixed(2)] : [a, b];
      });
    }
    log('SPEECH ' + rid + ' ' + JSON.stringify(out));
  }
  done();
})();
