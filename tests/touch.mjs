import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
// (v2.17.14) real touch drags (through the browser's own pan and zoom handling, which a PointerEvent sent by a test
// skips) on a floating easel shape: run with the test server up (. tests/lib.sh; start_server), node tests/touch.mjs.
// Needs a Linux Chrome ($CHROME_LINUX, or Playwright's).
const CH = process.env.CHROME_LINUX || process.env.HOME + '/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const prof = mkdtempSync((process.env.TMPDIR || '/tmp') + '/lhq-touch-');
const ch = spawn(CH, ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9333', '--window-size=390,844', '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs;
for (let i = 0; i < 50; i++) { try { tabs = await (await fetch('http://127.0.0.1:9333/json')).json(); if (tabs.length) break; } catch (e) {} await sleep(200); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = {};
ws.onmessage = (m) => { const j = JSON.parse(m.data); if (j.id && pend[j.id]) { pend[j.id](j); delete pend[j.id]; } };
const cmd = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await cmd('Runtime.evaluate', { expression: expr, returnByValue: true })).result.result.value;
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await cmd('Page.navigate', { url: 'http://localhost:8765/tests/harness.html?t=tch' });
for (let i = 0; i < 60 && (await ev('document.title')) !== 'ready'; i++) await sleep(250);
const Q = (h) => `(() => { const d = document.getElementById('f').contentDocument, e = d.querySelector('.ez-live [data-h=${h}]'), b = d.querySelector('.ez-live [data-h=move]'); if (!e || !b) return null; const r = e.getBoundingClientRect(), q = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, bw: q.width, bx: q.left + q.width / 2, by: q.top + q.height / 2 }; })()`;
const drag = async (x, y, dx, dy) => {
  await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let k = 1; k <= 12; k++) { await cmd('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * k) / 12, y: y + (dy * k) / 12 }] }); await sleep(16); }
  await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(150);
};
const a = await ev(Q('c1'));
await drag(a.x, a.y, 60, 0);
const b = await ev(Q('c1'));
console.log('corner pulled 60px right: width', Math.round(a.bw), '→', Math.round(b.bw));
await drag(b.bx, b.by, 0, 80);
const c = await ev(Q('c1'));
console.log('body dragged 80px down: middle y', Math.round(b.by), '→', Math.round(c.by));
ws.close(); ch.kill();
const okC = b.bw - a.bw > 90, okB = c.by - b.by > 60;
console.log(okC && okB ? 'RESULT PASS' : 'RESULT FAIL');
process.exit(okC && okB ? 0 : 1);
