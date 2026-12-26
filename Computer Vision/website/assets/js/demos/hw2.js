/* Assignment 2, Harris corner detection: concept demos on synthetic pictures.
   They show how each stage behaves. Every result is computed here, nothing is precomputed. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', MARK2 = '#5fd0ff';           // marks drawn over pictures, legible on any grey

  /* ── shared helpers ── */
  function weights(n, s, where) { var c = where === 'peak' ? n >> 1 : (n - 1) / 2, k = [], t = 0, i; for (i = 0; i < n; i++) { k.push(Math.exp(-(i - c) * (i - c) / 2 / s / s)); t += k[i]; } return k.map(function (v) { return v / t; }); }
  function flat(n) { var k = []; for (var i = 0; i < n; i++) k.push(1 / n); return k; }
  /* rows, then columns. An even kernel is placed like in scipy.ndimage; `corr` skips the flip */
  function pass(im, k, corr) {
    var n = k.length, h = n >> 1, w = im.w, H = im.h, o = im;
    [0, 1].forEach(function (dir) { var src = o; o = CV.img(w, H, function (x, y) { var s = 0; for (var m = 0; m < n; m++) { var q = corr ? m - h : h - m; s += k[m] * (dir ? CV.at(src, x, y + q) : CV.at(src, x + q, y)); } return s; }); });
    return o;
  }
  function respond(im, n, s, win) {                     // blur, gradient, products, window, score with k = 0.04
    var g = CV.sobel(pass(im, weights(n, s)), 1 / 8), b = flat(win), f = function (a, c) { return pass(CV.zip(a, c, function (p, q) { return p * q; }), b); };
    return CV.harris({ xx: f(g.gx, g.gx), xy: f(g.gx, g.gy), yy: f(g.gy, g.gy) }, .04);
  }
  function maxima(R, n, thr) {                          // one mark per plateau: the first in reading order
    var out = [], a = n >> 1, b = n - 1 - a, w = R.w, h = R.h;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var v = R.d[y * w + x], ok = v > thr; if (!ok) continue;
      for (var j = Math.max(0, y - a); ok && j <= Math.min(h - 1, y + b); j++) for (var i = Math.max(0, x - a); i <= Math.min(w - 1, x + b); i++) { var q = R.d[j * w + i]; if (q > v || (q === v && (j < y || (j === y && i < x)))) { ok = false; break; } }
      if (ok) out.push({ x: x, y: y, v: v });
    }
    return out;
  }
  function root(R) { return CV.map(R, function (z) { return Math.sign(z) * Math.sqrt(Math.abs(z)); }); }
  function fit(p, w, h, s) { s = s || Math.min(p.w / w, p.h / h); return { x: (p.w - w * s) / 2, y: (p.h - h * s) / 2, s: s }; }
  function frame(d, p, f, w, h) { p.ctx.strokeStyle = d.colors.ruleStrong; p.ctx.lineWidth = 1; p.ctx.strokeRect(f.x + .5, f.y + .5, w * f.s - 1, h * f.s - 1); }
  function size(n) { return n + ' × ' + n; }

  /* ───────────────────────────── 1. what a truncated Gaussian looks like ───────────────────────────── */
  var FIELD = 41;
  function inside(n, s) { var a = n / 2 / s, N = 400, t = 0; for (var i = 0; i < N; i++) { var z = -a + (i + .5) * 2 * a / N; t += Math.exp(-z * z / 2); } t *= 2 * a / N / Math.sqrt(2 * Math.PI); return t * t; }
  reg('hw2-kernel', {
    title: { en: 'Kernel size against σ', zh: '核大小與 σ 的關係' },
    try: { en: 'Keep σ = 5 and set the size to 5, then to 10, then to 31. Write down the readouts each time. Then keep the size at 5 and change σ instead.', zh: '固定 σ = 5，把大小依序設為 5、10、31，並記下每次的讀數。接著把大小固定為 5，改為調整 σ。' },
    observe: { en: 'Compare the bars with the curve and with the dashed box. For which settings does the size decide how much is blurred, and for which does σ? The last two readouts put a number on it.', zh: '比較長條、曲線與虛線方框。哪些設定下，模糊程度由核大小決定？哪些設定下由 σ 決定？最後兩個讀數可以把它量化。' },
    panels: [
      { id: 'k', span: 4, ratio: 1, label: { en: 'Kernel weights as a picture', zh: '以影像呈現核的權重' }, caption: { en: 'Kernel weights in a field of 41 × 41 pixels, relative to the largest.', zh: '41 × 41 像素範圍內的核權重，以最大權重為基準。' } },
      { id: 'p', span: 4, ratio: 1, label: { en: 'Profile through the kernel', zh: '核的剖面' }, caption: { en: 'Bars: weights of the middle row. Line: the full Gaussian. Dashed: a box of the same size.', zh: '長條：中間一列的權重。曲線：完整的高斯。虛線：相同大小的方框。' } },
      { id: 'im', span: 4, ratio: 1, label: { en: 'Filtered picture', zh: '濾波後的影像' }, caption: { en: 'The picture after filtering.', zh: '濾波後的影像。' } }
    ],
    controls: [
      { id: 'n', type: 'range', label: { en: 'Kernel size', zh: '核大小' }, min: 3, max: 41, step: 1, value: 5, format: size },
      { id: 's', type: 'range', label: 'σ', min: .5, max: 10, step: .5, value: 5, unit: ' px' },
      { id: 'img', type: 'image', max: 128, label: { en: 'Image', zh: '影像' }, value: 'text', options: [
        { value: 'text', label: { en: 'Letters', zh: '文字' }, make: function () { return CV.crop(CV.test.text('CORNER', 3, 35, 225, 3), 0, -39, 123, 117); } },
        { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.scene(120, 120); } },
        { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(120, 120); } }] }
    ],
    readouts: [
      { id: 'm', label: { en: 'Share of the full Gaussian inside', zh: '核內所占完整高斯的比例' } },
      { id: 'b', label: { en: 'Weight at mid-side ÷ largest', zh: '邊中點權重 ÷ 最大權重' } },
      { id: 'sd', label: { en: 'Spread of these weights', zh: '這組權重的標準差' } },
      { id: 'sb', label: { en: 'Spread of a box of this size', zh: '同大小方框的標準差' } }],
    draw: function (d) {
      var v = d.v, n = v.n, c = (n - 1) / 2, w = weights(n, v.s), top = Math.max.apply(null, w), src = d.image('img'), out = d.memo('o', [src, n, v.s], function () { return pass(src, w); });
      var p = d.panels.k, u = p.w / FIELD, x0 = (p.w - n * u) / 2;
      p.ctx.fillStyle = d.colors.panel; p.ctx.fillRect(0, 0, p.w, p.h);
      D.image(p.ctx, CV.img(n, n, function (x, y) { return w[x] * w[y] / top / top; }), x0, x0, n * u, n * u, { min: 0, max: 1, cmap: 'heat' });
      p.ctx.strokeStyle = d.colors.ink; p.ctx.lineWidth = 1.2; p.ctx.strokeRect(x0, x0, n * u, n * u);
      p = d.panels.p; var xs = w.map(function (_, i) { return i - c; }), g0 = n % 2 ? 1 : Math.exp(-.125 / v.s / v.s);
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-21, 21], ylim: [0, 1.15], xticks: [-20, -10, 0, 10, 20], yticks: [0, .5, 1], xlabel: { en: 'pixels from the centre', zh: '與中心的距離（像素）' }, ylabel: { en: 'relative weight', zh: '相對權重' }, series: [
        { type: 'bar', x: xs, y: w.map(function (z) { return z / top; }), color: d.colors.c1 },
        { type: 'fn', f: function (x) { return Math.exp(-x * x / 2 / v.s / v.s) / g0; }, color: d.colors.c2, width: 2.2 },
        { type: 'line', x: [-n / 2, -n / 2, n / 2, n / 2], y: [0, 1, 1, 0], color: d.colors.ink2, dash: true, width: 1.4 }] });
      p = d.panels.im; var f = fit(p, src.w, src.h); D.image(p.ctx, out, f.x, f.y, src.w * f.s, src.h * f.s, { min: 0, max: 255 }); frame(d, p, f, src.w, src.h);
      var sd = Math.sqrt(w.reduce(function (t, z, i) { return t + z * xs[i] * xs[i]; }, 0));
      d.out('m', CV.fix(100 * inside(n, v.s), 1) + '%'); d.out('b', CV.fix(w[0] / top, 3)); d.out('sd', CV.fix(sd, 2) + ' px'); d.out('sb', CV.fix(Math.sqrt((n * n - 1) / 12), 2) + ' px');
    }
  });

  /* ───────────────────────────── 2. where is the centre of an even kernel? ───────────────────────────── */
  var E = 25, MID = 12;
  reg('hw2-even', {
    title: { en: 'The centre of an even kernel', zh: '偶數大小的核，中心在哪裡？' },
    try: { en: 'Step through the sizes 9, 10 and 11 and read the measured shift. At size 10, change where the weights are centred, then switch from convolution to correlation.', zh: '依序切換大小 9、10、11，讀取量測到的位移。在大小為 10 時，改變權重的中心位置，再把卷積換成互相關。' },
    observe: { en: 'Follow the cross (true position) and the dot (measured position). Which settings leave them on top of each other? When they separate, note the direction as well as the distance.', zh: '注意叉號（真正位置）與圓點（量測位置）。哪些設定下兩者重合？分開時，除了距離也請留意方向。' },
    panels: [
      { id: 'im', span: 5, ratio: 1, label: { en: 'Filtered test picture with true and measured position', zh: '濾波後的測試影像，標出真正與量測位置' }, caption: { en: 'Filtered picture, brightness stretched. Cross: true position. Dot: measured position.', zh: '濾波後的影像（亮度已拉伸）。叉號：真正位置。圓點：量測位置。' } },
      { id: 'p', span: 7, ratio: .7, label: { en: 'Middle row before and after filtering', zh: '濾波前後的中間一列' }, caption: { en: 'The row through the true position, before and after. Each curve is scaled to 0–1.', zh: '通過真正位置的那一列，濾波前後的比較。每條曲線縮放到 0–1。' } }
    ],
    controls: [
      { id: 'n', type: 'range', label: { en: 'Kernel size', zh: '核大小' }, min: 3, max: 14, step: 1, value: 10, format: size },
      { id: 's', type: 'range', label: 'σ', min: 1, max: 6, step: .5, value: 5, unit: ' px' },
      { id: 'c', type: 'select', label: { en: 'Weights are centred on', zh: '權重的中心位於' }, value: 'mid', options: [{ value: 'mid', label: { en: 'the middle of the array', zh: '陣列的正中央' } }, { value: 'peak', label: { en: 'the element with index size // 2', zh: '索引為 size // 2 的元素' } }] },
      { id: 'op', type: 'select', label: { en: 'Operation (SciPy placement)', zh: '運算（依 SciPy 的對齊方式）' }, value: 'conv', options: [{ value: 'conv', label: { en: 'convolution', zh: '卷積' } }, { value: 'corr', label: { en: 'correlation', zh: '互相關' } }] },
      { id: 't', type: 'select', label: { en: 'Test picture', zh: '測試影像' }, value: 'dot', options: [{ value: 'dot', label: { en: 'One bright pixel', zh: '單一亮點' } }, { value: 'step', label: { en: 'Step edge', zh: '階梯邊緣' } }] }
    ],
    readouts: [{ id: 'dx', label: { en: 'Shift to the right', zh: '向右位移' } }, { id: 'dy', label: { en: 'Shift downwards', zh: '向下位移' } }],
    draw: function (d) {
      var v = d.v, dot = v.t === 'dot', src = CV.img(E, E, function (x, y) { return dot ? (x === MID && y === MID ? 1 : 0) : x >= MID ? 1 : 0; });
      var o = pass(src, weights(v.n, v.s, v.c), v.op === 'corr'), st = CV.stats(o), x0 = dot ? MID : MID - .5, mx = 0, my = 0, s = 0, i, j;
      if (dot) { for (j = 0; j < E; j++) for (i = 0; i < E; i++) { var z = o.d[j * E + i]; s += z; mx += z * i; my += z * j; } mx /= s; my /= s; }
      else { my = MID; for (i = 0; i + 1 < E; i++) { var a = o.d[MID * E + i], b = o.d[MID * E + i + 1]; if (a < .5 - 1e-6 && b >= .5 - 1e-6) mx = i + (.5 - a) / (b - a); } }   // half-height point
      var p = d.panels.im, k = p.w / E, X = function (q) { return (q + .5) * k; };
      D.image(p.ctx, o, 0, 0, p.w, p.h, { min: st.min, max: st.max });
      if (!dot) D.line(p.ctx, X(x0), 0, X(x0), p.h, MARK2, 1.5, true);
      var cx = X(x0), cy = X(MID); ['rgb(10 16 20 / .85)', MARK2].forEach(function (col, q) { var w = q ? 2.4 : 5; D.line(p.ctx, cx - 9, cy - 9, cx + 9, cy + 9, col, w); D.line(p.ctx, cx - 9, cy + 9, cx + 9, cy - 9, col, w); });
      D.dot(p.ctx, X(mx), X(my), 4.5, MARK); p.ctx.strokeStyle = d.colors.rule; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1);
      p = d.panels.p; var xs = [], r0 = [], r1 = [], row = Array.prototype.slice.call(o.d, MID * E, (MID + 1) * E), hi = Math.max.apply(null, row) || 1;
      for (i = 0; i < E; i++) { xs.push(i - MID); r0.push(src.d[MID * E + i]); r1.push(row[i] / hi); }
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-12, 12], ylim: [0, 1.25], xticks: [-10, -5, 0, 5, 10], yticks: [0, .5, 1], xlabel: { en: 'column, counted from the middle', zh: '行（column），由中間起算' }, ylabel: { en: 'value', zh: '數值' }, series: [
        { type: 'line', x: xs, y: r0, color: d.colors.c5, label: { en: 'before', zh: '濾波前' } }, { type: 'line', x: xs, y: r1, color: d.colors.c1, label: { en: 'after', zh: '濾波後' } }, { type: 'scatter', x: xs, y: r1, r: 2.6, color: d.colors.c1 },
        { type: 'vline', x: x0 - MID, color: d.colors.ink2, dash: true }, { type: 'vline', x: mx - MID, color: d.colors.c2 }] });
      d.out('dx', CV.fix(mx - x0, 2) + ' px'); d.out('dy', dot ? CV.fix(my - MID, 2) + ' px' : { en: 'not measurable', zh: '無法量測' });
    }
  });

  /* ───────────────────────────── 3. two different windows ───────────────────────────── */
  var W = 160, H = 112;
  reg('hw2-window', {
    title: { en: 'Two steps, two windows', zh: '兩個步驟，兩個視窗' },
    try: { en: 'Set only the summation window to 30, note what happens, and set it back to 3. Then set only the suppression window to 30. Finally set both.', zh: '先只把加總視窗設為 30，記下變化，再調回 3。接著只把抑制視窗設為 30。最後兩個都設為 30。' },
    observe: { en: 'For each case compare three things: the shape of the response map, the number of marks, and how far the marks lie from the corners you see. Do the two windows change the same things?', zh: '每種情況都比較三件事：響應圖的形狀、標記的數量，以及標記與肉眼所見角點的距離。兩個視窗改變的是同樣的東西嗎？' },
    panels: [
      { id: 'r', span: 6, ratio: .7, label: { en: 'Response map', zh: '響應圖' }, caption: { en: 'Response R (signed square root). Orange positive, blue negative. Square: the summation window.', zh: '響應 R（取帶號平方根）。橘色為正，藍色為負。方框為加總視窗。' } },
      { id: 'm', span: 6, ratio: .7, label: { en: 'Marks on the picture', zh: '影像上的標記' }, caption: { en: 'Marks that are left. Square: the suppression window.', zh: '最後留下的標記。方框為抑制視窗。' } }
    ],
    controls: [
      { id: 'a', type: 'range', label: { en: 'Summation window (structure tensor)', zh: '加總視窗（結構張量）' }, min: 3, max: 30, step: 1, value: 3, format: size },
      { id: 'b', type: 'range', label: { en: 'Suppression window (NMS)', zh: '抑制視窗（NMS）' }, min: 3, max: 30, step: 1, value: 3, format: size },
      { id: 't', type: 'range', label: { en: 'Threshold, share of the largest R', zh: '閾值（占最大 R 的比例）' }, min: .01, max: .5, step: .01, value: .1 },
      { id: 'img', type: 'image', max: W, label: { en: 'Image', zh: '影像' }, value: 'shapes', options: [
        { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(W, H); } },
        { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.scene(W, H); } },
        { value: 'checker', label: { en: 'Checkerboard', zh: '棋盤格' }, make: function () { return CV.test.checker(W, H, 16); } }] }
    ],
    readouts: [{ id: 'n', label: { en: 'Marks', zh: '標記數量' } }, { id: 'q', label: { en: 'Pixels above the threshold', zh: '超過閾值的像素數' } }, { id: 'e', label: { en: 'Smallest distance between two marks', zh: '兩個標記間的最小距離' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), R = d.memo('R', [src, v.a], function () { return respond(src, 5, 1.2, v.a); }), top = CV.stats(R).max, thr = Math.max(1e-9, v.t * top), P = maxima(R, v.b, thr), q = 0, e = Infinity;
      R.d.forEach(function (z) { if (z > thr) q++; }); P.forEach(function (a, i) { for (var j = 0; j < i; j++) e = Math.min(e, Math.hypot(a.x - P[j].x, a.y - P[j].y)); });
      var tag = function (p, f, n) { D.rect(p.ctx, f.x + 5, f.y + 5, n * f.s, n * f.s, MARK2, 2); };
      var p = d.panels.r, f = fit(p, src.w, src.h); D.image(p.ctx, root(R), f.x, f.y, src.w * f.s, src.h * f.s, { range: 'sym', cmap: 'div' }); frame(d, p, f, src.w, src.h); tag(p, f, v.a);
      p = d.panels.m; f = fit(p, src.w, src.h); D.image(p.ctx, src, f.x, f.y, src.w * f.s, src.h * f.s, { min: 0, max: 255 }); P.forEach(function (c) { D.dot(p.ctx, f.x + (c.x + .5) * f.s, f.y + (c.y + .5) * f.s, 3.2, MARK); }); tag(p, f, v.b);
      d.out('n', String(P.length)); d.out('q', String(q)); d.out('e', P.length > 1 ? CV.fix(e, 1) + ' px' : { en: 'fewer than two marks', zh: '標記不足兩個' });
    }
  });

  /* ───────────────────────────── 4. suppression on a small map of numbers ───────────────────────────── */
  var MAP = [
    [1, 1, 0, 0, 0, 1, 2, 1, 0, 0, 0, 0, 3, 8],
    [1, 3, 4, 2, 0, 1, 1, 1, 0, 1, 1, 0, 2, 5],
    [2, 5, 9, 4, 1, 0, 0, 0, 1, 2, 3, 2, 1, 2],
    [1, 4, 6, 3, 1, 0, 0, 1, 3, 7, 7, 3, 1, 0],
    [0, 1, 2, 1, 0, 0, 0, 1, 3, 7, 7, 3, 1, 0],
    [0, 0, 1, 1, 1, 0, 0, 0, 1, 2, 3, 2, 0, 0],
    [0, 1, 2, 3, 2, 3, 2, 1, 0, 0, 1, 1, 0, 0],
    [0, 2, 4, 6, 4, 6, 3, 1, 0, 1, 2, 1, 0, 0],
    [0, 1, 2, 3, 2, 3, 2, 1, 0, 1, 1, 1, 0, 0]];
  var C = 14, L = 9;
  reg('hw2-nms', {
    title: { en: 'Suppression, one pixel at a time', zh: '逐像素觀察抑制' },
    try: { en: 'Move the handle over a peak, over the square block of 7s, over the two 6s and into the upper right corner. Then change the window size and the rule for equal values.', zh: '把控制點依序移到一個峰值、由 7 組成的方塊、兩個 6，以及右上角。接著改變視窗大小與數值相等時的規則。' },
    observe: { en: 'The verdict compares one pixel with the others in its window. Look for places where the rule for equal values changes the number of marks, and for the window size from which the two 6s compete with each other.', zh: '判定結果來自一個像素與視窗內其他像素的比較。找出哪些位置的標記數會隨相等規則而改變，以及視窗從多大開始，兩個 6 會互相競爭。' },
    panels: [
      { id: 'g', span: 7, ratio: L / C, label: { en: 'Response map as numbers', zh: '以數字呈現的響應圖' }, caption: { en: 'A made-up response map. Shaded: above the threshold. Ring: kept.', zh: '虛構的響應圖。上色：超過閾值。圓圈：保留。' } },
      { id: 'p', span: 5, ratio: .78, label: { en: 'Values along the selected row', zh: '所選那一列的數值' }, caption: { en: 'The row under the handle. Dashed: threshold. Pale band: the window.', zh: '控制點所在的那一列。虛線：閾值。淡色帶：視窗。' } }
    ],
    points: [{ id: 'c', panel: 'g', x: 2.5 / C, y: 2.5 / L, step: 1 / C, bounds: [.5 / C, .5 / L, (C - .5) / C, (L - .5) / L], color: 'c2', label: { en: 'Examined pixel', zh: '檢查的像素' },
      snap: function (x, y) { return [(CV.clamp(Math.floor(x * C), 0, C - 1) + .5) / C, (CV.clamp(Math.floor(y * L), 0, L - 1) + .5) / L]; } }],
    controls: [
      { id: 'n', type: 'range', label: { en: 'Window size', zh: '視窗大小' }, min: 1, max: 9, step: 2, value: 3, format: size },
      { id: 't', type: 'range', label: { en: 'Threshold (keep values above it)', zh: '閾值（保留大於它的值）' }, min: 0, max: 8, step: .5, value: 2.5 },
      { id: 'tie', type: 'select', label: { en: 'If the maximum occurs twice in the window', zh: '視窗內出現兩個相同的最大值時' }, value: 'all', options: [{ value: 'all', label: { en: 'keep all of them', zh: '全部保留' } }, { value: 'none', label: { en: 'keep none of them', zh: '全部捨棄' } }, { value: 'first', label: { en: 'keep the first in reading order', zh: '保留依閱讀順序的第一個' } }] }
    ],
    readouts: [{ id: 'v', label: { en: 'Value here', zh: '此處的值' } }, { id: 'm', label: { en: 'Largest value in the window', zh: '視窗內的最大值' } }, { id: 'k', label: { en: 'Verdict', zh: '判定' } }, { id: 'n', label: { en: 'Marks in the whole map', zh: '整張圖的標記數' } }],
    draw: function (d) {
      var v = d.v, r = v.n >> 1, cx = Math.floor(d.pts.c.x * C), cy = Math.floor(d.pts.c.y * L), ctx, i, j, count = 0;
      var judge = function (x, y) {
        var z = MAP[y][x], m = z, same = 0, before = false;
        for (var j = Math.max(0, y - r); j <= Math.min(L - 1, y + r); j++) for (var i = Math.max(0, x - r); i <= Math.min(C - 1, x + r); i++) { var q = MAP[j][i]; m = Math.max(m, q); if (q === z && (i !== x || j !== y)) { same++; if (j < y || (j === y && i < x)) before = true; } }
        if (!(z > v.t)) return { m: m, keep: false, why: { en: 'removed: not above the threshold', zh: '捨棄：未超過閾值' } };
        if (m > z) return { m: m, keep: false, why: { en: 'removed: a larger value is near', zh: '捨棄：附近有更大的值' } };
        if (!same) return { m: m, keep: true, why: { en: 'kept: the only maximum', zh: '保留：唯一的最大值' } };
        return v.tie === 'all' || (v.tie === 'first' && !before) ? { m: m, keep: true, why: { en: 'kept by the rule for equal values', zh: '依相等規則保留' } } : { m: m, keep: false, why: { en: 'removed by the rule for equal values', zh: '依相等規則捨棄' } };
      };
      var p = d.panels.g, s = p.w / C; ctx = p.ctx;
      for (j = 0; j < L; j++) for (i = 0; i < C; i++) {
        if (MAP[j][i] > v.t) { ctx.fillStyle = d.colors.c1Soft; ctx.fillRect(i * s, j * s, s, s); }
        ctx.strokeStyle = d.colors.rule; ctx.lineWidth = 1; ctx.strokeRect(i * s + .5, j * s + .5, s - 1, s - 1);
        D.text(ctx, String(MAP[j][i]), (i + .5) * s, (j + .5) * s, { align: 'center', base: 'middle', size: Math.min(17, s * .5), bold: MAP[j][i] > v.t });
        if (judge(i, j).keep) { count++; ctx.beginPath(); ctx.arc((i + .5) * s, (j + .5) * s, s * .42, 0, 7); ctx.strokeStyle = d.colors.c2; ctx.lineWidth = 2.6; ctx.stroke(); }
      }
      var a = Math.max(0, cx - r), b = Math.min(C - 1, cx + r), e = Math.max(0, cy - r), f = Math.min(L - 1, cy + r); ctx.strokeStyle = d.colors.ink; ctx.lineWidth = 2.4; ctx.strokeRect(a * s + 1, e * s + 1, (b - a + 1) * s - 2, (f - e + 1) * s - 2);
      p = d.panels.p; var xs = MAP[cy].map(function (_, i) { return i; });
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, C - .4], ylim: [0, 10], xticks: [0, 3, 6, 9, 12], yticks: [0, 5, 10], xlabel: { en: 'column', zh: '行（column）' }, ylabel: { en: 'response', zh: '響應' }, series: [
        { type: 'area', x: [a - .5, b + .5], y: [10, 10], color: d.colors.c2Soft }, { type: 'bar', x: xs, y: MAP[cy], colors: xs.map(function (i) { return judge(i, cy).keep ? d.colors.c2 : d.colors.c1; }) }, { type: 'hline', y: v.t, color: d.colors.ink, dash: true }] });
      D.dot(p.ctx, pl.X(cx), pl.Y(MAP[cy][cx]), 4.5, d.colors.ink, d.colors.paper);
      var J = judge(cx, cy); d.out('v', String(MAP[cy][cx])); d.out('m', String(J.m)); d.out('k', J.why); d.out('n', String(count));
    }
  });

  /* ───────────────────────────── 5. the same picture, turned or shrunk ───────────────────────────── */
  var TW = 180, TH = 120, TOL = 3;
  reg('hw2-transform', {
    title: { en: 'Same settings, changed picture', zh: '設定相同，影像改變' },
    try: { en: 'Start with the rotation and hide the marks near the border of the picture. Then change the fill. Next choose the reduction, with and without smoothing beforehand. Leave all detector settings alone.', zh: '先看旋轉，並隱藏影像邊界附近的標記，再更換填補方式。接著選擇縮小，分別試試事先平滑與不平滑。偵測器的設定保持不變。' },
    observe: { en: 'In the third panel both sets of marks lie on the original picture. Follow single corners: is a ring paired with a dot, alone, or missing? For every unpaired mark ask whether the detector, the resampling or the border of the picture is responsible.', zh: '第三個圖把兩組標記都放回原影像。逐一觀察各個角點：圓圈有對應的圓點、單獨出現，還是消失了？對每個沒有配對的標記，想想原因是偵測器、重新取樣，還是影像邊界。' },
    panels: [
      { id: 'a', span: 4, ratio: TH / TW, label: { en: 'Original with its marks', zh: '原影像與其標記' }, caption: { en: 'Original and its marks.', zh: '原影像與其標記。' } },
      { id: 'b', span: 4, ratio: TH / TW, label: { en: 'Changed picture with its marks', zh: '改變後的影像與其標記' }, caption: { en: 'Changed picture and its marks, same detector settings.', zh: '改變後的影像與其標記，偵測器設定相同。' } },
      { id: 'c', span: 4, ratio: TH / TW, label: { en: 'Both sets of marks on the original', zh: '兩組標記疊在原影像上' }, caption: { en: 'Dots: original. Rings: marks of the changed picture, mapped back.', zh: '圓點：原影像。圓圈：改變後影像的標記，映射回來。' } }
    ],
    controls: [
      { id: 'tr', type: 'select', label: { en: 'Change', zh: '改變方式' }, value: 'rot', options: [{ value: 'rot', label: { en: 'Rotate by 30°, same canvas', zh: '旋轉 30°，畫布大小不變' } }, { value: 'half', label: { en: 'Scale to 0.5×', zh: '縮小為 0.5 倍' } }, { value: 'none', label: { en: 'No change', zh: '不改變' } }] },
      { id: 'fill', type: 'select', label: { en: 'Fill outside the picture', zh: '影像外的填補' }, value: 'black', options: [{ value: 'black', label: { en: 'black (OpenCV default)', zh: '黑色（OpenCV 預設）' } }, { value: 'grey', label: { en: 'the grey of the background', zh: '背景的灰色' } }] },
      { id: 'pre', type: 'checkbox', label: { en: 'Smooth before shrinking', zh: '縮小前先平滑' }, value: false },
      { id: 'mask', type: 'checkbox', label: { en: 'Hide marks near the border of the picture', zh: '隱藏影像邊界附近的標記' }, value: false },
      { id: 't', type: 'range', label: { en: 'Threshold, share of the largest R', zh: '閾值（占最大 R 的比例）' }, min: .01, max: .3, step: .01, value: .05 }
    ],
    readouts: [{ id: 'n0', label: { en: 'Marks in the original', zh: '原影像的標記數' } }, { id: 'n1', label: { en: 'Marks in the changed picture', zh: '改變後影像的標記數' } }, { id: 'pr', label: { en: 'Pairs within 3 px of the original', zh: '在原影像上相距 3 像素內的配對' } }],
    draw: function (d) {
      var v = d.v, src = d.memo('s', [], function () { return CV.test.shapes(TW, TH); }), half = v.tr === 'half', a = v.tr === 'rot' ? -Math.PI / 6 : 0, co = Math.cos(a), si = Math.sin(a), sc = half ? .5 : 1, w = TW * sc, h = TH * sc;
      var inv = function (x, y) { var X = (x - (w - 1) / 2) / sc, Y = (y - (h - 1) / 2) / sc; return [(TW - 1) / 2 + co * X + si * Y, (TH - 1) / 2 - si * X + co * Y]; };
      var im = d.memo('im', [v.tr, v.fill, v.pre], function () { return half ? CV.resize(v.pre ? CV.blur(src, .5 * Math.sqrt(3)) : src, w, h) : v.tr === 'rot' ? CV.warp(src, inv, w, h, v.fill === 'black' ? 0 : 130) : src; });
      var run = function (I) { return respond(I, 7, 1.5, 5); }, R0 = d.memo('R0', [], function () { return run(src); }), R1 = d.memo('R1', [im], function () { return run(im); });
      var m = 6, ok = function (q) { return !v.mask || (q[0] >= m && q[1] >= m && q[0] <= TW - 1 - m && q[1] <= TH - 1 - m); };
      var P0 = maxima(R0, 7, v.t * CV.stats(R0).max).filter(function (p) { return ok([p.x, p.y]); }), P1 = maxima(R1, 7, v.t * CV.stats(R1).max).map(function (p) { var q = inv(p.x, p.y); return { x: p.x, y: p.y, u: q[0], w: q[1] }; }).filter(function (p) { return ok([p.u, p.w]); });
      var used = {}, pairs = 0; P1.forEach(function (p) { var best = TOL, bi = -1; P0.forEach(function (o, i) { var e = Math.hypot(o.x - p.u, o.y - p.w); if (!used[i] && e <= best) { best = e; bi = i; } }); if (bi >= 0) { used[bi] = 1; pairs++; } });
      var k = d.panels.a.w / TW, p = d.panels.a, f = fit(p, TW, TH, k), put = function (p, f, x, y, r) { D.dot(p.ctx, f.x + (x + .5) * f.s, f.y + (y + .5) * f.s, r, MARK); };
      D.image(p.ctx, src, f.x, f.y, TW * k, TH * k, { min: 0, max: 255 }); P0.forEach(function (q) { put(p, f, q.x, q.y, 2.8); });
      p = d.panels.b; f = fit(p, w, h, k); p.ctx.strokeStyle = d.colors.rule; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1); D.image(p.ctx, im, f.x, f.y, w * k, h * k, { min: 0, max: 255 }); P1.forEach(function (q) { put(p, f, q.x, q.y, 2.8); });
      p = d.panels.c; f = fit(p, TW, TH, k); D.image(p.ctx, src, f.x, f.y, TW * k, TH * k, { min: 0, max: 255 }); P0.forEach(function (q) { put(p, f, q.x, q.y, 2.6); });
      p.ctx.save(); p.ctx.beginPath(); p.ctx.rect(f.x, f.y, TW * k, TH * k); p.ctx.clip(); P1.forEach(function (q) { D.ring(p.ctx, f.x + (q.u + .5) * k, f.y + (q.w + .5) * k, 5.5, MARK2, 1.8); }); p.ctx.restore();
      d.out('n0', String(P0.length)); d.out('n1', String(P1.length)); d.out('pr', String(pairs));
    }
  });
})();
