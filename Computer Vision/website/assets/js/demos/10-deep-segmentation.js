/* Chapter 10, Deep Segmentation: interactive figures.
   Everything is computed here. Where a network is imitated by a simple model, the text and the captions say so. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', MARK2 = '#5fd0ff';           // marks drawn over pictures, legible on any grey

  function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); }
  /* label map → colour picture */
  function paint(lab, w, h, cols) { var q = cols.map(hex); return CV.rgb(w, h, function (x, y) { return q[lab[y * w + x]]; }); }
  function frame(p, c) { p.ctx.save(); p.ctx.strokeStyle = c; p.ctx.lineWidth = 1; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1); p.ctx.restore(); }
  function pct(x) { return CV.fix(100 * x, 1) + '%'; }
  /* mean over the classes of intersection / union; classes absent from both maps are skipped */
  function meanIoU(a, b, L) {
    var I = new Array(L).fill(0), A = new Array(L).fill(0), B = new Array(L).fill(0), s = 0, n = 0, i;
    for (i = 0; i < a.length; i++) { A[a[i]]++; B[b[i]]++; if (a[i] === b[i]) I[a[i]]++; }
    for (i = 0; i < L; i++) if (A[i] + B[i]) { s += I[i] / (A[i] + B[i] - I[i]); n++; }
    return s / n;
  }

  /* ───────────────────────────── 1. what the measures say ───────────────────────────── */
  var N1 = 96, SHAPE = {
    large: function (x, y, g) { return Math.hypot(x, y) <= 28 + g; },
    small: function (x, y, g) { return Math.hypot(x, y) <= 7 + g; },
    pole: function (x, y, g) { return Math.abs(x) <= 2 + g && Math.abs(y) <= 33 + g; }
  };
  function count(kind, dx, dy, g, none) {
    var f = SHAPE[kind], c = N1 / 2 - .5, m = new Uint8Array(N1 * N1), n = [0, 0, 0, 0];   // 0 TN, 1 TP, 2 FP, 3 FN
    for (var y = 0; y < N1; y++) for (var x = 0; x < N1; x++) { var t = f(x - c, y - c, 0), p = !none && f(x - c - dx, y - c - dy, g), k = t ? (p ? 1 : 3) : (p ? 2 : 0); m[y * N1 + x] = k; n[k]++; }
    return { map: m, tn: n[0], tp: n[1], fp: n[2], fn: n[3] };
  }
  reg('dseg-metrics', {
    title: { en: 'Which number tells you the mask is wrong?', zh: '哪個數字能告訴你遮罩錯了？' },
    try: { en: 'Drag the handle to move the prediction. Then tick “predict background everywhere”. Repeat both with the large object.', zh: '拖曳控制點來移動預測，再勾選「全部預測為背景」。接著改用大物件，把兩件事再做一次。' },
    observe: { en: 'However far you move the prediction of the small object, the accuracy stays above 96%, and it is 98.3% when the object is missed completely. The object IoU drops to 0 in both cases. The same shift of a few pixels costs the small object and the pole far more IoU than the large object. Dice is always at least as large as IoU.', zh: '不論把小物件的預測移到多遠，準確率都維持在 96% 以上；完全漏掉物件時也有 98.3%。這兩種情況的物件 IoU 都是 0。同樣偏移幾個像素，小物件與細桿損失的 IoU 遠多於大物件。Dice 永遠不小於 IoU。' },
    panels: [
      { id: 'ov', span: 5, ratio: 1, label: { en: 'Ground truth and prediction overlaid', zh: '真值與預測的疊圖' }, caption: { en: 'Green: hit (TP). Orange: false alarm (FP). Blue: missed (FN).', zh: '綠色：命中（TP）。橘色：誤報（FP）。藍色：漏失（FN）。' } },
      { id: 'bars', span: 7, ratio: .7, label: { en: 'Bar chart of the measures', zh: '各項指標的長條圖' }, caption: { en: 'All measures come from the same four pixel counts.', zh: '所有指標都來自相同的四種像素計數。' } }
    ],
    points: [{ id: 'p', panel: 'ov', x: .5 + 5 / N1, y: .5 + 2 / N1, bounds: [.2, .2, .8, .8], step: 1 / N1, color: 'c2', label: { en: 'Centre of the prediction', zh: '預測的中心' } }],
    controls: [
      { id: 'kind', type: 'select', label: { en: 'Object', zh: '物件' }, value: 'small', options: [{ value: 'small', label: { en: 'Small disc', zh: '小圓盤' } }, { value: 'large', label: { en: 'Large disc', zh: '大圓盤' } }, { value: 'pole', label: { en: 'Thin pole', zh: '細桿' } }] },
      { id: 'g', type: 'range', label: { en: 'Prediction too large / too small', zh: '預測偏大或偏小' }, min: -5, max: 5, step: 1, value: 0, unit: ' px' },
      { id: 'none', type: 'checkbox', label: { en: 'Predict background everywhere', zh: '全部預測為背景' }, value: false }
    ],
    readouts: [{ id: 's', label: { en: 'Shift', zh: '偏移量' } }, { id: 'c', label: 'TP / FP / FN' }, { id: 'a', label: { en: 'Pixel accuracy', zh: '像素準確率' } }, { id: 'i', label: { en: 'Object IoU', zh: '物件 IoU' } }, { id: 'd', label: { en: 'Object Dice', zh: '物件 Dice' } }, { id: 'm', label: { en: 'Mean IoU, 2 classes', zh: '平均 IoU（2 類）' } }],
    draw: function (d) {
      var dx = Math.round((d.pts.p.x - .5) * N1), dy = Math.round((d.pts.p.y - .5) * N1), v = d.v, R = d.memo('R', [v.kind, dx, dy, v.g, v.none], function () { return count(v.kind, dx, dy, v.g, v.none); });
      var acc = (R.tp + R.tn) / (N1 * N1), iou = R.tp / (R.tp + R.fp + R.fn), dice = 2 * R.tp / (2 * R.tp + R.fp + R.fn), bg = R.tn / (R.tn + R.fp + R.fn), C = d.colors;
      var p = d.panels.ov; D.image(p.ctx, paint(R.map, N1, N1, [C.panel2, C.c3, C.c2, C.c1]), 0, 0, p.w, p.h); frame(p, C.ruleStrong);
      p = d.panels.bars; var rows = [[{ en: 'Pixel accuracy', zh: '像素準確率' }, acc, C.ink3], [{ en: 'Background IoU', zh: '背景 IoU' }, bg, C.ink3], [{ en: 'Object IoU', zh: '物件 IoU' }, iou, C.c2], [{ en: 'Object Dice', zh: '物件 Dice' }, dice, C.c1], [{ en: 'Mean IoU', zh: '平均 IoU' }, (iou + bg) / 2, C.c3]];
      var L = 118, W = p.w - L - 58, H = p.h / rows.length;
      rows.forEach(function (r, i) { var y = i * H + H * .2, h = H * .56; D.text(p.ctx, r[0], L - 10, y + h / 2, { align: 'right', base: 'middle' }); p.ctx.fillStyle = C.panel2; p.ctx.fillRect(L, y, W, h); p.ctx.fillStyle = r[2]; p.ctx.fillRect(L, y, W * r[1], h); D.text(p.ctx, pct(r[1]), L + W + 7, y + h / 2, { base: 'middle', bold: true }); });
      d.out('s', '(' + CV.fix(dx, 0) + ', ' + CV.fix(dy, 0) + ') px'); d.out('c', R.tp + ' / ' + R.fp + ' / ' + R.fn); d.out('a', pct(acc)); d.out('i', pct(iou)); d.out('d', pct(dice)); d.out('m', pct((iou + bg) / 2));
    }
  });

  /* ───────────────────────────── 2. RoIPool and RoIAlign ───────────────────────────── */
  var IM2 = 256, BINS = 2;
  function featureMap(im, s) { var n = IM2 / s; return CV.img(n, n, function (x, y) { var t = 0; for (var j = 0; j < s; j++) for (var i = 0; i < s; i++) t += im.d[(y * s + j) * IM2 + x * s + i]; return t / s / s; }); }
  /* bins of RoIPool in cells: the box is rounded, then each bin edge is rounded outwards */
  function poolBins(a, b) { var lo = Math.round(a), hi = Math.max(lo + 1, Math.round(b)), w = hi - lo, o = []; for (var i = 0; i < BINS; i++) o.push([lo + Math.floor(i * w / BINS), lo + Math.ceil((i + 1) * w / BINS)]); return { lo: lo, hi: hi, bins: o }; }
  function roiPool(F, x, y) { return y.bins.map(function (v) { return x.bins.map(function (u) { var t = 0, n = 0; for (var j = v[0]; j < v[1]; j++) for (var i = u[0]; i < u[1]; i++) { t += CV.at(F, i, j); n++; } return t / n; }); }); }
  /* RoIAlign: four bilinear samples per bin, nothing rounded. Cell i has its centre at i + 1/2. */
  function roiAlign(F, x0, x1, y0, y1) {
    var w = (x1 - x0) / BINS, h = (y1 - y0) / BINS, pts = [], out = [];
    for (var j = 0; j < BINS; j++) { out.push([]); for (var i = 0; i < BINS; i++) { var t = 0; [.25, .75].forEach(function (b) { [.25, .75].forEach(function (a) { var x = x0 + (i + a) * w, y = y0 + (j + b) * h; pts.push([x, y]); t += CV.sample(F, x - .5, y - .5) / 4; }); }); out[j].push(t); } }
    return { out: out, pts: pts };
  }
  function mat(M) { return '[' + M.map(function (r) { return r.map(function (v) { return CV.fix(v, 1); }).join('  '); }).join(' ; ') + ']'; }
  reg('dseg-roi', {
    title: { en: 'Rounding a region costs image pixels', zh: '取整一個區域，代價是影像上的像素' },
    try: { en: 'Select the top left handle and move it 10 pixels to the left with the arrow key, one press at a time. Compare the two outputs. Then lower the stride to 8.', zh: '選取左上角的控制點，用方向鍵一次一格往左移動 10 個像素，比較兩種輸出。再把步幅降到 8。' },
    observe: { en: 'RoIPool uses the rounded box, so its output stays the same for a while and then jumps. RoIAlign follows every small move. No edge is rounded by more than half a stride: up to 16 image pixels at stride 32, but only 4 at stride 8.', zh: 'RoIPool 使用取整後的方框，因此輸出會停住一段時間，然後突然跳動；RoIAlign 則會跟隨每個微小的移動。每條邊取整的誤差不超過半個步幅：步幅 32 時最多 16 個影像像素，步幅 8 時只有 4 個。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'RoIPool on the feature map', zh: '特徵圖上的 RoIPool' }, caption: { en: 'RoIPool. Dashed: the true box. Solid: the rounded box and its bins.', zh: 'RoIPool。虛線：真正的方框。實線：取整後的方框與其分格。' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'RoIAlign on the feature map', zh: '特徵圖上的 RoIAlign' }, caption: { en: 'RoIAlign. Exact bins with four bilinear samples each.', zh: 'RoIAlign。精確的分格，每格取四個雙線性取樣點。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'Output of the first bin while the box slides sideways', zh: '方框水平滑動時第一格的輸出' }, caption: { en: 'First bin as the whole box slides sideways. Averages in both methods, so only the alignment differs.', zh: '整個方框水平滑動時第一格的輸出。兩種方法都取平均，因此差別只在對齊。' } }
    ],
    points: [
      { id: 'p', panel: 'a', x: 53 / IM2, y: 67 / IM2, bounds: [.05, .05, .42, .42], step: 1 / IM2, color: 'c2', label: { en: 'Top left corner of the box', zh: '方框左上角' } },
      { id: 'q', panel: 'a', x: 210 / IM2, y: 205 / IM2, bounds: [.62, .62, .95, .95], step: 1 / IM2, color: 'c2', label: { en: 'Bottom right corner of the box', zh: '方框右下角' } }
    ],
    controls: [{ id: 's', type: 'select', label: { en: 'Stride of the feature map', zh: '特徵圖的步幅' }, value: 32, options: [8, 16, 32].map(function (s) { return { value: s, label: s + ' px (' + 256 / s + ' × ' + 256 / s + ')' }; }) }],
    readouts: [{ id: 'e', label: { en: 'RoIPool: largest edge error', zh: 'RoIPool：最大邊界誤差' } }, { id: 'm', label: { en: 'RoIPool: largest bin-centre error', zh: 'RoIPool：最大分格中心誤差' } }, { id: 'o', label: { en: 'RoIPool output', zh: 'RoIPool 輸出' } }, { id: 'r', label: { en: 'RoIAlign output', zh: 'RoIAlign 輸出' } }],
    draw: function (d) {
      var s = d.v.s, im = d.memo('im', [], function () { return CV.blur(CV.resize(CV.test.shapes(IM2 / 2, IM2 / 2), IM2, IM2), 2); }), F = d.memo('F', [s], function () { return featureMap(im, s); }), n = IM2 / s;
      var x0 = Math.round(d.pts.p.x * IM2), y0 = Math.round(d.pts.p.y * IM2), x1 = Math.round(d.pts.q.x * IM2), y1 = Math.round(d.pts.q.y * IM2);
      var X = poolBins(x0 / s, x1 / s), Y = poolBins(y0 / s, y1 / s), A = roiAlign(F, x0 / s, x1 / s, y0 / s, y1 / s), P = roiPool(F, X, Y), p, k;
      function base(q) { D.image(q.ctx, F, 0, 0, q.w, q.h, { min: -60, max: 300 }); k = q.w / n; q.ctx.save(); q.ctx.strokeStyle = 'rgb(255 255 255 / .28)'; q.ctx.lineWidth = 1; q.ctx.beginPath(); for (var i = 1; i < n; i++) { q.ctx.moveTo(i * k, 0); q.ctx.lineTo(i * k, q.h); q.ctx.moveTo(0, i * k); q.ctx.lineTo(q.w, i * k); } q.ctx.stroke(); q.ctx.restore(); }
      p = d.panels.a; base(p); Y.bins.forEach(function (v) { X.bins.forEach(function (u) { D.rect(p.ctx, u[0] * k, v[0] * k, (u[1] - u[0]) * k, (v[1] - v[0]) * k, MARK, 2.2); }); });
      D.rect(p.ctx, x0 / s * k, y0 / s * k, (x1 - x0) / s * k, (y1 - y0) / s * k, MARK2, 2, true);
      p = d.panels.b; base(p); for (var j = 0; j < BINS; j++) for (var i = 0; i < BINS; i++) D.rect(p.ctx, (x0 + i * (x1 - x0) / BINS) / s * k, (y0 + j * (y1 - y0) / BINS) / s * k, (x1 - x0) / BINS / s * k, (y1 - y0) / BINS / s * k, MARK2, 2);
      A.pts.forEach(function (q) { D.dot(p.ctx, q[0] * k, q[1] * k, 3.4, MARK); });
      var sw = d.memo('sw', [s, x0, x1, y0, y1], function () { var t = [], a = [], b = []; for (var i = -24; i <= 24; i += .5) { t.push(i); a.push(roiPool(F, poolBins((x0 + i) / s, (x1 + i) / s), Y)[0][0]); b.push(roiAlign(F, (x0 + i) / s, (x1 + i) / s, y0 / s, y1 / s).out[0][0]); } return { t: t, a: a, b: b }; });
      p = d.panels.c; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-24, 24], xticks: [-20, -10, 0, 10, 20], xlabel: { en: 'slide of the box (image px)', zh: '方框滑動量（影像像素）' }, series: [{ type: 'line', x: sw.t, y: sw.a, color: d.colors.c2, label: 'RoIPool' }, { type: 'line', x: sw.t, y: sw.b, color: d.colors.c1, dash: true, label: 'RoIAlign' }, { type: 'vline', x: 0, color: d.colors.ink3, width: 1 }] });
      var e = Math.max(Math.abs(X.lo * s - x0), Math.abs(X.hi * s - x1), Math.abs(Y.lo * s - y0), Math.abs(Y.hi * s - y1)), m = 0;
      [[X, x0, x1], [Y, y0, y1]].forEach(function (q) { q[0].bins.forEach(function (b, i) { m = Math.max(m, Math.abs((b[0] + b[1]) / 2 * s - (q[1] + (i + .5) * (q[2] - q[1]) / BINS))); }); });
      d.out('e', CV.fix(e, 0) + ' px'); d.out('m', CV.fix(m, 1) + ' px'); d.out('o', mat(P)); d.out('r', mat(A.out));
    }
  });

  /* ───────────────────────────── 3. mean-field inference in a CRF ───────────────────────────── */
  var W3 = 64, H3 = 48, RAD = 8, L3 = 3;             // labels: 0 sky, 1 tree, 2 ground
  function treeScene() {
    var lab = new Uint8Array(W3 * H3), r = CV.rng(5), base = [[172, 196, 216], [70, 100, 66], [138, 124, 84]], x, y;
    for (y = 0; y < H3; y++) for (x = 0; x < W3; x++) {
      var t = y - 5, half = t < 0 ? -1 : t < 32 ? (t % 8) * .95 + t * .22 + 1 : 2, k = y >= 40 + (Math.sin(x * .35) > .3 ? 1 : 0) ? 2 : 0;
      if (Math.abs(x - 31.5) <= half && y < 42) k = 1; lab[y * W3 + x] = k;
    }
    var ch = [0, 1, 2].map(function () { return new Float32Array(W3 * H3); }); lab.forEach(function (k, i) { var s = r.normal(0, 16); for (var c = 0; c < 3; c++) ch[c][i] = CV.clamp(base[k][c] + s + r.normal(0, 10), 0, 255); });
    return { lab: lab, im: { w: W3, h: H3, r: ch[0], g: ch[1], b: ch[2] } };
  }
  /* imitation of a network output at stride 8: block averages of the truth, enlarged, plus noise in the log scores */
  function coarseUnary(lab, noise) {
    var r = CV.rng(11), s = 8, U = [], l;
    for (l = 0; l < L3; l++) { var sm = CV.img(W3 / s, H3 / s, function (x, y) { var t = 0; for (var j = 0; j < s; j++) for (var i = 0; i < s; i++) t += lab[(y * s + j) * W3 + x * s + i] === l ? 1 : 0; return t / s / s; }); U.push(CV.resize(sm, W3, H3)); }
    var P = new Float32Array(W3 * H3 * L3); for (var i = 0; i < W3 * H3; i++) { var z = 0, q = []; for (l = 0; l < L3; l++) { q[l] = Math.exp(2.6 * U[l].d[i] + r.normal(0, noise)); z += q[l]; } for (l = 0; l < L3; l++) P[i * L3 + l] = q[l] / z; }
    return P;
  }
  /* every connected pair (a, b) once, with its squared colour difference and the two spatial Gaussians */
  function pairs(im, mode, sa, sg) {
    var most = W3 * H3 * (mode === 'grid' ? 2 : 2 * RAD * (RAD + 1)), A = new Int32Array(most), B = new Int32Array(most), C = new Float64Array(most), G1 = new Float64Array(most), G2 = new Float64Array(most), n = 0;
    for (var j = 0; j <= RAD; j++) for (var i = -RAD; i <= RAD; i++) {
      if (!j && i <= 0 || mode === 'grid' && Math.abs(i) + j !== 1) continue;
      var dd = i * i + j * j, g1 = Math.exp(-dd / 2 / sa / sa), g2 = Math.exp(-dd / 2 / sg / sg);
      for (var y = 0; y < H3 - j; y++) for (var x = Math.max(0, -i); x < W3 - Math.max(0, i); x++) {
        var a = y * W3 + x, b = a + j * W3 + i, dr = im.r[a] - im.r[b], dg = im.g[a] - im.g[b], db = im.b[a] - im.b[b];
        A[n] = a; B[n] = b; C[n] = dr * dr + dg * dg + db * db; G1[n] = g1; G2[n++] = g2;
      }
    }
    var P = { A: A.subarray(0, n), B: B.subarray(0, n), C: C.subarray(0, n), G1: G1.subarray(0, n), G2: G2.subarray(0, n) };
    normalise(P, P.G2); return P;
  }
  /* divide each weight by the square roots of the row sums of its two pixels */
  function normalise(P, K) {
    var s = new Float64Array(W3 * H3), q, n = K.length;
    for (q = 0; q < n; q++) { s[P.A[q]] += K[q]; s[P.B[q]] += K[q]; }
    for (q = 0; q < s.length; q++) s[q] = s[q] > 0 ? 1 / Math.sqrt(s[q]) : 0;
    for (q = 0; q < n; q++) K[q] *= s[P.A[q]] * s[P.B[q]];
  }
  function appearance(P, sb) { var K = new Float64Array(P.C.length), c = -.5 / sb / sb; for (var q = 0; q < K.length; q++) K[q] = P.G1[q] * Math.exp(c * P.C[q]); normalise(P, K); return K; }
  function combine(P, K, w1, w2) { var W = new Float64Array(K.length); for (var q = 0; q < W.length; q++) W[q] = w1 * K[q] + w2 * P.G2[q]; return W; }
  /* one mean-field step for the Potts model: Q(l) ∝ U(l)·exp(Σ w Q_j(l)), U the unary probabilities */
  function step3(P, W, U, Q) {
    var S = new Float64Array(Q.length), R = new Float64Array(Q.length), q, a, b, w;
    for (q = 0; q < W.length; q++) { a = 3 * P.A[q]; b = 3 * P.B[q]; w = W[q]; S[a] += w * Q[b]; S[a + 1] += w * Q[b + 1]; S[a + 2] += w * Q[b + 2]; S[b] += w * Q[a]; S[b + 1] += w * Q[a + 1]; S[b + 2] += w * Q[a + 2]; }
    for (a = 0; a < Q.length; a += 3) { var mx = Math.max(S[a], S[a + 1], S[a + 2]), q0 = U[a] * Math.exp(S[a] - mx), q1 = U[a + 1] * Math.exp(S[a + 1] - mx), q2 = U[a + 2] * Math.exp(S[a + 2] - mx), z = q0 + q1 + q2; R[a] = q0 / z; R[a + 1] = q1 / z; R[a + 2] = q2 / z; }
    return R;
  }
  function best(Q) { var n = W3 * H3, o = new Uint8Array(n); for (var i = 0; i < n; i++) o[i] = Q[3 * i + 1] > Q[3 * i] ? (Q[3 * i + 2] > Q[3 * i + 1] ? 2 : 1) : (Q[3 * i + 2] > Q[3 * i] ? 2 : 0); return o; }
  reg('dseg-crf', {
    title: { en: 'Refine a coarse score map with a CRF', zh: '用 CRF 修飾粗糙的分數圖' },
    try: { en: 'Press “One iteration” several times. Then switch to 4 neighbours. Finally go back to the window and set the appearance weight to 0.', zh: '多按幾次「執行一次迭代」。接著切換成 4 鄰居。最後切回視窗模式，把外觀權重設為 0。' },
    observe: { en: 'With the window, pixels of the same colour vote together and the branches come back within a few iterations. With only 4 neighbours the votes hardly travel, and the shape stays a blob. Without the appearance kernel the CRF only smooths: it removes specks and does not find the branches.', zh: '在視窗模式下，顏色相同的像素會一起投票，幾次迭代後樹枝就回來了。只有 4 鄰居時，票傳不遠，形狀仍是一團。沒有外觀核時，CRF 只做平滑：去掉雜點，卻找不回樹枝。' },
    panels: [
      { id: 'im', span: 4, ratio: H3 / W3, label: { en: 'Colour picture', zh: '彩色影像' }, caption: { en: 'Picture, 64 × 48 pixels.', zh: '影像，64 × 48 像素。' } },
      { id: 'u', span: 4, ratio: H3 / W3, label: { en: 'Labels from the unary term alone', zh: '只用一元項得到的標籤' }, caption: { en: 'Unary term only: an imitated network output at stride 8.', zh: '只用一元項：模擬步幅 8 的網路輸出。' } },
      { id: 'q', span: 4, ratio: H3 / W3, label: { en: 'Labels after the iterations', zh: '迭代後的標籤' }, caption: function (d) { return { en: 'After ' + d.v.t + ' mean-field iterations.', zh: '經過 ' + d.v.t + ' 次平均場迭代。' }; } }
    ],
    controls: [
      { id: 't', type: 'range', label: { en: 'Iterations', zh: '迭代次數' }, min: 0, max: 10, step: 1, value: 0 },
      { id: 'mode', type: 'select', label: { en: 'Which pixels are connected', zh: '哪些像素相連' }, value: 'dense', options: [{ value: 'dense', label: { en: 'Window of 17 × 17', zh: '17 × 17 視窗' } }, { value: 'grid', label: { en: '4 neighbours (grid)', zh: '4 鄰居（格狀）' } }] },
      { id: 'w1', type: 'range', label: { en: 'Appearance weight w₁', zh: '外觀權重 w₁' }, min: 0, max: 10, step: .5, value: 6 },
      { id: 'w2', type: 'range', label: { en: 'Smoothness weight w₂', zh: '平滑權重 w₂' }, min: 0, max: 5, step: .5, value: 1 },
      { id: 'sb', type: 'range', label: { en: 'Colour tolerance σβ', zh: '顏色容許範圍 σβ' }, min: 5, max: 120, step: 5, value: 25 },
      { id: 'go', type: 'button', primary: true, label: { en: 'One iteration', zh: '執行一次迭代' }, onClick: function (d) { d.set('t', Math.min(10, d.v.t + 1)); } }
    ],
    readouts: [{ id: 'a', label: { en: 'Mean IoU, unary only', zh: '平均 IoU（只有一元項）' } }, { id: 'b', label: { en: 'Mean IoU now', zh: '目前的平均 IoU' } }, { id: 'c', label: { en: 'Labels changed so far', zh: '目前已改變的標籤' } }],
    draw: function (d) {
      var v = d.v, S = d.memo('S', [], treeScene), P = d.memo('P', [], function () { return coarseUnary(S.lab, .55); }), u = d.memo('u', [P], function () { return best(P); });
      /* the maps after 0, 1, 2 … iterations are kept and computed only as far as they are needed */
      var q = u;
      if (v.t > 0) {
        var N = d.memo('pairs-' + v.mode, [], function () { return pairs(S.im, v.mode, 6, 2); }), K = d.memo('K', [N, v.sb], function () { return appearance(N, v.sb); }), M = d.memo('M', [K, v.w1, v.w2], function () { return { W: combine(N, K, v.w1, v.w2), Q: [P] }; });
        while (M.Q.length <= v.t) M.Q.push(step3(N, M.W, P, M.Q[M.Q.length - 1]));
        q = best(M.Q[v.t]);
      }
      var cols = [d.colors.c1Soft, d.colors.c3, d.colors.c5], ch = 0, i;
      var p = d.panels.im; D.image(p.ctx, S.im, 0, 0, p.w, p.h); p = d.panels.u; D.image(p.ctx, paint(u, W3, H3, cols), 0, 0, p.w, p.h); frame(p, d.colors.ruleStrong); p = d.panels.q; D.image(p.ctx, paint(q, W3, H3, cols), 0, 0, p.w, p.h); frame(p, d.colors.ruleStrong);
      for (i = 0; i < u.length; i++) if (u[i] !== q[i]) ch++;
      d.out('a', pct(meanIoU(u, S.lab, L3))); d.out('b', pct(meanIoU(q, S.lab, L3))); d.out('c', ch + ' / ' + u.length);
    }
  });

  /* ───────────────────────────── 4. transposed convolution ───────────────────────────── */
  var KER = {
    ones: function (k) { return CV.img(k, k, 1); },
    tent: function (k, s) { return CV.img(k, k, function (x, y) { var f = Math.ceil(k / 2), c = k % 2 ? f - 1 : f - .5; return (1 - Math.abs(x - c) / f) * (1 - Math.abs(y - c) / f); }); }
  };
  var INP = { ones: function () { return 1; }, ramp: function (x, y) { return 1 + x + y; }, spot: function (x, y) { return x === 1 && y === 1 ? 1 : 0; }, step: function (x) { return x > 1 ? 2 : 0; } }, N4 = 4;
  function transposed(I, K, s, pad) {
    var k = K.w, full = (I.w - 1) * s + k, n = full - 2 * pad, O = CV.img(n, n, 0), C = CV.img(n, n, 0);
    for (var j = 0; j < I.h; j++) for (var i = 0; i < I.w; i++) for (var b = 0; b < k; b++) for (var a = 0; a < k; a++) { var x = i * s + a - pad, y = j * s + b - pad; if (x < 0 || y < 0 || x >= n || y >= n) continue; O.d[y * n + x] += I.d[j * I.w + i] * K.d[b * k + a]; C.d[y * n + x]++; }
    return { O: O, C: C, n: n };
  }
  function short(v) { return Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : CV.fix(v, 1); }
  function gridNumbers(d, p, im, hi, map) {
    var k = p.w / im.w, top = Math.max(1e-6, CV.stats(im).max), f = CV.cmap('blue'), C = d.colors;
    for (var y = 0; y < im.h; y++) for (var x = 0; x < im.w; x++) { var v = im.d[y * im.w + x], c = f(d.dark ? 1 - .55 * v / top : .55 * v / top); c = f(.62 * v / top); p.ctx.fillStyle = CV.css(c); p.ctx.fillRect(x * k, y * k, k, k); p.ctx.strokeStyle = C.rule; p.ctx.lineWidth = 1; p.ctx.strokeRect(x * k + .5, y * k + .5, k - 1, k - 1); D.text(p.ctx, short(v), (x + .5) * k, (y + .5) * k + 1, { align: 'center', base: 'middle', size: Math.min(15, k * .5), color: .299 * c[0] + .587 * c[1] + .114 * c[2] > 135 ? '#12181c' : '#f4f7f8' }); }
    if (hi) D.rect(p.ctx, Math.max(1, hi[0] * k), Math.max(1, hi[1] * k), Math.min(p.w - 2, (hi[0] + hi[2]) * k) - Math.max(1, hi[0] * k), Math.min(p.h - 2, (hi[1] + hi[3]) * k) - Math.max(1, hi[1] * k), MARK, 2.5);
  }
  reg('dseg-transposed', {
    title: { en: 'Transposed convolution: stamp, shift, add', zh: '轉置卷積：蓋章、移位、相加' },
    try: { en: 'Step through the input cells and follow the stamp in the output. Then set the kernel to 4 × 4 at stride 2, and compare it with 3 × 3.', zh: '逐一選取輸入格，觀察輸出中印章的位置。接著把核設為 4 × 4、步幅 2，再與 3 × 3 比較。' },
    observe: { en: 'With a constant input and a kernel of ones, the output is simply the number of stamps on each cell. A 3 × 3 kernel at stride 2 gives 1, 2 and 4 in alternation, the checkerboard. When the stride divides the kernel size, as in 4 × 4 at stride 2, the count is equal everywhere away from the border.', zh: '輸入固定、核全為 1 時，輸出就是每一格被蓋章的次數。3 × 3 的核配步幅 2，會交替出現 1、2、4，也就是棋盤狀假影。當步幅能整除核的大小時，例如 4 × 4 配步幅 2，除了邊界之外，次數處處相同。' },
    panels: [
      { id: 'i', span: 3, spanM: 6, ratio: 1, label: { en: 'Input grid', zh: '輸入' }, caption: { en: 'Input, 4 × 4. Yellow: the selected cell.', zh: '輸入，4 × 4。黃框：選取的格子。' } },
      { id: 'k', span: 3, spanM: 6, ratio: 1, label: { en: 'Kernel', zh: '核' }, caption: { en: 'Kernel. Each input value multiplies all of it.', zh: '核。每個輸入值都會乘上整個核。' } },
      { id: 'o', span: 6, ratio: 1, label: { en: 'Output grid', zh: '輸出' }, caption: { en: 'Output: the sum of all stamps. Yellow: the stamp of the selected cell.', zh: '輸出：所有印章的總和。黃框：選取格子的印章。' } }
    ],
    controls: [
      { id: 'c', type: 'range', label: { en: 'Selected input cell', zh: '選取的輸入格' }, min: 0, max: 15, step: 1, value: 5, format: function (c) { return { en: 'row ' + (Math.floor(c / 4) + 1) + ', col ' + (c % 4 + 1), zh: '第 ' + (Math.floor(c / 4) + 1) + ' 列，第 ' + (c % 4 + 1) + ' 行' }; } },
      { id: 'k', type: 'range', label: { en: 'Kernel size k', zh: '核的大小 k' }, min: 2, max: 5, step: 1, value: 3 },
      { id: 's', type: 'range', label: { en: 'Stride s', zh: '步幅 s' }, min: 1, max: 3, step: 1, value: 2 },
      { id: 'p', type: 'range', label: { en: 'Padding p (cells cut from each side)', zh: '填補 p（每邊裁掉的格數）' }, min: 0, max: 1, step: 1, value: 0 },
      { id: 'in', type: 'select', label: { en: 'Input', zh: '輸入' }, value: 'ones', options: [{ value: 'ones', label: { en: 'Constant 1', zh: '全為 1' } }, { value: 'ramp', label: { en: 'Ramp', zh: '斜坡' } }, { value: 'spot', label: { en: 'Single 1', zh: '單一個 1' } }, { value: 'step', label: { en: 'Step', zh: '階梯' } }] },
      { id: 'ker', type: 'select', label: { en: 'Kernel values', zh: '核的數值' }, value: 'ones', options: [{ value: 'ones', label: { en: 'All ones', zh: '全為 1' } }, { value: 'tent', label: { en: 'Tent (bilinear)', zh: '帳篷形（雙線性）' } }] }
    ],
    readouts: [{ id: 'n', label: { en: 'Output size (4 − 1)s − 2p + k', zh: '輸出大小 (4 − 1)s − 2p + k' } }, { id: 'c', label: { en: 'Stamps per cell, interior', zh: '內部每格的蓋章次數' } }, { id: 'e', label: { en: 'Even coverage', zh: '覆蓋是否均勻' } }],
    draw: function (d) {
      var v = d.v, I = CV.img(N4, N4, INP[v.in]), K = KER[v.ker](v.k, v.s), T = transposed(I, K, v.s, v.p), x = v.c % 4, y = Math.floor(v.c / 4);
      gridNumbers(d, d.panels.i, I, [x, y, 1, 1]); gridNumbers(d, d.panels.k, K); gridNumbers(d, d.panels.o, T.O, [x * v.s - v.p, y * v.s - v.p, v.k, v.k]);
      /* interior: cells that no missing input beyond the border could have reached */
      var lo = Math.max(0, v.k - v.s - v.p), hi = Math.min(T.n - 1, N4 * v.s - 1 - v.p), set = {}; for (var j = lo; j <= hi; j++) for (var i = lo; i <= hi; i++) set[T.C.d[j * T.n + i]] = 1;
      var q = Object.keys(set).map(Number).sort(function (a, b) { return a - b; }); d.out('n', T.n + ' × ' + T.n); d.out('c', q.length ? q.join(', ') : { en: 'no interior: input too small', zh: '沒有內部：輸入太小' }); d.out('e', v.k < v.s ? { en: 'no: gaps between stamps', zh: '不均勻：印章之間有空隙' } : v.k % v.s === 0 ? { en: 'yes', zh: '均勻' } : { en: 'no: checkerboard', zh: '不均勻：棋盤狀' });
    }
  });

  /* ───────────────────────────── 5. skip fusion ───────────────────────────── */
  var N6 = 128;
  function animalScene() {                            // 0 background, 1 animal, 2 ball
    var lab = new Uint8Array(N6 * N6), seg = function (x, y, a, b, c, e, r) { var u = c - a, w = e - b, t = CV.clamp(((x - a) * u + (y - b) * w) / (u * u + w * w), 0, 1); return Math.hypot(x - a - t * u, y - b - t * w) <= r; };
    for (var y = 0; y < N6; y++) for (var x = 0; x < N6; x++) {
      var a = Math.pow((x - 56) / 31, 2) + Math.pow((y - 58) / 15, 2) <= 1 || seg(x, y, 79, 50, 95, 28, 6) || seg(x, y, 95, 27, 107, 32, 5) || seg(x, y, 35, 66, 32, 104, 2.5) || seg(x, y, 44, 68, 46, 104, 2.5) || seg(x, y, 68, 68, 66, 104, 2.5) || seg(x, y, 78, 64, 82, 104, 2.5) || seg(x, y, 27, 54, 14, 74, 2);
      lab[y * N6 + x] = a ? 1 : Math.hypot(x - 106, y - 94) <= 11 ? 2 : 0;
    }
    return lab;
  }
  /* toy score map: share of each class in a block of s × s pixels */
  function scores(lab, s) { var n = N6 / s, o = []; for (var l = 0; l < 3; l++) o.push(CV.img(n, n, function (x, y) { var t = 0; for (var j = 0; j < s; j++) for (var i = 0; i < s; i++) if (lab[(y * s + j) * N6 + x * s + i] === l) t++; return t / s / s; })); return o; }
  /* toy early layer: it knows only what the next coarser map misses (local detail), and it is noisy */
  function detail(fine, coarse, sd, seed) { var r = CV.rng(seed); return fine.map(function (q, l) { var c = CV.resize(coarse[l], q.w, q.h); return CV.zip(q, c, function (u, v) { return u - v + r.normal(0, sd); }); }); }
  function up(m, n) { return m.map(function (q) { return CV.resize(q, n, n); }); }
  function add(a, b) { return a.map(function (q, l) { return CV.zip(q, b[l], function (u, v) { return u + v; }); }); }
  function decide(m) { var f = up(m, N6), o = new Uint8Array(N6 * N6); for (var i = 0; i < o.length; i++) { var b = 0; for (var l = 1; l < 3; l++) if (f[l].d[i] > f[b].d[i]) b = l; o[i] = b; } return o; }
  reg('dseg-skip', {
    title: { en: 'Coarse scores plus fine scores', zh: '粗略分數加上精細分數' },
    try: { en: 'Compare the three results from left to right, then read the number for “stride 8 alone”. Raise the noise and see which numbers fall.', zh: '由左至右比較三種結果，再看「只用步幅 8」的數值。接著提高雜訊，觀察哪些數值下降。' },
    observe: { en: 'At the starting noise each added layer brings back finer parts, and the sum of all three is the best. The stride 8 layer alone is the worst: it knows where something changes, but not what fills the areas in between. More noise lowers its result and that of the full sum, and leaves the coarse map untouched. The middle result may move either way, depending on the noise pattern.', zh: '在初始的雜訊下，每加入一層就找回更細的部分，三層相加的結果最好。單獨使用步幅 8 的一層則最差：它知道哪裡有變化，卻不知道中間的區域是什麼。雜訊變大時，這一層與三層總和的結果都會下降，粗略圖則不受影響；中間那個結果可能上升也可能下降，要看雜訊樣式。' },
    panels: [
      { id: 'g', span: 3, spanM: 6, ratio: 1, label: { en: 'Ground truth', zh: '真值' }, caption: { en: 'Ground truth: an animal and a ball.', zh: '真值：一隻動物與一顆球。' } },
      { id: 'a', span: 3, spanM: 6, ratio: 1, label: { en: 'Prediction from stride 32', zh: '步幅 32 的預測' }, caption: { en: 'Stride 32 only (4 × 4 scores).', zh: '只用步幅 32（4 × 4 個分數）。' } },
      { id: 'b', span: 3, spanM: 6, ratio: 1, label: { en: 'Prediction from strides 32 and 16', zh: '步幅 32 與 16 的預測' }, caption: { en: 'Strides 32 + 16.', zh: '步幅 32 + 16。' } },
      { id: 'c', span: 3, spanM: 6, ratio: 1, label: { en: 'Prediction from strides 32, 16 and 8', zh: '步幅 32、16 與 8 的預測' }, caption: { en: 'Strides 32 + 16 + 8.', zh: '步幅 32 + 16 + 8。' } }
    ],
    controls: [{ id: 'sd', type: 'range', label: { en: 'Noise in the fine layers (weak semantics)', zh: '淺層的雜訊（語意較弱）' }, min: 0, max: .4, step: .05, value: .15 }, { id: 'seed', type: 'range', label: { en: 'Noise pattern', zh: '雜訊樣式' }, min: 1, max: 9, step: 1, value: 1 }],
    readouts: [{ id: 'a', label: { en: 'Mean IoU, 32', zh: '平均 IoU，32' } }, { id: 'b', label: '32 + 16' }, { id: 'c', label: '32 + 16 + 8' }, { id: 'e', label: { en: 'Stride 8 alone', zh: '只用步幅 8' } }],
    draw: function (d) {
      var v = d.v, lab = d.memo('lab', [], animalScene), R = d.memo('R', [v.sd, v.seed], function () {
        var s32 = scores(lab, 32), q16 = scores(lab, 16), q8 = scores(lab, 8), s16 = detail(q16, s32, v.sd * .6, 100 + v.seed), s8 = detail(q8, q16, v.sd, 200 + v.seed), f16 = add(up(s32, 8), s16), f8 = add(up(f16, 16), s8);
        return [s32, f16, f8, s8].map(decide);
      }), cols = [d.colors.panel2, d.colors.c2, d.colors.c1];
      [['g', lab], ['a', R[0]], ['b', R[1]], ['c', R[2]]].forEach(function (q) { var p = d.panels[q[0]]; D.image(p.ctx, paint(q[1], N6, N6, cols), 0, 0, p.w, p.h); frame(p, d.colors.ruleStrong); });
      ['a', 'b', 'c', 'e'].forEach(function (k, i) { d.out(k, pct(meanIoU(R[i], lab, 3))); });
    }
  });

  /* ───────────────────────────── 6. dilation and gridding ───────────────────────────── */
  var PRE = { a: [1, 1, 1], b: [1, 2, 4], c: [2, 2, 2], d: [1, 2, 5], e: [1, 2, 9] };
  /* number of paths from each input position to one output, one dimension; in 2D the counts multiply */
  function paths(r) { var c = [1]; r.forEach(function (q) { var n = new Array(c.length + 2 * q).fill(0); c.forEach(function (v, i) { n[i] += v; n[i + q] += v; n[i + 2 * q] += v; }); c = n; }); return c; }
  reg('dseg-dilation', {
    title: { en: 'What three 3 × 3 layers can see', zh: '三層 3 × 3 卷積看得到什麼' },
    try: { en: 'Go through the presets in order. Then make your own set of rates and look for a wide field without holes.', zh: '依序選擇預設組合，再自行設定擴張率，找出視野大又沒有空洞的組合。' },
    observe: { en: 'The three layers always have 27 weights, yet rates 1, 2, 4 see 15 × 15 pixels instead of 7 × 7. Rates 2, 2, 2 see 13 × 13 but use only 49 of the 169 pixels: this is gridding. Rates 1, 2, 5 reach 17 × 17 without a hole, while 1, 2, 9 leaves gaps.', zh: '三層永遠只有 27 個權重，但擴張率 1、2、4 能看到 15 × 15 像素，而不是 7 × 7。擴張率 2、2、2 能看到 13 × 13，卻只用到 169 個像素中的 49 個，這就是網格效應。1、2、5 可達 17 × 17 且沒有空洞，1、2、9 則會留下空隙。' },
    panels: [
      { id: 'm', span: 6, ratio: 1, label: { en: 'Input pixels that reach one output pixel', zh: '能影響一個輸出像素的輸入像素' }, caption: { en: 'Input pixels used by one output pixel. Darker: more paths lead there. Empty: never seen.', zh: '一個輸出像素用到的輸入像素。顏色越深，通往該處的路徑越多。空白：從未看到。' } },
      { id: 'l', span: 6, ratio: 1, label: { en: 'Side view of the three layers', zh: '三層的側面圖' }, caption: { en: 'Side view of one row. Lines: which positions each layer reads, from the output (top) down to the input.', zh: '單一列的側面圖。線段表示每層讀取哪些位置，由上方的輸出往下到輸入。' } }
    ],
    controls: [
      { id: 'pre', type: 'select', label: { en: 'Preset', zh: '預設組合' }, value: 'b', options: [{ value: 'a', label: '1, 1, 1' }, { value: 'b', label: '1, 2, 4' }, { value: 'c', label: '2, 2, 2' }, { value: 'd', label: '1, 2, 5' }, { value: 'e', label: '1, 2, 9' }], onChange: function (d) { PRE[d.v.pre].forEach(function (r, i) { d.set('r' + (i + 1), r); }); } },
      { id: 'r1', type: 'range', label: { en: 'Rate of layer 1', zh: '第 1 層擴張率' }, min: 1, max: 9, step: 1, value: 1 },
      { id: 'r2', type: 'range', label: { en: 'Rate of layer 2', zh: '第 2 層擴張率' }, min: 1, max: 9, step: 1, value: 2 },
      { id: 'r3', type: 'range', label: { en: 'Rate of layer 3', zh: '第 3 層擴張率' }, min: 1, max: 9, step: 1, value: 4 }
    ],
    readouts: [{ id: 'f', label: { en: 'Receptive field', zh: '感受野' } }, { id: 'u', label: { en: 'Pixels actually used', zh: '實際用到的像素' } }, { id: 'h', label: { en: 'Holes', zh: '空洞' } }, { id: 'w', label: { en: 'Weights per channel pair', zh: '每對通道的權重數' } }],
    draw: function (d) {
      var v = d.v, r = [v.r1, v.r2, v.r3], c = paths(r), n = c.length, half = (n - 1) / 2, C = d.colors, V = Math.max(9, half + 1), T = 2 * V + 1, p = d.panels.m, k = p.w / T, top = Math.max.apply(null, c), f = CV.cmap('blue'), i, j, used = 0;
      p.ctx.fillStyle = C.paper; p.ctx.fillRect(0, 0, p.w, p.h);
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) { var q = c[i] * c[j]; if (!q) continue; used++; p.ctx.fillStyle = CV.css(f(.3 + .65 * Math.sqrt(q) / top)); p.ctx.fillRect((V - half + i) * k + .5, (V - half + j) * k + .5, k - 1, k - 1); }
      p.ctx.save(); p.ctx.strokeStyle = C.rule; p.ctx.lineWidth = 1; p.ctx.beginPath(); for (i = 0; i <= T; i++) { p.ctx.moveTo(i * k, 0); p.ctx.lineTo(i * k, p.h); p.ctx.moveTo(0, i * k); p.ctx.lineTo(p.w, i * k); } p.ctx.stroke(); p.ctx.strokeStyle = C.c2; p.ctx.lineWidth = 2.5; p.ctx.strokeRect((V - half) * k, (V - half) * k, n * k, n * k); p.ctx.restore();
      p = d.panels.l; var X = function (x) { return p.w * (.5 + x / (2 * V + 2)); }, Y = function (l) { return 26 + (p.h - 62) * l / 3; }, now = { 0: 1 }, names = [{ en: 'output', zh: '輸出' }, { en: 'after layer 2', zh: '第 2 層之後' }, { en: 'after layer 1', zh: '第 1 層之後' }, { en: 'input', zh: '輸入' }];
      for (var l = 0; l < 3; l++) { var nx = {}, rate = r[2 - l]; Object.keys(now).forEach(function (a) { a = +a; [-rate, 0, rate].forEach(function (o) { nx[a + o] = 1; D.line(p.ctx, X(a), Y(l), X(a + o), Y(l + 1), C.ink3, .8); }); }); now = nx; now._ = 0; delete now._; layer(l + 1, now); }
      function layer(l, set) { for (var x = -V; x <= V; x++) if (!set[x]) D.dot(p.ctx, X(x), Y(l), 1.4, C.ruleStrong, false); Object.keys(set).forEach(function (a) { D.dot(p.ctx, X(+a), Y(l), Math.min(4.6, p.w / T * .36), l === 3 ? C.c1 : C.c3, false); }); }
      layer(0, { 0: 1 }); names.forEach(function (t, l) { D.text(p.ctx, t, 4, Y(l) - 9, { size: 12, color: C.ink2, halo: true }); if (l < 3) D.text(p.ctx, { en: 'rate ' + r[2 - l], zh: '擴張率 ' + r[2 - l] }, p.w - 4, (Y(l) + Y(l + 1)) / 2, { size: 12, align: 'right', color: C.c2, halo: true, bold: true }); });
      d.out('f', n + ' × ' + n); d.out('u', used + ' / ' + n * n + ' (' + CV.fix(100 * used / n / n, 0) + '%)'); d.out('h', used === n * n ? { en: 'none', zh: '沒有' } : { en: n * n - used + ' pixels', zh: n * n - used + ' 個像素' }); d.out('w', '3 × 9 = 27');
    }
  });
})();
