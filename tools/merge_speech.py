#!/usr/bin/env python3
"""Merge the voice spans measured by tests/cases/speech.js (tests/out/speech.txt) into each reciter's
audio/<slug>/timings.json as "speech": {"78": [[start, end], ...], ...} (seconds; one per āyah, in the same
order as "surahs"). Read uses them to play a sūrah straight through: only the voice and a breath round it,
not the quiet each āyah recording has at its ends plus the 0.45 s build_audio.py puts between them.

    tests/run.sh speech 600 && python3 tools/merge_speech.py
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
lines = [l for l in open(os.path.join(ROOT, 'tests/out/speech.txt'), encoding='utf-8') if l.startswith('SPEECH ')]
for l in lines:
    _, rid, js = l.split(' ', 2)
    sp = json.loads(js)
    path = os.path.join(ROOT, 'audio', rid, 'timings.json')
    t = json.load(open(path, encoding='utf-8'))
    assert set(sp) == set(t['surahs']) and all(len(sp[n]) == len(t['surahs'][n]) for n in sp), rid
    t['speech'] = sp
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(t, f, separators=(',', ':'), ensure_ascii=False)
    print(rid, len(sp), 'files')
