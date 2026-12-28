#!/usr/bin/env python3
"""Build Listen mode's recitation (once called Car mode): each sūrah of Juz ʿAmma as ONE continuous recording (Quran.com's chapter audio,
the reciter flowing from āyah to āyah), re-encoded small like the rest of the game's audio.

Usage (from the project folder):
    python3 tools/build_car_audio.py                 # every reciter below
    python3 tools/build_car_audio.py listen-alafasy  # just these

Options:
    --ffmpeg PATH   the ffmpeg program (default: $FFMPEG, else `ffmpeg` on your PATH). No ffmpeg?
                    `python3 -m venv v && v/bin/pip install imageio-ffmpeg` ships one.
    --cache DIR     where the original downloads are kept between runs (default: $LHQ_AUDIO_CACHE, else
                    ~/.cache/little-hafiz-quest-audio); re-runs never download again.

What it makes, for each reciter <slug> (listen-alafasy, …; v2.18.0 named them qdc-*, without the Basmalah):
    audio/<slug>/NNN.mp3       one file per sūrah, 078 … 114: Quran.com's recording, mono 44.1 kHz CBR 48 kbps
                               (the originals are 64–128 kbps stereo, 3–4 times the size). Quran.com's sūrah files
                               have no Basmalah: the reciter's own, from their Quran.com Al-Fātiḥah (āyah 1 up to
                               āyah 2, its breath kept), is joined on the front, so each file is the whole sūrah.
    audio/listen-alafasy-live/ the live California recording, continuous (QuranicAudio.com's whole-sūrah files, as
                               tools/build_audio.py fetched them): his own Basmalah from his Al-Fātiḥah, then the
                               sūrah straight from the recording, āyah 1 to the end, nothing cut out or added (the
                               game's own California files are laid out āyah by āyah with gaps: not these); āyah
                               times from Qur'anic Universal Audio (CC BY 4.0), moved along.
    audio/<slug>/timings.json  {"reciter", "name", "kbps", "continuous": true, "surahs": {"78": [[start, end,
                               [[wordStart, wordEnd], …]], …]}} from Quran.com's timestamps, in seconds: the same
                               shape as the EveryAyah timings, moved along by the Basmalah; "bism": {"78": seconds
                               where the sūrah's first āyah starts, the Basmalah before it}.
The game's other modes keep the EveryAyah recordings (tools/build_audio.py): only Listen mode uses these.
"""
import argparse
import json
import os
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO_DIR = os.path.join(ROOT, 'audio')
API = 'https://api.quran.com/api/v4/chapter_recitations/{rid}/{n}?segments=true'
JUZ = list(range(78, 115))
# (v2.18.2) the Hidden Garden's stops, by game key: (sūrah, first āyah, last āyah, Basmalah first). Each cut from the
# reciter's whole-sūrah recording, first āyah to last, its breaths kept; Al-Fātiḥah's own āyah 1 is the Basmalah.
GARDEN = {201: (1, 1, 7, False), 202: (2, 255, 255, False), 203: (2, 285, 286, False), 204: (18, 1, 10, True), 205: (67, 1, 30, True), 206: (56, 1, 96, True)}
ONLY = None  # --only: just these keys, merged into the reciter's timings.json
RATE = 44100
KBPS = 48
# our slug: (Quran.com chapter-recitation id, name); each the car twin of a reciter in audio/reciters.json
RECITERS = {
    'listen-alafasy': (7, 'Mishary Rashid Alafasy'),
    'listen-husary-muallim': (12, 'Mahmoud Khalil Al-Husary (Muallim)'),
    'listen-minshawi': (9, 'Mohamed Siddiq Al-Minshawi (Murattal)'),
    'listen-abdulbasit': (2, 'Abdul Basit Abdul Samad (Murattal)'),
}
LOCAL = {'listen-alafasy-live': ('alafasy-california', 'Mishary Rashid Alafasy (live, California)')}
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'little-hafiz-quest-build/1.0'}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def decode(ffmpeg, path):
    r = subprocess.run([ffmpeg, '-v', 'error', '-nostdin', '-i', path, '-vn', '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-acodec', 'pcm_s16le', '-'],
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if r.returncode != 0 or not r.stdout:
        raise RuntimeError(f'ffmpeg could not decode {path}: {r.stderr.decode(errors="replace")}')
    return r.stdout


def encode(ffmpeg, pcm, dest):
    tmp = dest + '.part.mp3'
    r = subprocess.run([ffmpeg, '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{KBPS}k',
                        '-ar', str(RATE), '-ac', '1', '-map_metadata', '-1', tmp], input=pcm, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if r.returncode != 0:
        raise RuntimeError(f'ffmpeg could not encode {dest}: {r.stderr.decode(errors="replace")}')
    os.replace(tmp, dest)


def fetch(rid, n, cdir):
    af = json.loads(get(API.format(rid=rid, n=n)))['audio_file']
    src = os.path.join(cdir, f'{n:03d}.orig.mp3')
    if not os.path.exists(src):
        data = get(af['audio_url'])
        with open(src + '.part', 'wb') as f:
            f.write(data)
        os.replace(src + '.part', src)
    return af, src


def shift(ayat, by):
    r = lambda v: round(v + by, 3)
    return [[r(a), r(b), [[r(x), r(y)] for x, y in w]] for a, b, w in ayat]


def save(out, slug, name, timings, bism):
    if ONLY:
        try:
            old = json.load(open(os.path.join(out, 'timings.json'), encoding='utf-8'))
            timings, bism = {**old.get('surahs', {}), **timings}, {**old.get('bism', {}), **bism}
        except (OSError, ValueError):
            pass
    with open(os.path.join(out, 'timings.json'), 'w', encoding='utf-8') as f:
        json.dump({'reciter': slug, 'name': name, 'kbps': KBPS, 'continuous': True, 'bism': bism, 'surahs': timings}, f, separators=(',', ':'), ensure_ascii=False)


def build(slug, ffmpeg, cache):
    rid, name = RECITERS[slug]
    out = os.path.join(AUDIO_DIR, slug)
    os.makedirs(out, exist_ok=True)
    cdir = os.path.join(cache, 'qdc', slug)
    os.makedirs(cdir, exist_ok=True)
    # the reciter's own Basmalah: Al-Fātiḥah's āyah 1, up to where āyah 2 starts (its breath kept)
    fa, fsrc = fetch(rid, 1, cdir)
    fts = fa['timestamps']
    fpcm = decode(ffmpeg, fsrc)
    a0, a1 = max(0, fts[0]['timestamp_from'] - 40) / 1000, fts[1]['timestamp_from'] / 1000
    basm = fpcm[int(a0 * RATE) * 2:int(a1 * RATE) * 2]
    blen = (len(basm) // 2) / RATE
    timings, bism = {}, {}
    for key, (sura, f, l, bs) in GARDEN.items():
        if ONLY and key not in ONLY:
            continue
        af, src = (fa, fsrc) if sura == 1 else fetch(rid, sura, cdir)
        pcm = fpcm if sura == 1 else decode(ffmpeg, src)
        length = (len(pcm) // 2) / RATE
        ts = {t['verse_key']: t for t in af['timestamps']}
        a0 = max(0, ts[f'{sura}:{f}']['timestamp_from'] - 60) / 1000
        nxt = ts.get(f'{sura}:{l + 1}')
        b0 = min(length, ts[f'{sura}:{l}']['timestamp_to'] / 1000 + 0.7, nxt['timestamp_from'] / 1000 if nxt else length)
        lead = basm if bs else b''
        sh = ((len(lead) // 2) / RATE) - a0
        dest = os.path.join(out, f'{key:03d}.mp3')
        encode(ffmpeg, lead + pcm[int(a0 * RATE) * 2:int(b0 * RATE) * 2], dest)
        ayat = []
        for a in range(f, l + 1):
            t = ts[f'{sura}:{a}']
            words = [[round(x[1] / 1000 + sh, 3), round(x[2] / 1000 + sh, 3)] for x in (t.get('segments') or []) if len(x) >= 3]
            ayat.append([round(t['timestamp_from'] / 1000 + sh, 3), round(min(b0, t['timestamp_to'] / 1000) + sh, 3), words])
        timings[str(key)] = ayat
        bism[str(key)] = round(sh + a0, 3) if bs else 0
        print(f'   {slug} {key:03d}.mp3  {sura}:{f}–{l}, {len(ayat)} āyāt, {os.path.getsize(dest) / 1e6:.2f} MB')
    for n in JUZ:
        if ONLY and n not in ONLY:
            continue
        af, src = fetch(rid, n, cdir)
        pcm = decode(ffmpeg, src)
        length = (len(pcm) // 2) / RATE
        dest = os.path.join(out, f'{n:03d}.mp3')
        encode(ffmpeg, basm + pcm, dest)
        ayat = []
        for t in af['timestamps']:
            a, b = t['timestamp_from'] / 1000, min(length, t['timestamp_to'] / 1000)
            words = [[s[1] / 1000, min(length, s[2] / 1000)] for s in (t.get('segments') or []) if len(s) >= 3]
            ayat.append([a, b, words])
        timings[str(n)] = shift(ayat, blen)
        bism[str(n)] = round(blen, 3)
        print(f'   {slug} {n:03d}.mp3  Basmalah {blen:.1f} s + {len(ayat)} āyāt, {length:.1f} s, {os.path.getsize(dest) / 1e6:.2f} MB')
    save(out, slug, name, timings, bism)


def build_local(slug, ffmpeg, cache):
    """The live California recording, continuous: the original whole-sūrah files (cached by tools/build_audio.py,
    fetched again if missing) with Qur'anic Universal Audio's āyah times (ms, in the original file)."""
    import build_audio as BA
    base, name = LOCAL[slug]
    q = BA.QUA[base]
    rows = BA.qua_rows(cache, base)
    out = os.path.join(AUDIO_DIR, slug)
    os.makedirs(out, exist_ok=True)
    orig = lambda n: BA.fetch(q['audio'].format(n=n), os.path.join(cache, 'qua', base, f'{n:03d}.mp3'), BA.check_mp3)
    cut = lambda pcm, a, b: pcm[int(a * RATE) * 2:int(b * RATE) * 2]
    fat = decode(ffmpeg, orig(1))
    basm = cut(fat, max(0, rows['1:1'][0] - 40) / 1000, rows['1:2'][0] / 1000)  # (up to āyah 2: his breath kept)
    blen = (len(basm) // 2) / RATE
    timings, bism = {}, {}
    for key, (sura, f, l, bs) in GARDEN.items():
        if ONLY and key not in ONLY:
            continue
        refs = [f'{sura}:{a}' for a in range(f, l + 1)]
        if any(r not in rows for r in refs):
            print(f'   {key}: no timings in this recording, skipped')
            continue
        pcm = fat if sura == 1 else decode(ffmpeg, orig(sura))
        flen = (len(pcm) // 2) / RATE
        a0 = max(0, rows[refs[0]][0] - 60) / 1000
        nxt = rows.get(f'{sura}:{l + 1}')
        b0 = min(flen, rows[refs[-1]][1] / 1000 + 0.7, nxt[0] / 1000 if nxt else flen)
        lead = basm if bs else b''
        sh = ((len(lead) // 2) / RATE) - a0
        dest = os.path.join(out, f'{key:03d}.mp3')
        encode(ffmpeg, lead + cut(pcm, a0, b0), dest)
        timings[str(key)] = [[round(rows[k][0] / 1000 + sh, 3), round(min(b0 * 1000, rows[k][1]) / 1000 + sh, 3), [[round(w[1] / 1000 + sh, 3), round(w[2] / 1000 + sh, 3)] for w in rows[k][2]]] for k in refs]
        bism[str(key)] = round(blen, 3) if bs else 0
        print(f'   {slug} {key:03d}.mp3  {sura}:{f}–{l}, {len(refs)} āyāt, {os.path.getsize(dest) / 1e6:.2f} MB')
    for n in JUZ:
        if ONLY and n not in ONLY:
            continue
        pcm = decode(ffmpeg, orig(n))
        flen = (len(pcm) // 2) / RATE
        refs = [k for k in (f'{n}:{a}' for a in range(1, 300)) if k in rows]
        a0 = max(0, rows[refs[0]][0] - 60) / 1000
        b0 = min(flen, rows[refs[-1]][1] / 1000 + 0.7)
        dest = os.path.join(out, f'{n:03d}.mp3')
        encode(ffmpeg, basm + cut(pcm, a0, b0), dest)
        sh = blen - a0
        ayat = [[round(rows[k][0] / 1000 + sh, 3), round(rows[k][1] / 1000 + sh, 3), [[round(w[1] / 1000 + sh, 3), round(w[2] / 1000 + sh, 3)] for w in rows[k][2]]] for k in refs]
        timings[str(n)] = ayat
        bism[str(n)] = round(blen, 3)
        print(f'   {slug} {n:03d}.mp3  Basmalah {blen:.1f} s + {len(ayat)} āyāt, {b0 - a0:.1f} s, {os.path.getsize(dest) / 1e6:.2f} MB')
    save(out, slug, name, timings, bism)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('slugs', nargs='*')
    p.add_argument('--ffmpeg', default=os.environ.get('FFMPEG', 'ffmpeg'))
    p.add_argument('--cache', default=os.environ.get('LHQ_AUDIO_CACHE', os.path.expanduser('~/.cache/little-hafiz-quest-audio')))
    p.add_argument('--only', help='just these keys, e.g. 201,202 (merged into timings.json)')
    a = p.parse_args()
    global ONLY
    ONLY = [int(x) for x in a.only.split(',')] if a.only else None
    slugs = a.slugs or list(RECITERS) + list(LOCAL)
    bad = [s for s in slugs if s not in RECITERS and s not in LOCAL]
    if bad:
        sys.exit('unknown: ' + ', '.join(bad) + ' (choose from ' + ', '.join(list(RECITERS) + list(LOCAL)) + ')')
    for s in slugs:
        print(s)
        build_local(s, a.ffmpeg, a.cache) if s in LOCAL else build(s, a.ffmpeg, a.cache)


if __name__ == '__main__':
    main()
