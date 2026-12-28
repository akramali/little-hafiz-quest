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
    audio/listen-alafasy-california/  the same from the live California recording's own files (its 001 Basmalah + the
                               sūrah, already continuous), with its timings moved along.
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
RATE = 44100
KBPS = 48
# our slug: (Quran.com chapter-recitation id, name); each the car twin of a reciter in audio/reciters.json
RECITERS = {
    'listen-alafasy': (7, 'Mishary Rashid Alafasy'),
    'listen-husary-muallim': (12, 'Mahmoud Khalil Al-Husary (Muallim)'),
    'listen-minshawi': (9, 'Mohamed Siddiq Al-Minshawi (Murattal)'),
    'listen-abdulbasit': (2, 'Abdul Basit Abdul Samad (Murattal)'),
}
LOCAL = {'listen-alafasy-california': ('alafasy-california', 'Mishary Rashid Alafasy (live, California)')}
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
    for n in JUZ:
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


def build_local(slug, ffmpeg):
    base, name = LOCAL[slug]
    src_dir = os.path.join(AUDIO_DIR, base)
    out = os.path.join(AUDIO_DIR, slug)
    os.makedirs(out, exist_ok=True)
    tj = json.load(open(os.path.join(src_dir, 'timings.json'), encoding='utf-8'))['surahs']
    basm = decode(ffmpeg, os.path.join(src_dir, '001.mp3'))
    blen = (len(basm) // 2) / RATE
    timings, bism = {}, {}
    for n in JUZ:
        pcm = decode(ffmpeg, os.path.join(src_dir, f'{n:03d}.mp3'))
        dest = os.path.join(out, f'{n:03d}.mp3')
        encode(ffmpeg, basm + pcm, dest)
        timings[str(n)] = shift(tj[str(n)], blen)
        bism[str(n)] = round(blen, 3)
        print(f'   {slug} {n:03d}.mp3  {len(tj[str(n)])} āyāt, {os.path.getsize(dest) / 1e6:.2f} MB')
    save(out, slug, name, timings, bism)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('slugs', nargs='*')
    p.add_argument('--ffmpeg', default=os.environ.get('FFMPEG', 'ffmpeg'))
    p.add_argument('--cache', default=os.environ.get('LHQ_AUDIO_CACHE', os.path.expanduser('~/.cache/little-hafiz-quest-audio')))
    a = p.parse_args()
    slugs = a.slugs or list(RECITERS) + list(LOCAL)
    bad = [s for s in slugs if s not in RECITERS and s not in LOCAL]
    if bad:
        sys.exit('unknown: ' + ', '.join(bad) + ' (choose from ' + ', '.join(list(RECITERS) + list(LOCAL)) + ')')
    for s in slugs:
        print(s)
        build_local(s, a.ffmpeg) if s in LOCAL else build(s, a.ffmpeg, a.cache)


if __name__ == '__main__':
    main()
