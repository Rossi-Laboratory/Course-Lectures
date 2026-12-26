/* Chapter 3, Intensity Transformation: interactive figures.
   Every picture is procedural and every result is computed here; nothing is precomputed. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, clamp = CV.clamp;
  var MARK = '#ffd23f';                                  // drawn over pictures, legible on any grey

  /* ── shared pieces ── */
  function q8(im) { return CV.map(im, function (v) { return clamp(Math.round(v), 0, 255); }); }
  function table(f) { var t = []; for (var r = 0; r < 256; r++) t.push(clamp(Math.round(f(r)), 0, 255)); return t; }
  function look(im, t) { return CV.map(im, function (v) { return t[v]; }); }
  function occupied(h) { return h.filter(function (n) { return n > 0; }).length; }
  function percentile(h, p) { var c = CV.cdf(h), i = 0; while (i < h.length - 1 && c[i] < p) i++; return i; }
  function pct(x) { return CV.fix(100 * x, 1) + ' %'; }
  function eqTable(h, L) { return CV.cdf(h).map(function (c) { return Math.round((L - 1) * c); }); }

  var base = null, W = 160, H = 120;
  function scene() { return base || (base = CV.test.scene(W, H)); }
  var pics = [
    { value: 'low', label: { en: 'Low contrast', zh: '低對比度' }, make: function () { return q8(CV.map(scene(), function (v) { return 90 + .22 * v; })); } },
    { value: 'dark', label: { en: 'Underexposed', zh: '曝光不足' }, make: function () { return q8(CV.map(scene(), function (v) { return 255 * Math.pow(v / 255, 3); })); } },
    { value: 'bright', label: { en: 'Washed out', zh: '過亮泛白' }, make: function () { return q8(CV.map(scene(), function (v) { return 255 * Math.pow(v / 255, .25); })); } },
    { value: 'full', label: { en: 'Well exposed', zh: '曝光適中' }, make: function () { return q8(scene()); } }
  ];
  function pick(first, more) { var o = pics.slice(); if (more) o = o.concat(more); return { id: 'img', type: 'image', max: 160, label: { en: 'Image', zh: '影像' }, value: first, options: o }; }
  function picture(p, im, o) { var k = Math.min(p.w / im.w, p.h / im.h), w = im.w * k, h = im.h * k, x = (p.w - w) / 2, y = (p.h - h) / 2; D.image(p.ctx, im, x, y, w, h, o); return { x: x, y: y, k: k }; }
  function histogram(d, p, h, color, o) {
    o = o || {}; var n = h.reduce(function (a, b) { return a + b; }, 0), y = h.map(function (v) { return v / n; }), s = y.slice().sort(function (a, b) { return b - a; }), top = Math.max(1.12 * s[o.skip && occupied(h) > 8 ? 2 : 0], 1e-3), L = h.length;
    var ser = [{ type: 'bar', y: y, color: color, width: L > 64 ? 1 : .8, colors: o.colors }].concat(o.series ? o.series(top) : []);
    return CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, L - .4], ylim: [0, top], xticks: o.xticks || [0, 64, 128, 192, 255], yticks: [], xlabel: o.xlabel, ylabel: { en: 'share of pixels', zh: '像素比例' }, legend: false, series: ser });
  }

  /* ───────────────────────────── 1. one curve, one picture ───────────────────────────── */
  var BX = [.15, .96], BY = [.04, .85];                  // plot box as fractions, so that the handles sit on data values
  function toR(x) { return (x - BX[0]) / (BX[1] - BX[0]) * 255; } function toS(y) { return (BY[1] - y) / (BY[1] - BY[0]) * 255; }
  function ofR(r) { return BX[0] + r / 255 * (BX[1] - BX[0]); } function ofS(s) { return BY[1] - s / 255 * (BY[1] - BY[0]); }
  function curveTable(v, pts) {
    var g = v.g, k = v.k, a = Math.round(toR(pts.a.x)), b = Math.round(toR(pts.b.x)), sa = toS(pts.a.y), sb = toS(pts.b.y);
    return table({
      identity: function (r) { return r; },
      negative: function (r) { return 255 - r; },
      log: function (r) { return 255 * Math.log(1 + r) / Math.log(256); },
      gamma: function (r) { return 255 * Math.pow(r / 255, g); },
      threshold: function (r) { return r > k ? 255 : 0; },
      points: function (r) { return r <= a ? (a ? sa * r / a : sa) : r >= b ? (b < 255 ? sb + (255 - sb) * (r - b) / (255 - b) : sb) : sa + (sb - sa) * (r - a) / (b - a); }
    }[v.c]);
  }
  function usePoints(d) { if (d.v.c !== 'points') d.set('c', 'points'); }
  reg('int-curve', {
    title: { en: 'One curve for every pixel', zh: '一條曲線套用到所有像素' },
    try: { en: 'Press “Stretch 1st to 99th percentile” and compare the two histograms. Then choose the underexposed image with the gamma curve and lower γ to 0.35. Finally select the threshold.', zh: '按下「拉伸第 1 到第 99 百分位數」，比較兩張直方圖。接著選「曝光不足」的影像與 Gamma 曲線，把 γ 降到 0.35。最後改用閾值。' },
    observe: { en: 'Where the curve is steeper than the dashed diagonal, the histogram is pulled apart and gaps appear; where it is flatter, bars pile up. The number of different grey levels never grows. A curve can only spread the levels that are there, or merge them.', zh: '曲線比虛線對角線陡的地方，直方圖被拉開並出現空隙；比較平緩的地方，長條會堆疊在一起。不同灰階的數目從不增加：曲線只能把既有的灰階拉開，或把它們合併。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Input image', zh: '輸入影像' }, caption: { en: 'Input r', zh: '輸入 r' } },
      { id: 'c', span: 4, ratio: .95, label: { en: 'The transformation curve s = T(r)', zh: '轉換曲線 s = T(r)' }, caption: { en: 'Curve $s=T(r)$. Drag the two points to draw your own.', zh: '曲線 $s=T(r)$。拖曳兩個控制點即可自訂。' } },
      { id: 'b', span: 4, ratio: .75, label: { en: 'Output image', zh: '輸出影像' }, caption: { en: 'Output s', zh: '輸出 s' } },
      { id: 'ha', span: 6, ratio: .42, label: { en: 'Histogram of the input', zh: '輸入影像的直方圖' }, caption: { en: 'Histogram before. A few very tall bars may be cut off at the top.', zh: '轉換前的直方圖。少數極高的長條可能在上緣被截掉。' } },
      { id: 'hb', span: 6, ratio: .42, label: { en: 'Histogram of the output', zh: '輸出影像的直方圖' }, caption: { en: 'Histogram after, drawn in the same way', zh: '轉換後的直方圖，畫法相同' } }
    ],
    points: [
      { id: 'a', panel: 'c', x: ofR(64), y: ofS(64), step: (BX[1] - BX[0]) / 255, color: 'c2', label: { en: 'Lower point of the curve', zh: '曲線的下控制點' }, snap: function (x, y, d) { return [ofR(clamp(Math.round(toR(x)), 0, Math.round(toR(d.pts.b.x)) - 1)), ofS(clamp(toS(y), 0, 255))]; }, onMove: usePoints },
      { id: 'b', panel: 'c', x: ofR(192), y: ofS(192), step: (BX[1] - BX[0]) / 255, color: 'c3', label: { en: 'Upper point of the curve', zh: '曲線的上控制點' }, snap: function (x, y, d) { return [ofR(clamp(Math.round(toR(x)), Math.round(toR(d.pts.a.x)) + 1, 255)), ofS(clamp(toS(y), 0, 255))]; }, onMove: usePoints }
    ],
    controls: [
      pick('low'),
      { id: 'c', type: 'select', label: { en: 'Curve', zh: '曲線' }, value: 'points', options: [{ value: 'points', label: { en: 'Two points (piecewise linear)', zh: '兩個控制點（分段線性）' } }, { value: 'identity', label: { en: 'Identity', zh: '恆等' } }, { value: 'negative', label: { en: 'Negative', zh: '負片' } }, { value: 'log', label: { en: 'Log', zh: '對數' } }, { value: 'gamma', label: { en: 'Gamma', zh: 'Gamma' } }, { value: 'threshold', label: { en: 'Threshold', zh: '閾值' } }] },
      { id: 'g', type: 'range', label: { en: 'γ (gamma curve only)', zh: 'γ（僅用於 Gamma 曲線）' }, min: .1, max: 5, step: .05, value: 1 },
      { id: 'k', type: 'range', label: { en: 'Threshold k (threshold only)', zh: '閾值 k（僅用於閾值曲線）' }, min: 0, max: 254, step: 1, value: 124 },
      { id: 'fit', type: 'button', primary: true, label: { en: 'Stretch 1st to 99th percentile', zh: '拉伸第 1 到第 99 百分位數' }, onClick: function (d) { var h = CV.histogram(q8(d.image('img'))), a = Math.min(254, percentile(h, .01)), b = Math.max(a + 1, percentile(h, .99)); d.pts.a = { x: ofR(a), y: ofS(0) }; d.pts.b = { x: ofR(b), y: ofS(255) }; d.set('c', 'points'); } }
    ],
    readouts: [{ id: 'n0', label: { en: 'Grey levels in use, before', zh: '使用中的灰階數（前）' } }, { id: 'n1', label: { en: 'Grey levels in use, after', zh: '使用中的灰階數（後）' } }, { id: 'sd', label: { en: 'Standard deviation, before → after', zh: '標準差，前 → 後' } }, { id: 'cl', label: { en: 'Pixels at 0 or 255 after', zh: '轉換後為 0 或 255 的像素' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), im = d.memo('q', [src], function () { return q8(src); }), t = curveTable(v, d.pts), out = look(im, t), h0 = CV.histogram(im), h1 = CV.histogram(out), C = d.colors;
      picture(d.panels.a, im); picture(d.panels.b, out);
      histogram(d, d.panels.ha, h0, C.c1, { skip: true }); histogram(d, d.panels.hb, h1, C.c3, { skip: true });
      var p = d.panels.c, c = p.ctx, X = function (r) { return ofR(r) * p.w; }, Y = function (s) { return ofS(s) * p.h; };
      [0, 64, 128, 192, 255].forEach(function (q) { D.line(c, X(q), Y(0), X(q), Y(255), C.rule, 1); D.line(c, X(0), Y(q), X(255), Y(q), C.rule, 1); D.text(c, String(q), X(0) - 6, Y(q), { size: 11, align: 'right', base: 'middle', color: C.ink3 }); if (q % 128 !== 64) D.text(c, String(q), X(q), Y(0) + 15, { size: 11, align: 'center', color: C.ink3 }); });
      D.text(c, 'r', X(64), Y(0) + 16, { italic: true, size: 15, align: 'center', color: C.ink2 }); D.text(c, 's', X(0) - 18, Y(224), { italic: true, size: 15, align: 'center', base: 'middle', color: C.ink2 });
      D.line(c, X(0), Y(0), X(255), Y(255), C.ink3, 1.3, true);
      c.save(); c.strokeStyle = C.c2; c.lineWidth = 2.6; c.lineJoin = 'round'; c.beginPath(); t.forEach(function (s, r) { r ? c.lineTo(X(r), Y(s)) : c.moveTo(X(r), Y(s)); }); c.stroke(); c.restore();
      d.out('n0', String(occupied(h0))); d.out('n1', String(occupied(h1))); d.out('sd', CV.fix(CV.stats(im).std, 1) + ' → ' + CV.fix(CV.stats(out).std, 1)); d.out('cl', pct((h1[0] + h1[255]) / im.d.length));
    }
  });

  /* ───────────────────────────── 2. log transform of a real spectrum ───────────────────────────── */
  var N = 128;
  function fft(re, im, n, off, st) {                     // in place, radix 2, on a strided line
    var i, j = 0, k, t;
    for (i = 1; i < n; i++) { for (k = n >> 1; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { var a = off + i * st, b = off + j * st; t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t; } }
    for (var len = 2; len <= n; len <<= 1) for (i = 0; i < n; i += len) for (k = 0; k < len / 2; k++) {
      var w = -2 * Math.PI * k / len, c = Math.cos(w), s = Math.sin(w), p = off + (i + k) * st, q = p + len / 2 * st, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c;
      re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y;
    }
  }
  function spectrum(im) {                                // |F|, zero frequency in the middle
    var re = Float64Array.from(im.d), z = new Float64Array(N * N), i; for (i = 0; i < N; i++) fft(re, z, N, i * N, 1); for (i = 0; i < N; i++) fft(re, z, N, i, N);
    return CV.img(N, N, function (x, y) { var k = ((y + N / 2) % N) * N + (x + N / 2) % N; return Math.hypot(re[k], z[k]); });
  }
  function square(im) { return im.w === N && im.h === N ? im : CV.resize(im, N, N); }
  reg('int-log-spectrum', {
    title: { en: 'Making a Fourier spectrum visible', zh: '讓傅立葉頻譜看得見' },
    try: { en: 'Start with linear scaling, then switch to c = 1 without rescaling, then to the fitted c. Finally choose the option that squeezes the spectrum into 0 to 255 before the log.', zh: '先看線性縮放，再切換到未重新縮放的 c = 1，然後換成配合範圍的 c。最後選擇「先縮到 0–255 再取對數」。' },
    observe: { en: 'Linear scaling shows little more than the centre, because the largest value is about a thousand times the median or more. With c = 1 the output is a number of at most about 15, which is nearly black on a 0 to 255 display. The structure appears once c maps the largest value to 255. Squeezing first throws away part of the effect.', zh: '線性縮放時幾乎只看得到中心，因為最大值約為中位數的一千倍，甚至更多。c = 1 時輸出最多約為 15，在 0–255 的顯示範圍中幾乎全黑。選擇讓最大值對應到 255 的 c 之後，結構才會出現。若先縮到 0–255，效果會打折扣。' },
    panels: [
      { id: 'im', span: 4, ratio: 1, label: { en: 'Picture', zh: '影像' }, caption: { en: 'Picture, 128 × 128', zh: '影像，128 × 128' } },
      { id: 'sp', span: 4, ratio: 1, label: { en: 'Displayed spectrum', zh: '顯示的頻譜' }, caption: { en: 'Its spectrum |F| as displayed; zero frequency in the centre', zh: '顯示出來的頻譜 |F|，零頻率位於中心' } },
      { id: 'h', span: 4, ratio: 1, label: { en: 'Share of spectrum pixels per displayed grey level', zh: '各顯示灰階的頻譜像素比例' }, caption: { en: 'How the displayed grey levels are used (16 bins)', zh: '顯示灰階的使用情形（16 格）' } }
    ],
    controls: [
      { id: 'img', type: 'image', max: N, label: { en: 'Picture', zh: '影像' }, value: 'bar', options: [
        { value: 'bar', label: { en: 'Bright rectangle', zh: '明亮矩形' }, make: function () { return CV.img(N, N, function (x, y) { return x >= 57 && x < 70 && y >= 46 && y < 81 ? 230 : 20; }); } },
        { value: 'disc', label: { en: 'Disc', zh: '圓盤' }, make: function () { return CV.test.disc(N, N, 63, 63, 14, 20, 230, 1); } },
        { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.scene(N, N); } },
        { value: 'text', label: { en: 'Letters', zh: '文字' }, make: function () { var t = CV.test.text('VISION', 3, 220, 40, 1); return CV.img(N, N, function (x, y) { var i = x - 10, j = y - 50; return i >= 0 && j >= 0 && i < t.w && j < t.h ? t.d[j * t.w + i] : 220; }); } }] },
      { id: 'm', type: 'select', label: { en: 'Display', zh: '顯示方式' }, value: 'lin', options: [
        { value: 'lin', label: { en: 'Linear: maximum to 255', zh: '線性：最大值對應 255' } }, { value: 'one', label: { en: 'ln(1 + |F|), c = 1, not rescaled', zh: 'ln(1 + |F|)，c = 1，不重新縮放' } },
        { value: 'log', label: { en: 'c · ln(1 + |F|), maximum to 255', zh: 'c · ln(1 + |F|)，最大值對應 255' } }, { value: 'pre', label: { en: 'Scale |F| to 0–255 first, then log', zh: '先把 |F| 縮到 0–255，再取對數' } }] }
    ],
    readouts: [{ id: 'mx', label: { en: 'Largest |F|', zh: '|F| 最大值' } }, { id: 'ra', label: { en: 'Largest ÷ median', zh: '最大值 ÷ 中位數' } }, { id: 'c', label: { en: 'Constant c', zh: '常數 c' } }, { id: 'to', label: { en: 'Largest displayed level', zh: '顯示的最大灰階' } }, { id: 'bl', label: { en: 'Pixels below level 16', zh: '低於灰階 16 的像素' } }],
    draw: function (d) {
      var im = d.image('img'), sq = d.memo('sq', [im], function () { return square(im); }), F = d.memo('F', [sq], function () { return spectrum(sq); }), m = d.v.m, mx = Math.max(1e-6, CV.stats(F).max);
      var med = d.memo('md', [F], function () { return Array.from(F.d).sort(function (a, b) { return a - b; })[F.d.length >> 1]; });
      var pre = m === 'pre' ? 255 / mx : 1, c = m === 'lin' ? 255 / mx : m === 'one' ? 1 : 255 / Math.log(1 + pre * mx), S = CV.map(F, function (f) { return m === 'lin' ? c * f : c * Math.log(1 + pre * f); });
      picture(d.panels.im, sq); picture(d.panels.sp, S);
      var h = CV.histogram(S, 16), p = d.panels.h, n = S.d.length;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 256], ylim: [0, 1], xticks: [0, 128, 255], yticks: [0, .5, 1], yfmt: function (v) { return 100 * v + '%'; }, xlabel: { en: 'displayed level', zh: '顯示灰階' }, ylabel: { en: 'share of pixels', zh: '像素比例' }, series: [{ type: 'bar', x: h.map(function (_, i) { return 16 * i + 8; }), y: h.map(function (v) { return v / n; }), color: d.colors.c1, width: .9 }] });
      d.out('mx', String(Math.round(mx))); d.out('ra', med > 1e-6 ? CV.fmt(mx / med) : { en: 'unlimited', zh: '無上限' }); d.out('c', c); d.out('to', CV.fix(CV.stats(S).max, 1)); d.out('bl', pct(h[0] / n));
    }
  });

  /* ───────────────────────────── 3. histogram equalisation, step by step ───────────────────────────── */
  reg('int-equalise', {
    title: { en: 'From histogram to curve to result', zh: '從直方圖到曲線，再到結果' },
    try: { en: 'Move the traced level across a tall bar of the input and follow the running sum. Then reduce the number of levels to 8, and finally apply the method a second time.', zh: '把追蹤的灰階移過輸入直方圖中的高長條，觀察累積總和。接著把灰階數降到 8，最後再套用一次等化。' },
    observe: { en: 'The running sum of the input histogram is the curve: a tall bar makes it jump and pushes its neighbours apart. In the result the bars have only moved, and some have merged. The histogram is therefore not flat, but at every occupied level its running sum meets the diagonal, up to rounding. A second pass changes nothing.', zh: '輸入直方圖的累積總和就是轉換曲線：高長條使曲線大幅上升，並把相鄰灰階推開。結果中的長條只是移動位置，有些則合併在一起，因此直方圖並不平坦；但在每個使用中的灰階上，累積總和都會落在對角線上（只差捨入誤差）。第二次等化不會改變任何像素。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Input image; traced level marked', zh: '輸入影像，標出追蹤的灰階' }, caption: { en: 'Input. Yellow: pixels of the traced level.', zh: '輸入。黃色：屬於追蹤灰階的像素。' } },
      { id: 'ha', span: 8, ratio: .4, label: { en: 'Input histogram and its running sum', zh: '輸入直方圖與累積總和' }, caption: { en: 'Bars: histogram. Line: running sum from 0 to 1. Orange: traced level.', zh: '長條：直方圖。折線：由 0 到 1 的累積總和。橘色：追蹤的灰階。' } },
      { id: 'b', span: 4, ratio: .75, label: { en: 'Equalised image; traced level marked', zh: '等化後的影像，標出追蹤的灰階' }, caption: { en: 'Result, same pixels marked.', zh: '結果，標示同一批像素。' } },
      { id: 'hb', span: 8, ratio: .4, label: { en: 'Output histogram and its running sum', zh: '輸出直方圖與累積總和' }, caption: { en: 'Dashed: running sum of a perfectly flat histogram.', zh: '虛線：完全平坦的直方圖所對應的累積總和。' } }
    ],
    controls: [
      pick('dark'),
      { id: 'L', type: 'select', label: { en: 'Number of levels L', zh: '灰階數 L' }, value: 32, options: [8, 16, 32, 64, 256].map(function (n) { return { value: n, label: String(n) }; }) },
      { id: 't', type: 'range', label: { en: 'Traced level (share of the range)', zh: '追蹤的灰階（占範圍比例）' }, min: 0, max: 1, step: .01, value: .1 },
      { id: 'two', type: 'checkbox', label: { en: 'Apply equalisation twice', zh: '套用兩次等化' }, value: false }
    ],
    readouts: [{ id: 'r', label: { en: 'Traced level r → s', zh: '追蹤的灰階 r → s' } }, { id: 'p', label: { en: 'Its share p(r)', zh: '所占比例 p(r)' } }, { id: 'c', label: { en: 'Running sum', zh: '累積總和' } }, { id: 'n', label: { en: 'Levels in use, before → after', zh: '使用中的灰階數，前 → 後' } }, { id: 'x', label: { en: 'Changed by the second pass', zh: '第二次等化改變的像素' } }],
    draw: function (d) {
      var v = d.v, L = v.L, src = d.image('img'), C = d.colors, k = 255 / (L - 1);
      var im = d.memo('i', [src, L], function () { return CV.map(src, function (z) { return clamp(Math.floor(z * L / 256), 0, L - 1); }); });
      var count = function (m) { var h = new Array(L).fill(0); m.d.forEach(function (z) { h[z]++; }); return h; }, n = im.d.length;
      var h0 = count(im), c0 = CV.cdf(h0), t = eqTable(h0, L), o1 = CV.map(im, function (z) { return t[z]; }), h1 = count(o1), t2 = eqTable(h1, L), o2 = CV.map(o1, function (z) { return t2[z]; }), out = v.two ? o2 : o1, h2 = v.two ? count(o2) : h1, c2 = CV.cdf(h2);
      var r = Math.round(v.t * (L - 1)), s = v.two ? t2[t[r]] : t[r], xt = [0, .25, .5, .75, 1].map(function (f) { return Math.round(f * (L - 1)); }), axis = h0.map(function (_, i) { return i; });
      var marked = function (m) { return CV.rgb(m.w, m.h, function (x, y) { var i = y * m.w + x, g = m.d[i] * k; return im.d[i] === r ? [255, 210, 63] : [g, g, g]; }); };
      picture(d.panels.a, marked(im)); picture(d.panels.b, marked(out));
      var steps = function (c, top, col, dash) { var x = [-.5], y = [0]; c.forEach(function (q, i) { x.push(i - .5, i + .5); y.push(q * top, q * top); }); return { type: 'line', x: x, y: y, color: col, width: 2, dash: dash }; };
      var hi = function (h, m, col) { return h.map(function (_, i) { return i === m ? C.c2 : col; }); };
      histogram(d, d.panels.ha, h0, C.c1, { xticks: xt, xlabel: { en: 'input level r', zh: '輸入灰階 r' }, colors: hi(h0, r, C.c1), series: function (top) { return [steps(c0, top, C.ink), { type: 'vline', x: r, color: C.c2, dash: true }]; } });
      histogram(d, d.panels.hb, h2, C.c3, { xticks: xt, xlabel: { en: 'output level s', zh: '輸出灰階 s' }, colors: hi(h2, s, C.c3), series: function (top) { return [{ type: 'line', x: [0, L - 1], y: [0, top], color: C.ink3, dash: true, width: 1.4 }, steps(c2, top, C.ink), { type: 'vline', x: s, color: C.c2, dash: true }]; } });
      var ch = 0; o1.d.forEach(function (z, i) { if (z !== o2.d[i]) ch++; });
      d.out('r', r + ' → ' + s); d.out('p', CV.fix(h0[r] / n, 3)); d.out('c', CV.fix(c0[r], 3)); d.out('n', occupied(h0) + ' → ' + occupied(h2)); d.out('x', String(ch));
    }
  });

  /* ───────────────────────────── 4. two pictures, one histogram ───────────────────────────── */
  function rearranged(im, how) {
    var n = im.d.length, w = im.w, h = im.h, o = CV.img(w, h), r = CV.rng(7), i, j, t;
    if (how === 'sort') { var a = Array.from(im.d).sort(function (p, q) { return p - q; }); return CV.img(w, h, function (x, y) { return a[x * h + y]; }); }
    if (how === 'flip') return CV.img(w, h, function (x, y) { return im.d[(h - 1 - y) * w + x]; });
    if (how === 'mix') { o.d.set(im.d); for (i = n - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = o.d[i]; o.d[i] = o.d[j]; o.d[j] = t; } return o; }
    var B = 20, bx = Math.floor(w / B), by = Math.floor(h / B), P = []; for (i = 0; i < bx * by; i++) P.push(i); for (i = P.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = P[i]; P[i] = P[j]; P[j] = t; }
    return CV.img(w, h, function (x, y) { var u = Math.floor(x / B), v = Math.floor(y / B); if (u >= bx || v >= by) return im.d[y * w + x]; var q = P[v * bx + u]; return im.d[((Math.floor(q / bx)) * B + y % B) * w + (q % bx) * B + x % B]; });
  }
  function roughness(im) { var s = 0, n = 0; for (var y = 0; y < im.h; y++) for (var x = 1; x < im.w; x++) { s += Math.abs(im.d[y * im.w + x] - im.d[y * im.w + x - 1]); n++; } return s / n; }
  reg('int-same-histogram', {
    title: { en: 'Two pictures, one histogram', zh: '兩張影像，同一張直方圖' },
    try: { en: 'Go through the four ways of rearranging the pixels. Then equalise both pictures.', zh: '依序試試四種重新排列像素的方式，再把兩張影像都做等化。' },
    observe: { en: 'The two histograms agree in every bin, whatever the second picture looks like, because rearranging pixels changes no count. Equalisation builds its curve from the histogram alone, so both pictures get the same curve and still share one histogram afterwards.', zh: '不論第二張影像看起來如何，兩張直方圖的每一格都相同，因為重新排列像素不會改變任何計數。等化只依據直方圖產生曲線，因此兩張影像得到同一條曲線，處理後的直方圖仍然相同。' },
    panels: [
      { id: 'a', span: 6, spanM: 6, ratio: .75, label: { en: 'Picture A', zh: '影像 A' }, caption: { en: 'Picture A', zh: '影像 A' } },
      { id: 'b', span: 6, spanM: 6, ratio: .75, label: { en: 'Picture B: the pixels of A, rearranged', zh: '影像 B：重新排列 A 的像素' }, caption: { en: 'Picture B: the same pixels', zh: '影像 B：同一批像素' } },
      { id: 'ha', span: 6, spanM: 6, ratio: .5, label: { en: 'Histogram of A', zh: '影像 A 的直方圖' }, caption: { en: 'Histogram of A', zh: 'A 的直方圖' } },
      { id: 'hb', span: 6, spanM: 6, ratio: .5, label: { en: 'Histogram of B', zh: '影像 B 的直方圖' }, caption: { en: 'Histogram of B', zh: 'B 的直方圖' } }
    ],
    controls: [
      pick('full'),
      { id: 'how', type: 'select', label: { en: 'Rearrange by', zh: '排列方式' }, value: 'blocks', options: [{ value: 'blocks', label: { en: 'shuffling 20 × 20 blocks', zh: '打散 20 × 20 的方塊' } }, { value: 'mix', label: { en: 'shuffling single pixels', zh: '打散每一個像素' } }, { value: 'sort', label: { en: 'sorting by brightness', zh: '依亮度排序' } }, { value: 'flip', label: { en: 'turning it upside down', zh: '上下翻轉' } }] },
      { id: 'eq', type: 'checkbox', label: { en: 'Equalise both', zh: '兩張都做等化' }, value: false }
    ],
    readouts: [{ id: 'df', label: { en: 'Pixels counted differently', zh: '直方圖計數不同的像素' } }, { id: 'ra', label: { en: 'Mean step between neighbours, A', zh: '相鄰像素平均差，A' } }, { id: 'rb', label: { en: 'Mean step between neighbours, B', zh: '相鄰像素平均差，B' } }],
    draw: function (d) {
      var src = d.image('img'), v = d.v, a = d.memo('a', [src], function () { return q8(src); }), b = d.memo('b', [a, v.how], function () { return rearranged(a, v.how); });
      if (v.eq) { var ta = eqTable(CV.histogram(a), 256), tb = eqTable(CV.histogram(b), 256); a = look(a, ta); b = look(b, tb); }
      var h0 = CV.histogram(a), h1 = CV.histogram(b), s = 0; h0.forEach(function (n, i) { s += Math.abs(n - h1[i]); });
      picture(d.panels.a, a); picture(d.panels.b, b); histogram(d, d.panels.ha, h0, d.colors.c1, { xticks: [0, 128, 255] }); histogram(d, d.panels.hb, h1, d.colors.c3, { xticks: [0, 128, 255] });
      d.out('df', String(s / 2)); d.out('ra', CV.fix(roughness(a), 1)); d.out('rb', CV.fix(roughness(b), 1));
    }
  });

  /* ───────────────────────────── 5. global, adaptive and contrast-limited equalisation ───────────────────────────── */
  var CLIP = [1, 1.5, 2, 3, 4, 6, 8, 12, 20, 256];       // 256: a tile can never reach it, so nothing is clipped
  function backlit() {                                   // a dim room (small range) with a well-exposed view through a window (wide range)
    var s = CV.test.scene(W, H), wx0 = 88, wx1 = 146, wy0 = 14, wy1 = 74;
    return CV.img(W, H, function (x, y) {
      if (x >= wx0 && x < wx1 && y >= wy0 && y < wy1) {
        if (Math.abs(x - (wx0 + wx1) / 2) < 1.5 || Math.abs(y - (wy0 + wy1) / 2) < 1.5) return 12;
        var hill = 46 + 6 * Math.sin(x * .13) + 3 * Math.sin(x * .37), n = CV.fbm(x / 7, y / 7, 21, 4); return y < hill ? 205 + 45 * CV.clamp(1.8 * CV.fbm(x / 14, y / 8, 5, 4) - .5, 0, 1) : 70 + 110 * n;
      }
      return x < 34 && y < 60 ? 22 : 9 + .13 * s.d[y * W + x];      // plain wall at the upper left, used to judge noise
    });
  }
  function clahe(im, T, beta) {                          // T × T tiles; clip at beta × uniform height; excess shared equally
    var w = im.w, h = im.h, maps = [], hist = [], x, y, i, j;
    for (j = 0; j < T; j++) for (i = 0; i < T; i++) {
      var x0 = Math.round(i * w / T), x1 = Math.round((i + 1) * w / T), y0 = Math.round(j * h / T), y1 = Math.round((j + 1) * h / T), q = new Array(256).fill(0), n = (x1 - x0) * (y1 - y0);
      for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) q[im.d[y * w + x]] += 1 / n;
      var ex = 0, lim = beta / 256, raw = q.slice(); q = q.map(function (p) { if (p > lim) { ex += p - lim; return lim; } return p; }).map(function (p) { return p + ex / 256; });
      var c = 0; maps.push(q.map(function (p) { c += p; return 255 * Math.min(1, c); })); hist.push({ raw: raw, clipped: q });
    }
    var out = CV.img(w, h, function (x, y) {             // bilinear blend of the four nearest tile curves
      var u = clamp((x + .5) * T / w - .5, 0, T - 1), v = clamp((y + .5) * T / h - .5, 0, T - 1), i = Math.min(T - 1, Math.floor(u)), j = Math.min(T - 1, Math.floor(v)), i1 = Math.min(T - 1, i + 1), j1 = Math.min(T - 1, j + 1), a = u - i, b = v - j, r = im.d[y * w + x];
      return (1 - b) * ((1 - a) * maps[j * T + i][r] + a * maps[j * T + i1][r]) + b * ((1 - a) * maps[j1 * T + i][r] + a * maps[j1 * T + i1][r]);
    });
    return { im: out, maps: maps, hist: hist };
  }
  function local(im, cx, cy, r) { var s = 0, q = 0, n = 0; for (var y = cy - r; y <= cy + r; y++) for (var x = cx - r; x <= cx + r; x++) { var v = CV.at(im, x, y); s += v; q += v * v; n++; } return Math.sqrt(Math.max(0, q / n - s * s / n / n)); }
  reg('int-clahe', {
    title: { en: 'One curve for the picture, or one per region', zh: '整張影像一條曲線，或每個區域一條' },
    try: { en: 'The probe starts in the view through the window. Read its contrast in the three pictures. Then drag it onto the plain wall at the upper left and raise the clip limit until it is off.', zh: '探測框一開始位於窗外景色上，先讀出三張影像在該處的對比度。接著把它拖到左上方的素色牆面，並把截斷上限一路調高到關閉。' },
    observe: { en: 'Global equalisation opens up the dark room but flattens the view, because its many dark pixels claim most of the output range. Local curves serve both. On the plain wall there is nothing but noise, and without a clip limit the local curve amplifies it even more than the global one. The clip limit bounds the slope, and with it the noise, but a low limit also leaves the room darker.', zh: '全域等化讓陰暗的房間變清楚，卻使窗景變平，因為大量暗像素占用了大部分的輸出範圍。局部曲線能兼顧兩者。素色牆面上只有雜訊，若沒有截斷上限，局部曲線對雜訊的放大比全域曲線還嚴重。截斷上限限制了斜率，也就限制了雜訊；但上限太低時，房間也會比較暗。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Input with probe', zh: '輸入影像與探測框' }, caption: { en: 'Input and probe', zh: '輸入影像與探測框' } },
      { id: 'g', span: 4, ratio: .75, label: { en: 'Global equalisation', zh: '全域等化' }, caption: { en: 'Global equalisation', zh: '全域等化' } },
      { id: 'c', span: 4, ratio: .75, label: { en: 'Tile-based equalisation', zh: '分塊等化' }, caption: function (d) { return CLIP[d.v.b] === 256 ? { en: 'Adaptive, no clip limit', zh: '自適應等化，無截斷上限' } : { en: 'Adaptive with clip limit (CLAHE)', zh: '自適應等化加截斷上限（CLAHE）' }; } },
      { id: 'h', span: 6, ratio: .55, label: { en: 'Histogram of the tile under the probe', zh: '探測框所在分塊的直方圖' }, caption: { en: 'Histogram of the tile under the probe, in multiples of the uniform height. Very tall bars are cut off at the top. Dashed: clip limit.', zh: '探測框所在分塊的直方圖，以均勻高度的倍數表示，極高的長條在上緣被截掉。虛線：截斷上限。' } },
      { id: 't', span: 6, ratio: .55, label: { en: 'Global curve and curve of this tile', zh: '全域曲線與此分塊的曲線' }, caption: { en: 'The global curve and the curve of this tile.', zh: '全域曲線與此分塊的曲線。' } }
    ],
    points: [{ id: 'p', panel: 'a', x: .8, y: .54, bounds: [.05, .06, .95, .94], step: 1 / W, color: 'c2', label: { en: 'Probe', zh: '探測框' } }],
    controls: [
      { id: 'img', type: 'image', max: 160, label: { en: 'Image', zh: '影像' }, value: 'back', options: [{ value: 'back', label: { en: 'Dim room, bright window', zh: '陰暗房間與明亮窗戶' }, make: backlit }, pics[0], pics[1]] },
      { id: 'T', type: 'range', label: { en: 'Tiles', zh: '分塊數' }, min: 1, max: 10, step: 1, value: 4, format: function (n) { return n + ' × ' + n; } },
      { id: 'b', type: 'range', label: { en: 'Clip limit β (× uniform height)', zh: '截斷上限 β（× 均勻高度）' }, min: 0, max: CLIP.length - 1, step: 1, value: 3, format: function (i) { return CLIP[i] === 256 ? { en: 'off', zh: '關閉' } : CLIP[i] + '×'; } },
      { id: 'n', type: 'range', label: { en: 'Noise in the input, σ', zh: '輸入影像的雜訊 σ' }, min: 0, max: 4, step: .5, value: 1.5 }
    ],
    readouts: [{ id: 'a', label: { en: 'Std. deviation in the probe, input', zh: '探測框內標準差，輸入' } }, { id: 'g', label: { en: 'after global equalisation', zh: '全域等化後' } }, { id: 'c', label: { en: 'after tile-based equalisation', zh: '分塊等化後' } }, { id: 's', label: { en: 'Steepest slope of the tile curve', zh: '分塊曲線的最大斜率' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), beta = CLIP[v.b], C = d.colors, R = 5;
      var im = d.memo('im', [src, v.n], function () { return q8(CV.test.addNoise(src, v.n, 11)); }), ge = d.memo('g', [im], function () { var t = eqTable(CV.histogram(im), 256); return { t: t, im: look(im, t) }; }), lo = d.memo('c', [im, v.T, beta], function () { return clahe(im, v.T, beta); });
      var pr = d.panels.a, cx = Math.round(d.pts.p.x * im.w - .5), k0 = Math.min(pr.w / im.w, pr.h / im.h), cy = Math.round((d.pts.p.y * pr.h - (pr.h - im.h * k0) / 2) / k0 - .5); if (Math.abs(im.w * k0 - pr.w) > 1) cx = Math.round((d.pts.p.x * pr.w - (pr.w - im.w * k0) / 2) / k0 - .5);
      cx = clamp(cx, 0, im.w - 1); cy = clamp(cy, 0, im.h - 1);
      [['a', im], ['g', ge.im], ['c', lo.im]].forEach(function (e) { var p = d.panels[e[0]], o = picture(p, e[1]); D.rect(p.ctx, o.x + (cx - R) * o.k, o.y + (cy - R) * o.k, (2 * R + 1) * o.k, (2 * R + 1) * o.k, MARK, 2); });
      var ti = Math.min(v.T - 1, Math.floor((cx + .5) * v.T / im.w)), tj = Math.min(v.T - 1, Math.floor((cy + .5) * v.T / im.h)), q = lo.hist[tj * v.T + ti], m = lo.maps[tj * v.T + ti], o = picture(d.panels.a, im);
      D.rect(d.panels.a.ctx, o.x + ti * im.w / v.T * o.k, o.y + tj * im.h / v.T * o.k, im.w / v.T * o.k, im.h / v.T * o.k, '#5fd0ff', 1.6, true); D.rect(d.panels.a.ctx, o.x + (cx - R) * o.k, o.y + (cy - R) * o.k, (2 * R + 1) * o.k, (2 * R + 1) * o.k, MARK, 2);
      var raw = q.raw.map(function (z) { return 256 * z; }), cl = q.clipped.map(function (z) { return 256 * z; }), top = Math.max(3, Math.min(1.15 * Math.max.apply(null, raw), Math.max(8, 2.2 * (beta === 256 ? 1e9 : beta))));
      var p = d.panels.h, ser = [{ type: 'bar', y: raw, color: C.c1Soft, width: 1, label: { en: 'original', zh: '原始' } }, { type: 'bar', y: cl, color: C.c1, width: 1, label: { en: 'clipped, excess shared', zh: '截斷並分攤後' } }]; if (beta < top) ser.push({ type: 'hline', y: beta, color: C.c2, dash: true });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, 255.6], ylim: [0, top], xticks: [0, 64, 128, 192, 255], series: ser });
      p = d.panels.t; var ax = m.map(function (_, i) { return i; });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 255], ylim: [0, 262], xticks: [0, 64, 128, 192, 255], yticks: [0, 128, 255], series: [{ type: 'line', x: ax, y: ge.t, color: C.ink3, dash: true, label: { en: 'global curve', zh: '全域曲線' } }, { type: 'line', x: ax, y: m, color: C.c2, width: 2.4, label: { en: 'this tile', zh: '此分塊' } }] });
      d.out('a', CV.fix(local(im, cx, cy, R), 1)); d.out('g', CV.fix(local(ge.im, cx, cy, R), 1)); d.out('c', CV.fix(local(lo.im, cx, cy, R), 1)); d.out('s', CV.fix(Math.max.apply(null, cl) * 255 / 256, 1));
    }
  });

  /* ───────────────────────────── 6. colour ───────────────────────────── */
  function light(r, g, b, k) { return function () { var s = CV.test.sceneRGB(W, H); return CV.rgb(W, H, function (x, y) { var i = y * W + x; return [k * r * s.r[i], k * g * s.g[i], k * b * s.b[i]]; }); }; }
  function meadow() {
    var r = CV.rng(4), F = []; for (var i = 0; i < 26; i++) F.push([r.range(4, W - 4), r.range(30, H - 4), r.range(2, 4.5)]);
    return CV.rgb(W, H, function (x, y) { for (var i = 0; i < F.length; i++) { var q = Math.hypot(x - F[i][0], y - F[i][1]) / F[i][2]; if (q < 1) return q < .3 ? [120, 90, 30] : [165 + 30 * (1 - q), 34, 40]; } var n = CV.fbm(x / 3, y / 9, 8, 4), m = .55 + .45 * y / H; return [m * (35 + 70 * n), m * (75 + 95 * n), m * (22 + 40 * n)]; });
  }
  reg('int-colour', {
    title: { en: 'Equalising a colour image', zh: '彩色影像的等化' },
    try: { en: 'Compare the two results for the meadow, then for the still life in warm light. Read the average colour of each result.', zh: '先比較草地影像的兩種結果，再比較暖光下的靜物。讀出每個結果的平均顏色。' },
    observe: { en: 'Equalising R, G and B separately gives all three channels nearly the same histogram, so the average colour of each of these pictures becomes nearly grey. The green of the meadow is lost. Equalising only the luma changes the brightness and keeps the hues close to the original, except where a channel is clipped.', zh: '分別等化 R、G、B 會使三個通道的直方圖幾乎相同，因此這幾張影像的平均顏色都會變得接近灰色，草地的綠色也就消失了。只等化亮度則會改變明暗，色相仍接近原圖，只有通道被截斷的地方例外。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Original', zh: '原圖' }, caption: { en: 'Original', zh: '原圖' } },
      { id: 'b', span: 4, ratio: .75, label: { en: 'R, G and B equalised separately', zh: '分別等化 R、G、B' }, caption: { en: 'R, G, B equalised separately', zh: '分別等化 R、G、B' } },
      { id: 'c', span: 4, ratio: .75, label: { en: 'Luma equalised', zh: '等化亮度' }, caption: { en: 'Only the luma equalised', zh: '只等化亮度' } }
    ],
    controls: [{ id: 'img', type: 'image', color: true, max: 160, label: { en: 'Image', zh: '影像' }, value: 'meadow', options: [{ value: 'meadow', label: { en: 'Meadow with poppies', zh: '開著罌粟花的草地' }, make: meadow }, { value: 'warm', label: { en: 'Still life in warm light', zh: '暖光下的靜物' }, make: light(1, .72, .4, .7) }, { value: 'day', label: { en: 'Still life in neutral light', zh: '中性光下的靜物' }, make: light(1, 1, 1, .7) }] }],
    readouts: [{ id: 'a', label: { en: 'Mean R, G, B: original', zh: '平均 R、G、B：原圖' } }, { id: 'b', label: { en: 'Separately', zh: '分別等化' } }, { id: 'c', label: { en: 'Luma only', zh: '只等化亮度' } }, { id: 'h', label: { en: 'Median hue change: separately / luma', zh: '色相變化中位數：分別／亮度' } }, { id: 'k', label: { en: 'Pixels clipped by the luma method', zh: '亮度法中被截斷的像素' } }],
    draw: function (d) {
      var im = d.image('img'), n = im.w * im.h;
      var R = d.memo('R', [im], function () {
        var sep = CV.perChannel(im, function (c) { var q = q8(c); return look(q, eqTable(CV.histogram(q), 256)); }), y = CV.gray(im), t = eqTable(CV.histogram(q8(y)), 256), clip = 0;
        var lum = CV.rgb(im.w, im.h, function (px, py) { var i = py * im.w + px, dy = t[clamp(Math.round(y.d[i]), 0, 255)] - y.d[i], v = [im.r[i] + dy, im.g[i] + dy, im.b[i] + dy]; if (Math.min.apply(null, v) < -.5 || Math.max.apply(null, v) > 255.5) clip++; return v.map(function (z) { return clamp(z, 0, 255); }); });
        var hue = function (o) { var a = []; for (var i = 0; i < n; i++) { var p = CV.rgb2hsv(im.r[i], im.g[i], im.b[i]), q = CV.rgb2hsv(o.r[i], o.g[i], o.b[i]); if (p[1] < .15) continue; var z = Math.abs(p[0] - q[0]); a.push(Math.min(z, 360 - z)); } a.sort(function (p, q) { return p - q; }); return a.length ? a[a.length >> 1] : null; };
        return { sep: sep, lum: lum, clip: clip / n, hs: hue(sep), hl: hue(lum) };
      });
      picture(d.panels.a, im); picture(d.panels.b, R.sep); picture(d.panels.c, R.lum);
      var mean = function (o) { return ['r', 'g', 'b'].map(function (k) { var s = 0; for (var i = 0; i < n; i++) s += o[k][i]; return Math.round(s / n); }).join(', '); };
      d.out('a', mean(im)); d.out('b', mean(R.sep)); d.out('c', mean(R.lum)); d.out('h', R.hs == null ? { en: 'no colour', zh: '無彩色' } : CV.fix(R.hs, 1) + '° / ' + CV.fix(R.hl, 1) + '°'); d.out('k', pct(R.clip));
    }
  });
})();
