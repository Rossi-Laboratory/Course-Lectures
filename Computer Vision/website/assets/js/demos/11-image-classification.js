/* Chapter 11, Image Classification: interactive figures.
   Every number is computed here, in double precision unless a control says otherwise. Networks are tiny toys. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var sig = function (z) { return 1 / (1 + Math.exp(-z)); };
  var ACT = {
    tanh: [Math.tanh, function (a) { return 1 - a * a; }],
    sigmoid: [sig, function (a) { return a * (1 - a); }],
    relu: [function (z) { return z > 0 ? z : 0; }, function (a) { return a > 0 ? 1 : 0; }]
  };
  var ACT_OPTS = [{ value: 'tanh', label: { en: 'tanh', zh: 'tanh' } }, { value: 'relu', label: 'ReLU' }, { value: 'sigmoid', label: { en: 'sigmoid', zh: 'sigmoid 函數' } }];
  function pow10(v) { return { en: '1e' + String(v).replace('-', '−'), zh: '1e' + String(v).replace('-', '−') }; }
  function box(c, x, y, w, h, fill, stroke, lw) { c.save(); if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.strokeRect(x, y, w, h); } c.restore(); }
  function disc(c, x, y, r, fill, stroke, lw) { c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = lw || 1.5; c.stroke(); c.restore(); }

  /* ───────────────────────────── a small fully connected network, sigmoid output, cross-entropy ───────────────────────────── */
  function Net(sizes, act, weight) {
    this.n = sizes; this.f = ACT[act][0]; this.df = ACT[act][1]; this.W = []; this.b = []; this.a = [new Float64Array(sizes[0])]; this.d = [null];
    for (var l = 1; l < sizes.length; l++) {
      var w = new Float64Array(sizes[l] * sizes[l - 1]); for (var i = 0; i < w.length; i++) w[i] = weight(sizes[l - 1], l);
      this.W[l] = w; this.b[l] = new Float64Array(sizes[l]); this.a[l] = new Float64Array(sizes[l]); this.d[l] = new Float64Array(sizes[l]);
    }
  }
  Net.prototype.run = function (x, y) {
    var A = this.a, L = this.n.length - 1, f = this.f; A[0][0] = x; A[0][1] = y;
    for (var l = 1; l <= L; l++) { var n = A[l - 1].length, p = A[l - 1], o = A[l], w = this.W[l], b = this.b[l]; for (var i = 0; i < o.length; i++) { var z = b[i]; for (var j = 0; j < n; j++) z += w[i * n + j] * p[j]; o[i] = l === L ? sig(z) : f(z); } }
    return A[L][0];
  };
  /* one gradient step on the examples idx[from … to − 1] of P; lam multiplies the weights directly (λ/m) */
  Net.prototype.step = function (P, idx, from, to, lr, lam) {
    var L = this.n.length - 1, A = this.a, E = this.d, W = this.W, df = this.df, G = this.g || (this.g = W.map(function (w, l) { return l ? [new Float64Array(w.length), new Float64Array(w.length)] : null; })), l, i, j, k, n, m = to - from;
    for (l = 1; l <= L; l++) { G[l][0].fill(0); G[l][1].fill(0); }
    for (k = from; k < to; k++) {
      var p = P[idx[k]]; E[L][0] = this.run(p[0], p[1]) - p[2];
      for (l = L - 1; l > 0; l--) { var up = W[l + 1], e = E[l + 1], a = A[l]; n = a.length; for (j = 0; j < n; j++) { var s = 0; for (i = 0; i < e.length; i++) s += up[i * n + j] * e[i]; E[l][j] = s * df(a[j]); } }
      for (l = 1; l <= L; l++) { var q = A[l - 1], g = G[l][0], h = G[l][1], t = E[l]; n = q.length; for (i = 0; i < t.length; i++) { h[i] += t[i]; for (j = 0; j < n; j++) g[i * n + j] += t[i] * q[j]; } }
    }
    for (l = 1; l <= L; l++) { var w = W[l], b = this.b[l]; for (k = 0; k < w.length; k++) w[k] -= lr * (G[l][0][k] / m + lam * w[k]); for (k = 0; k < b.length; k++) b[k] -= lr * G[l][1][k] / m; }
  };
  Net.prototype.loss = function (P) { var s = 0, ok = 0, self = this; P.forEach(function (p) { var h = CV.clamp(self.run(p[0], p[1]), 1e-12, 1 - 1e-12); s -= p[2] ? Math.log(h) : Math.log(1 - h); if ((h > .5) === !!p[2]) ok++; }); return [s / P.length, ok / P.length]; };

  /* two-class points in [-1, 1]²: [x, y, label] */
  function points(kind, n, noise, seed) {
    var r = CV.rng(seed), P = [];
    for (var i = 0; i < n; i++) {
      var c = i % 2, x, y, t;
      if (kind === 'circle') { t = r.range(0, 2 * Math.PI); var q = c ? r.range(0, .42) : r.range(.6, .92); x = q * Math.cos(t); y = q * Math.sin(t); }
      else if (kind === 'xor') { x = r.range(.08, .9) * (r() < .5 ? -1 : 1); y = r.range(.08, .9) * (x > 0 ? 1 : -1) * (c ? 1 : -1); }
      else if (kind === 'moons') { t = r.range(0, Math.PI); x = c ? .45 * Math.cos(t) * 1.2 - .27 : .27 - .54 * Math.cos(t); y = c ? .55 * Math.sin(t) - .1 : .1 - .55 * Math.sin(t); }
      else { t = Math.sqrt(r.range(.02, 1)) * 1.6 * 2 * Math.PI * .75; x = t / 8.2 * Math.cos(t + c * Math.PI); y = t / 8.2 * Math.sin(t + c * Math.PI); }
      P.push([CV.clamp(x + r.normal(0, noise), -1, 1), CV.clamp(y + r.normal(0, noise), -1, 1), c]);
    }
    return P;
  }
  function field(c, net, x, y, w, h, n, unit) {
    var im = CV.img(n, n, function (i, j) { var v = net.run((i + .5) / n * 2 - 1, 1 - (j + .5) / n * 2); return 2 * v - 1; });
    D.image(c, im, x, y, w, h, { min: -1.25, max: 1.25, cmap: 'div', smooth: true });
  }
  /* class 1: orange disc, class 0: blue square, so colour is not the only cue */
  function marks(c, P, X, Y, C, hollow) {
    P.forEach(function (p) { var x = X(p[0]), y = Y(p[1]), col = p[2] ? C.c2 : C.c1; if (p[2]) disc(c, x, y, 3.6, col, C.paper, 1.4); else { box(c, x - 3.2, y - 3.2, 6.4, 6.4, col, C.paper, 1.4); } });
  }

  /* ───────────────────────────── 1. softmax and cross-entropy ───────────────────────────── */
  var CLS = [{ en: 'pedestrian', zh: '行人' }, { en: 'car', zh: '汽車' }, { en: 'motorcycle', zh: '機車' }, { en: 'truck', zh: '卡車' }];
  reg('cls-softmax', {
    title: { en: 'From scores to probabilities to a loss', zh: '從分數到機率，再到損失' },
    try: { en: 'Raise the score of the true class and watch the loss. Then add the same constant to all four scores with the shift slider.', zh: '提高真實類別的分數，觀察損失。接著用平移滑桿把四個分數加上同一個常數。' },
    observe: { en: 'The loss depends only on the probability of the true class. A common shift changes no probability, because softmax sees only differences between scores. The gradient is negative for the true class and positive for all others, and the four entries add up to zero.', zh: '損失只取決於真實類別的機率。所有分數一起平移時，機率完全不變，因為 softmax 只看分數之間的差。真實類別的梯度為負，其他類別皆為正，四個值相加為零。' },
    panels: [
      { id: 'p', span: 6, height: function () { return 240; }, label: { en: 'Softmax probabilities of four classes', zh: '四個類別的 softmax 機率' }, caption: { en: 'Probabilities. The outlined bar is the true class.', zh: '機率。加外框的長條是真實類別。' } },
      { id: 'g', span: 6, height: function () { return 240; }, label: { en: 'Gradient of the loss with respect to each score', zh: '損失對各分數的梯度' }, caption: { en: 'Gradient $\\partial\\ell/\\partial z_k=\\hat y_k-y_k$.', zh: '梯度 $\\partial\\ell/\\partial z_k=\\hat y_k-y_k$。' } }
    ],
    controls: [
      { id: 'z0', type: 'range', label: { en: 'Score: pedestrian', zh: '分數：行人' }, min: -4, max: 6, step: .1, value: 1.3 }, { id: 'z1', type: 'range', label: { en: 'Score: car', zh: '分數：汽車' }, min: -4, max: 6, step: .1, value: 2.1 },
      { id: 'z2', type: 'range', label: { en: 'Score: motorcycle', zh: '分數：機車' }, min: -4, max: 6, step: .1, value: 2.2 }, { id: 'z3', type: 'range', label: { en: 'Score: truck', zh: '分數：卡車' }, min: -4, max: 6, step: .1, value: .7 },
      { id: 's', type: 'range', label: { en: 'Shift all scores by', zh: '所有分數平移' }, min: -10, max: 10, step: 1, value: 0 },
      { id: 'y', type: 'select', label: { en: 'True class', zh: '真實類別' }, value: 1, options: CLS.map(function (c, i) { return { value: i, label: c }; }) }
    ],
    readouts: [{ id: 'py', label: { en: 'Probability of the true class', zh: '真實類別的機率' } }, { id: 'l', label: { en: 'Loss −log p', zh: '損失 −log p' } }, { id: 'w', label: { en: 'Predicted class', zh: '預測類別' } }, { id: 'sum', label: { en: 'Sum of the probabilities', zh: '機率總和' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, z = [v.z0, v.z1, v.z2, v.z3].map(function (q) { return q + v.s; }), top = Math.max.apply(null, z), e = z.map(function (q) { return Math.exp(q - top); }), s = e.reduce(function (a, b) { return a + b; }, 0), p = e.map(function (q) { return q / s; });
      var rows = function (id, val, lo, hi, f) {
        var q = d.panels[id], c = q.ctx, lab = 92, x0 = lab, w = q.w - lab - 52, hh = (q.h - 10) / 4, X = function (t) { return x0 + (t - lo) / (hi - lo) * w; }, zero = X(0);
        val.forEach(function (t, i) { var y = 5 + i * hh, a = Math.min(zero, X(t)), b = Math.max(zero, X(t)); D.text(c, CLS[i], lab - 10, y + hh / 2, { align: 'right', base: 'middle', size: 13 }); box(c, x0, y + hh * .2, w, hh * .6, C.panel); box(c, a, y + hh * .2, Math.max(1, b - a), hh * .6, t < 0 ? C.c1 : C.c2); if (i === v.y) box(c, x0, y + hh * .2, w, hh * .6, null, C.ink, 2); D.text(c, f(t), x0 + w + 6, y + hh / 2, { base: 'middle', size: 13 }); });
        D.line(c, zero, 4, zero, q.h - 4, C.ink3, 1);
      };
      rows('p', p, 0, 1, function (t) { return CV.fix(t, 3); }); rows('g', p.map(function (t, i) { return t - (i === v.y ? 1 : 0); }), -1, 1, function (t) { return CV.fix(t, 2); });
      d.out('py', CV.fix(p[v.y], 3)); d.out('l', CV.fix(Math.log(s) - (z[v.y] - top), 3)); d.out('w', CLS[p.indexOf(Math.max.apply(null, p))]); d.out('sum', CV.fix(p[0] + p[1] + p[2] + p[3], 3));
    }
  });

  /* ───────────────────────────── 2. backpropagation on a 2-2-1 network ───────────────────────────── */
  var W0 = { w11: .5, w12: -.3, w21: .2, w22: .4, b1: .1, b2: -.2, v1: .7, v2: -.5, c: .2 };
  function pass(x1, x2, y, w) {
    var o = {}; o.z1 = w.w11 * x1 + w.w12 * x2 + w.b1; o.z2 = w.w21 * x1 + w.w22 * x2 + w.b2; o.a1 = sig(o.z1); o.a2 = sig(o.z2); o.z = w.v1 * o.a1 + w.v2 * o.a2 + w.c; o.h = sig(o.z);
    o.l = -(y ? Math.log(o.h) : Math.log(1 - o.h)); o.d = o.h - y; o.d1 = w.v1 * o.d * o.a1 * (1 - o.a1); o.d2 = w.v2 * o.d * o.a2 * (1 - o.a2);
    o.g = { w11: o.d1 * x1, w12: o.d1 * x2, w21: o.d2 * x1, w22: o.d2 * x2, b1: o.d1, b2: o.d2, v1: o.d * o.a1, v2: o.d * o.a2, c: o.d }; return o;
  }
  var STAGE = [{ en: 'Start: only the input is known', zh: '起點：只知道輸入' }, { en: 'Forward: hidden layer', zh: '前向：隱藏層' }, { en: 'Forward: output and loss', zh: '前向：輸出與損失' }, { en: 'Backward: δ of the output', zh: '反向：輸出層的 δ' }, { en: 'Backward: δ of the hidden units', zh: '反向：隱藏單元的 δ' }, { en: 'Gradient of every weight', zh: '每個權重的梯度' }];
  reg('cls-backprop-graph', {
    title: { en: 'One example through a 2-2-1 network, forward and back', zh: '一筆資料在 2-2-1 網路中的前向與反向傳播' },
    try: { en: 'Press “Next step” until all gradients are shown. Then press “Update the weights” a few times and watch the loss.', zh: '反覆按「下一步」，直到顯示所有梯度。接著按幾次「更新權重」，觀察損失。' },
    observe: { en: 'The plain numbers are found from left to right, the orange ones from right to left. Each weight gradient is the product of the value at its left end (input) and the δ at its right end. The loss changes in the direction that the gradient predicts: it falls with every update at this learning rate.', zh: '一般顏色的數字由左往右求得，橘色數字由右往左求得。每個權重的梯度，等於它左端的值（輸入）乘以右端的 δ。損失依照梯度預測的方向改變：在這個學習率下，每次更新都會下降。' },
    panels: [{ id: 'net', span: 12, height: function (w) { return Math.max(330, Math.min(400, w * .5)); }, label: { en: 'Network with the numbers of the forward and backward pass', zh: '標有前向與反向數值的網路' }, caption: function (d) { return STAGE[d.state.k == null ? 2 : d.state.k]; } }],
    init: function (d) { d.state.k = 2; d.state.w = Object.assign({}, W0); d.state.n = 0; },
    controls: [
      { id: 'x1', type: 'range', label: { en: 'Input x₁', zh: '輸入 x₁' }, min: -2, max: 2, step: .1, value: 1 }, { id: 'x2', type: 'range', label: { en: 'Input x₂', zh: '輸入 x₂' }, min: -2, max: 2, step: .1, value: 2 },
      { id: 'v1', type: 'range', label: { en: 'Weight from a₁ to the output', zh: 'a₁ 到輸出的權重' }, min: -3, max: 3, step: .1, value: .7, onChange: function (d) { d.state.w.v1 = d.v.v1; } },
      { id: 'v2', type: 'range', label: { en: 'Weight from a₂ to the output', zh: 'a₂ 到輸出的權重' }, min: -3, max: 3, step: .1, value: -.5, onChange: function (d) { d.state.w.v2 = d.v.v2; } },
      { id: 'y', type: 'select', label: { en: 'Label y', zh: '標籤 y' }, value: 1, options: [{ value: 0, label: '0' }, { value: 1, label: '1' }] },
      { id: 'lr', type: 'range', label: { en: 'Learning rate', zh: '學習率' }, min: .1, max: 1, step: .1, value: .5 },
      { id: 'next', type: 'button', primary: true, label: { en: 'Next step', zh: '下一步' }, onClick: function (d) { d.state.k = (d.state.k + 1) % 6; } },
      { id: 'up', type: 'button', label: { en: 'Update the weights', zh: '更新權重' }, onClick: function (d) { var s = d.state, o = pass(d.v.x1, d.v.x2, d.v.y, s.w); Object.keys(s.w).forEach(function (k) { s.w[k] -= d.v.lr * o.g[k]; }); s.n++; s.k = 5; d.v.v1 = s.w.v1; d.v.v2 = s.w.v2; } }
    ],
    readouts: [{ id: 'h', label: { en: 'Output ŷ', zh: '輸出 ŷ' } }, { id: 'l', label: { en: 'Loss', zh: '損失' } }, { id: 'n', label: { en: 'Updates made', zh: '已更新次數' } }, { id: 'ck', label: { en: 'Largest gap to numerical gradient', zh: '與數值梯度的最大差距' } }],
    draw: function (d) {
      var v = d.v, s = d.state, k = s.k, w = s.w, o = pass(v.x1, v.x2, v.y, w), p = d.panels.net, c = p.ctx, C = d.colors, f = function (q) { return CV.fix(q, 3); }, small = p.w < 520, R = small ? 21 : 27, fs = small ? 11 : 13;
      var X = [R + 10, p.w * .47, p.w - R - (small ? 12 : 60)], Y = [p.h * .27, p.h * .76], yo = p.h * .515, node = { x1: [X[0], Y[0]], x2: [X[0], Y[1]], a1: [X[1], Y[0]], a2: [X[1], Y[1]], h: [X[2], yo] };
      var edge = function (a, b, key, t, on, off) {
        var A = node[a], B = node[b], g = o.g[key], hot = k >= 5; D.line(c, A[0] + R, A[1], B[0] - R, B[1], hot ? C.c2 : C.ink3, 1 + Math.min(5, 2.2 * Math.abs(w[key]))); var x = CV.lerp(A[0] + R, B[0] - R, t), y = CV.lerp(A[1], B[1], t) + off;
        D.text(c, CV.fix(w[key], 2), x, y, { align: 'center', size: fs, halo: true }); if (hot) D.text(c, f(g), x, y + 15, { align: 'center', size: fs, color: C.c2, bold: true, halo: true });
      };
      edge('x1', 'a1', 'w11', .5, 1, -6); edge('x2', 'a1', 'w12', .74, 1, -8); edge('x1', 'a2', 'w21', .74, 1, -2); edge('x2', 'a2', 'w22', .5, 1, -6); edge('a1', 'h', 'v1', .5, 1, -8); edge('a2', 'h', 'v2', .5, 1, -8);
      var put = function (id, name, val, on, fill) { var q = node[id]; disc(c, q[0], q[1], R, fill, C.ink, 1.6); D.text(c, name, q[0], q[1] - 4, { align: 'center', italic: true, size: 15 }); D.text(c, on ? val : '?', q[0], q[1] + 12, { align: 'center', size: fs }); };
      put('x1', 'x₁', CV.fix(v.x1, 1), true, C.c1Soft); put('x2', 'x₂', CV.fix(v.x2, 1), true, C.c1Soft); put('a1', 'a₁', f(o.a1), k >= 1, C.panel); put('a2', 'a₂', f(o.a2), k >= 1, C.panel); put('h', 'ŷ', f(o.h), k >= 2, C.c3Soft);
      var side = function (id, zz, bias, dl, kd) { var q = node[id], up = id !== 'a2', y = up ? q[1] - R - 36 : q[1] + R + 17; if (k >= (id === 'h' ? 2 : 1)) D.text(c, 'z = ' + f(zz), q[0], y, { align: 'center', size: fs }); D.text(c, 'b = ' + CV.fix(w[bias], 2) + (k >= 5 ? '   ' : ''), q[0], y + 15, { align: 'center', size: fs, color: C.ink2 }); if (k >= kd) D.text(c, 'δ = ' + f(dl), q[0], up ? y + 30 : y + 30, { align: 'center', size: fs, color: C.c2, bold: true }); };
      side('a1', o.z1, 'b1', o.d1, 4); side('a2', o.z2, 'b2', o.d2, 4); side('h', o.z, 'c', o.d, 3);
      if (k >= 2) D.text(c, { en: 'loss ' + f(o.l), zh: '損失 ' + f(o.l) }, X[2], yo + R + 20, { align: 'center', size: fs, bold: true });
      var gap = 0, e = 1e-5; Object.keys(w).forEach(function (q) { var a = Object.assign({}, w), b = Object.assign({}, w); a[q] += e; b[q] -= e; gap = Math.max(gap, Math.abs((pass(v.x1, v.x2, v.y, a).l - pass(v.x1, v.x2, v.y, b).l) / (2 * e) - o.g[q])); });
      d.out('h', f(o.h)); d.out('l', CV.fix(o.l, 4)); d.out('n', String(s.n)); d.out('ck', gap < 1e-8 ? { en: 'below 1e−8', zh: '小於 1e−8' } : gap.toExponential(1));
    }
  });

  /* ───────────────────────────── 3. gradient checking ───────────────────────────── */
  var KEYS = ['w11', 'w12', 'w21', 'w22', 'v1', 'v2'];
  function lossOnly(w, round) {
    var r = round || function (q) { return q; }, s = function (z) { return r(1 / r(1 + r(Math.exp(r(-z))))); };
    var a = s(r(r(r(w.w11) * 1) + r(r(w.w12) * 2) + r(w.b1))), b = s(r(r(r(w.w21) * 1) + r(r(w.w22) * 2) + r(w.b2))), h = s(r(r(r(w.v1) * a) + r(r(w.v2) * b) + r(w.c))); return r(-r(Math.log(h)));
  }
  reg('cls-grad-check', {
    title: { en: 'How small should ε be?', zh: 'ε 應該取多小？' },
    try: { en: 'Slide ε from large to small and follow the two marked points. Then tick the box that puts a bug into the backpropagation formula.', zh: '把 ε 由大往小移動，觀察兩條曲線上的標記點。接著勾選在反向傳播公式中放入錯誤的選項。' },
    observe: { en: 'On the right, both errors shrink with ε: slope 1 for the one-sided and slope 2 for the central difference. On the left, round-off takes over and the error grows again. With the bug, no choice of ε brings the error down, and that is how a gradient check finds it.', zh: '在右側，兩種誤差都隨 ε 縮小：單側差分的斜率是 1，中央差分是 2。在左側，捨入誤差成為主導，誤差再度上升。放入錯誤後，不論 ε 取多少，誤差都降不下來，梯度檢查就是這樣找出錯誤的。' },
    panels: [{ id: 'pl', span: 12, height: function (w) { return Math.max(300, Math.min(390, w * .5)); }, label: { en: 'Relative error of the numerical gradient against epsilon, log-log', zh: '數值梯度的相對誤差與 epsilon 的關係，雙對數座標' }, caption: { en: 'Relative error between the numerical gradient and the backpropagation gradient. Both axes are powers of ten.', zh: '數值梯度與反向傳播梯度之間的相對誤差。兩軸皆以 10 的次方表示。' } }],
    controls: [
      { id: 'e', type: 'range', label: { en: 'ε', zh: 'ε' }, min: -14, max: 0, step: .5, value: -4, format: function (q) { return { en: '10^' + CV.fix(q, 1), zh: '10^' + CV.fix(q, 1) }; } },
      { id: 'k', type: 'select', label: { en: 'Weight', zh: '權重' }, value: 'w12', options: [{ value: 'w11', label: 'W¹₁₁' }, { value: 'w12', label: 'W¹₁₂' }, { value: 'w21', label: 'W¹₂₁' }, { value: 'w22', label: 'W¹₂₂' }, { value: 'v1', label: 'W²₁' }, { value: 'v2', label: 'W²₂' }] },
      { id: 'pr', type: 'select', label: { en: 'Arithmetic', zh: '運算精度' }, value: 'd', options: [{ value: 'd', label: { en: '64-bit (double)', zh: '64 位元（雙精度）' } }, { value: 's', label: { en: '32-bit (single)', zh: '32 位元（單精度）' } }] },
      { id: 'bug', type: 'checkbox', label: { en: 'Bug: forget the factor a(1 − a) or a(l−1)', zh: '放入錯誤：漏乘 a(1 − a) 或 a(l−1)' }, value: false }
    ],
    readouts: [{ id: 'g', label: { en: 'Backpropagation', zh: '反向傳播' } }, { id: 'c', label: { en: 'Central difference', zh: '中央差分' } }, { id: 'o', label: { en: 'One-sided difference', zh: '單側差分' } }, { id: 'rc', label: { en: 'Relative error, central', zh: '相對誤差（中央）' } }, { id: 'ro', label: { en: 'Relative error, one-sided', zh: '相對誤差（單側）' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, o = pass(1, 2, 1, W0), rnd = v.pr === 's' ? Math.fround : null, g = o.g[v.k];
      if (v.bug) g = { w11: o.d1 / (o.a1 * (1 - o.a1)), w12: 2 * o.d1 / (o.a1 * (1 - o.a1)), w21: o.d2 / (o.a2 * (1 - o.a2)), w22: 2 * o.d2 / (o.a2 * (1 - o.a2)), v1: o.d, v2: o.d }[v.k];
      var J = function (t) { var w = Object.assign({}, W0); w[v.k] += t; return lossOnly(w, rnd); }, num = function (e) { return [(J(e) - J(-e)) / (2 * e), (J(e) - J(0)) / e]; }, rel = function (n) { return Math.abs(n - g) / Math.max(1e-300, Math.abs(n) + Math.abs(g)); };
      var x = [], c = [], s = []; for (var q = -14; q <= 0.001; q += .125) { var n = num(Math.pow(10, q)); x.push(q); c.push(Math.log10(Math.max(1e-14, rel(n[0])))); s.push(Math.log10(Math.max(1e-14, rel(n[1])))); }
      var p = d.panels.pl, T = function (t) { return '1e' + String(t).replace('-', '−'); }, pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-14, 0], ylim: [-14, .6], xticks: p.w < 480 ? [-12, -8, -4, 0] : [-14, -12, -10, -8, -6, -4, -2, 0], yticks: [-14, -12, -10, -8, -6, -4, -2, 0], xfmt: T, yfmt: T, xlabel: 'ε', ylabel: { en: 'relative error', zh: '相對誤差' }, series: [
        { type: 'vline', x: v.e, color: C.ink3, dash: true }, { type: 'line', x: x, y: s, color: C.c1, dash: [7, 3], label: { en: 'one-sided', zh: '單側差分' } }, { type: 'line', x: x, y: c, color: C.c2, width: 2.4, label: { en: 'central', zh: '中央差分' } }] });
      var N = num(Math.pow(10, v.e)), lg = function (t) { return Math.log10(Math.max(1e-14, rel(t))); }; D.dot(p.ctx, pl.X(v.e), pl.Y(lg(N[1])), 5, C.c1, C.paper); D.dot(p.ctx, pl.X(v.e), pl.Y(lg(N[0])), 6, C.c2, C.paper);
      var ex = function (t) { return t === 0 ? '0' : t.toExponential(1).replace(/-/g, '−'); }; d.out('g', CV.fix(g, 9)); d.out('c', CV.fix(N[0], 9)); d.out('o', CV.fix(N[1], 9)); d.out('rc', ex(rel(N[0]))); d.out('ro', ex(rel(N[1])));
    }
  });

  /* ───────────────────────────── 4. initialisation ───────────────────────────── */
  var INIT = { zero: function () { return 0; }, const: function () { return .4; }, small: null, xavier: null, big: null };
  reg('cls-init-symmetry', {
    title: { en: 'Four hidden units, five ways to start', zh: '四個隱藏單元，五種起始方式' },
    try: { en: 'Start with equal weights, move the step slider to the end, and count the different units. Then choose zeros, and after that the scaled random start.', zh: '先用相同的權重起始，把步數滑桿移到最右邊，數一數有幾個不同的單元。接著選擇全零，再選擇依尺度調整的隨機起始。' },
    observe: { en: 'From equal weights the four paths lie exactly on top of each other: four units do the work of one, and the four-quadrant problem stays unsolved. From zeros the hidden weights do not move at all. From random weights the paths separate and the loss can fall. Very large random weights start with a high loss, because tanh is saturated.', zh: '從相同的權重出發，四條路徑完全重疊：四個單元只做了一個單元的事，因此四象限問題無法解決。從全零出發，隱藏層權重完全不動。從隨機權重出發，路徑會分開，損失才能下降。隨機權重過大時，tanh 進入飽和區，一開始損失就很高。' },
    panels: [
      { id: 'w', span: 4, ratio: 1, label: { en: 'Paths of the incoming weights of each hidden unit', zh: '各隱藏單元輸入權重的路徑' }, caption: { en: 'Weights (w₁, w₂) of each hidden unit. Ring: start. Dot: now.', zh: '各隱藏單元的權重 (w₁, w₂)。圓圈：起點。圓點：目前位置。' } },
      { id: 'l', span: 4, ratio: 1, label: { en: 'Training loss against step', zh: '訓練損失隨步數的變化' }, caption: { en: 'Training loss. Dashed: log 2, the loss of guessing 0.5.', zh: '訓練損失。虛線：log 2，即一律猜 0.5 的損失。' } },
      { id: 'f', span: 4, ratio: 1, label: { en: 'Output of the network over the input plane', zh: '網路在輸入平面上的輸出' }, caption: { en: 'Network output. Class 1: discs. Class 0: squares.', zh: '網路輸出。類別 1：圓點。類別 0：方塊。' } }
    ],
    controls: [
      { id: 'i', type: 'select', label: { en: 'Initial weights', zh: '初始權重' }, value: 'const', options: [{ value: 'const', label: { en: 'All equal to 0.4', zh: '全部等於 0.4' } }, { value: 'zero', label: { en: 'All zero', zh: '全部為零' } }, { value: 'small', label: { en: 'Random, very small (0.01)', zh: '隨機，非常小（0.01）' } }, { value: 'xavier', label: { en: 'Random, scaled 1/√n', zh: '隨機，依 1/√n 調整' } }, { value: 'big', label: { en: 'Random, very large (12)', zh: '隨機，非常大（12）' } }] },
      { id: 't', type: 'range', label: { en: 'Gradient step', zh: '梯度步數' }, min: 0, max: 600, step: 10, value: 600 },
      { id: 's', type: 'range', label: { en: 'Random seed', zh: '隨機種子' }, min: 1, max: 8, step: 1, value: 1 }
    ],
    readouts: [{ id: 'u', label: { en: 'Different hidden units', zh: '不同的隱藏單元數' } }, { id: 'l', label: { en: 'Training loss', zh: '訓練損失' } }, { id: 'a', label: { en: 'Training accuracy', zh: '訓練準確率' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, P = d.memo('P', [], function () { return points('xor', 80, .02, 4); }), all = P.map(function (_, i) { return i; }), H = 4;
      var run = d.memo('run', [v.i, v.s], function () {
        var r = CV.rng(v.s * 13), sd = { small: 0, xavier: 1, big: 12 }[v.i], net = new Net([2, H, 1], 'tanh', INIT[v.i] || function (n) { return r.normal(0, v.i === 'small' ? .01 : v.i === 'big' ? 12 : 1 / Math.sqrt(n)); }), path = [], loss = [], snap = [];
        for (var t = 0; t <= 600; t++) { if (t % 10 === 0) { path.push(Array.from(net.W[1])); loss.push(net.loss(P)); snap.push([net.W[1].slice(), net.W[2].slice(), net.b[1].slice(), net.b[2].slice()]); } net.step(P, all, 0, all.length, .5, 0); }
        return { path: path, loss: loss, snap: snap, net: net };
      }), k = Math.round(v.t / 10), S = run.snap[k], net = run.net; net.W[1] = S[0]; net.W[2] = S[1]; net.b[1] = S[2]; net.b[2] = S[3];
      var m = 1; run.path.forEach(function (q) { q.forEach(function (z) { m = Math.max(m, Math.abs(z)); }); }); m *= 1.12;
      var p = d.panels.w, pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-m, m], ylim: [-m, m], equal: true, xlabel: 'w₁', ylabel: 'w₂', series: [] }), col = [C.c1, C.c2, C.c3, C.c4], i;
      for (i = H - 1; i >= 0; i--) { var c = p.ctx; c.save(); c.strokeStyle = col[i]; c.lineWidth = 1.5 + 1.8 * i; c.beginPath(); for (var t = 0; t <= k; t++) { var q = run.path[t]; c[t ? 'lineTo' : 'moveTo'](pl.X(q[2 * i]), pl.Y(q[2 * i + 1])); } c.stroke(); c.restore(); }
      for (i = H - 1; i >= 0; i--) { var a = run.path[0], b = run.path[k]; disc(p.ctx, pl.X(a[2 * i]), pl.Y(a[2 * i + 1]), 4 + 2 * i, 'transparent', col[i], 1.6); disc(p.ctx, pl.X(b[2 * i]), pl.Y(b[2 * i + 1]), 3.5 + 1.6 * i, col[i], C.paper, 1); }
      var xs = [], ys = []; run.loss.forEach(function (q, j) { xs.push(j * 10); ys.push(q[0]); }); var top = Math.max(1, ys[0], ys[1]) * 1.08; p = d.panels.l;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 600], ylim: [0, top], xlabel: { en: 'step', zh: '步數' }, ylabel: { en: 'loss', zh: '損失' }, series: [{ type: 'hline', y: Math.LN2, color: C.ink3, dash: true, label: 'log 2' }, { type: 'line', x: xs, y: ys, color: C.c1 }, { type: 'scatter', x: [v.t], y: [ys[k]], color: C.c2, r: 6 }] });
      p = d.panels.f; field(p.ctx, net, 0, 0, p.w, p.h, 40); marks(p.ctx, P, function (x) { return (x + 1) / 2 * p.w; }, function (y) { return (1 - y) / 2 * p.h; }, C);
      var U = []; for (i = 0; i < H; i++) { var key = [net.W[1][2 * i], net.W[1][2 * i + 1], net.b[1][i]]; if (!U.some(function (z) { return Math.abs(z[0] - key[0]) + Math.abs(z[1] - key[1]) + Math.abs(z[2] - key[2]) < 1e-6; })) U.push(key); }
      d.out('u', U.length + ' / 4'); d.out('l', CV.fix(run.loss[k][0], 3)); d.out('a', CV.fix(100 * run.loss[k][1], 0) + ' %');
    }
  });

  /* ───────────────────────────── 5. training a multilayer perceptron ───────────────────────────── */
  reg('cls-mlp-train', {
    title: { en: 'Train a small network on two-class points', zh: '在二類別點資料上訓練小型網路' },
    try: { en: 'Press “Play training”. Afterwards set the hidden units to 1, then to 12, and compare the boundary. Switch to the spiral with two hidden layers.', zh: '按「播放訓練」。之後把隱藏單元數設為 1，再設為 12，比較決策邊界。也可以改用螺旋資料與兩個隱藏層。' },
    observe: { en: 'One hidden unit can only cut the plane along one line. More units bend the boundary around the inner class. The small pictures show what the units of the first hidden layer compute: each is a soft step across a line, and the output combines them.', zh: '一個隱藏單元只能沿一條直線切開平面；單元變多，邊界就能彎曲並包住內側的類別。小圖顯示第一個隱藏層各單元算出的內容：每個都是橫跨一條直線的平緩階梯，輸出層再把它們組合起來。' },
    panels: [
      { id: 'f', span: 5, ratio: 1, label: { en: 'Decision map of the network with the training points', zh: '網路的決策圖與訓練點' }, caption: { en: 'Output over the plane, with the training points. Between the two colours, ŷ is near 0.5.', zh: '平面上各點的輸出與訓練資料。兩種顏色交界處，ŷ 接近 0.5。' } },
      { id: 'l', span: 7, height: function (w) { return Math.max(250, Math.min(330, w * .6)); }, label: { en: 'Training and validation loss against epoch', zh: '訓練與驗證損失隨回合的變化' }, caption: { en: 'Loss over all points, measured every five epochs.', zh: '每五個回合，在全部資料點上計算一次的損失。' } },
      { id: 'h', span: 12, height: function (w) { return w < 560 ? w / 6 * 2 + 4 : w / 12 + 2; }, label: { en: 'Output of each unit of the first hidden layer', zh: '第一個隱藏層各單元的輸出' }, caption: { en: 'Units of the first hidden layer, over the same plane.', zh: '第一個隱藏層的各單元，定義在同一個平面上。' } }
    ],
    controls: [
      { id: 'data', type: 'select', label: { en: 'Data', zh: '資料' }, value: 'circle', options: [{ value: 'circle', label: { en: 'Disc in a ring', zh: '圓環中的圓盤' } }, { value: 'moons', label: { en: 'Two moons', zh: '雙月形' } }, { value: 'xor', label: { en: 'Four quadrants', zh: '四象限' } }, { value: 'spiral', label: { en: 'Spiral', zh: '螺旋' } }] },
      { id: 'H', type: 'range', label: { en: 'Hidden units per layer', zh: '每層隱藏單元數' }, min: 1, max: 12, step: 1, value: 6 },
      { id: 'L', type: 'select', label: { en: 'Hidden layers', zh: '隱藏層數' }, value: 1, options: [{ value: 1, label: '1' }, { value: 2, label: '2' }] },
      { id: 'act', type: 'select', label: { en: 'Activation', zh: '活化函數' }, value: 'tanh', options: ACT_OPTS },
      { id: 'lr', type: 'range', label: { en: 'Learning rate', zh: '學習率' }, min: -2.5, max: 1, step: .25, value: -.5, format: function (q) { return CV.fmt(Math.pow(10, q), 2); } },
      { id: 'lam', type: 'select', label: { en: 'Weight decay λ/m', zh: '權重衰減 λ/m' }, value: 0, options: [{ value: 0, label: '0' }, { value: .001, label: '0.001' }, { value: .01, label: '0.01' }, { value: .05, label: '0.05' }] },
      { id: 'B', type: 'select', label: { en: 'Batch size', zh: '批次大小' }, value: 10, options: [{ value: 1, label: '1' }, { value: 10, label: '10' }, { value: 100, label: { en: '100 (all data)', zh: '100（全部資料）' } }] },
      { id: 'noise', type: 'range', label: { en: 'Noise in the points', zh: '資料點的雜訊' }, min: 0, max: .25, step: .05, value: .05 },
      { id: 'ep', type: 'range', label: { en: 'Epoch', zh: '回合' }, min: 0, max: 400, step: 5, value: 200, onChange: function (d) { d.stop(); } },
      { id: 'play', type: 'button', primary: true, label: { en: 'Play training', zh: '播放訓練' }, onClick: function (d) { if (d.running()) return d.stop(); d.v.ep = 0; d.every(60, function (q) { q.set('ep', Math.min(400, q.v.ep + 5)); return q.v.ep < 400; }); } }
    ],
    readouts: [{ id: 'tr', label: { en: 'Training loss', zh: '訓練損失' } }, { id: 'va', label: { en: 'Validation loss', zh: '驗證損失' } }, { id: 'ac', label: { en: 'Validation accuracy', zh: '驗證準確率' } }, { id: 'n', label: { en: 'Weights and biases', zh: '權重與偏值個數' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, key = [v.data, v.H, v.L, v.act, v.lr, v.lam, v.B, v.noise].join('|'), s = d.state.run;
      var P = d.memo('P', [v.data, v.noise], function () { return points(v.data, 100, v.noise, 7); }), Q = d.memo('Q', [v.data, v.noise], function () { return points(v.data, 200, v.noise, 99); });
      if (!s || s.key !== key || s.ep > v.ep) {
        var r = CV.rng(5), g = v.act === 'relu' ? 2 : 1, sizes = v.L === 2 ? [2, v.H, v.H, 1] : [2, v.H, 1];
        s = d.state.run = { key: key, ep: 0, r: r, net: new Net(sizes, v.act, function (n) { return r.normal(0, Math.sqrt(g / n) * (v.act === 'sigmoid' ? 3 : 1.4)); }), tr: [], va: [] }; s.tr.push(s.net.loss(P)); s.va.push(s.net.loss(Q)); s.ord = P.map(function (_, i) { return i; });
      }
      var ord = s.ord, lr = Math.pow(10, v.lr);
      while (s.ep < v.ep) { for (var i = ord.length - 1; i > 0; i--) { var j = Math.floor(s.r() * (i + 1)), t = ord[i]; ord[i] = ord[j]; ord[j] = t; } for (i = 0; i < ord.length; i += v.B) s.net.step(P, ord, i, i + v.B, lr, v.lam); s.ep++; if (s.ep % 5 === 0) { s.tr.push(s.net.loss(P)); s.va.push(s.net.loss(Q)); } }
      var p = d.panels.f; field(p.ctx, s.net, 0, 0, p.w, p.h, 56); marks(p.ctx, P, function (x) { return (x + 1) / 2 * p.w; }, function (y) { return (1 - y) / 2 * p.h; }, C);
      p = d.panels.l; var now = s.tr.length - 1, xs = s.tr.map(function (_, i) { return 5 * i; }), a = s.tr.map(function (q) { return q[0]; }), b = s.va.map(function (q) { return q[0]; }), top = Math.min(2, Math.max(.8, Math.max.apply(null, a.concat(b)) * 1.05));
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 400], ylim: [0, top], xlabel: { en: 'epoch', zh: '回合' }, ylabel: { en: 'loss', zh: '損失' }, series: [{ type: 'line', x: xs, y: a, color: C.c1, label: { en: 'training', zh: '訓練' } }, { type: 'line', x: xs, y: b, color: C.c2, dash: [6, 3], label: { en: 'validation', zh: '驗證' } }] });
      p = d.panels.h; var per = p.w < 560 ? 6 : 12, u = p.w / per, n = 22, W = s.net.W[1], bb = s.net.b[1], act = ACT[v.act][0];
      for (var k = 0; k < v.H; k++) { var im = CV.img(n, n, function (x, y) { return act(W[2 * k] * ((x + .5) / n * 2 - 1) + W[2 * k + 1] * (1 - (y + .5) / n * 2) + bb[k]); }), X = (k % per) * u + 2, Y = Math.floor(k / per) * u + 2; D.image(p.ctx, im, X, Y, u - 4, u - 4, { range: 'auto', cmap: 'blue', smooth: true }); box(p.ctx, X, Y, u - 4, u - 4, null, C.ruleStrong, 1); }
      d.out('tr', CV.fix(a[now], 3)); d.out('va', CV.fix(b[now], 3)); d.out('ac', CV.fix(100 * s.va[now][1], 1) + ' %'); d.out('n', String(s.net.W.reduce(function (t, w, l) { return t + (l ? w.length + s.net.b[l].length : 0); }, 0)));
    }
  });

  /* ───────────────────────────── 6. polynomial ridge regression ───────────────────────────── */
  var truth = function (x) { return .55 * Math.sin(3.1 * x + .4) + .35 * x; }, NOISE = .18, FLOOR = 1e-9;
  function sample(n, seed) { var r = CV.rng(seed), a = []; for (var i = 0; i < n; i++) { var x = r.range(-1, 1); a.push([x, truth(x) + r.normal(0, NOISE)]); } return a; }
  function ridge(P, deg, lam) {   // minimises (1/2m)·Σ(h − y)² + (λ/2m)·Σ_{j≥1} θ_j², by solving (XᵀX + λD)θ = Xᵀy
    var n = deg + 1, A = CV.mat.zeros(n, n), b = [], i, j; for (i = 0; i < n; i++) b.push(0);
    P.forEach(function (p) { var f = [1]; for (i = 1; i < n; i++) f.push(f[i - 1] * p[0]); for (i = 0; i < n; i++) { b[i] += f[i] * p[1]; for (j = 0; j < n; j++) A[i][j] += f[i] * f[j]; } });
    for (i = 0; i < n; i++) A[i][i] += i ? Math.max(lam, FLOOR) : 1e-12;
    return CV.mat.solve(A, b) || b.map(function () { return 0; });
  }
  var hyp = function (th, x) { var s = 0; for (var i = th.length - 1; i >= 0; i--) s = s * x + th[i]; return s; }, err = function (th, P) { var s = 0; P.forEach(function (p) { var e = hyp(th, p[0]) - p[1]; s += e * e; }); return s / (2 * P.length); };
  reg('cls-poly-ridge', {
    title: { en: 'Underfitting and overfitting with real ridge regression', zh: '以真正的脊迴歸觀察欠擬合與過擬合' },
    try: { en: 'Move the degree from 1 to 12 and read both errors. At degree 12, raise λ and look at “Error against λ”. Then set λ back to zero and increase the training size instead.', zh: '把次數從 1 調到 12，讀取兩個誤差。在 12 次時提高 λ，並查看「誤差與 λ」。接著把 λ 調回零，改為增加訓練資料。' },
    observe: { en: 'The training error only falls with the degree, while the validation error falls and then rises. λ turns the same picture round: small λ overfits, large λ underfits. More data closes the gap of a flexible model but hardly helps a straight line.', zh: '訓練誤差隨次數一路下降，驗證誤差則先降後升。λ 的圖形方向相反：λ 小時過擬合，λ 大時欠擬合。增加資料能縮小高彈性模型的差距，對直線則幾乎沒有幫助。' },
    panels: [
      { id: 'fit', span: 6, ratio: .8, label: { en: 'Training points and the fitted polynomial', zh: '訓練點與擬合的多項式' }, caption: { en: 'Discs: training points. Dashed: the true curve. Solid: the fit.', zh: '圓點：訓練資料。虛線：真實曲線。實線：擬合結果。' } },
      { id: 'cv', span: 6, ratio: .8, label: { en: 'Training and validation error', zh: '訓練與驗證誤差' }, caption: function (d) { return { deg: { en: 'Errors against the degree, at the chosen λ and training size. Median of 41 training sets.', zh: '在所選 λ 與訓練資料量之下，誤差隨次數的變化。取 41 組訓練資料的中位數。' }, lam: { en: 'Errors against λ, at the chosen degree and training size. Median of 41 training sets.', zh: '在所選次數與訓練資料量之下，誤差隨 λ 的變化。取 41 組訓練資料的中位數。' }, m: { en: 'Learning curve: errors against the training size, at the chosen degree and λ. Median of 41 training sets.', zh: '學習曲線：在所選次數與 λ 之下，誤差隨訓練資料量的變化。取 41 組訓練資料的中位數。' } }[d.v.view]; } }
    ],
    controls: [
      { id: 'deg', type: 'range', label: { en: 'Degree of the polynomial', zh: '多項式次數' }, min: 0, max: 12, step: 1, value: 4 },
      { id: 'lam', type: 'range', label: 'λ', min: -6, max: 3, step: .5, value: -6, format: function (q) { return q <= -6 ? { en: '0', zh: '0' } : pow10(CV.fix(q, 1)); } },
      { id: 'm', type: 'range', label: { en: 'Training points m', zh: '訓練資料量 m' }, min: 5, max: 100, step: 5, value: 15 },
      { id: 'view', type: 'select', label: { en: 'Right panel', zh: '右圖內容' }, value: 'deg', options: [{ value: 'deg', label: { en: 'Error against degree', zh: '誤差與次數' } }, { value: 'lam', label: { en: 'Error against λ', zh: '誤差與 λ' } }, { value: 'm', label: { en: 'Learning curve', zh: '學習曲線' } }] },
      { id: 's', type: 'range', label: { en: 'Training set number', zh: '訓練資料編號' }, min: 1, max: 20, step: 1, value: 3 }
    ],
    readouts: [{ id: 'tr', label: { en: 'Training error of this fit', zh: '此次擬合的訓練誤差' } }, { id: 'va', label: { en: 'Validation error of this fit', zh: '此次擬合的驗證誤差' } }, { id: 'nz', label: { en: 'Error of the true curve (noise)', zh: '真實曲線的誤差（雜訊）' } }, { id: 't', label: { en: 'Largest coefficient |θⱼ|', zh: '最大係數 |θⱼ|' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, lam = v.lam <= -6 ? 0 : Math.pow(10, v.lam), V = d.memo('V', [], function () { return sample(400, 9001); }), P = sample(v.m, 100 + v.s), th = ridge(P, v.deg, lam), i;
      var p = d.panels.fit, xs = [], ys = [], ts = []; for (i = 0; i <= 160; i++) { var x = -1 + i / 80; xs.push(x); ys.push(CV.clamp(hyp(th, x), -9, 9)); ts.push(truth(x)); }
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-1, 1], ylim: [-1.6, 1.6], xlabel: 'x', ylabel: 'y', series: [{ type: 'line', x: xs, y: ts, color: C.ink3, dash: true }, { type: 'line', x: xs, y: ys, color: C.c2, width: 2.6 }, { type: 'scatter', x: P.map(function (q) { return q[0]; }), y: P.map(function (q) { return q[1]; }), color: C.c1, r: 4 }] });
      var axis = { deg: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], lam: [], m: [5, 8, 12, 16, 20, 25, 30, 40, 50, 60, 80, 100] }; for (i = -6; i <= 3; i += .5) axis.lam.push(i);
      var cur = d.memo('cur', [v.view, v.view === 'deg' ? 0 : v.deg, v.view === 'lam' ? 0 : lam, v.view === 'm' ? 0 : v.m], function () {
        var med = function (a) { a.sort(function (x, y) { return x - y; }); return a[a.length >> 1]; }; return axis[v.view].map(function (q) { var a = [], b = []; for (var k = 0; k < 41; k++) { var S = sample(v.view === 'm' ? q : v.m, 5000 + k), t = ridge(S, v.view === 'deg' ? q : v.deg, v.view === 'lam' ? (q <= -6 ? 0 : Math.pow(10, q)) : lam); a.push(err(t, S)); b.push(err(t, V)); } return [med(a), med(b)]; });
      });
      var lg = function (t) { return Math.log10(CV.clamp(t, 1e-4, 9.9)); }, X = axis[v.view], here = { deg: v.deg, lam: v.lam, m: v.m }[v.view]; p = d.panels.cv;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [X[0], X[X.length - 1]], ylim: [-4, 1], yticks: [-4, -3, -2, -1, 0, 1], yfmt: function (t) { return t < 0 ? (Math.pow(10, t)).toFixed(-t) : String(Math.pow(10, t)); }, xticks: v.view === 'lam' ? [-6, -4, -2, 0, 2] : undefined, xfmt: v.view === 'lam' ? function (t) { return t === -6 ? '0' : '1e' + String(t).replace('-', '−'); } : undefined,
        xlabel: { deg: { en: 'degree', zh: '次數' }, lam: 'λ', m: { en: 'training points m', zh: '訓練資料量 m' } }[v.view], ylabel: { en: 'error', zh: '誤差' }, series: [{ type: 'vline', x: here, color: C.ink3, dash: true }, { type: 'line', x: X, y: cur.map(function (q) { return lg(q[0]); }), color: C.c1, label: { en: 'training', zh: '訓練' } }, { type: 'line', x: X, y: cur.map(function (q) { return lg(q[1]); }), color: C.c2, dash: [6, 3], label: { en: 'validation', zh: '驗證' } }] });
      var nz = 0; V.forEach(function (q) { nz += Math.pow(truth(q[0]) - q[1], 2) / 800; }); d.out('tr', CV.fix(err(th, P), 4)); d.out('va', CV.fmt(err(th, V))); d.out('nz', CV.fix(nz, 4)); d.out('t', CV.fmt(Math.max.apply(null, th.map(Math.abs))));
    }
  });

  /* ───────────────────────────── 7. dropout ───────────────────────────── */
  reg('cls-dropout', {
    title: { en: 'Many thinned networks, one scaled network', zh: '許多稀疏網路與一個縮放後的網路' },
    try: { en: 'Press “New mask” several times, then move the keep probability p from 1 down to 0.3.', zh: '按幾次「新的遮罩」，再把保留機率 p 從 1 調低到 0.3。' },
    observe: { en: 'Every mask gives a different output. The full network with its activations scaled by p lands near the mean of all of them in a single pass. The full network without scaling lands too far out. At p = 1 all three agree.', zh: '每個遮罩都給出不同的輸出。把活化值乘上 p 的完整網路，不必逐一執行，結果就接近所有輸出的平均；不做縮放的完整網路則偏離得太遠。p = 1 時三者一致。' },
    panels: [{ id: 'net', span: 5, ratio: .85, label: { en: 'Network with dropped units crossed out', zh: '被丟棄的單元以叉號標示' }, caption: { en: 'One random mask. Crossed units and their connections are gone for this pass.', zh: '一個隨機遮罩。打叉的單元及其連線在這次傳遞中不存在。' } }, { id: 'hi', span: 7, ratio: .6, label: { en: 'Histogram of the output over 3000 masks', zh: '3000 個遮罩下輸出的直方圖' }, caption: { en: 'Output score over 3000 random masks, for one fixed input.', zh: '固定一筆輸入，3000 個隨機遮罩下的輸出分數。' } }],
    init: function (d) { d.state.m = 1; },
    controls: [{ id: 'p', type: 'range', label: { en: 'Keep probability p', zh: '保留機率 p' }, min: .3, max: 1, step: .05, value: .5 }, { id: 'n', type: 'button', primary: true, label: { en: 'New mask', zh: '新的遮罩' }, onClick: function (d) { d.state.m++; } }],
    readouts: [{ id: 'o', label: { en: 'Output with this mask', zh: '此遮罩的輸出' } }, { id: 'a', label: { en: 'Mean over 3000 masks', zh: '3000 個遮罩的平均' } }, { id: 's', label: { en: 'Full network, scaled by p', zh: '完整網路，乘上 p' } }, { id: 'u', label: { en: 'Full network, not scaled', zh: '完整網路，未縮放' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, sz = [4, 6, 6, 1], net = d.memo('w', [], function () { var r = CV.rng(21), W = []; for (var l = 1; l < 4; l++) { W[l] = []; for (var i = 0; i < sz[l]; i++) { W[l][i] = []; for (var j = 0; j < sz[l - 1]; j++) W[l][i][j] = r.normal(l === 3 ? .35 : .22, .5); } } return W; }), x = [1, .6, .8, 1.2];
      var run = function (mask, k) { var a = x; for (var l = 1; l < 4; l++) a = net[l].map(function (w, i) { var s = 0; for (var j = 0; j < w.length; j++) s += w[j] * a[j]; return l === 3 ? s : Math.max(0, s) * (mask ? mask[l - 1][i] : k); }); return a[0]; };
      var draw = function (r) { return [0, 1].map(function () { return [0, 1, 2, 3, 4, 5].map(function () { return r() < v.p ? 1 : 0; }); }); }, mask = draw(CV.rng(40 + d.state.m * 17)), out = run(mask);
      var all = d.memo('all', [v.p], function () { var r = CV.rng(77), o = []; for (var i = 0; i < 3000; i++) o.push(run(draw(r))); return o; }), mean = all.reduce(function (a, b) { return a + b; }, 0) / 3000, sc = run(null, v.p), un = run(null, 1);
      var p = d.panels.net, c = p.ctx, X = function (l) { return 24 + l * (p.w - 48) / 3; }, Y = function (l, i) { return sz[l] === 1 ? p.h / 2 : 22 + i * (p.h - 44) / (sz[l] - 1); }, on = function (l, i) { return l === 0 || l === 3 || mask[l - 1][i]; }, l, i, j;
      for (l = 1; l < 4; l++) for (i = 0; i < sz[l]; i++) for (j = 0; j < sz[l - 1]; j++) if (on(l, i) && on(l - 1, j)) D.line(c, X(l - 1), Y(l - 1, j), X(l), Y(l, i), C.ink3, 1);
      for (l = 0; l < 4; l++) for (i = 0; i < sz[l]; i++) { var k = on(l, i), q = X(l), y = Y(l, i); disc(c, q, y, 12, k ? (l === 0 ? C.c1Soft : l === 3 ? C.c3Soft : C.panel) : C.paper, k ? C.ink : C.ink3, 1.5); if (!k) { D.line(c, q - 6, y - 6, q + 6, y + 6, C.c2, 2.2); D.line(c, q + 6, y - 6, q - 6, y + 6, C.c2, 2.2); } }
      var hi = Math.max(un * 1.12, Math.max.apply(null, all) * 1.02), lo = Math.min(-.2, Math.min.apply(null, all)), B = 36, h = [], xs = []; for (i = 0; i < B; i++) { h.push(0); xs.push(lo + (i + .5) / B * (hi - lo)); } all.forEach(function (t) { h[CV.clamp(Math.floor((t - lo) / (hi - lo) * B), 0, B - 1)]++; });
      p = d.panels.hi; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [lo, hi], ylim: [0, Math.max.apply(null, h) * 1.35], xlabel: { en: 'output score', zh: '輸出分數' }, ylabel: { en: 'masks', zh: '遮罩數' }, series: [{ type: 'bar', x: xs, y: h, color: C.c1, width: .92 }, { type: 'vline', x: mean, color: C.ink, width: 2.4, label: { en: 'mean', zh: '平均' }, row: 0 }, { type: 'vline', x: sc, color: C.c3, width: 2.4, dash: true, label: { en: 'scaled by p', zh: '乘上 p' }, row: 1 }, { type: 'vline', x: un, color: C.c2, width: 2.4, dash: [2, 4], label: { en: 'not scaled', zh: '未縮放' }, row: 2 }] });
      d.out('o', CV.fix(out, 2)); d.out('a', CV.fix(mean, 2)); d.out('s', CV.fix(sc, 2)); d.out('u', CV.fix(un, 2));
    }
  });

  /* ───────────────────────────── 8. convolution step by step ───────────────────────────── */
  var IM6 = ['100001', '010010', '001100', '100010', '010010', '001010'].map(function (r) { return r.split('').map(Number); }), FL = { f1: [[1, -1, -1], [-1, 1, -1], [-1, -1, 1]], f2: [[-1, 1, -1], [-1, 1, -1], [-1, 1, -1]], edge: [[1, 0, -1], [1, 0, -1], [1, 0, -1]] };
  function table(c, M, x, y, s, f, C, o) {
    M.forEach(function (R, j) { R.forEach(function (t, i) { var st = f ? f(t, i, j) : {}; box(c, x + i * s, y + j * s, s, s, st.bg || C.paper, C.ruleStrong, 1); D.text(c, st.text != null ? st.text : String(t).replace('-', '−'), x + (i + .5) * s, y + (j + .5) * s, { align: 'center', base: 'middle', size: Math.max(11, Math.min(15, s * .46)), color: st.color || C.ink, bold: st.bold }); }); });
  }
  reg('cls-conv-step', {
    title: { en: 'Slide a filter over the 6 × 6 example', zh: '讓濾波器滑過 6 × 6 的範例' },
    try: { en: 'Move the position slider through the feature map. Then set the stride to 2, and then add padding.', zh: '移動位置滑桿，走遍整張特徵圖。接著把步幅設為 2，再加上填補。' },
    observe: { en: 'Each output is the sum of nine products. Filter 1 answers 3, its maximum on a 0/1 image, exactly where the diagonal pattern lies. Without padding the map shrinks from 6 to 4; one pixel of padding keeps it at 6; stride 2 halves it roughly.', zh: '每個輸出都是九個乘積的和。濾波器 1 在出現對角線圖樣的位置給出 3，這是它在 0/1 影像上的最大值。不填補時，特徵圖從 6 縮為 4；填補一個像素則維持 6；步幅 2 約使尺寸減半。' },
    panels: [
      { id: 'i', span: 4, ratio: 1, label: { en: 'Input image with the current window', zh: '輸入影像與目前視窗' }, caption: { en: 'Input. Shaded: the current window.', zh: '輸入。有底色者為目前視窗。' } },
      { id: 'k', span: 4, ratio: 1, label: { en: 'Products of filter and window', zh: '濾波器與視窗的乘積' }, caption: { en: 'Top: filter. Bottom: filter × window, element by element.', zh: '上：濾波器。下：濾波器與視窗逐元素相乘。' } },
      { id: 'o', span: 4, ratio: 1, label: { en: 'Feature map', zh: '特徵圖' }, caption: { en: 'Feature map. Outlined: the current output.', zh: '特徵圖。加外框者為目前輸出。' } }
    ],
    controls: [
      { id: 'f', type: 'select', label: { en: 'Filter', zh: '濾波器' }, value: 'f1', options: [{ value: 'f1', label: { en: 'Filter 1 (diagonal)', zh: '濾波器 1（對角線）' } }, { value: 'f2', label: { en: 'Filter 2 (vertical line)', zh: '濾波器 2（垂直線）' } }, { value: 'edge', label: { en: 'Vertical edge', zh: '垂直邊緣' } }] },
      { id: 's', type: 'select', label: { en: 'Stride', zh: '步幅' }, value: 1, options: [{ value: 1, label: '1' }, { value: 2, label: '2' }] }, { id: 'p', type: 'select', label: { en: 'Padding', zh: '填補' }, value: 0, options: [{ value: 0, label: '0' }, { value: 1, label: '1' }] },
      { id: 'q', type: 'range', label: { en: 'Position', zh: '位置' }, min: 0, max: 100, step: 1, value: 0, format: function (q) { return q + ' %'; } }
    ],
    readouts: [{ id: 'v', label: { en: 'Sum of products', zh: '乘積之和' } }, { id: 'n', label: { en: 'Output size', zh: '輸出尺寸' } }, { id: 'm', label: { en: 'After 2 × 2 max pooling', zh: '經 2 × 2 最大池化後' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, F = FL[v.f], N = 6 + 2 * v.p, n = Math.floor((N - 3) / v.s) + 1, at = function (y, x) { var r = IM6[y - v.p]; return r && r[x - v.p] != null ? r[x - v.p] : 0; }, O = [], i, j, a, b;
      for (j = 0; j < n; j++) { O.push([]); for (i = 0; i < n; i++) { var s = 0; for (b = 0; b < 3; b++) for (a = 0; a < 3; a++) s += F[b][a] * at(j * v.s + b, i * v.s + a); O[j].push(s); } }
      var cell = Math.min(n * n - 1, Math.floor(v.q / 100 * (n * n - 1) + .5)), cy = Math.floor(cell / n), cx = cell % n, y0 = cy * v.s, x0 = cx * v.s;
      var p = d.panels.i, k = (p.w - 8) / 8, off = (p.w - N * k) / 2, M = []; for (j = 0; j < N; j++) { M.push([]); for (i = 0; i < N; i++) M[j].push(at(j, i)); }
      table(p.ctx, M, off, off, k, function (t, x, y) { var win = x >= x0 && x < x0 + 3 && y >= y0 && y < y0 + 3, pad = x < v.p || y < v.p || x >= N - v.p || y >= N - v.p; return { bg: win ? C.c2Soft : pad ? C.panel : C.paper, color: pad ? C.ink3 : C.ink, bold: t === 1 }; }, C); box(p.ctx, off + x0 * k, off + y0 * k, 3 * k, 3 * k, null, C.c2, 2.6);
      p = d.panels.k; k = Math.min(46, (p.h - 26) / 6); var X = (p.w - 3 * k) / 2; table(p.ctx, F, X, 4, k, null, C); D.text(p.ctx, '×', X - 18, 4 + 1.5 * k, { align: 'center', base: 'middle', size: 18 });
      table(p.ctx, F.map(function (R, b) { return R.map(function (w, a) { return w * at(y0 + b, x0 + a) + 0; }); }), X, 3 * k + 20, k, function (t) { return { bg: t > 0 ? C.c2Soft : t < 0 ? C.c1Soft : C.paper, bold: t !== 0 }; }, C); D.text(p.ctx, '=', X - 18, 20 + 4.5 * k, { align: 'center', base: 'middle', size: 18 });
      p = d.panels.o; k = (p.w - 8) / Math.max(n, 6); off = (p.w - n * k) / 2; table(p.ctx, O, off, off, k, function (t) { return { bg: t >= 3 ? C.c2Soft : t < 0 ? C.c1Soft : C.paper, bold: t >= 3 }; }, C); box(p.ctx, off + cx * k, off + cy * k, k, k, null, C.c2, 3);
      var mp = []; for (j = 0; j + 1 < n; j += 2) { var R = []; for (i = 0; i + 1 < n; i += 2) R.push(Math.max(O[j][i], O[j][i + 1], O[j + 1][i], O[j + 1][i + 1])); mp.push(R.join('  ').replace(/-/g, '−')); }
      d.out('v', String(O[cy][cx]).replace('-', '−')); d.out('n', n + ' × ' + n); d.out('m', '[ ' + mp.join(' ; ') + ' ]');
    }
  });

  /* ───────────────────────────── 9. stacks of convolutions ───────────────────────────── */
  reg('cls-conv-stack', {
    title: { en: 'Output size, parameters and receptive field of a stack', zh: '堆疊卷積層的輸出尺寸、參數量與感受野' },
    try: { en: 'Compare three layers of 3 × 3 with one layer of 7 × 7. Then set the stride to 2 and count how fast the receptive field grows.', zh: '比較三層 3 × 3 與一層 7 × 7。接著把步幅設為 2，看感受野成長得多快。' },
    observe: { en: 'Three 3 × 3 layers and one 7 × 7 layer see the same 7 input pixels, but the stack needs 27C² weights instead of 49C². With stride 1 each layer adds k − 1 pixels to the receptive field; with stride 2 the added amount doubles at every layer.', zh: '三層 3 × 3 與一層 7 × 7 都看到相同的 7 個輸入像素，但堆疊只需要 27C² 個權重，而不是 49C²。步幅為 1 時，每層使感受野增加 k − 1 個像素；步幅為 2 時，增加量逐層加倍。' },
    panels: [{ id: 'c', span: 12, height: function (w) { return Math.max(240, Math.min(320, w * .4)); }, label: { en: 'One-dimensional view of the pixels that influence one output', zh: '以一維剖面顯示影響單一輸出的像素' }, caption: { en: 'A 1D cut. Filled cells influence the marked output; they are found by tracing the connections back.', zh: '一維剖面。填色的格子會影響標記的輸出，由輸出沿連線往回追蹤求得。' } }],
    controls: [
      { id: 'k', type: 'select', label: { en: 'Kernel size', zh: '核大小' }, value: 3, options: [1, 3, 5, 7].map(function (k) { return { value: k, label: k + ' × ' + k }; }) }, { id: 'L', type: 'range', label: { en: 'Number of layers', zh: '層數' }, min: 1, max: 5, step: 1, value: 3 },
      { id: 's', type: 'select', label: { en: 'Stride of every layer', zh: '每層的步幅' }, value: 1, options: [{ value: 1, label: '1' }, { value: 2, label: '2' }] }, { id: 'pad', type: 'checkbox', label: { en: 'Pad with (k − 1)/2 zeros', zh: '填補 (k − 1)/2 個零' }, value: true },
      { id: 'C', type: 'select', label: { en: 'Channels C, in and out', zh: '輸入與輸出通道數 C' }, value: 64, options: [16, 64, 256].map(function (k) { return { value: k, label: String(k) }; }) }
    ],
    readouts: [{ id: 'o', label: { en: 'Output of a 32 × 32 input', zh: '32 × 32 輸入的輸出尺寸' } }, { id: 'r', label: { en: 'Receptive field', zh: '感受野' } }, { id: 'p', label: { en: 'Parameters, with biases', zh: '參數量（含偏值）' } }, { id: 'm', label: { en: 'Multiply-adds', zh: '乘加次數' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, pad = v.pad ? (v.k - 1) / 2 : 0, S = [32], l, i, j; for (l = 1; l <= v.L; l++) S.push(Math.max(0, Math.floor((S[l - 1] + 2 * pad - v.k) / v.s) + 1));
      var last = v.L; while (last > 0 && S[last] < 1) last--; var hit = []; hit[last] = {}; hit[last][Math.floor(S[last] / 2)] = 1; for (l = last; l > 0; l--) { hit[l - 1] = {}; Object.keys(hit[l]).forEach(function (q) { for (j = 0; j < v.k; j++) hit[l - 1][+q * v.s - pad + j] = 1; }); }
      var p = d.panels.c, c = p.ctx, lab = p.w < 520 ? 40 : 76, u = (p.w - lab - 8) / 32, row = (p.h - 12) / (v.L + 1), ch = Math.min(26, row * .55), pos = [0]; for (l = 1; l <= v.L; l++) pos.push(pos[l - 1]); var st = 1, org = [0], step = [1]; for (l = 1; l <= last; l++) { org.push(org[l - 1] + step[l - 1] * ((v.k - 1) / 2 - pad)); st *= v.s; step.push(st); }
      var px = function (l, i) { return lab + (org[l] + i * step[l] + .5) * u; }, py = function (l) { return p.h - 8 - (l + .5) * row; };
      for (l = 1; l <= last; l++) Object.keys(hit[l]).forEach(function (q) { for (j = 0; j < v.k; j++) { var t = +q * v.s - pad + j; if (t >= 0 && t < S[l - 1]) D.line(c, px(l, +q), py(l) + ch / 2, px(l - 1, t), py(l - 1) - ch / 2, C.ink3, .8); } });
      for (l = 0; l <= last; l++) { D.text(c, l ? { en: (p.w < 520 ? 'L' : 'layer ') + l, zh: '第 ' + l + ' 層' } : { en: 'input', zh: '輸入' }, 2, py(l), { base: 'middle', size: 12, color: C.ink2 }); for (i = 0; i < S[l]; i++) { var w = Math.max(3, u * .86); box(c, px(l, i) - w / 2, py(l) - ch / 2, w, ch, hit[l][i] ? (l === last ? C.c3 : l ? C.c1 : C.c2) : C.panel, C.ruleStrong, .8); } }
      if (last < v.L) D.text(c, { en: 'The next layer no longer fits.', zh: '下一層已經放不下。' }, p.w / 2, 16, { align: 'center', size: 13, halo: true });
      var par = v.L * (v.k * v.k * v.C * v.C + v.C), mac = 0, rf = 1, jmp = 1; for (l = 1; l <= v.L; l++) { mac += v.k * v.k * v.C * v.C * S[l] * S[l]; rf += (v.k - 1) * jmp; jmp *= v.s; }
      d.out('o', S[v.L] > 0 ? S[v.L] + ' × ' + S[v.L] : { en: 'too small', zh: '過小' }); d.out('r', rf + ' × ' + rf); d.out('p', par.toLocaleString('en-US')); d.out('m', mac ? CV.fmt(mac / 1e6) + ' M' : '0');
    }
  });

  /* ───────────────────────────── 10. where the parameters are ───────────────────────────── */
  /* conv: [name, k, in, out, stride, pad, groups]; pool: [name, k, stride]; fc: [name, out] */
  var NETS = {
    lenet: { side: 32, ch: 1, L: [['C1', 5, 1, 6, 1, 0, 1], ['S2', 2, 2, 1], ['C3', 5, 6, 16, 1, 0, 1, 1516], ['S4', 2, 2, 1], ['C5', 5, 16, 120, 1, 0, 1], ['F6', 84]] },
    alex: { side: 227, ch: 3, L: [['conv1', 11, 3, 96, 4, 0, 1], ['pool1', 3, 2], ['conv2', 5, 96, 256, 1, 2, 2], ['pool2', 3, 2], ['conv3', 3, 256, 384, 1, 1, 1], ['conv4', 3, 384, 384, 1, 1, 2], ['conv5', 3, 384, 256, 1, 1, 2], ['pool5', 3, 2], ['fc6', 4096], ['fc7', 4096], ['fc8', 1000]] },
    vgg: { side: 224, ch: 3, L: [] }
  };
  (function () { var c = 3; [[64, 2], [128, 2], [256, 3], [512, 3], [512, 3]].forEach(function (b, i) { for (var k = 1; k <= b[1]; k++) { NETS.vgg.L.push(['conv' + (i + 1) + '-' + k, 3, c, b[0], 1, 1, 1]); c = b[0]; } NETS.vgg.L.push(['pool' + (i + 1), 2, 2]); }); NETS.vgg.L.push(['fc6', 4096], ['fc7', 4096], ['fc8', 1000]); })();
  function budget(id) {
    var n = NETS[id], s = n.side, ch = n.ch, out = [];
    n.L.forEach(function (q) {
      var r = { name: q[0], conv: 0 };
      if (q.length >= 7) { s = Math.floor((s + 2 * q[5] - q[1]) / q[4]) + 1; r.p = q[7] || q[1] * q[1] * q[2] * q[3] / q[6] + q[3]; r.mac = (q[7] ? q[7] - q[3] : r.p - q[3]) * s * s; ch = q[3]; r.kind = 'conv'; }
      else if (q.length > 2) { s = Math.floor((s - q[1]) / q[2]) + 1; r.p = q[3] ? 2 * ch : 0; r.mac = 0; r.kind = 'pool'; }
      else { var inn = s * s * ch; r.p = inn * q[1] + q[1]; r.mac = inn * q[1]; s = 1; ch = q[1]; r.kind = 'fc'; }
      r.a = s * s * ch; out.push(r);
    }); return out;
  }
  reg('cls-net-budget', {
    title: { en: 'Where the parameters, the memory and the work are', zh: '參數、記憶體與運算量分布在哪裡' },
    try: { en: 'Look at VGG-16, then switch the bars from parameters to activations and to multiply-adds. Repeat with the other networks.', zh: '先看 VGG-16，把長條圖從參數量切換為活化值，再切換為乘加次數。其他網路也試一次。' },
    observe: { en: 'In AlexNet and VGG-16 one fully connected layer holds most of the parameters. The activations, which must be kept in memory for backpropagation, are largest in the first convolutions, and the convolutions do most of the arithmetic.', zh: '在 AlexNet 與 VGG-16 中，單一個全連接層就占了大部分參數。反向傳播必須保存的活化值在最前面的卷積層最多，而大部分的運算都由卷積層完成。' },
    panels: [{ id: 'b', span: 12, height: function (w) { return w < 520 ? 430 : 400; }, label: { en: 'Bar chart per layer', zh: '各層的長條圖' }, caption: { en: 'Blue: convolution. Grey: pooling. Orange: fully connected. Every value is computed from the layer sizes.', zh: '藍：卷積層。灰：池化層。橘：全連接層。所有數值皆由各層尺寸計算。' } }],
    controls: [
      { id: 'n', type: 'select', label: { en: 'Network', zh: '網路' }, value: 'vgg', options: [{ value: 'lenet', label: 'LeNet-5 (1998)' }, { value: 'alex', label: 'AlexNet (2012)' }, { value: 'vgg', label: 'VGG-16 (2014)' }] },
      { id: 'q', type: 'select', label: { en: 'Quantity', zh: '數量' }, value: 'p', options: [{ value: 'p', label: { en: 'Parameters', zh: '參數量' } }, { value: 'a', label: { en: 'Activations', zh: '活化值個數' } }, { value: 'mac', label: { en: 'Multiply-adds', zh: '乘加次數' } }] }
    ],
    readouts: [{ id: 't', label: { en: 'Total parameters', zh: '參數總量' } }, { id: 'f', label: { en: 'Share in fully connected layers', zh: '全連接層所占比例' } }, { id: 'a', label: { en: 'Activations of all layers', zh: '所有層的活化值' } }, { id: 'm', label: { en: 'Multiply-adds per image', zh: '每張影像的乘加次數' } }],
    draw: function (d) {
      var R = budget(d.v.n), q = d.v.q, C = d.colors, p = d.panels.b, c = p.ctx, h = (p.h - 6) / R.length, top = Math.max.apply(null, R.map(function (r) { return r[q]; })), lab = 62, num = 74, w = p.w - lab - num;
      var sh = function (t) { return t >= 1e9 ? CV.fmt(t / 1e9) + ' G' : t >= 1e6 ? CV.fmt(t / 1e6) + ' M' : t >= 1e3 ? CV.fmt(t / 1e3) + ' k' : String(t); };
      R.forEach(function (r, i) { var y = 3 + i * h; D.text(c, r.name, lab - 8, y + h / 2, { align: 'right', base: 'middle', size: 12 }); box(c, lab, y + h * .16, Math.max(1, r[q] / top * w), h * .68, { conv: C.c1, pool: C.ink3, fc: C.c2 }[r.kind]); D.text(c, sh(r[q]), lab + Math.max(1, r[q] / top * w) + 6, y + h / 2, { base: 'middle', size: 12 }); });
      var sum = function (k, f) { return R.reduce(function (t, r) { return t + (!f || r.kind === f ? r[k] : 0); }, 0); }; d.out('t', sum('p').toLocaleString('en-US')); d.out('f', CV.fix(100 * sum('p', 'fc') / sum('p'), 1) + ' %'); d.out('a', sh(sum('a'))); d.out('m', sh(sum('mac')));
    }
  });

  /* ───────────────────────────── 11. gradient flow in a deep toy network ───────────────────────────── */
  function flow(L, gain, act, res, seed) {   // x_{l+1} = φ(W x_l) or x_l + φ(W x_l); returns |∂loss/∂x_l| for l = 0..L
    var n = 24, r = CV.rng(seed), f = ACT[act][0], df = ACT[act][1], W = [], x = [], A = [], i, j, l; x[0] = []; for (i = 0; i < n; i++) x[0].push(r.normal(0, 1));
    for (l = 0; l < L; l++) { W[l] = new Float64Array(n * n); for (i = 0; i < n * n; i++) W[l][i] = r.normal(0, gain / Math.sqrt(n)); A[l] = []; x[l + 1] = []; for (i = 0; i < n; i++) { var z = 0; for (j = 0; j < n; j++) z += W[l][i * n + j] * x[l][j]; A[l][i] = f(z); x[l + 1][i] = A[l][i] + (res ? x[l][i] : 0); } }
    var g = [], s = 0, out = []; for (i = 0; i < n; i++) { g.push(r.normal(0, 1)); s += g[i] * g[i]; } g = g.map(function (t) { return t / Math.sqrt(s); }); out[L] = 1;
    for (l = L - 1; l >= 0; l--) { var q = []; for (j = 0; j < n; j++) { s = res ? g[j] : 0; for (i = 0; i < n; i++) s += W[l][i * n + j] * df(A[l][i]) * g[i]; q.push(s); } g = q; out[l] = Math.sqrt(g.reduce(function (t, u) { return t + u * u; }, 0)); } return out;
  }
  reg('cls-residual-flow', {
    title: { en: 'Backpropagate through a deep toy network, with and without shortcuts', zh: '在深層玩具網路中反向傳播：有捷徑與沒有捷徑' },
    try: { en: 'Increase the depth from 10 to 60. Then vary the weight scale and look for a value that keeps the plain network healthy.', zh: '把深度從 10 增加到 60。接著改變權重尺度，試著找出能讓普通網路維持正常的數值。' },
    observe: { en: 'At a weight scale of 0.8 the gradient of the plain network shrinks by a nearly constant factor per layer, so its curve is close to a straight line on this axis. The shortcut passes the gradient on unchanged and adds to it, so the residual curve does not collapse. It can even grow with depth.', zh: '權重尺度為 0.8 時，普通網路的梯度每層大約乘上固定的倍率，因此在這個座標上接近一條直線。捷徑會把梯度原封不動地傳下去，再加上另一條路徑的貢獻，因此殘差網路的曲線不會崩落，甚至可能隨深度增加。' },
    panels: [{ id: 'g', span: 12, height: function (w) { return Math.max(290, Math.min(360, w * .42)); }, label: { en: 'Gradient norm at every layer, logarithmic axis', zh: '各層的梯度範數，對數座標' }, caption: { en: 'Norm of the gradient of the loss with respect to the activations of each layer, for one input. Layer 0 is the input; the loss sits at the right end, where the norm is 1.', zh: '一筆輸入之下，損失對各層活化值的梯度範數。第 0 層是輸入；損失位於最右端，該處範數為 1。' } }],
    controls: [
      { id: 'L', type: 'range', label: { en: 'Depth (layers)', zh: '深度（層數）' }, min: 5, max: 60, step: 5, value: 30 }, { id: 'g', type: 'range', label: { en: 'Weight scale', zh: '權重尺度' }, min: .3, max: 2, step: .1, value: .8 },
      { id: 'act', type: 'select', label: { en: 'Activation', zh: '活化函數' }, value: 'tanh', options: ACT_OPTS }, { id: 's', type: 'range', label: { en: 'Random seed', zh: '隨機種子' }, min: 1, max: 10, step: 1, value: 1 }
    ],
    readouts: [{ id: 'p', label: { en: 'Plain, at the input', zh: '普通網路，輸入端' } }, { id: 'r', label: { en: 'Residual, at the input', zh: '殘差網路，輸入端' } }, { id: 'f', label: { en: 'Plain, mean factor per layer', zh: '普通網路，每層平均倍率' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, a = flow(v.L, v.g, v.act, false, v.s * 31), b = flow(v.L, v.g, v.act, true, v.s * 31), x = a.map(function (_, i) { return i; }), lg = function (t) { return Math.log10(Math.max(1e-30, t)); }, ya = a.map(lg), yb = b.map(lg), lo = Math.floor(Math.min(-2, Math.min.apply(null, ya))), hi = Math.ceil(Math.max(1, Math.max.apply(null, ya.concat(yb)))), st = Math.max(1, Math.ceil((hi - lo) / 7)), tk = []; for (var t = Math.ceil(lo / st) * st; t <= hi; t += st) tk.push(t);
      var p = d.panels.g; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, v.L], ylim: [lo, hi], yticks: tk, yfmt: function (q) { return '1e' + String(q).replace('-', '−'); }, xlabel: { en: 'layer (0 = input)', zh: '層（0 = 輸入）' }, ylabel: { en: 'gradient norm', zh: '梯度範數' }, series: [{ type: 'line', x: x, y: ya, color: C.c2, dash: [7, 3], width: 2.4, label: { en: 'plain', zh: '普通網路' } }, { type: 'line', x: x, y: yb, color: C.c3, width: 2.4, label: { en: 'residual', zh: '殘差網路' } }] });
      var e = function (q) { return q === 0 ? '0' : q < .001 || q >= 1e4 ? q.toExponential(1).replace(/-/g, '−').replace('+', '') : CV.fmt(q); }; d.out('p', e(a[0])); d.out('r', e(b[0])); d.out('f', a[0] > 0 ? CV.fix(Math.pow(a[0], 1 / v.L), 2) : '0');
    }
  });

  /* ───────────────────────────── 12. squeeze and excitation ───────────────────────────── */
  var SN = 48, CHN = [{ en: 'left-right change', zh: '左右變化' }, { en: 'up-down change', zh: '上下變化' }, { en: 'bright areas', zh: '明亮區域' }, { en: 'dark areas', zh: '陰暗區域' }];
  function maps(im) { var g = CV.sobel(CV.blur(im, .7), 1 / 8), b = CV.blur(im, 1.5); return [CV.map(g.gx, function (q) { return Math.min(1, Math.abs(q) / 40); }), CV.map(g.gy, function (q) { return Math.min(1, Math.abs(q) / 40); }), CV.map(b, function (q) { return Math.max(0, q - 128) / 127; }), CV.map(b, function (q) { return Math.max(0, 128 - q) / 128; })]; }
  reg('cls-se-block', {
    title: { en: 'Squeeze, excite, scale on four small feature maps', zh: '在四張小型特徵圖上做擠壓、激發與縮放' },
    try: { en: 'Switch between the two stripe images without touching the weights. Then turn the image and watch which channel is opened.', zh: '不改動權重，在兩種條紋影像之間切換。接著旋轉影像，觀察哪個通道被打開。' },
    observe: { en: 'The weights stay fixed, but the four gates change with the image, because they are computed from the channel means of that image. With the hand-set weights, the stronger of the two edge channels is opened and the weaker one is closed, the more so the larger their difference. The last two channels keep the neutral gate 0.5.', zh: '權重固定不變，四個閘門卻隨影像改變，因為它們是由該影像的通道平均值算出來的。使用手動設定的權重時，兩個邊緣通道中較強者被打開，較弱者被關閉，兩者相差越大越明顯；後兩個通道維持中性的 0.5。' },
    panels: [
      { id: 'im', span: 3, spanM: 5, ratio: 1, label: { en: 'Input image', zh: '輸入影像' }, caption: { en: 'Input image.', zh: '輸入影像。' } },
      { id: 'm', span: 9, height: function (w) { return w < 480 ? 390 : Math.min(360, w * .56); }, label: { en: 'Feature maps before and after scaling, with squeeze and gate values', zh: '縮放前後的特徵圖，以及擠壓值與閘門值' }, caption: { en: 'Each row is a channel: map U, its mean z, its gate s, and the scaled map s · U.', zh: '每列是一個通道：特徵圖 U、平均值 z、閘門 s，以及縮放後的 s · U。' } }
    ],
    controls: [
      { id: 'im', type: 'select', label: { en: 'Image', zh: '影像' }, value: 'v', options: [{ value: 'v', label: { en: 'Upright stripes', zh: '直條紋' } }, { value: 'h', label: { en: 'Level stripes', zh: '橫條紋' } }, { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' } }, { value: 'coins', label: { en: 'Coins', zh: '硬幣' } }] },
      { id: 'a', type: 'range', label: { en: 'Turn the image', zh: '旋轉影像' }, min: 0, max: 90, step: 5, value: 0, unit: '°' },
      { id: 'w', type: 'select', label: { en: 'Weights W₁ and W₂', zh: '權重 W₁ 與 W₂' }, value: 0, options: [{ value: 0, label: { en: 'Hand-set: edge channels', zh: '手動設定：比較邊緣通道' } }, { value: 1, label: { en: 'Random 1', zh: '隨機 1' } }, { value: 2, label: { en: 'Random 2', zh: '隨機 2' } }] }
    ],
    readouts: [{ id: 'z', label: { en: 'Squeeze z', zh: '擠壓 z' } }, { id: 'h', label: { en: 'After W₁ and ReLU (C/r = 2)', zh: '經 W₁ 與 ReLU（C/r = 2）' } }, { id: 's', label: { en: 'Gates s', zh: '閘門 s' } }, { id: 'n', label: { en: 'Weights 2C²/r, C = 4, r = 2', zh: '權重數 2C²/r，C = 4，r = 2' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, im = d.memo('im', [v.im, v.a], function () { var t = v.a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); if (v.im === 'v' || v.im === 'h') return CV.img(SN, SN, function (x, y) { var u = v.im === 'v' ? c * (x - 24) + s * (y - 24) : -s * (x - 24) + c * (y - 24); return 128 + 100 * Math.sin(u * .55); }); var q = v.im === 'shapes' ? CV.test.shapes(96, 96) : CV.test.coins(96, 96); return CV.resize(CV.blur(CV.rotate(q, v.a, 128), .8), SN, SN); });
      var U = d.memo('U', [im], function () { return maps(im); }), z = U.map(function (m) { return CV.stats(m).mean; }), W1, W2, i;
      if (!v.w) { W1 = [[4, -4, 0, 0], [-4, 4, 0, 0]]; W2 = [[1, -1], [-1, 1], [0, 0], [0, 0]]; } else { var r = CV.rng([0, 1, 6][v.w]); W1 = CV.mat.zeros(2, 4).map(function (R) { return R.map(function () { return r.normal(0, 5); }); }); W2 = CV.mat.zeros(4, 2).map(function (R) { return R.map(function () { return r.normal(0, 1.6); }); }); }
      var hid = CV.mat.vec(W1, z).map(function (t) { return Math.max(0, t); }), s = CV.mat.vec(W2, hid).map(sig); var p = d.panels.im; D.image(p.ctx, im, 0, 0, p.w, p.h, { min: 0, max: 255 });
      p = d.panels.m; var c = p.ctx, top = 22, row = (p.h - top) / 4, a = Math.min(row - 8, p.w * .2), nar = p.w < 480, x0 = nar ? 0 : 112, xU = x0, bw = (p.w - x0 - 2 * a - 44) / 2, xz = xU + a + 14, xs = xz + bw + 8, xX = p.w - a, hd = function (t, x, al) { D.text(c, t, x, 13, { size: 13, bold: true, align: al || 'left' }); };
      hd('U', xU + a / 2, 'center'); hd({ en: nar ? 'z' : 'mean z', zh: nar ? 'z' : '平均 z' }, xz); hd({ en: nar ? 's' : 'gate s', zh: nar ? 's' : '閘門 s' }, xs); hd('s · U', xX + a / 2, 'center');
      U.forEach(function (m, i) { var y = top + i * row + 2, mid = y + a / 2; if (!nar) D.text(c, CHN[i], 0, mid, { base: 'middle', size: 12 }); D.image(c, m, xU, y, a, a, { min: 0, max: 1, cmap: 'gray' }); D.image(c, CV.map(m, function (t) { return t * s[i]; }), xX, y, a, a, { min: 0, max: 1, cmap: 'gray' }); box(c, xU, y, a, a, null, C.ruleStrong); box(c, xX, y, a, a, null, C.ruleStrong);
        [[xz, z[i], C.c1], [xs, s[i], C.c2]].forEach(function (q) { var w = bw - 8; box(c, q[0], mid - 6, w, 12, C.panel); box(c, q[0], mid - 6, Math.max(1, w * q[1]), 12, q[2]); D.text(c, CV.fix(q[1], 2), q[0], mid - 11, { size: 12 }); }); if (nar) D.text(c, CHN[i], xz, mid + 22, { size: 11, color: C.ink2 }); });
      var j = function (A) { return A.map(function (t) { return CV.fix(t, 2); }).join('  '); }; d.out('z', j(z)); d.out('h', j(hid)); d.out('s', j(s)); d.out('n', '16');
    }
  });

})();
