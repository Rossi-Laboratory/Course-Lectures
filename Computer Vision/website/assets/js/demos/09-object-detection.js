/* Chapter 9, Object Detection: interactive figures.
   Everything is computed here. Detector outputs in the ranking and suppression demos are
   small invented lists (a toy, and the text says so); all matching, curves and losses are real. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', MARK2 = '#5fd0ff', MARK3 = '#ff8a4c';   // marks on pictures

  /* inputs that no control changes: computed once, kept across Reset */
  var KEEP = {};
  function once(key, f) { return key in KEEP ? KEEP[key] : (KEEP[key] = f()); }

  /* ── boxes are [x0, y0, x1, y1] ── */
  function area(b) { return Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]); }
  function inter(a, b) { return Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])); }
  function iou(a, b) { var i = inter(a, b), u = area(a) + area(b) - i; return u > 0 ? i / u : 0; }
  function fromCorners(p, q, W, H) { return [Math.min(p.x, q.x) * W, Math.min(p.y, q.y) * H, Math.max(p.x, q.x) * W, Math.max(p.y, q.y) * H]; }
  function boxAt(cx, cy, w, h) { return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; }
  function stroke(ctx, b, k, color, w, dash) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = w || 2; if (dash) ctx.setLineDash([6, 4]); ctx.strokeRect(b[0] * k, b[1] * k, (b[2] - b[0]) * k, (b[3] - b[1]) * k); ctx.restore(); }
  function fill(ctx, b, k, color, alpha) { ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.fillStyle = color; ctx.fillRect(b[0] * k, b[1] * k, (b[2] - b[0]) * k, (b[3] - b[1]) * k); ctx.restore(); }
  function frame(p, c) { p.ctx.save(); p.ctx.fillStyle = c.panel; p.ctx.fillRect(0, 0, p.w, p.h); p.ctx.strokeStyle = c.rule; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1); p.ctx.restore(); }
  function gridLines(p, nx, ny, color) { p.ctx.save(); p.ctx.strokeStyle = color; p.ctx.lineWidth = 1; p.ctx.beginPath(); for (var i = 1; i < nx; i++) { p.ctx.moveTo(i * p.w / nx, 0); p.ctx.lineTo(i * p.w / nx, p.h); } for (i = 1; i < ny; i++) { p.ctx.moveTo(0, i * p.h / ny); p.ctx.lineTo(p.w, i * p.h / ny); } p.ctx.stroke(); p.ctx.restore(); }

  /* ───────────────────────────── 1. intersection over union ───────────────────────────── */
  var SIZES = [16, 32, 96];
  reg('det-iou', {
    title: { en: 'How strict is an IoU of 0.5?', zh: 'IoU 0.5 有多嚴格？' },
    try: { en: 'Drag the corners of the two boxes until the IoU is about 0.5. Then move the shift slider between 2 and 20 px.', zh: '拖曳兩個方框的角，讓 IoU 大約等於 0.5。接著把位移滑桿在 2 到 20 像素之間移動。' },
    observe: { en: 'Boxes with an IoU of 0.5 already look clearly different. The same shift in pixels hurts a small object far more: 6 px push a 16-px square below 0.5, while a 96-px square stays near 0.9.', zh: 'IoU 為 0.5 的兩個方框，看起來已有明顯差異。同樣的像素位移對小物件的影響大得多：6 像素會讓 16 像素的正方形降到 0.5 以下，96 像素的正方形則仍接近 0.9。' },
    panels: [
      { id: 'b', span: 6, ratio: .8, label: { en: 'Ground-truth box and predicted box', zh: '標準答案方框與預測方框' }, caption: { en: 'Green: ground truth. Blue, dashed: prediction. Shaded: intersection.', zh: '綠色：標準答案。藍色虛線：預測。著色：交集。' } },
      { id: 'c', span: 6, ratio: .8, label: { en: 'IoU against horizontal shift for three square sizes', zh: '三種大小的正方形，其 IoU 隨水平位移的變化' }, caption: { en: 'Two equal squares, one shifted sideways.', zh: '兩個相同的正方形，其中一個水平移動。' } }
    ],
    points: [
      { id: 'a0', panel: 'b', x: .2, y: .2, color: 'c3', label: { en: 'Ground truth, first corner', zh: '標準答案的第一個角' } },
      { id: 'a1', panel: 'b', x: .66, y: .7, color: 'c3', label: { en: 'Ground truth, second corner', zh: '標準答案的第二個角' } },
      { id: 'b0', panel: 'b', x: .34, y: .32, color: 'c1', label: { en: 'Prediction, first corner', zh: '預測的第一個角' } },
      { id: 'b1', panel: 'b', x: .82, y: .8, color: 'c1', label: { en: 'Prediction, second corner', zh: '預測的第二個角' } }
    ],
    controls: [{ id: 's', type: 'range', label: { en: 'Shift', zh: '位移' }, min: 0, max: 40, step: 1, value: 6, unit: ' px' }],
    readouts: [{ id: 'i', label: { en: 'Intersection (px²)', zh: '交集（像素²）' } }, { id: 'u', label: { en: 'Union (px²)', zh: '聯集（像素²）' } }, { id: 'o', label: 'IoU' }, { id: 's0', label: { en: 'Shifted 16-px square', zh: '位移後的 16 像素正方形' } }, { id: 's1', label: { en: 'Shifted 32-px square', zh: '位移後的 32 像素正方形' } }, { id: 's2', label: { en: 'Shifted 96-px square', zh: '位移後的 96 像素正方形' } }],
    draw: function (d) {
      var W = 200, H = 160, p = d.panels.b, k = p.w / W, c = d.colors, a = fromCorners(d.pts.a0, d.pts.a1, W, H), b = fromCorners(d.pts.b0, d.pts.b1, W, H);
      frame(p, c); var it = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]; if (it[2] > it[0] && it[3] > it[1]) fill(p.ctx, it, k, c.c2, .35);
      stroke(p.ctx, a, k, c.c3, 3); stroke(p.ctx, b, k, c.c1, 3, true);
      var f = function (n) { return function (s) { return Math.max(0, n - s) / (n + Math.min(s, n)); }; };
      p = d.panels.c; var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 40], ylim: [0, 1], xlabel: { en: 'shift (px)', zh: '位移（像素）' }, ylabel: 'IoU', series: [
        { type: 'fn', f: f(96), color: c.c1, label: '96 px' }, { type: 'fn', f: f(32), color: c.c3, dash: [8, 4], label: '32 px' }, { type: 'fn', f: f(16), color: c.c2, dash: [2, 5], label: '16 px' }, { type: 'hline', y: .5, color: c.ink3, dash: true }, { type: 'vline', x: d.v.s, color: c.ink2 }] });
      SIZES.forEach(function (n, i) { var y = f(n)(d.v.s); D.dot(p.ctx, pl.X(d.v.s), pl.Y(y), 5, c[['c2', 'c3', 'c1'][i]], c.paper); d.out('s' + i, CV.fix(y, 2)); });
      var I = inter(a, b), U = area(a) + area(b) - I; d.out('i', CV.fix(I, 0)); d.out('u', CV.fix(U, 0)); d.out('o', CV.fix(U > 0 ? I / U : 0, 3));
    }
  });

  /* ───────────────────────────── 2. precision, recall, AP ───────────────────────────── */
  var GT = [[10, 26, 48, 62], [58, 20, 88, 74], [96, 34, 150, 66], [158, 22, 190, 70], [16, 84, 60, 126], [70, 92, 96, 128], [106, 84, 160, 128], [170, 96, 188, 114]];
  var DET = [
    [.97, [97, 35, 149, 67]], [.93, [12, 27, 49, 60]], [.90, [107, 80, 162, 126]], [.84, [90, 30, 142, 64]], [.80, [59, 24, 86, 78]],
    [.76, [18, 90, 62, 130]], [.70, [120, 4, 150, 26]], [.64, [154, 26, 184, 74]], [.57, [2, 66, 26, 90]], [.52, [66, 96, 94, 132]],
    [.45, [112, 90, 148, 120]], [.38, [172, 99, 192, 118]], [.30, [28, 4, 60, 22]], [.22, [160, 74, 182, 92]], [.15, [84, 74, 104, 90]]];
  /* detections are already sorted; PASCAL rule: best-overlapping ground truth, one match each */
  function match(t) { var used = {}; return DET.map(function (e) { var b = -1, m = 0; GT.forEach(function (g, i) { var o = iou(e[1], g); if (o > m) { m = o; b = i; } }); if (m >= t && !used[b]) { used[b] = 1; return b; } return -1; }); }
  function curve(M) { var tp = 0; return M.map(function (m, i) { if (m >= 0) tp++; return { r: tp / GT.length, p: tp / (i + 1) }; }); }
  function pinterp(C, r) { var m = 0; C.forEach(function (q) { if (q.r >= r - 1e-9) m = Math.max(m, q.p); }); return m; }
  function ap(C, kind) {
    var s = 0, i, last = 0;
    if (kind === 'all') { C.forEach(function (q) { if (q.r > last + 1e-9) { s += (q.r - last) * pinterp(C, q.r); last = q.r; } }); return s; }
    var n = kind === '11' ? 10 : 100; for (i = 0; i <= n; i++) s += pinterp(C, i / n); return s / (n + 1);
  }
  reg('det-pr', {
    title: { en: 'From a ranked list to AP', zh: '從排序清單到 AP' },
    try: { en: 'Lower the score threshold from 0.95 to 0.10 and follow the dot. Then raise the IoU needed for a match from 0.5 to 0.8.', zh: '把分數閾值從 0.95 降到 0.10，觀察圓點的移動。接著把配對所需的 IoU 從 0.5 提高到 0.8。' },
    observe: { en: 'Lowering the threshold never reduces recall, while precision goes up and down. AP does not move with the score threshold, because it summarises all thresholds at once. A stricter IoU turns loosely placed boxes into false positives, and AP drops.', zh: '降低閾值絕不會使召回率下降，精確率則時升時降。AP 不隨分數閾值改變，因為它一次概括了所有閾值。IoU 要求越嚴格，位置不準的方框就會變成偽陽性，AP 隨之下降。' },
    panels: [
      { id: 'im', span: 6, ratio: .7, label: { en: 'Objects and detections above the score threshold', zh: '物件與高於分數閾值的偵測結果' }, caption: { en: 'Grey, filled: objects. Green: true positive. Orange, dashed: false positive.', zh: '灰色填滿：物件。綠色：真陽性。橘色虛線：偽陽性。' } },
      { id: 'pr', span: 6, ratio: .7, label: { en: 'Precision-recall curve', zh: '精確率與召回率曲線' }, caption: { en: 'Thin: measured. Thick: interpolated, its area is AP. Dot: current score threshold.', zh: '細線：量測值。粗線：內插後，其下方面積為 AP。圓點：目前的分數閾值。' } }
    ],
    controls: [
      { id: 's', type: 'range', label: { en: 'Score threshold', zh: '分數閾值' }, min: 0, max: 1, step: .05, value: .5 },
      { id: 't', type: 'range', label: { en: 'IoU needed for a match', zh: '配對所需的 IoU' }, min: .3, max: .95, step: .05, value: .5 },
      { id: 'k', type: 'select', label: { en: 'AP rule', zh: 'AP 計算規則' }, value: 'all', options: [{ value: 'all', label: { en: 'Area, all points (VOC 2010 on)', zh: '所有點的面積（VOC 2010 起）' } }, { value: '11', label: { en: '11 points (VOC 2007)', zh: '11 點（VOC 2007）' } }, { value: '101', label: { en: '101 points (COCO)', zh: '101 點（COCO）' } }] }
    ],
    readouts: [{ id: 'n', label: 'TP / FP / FN' }, { id: 'p', label: { en: 'Precision', zh: '精確率' } }, { id: 'r', label: { en: 'Recall', zh: '召回率' } }, { id: 'a', label: { en: 'AP at this IoU', zh: '此 IoU 下的 AP' } }, { id: 'c', label: { en: 'AP averaged over IoU .50:.05:.95', zh: 'IoU .50:.05:.95 的平均 AP' } }],
    draw: function (d) {
      var c = d.colors, v = d.v, M = match(v.t), C = curve(M), p = d.panels.im, k = p.w / 200, tp = 0, fp = 0;
      frame(p, c); GT.forEach(function (g) { fill(p.ctx, g, k, c.ink3, .3); });
      DET.forEach(function (e, i) { if (e[0] < v.s) return; var ok = M[i] >= 0; ok ? tp++ : fp++; stroke(p.ctx, e[1], k, ok ? c.c3 : c.c2, 2.5, !ok); });
      DET.forEach(function (e, i) { if (e[0] < v.s) return; D.text(p.ctx, e[0].toFixed(2).slice(1), e[1][0] * k + 3, Math.max(12, e[1][1] * k - 3), { size: 12, bold: true, color: M[i] >= 0 ? c.c3 : c.c2, halo: c.panel }); });
      p = d.panels.pr; var xs = [], ys = [], i; for (i = 0; i <= 400; i++) { xs.push(i / 400); ys.push(pinterp(C, i / 400)); }
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1], ylim: [0, 1.05], yticks: [0, .25, .5, .75, 1], xlabel: { en: 'recall', zh: '召回率' }, ylabel: { en: 'precision', zh: '精確率' }, legend: false, series: [{ type: 'area', x: xs, y: ys, color: c.c1 }, { type: 'line', x: xs, y: ys, color: c.c1, width: 3 }, { type: 'line', x: C.map(function (q) { return q.r; }), y: C.map(function (q) { return q.p; }), color: c.ink2, width: 1.2 }] });
      if (v.k !== 'all') { var n = v.k === '11' ? 10 : 100; for (i = 0; i <= n; i++) D.dot(p.ctx, pl.X(i / n), pl.Y(pinterp(C, i / n)), n > 10 ? 1.6 : 3.5, c.c5, false); }
      if (tp + fp) D.dot(p.ctx, pl.X(tp / GT.length), pl.Y(tp / (tp + fp)), 6, c.c2, c.paper);
      var s = 0; for (i = 0; i < 10; i++) s += ap(curve(match(.5 + .05 * i)), '101');
      d.out('n', tp + ' / ' + fp + ' / ' + (GT.length - tp)); d.out('p', tp + fp ? CV.fix(tp / (tp + fp), 3) : { en: 'not defined', zh: '無定義' }); d.out('r', CV.fix(tp / GT.length, 3)); d.out('a', CV.fix(ap(C, v.k), 3)); d.out('c', CV.fix(s / 10, 3));
    }
  });

  /* ───────────────────────────── 3. sliding window over a pyramid ───────────────────────────── */
  var IW = 220, IH = 140, OBJ = [[8, 10, 16, 16], [36, 14, 23, 23], [72, 10, 34, 34], [10, 60, 50, 50], [74, 58, 70, 70], [150, 20, 60, 20]];
  var OB = OBJ.map(function (o) { return [o[0], o[1], o[0] + o[2], o[1] + o[3]]; });
  function face(u, v) { return Math.hypot(u - .3, v - .35) < .12 || Math.hypot(u - .7, v - .35) < .12 || (Math.abs(v - .74) < .08 && Math.abs(u - .5) < .28) ? 40 : 215; }
  function faces() { return CV.blur(CV.test.addNoise(CV.img(IW, IH, function (x, y) { for (var i = 0; i < OBJ.length; i++) { var o = OBJ[i], u = (x + .5 - o[0]) / o[2], v = (y + .5 - o[1]) / o[3]; if (u > 0 && u < 1 && v > 0 && v < 1) return face(u, v); } return 95 + 30 * CV.fbm(x / 9, y / 9, 7, 3); }), 6, 4), .6); }
  function level(im, f) {   // one pyramid level, reused when only the stride changes
    return once('level ' + f, function () { return CV.resize(CV.blur(im, .9 * f), Math.round(im.w / f), Math.round(im.h / f)); });
  }
  function scan(im, step, stride) {     // correlate a 16 x 16 template with every window of every level
    var T = [], n = 16, i, j, m = 0, s = 0; for (j = 0; j < n; j++) for (i = 0; i < n; i++) { var a = 0; for (var q = 0; q < 16; q++) a += face((i + (q % 4 + .5) / 4) / n, (j + ((q >> 2) + .5) / 4) / n) / 16; T.push(a); m += a / 256; }
    T = CV.blur({ w: n, h: n, d: Float32Array.from(T) }, 1).d; m = T.reduce(function (a, b) { return a + b; }, 0) / 256; T = T.map(function (a) { return a - m; }); T.forEach(function (a) { s += a * a; });   // a little blur tolerates small misalignments
    var out = [], count = 0, best = OBJ.map(function () { return 0; }), f = 1, levels = 0;
    while (Math.min(im.w, im.h) / f >= n) {
      var L = level(im, f), w = L.w, h = L.h, G = L.d; levels++;
      for (var y = 0; y + n <= h; y += stride) for (var x = 0; x + n <= w; x += stride) {
        count++; var sum = 0, sq = 0, xc = 0, t = 0; for (j = 0; j < n; j++) { var g = (y + j) * w + x; for (i = 0; i < n; i++, t++) { var z = G[g + i]; sum += z; sq += z * z; xc += z * T[t]; } }
        var sd = sq - sum * sum / 256, r = sd > 1e-6 ? xc / Math.sqrt(sd * s) : 0, b = [x * f, y * f, (x + n) * f, (y + n) * f];
        if (r > .6) out.push({ s: r, b: b });
        for (i = 0; i < OB.length; i++) { var ov = iou(b, OB[i]); if (ov > best[i]) best[i] = ov; }
      }
      f *= step;
    }
    out.sort(function (a, b) { return b.s - a.s; }); return { hits: out, count: count, best: best, levels: levels };
  }
  function greedy(list, t) { var keep = []; list.forEach(function (e) { if (keep.every(function (q) { return iou(q.b, e.b) <= t; })) keep.push(e); }); return keep; }
  reg('det-window', {
    title: { en: 'Scan one window over an image pyramid', zh: '以單一視窗掃描影像金字塔' },
    try: { en: 'Raise the scale step from 1.2 to 2. Reset, then raise the stride from 2 to 8. Compare the number of windows each time.', zh: '把尺度倍率從 1.2 提高到 2。重設後，再把步距從 2 提高到 8。每次都比較視窗總數。' },
    observe: { en: 'A dense scan finds the five square faces but needs over ten thousand windows for this tiny picture. A coarser scan is cheaper but misses faces, and at a stride of 8 it finds none. The stretched face is never found: no square window overlaps it by 0.5, however fine the sampling.', zh: '密集掃描能找到五張正方形的臉，但這麼小的影像就需要一萬多個視窗。較粗的掃描較省，卻會漏掉臉，步距為 8 時一張也找不到。被拉長的臉永遠找不到：不論取樣多密，都沒有任何正方形視窗與它的重疊達到 0.5。' },
    panels: [
      { id: 'im', span: 7, ratio: IH / IW, label: { en: 'Picture with detections', zh: '影像與偵測結果' }, caption: { en: 'Yellow: windows above the threshold, after removing overlaps.', zh: '黃色：高於閾值的視窗，已去除重疊者。' } },
      { id: 'b', span: 5, ratio: .9, label: { en: 'Best overlap offered by any window, per object', zh: '每個物件在所有視窗中的最佳重疊' }, caption: { en: 'Best IoU that any scanned window reaches, for each object from small to large, then the stretched one.', zh: '各物件在所有掃描視窗中的最佳 IoU，由小到大排列，最後是被拉長的臉。' } }
    ],
    controls: [
      { id: 'f', type: 'range', label: { en: 'Scale step between levels', zh: '金字塔層間倍率' }, min: 1.2, max: 2, step: .1, value: 1.2, unit: '×' },
      { id: 's', type: 'range', label: { en: 'Stride', zh: '步距' }, min: 1, max: 8, step: 1, value: 2, unit: ' px' },
      { id: 't', type: 'range', label: { en: 'Score threshold (correlation)', zh: '分數閾值（相關係數）' }, min: .6, max: .95, step: .05, value: .75 }
    ],
    readouts: [{ id: 'l', label: { en: 'Pyramid levels', zh: '金字塔層數' } }, { id: 'n', label: { en: 'Windows classified', zh: '分類的視窗數' } }, { id: 'k', label: { en: 'Objects found (IoU ≥ 0.5)', zh: '找到的物件（IoU ≥ 0.5）' } }, { id: 'x', label: { en: 'False positives', zh: '偽陽性' } }],
    draw: function (d) {
      var im = once('faces', faces), v = d.v, c = d.colors, R = d.memo('R', [v.f, v.s], function () { return scan(im, v.f, v.s); });
      var K = greedy(R.hits.filter(function (e) { return e.s >= v.t; }), .3), p = d.panels.im, k = p.w / IW, found = {}, fp = 0; D.image(p.ctx, im, 0, 0, p.w, p.h);
      K.forEach(function (e) { D.rect(p.ctx, e.b[0] * k, e.b[1] * k, (e.b[2] - e.b[0]) * k, (e.b[3] - e.b[1]) * k, MARK, 2.5); var hit = -1; OB.forEach(function (o, i) { if (iou(e.b, o) >= .5) hit = i; }); if (hit >= 0 && !found[hit]) found[hit] = 1; else fp++; });
      p = d.panels.b; var lab = ['16', '23', '34', '50', '70', '60×20'];
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, 5.6], ylim: [0, 1], xticks: [0, 1, 2, 3, 4, 5], xfmt: function (i) { return lab[i]; }, xlabel: { en: 'object size (px)', zh: '物件大小（像素）' }, ylabel: { en: 'best IoU', zh: '最佳 IoU' }, series: [{ type: 'bar', y: R.best, width: .6, colors: R.best.map(function (b) { return b >= .5 ? c.c1 : c.c2; }) }, { type: 'hline', y: .5, color: c.ink2, dash: true }] });
      d.out('l', String(R.levels)); d.out('n', String(R.count)); d.out('k', Object.keys(found).length + ' / 6'); d.out('x', String(fp));
    }
  });

  /* ───────────────────────────── 4. non-maximum suppression ───────────────────────────── */
  var NG = [[30, 30, 92, 100], [58, 26, 122, 98], [150, 50, 186, 96]];
  var ND = [[.95, [32, 32, 94, 102]], [.90, [60, 25, 124, 97]], [.86, [26, 27, 88, 97]], [.80, [152, 52, 188, 98]], [.74, [66, 30, 126, 102]], [.66, [36, 38, 98, 106]], [.58, [146, 44, 180, 92]], [.47, [54, 20, 114, 92]], [.35, [156, 58, 194, 102]]];
  function suppress(kind, t, sig, steps) {
    var pool = ND.map(function (e, i) { return { i: i, s: e[0], b: e[1] }; }), keep = [], n = 0;
    while (pool.length && n < steps) {
      pool.sort(function (a, b) { return b.s - a.s; }); var m = pool.shift(); keep.push(m); n++;
      pool = pool.filter(function (e) { var o = iou(m.b, e.b); if (kind === 'greedy') return o <= t; e.s *= kind === 'linear' ? (o > t ? 1 - o : 1) : Math.exp(-o * o / sig); return e.s > .001; });
    }
    return { keep: keep, pool: pool };
  }
  reg('det-nms', {
    title: { en: 'Remove duplicates without removing objects', zh: '去除重複，但不刪掉物件' },
    try: { en: 'Set the number of picks to 1, 2, 3 and so on to follow the algorithm. Then try IoU limits of 0.2 and 0.8. Go back to 0.2 and switch to Soft-NMS, linear.', zh: '把挑選次數依序設為 1、2、3……，逐步觀察演算法。接著嘗試 IoU 上限 0.2 與 0.8。最後調回 0.2，改用線性 Soft-NMS。' },
    observe: { en: 'With a limit of 0.5 one box per object remains. At 0.2 the second of the two overlapping objects disappears, because its own best box counts as a duplicate. At 0.8 duplicates survive. Soft suppression at a low limit keeps the second object with a reduced score.', zh: '上限為 0.5 時，每個物件各保留一個方框。上限為 0.2 時，兩個重疊物件中的第二個會消失，因為它自己的最佳方框也被當成重複。上限為 0.8 時，重複的方框會留下。在低上限下改用軟性抑制，第二個物件會以較低的分數保留下來。' },
    panels: [
      { id: 'a', span: 6, ratio: .62, label: { en: 'All detections', zh: '所有偵測結果' }, caption: { en: 'Before: nine detections of three objects (grey).', zh: '之前：三個物件（灰色）共有九個偵測結果。' } },
      { id: 'b', span: 6, ratio: .62, label: { en: 'Detections after suppression', zh: '抑制後的偵測結果' }, caption: { en: 'After. Green: picked. Blue, dashed: still waiting. Orange: a second box on an object.', zh: '之後。綠色：已挑選。藍色虛線：尚待處理。橘色：同一物件的第二個方框。' } }
    ],
    controls: [
      { id: 'm', type: 'select', label: { en: 'Method', zh: '方法' }, value: 'greedy', options: [{ value: 'greedy', label: { en: 'Greedy NMS', zh: '貪婪 NMS' } }, { value: 'linear', label: { en: 'Soft-NMS, linear', zh: 'Soft-NMS，線性' } }, { value: 'gauss', label: { en: 'Soft-NMS, Gaussian (σ = 0.5)', zh: 'Soft-NMS，高斯（σ = 0.5）' } }] },
      { id: 't', type: 'range', label: { en: 'IoU limit (not used by Gaussian)', zh: 'IoU 上限（高斯版本不使用）' }, min: .1, max: .9, step: .05, value: .5 },
      { id: 'n', type: 'range', label: { en: 'Number of picks', zh: '挑選次數' }, min: 0, max: 9, step: 1, value: 9 },
      { id: 'c', type: 'range', label: { en: 'Final score threshold', zh: '最終分數閾值' }, min: 0, max: .9, step: .05, value: .3 }
    ],
    readouts: [{ id: 'k', label: { en: 'Boxes kept', zh: '保留的方框' } }, { id: 'o', label: { en: 'Objects covered', zh: '涵蓋的物件' } }, { id: 'x', label: { en: 'Duplicates kept', zh: '保留的重複方框' } }, { id: 'i', label: { en: 'IoU of the two overlapping objects', zh: '兩個重疊物件的 IoU' } }],
    draw: function (d) {
      var c = d.colors, v = d.v, R = suppress(v.m, v.t, .5, v.n), p = d.panels.a, k = p.w / 210, seen = {}, dup = 0, n = 0;
      var tag = function (p, e, col) { D.text(p.ctx, CV.fix(e.s, 2), e.b[2] * k - 2, e.b[3] * k - 4, { size: 12, bold: true, align: 'right', color: col, halo: c.panel }); };
      frame(p, c); NG.forEach(function (g) { fill(p.ctx, g, k, c.ink3, .28); }); ND.forEach(function (e) { stroke(p.ctx, e[1], k, c.c1, 2); }); ND.forEach(function (e, i) { if (i < 4) tag(p, { s: e[0], b: e[1] }, c.c1); });
      p = d.panels.b; frame(p, c); NG.forEach(function (g) { fill(p.ctx, g, k, c.ink3, .28); }); R.pool.forEach(function (e) { stroke(p.ctx, e.b, k, c.c1, 1.5, true); });
      var K = R.keep.filter(function (e) { return e.s >= v.c; }).map(function (e) { var b = 0, m = 0; NG.forEach(function (g, i) { var o = iou(g, e.b); if (o > m) { m = o; b = i; } }); var again = !!seen[b]; seen[b] = 1; n++; if (again) dup++; return { s: e.s, b: e.b, again: again }; });
      K.slice().reverse().forEach(function (e) { stroke(p.ctx, e.b, k, e.again ? c.c2 : c.c3, 2.5); }); K.forEach(function (e) { tag(p, e, e.again ? c.c2 : c.c3); });
      d.out('k', String(n)); d.out('o', Object.keys(seen).length + ' / 3'); d.out('x', String(dup)); d.out('i', CV.fix(iou(NG[0], NG[1]), 2));
    }
  });

  /* ───────────────────────────── 5. box encoding and decoding ───────────────────────────── */
  function sig(t) { return 1 / (1 + Math.exp(-t)); }
  reg('det-encode', {
    title: { en: 'Four numbers that move a box', zh: '移動方框的四個數字' },
    try: { en: 'Drag the target on the left and read the four values. Then change the size of the whole scene. On the right, push tx to 3 under both rules.', zh: '拖曳左圖的目標方框並讀取四個數值。接著改變整個場景的大小。在右圖中，分別以兩種規則把 tx 推到 3。' },
    observe: { en: 'Scaling the scene leaves the four targets unchanged, which is why they are divided by the size of the reference box. Under the R-CNN rule the centre can go anywhere. Under the YOLOv2 rule it can never leave its own cell.', zh: '縮放場景時，四個目標值保持不變，這就是要除以參考方框大小的原因。採用 R-CNN 規則時，中心可以跑到任何位置；採用 YOLOv2 規則時，中心永遠無法離開自己的網格單元。' },
    panels: [
      { id: 'e', span: 6, ratio: .8, label: { en: 'Encoding: reference box and target box', zh: '編碼：參考方框與目標方框' }, caption: { en: 'Encode. Blue, dashed: reference box (proposal or anchor). Green: target.', zh: '編碼。藍色虛線：參考方框（候選區域或錨框）。綠色：目標。' } },
      { id: 'd', span: 6, ratio: .8, label: { en: 'Decoding: predicted box from the sliders', zh: '解碼：由滑桿數值得到的預測方框' }, caption: { en: 'Decode. Shaded: the cell. Blue, dashed: prior. Orange: decoded box.', zh: '解碼。著色：網格單元。藍色虛線：先驗框。橘色：解碼後的方框。' } }
    ],
    points: [
      { id: 'a0', panel: 'e', x: .2, y: .3, color: 'c1', label: { en: 'Reference, first corner', zh: '參考方框的第一個角' } }, { id: 'a1', panel: 'e', x: .6, y: .7, color: 'c1', label: { en: 'Reference, second corner', zh: '參考方框的第二個角' } },
      { id: 'b0', panel: 'e', x: .28, y: .16, color: 'c3', label: { en: 'Target, first corner', zh: '目標的第一個角' } }, { id: 'b1', panel: 'e', x: .88, y: .66, color: 'c3', label: { en: 'Target, second corner', zh: '目標的第二個角' } }
    ],
    controls: [
      { id: 'z', type: 'range', label: { en: 'Scene size', zh: '場景大小' }, min: 100, max: 800, step: 50, value: 400, unit: ' px' },
      { id: 'rule', type: 'select', label: { en: 'Decoding rule', zh: '解碼規則' }, value: 'rcnn', options: [{ value: 'rcnn', label: { en: 'R-CNN, Faster R-CNN, SSD', zh: 'R-CNN、Faster R-CNN、SSD' } }, { value: 'v2', label: { en: 'YOLOv2 and v3', zh: 'YOLOv2 與 v3' } }] },
      { id: 'x', type: 'range', label: 'tx', min: -4, max: 4, step: .1, value: .4 }, { id: 'y', type: 'range', label: 'ty', min: -4, max: 4, step: .1, value: -.2 },
      { id: 'w', type: 'range', label: 'tw', min: -1.5, max: 1.5, step: .1, value: .3 }, { id: 'h', type: 'range', label: 'th', min: -1.5, max: 1.5, step: .1, value: 0 }
    ],
    readouts: [{ id: 'tx', label: { en: 'Target tx', zh: '目標 tx' } }, { id: 'ty', label: { en: 'Target ty', zh: '目標 ty' } }, { id: 'tw', label: { en: 'Target tw', zh: '目標 tw' } }, { id: 'th', label: { en: 'Target th', zh: '目標 th' } }, { id: 'px', label: { en: 'Target centre minus reference centre', zh: '目標中心減參考中心' } }, { id: 'c', label: { en: 'Decoded centre lies in its cell', zh: '解碼中心位於單元內' } }],
    draw: function (d) {
      var c = d.colors, v = d.v, p = d.panels.e, W = v.z, H = .8 * v.z, k = p.w / W, a = fromCorners(d.pts.a0, d.pts.a1, W, H), b = fromCorners(d.pts.b0, d.pts.b1, W, H);
      frame(p, c); stroke(p.ctx, a, k, c.c1, 2.5, true); stroke(p.ctx, b, k, c.c3, 3);
      var ax = (a[0] + a[2]) / 2, ay = (a[1] + a[3]) / 2, bx = (b[0] + b[2]) / 2, by = (b[1] + b[3]) / 2, aw = a[2] - a[0], ah = a[3] - a[1], bw = b[2] - b[0], bh = b[3] - b[1], ok = aw > 1 && ah > 1 && bw > 1 && bh > 1, no = { en: 'box too thin', zh: '方框太窄' };
      D.arrow(p.ctx, ax * k, ay * k, bx * k, by * k, c.c2, 2); D.text(p.ctx, { en: 'width ' + v.z + ' px', zh: '寬 ' + v.z + ' 像素' }, 8, p.h - 8, { size: 12, color: c.ink2 });
      d.out('tx', ok ? CV.fix((bx - ax) / aw, 3) : no); d.out('ty', ok ? CV.fix((by - ay) / ah, 3) : no); d.out('tw', ok ? CV.fix(Math.log(bw / aw), 3) : no); d.out('th', ok ? CV.fix(Math.log(bh / ah), 3) : no); d.out('px', '(' + CV.fix(bx - ax, 0) + ', ' + CV.fix(by - ay, 0) + ') px');
      p = d.panels.d; k = p.w / 5; frame(p, c); fill(p.ctx, [2, 1, 3, 2], k, c.c5, .3); gridLines(p, 5, 4, c.rule);
      var pw = 1.6, ph = 1.3, X, Y; if (v.rule === 'rcnn') { X = 2.5 + v.x * pw; Y = 1.5 + v.y * ph; } else { X = 2 + sig(v.x); Y = 1 + sig(v.y); }
      stroke(p.ctx, boxAt(2.5, 1.5, pw, ph), k, c.c1, 2, true); stroke(p.ctx, boxAt(X, Y, pw * Math.exp(v.w), ph * Math.exp(v.h)), k, c.c2, 3); D.dot(p.ctx, X * k, Y * k, 5, c.c2, c.paper);
      d.out('c', X >= 2 && X <= 3 && Y >= 1 && Y <= 2 ? { en: 'yes', zh: '是' } : { en: 'no', zh: '否' });
    }
  });

  /* ───────────────────────────── 6. RoI pooling and RoIAlign ───────────────────────────── */
  var ST = 32, FN = 8;
  function roi(F, b) {
    var x0 = Math.min(FN - 1, Math.round(b[0])), y0 = Math.min(FN - 1, Math.round(b[1])), x1 = Math.max(x0 + 1, Math.round(b[2])), y1 = Math.max(y0 + 1, Math.round(b[3])), P = [[0, 0], [0, 0]], A = [[0, 0], [0, 0]], w = x1 - x0, h = y1 - y0, i, j, x, y;
    for (j = 0; j < 2; j++) for (i = 0; i < 2; i++) {
      var m = -Infinity; for (y = y0 + Math.floor(j * h / 2); y < y0 + Math.ceil((j + 1) * h / 2); y++) for (x = x0 + Math.floor(i * w / 2); x < x0 + Math.ceil((i + 1) * w / 2); x++) m = Math.max(m, CV.at(F, x, y)); P[j][i] = m;
      var bw = (b[2] - b[0]) / 2, bh = (b[3] - b[1]) / 2, s = 0; for (y = 0; y < 2; y++) for (x = 0; x < 2; x++) s += CV.sample(F, b[0] + (i + .25 + .5 * x) * bw - .5, b[1] + (j + .25 + .5 * y) * bh - .5); A[j][i] = s / 4;
    }
    return { q: [x0, y0, x1, y1], P: P, A: A };
  }
  reg('det-roi', {
    title: { en: 'Crop from a feature map', zh: '從特徵圖裁切' },
    try: { en: 'Move one corner of the region slowly by a few pixels. Watch the snapped region in the middle and the two outputs.', zh: '慢慢把區域的一個角移動幾個像素，觀察中間對齊後的區域與兩種輸出。' },
    observe: { en: 'The snapped region jumps by whole cells of 32 px, so RoI pooling gives the same output for different boxes and then changes suddenly. Rounding moves each edge by up to 16 px. RoIAlign follows the box smoothly.', zh: '對齊後的區域每次跳動一整格，也就是 32 像素，因此 RoI pooling 對不同的方框給出相同輸出，然後突然改變。四捨五入最多會讓每條邊偏移 16 像素。RoIAlign 則會隨方框平滑變化。' },
    panels: [
      { id: 'im', span: 4, ratio: 1, label: { en: 'Image with the region', zh: '影像與區域' }, caption: { en: 'Image, 256 × 256. Blue: the region. Orange: the region RoI pooling really uses.', zh: '影像，256 × 256。藍色：給定的區域。橘色：RoI pooling 實際使用的區域。' } },
      { id: 'f', span: 4, ratio: 1, label: { en: 'Feature map, 8 by 8, stride 32', zh: '8 × 8 特徵圖，步距 32' }, caption: { en: 'Feature map, stride 32. Here each cell is the mean brightness of its block, standing in for one channel of a network.', zh: '特徵圖，步距 32。此處每格是對應區塊的平均亮度，代替網路的一個通道。' } },
      { id: 'o', span: 4, ratio: 1, label: { en: 'Outputs of both methods, 2 by 2', zh: '兩種方法的 2 × 2 輸出' }, caption: { en: 'Fixed 2 × 2 output. Top: RoI pooling (maximum). Bottom: RoIAlign (mean of samples).', zh: '固定的 2 × 2 輸出。上：RoI pooling（取最大值）。下：RoIAlign（取樣平均）。' } }
    ],
    points: [{ id: 'p', panel: 'im', x: .17, y: .2, step: 1 / 256, color: 'c1', label: { en: 'Region, first corner', zh: '區域的第一個角' } }, { id: 'q', panel: 'im', x: .67, y: .8, step: 1 / 256, color: 'c1', label: { en: 'Region, second corner', zh: '區域的第二個角' } }],
    readouts: [{ id: 'a', label: { en: 'Region on the map (cells)', zh: '特徵圖上的區域（格）' } }, { id: 's', label: { en: 'After snapping (cells)', zh: '對齊後（格）' } }, { id: 'e', label: { en: 'Largest edge error', zh: '最大的邊界誤差' } }],
    draw: function (d) {
      var c = d.colors, im = once('shapes', function () { return CV.test.shapes(256, 256); }), F = d.memo('F', [im], function () { return CV.img(FN, FN, function (x, y) { var s = 0; for (var j = 0; j < ST; j++) for (var i = 0; i < ST; i++) s += im.d[(y * ST + j) * 256 + x * ST + i]; return s / ST / ST; }); });
      var b = fromCorners(d.pts.p, d.pts.q, FN, FN), R = roi(F, b), p = d.panels.im, k = p.w / FN; D.image(p.ctx, im, 0, 0, p.w, p.h);
      D.rect(p.ctx, R.q[0] * k, R.q[1] * k, (R.q[2] - R.q[0]) * k, (R.q[3] - R.q[1]) * k, MARK3, 2.5, true); D.rect(p.ctx, b[0] * k, b[1] * k, (b[2] - b[0]) * k, (b[3] - b[1]) * k, MARK2, 2.5);
      p = d.panels.f; k = p.w / FN; D.image(p.ctx, F, 0, 0, p.w, p.h); D.numbers(p.ctx, F, 0, 0, k, k); D.rect(p.ctx, R.q[0] * k, R.q[1] * k, (R.q[2] - R.q[0]) * k, (R.q[3] - R.q[1]) * k, MARK3, 3, true); D.rect(p.ctx, b[0] * k, b[1] * k, (b[2] - b[0]) * k, (b[3] - b[1]) * k, MARK2, 2.5);
      p = d.panels.o; var cw = p.w * .28, ch = p.h * .2; [R.P, R.A].forEach(function (Q, n) { var I = CV.from(Q), y = n ? p.h * .55 : p.h * .05; D.image(p.ctx, I, p.w * .4, y, 2 * cw, 2 * ch); D.numbers(p.ctx, I, p.w * .4, y, cw, ch); p.ctx.strokeStyle = c.ink3; p.ctx.strokeRect(p.w * .4, y, 2 * cw, 2 * ch); D.text(p.ctx, n ? 'RoIAlign' : 'RoI pooling', 2, y + ch + 4, { size: 13, bold: true, color: n ? c.c1 : c.c2 }); });
      var f = function (q, n) { return '[' + q.map(function (z) { return CV.fix(z, n); }).join(', ') + ']'; }, e = 0; b.forEach(function (z, i) { e = Math.max(e, Math.abs(z - R.q[i])); }); d.out('a', f(b, 2)); d.out('s', f(R.q, 0)); d.out('e', CV.fix(e * ST, 0) + ' px');
    }
  });

  /* ───────────────────────────── 7. the YOLO grid ───────────────────────────── */
  var YO = [{ id: 'a', w: .4, h: .34, col: 'c1', n: { en: 'car', zh: '汽車' } }, { id: 'b', w: .16, h: .42, col: 'c3', n: { en: 'person', zh: '人' } }, { id: 'c', w: .2, h: .16, col: 'c4', n: { en: 'dog', zh: '狗' } }];
  reg('det-yolo-grid', {
    title: { en: 'Which cell is responsible?', zh: '由哪個單元負責？' },
    try: { en: 'Drag the centre of the dog into the cell that holds the centre of the person. Then change the version.', zh: '把狗的中心拖到人的中心所在的單元。接著切換版本。' },
    observe: { en: 'Only the cell that contains the centre counts, however many cells the object covers. When two centres share a cell in version 1, one object is lost, because the cell has a single set of class scores. A finer grid makes such a collision less likely.', zh: '不論物件覆蓋多少單元，只看中心落在哪一個單元。在第 1 版中，若兩個中心落在同一單元，就會失去其中一個物件，因為每個單元只有一組類別分數。網格越細，這種衝突越不容易發生。' },
    panels: [
      { id: 'im', span: 7, ratio: 1, maxH: 460, label: { en: 'Picture with grid, objects and responsible cells', zh: '影像、網格、物件與負責的單元' }, caption: { en: 'Shaded: the cell responsible for each object.', zh: '著色：負責各物件的單元。' } },
      { id: 't', span: 5, ratio: 1.1, maxH: 460, label: { en: 'Output numbers of one cell', zh: '單一單元的輸出數值' }, caption: function (d) { return d.v.ver === 1 ? { en: 'Output of one cell: B boxes with 5 numbers each, and one shared set of class scores.', zh: '單一單元的輸出：B 個方框各 5 個數值，加上一組共用的類別分數。' } : { en: 'Output of one cell: every box has 5 numbers and its own class scores.', zh: '單一單元的輸出：每個方框有 5 個數值與自己的類別分數。' }; } }
    ],
    points: [{ id: 'a', panel: 'im', x: .4, y: .62, bounds: [0, 0, .999, .999], color: 'c1', label: { en: 'Centre of the car', zh: '汽車的中心' } }, { id: 'b', panel: 'im', x: .76, y: .5, bounds: [0, 0, .999, .999], color: 'c3', label: { en: 'Centre of the person', zh: '人的中心' } }, { id: 'c', panel: 'im', x: .66, y: .84, bounds: [0, 0, .999, .999], color: 'c4', label: { en: 'Centre of the dog', zh: '狗的中心' } }],
    controls: [
      { id: 'ver', type: 'select', label: { en: 'Version', zh: '版本' }, value: 1, options: [{ value: 1, label: { en: 'YOLOv1: 7 × 7, 2 boxes', zh: 'YOLOv1：7 × 7，2 個方框' } }, { value: 2, label: { en: 'YOLOv2: 13 × 13, 5 anchors', zh: 'YOLOv2：13 × 13，5 個錨框' } }, { value: 3, label: { en: 'YOLOv3: finest map, 52 × 52, 3 anchors', zh: 'YOLOv3：最細的 52 × 52，3 個錨框' } }] },
      { id: 'C', type: 'range', label: { en: 'Number of classes C', zh: '類別數 C' }, min: 1, max: 80, step: 1, value: 20 }
    ],
    readouts: [{ id: 'g', label: { en: 'Cell of the dog (column, row)', zh: '狗所在的單元（行 column，列 row）' } }, { id: 'o', label: { en: 'Offset inside the cell', zh: '單元內的偏移' } }, { id: 'k', label: { en: 'Objects sharing a cell', zh: '共用單元的物件數' } }, { id: 'T', label: { en: 'Output tensor', zh: '輸出張量' } }, { id: 'N', label: { en: 'Boxes predicted', zh: '預測的方框數' } }],
    draw: function (d) {
      var c = d.colors, v = d.v, S = { 1: 7, 2: 13, 3: 52 }[v.ver], B = { 1: 2, 2: 5, 3: 3 }[v.ver], p = d.panels.im, W = p.w, H = p.h, cells = {}, share = 0;
      frame(p, c); YO.forEach(function (o) { var q = d.pts[o.id], i = Math.floor(q.x * S), j = Math.floor(q.y * S), key = i + ',' + j; cells[key] = (cells[key] || 0) + 1; p.ctx.save(); p.ctx.globalAlpha = .55; p.ctx.fillStyle = c[o.col]; p.ctx.fillRect(i * W / S, j * H / S, W / S, H / S); p.ctx.restore(); });
      gridLines(p, S, S, S > 20 ? c.rule : c.ruleStrong); Object.keys(cells).forEach(function (q) { if (cells[q] > 1) share += cells[q]; });
      YO.forEach(function (o) { var q = d.pts[o.id], x = (q.x - o.w / 2) * W, y = (q.y - o.h / 2) * H; p.ctx.save(); p.ctx.strokeStyle = c[o.col]; p.ctx.lineWidth = 3; p.ctx.strokeRect(x, y, o.w * W, o.h * H); p.ctx.restore(); D.text(p.ctx, o.n, CV.clamp(x + 5, 4, W - 50), CV.clamp(y + 16, 14, H - 6), { bold: true, color: c[o.col], halo: c.panel }); });
      p = d.panels.t; var x0 = 6, bw = (p.w - 12), rows = v.ver === 1 ? [[5, 'b'], [5, 'b'], [v.C, 'c']] : Array.from({ length: B }, function () { return [5 + v.C, 'm']; }), rh = Math.min(46, (p.h - 30) / rows.length - 22), y = 22;
      var depth = v.ver === 1 ? 5 * B + v.C : B * (5 + v.C), most = v.ver === 1 ? Math.max(5, v.C) : 5 + v.C, u = Math.min(24, bw / most);
      rows.forEach(function (r, n) {
        var lab = r[1] === 'c' ? { en: 'classes (' + v.C + ')', zh: '類別（' + v.C + '）' } : r[1] === 'b' ? { en: 'box ' + (n + 1) + ': x y w h, confidence', zh: '方框 ' + (n + 1) + '：x y w h、信心' } : { en: 'box ' + (n + 1) + ': 4 + 1 + ' + v.C, zh: '方框 ' + (n + 1) + '：4 + 1 + ' + v.C };
        D.text(p.ctx, lab, x0, y - 5, { size: 12, color: c.ink2 });
        for (var i = 0; i < r[0]; i++) { p.ctx.fillStyle = r[1] === 'c' || i > 4 ? c.c3 : i === 4 ? c.c2 : c.c1; p.ctx.fillRect(x0 + i * u, y, Math.max(1, u - (u > 6 ? 2 : .6)), rh); }
        y += rh + 22;
      });
      var q = d.pts.c; d.out('g', '(' + Math.floor(q.x * S) + ', ' + Math.floor(q.y * S) + ')'); d.out('o', '(' + CV.fix(q.x * S % 1, 2) + ', ' + CV.fix(q.y * S % 1, 2) + ')'); d.out('k', share ? String(share) : { en: 'none', zh: '無' }); d.out('T', S + ' × ' + S + ' × ' + depth); d.out('N', String(S * S * B));
    }
  });

  /* ───────────────────────────── 8. anchors by k-means ───────────────────────────── */
  function sizes() { var r = CV.rng(12), out = [], M = [[.04, .1, .3, 130], [.12, .05, .3, 90], [.13, .3, .3, 90], [.45, .35, .35, 80], [.65, .75, .22, 60]]; M.forEach(function (m) { for (var i = 0; i < m[3]; i++) out.push([CV.clamp(m[0] * Math.exp(r.normal(0, m[2])), .015, 1), CV.clamp(m[1] * Math.exp(r.normal(0, m[2])), .015, 1)]); }); return out; }
  function siou(a, b) { var i = Math.min(a[0], b[0]) * Math.min(a[1], b[1]); return i / (a[0] * a[1] + b[0] * b[1] - i); }
  function assign(P, C, kind) { return P.map(function (p) { var b = 0, m = Infinity; C.forEach(function (c, i) { var q = kind === 'iou' ? 1 - siou(p, c) : (p[0] - c[0]) * (p[0] - c[0]) + (p[1] - c[1]) * (p[1] - c[1]); if (q < m) { m = q; b = i; } }); return b; }); }
  function meanIou(P, C) { return P.reduce(function (s, p) { return s + Math.max.apply(null, C.map(function (c) { return siou(p, c); })); }, 0) / P.length; }
  function kmeans(P, k, kind) {
    var best = null, cost = Infinity;
    for (var run = 0; run < 6; run++) {
      var r = CV.rng(100 * k + run), C = []; while (C.length < k) C.push(P[r.int(0, P.length - 1)].slice()); var A = null;
      for (var it = 0; it < 25; it++) { var B = assign(P, C, kind); if (A && B.every(function (b, j) { return b === A[j]; })) break; A = B; C = C.map(function (c, i) { var s = [0, 0], n = 0; P.forEach(function (p, j) { if (A[j] === i) { s[0] += p[0]; s[1] += p[1]; n++; } }); return n ? [s[0] / n, s[1] / n] : c; }); }
      var e = P.reduce(function (s, p) { return s + Math.min.apply(null, C.map(function (c) { return kind === 'iou' ? 1 - siou(p, c) : (p[0] - c[0]) * (p[0] - c[0]) + (p[1] - c[1]) * (p[1] - c[1]); })); }, 0);
      if (e < cost) { cost = e; best = C; }
    }
    return best.sort(function (a, b) { return a[0] * a[1] - b[0] * b[1]; });
  }
  reg('det-kmeans', {
    title: { en: 'Let the data choose the anchors', zh: '讓資料決定錨框' },
    try: { en: 'Switch the distance from IoU to Euclidean at k = 5. Then raise k from 2 to 9.', zh: '在 k = 5 時，把距離由 IoU 切換為歐氏距離。接著把 k 從 2 提高到 9。' },
    observe: { en: 'Euclidean distance spends its centres on large boxes, because their errors are large in absolute terms, and lumps the small shapes together. With IoU, tall and wide small boxes get anchors of their own, and the average best IoU is higher. Up to k = 5 every added anchor helps a lot; after that the gain is small.', zh: '歐氏距離把中心多用在大方框上，因為它們的絕對誤差較大，小方框則被歸在一起。改用 IoU 時，瘦高與扁寬的小方框各有自己的錨框，平均最佳 IoU 也較高。在 k = 5 之前，每多一個錨框都有明顯幫助，之後的改善就很小。' },
    panels: [
      { id: 's', span: 4, ratio: 1.05, label: { en: 'Box sizes and cluster centres', zh: '方框大小與群中心' }, caption: { en: 'Each dot is the width and height of one box. Crosses: the anchors.', zh: '每個點是一個方框的寬與高。叉號：錨框。' } },
      { id: 'a', span: 4, ratio: 1.05, label: { en: 'The anchors drawn as boxes', zh: '把錨框畫成方框' }, caption: { en: 'The anchors as boxes in the image.', zh: '在影像中畫出的錨框。' } },
      { id: 'k', span: 4, ratio: 1.05, label: { en: 'Average best IoU against k', zh: '平均最佳 IoU 對 k 的關係' }, caption: { en: 'Average best IoU for every k.', zh: '各個 k 值的平均最佳 IoU。' } }
    ],
    controls: [
      { id: 'm', type: 'select', label: { en: 'Distance', zh: '距離' }, value: 'iou', options: [{ value: 'iou', label: '1 − IoU' }, { value: 'l2', label: { en: 'Euclidean', zh: '歐氏距離' } }] },
      { id: 'k', type: 'range', label: { en: 'Number of anchors k', zh: '錨框數量 k' }, min: 1, max: 9, step: 1, value: 5 }
    ],
    readouts: [{ id: 'i', label: { en: 'Average best IoU, distance 1 − IoU', zh: '平均最佳 IoU，距離 1 − IoU' } }, { id: 'e', label: { en: 'Average best IoU, Euclidean', zh: '平均最佳 IoU，歐氏距離' } }, { id: 'n', label: { en: 'Smallest anchor (w × h, % of image)', zh: '最小的錨框（寬 × 高，占影像 %）' } }],
    draw: function (d) {
      var c = d.colors, P = once('sizes', sizes), v = d.v, all = once('kmeans', function () { var o = { iou: [], l2: [] }; ['iou', 'l2'].forEach(function (m) { for (var k = 1; k <= 9; k++) { var C = kmeans(P, k, m); o[m].push({ C: C, q: meanIou(P, C) }); } }); return o; });
      var C = all[v.m][v.k - 1].C, A = assign(P, C, v.m), cols = ['c1', 'c2', 'c3', 'c4', 'c5'], p = d.panels.s;
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1], ylim: [0, 1], equal: true, xticks: [0, .5, 1], yticks: [0, .5, 1], xlabel: { en: 'width', zh: '寬' }, ylabel: { en: 'height', zh: '高' }, series: [{ type: 'scatter', x: P.map(function (q) { return q[0]; }), y: P.map(function (q) { return q[1]; }), r: 2.2, colors: A.map(function (i) { return c[cols[i % 5]]; }) }] });
      C.forEach(function (q) { var x = pl.X(q[0]), y = pl.Y(q[1]); [[c.paper, 6], [c.ink, 2.5]].forEach(function (s) { D.line(p.ctx, x - 6, y - 6, x + 6, y + 6, s[0], s[1]); D.line(p.ctx, x - 6, y + 6, x + 6, y - 6, s[0], s[1]); }); });
      p = d.panels.a; frame(p, c); var L = Math.min(p.w, p.h) - 12; C.forEach(function (q, i) { stroke(p.ctx, boxAt(p.w / 2, p.h / 2, q[0] * L, q[1] * L), 1, c[cols[i % 5]], 2.5); });
      p = d.panels.k; var ks = [1, 2, 3, 4, 5, 6, 7, 8, 9], g = function (m) { return all[m].map(function (o) { return o.q; }); }; pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [.5, 9.5], ylim: [.2, .8], xticks: [1, 3, 5, 7, 9], xlabel: 'k', ylabel: { en: 'average best IoU', zh: '平均最佳 IoU' }, series: [{ type: 'line', x: ks, y: g('iou'), color: c.c1, label: '1 − IoU' }, { type: 'line', x: ks, y: g('l2'), color: c.c2, dash: true, label: { en: 'Euclidean', zh: '歐氏' } }] });
      D.dot(p.ctx, pl.X(v.k), pl.Y(all[v.m][v.k - 1].q), 6, v.m === 'iou' ? c.c1 : c.c2, c.paper);
      d.out('i', CV.fix(all.iou[v.k - 1].q, 3)); d.out('e', CV.fix(all.l2[v.k - 1].q, 3)); d.out('n', CV.fix(100 * C[0][0], 0) + ' × ' + CV.fix(100 * C[0][1], 0));
    }
  });

  /* ───────────────────────────── 9. IoU losses and what they do to a box ───────────────────────────── */
  function terms(a, b) {   // a prediction, b target
    var i = inter(a, b), u = area(a) + area(b) - i, o = u > 0 ? i / u : 0, cw = Math.max(a[2], b[2]) - Math.min(a[0], b[0]), ch = Math.max(a[3], b[3]) - Math.min(a[1], b[1]);
    var dx = (a[0] + a[2] - b[0] - b[2]) / 2, dy = (a[1] + a[3] - b[1] - b[3]) / 2, v = 4 / Math.PI / Math.PI * Math.pow(Math.atan((b[2] - b[0]) / (b[3] - b[1])) - Math.atan((a[2] - a[0]) / (a[3] - a[1])), 2);
    return { iou: o, giou: o - (cw * ch - u) / (cw * ch), diou: o - (dx * dx + dy * dy) / (cw * cw + ch * ch), v: v };
  }
  function lossOf(kind, q, T, al) { var t = terms(boxAt(q[0], q[1], q[2], q[3]), T); return kind === 'ciou' ? 1 - t.diou + al * t.v : 1 - t[kind]; }
  function descend(kind, q0, T, n) {   // numerical gradient, step proportional to the gradient, image side = 1
    var q = q0.slice(), path = [q.slice()], io = [terms(boxAt(q[0], q[1], q[2], q[3]), T).iou], h = 1e-4, lr0 = .008;
    for (var s = 0; s < n; s++) { var lr = lr0 * .5 * (1 + Math.cos(Math.PI * s / n)), t = terms(boxAt(q[0], q[1], q[2], q[3]), T), al = t.v ? t.v / (1 - t.iou + t.v) : 0, g = q.map(function (_, i) { var a = q.slice(), b = q.slice(); a[i] += h; b[i] -= h; return (lossOf(kind, a, T, al) - lossOf(kind, b, T, al)) / (2 * h); }); q = q.map(function (z, i) { return z - lr * Math.max(-3, Math.min(3, g[i])); }); q[2] = Math.max(.02, q[2]); q[3] = Math.max(.02, q[3]); path.push(q.slice()); io.push(terms(boxAt(q[0], q[1], q[2], q[3]), T).iou); }
    return { path: path, iou: io };
  }
  var LK = ['iou', 'giou', 'diou', 'ciou'], LN = { iou: 'IoU', giou: 'GIoU', diou: 'DIoU', ciou: 'CIoU' }, NS = 200;
  reg('det-iou-loss', {
    title: { en: 'Train one box with four losses', zh: '用四種損失訓練一個方框' },
    try: { en: 'Press Run with each loss. Then drag the start box so that it overlaps the target, and run the IoU loss again.', zh: '分別以每一種損失按下執行。接著拖曳起始方框，讓它與目標重疊，再執行一次 IoU 損失。' },
    observe: { en: 'Without overlap the IoU loss has zero gradient and the box never moves. The other three pull the box in from any distance. Part of that pull is growth: the box is enlarged before it reaches the target and gets its final size only afterwards. Once the boxes overlap, the plain IoU loss works too. Which loss is fastest depends on the start and the step size. The jitter near the target comes from the step size: the gradient of these losses does not fade as the box gets close.', zh: '沒有重疊時，IoU 損失的梯度為零，方框完全不動。另外三種不論距離多遠都能把方框拉過去，其中一部分是靠放大：方框在碰到目標之前就先變大，之後才調整到最終大小。兩個方框一旦重疊，單純的 IoU 損失也能運作。哪一種最快，取決於起點與步長。接近目標時的抖動來自步長：方框靠近目標時，這些損失的梯度並不會變小。' },
    panels: [
      { id: 'b', span: 6, ratio: .85, label: { en: 'Target, start box and current box', zh: '目標、起始方框與目前方框' }, caption: { en: 'Green: target. Grey, dashed: start. Orange: box after the chosen number of steps.', zh: '綠色：目標。灰色虛線：起點。橘色：執行指定步數後的方框。' } },
      { id: 'c', span: 6, ratio: .85, label: { en: 'IoU during the descent for the four losses', zh: '四種損失在下降過程中的 IoU' }, caption: { en: 'IoU with the target during gradient descent, all four losses.', zh: '梯度下降過程中與目標的 IoU，四種損失同時顯示。' } }
    ],
    points: [{ id: 's', panel: 'b', x: .22, y: .26, bounds: [.08, .08, .92, .92], color: 'c2', label: { en: 'Centre of the start box', zh: '起始方框的中心' } }],
    controls: [
      { id: 'l', type: 'select', label: { en: 'Loss', zh: '損失' }, value: 'giou', options: LK.map(function (k) { return { value: k, label: '1 − ' + LN[k] }; }) },
      { id: 'n', type: 'range', label: { en: 'Steps', zh: '步數' }, min: 0, max: NS, step: 5, value: 40 },
      { id: 'run', type: 'button', primary: true, label: { en: 'Run', zh: '執行' }, onClick: function (d) { d.set('n', 0); d.every(40, function () { d.set('n', Math.min(NS, d.v.n + 5)); return d.v.n < NS; }); } },
      { id: 'stop', type: 'button', label: { en: 'Stop', zh: '停止' }, onClick: function (d) { d.stop(); } }
    ],
    readouts: [{ id: 'i', label: 'IoU' }, { id: 'g', label: 'GIoU' }, { id: 'd', label: 'DIoU' }, { id: 'c', label: 'CIoU' }, { id: 'v', label: { en: 'Chosen loss', zh: '所選損失的值' } }, { id: 'w', label: { en: 'Box size now (start 20 × 16, target 30 × 36)', zh: '目前大小（起點 20 × 16，目標 30 × 36）' } }],
    draw: function (d) {
      var c = d.colors, v = d.v, T = boxAt(.68, .56, .3, .36), q0 = [d.pts.s.x, d.pts.s.y * .85, .2, .16], R = d.memo('R', [q0[0], q0[1]], function () { var o = {}; LK.forEach(function (k) { o[k] = descend(k, q0, T, NS); }); return o; }), p = d.panels.b, k = p.w;
      frame(p, c); var q = R[v.l].path[v.n], b = boxAt(q[0], q[1], q[2], q[3]); stroke(p.ctx, boxAt(q0[0], q0[1], q0[2], q0[3]), k, c.ink3, 1.5, true); stroke(p.ctx, T, k, c.c3, 3); fill(p.ctx, b, k, c.c2, .15); stroke(p.ctx, b, k, c.c2, 3);
      for (var i = 0; i < v.n; i += 5) { var z = R[v.l].path[i]; D.dot(p.ctx, z[0] * k, z[1] * k, 1.8, c.c2, false); }
      p = d.panels.c; var xs = R.iou.iou.map(function (_, i) { return i; }), col = { iou: c.ink2, giou: c.c1, diou: c.c3, ciou: c.c4 }, ds = { iou: [2, 5], giou: false, diou: [9, 4], ciou: [5, 3] };
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, NS], ylim: [0, 1.02], yticks: [0, .25, .5, .75, 1], xlabel: { en: 'step', zh: '步數' }, ylabel: 'IoU', series: LK.map(function (n) { return { type: 'line', x: xs, y: R[n].iou, color: col[n], dash: ds[n], width: n === v.l ? 3.5 : 1.8, label: LN[n] }; }) });
      D.dot(p.ctx, pl.X(v.n), pl.Y(R[v.l].iou[v.n]), 6, c.c2, c.paper);
      var t = terms(b, T), al = t.v ? t.v / (1 - t.iou + t.v) : 0, ci = t.diou - al * t.v; d.out('i', CV.fix(t.iou, 3)); d.out('g', CV.fix(t.giou, 3)); d.out('d', CV.fix(t.diou, 3)); d.out('c', CV.fix(ci, 3)); d.out('w', CV.fix(100 * q[2], 0) + ' × ' + CV.fix(100 * q[3], 0)); d.out('v', CV.fix(1 - (v.l === 'ciou' ? ci : t[v.l]), 3));
    }
  });
})();
