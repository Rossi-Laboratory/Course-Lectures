/* Chapter 14, Applications: interactive figures.
   Classical baselines and toy simulations, all computed here. None of them is the method of a cited paper. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', MARK2 = '#5fd0ff';           // marks drawn over pictures, legible on any grey

  /* ───────────────────────────── 1. threshold, base rate and cost ───────────────────────────── */
  var PARTS = 100000;
  /* P(Z > z) for a standard normal variable (Abramowitz and Stegun 7.1.26, error below 1e-7) */
  function tail(z) {
    var x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + .3275911 * x);
    var e = t * (.254829592 + t * (-.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x);
    return z >= 0 ? e / 2 : 1 - e / 2;
  }
  function counts(rate, sep, t) {
    var bad = PARTS * rate, good = PARTS - bad, tp = bad * tail(t - sep), fp = good * tail(t);
    return { tp: tp, fn: bad - tp, fp: fp, tn: good - fp, bad: bad, acc: (tp + good - fp) / PARTS, rec: tp / bad, pre: tp + fp > 1e-9 ? tp / (tp + fp) : 1 };
  }
  /* where rate · ratio · p(s | defect) = (1 − rate) · p(s | good) */
  function cheapest(rate, sep, ratio) { return CV.clamp(sep / 2 + Math.log((1 - rate) / (rate * ratio)) / sep, -3, 8); }
  function whole(x) { return x >= 9.5 ? String(Math.round(x)) : CV.fix(x, 1); }
  reg('apps-threshold', {
    title: { en: 'Where should the alarm threshold be?', zh: '警報閾值該設在哪裡？' },
    try: { en: 'Move the threshold and watch precision and recall trade places. Then make defects ten times rarer without touching anything else.', zh: '移動閾值，觀察精確率與召回率此消彼長。接著只把不良率降為十分之一，其他都不動。' },
    observe: { en: 'Recall does not depend on the defect rate, but precision falls when defects become rarer. Accuracy stays high almost whatever you do, and a system that never raises an alarm often beats the detector on it.', zh: '召回率與不良率無關，精確率卻會隨不良品變少而下降。準確率幾乎無論如何都很高，而且從不發出警報的系統，準確率往往還勝過偵測器。' },
    panels: [
      { id: 'dist', span: 6, ratio: .72, label: { en: 'Score distributions of good and defective parts', zh: '良品與不良品的分數分布' }, caption: { en: 'Each curve has area 1, so the picture hides how rare defects are. Shaded: missed defects (orange) and false alarms (blue).', zh: '兩條曲線的面積都是 1，因此看不出不良品有多稀少。塗色處：漏檢（橘）與誤報（藍）。' } },
      { id: 'cur', span: 6, ratio: .72, label: { en: 'Precision, recall and cost against the threshold', zh: '精確率、召回率與成本隨閾值的變化' }, caption: { en: 'Grey dashed: cost relative to never raising an alarm (clipped at 1).', zh: '灰色虛線：相對於「從不發出警報」的成本（超過 1 的部分截去）。' } }
    ],
    controls: [
      { id: 't', type: 'range', label: { en: 'Threshold on the score', zh: '分數閾值' }, min: -3, max: 8, step: .05, value: 2 },
      { id: 'lr', type: 'range', label: { en: 'Defect rate', zh: '不良率' }, min: -4, max: -.3, step: .1, value: -2, format: function (v) { return CV.fmt(100 * Math.pow(10, v), 2) + '%'; } },
      { id: 's', type: 'range', label: { en: 'Separation of the two groups', zh: '兩群的分離程度' }, min: .5, max: 6, step: .1, value: 3 },
      { id: 'lk', type: 'range', label: { en: 'Cost of a miss / cost of a false alarm', zh: '漏檢成本 ÷ 誤報成本' }, min: 0, max: 3, step: .1, value: 1.7, format: function (v) { return CV.fmt(Math.pow(10, v), 2) + '×'; } },
      { id: 'best', type: 'button', primary: true, label: { en: 'Use the cheapest threshold', zh: '採用成本最低的閾值' }, onClick: function (d) { d.set('t', Math.round(cheapest(Math.pow(10, d.v.lr), d.v.s, Math.pow(10, d.v.lk)) * 20) / 20); } }
    ],
    readouts: [{ id: 'tp', label: { en: 'Defects caught, per 100 000 parts', zh: '抓到的不良品（每 100 000 件）' } }, { id: 'fn', label: { en: 'Defects missed', zh: '漏檢' } }, { id: 'fp', label: { en: 'False alarms', zh: '誤報' } }, { id: 'pre', label: { en: 'Precision', zh: '精確率' } }, { id: 'rec', label: { en: 'Recall', zh: '召回率' } }, { id: 'acc', label: { en: 'Accuracy', zh: '準確率' } }, { id: 'nul', label: { en: 'Accuracy of “always good”', zh: '「全部判為良品」的準確率' } }],
    draw: function (d) {
      var v = d.v, rate = Math.pow(10, v.lr), K = Math.pow(10, v.lk), q = counts(rate, v.s, v.t), lo = -3, hi = 9, xs = [], g = [], b = [], pr = [], rc = [], co = [], i;
      var pdf = function (z) { return Math.exp(-z * z / 2) / 2.5066283; };
      for (i = 0; i <= 240; i++) { var x = lo + (hi - lo) * i / 240, k = counts(rate, v.s, x); xs.push(x); g.push(pdf(x)); b.push(pdf(x - v.s)); pr.push(k.pre); rc.push(k.rec); co.push(Math.min(1, (k.fn * K + k.fp) / (k.bad * K))); }
      var fa = [xs.filter(function (x) { return x >= v.t; }), 0], mi = [xs.filter(function (x) { return x <= v.t; }), 0]; fa[1] = fa[0].map(pdf); mi[1] = mi[0].map(function (x) { return pdf(x - v.s); });
      var p = d.panels.dist;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [lo, hi], ylim: [0, .45], yticks: [], xlabel: { en: 'defect score', zh: '缺陷分數' }, series: [
        { type: 'area', x: fa[0], y: fa[1], color: d.colors.c1 }, { type: 'area', x: mi[0], y: mi[1], color: d.colors.c2 },
        { type: 'line', x: xs, y: g, color: d.colors.c1, label: { en: 'good', zh: '良品' } }, { type: 'line', x: xs, y: b, color: d.colors.c2, dash: true, label: { en: 'defective', zh: '不良品' } }, { type: 'vline', x: v.t, color: d.colors.ink, width: 2 }] });
      p = d.panels.cur;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [lo, hi], ylim: [0, 1.02], yticks: [0, .25, .5, .75, 1], xlabel: { en: 'threshold', zh: '閾值' }, series: [
        { type: 'line', x: xs, y: co, color: d.colors.ink3, dash: true, width: 1.5, label: { en: 'cost', zh: '成本' } }, { type: 'line', x: xs, y: pr, color: d.colors.c3, label: { en: 'precision', zh: '精確率' } }, { type: 'line', x: xs, y: rc, color: d.colors.c2, label: { en: 'recall', zh: '召回率' } }, { type: 'vline', x: v.t, color: d.colors.ink, width: 2 }] });
      var pc = function (z) { return CV.fix(100 * z, 2) + '%'; };
      d.out('tp', whole(q.tp)); d.out('fn', whole(q.fn)); d.out('fp', whole(q.fp)); d.out('pre', pc(q.pre)); d.out('rec', pc(q.rec)); d.out('acc', pc(q.acc)); d.out('nul', pc(1 - rate));
    }
  });

  /* ───────────────────────────── 2. moiré from sampling, and a notch filter ───────────────────────────── */
  var M = 128, FILL = .5, DEPTH = .35, LEVEL = 150, MURA = .08;
  var COS = [], SIN = []; for (var tw = 0; tw < M / 2; tw++) { COS.push(Math.cos(2 * Math.PI * tw / M)); SIN.push(Math.sin(2 * Math.PI * tw / M)); }
  function fft(re, im, inverse) {                    // radix 2, in place, length a power of two
    var n = re.length, i, j = 0, k, t;
    for (i = 1; i < n; i++) { for (k = n >> 1; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (var len = 2; len <= n; len <<= 1) for (i = 0; i < n; i += len) for (k = 0; k < len / 2; k++) {
      var a = k * M / len, c = COS[a], s = inverse ? SIN[a] : -SIN[a], u = i + k, w = u + len / 2, x = re[w] * c - im[w] * s, y = re[w] * s + im[w] * c;
      re[w] = re[u] - x; im[w] = im[u] - y; re[u] += x; im[u] += y;
    }
    if (inverse) for (i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  function fft2(re, im, inverse) {
    var r = new Float64Array(M), q = new Float64Array(M), x, y;
    for (y = 0; y < M; y++) { fft(re.subarray(y * M, y * M + M), im.subarray(y * M, y * M + M), inverse); }
    for (x = 0; x < M; x++) { for (y = 0; y < M; y++) { r[y] = re[y * M + x]; q[y] = im[y * M + x]; } fft(r, q, inverse); for (y = 0; y < M; y++) { re[y * M + x] = r[y]; im[y * M + x] = q[y]; } }
  }
  function sinc(x) { return Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x); }
  var muraShape = CV.img(M, M, function (x, y) { return Math.exp(-(Math.pow(x - 76, 2) + Math.pow(y - 56, 2)) / (2 * 11 * 11)); });
  /* A panel of pitch `pitch` camera pixels seen by a camera whose pixels are light-sensitive over half their width. */
  function photograph(pitch, deg, bend) {
    var f = 1 / pitch, a = deg * Math.PI / 180, f1 = [f * Math.cos(a), f * Math.sin(a)], f2 = [-f1[1], f1[0]], r = CV.rng(7);
    var A = DEPTH * sinc(FILL * f1[0]) * sinc(FILL * f1[1]), clean = CV.map(muraShape, function (m) { return LEVEL * (1 - MURA * m); });
    var im = CV.img(M, M, function (x, y) {
      var X = x - 64, Y = y - 64, k = 1 + bend * (X * X + Y * Y) / 4096; X *= k; Y *= k;
      return clean.d[y * M + x] * (1 + A * Math.cos(2 * Math.PI * (f1[0] * X + f1[1] * Y))) * (1 + A * Math.cos(2 * Math.PI * (f2[0] * X + f2[1] * Y))) + r.normal(0, 1);
    });
    var al = function (g) { return [g[0] - Math.round(g[0]), g[1] - Math.round(g[1])]; };
    return { im: im, clean: clean, b1: al(f1), b2: al(f2) };
  }
  function notches(s) { var a = s.b1, b = s.b2, L = [a, b, [a[0] + b[0], a[1] + b[1]], [a[0] - b[0], a[1] - b[1]]]; return L.concat(L.map(function (q) { return [-q[0], -q[1]]; })); }
  function notch(im, at, R) {
    var re = Float64Array.from(im.d), q = new Float64Array(M * M), x, y, mag = CV.img(M, M); fft2(re, q);
    for (y = 0; y < M; y++) for (x = 0; x < M; x++) {
      var i = y * M + x, u = x < 64 ? x : x - M, v = y < 64 ? y : y - M, H = 1;
      mag.d[((v + 64) % M) * M + (u + 64) % M] = Math.log10(1 + Math.hypot(re[i], q[i]) / M);
      if (R && (u || v)) at.forEach(function (n) { var dx = u - n[0] * M, dy = v - n[1] * M, e = (dx * dx + dy * dy) / (2 * R * R / 4); if (e < 30) H *= 1 - Math.exp(-e); });
      re[i] *= H; q[i] *= H;
    }
    fft2(re, q, true); return { out: CV.map(im, function (_, i) { return re[i]; }), mag: mag };
  }
  function rms(a, b) { var s = 0; for (var i = 0; i < a.d.length; i++) s += Math.pow(a.d[i] - b.d[i], 2); return Math.sqrt(s / a.d.length); }
  function muraLeft(im) { var m = CV.stats(muraShape).mean, g = CV.stats(im).mean, a = 0, b = 0; for (var i = 0; i < im.d.length; i++) { a += (im.d[i] - g) * (muraShape.d[i] - m); b += Math.pow(muraShape.d[i] - m, 2); } return -a / b / (LEVEL * MURA); }
  reg('apps-moire', {
    title: { en: 'Photograph a display, then remove the stripes', zh: '拍攝顯示器，再去除條紋' },
    try: { en: 'Find the dark smudge in the filtered picture. Then move the panel pitch towards 1.00 and watch both the fringes and the smudge. Finally go back to 0.94 and add lens distortion.', zh: '先在濾波後的影像中找出暗斑。接著把面板間距往 1.00 移動，觀察條紋與暗斑。最後調回 0.94，再加上鏡頭畸變。' },
    observe: { en: 'With distinct peaks the notches remove the fringes and keep the smudge. Near pitch 1.00 the fringes become as wide as the smudge, the notches reach the centre of the spectrum, and the smudge is erased as well. Distortion spreads each peak, so narrow notches leave fringes behind.', zh: '頻譜上的峰分明時，陷波能去除條紋並保留暗斑。間距接近 1.00 時，條紋變得和暗斑一樣寬，陷波伸進頻譜中央，暗斑也一併被抹去。畸變會把每個峰攤開，窄的陷波因此留下條紋。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Camera image', zh: '相機影像' }, caption: { en: '1. What the camera records.', zh: '1. 相機記錄到的影像。' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'Spectrum with notch positions', zh: '頻譜與陷波位置' }, caption: { en: '2. Magnitude spectrum, zero frequency in the centre. Circles: notches at the predicted beat frequencies.', zh: '2. 頻譜強度，零頻率在中央。圓圈：依預測拍頻放置的陷波。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'Filtered image', zh: '濾波後影像' }, caption: { en: '3. After the notch filter, contrast stretched. The errors exclude a border of 14 pixels, where the Fourier transform leaves ripples.', zh: '3. 陷波濾波之後（已拉伸對比）。計算誤差時不含外圍 14 個像素，因為傅立葉轉換會在邊界留下漣波。' } }
    ],
    controls: [
      { id: 'p', type: 'range', label: { en: 'Panel pitch, in camera pixels', zh: '面板間距（以相機像素計）' }, min: .85, max: 1.15, step: .005, value: .94, format: function (v) { return CV.fix(v, 3); } },
      { id: 'r', type: 'range', label: { en: 'Camera rotation', zh: '相機旋轉' }, min: 0, max: 8, step: .5, value: 1, unit: '°' },
      { id: 'k', type: 'range', label: { en: 'Lens distortion', zh: '鏡頭畸變' }, min: 0, max: .03, step: .001, value: 0, format: function (v) { return CV.fix(100 * v, 1) + '%'; } },
      { id: 'n', type: 'range', label: { en: 'Notch radius', zh: '陷波半徑' }, min: 0, max: 14, step: .5, value: 4 }
    ],
    readouts: [{ id: 'T', label: { en: 'Predicted fringe period', zh: '預測的條紋週期' } }, { id: 'e0', label: { en: 'Error before, grey levels RMS', zh: '濾波前誤差（灰階 RMS）' } }, { id: 'e1', label: { en: 'Error after', zh: '濾波後誤差' } }, { id: 'm', label: { en: 'Smudge contrast kept', zh: '保留的暗斑對比' } }],
    draw: function (d) {
      var v = d.v, s = d.memo('s', [v.p, v.r, v.k], function () { return photograph(v.p, v.r, v.k); }), at = notches(s), o = d.memo('o', [s, v.n], function () { return notch(s.im, at, v.n); });
      var show = { min: 70, max: 215 }, p = d.panels.a; D.image(p.ctx, s.im, 0, 0, p.w, p.h, show);
      p = d.panels.c; D.image(p.ctx, o.out, 0, 0, p.w, p.h, { min: 115, max: 170 });
      p = d.panels.b; D.image(p.ctx, o.mag, 0, 0, p.w, p.h, { min: 0, max: 2.6 }); var k = p.w / M;
      if (v.n) at.forEach(function (n) { D.ring(p.ctx, (64.5 + n[0] * M) * k, (64.5 + n[1] * M) * k, Math.max(3, v.n * k), MARK, 1.6); });
      var b = Math.hypot(s.b1[0], s.b1[1]); d.out('T', b < 1 / 400 ? { en: 'longer than the image', zh: '比整張影像還長' } : CV.fix(1 / b, 1) + ' px'); var mid = function (i) { return CV.crop(i, 14, 14, 100, 100); }; d.out('e0', rms(mid(s.im), mid(s.clean))); d.out('e1', rms(mid(o.out), mid(s.clean))); d.out('m', Math.round(100 * muraLeft(o.out)) + '%');
    }
  });

  /* ───────────────────────────── 3. unbalanced wafer maps ───────────────────────────── */
  var G = 24, CLS = [{ en: 'centre', zh: '中心' }, { en: 'donut', zh: '甜甜圈' }, { en: 'edge-loc', zh: '邊緣局部' }, { en: 'edge-ring', zh: '邊緣環' }, { en: 'scratch', zh: '刮痕' }], HAVE = [90, 8, 100, 200, 12];
  var DIE = []; for (var gy = 0; gy < G; gy++) for (var gx = 0; gx < G; gx++) { var rx = (gx - 11.5) / 12, ry = (gy - 11.5) / 12, rr = Math.hypot(rx, ry); if (rr <= 1) DIE.push([gx, gy, rx, ry, rr, Math.atan2(ry, rx)]); }
  /* fixed per die: ring 0 to 4, outer sector 0 to 7 or -1; and where each die lands under the 8 turns and mirrorings */
  var ND = DIE.length, RING = [], SECT = [], INR = [0, 0, 0, 0, 0], INS = [0, 0, 0, 0, 0, 0, 0, 0], SITE = [], TURN = [];
  DIE.forEach(function (q, i) { var k = Math.min(4, Math.floor(q[4] * 5)), t = q[4] > .72 ? Math.floor((q[5] + Math.PI) / (2 * Math.PI) * 8) % 8 : -1; RING.push(k); INR[k]++; SECT.push(t); if (t >= 0) INS[t]++; SITE[q[1] * G + q[0]] = i; });
  for (var tn = 0; tn < 8; tn++) TURN.push(DIE.map(function (q) { var x = tn > 3 ? G - 1 - q[0] : q[0], y = q[1], k, z; for (k = 0; k < tn % 4; k++) { z = x; x = G - 1 - y; y = z; } return SITE[y * G + x]; }));
  /* one failing-die map: 1 = failed, 0 = passed */
  function waferMap(c, r) {
    var a = r.range(-Math.PI, Math.PI), cx = r.normal(0, .12), cy = r.normal(0, .12), sz = r.range(.75, 1.25), p = r.range(.45, .8), off = r.range(-.5, .5), wd = Math.cos(r.range(.5, .9)), bg = r.range(.03, .14), ca = Math.cos(a), sa = Math.sin(a), m = new Uint8Array(ND);
    for (var i = 0; i < ND; i++) {
      var q = DIE[i], x = q[2], y = q[3], h, u = (x - cx) * (x - cx) + (y - cy) * (y - cy), s = x * ca + y * sa;
      if (c === 0) h = u < .1089 * sz * sz; else if (c === 1) h = u > .0576 * sz * sz && u < .3136 * sz * sz; else if (c === 2) h = q[4] > .72 && s > wd * q[4]; else if (c === 3) h = q[4] > .84;
      else h = Math.abs(y * ca - x * sa - off - .25 * s * s) < .06 && Math.abs(s) < .75 * sz;
      m[i] = r() < (h ? p : bg) ? 1 : 0;
    }
    return m;
  }
  /* 9 numbers per map: share of failures in five rings, strongest and weakest of eight outer sectors, spread along and across the main axis */
  function features(m) {
    var f = [0, 0, 0, 0, 0], sf = [0, 0, 0, 0, 0, 0, 0, 0], T = 0, X = 0, Y = 0, xx = 0, xy = 0, yy = 0, i, hi = 0, lo = 1;
    for (i = 0; i < ND; i++) if (m[i]) { var q = DIE[i], x = q[2], y = q[3]; f[RING[i]]++; if (SECT[i] >= 0) sf[SECT[i]]++; T++; X += x; Y += y; xx += x * x; xy += x * y; yy += y * y; }
    T = T || 1; var e = CV.eig2(xx / T - X * X / T / T, xy / T - X * Y / T / T, yy / T - Y * Y / T / T);
    for (i = 0; i < 5; i++) f[i] /= INR[i]; for (i = 0; i < 8; i++) { var v = sf[i] / INS[i]; if (v > hi) hi = v; if (v < lo) lo = v; }
    f.push(hi, lo, Math.sqrt(e.l1), Math.sqrt(Math.max(0, e.l2))); return f;
  }
  /* linear classifier fitted by ridge least squares to one-hot targets; the sums A and B are kept, so extra maps only add to them */
  var NF = 10, NC = 5;
  function sums(set, old) { var A = old ? old.A.slice() : new Float64Array(NF * NF), B = old ? old.B.slice() : new Float64Array(NF * NC); set.forEach(function (s) { var f = s.f, j, k; for (j = 0; j < NF; j++) { var a = j < 9 ? f[j] : 1; B[j * NC + s.c] += a; for (k = 0; k < NF; k++) A[j * NF + k] += a * (k < 9 ? f[k] : 1); } }); return { A: A, B: B }; }
  function fit(q) {
    var n = q.A[NF * NF - 1], M = [], i, j, k; for (i = 0; i < NF; i++) { M.push([]); for (j = 0; j < NF; j++) M[i].push(q.A[i * NF + j] + (i === j && i < 9 ? 1e-4 * n : 0)); }
    var W = []; for (k = 0; k < NC; k++) { var b = []; for (i = 0; i < NF; i++) b.push(q.B[i * NC + k]); W.push(CV.mat.solve(M, b)); }
    return function (f) { var best = 0, top = -Infinity; for (var c = 0; c < NC; c++) { var w = W[c], v = w[9]; for (var k = 0; k < 9; k++) v += w[k] * f[k]; if (v > top) { top = v; best = c; } } return best; };
  }
  /* an extra map: a real one, turned, mirrored, and with 2% of the dies flipped */
  function vary(m, r) { var t = TURN[r.int(0, 3) + (r() < .5 ? 4 : 0)], o = new Uint8Array(ND); for (var i = 0; i < ND; i++) { var v = m[t[i]]; o[i] = r() < .02 ? 1 - v : v; } return o; }
  function maps(n, r) { var o = []; n.forEach(function (k, c) { for (var i = 0; i < k; i++) { var m = waferMap(c, r); o.push({ c: c, m: m, f: features(m) }); } }); return o; }
  function recall(net, set) { var h = [0, 0, 0, 0, 0], n = [0, 0, 0, 0, 0]; set.forEach(function (s) { n[s.c]++; if (net(s.f) === s.c) h[s.c]++; }); return h.map(function (v, i) { return v / n[i]; }); }
  function world(seed) { var r = CV.rng(100 + seed); return { real: maps(HAVE, r), val: maps([30, 30, 30, 30, 30], r), test: maps([60, 60, 60, 60, 60], r) }; }
  function study(w, mode, seed) {
    var r = CV.rng(900 + seed), add = [0, 0, 0, 0, 0], q = sums(w.real), own = CLS.map(function (_, c) { return w.real.filter(function (s) { return s.c === c; }); });
    var grow = function (c, k) { var more = []; for (var i = 0; i < k; i++) more.push({ c: c, f: features(vary(own[c][r.int(0, own[c].length - 1)].m, r)) }); q = sums(more, q); add[c] += k; };
    if (mode === 'equal') HAVE.forEach(function (k, c) { grow(c, 200 - k); });
    var net = fit(q);
    if (mode === 'adapt') for (var round = 0; round < 3; round++) { var a = recall(net, w.val), t = 0; a.forEach(function (v) { t += 1 - v; }); if (!t) break; a.forEach(function (v, c) { grow(c, Math.round(110 * (1 - v) / t)); }); net = fit(q); }
    return { recall: recall(net, w.test), add: add };
  }
  function drawWafer(ctx, m, x, y, s, C) { var k = s / G; ctx.save(); DIE.forEach(function (q, i) { ctx.fillStyle = m[i] ? C.c2 : C.c1Soft; ctx.fillRect(x + q[0] * k + .3, y + q[1] * k + .3, k - .6, k - .6); }); ctx.restore(); }
  reg('apps-wafer', {
    title: { en: 'Train on unbalanced wafer maps', zh: '用不平衡的晶圓圖訓練' },
    try: { en: 'Compare the three training sets. Then press “New wafers” a few times: does the gain survive another draw of the data?', zh: '比較三種訓練集。接著多按幾次「換一批晶圓」：換了資料之後，改善還在嗎？' },
    observe: { en: 'Trained on the maps as collected, the classifier misses about half of the donuts and most of the scratches, the two rare kinds. Both ways of adding maps raise them clearly and cost the common “centre” kind about ten points. Adding maps only where recall is low gives about the same mean with little more than half as many extra maps.', zh: '用原始資料訓練時，分類器會漏掉約一半的甜甜圈與大部分的刮痕，這兩種正是稀少的圖樣。兩種補充方式都明顯提升它們，但常見的「中心」會損失約 10 個百分點。只在召回率低的地方補充，用略多於一半的補充張數就能得到差不多的平均值。' },
    panels: [
      { id: 'w', span: 6, ratio: .72, label: { en: 'Synthetic wafer maps of five kinds', zh: '五種合成晶圓圖' }, caption: { en: 'One training map of each kind. Orange: failed die.', zh: '每種各一張訓練用晶圓圖。橘色：失效晶粒。' } },
      { id: 'r', span: 6, ratio: .72, label: { en: 'Recall of each kind on test wafers', zh: '各種圖樣在測試晶圓上的召回率' }, caption: { en: 'Recall on 60 new maps per kind. Outlined bars: training set as collected.', zh: '每種 60 張新晶圓圖的召回率。空心長條：使用原始訓練集。' } }
    ],
    controls: [
      { id: 'mode', type: 'select', label: { en: 'Training set', zh: '訓練集' }, value: 'raw', options: [{ value: 'raw', label: { en: 'As collected', zh: '原始資料' } }, { value: 'equal', label: { en: 'Extra maps until all kinds are equal', zh: '補到每種數量相同' } }, { value: 'adapt', label: { en: 'Extra maps where recall is low', zh: '召回率低的種類多補' } }] },
      { id: 'new', type: 'button', label: { en: 'New wafers', zh: '換一批晶圓' }, onClick: function (d) { d.state.seed = (d.state.seed || 0) + 1; d.redraw(); } }
    ],
    readouts: [{ id: 'n', label: { en: 'Extra maps per kind', zh: '每種補充的張數' } }, { id: 'mean', label: { en: 'Mean recall over kinds', zh: '各種類的平均召回率' } }, { id: 'min', label: { en: 'Worst kind', zh: '最差的種類' } }],
    draw: function (d) {
      var seed = d.state.seed || 0, w = d.memo('w', [seed], function () { return world(seed); }), base = d.memo('base', [seed], function () { return study(w, 'raw', seed); }), now = d.memo('now', [seed, d.v.mode], function () { return d.v.mode === 'raw' ? base : study(w, d.v.mode, seed); });
      var p = d.panels.w, s = Math.min(p.w / 3 - 12, (p.h - 44) / 2 - 8);
      CLS.forEach(function (c, i) { var row = i < 3 ? 0 : 1, n = row ? 2 : 3, x = p.w / n * (i - 3 * row + .5) - s / 2, y = row * (p.h / 2) + 2; drawWafer(p.ctx, w.real.filter(function (q) { return q.c === i; })[0].m, x, y, s, d.colors); D.text(p.ctx, d.t(c) + ' · ' + HAVE[i], x + s / 2, y + s + 15, { align: 'center', size: 13, color: d.colors.ink2 }); });
      p = d.panels.r; var idx = [0, 1, 2, 3, 4], pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, 4.6], ylim: [0, 1.04], yticks: [0, .25, .5, .75, 1], xticks: idx, xfmt: function (i) { return d.t(CLS[i]); }, series: [{ type: 'bar', x: idx, y: now.recall, width: .55, color: d.colors.c1 }] }), c = p.ctx;
      c.save(); c.strokeStyle = d.colors.ink; c.lineWidth = 1.6; idx.forEach(function (i) { var a = pl.X(i - .36), b = pl.X(i + .36); c.strokeRect(a, pl.Y(base.recall[i]), b - a, pl.Y(0) - pl.Y(base.recall[i])); }); c.restore();
      var mn = Math.min.apply(null, now.recall); d.out('n', now.add.join(' / ')); d.out('mean', CV.fix(100 * now.recall.reduce(function (a, b) { return a + b; }) / 5, 1) + '%'); d.out('min', d.t(CLS[now.recall.indexOf(mn)]) + ', ' + Math.round(100 * mn) + '%');
    }
  });

  /* ───────────────────────────── 4. die-to-database: align, then compare ───────────────────────────── */
  var L = 128, F = 88, O = 20, RANGE = 12, TRUE = [6, -4];
  var LAYOUT = {
    mixed: [[8, 6, 8, 70], [24, 6, 8, 46], [24, 62, 8, 60], [40, 20, 44, 8], [40, 36, 30, 8], [40, 52, 60, 8], [78, 36, 40, 8], [40, 68, 8, 54], [56, 68, 8, 40], [72, 76, 46, 8], [72, 92, 30, 8], [72, 108, 46, 8], [92, 4, 8, 26], [108, 4, 8, 58], [8, 84, 8, 38]],
    lines: [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return [4 + 16 * i, 0, 8, 128]; })
  };
  var FAULT = { mixed: { bridge: [56, 58, 6, 12], open: [74, 75, 6, 10] }, lines: { bridge: [58, 60, 12, 6], open: [83, 75, 10, 6] } };
  function paint(rects, extra, hole) { var In = function (r, x, y) { return x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]; }; return CV.img(L, L, function (x, y) { if (hole && In(hole, x, y)) return 0; if (extra && In(extra, x, y)) return 1; return rects.some(function (r) { return In(r, x, y); }) ? 1 : 0; }); }
  /* outline of a pattern as a thin bright band, 0 to 1 */
  function outline(im) { var g = CV.sobel(CV.blur(im, .9), 1 / 8), m = CV.stats(g.mag).max || 1; return CV.map(g.mag, function (v) { return v / m; }); }
  function sem(kind, fault, contrast, noise) {
    var f = FAULT[kind], im = paint(LAYOUT[kind], fault === 'bridge' || fault === 'both' ? f.bridge : null, fault === 'open' || fault === 'both' ? f.open : null);
    im = CV.map(CV.blur(im, 1.7), function (v) { return v > .5 ? 1 : 0; });                       // corners print round
    var e = outline(im), s = CV.blur(im, .8), r = CV.rng(11), all = CV.map(s, function (v, i) { return CV.clamp(95 + contrast * (v - .5) + 95 * e.d[i] + r.normal(0, noise), 0, 255); });
    return CV.crop(all, O + TRUE[0], O + TRUE[1], F, F);
  }
  /* normalised cross-correlation of the SEM field with the reference for every shift; every second pixel */
  function scores(field, ref) {
    var n = 2 * RANGE + 1, a = [], m = 0, q = 0, x, y; for (y = 0; y < F; y += 2) for (x = 0; x < F; x += 2) a.push(field.d[y * F + x]);
    a.forEach(function (v) { m += v / a.length; }); a = a.map(function (v) { q += (v - m) * (v - m); return v - m; });
    return CV.img(n, n, function (i, j) { var ox = O + i - RANGE, oy = O + j - RANGE, k = 0, s = 0, t = 0, u = 0; for (var y = 0; y < F; y += 2) for (var x = 0; x < F; x += 2) { var b = ref.d[(y + oy) * L + x + ox]; s += b; t += b * b; u += a[k++] * b; } return u / Math.sqrt(q * Math.max(1e-9, t - s * s / a.length)); });
  }
  /* what the layout predicts at this shift, with brightness fitted by least squares, and what is left over */
  function residual(field, cad, edge, dx, dy) {
    var A = CV.mat.zeros(3), b = [0, 0, 0], f = CV.blur(field, 1), c = CV.crop(cad, O + dx, O + dy, F, F), e = CV.crop(edge, O + dx, O + dy, F, F), i, j, k;
    for (i = 0; i < F * F; i++) { var v = [1, c.d[i], e.d[i]]; for (j = 0; j < 3; j++) { b[j] += v[j] * f.d[i]; for (k = 0; k < 3; k++) A[j][k] += v[j] * v[k]; } }
    var w = CV.mat.solve(A, b) || [0, 0, 0]; return CV.map(f, function (z, i) { return z - w[0] - w[1] * c.d[i] - w[2] * e.d[i]; });
  }
  function flags(res) { var hot = CV.threshold(CV.blur(CV.map(res, Math.abs), 1.5), 16), c = CV.components(hot, true), box = [], i; for (i = 0; i < F * F; i++) { var k = c.labels.d[i]; if (!k) continue; var x = i % F, y = (i - x) / F, b = box[k] = box[k] || [x, y, x, y, 0]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); b[4]++; } return box.filter(function (b) { return b && b[4] >= 14; }); }
  function refs(kind) { var cad = CV.blur(paint(LAYOUT[kind]), .8); return { cad: cad, edge: CV.blur(outline(paint(LAYOUT[kind])), 1), pure: paint(LAYOUT[kind]) }; }
  function peak(S) { var i = 0; S.d.forEach(function (v, k) { if (v > S.d[i]) i = k; }); return [i % S.w - RANGE, Math.floor(i / S.w) - RANGE, S.d[i]]; }
  reg('apps-align', {
    title: { en: 'Compare an SEM image with its layout', zh: '比對 SEM 影像與設計佈局' },
    try: { en: 'Look at the difference map first, then press “Move to the best score”. Next, match with the filled layout instead and press the button again. Finally choose the layout with straight lines only.', zh: '先看差異圖，再按「移到最高分位置」。接著改用填滿的佈局匹配，再按一次按鈕。最後把佈局換成「只有直線」。' },
    observe: { en: 'Misaligned by a few pixels, every edge lights up and the two real defects are lost among them. Aligned, only the defects remain. The filled layout does not look like the SEM image, and its best score sits at a wrong shift. With straight lines only, many shifts score equally well, so the position cannot be determined.', zh: '只要差幾個像素，所有邊緣都會亮起，兩個真正的缺陷淹沒其中；對齊之後只剩下缺陷。填滿的佈局和 SEM 影像長得不像，最高分落在錯誤的位移。若只有直線，許多位移的分數都一樣高，位置無法確定。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Simulated SEM image with layout outline', zh: '模擬 SEM 影像與佈局輪廓' }, caption: { en: '1. Simulated SEM image. Yellow: layout edges at the chosen shift.', zh: '1. 模擬 SEM 影像。黃色：目前位移下的佈局邊緣。' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'Matching score for every shift', zh: '每個位移的匹配分數' }, caption: { en: '2. Score for every shift, white = best. Yellow: chosen shift. Blue: best score.', zh: '2. 每個位移的分數，越白越高。黃：目前位移。藍：最高分。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'Difference from the layout', zh: '與佈局的差異' }, caption: { en: '3. SEM minus what the layout predicts. Boxes: flagged regions.', zh: '3. SEM 減去依佈局預測的影像。方框：被標記的區域。' } }
    ],
    controls: [
      { id: 'go', type: 'button', primary: true, label: { en: 'Move to the best score', zh: '移到最高分位置' }, onClick: function (d) { if (d.state.best) { d.set('dx', d.state.best[0]); d.set('dy', d.state.best[1]); } } },
      { id: 'dx', type: 'range', label: { en: 'Shift right', zh: '向右位移' }, min: -RANGE, max: RANGE, step: 1, value: 0, unit: ' px' },
      { id: 'dy', type: 'range', label: { en: 'Shift down', zh: '向下位移' }, min: -RANGE, max: RANGE, step: 1, value: 0, unit: ' px' },
      { id: 'm', type: 'select', label: { en: 'Match the SEM image with', zh: '用什麼與 SEM 影像匹配' }, value: 'edge', options: [{ value: 'edge', label: { en: 'the layout drawn as edges', zh: '畫成邊緣的佈局' } }, { value: 'raw', label: { en: 'the filled layout', zh: '填滿的佈局' } }] },
      { id: 'f', type: 'select', label: { en: 'Defect', zh: '缺陷' }, value: 'both', options: [{ value: 'none', label: { en: 'none', zh: '無' } }, { value: 'bridge', label: { en: 'bridge (short)', zh: '橋接（短路）' } }, { value: 'open', label: { en: 'gap (open)', zh: '斷線（開路）' } }, { value: 'both', label: { en: 'both', zh: '兩者' } }] },
      { id: 'k', type: 'select', label: { en: 'Layout', zh: '佈局' }, value: 'mixed', options: [{ value: 'mixed', label: { en: 'mixed wiring', zh: '混合走線' } }, { value: 'lines', label: { en: 'straight lines only', zh: '只有直線' } }] },
      { id: 'c', type: 'range', label: { en: 'Brightness of lines minus spaces', zh: '線條與間隙的亮度差' }, min: -60, max: 60, step: 10, value: -20 },
      { id: 'n', type: 'range', label: { en: 'Noise', zh: '雜訊' }, min: 0, max: 60, step: 5, value: 20 }
    ],
    readouts: [{ id: 'best', label: { en: 'Best score at shift', zh: '最高分的位移' } }, { id: 'sc', label: { en: 'Best score', zh: '最高分數' } }, { id: 'tr', label: { en: 'True shift', zh: '真實位移' } }, { id: 'res', label: { en: 'Difference, grey levels RMS', zh: '差異（灰階 RMS）' } }, { id: 'fl', label: { en: 'Flagged area', zh: '標記面積' } }],
    draw: function (d) {
      var v = d.v, R = d.memo('R', [v.k], function () { return refs(v.k); }), im = d.memo('im', [v.k, v.f, v.c, v.n], function () { return sem(v.k, v.f, v.c, v.n); });
      var S = d.memo('S', [im, R, v.m], function () { return scores(CV.blur(im, 1), v.m === 'raw' ? R.cad : R.edge); }), b = d.state.best = peak(S), res = d.memo('res', [im, R, v.dx, v.dy], function () { return residual(im, R.cad, R.edge, v.dx, v.dy); }), fl = d.memo('fl', [res], function () { return flags(res); });
      var p = d.panels.a, k = p.w / F, c = p.ctx, x, y, at = function (x, y) { return R.pure.d[(y + O + v.dy) * L + x + O + v.dx]; }; D.image(c, im, 0, 0, p.w, p.h, { min: 0, max: 255 });
      c.save(); c.strokeStyle = MARK; c.lineWidth = 1.5; c.beginPath(); for (y = 0; y < F; y++) for (x = 0; x < F; x++) { if (x && at(x, y) !== at(x - 1, y)) { c.moveTo(x * k, y * k); c.lineTo(x * k, (y + 1) * k); } if (y && at(x, y) !== at(x, y - 1)) { c.moveTo(x * k, y * k); c.lineTo((x + 1) * k, y * k); } } c.stroke(); c.restore();
      p = d.panels.b; D.image(p.ctx, S, 0, 0, p.w, p.h, { range: 'auto' }); k = p.w / S.w; D.ring(p.ctx, (b[0] + RANGE + .5) * k, (b[1] + RANGE + .5) * k, 10, MARK2, 2.5); D.dot(p.ctx, (v.dx + RANGE + .5) * k, (v.dy + RANGE + .5) * k, 5, MARK);
      p = d.panels.c; k = p.w / F; D.image(p.ctx, res, 0, 0, p.w, p.h, { min: -70, max: 70, cmap: 'div' }); fl.forEach(function (q) { D.rect(p.ctx, q[0] * k - 3, q[1] * k - 3, (q[2] - q[0] + 1) * k + 6, (q[3] - q[1] + 1) * k + 6, MARK, 2); });
      var sg = function (q) { return '(' + q[0] + ', ' + q[1] + ')'; }, e = 0; res.d.forEach(function (z) { e += z * z; });
      d.out('best', sg(b)); d.out('sc', CV.fix(b[2], 2)); d.out('tr', sg(TRUE)); d.out('res', Math.sqrt(e / F / F)); var area = 0; fl.forEach(function (q) { area += q[4]; }); d.out('fl', CV.fix(100 * area / F / F, 1) + '%');
    }
  });

  /* ───────────────────────────── 5. run-to-run control ───────────────────────────── */
  var RUNS = 120;
  /* overlay y = disturbance + ξ·u + noise; the controller believes ξ = 1 */
  function loop(v, lam, seed) {
    var r = CV.rng(seed), d = 0, y = [], u = [], raw = [], est = [], t, s = 0, q = 0;
    for (t = 0; t < RUNS; t++) {
      var a = v.dr * t + (v.st && t >= 60 ? 6 : 0) + r.normal(0, v.sd), k = t - 1 - v.L;
      if (k >= 0) d = lam * (y[k] - u[k]) + (1 - lam) * d;
      u.push(-d); raw.push(a); y.push(a + v.g * u[t]); est.push(d); s += a * a; q += y[t] * y[t];
    }
    return { y: y, u: u, raw: raw, rmsRaw: Math.sqrt(s / RUNS), rms: Math.sqrt(q / RUNS) };
  }
  function average(v, lam) { var s = 0; for (var i = 0; i < 30; i++) s += Math.pow(loop(v, lam, 500 + i).rms, 2); return Math.sqrt(s / 30); }
  reg('apps-ewma', {
    title: { en: 'Steer a drifting process', zh: '控制一個會漂移的製程' },
    try: { en: 'Move λ to 0.05 and then to 1. Next set the drift to 0. Finally set the gain ratio to 2.4 and raise λ slowly.', zh: '把 λ 調到 0.05，再調到 1。接著把漂移設為 0。最後把增益比設為 2.4，再慢慢提高 λ。' },
    observe: { en: 'A small λ lags behind the drift, a large λ passes the noise on to the next run, and the best value lies between. Without drift the best λ is 0: every correction only adds noise. If the process reacts 2.4 times as strongly as assumed, a λ near 1 makes the error grow from run to run.', zh: 'λ 太小會跟不上漂移，λ 太大會把雜訊帶到下一批，最佳值介於兩者之間。沒有漂移時，最佳的 λ 是 0：任何修正都只會增加雜訊。若製程的反應是假設值的 2.4 倍，λ 接近 1 時誤差會一批比一批大。' },
    panels: [
      { id: 'a', span: 7, ratio: .62, label: { en: 'Overlay error of each run with and without control', zh: '有無控制時每一批的疊對誤差' }, caption: { en: 'One simulated sequence of 120 runs. Target: 0 nm.', zh: '一段 120 批的模擬。目標：0 nm。' } },
      { id: 'b', span: 5, ratio: .87, label: { en: 'RMS error against the weight', zh: 'RMS 誤差隨權重的變化' }, caption: { en: 'RMS overlay error for every λ, averaged over 30 simulated sequences.', zh: '各個 λ 的 RMS 疊對誤差，取 30 段模擬的平均。' } }
    ],
    controls: [
      { id: 'l', type: 'range', label: { en: 'Weight λ', zh: '權重 λ' }, min: 0, max: 1, step: .05, value: .3 },
      { id: 'dr', type: 'range', label: { en: 'Drift per run', zh: '每批漂移量' }, min: 0, max: .5, step: .02, value: .1, unit: ' nm' },
      { id: 'sd', type: 'range', label: { en: 'Random noise σ', zh: '隨機雜訊 σ' }, min: 0, max: 3, step: .1, value: 1, unit: ' nm' },
      { id: 'L', type: 'range', label: { en: 'Measurement delay', zh: '量測延遲' }, min: 0, max: 8, step: 1, value: 0, format: function (n) { return n === 1 ? { en: '1 run', zh: '1 批' } : { en: n + ' runs', zh: n + ' 批' }; } },
      { id: 'g', type: 'range', label: { en: 'True gain / assumed gain', zh: '真實增益 ÷ 假設增益' }, min: .4, max: 2.4, step: .1, value: 1 },
      { id: 'st', type: 'checkbox', label: { en: 'Sudden 6 nm step at run 60', zh: '第 60 批突然偏移 6 nm' }, value: false }
    ],
    readouts: [{ id: 'r0', label: { en: 'RMS without control', zh: '無控制的 RMS' } }, { id: 'r1', label: { en: 'RMS with control', zh: '有控制的 RMS' } }, { id: 'lb', label: { en: 'Best λ here', zh: '此條件下最佳 λ' } }],
    draw: function (d) {
      var v = d.v, o = loop(v, v.l, 21), xs = o.y.map(function (_, i) { return i + 1; }), Ls = [], i; for (i = 0; i <= 20; i++) Ls.push(i / 20);
      var E = d.memo('E', [v.dr, v.sd, v.L, v.g, v.st], function () { return Ls.map(function (l) { return average(v, l); }); }), bi = E.indexOf(Math.min.apply(null, E));
      var top = 4; o.raw.forEach(function (z) { top = Math.max(top, Math.abs(z)); }); top = Math.min(30, Math.max(top, 6)) * 1.08; var cl = function (z) { return CV.clamp(z, -top, top); }, lo = Math.min.apply(null, o.raw.concat(o.y)), p = d.panels.a;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, RUNS + 1], ylim: [CV.clamp(lo * 1.15, -top, -4), top], xlabel: { en: 'run', zh: '批次' }, ylabel: { en: 'overlay error (nm)', zh: '疊對誤差（nm）' }, series: [{ type: 'hline', y: 0, color: d.colors.ink3, width: 1.2 }, { type: 'line', x: xs, y: o.raw.map(cl), color: d.colors.c2, dash: true, width: 1.4, label: { en: 'no control', zh: '無控制' } }, { type: 'line', x: xs, y: o.y.map(cl), color: d.colors.c1, label: { en: 'with control', zh: '有控制' } }] });
      p = d.panels.b; var cap = Math.max(1, 2.2 * Math.max(E[bi], Math.min(E[0], 3 * E[bi]))), pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1], ylim: [0, cap], xticks: [0, .25, .5, .75, 1], xfmt: String, xlabel: 'λ', ylabel: { en: 'RMS error (nm)', zh: 'RMS 誤差（nm）' }, series: [{ type: 'line', x: Ls, y: E.map(function (e) { return Math.min(e, cap); }), color: d.colors.c1 }, { type: 'vline', x: v.l, color: d.colors.ink3, dash: true }] });
      D.dot(p.ctx, pl.X(Ls[bi]), pl.Y(E[bi]), 6, d.colors.c3, d.colors.paper); D.text(p.ctx, { en: 'best', zh: '最佳' }, pl.X(CV.clamp(Ls[bi], .08, .9)), pl.Y(E[bi]) + 20, { align: 'center', size: 13, color: d.colors.c3, halo: true });
      d.out('r0', CV.fix(o.rmsRaw, 2) + ' nm'); d.out('r1', o.rms > 999 ? { en: 'unstable', zh: '不穩定' } : CV.fix(o.rms, 2) + ' nm'); d.out('lb', E[bi] > .97 * E[0] && !bi ? { en: '0 (no control)', zh: '0（不控制）' } : CV.fix(Ls[bi], 2));
    }
  });
})();
