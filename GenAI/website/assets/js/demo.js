/* Interactive figures. A demo is a plain object registered by id and mounted on
   <div data-demo="id">. The runtime owns layout, controls, language, theme, resizing,
   high-density canvases, drag handles, keyboard access and error containment;
   the demo only computes and draws. Reference: AUTHORING.md. */
(function (G) {
  'use strict';
  var CV = G.CV, defs = {}, live = [], serial = 0;
  var demo = CV.demo = { defs: defs, instances: live };
  demo.register = function (id, def) { if (defs[id]) throw new Error('Demo id registered twice: ' + id); defs[id] = def; };
  if (typeof document === 'undefined') return;

  function h(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function bi(o) { return o == null ? '' : typeof o === 'object' ? '<span class="en">' + esc(o.en) + '</span><span class="zh">' + esc(o.zh) + '</span>' : esc(o); }
  function rich(o) { return '<span class="en">' + o.en + '</span><span class="zh">' + o.zh + '</span>'; }
  function decimals(s) { var m = String(s).split('.')[1]; return m ? m.length : 0; }

  function Demo(el, def, id) {
    this.el = el; this.def = def; this.id = id; this.uid = id + '-' + (++serial);
    this.v = {}; this.pts = {}; this.view = {}; this.panels = {}; this.state = {}; this._c = {}; this._own = {}; this._outs = {}; this._sync = [];
  }
  var P = Demo.prototype;

  /* ── what a demo's draw(d) uses ── */
  P.t = CV.t;
  P.redraw = function () { var s = this; if (!s._raf) s._raf = requestAnimationFrame(function () { s._raf = 0; s.flush(); }); };
  P.out = function (id, val) {
    var o = this._outs[id]; if (!o) throw new Error('Unknown readout "' + id + '"');
    var s = typeof val === 'number' ? CV.fmt(val, o.def.digits) : CV.t(val);
    if (o.node.textContent !== s) o.node.textContent = s;
  };
  /* memo(key, [dependencies], compute): recompute only when a dependency changes */
  P.memo = function (key, deps, f) { var c = this._c[key]; if (c && c.deps.length === deps.length && c.deps.every(function (v, i) { return v === deps[i]; })) return c.val; var val = f(); this._c[key] = { deps: deps.slice(), val: val }; return val; };
  /* current picture of an 'image' control */
  P.image = function (id) {
    var s = this, c = this.def.controls.filter(function (k) { return k.id === id; })[0], key = s.v[id];
    if (key === 'own') return s._own[id];
    return s.memo('image:' + id + ':' + key, [], function () { return c.options.filter(function (o) { return o.value === key; })[0].make(); });
  };
  P.set = function (id, val) { if (id in this.pts) { this.pts[id].x = val.x; this.pts[id].y = val.y; } else this.v[id] = val; this._sync.forEach(function (f) { f(); }); this.redraw(); };
  P.every = function (ms, f) { this.stop(); var s = this; s._timer = setInterval(function () { if (f(s) === false) s.stop(); s.redraw(); }, ms); };
  P.stop = function () { clearInterval(this._timer); this._timer = 0; };
  P.running = function () { return !!this._timer; };

  /* ── lifecycle ── */
  P.reset = function () {
    var s = this, d = s.def; s.stop(); s._c = {}; s.state = {};
    (d.controls || []).forEach(function (c) { if (c.type !== 'button') s.v[c.id] = c.value; });
    (d.points || []).forEach(function (p) { s.pts[p.id] = { x: p.x, y: p.y }; });
    d.panels.forEach(function (p) { if (p.orbit) s.view[p.id] = { yaw: p.orbit.yaw, pitch: p.orbit.pitch }; });
    if (d.init) d.init(s);
    s._sync.forEach(function (f) { f(); });
  };
  P.flush = function () {
    var s = this; if (s.error && s.fatal) return;
    try {
      s.colors = CV.colors(); s.dark = document.documentElement.getAttribute('data-theme') === 'dark';
      s.def.panels.forEach(function (p) { s.size(p); });
      s.def.draw(s);
      s.def.panels.forEach(function (p) { if (typeof p.caption === 'function') { var r = rich(p.caption(s)), q = s.panels[p.id].cap; if (q._h !== r) { q.innerHTML = r; q._h = r; } } });
      if (s.error) { s.error = null; s.box.remove(); s.el.removeAttribute('data-error'); }
    } catch (e) { s.fail(e); }
  };
  P.fail = function (e) {
    console.error('Demo "' + this.id + '" failed:', e); this.error = e; this.stop(); this.el.setAttribute('data-error', String(e && e.message || e));
    if (!this.box) this.box = h('p', 'demo-error', bi({ en: 'This demo could not run. The text around it does not depend on it. Reset may help.', zh: '這個互動演示無法執行，不影響閱讀其他內容。可以試著重設。' }));
    this.el.appendChild(this.box);
  };
  P.size = function (def) {
    if (typeof def.ratio === 'function') throw new Error('panel ' + def.id + ': ratio must be a number; use height: function (w) { … }');
    var p = this.panels[def.id], w = Math.max(80, Math.round(p.stage.clientWidth)), hh = Math.round(def.height ? def.height(w) : w * (def.ratio || .75)), r = Math.min(3, Math.max(1, G.devicePixelRatio || 1));
    if (def.maxH) hh = Math.min(hh, def.maxH);
    if (p.w !== w || p.h !== hh || p.r !== r) { p.w = w; p.h = hh; p.r = r; p.canvas.width = Math.round(w * r); p.canvas.height = Math.round(hh * r); p.canvas.style.height = hh + 'px'; }
    p.ctx.setTransform(r, 0, 0, r, 0, 0); p.ctx.clearRect(0, 0, w, hh);
  };

  /* ── building the interface ── */
  P.build = function () {
    var s = this, d = s.def, el = s.el;
    el.innerHTML = ''; el.setAttribute('role', 'group'); el.setAttribute('aria-labelledby', s.uid + '-t');
    var head = h('div', 'demo-head', '<h3 id="' + s.uid + '-t"><span class="kind">' + bi({ en: 'Try it', zh: '動手試' }) + '</span>' + bi(d.title) + '</h3>');
    var rs = h('button', 'btn', bi({ en: 'Reset', zh: '重設' })); rs.type = 'button'; rs.setAttribute('data-reset', ''); rs.onclick = function () { s.reset(); s.redraw(); }; head.appendChild(rs); el.appendChild(head);
    el.appendChild(h('p', 'demo-try', rich(d.try)));
    var grid = h('div', 'demo-panels'); el.appendChild(grid);
    d.panels.forEach(function (p) {
      var fig = h('figure', 'demo-panel'), st = h('div', 'demo-stage'), c = h('canvas'); fig.style.setProperty('--span', p.span || (d.panels.length === 1 ? 12 : 6)); if (p.spanM) fig.style.setProperty('--span-m', p.spanM);
      c.setAttribute('role', 'img'); st.appendChild(c); fig.appendChild(st);
      var cap = h('figcaption', '', p.caption && typeof p.caption === 'object' ? rich(p.caption) : ''); if (p.caption) fig.appendChild(cap);
      s.panels[p.id] = { ctx: c.getContext('2d'), canvas: c, stage: st, cap: cap, w: 0, h: 0 };
      if (p.orbit) s.orbit(p, c);
      grid.appendChild(fig);
    });
    (d.points || []).forEach(function (p) { s.handle(p); });
    if (d.controls && d.controls.length) { var box = h('div', 'demo-controls'), btns = null; d.controls.forEach(function (c) { if (c.type === 'button') { if (!btns) { btns = h('div', 'ctl buttons'); } btns.appendChild(s.button(c)); } else box.appendChild(s.control(c)); }); if (btns) box.appendChild(btns); el.appendChild(box); }
    if (d.readouts && d.readouts.length) { var dl = h('dl', 'demo-readouts'); d.readouts.forEach(function (r) { var q = h('div', '', '<dt>' + bi(r.label) + '</dt>'), dd = h('dd'); q.appendChild(dd); dl.appendChild(q); s._outs[r.id] = { node: dd, def: r }; }); el.appendChild(dl); }
    el.appendChild(h('p', 'demo-obs', '<b>' + bi({ en: 'What to notice. ', zh: '觀察重點：' }) + '</b>' + rich(d.observe)));
    s._sync.push(function () { d.panels.forEach(function (p) { s.panels[p.id].canvas.setAttribute('aria-label', CV.t(p.label || d.title)); }); });
    if (CV.demo.math) CV.demo.math(el);
  };
  P.control = function (c) {
    var s = this, id = s.uid + '-' + c.id, box = h('div', 'ctl' + (c.type === 'checkbox' ? ' check' : '')), inp;
    if (c.type === 'range') {
      var dec = decimals(c.step == null ? 1 : c.step), show = function (v) { return c.format ? CV.t(c.format(v)) : CV.fix(v, dec) + (c.unit ? CV.t(c.unit) : ''); };
      box.innerHTML = '<label for="' + id + '"><span>' + bi(c.label) + '</span></label>'; var out = h('output'); out.setAttribute('for', id); box.firstChild.appendChild(out);
      inp = h('input'); inp.type = 'range'; inp.min = c.min; inp.max = c.max; inp.step = c.step == null ? 1 : c.step; inp.id = id; box.appendChild(inp);
      s._sync.push(function () { inp.value = s.v[c.id]; out.textContent = show(s.v[c.id]); inp.setAttribute('aria-valuetext', out.textContent); });
      inp.addEventListener('input', function () { s.v[c.id] = +inp.value; out.textContent = show(s.v[c.id]); inp.setAttribute('aria-valuetext', out.textContent); s.changed(c); });
    } else if (c.type === 'select' || c.type === 'image') {
      box.innerHTML = '<label for="' + id + '">' + bi(c.label) + '</label>'; inp = h('select'); inp.id = id; var row = c.type === 'image' ? h('div', 'pick') : box; row.appendChild(inp); if (row !== box) box.appendChild(row);
      var numeric = typeof c.value === 'number';
      s._sync.push(function () {
        var o = c.options.slice(); if (s._own[c.id]) o.push({ value: 'own', label: { en: 'My image', zh: '我的影像' } });
        inp.innerHTML = ''; o.forEach(function (q) { var n = h('option'); n.value = q.value; n.textContent = CV.t(q.label); inp.appendChild(n); }); inp.value = s.v[c.id];
      });
      inp.addEventListener('change', function () { s.v[c.id] = numeric ? +inp.value : inp.value; s.changed(c); });
      if (c.type === 'image' && c.upload !== false) {
        var lab = h('label', 'btn', bi({ en: 'Open…', zh: '開啟…' })), file = h('input', 'sr'); file.type = 'file'; file.accept = 'image/*'; file.id = id + '-f'; lab.htmlFor = file.id; row.appendChild(file); row.appendChild(lab);
        s._sync.push(function () { var m = CV.t({ en: 'Open your own image. It stays on this device.', zh: '開啟自己的影像，不會上傳。' }); file.setAttribute('aria-label', m); lab.title = m; });
        file.addEventListener('change', function () { if (file.files[0]) CV.loadFile(file.files[0], c.max || 200, function (im) { if (!im) return; s._own[c.id] = c.color ? im : CV.gray(im); s._c = {}; s.v[c.id] = 'own'; s._sync.forEach(function (f) { f(); }); s.changed(c); }); });
      }
    } else if (c.type === 'checkbox') {
      box.innerHTML = '<label for="' + id + '"></label>'; inp = h('input'); inp.type = 'checkbox'; inp.id = id; box.firstChild.appendChild(inp); box.firstChild.appendChild(h('span', '', bi(c.label)));
      s._sync.push(function () { inp.checked = !!s.v[c.id]; }); inp.addEventListener('change', function () { s.v[c.id] = inp.checked; s.changed(c); });
    } else throw new Error('Unknown control type ' + c.type);
    return box;
  };
  P.changed = function (c) { try { if (c.onChange) c.onChange(this); } catch (e) { this.fail(e); } this.redraw(); };
  P.button = function (c) { var s = this, b = h('button', 'btn' + (c.primary ? ' primary' : ''), bi(c.label)); b.type = 'button'; b.onclick = function () { try { c.onClick(s); } catch (e) { s.fail(e); } s._sync.forEach(function (f) { f(); }); s.redraw(); }; return b; };

  /* drag handle: a real button, so it takes focus and arrow keys; x, y are fractions of the panel */
  P.handle = function (p) {
    var s = this, st = s.panels[p.panel || s.def.panels[0].id].stage, b = h('button', 'demo-handle'), lim = p.bounds || [0, 0, 1, 1]; b.type = 'button';
    if (p.color) b.style.setProperty('--hc', 'var(--' + p.color + ')');
    var move = function (x, y) { x = CV.clamp(x, lim[0], lim[2]); y = CV.clamp(y, lim[1], lim[3]); if (p.snap) { var q = p.snap(x, y, s); x = q[0]; y = q[1]; } s.pts[p.id].x = x; s.pts[p.id].y = y; place(); if (p.onMove) p.onMove(s); s.redraw(); };
    var place = function () { b.style.left = 100 * s.pts[p.id].x + '%'; b.style.top = 100 * s.pts[p.id].y + '%'; b.setAttribute('aria-label', CV.t(p.label) + ' (' + CV.t({ en: 'arrow keys move it', zh: '可用方向鍵移動' }) + ')'); };
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault(); b.focus({ preventScroll: true }); b.setPointerCapture(e.pointerId);
      var r = st.getBoundingClientRect(), ox = e.clientX - r.left - s.pts[p.id].x * r.width, oy = e.clientY - r.top - s.pts[p.id].y * r.height;
      var mv = function (ev) { r = st.getBoundingClientRect(); move((ev.clientX - r.left - ox) / r.width, (ev.clientY - r.top - oy) / r.height); }, up = function () { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); };
      b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    b.addEventListener('keydown', function (e) { var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k) return; e.preventDefault(); var q = (p.step || .01) * (e.shiftKey ? 5 : 1); move(s.pts[p.id].x + k[0] * q, s.pts[p.id].y + k[1] * q); });
    st.appendChild(b); s._sync.push(place); b._to = move;   /* _to: used by the browser test */
  };
  P.orbit = function (p, c) {
    var s = this, lim = p.orbit.limits || [-90, 90]; c.classList.add('orbit'); c.tabIndex = 0;
    var turn = function (a, b) { var v = s.view[p.id]; v.yaw += a; v.pitch = CV.clamp(v.pitch + b, lim[0], lim[1]); s.redraw(); };
    c.addEventListener('pointerdown', function (e) { var x = e.clientX, y = e.clientY; c.setPointerCapture(e.pointerId); var mv = function (ev) { turn((ev.clientX - x) * .5, (ev.clientY - y) * .5); x = ev.clientX; y = ev.clientY; }, up = function () { c.removeEventListener('pointermove', mv); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); }; c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); });
    c.addEventListener('keydown', function (e) { var k = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]; if (k) { e.preventDefault(); turn(k[0], k[1]); } });
  };

  function mount(el) {
    if (el._demo) return el._demo;
    var id = el.getAttribute('data-demo'), def = defs[id], d = el._demo = new Demo(el, def || { panels: [] }, id);
    live.push(d);
    try { if (!def) throw new Error('No demo registered as "' + id + '"'); d.build(); d.reset(); el.classList.add('ready'); d.flush(); if (G.ResizeObserver) { var w = 0; new ResizeObserver(function () { if (el.clientWidth !== w) { w = el.clientWidth; d.redraw(); } }).observe(el); } }
    catch (e) { d.fatal = true; d.fail(e); }
    return d;
  }
  demo.mount = mount;
  demo.mountAll = function () { return Array.prototype.map.call(document.querySelectorAll('[data-demo]'), mount); };

  function start() {
    if (G.CVSite) demo.math = function (n) { G.CVSite.renderMath(n); };
    var els = Array.prototype.slice.call(document.querySelectorAll('[data-demo]'));
    if (!G.IntersectionObserver) return demo.mountAll();
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); mount(e.target); } }); }, { rootMargin: '500px 0px' });
    els.forEach(function (e) { io.observe(e); });
    document.addEventListener('cv:lang', function () { live.forEach(function (d) { d._sync.forEach(function (f) { f(); }); d.redraw(); }); });
    document.addEventListener('cv:theme', function () { live.forEach(function (d) { d.redraw(); }); });
    addEventListener('beforeprint', function () { demo.mountAll().forEach(function (d) { d.flush(); }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof globalThis !== 'undefined' ? globalThis : window);
