#!/usr/bin/env python3
"""Build Car mode's recitation: each sūrah of Juz ʿAmma as ONE continuous recording (Quran.com's chapter audio,
the reciter flowing from āyah to āyah), re-encoded small like the rest of the game's audio.

Usage (from the project folder):
    python3 tools/build_car_audio.py                 # every reciter below
    python3 tools/build_car_audio.py qdc-alafasy     # just these

Options:
    --ffmpeg PATH   the ffmpeg program (default: $FFMPEG, else `ffmpeg` on your PATH). No ffmpeg?
                    `python3 -m venv v && v/bin/pip install imageio-ffmpeg` ships one.
    --cache DIR     where the original downloads are kept between runs (default: $LHQ_AUDIO_CACHE, else
                    ~/.cache/little-hafiz-quest-audio); re-runs never download again.

What it makes, for each reciter <slug> (qdc-alafasy, …):
    audio/<slug>/NNN.mp3       one file per sūrah, 078 … 114: Quran.com's recording, mono 44.1 kHz CBR 48 kbps
                               (the originals are 64–128 kbps stereo, 3–4 times the size). No Basmalah in them:
                               Car mode plays the reciter's own Basmalah first, from their EveryAyah folder.
    audio/<slug>/timings.json  {"reciter", "name", "kbps", "continuous": true, "surahs": {"78": [[start, end,
                               [[wordStart, wordEnd], …]], …]}} from Quran.com's timestamps, in seconds: the same
                               shape as the EveryAyah timings, so the game's player reads both alike.
The game's other modes keep the EveryAyah recordings (tools/build_audio.py): only Car mode uses these.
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
    'qdc-alafasy': (7, 'Mishary Rashid Alafasy'),
    'qdc-husary-muallim': (12, 'Mahmoud Khalil Al-Husary (Muallim)'),
    'qdc-minshawi': (9, 'Mohamed Siddiq Al-Minshawi (Murattal)'),
    'qdc-abdulbasit': (2, 'Abdul Basit Abdul Samad (Murattal)'),
}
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


def build(slug, ffmpeg, cache):
    rid, name = RECITERS[slug]
    out = os.path.join(AUDIO_DIR, slug)
    os.makedirs(out, exist_ok=True)
    cdir = os.path.join(cache, 'qdc', slug)
    os.makedirs(cdir, exist_ok=True)
    timings = {}
    for n in JUZ:
        af = json.loads(get(API.format(rid=rid, n=n)))['audio_file']
        src = os.path.join(cdir, f'{n:03d}.orig.mp3')
        if not os.path.exists(src):
            data = get(af['audio_url'])
            with open(src + '.part', 'wb') as f:
                f.write(data)
            os.replace(src + '.part', src)
        pcm = decode(ffmpeg, src)
        length = (len(pcm) // 2) / RATE
        dest = os.path.join(out, f'{n:03d}.mp3')
        encode(ffmpeg, pcm, dest)
        ayat = []
        for t in af['timestamps']:
            a, b = t['timestamp_from'] / 1000, min(length, t['timestamp_to'] / 1000)
            words = [[round(s[1] / 1000, 3), round(min(length, s[2] / 1000), 3)] for s in (t.get('segments') or []) if len(s) >= 3]
            ayat.append([round(a, 3), round(b, 3), words])
        timings[str(n)] = ayat
        print(f'   {slug} {n:03d}.mp3  {len(ayat)} āyāt, {length:.1f} s, {os.path.getsize(dest) / 1e6:.2f} MB')
    with open(os.path.join(out, 'timings.json'), 'w', encoding='utf-8') as f:
        json.dump({'reciter': slug, 'name': name, 'kbps': KBPS, 'continuous': True, 'surahs': timings}, f, separators=(',', ':'), ensure_ascii=False)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('slugs', nargs='*')
    p.add_argument('--ffmpeg', default=os.environ.get('FFMPEG', 'ffmpeg'))
    p.add_argument('--cache', default=os.environ.get('LHQ_AUDIO_CACHE', os.path.expanduser('~/.cache/little-hafiz-quest-audio')))
    a = p.parse_args()
    slugs = a.slugs or list(RECITERS)
    bad = [s for s in slugs if s not in RECITERS]
    if bad:
        sys.exit('unknown: ' + ', '.join(bad) + ' (choose from ' + ', '.join(RECITERS) + ')')
    for s in slugs:
        print(s)
        build(s, a.ffmpeg, a.cache)


if __name__ == '__main__':
    main()
