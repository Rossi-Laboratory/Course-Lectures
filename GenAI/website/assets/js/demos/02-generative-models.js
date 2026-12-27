/* Chapter 2, Overview of Generative Models: interactive figures.
   All models are toys that are fitted while the page is open: sixteen by sixteen black-and-white pictures, or points in the plane.
   Pattern used below: first the mathematics as plain functions, then the demo that draws it. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, M = CV.gm = {};      // CV.gm: the mathematics, open to test scripts

  /* ───────────── 1. fitting a density by maximum likelihood ───────────── */
  var TRUE = [.35, -1.5, .5, .65, 1.2, .6];                                    // weight, mean, sd of two bumps
  function gauss(x, m, s) { var u = (x - m) / s; return Math.exp(-.5 * u * u) / (s * Math.sqrt(2 * Math.PI)); }
  M.pdata = function (x) { return TRUE[0] * gauss(x, TRUE[1], TRUE[2]) + TRUE[3] * gauss(x, TRUE[4], TRUE[5]); };
  M.pmodel = function (q, x) { return q.w * gauss(x, q.a, q.s) + (1 - q.w) * gauss(x, q.b, q.s); };
  M.line = (function () { var r = CV.rng(4), X = []; for (var i = 0; i < 400; i++) X.push(r() < TRUE[0] ? r.normal(TRUE[1], TRUE[2]) : r.normal(TRUE[4], TRUE[5])); return X; })();
  M.meanLog = function (q, X) { return X.reduce(function (t, x) { return t + Math.log(M.pmodel(q, x) + 1e-300); }, 0) / X.length; };
  M.kl = function (q) { var s = 0, h = .01; for (var x = -6; x < 6; x += h) { var p = M.pdata(x); if (p > 1e-12) s += h * p * Math.log(p / (M.pmodel(q, x) + 1e-300)); } return s; };
  M.em = function (q, X) {                                                     // one EM step; it never lowers the likelihood
    var n = X.length, A = 0, xa = 0, xb = 0, v = 0, g = X.map(function (x) { var u = q.w * gauss(x, q.a, q.s) + 1e-300, w = (1 - q.w) * gauss(x, q.b, q.s) + 1e-300, t = u / (u + w); A += t; xa += t * x; xb += (1 - t) * x; return t; });
    var a = xa / Math.max(A, 1e-9), b = xb / Math.max(n - A, 1e-9); X.forEach(function (x, i) { v += g[i] * (x - a) * (x - a) + (1 - g[i]) * (x - b) * (x - b); });
    return { a: CV.clamp(a, -3, 3), b: CV.clamp(b, -3, 3), w: CV.clamp(A / n, .02, .98), s: CV.clamp(Math.sqrt(v / n), .2, 2) };
  };
  function hist(X, lo, hi, n) { var h = new Array(n).fill(0), w = (hi - lo) / n, c = []; X.forEach(function (x) { var k = Math.floor((x - lo) / w); if (k >= 0 && k < n) h[k] += 1 / X.length / w; }); for (var i = 0; i < n; i++) c.push(lo + (i + .5) * w); return { x: c, y: h }; }
  reg('gm-fit', {
    title: { en: 'Learn a distribution, then sample from it', zh: '學一個分布，再從中取樣' },
    try: { en: 'Move the sliders until the curve follows the bars, and watch the mean log-likelihood. Then press “Maximise the likelihood”.', zh: '移動滑桿，讓曲線貼近長條，並留意平均對數概似。接著按「最大化概似」。' },
    observe: { en: 'The start is a single wide bump. It has the right place and spread, yet it puts much probability into the gap where data is rare. The fit separates the two bumps: the log-likelihood rises and the KL divergence falls towards 0. New samples then look like the data although none of them is a copy.', zh: '一開始的模型只有一個寬峰。它的位置與寬度都合理，卻把許多機率放在資料稀少的中間地帶。擬合之後兩個峰分開：對數概似上升，KL 散度降到接近 0。此時抽出的新樣本看起來就像資料，但沒有一個是複製品。' },
    panels: [
      { id: 'fit', span: 6, ratio: .72, label: { en: 'Training data and model density', zh: '訓練資料與模型密度' }, caption: { en: 'Training. Bars: 400 data points. Curve: $p_{\\text{model}}(x)$.', zh: '訓練。長條：400 個資料點。曲線：$p_{\\text{model}}(x)$。' } },
      { id: 'smp', span: 6, ratio: .72, label: { en: 'Samples from the model', zh: '由模型抽出的樣本' }, caption: { en: 'Sampling. Bars: 400 new points drawn from the model. Dashed: the true density behind the data, which a real problem never shows.', zh: '取樣。長條：由模型抽出的 400 個新點。虛線：產生資料的真實密度，實際問題中看不到它。' } }
    ],
    controls: [
      { id: 'a', type: 'range', label: { en: 'Left centre', zh: '左峰中心' }, min: -3, max: 3, step: .05, value: .1 }, { id: 'b', type: 'range', label: { en: 'Right centre', zh: '右峰中心' }, min: -3, max: 3, step: .05, value: .4 },
      { id: 's', type: 'range', label: { en: 'Width of both', zh: '兩峰的寬度' }, min: .2, max: 2, step: .05, value: 1.4 }, { id: 'w', type: 'range', label: { en: 'Share of the left one', zh: '左峰所占比例' }, min: .02, max: .98, step: .02, value: .5 },
      { id: 'go', type: 'button', primary: true, label: { en: 'Maximise the likelihood', zh: '最大化概似' }, onClick: function (d) { var n = 0; d.every(60, function () { if (Math.abs(d.v.a - d.v.b) < .05) d.v.b = d.v.a + .1; var q = d.v; for (var i = 0; i < 3; i++) q = M.em(q, M.line); d.set('a', q.a); d.set('b', q.b); d.set('s', q.s); d.set('w', q.w); return ++n < 60; }); } }
    ],
    readouts: [{ id: 'l', label: { en: 'Mean log-likelihood of the data (nats)', zh: '資料的平均對數概似（nats）' } }, { id: 'k', label: { en: 'KL from the true distribution (nats)', zh: '與真實分布的 KL（nats）' } }],
    draw: function (d) {
      var q = d.v, C = d.colors, p = d.panels.fit, h = d.memo('h', [], function () { return hist(M.line, -5, 5, 40); }), top = 2.1, ax = { x: 0, y: 0, xlim: [-5, 5], xlabel: 'x' };
      var r = CV.rng(21), Y = []; for (var i = 0; i < 400; i++) Y.push(r() < q.w ? r.normal(q.a, q.s) : r.normal(q.b, q.s));
      var g = hist(Y, -5, 5, 40), peak = Math.max.apply(null, h.y.concat(g.y, [M.pmodel(q, q.a), M.pmodel(q, q.b)])); top = peak < .6 ? .65 : peak < 1.2 ? 1.3 : 2.6;
      function box(p, h, col, more) { CV.plot(p.ctx, Object.assign({ w: p.w, h: p.h, ylim: [0, top], ylabel: { en: 'density', zh: '密度' }, legend: false, series: [{ type: 'bar', x: h.x, y: h.y, width: .9, color: col }].concat(more) }, ax)); }
      box(p, h, C.c1Soft, [{ type: 'fn', f: function (x) { return M.pmodel(q, x); }, color: C.c2, width: 2.5 }]);
      box(d.panels.smp, g, C.c2Soft, [{ type: 'fn', f: M.pdata, color: C.c1, dash: true }]);
      d.out('l', CV.fix(M.meanLog(q, M.line), 3)); d.out('k', CV.fix(Math.max(0, M.kl(q)), 3));
    }
  });

  /* ───────────── 2. an autoregressive model of small pictures ───────────── */
  /* ───────────── small images of 16 × 16 binary pixels ───────────── */
  var S = 16, NTR = 300, NTE = 100;
  M.S = S;
  M.picture = function (kind, r) {
    var x = new Uint8Array(S * S), i, j;
    if (kind === 'stripes') { var ph = r.int(0, 5), s = r() < .5 ? 1 : -1; for (j = 0; j < S; j++) for (i = 0; i < S; i++) { x[j * S + i] = ((i + s * j + ph) % 6 + 6) % 6 < 3 ? 1 : 0; if (r() < .02) x[j * S + i] ^= 1; } }
    else if (kind === 'frames') { var w = r.int(6, 12), h = r.int(6, 12), a = r.int(0, S - w), b = r.int(0, S - h); for (j = b; j < b + h; j++) for (i = a; i < a + w; i++) if (j < b + 2 || j >= b + h - 2 || i < a + 2 || i >= a + w - 2) x[j * S + i] = 1; }
    else { var f = CV.blur(CV.img(S, S, function () { return r.normal(); }), 1.6), m = CV.stats(f).mean; for (i = 0; i < S * S; i++) x[i] = f.d[i] > m ? 1 : 0; }
    return x;
  };
  /* offsets [dx, dy] of the pixels that a raster-order model may look at: a (2r+1)² window, upper half and left part of the current row */
  M.context = function (c) { if (c < 0) return []; if (c === 0) return [[-1, 0]]; var o = []; for (var dy = -c; dy <= 0; dy++) for (var dx = -c; dx <= c && (dy < 0 || dx < 0); dx++) o.push([dx, dy]); return o; };
  /* context values: +1 white, −1 dark, 0 outside the picture */
  function look(x, i, j, C, out) { for (var k = 0; k < C.length; k++) { var a = i + C[k][0], b = j + C[k][1]; out[k] = a < 0 || a >= S || b < 0 ? 0 : x[b * S + a] ? 1 : -1; } return out; }
  function key(u) { var s = ''; for (var k = 0; k < u.length; k++) s += u[k] + 1; return s; }
  /* Both fits are trainers: step() does one small piece of work, so that the page can stay responsive in between. */
  M.tableTrainer = function (X, C) {
    var T = new Map(), u = new Array(C.length), at = 0;
    function add(x) { for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) { var q = key(look(x, i, j, C, u)), e = T.get(q); if (!e) T.set(q, e = [0, 0]); e[0]++; e[1] += x[j * S + i]; } }
    return { total: X.length, step: function () { add(X[at++]); }, model: function () { return { C: C, size: T.size, prob: function (x, i, j) { var e = T.get(key(look(x, i, j, C, u))); return e ? (e[1] + .5) / (e[0] + 1) : .5; } }; } };
  };
  M.netTrainer = function (X, C, steps, H, seed) {
    var K = C.length, n = K * H + H + H + 1, p = new Float64Array(n), g = new Float64Array(n), m = new Float64Array(n), v = new Float64Array(n), r = CV.rng(seed || 11), u = new Float64Array(K), h = new Float64Array(H), a, k, i;
    for (i = 0; i < n; i++) p[i] = i < K * H ? r.normal(0, 1 / Math.sqrt(K + 1)) : i < K * H + H ? r.normal(0, .3) : r.normal(0, .1);
    function logit() { var s = p[n - 1]; for (a = 0; a < H; a++) { var t = p[K * H + a]; for (k = 0; k < K; k++) t += p[a * K + k] * u[k]; h[a] = Math.tanh(t); s += p[K * H + H + a] * h[a]; } return s; }
    var B = 32, t = 0;
    function step() {
      t++; g.fill(0);
      for (var b = 0; b < B; b++) {
        var x = X[r.int(0, X.length - 1)], px = r.int(0, S - 1), py = r.int(0, S - 1); look(x, px, py, C, u);
        var d = (1 / (1 + Math.exp(-logit())) - x[py * S + px]) / B; g[n - 1] += d;
        for (a = 0; a < H; a++) { g[K * H + H + a] += d * h[a]; var e = d * p[K * H + H + a] * (1 - h[a] * h[a]); g[K * H + a] += e; for (k = 0; k < K; k++) g[a * K + k] += e * u[k]; }
      }
      var lr = .02 * (t < .6 * steps ? 1 : t < .85 * steps ? .3 : .1), c1 = 1 - Math.pow(.9, t), c2 = 1 - Math.pow(.999, t);
      for (i = 0; i < n; i++) { m[i] = .9 * m[i] + .1 * g[i]; v[i] = .999 * v[i] + .001 * g[i] * g[i]; p[i] -= lr * m[i] / c1 / (Math.sqrt(v[i] / c2) + 1e-8); }
    }
    return { total: steps, step: step, model: function () { return { C: C, size: n, prob: function (x, i, j) { look(x, i, j, C, u); return 1 / (1 + Math.exp(-logit())); } }; } };
  };
  function finish(q) { for (var k = 0; k < q.total; k++) q.step(); return q.model(); }
  M.fitTable = function (X, C) { return finish(M.tableTrainer(X, C)); };
  M.fitNet = function (X, C, steps, H, seed) { return finish(M.netTrainer(X, C, steps, H, seed)); };
  function cost(q, x) { var s = 0; for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) { var p = CV.clamp(q.prob(x, i, j), 1e-9, 1 - 1e-9); s -= Math.log2(x[j * S + i] ? p : 1 - p); } return s; }      // bits for one picture
  M.bits = function (q, X) { return X.reduce(function (s, x) { return s + cost(q, x); }, 0) / X.length / S / S; };
  /* fit a model and then score it on both sets, in slices of about `ms` milliseconds; run() returns true at the end */
  M.job = function (sets, C, kind) {
    var q = kind === 'net' ? M.netTrainer(sets.A, C, 1800, 19) : M.tableTrainer(sets.A, C), all = sets.A.concat(sets.B), nA = sets.A.length, k = 0, at = 0, a = 0, b = 0, f = null;
    return {
      part: function () { return k / q.total; }, scoring: function () { return !!f; },
      result: function () { return { f: f, a: a / nA / S / S, b: b / (all.length - nA) / S / S }; },
      run: function (ms) { var end = performance.now() + ms; do { if (k < q.total) { q.step(); if (++k === q.total) f = q.model(); } else { var s = cost(f, all[at]); if (at < nA) a += s; else b += s; if (++at === all.length) return true; } } while (performance.now() < end); return false; }
    };
  };
  M.draw1 = function (q, seed, upto) { var r = CV.rng(500 + seed), x = new Uint8Array(S * S), P = new Float64Array(S * S), n = upto == null ? S * S : upto; for (var k = 0; k < n; k++) { P[k] = q.prob(x, k % S, k / S | 0); x[k] = r() < P[k] ? 1 : 0; } return { x: x, P: P }; };
  M.sets = function (kind) { var r = CV.rng(5), A = [], B = [], i; for (i = 0; i < NTR; i++) A.push(M.picture(kind, r)); for (i = 0; i < NTE; i++) B.push(M.picture(kind, r)); return { A: A, B: B }; };
  function pic(c, x, X, Y, w, n) { var k = w / S; for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) { var q = j * S + i; c.fillStyle = n != null && q >= n ? '#6d7478' : x[q] ? '#e9ecee' : '#1b1f22'; c.fillRect(X + i * k, Y + j * k, k + .4, k + .4); } }
  function sheet(p, L) { var g = 8, w = (p.w - 2 * g) / 3; L.forEach(function (x, i) { pic(p.ctx, x, (i % 3) * (w + g), (i / 3 | 0) * (w + g), w); }); }
  function play(d) { d.state.play = true; d.every(40, function () { d.set('n', Math.min(256, d.v.n + 2)); return d.state.play = d.v.n < 256; }); }
  /* the fitted model for the chosen settings, or null while it is still being fitted; fitted models are kept until Reset */
  function fitted(d, id, X) {
    var st = d.state, got = st.done[id];
    if (got) { if (st.job) { st.job = null; d.stop(); if (st.play) play(d); } return got; }
    if (!st.job || st.job.id !== id) {
      var job = st.job = M.job(X, M.context(d.v.c), d.v.m); job.id = id;
      d.every(16, function () { if (!job.run(12)) return true; st.done[id] = job.result(); st.job = null; if (!st.play) return false; play(d); return true; });
    }
    return null;
  }
  reg('gm-pixels', {
    title: { en: 'A picture, one pixel at a time', zh: '一次一個像素，畫出一張圖' },
    try: { en: 'Press “Draw” to watch one picture appear. Then keep the stripes and change what the model may look at, from nothing to 24 earlier pixels, and compare its pictures with the training set. Finally choose the smooth patches with 24 pixels, and switch between the network and the table.', zh: '按「開始畫」觀看一張圖逐漸成形。接著保持斜條紋，改變模型可以參考的範圍，從完全不看到前面的 24 個像素，並把它畫的圖與訓練集比較。最後選擇平滑斑塊與 24 個像素，在網路與計數表之間切換。' },
    observe: { en: 'With no context the result is noise. For the stripes, every wider context lowers the bits per pixel, and the pictures come closer to the training set: a small window cannot tell how far away the last edge is. For the patches with 24 pixels, the table has more than 17,000 entries: 0.39 bits on the training pictures, but 0.52 on new ones. The network has 495 weights and reaches about 0.40 on both.', zh: '完全不看前文時，結果只是雜訊。以斜條紋來說，範圍每加寬一次，每像素的位元數就下降，畫出的圖也更接近訓練集，因為小視窗無法得知上一個邊緣離得多遠。對平滑斑塊使用 24 個像素時，計數表有超過 17,000 個項目：訓練圖為 0.39 位元，新的圖卻是 0.52 位元。網路只有 495 個權重，在兩者上都約為 0.40 位元。' },
    panels: [
      { id: 'tr', span: 4, spanM: 6, ratio: 1, label: { en: 'Nine training pictures', zh: '九張訓練圖' }, caption: { en: 'Nine of the 300 training pictures.', zh: '300 張訓練圖中的九張。' } },
      { id: 'sm', span: 4, spanM: 6, ratio: 1, label: { en: 'Nine pictures drawn by the model', zh: '模型畫出的九張圖' }, caption: { en: 'Nine finished pictures drawn by the model.', zh: '模型畫完的九張圖。' } },
      { id: 'one', span: 4, spanM: 12, ratio: 1, label: { en: 'A picture being drawn', zh: '正在繪製的圖' }, caption: { en: 'Orange frame: the next pixel. Blue frames: the pixels the model looks at. Grey: not drawn yet.', zh: '橘框：下一個像素。藍框：模型參考的像素。灰色：尚未畫出。' } }
    ],
    controls: [
      { id: 'kind', type: 'select', label: { en: 'Training pictures', zh: '訓練圖' }, value: 'stripes', options: [{ value: 'stripes', label: { en: 'Diagonal stripes', zh: '斜條紋' } }, { value: 'frames', label: { en: 'Frames', zh: '方框' } }, { value: 'blobs', label: { en: 'Smooth patches', zh: '平滑斑塊' } }] },
      { id: 'c', type: 'select', label: { en: 'The model looks at', zh: '模型參考的範圍' }, value: 2, options: [{ value: -1, label: { en: 'nothing', zh: '完全不看' } }, { value: 0, label: { en: 'the left neighbour', zh: '左邊一個像素' } }, { value: 1, label: { en: '4 pixels (3 × 3 window)', zh: '4 個像素（3 × 3 視窗）' } }, { value: 2, label: { en: '12 pixels (5 × 5 window)', zh: '12 個像素（5 × 5 視窗）' } }, { value: 3, label: { en: '24 pixels (7 × 7 window)', zh: '24 個像素（7 × 7 視窗）' } }] },
      { id: 'm', type: 'select', label: { en: 'Conditional probability from', zh: '條件機率來自' }, value: 'net', options: [{ value: 'net', label: { en: 'a small network', zh: '小型網路' } }, { value: 'table', label: { en: 'a table of counts', zh: '計數表' } }] },
      { id: 'n', type: 'range', label: { en: 'Pixels drawn', zh: '已畫的像素數' }, min: 0, max: 256, step: 1, value: 120, onChange: function (d) { d.state.play = false; if (!d.state.job) d.stop(); } },
      { id: 'go', type: 'button', primary: true, label: { en: 'Draw', zh: '開始畫' }, onClick: function (d) { var st = d.state; if (st.play) { st.play = false; if (!st.job) d.stop(); return; } if (d.v.n >= 256) { st.seed++; d.set('n', 0); } if (st.job) st.play = true; else play(d); } },
      { id: 'new', type: 'button', label: { en: 'Other pictures', zh: '換一批圖' }, onClick: function (d) { d.state.seed += 10; } }
    ],
    init: function (d) { d.state.seed = 1; d.state.done = {}; d.state.job = null; d.state.play = false; },
    readouts: [{ id: 'p', label: { en: 'Probability that the next pixel is white', zh: '下一個像素為白色的機率' } }, { id: 'w', label: { en: 'Numbers stored in the model', zh: '模型儲存的數值個數' } }, { id: 'a', label: { en: 'Bits per pixel, training pictures', zh: '每像素位元數（訓練圖）' } }, { id: 'b', label: { en: 'Bits per pixel, 100 new pictures', zh: '每像素位元數（100 張新圖）' } }],
    draw: function (d) {
      var v = d.v, seed = d.state.seed, X = d.memo('set:' + v.kind, [], function () { return M.sets(v.kind); }), id = v.kind + v.c + v.m;
      var q = fitted(d, id, X); sheet(d.panels.tr, X.A.slice(0, 9));
      if (!q) {
        var job = d.state.job, say = job.scoring() ? { en: 'scoring…', zh: '評分中……' } : { en: 'training: ' + Math.round(100 * job.part()) + '%', zh: '訓練中：' + Math.round(100 * job.part()) + '%' };
        ['sm', 'one'].forEach(function (e) { var p = d.panels[e]; p.ctx.fillStyle = d.colors.panel; p.ctx.fillRect(0, 0, p.w, p.h); D.text(p.ctx, d.t(say), p.w / 2, p.h / 2, { align: 'center', base: 'middle', size: 14 }); });
        ['p', 'w', 'a', 'b'].forEach(function (e) { d.out(e, '…'); }); return;
      }
      var o = d.memo('one', [id, seed], function () { return M.draw1(q.f, seed); }), many = d.memo('many', [id, seed], function () { var L = []; for (var i = 1; i <= 9; i++) L.push(M.draw1(q.f, seed + i).x); return L; });
      sheet(d.panels.sm, many);
      var p = d.panels.one, c = p.ctx, k = p.w / S, n = v.n; pic(c, o.x, 0, 0, p.w, n);
      if (n < 256) { var i = n % S, j = n / S | 0; q.f.C.forEach(function (e) { var a = i + e[0], b = j + e[1]; if (a >= 0 && a < S && b >= 0) D.rect(c, a * k + 2.5, b * k + 2.5, k - 5, k - 5, '#6db4f2', 1.6); }); D.rect(c, i * k + 1.5, j * k + 1.5, k - 3, k - 3, '#ff9a4d', 2.6); }
      d.out('p', n < 256 ? CV.fix(o.P[n], 2) : { en: 'finished', zh: '已完成' }); d.out('w', String(q.f.size)); d.out('a', CV.fix(q.a, 3)); d.out('b', CV.fix(q.b, 3));
    }
  });

  /* ───────────── 3. what a stack of masked convolutions can see ───────────── */
  var N = 21;
  /* influence of the output at (cx, cy) traced back through the layers; mode: ok (A then B), b (B everywhere), none, two (gated: two stacks) */
  M.sees = function (k, layers, mode, cx, cy) {
    var r = (k - 1) / 2, cur = {}, l; cur[cx + ',' + cy] = 1;
    if (mode === 'two') { var o = {}; for (var y = cy - r * layers; y <= cy; y++) for (var x = cx - r * layers; x <= cx + r * layers; x++) if (y < cy || x < cx) o[x + ',' + y] = 1; return o; }
    for (l = layers; l >= 1; l--) { var nx = {}; Object.keys(cur).forEach(function (q) { var a = q.split(','), x = +a[0], y = +a[1]; for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) { if (mode !== 'none' && (dy > 0 || (dy === 0 && (dx > 0 || (dx === 0 && l === 1 && mode === 'ok'))))) continue; nx[(x + dx) + ',' + (y + dy)] = 1; } }); cur = nx; }
    return cur;
  };
  reg('gm-blindspot', {
    title: { en: 'What does a stack of masked convolutions see?', zh: '層層遮罩卷積看得到什麼？' },
    try: { en: 'Add layers one by one. Then compare the four kinds of mask at 5 layers.', zh: '一層一層增加層數。然後在 5 層時比較四種遮罩。' },
    observe: { en: 'With masks A and B the visible region grows, but a wedge to the upper right (marked ×) stays invisible however many layers you add. With 3 × 3 kernels and 5 layers it holds 10 pixels. Two stacks remove it. With mask B in the first layer, or with no mask, the model sees pixels it is supposed to predict (marked !).', zh: '使用遮罩 A 與 B 時，可見範圍會擴大，但右上方的楔形區域（標記 ×）無論加多少層都看不到。3 × 3 的核疊 5 層時，這個區域有 10 個像素。改用兩個堆疊就能消除它。如果第一層用遮罩 B，或完全不用遮罩，模型就會看到它應該預測的像素（標記 !）。' },
    panels: [{ id: 'g', span: 12, ratio: 1, maxH: 440, label: { en: 'Receptive field of one output pixel', zh: '一個輸出像素的感受野' }, caption: { en: 'Picture of 21 × 21 pixels. Orange-framed: the pixel to predict. Blue with a dot: seen. ×: already drawn, inside the window, but not seen. !: seen although it must stay hidden. Empty cells before the pixel: already drawn, out of reach. Shaded cells after it: not drawn yet.', zh: '21 × 21 像素的圖。橘框：要預測的像素。藍底圓點：看得到。×：已經畫出、也在視窗內，卻看不到。!：必須隱藏卻看得到。該像素之前的空格：已畫出但太遠。之後的網底格子：尚未畫出。' } }],
    controls: [
      { id: 'mode', type: 'select', label: { en: 'Masks', zh: '遮罩' }, value: 'ok', options: [{ value: 'ok', label: { en: 'Mask A first, then mask B', zh: '第一層遮罩 A，其餘遮罩 B' } }, { value: 'two', label: { en: 'Two stacks (Gated PixelCNN)', zh: '兩個堆疊（Gated PixelCNN）' } }, { value: 'b', label: { en: 'Mask B in every layer', zh: '每一層都用遮罩 B' } }, { value: 'none', label: { en: 'No mask', zh: '不使用遮罩' } }] },
      { id: 'k', type: 'select', label: { en: 'Kernel', zh: '核的大小' }, value: 3, options: [{ value: 3, label: '3 × 3' }, { value: 5, label: '5 × 5' }] },
      { id: 'l', type: 'range', label: { en: 'Layers', zh: '層數' }, min: 1, max: 8, step: 1, value: 3 },
      { id: 'x', type: 'range', label: { en: 'Column of the pixel', zh: '像素所在行（column）' }, min: 1, max: 21, step: 1, value: 11 }, { id: 'y', type: 'range', label: { en: 'Row of the pixel', zh: '像素所在列（row）' }, min: 1, max: 21, step: 1, value: 13 }
    ],
    readouts: [{ id: 'p', label: { en: 'Pixels drawn before this one', zh: '在它之前畫出的像素' } }, { id: 's', label: { en: 'Of these, seen', zh: '其中看得到的' } }, { id: 'b', label: { en: 'Blind spot in the window', zh: '視窗內的盲點' } }, { id: 'f', label: { en: 'Seen but forbidden', zh: '不該看卻看到的' } }],
    draw: function (d) {
      var v = d.v, p = d.panels.g, c = p.ctx, C = d.colors, w = Math.min(p.w, p.h) / N, X0 = (p.w - w * N) / 2, cx = v.x - 1, cy = v.y - 1, R = (v.k - 1) / 2 * v.l, S1 = M.sees(v.k, v.l, v.mode, cx, cy), seen = 0, blind = 0, bad = 0;
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var past = y < cy || (y === cy && x < cx), s = S1[x + ',' + y], win = Math.abs(x - cx) <= R && cy - y <= R, mx = X0 + (x + .5) * w, my = (y + .5) * w, z = Math.min(15, w * .8), sym = '';
        c.fillStyle = past ? C.panel : C.rule; if (s && past) { c.fillStyle = C.c1Soft; seen++; } else if (s) { c.fillStyle = C.c4Soft; bad++; sym = '!'; } else if (past && win) { c.fillStyle = C.c2Soft; blind++; sym = '×'; }
        c.fillRect(X0 + x * w + .5, y * w + .5, w - 1, w - 1); if (s && past) D.dot(c, mx, my, Math.max(1.5, w * .13), C.c1, false); if (sym) D.text(c, sym, mx, my + 1, { align: 'center', base: 'middle', size: z, bold: true, color: sym === '!' ? C.c4 : C.c2 });
      }
      c.save(); c.strokeStyle = C.c2; c.lineWidth = 3; c.strokeRect(X0 + cx * w + 1.5, cy * w + 1.5, w - 3, w - 3); c.restore();
      d.out('p', String(cy * N + cx)); d.out('s', String(seen)); d.out('b', String(blind)); d.out('f', String(bad));
    }
  });

  /* ───────────── 4. four families ───────────── */
  /* ───────────── four families on the same points in the plane ───────────── */
  /* a small fully connected network with leaky ReLU layers, written for whole batches */
  function MLP(sizes, r, gain) {
    var L = [], n = 0, l; for (l = 0; l + 1 < sizes.length; l++) { L.push({ a: sizes[l], b: sizes[l + 1], at: n }); n += (sizes[l] + 1) * sizes[l + 1]; }
    var N = this; N.L = L; N.n = n; N.p = new Float64Array(n); N.g = new Float64Array(n); N.m = new Float64Array(n); N.v = new Float64Array(n); N.t = 0;
    L.forEach(function (q, k) { for (var i = 0; i < q.a * q.b; i++) N.p[q.at + i] = r.normal(0, (k + 1 === L.length ? .5 : gain || 1.4) / Math.sqrt(q.a)); if (k + 1 < L.length) for (i = 0; i < q.b; i++) N.p[q.at + q.a * q.b + i] = r.normal(0, .3); });
  }
  MLP.prototype.fwd = function (X, B) {                                       // X: B rows, flat
    var A = this.A = [X], p = this.p; this.B = B;
    for (var l = 0; l < this.L.length; l++) { var q = this.L[l], Y = new Float64Array(B * q.b), last = l + 1 === this.L.length, bi = q.at + q.a * q.b; for (var e = 0; e < B; e++) for (var j = 0; j < q.b; j++) { var s = p[bi + j], w = q.at + j * q.a, o = e * q.a; for (var i = 0; i < q.a; i++) s += p[w + i] * X[o + i]; Y[e * q.b + j] = last || s > 0 ? s : .1 * s; } A.push(Y); X = Y; }
    return X;
  };
  MLP.prototype.back = function (D, keep) {                                   // D: gradient at the output; returns the gradient at the input
    var g = this.g, p = this.p, B = this.B; if (!keep) g.fill(0);
    for (var l = this.L.length - 1; l >= 0; l--) { var q = this.L[l], X = this.A[l], G = new Float64Array(B * q.a), bi = q.at + q.a * q.b; for (var e = 0; e < B; e++) for (var j = 0; j < q.b; j++) { var d = D[e * q.b + j], w = q.at + j * q.a, o = e * q.a; if (!d) continue; g[bi + j] += d; for (var i = 0; i < q.a; i++) { g[w + i] += d * X[o + i]; G[o + i] += d * p[w + i]; } } if (l) for (i = 0; i < G.length; i++) if (X[i] < 0) G[i] *= .1; D = G; }
    return D;
  };
  MLP.prototype.step = function (lr, b1) { b1 = b1 == null ? .9 : b1; this.t++; var c1 = 1 - Math.pow(b1, this.t), c2 = 1 - Math.pow(.999, this.t); for (var i = 0; i < this.n; i++) { var g = this.g[i]; this.m[i] = b1 * this.m[i] + (1 - b1) * g; this.v[i] = .999 * this.v[i] + .001 * g * g; this.p[i] -= lr * this.m[i] / c1 / (Math.sqrt(this.v[i] / c2) + 1e-8); } };

  var MODES = { eight: [0, 1, 2, 3, 4, 5, 6, 7].map(function (k) { return [1.4 * Math.cos(k * Math.PI / 4), 1.4 * Math.sin(k * Math.PI / 4)]; }), five: [[-1.2, -1.2], [1.2, -1.2], [0, 0], [-1.2, 1.2], [1.2, 1.2]] };
  var SDM = .16; M.MODES = MODES; M.SDM = SDM;
  M.points = function (kind, n, r) { var C = MODES[kind], P = new Float64Array(2 * n); for (var i = 0; i < n; i++) { var c = C[r.int(0, C.length - 1)]; P[2 * i] = c[0] + r.normal(0, SDM); P[2 * i + 1] = c[1] + r.normal(0, SDM); } return P; };
  function batch(X, B, r) { var O = new Float64Array(2 * B), n = X.length / 2; for (var i = 0; i < B; i++) { var k = r.int(0, n - 1); O[2 * i] = X[2 * k]; O[2 * i + 1] = X[2 * k + 1]; } return O; }
  function noise(n, r) { var o = new Float64Array(n); for (var i = 0; i < n; i++) o[i] = r.normal(); return o; }

  /* autoregressive: p(x1) and p(x2 | x1) as histograms with BIN bins, fitted by counting */
  var BIN = 40, LIM = 2;
  M.fitAR = function (X) { var A = new Float64Array(BIN), T = new Float64Array(BIN * BIN), n = X.length / 2, f = function (v) { return CV.clamp(Math.floor((v + LIM) / (2 * LIM) * BIN), 0, BIN - 1); }; for (var i = 0; i < n; i++) { var a = f(X[2 * i]); A[a]++; T[a * BIN + f(X[2 * i + 1])]++; } return { A: A, T: T, n: n }; };
  function pick(w, at, total, u) { var s = u * total, k = 0; while (k < BIN - 1 && (s -= w[at + k]) >= 0) k++; return k; }
  M.sampleAR = function (Q, n, r) { var O = new Float64Array(2 * n), g = function (k) { return -LIM + (k + r()) * 2 * LIM / BIN; }; for (var i = 0; i < n; i++) { var a = pick(Q.A, 0, Q.n, r()); O[2 * i] = g(a); O[2 * i + 1] = g(pick(Q.T, a * BIN, Q.A[a], r())); } return O; };

  var B = 48, H = 32;
  M.four = function (kind, seed) {
    var r = CV.rng(100 + seed), X = M.points(kind, 1000, CV.rng(9));
    return { X: X, r: r, t: 0, ar: M.fitAR(X), enc: new MLP([2, H, 4], r), dec: new MLP([2, H, H, 2], r), G: new MLP([2, H, H, 2], r), D: new MLP([2, H, H, 1], r), eps: new MLP([2 + 5, H + 16, H + 16, 2], r) };
  };
  var sig = function (v) { return 1 / (1 + Math.exp(-v)); };
  var SV = .03;                                                              // decoder variance of the VAE
  M.stepVAE = function (N, lr) {
    var r = N.r, X = batch(N.X, B, r), q = N.enc.fwd(X, B), e = noise(2 * B, r), Z = new Float64Array(2 * B), i, k;
    for (i = 0; i < B; i++) for (k = 0; k < 2; k++) Z[2 * i + k] = q[4 * i + k] + Math.exp(.5 * q[4 * i + 2 + k]) * e[2 * i + k];
    var Y = N.dec.fwd(Z, B), dY = Y.map(function (y, i) { return (y - X[i]) / SV / B; }), dZ = N.dec.back(dY), dq = new Float64Array(4 * B);
    for (i = 0; i < B; i++) for (k = 0; k < 2; k++) { var s = Math.exp(.5 * q[4 * i + 2 + k]); dq[4 * i + k] = dZ[2 * i + k] + q[4 * i + k] / B; dq[4 * i + 2 + k] = .5 * (dZ[2 * i + k] * s * e[2 * i + k] + (s * s - 1) / B); }
    N.enc.back(dq); N.dec.step(lr); N.enc.step(lr);
  };
  M.stepGAN = function (N, lr) {
    var r = N.r, i, X = batch(N.X, B, r), F = N.G.fwd(noise(2 * B, r), B), a = N.D.fwd(X, B); N.D.back(a.map(function (v) { return (sig(v) - 1) / B; }));
    a = N.D.fwd(F, B); N.D.back(a.map(function (v) { return sig(v) / B; }), true); N.D.step(lr, .5);
    F = N.G.fwd(noise(2 * B, r), B); a = N.D.fwd(F, B); var d = N.D.back(a.map(function (v) { return (sig(v) - 1) / B; })); N.G.back(d); N.G.step(lr, .5);
  };
  var T = 50, AB = [1]; for (var q = 1; q <= T; q++) AB.push(AB[q - 1] * (1 - (.002 + (.2 - .002) * (q - 1) / (T - 1)))); M.AB = AB; M.T = T;
  function feat(O, i, x, y, t) { var u = t / T; O[7 * i] = x; O[7 * i + 1] = y; O[7 * i + 2] = 2 * u - 1; O[7 * i + 3] = Math.sin(Math.PI * u); O[7 * i + 4] = Math.cos(Math.PI * u); O[7 * i + 5] = Math.sqrt(1 - AB[t]); O[7 * i + 6] = Math.exp(-6 * u); }
  M.stepDM = function (N, lr) {
    var r = N.r, BB = 2 * B, X = batch(N.X, BB, r), e = noise(2 * BB, r), I = new Float64Array(7 * BB); for (var i = 0; i < BB; i++) { var t = r.int(1, T), a = Math.sqrt(AB[t]), s = Math.sqrt(1 - AB[t]); feat(I, i, a * X[2 * i] + s * e[2 * i], a * X[2 * i + 1] + s * e[2 * i + 1], t); }
    var Y = N.eps.fwd(I, BB); N.eps.back(Y.map(function (y, i) { return 2 * (y - e[i]) / BB; })); N.eps.step(lr);
  };
  M.sampleDM = function (N, n, r) {
    var x = noise(2 * n, r), I = new Float64Array(7 * n); for (var t = T; t >= 1; t--) { for (var i = 0; i < n; i++) feat(I, i, x[2 * i], x[2 * i + 1], t); var e = N.eps.fwd(I, n), al = AB[t] / AB[t - 1], sd = Math.sqrt((1 - AB[t - 1]) / (1 - AB[t]) * (1 - al)); for (i = 0; i < 2 * n; i++) x[i] = (x[i] - (1 - al) / Math.sqrt(1 - AB[t]) * e[i]) / Math.sqrt(al) + (t > 1 ? sd * r.normal() : 0); } return x;
  };
  /* precision: share of samples within 3 sd of a group centre; coverage: groups that hold at least a fifth of their fair share */
  M.judge = function (Y, kind) { var C = MODES[kind], n = Y.length / 2, h = C.map(function () { return 0; }), good = 0; for (var i = 0; i < n; i++) for (var k = 0; k < C.length; k++) if (Math.hypot(Y[2 * i] - C[k][0], Y[2 * i + 1] - C[k][1]) < 3 * SDM) { h[k]++; good++; break; } return { good: good / n, modes: h.filter(function (v) { return v >= .2 * n / C.length; }).length, of: C.length }; };
  var STEPS = 2000, TICK = 25;
  M.train = function (N) { var u = N.t / STEPS, lr = .005 * (u < .6 ? 1 : u < .85 ? .3 : .08); M.stepVAE(N, lr); M.stepGAN(N, .001); M.stepDM(N, lr); N.t++; };
  /* 300 samples from each family, always from the same random numbers */
  M.draws = function (N, n) { var r = CV.rng(3), z = noise(2 * n, r); return { z: z, ar: M.sampleAR(N.ar, n, r), vae: N.dec.fwd(z, n), gan: N.G.fwd(z, n), dm: M.sampleDM(N, n, r) }; };
  M.paths = function (N, n) {                                                 // the diffusion sampler again, keeping every step
    var r = CV.rng(8), x = noise(2 * n, r), I = new Float64Array(7 * n), P = [x.slice()]; for (var t = T; t >= 1; t--) { for (var i = 0; i < n; i++) feat(I, i, x[2 * i], x[2 * i + 1], t); var e = N.eps.fwd(I, n), al = AB[t] / AB[t - 1], sd = Math.sqrt((1 - AB[t - 1]) / (1 - AB[t]) * (1 - al)); for (i = 0; i < 2 * n; i++) x[i] = (x[i] - (1 - al) / Math.sqrt(1 - AB[t]) * e[i]) / Math.sqrt(al) + (t > 1 ? sd * r.normal() : 0); P.push(x.slice()); } return P;
  };
  function fresh(d) { d.stop(); d.state.N = M.four(d.v.kind, d.v.seed); d.state.id = (d.state.id || 0) + 1; }
  reg('gm-four', {
    title: { en: 'Four families learn the same points', zh: '四個家族學同一批資料點' },
    try: { en: 'Press “Train” and wait until step 2000. Then switch the view to “How a sample is made”. Repeat with the eight groups.', zh: '按「開始訓練」，等到第 2000 步。接著把檢視切換成「樣本如何產生」。再用八個群重複一次。' },
    observe: { en: 'The autoregressive model is right from the start, because here it only has to count. After training, the VAE of this toy leaves the most points between the groups, which resembles a blurred picture. The percentages belong to these small networks and settings, not to the families. The second view (green: random start, orange: finished sample) shows the price: the VAE and the GAN jump from noise to data in one pass, the diffusion model walks there in 50.', zh: '自迴歸模型一開始就是對的，因為它在這裡只需要計數。訓練之後，這個玩具實驗中的 VAE 有最多的點落在群與群之間，類似模糊的影像。這些百分比只屬於這幾個小網路與這組設定，不代表整個家族。第二種檢視（綠點：隨機起點；橘點：完成的樣本）則顯示代價：VAE 與 GAN 只用一次網路計算就從雜訊跳到資料，擴散模型則要走 50 步。' },
    panels: [
      { id: 'ar', span: 3, spanM: 6, ratio: 1, label: { en: 'Autoregressive model', zh: '自迴歸模型' }, caption: { en: '<b>Autoregressive.</b> First $x_1$, then $x_2$ given $x_1$. 2 steps.', zh: '<b>自迴歸。</b>先抽 $x_1$，再依 $x_1$ 抽 $x_2$。2 步。' } },
      { id: 'vae', span: 3, spanM: 6, ratio: 1, label: { en: 'VAE', zh: 'VAE' }, caption: { en: '<b>VAE.</b> Draw $z$, decode once. 1 pass.', zh: '<b>VAE。</b>抽取 $z$，解碼一次。1 次計算。' } },
      { id: 'gan', span: 3, spanM: 6, ratio: 1, label: { en: 'GAN', zh: 'GAN' }, caption: { en: '<b>GAN.</b> Draw $z$, generate once. 1 pass.', zh: '<b>GAN。</b>抽取 $z$，生成一次。1 次計算。' } },
      { id: 'dm', span: 3, spanM: 6, ratio: 1, label: { en: 'Diffusion model', zh: '擴散模型' }, caption: { en: '<b>Diffusion.</b> Start from noise, denoise. 50 passes.', zh: '<b>擴散。</b>從雜訊出發逐步去噪。50 次計算。' } }
    ],
    controls: [
      { id: 'view', type: 'select', label: { en: 'View', zh: '檢視' }, value: 'pts', options: [{ value: 'pts', label: { en: 'Samples on top of the data', zh: '樣本疊在資料上' } }, { value: 'how', label: { en: 'How a sample is made', zh: '樣本如何產生' } }] },
      { id: 'kind', type: 'select', label: { en: 'Data', zh: '資料' }, value: 'five', onChange: fresh, options: [{ value: 'five', label: { en: 'Five groups', zh: '五個群' } }, { value: 'eight', label: { en: 'Eight groups in a circle', zh: '排成一圈的八個群' } }] },
      { id: 'seed', type: 'select', label: { en: 'Random start', zh: '隨機起點' }, value: 1, onChange: fresh, options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      { id: 'go', type: 'button', primary: true, label: { en: 'Train', zh: '開始訓練' }, onClick: function (d) { if (d.running()) return d.stop(); if (d.state.N.t >= STEPS) fresh(d); d.every(30, function () { for (var i = 0; i < TICK; i++) M.train(d.state.N); return d.state.N.t < STEPS; }); } }
    ],
    init: fresh,
    readouts: [{ id: 't', label: { en: 'Training step', zh: '訓練步數' } }, { id: 'ar', label: { en: 'Autoregressive: on a group', zh: '自迴歸：落在群上' } }, { id: 'vae', label: { en: 'VAE: on a group', zh: 'VAE：落在群上' } }, { id: 'gan', label: { en: 'GAN: on a group', zh: 'GAN：落在群上' } }, { id: 'dm', label: { en: 'Diffusion: on a group', zh: '擴散：落在群上' } }],
    draw: function (d) {
      var N = d.state.N, C = d.colors, how = d.v.view === 'how', slot = Math.floor(N.t / 100), Q = d.memo('s', [d.state.id, slot], function () { return M.draws(N, 300); }), P = how && d.memo('p', [d.state.id, slot], function () { return M.paths(N, 9); }), L = 3;
      ['ar', 'vae', 'gan', 'dm'].forEach(function (id) {
        var p = d.panels[id], c = p.ctx, k = p.w / (2 * L), X = function (v) { return p.w / 2 + k * CV.clamp(v, -L + .06, L - .06); }, Y = function (v) { return p.h / 2 - k * CV.clamp(v, -L + .06, L - .06); }, i, y = Q[id];
        c.fillStyle = C.panel; c.fillRect(0, 0, p.w, p.h); c.fillStyle = C.c1; c.globalAlpha = how ? .22 : .35; for (i = 0; i < 400; i++) c.fillRect(X(N.X[2 * i]) - 1, Y(N.X[2 * i + 1]) - 1, 2.2, 2.2); c.globalAlpha = 1;
        if (!how) { c.fillStyle = C.c2; c.globalAlpha = .8; for (i = 0; i < 300; i++) { c.beginPath(); c.arc(X(y[2 * i]), Y(y[2 * i + 1]), 1.7, 0, 7); c.fill(); } c.globalAlpha = 1; }
        else for (i = 0; i < 9; i++) {
          var a, b; if (id === 'dm') { c.strokeStyle = C.ink3; c.lineWidth = 1; c.beginPath(); P.forEach(function (s, t) { t ? c.lineTo(X(s[2 * i]), Y(s[2 * i + 1])) : c.moveTo(X(s[2 * i]), Y(s[2 * i + 1])); }); c.stroke(); a = [P[0][2 * i], P[0][2 * i + 1]]; b = [P[T][2 * i], P[T][2 * i + 1]]; }
          else { b = [y[2 * i], y[2 * i + 1]]; a = id === 'ar' ? [b[0], -L + .1] : [Q.z[2 * i], Q.z[2 * i + 1]]; D.line(c, X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), C.ink3, 1); }
          D.dot(c, X(a[0]), Y(a[1]), 2.6, C.c3, false); D.dot(c, X(b[0]), Y(b[1]), 3.4, C.c2, false);
        }
        var J = M.judge(y, d.v.kind); d.out(id, d.t({ en: CV.fix(100 * J.good, 0) + '%, ' + J.modes + ' of ' + J.of + ' groups', zh: CV.fix(100 * J.good, 0) + '%，' + J.modes + '/' + J.of + ' 群' }));
      });
      d.out('t', String(N.t));
    }
  });
})();
