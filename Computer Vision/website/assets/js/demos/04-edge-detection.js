/* Chapter 4, Edge Detection: interactive figures.
   All results are computed here from procedural images; nothing is precomputed. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', MARK2 = '#5fd0ff', RED = '#ff7a4d';     // marks drawn over pictures, legible on any grey
  function px(v) { return CV.fix(v, 1); }
  function count(im) { return CV.stats(im).mean * im.d.length / 255; }
  function share(n, im) { return CV.fix(100 * n / im.d.length, 1) + ' %'; }
  var PICS = [
    { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(128, 128); } },
    { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.scene(160, 120); } },
    { value: 'coins', label: { en: 'Coins', zh: '硬幣' }, make: function () { return CV.test.coins(140, 110); } },
    { value: 'text', label: { en: 'Letters', zh: '文字' }, make: function () { return CV.test.text('VISION', 4, 35, 225, 3); } }];
  function fit(p, im, opt) {                                    // whole picture, centred in its panel
    var k = Math.min(p.w / im.w, p.h / im.h), w = im.w * k, h = im.h * k, x = (p.w - w) / 2, y = (p.h - h) / 2;
    D.image(p.ctx, im, x, y, w, h, opt); return { x: x, y: y, k: k, w: w, h: h };
  }

  /* ───────────────────────────── 1. one kernel position, every product visible ───────────────────────────── */
  var GW = 12, GH = 9;
  var GRIDS = {
    step: function (x) { return x < 6 ? 10 : 20; },
    slant: function (x, y) { var d = 2 * (x - 5) + (y - 4); return d < 0 ? 10 : d ? 58 : 34; },
    corner: function (x, y) { return x > 5 && y > 4 ? 200 : 40; },
    ramp: function (x) { return 20 + 15 * x; }
  };
  var KERNELS = {      // two 3 × 3 weight grids and the factor that turns the response into grey levels per pixel
    sobel: { a: [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], b: [[-1, -2, -1], [0, 0, 0], [1, 2, 1]], s: 8 },
    prewitt: { a: [[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]], b: [[-1, -1, -1], [0, 0, 0], [1, 1, 1]], s: 6 },
    central: { a: [[0, 0, 0], [-1, 0, 1], [0, 0, 0]], b: [[0, -1, 0], [0, 0, 0], [0, 1, 0]], s: 2 },
    roberts: { a: [[0, 0, 0], [0, 0, 1], [0, -1, 0]], b: [[0, 0, 0], [0, 1, 0], [0, 0, -1]], s: Math.SQRT2, diag: true }
  };
  reg('edge-sobel-window', {
    title: { en: 'A kernel at one pixel', zh: '核在單一像素上的計算' },
    try: { en: 'Drag the handle across the vertical step and read the products. Then choose the slanted edge, and compare the kernels on it.', zh: '拖曳控制點越過垂直階梯，讀出各個乘積。接著改選斜向邊緣，比較不同的核。' },
    observe: { en: 'On the step from 10 to 20 the Sobel response is 40, which is 5 grey levels per pixel after division by 8, and it appears in the two columns next to the step. The vertical response is zero there. On the slanted edge the arrow turns with the edge and stays perpendicular to it.', zh: '在 10 到 20 的階梯上，Sobel 響應為 40，除以 8 後是每像素 5 個灰階，而且只出現在階梯兩側的兩行。此處的垂直響應為零。在斜向邊緣上，箭頭會隨邊緣轉動，並保持與邊緣垂直。' },
    panels: [
      { id: 'im', span: 6, ratio: GH / GW, label: { en: 'Pixel values and the 3 by 3 window', zh: '像素值與 3 × 3 視窗' }, caption: { en: 'Image values. Yellow: the window.', zh: '影像數值。黃框：視窗。' } },
      { id: 'pr', span: 3, ratio: 1.6, label: { en: 'Products of pixel and weight', zh: '像素與權重的乘積' }, caption: { en: 'Weight × pixel in every cell.', zh: '每格為「權重 × 像素」。' } },
      { id: 've', span: 3, ratio: 1.6, label: { en: 'Gradient vector on the window', zh: '視窗上的梯度向量' }, caption: { en: 'Arrow: gradient direction. Dashed: edge direction.', zh: '箭頭：梯度方向。虛線：邊緣方向。' } }
    ],
    points: [{ id: 'c', panel: 'im', x: 5.5 / GW, y: 4.5 / GH, bounds: [1.5 / GW, 1.5 / GH, (GW - 1.5) / GW, (GH - 1.5) / GH], step: 1 / GW, color: 'c2', label: { en: 'Window centre', zh: '視窗中心' },
      snap: function (x, y) { return [(CV.clamp(Math.floor(x * GW + 1e-6), 1, GW - 2) + .5) / GW, (CV.clamp(Math.floor(y * GH + 1e-6), 1, GH - 2) + .5) / GH]; } }],
    controls: [
      { id: 'im', type: 'select', label: { en: 'Image', zh: '影像' }, value: 'step', options: [{ value: 'step', label: { en: 'Vertical step, 10 to 20', zh: '垂直階梯，10 到 20' } }, { value: 'slant', label: { en: 'Slanted edge', zh: '斜向邊緣' } }, { value: 'corner', label: { en: 'Corner', zh: '角點' } }, { value: 'ramp', label: { en: 'Ramp, 15 per pixel', zh: '斜坡，每像素 15' } }] },
      { id: 'k', type: 'select', label: { en: 'Kernel', zh: '核' }, value: 'sobel', options: [{ value: 'sobel', label: { en: 'Sobel', zh: 'Sobel' } }, { value: 'prewitt', label: { en: 'Prewitt', zh: 'Prewitt' } }, { value: 'central', label: { en: 'Central difference', zh: '中央差分' } }, { value: 'roberts', label: { en: 'Roberts (diagonals)', zh: 'Roberts（對角線）' } }] }
    ],
    readouts: [{ id: 'a', label: { en: 'First response', zh: '第一個響應' } }, { id: 'b', label: { en: 'Second response', zh: '第二個響應' } }, { id: 'm', label: { en: 'Magnitude', zh: '梯度強度' } }, { id: 'g', label: { en: 'Magnitude per pixel', zh: '每像素的梯度強度' } }, { id: 't', label: { en: 'Direction θ (y down)', zh: '方向 θ（y 向下）' } }],
    draw: function (d) {
      var v = d.v, K = KERNELS[v.k], im = d.memo('im', [v.im], function () { return CV.img(GW, GH, GRIDS[v.im]); });
      var R = d.memo('R', [im, v.k], function () { return [K.a, K.b].map(function (k) { return CV.conv2d(im, k, { correlate: true }); }); });
      var cx = Math.round(d.pts.c.x * GW - .5), cy = Math.round(d.pts.c.y * GH - .5), a = CV.at(R[0], cx, cy), b = CV.at(R[1], cx, cy), w = CV.crop(im, cx - 1, cy - 1, 3, 3);
      var gx = K.diag ? (a - b) / 2 : a / K.s, gy = K.diag ? -(a + b) / 2 : b / K.s, g = Math.hypot(gx, gy), show = v.im === 'step' || v.im === 'slant' ? { min: -20, max: 80 } : {};
      var p = d.panels.im, k = p.w / GW; D.image(p.ctx, im, 0, 0, p.w, p.h, show);
      var lo = show.min || 0, hi = show.max || 255; for (var j = 0; j < GH; j++) for (var i = 0; i < GW; i++) if (i !== cx || j !== cy) { var q = CV.at(im, i, j); D.text(p.ctx, String(q), (i + .5) * k, (j + .5) * k, { align: 'center', base: 'middle', size: Math.min(14, k * .42), color: (q - lo) / (hi - lo) > .5 ? '#12181c' : '#f4f7f8' }); }
      D.rect(p.ctx, (cx - 1) * k, (cy - 1) * k, 3 * k, 3 * k, MARK, 3);

      p = d.panels.pr; var C = d.colors, cw = (p.w - 2) / 3, ch = (p.h - 56) / 6;
      [[K.a, a, 0], [K.b, b, p.h / 2]].forEach(function (e, n) {
        D.text(p.ctx, { en: (K.diag ? ['Diagonal 1', 'Diagonal 2'] : ['Horizontal', 'Vertical'])[n] + ': ' + CV.fmt(e[1]), zh: (K.diag ? ['對角線 1', '對角線 2'] : ['水平', '垂直'])[n] + '：' + CV.fmt(e[1]) }, 1, e[2] + 15, { bold: true, color: n ? C.c3 : C.c1 });
        for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) { var x = 1 + i * cw, y = e[2] + 24 + j * ch, t = e[0][j][i]; p.ctx.fillStyle = t > 0 ? C.c2Soft : t < 0 ? C.c1Soft : C.paper; p.ctx.fillRect(x, y, cw, ch); p.ctx.strokeStyle = C.rule; p.ctx.lineWidth = 1; p.ctx.strokeRect(x, y, cw, ch); D.text(p.ctx, CV.fix(t, 0) + '×' + CV.at(w, i, j), x + cw / 2, y + ch / 2, { align: 'center', base: 'middle', size: 13, color: t ? C.ink : C.ink3 }); }
      });

      p = d.panels.ve; var s = Math.min(p.w, p.h) - 2, x0 = (p.w - s) / 2, y0 = 24, ox = x0 + s / 2, oy = y0 + s / 2, L = s * .44; D.image(p.ctx, w, x0, y0, s, s, show); D.rect(p.ctx, x0 + 1, y0 + 1, s - 2, s - 2, MARK, 2);
      if (g > 1e-6) { var ux = gx / g, uy = gy / g; D.line(p.ctx, ox + uy * L, oy - ux * L, ox - uy * L, oy + ux * L, '#0a1014', 5); D.line(p.ctx, ox + uy * L, oy - ux * L, ox - uy * L, oy + ux * L, MARK2, 2.5, true); D.arrow(p.ctx, ox, oy, ox + ux * L, oy + uy * L, '#0a1014', 6); D.arrow(p.ctx, ox, oy, ox + ux * L * .97, oy + uy * L * .97, RED, 3); }
      D.text(p.ctx, '∂f/∂x = ' + CV.fmt(gx), x0, y0 + s + 26, { color: C.c1, bold: true }); D.text(p.ctx, '∂f/∂y = ' + CV.fmt(gy), x0, y0 + s + 48, { color: C.c3, bold: true }); D.text(p.ctx, { en: 'grey levels per pixel', zh: '單位：灰階／像素' }, x0, y0 + s + 70, { size: 12, color: C.ink2 });
      d.out('a', a); d.out('b', b); d.out('m', Math.hypot(a, b)); d.out('g', g); d.out('t', g > 1e-6 ? CV.fix(Math.atan2(gy, gx) * 180 / Math.PI, 1) + '°' : { en: 'no direction', zh: '沒有方向' });
    }
  });

  /* ───────────────────────────── 2. noise and smoothing on a 1D signal ───────────────────────────── */
  var N = 400, E0 = 199.5;                                      // the step lies between samples 199 and 200
  function row(f) { return CV.img(N, 1, f); }
  function signal(sd, seed) { var r = CV.rng(seed); return row(function (x) { return (x > E0 ? 150 : 50) + r.normal(0, sd); }); }
  function top(im) { var b = 20; for (var i = 20; i < N - 20; i++) if (Math.abs(im.d[i]) > Math.abs(im.d[b])) b = i; return b; }
  var XS = []; for (var q0 = 0; q0 < N; q0++) XS.push(q0);
  reg('edge-1d-noise', {
    title: { en: 'Where is the edge?', zh: '邊緣在哪裡？' },
    try: { en: 'Set the noise to 0 and raise it until the strongest response in the second plot jumps away from the edge. Then set σ to 0 and increase it slowly. Draw a few new noise samples at each setting.', zh: '把雜訊設為 0，再逐漸增加，直到第二張圖中最強的響應跳離邊緣。接著把 σ 設為 0，再慢慢加大。每種設定都多抽幾組雜訊。' },
    observe: { en: 'The signal itself still looks like a clear step when its derivative is already covered in noise. Smoothing brings the peak back, lower and wider. With a very large σ the peak is broad, and its position wanders by a few pixels from sample to sample.', zh: '訊號本身看起來仍是清楚的階梯，導數卻已被雜訊淹沒。平滑後尖峰會重新出現，但變得較低、較寬。σ 很大時，尖峰變得很寬，每次重抽雜訊，位置都會偏移幾個像素。' },
    panels: [
      { id: 'f', span: 12, height: function () { return 150; }, label: { en: 'Noisy signal and smoothed signal', zh: '含雜訊訊號與平滑後訊號' }, caption: { en: 'Signal f (blue) and smoothed signal h ∗ f (green). True edge at 199.5.', zh: '訊號 f（藍）與平滑後的 h ∗ f（綠）。真正的邊緣在 199.5。' } },
      { id: 'a', span: 12, height: function () { return 140; }, label: { en: 'Derivative of the noisy signal', zh: '含雜訊訊號的導數' }, caption: { en: 'Derivative of f. Dashed: strongest response.', zh: 'f 的導數。虛線：最強的響應。' } },
      { id: 'b', span: 12, height: function () { return 140; }, label: { en: 'Derivative of the smoothed signal', zh: '平滑後訊號的導數' }, caption: { en: 'Derivative of h ∗ f. Dashed: strongest response.', zh: 'h ∗ f 的導數。虛線：最強的響應。' } }
    ],
    controls: [
      { id: 'n', type: 'range', label: { en: 'Noise standard deviation', zh: '雜訊標準差' }, min: 0, max: 50, step: 1, value: 30 },
      { id: 's', type: 'range', label: { en: 'Smoothing σ', zh: '平滑 σ' }, min: 0, max: 30, step: .5, value: 8, unit: ' px' },
      { id: 'new', type: 'button', label: { en: 'New noise sample', zh: '重新抽雜訊' }, onClick: function (d) { d.state.seed = (d.state.seed || 4) + 1; } }
    ],
    readouts: [{ id: 'pa', label: { en: 'Peak without smoothing', zh: '未平滑的尖峰位置' } }, { id: 'pb', label: { en: 'Peak after smoothing', zh: '平滑後的尖峰位置' } }, { id: 'ra', label: { en: 'Peak / noise, raw', zh: '尖峰／雜訊，未平滑' } }, { id: 'rb', label: { en: 'Peak / noise, smoothed', zh: '尖峰／雜訊，平滑後' } }],
    draw: function (d) {
      var v = d.v, seed = d.state.seed || 4, f = d.memo('f', [v.n, seed], function () { return signal(v.n, seed); }), h = d.memo('h', [f, v.s], function () { return CV.blur(f, v.s); });
      var A = d.memo('A', [f], function () { return CV.central(f).gx; }), B = d.memo('B', [h], function () { return CV.central(h).gx; }), C = d.colors, ia = top(A), ib = top(B);
      var T = [0, 100, 200, 300, 400], quiet = function (g) { return CV.stats(CV.crop(g, 20, 0, 90, 1)).std; };
      var pl = function (p, y, opt) { CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, N], ylim: opt.y, xticks: T, yticks: opt.t, legend: false, series: y }); };
      pl(d.panels.f, [{ type: 'line', x: XS, y: f.d, color: C.c1, width: 1 }, { type: 'line', x: XS, y: h.d, color: C.c3, width: 2.6 }], { y: [-40, 240], t: [0, 100, 200] });
      var la = Math.max(20, 1.1 * Math.abs(A.d[ia])), lb = Math.max(1, 1.25 * Math.abs(B.d[ib]));
      pl(d.panels.a, [{ type: 'line', x: XS, y: A.d, color: C.c1, width: 1.2 }, { type: 'vline', x: ia, color: C.c2, dash: true }], { y: [-la, la] });
      pl(d.panels.b, [{ type: 'line', x: XS, y: B.d, color: C.c3, width: 2 }, { type: 'vline', x: ib, color: C.c2, dash: true }], { y: [-lb, lb] });
      var ratio = function (g, i) { var s = quiet(g); return s > 1e-4 ? Math.abs(g.d[i]) / s : { en: 'no noise', zh: '無雜訊' }; };
      d.out('pa', String(ia)); d.out('pb', String(ib)); d.out('ra', ratio(A, ia)); d.out('rb', ratio(B, ib));
    }
  });

  /* ───────────────────────────── 3. the derivative theorem ───────────────────────────── */
  reg('edge-dog-theorem', {
    title: { en: 'Two routes to the same curve', zh: '兩條路徑，同一條曲線' },
    try: { en: 'Change σ and compare the two curves in the result plot. Then switch the kernel to the sampled formula and reduce σ to 1.', zh: '改變 σ，比較結果圖中的兩條曲線。接著把核改成「公式取樣」，並把 σ 降到 1。' },
    observe: { en: 'With the same finite difference on both routes the curves agree up to rounding error. With the sampled formula −x h(x)/σ² there is a small difference, because a finite difference is not an exact derivative; it shrinks as σ grows.', zh: '兩條路徑使用相同的有限差分時，兩條曲線只差捨入誤差。改用公式 −x h(x)/σ² 取樣時會有小差異，因為有限差分不是精確的導數；σ 越大，差異越小。' },
    panels: [
      { id: 'k', span: 4, ratio: .75, label: { en: 'The Gaussian and its derivative', zh: '高斯函數與其導數' }, caption: { en: 'Kernel h (green) and ∂h/∂x (orange), each scaled to fit.', zh: '核 h（綠）與 ∂h/∂x（橘），各自縮放以便顯示。' } },
      { id: 'r', span: 8, ratio: .375, label: { en: 'Both results', zh: '兩種結果' }, caption: { en: 'Green, wide: smooth, then differentiate. Orange, dashed: one convolution with ∂h/∂x.', zh: '綠色粗線：先平滑再微分。橘色虛線：與 ∂h/∂x 做一次卷積。' } }
    ],
    controls: [
      { id: 's', type: 'range', label: { en: 'Smoothing σ', zh: '平滑 σ' }, min: 1, max: 20, step: .5, value: 8, unit: ' px' },
      { id: 'n', type: 'range', label: { en: 'Noise standard deviation', zh: '雜訊標準差' }, min: 0, max: 50, step: 1, value: 20 },
      { id: 'm', type: 'select', label: { en: 'How ∂h/∂x is made', zh: '∂h/∂x 的取得方式' }, value: 'diff', options: [{ value: 'diff', label: { en: 'finite difference of h', zh: '對 h 做有限差分' } }, { value: 'formula', label: { en: 'formula, sampled', zh: '公式取樣' } }] }
    ],
    readouts: [{ id: 'e', label: { en: 'Largest difference', zh: '最大差異' } }, { id: 'p', label: { en: 'Peak height', zh: '尖峰高度' } }, { id: 'q', label: { en: 'Difference / peak', zh: '差異／尖峰' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, r = Math.ceil(4 * v.s) + 1, f = d.memo('f', [v.n], function () { return signal(v.n, 5); }), h = CV.gauss1d(v.s, r - 1);
      var at = function (i) { return h[i + r - 1] || 0; }, dh = [], x = [], hh = [], i;
      for (i = -r; i <= r; i++) { x.push(i); hh.push(at(i)); dh.push(v.m === 'diff' ? (at(i + 1) - at(i - 1)) / 2 : -i * at(i) / v.s / v.s); }
      var A = CV.central(CV.sep(f, h, [1])).gx, B = CV.conv2d(f, [dh]), b = r + 2, e = 0, pk = 0;       // the border is left out: there the two routes pad differently
      for (i = b; i < N - b; i++) { e = Math.max(e, Math.abs(A.d[i] - B.d[i])); pk = Math.max(pk, Math.abs(A.d[i])); }
      var mh = Math.max.apply(null, hh), md = Math.max.apply(null, dh), cut = function (g) { return XS.slice(b, N - b).map(function (k) { return g.d[k]; }); }, xs = XS.slice(b, N - b);
      var p = d.panels.k; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-80, 80], ylim: [-1.1, 1.1], yticks: [], xticks: [-60, 0, 60], legend: false, series: [{ type: 'hline', y: 0, color: C.rule }, { type: 'line', x: x, y: hh.map(function (t) { return t / mh; }), color: C.c3 }, { type: 'line', x: x, y: dh.map(function (t) { return t / md; }), color: C.c2 }] });
      p = d.panels.r; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, N], ylim: [-.45 * pk, 1.15 * pk], legend: false, series: [{ type: 'hline', y: 0, color: C.rule }, { type: 'line', x: xs, y: cut(A), color: C.c3, width: 6 }, { type: 'line', x: xs, y: cut(B), color: C.c2, width: 2, dash: true }] });
      d.out('e', e); d.out('p', pk); d.out('q', e / pk);
    }
  });

  /* ───────────────────────────── 4. the Gaussian kernel, σ and truncation ───────────────────────────── */
  reg('edge-gaussian', {
    title: { en: 'σ and kernel size are two different things', zh: 'σ 與核大小是兩回事' },
    try: { en: 'Increase σ with the radius chosen automatically. Then switch the automatic radius off, set the radius to 2 (a 5 × 5 kernel) and increase σ again.', zh: '在自動決定半徑時加大 σ。接著關閉自動半徑，把半徑設為 2（5 × 5 的核），再次加大 σ。' },
    observe: { en: 'With enough radius, a larger σ blurs more. With the radius fixed at 2, the kernel turns into a box: its real standard deviation cannot exceed 1.41, so raising σ from 2 to 5 changes almost nothing.', zh: '半徑足夠時，σ 越大越模糊。半徑固定為 2 時，核會變成方形濾波器：實際的標準差不會超過 1.41，因此 σ 由 2 增加到 5 幾乎沒有變化。' },
    panels: [
      { id: 'im', span: 4, ratio: 1, label: { en: 'Smoothed image', zh: '平滑後的影像' }, caption: { en: 'Smoothed image.', zh: '平滑後的影像。' } },
      { id: 'su', span: 4, ratio: 1, orbit: { yaw: 35, pitch: 28, limits: [5, 85] }, label: { en: 'Kernel weights as a surface', zh: '以曲面表示的核權重' }, caption: { en: 'Kernel weights, scaled to equal height. Drag to turn.', zh: '核的權重，縮放為相同高度。拖曳可旋轉。' } },
      { id: 'ba', span: 4, ratio: 1, label: { en: 'One row of the separable kernel', zh: '可分離核的其中一列' }, caption: { en: 'Bars: 1D weights in use. Line: the complete Gaussian.', zh: '長條：實際使用的一維權重。曲線：完整的高斯函數。' } }
    ],
    controls: [
      { id: 'img', type: 'image', label: { en: 'Image', zh: '影像' }, value: 'scene', max: 160, options: PICS },
      { id: 's', type: 'range', label: 'σ', min: .5, max: 5, step: .1, value: 2, unit: ' px' },
      { id: 'auto', type: 'checkbox', label: { en: 'Choose the radius automatically (3σ)', zh: '自動決定半徑（3σ）' }, value: true },
      { id: 'r', type: 'range', label: { en: 'Radius when not automatic', zh: '非自動時的半徑' }, min: 1, max: 15, step: 1, value: 2, unit: ' px' }
    ],
    readouts: [{ id: 'n', label: { en: 'Kernel size', zh: '核大小' } }, { id: 'm', label: { en: 'Share of the Gaussian inside', zh: '落在核內的高斯比例' } }, { id: 'e', label: { en: 'Real standard deviation', zh: '實際的標準差' } }, { id: 'c', label: { en: 'Products per pixel, 2D / separable', zh: '每像素乘法次數，二維／可分離' } }],
    draw: function (d) {
      var v = d.v, im = d.image('img'), r = v.auto ? Math.ceil(3 * v.s) : v.r, n = 2 * r + 1, k = CV.gauss1d(v.s, r), full = CV.gauss1d(v.s, 40), C = d.colors, i, s2 = 0, x = [], scale = full[40] / k[r];
      for (i = -r; i <= r; i++) { x.push(i); s2 += k[i + r] * i * i; }
      fit(d.panels.im, d.memo('b', [im, v.s, r], function () { return CV.sep(im, k, k); }));
      var p = d.panels.su, R = 15, ax = [], Z, view = CV.view3d({ yaw: d.view.su.yaw, pitch: d.view.su.pitch, scale: p.w / 44, cx: p.w / 2, cy: p.h * .66 }), map = CV.cmap('heat'); for (i = -R; i <= R; i++) ax.push(i);
      Z = ax.map(function (a) { return ax.map(function (b) { return Math.abs(a) <= r && Math.abs(b) <= r ? 17 * k[a + r] * k[b + r] / k[r] / k[r] : 0; }); });
      D.surface(p.ctx, view, ax, ax, Z, function (z) { return CV.css(map(.12 + .85 * z / 17)); });
      p = d.panels.ba; var fx = [], fy = []; for (i = -150; i <= 150; i++) { fx.push(i / 10); fy.push(full[40] * Math.exp(-i * i / 200 / v.s / v.s)); }
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-15.5, 15.5], ylim: [0, 1.12 * Math.max(k[r], full[40])], xticks: [-15, -10, -5, 0, 5, 10, 15], legend: false, xlabel: { en: 'offset (px)', zh: '位移（像素）' }, series: [{ type: 'bar', x: x, y: k, color: C.c1 }, { type: 'line', x: fx, y: fy, color: C.c2, width: 2.2 }] });
      d.out('n', n + ' × ' + n); d.out('m', CV.fix(100 * scale * scale, 1) + ' %'); d.out('e', CV.fix(Math.sqrt(s2), 2) + ' px'); d.out('c', n * n + ' / ' + 2 * n);
    }
  });

  /* ───────────────────────────── 5. Laplacian of Gaussian and its zero crossings ───────────────────────────── */
  /* marks the pixel of a sign change that lies closer to zero, if the jump across it reaches t */
  function crossings(L, t) {
    var o = CV.img(L.w, L.h);
    for (var y = 0; y < L.h; y++) for (var x = 0; x < L.w; x++) [[1, 0], [0, 1]].forEach(function (s) {
      if (x + s[0] >= L.w || y + s[1] >= L.h) return; var i = y * L.w + x, j = (y + s[1]) * L.w + x + s[0], a = L.d[i], b = L.d[j];
      if ((a > 0) !== (b > 0) && Math.abs(a - b) >= t && Math.abs(a - b) > 1e-3) o.d[Math.abs(a) < Math.abs(b) ? i : j] = 255;
    });
    return o;
  }
  reg('edge-log', {
    title: { en: 'Zero crossings of the LoG', zh: 'LoG 的零交越點' },
    try: { en: 'Set the contrast test to 0 and look at the flat areas. Raise it until they are clean. Then change σ and move the profile line over an edge.', zh: '把對比檢查設為 0，觀察平坦區域。再逐步提高，直到平坦區域乾淨為止。接著改變 σ，並把剖面線移到邊緣上。' },
    observe: { en: 'Each edge is a pair of bands of opposite sign, and the edge is the line between them. Without the contrast test, weak noise in flat areas also produces crossings, which form closed curves. A larger σ rounds the corners.', zh: '每條邊緣都是一對正負相反的帶狀響應，邊緣就在兩者之間。不做對比檢查時，平坦區域的微弱雜訊也會產生零交越點，並形成封閉曲線。σ 越大，角點越圓。' },
    panels: [
      { id: 'a', span: 6, ratio: .8, label: { en: 'LoG response', zh: 'LoG 響應' }, caption: { en: 'LoG response: orange positive, blue negative.', zh: 'LoG 響應：橘色為正，藍色為負。' } },
      { id: 'b', span: 6, ratio: .8, label: { en: 'Zero crossings', zh: '零交越點' }, caption: { en: 'Zero crossings that pass the contrast test.', zh: '通過對比檢查的零交越點。' } },
      { id: 'c', span: 12, height: function () { return 190; }, label: { en: 'Profile along the marked row', zh: '沿標記列的剖面' }, caption: { en: 'Along the marked row: smoothed image (blue) and LoG (orange). Vertical lines: marked zero crossings.', zh: '沿標記列的剖面：平滑影像（藍）與 LoG（橘）。垂直線：標記出的零交越點。' } }
    ],
    controls: [
      { id: 'img', type: 'image', label: { en: 'Image', zh: '影像' }, value: 'shapes', max: 160, options: PICS },
      { id: 's', type: 'range', label: 'σ', min: .8, max: 6, step: .2, value: 2, unit: ' px' },
      { id: 't', type: 'range', label: { en: 'Contrast test: smallest jump', zh: '對比檢查：最小跳動量' }, min: 0, max: 30, step: .5, value: 6 },
      { id: 'n', type: 'range', label: { en: 'Image noise', zh: '影像雜訊' }, min: 0, max: 30, step: 1, value: 4 },
      { id: 'y', type: 'range', label: { en: 'Profile row', zh: '剖面所在的列' }, min: 2, max: 98, step: 1, value: 25, unit: ' %' }
    ],
    readouts: [{ id: 'k', label: { en: 'Edge pixels', zh: '邊緣像素數' } }, { id: 'p', label: { en: 'Share of the image', zh: '占影像比例' } }, { id: 'z', label: { en: 'Crossings removed by the test', zh: '被檢查剔除的零交越點' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), im = d.memo('n', [src, v.n], function () { return CV.test.addNoise(src, v.n, 7); }), L = d.memo('L', [im, v.s], function () { return CV.log(im, v.s); }), S = d.memo('S', [im, v.s], function () { return CV.blur(im, v.s); });
      var all = d.memo('all', [L], function () { return count(crossings(L, 0)); }), z = d.memo('z', [L, v.t], function () { return crossings(L, v.t); }), C = d.colors, n = count(z), y = Math.min(im.h - 1, Math.round(v.y / 100 * im.h)), i;
      ['a', 'b'].forEach(function (id) { var b = fit(d.panels[id], id === 'a' ? L : z, id === 'a' ? { cmap: 'div', min: -70, max: 70 } : {}), yy = b.y + (y + .5) * b.k; D.line(d.panels[id].ctx, b.x, yy, b.x + b.w, yy, id === 'a' ? C.ink : MARK, 1.5, true); });
      var xs = [], a = [], b = [], ser; for (i = 0; i < im.w; i++) { xs.push(i); a.push(CV.at(S, i, y) - 128); b.push(CV.at(L, i, y)); }
      ser = [{ type: 'hline', y: 0, color: C.ink3, width: 1 }]; for (i = 0; i < im.w; i++) if (CV.at(z, i, y)) ser.push({ type: 'vline', x: i, color: C.c3, width: 1.2, dash: true });
      ser.push({ type: 'line', x: xs, y: a, color: C.c1 }, { type: 'line', x: xs, y: b, color: C.c2 });
      var p = d.panels.c; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, im.w - 1], ylim: [-130, 130], yticks: [-100, 0, 100], legend: false, ylabel: { en: 'LoG, and smoothed value − 128', zh: 'LoG，以及平滑值 − 128' }, series: ser });
      d.out('k', String(n)); d.out('p', share(n, im)); d.out('z', String(all - n));
    }
  });

  /* ───────────────────────────── 6. non-maximum suppression at one pixel ───────────────────────────── */
  var M = 15;
  reg('edge-nms', {
    title: { en: 'Is q a maximum along the normal?', zh: 'q 是法線方向上的極大值嗎？' },
    try: { en: 'Drag q across the bright ridge, one pixel at a time, and watch the bars. Then show all surviving pixels.', zh: '把 q 逐格拖過明亮的脊線，觀察右側長條。接著顯示所有保留下來的像素。' },
    observe: { en: 'Only near the crest is the bar of q the highest of the three. The points p and r fall between pixels, so their values are interpolated. The survivors form a curve about one pixel wide, although the ridge is several pixels wide.', zh: '只有在脊線頂端附近，q 的長條才是三者中最高的。p 與 r 落在像素之間，因此數值由內插求得。脊線有好幾個像素寬，但保留下來的像素構成約一個像素寬的曲線。' },
    panels: [
      { id: 'g', span: 7, ratio: 1, label: { en: 'Gradient magnitude with p, q and r', zh: '梯度強度與 p、q、r' }, caption: { en: 'Gradient magnitude of a blurred disc, enlarged. Line: the normal through q.', zh: '模糊圓盤的梯度強度（放大）。線段：通過 q 的法線。' } },
      { id: 'b', span: 5, ratio: 1, label: { en: 'The three values', zh: '三個數值' }, caption: { en: 'Magnitude along the normal, and its values at p, q and r.', zh: '沿法線的梯度強度，以及 p、q、r 的數值。' } }
    ],
    points: [{ id: 'q', panel: 'g', x: 5.5 / M, y: 7.5 / M, bounds: [2.5 / M, 2.5 / M, 12.5 / M, 12.5 / M], step: 1 / M, color: 'c2', label: { en: 'Pixel q', zh: '像素 q' }, snap: function (x, y) { return [(Math.floor(x * M + 1e-6) + .5) / M, (Math.floor(y * M + 1e-6) + .5) / M]; } }],
    controls: [
      { id: 's', type: 'range', label: { en: 'Smoothing σ of the image', zh: '影像的平滑 σ' }, min: 1, max: 3, step: .1, value: 1.6, unit: ' px' },
      { id: 'all', type: 'checkbox', label: { en: 'Show all surviving pixels', zh: '顯示所有保留的像素' }, value: false }
    ],
    readouts: [{ id: 'p', label: 'p' }, { id: 'q', label: 'q' }, { id: 'r', label: 'r' }, { id: 'v', label: { en: 'Verdict for q', zh: 'q 的判定' } }],
    draw: function (d) {
      var v = d.v, O = 8, W = M + 2 * O, G = d.memo('G', [v.s], function () { return CV.sobel(CV.blur(CV.test.disc(W, W, 20.5, 21.5, 10.3, 40, 220), v.s), 1 / 8); }), T = d.memo('T', [G], function () { return CV.thin(G); });
      var x = Math.round(d.pts.q.x * M - .5), y = Math.round(d.pts.q.y * M - .5), X = x + O, Y = y + O, m = CV.at(G.mag, X, Y), flat = !(m > 1e-6), ux = flat ? 0 : CV.at(G.gx, X, Y) / m, uy = flat ? 0 : CV.at(G.gy, X, Y) / m, f = function (t) { return CV.sample(G.mag, X + t * ux, Y + t * uy); };
      var p = d.panels.g, k = p.w / M, cx = (x + .5) * k, cy = (y + .5) * k, i, j, hi = CV.stats(G.mag).max; D.image(p.ctx, CV.crop(G.mag, O, O, M, M), 0, 0, p.w, p.h, { min: 0, max: hi });
      p.ctx.fillStyle = 'rgb(128 140 148 / .8)'; for (j = 0; j < M; j++) for (i = 0; i < M; i++) { p.ctx.beginPath(); p.ctx.arc((i + .5) * k, (j + .5) * k, 1.6, 0, 7); p.ctx.fill(); }
      if (v.all) for (j = 0; j < M; j++) for (i = 0; i < M; i++) if (CV.at(T, i + O, j + O) > .1 * hi) D.rect(p.ctx, i * k + 3, j * k + 3, k - 6, k - 6, MARK, 2);
      if (!flat) {       // without a gradient there is no normal, hence no p and r
      D.line(p.ctx, cx - 2.4 * ux * k, cy - 2.4 * uy * k, cx + 2.4 * ux * k, cy + 2.4 * uy * k, '#0a1014', 5); D.arrow(p.ctx, cx - 2.4 * ux * k, cy - 2.4 * uy * k, cx + 2.4 * ux * k, cy + 2.4 * uy * k, MARK2, 2.2);
      [['p', 1], ['r', -1]].forEach(function (e) { var a = cx + e[1] * ux * k, b = cy + e[1] * uy * k; D.dot(p.ctx, a, b, 5, MARK2); D.text(p.ctx, e[0], a + uy * 16, b - ux * 16, { italic: true, size: 19, align: 'center', base: 'middle', color: '#fff', halo: '#0a1014' }); });
      }
      D.text(p.ctx, 'q', cx + (flat ? 24 : uy * 24), cy - ux * 24, { italic: true, size: 19, align: 'center', base: 'middle', color: '#fff', halo: '#0a1014' });
      var ts = [], fs = []; for (i = -30; i <= 30; i++) { ts.push(i / 10); fs.push(f(i / 10)); }
      var P = f(1), R = f(-1), ok = !flat && CV.at(T, X, Y) > 0, C = d.colors; p = d.panels.b;
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3, 3], ylim: [0, hi * 1.15], xticks: [-1, 0, 1], xfmt: function (t) { return t < 0 ? 'r' : t ? 'p' : 'q'; }, legend: false, xlabel: { en: 'position along the normal', zh: '沿法線的位置' }, series: [{ type: 'bar', x: [-1, 0, 1], y: [R, m, P], width: .5, colors: [C.c1, ok ? C.c3 : C.c2, C.c1], color: C.c1 }, { type: 'line', x: ts, y: fs, color: C.ink2, width: 1.6 }] });
      D.text(p.ctx, ok ? { en: 'keep', zh: '保留' } : { en: 'suppress', zh: '抑制' }, pl.X(0), pl.Y(hi * 1.07), { align: 'center', bold: true, color: ok ? C.c3 : C.c2, size: 15 });
      var none = { en: 'no direction', zh: '沒有方向' }; d.out('p', flat ? none : px(P)); d.out('q', px(m)); d.out('r', flat ? none : px(R)); d.out('v', ok ? { en: 'keep', zh: '保留' } : { en: 'suppress', zh: '抑制' });
    }
  });

  /* ───────────────────────────── 7. the whole Canny detector ───────────────────────────── */
  reg('edge-canny', {
    title: { en: 'Canny, stage by stage', zh: 'Canny 逐步執行' },
    try: { en: 'Follow the panels from 1 to 6. Then set the low threshold equal to the high one, and watch panel 5 and the number of pieces. Finally add noise and raise σ.', zh: '依序觀察 1 到 6 號圖。接著把低閾值調到與高閾值相同，觀察第 5 張圖與片段數的變化。最後加入雜訊，並提高 σ。' },
    observe: { en: 'Thinning removes most pixels but no edges. With two equal thresholds, edges break into pieces; a lower second threshold closes the gaps without admitting isolated weak pixels. Thresholding the magnitude alone (panel 6) gives thick lines. With noise, a larger σ removes false edges, but weak true edges disappear as well.', zh: '細化刪除了大部分像素，卻沒有刪除邊緣。兩個閾值相同時，邊緣會斷成碎片；降低第二個閾值可以補起缺口，又不會納入孤立的弱像素。只對梯度強度取閾值（第 6 張圖）會得到粗線。有雜訊時，較大的 σ 能去除假邊緣，但較弱的真邊緣也會消失。' },
    panels: [
      { id: 'a', span: 4, spanM: 6, ratio: .8, label: { en: 'Smoothed image', zh: '平滑後的影像' }, caption: { en: '1. Smoothed image.', zh: '1. 平滑後的影像。' } },
      { id: 'b', span: 4, spanM: 6, ratio: .8, label: { en: 'Gradient magnitude', zh: '梯度強度' }, caption: { en: '2. Gradient magnitude.', zh: '2. 梯度強度。' } },
      { id: 'c', span: 4, spanM: 6, ratio: .8, label: { en: 'After non-maximum suppression', zh: '非極大值抑制後' }, caption: { en: '3. After non-maximum suppression.', zh: '3. 非極大值抑制後。' } },
      { id: 'e', span: 4, spanM: 6, ratio: .8, label: { en: 'Strong and weak pixels', zh: '強像素與弱像素' }, caption: { en: '4. White: strong. Orange: weak, kept. Blue: weak, dropped.', zh: '4. 白：強。橘：弱但保留。藍：弱且捨棄。' } },
      { id: 'f', span: 4, spanM: 6, ratio: .8, label: { en: 'Final edges', zh: '最後的邊緣' }, caption: { en: '5. Final edges.', zh: '5. 最後的邊緣。' } },
      { id: 'g', span: 4, spanM: 6, ratio: .8, label: { en: 'Magnitude above the high threshold only', zh: '只取梯度強度高於高閾值的像素' }, caption: { en: '6. For comparison: magnitude ≥ high threshold.', zh: '6. 對照：梯度強度 ≥ 高閾值。' } }
    ],
    controls: [
      { id: 'img', type: 'image', label: { en: 'Image', zh: '影像' }, value: 'scene', max: 160, options: PICS },
      { id: 's', type: 'range', label: { en: 'Smoothing σ', zh: '平滑 σ' }, min: 0, max: 5, step: .2, value: 1.4, unit: ' px' },
      { id: 'hi', type: 'range', label: { en: 'High threshold', zh: '高閾值' }, min: 1, max: 40, step: .5, value: 12, onChange: function (d) { if (d.v.lo > d.v.hi) d.set('lo', d.v.hi); } },
      { id: 'lo', type: 'range', label: { en: 'Low threshold', zh: '低閾值' }, min: .5, max: 40, step: .5, value: 4, onChange: function (d) { if (d.v.hi < d.v.lo) d.set('hi', d.v.lo); } },
      { id: 'n', type: 'range', label: { en: 'Image noise', zh: '影像雜訊' }, min: 0, max: 40, step: 2, value: 0 }
    ],
    readouts: [{ id: 'm', label: { en: 'Magnitude ≥ low', zh: '梯度強度 ≥ 低閾值' } }, { id: 't', label: { en: 'Left after thinning', zh: '細化後剩下' } }, { id: 's', label: { en: 'Strong', zh: '強像素' } }, { id: 'w', label: { en: 'Weak, kept', zh: '弱但保留' } }, { id: 'x', label: { en: 'Weak, dropped', zh: '弱且捨棄' } }, { id: 'c', label: { en: 'Connected pieces', zh: '連通片段數' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), im = d.memo('n', [src, v.n], function () { return v.n ? CV.test.addNoise(src, v.n, 11) : src; }), B = d.memo('B', [im, v.s], function () { return CV.blur(im, v.s); }), G = d.memo('G', [B], function () { return CV.sobel(B, 1 / 8); });
      var T = d.memo('T', [G], function () { return CV.thin(G); }), H = d.memo('H', [T, v.lo, v.hi], function () { return CV.hysteresis(T, v.lo, v.hi); }), n = { m: 0, t: 0, s: 0, w: 0, x: 0 };
      for (var i = 0; i < im.d.length; i++) { var t = T.d[i]; if (G.mag.d[i] >= v.lo) n.m++; if (t >= v.lo) { n.t++; if (t >= v.hi) n.s++; else if (H.d[i]) n.w++; else n.x++; } }
      var col = CV.rgb(im.w, im.h, function (x, y) { var i = y * im.w + x, t = T.d[i]; return t < v.lo ? [18, 22, 26] : t >= v.hi ? [255, 255, 255] : H.d[i] ? [255, 140, 70] : [70, 130, 230]; });
      fit(d.panels.a, B); fit(d.panels.b, G.mag, { max: 40 }); fit(d.panels.c, T, { max: 25 }); fit(d.panels.e, col); fit(d.panels.f, H); fit(d.panels.g, CV.map(G.mag, function (q) { return q >= v.hi ? 255 : 0; }));
      Object.keys(n).forEach(function (k) { d.out(k, String(n[k])); }); d.out('c', String(CV.components(H, true).n));
    }
  });
})();
