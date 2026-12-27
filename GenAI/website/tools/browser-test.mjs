// Runs the real pages in headless Chrome over file://, with no dependencies.
//   node tools/browser-test.mjs                          every page that exists
//   node tools/browser-test.mjs chapters/05-corner-detection.html --shots C:/tmp/shots
//   --shots DIR   viewport-sized slices of every page (en-light, zh-dark; desktop and mobile)
//   --all-shots   slices for all four language/theme combinations
//   --tabs N      parallel tabs (default 6)
//   --base URL    test the published copy, e.g. --base https://name.github.io/repo/site/
// Checks, for en/zh × light/dark × 1440/390: console errors, horizontal overflow, wrong-language text,
// KaTeX errors, demos mounted, every control exercised, every handle dragged over a 9 × 9 grid, NaN in readouts, text smaller than 10 px in figures.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf(k); return i < 0 ? null : argv.splice(i, 2)[1]; }, flag = (k) => { const i = argv.indexOf(k); return i >= 0 && !!argv.splice(i, 1); };
const BASE = opt('--base')?.replace(/\/*$/, '/'), SHOTS = opt('--shots'), TABS = Math.min(6, +(opt('--tabs') || 6)), ALL = flag('--all-shots');
await import(pathToFileURL(path.join(ROOT, 'assets/js/site.js')));
const files = argv.length ? argv.map((a) => fs.existsSync(path.resolve(a)) ? path.resolve(a) : path.join(ROOT, a)) : globalThis.CVSite.pages.map((p) => path.join(ROOT, p.path)).filter((f) => fs.existsSync(f));
const missing = files.filter((f) => !fs.existsSync(f)); if (missing.length) { console.error('No such page: ' + missing.join(', ')); process.exit(2); }
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error('Chrome not found: set CHROME=/path/to/chrome'); process.exit(2); }
const VIEWS = [{ name: 'desktop', width: 1440, height: 900, mobile: false, scale: 1 }, { name: 'mobile', width: 390, height: 844, mobile: true, scale: 2 }];
const COMBOS = [['en', 'light'], ['zh', 'dark'], ['en', 'dark'], ['zh', 'light']];

/* ── Chrome: own profile, port chosen by the system, only our own process is ever stopped ── */
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'coursesite-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let closed = false;
async function shutdown() {
  if (closed) return; closed = true;
  try { await send('Browser.close'); } catch { /* already gone */ }
  await Promise.race([new Promise((r) => chrome.exitCode != null ? r() : chrome.once('exit', r)), sleep(4000)]); if (chrome.exitCode == null) chrome.kill();
  for (let i = 0; i < 20; i++) { try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(250); } }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => shutdown().then(() => process.exit(130)));
const wsUrl = await new Promise((res, rej) => { let b = ''; const to = setTimeout(() => rej(new Error('Chrome did not start: ' + b)), 30000); chrome.stderr.on('data', (d) => { b += d; const m = /ws:\/\/\S+/.exec(b); if (m) { clearTimeout(to); res(m[0]); } }); chrome.on('exit', () => rej(new Error('Chrome exited: ' + b))); });
const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('cannot connect')); });
let seq = 0; const wait = new Map(), sessions = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); if (w) { clearTimeout(w.to); m.error ? w.j(new Error(`${w.method}: ${m.error.message}`)) : w.r(m.result); } } else sessions.get(m.sessionId)?.(m); };
function send(method, params = {}, sessionId) { return new Promise((r, j) => { const id = ++seq; const to = setTimeout(() => { wait.delete(id); j(new Error(method + ' timed out after 90 s')); }, 90000); wait.set(id, { r, j, method, to }); ws.send(JSON.stringify({ id, method, params, sessionId })); }); }

/* ── code that runs inside the page ── */
const HOOK = `(() => { const P = CanvasRenderingContext2D.prototype, f = P.fillText; window.__small = new Map();
  P.fillText = function (s) { const m = /([\\d.]+)px/.exec(this.font), t = this.getTransform(), k = this.canvas.clientWidth ? this.canvas.clientWidth / this.canvas.width : 0, px = m ? +m[1] * Math.hypot(t.a, t.b) * k : 99; if (k && px < 10 && String(s).trim()) window.__small.set(this.canvas, px.toFixed(1) + ' px “' + s + '”'); if (/NaN|undefined|\\[object/.test(String(s))) (window.__nan = window.__nan || new Set()).add(String(s)); return f.apply(this, arguments); }; })()`;
const INPAGE = `window.__t = (() => {
  const vis = (n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden'; };
  const name = (n) => { let s = n.tagName.toLowerCase(); if (n.id) return s + '#' + n.id; if (typeof n.className === 'string' && n.className) s += '.' + n.className.trim().split(/\\s+/).slice(0, 2).join('.'); const p = n.closest('[id]'); return (p ? '#' + p.id + ' ' : '') + s; };
  const flush = () => { if (window.CV && CV.demo) CV.demo.instances.forEach((d) => { if (d._raf) { cancelAnimationFrame(d._raf); d._raf = 0; } d.flush(); }); };
  return { flush,
    set(l, t) { CVSite.setLang(l, true); CVSite.setTheme(t, true); flush(); },
    look() { const out = [], W = document.documentElement.clientWidth, zh = CVSite.lang() === 'zh';
      if (document.documentElement.scrollWidth > W) { const bad = [...document.querySelectorAll('body *')].filter((n) => { const r = n.getBoundingClientRect(); if (!(r.width && r.right > W + 1) || n.closest('.drawer:not(.open), .sr, .skip')) return false; for (let p = n.parentElement; p; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX) && p !== document.body && p !== document.documentElement) return false; return true; }); const deep = bad.filter((n) => !bad.some((m) => m !== n && n.contains(m))).slice(0, 4); out.push('page is ' + document.documentElement.scrollWidth + ' px wide in ' + W + ': ' + deep.map((n) => name(n) + ' “' + n.textContent.trim().slice(0, 30) + '”').join(' | ')); }
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), seen = [];
      while (w.nextNode()) { const n = w.currentNode, p = n.parentElement, s = n.data.trim(); if (!s || !p || p.closest('script,style,noscript,template,[data-bi],code,pre,.katex,option,#lang-btn,.drawer:not(.open)') || !p.getClientRects().length) continue;
        if (!zh && /[\\u3400-\\u9fff]/.test(s)) seen.push(s); if (zh && !/[\\u3400-\\u9fff]/.test(s) && p.closest('.en')) seen.push(s); else if (zh && (s.match(/[A-Za-z]{2,}/g) || []).length > 7 && !/[\\u3400-\\u9fff]/.test(p.closest('.zh,p,li,td')?.textContent || '')) seen.push(s); }
      if (seen.length) out.push(seen.length + ' text(s) in the wrong language: ' + seen.slice(0, 3).map((s) => '“' + s.slice(0, 40) + '”').join(', '));
      if ((zh ? /^[\\x00-\\x7f]*$/ : /[\\u3400-\\u9fff]/).test(document.title)) out.push('document title not in ' + CVSite.lang() + ': ' + document.title);
      document.querySelectorAll('.katex-error').forEach((n) => out.push('KaTeX error: ' + n.title.slice(0, 100)));
      const raw = [...document.querySelectorAll('main p, main li, main td, main figcaption')].find((n) => vis(n) && /\\$[^$]+\\$/.test(n.innerText)); if (raw) out.push('unrendered TeX in ' + name(raw));
      const small = new Set(); document.querySelectorAll('main svg text').forEach((n) => { if (!n.getClientRects().length || n.closest('.katex')) return; const m = n.getScreenCTM(), px = parseFloat(getComputedStyle(n).fontSize) * Math.hypot(m.a, m.b); if (px < 10) small.add(name(n.closest('svg').parentElement) + ' ' + px.toFixed(1) + ' px “' + n.textContent.trim().slice(0, 20) + '”'); }); if (small.size) out.push('SVG text under 10 px: ' + [...small].slice(0, 3).join(' | '));
      if (window.__small.size) { out.push('canvas text under 10 px: ' + [...window.__small.values()].slice(0, 3).join(' | ')); window.__small.clear(); } if (window.__nan) { out.push('bad canvas text: ' + [...window.__nan].slice(0, 3).join(' | ')); window.__nan = null; }
      document.querySelectorAll('main svg').forEach((s) => { if (s.closest('.katex')) return; const b = s.getBoundingClientRect(); if (!b.width) return; s.querySelectorAll('text').forEach((t) => { if (!t.getClientRects().length) return; const r = t.getBoundingClientRect(); if (r.width && (r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top - 3 || r.bottom > b.bottom + 3)) out.push('SVG label cut off: “' + t.textContent.trim() + '” in ' + name(s.parentElement)); }); });
      document.querySelectorAll('main svg').forEach((s) => { if (s.closest('.katex')) return; const T = [...s.querySelectorAll('text')].filter((t) => t.getClientRects().length && !t.closest('[data-overlap]')).map((t) => [t, t.getBoundingClientRect()]); for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i][1], b = T[j][1], ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ox > 3 && oy > Math.min(a.height, b.height) * .45) out.push('SVG labels overlap: “' + T[i][0].textContent.trim() + '” and “' + T[j][0].textContent.trim() + '”'); } });
      return out; },
    readouts(d, where, out) { if (d.error) out.push('demo ' + d.id + ' failed after ' + where + ': ' + d.error.message); d.el.querySelectorAll('.demo-readouts dd, output').forEach((n) => { const s = n.textContent; if (/NaN|undefined|null|\\[object/.test(s) || (n.tagName === 'DD' && !s.trim())) out.push('demo ' + d.id + ' shows “' + s + '” after ' + where); }); },
    sweep() { const out = []; let steps = 0, worst = [0, '']; const G = [0, .13, .27, .4, .5, .61, .74, .87, 1];
      CV.demo.instances.forEach((d) => { const hs = [...d.el.querySelectorAll('.demo-handle')]; if (!hs.length) return; const rs = [...d.el.querySelectorAll('input[type=range]')];
        const pass = (tag) => hs.forEach((h, i) => { const p0 = [parseFloat(h.style.left) / 100, parseFloat(h.style.top) / 100]; G.forEach((y) => G.forEach((x) => { h._to(x, y); if (d._raf) { cancelAnimationFrame(d._raf); d._raf = 0; } const a = performance.now(); d.flush(); const ms = performance.now() - a; steps++; if (ms > worst[0]) worst = [ms, d.id + ' drag']; this.readouts(d, 'dragging handle ' + (i + 1) + ' to ' + x + ', ' + y + tag, out); })); h._to(p0[0], p0[1]); });
        pass(''); rs.forEach((n) => { n.value = n.min; n.dispatchEvent(new Event('input', { bubbles: true })); }); if (rs.length) pass(' with sliders at minimum');
        d.el.querySelector('[data-reset]').click(); d.flush(); });
      return { out: [...new Set(out)].slice(0, 12), steps, worst }; },
    exercise() { const out = []; let steps = 0; const T = performance.now(); let worst = [0, ''];
      CV.demo.instances.forEach((d) => { const go = (w) => { steps++; const a = performance.now(); if (d._raf) { cancelAnimationFrame(d._raf); d._raf = 0; } d.flush(); const ms = performance.now() - a; if (ms > worst[0]) worst = [ms, d.id + ' ' + w]; this.readouts(d, w, out); };
        const fire = (n, e) => n.dispatchEvent(new Event(e, { bubbles: true })), q = (s) => [...d.el.querySelectorAll(s)]; go('mounting');
        q('input[type=range]').forEach((n) => { const v0 = n.value, a = +n.min, b = +n.max; [a, b, (a + b) / 2].forEach((v) => { n.value = v; fire(n, 'input'); go(n.id + ' = ' + n.value); }); n.value = v0; fire(n, 'input'); });
        q('input[type=checkbox]').forEach((n) => { for (let i = 0; i < 2; i++) { n.click(); go(n.id + ' = ' + n.checked); } });
        q('.demo-handle').forEach((n) => { const e = (k, s) => n.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey: s, bubbles: true })); [['ArrowLeft', 25], ['ArrowUp', 25], ['ArrowRight', 50], ['ArrowDown', 50]].forEach(([k, c]) => { for (let i = 0; i < c; i++) e(k, true); go('handle ' + k); }); });
        q('canvas.orbit').forEach((n) => { ['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowUp'].forEach((k) => n.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))); go('orbit'); });
        q('select').forEach((n) => { const v0 = n.value; [...n.options].map((o) => o.value).forEach((v) => { n.value = v; fire(n, 'change'); go(n.id + ' = ' + v); }); n.value = v0; fire(n, 'change'); });
        q('.demo-controls button').forEach((n, i) => { for (let k = 0; k < 2; k++) { n.click(); go('button ' + n.textContent); } }); d.stop();
        q('[data-reset]')[0].click(); go('reset'); });
      return { out: [...new Set(out)], steps, ms: performance.now() - T, worst }; },
    quizzes() { const out = []; document.querySelectorAll('.quiz').forEach((q, i) => { const li = [...q.querySelectorAll('.quiz-options > li')]; q.querySelector('.quiz-foot button').click(); li.forEach((l) => { const n = l.querySelector('input'); if (n.checked !== l.hasAttribute('data-correct')) n.click(); }); q.querySelector('.quiz-foot button').click(); if (!q.querySelector('[role=status] .v-right')) out.push('quiz ' + (i + 1) + ': marked answer not accepted'); li.forEach((l) => { l.querySelector('input').checked = false; }); q.dispatchEvent(new Event('change')); }); return out; }
  }; })()`;

/* ── one page at one width ── */
async function visit(file, view) {
  const rel = path.relative(ROOT, file).replaceAll('\\', '/'), found = [], add = (m, where) => found.push(`${where}: ${m}`); let combo = 'load';
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }), S = (m, p) => send(m, p, sessionId);
  let loaded; const load = new Promise((r) => { loaded = r; });
  sessions.set(sessionId, (m) => { if (m.method === 'Page.loadEventFired') loaded(); if (m.method === 'Runtime.exceptionThrown') { const e = m.params.exceptionDetails; add('exception ' + (e.exception?.description || e.text).split('\n').slice(0, 2).join(' '), combo); } if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(m.params.type)) add('console ' + m.params.type + ' ' + m.params.args.map((a) => a.description || a.value).join(' ').slice(0, 300), combo); if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') add('log ' + m.params.entry.text + ' ' + (m.params.entry.url || ''), combo); if (m.method === 'Network.requestWillBeSent' && /^https?:|^wss?:/.test(m.params.request.url) && !(BASE && m.params.request.url.startsWith(BASE))) add('network request ' + m.params.request.url, combo); });
  const ev = async (x) => { const r = await S('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const stat = { steps: 0, ms: 0, worst: [0, ''] };
  try {
    await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable'].map((m) => S(m)));
    await S('Emulation.setDeviceMetricsOverride', { width: view.width, height: view.height, deviceScaleFactor: view.scale, mobile: view.mobile }); await S('Emulation.setFocusEmulationEnabled', { enabled: true }); await S('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
    const first = COMBOS[view.mobile ? 1 : 0]; await S('Page.navigate', { url: `${BASE ? BASE + rel : pathToFileURL(file)}?lang=${first[0]}&theme=${first[1]}` }); await load; await ev('document.fonts.ready.then(() => true)');
    const st = await ev(`({ ready: document.documentElement.hasAttribute('data-ready'), l: CVSite.lang(), t: CVSite.theme(), bg: getComputedStyle(document.body).backgroundColor })`); if (!st.ready) add('site.js did not finish', 'load'); if (st.l !== first[0] || st.t !== first[1]) add(`?lang/?theme ignored (${st.l}, ${st.t})`, 'load');
    await ev(INPAGE + '; true');
    // lazy mounting must work by scrolling alone
    const lazy = await ev(`(async () => { const bad = []; for (const n of document.querySelectorAll('[data-demo]')) { n.scrollIntoView({ block: 'center', behavior: 'instant' }); for (let i = 0; i < 60 && !n.classList.contains('ready') && !n.dataset.error; i++) await new Promise((r) => setTimeout(r, 50)); if (!n.classList.contains('ready')) bad.push(n.dataset.demo); } scrollTo(0, 0); return bad; })()`); lazy.forEach((d) => add(`demo ${d} did not mount when scrolled into view`, 'load'));
    for (const c of view.mobile ? [COMBOS[1], COMBOS[0], COMBOS[3], COMBOS[2]] : COMBOS) {
      combo = c.join('-'); await ev(`__t.set('${c[0]}','${c[1]}'); true`); (await ev('__t.look()')).forEach((m) => add(m, combo));
      if (SHOTS && (ALL || combo === 'en-light' || combo === 'zh-dark')) await shots(S, ev, rel, view, combo);
      if (await ev('!!(window.CV && CV.demo)')) { const r = await ev('__t.exercise()'); r.out.forEach((m) => add(m, combo)); stat.steps += r.steps; stat.ms += r.ms; if (r.worst[0] > stat.worst[0]) stat.worst = r.worst; }
      if (c === COMBOS[view.mobile ? 1 : 0] && await ev('!!(window.CV && CV.demo)')) { const r = await ev('__t.sweep()'); r.out.forEach((m) => add(m, combo)); stat.steps += r.steps; if (r.worst[0] > stat.worst[0]) stat.worst = r.worst; }
      (await ev('__t.quizzes()')).forEach((m) => add(m, combo)); (await ev('__t.look()')).forEach((m) => add(m, combo + ' after use'));
    }
    combo = 'narrow 360'; if (view.mobile) { await S('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true }); await ev('new Promise((r) => setTimeout(() => { __t.flush(); r(true); }, 120))'); (await ev('__t.look()')).forEach((m) => add(m, combo)); }
  } catch (e) { add('test aborted: ' + e.message, combo); }
  sessions.delete(sessionId); try { await send('Target.closeTarget', { targetId }); } catch { /* closing anyway */ }
  // the same finding in several combinations is one line
  const by = new Map(); found.forEach((f) => { const i = f.indexOf(': '), k = f.slice(i + 2); by.set(k, [...new Set([...(by.get(k) || []), f.slice(0, i)])]); });
  return { rel, view: view.name, found: [...by].map(([m, w]) => `[${w.length > 4 ? w.length + ' combinations' : w.join(', ')}] ${m}`), stat };
}
async function shots(S, ev, rel, view, combo) {
  fs.mkdirSync(SHOTS, { recursive: true }); const H = await ev('document.documentElement.scrollHeight'), step = view.mobile ? 1600 : 1300, base = rel.replace(/^.*\//, '').replace('.html', '');
  await ev(`document.head.insertAdjacentHTML('beforeend', '<style id="__s">.topbar,.toc{position:static!important}</style>'); true`);
  for (let y = 0, i = 1; y < H; y += step, i++) { const r = await S('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width: view.width, height: Math.min(step, H - y), scale: 1 } }); fs.writeFileSync(path.join(SHOTS, `${base}_${view.name}_${combo}_${String(i).padStart(2, '0')}.png`), Buffer.from(r.data, 'base64')); }
  await ev(`document.getElementById('__s').remove(); true`);
}

const t0 = Date.now(), jobs = files.flatMap((f) => VIEWS.map((v) => [f, v])), results = []; let next = 0;
try { await Promise.all(Array.from({ length: Math.min(TABS, jobs.length) }, async () => { while (next < jobs.length) { const j = jobs[next++]; results.push(await visit(...j)); } })); } finally { await shutdown(); }
let bad = 0; results.sort((a, b) => a.rel.localeCompare(b.rel) || a.view.localeCompare(b.view));
for (const r of results) { bad += r.found.length; console.log(`${r.found.length ? 'FAIL' : 'ok  '} ${r.rel} ${r.view}: ${r.stat.steps} demo steps, slowest ${r.stat.worst[0].toFixed(0)} ms (${r.stat.worst[1]})`); r.found.forEach((f) => console.log('       ' + f)); }
console.log(`\n${files.length} page(s) × en/zh × light/dark × 1440/390 (+360): ${bad} problem(s), ${((Date.now() - t0) / 1000).toFixed(1)} s`); process.exit(bad ? 1 : 0);
