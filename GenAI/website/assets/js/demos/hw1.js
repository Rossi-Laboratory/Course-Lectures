/* Interactive figures of hw1. See AUTHORING.md, section 7. */
(function () {
  'use strict';
  var CV = (typeof window === 'undefined' ? globalThis : window).CV;

  /* ── a drawn cat ─────────────────────────────────────────────
     region(u, v): 0 background, 1 fur, 2 eye, 3 pupil or nose; u, v in 0–1, y down */
  function tri(u, v, a, b, c) {
    function s(p, q) { return (u - q[0]) * (p[1] - q[1]) - (p[0] - q[0]) * (v - q[1]); }
    var d1 = s(a, b), d2 = s(b, c), d3 = s(c, a);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  }
  function ell(u, v, cx, cy, rx, ry) { var a = (u - cx) / rx, b = (v - cy) / ry; return a * a + b * b <= 1; }
  function region(u, v) {
    var m = u < .5 ? u : 1 - u;                                   // the face is symmetric
    if (ell(m, v, .36, .5, .022, .06) || tri(m, v, [.46, .64], [.54, .64], [.5, .7])) return 3;
    if (ell(m, v, .36, .5, .075, .06)) return 2;
    if (ell(u, v, .5, .57, .34, .3) || tri(m, v, [.17, .5], [.2, .1], [.44, .32])) return 1;
    return 0;
  }
  function average(n, f) {                                        // 3 × 3 samples per pixel
    return CV.img(n, n, function (x, y) { var s = 0; for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) s += f((x + (i + .5) / 3) / n, (y + (j + .5) / 3) / n); return s / 9; });
  }
  function catPhoto() {
    var tex = CV.normalize(CV.blur(CV.test.noise(64, 64, 128, 40, 5), 1.6), -28, 28);   // uneven background
    return average(64, function (u, v) {
      var r = region(u, v), m = Math.abs(u - .5);
      if (r === 3) return 30;
      if (r === 2) return 215;
      if (r === 1) return 118 - 60 * (v - .4) + (v < .42 && Math.sin(m * 75) > .3 ? -42 : 0) + (v > .6 && m > .14 && Math.sin(v * 95) > .4 ? -36 : 0);
      return 178 - 40 * v + tex.d[Math.min(63, Math.floor(v * 64)) * 64 + Math.min(63, Math.floor(u * 64))];
    });
  }

  /* ── demo 1: what PSNR and SSIM react to ── */
  var C1 = Math.pow(.01 * 255, 2), C2 = Math.pow(.03 * 255, 2), PAD = 5;
  function times(a, b) { return CV.zip(a, b, function (p, q) { return p * q; }); }
  function ssimMap(a, b) {                                        // Gaussian window 11 × 11, σ = 1.5; only complete windows
    var k = CV.gauss1d(1.5, PAD), w = function (im) { return CV.sep(im, k, k); };
    var ma = w(a), mb = w(b), aa = w(times(a, a)), bb = w(times(b, b)), ab = w(times(a, b));
    var full = CV.img(a.w, a.h, 0);
    for (var i = 0; i < full.d.length; i++) {
      var p = ma.d[i], q = mb.d[i], va = aa.d[i] - p * p, vb = bb.d[i] - q * q, c = ab.d[i] - p * q;
      full.d[i] = (2 * p * q + C1) * (2 * c + C2) / ((p * p + q * q + C1) * (va + vb + C2));
    }
    return CV.crop(full, PAD, PAD, a.w - 2 * PAD, a.h - 2 * PAD);
  }
  function mse(a, b) { var s = 0; for (var i = 0; i < a.d.length; i++) s += Math.pow(a.d[i] - b.d[i], 2); return s / a.d.length; }
  function psnr(m) { return 10 * Math.log10(255 * 255 / m); }
  var KINDS = [
    { value: 'shift', label: { en: 'Shift to the right', zh: '向右平移' }, short: { en: 'shift', zh: '平移' }, color: 'c1' },
    { value: 'blur', label: { en: 'Blur', zh: '模糊' }, short: { en: 'blur', zh: '模糊' }, color: 'c2' },
    { value: 'noise', label: { en: 'Noise', zh: '雜訊' }, short: { en: 'noise', zh: '雜訊' }, color: 'c3' },
    { value: 'bright', label: { en: 'Brighter', zh: '變亮' }, short: { en: 'brighter', zh: '變亮' }, color: 'c4' }
  ];
  function blurSigma(s) { return .2 + .2 * s; }
  function damage(im, kind, s) {
    if (kind === 'shift') return CV.img(im.w, im.h, function (x, y) { return CV.at(im, x - s, y, 'replicate'); });
    if (kind === 'blur') return s ? CV.blur(im, blurSigma(s)) : im;
    if (kind === 'noise') return CV.map(CV.test.addNoise(im, 4 * s, 7), function (v) { return CV.clamp(v, 0, 255); });
    return CV.map(im, function (v) { return CV.clamp(v + 5 * s, 0, 255); });
  }
  function describe(kind, s) {
    if (kind === 'shift') return { en: s + ' px', zh: s + ' 像素' };
    if (kind === 'blur') return 'σ = ' + CV.fix(blurSigma(s), 1) + ' px';
    if (kind === 'noise') return { en: 'std. dev. ' + 4 * s, zh: '標準差 ' + 4 * s };
    return '+' + 5 * s;
  }

  CV.demo.register('hw1-metrics', {
    title: { en: 'Four kinds of damage, two metrics', zh: '四種損傷，兩個指標' },
    try: {
      en: 'Choose the shift and set the strength to 1. Then go through the other kinds of damage. Finally use the plot: pick one PSNR on the horizontal axis and compare the heights of the curves that reach it.',
      zh: '先選擇平移並把強度設為 1，再試其他損傷。最後看曲線圖：在橫軸選定一個 PSNR，比較到達該處的各條曲線的高度。'
    },
    observe: {
      en: 'One PSNR value can belong to very different SSIM values. A shift of one pixel is hard to see, yet both metrics drop. Making the picture brighter costs a lot of PSNR but little SSIM. Can you explain each of these from the definitions?',
      zh: '同一個 PSNR 可以對應到差異很大的 SSIM。平移一個像素幾乎看不出來，兩個指標卻都下降。把影像調亮會大幅降低 PSNR，SSIM 卻只略微下降。你能從兩者的定義解釋這些現象嗎？'
    },
    panels: [
      { id: 'a', span: 4, spanM: 6, ratio: 1, label: { en: 'Original picture of a drawn cat', zh: '原始影像：手繪的貓' }, caption: { en: 'Original, 64 × 64 pixels', zh: '原圖，64 × 64 像素' } },
      { id: 'b', span: 4, spanM: 6, ratio: 1, label: { en: 'Damaged picture', zh: '受損影像' }, caption: { en: 'Damaged', zh: '受損後' } },
      { id: 'm', span: 4, ratio: 1, maxH: 300, label: { en: 'Map of local SSIM values', zh: '局部 SSIM 分布圖' }, caption: { en: 'Local SSIM: light = 1 (same structure), dark = 0 or less', zh: '局部 SSIM：亮 = 1（結構相同），暗 = 0 以下' } },
      { id: 'p', span: 12, height: function (w) { return CV.clamp(w * .45, 250, 330); }, label: { en: 'SSIM against PSNR for the four kinds of damage', zh: '四種損傷的 SSIM 與 PSNR 關係' }, caption: { en: 'The dots are the strengths 1 to 10; strength 1 is the highest dot of each curve. The ring marks the current picture.', zh: '各點為強度 1 到 10，每條曲線最高的點是強度 1。圓圈標示目前的影像。' } }
    ],
    controls: [
      { id: 'kind', type: 'select', label: { en: 'Damage', zh: '損傷種類' }, value: 'blur', options: KINDS },
      { id: 's', type: 'range', label: { en: 'Strength', zh: '強度' }, min: 0, max: 10, step: 1, value: 4 }
    ],
    readouts: [
      { id: 'what', label: { en: 'Damage', zh: '損傷' } },
      { id: 'mse', label: { en: 'MSE (range 0–1)', zh: 'MSE（範圍 0–1）' }, digits: 3 },
      { id: 'psnr', label: { en: 'PSNR', zh: 'PSNR' } },
      { id: 'ssim', label: { en: 'SSIM', zh: 'SSIM' } }
    ],
    draw: function (d) {
      var im = d.memo('cat', [], catPhoto), v = d.v, c = d.colors, P = d.panels;
      var out = d.memo('out', [v.kind, v.s], function () { return damage(im, v.kind, v.s); });
      var map = d.memo('map', [out], function () { return ssimMap(im, out); });
      var curves = d.memo('curves', [], function () {
        return KINDS.map(function (k) { var pts = []; for (var s = 1; s <= 10; s++) { var o = damage(im, k.value, s); pts.push([psnr(mse(im, o)), CV.stats(ssimMap(im, o)).mean]); } return pts; });
      });
      CV.draw.image(P.a.ctx, im, 0, 0, P.a.w, P.a.h, { min: 0, max: 255 });
      CV.draw.image(P.b.ctx, out, 0, 0, P.b.w, P.b.h, { min: 0, max: 255 });
      var q = Math.min(P.m.w, P.m.h);
      CV.draw.image(P.m.ctx, map, (P.m.w - q) / 2, 0, q, q, { min: 0, max: 1 });
      var e = mse(im, out), s = CV.stats(map).mean;
      var pl = CV.plot(P.p.ctx, {
        x: 4, y: 4, w: P.p.w - 8, h: P.p.h - 8, xlim: [8, 50], ylim: [0, 1.02],
        xlabel: { en: 'PSNR (dB)', zh: 'PSNR（dB）' }, ylabel: 'SSIM', legend: true,
        series: KINDS.map(function (k, i) { return { type: 'scatter', r: 3, x: curves[i].map(function (q) { return q[0]; }), y: curves[i].map(function (q) { return q[1]; }), color: c[k.color] }; }).concat(KINDS.map(function (k, i) { return { type: 'line', x: curves[i].map(function (q) { return q[0]; }), y: curves[i].map(function (q) { return q[1]; }), color: c[k.color], width: k.value === v.kind ? 3 : 1.5, label: k.short }; }))
      });
      if (v.s > 0) CV.draw.ring(P.p.ctx, pl.X(psnr(e)), pl.Y(s), 7, c.ink, 2.5);
      d.out('what', v.s ? describe(v.kind, v.s) : { en: 'none', zh: '無' });
      d.out('mse', e / 65025);
      d.out('psnr', v.s ? CV.fix(psnr(e), 1) + ' dB' : { en: 'infinite', zh: '無限大' });
      d.out('ssim', CV.fix(s, 3));
    }
  });

  /* ── demo 2: a linear VAE whose best solution is known exactly ──
     Picture = mean cat + sum of a_i · pattern_i, with a_i ~ N(0, s_i²) and orthogonal patterns of
     mean square 1. Then y_i = a_i √D has variance λ_i = D s_i². For the loss R·‖x − x̂‖² + β·KL the
     decoder variance is σ² = β / (2R), and the optimum of each latent (probabilistic PCA) is
     encoder N(g y / λ, σ²/λ), decoder gain g, g² = λ − σ²; it is off (KL = 0) when λ ≤ σ². */
  var N = 32, D = N * N;
  var FACTORS = [
    { s: .15, label: { en: 'background', zh: '背景亮度' } },
    { s: .1, label: { en: 'fur', zh: '毛色' } },
    { s: .06, label: { en: 'side light', zh: '側光' } },
    { s: .03, label: { en: 'eyes', zh: '眼睛' } }
  ];
  function world() {
    var has = function (k) { return average(N, function (u, v) { return region(u, v) === k ? 1 : 0; }); };
    var bg = has(0), fur = has(1), eye = has(2), dark = has(3);
    var mean = CV.img(N, N, function (x, y) { var i = y * N + x; return .6 * bg.d[i] + .42 * fur.d[i] + .72 * eye.d[i] + .1 * dark.d[i]; });
    var ramp = CV.img(N, N, function (x) { return (x + .5) / N - .5; }), pats = [bg, fur, ramp, eye].map(function (p) { return Float64Array.from(p.d); });
    pats.forEach(function (p, i) {                                // Gram–Schmidt, then mean square 1
      for (var j = 0; j < i; j++) { var c = 0, k; for (k = 0; k < D; k++) c += p[k] * pats[j][k] / D; for (k = 0; k < D; k++) p[k] -= c * pats[j][k]; }
      var r = Math.sqrt(p.reduce(function (a, b) { return a + b * b; }, 0) / D); for (k = 0; k < D; k++) p[k] /= r;
    });
    return { mean: mean, pats: pats };
  }
  function solve(reduction, beta) {
    var R = reduction === 'sum' ? 1 : 1 / D, s2 = beta / (2 * R);
    var f = FACTORS.map(function (q) {
      var lam = D * q.s * q.s, on = lam > s2;
      return { lam: lam, on: on, gain: on ? Math.sqrt(lam - s2) : 0, v: on ? s2 / lam : 1, keep: on ? 1 - s2 / lam : 0, kl: on ? .5 * Math.log(lam / s2) : 0, sse: on ? s2 : lam };
    });
    var tot = function (k) { return f.reduce(function (a, b) { return a + b[k]; }, 0); };
    return { f: f, R: R, s2: s2, kl: tot('kl'), sse: tot('sse'), on: f.filter(function (q) { return q.on; }).length };
  }
  function compose(W, a) { return CV.img(N, N, function (x, y) { var i = y * N + x, t = W.mean.d[i]; for (var k = 0; k < a.length; k++) t += a[k] * W.pats[k][i]; return t; }); }

  CV.demo.register('hw1-balance', {
    title: { en: 'Sum or mean: who wins, the picture or the KL?', zh: '總和或平均：重建與 KL 誰占上風？' },
    try: {
      en: 'Switch the reconstruction loss from sum to mean and look at the second row. Then stay with the mean and lower $\\beta$ step by step until all four bars return.',
      zh: '把重建損失從總和改成平均，觀察第二列。接著維持平均，把 $\\beta$ 調低，直到四個長條都回來。'
    },
    observe: {
      en: 'With the mean, the same squared error counts 1024 times less in the loss, while the KL term keeps its weight. No latent is worth its price any more, and every reconstruction is the same average cat. With the sum, all four factors survive at $\\beta=1$, and the weakest one, the eyes, is the first to go when $\\beta$ grows. The mean with $\\beta=1/1024$ gives exactly the reconstructions of the sum with $\\beta=1$: the whole loss is only divided by 1024.',
      zh: '改用平均後，同樣的平方誤差在損失中只占原來的 1/1024，KL 項的權重卻不變。所有潛在變數都不再划算，每張重建都變成同一隻平均的貓。使用總和且 $\\beta=1$ 時，四個因素都保留；$\\beta$ 增加時，最弱的「眼睛」最先消失。平均搭配 $\\beta=1/1024$ 時，重建結果與總和搭配 $\\beta=1$ 完全相同，因為整個損失只是除以 1024。'
    },
    panels: [
      { id: 'rows', span: 12, height: function (w) { return 2 * Math.min(110, (w - 5 * 6) / 6) + 52; }, label: { en: 'Six toy pictures and their reconstructions', zh: '六張玩具影像與重建結果' } },
      { id: 'bars', span: 12, height: function () { return 158; }, label: { en: 'Share of each factor that the reconstruction keeps', zh: '重建保留各因素的比例' }, caption: { en: 'Share of each factor’s amplitude that survives in the mean reconstruction.', zh: '各因素的振幅在平均重建中保留的比例。' } }
    ],
    controls: [
      { id: 'red', type: 'select', label: { en: 'Squared error over the 1024 pixels', zh: '1024 個像素的平方誤差' }, value: 'sum', options: [{ value: 'sum', label: { en: 'sum', zh: '總和（sum）' } }, { value: 'mean', label: { en: 'mean', zh: '平均（mean）' } }] },
      { id: 'b', type: 'range', label: { en: 'Weight β of the KL term', zh: 'KL 項的權重 β' }, min: -12, max: 6, step: 1, value: 0, format: function (v) { return v < 0 ? '1/' + Math.pow(2, -v) : String(Math.pow(2, v)); } },
      { id: 'noise', type: 'checkbox', label: { en: 'Sample z (off: use the mean μ)', zh: '對 z 取樣（關閉時使用平均 μ）' }, value: true },
      { id: 'again', type: 'button', label: { en: 'New sample of z', zh: '重新取樣 z' }, onClick: function (d) { d.state.seed = (d.state.seed || 1) + 1; } }
    ],
    readouts: [
      { id: 'sse', label: { en: 'Expected squared error per picture (sum, z sampled)', zh: '每張影像的平方誤差總和（期望值，對 z 取樣）' }, digits: 3 },
      { id: 'rec', label: { en: 'Reconstruction term in the loss', zh: '損失中的重建項' }, digits: 3 },
      { id: 'kl', label: { en: 'β × KL per picture', zh: '每張影像的 β × KL' }, digits: 3 },
      { id: 'on', label: { en: 'Latents in use', zh: '使用中的潛在變數' } }
    ],
    draw: function (d) {
      var W = d.memo('world', [], world), beta = Math.pow(2, d.v.b), S = solve(d.v.red, beta), c = d.colors, seed = d.state.seed || 1;
      var codes = d.memo('codes', [], function () { var r = CV.rng(12), a = []; for (var i = 0; i < 6; i++) a.push(FACTORS.map(function (f) { return CV.clamp(r.normal(0, 1), -1.8, 1.8) * f.s; })); return a; });
      var orig = d.memo('orig', [], function () { return codes.map(function (a) { return compose(W, a); }); });
      var rec = d.memo('rec', [d.v.red, d.v.b, d.v.noise, seed], function () {
        var r = CV.rng(100 + seed);
        return codes.map(function (a) { return compose(W, a.map(function (t, k) { var f = S.f[k], e = r.normal(0, 1); return f.keep * t + (d.v.noise ? f.gain * Math.sqrt(f.v) * e / Math.sqrt(D) : 0); })); });
      });
      var g = d.panels.rows, s = Math.min(110, (g.w - 30) / 6), x0 = (g.w - 6 * s - 30) / 2;
      CV.draw.text(g.ctx, d.t({ en: 'Original', zh: '原圖' }), x0, 13, { size: 13, bold: true, color: c.ink });
      CV.draw.text(g.ctx, d.t({ en: 'Reconstruction', zh: '重建' }), x0, s + 39, { size: 13, bold: true, color: c.ink });
      for (var i = 0; i < 6; i++) {
        CV.draw.image(g.ctx, orig[i], x0 + i * (s + 6), 20, s, s, { min: 0, max: 1 });
        CV.draw.image(g.ctx, rec[i], x0 + i * (s + 6), s + 46, s, s, { min: 0, max: 1 });
      }
      var b = d.panels.bars, lx = 92, bw = b.w - lx - 60;
      S.f.forEach(function (f, k) {
        var y = 12 + k * 36;
        CV.draw.text(b.ctx, d.t(FACTORS[k].label), lx - 10, y + 16, { size: 13, align: 'right', color: c.ink });
        b.ctx.fillStyle = c.rule; b.ctx.fillRect(lx, y, bw, 22);
        b.ctx.fillStyle = c.c1; b.ctx.fillRect(lx, y, bw * f.keep, 22);
        CV.draw.text(b.ctx, f.on ? CV.fix(100 * f.keep, 0) + '%' : d.t({ en: 'off', zh: '關閉' }), lx + bw + 8, y + 16, { size: 13, color: f.on ? c.ink : c.c2, bold: !f.on });
      });
      d.out('sse', S.sse); d.out('rec', S.R * S.sse); d.out('kl', beta * S.kl); d.out('on', S.on + ' / 4');
    }
  });
})();
