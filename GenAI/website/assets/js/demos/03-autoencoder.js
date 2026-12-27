/* Chapter 3, Autoencoders and VAEs: interactive figures.
   Every number and curve is computed here while the page is open. The models are toys: one or two dimensions,
   a few hundred points, and formulas that can be checked against an exact answer.
   Pattern used below: first the mathematics as plain functions, then the demo that draws it. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, M = CV.ae = {};      // CV.ae: the mathematics, open to test scripts
  var LOG2PI = Math.log(2 * Math.PI);
  function gauss(x, m, s) { var u = (x - m) / s; return Math.exp(-.5 * u * u) / (s * Math.sqrt(2 * Math.PI)); }
  function logGauss(x, m, s) { var u = (x - m) / s; return -.5 * u * u - Math.log(s) - .5 * LOG2PI; }
  function logSumExp(a, b) { var m = Math.max(a, b); return m === -Infinity ? m : m + Math.log(Math.exp(a - m) + Math.exp(b - m)); }
  M.klStd = function (m, s) { return .5 * (m * m + s * s - 2 * Math.log(s) - 1); };                    // KL(N(m, s²) || N(0, 1))
  function curve(f, a, b, n) { var x = [], y = []; for (var i = 0; i <= n; i++) { x.push(a + (b - a) * i / n); y.push(f(x[i])); } return { x: x, y: y }; }

  /* ───────────────────────────── 1. linear autoencoder and PCA ───────────────────────────── */
  var HALF = 3;                                                             // the panel shows −3 … 3 in both directions
  var START = [[-2.1, -1.3], [-1.5, -.4], [-1.0, -1.0], [-.3, .1], [.3, -.3], [.9, .9], [1.5, .5], [2.2, 1.5]];
  M.cov = function (P) {
    var n = P.length, mx = 0, my = 0, a = 0, b = 0, c = 0;
    P.forEach(function (p) { mx += p[0] / n; my += p[1] / n; });
    P.forEach(function (p) { var x = p[0] - mx, y = p[1] - my; a += x * x / n; b += x * y / n; c += y * y / n; });
    return { mx: mx, my: my, a: a, b: b, c: c, tr: a + c };
  };
  function mul(C, v) { return [C.a * v[0] + C.b * v[1], C.b * v[0] + C.c * v[1]]; }
  function dot(u, v) { return u[0] * v[0] + u[1] * v[1]; }
  /* mean squared error of x̂ = dec · (enc · x) on centred data, written with the covariance C */
  M.linLoss = function (C, e, d) { return C.tr - 2 * dot(d, mul(C, e)) + dot(d, d) * dot(e, mul(C, e)); };
  M.linStep = function (C, w, tied) {
    var lr = .1 / Math.max(.05, C.tr), Ce = mul(C, w.e), Cd = mul(C, w.d), q = dot(w.e, Ce), dd = dot(w.d, w.d);
    var ge = [2 * dd * Ce[0] - 2 * Cd[0], 2 * dd * Ce[1] - 2 * Cd[1]], gd = [2 * q * w.d[0] - 2 * Ce[0], 2 * q * w.d[1] - 2 * Ce[1]];
    if (tied) { ge = gd = [ge[0] + gd[0], ge[1] + gd[1]]; }
    return { e: [w.e[0] - lr * ge[0], w.e[1] - lr * ge[1]], d: [w.d[0] - lr * gd[0], w.d[1] - lr * gd[1]] };
  };
  function linReset(d) { d.stop(); d.state.w = d.v.tied ? { e: [-.3, .5], d: [-.3, .5] } : { e: [.1, .5], d: [-.6, .5] }; d.state.hist = null; }
  function linPoints(d) { return START.map(function (_, i) { var p = d.pts['p' + i]; return [(p.x - .5) * 2 * HALF, (.5 - p.y) * 2 * HALF]; }); }
  reg('ae-linear-pca', {
    title: { en: 'A linear autoencoder looks for the PCA line', zh: '線性自編碼器會找到 PCA 的直線' },
    try: { en: 'Press Train and watch the orange line turn. Then drag a point far away and train again. Tick “tied weights” to use one vector for both directions.', zh: '按下「訓練」，觀察橘色直線如何轉動。接著把某個點拖到遠處，再訓練一次。勾選「共用權重」後，編碼與解碼使用同一個向量。' },
    observe: { en: 'Before training the reconstructions are poor. Training stops when the orange line lies on the dashed PCA line and the loss reaches the PCA floor. It never goes below that floor, because no line through the mean can do better.', zh: '訓練前的重建很差。訓練到最後，橘色直線會與虛線的 PCA 方向重合，損失也降到 PCA 的下限。損失不會低於這條下限，因為通過平均值的直線中沒有更好的選擇。' },
    panels: [
      { id: 'im', span: 6, ratio: 1, label: { en: 'Data points, decoder line and reconstructions', zh: '資料點、解碼器直線與重建結果' }, caption: { en: 'Handles: data. Orange: decoder line and reconstructions. Dashed: first principal component.', zh: '控制點：資料。橘色：解碼器的直線與重建結果。虛線：第一主成分。' } },
      { id: 'ls', span: 6, ratio: 1, label: { en: 'Training loss', zh: '訓練損失' }, caption: { en: 'Mean squared reconstruction error against gradient steps.', zh: '均方重建誤差隨梯度步數的變化。' } }
    ],
    points: START.map(function (p, i) { return { id: 'p' + i, panel: 'im', x: .5 + p[0] / 2 / HALF, y: .5 - p[1] / 2 / HALF, bounds: [.03, .03, .97, .97], color: 'c1', label: { en: 'Data point ' + (i + 1), zh: '資料點 ' + (i + 1) }, onMove: function (d) { d.state.hist = null; } }; }),
    controls: [
      { id: 'tied', type: 'checkbox', label: { en: 'Tied weights (decoder = transposed encoder)', zh: '共用權重（解碼器＝編碼器的轉置）' }, value: false, onChange: linReset },
      { id: 'go', type: 'button', primary: true, label: { en: 'Train', zh: '訓練' }, onClick: function (d) {
        var left = 100; d.every(40, function () { var C = M.cov(linPoints(d)); for (var i = 0; i < 4; i++) { d.state.w = M.linStep(C, d.state.w, d.v.tied); d.state.hist.push(M.linLoss(C, d.state.w.e, d.state.w.d)); } return --left > 0; });
      } },
      { id: 'new', type: 'button', label: { en: 'Forget the weights', zh: '重新初始化權重' }, onClick: linReset }
    ],
    init: linReset,
    readouts: [{ id: 'l', label: { en: 'Autoencoder loss', zh: '自編碼器的損失' } }, { id: 'p', label: { en: 'PCA loss', zh: 'PCA 的損失' } }, { id: 'a', label: { en: 'Angle to the PCA line', zh: '與 PCA 直線的夾角' } }, { id: 'n', label: { en: 'Length of decoder vector', zh: '解碼器向量的長度' } }],
    draw: function (d) {
      var P = linPoints(d), C = M.cov(P), E = CV.eig2(C.a, C.b, C.c), w = d.state.w, loss = M.linLoss(C, w.e, w.d), floor = Math.max(0, E.l2);
      if (!d.state.hist) d.state.hist = [loss];
      var p = d.panels.im, c = p.ctx, k = p.w / 2 / HALF, X = function (x) { return (x + HALF) * k; }, Y = function (y) { return (HALF - y) * k; }, i;
      for (i = -2; i <= 2; i++) { D.line(c, X(i), 0, X(i), p.h, d.colors.rule, 1); D.line(c, 0, Y(i), p.w, Y(i), d.colors.rule, 1); }
      var through = function (ux, uy, col, wd, dash) { D.line(c, X(C.mx - 9 * ux), Y(C.my - 9 * uy), X(C.mx + 9 * ux), Y(C.my + 9 * uy), col, wd, dash); };
      var len = Math.hypot(w.d[0], w.d[1]) || 1; through(w.d[0] / len, w.d[1] / len, d.colors.c2, 3); through(Math.cos(E.angle), Math.sin(E.angle), d.colors.ink, 1.6, true);
      P.forEach(function (q) { var z = w.e[0] * (q[0] - C.mx) + w.e[1] * (q[1] - C.my), rx = C.mx + z * w.d[0], ry = C.my + z * w.d[1]; D.line(c, X(q[0]), Y(q[1]), X(rx), Y(ry), d.colors.ink3, 1.3); D.dot(c, X(rx), Y(ry), 4, d.colors.c2, d.colors.paper); });
      p = d.panels.ls; var h = d.state.hist, top = Math.max(h[0], floor * 1.5, .2) * 1.1;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 400], ylim: [0, top], xlabel: { en: 'gradient step', zh: '梯度步數' }, ylabel: { en: 'loss', zh: '損失' }, series: [{ type: 'hline', y: floor, dash: true, color: d.colors.ink, label: { en: 'PCA floor', zh: 'PCA 的下限' } }, { type: 'line', x: h.map(function (_, j) { return Math.max(0, j - Math.max(0, h.length - 401)); }), y: h, color: d.colors.c2 }] });
      var cosA = Math.abs(w.d[0] * Math.cos(E.angle) + w.d[1] * Math.sin(E.angle)) / len;
      d.out('l', loss); d.out('p', floor); d.out('a', CV.fix(Math.acos(Math.min(1, cosA)) * 180 / Math.PI, 1) + '°'); d.out('n', len);
    }
  });

  /* ───────────────────────────── 2. what a perfect denoiser does ───────────────────────────── */
  var AX = 1.7, AY = 1;                                                     // half width and half height of the shown area
  M.manifold = function (n) { var P = []; for (var i = 0; i < n; i++) { var t = -1.35 + 2.7 * i / (n - 1); P.push([t, .55 * Math.sin(2.1 * t)]); } return P; };
  /* the best possible denoiser for Gaussian noise: the mean of the clean points, weighted by how likely each one produced x */
  M.denoise = function (P, x, y, s) {
    var best = Infinity, d2 = P.map(function (p) { var q = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); best = Math.min(best, q); return q; }), W = 0, a = 0, b = 0;
    P.forEach(function (p, i) { var w = Math.exp((best - d2[i]) / (2 * s * s)); W += w; a += w * p[0]; b += w * p[1]; });
    return [a / W, b / W];
  };
  function toCurve(x, y) { var P = M.manifold(400), m = Infinity; P.forEach(function (p) { m = Math.min(m, Math.hypot(p[0] - x, p[1] - y)); }); return m; }
  reg('ae-denoise', {
    title: { en: 'Where a perfect denoiser sends each point', zh: '完美的去噪器會把每個點送到哪裡' },
    try: { en: 'Drag the noisy point around the curve. Then raise the noise level from 0.05 to 0.6.', zh: '在曲線附近拖曳帶雜訊的點，再把雜訊強度從 0.05 調高到 0.6。' },
    observe: { en: 'With little noise every arrow points to the nearest part of the curve. With strong noise many clean points could have produced the same input, so the answer is an average of them: the arrows aim at the middle of the data and the output can leave the curve.', zh: '雜訊小時，每個箭頭都指向曲線上最近的部分。雜訊大時，許多乾淨的點都可能產生同一個輸入，因此答案是它們的平均：箭頭轉而指向資料的中央，輸出也可能離開曲線。' },
    panels: [{ id: 'im', span: 12, ratio: AY / AX, label: { en: 'Data on a curve and the correction at each place', zh: '曲線上的資料，以及各處的修正方向' }, caption: { en: 'Crosses: 41 clean training points. Arrows: 30% of the correction. Circle: one noise standard deviation around the handle. Green: the denoised result.', zh: '叉號：41 個乾淨的訓練點。箭頭：修正量的 30%。圓圈：以控制點為中心、半徑為一個雜訊標準差。綠點：去噪結果。' } }],
    points: [{ id: 'q', panel: 'im', x: .72, y: .42, color: 'c2', bounds: [.02, .03, .98, .97], label: { en: 'Noisy point', zh: '帶雜訊的點' } }],
    controls: [{ id: 's', type: 'range', label: { en: 'Noise level σ', zh: '雜訊強度 σ' }, min: .05, max: .6, step: .01, value: .15 }],
    readouts: [{ id: 'a', label: { en: 'Distance to the curve, before', zh: '去噪前到曲線的距離' } }, { id: 'b', label: { en: 'Distance to the curve, after', zh: '去噪後到曲線的距離' } }],
    draw: function (d) {
      var P = d.memo('P', [], function () { return M.manifold(41); }), s = d.v.s, p = d.panels.im, c = p.ctx, k = p.w / 2 / AX, X = function (x) { return (x + AX) * k; }, Y = function (y) { return (AY - y) * k; };
      var nx = p.w < 500 ? 11 : 19, ny = p.w < 500 ? 7 : 11, i, j;
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var x = AX * (2 * (i + .5) / nx - 1), y = AY * (2 * (j + .5) / ny - 1), r = M.denoise(P, x, y, s), ex = .3 * (r[0] - x), ey = .3 * (r[1] - y); if (Math.hypot(ex, ey) * k > 4) D.arrow(c, X(x), Y(y), X(x + ex), Y(y + ey), d.colors.c4, 1.4); }
      c.strokeStyle = d.colors.ink; c.lineWidth = 1.6; c.beginPath(); M.manifold(120).forEach(function (q, n) { n ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1])); }); c.stroke();
      P.forEach(function (q) { D.line(c, X(q[0]) - 3, Y(q[1]) - 3, X(q[0]) + 3, Y(q[1]) + 3, d.colors.c1, 1.6); D.line(c, X(q[0]) - 3, Y(q[1]) + 3, X(q[0]) + 3, Y(q[1]) - 3, d.colors.c1, 1.6); });
      var qx = AX * (2 * d.pts.q.x - 1), qy = AY * (1 - 2 * d.pts.q.y), o = M.denoise(P, qx, qy, s);
      c.save(); c.setLineDash([5, 4]); D.ellipse(c, X(qx), Y(qy), s * k, s * k, 0, d.colors.c2, null, 1.6); c.restore();
      D.arrow(c, X(qx), Y(qy), X(o[0]), Y(o[1]), d.colors.ink, 2.2); D.dot(c, X(o[0]), Y(o[1]), 6, d.colors.c3, d.colors.paper);
      d.out('a', CV.fix(toCurve(qx, qy), 3)); d.out('b', CV.fix(toCurve(o[0], o[1]), 3));
    }
  });

  /* ───────────────────────────── 3. sparsity penalty ───────────────────────────── */
  var UNITS = 6, SAMPLES = 24;
  M.klBern = function (r, h) { return r * Math.log(r / h) + (1 - r) * Math.log((1 - r) / (1 - h)); };   // KL(ρ || ρ̂)
  var DRIVE = (function () { var r = CV.rng(11), a = []; for (var j = 0; j < UNITS; j++) { a.push([]); for (var m = 0; m < SAMPLES; m++) a[j].push(r.normal(0, 2.2)); } return a; })();
  function sig(x) { return 1 / (1 + Math.exp(-x)); }
  function rate(j, b) { var s = 0; DRIVE[j].forEach(function (u) { s += sig(u + b) / SAMPLES; }); return s; }
  M.sparseStep = function (b, rho) { return b.map(function (bj, j) { var h = rate(j, bj), s = 0; DRIVE[j].forEach(function (u) { var a = sig(u + bj); s += a * (1 - a) / SAMPLES; }); return bj - 1.2 * (-rho / h + (1 - rho) / (1 - h)) * s; }); };
  M.rate = rate;
  reg('ae-sparsity', {
    title: { en: 'Six hidden units under the sparsity penalty', zh: '六個隱藏單元受到稀疏懲罰' },
    try: { en: 'Press “Reduce the penalty” and watch the units go quiet. Then change the target ρ and press it again.', zh: '按下「降低懲罰」，觀察這些單元如何安靜下來。接著改變目標 ρ，再按一次。' },
    observe: { en: 'Each dot on the curve is the average of one row of the table. The penalty pushes every row average towards ρ, but a unit that is quiet on average can still respond much more to a few inputs than to the rest. The curve rises steeply near 1 and is flat around ρ.', zh: '曲線上的每個點是表格中一列（row）的平均。懲罰項把每列的平均推向 ρ，但平均而言很安靜的單元，對少數輸入的反應仍可能遠高於其他輸入。曲線在接近 1 時急遽上升，在 ρ 附近則很平坦。' },
    panels: [
      { id: 'kl', span: 6, ratio: .8, label: { en: 'Penalty curve with one dot for each unit', zh: '懲罰曲線，每個單元一個點' }, caption: { en: 'KL(ρ || ρ̂) as a function of the average activation ρ̂.', zh: 'KL(ρ || ρ̂) 隨平均活化 ρ̂ 的變化。' } },
      { id: 'tab', span: 6, ratio: .8, label: { en: 'Activation of six units for 24 inputs', zh: '六個單元對 24 個輸入的活化值' }, caption: { en: 'Rows: units. Columns: inputs. Dark blue: activation near 1. Right: row average ρ̂.', zh: '列（row）：單元。行（column）：輸入。深藍：活化值接近 1。右側：該列的平均 ρ̂。' } }
    ],
    controls: [
      { id: 'rho', type: 'range', label: { en: 'Target ρ', zh: '目標 ρ' }, min: .02, max: .5, step: .01, value: .2 },
      { id: 'go', type: 'button', primary: true, label: { en: 'Reduce the penalty', zh: '降低懲罰' }, onClick: function (d) { var left = 60; d.every(40, function () { for (var i = 0; i < 6; i++) d.state.b = M.sparseStep(d.state.b, d.v.rho); return --left > 0; }); } }
    ],
    init: function (d) { d.state.b = [-1.2, -.3, .3, 1, 1.8, 2.8]; },
    readouts: [{ id: 's', label: { en: 'Penalty, sum over units', zh: '懲罰（各單元總和）' } }, { id: 'm', label: { en: 'Mean of ρ̂', zh: 'ρ̂ 的平均' } }, { id: 'f', label: { en: 'Activations above 0.5', zh: '大於 0.5 的活化比例' } }],
    draw: function (d) {
      var b = d.state.b, rho = d.v.rho, h = b.map(function (v, j) { return rate(j, v); }), pen = h.map(function (v) { return M.klBern(rho, v); }), g = curve(function (t) { return M.klBern(rho, t); }, .002, .998, 300), p = d.panels.kl;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1], ylim: [0, 3], xlabel: 'ρ̂', ylabel: { en: 'penalty (nats)', zh: '懲罰（nats）' }, series: [{ type: 'vline', x: rho, dash: true, color: d.colors.c3, label: { en: 'target ρ', zh: '目標 ρ' } }, { type: 'line', x: g.x, y: g.y, color: d.colors.c1 }, { type: 'scatter', x: h, y: pen, r: 5, color: d.colors.c2 }] });
      p = d.panels.tab; var right = 44, top = 8, cw = (p.w - right - 6) / SAMPLES, ch = (p.h - top - 8) / UNITS, on = 0, map = CV.cmap('blue');
      for (var j = 0; j < UNITS; j++) { for (var m = 0; m < SAMPLES; m++) { var a = sig(DRIVE[j][m] + b[j]); on += a > .5 ? 1 : 0; p.ctx.fillStyle = CV.css(map(a)); p.ctx.fillRect(4 + m * cw, top + j * ch + 2, cw - 1, ch - 4); } D.text(p.ctx, CV.fix(h[j], 2), p.w - 4, top + (j + .5) * ch, { align: 'right', base: 'middle', size: 13 }); }
      d.out('s', CV.fix(pen.reduce(function (x, y) { return x + y; }, 0), 3)); d.out('m', CV.fix(h.reduce(function (x, y) { return x + y / UNITS; }, 0), 3)); d.out('f', CV.fix(100 * on / UNITS / SAMPLES, 0) + '%');
    }
  });

  /* ───────────────────────────── 4. two directions of KL ───────────────────────────── */
  var PS = .6, LO = -9, HI = 9, NQ = 240, DX = (HI - LO) / NQ;               // width of each peak; quadrature grid
  M.mixLog = function (sep, w) { var a = new Float64Array(NQ + 1); for (var i = 0; i <= NQ; i++) { var x = LO + i * DX; a[i] = logSumExp(Math.log(w) + logGauss(x, -sep, PS), Math.log(1 - w) + logGauss(x, sep, PS)); } return a; };
  M.forward = function (lp, m, s) { var t = 0; for (var i = 0; i <= NQ; i++) t += Math.exp(lp[i]) * (lp[i] - logGauss(LO + i * DX, m, s)) * DX; return t; };       // KL(p || q)
  M.reverse = function (lp, m, s) { var t = 0; for (var i = 0; i <= NQ; i++) { var q = logGauss(LO + i * DX, m, s); if (q > -40) t += Math.exp(q) * (q - lp[i]) * DX; } return t; };   // KL(q || p)
  /* coordinate search with a shrinking step: robust, and needs no gradient */
  M.minimise = function (f, m, s) { var st = .2, u = Math.log(s), best = f(m, s); for (var i = 0; i < 400 && st > 5e-4; i++) { var c = [[st, 0], [-st, 0], [0, st], [0, -st]], hit = false; for (var j = 0; j < 4; j++) { var v = f(m + c[j][0], Math.exp(u + c[j][1])); if (v < best - 1e-9) { best = v; m += c[j][0]; u += c[j][1]; hit = true; break; } } if (!hit) st /= 2; } return [m, Math.exp(u)]; };
  function klFit(which) { return function (d) { var lp = M.mixLog(d.v.sep, d.v.w), r = M.minimise(function (m, s) { return M[which](lp, m, s); }, d.v.mu, d.v.sd); d.set('mu', CV.clamp(+r[0].toFixed(2), -4, 4)); d.set('sd', CV.clamp(+r[1].toFixed(2), .3, 4)); d.set('dir', which); }; }
  reg('vae-kl-direction', {
    title: { en: 'Fit one Gaussian to two peaks', zh: '用一個高斯分布擬合兩個峰' },
    try: { en: 'Press “Minimise KL(q || p)”. Set the mean of q to −1.5 and press it again. Then press “Minimise KL(p || q)”, and from that wide q press “Minimise KL(q || p)” once more.', zh: '先按「最小化 KL(q || p)」，把 q 的平均值設為 −1.5 後再按一次。接著按「最小化 KL(p || q)」，並從這個寬廣的 q 出發，再按一次「最小化 KL(q || p)」。' },
    observe: { en: 'KL(p || q) has one minimum: a wide q that covers both peaks and also the empty gap between them. KL(q || p) is smallest (0.69) on either peak, and the starting point decides which one is found. From the wide q the search does not reach a peak: it stops at a third, worse minimum in the middle (1.14).', zh: 'KL(p || q) 只有一個最小值：寬廣的 q 同時蓋住兩個峰，也蓋住中間的空隙。KL(q || p) 在任一個峰上都達到最小（0.69），由起點決定會找到哪一個。若從寬廣的 q 出發，搜尋到不了任何一個峰，而會停在中間第三個、較差的局部最小值（1.14）。' },
    panels: [
      { id: 'pdf', span: 7, ratio: .66, label: { en: 'Target p and approximation q', zh: '目標分布 p 與近似分布 q' }, caption: { en: 'Blue area: target p. Orange line: Gaussian q.', zh: '藍色區域：目標 p。橘線：高斯分布 q。' } },
      { id: 'map', span: 5, ratio: .92, label: { en: 'Divergence for every mean and width of q', zh: '各種平均值與寬度的 q 所對應的散度' }, caption: function (d) { return d.v.dir === 'forward' ? { en: 'KL(p || q), dark = small. Dot: the current q.', zh: 'KL(p || q)，越深越小。圓點：目前的 q。' } : { en: 'KL(q || p), dark = small. Dot: the current q.', zh: 'KL(q || p)，越深越小。圓點：目前的 q。' }; } }
    ],
    controls: [
      { id: 'mu', type: 'range', label: { en: 'Mean of q', zh: 'q 的平均值' }, min: -4, max: 4, step: .01, value: 1 },
      { id: 'sd', type: 'range', label: { en: 'Standard deviation of q', zh: 'q 的標準差' }, min: .3, max: 4, step: .01, value: 1.2 },
      { id: 'sep', type: 'range', label: { en: 'Distance of each peak from 0', zh: '各峰到 0 的距離' }, min: 0, max: 3, step: .1, value: 2 },
      { id: 'w', type: 'range', label: { en: 'Weight of the left peak', zh: '左峰的權重' }, min: .1, max: .9, step: .05, value: .5 },
      { id: 'dir', type: 'select', label: { en: 'Map shows', zh: '右圖顯示' }, value: 'reverse', options: [{ value: 'forward', label: 'KL(p || q)' }, { value: 'reverse', label: 'KL(q || p)' }] },
      { id: 'f', type: 'button', label: { en: 'Minimise KL(p || q)', zh: '最小化 KL(p || q)' }, onClick: klFit('forward') },
      { id: 'r', type: 'button', primary: true, label: { en: 'Minimise KL(q || p)', zh: '最小化 KL(q || p)' }, onClick: klFit('reverse') }
    ],
    readouts: [{ id: 'kf', label: 'KL(p || q)' }, { id: 'kr', label: 'KL(q || p)' }],
    draw: function (d) {
      var v = d.v, lp = d.memo('lp', [v.sep, v.w], function () { return M.mixLog(v.sep, v.w); }), f = M[v.dir], P = d.panels.pdf, a = curve(function (x) { return v.w * gauss(x, -v.sep, PS) + (1 - v.w) * gauss(x, v.sep, PS); }, -6, 6, 240), b = curve(function (x) { return gauss(x, v.mu, v.sd); }, -6, 6, 240);
      CV.plot(P.ctx, { x: 0, y: 0, w: P.w, h: P.h, xlim: [-6, 6], ylim: [0, .72], xlabel: 'z', ylabel: { en: 'density', zh: '密度' }, series: [{ type: 'area', x: a.x, y: a.y, color: d.colors.c1 }, { type: 'line', x: a.x, y: a.y, color: d.colors.c1, label: 'p' }, { type: 'line', x: b.x, y: b.y, color: d.colors.c2, width: 2.6, label: 'q' }] });
      var nx = 36, ny = 28, im = d.memo('map', [lp, v.dir], function () { return CV.img(nx, ny, function (i, j) { return Math.log(1 + f(lp, -4 + 8 * (i + .5) / nx, .3 + 3.7 * (1 - (j + .5) / ny))); }); });
      P = d.panels.map; var pl = CV.plot(P.ctx, { x: 0, y: 0, w: P.w, h: P.h, xlim: [-4, 4], ylim: [.3, 4], yticks: [1, 2, 3, 4], grid: false, xlabel: { en: 'mean of q', zh: 'q 的平均值' }, ylabel: { en: 'standard deviation of q', zh: 'q 的標準差' }, series: [] }), B = pl.box;
      D.image(P.ctx, im, B.x, B.y, B.w, B.h, { min: 0, max: 2.2, cmap: 'gray', smooth: true }); D.dot(P.ctx, pl.X(v.mu), pl.Y(v.sd), 6, d.colors.c2, d.colors.paper);
      d.out('kf', CV.fix(M.forward(lp, v.mu, v.sd), 3)); d.out('kr', CV.fix(M.reverse(lp, v.mu, v.sd), 3));
    }
  });

  /* ───────────────────────────── 5. reparameterisation ───────────────────────────── */
  var GOAL = 2, REP = 1500;                                                  // toy loss f(z) = (z − 2)²
  M.gradients = function (mu, sd, n, eps) {                                  // two unbiased estimates of d/dμ E[f(z)], REP times each
    var A = [], B = [], i = 0; for (var r = 0; r < REP; r++) { var a = 0, b = 0; for (var k = 0; k < n; k++) { var e = eps[i++], z = mu + sd * e; a += 2 * (z - GOAL) / n; b += (z - GOAL) * (z - GOAL) * e / sd / n; } A.push(a); B.push(b); }
    return { path: A, score: B };
  };
  M.moments = function (a) { var m = 0, s = 0; a.forEach(function (x) { m += x / a.length; }); a.forEach(function (x) { s += (x - m) * (x - m) / a.length; }); return [m, Math.sqrt(s)]; };
  function hist(a, lo, hi, n) { var h = new Array(n).fill(0), x = []; a.forEach(function (v) { var i = Math.floor((v - lo) / (hi - lo) * n); if (i >= 0 && i < n) h[i] += 1 / a.length; }); for (var i = 0; i < n; i++) x.push(lo + (i + .5) * (hi - lo) / n); return { x: x, y: h }; }
  reg('vae-reparam', {
    title: { en: 'Move the randomness out of the way', zh: '把隨機性移到一旁' },
    try: { en: 'Move μ and σ and follow the lines: the noise values on top stay fixed. Then compare the two gradient estimates, first with 1 sample and then with 64.', zh: '移動 μ 與 σ 並觀察連線：上方的雜訊值固定不動。接著比較兩種梯度估計，先用 1 個樣本，再用 64 個。' },
    observe: { en: 'μ shifts all lines together and σ spreads them, so every z is a smooth function of both. Both estimates scatter around the exact gradient and equal it on average, apart from the chance error of 1500 repetitions, but the one without the trick has a long tail and scatters far more for the same number of samples.', zh: 'μ 讓所有連線一起平移，σ 讓它們散開，因此每個 z 都是兩者的平滑函數。兩種估計都分散在精確梯度附近，平均而言等於它（讀數的小差異來自只重複 1500 次），但不使用此技巧的估計帶有很長的尾巴，樣本數相同時分散程度大得多。' },
    panels: [
      { id: 'mapz', span: 6, ratio: .8, label: { en: 'Fixed noise values mapped to latent values', zh: '固定的雜訊值對應到潛在變數的值' }, caption: { en: 'Top: nine fixed draws of ε. Bottom: z = μ + σε. Dashed: the value 2 that the toy loss (z − 2)² prefers.', zh: '上方：九個固定的 ε。下方：z = μ + σε。虛線：玩具損失 (z − 2)² 偏好的數值 2。' } },
      { id: 'hist', span: 6, ratio: .8, label: { en: 'Spread of two gradient estimates', zh: '兩種梯度估計的分散程度' }, caption: { en: '1500 repeated estimates of the gradient with respect to μ. Dashed: exact value 2(μ − 2).', zh: '對 μ 的梯度重複估計 1500 次。虛線：精確值 2(μ − 2)。' } }
    ],
    controls: [
      { id: 'mu', type: 'range', label: { en: 'Mean μ', zh: '平均值 μ' }, min: -2, max: 3, step: .05, value: 0 },
      { id: 'sd', type: 'range', label: { en: 'Standard deviation σ', zh: '標準差 σ' }, min: .2, max: 1.6, step: .05, value: 1 },
      { id: 'n', type: 'select', label: { en: 'Samples for each estimate', zh: '每次估計的樣本數' }, value: 1, options: [{ value: 1, label: '1' }, { value: 8, label: '8' }, { value: 64, label: '64' }] }
    ],
    readouts: [{ id: 'e', label: { en: 'Exact gradient', zh: '精確梯度' } }, { id: 'a', label: { en: 'Reparameterised, mean ± sd', zh: '重參數化，平均 ± 標準差' } }, { id: 'b', label: { en: 'Without the trick, mean ± sd', zh: '不使用此技巧，平均 ± 標準差' } }],
    draw: function (d) {
      var v = d.v, E = [-1.6, -1.05, -.67, -.32, 0, .32, .67, 1.05, 1.6], p = d.panels.mapz, c = p.ctx, pad = 16, X = function (z) { return pad + (z + 4) / 8 * (p.w - 2 * pad); }, y0 = p.h * .36, y1 = p.h - 26, H = p.h * .2, i;
      var bell = function (y, m, s, col) { c.beginPath(); for (var t = -4; t <= 4.001; t += .05) c.lineTo(X(t), y - H * Math.min(1.6, gauss(t, m, s) / .4)); c.lineTo(X(4), y); c.lineTo(X(-4), y); c.closePath(); c.save(); c.globalAlpha = .22; c.fillStyle = col; c.fill(); c.restore(); };
      c.save(); c.beginPath(); c.rect(pad, 0, p.w - 2 * pad, p.h); c.clip(); bell(y0, 0, 1, d.colors.c1); bell(y1, v.mu, v.sd, d.colors.c2); E.forEach(function (e) { D.line(c, X(e), y0, X(v.mu + v.sd * e), y1, d.colors.ink3, 1.2); }); c.restore();
      [y0, y1].forEach(function (y) { D.line(c, pad, y, p.w - pad, y, d.colors.ink2, 1.2); }); D.line(c, X(GOAL), y0 + 8, X(GOAL), y1, d.colors.ink, 1.4, true);
      E.forEach(function (e) { D.dot(c, X(e), y0, 4, d.colors.c1, d.colors.paper); D.dot(c, X(v.mu + v.sd * e), y1, 4, d.colors.c2, d.colors.paper); });
      for (i = -4; i <= 4; i += 2) D.text(c, String(i).replace('-', '−'), X(i), y1 + 17, { align: 'center', size: 12, color: d.colors.ink3 });
      D.text(c, 'ε ~ N(0, 1)', pad, 16, { size: 13, color: d.colors.c1, bold: true }); D.text(c, 'z = μ + σε', pad, y0 + 22, { size: 13, color: d.colors.c2, bold: true, halo: true });
      var eps = d.memo('eps', [v.n], function () { var r = CV.rng(21), a = new Float64Array(REP * v.n); for (var j = 0; j < a.length; j++) a[j] = r.normal(); return a; }), G = d.memo('g', [v.mu, v.sd, eps], function () { return M.gradients(v.mu, v.sd, v.n, eps); });
      var ex = 2 * (v.mu - GOAL), a = M.moments(G.path), b = M.moments(G.score), R = Math.max(3.2 * a[1], 1.7 * b[1]), ha = hist(G.path, ex - R, ex + R, 41), hb = hist(G.score, ex - R, ex + R, 41); p = d.panels.hist;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [ex - R, ex + R], ylim: [0, 1.12 * Math.max.apply(null, ha.y.concat(hb.y))], xlabel: { en: 'estimated gradient', zh: '估計的梯度' }, ylabel: { en: 'share of estimates', zh: '估計次數的比例' }, yfmt: function (t) { return CV.fix(100 * t, 0) + '%'; }, series: [{ type: 'area', x: ha.x, y: ha.y, color: d.colors.c3, label: { en: 'reparameterised', zh: '重參數化' } }, { type: 'line', x: ha.x, y: ha.y, color: d.colors.c3 }, { type: 'line', x: hb.x, y: hb.y, color: d.colors.c2, dash: true, label: { en: 'without the trick', zh: '不使用此技巧' } }, { type: 'vline', x: ex, color: d.colors.ink, dash: true }] });
      var pm = function (q) { return CV.fix(q[0], 2).replace('-', '−') + ' ± ' + CV.fix(q[1], 2); }; d.out('e', CV.fix(ex, 2).replace('-', '−')); d.out('a', pm(a)); d.out('b', pm(b));
    }
  });

  /* ───────────────────────────── 6. estimating p(x) by sampling ───────────────────────────── */
  var NOISE = .3, NMAX = 4096, POSTV = NOISE * NOISE / (1 + NOISE * NOISE), QS = 1.3 * Math.sqrt(POSTV);     // decoder p(x|z) = N(z, 0.3² I); exact posterior variance; width of q
  M.mcSetup = function (k) { var r = CV.rng(5), x = []; for (var i = 0; i < k; i++) x.push(r.normal() + NOISE * r.normal()); return x; };
  M.exactLogP = function (x) { return x.reduce(function (s, v) { return s + logGauss(v, 0, Math.sqrt(1 + NOISE * NOISE)); }, 0); };
  M.logWeights = function (x, useQ, seed) {                                  // log of p(x|z) for z ~ prior, or of p(x|z) p(z) / q(z|x) for z ~ q
    var r = CV.rng(seed), out = new Float64Array(NMAX), first = [];
    for (var n = 0; n < NMAX; n++) { var s = 0, z0 = []; for (var i = 0; i < x.length; i++) { var m = x[i] / (1 + NOISE * NOISE), z = useQ ? m + QS * r.normal() : r.normal(); if (i < 2) z0.push(z); s += logGauss(x[i], z, NOISE); if (useQ) s += logGauss(z, 0, 1) - logGauss(z, m, QS); } out[n] = s; if (n < 200) first.push(z0); }
    return { w: out, z: first };
  };
  M.running = function (w) { var s = -Infinity, X = [], Y = [], next = 1; for (var n = 0; n < w.length; n++) { s = logSumExp(s, w[n]); if (n + 1 >= next || n + 1 === w.length) { X.push(Math.log10(n + 1)); Y.push(s - Math.log(n + 1)); next = Math.max(next + 1, next * 1.06); } } return { x: X, y: Y }; };
  M.carriers = function (w) { var a = Array.from(w).sort(function (p, q) { return q - p; }), top = a[0], tot = 0, s = 0, i; a.forEach(function (v) { tot += Math.exp(v - top); }); for (i = 0; i < a.length && s < .9 * tot; i++) s += Math.exp(a[i] - top); return i; };
  reg('vae-montecarlo', {
    title: { en: 'Estimating p(x) by drawing z', zh: '用抽取 z 的方式估計 p(x)' },
    try: { en: 'Raise the number of latent dimensions from 2 to 20 and compare the three blue curves with the green one.', zh: '把潛在空間的維度從 2 增加到 20，比較三條藍色曲線與綠色曲線。' },
    observe: { en: 'In a few dimensions both methods reach the dashed line. In many dimensions almost no prior sample explains x: a handful of lucky draws carry the whole sum, and the estimate stays far below the truth or jumps. Samples from q hit the right region every time.', zh: '維度低時，兩種方法都能到達虛線。維度高時，幾乎沒有任何來自先驗的樣本能解釋 x：整個總和只靠少數幸運的樣本，估計值不是遠低於真值就是突然跳動。來自 q 的樣本則每次都落在正確的區域。' },
    panels: [
      { id: 'run', span: 7, ratio: .7, label: { en: 'Running estimates of the log-likelihood', zh: '對數概似的累積估計' }, caption: { en: 'Blue: three runs with z from the prior. Green: z from q, with the correction p(z)/q(z | x). Dashed: exact value.', zh: '藍色：從先驗抽取 z 的三次執行。綠色：從 q 抽取 z，並乘上修正項 p(z)/q(z | x)。虛線：精確值。' } },
      { id: 'sc', span: 5, ratio: .98, label: { en: 'Samples in the first two latent dimensions', zh: '前兩個潛在維度中的樣本' }, caption: { en: '200 draws from the prior (blue) and from q (green), first two dimensions.', zh: '從先驗（藍）與 q（綠）各抽 200 個樣本，顯示前兩個維度。' } }
    ],
    controls: [{ id: 'k', type: 'range', label: { en: 'Latent dimensions', zh: '潛在維度' }, min: 2, max: 20, step: 1, value: 8 }],
    readouts: [{ id: 'e', label: { en: 'Exact log p(x)', zh: 'log p(x) 精確值' } }, { id: 'a', label: { en: 'Prior samples, first run', zh: '先驗樣本，第一次執行' } }, { id: 'b', label: { en: 'Samples from q', zh: '來自 q 的樣本' } }, { id: 'c', label: { en: 'Prior draws carrying 90% of the sum', zh: '貢獻總和 90% 的先驗樣本數' } }, { id: 'q', label: { en: 'The same for q', zh: 'q 的對應數目' } }],
    draw: function (d) {
      var R = d.memo('r', [d.v.k], function () { var x = M.mcSetup(d.v.k), N = [1, 2, 3].map(function (s) { return M.logWeights(x, false, s); }), Q = M.logWeights(x, true, 4); return { x: x, ex: M.exactLogP(x), N: N, Q: Q, rn: N.map(function (a) { return M.running(a.w); }), rq: M.running(Q.w), c: M.carriers(N[0].w), cq: M.carriers(Q.w) }; });
      var last = function (a) { return a.y[a.y.length - 1]; }, p = d.panels.run, span = Math.max(4, R.ex - Math.min.apply(null, R.rn.map(last)) + 4, d.v.k * 1.2);
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, Math.log10(NMAX)], xticks: [0, 1, 2, 3], xfmt: function (t) { return String(Math.pow(10, t)); }, ylim: [R.ex - 1.5 * span, R.ex + .5 * span], xlabel: { en: 'number of samples n (logarithmic)', zh: '樣本數 n（對數刻度）' }, ylabel: { en: 'log of the estimate', zh: '估計值的對數' }, series: R.rn.map(function (a) { return { type: 'line', x: a.x, y: a.y, color: d.colors.c1, width: 1.7 }; }).concat([{ type: 'line', x: R.rq.x, y: R.rq.y, color: d.colors.c3, width: 2.6 }, { type: 'hline', y: R.ex, color: d.colors.ink, dash: true, label: { en: 'exact', zh: '精確值' } }]) });
      p = d.panels.sc; var col = function (a, i) { return a.map(function (z) { return z[i]; }); };
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3.4, 3.4], ylim: [-3.4, 3.4], equal: true, xticks: [-2, 0, 2], yticks: [-2, 0, 2], xlabel: 'z₁', ylabel: 'z₂', series: [{ type: 'scatter', x: col(R.N[0].z, 0), y: col(R.N[0].z, 1), r: 2.4, color: d.colors.c1 }, { type: 'scatter', x: col(R.Q.z, 0), y: col(R.Q.z, 1), r: 2.4, color: d.colors.c3 }] });
      d.out('e', CV.fix(R.ex, 2).replace('-', '−')); d.out('a', CV.fix(last(R.rn[0]), 2).replace('-', '−')); d.out('b', CV.fix(last(R.rq), 2).replace('-', '−')); d.out('c', R.c + ' / ' + NMAX); d.out('q', R.cq + ' / ' + NMAX);
    }
  });

  /* ───────────────────────────── 7. evidence = ELBO + gap ───────────────────────────── */
  var S = .5;                                                                // decoder p(x|z) = N(w z, 0.5²), prior N(0, 1)
  M.elbo = function (x, w, m, s) {
    var v = w * w + S * S, pm = w * x / v, ps = S / Math.sqrt(v), rec = -.5 * LOG2PI - Math.log(S) - ((x - w * m) * (x - w * m) + w * w * s * s) / (2 * S * S), kl = M.klStd(m, s);
    var gap = Math.log(ps / s) + (s * s + (m - pm) * (m - pm)) / (2 * ps * ps) - .5;
    return { log: logGauss(x, 0, Math.sqrt(v)), rec: rec, kl: kl, elbo: rec - kl, gap: gap, pm: pm, ps: ps };
  };
  reg('vae-elbo', {
    title: { en: 'The evidence splits into ELBO and gap', zh: '證據可拆成 ELBO 與缺口' },
    try: { en: 'Move the mean and width of q until it covers the true posterior. Then press “Best q” and change the decoder weight w.', zh: '調整 q 的平均值與寬度，讓它蓋住真正的後驗。接著按「最佳的 q」，再改變解碼器權重 w。' },
    observe: { en: 'Moving q never moves the line log p(x): it only trades the gap against the ELBO. Changing w moves the line itself and also the true posterior, so a gap opens again. That is why encoder and decoder must be trained together.', zh: '移動 q 不會改變 log p(x) 這條線，只會讓缺口與 ELBO 此消彼長。改變 w 則會移動這條線，也會改變真正的後驗，於是缺口再度出現。這就是編碼器與解碼器必須一起訓練的原因。' },
    panels: [
      { id: 'pdf', span: 7, ratio: .68, label: { en: 'Prior, true posterior and q over the latent variable', zh: '潛在變數的先驗、真正後驗與 q' }, caption: { en: 'One observed value x, one latent variable z.', zh: '一個觀測值 x，一個潛在變數 z。' } },
      { id: 'bar', span: 5, ratio: .95, label: { en: 'Log-evidence as ELBO plus gap', zh: '對數證據等於 ELBO 加上缺口' }, caption: { en: 'The two blocks always end at log p(x). An ELBO below −9 is cut off.', zh: '兩個區塊的頂端永遠落在 log p(x)。低於 −9 的 ELBO 會被截斷。' } }
    ],
    controls: [
      { id: 'm', type: 'range', label: { en: 'Mean of q', zh: 'q 的平均值' }, min: -1, max: 3, step: .01, value: .4 },
      { id: 's', type: 'range', label: { en: 'Standard deviation of q', zh: 'q 的標準差' }, min: .1, max: 1.5, step: .01, value: .7 },
      { id: 'w', type: 'range', label: { en: 'Decoder weight w', zh: '解碼器權重 w' }, min: .2, max: 2.5, step: .05, value: 1 },
      { id: 'x', type: 'range', label: { en: 'Observed x', zh: '觀測值 x' }, min: 0, max: 3, step: .1, value: 1.5 },
      { id: 'b', type: 'button', primary: true, label: { en: 'Best q', zh: '最佳的 q' }, onClick: function (d) { var r = M.elbo(d.v.x, d.v.w, 0, 1); d.set('m', +CV.clamp(r.pm, -1, 3).toFixed(2)); d.set('s', +CV.clamp(r.ps, .1, 1.5).toFixed(2)); } }
    ],
    readouts: [{ id: 'l', label: 'log p(x)' }, { id: 'e', label: 'ELBO' }, { id: 'g', label: { en: 'Gap KL(q || posterior)', zh: '缺口 KL(q || 後驗)' } }, { id: 'r', label: { en: 'Reconstruction term', zh: '重建項' } }, { id: 'k', label: { en: 'KL(q || prior)', zh: 'KL(q || 先驗)' } }],
    draw: function (d) {
      var v = d.v, r = M.elbo(v.x, v.w, v.m, v.s), p = d.panels.pdf, a = curve(function (z) { return gauss(z, 0, 1); }, -3, 4, 240), b = curve(function (z) { return gauss(z, r.pm, r.ps); }, -3, 4, 240), q = curve(function (z) { return gauss(z, v.m, v.s); }, -3, 4, 240);
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3, 4], ylim: [0, 1.1 * Math.max.apply(null, b.y.concat(q.y, .5).map(function (t) { return Math.min(t, 2.2); }))], xlabel: 'z', ylabel: { en: 'density', zh: '密度' }, series: [{ type: 'line', x: a.x, y: a.y, color: d.colors.ink3, dash: true, label: { en: 'prior', zh: '先驗' } }, { type: 'area', x: b.x, y: b.y, color: d.colors.c1, label: { en: 'true posterior', zh: '真正的後驗' } }, { type: 'line', x: q.x, y: q.y, color: d.colors.c2, width: 2.6, label: 'q' }] });
      p = d.panels.bar; var lo = -9, pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1], ylim: [lo, 0], xticks: [], yticks: [-8, -6, -4, -2, 0], ylabel: 'nats', series: [] }), c = p.ctx, x0 = pl.X(.16), wd = pl.X(.56) - x0, ye = pl.Y(Math.max(lo, r.elbo)), yl = pl.Y(Math.max(lo, r.log)), yb = pl.Y(lo);
      c.fillStyle = d.colors.c3; c.fillRect(x0, ye, wd, yb - ye); c.fillStyle = d.colors.c2; c.fillRect(x0, yl, wd, ye - yl); D.line(c, pl.X(.04), yl, pl.X(.98), yl, d.colors.ink, 2, true);
      D.text(c, 'log p(x)', pl.X(.98), yl - 7, { align: 'right', size: 13, bold: true, halo: true }); if (yb - ye > 18) D.text(c, 'ELBO', pl.X(.6), (ye + yb) / 2, { size: 13, base: 'middle' }); if (ye - yl > 14) D.text(c, { en: 'gap', zh: '缺口' }, pl.X(.6), (ye + yl) / 2, { size: 13, base: 'middle' });
      var f = function (t) { return CV.fix(Math.abs(t) < 5e-4 ? 0 : t, 3).replace('-', '−'); }; d.out('l', f(r.log)); d.out('e', f(r.elbo)); d.out('g', f(r.gap)); d.out('r', f(r.rec)); d.out('k', f(r.kl));
    }
  });

  /* ───────────────────────────── 8. a tiny VAE, trained in the page ───────────────────────────── */
  var HID = 16, DECV = .01, STEPS = 1200, BATCH = 32;                        // hidden units, decoder variance 0.1², training length
  M.points = function (kind) { var r = CV.rng(7), X = [], C = [[-1, -.8], [1, -.6], [.1, .9], [-.9, .5]]; for (var i = 0; i < 200; i++) { if (kind === 'ring') { var a = r() * 2 * Math.PI; X.push([Math.cos(a) + r.normal(0, .05), Math.sin(a) + r.normal(0, .05)]); } else X.push([C[i % 4][0] + r.normal(0, .12), C[i % 4][1] + r.normal(0, .12)]); } return X; };
  /* one affine layer: `at` is its place in the flat parameter vector, weights first, then biases */
  function layer(at, a, b) { return { at: at, a: a, b: b, size: a * b + b }; }
  M.net = function (seed) {
    var r = CV.rng(seed), L = {}, n = 0; [['e1', 2, HID], ['mu', HID, 2], ['lv', HID, 2], ['d1', 2, HID], ['out', HID, 2]].forEach(function (q) { L[q[0]] = layer(n, q[1], q[2]); n += L[q[0]].size; });
    var p = new Float64Array(n); for (var i = 0; i < n; i++) p[i] = .7 * r.normal();
    ['mu', 'lv', 'out'].forEach(function (k) { var l = L[k]; for (var i = 0; i < l.size; i++) p[l.at + i] *= i >= l.a * l.b || k === 'lv' ? 0 : .4; }); p[L.lv.at + L.lv.a * 2] = p[L.lv.at + L.lv.a * 2 + 1] = -2;
    return { L: L, p: p, m: new Float64Array(n), v: new Float64Array(n), g: new Float64Array(n), t: 0, r: r };
  };
  function fwd(N, l, x) { var y = [], p = N.p; for (var j = 0; j < l.b; j++) { var s = p[l.at + l.a * l.b + j]; for (var i = 0; i < l.a; i++) s += p[l.at + j * l.a + i] * x[i]; y.push(s); } return y; }
  function back(N, l, x, dy) { var dx = new Array(l.a).fill(0), p = N.p, g = N.g; for (var j = 0; j < l.b; j++) { g[l.at + l.a * l.b + j] += dy[j]; for (var i = 0; i < l.a; i++) { g[l.at + j * l.a + i] += dy[j] * x[i]; dx[i] += dy[j] * p[l.at + j * l.a + i]; } } return dx; }
  var tanh = function (a) { return a.map(Math.tanh); }, dtanh = function (h, d) { return d.map(function (v, i) { return v * (1 - h[i] * h[i]); }); };
  M.encode = function (N, x) { var h = tanh(fwd(N, N.L.e1, x)); return { h: h, mu: fwd(N, N.L.mu, h), sd: fwd(N, N.L.lv, h).map(function (v) { return Math.exp(v / 2); }) }; };
  M.decode = function (N, z) { return fwd(N, N.L.out, tanh(fwd(N, N.L.d1, z))); };
  /* loss of one example and its gradient, added to N.g; beta === null is a plain autoencoder (no noise, no KL) */
  M.backprop = function (N, x, e, beta, scale) {
    var ae = beta === null, q = M.encode(N, x), z = q.mu.map(function (m, i) { return ae ? m : m + q.sd[i] * e[i]; }), k = tanh(fwd(N, N.L.d1, z)), y = fwd(N, N.L.out, k), kl = ae ? 0 : M.klStd(q.mu[0], q.sd[0]) + M.klStd(q.mu[1], q.sd[1]);
    var dy = y.map(function (v, i) { return scale * (v - x[i]) / DECV; }), dz = back(N, N.L.d1, z, dtanh(k, back(N, N.L.out, k, dy)));
    var dh = back(N, N.L.mu, q.h, dz.map(function (v, i) { return v + (ae ? 0 : scale * beta * q.mu[i]); }));
    if (!ae) back(N, N.L.lv, q.h, dz.map(function (v, i) { return .5 * (v * e[i] * q.sd[i] + scale * beta * (q.sd[i] * q.sd[i] - 1)); })).forEach(function (v, i) { dh[i] += v; });
    back(N, N.L.e1, x, dtanh(q.h, dh));
    return ((y[0] - x[0]) * (y[0] - x[0]) + (y[1] - x[1]) * (y[1] - x[1])) / 2 / DECV + (ae ? 0 : beta * kl);
  };
  M.train = function (N, X, beta, steps) {                                   // Adam
    for (var s = 0; s < steps; s++) {
      N.g.fill(0); for (var b = 0; b < BATCH; b++) M.backprop(N, X[N.r.int(0, X.length - 1)], [N.r.normal(), N.r.normal()], beta, 1 / BATCH);
      N.t++; var lr = N.t > .67 * STEPS ? .004 : .015, c1 = 1 - Math.pow(.9, N.t), c2 = 1 - Math.pow(.999, N.t);
      for (var i = 0; i < N.p.length; i++) { N.m[i] = .9 * N.m[i] + .1 * N.g[i]; N.v[i] = .999 * N.v[i] + .001 * N.g[i] * N.g[i]; N.p[i] -= lr * N.m[i] / c1 / (Math.sqrt(N.v[i] / c2) + 1e-8); }
    }
  };
  var PRIOR = (function () { var r = CV.rng(3), a = []; for (var i = 0; i < 300; i++) a.push([r.normal(), r.normal()]); return a; })();
  M.report = function (N, X, beta) {
    var q = X.map(function (x) { return M.encode(N, x); }), gen = PRIOR.map(function (z) { return M.decode(N, z); }), rec = 0, kl = 0, far = 0;
    q.forEach(function (e, i) { var y = M.decode(N, e.mu); rec += ((y[0] - X[i][0]) * (y[0] - X[i][0]) + (y[1] - X[i][1]) * (y[1] - X[i][1])) / X.length; kl += (M.klStd(e.mu[0], e.sd[0]) + M.klStd(e.mu[1], e.sd[1])) / X.length; });
    gen.forEach(function (y) { var m = Infinity; X.forEach(function (x) { m = Math.min(m, Math.hypot(x[0] - y[0], x[1] - y[1])); }); if (m > .2) far++; });
    return { q: q, gen: gen, rec: rec, kl: beta === null ? null : kl, far: far / gen.length };
  };
  function betaOf(d) { return d.v.b < 0 ? null : d.v.b; }
  function fresh(d) { d.stop(); d.state.net = M.net(2); d.state.X = M.points(d.v.kind); }
  function trained(d) { fresh(d); M.train(d.state.net, d.state.X, betaOf(d), STEPS); }
  reg('vae-tiny', {
    title: { en: 'Sample from an autoencoder and from a VAE', zh: '分別從自編碼器與 VAE 取樣' },
    try: { en: 'The model is already trained. Switch from the VAE to the plain autoencoder, then try β = 0.1, 5 and 80. “Train again” shows the 1200 training steps.', zh: '模型已經訓練好。先從 VAE 切換到一般自編碼器，再試 β = 0.1、5 與 80。「重新訓練」會播放 1200 個訓練步驟。' },
    observe: { en: 'The autoencoder reconstructs best, but its codes leave holes, and decoding random z gives points away from the data. The VAE makes each code a small cloud and moves the clouds to where the prior has most of its probability, so most samples land on the data. A hole can remain, here in the middle. At β = 80 every cloud equals the prior, z carries no information, and all samples fall almost on one point.', zh: '自編碼器的重建最好，但編碼之間留有空洞，把隨機的 z 解碼會得到遠離資料的點。VAE 讓每個編碼成為一小團雲，並把這些雲移到先驗機率較高的地方，因此大多數樣本都落在資料上。空洞仍可能存在，此處就在中央。β = 80 時，每團雲都等於先驗，z 不帶任何資訊，所有樣本幾乎都落在同一點。' },
    panels: [
      { id: 'lat', span: 6, ratio: 1, label: { en: 'Latent space', zh: '潛在空間' }, caption: { en: 'Orange: codes of the 200 data points, ellipses of one standard deviation for the VAE. Dashed: circles of radius 1 and 2 of the prior.', zh: '橘色：200 個資料點的編碼；VAE 另畫出一個標準差的橢圓。虛線：先驗分布半徑 1 與 2 的圓。' } },
      { id: 'dat', span: 6, ratio: 1, label: { en: 'Data and generated samples', zh: '資料與生成的樣本' }, caption: { en: 'Blue: data. Green rings: 300 samples, z drawn from N(0, I) and decoded.', zh: '藍色：資料。綠圈：300 個樣本，由 N(0, I) 抽取 z 後解碼。' } }
    ],
    controls: [
      { id: 'b', type: 'select', label: { en: 'Model', zh: '模型' }, value: 1, onChange: trained, options: [{ value: -1, label: { en: 'Plain autoencoder', zh: '一般自編碼器' } }, { value: .1, label: 'VAE, β = 0.1' }, { value: 1, label: 'VAE, β = 1' }, { value: 5, label: 'VAE, β = 5' }, { value: 80, label: 'VAE, β = 80' }] },
      { id: 'kind', type: 'select', label: { en: 'Data', zh: '資料' }, value: 'ring', onChange: trained, options: [{ value: 'ring', label: { en: 'Ring', zh: '圓環' } }, { value: 'four', label: { en: 'Four groups', zh: '四個群' } }] },
      { id: 'go', type: 'button', primary: true, label: { en: 'Train again', zh: '重新訓練' }, onClick: function (d) { fresh(d); d.every(50, function () { M.train(d.state.net, d.state.X, betaOf(d), 20); return d.state.net.t < STEPS; }); } }
    ],
    init: trained,
    readouts: [{ id: 't', label: { en: 'Training step', zh: '訓練步數' } }, { id: 'r', label: { en: 'Squared reconstruction error', zh: '重建平方誤差' } }, { id: 'k', label: { en: 'Mean KL to the prior', zh: '與先驗的平均 KL' } }, { id: 'f', label: { en: 'Samples far from the data (> 0.2)', zh: '遠離資料的樣本（> 0.2）' } }],
    draw: function (d) {
      var N = d.state.net, X = d.state.X, ae = d.v.b < 0, R = M.report(N, X, betaOf(d)), p = d.panels.lat, c = p.ctx, pl;
      pl = CV.plot(c, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3.2, 3.2], ylim: [-3.2, 3.2], equal: true, xticks: [-2, 0, 2], yticks: [-2, 0, 2], xlabel: 'z₁', ylabel: 'z₂', series: [] });
      var u = pl.X(1) - pl.X(0); c.save(); c.beginPath(); c.rect(pl.box.x, pl.box.y, pl.box.w, pl.box.h); c.clip();
      if (!ae) R.q.forEach(function (e) { c.globalAlpha = .16; D.ellipse(c, pl.X(e.mu[0]), pl.Y(e.mu[1]), e.sd[0] * u, e.sd[1] * u, 0, null, d.colors.c2); }); c.globalAlpha = 1;
      R.q.forEach(function (e) { D.dot(c, pl.X(e.mu[0]), pl.Y(e.mu[1]), 2.2, d.colors.c2, false); }); c.setLineDash([5, 4]); [1, 2].forEach(function (r) { D.ellipse(c, pl.X(0), pl.Y(0), r * u, r * u, 0, d.colors.ink2, null, 1.4); }); c.restore();
      p = d.panels.dat; pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-1.7, 1.7], ylim: [-1.7, 1.7], equal: true, xticks: [-1, 0, 1], yticks: [-1, 0, 1], xlabel: 'x₁', ylabel: 'x₂', series: [{ type: 'scatter', x: X.map(function (a) { return a[0]; }), y: X.map(function (a) { return a[1]; }), r: 2.6, color: d.colors.c1 }] });
      c = p.ctx; c.save(); c.beginPath(); c.rect(pl.box.x, pl.box.y, pl.box.w, pl.box.h); c.clip(); R.gen.forEach(function (y) { D.ellipse(c, pl.X(y[0]), pl.Y(y[1]), 3.4, 3.4, 0, d.colors.c3, null, 1.5); }); c.restore();
      d.out('t', String(N.t)); d.out('r', R.rec < 5e-4 ? '< 0.0005' : CV.fix(R.rec, 4)); d.out('k', R.kl === null ? { en: 'not used', zh: '不使用' } : CV.fix(R.kl, 2) + ' nats'); d.out('f', CV.fix(100 * R.far, 0) + '%');
    }
  });

  /* ───────────────────────────── 9. β, reconstruction and collapse in a linear VAE ───────────────────────────── */
  var LAM = [3, 2, 1.3, .8, .4, .15], SV = .1;                               // data variance along six directions; decoder variance
  M.linearVAE = function (beta) {                                            // exact optimum of the β-VAE loss for a linear Gaussian model
    var c = beta * SV; return { c: c, dims: LAM.map(function (l) { return { on: l > c, err: Math.min(l, c), w2: Math.max(0, l - c), kl: l > c ? .5 * Math.log(l / c) : 0 }; }) };
  };
  function sum(a, k) { return a.reduce(function (s, q) { return s + q[k]; }, 0); }
  reg('vae-beta', {
    title: { en: 'Which latent variables survive the KL term?', zh: '哪些潛在變數能在 KL 項之下存活？' },
    try: { en: 'Start at β = 1 and move β up slowly. Watch the level rise and the directions disappear one after another.', zh: '從 β = 1 開始慢慢調高 β，觀察水位上升，以及各個方向如何逐一消失。' },
    observe: { en: 'A direction is encoded only while its variance is above the level βs². Below it, the model saves more KL than it loses in reconstruction, and that latent variable collapses to the prior. The right-hand curve is the price: fewer nats, larger error.', zh: '只有變異數高於水位 βs² 的方向會被編碼。低於水位時，模型省下的 KL 多於損失的重建品質，該潛在變數便塌縮成先驗。右圖的曲線就是代價：nats 越少，誤差越大。' },
    panels: [
      { id: 'bar', span: 7, ratio: .66, label: { en: 'Variance of six data directions and the level', zh: '六個資料方向的變異數與水位' }, caption: { en: 'Green: variance the decoder reproduces. Pale: variance lost as reconstruction error. Dashed: level βs², with s² = 0.1.', zh: '綠色：解碼器能重現的變異數。淺色：成為重建誤差的變異數。虛線：水位 βs²，其中 s² = 0.1。' } },
      { id: 'rd', span: 5, ratio: .92, label: { en: 'Reconstruction error against KL', zh: '重建誤差與 KL 的關係' }, caption: { en: 'Every β gives one point of this curve.', zh: '每個 β 對應曲線上的一點。' } }
    ],
    controls: [{ id: 'lb', type: 'range', label: 'β', min: -1, max: 1.6, step: .02, value: 0, format: function (v) { return CV.fmt(Math.pow(10, v), 2); } }],
    readouts: [{ id: 'n', label: { en: 'Active latent variables', zh: '有作用的潛在變數' } }, { id: 'k', label: { en: 'KL, total', zh: 'KL 總和' } }, { id: 'e', label: { en: 'Squared reconstruction error', zh: '重建平方誤差' } }],
    draw: function (d) {
      var R = M.linearVAE(Math.pow(10, d.v.lb)), q = R.dims, p = d.panels.bar, ids = q.map(function (_, i) { return i + 1; }), n = q.filter(function (a) { return a.on; }).length;
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [.4, 6.6], ylim: [0, 4], xticks: ids, xlabel: { en: 'latent variable (one for each data direction)', zh: '潛在變數（每個資料方向一個）' }, ylabel: { en: 'variance', zh: '變異數' }, series: [] }), c = p.ctx;
      q.forEach(function (a, i) { var x = pl.X(i + .65), w = pl.X(i + 1.35) - x, y = pl.Y(LAM[i]), m = pl.Y(a.err), b = pl.Y(0); c.fillStyle = d.colors.c2Soft; c.fillRect(x, m, w, b - m); c.fillStyle = d.colors.c3; c.fillRect(x, y, w, m - y); c.strokeStyle = d.colors.ink2; c.lineWidth = 1; c.strokeRect(x, y, w, b - y); if (!a.on) D.text(c, { en: 'collapsed', zh: '塌縮' }, x + w / 2, y - 6, { align: 'center', size: 12, color: d.colors.ink2, halo: true }); });
      D.line(c, pl.box.x, pl.Y(Math.min(4, R.c)), pl.box.x + pl.box.w, pl.Y(Math.min(4, R.c)), d.colors.c2, 2.2, true);
      p = d.panels.rd; var X = [], Y = []; for (var t = -1; t <= 1.6; t += .02) { var z = M.linearVAE(Math.pow(10, t)).dims; X.push(sum(z, 'kl')); Y.push(sum(z, 'err')); }
      pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 14], ylim: [0, 8], xlabel: { en: 'KL (nats)', zh: 'KL（nats）' }, ylabel: { en: 'squared error', zh: '平方誤差' }, series: [{ type: 'line', x: X, y: Y, color: d.colors.c1 }] }); D.dot(p.ctx, pl.X(sum(q, 'kl')), pl.Y(sum(q, 'err')), 6, d.colors.c2, d.colors.paper);
      d.out('n', n + ' / 6'); d.out('k', CV.fix(sum(q, 'kl'), 2) + ' nats'); d.out('e', CV.fix(sum(q, 'err'), 2));
    }
  });
})();
