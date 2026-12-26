/* Chapter 8, Image Segmentation: interactive figures.
   All results are computed here from procedural data or the reader's own picture; nothing is precomputed.
   The algorithms are plain functions on CV.seg, so that they can be tested without a page. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, C = CV.seg = {};
  var MARK = '#ffd23f', MARK2 = '#5fd0ff';           // marks drawn over pictures, legible on any grey
  var round = function (im) { return CV.map(im, function (v) { return CV.clamp(Math.round(v), 0, 255); }); };
  function hex(c) { c = c.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function fit(p, w, h) { var s = Math.min(p.w / w, p.h / h); return [(p.w - w * s) / 2, (p.h - h * s) / 2, s]; }

  /* ───────────────────────────── 1. Otsu ───────────────────────────── */
  /* everything Otsu needs, for every threshold t; class 0 is v <= t, class 1 is v > t */
  C.otsuCurves = function (h) {
    var n = h.length, N = 0, S = 0, Q = 0, i; for (i = 0; i < n; i++) { N += h[i]; S += i * h[i]; Q += i * i * h[i]; }
    var mu = S / N, total = Q / N - mu * mu, o = { N: N, mu: mu, total: total, w0: [], m0: [], m1: [], v0: [], v1: [], within: [], between: [], t: 0 }, a = 0, s = 0, q = 0, best = -1;
    for (i = 0; i < n; i++) {
      a += h[i]; s += i * h[i]; q += i * i * h[i]; var b = N - a, m0 = a ? s / a : NaN, m1 = b ? (S - s) / b : NaN, v0 = a ? q / a - m0 * m0 : NaN, v1 = b ? (Q - q) / b - m1 * m1 : NaN, ok = a && b;
      o.w0.push(a / N); o.m0.push(m0); o.m1.push(m1); o.v0.push(v0); o.v1.push(v1);
      o.within.push(ok ? a / N * v0 + b / N * v1 : NaN); o.between.push(ok ? a / N * b / N * (m0 - m1) * (m0 - m1) : NaN);
      if (ok && o.between[i] > best * (1 + 1e-12)) { best = o.between[i]; o.t = i; }
    }
    return o;
  };
  C.otsuImages = {
    coins: function () { return round(CV.test.addNoise(CV.test.coins(128, 96), 14, 2)); },
    tiny: function () { return round(CV.test.addNoise(CV.test.disc(128, 96, 84, 40, 4, 90, 165, 1), 12, 5)); },
    one: function () { return round(CV.test.noise(128, 96, 128, 22, 4)); },
    scene: function () { return round(CV.test.scene(128, 96)); }
  };
  reg('seg-otsu', {
    title: { en: 'Slide the threshold and watch the two variances', zh: '移動閾值，觀察兩種變異數' },
    try: { en: 'Move the threshold across the valley of the coin histogram, then press the button. After that, choose “Tiny object” and press it again.', zh: '讓閾值掃過硬幣直方圖的谷底，再按下按鈕。接著選擇「極小的物體」，再按一次。' },
    observe: { en: 'The two curves always add up to the same total, so the lowest point of one is the highest point of the other. For the coins, Otsu lands between the two peaks. For the tiny object it cuts the background in half, although a threshold near 130 would isolate the object.', zh: '兩條曲線相加永遠等於同一個總變異數，因此一條的最低點就是另一條的最高點。對硬幣影像，Otsu 落在兩個峰值之間；對極小的物體，它卻把背景切成兩半，儘管閾值取 130 附近就能分離出物體。' },
    panels: [
      { id: 'im', span: 3, spanM: 6, ratio: .75, label: { en: 'Grey image', zh: '灰階影像' }, caption: { en: 'Image.', zh: '影像。' } },
      { id: 're', span: 3, spanM: 6, ratio: .75, label: { en: 'Pixels above the threshold are white', zh: '高於閾值的像素為白色' }, caption: { en: 'White: grey level above t.', zh: '白色：灰階大於 t。' } },
      { id: 'hi', span: 6, ratio: .5, maxH: 260, label: { en: 'Histogram coloured by class', zh: '依類別上色的直方圖' } },
      { id: 'cu', span: 12, ratio: .3, height: function (w) { return Math.max(200, Math.min(270, w * .3)); }, label: { en: 'Within-class and between-class variance for every threshold', zh: '每個閾值的類內與類間變異數' } }
    ],
    controls: [
      { id: 'img', type: 'image', max: 160, label: { en: 'Image', zh: '影像' }, value: 'coins', options: [
        { value: 'coins', label: { en: 'Coins', zh: '硬幣' }, make: C.otsuImages.coins }, { value: 'tiny', label: { en: 'Tiny object', zh: '極小的物體' }, make: C.otsuImages.tiny },
        { value: 'one', label: { en: 'One population (only noise)', zh: '單一群體（只有雜訊）' }, make: C.otsuImages.one }, { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: C.otsuImages.scene }] },
      { id: 't', type: 'range', label: { en: 'Threshold t', zh: '閾值 t' }, min: 0, max: 254, step: 1, value: 95 },
      { id: 'go', type: 'button', primary: true, label: { en: 'Go to Otsu’s threshold', zh: '移到 Otsu 閾值' }, onClick: function (d) { d.set('t', C.otsuCurves(CV.histogram(d.image('img'))).t); } }
    ],
    readouts: [{ id: 'w', label: { en: 'Class shares w₀, w₁', zh: '類別比例 w₀、w₁' } }, { id: 'm', label: { en: 'Class means μ₀, μ₁', zh: '類別平均 μ₀、μ₁' } }, { id: 'a', label: { en: 'Within', zh: '類內變異數' } }, { id: 'b', label: { en: 'Between', zh: '類間變異數' } }, { id: 's', label: { en: 'Sum', zh: '總和' } }, { id: 'o', label: { en: 'Otsu’s threshold', zh: 'Otsu 閾值' } }],
    draw: function (d) {
      var v = d.v, im = d.image('img'), h = d.memo('h', [im], function () { return CV.histogram(im); }), o = d.memo('o', [h], function () { return C.otsuCurves(h); }), t = v.t, p = d.panels.im, f = fit(p, im.w, im.h);
      D.image(p.ctx, im, f[0], f[1], im.w * f[2], im.h * f[2]); p = d.panels.re; D.image(p.ctx, CV.threshold(im, t), f[0], f[1], im.w * f[2], im.h * f[2]); p.ctx.strokeStyle = d.colors.ruleStrong; p.ctx.strokeRect(f[0] + .5, f[1] + .5, im.w * f[2] - 1, im.h * f[2] - 1);
      var xs = h.map(function (_, i) { return i; }), top = Math.max.apply(null, h) * 1.12; p = d.panels.hi;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 255], ylim: [0, top], xticks: [0, 64, 128, 192, 255], yticks: [], xlabel: { en: 'grey level', zh: '灰階值' }, ylabel: { en: 'pixels', zh: '像素數' }, series: [{ type: 'bar', x: xs, y: h, width: 1, colors: xs.map(function (i) { return i <= t ? d.colors.c1 : d.colors.c2; }) }, { type: 'vline', x: t + .5, color: d.colors.ink, label: 't = ' + t }] });
      p = d.panels.cu;
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 255], ylim: [0, o.total * 1.3], xticks: [0, 64, 128, 192, 255], xlabel: { en: 'threshold', zh: '閾值' }, ylabel: { en: 'variance', zh: '變異數' }, series: [
        { type: 'line', x: xs, y: o.within, color: d.colors.c2, label: { en: 'within classes', zh: '類內' } }, { type: 'line', x: xs, y: o.between, color: d.colors.c3, dash: [9, 4], label: { en: 'between classes', zh: '類間' } },
        { type: 'hline', y: o.total, color: d.colors.ink3, dash: true, label: { en: 'total', zh: '總變異數' } }, { type: 'vline', x: t, color: d.colors.ink }, { type: 'vline', x: o.t, color: d.colors.c3, dash: true, label: { en: 'Otsu: ', zh: 'Otsu：' }[CV.lang()] + o.t, row: 1 }] });
      var ok = isFinite(o.within[t]), none = { en: 'one class is empty', zh: '有一類是空的' };
      if (ok) { D.dot(p.ctx, pl.X(t), pl.Y(o.within[t]), 5, d.colors.c2, d.colors.paper); D.dot(p.ctx, pl.X(t), pl.Y(o.between[t]), 5, d.colors.c3, d.colors.paper); }
      d.out('w', CV.fix(o.w0[t], 3) + ', ' + CV.fix(1 - o.w0[t], 3)); d.out('m', ok ? CV.fix(o.m0[t], 1) + ', ' + CV.fix(o.m1[t], 1) : none); d.out('a', ok ? CV.fix(o.within[t], 0) : none); d.out('b', ok ? CV.fix(o.between[t], 0) : none); d.out('s', ok ? CV.fix(o.within[t] + o.between[t], 0) : CV.fix(o.total, 0)); d.out('o', String(o.t));
    }
  });

  /* ───────────────────────────── 2. adaptive threshold ───────────────────────────── */
  C.page = function (shade, sd) {   // dark letters on paper, lit from the left; truth: 1 = ink
    var a = CV.test.text('VISION', 3, 0, 1, 0), b = CV.test.text('LETTERS', 3, 0, 1, 0), c = CV.test.text('IN LINES', 3, 0, 1, 0), W = 160, H = 100;
    var ink = C.page.ink = C.page.ink || CV.img(W, H, function (x, y) { return [[a, 26, 10], [b, 18, 40], [c, 10, 70]].some(function (q) { var i = x - q[1], j = y - q[2]; return i >= 0 && j >= 0 && i < q[0].w && j < q[0].h && !q[0].d[j * q[0].w + i]; }) ? 1 : 0; });
    var r = CV.rng(8), im = CV.img(W, H, function (x, y) { var L = 1 - shade * CV.clamp((x + .35 * y - 20) / 150, 0, 1); return CV.clamp(Math.round((ink.d[y * W + x] ? 70 : 225) * L + r.normal(0, sd)), 0, 255); });
    return { im: im, ink: ink };
  };
  /* local threshold T = local mean − c; 'gauss' weights the block as OpenCV does (sigma from the block size) */
  C.localMean = function (im, n, how) { if (how === 'box') return CV.box(im, n); var k = CV.gauss1d(.3 * ((n - 1) / 2 - 1) + .8, n >> 1); return CV.sep(im, k, k); };
  C.wrong = function (bin, ink) { var e = 0; for (var i = 0; i < ink.d.length; i++) if ((bin.d[i] === 0) !== (ink.d[i] === 1)) e++; return e / ink.d.length; };
  reg('seg-adaptive', {
    title: { en: 'One threshold for the page, or one for each pixel', zh: '整頁一個閾值，或每個像素各一個' },
    try: { en: 'Set the shadow to 0 and back to 0.75. Then shrink the block to 3, and finally set C to 0 with a block of 25.', zh: '先把陰影設為 0，再調回 0.75。接著把區塊縮到 3，最後在區塊 25 的情況下把 C 設為 0。' },
    observe: { en: 'Without the shadow both methods work. With it, no single grey level separates ink from paper, but the local threshold follows the light. A block no wider than the strokes loses the inside of the letters. With C = 0 the noise of the empty paper is split in half and speckles appear.', zh: '沒有陰影時兩種方法都可行。有陰影時，沒有任何單一灰階能分開墨跡與紙張，局部閾值則會跟著光線變化。區塊不比筆畫寬時，字的內部會消失。C = 0 時，空白紙面的雜訊會被切成兩半，出現斑點。' },
    panels: [
      { id: 'im', span: 4, ratio: .625, label: { en: 'Page with a shadow', zh: '帶有陰影的頁面' }, caption: { en: 'Input. The line marks the row plotted below.', zh: '輸入影像。橫線是下方繪圖所用的一列。' } },
      { id: 'gl', span: 4, spanM: 6, ratio: .625, label: { en: 'Global Otsu threshold', zh: '全域 Otsu 閾值' }, caption: { en: 'One threshold (Otsu).', zh: '單一閾值（Otsu）。' } },
      { id: 'lo', span: 4, spanM: 6, ratio: .625, label: { en: 'Adaptive threshold', zh: '自適應閾值' }, caption: { en: 'Local threshold.', zh: '局部閾值。' } },
      { id: 'pr', span: 12, height: function (w) { return Math.max(200, Math.min(260, w * .3)); }, label: { en: 'Grey levels and thresholds along one row', zh: '沿著一列的灰階與閾值' } }
    ],
    controls: [
      { id: 's', type: 'range', label: { en: 'Strength of the shadow', zh: '陰影強度' }, min: 0, max: .85, step: .05, value: .75 },
      { id: 'n', type: 'range', label: { en: 'Block size', zh: '區塊大小' }, min: 1, max: 40, step: 1, value: 12, format: function (r) { return (2 * r + 1) + ' × ' + (2 * r + 1); } },
      { id: 'c', type: 'range', label: { en: 'Constant C', zh: '常數 C' }, min: -10, max: 30, step: 1, value: 10 },
      { id: 'how', type: 'select', label: { en: 'Weights in the block', zh: '區塊內的權重' }, value: 'gauss', options: [{ value: 'gauss', label: { en: 'Gaussian', zh: '高斯' } }, { value: 'box', label: { en: 'Equal (box)', zh: '相等（方形）' } }] },
      { id: 'sd', type: 'range', label: { en: 'Noise', zh: '雜訊' }, min: 0, max: 12, step: 1, value: 4 }
    ],
    readouts: [{ id: 'g', label: { en: 'Wrong pixels, global', zh: '錯誤像素（全域）' } }, { id: 'l', label: { en: 'Wrong pixels, local', zh: '錯誤像素（局部）' } }, { id: 't', label: { en: 'Global threshold', zh: '全域閾值' } }],
    draw: function (d) {
      var v = d.v, pg = d.memo('pg', [v.s, v.sd], function () { return C.page(v.s, v.sd); }), im = pg.im, W = im.w, n = 2 * v.n + 1, m = d.memo('m', [im, v.n, v.how], function () { return C.localMean(im, n, v.how); });
      var t = d.memo('t', [im], function () { return CV.otsu(im).t; }), G = CV.threshold(im, t), L = CV.zip(im, m, function (a, b) { return a > b - v.c ? 255 : 0; }), row = 50;
      [['im', im], ['gl', G], ['lo', L]].forEach(function (q) { var p = d.panels[q[0]]; D.image(p.ctx, q[1], 0, 0, p.w, p.h); p.ctx.strokeStyle = d.colors.ruleStrong; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1); });
      var p = d.panels.im, y = (row + .5) * p.h / im.h; D.line(p.ctx, 0, y, p.w, y, MARK, 1.6);
      var xs = [], a = [], b = []; for (var x = 0; x < W; x++) { xs.push(x); a.push(im.d[row * W + x]); b.push(m.d[row * W + x] - v.c); }
      p = d.panels.pr; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, W - 1], ylim: [0, 255], yticks: [0, 100, 200], xlabel: { en: 'column', zh: '行（column）' }, ylabel: { en: 'grey level', zh: '灰階值' }, series: [{ type: 'line', x: xs, y: a, color: d.colors.c1, width: 1.6, label: { en: 'image', zh: '影像' } }, { type: 'line', x: xs, y: b, color: d.colors.c2, width: 2.4, label: { en: 'local threshold', zh: '局部閾值' } }, { type: 'line', x: [0, W - 1], y: [t, t], color: d.colors.ink2, dash: true, label: { en: 'global threshold', zh: '全域閾值' } }] });
      d.out('g', CV.fix(100 * C.wrong(G, pg.ink), 1) + '%'); d.out('l', CV.fix(100 * C.wrong(L, pg.ink), 1) + '%'); d.out('t', String(t));
    }
  });

  /* ───────────────────────────── 3. k-means on points ───────────────────────────── */
  /* P: array of feature vectors. Returns every half step: assign, move, assign, … until nothing changes. */
  C.assign = function (P, M) { return P.map(function (p) { var b = 0, best = Infinity; M.forEach(function (m, i) { var s = 0; for (var k = 0; k < m.length; k++) s += (p[k] - m[k]) * (p[k] - m[k]); if (s < best) { best = s; b = i; } }); return b; }); };
  C.kmeans = function (P, M0, max) {   // one flat array for speed; an empty cluster keeps its centre
    var n = P.length, K = M0.length, D = M0[0].length, F = new Float64Array(n * D), i, k, c; for (i = 0; i < n; i++) for (k = 0; k < D; k++) F[i * D + k] = P[i][k];
    var cost = function (M, L) { var J = 0; for (var i = 0, o = 0; i < n; i++, o += D) { var a = M[L[i]]; for (var k = 0; k < D; k++) { var e = F[o + k] - a[k]; J += e * e; } } return J; };
    var assign = function (M) {
      var L = new Int32Array(n), m = new Float64Array(K * D); for (c = 0; c < K; c++) for (k = 0; k < D; k++) m[c * D + k] = M[c][k];
      for (var i = 0, o = 0; i < n; i++, o += D) { var b = 0, best = Infinity; for (var c = 0, q = 0; c < K; c++, q += D) { var s = 0; for (var k = 0; k < D && s < best; k++) { var e = F[o + k] - m[q + k]; s += e * e; } if (s < best) { best = s; b = c; } } L[i] = b; }
      return { M: M, L: L, J: cost(M, L), kind: 'assign' };
    };
    var move = function (M, L) {
      var S = new Float64Array(K * D), N = new Int32Array(K), i, k, o, q; for (i = 0, o = 0; i < n; i++, o += D) { N[L[i]]++; q = L[i] * D; for (k = 0; k < D; k++) S[q + k] += F[o + k]; }
      var A = M.map(function (m, c) { return N[c] ? m.map(function (_, k) { return S[c * D + k] / N[c]; }) : m; });
      return { M: A, L: L, J: cost(A, L), kind: 'move' };
    };
    var h = assign(M0), H = [h];
    for (var it = 0; it < (max || 60); it++) { var g = move(h.M, h.L), L = h.L; H.push(g); h = assign(g.M); if (h.L.every(function (z, i) { return z === L[i]; })) break; H.push(h); }
    return H;
  };
  C.blobs = function (list, seed) { var r = CV.rng(seed), P = [], T = []; list.forEach(function (b, j) { var c = Math.cos(b[4] || 0), s = Math.sin(b[4] || 0); for (var i = 0; i < b[5]; i++) { var u = r.normal(0, b[2]), v = r.normal(0, b[3]); P.push([CV.clamp(b[0] + c * u - s * v, .02, .98), CV.clamp(b[1] + s * u + c * v, .02, .98)]); T.push(j); } }); return { P: P, T: T }; };
  C.kmPoints = C.blobs([[.22, .28, .05, .05, 0, 40], [.24, .72, .055, .05, 0, 40], [.79, .5, .06, .085, 0, 40]], 3).P;
  C.lucky = [[.35, .15], [.15, .6], [.6, .6]]; C.unlucky = [[.25, .5], [.7, .3], [.88, .72]];
  var SHAPES = 3;
  function mark(ctx, x, y, col, paper) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = col; ctx.strokeStyle = paper; ctx.lineWidth = 2.5; ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14); ctx.restore(); }
  function shape(ctx, x, y, k, col, r) { ctx.beginPath(); if (k === 0) ctx.arc(x, y, r, 0, 7); else if (k === 1) ctx.rect(x - r * .88, y - r * .88, r * 1.76, r * 1.76); else if (k === 2) { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.15, y + r * .8); ctx.lineTo(x - r * 1.15, y + r * .8); ctx.closePath(); } else { ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x + r * 1.3, y); ctx.lineTo(x, y + r * 1.3); ctx.lineTo(x - r * 1.3, y); ctx.closePath(); } ctx.fillStyle = col; ctx.fill(); }
  function putSeeds(d, S) { S.forEach(function (s, i) { d.pts['s' + i].x = s[0]; d.pts['s' + i].y = s[1]; }); d.state.step = 0; d.stop(); }
  reg('seg-kmeans', {
    title: { en: 'k-means, half a step at a time', zh: 'k-means：一次走半步' },
    try: { en: 'Press “Next half step” until nothing changes. Then choose the unlucky seeds and run again. You can also drag the three numbered seeds.', zh: '反覆按「下一個半步」，直到不再改變。接著選擇運氣不好的起始點再執行一次。也可以拖曳三個起始點。' },
    observe: { en: 'The objective J never rises, neither when points change cluster nor when centres move. Both runs stop, but the unlucky one stops with two centres sharing one group and the third centre between the other two groups. Its J is several times larger, and no further step can repair it.', zh: '不論是點改變所屬群或中心移動，目標函數 J 都不會上升。兩次執行都會停止，但運氣不好的那次停在：兩個中心瓜分同一群，第三個中心卡在另外兩群之間。它的 J 大了好幾倍，而且再多走幾步也無法改善。' },
    panels: [
      { id: 'a', span: 7, ratio: .8, label: { en: 'Points, clusters and centres', zh: '資料點、群與中心' }, caption: { en: 'Diamonds: current centres. Lines: their way from the seeds. Shading: nearest centre. A centre without points stays where it is.', zh: '菱形：目前的中心。線段：從起始點走來的路徑。底色：最近的中心。沒有資料點的中心會留在原地。' } },
      { id: 'b', span: 5, ratio: .8, label: { en: 'Objective after every half step', zh: '每個半步之後的目標函數' }, caption: { en: 'Filled: after assigning points. Hollow: after moving centres.', zh: '實心：指派資料點之後。空心：移動中心之後。' } }
    ],
    points: C.lucky.map(function (s, i) { return { id: 's' + i, panel: 'a', x: s[0], y: s[1], bounds: [.02, .02, .98, .98], step: .01, color: ['c1', 'c2', 'c3'][i], label: { en: 'Seed ' + (i + 1), zh: '起始點 ' + (i + 1) }, onMove: function (d) { d.state.step = 0; d.stop(); } }; }),
    controls: [
      { id: 'n', type: 'button', primary: true, label: { en: 'Next half step', zh: '下一個半步' }, onClick: function (d) { d.state.step = (d.state.step || 0) + 1; } },
      { id: 'r', type: 'button', label: { en: 'Run', zh: '執行' }, onClick: function (d) { if (d.running()) return d.stop(); d.state.step = 0; d.every(450, function (d) { d.state.step++; return d.state.step < d.state.last; }); } },
      { id: 'l', type: 'button', label: { en: 'Good seeds', zh: '良好的起始點' }, onClick: function (d) { putSeeds(d, C.lucky); } },
      { id: 'u', type: 'button', label: { en: 'Unlucky seeds', zh: '運氣不好的起始點' }, onClick: function (d) { putSeeds(d, C.unlucky); } }
    ],
    readouts: [{ id: 'k', label: { en: 'Half steps done', zh: '已走半步數' } }, { id: 'j', label: 'J' }, { id: 'f', label: { en: 'J when this run stops', zh: '這次執行停止時的 J' } }, { id: 'o', label: { en: 'Lowest J of 200 random starts', zh: '200 次隨機起始中最低的 J' } }, { id: 's', label: { en: 'State', zh: '狀態' } }],
    draw: function (d) {
      var P = C.kmPoints, S = [0, 1, 2].map(function (i) { return [d.pts['s' + i].x, d.pts['s' + i].y]; }), H = d.memo('H', [].concat.apply([], S), function () { return C.kmeans(P, S); });
      d.state.last = H.length - 1; var n = d.state.step = CV.clamp(d.state.step || 0, 0, H.length - 1), h = H[n], col = [d.colors.c1, d.colors.c2, d.colors.c3], soft = [d.colors.c1Soft, d.colors.c2Soft, d.colors.c3Soft];
      var best = d.memo('best', [], function () { var r = CV.rng(1), b = Infinity; for (var i = 0; i < 200; i++) { var q = C.kmeans(P, [0, 1, 2].map(function () { return P[r.int(0, P.length - 1)]; })); b = Math.min(b, q[q.length - 1].J); } return b; });
      var p = d.panels.a, g = p.ctx, q = 8; g.globalAlpha = .55; for (var y = 0; y < p.h; y += q) for (var x = 0; x < p.w; x += q) { g.fillStyle = soft[C.assign([[(x + q / 2) / p.w, (y + q / 2) / p.h]], h.M)[0]]; g.fillRect(x, y, q, q); } g.globalAlpha = 1;
      P.forEach(function (z, i) { shape(g, z[0] * p.w, z[1] * p.h, h.L[i] % (SHAPES + 1), col[h.L[i]], 3.6); });
      for (var k = 0; k < 3; k++) { for (var i = 1; i <= n; i++) D.line(g, H[i - 1].M[k][0] * p.w, H[i - 1].M[k][1] * p.h, H[i].M[k][0] * p.w, H[i].M[k][1] * p.h, d.colors.ink, 1.6); if (n) mark(g, h.M[k][0] * p.w, h.M[k][1] * p.h, col[k], d.colors.ink); }
      p = d.panels.b; var xs = H.map(function (_, i) { return i; }).slice(0, n + 1), ys = H.slice(0, n + 1).map(function (z) { return z.J; });
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.4, Math.max(8, H.length - .6)], ylim: [0, H[0].J * 1.08], xlabel: { en: 'half steps', zh: '半步數' }, ylabel: 'J', series: [{ type: 'hline', y: best, color: d.colors.c3, dash: true, label: { en: 'best known', zh: '已知最佳' } }, { type: 'line', x: xs, y: ys, color: d.colors.c1 }] });
      xs.forEach(function (i) { var a = H[i].kind === 'assign'; D.dot(p.ctx, pl.X(i), pl.Y(ys[i]), 4.5, a ? d.colors.c1 : d.colors.paper, d.colors.c1); });
      d.out('k', String(n)); d.out('j', CV.fix(h.J, 3)); d.out('f', CV.fix(H[H.length - 1].J, 3)); d.out('o', CV.fix(best, 3)); d.out('s', n === H.length - 1 ? { en: 'converged', zh: '已收斂' } : H[n + 1].kind === 'move' ? { en: 'next: move centres', zh: '下一步：移動中心' } : { en: 'next: assign points', zh: '下一步：指派資料點' });
    }
  });

  /* ───────────────────────────── 4. k-means on a colour picture ───────────────────────────── */
  C.features = function (im, w) { var P = []; for (var y = 0, i = 0; y < im.h; y++) for (var x = 0; x < im.w; x++, i++) P.push(w ? [im.r[i], im.g[i], im.b[i], w * x, w * y] : [im.r[i], im.g[i], im.b[i]]); return P; };   // weight 0: colour only
  C.plusplus = function (P, k, seed) { var r = CV.rng(seed), M = [P[r.int(0, P.length - 1)]], d2 = P.map(function () { return Infinity; }); while (M.length < k) { var m = M[M.length - 1], s = 0; P.forEach(function (p, i) { var q = 0; for (var j = 0; j < p.length; j++) q += (p[j] - m[j]) * (p[j] - m[j]); if (q < d2[i]) d2[i] = q; s += d2[i]; }); var u = r() * s, i = 0; while (i < P.length - 1 && (u -= d2[i]) > 0) i++; M.push(P[i]); } return M; };
  C.pieces = function (L, w, h) {   // number of 4-connected pieces of equal label
    var N = w * h, seen = new Uint8Array(N), st = new Int32Array(N), n = 0;
    for (var s = 0; s < N; s++) if (!seen[s]) { var top = 1, l = L[s]; n++; seen[s] = 1; st[0] = s; while (top) { var i = st[--top], x = i % w; if (x + 1 < w && !seen[i + 1] && L[i + 1] === l) { seen[i + 1] = 1; st[top++] = i + 1; } if (x && !seen[i - 1] && L[i - 1] === l) { seen[i - 1] = 1; st[top++] = i - 1; } if (i + w < N && !seen[i + w] && L[i + w] === l) { seen[i + w] = 1; st[top++] = i + w; } if (i >= w && !seen[i - w] && L[i - w] === l) { seen[i - w] = 1; st[top++] = i - w; } } }
    return n;
  };
  C.paint = function (im, L) { var k = Math.max.apply(null, L) + 1, S = [], i; for (i = 0; i < k; i++) S.push([0, 0, 0, 0]); for (i = 0; i < L.length; i++) { var s = S[L[i]]; s[0] += im.r[i]; s[1] += im.g[i]; s[2] += im.b[i]; s[3]++; } return CV.rgb(im.w, im.h, function (x, y) { var s = S[L[y * im.w + x]]; return [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; }); };
  C.borders = function (im, L, col) { return CV.rgb(im.w, im.h, function (x, y) { var i = y * im.w + x; return x + 1 < im.w && L[i] !== L[i + 1] || y + 1 < im.h && L[i] !== L[i + im.w] ? col : [im.r[i], im.g[i], im.b[i]]; }); };
  reg('seg-kmeans-image', {
    title: { en: 'Cluster colours, then colours and positions', zh: '先對顏色分群，再對顏色與位置分群' },
    try: { en: 'Raise k from 2 to 8 with position weight 0. Then set k to 8 and raise the position weight to 6.', zh: '在位置權重為 0 時，把 k 從 2 增加到 8。接著固定 k = 8，把位置權重提高到 6。' },
    observe: { en: 'With colour alone a cluster is a set of similar colours, scattered over the picture in dozens of pieces, or even more than a hundred. With a position weight the clusters become compact patches and the number of pieces falls sharply, but large uniform areas are now cut although nothing changes there.', zh: '只用顏色時，一個群是一組相近的顏色，在畫面上散成數十到上百塊。加入位置權重後，群變成緊密的區塊，塊數大幅減少，但大片均勻區域也會被切開，儘管那裡沒有任何變化。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Input', zh: '輸入影像' }, caption: { en: 'Input.', zh: '輸入影像。' } },
      { id: 'b', span: 4, spanM: 6, ratio: .75, label: { en: 'Each pixel painted with the mean colour of its cluster', zh: '每個像素塗上所屬群的平均顏色' }, caption: { en: 'Mean colour of each cluster.', zh: '各群的平均顏色。' } },
      { id: 'c', span: 4, spanM: 6, ratio: .75, label: { en: 'Borders between clusters', zh: '群與群的邊界' }, caption: { en: 'Borders between clusters.', zh: '群與群的邊界。' } }
    ],
    controls: [
      { id: 'img', type: 'image', color: true, max: 96, label: { en: 'Image', zh: '影像' }, value: 'scene', options: [{ value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.sceneRGB(96, 72); } }] },
      { id: 'k', type: 'range', label: { en: 'Clusters k', zh: '群數 k' }, min: 2, max: 10, step: 1, value: 4 },
      { id: 'w', type: 'range', label: { en: 'Position weight (grey levels per pixel)', zh: '位置權重（每像素相當的灰階數）' }, min: 0, max: 8, step: .5, value: 0 },
      { id: 's', type: 'range', label: { en: 'Random start', zh: '隨機起始編號' }, min: 1, max: 9, step: 1, value: 1 }
    ],
    readouts: [{ id: 'i', label: { en: 'Iterations', zh: '迭代次數' } }, { id: 'j', label: { en: 'J per pixel', zh: '每像素的 J' } }, { id: 'n', label: { en: 'Connected pieces', zh: '相連的區塊數' } }],
    draw: function (d) {
      var v = d.v, im = d.image('img'), H = d.memo('H', [im, v.k, v.w, v.s], function () { var P = C.features(im, v.w), h = C.kmeans(P, C.plusplus(P, v.k, v.s), 60), e = h[h.length - 1]; return { L: e.L, J: e.J / P.length, it: Math.ceil((h.length - 1) / 2) }; });
      var n = d.memo('n', [H], function () { return C.pieces(H.L, im.w, im.h); });
      [['a', im], ['b', C.paint(im, H.L)], ['c', C.borders(im, H.L, [255, 210, 63])]].forEach(function (q) { var p = d.panels[q[0]], f = fit(p, im.w, im.h); D.image(p.ctx, q[1], f[0], f[1], im.w * f[2], im.h * f[2]); });
      d.out('i', String(H.it)); d.out('j', CV.fix(H.J, 0)); d.out('n', String(n));
    }
  });

  /* ───────────────────────────── 5. EM for a mixture of Gaussians ───────────────────────────── */
  C.emData = C.blobs([[.25, .27, .05, .05, 0, 50], [.42, .76, .16, .035, 0, 70], [.7, .42, .17, .03, -.95, 70]], 9);
  var FLOOR = 1e-5;                                   // smallest variance along any axis, in units of the panel
  C.gauss2 = function (p, g) { var x = p[0] - g.m[0], y = p[1] - g.m[1], q = (g.c * x * x - 2 * g.b * x * y + g.a * y * y) / g.det; return Math.exp(-q / 2) / (2 * Math.PI * Math.sqrt(g.det)); };
  C.comp = function (w, m, a, b, c) { var e = CV.eig2(a, b, c); if (e.l2 < FLOOR) { var p = Math.max(FLOOR, e.l1), q = FLOOR, x = Math.cos(e.angle), y = Math.sin(e.angle); a = p * x * x + q * y * y; b = (p - q) * x * y; c = p * y * y + q * x * x; } return { w: w, m: m, a: a, b: b, c: c, det: a * c - b * b }; };
  C.eStep = function (P, G) { var L = 0, R = P.map(function (p) { var r = G.map(function (g) { return g.w * C.gauss2(p, g); }), s = r.reduce(function (a, b) { return a + b; }, 0); if (s < 1e-300) { s = 1e-300; r = r.map(function () { return s / G.length; }); } L += Math.log(s); return r.map(function (z) { return z / s; }); }); return { R: R, L: L }; };
  C.mStep = function (P, R, G) { return G.map(function (g, k) { var n = 0, x = 0, y = 0, a = 0, b = 0, c = 0; P.forEach(function (p, i) { var r = R[i][k]; n += r; x += r * p[0]; y += r * p[1]; }); if (n < 1e-9) return g; x /= n; y /= n; P.forEach(function (p, i) { var r = R[i][k] / n, u = p[0] - x, v = p[1] - y; a += r * u * u; b += r * u * v; c += r * v * v; }); return C.comp(n / P.length, [x, y], a, b, c); }); };
  C.loner = function (P) { var b = 0, far = -1; P.forEach(function (p, i) { var n = Infinity; P.forEach(function (q, j) { if (i !== j) n = Math.min(n, Math.hypot(p[0] - q[0], p[1] - q[1])); }); if (n > far) { far = n; b = i; } }); return P[b]; };   // the point farthest from its nearest neighbour
  C.emStart = function (P, K, seed) { if (seed === 'point') { var G = C.emStart(P, K, 1); G[0] = C.comp(1 / K, C.loner(P).slice(), 0, 0, 0); return G; } var M = C.plusplus(P, K, seed); return M.map(function (m) { return C.comp(1 / K, m.slice(), .012, 0, .012); }); };
  C.em = function (P, G, max) { var H = [], e = C.eStep(P, G); H.push({ G: G, R: e.R, L: e.L }); for (var i = 0; i < max; i++) { G = C.mStep(P, e.R, G); e = C.eStep(P, G); H.push({ G: G, R: e.R, L: e.L }); if (Math.abs(H[i + 1].L - H[i].L) < 1e-4) break; } return H; };
  /* share of points whose label agrees with the generating blob, for the best renaming of the labels */
  C.agree = function (L, T) { var best = 0; [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].forEach(function (q) { var s = 0; L.forEach(function (l, i) { if (q[l] === T[i]) s++; }); best = Math.max(best, s); }); return best / L.length; };
  function hard(R) { return R.map(function (r) { return r.indexOf(Math.max.apply(null, r)); }); }
  reg('seg-em', {
    title: { en: 'EM: soft membership and blobs with a shape', zh: 'EM：軟性歸屬與有形狀的群' },
    try: { en: 'Press “Next iteration” several times, or “Run”. Then compare with k-means, which starts from the same means. Finally choose the start “one blob on one point” and run again.', zh: '按幾次「下一次迭代」，或直接按「執行」。接著與 k-means 比較，兩者從相同的平均值出發。最後選擇「一個群放在單一點上」再執行一次。' },
    observe: { en: 'The log-likelihood never falls. The ellipses stretch until they follow the long blobs, and points where blobs meet keep a mixed colour. k-means cuts straight across the long blobs. A blob that starts on one point stays there as a dot: it has collapsed.', zh: '對數概似值不會下降。橢圓逐漸拉長，直到貼合細長的群；群交會處的點則保持混合的顏色。k-means 會用直線切過細長的群。從單一點出發的群會停在那裡，變成一個小點：這就是塌縮。' },
    panels: [
      { id: 'a', span: 7, ratio: .8, label: { en: 'Points coloured by responsibility, with ellipses at one and two standard deviations', zh: '依責任值上色的點，以及一倍與兩倍標準差的橢圓' }, caption: function (d) { return d.v.view === 'em' ? { en: 'Colour: mixture of the responsibilities. Ellipses: 1 and 2 standard deviations.', zh: '顏色：依責任值混合。橢圓：1 倍與 2 倍標準差。' } : { en: 'k-means result from the same starting means, with hard labels.', zh: '從相同平均值出發的 k-means 結果，每點只屬於一群。' }; } },
      { id: 'b', span: 5, ratio: .8, label: { en: 'Log-likelihood after every iteration', zh: '每次迭代後的對數概似值' }, caption: { en: 'log P(data | θ), summed over all points.', zh: 'log P(data | θ)，對所有點加總。' } }
    ],
    controls: [
      { id: 'n', type: 'button', primary: true, label: { en: 'Next iteration', zh: '下一次迭代' }, onClick: function (d) { d.state.step = (d.state.step || 0) + 1; } },
      { id: 'r', type: 'button', label: { en: 'Run', zh: '執行' }, onClick: function (d) { if (d.running()) return d.stop(); d.state.step = 0; d.every(120, function (d) { d.state.step++; return d.state.step < d.state.last; }); } },
      { id: 'K', type: 'range', label: { en: 'Blobs K', zh: '群數 K' }, min: 1, max: 5, step: 1, value: 3, onChange: function (d) { d.state.step = 0; d.stop(); } },
      { id: 'seed', type: 'select', label: { en: 'Start', zh: '起始狀態' }, value: '1', options: ['1', '2', '3', '4'].map(function (s) { return { value: s, label: { en: 'random ' + s, zh: '隨機 ' + s } }; }).concat([{ value: 'point', label: { en: 'one blob on one point', zh: '一個群放在單一點上' } }]), onChange: function (d) { d.state.step = 0; d.stop(); } },
      { id: 'view', type: 'select', label: { en: 'Show', zh: '顯示' }, value: 'em', options: [{ value: 'em', label: { en: 'EM', zh: 'EM' } }, { value: 'km', label: { en: 'k-means, converged', zh: 'k-means（已收斂）' } }] }
    ],
    readouts: [{ id: 'i', label: { en: 'Iteration', zh: '迭代次數' } }, { id: 'l', label: { en: 'Log-likelihood', zh: '對數概似值' } }, { id: 'w', label: { en: 'Weights α', zh: '權重 α' } }, { id: 'e', label: { en: 'EM agrees with the true blobs', zh: 'EM 與真實分群一致' } }, { id: 'k', label: { en: 'k-means agrees', zh: 'k-means 一致' } }],
    draw: function (d) {
      var v = d.v, P = C.emData.P, T = C.emData.T, G0 = d.memo('G0', [v.K, v.seed], function () { return C.emStart(P, v.K, v.seed === 'point' ? 'point' : +v.seed); }), H = d.memo('H', [G0], function () { return C.em(P, G0, 120); });
      var km = d.memo('km', [G0], function () { var h = C.kmeans(P, G0.map(function (g) { return g.m; })); return h[h.length - 1]; });
      d.state.last = H.length - 1; var n = d.state.step = CV.clamp(d.state.step || 0, 0, H.length - 1), h = H[n], names = [d.colors.c1, d.colors.c2, d.colors.c3, d.colors.c4, d.colors.c5], rgb = names.map(hex), p = d.panels.a, g = p.ctx;
      g.strokeStyle = d.colors.rule; g.strokeRect(.5, .5, p.w - 1, p.h - 1);
      if (v.view === 'em') {
        P.forEach(function (q, i) { var c = [0, 1, 2].map(function (k) { return h.R[i].reduce(function (s, r, j) { return s + r * rgb[j][k]; }, 0); }); D.dot(g, q[0] * p.w, q[1] * p.h, 4, CV.css(c), false); });
        h.G.forEach(function (b, j) { g.save(); g.scale(p.w, p.h); g.beginPath(); var e = CV.eig2(b.a, b.b, b.c); [1, 2].forEach(function (s) { for (var i = 0; i <= 48; i++) { var t = i * Math.PI / 24, x = s * Math.sqrt(e.l1) * Math.cos(t), y = s * Math.sqrt(Math.max(0, e.l2)) * Math.sin(t), X = b.m[0] + Math.cos(e.angle) * x - Math.sin(e.angle) * y, Y = b.m[1] + Math.sin(e.angle) * x + Math.cos(e.angle) * y; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } }); g.restore(); g.strokeStyle = names[j]; g.lineWidth = 2; g.stroke(); mark(g, b.m[0] * p.w, b.m[1] * p.h, names[j], d.colors.ink); });
      } else { P.forEach(function (q, i) { shape(g, q[0] * p.w, q[1] * p.h, km.L[i] % 4, names[km.L[i]], 4); }); km.M.forEach(function (m, j) { mark(g, m[0] * p.w, m[1] * p.h, names[j], d.colors.ink); }); }
      p = d.panels.b; var xs = [], ys = []; for (var i = 0; i <= n; i++) { xs.push(i); ys.push(H[i].L); } var lo = H[0].L, hi = H[H.length - 1].L, pad = Math.max(1, .1 * (hi - lo));
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, Math.max(5, H.length - 1)], ylim: [lo - pad, hi + pad], xlabel: { en: 'iteration', zh: '迭代次數' }, ylabel: { en: 'log-likelihood', zh: '對數概似值' }, series: [{ type: 'line', x: xs, y: ys, color: d.colors.c1 }] }); D.dot(p.ctx, pl.X(n), pl.Y(h.L), 5, d.colors.c2, d.colors.paper);
      var na = { en: 'needs K = 3', zh: '需要 K = 3' }; d.out('i', String(n) + ' / ' + (H.length - 1)); d.out('l', CV.fix(h.L, 1)); d.out('w', h.G.map(function (g) { return CV.fix(g.w, 2); }).join(', ')); d.out('e', v.K === 3 ? CV.fix(100 * C.agree(hard(h.R), T), 0) + '%' : na); d.out('k', v.K === 3 ? CV.fix(100 * C.agree(km.L, T), 0) + '%' : na);
    }
  });

  /* ───────────────────────────── 6. mean shift on points ───────────────────────────── */
  C.msData = C.blobs([[.26, .3, .075, .06, 0, 60], [.52, .5, .06, .06, 0, 35], [.74, .76, .085, .05, -.5, 60]], 12).P;
  C.msStep = function (P, x, h, flat) { var sx = 0, sy = 0, s = 0; for (var i = 0; i < P.length; i++) { var u = P[i][0] - x[0], v = P[i][1] - x[1], q = (u * u + v * v) / (h * h), w = flat ? (q <= 1 ? 1 : 0) : Math.exp(-q / 2); s += w; sx += w * P[i][0]; sy += w * P[i][1]; } return s ? [sx / s, sy / s] : x; };
  C.msPath = function (P, x, h, flat) { var path = [x]; for (var i = 0; i < 400; i++) { var y = C.msStep(P, x, h, flat), e = Math.hypot(y[0] - x[0], y[1] - x[1]); path.push(y); x = y; if (e < 1e-5) break; } return path; };
  C.density = function (P, x, h) { var s = 0; for (var i = 0; i < P.length; i++) { var u = P[i][0] - x[0], v = P[i][1] - x[1]; s += Math.exp(-(u * u + v * v) / (2 * h * h)); } return s / (P.length * 2 * Math.PI * h * h); };
  C.group = function (E, tol) { var M = [], L = E.map(function (e) { for (var i = 0; i < M.length; i++) if (Math.hypot(e[0] - M[i][0], e[1] - M[i][1]) < tol) return i; M.push(e); return M.length - 1; }); return { M: M, L: L }; };
  reg('seg-mean-shift', {
    title: { en: 'Every point climbs to a mode', zh: '每個點都往眾數爬升' },
    try: { en: 'Drag the ring and follow its path. Then change the bandwidth from 0.02 up to 0.25 and watch the number of modes.', zh: '拖曳圓環並觀察它的路徑。接著把頻寬從 0.02 調到 0.25，觀察眾數的數量。' },
    observe: { en: 'Steps are long on the slopes of the density and short near the top. All points that reach the same top form one cluster, and nobody had to say how many clusters there are. The bandwidth decides instead: a very small one leaves many modes, some of them single stray points, and a large one merges everything into one.', zh: '在密度的山坡上步伐較大，接近山頂時步伐變小。到達同一山頂的點構成一群，而且不必事先指定群數。決定群數的是頻寬：頻寬很小時會留下許多眾數，有些只是單一的零星點；頻寬很大時全部併成一個。' },
    panels: [
      { id: 'a', span: 6, ratio: .9, label: { en: 'Density estimate with the path of the ring', zh: '密度估計與圓環的路徑' }, caption: { en: 'Estimated density (light = high) and the path of the ring. Its radius is h.', zh: '估計的密度（越亮越高）與圓環的路徑，圓環半徑為 h。' } },
      { id: 'b', span: 6, ratio: .9, label: { en: 'Paths of all points, coloured by the mode they reach', zh: '所有點的路徑，依到達的眾數上色' }, caption: { en: 'Paths of all points. Diamonds: modes.', zh: '所有點的路徑。菱形：眾數。' } }
    ],
    points: [{ id: 's', panel: 'a', x: .42, y: .16, bounds: [.02, .02, .98, .98], step: .01, color: 'c2', label: { en: 'Start of the window', zh: '視窗起點' } }],
    controls: [
      { id: 'h', type: 'range', label: { en: 'Bandwidth h', zh: '頻寬 h' }, min: .02, max: .25, step: .01, value: .07 },
      { id: 'k', type: 'select', label: { en: 'Window', zh: '視窗' }, value: 'gauss', options: [{ value: 'gauss', label: { en: 'Gaussian weights', zh: '高斯權重' } }, { value: 'flat', label: { en: 'Flat disc of radius h', zh: '半徑 h 的均勻圓盤' } }] }
    ],
    readouts: [{ id: 'm', label: { en: 'Modes', zh: '眾數個數' } }, { id: 'n', label: { en: 'Steps of the ring', zh: '圓環的步數' } }, { id: 'f', label: { en: 'Longest step', zh: '最長的一步' } }, { id: 'd', label: { en: 'Density at start → end', zh: '密度：起點 → 終點' } }],
    draw: function (d) {
      var v = d.v, P = C.msData, flat = v.k === 'flat', col = [d.colors.c1, d.colors.c2, d.colors.c3, d.colors.c4, d.colors.c5];
      var F = d.memo('F', [v.h], function () { return CV.img(56, 50, function (x, y) { return C.density(P, [(x + .5) / 56, (y + .5) / 50], v.h); }); });
      var A = d.memo('A', [v.h, v.k], function () { var W = P.map(function (p) { return C.msPath(P, p, v.h, flat); }), g = C.group(W.map(function (w) { return w[w.length - 1]; }), flat ? v.h / 2 : .01); return { W: W, M: g.M, L: g.L }; });
      var p = d.panels.a, g = p.ctx; D.image(g, F, 0, 0, p.w, p.h, { min: 0, max: CV.stats(F).max, cmap: 'heat', smooth: true }); P.forEach(function (q) { D.dot(g, q[0] * p.w, q[1] * p.h, 1.8, '#ffffff'); });
      var w = C.msPath(P, [d.pts.s.x, d.pts.s.y], v.h, flat), e = w[w.length - 1], big = 0; for (var i = 1; i < w.length; i++) { big = Math.max(big, Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1])); D.line(g, w[i - 1][0] * p.w, w[i - 1][1] * p.h, w[i][0] * p.w, w[i][1] * p.h, MARK, 2.4); D.dot(g, w[i][0] * p.w, w[i][1] * p.h, 2.6, MARK); }
      [[w[0], MARK2], [e, MARK]].forEach(function (q) { D.ellipse(g, q[0][0] * p.w, q[0][1] * p.h, v.h * p.w, v.h * p.h, 0, 'rgb(10 16 20 / .7)', null, 4); D.ellipse(g, q[0][0] * p.w, q[0][1] * p.h, v.h * p.w, v.h * p.h, 0, q[1], null, 2); });
      p = d.panels.b; g = p.ctx; g.strokeStyle = d.colors.rule; g.strokeRect(.5, .5, p.w - 1, p.h - 1);
      g.globalAlpha = .55; A.W.forEach(function (w, i) { g.strokeStyle = col[A.L[i] % 5]; g.lineWidth = 1; g.beginPath(); w.forEach(function (q, j) { j ? g.lineTo(q[0] * p.w, q[1] * p.h) : g.moveTo(q[0] * p.w, q[1] * p.h); }); g.stroke(); }); g.globalAlpha = 1;
      P.forEach(function (q, i) { shape(g, q[0] * p.w, q[1] * p.h, A.L[i] % 4, col[A.L[i] % 5], 3.4); }); A.M.forEach(function (m, j) { mark(g, m[0] * p.w, m[1] * p.h, col[j % 5], d.colors.ink); });
      d.out('m', String(A.M.length)); d.out('n', String(w.length - 1)); d.out('f', CV.fix(big, 3)); d.out('d', CV.fix(C.density(P, w[0], v.h), 2) + ' → ' + CV.fix(C.density(P, e, v.h), 2));
    }
  });

  /* ───────────────────────────── 7. mean shift on a picture, joint position and colour ───────────────────────────── */
  C.msFilter = function (im, hs, hr) {   // flat windows; the picture itself is never changed while pixels move
    var W = im.w, H = im.h, n = W * H, o = CV.rgb(W, H), X = new Float32Array(n), Y = new Float32Array(n), hr2 = hr * hr, hs2 = hs * hs, R = im.r, G = im.g, B = im.b;
    for (var i = 0; i < n; i++) {
      var x = i % W, y = (i - x) / W, r = R[i], g = G[i], b = B[i];
      for (var it = 0; it < 12; it++) {
        var s = 0, sx = 0, sy = 0, sr = 0, sg = 0, sb = 0, x0 = Math.max(0, Math.ceil(x - hs)), x1 = Math.min(W - 1, Math.floor(x + hs)), y0 = Math.max(0, Math.ceil(y - hs)), y1 = Math.min(H - 1, Math.floor(y + hs));
        for (var v = y0; v <= y1; v++) {
          var dy = (v - y) * (v - y), u = x0, w = x1; while (u <= w && (u - x) * (u - x) + dy > hs2) u++; while (w >= u && (w - x) * (w - x) + dy > hs2) w--;   // the part of this row inside the disc
          for (var k = v * W + u; u <= w; u++, k++) { var kr = R[k], a = kr - r; if (a * a > hr2) continue; var kg = G[k], kb = B[k], c = kg - g, e = kb - b; if (a * a + c * c + e * e > hr2) continue; s++; sx += u; sy += v; sr += kr; sg += kg; sb += kb; }
        }
        if (!s) break; var nx = sx / s, ny = sy / s, nr = sr / s, ng = sg / s, nb = sb / s, m = Math.abs(nx - x) + Math.abs(ny - y) + Math.abs(nr - r) + Math.abs(ng - g) + Math.abs(nb - b); x = nx; y = ny; r = nr; g = ng; b = nb; if (m < .1) break;
      }
      X[i] = x; Y[i] = y; o.r[i] = r; o.g[i] = g; o.b[i] = b;
    }
    o.X = X; o.Y = Y; return o;
  };
  function finder(n) { var p = []; for (var i = 0; i < n; i++) p.push(i); return function f(i) { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return { join: function (r) { p[r] = i; }, i: i }; }; }
  C.msRegions = function (o, hs, hr) {   // neighbouring pixels join when their end points are close in position and in colour
    var W = o.w, n = W * o.h, X = o.X, Y = o.Y, R = o.r, G = o.g, B = o.b, p = new Int32Array(n), id = new Int32Array(n).fill(-1), L = new Array(n), k = 0, i;
    var root = function (i) { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; };
    var link = function (a, b) { var x = X[a] - X[b], y = Y[a] - Y[b], r = R[a] - R[b], g = G[a] - G[b], u = B[a] - B[b]; if (x * x + y * y < hs * hs && r * r + g * g + u * u < hr * hr) p[root(a)] = root(b); };
    for (i = 0; i < n; i++) p[i] = i;
    for (i = 0; i < n; i++) { if (i % W + 1 < W) link(i, i + 1); if (i + W < n) link(i, i + W); }
    for (i = 0; i < n; i++) { var r = root(i); if (id[r] < 0) id[r] = k++; L[i] = id[r]; } return { L: L, n: k };
  };
  reg('seg-mean-shift-image', {
    title: { en: 'Mean shift in position and colour together', zh: '在位置與顏色的聯合空間做平均移動' },
    try: { en: 'Raise the colour bandwidth from 8 to 60 with the spatial bandwidth at 5. Then set the colour bandwidth back to 24 and change the spatial one.', zh: '把空間頻寬固定在 5，將顏色頻寬從 8 提高到 60。接著把顏色頻寬調回 24，改變空間頻寬。' },
    observe: { en: 'Texture and noise disappear while strong borders stay sharp, because pixels on the other side of a border lie outside the colour window. A wider colour window leaves fewer regions, and at 60 different objects begin to run together.', zh: '紋理與雜訊消失，明顯的邊界卻保持銳利，因為邊界另一側的像素落在顏色視窗之外。顏色視窗越寬，區域越少；到了 60，不同的物體開始混在一起。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Input', zh: '輸入影像' }, caption: { en: 'Input.', zh: '輸入影像。' } },
      { id: 'b', span: 4, spanM: 6, ratio: .75, label: { en: 'Each pixel painted with the colour of its mode', zh: '每個像素塗上其眾數的顏色' }, caption: { en: 'Colour of the mode each pixel reaches.', zh: '每個像素到達之眾數的顏色。' } },
      { id: 'c', span: 4, spanM: 6, ratio: .75, label: { en: 'Regions painted with their mean colour', zh: '以平均顏色塗色的區域' }, caption: { en: 'Regions, each in its mean colour.', zh: '各區域以平均顏色呈現。' } }
    ],
    controls: [
      { id: 'img', type: 'image', color: true, max: 72, label: { en: 'Image', zh: '影像' }, value: 'scene', options: [{ value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.sceneRGB(72, 54); } }] },
      { id: 'hs', type: 'range', label: { en: 'Spatial bandwidth hₛ', zh: '空間頻寬 hₛ' }, min: 1, max: 7, step: 1, value: 5, unit: ' px' },
      { id: 'hr', type: 'range', label: { en: 'Colour bandwidth hᵣ', zh: '顏色頻寬 hᵣ' }, min: 4, max: 80, step: 4, value: 24 }
    ],
    readouts: [{ id: 'n', label: { en: 'Regions', zh: '區域數' } }, { id: 'b', label: { en: 'Regions of 20 pixels or more', zh: '20 像素以上的區域' } }],
    draw: function (d) {
      var v = d.v, im = d.image('img'), o = d.memo('o', [im, v.hs, v.hr], function () { return C.msFilter(im, v.hs, v.hr); }), R = d.memo('R', [o], function () { return C.msRegions(o, v.hs, v.hr); });
      [['a', im], ['b', o], ['c', C.paint(im, R.L)]].forEach(function (q) { var p = d.panels[q[0]], f = fit(p, im.w, im.h); D.image(p.ctx, q[1], f[0], f[1], im.w * f[2], im.h * f[2]); });
      var c = new Array(R.n).fill(0); R.L.forEach(function (l) { c[l]++; }); d.out('n', String(R.n)); d.out('b', String(c.filter(function (z) { return z >= 20; }).length));
    }
  });

  /* ───────────────────────────── 8. minimum cut against normalised cut ───────────────────────────── */
  C.affinity = function (P, s) { return P.map(function (p, i) { return P.map(function (q, j) { return i === j ? 0 : Math.exp(-((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1])) / (s * s)); }); }); };
  C.cutValue = function (W, side) { var c = 0, a = 0, b = 0; W.forEach(function (r, i) { r.forEach(function (w, j) { if (side[i]) a += w; else b += w; if (side[i] && !side[j]) c += w; }); }); return { cut: c, ncut: a && b ? c / a + c / b : Infinity }; };
  C.bruteCut = function (W) {   // every division of the nodes; node 0 is always on side 0
    var n = W.length, deg = W.map(function (r) { return r.reduce(function (a, b) { return a + b; }, 0); }), tot = deg.reduce(function (a, b) { return a + b; }, 0), side = new Array(n).fill(0), cut = 0, vol = 0, best = { cut: Infinity }, bn = { ncut: Infinity };
    for (var g = 1; g < 1 << (n - 1); g++) {   // Gray code: one node changes side at a time
      var k = 1 + Math.round(Math.log2(g & -g)), s = side[k], d = 0; for (var j = 0; j < n; j++) if (j !== k) d += side[j] === s ? W[k][j] : -W[k][j]; cut += d; side[k] = 1 - s; vol += side[k] ? deg[k] : -deg[k];
      var nc = cut / vol + cut / (tot - vol); if (cut < best.cut - 1e-12) best = { cut: cut, ncut: nc, side: side.slice() }; if (nc < bn.ncut - 1e-12) bn = { cut: cut, ncut: nc, side: side.slice() };
    }
    return { min: best, norm: bn };
  };
  C.spectral = function (W) {   // D^-1/2 (D − W) D^-1/2 z = λ z, y = D^-1/2 z, then the best splitting point
    var deg = W.map(function (r) { return r.reduce(function (a, b) { return a + b; }, 0); }), L = W.map(function (r, i) { return r.map(function (w, j) { return ((i === j ? deg[i] : 0) - w) / Math.sqrt(deg[i] * deg[j]); }); });
    var e = CV.mat.eigSym(L), n = W.length, y = e.vectors[n - 2].map(function (z, i) { return z / Math.sqrt(deg[i]); }), o = y.slice().sort(function (a, b) { return a - b; }), best = { ncut: Infinity };
    for (var i = 0; i < n - 1; i++) { var t = (o[i] + o[i + 1]) / 2, side = y.map(function (z) { return z > t ? 1 : 0; }), c = C.cutValue(W, side); if (c.ncut < best.ncut) best = { cut: c.cut, ncut: c.ncut, side: side, t: t }; }
    best.y = y; best.l2 = e.values[n - 2]; best.l1 = e.values[n - 1]; return best;
  };
  C.ncPoints = [[.14, .3], [.2, .5], [.13, .7], [.28, .22], [.33, .42], [.3, .66], [.4, .56], [.6, .4], [.68, .6], [.74, .36], [.8, .54], [.93, .86]];
  reg('seg-ncut', {
    title: { en: 'Two ways to cut a graph', zh: '切割圖的兩種準則' },
    try: { en: 'Compare the three criteria. Then drag the lonely node 12 to the right group, next to nodes 9 and 11. Finally change σ.', zh: '比較三種準則。接著把孤立的節點 12 拖進右邊那群，放在節點 9 與 11 旁邊。最後改變 σ。' },
    observe: { en: 'The minimum cut separates a single node, because only a few weak links have to be broken. The normalised cut separates the two groups. The eigenvector gives the same division here without trying all 2047 divisions, and λ₂ is never larger than the best Ncut. Once the lonely node has joined the right group, all three criteria agree.', zh: '最小切割只分出單一節點，因為只需要切斷少數微弱的連結。正規化切割則分開兩群。在這裡，特徵向量不必嘗試全部 2047 種分法就得到相同的結果，而且 λ₂ 不會大於最佳的 Ncut。孤立節點併入右邊那群之後，三種準則的結果一致。' },
    panels: [
      { id: 'a', span: 7, ratio: .72, label: { en: 'Graph with affinities as line width', zh: '以線寬表示親和度的圖' }, caption: { en: 'Thicker line: higher affinity. Dashed orange: links that are cut.', zh: '線越粗，親和度越高。橘色虛線：被切斷的連結。' } },
      { id: 'b', span: 5, ratio: 1, label: { en: 'Second smallest eigenvector, sorted', zh: '第二小特徵值的特徵向量（已排序）' }, caption: { en: 'One bar per node: its value in y₂. Dashed line: best splitting point.', zh: '每個節點一根長條，高度為 y₂ 的分量。虛線：最佳分割點。' } }
    ],
    points: C.ncPoints.map(function (p, i) { return { id: 'n' + i, panel: 'a', x: p[0], y: p[1], bounds: [.04, .05, .96, .95], step: .01, color: 'c5', label: { en: 'Node ' + (i + 1), zh: '節點 ' + (i + 1) } }; }),
    controls: [
      { id: 'c', type: 'select', label: { en: 'Criterion', zh: '準則' }, value: 'min', options: [{ value: 'min', label: { en: 'Minimum cut (all divisions tried)', zh: '最小切割（嘗試所有分法）' } }, { value: 'norm', label: { en: 'Normalised cut (all divisions tried)', zh: '正規化切割（嘗試所有分法）' } }, { value: 'eig', label: { en: 'Eigenvector with best splitting point', zh: '特徵向量加上最佳分割點' } }] },
      { id: 's', type: 'range', label: { en: 'Affinity scale σ', zh: '親和度尺度 σ' }, min: .08, max: .5, step: .01, value: .2 }
    ],
    readouts: [{ id: 'z', label: { en: 'Nodes on each side', zh: '兩側的節點數' } }, { id: 'u', label: 'cut(A, B)' }, { id: 'n', label: 'Ncut(A, B)' }, { id: 'l', label: { en: 'λ₂ (lower bound of Ncut)', zh: 'λ₂（Ncut 的下界）' } }, { id: 'b', label: { en: 'Best possible Ncut', zh: '可能的最佳 Ncut' } }],
    draw: function (d) {
      var v = d.v, P = C.ncPoints.map(function (_, i) { return [d.pts['n' + i].x, d.pts['n' + i].y * .72]; }), key = [v.s].concat([].concat.apply([], P)), W = d.memo('W', key, function () { return C.affinity(P, v.s); }), B = d.memo('B', key, function () { return C.bruteCut(W); }), E = d.memo('E', key, function () { return C.spectral(W); });
      var S = v.c === 'min' ? B.min : v.c === 'norm' ? B.norm : E, p = d.panels.a, g = p.ctx, n = P.length, X = function (i) { return P[i][0] * p.w; }, Y = function (i) { return P[i][1] / .72 * p.h; }, i, j;
      g.strokeStyle = d.colors.rule; g.strokeRect(.5, .5, p.w - 1, p.h - 1);
      for (i = 0; i < n; i++) for (j = 0; j < i; j++) { var w = W[i][j], x = S.side[i] !== S.side[j]; if (w < .004) continue; D.line(g, X(i), Y(i), X(j), Y(j), x ? d.colors.c2 : d.colors.ink3, .6 + 5 * w, x ? [5, 5] : null); }
      var first = S.side[0]; for (i = 0; i < n; i++) { shape(g, X(i), Y(i), S.side[i] === first ? 0 : 1, d.colors.paper, 17); shape(g, X(i), Y(i), S.side[i] === first ? 0 : 1, S.side[i] === first ? d.colors.c1 : d.colors.c3, 15); CV.draw.text(g, String(i + 1), X(i), Y(i) - 24, { color: d.colors.ink, halo: d.colors.paper, align: 'center', size: 13 }); }
      p = d.panels.b; var o = E.y.map(function (z, i) { return [z, i]; }).sort(function (a, b) { return a[0] - b[0]; }), ys = o.map(function (q) { return q[0]; }), m = Math.max(Math.abs(ys[0]), Math.abs(ys[n - 1])) * 1.12;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, n - .4], ylim: [-m, m], xticks: ys.map(function (_, i) { return i; }), xfmt: function (i) { return String(o[i][1] + 1); }, yticks: [0], xlabel: { en: 'node, sorted by its value', zh: '節點（依數值排序）' }, ylabel: 'y₂', series: [{ type: 'bar', y: ys, width: .7, colors: o.map(function (q) { return S.side[q[1]] === first ? d.colors.c1 : d.colors.c3; }) }, { type: 'hline', y: 0, color: d.colors.ink3, width: 1 }, { type: 'hline', y: E.t, color: d.colors.c2, dash: true }] });
      var a = S.side.filter(function (z) { return z === first; }).length; d.out('z', a + ' + ' + (n - a)); d.out('u', S.cut); d.out('n', S.ncut); d.out('l', Math.max(0, E.l2)); d.out('b', B.norm.ncut);
    }
  });

  /* ───────────────────────────── 9. split and merge ───────────────────────────── */
  /* test 'std': split while the standard deviation of the block is above T; 'quad': while the means of its four quarters differ by more than T */
  C.split = function (im, T, min, test) {
    var W = im.w, H = im.h, S = new Float64Array((W + 1) * (H + 1)), Q = new Float64Array((W + 1) * (H + 1)), x, y, leaves = [];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var v = im.d[y * W + x], i = (y + 1) * (W + 1) + x + 1; S[i] = v + S[i - 1] + S[i - W - 1] - S[i - W - 2]; Q[i] = v * v + Q[i - 1] + Q[i - W - 1] - Q[i - W - 2]; }
    var sum = function (A, x, y, w, h) { var a = y * (W + 1) + x, b = (y + h) * (W + 1) + x; return A[b + w] - A[b] - A[a + w] + A[a]; }, mean = function (r) { return sum(S, r[0], r[1], r[2], r[3]) / (r[2] * r[3]); };
    (function go(x, y, w, h, depth) {
      var m = sum(S, x, y, w, h) / (w * h), sd = Math.sqrt(Math.max(0, sum(Q, x, y, w, h) / (w * h) - m * m)), a = w >> 1, b = h >> 1, big = a >= min && b >= min;
      if (big) { var k = [[x, y, a, b], [x + a, y, w - a, b], [x, y + b, a, h - b], [x + a, y + b, w - a, h - b]], ms = k.map(mean), bad = test === 'std' ? sd > T : Math.max.apply(null, ms) - Math.min.apply(null, ms) > T; if (bad) return k.forEach(function (r) { go(r[0], r[1], r[2], r[3], depth + 1); }); }
      leaves.push({ x: x, y: y, w: w, h: h, m: m, sd: sd, depth: depth });
    })(0, 0, W, H, 0);
    return leaves;
  };
  C.merge = function (im, leaves, T) {   // join touching regions, most similar first, while their means differ by at most T
    var W = im.w, n = leaves.length, own = new Int32Array(W * im.h), f = finder(n), A = leaves.map(function (l) { return l.w * l.h; }), M = leaves.map(function (l) { return l.m; }), seen = {}, E = [], x, y;
    leaves.forEach(function (l, i) { for (var y = l.y; y < l.y + l.h; y++) for (var x = l.x; x < l.x + l.w; x++) own[y * W + x] = i; });
    var add = function (a, b) { var k = a < b ? a * n + b : b * n + a; if (a !== b && !seen[k]) { seen[k] = 1; E.push([a, b]); } };
    for (y = 0; y < im.h; y++) for (x = 0; x < W; x++) { var i = y * W + x; if (x + 1 < W) add(own[i], own[i + 1]); if (y + 1 < im.h) add(own[i], own[i + W]); }
    for (var go = T >= 0; go;) { go = false; E = E.map(function (e) { return [f(e[0]).i, f(e[1]).i]; }).filter(function (e) { return e[0] !== e[1]; }).sort(function (a, b) { return Math.abs(M[a[0]] - M[a[1]]) - Math.abs(M[b[0]] - M[b[1]]); }); E.forEach(function (e) { var a = f(e[0]), b = f(e[1]); if (a.i === b.i || Math.abs(M[a.i] - M[b.i]) > T) return; M[b.i] = (M[a.i] * A[a.i] + M[b.i] * A[b.i]) / (A[a.i] + A[b.i]); A[b.i] += A[a.i]; a.join(b.i); go = true; }); }
    var id = {}, k = 0, L = Array.from(own, function (o) { var r = f(o).i; if (!(r in id)) id[r] = k++; return id[r]; }), inv = []; Object.keys(id).forEach(function (r) { inv[id[r]] = M[r]; }); return { L: L, n: k, M: inv };
  };
  C.smImages = { scene: function () { return round(CV.test.scene(128, 128)); }, disc: function () { return round(CV.test.addNoise(CV.test.disc(128, 128, 63.5, 63.5, 34, 70, 180, 1), 4, 3)); }, coins: function () { return round(CV.test.addNoise(CV.test.coins(128, 128), 4, 2)); } };
  reg('seg-quadtree', {
    title: { en: 'Split into blocks, then merge the neighbours', zh: '先分裂成區塊，再合併相鄰者' },
    try: { en: 'Switch merging off and on. Then choose the centred disc and change the split test to “means of the four quarters”.', zh: '關閉再打開合併。接著選擇「置中的圓盤」，並把分裂測試改為「四個象限的平均」。' },
    observe: { en: 'Splitting alone cuts one uniform area into many blocks and leaves staircase borders. Merging joins blocks that never had the same parent. On the centred disc the four quarters have almost equal means, so that test never splits, although the picture clearly holds two regions. The standard deviation notices.', zh: '只做分裂會把一塊均勻區域切成許多方塊，並留下階梯狀邊界。合併能連接原本不屬於同一父節點的方塊。置中的圓盤四個象限的平均幾乎相同，因此該測試完全不分裂，儘管畫面明顯有兩個區域；標準差則能察覺。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Input', zh: '輸入影像' }, caption: { en: 'Input.', zh: '輸入影像。' } },
      { id: 'b', span: 4, spanM: 6, ratio: 1, label: { en: 'Blocks after splitting', zh: '分裂後的區塊' }, caption: { en: 'Leaves of the quadtree.', zh: '四元樹的葉節點。' } },
      { id: 'c', span: 4, spanM: 6, ratio: 1, label: { en: 'Regions after merging', zh: '合併後的區域' }, caption: { en: 'Regions in their mean grey, with borders.', zh: '各區域的平均灰階與邊界。' } }
    ],
    controls: [
      { id: 'img', type: 'image', max: 128, label: { en: 'Image', zh: '影像' }, value: 'scene', options: [{ value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: C.smImages.scene }, { value: 'disc', label: { en: 'Centred disc', zh: '置中的圓盤' }, make: C.smImages.disc }, { value: 'coins', label: { en: 'Coins', zh: '硬幣' }, make: C.smImages.coins }] },
      { id: 'q', type: 'select', label: { en: 'Split a block when it is large:', zh: '下列數值過大時分裂：' }, value: 'std', options: [{ value: 'std', label: { en: 'standard deviation', zh: '標準差' } }, { value: 'quad', label: { en: 'means of the four quarters', zh: '四個象限的平均' } }] },
      { id: 't', type: 'range', label: { en: 'Split threshold', zh: '分裂閾值' }, min: 2, max: 60, step: 1, value: 10 },
      { id: 'm', type: 'select', label: { en: 'Smallest block', zh: '最小區塊' }, value: '4', options: ['2', '4', '8', '16'].map(function (s) { return { value: s, label: s + ' × ' + s }; }) },
      { id: 'on', type: 'checkbox', label: { en: 'Merge neighbours', zh: '合併相鄰區域' }, value: true },
      { id: 'g', type: 'range', label: { en: 'Merge threshold', zh: '合併閾值' }, min: 0, max: 60, step: 1, value: 14, disabled: function (d) { return !d.v.on; } }
    ],
    readouts: [{ id: 'l', label: { en: 'Blocks after splitting', zh: '分裂後的區塊數' } }, { id: 'r', label: { en: 'Regions after merging', zh: '合併後的區域數' } }, { id: 'e', label: { en: 'RMS error of the region means', zh: '以區域平均表示的 RMS 誤差' } }],
    draw: function (d) {
      var v = d.v, im = d.image('img'), S = d.memo('S', [im, v.t, v.m, v.q], function () { return C.split(im, v.t, +v.m, v.q); }), R = d.memo('R', [S, v.on, v.g], function () { return C.merge(im, S, v.on ? v.g : -1); });
      var flat = CV.img(im.w, im.h, function (x, y) { return R.M[R.L[y * im.w + x]]; }), p = d.panels.a, f = fit(p, im.w, im.h); D.image(p.ctx, im, f[0], f[1], im.w * f[2], im.h * f[2]);
      p = d.panels.b; f = fit(p, im.w, im.h); D.image(p.ctx, im, f[0], f[1], im.w * f[2], im.h * f[2]); p.ctx.strokeStyle = MARK; p.ctx.lineWidth = 1; S.forEach(function (l) { p.ctx.strokeRect(f[0] + l.x * f[2], f[1] + l.y * f[2], l.w * f[2], l.h * f[2]); });
      p = d.panels.c; f = fit(p, im.w, im.h); D.image(p.ctx, flat, f[0], f[1], im.w * f[2], im.h * f[2]); p.ctx.strokeStyle = MARK; p.ctx.lineWidth = 1.4; p.ctx.beginPath();
      for (var y = 0; y < im.h; y++) for (var x = 0; x < im.w; x++) { var i = y * im.w + x, X = f[0] + (x + 1) * f[2], Y = f[1] + (y + 1) * f[2]; if (x + 1 < im.w && R.L[i] !== R.L[i + 1]) { p.ctx.moveTo(X, Y - f[2]); p.ctx.lineTo(X, Y); } if (y + 1 < im.h && R.L[i] !== R.L[i + im.w]) { p.ctx.moveTo(X - f[2], Y); p.ctx.lineTo(X, Y); } } p.ctx.stroke();
      var e = 0; im.d.forEach(function (z, i) { e += (z - flat.d[i]) * (z - flat.d[i]); }); d.out('l', String(S.length)); d.out('r', String(R.n)); d.out('e', CV.fix(Math.sqrt(e / im.d.length), 1));
    }
  });

  /* ───────────────────────────── 10. live wire: shortest path from a seed ───────────────────────────── */
  C.localCost = function (im, gamma) { var G = CV.sobel(CV.blur(im, .8)).mag, top = CV.stats(G).max || 1; return { G: G, top: top, c: CV.map(G, function (g) { return .02 + Math.pow(1 - g / top, gamma); }) }; };
  C.dijkstra = function (c, s) {   // distance and predecessor of every pixel; step cost = length × mean local cost of the two pixels
    var W = c.w, h = c.h, n = c.d.length, C0 = c.d, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n), key = new Float64Array(8 * n + 1), at = new Int32Array(8 * n + 1), size = 1; dist[s] = 0; at[0] = s;
    var push = function (d, v) { var i = size++; while (i && key[(i - 1) >> 1] > d) { key[i] = key[(i - 1) >> 1]; at[i] = at[(i - 1) >> 1]; i = (i - 1) >> 1; } key[i] = d; at[i] = v; };
    var pop = function () { var r = at[0], d = key[--size], v = at[size], i = 0, k; if (size) { while ((k = 2 * i + 1) < size) { if (k + 1 < size && key[k + 1] < key[k]) k++; if (key[k] >= d) break; key[i] = key[k]; at[i] = at[k]; i = k; } key[i] = d; at[i] = v; } return r; };
    while (size) { var q = pop(); if (done[q]) continue; done[q] = 1; var x = q % W, y = (q - x) / W; for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) { var u = x + i, v = y + j, r = v * W + u; if (!i && !j || u < 0 || v < 0 || u >= W || v >= h || done[r]) continue; var e = dist[q] + (i && j ? Math.SQRT2 : 1) * (C0[q] + C0[r]) / 2; if (e < dist[r]) { dist[r] = e; prev[r] = q; push(e, r); } } }
    return { dist: dist, prev: prev };
  };
  C.trace = function (T, t) { var p = [t]; while (T.prev[t] >= 0) { t = T.prev[t]; p.push(t); } return p.reverse(); };
  C.wireImages = { coins: function () { return round(CV.test.addNoise(CV.test.coins(128, 96), 5, 2)); }, scene: function () { return round(CV.test.scene(128, 96)); } };
  reg('seg-scissors', {
    title: { en: 'Live wire: the path snaps to the border', zh: 'Live wire：路徑自動貼合邊界' },
    try: { en: 'Drag the free end (2) along the outline of the coin, then to another coin. After that, set “Attraction to edges” to 0.', zh: '沿著硬幣輪廓拖曳自由端（2），再把它拖到另一枚硬幣。接著把「邊緣吸引力」設為 0。' },
    observe: { en: 'While the free end follows the outline, the path clings to it, because pixels on a strong edge are cheap. On the far side the path suddenly jumps to the other way round: that is the moment to place a new seed. With attraction 0 every pixel costs the same and the path takes the shortest way, straight through the coin.', zh: '自由端沿輪廓移動時，路徑會貼著輪廓，因為強邊緣上的像素成本很低。到了另一側，路徑會突然跳到反方向繞行：這就是該放下新種子點的時刻。吸引力為 0 時，每個像素的成本相同，路徑便走最短的路，直接穿過硬幣。' },
    panels: [
      { id: 'a', span: 6, ratio: .75, label: { en: 'Image with the optimal path', zh: '影像與最佳路徑' }, caption: { en: 'Optimal path from the seed (1) to the free end (2).', zh: '從種子點（1）到自由端（2）的最佳路徑。' } },
      { id: 'b', span: 6, ratio: .75, label: { en: 'Local cost or accumulated cost', zh: '局部成本或累積成本' }, caption: function (d) { return d.v.show === 'c' ? { en: 'Local cost: dark = cheap.', zh: '局部成本：越暗越便宜。' } : { en: 'Lowest total cost from the seed: dark = cheap.', zh: '從種子點出發的最低總成本：越暗越便宜。' }; } }
    ],
    points: [{ id: 's', panel: 'a', x: .188, y: .62, bounds: [.01, .01, .99, .99], step: .008, color: 'c3', label: { en: 'Seed', zh: '種子點' } }, { id: 'e', panel: 'a', x: .36, y: .5, bounds: [.01, .01, .99, .99], step: .008, color: 'c2', label: { en: 'Free end', zh: '自由端' } }],
    controls: [
      { id: 'img', type: 'image', max: 128, label: { en: 'Image', zh: '影像' }, value: 'coins', options: [{ value: 'coins', label: { en: 'Coins', zh: '硬幣' }, make: C.wireImages.coins }, { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: C.wireImages.scene }] },
      { id: 'g', type: 'range', label: { en: 'Attraction to edges γ', zh: '邊緣吸引力 γ' }, min: 0, max: 6, step: .5, value: 3 },
      { id: 'show', type: 'select', label: { en: 'Right picture', zh: '右圖' }, value: 'c', options: [{ value: 'c', label: { en: 'Local cost', zh: '局部成本' } }, { value: 'd', label: { en: 'Accumulated cost', zh: '累積成本' } }] }
    ],
    readouts: [{ id: 'c', label: { en: 'Cost of the path', zh: '路徑成本' } }, { id: 'l', label: { en: 'Length', zh: '長度' } }, { id: 's', label: { en: 'Straight-line distance', zh: '直線距離' } }],
    draw: function (d) {
      var v = d.v, im = d.image('img'), W = im.w, p = d.panels.a, f = fit(p, W, im.h), at = function (q) { var x = CV.clamp(Math.floor((q.x * p.w - f[0]) / f[2]), 0, W - 1), y = CV.clamp(Math.floor((q.y * p.h - f[1]) / f[2]), 0, im.h - 1); return y * W + x; };
      var K = d.memo('K', [im, v.g], function () { return C.localCost(im, v.g); }), s = at(d.pts.s), e = at(d.pts.e), T = d.memo('T', [K, s], function () { return C.dijkstra(K.c, s); }), way = C.trace(T, e), len = 0;
      var xy = way.map(function (q) { return [q % W, Math.floor(q / W)]; }); for (var i = 1; i < xy.length; i++) len += Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]);
      var acc = v.show === 'd' ? CV.img(W, im.h, function (x, y) { return T.dist[y * W + x]; }) : null;
      D.image(p.ctx, im, f[0], f[1], W * f[2], im.h * f[2]); var b = d.panels.b; if (acc) D.image(b.ctx, acc, f[0], f[1], W * f[2], im.h * f[2], { min: 0, max: CV.stats(acc).max }); else D.image(b.ctx, K.c, f[0], f[1], W * f[2], im.h * f[2], { min: 0, max: 1.05 });
      [p.ctx, b.ctx].forEach(function (g) { [['rgb(10 16 20 / .75)', 5], [MARK, 2.4]].forEach(function (k) { g.strokeStyle = k[0]; g.lineWidth = k[1]; g.lineJoin = 'round'; g.beginPath(); xy.forEach(function (q, i) { var X = f[0] + (q[0] + .5) * f[2], Y = f[1] + (q[1] + .5) * f[2]; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); }); });
      var a = xy[0], z = xy[xy.length - 1]; d.out('c', CV.fix(T.dist[e], 2)); d.out('l', CV.fix(len, 1) + ' px'); d.out('s', CV.fix(Math.hypot(a[0] - z[0], a[1] - z[1]), 1) + ' px');
    }
  });
})();
