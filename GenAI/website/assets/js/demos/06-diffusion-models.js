/* Chapter 6, Diffusion Models: interactive figures.
   Everything is computed while the page is open. The data sets are toys (numbers, points in the plane, 16 × 16 pictures),
   so in most figures the ideal noise prediction is known exactly; dm-train is the one figure in which a network learns it.
   Convention of the chapter: t = 1 … T, ab[0] = 1, ab[t] = product of (1 − β). */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, M = CV.dm = {};       // CV.dm: the mathematics, open to test scripts
  var SQ2PI = Math.sqrt(2 * Math.PI);
  function gauss(x, m, s) { var u = (x - m) / s; return Math.exp(-.5 * u * u) / (s * SQ2PI); }
  function range(a, b, n) { var r = []; for (var i = 0; i <= n; i++) r.push(a + (b - a) * i / n); return r; }
  function meanSd(a) { var m = 0, v = 0, i; for (i = 0; i < a.length; i++) m += a[i] / a.length; for (i = 0; i < a.length; i++) v += (a[i] - m) * (a[i] - m) / a.length; return { m: m, s: Math.sqrt(v) }; }
  /* histogram as a density: bar centres and heights */
  function hist(a, lo, hi, n) { var y = new Array(n).fill(0), w = (hi - lo) / n, x = []; for (var i = 0; i < a.length; i++) { var k = Math.floor((a[i] - lo) / w); if (k >= 0 && k < n) y[k] += 1 / a.length / w; } for (i = 0; i < n; i++) x.push(lo + (i + .5) * w); return { x: x, y: y }; }

  /* ── noise schedules ── */
  M.fromBetas = function (b) { var ab = [1]; for (var t = 1; t <= b.length; t++) ab.push(ab[t - 1] * (1 - b[t - 1])); return ab; };
  M.linear = function (T, b0, b1) { var b = []; for (var t = 1; t <= T; t++) b.push(b0 + (b1 - b0) * (t - 1) / (T - 1)); return M.fromBetas(b); };
  M.cosine = function (T) { var f = function (t) { var c = Math.cos((t / T + .008) / 1.008 * Math.PI / 2); return c * c; }, b = []; for (var t = 1; t <= T; t++) b.push(Math.min(.999, 1 - f(t) / f(t - 1))); return M.fromBetas(b); };
  var LIN = M.LIN = M.linear(1000, 1e-4, .02), COS = M.COS = M.cosine(1000), SHORT = M.SHORT = M.linear(100, .001, .1);

  /* ── a mixture of Gaussians on the line, after noising to signal level ab ── */
  var MIX = M.MIX = [{ w: .35, m: -1.2, s: .2 }, { w: .65, m: .8, s: .3 }];
  M.pdf = function (x, ab, mix) { var p = 0; (mix || MIX).forEach(function (c) { p += c.w * gauss(x, Math.sqrt(ab) * c.m, Math.sqrt(ab * c.s * c.s + 1 - ab)); }); return p; };
  /* E[noise | x_t = x]: what a perfectly trained network returns */
  M.eps = function (x, ab, mix) {
    mix = mix || MIX; var W = 0, e = 0, l0 = 0, a = Math.sqrt(ab), k, c, v, d, l;   // l0: log weight of the first part, so that nothing underflows
    for (k = 0; k < mix.length; k++) { c = mix[k]; v = ab * c.s * c.s + 1 - ab; d = x - a * c.m; l = Math.log(c.w / Math.sqrt(v)) - .5 * d * d / v; if (!k) l0 = l; l = Math.exp(Math.min(600, l - l0)); W += l; e += l * d / v; }
    return Math.sqrt(1 - ab) * e / W;
  };
  M.draw = function (g, mix) { mix = mix || MIX; var u = g(), k = 0; while (k < mix.length - 1 && u > mix[k].w) { u -= mix[k].w; k++; } return g.normal(mix[k].m, mix[k].s); };
  /* one reverse step from level a to the cleaner level b (a < b). eta = 0: DDIM, eta = 1: DDPM */
  M.sigma = function (a, b, eta) { return eta * Math.sqrt(Math.max(0, (1 - b) / (1 - a) * (1 - a / b))); };
  M.step = function (x, e, a, b, eta, z) { var s = M.sigma(a, b, eta), x0 = (x - Math.sqrt(1 - a) * e) / Math.sqrt(a); return Math.sqrt(b) * x0 + Math.sqrt(Math.max(0, 1 - b - s * s)) * e + s * z; };
  /* S time steps spread evenly over 1 … T, plus 0 */
  M.times = function (T, S) { var r = []; for (var i = S; i >= 0; i--) r.push(Math.round(T * i / S)); return r; };
  /* mean of the reverse step in the two forms of the text */
  M.muNoise = function (x, e, abt, abp) { var al = abt / abp; return (x - (1 - al) / Math.sqrt(1 - abt) * e) / Math.sqrt(al); };
  M.muPost = function (x0, xt, abt, abp) { var al = abt / abp; return (Math.sqrt(abp) * (1 - al) * x0 + Math.sqrt(al) * (1 - abp) * xt) / (1 - abt); };
  M.varPost = function (abt, abp) { return (1 - abp) / (1 - abt) * (1 - abt / abp); };

  /* ───────────────────────────── 1. forward process on a picture ───────────────────────────── */
  function dB(ab) { return 10 * Math.log10(ab / (1 - ab)); }
  function noisy(im, ab, seed) { var g = CV.rng(seed), a = Math.sqrt(ab), b = Math.sqrt(1 - ab); return CV.map(im, function (v) { return a * (v / 127.5 - 1) + b * g.normal(0, 1); }); }
  reg('dm-forward', {
    title: { en: 'One picture, two noise schedules', zh: '同一張影像，兩種雜訊排程' },
    try: { en: 'Move $t$ slowly from 0 to 1000 and note where the objects disappear under each schedule. Then compare both pictures at $t=600$.', zh: '把 $t$ 由 0 慢慢移到 1000，留意物件在兩種排程下各在何時消失。再比較 $t=600$ 時的兩張圖。' },
    observe: { en: 'Both schedules start at the clean picture and end at pure noise, but the linear one gets there sooner: at $t=600$ the cosine schedule still keeps much more of the picture. Both pictures use the same noise pattern, so only the weights differ.', zh: '兩種排程都從乾淨的影像開始，以純雜訊結束，但線性排程較早到達：在 $t=600$ 時，餘弦排程保留的影像明顯較多。兩張圖使用同一組雜訊，差別只在權重。' },
    panels: [
      { id: 'a', span: 3, spanM: 6, ratio: 1, label: { en: 'Noisy picture, linear schedule', zh: '線性排程下的帶雜訊影像' }, caption: { en: '$x_t$, linear schedule', zh: '$x_t$，線性排程' } },
      { id: 'b', span: 3, spanM: 6, ratio: 1, label: { en: 'Noisy picture, cosine schedule', zh: '餘弦排程下的帶雜訊影像' }, caption: { en: '$x_t$, cosine schedule', zh: '$x_t$，餘弦排程' } },
      { id: 'c', span: 6, height: function (w) { return Math.max(230, Math.min(300, w * .62)); }, label: { en: 'Weight of the picture against time', zh: '影像權重隨時間的變化' }, caption: { en: 'Weight of the picture, $\\sqrt{\\bar\\alpha_t}$', zh: '影像的權重 $\\sqrt{\\bar\\alpha_t}$' } }
    ],
    controls: [
      { id: 't', type: 'range', label: { en: 'Time step t', zh: '時間步 t' }, min: 0, max: 1000, step: 10, value: 300 },
      { id: 'im', type: 'image', label: { en: 'Picture', zh: '影像' }, value: 'coins', max: 128, options: [
        { value: 'coins', label: { en: 'Coins', zh: '硬幣' }, make: function () { return CV.test.coins(112, 112); } },
        { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(112, 112); } }] }
    ],
    readouts: [{ id: 'la', label: { en: 'Linear: picture, noise', zh: '線性：影像、雜訊' } }, { id: 'ls', label: { en: 'Linear: SNR', zh: '線性：SNR' } }, { id: 'ca', label: { en: 'Cosine: picture, noise', zh: '餘弦：影像、雜訊' } }, { id: 'cs', label: { en: 'Cosine: SNR', zh: '餘弦：SNR' } }],
    draw: function (d) {
      var im = d.image('im'), t = d.v.t, o = { min: -1.6, max: 1.6 };
      [['a', LIN], ['b', COS]].forEach(function (q) { var p = d.panels[q[0]], n = d.memo('n' + q[0], [im, t], function () { return noisy(im, q[1][t], 5); }), k = Math.min(p.w / im.w, p.h / im.h); D.image(p.ctx, n, (p.w - k * im.w) / 2, (p.h - k * im.h) / 2, k * im.w, k * im.h, o); });
      var p = d.panels.c, x = range(0, 1000, 200), f = function (A) { return x.map(function (v) { return Math.sqrt(A[v]); }); };
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w - 10, h: p.h, xlim: [0, 1000], ylim: [0, 1.02], yticks: [0, .25, .5, .75, 1], xlabel: { en: 'time step t', zh: '時間步 t' }, series: [
        { type: 'line', x: x, y: f(LIN), color: d.colors.c1, label: { en: 'linear', zh: '線性' } }, { type: 'line', x: x, y: f(COS), color: d.colors.c2, dash: true, label: { en: 'cosine', zh: '餘弦' } }, { type: 'vline', x: t, color: d.colors.ink3 }] });
      var w = function (A) { return CV.fix(Math.sqrt(A[t]), 2) + ', ' + CV.fix(Math.sqrt(1 - A[t]), 2); }, s = function (A) { return t ? CV.fix(dB(A[t]), 1) + ' dB' : { en: 'no noise', zh: '沒有雜訊' }; };
      d.out('la', w(LIN)); d.out('ls', s(LIN)); d.out('ca', w(COS)); d.out('cs', s(COS));
    }
  });

  /* ───────────────────────────── 2. a small network learns the noise ───────────────────────────── */
  var TT = 100, H = 32, IN = 7;
  /* two hidden layers with tanh; input: x and six waves of t (the time embedding) */
  M.net = function (seed) {
    var g = CV.rng(seed), sizes = [[H, IN], [H, H], [1, H]], P = [];
    sizes.forEach(function (s, l) { var W = new Float64Array(s[0] * s[1]), b = new Float64Array(s[0]), k = l === 2 ? .02 : 1 / Math.sqrt(s[1]); for (var i = 0; i < W.length; i++) W[i] = g.normal(0, k); P.push(W, b); });
    return { P: P, m: P.map(function (a) { return new Float64Array(a.length); }), v: P.map(function (a) { return new Float64Array(a.length); }), n: 0, g: g };
  };
  var EMB = (function () { var e = []; for (var t = 0; t <= TT; t++) { var r = []; [1, 2, 4].forEach(function (k) { r.push(Math.sin(k * Math.PI * t / TT / 2), Math.cos(k * Math.PI * t / TT / 2)); }); e.push(r); } return e; })();
  M.fwd = function (N, x, t, h1, h2) {
    var P = N.P, i, j, s, e = EMB[t];
    for (i = 0; i < H; i++) { s = P[1][i] + P[0][i * IN] * x; for (j = 1; j < IN; j++) s += P[0][i * IN + j] * e[j - 1]; h1[i] = Math.tanh(s); }
    for (i = 0; i < H; i++) { s = P[3][i]; for (j = 0; j < H; j++) s += P[2][i * H + j] * h1[j]; h2[i] = Math.tanh(s); }
    s = P[5][0]; for (j = 0; j < H; j++) s += P[4][j] * h2[j]; return s;
  };
  /* Algorithm 1 of the text: one gradient step (Adam) on a batch of random (x0, t, noise) */
  M.trainStep = function (N, B) {
    var P = N.P, G = P.map(function (a) { return new Float64Array(a.length); }), h1 = new Float64Array(H), h2 = new Float64Array(H), d1 = new Float64Array(H), loss = 0, b, i, j, t, e, x, r, q, E;
    for (b = 0; b < B; b++) {
      t = N.g.int(1, TT); e = N.g.normal(0, 1); x = Math.sqrt(SHORT[t]) * M.draw(N.g) + Math.sqrt(1 - SHORT[t]) * e;
      r = M.fwd(N, x, t, h1, h2) - e; loss += r * r / B; r *= 2 / B; E = EMB[t];
      G[5][0] += r; d1.fill(0);
      for (i = 0; i < H; i++) { G[4][i] += r * h2[i]; q = r * P[4][i] * (1 - h2[i] * h2[i]); G[3][i] += q; for (j = 0; j < H; j++) { G[2][i * H + j] += q * h1[j]; d1[j] += q * P[2][i * H + j]; } }
      for (i = 0; i < H; i++) { q = d1[i] * (1 - h1[i] * h1[i]); G[1][i] += q; G[0][i * IN] += q * x; for (j = 1; j < IN; j++) G[0][i * IN + j] += q * E[j - 1]; }
    }
    N.n++; var lr = .005 * (N.n < FULL ? .5 + .5 * Math.cos(Math.PI * N.n / FULL) : 0) + 1e-5, c1 = 1 - Math.pow(.9, N.n), c2 = 1 - Math.pow(.999, N.n);
    P.forEach(function (a, l) { var m = N.m[l], v = N.v[l], g = G[l]; for (i = 0; i < a.length; i++) { m[i] = .9 * m[i] + .1 * g[i]; v[i] = .999 * v[i] + .001 * g[i] * g[i]; a[i] -= lr * m[i] / c1 / (Math.sqrt(v[i] / c2) + 1e-8); } });
    return loss;
  };
  /* the network on a grid of x for every t, then Algorithm 2 with linear interpolation in that table */
  var GX = 5, GN = 100;
  M.table = function (N) { var h1 = new Float64Array(H), h2 = new Float64Array(H), T = []; for (var t = 0; t <= TT; t++) { var r = new Float64Array(GN + 1); if (t) for (var i = 0; i <= GN; i++) r[i] = M.fwd(N, -GX + 2 * GX * i / GN, t, h1, h2); T.push(r); } return T; };
  function look(r, x) { var u = CV.clamp((x + GX) / 2 / GX * GN, 0, GN - 1e-6), i = Math.floor(u); return r[i] + (u - i) * (r[i + 1] - r[i]); }
  M.sampleTable = function (T, n, seed) { var g = CV.rng(seed), out = []; for (var i = 0; i < n; i++) { var x = g.normal(0, 1); for (var t = TT; t > 0; t--) x = M.step(x, look(T[t], x), SHORT[t], SHORT[t - 1], 1, t > 1 ? g.normal(0, 1) : 0); out.push(x); } return out; };
  /* smallest loss any network can reach: the part of the noise that x_t does not reveal */
  M.floor = function (n) { var g = CV.rng(77), s = 0; for (var i = 0; i < n; i++) { var t = g.int(1, TT), e = g.normal(0, 1), x = Math.sqrt(SHORT[t]) * M.draw(g) + Math.sqrt(1 - SHORT[t]) * e, r = e - M.eps(x, SHORT[t]); s += r * r / n; } return s; };
  var FULL = 3000;
  function trainReset(d) { d.stop(); d.state.net = M.net(3); d.state.loss = []; d.state.tab = null; }
  function trainSome(d) { var N = d.state.net, L = d.state.loss; for (var i = 0; i < 15 && N.n < FULL; i++) L.push(M.trainStep(N, 64)); if (N.n % 300 === 0 || N.n >= FULL) d.state.tab = null; return N.n < FULL; }
  reg('dm-train', {
    title: { en: 'Train a noise predictor, then sample from it', zh: '訓練一個雜訊預測網路，再用它取樣' },
    try: { en: 'Look at the samples of the untrained network, then press Train and wait until step 3000. Move $t$ to compare the learned curve with the exact one.', zh: '先看未訓練網路產生的樣本，再按「訓練」並等到第 3000 步。移動 $t$，比較學到的曲線與精確答案。' },
    observe: { en: 'Before training most samples land outside the plot. The loss then falls quickly and stays near the dashed line, far above zero: $x_t$ does not reveal all of the noise. While the loss already looks flat, the bars still change, and they end close to the data.', zh: '訓練前，大多數樣本落在圖外。訓練開始後，損失很快下降，之後停在虛線附近，離零很遠，因為 $x_t$ 沒有透露雜訊的全部資訊。損失看似不再變化時，長條仍在改變，最後接近資料。' },
    panels: [
      { id: 'l', span: 4, height: function () { return 260; }, label: { en: 'Training loss', zh: '訓練損失' }, caption: { en: 'Loss, mean of 50 steps. Dashed: lowest possible value.', zh: '損失（每 50 步平均）。虛線：可能的最小值。' } },
      { id: 'e', span: 4, height: function () { return 260; }, label: { en: 'Predicted noise against x', zh: '預測雜訊與 x 的關係' }, caption: { en: 'Predicted noise at time $t$ for every input $x_t$.', zh: '時間 $t$ 時，每個輸入 $x_t$ 對應的預測雜訊。' } },
      { id: 'h', span: 4, height: function () { return 260; }, label: { en: 'Histogram of samples and data density', zh: '樣本直方圖與資料密度' }, caption: { en: 'Bars: 3000 samples of the network. Curve: data density.', zh: '長條：網路產生的 3000 個樣本。曲線：資料的密度。' } }
    ],
    controls: [
      { id: 't', type: 'range', label: { en: 'Show the prediction at t', zh: '顯示哪個 t 的預測' }, min: 1, max: TT, step: 1, value: 30 },
      { id: 'go', type: 'button', primary: true, label: { en: 'Train / pause', zh: '訓練／暫停' }, onClick: function (d) { if (d.running()) { d.stop(); d.state.tab = null; return; } if (d.state.net.n >= FULL) trainReset(d); d.every(40, trainSome); } },
      { id: 'new', type: 'button', label: { en: 'Forget the weights', zh: '重新初始化權重' }, onClick: trainReset }
    ],
    init: trainReset,
    readouts: [{ id: 'n', label: { en: 'Gradient steps', zh: '梯度步數' } }, { id: 'l', label: { en: 'Recent loss', zh: '近期損失' } }, { id: 'f', label: { en: 'Lowest possible loss', zh: '可能的最小損失' } }],
    draw: function (d) {
      var S = d.state, N = S.net, L = S.loss, C = d.colors, fl = d.memo('floor', [], function () { return M.floor(60000); }), p = d.panels.l, x = [], y = [], i, s;
      for (i = 0; i + 50 <= L.length; i += 50) { s = 0; for (var j = 0; j < 50; j++) s += L[i + j] / 50; x.push(i + 50); y.push(s); }
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w - 12, h: p.h, xlim: [0, FULL], ylim: [0, 1.1], xticks: [0, 1000, 2000, 3000], xfmt: String, xlabel: { en: 'gradient step', zh: '梯度步數' }, ylabel: { en: 'loss', zh: '損失' }, series: [{ type: 'hline', y: fl, dash: true, color: C.ink }, { type: 'line', x: x, y: y, color: C.c2 }] });
      if (!S.tab) { S.tab = M.table(N); S.smp = M.sampleTable(S.tab, 3000, 9); }
      var h1 = new Float64Array(H), h2 = new Float64Array(H), xs = range(-3, 3, 90), t = d.v.t; p = d.panels.e;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3, 3], ylim: [-5, 5], xlabel: { en: 'input xₜ', zh: '輸入 xₜ' }, series: [
        { type: 'line', x: xs, y: xs.map(function (v) { return M.eps(v, SHORT[t]); }), color: C.c1, width: 4, label: { en: 'exact', zh: '精確' } }, { type: 'line', x: xs, y: xs.map(function (v) { return M.fwd(N, v, t, h1, h2); }), color: C.c2, label: { en: 'network', zh: '網路' } }] });
      var q = hist(S.smp, -3.2, 3.2, 40), g = range(-3.2, 3.2, 160), top = Math.max(1, Math.max.apply(null, q.y) * 1.05); p = d.panels.h;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3.2, 3.2], ylim: [0, top], xticks: [-3, -2, -1, 0, 1, 2, 3], yticks: [], xlabel: 'x₀', series: [{ type: 'bar', x: q.x, y: q.y, color: C.c2, width: .9 }, { type: 'line', x: g, y: g.map(function (v) { return M.pdf(v, 1); }), color: C.c1, width: 2.5 }] });
      s = L.slice(-50); d.out('n', String(N.n)); d.out('l', s.length ? CV.fix(s.reduce(function (a, b) { return a + b; }, 0) / s.length, 2) : { en: 'not trained', zh: '尚未訓練' }); d.out('f', CV.fix(fl, 2));
    }
  });

  /* ───────────────────────────── 3. is one reverse step Gaussian? ───────────────────────────── */
  M.reverse = function (xt, t, s, n) {                                          // exact q(x_s | x_t) on a grid, by Bayes' rule
    var r = LIN[t] / LIN[s], x = range(-3.4, 3.4, n), h = x[1] - x[0], y = x.map(function (v) { return M.pdf(v, LIN[s]) * gauss(xt, Math.sqrt(r) * v, Math.sqrt(1 - r)); }), Z = 0, m = 0, V = 0, tv = 0;
    y.forEach(function (v) { Z += v * h; }); y = y.map(function (v) { return v / Z; });
    y.forEach(function (v, i) { m += x[i] * v * h; }); y.forEach(function (v, i) { V += (x[i] - m) * (x[i] - m) * v * h; });
    var g = x.map(function (v) { return gauss(v, m, Math.sqrt(V)); }); y.forEach(function (v, i) { tv += .5 * Math.abs(v - g[i]) * h; });
    return { x: x, y: y, g: g, m: m, s: Math.sqrt(V), tv: tv };
  };
  reg('dm-reverse-step', {
    title: { en: 'Going back by one step, or by many at once', zh: '一次退一步，或一次退很多步' },
    try: { en: 'Reduce the step length from 400 to 1. Then set it to 500 and move $x_t$ from left to right.', zh: '把步長從 400 縮小到 1。接著設為 500，再把 $x_t$ 由左移到右。' },
    observe: { en: 'A long step back has two possible origins, and no single Gaussian fits both. As $x_t$ moves to the right, the right group becomes the likelier origin. A step of length 1 is so close to a Gaussian that the two curves cannot be told apart.', zh: '一次退很遠時，可能的來源有兩處，單一高斯分布無法同時描述。$x_t$ 越往右，來自右群的可能性越高。步長為 1 時，結果非常接近高斯分布，兩條曲線無法分辨。' },
    panels: [
      { id: 'a', span: 6, height: function () { return 270; }, label: { en: 'Densities at both times', zh: '兩個時間的密度' }, caption: { en: 'All points at the two times. The line marks the given $x_t$.', zh: '兩個時間點上全部資料的分布。直線標出已知的 $x_t$。' } },
      { id: 'b', span: 6, height: function () { return 270; }, label: { en: 'Exact reverse distribution and its best Gaussian', zh: '精確的反向分布與最接近的高斯分布' }, caption: { en: 'Where could this $x_t$ have come from? Exact answer, and the Gaussian with the same mean and variance.', zh: '這個 $x_t$ 可能從哪裡來？精確答案，以及平均值與變異數相同的高斯分布。' } }
    ],
    controls: [
      { id: 't', type: 'range', label: { en: 'Time t', zh: '時間 t' }, min: 500, max: 1000, step: 10, value: 500 },
      { id: 'k', type: 'range', label: { en: 'Step length', zh: '步長' }, min: 1, max: 500, step: 1, value: 400 },
      { id: 'x', type: 'range', label: { en: 'Given value of xₜ', zh: '已知的 xₜ' }, min: -2, max: 2, step: .1, value: -.1 }
    ],
    readouts: [{ id: 's', label: { en: 'From t back to', zh: '由 t 退回到' } }, { id: 'tv', label: { en: 'Area where the curves differ', zh: '兩條曲線不重疊的面積' } }],
    draw: function (d) {
      var t = d.v.t, s = t - d.v.k, R = M.reverse(d.v.x, t, s, 1700), C = d.colors, g = range(-3.4, 3.4, 170), p = d.panels.a;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3.4, 3.4], ylim: [0, .95], yticks: [0, .3, .6, .9], xlabel: 'x', series: [
        { type: 'line', x: g, y: g.map(function (v) { return M.pdf(v, LIN[s]); }), color: C.c1, label: { en: 'at ' + s, zh: '時間 ' + s } }, { type: 'line', x: g, y: g.map(function (v) { return M.pdf(v, LIN[t]); }), color: C.c4, dash: [2, 4], label: { en: 'at ' + t, zh: '時間 ' + t } }, { type: 'vline', x: d.v.x, color: C.ink }] });
      p = d.panels.b; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3.4, 3.4], ylim: [0, 1.08 * Math.max(Math.max.apply(null, R.y), Math.max.apply(null, R.g))], yticks: [], xlabel: { en: 'x at time ' + s, zh: '時間 ' + s + ' 的 x' }, series: [
        { type: 'line', x: R.x, y: R.y, color: C.c2, width: 4, label: { en: 'exact', zh: '精確' } }, { type: 'line', x: R.x, y: R.g, color: C.ink, dash: true, width: 1.8, label: { en: 'Gaussian', zh: '高斯' } }] });
      d.out('s', String(s)); d.out('tv', CV.fix(100 * R.tv, 1) + '%');
    }
  });

  /* ───────────────────────────── 4. the posterior formula against brute force ───────────────────────────── */
  var TEN = M.TEN = M.linear(10, .05, .4), TRIES = 120000, WIN = .08;
  M.pairs = function (x0, t, n) { var g = CV.rng(21), a = new Float32Array(n), b = new Float32Array(n), A = TEN[t - 1], al = TEN[t] / A; for (var i = 0; i < n; i++) { a[i] = Math.sqrt(A) * x0 + Math.sqrt(1 - A) * g.normal(0, 1); b[i] = Math.sqrt(al) * a[i] + Math.sqrt(1 - al) * g.normal(0, 1); } return [a, b]; };
  M.keep = function (P, xt) { var k = []; for (var i = 0; i < P[0].length; i++) if (Math.abs(P[1][i] - xt) < WIN) k.push(P[0][i]); return k; };
  reg('dm-posterior', {
    title: { en: 'Checking the posterior by brute force', zh: '用暴力模擬檢查後驗公式' },
    try: { en: 'Move $x_t$ and $x_0$, and compare bars and curve. Then change $t$ from 2 to 10.', zh: '移動 $x_t$ 與 $x_0$，比較長條與曲線。再把 $t$ 從 2 改到 10。' },
    observe: { en: 'The bars come from simulation only: 120,000 forward runs start at $x_0$, and those that end near the chosen $x_t$ are kept. They follow the curve of the formula. (If fewer than 100 runs end there, no bars are drawn.) At $t=2$ the mean lies nearer to $x_0$; at $t=10$ it follows $x_t$.', zh: '長條完全來自模擬：從 $x_0$ 出發執行 120,000 次前向過程，只留下終點接近指定 $x_t$ 的結果，它們與公式的曲線相符。（若不到 100 次，就不畫長條。）$t=2$ 時平均值較靠近 $x_0$，$t=10$ 時則跟著 $x_t$ 走。' },
    panels: [{ id: 'p', span: 12, height: function (w) { return Math.max(270, Math.min(340, w * .42)); }, label: { en: 'Histogram of kept simulations and posterior density', zh: '保留下來的模擬結果與後驗密度' }, caption: { en: 'Horizontal axis: $x_{t-1}$. Dashed: what $x_0$ alone says. Curve: the formula with $x_0$ and $x_t$. Bars: simulation.', zh: '橫軸：$x_{t-1}$。虛線：只知道 $x_0$ 時的分布。曲線：同時知道 $x_0$ 與 $x_t$ 的公式。長條：模擬。' } }],
    controls: [
      { id: 't', type: 'range', label: { en: 'Time step t (of 10)', zh: '時間步 t（共 10 步）' }, min: 2, max: 10, step: 1, value: 4 },
      { id: 'a', type: 'range', label: { en: 'Clean value x₀', zh: '乾淨值 x₀' }, min: -1, max: 1, step: .1, value: 1 },
      { id: 'b', type: 'range', label: { en: 'Noisy value xₜ', zh: '帶雜訊的值 xₜ' }, min: -1.5, max: 1.5, step: .1, value: 0 }
    ],
    readouts: [{ id: 'm', label: { en: 'Mean: formula, simulation', zh: '平均值：公式、模擬' } }, { id: 's', label: { en: 'Standard deviation', zh: '標準差' } }, { id: 'n', label: { en: 'Runs kept', zh: '保留的次數' } }],
    draw: function (d) {
      var t = d.v.t, x0 = d.v.a, xt = d.v.b, C = d.colors, P = d.memo('pairs', [x0, t], function () { return M.pairs(x0, t, TRIES); }), k = M.keep(P, xt), A = TEN[t - 1];
      var mu = M.muPost(x0, xt, TEN[t], A), sd = Math.sqrt(M.varPost(TEN[t], A)), q = hist(k, -3, 3, 60), g = range(-3, 3, 240), e = meanSd(k), few = k.length < 100, p = d.panels.p;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3, 3], ylim: [0, Math.max(1.35 / sd / SQ2PI, few ? 0 : Math.max.apply(null, q.y) * 1.05)], yticks: [], xlabel: { en: 'value one step earlier', zh: '前一步的數值' }, series: [
        { type: 'bar', x: q.x, y: few ? q.y.map(function () { return 0; }) : q.y, color: C.c2Soft, width: .95, label: { en: 'simulation', zh: '模擬' } }, { type: 'line', x: g, y: g.map(function (v) { return gauss(v, Math.sqrt(A) * x0, Math.sqrt(1 - A)); }), color: C.c1, dash: true, label: { en: 'from x₀ only', zh: '只知道 x₀' } },
        { type: 'line', x: g, y: g.map(function (v) { return gauss(v, mu, sd); }), color: C.c2, width: 2.6, label: { en: 'formula', zh: '公式' } }, { type: 'vline', x: x0, color: C.c1, label: 'x₀' }, { type: 'vline', x: xt, color: C.ink, label: 'xₜ', row: 1 }] });
      d.out('m', CV.fix(mu, 2) + ', ' + (few ? '–' : CV.fix(e.m, 2))); d.out('s', CV.fix(sd, 2) + ', ' + (few ? '–' : CV.fix(e.s, 2))); d.out('n', few ? { en: k.length + ' (too few)', zh: k.length + '（太少）' } : String(k.length));
    }
  });

  /* ───────────────────────────── 5. the noise term in DDPM sampling ───────────────────────────── */
  M.ddpm = function (n, seed, lam) {                                            // Algorithm 2 with σ scaled by lam, exact noise prediction, all steps kept
    var g = CV.rng(seed), path = [], t, i, x = new Float64Array(n), y; for (i = 0; i < n; i++) x[i] = g.normal(0, 1); path.push(x);
    for (t = TT; t > 0; t--) { y = new Float64Array(n); var sg = lam * Math.sqrt(M.varPost(SHORT[t], SHORT[t - 1])); for (i = 0; i < n; i++) y[i] = M.muNoise(x[i], M.eps(x[i], SHORT[t]), SHORT[t], SHORT[t - 1]) + sg * g.normal(0, 1); path.push(y); x = y; }
    return path;
  };
  /* share of the left group and spread inside the right group */
  function groups(a) { var r = [], l = 0; for (var i = 0; i < a.length; i++) if (a[i] < -.3) l++; else r.push(a[i]); return { left: l / a.length, sd: r.length ? meanSd(r).s : 0 }; }
  M.groups = groups;
  /* paths against time: left edge = start of the reverse process */
  function drawPaths(p, C, x, series, xl, col) {
    var o = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1], ylim: [-3.6, 3.6], yticks: [-3, -2, -1, 0, 1, 2, 3], xticks: [0, .25, .5, .75, 1], xfmt: xl, xlabel: { en: 'time step t (generation runs to the right)', zh: '時間步 t（生成由左往右）' }, series: series.map(function (y) { return { type: 'line', x: x, y: y, color: col, width: 1 }; }) });
    series.forEach(function (y) { var e = y[y.length - 1]; if (Math.abs(e) <= 3.6) D.dot(p.ctx, o.X(1), o.Y(e), 3, C.ink, false); }); return o;
  }
  reg('dm-noise-term', {
    title: { en: 'What happens without the noise term', zh: '拿掉雜訊項會怎樣' },
    try: { en: 'Set the amount of noise to 0, then bring it back to 1.', zh: '把雜訊量設為 0，再調回 1。' },
    observe: { en: 'With the full noise term the samples fill both groups like the data. Without it the paths run together early, and all samples end in one narrow spike: the smaller group is never reached, and the variety inside the larger one is gone.', zh: '保留完整的雜訊項時，樣本像資料一樣填滿兩群。拿掉後，路徑很早就匯集在一起，所有樣本最後擠成一根細尖峰：較小的那群完全沒有出現，較大的那群內部也失去多樣性。' },
    panels: [
      { id: 'a', span: 7, height: function () { return 290; }, label: { en: 'Sampling paths', zh: '取樣路徑' }, caption: { en: '40 of 4000 runs of Algorithm 2 with the exact noise prediction.', zh: '以精確的雜訊預測執行演算法 2，共 4000 次，畫出其中 40 次。' } },
      { id: 'b', span: 5, height: function () { return 290; }, label: { en: 'Histogram of the results', zh: '結果的直方圖' }, caption: { en: 'Bars: the 4000 results. Curve: data density.', zh: '長條：4000 個結果。曲線：資料的密度。' } }
    ],
    controls: [{ id: 'l', type: 'range', label: { en: 'Amount of noise (1 = DDPM)', zh: '雜訊量（1 = DDPM）' }, min: 0, max: 1, step: .1, value: 1 }, { id: 'n', type: 'button', label: { en: 'New noise', zh: '新的雜訊' }, onClick: function (d) { d.state.seed = (d.state.seed || 1) + 1; } }],
    readouts: [{ id: 'a', label: { en: 'Left group: samples, data', zh: '左群比例：樣本、資料' } }, { id: 's', label: { en: 'Spread of the right group: samples, data', zh: '右群的標準差：樣本、資料' } }],
    draw: function (d) {
      var seed = d.state.seed || 1, C = d.colors, path = d.memo('path', [d.v.l, seed], function () { return M.ddpm(4000, seed, d.v.l); }), x = path.map(function (_, j) { return j / TT; }), s = [], i;
      for (i = 0; i < 40; i++) s.push(path.map(function (q) { return q[i]; }));
      drawPaths(d.panels.a, C, x, s, function (v) { return String(Math.round(TT * (1 - v))); }, C.c2);
      var last = path[TT], q = hist(last, -3, 3, 60), g = range(-3, 3, 200), p = d.panels.b, top = Math.max(1, 1.05 * Math.max.apply(null, q.y)), G = groups(last);
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-3, 3], ylim: [0, top], xlabel: 'x₀', series: [{ type: 'bar', x: q.x, y: q.y, color: C.c2, width: .9 }, { type: 'line', x: g, y: g.map(function (v) { return M.pdf(v, 1); }), color: C.c1, width: 2.5 }] });
      d.out('a', Math.round(100 * G.left) + '%, 35%'); d.out('s', CV.fix(G.sd, 2) + ', 0.30');
    }
  });

  /* ───────────────────────────── 6. guidance on labelled points ───────────────────────────── */
  var TRI = (function () {                                                      // three classes; each has an inner part near its neighbours and an outer part
    var r = []; for (var k = 0; k < 3; k++) { var a = Math.PI / 2 + k * 2 * Math.PI / 3; [[.55, -.45], [.55, .45], [1.25, -.35], [1.25, .35]].forEach(function (q) { r.push({ k: k, x: q[0] * Math.cos(a) - q[1] * Math.sin(a), y: q[0] * Math.sin(a) + q[1] * Math.cos(a), s: .26 }); }); } return r;
  })(); M.TRI = TRI;
  /* exact noise prediction for class k, and for all data (k = -1) */
  M.eps2 = function (x, y, ab, k) {
    var A = Math.sqrt(ab), best = Infinity, q = [], W = 0, ex = 0, ey = 0, i, c, dx, dy, v;
    for (i = 0; i < TRI.length; i++) { c = TRI[i]; if (k >= 0 && c.k !== k) continue; v = ab * c.s * c.s + 1 - ab; dx = x - A * c.x; dy = y - A * c.y; q.push([(dx * dx + dy * dy) / 2 / v, dx / v, dy / v]); best = Math.min(best, q[q.length - 1][0]); }
    for (i = 0; i < q.length; i++) { c = Math.exp(best - q[i][0]); W += c; ex += c * q[i][1]; ey += c * q[i][2]; }
    v = Math.sqrt(1 - ab); return [v * ex / W, v * ey / W];
  };
  M.share = function (x, y, k) {                                                // probability of class k at a clean point, by Bayes' rule
    var best = Infinity, q = TRI.map(function (c) { var u = ((x - c.x) * (x - c.x) + (y - c.y) * (y - c.y)) / 2 / c.s / c.s; best = Math.min(best, u); return u; }), a = 0, b = 0;
    q.forEach(function (u, i) { var g = Math.exp(best - u); b += g; if (TRI[i].k === k) a += g; }); return a / b;
  };
  /* guidance scale during sampling; u runs from 0 (first step) to 1 (last step) */
  M.gamma = function (kind, g, u) { return kind === 'const' ? g : 1 + (g - 1) * (kind === 'lin' ? u : (1 - Math.cos(Math.PI * Math.pow(u, 3))) / 2); };
  M.guided = function (n, seed, k, gam, kind, S) {
    var g = CV.rng(seed), T = M.times(1000, S), out = []; for (var i = 0; i < n; i++) { var x = g.normal(0, 1), y = g.normal(0, 1); for (var j = 0; j < S; j++) { var a = LIN[T[j]], b = LIN[T[j + 1]], c = M.eps2(x, y, a, k), u = M.eps2(x, y, a, -1), w = M.gamma(kind, gam, S > 1 ? j / (S - 1) : 1); x = M.step(x, u[0] + w * (c[0] - u[0]), a, b, 0, 0); y = M.step(y, u[1] + w * (c[1] - u[1]), a, b, 0, 0); } out.push([x, y]); } return out;
  };
  M.quality = function (pts, k) { var a = 0, X = meanSd(pts.map(function (p) { return p[0]; })).s, Y = meanSd(pts.map(function (p) { return p[1]; })).s; pts.forEach(function (p) { a += M.share(p[0], p[1], k) / pts.length; }); return { q: a, s: Math.sqrt((X * X + Y * Y) / 2) }; };
  var GAMMAS = [0, .5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8];
  reg('dm-guidance', {
    title: { en: 'Classifier-free guidance on points with labels', zh: '在有標籤的點上做無分類器引導' },
    try: { en: 'Move $\\gamma$ through 0, 1, 3 and 8. Then go back to 3 and change the scale during sampling to power-cosine.', zh: '把 $\\gamma$ 依序設為 0、1、3、8。接著回到 3，把取樣過程中的強度改為冪次餘弦。' },
    observe: { en: 'At 0 the class is ignored. At 1 the samples follow the class as it is in the data, including the part that overlaps its neighbours. Larger values push them away from the other classes: the label becomes unmistakable, while the points crowd into a smaller area. With the power-cosine schedule at 3, part of the spread comes back while the agreement stays near 1.', zh: '為 0 時忽略類別。為 1 時，樣本依照資料中該類別原本的分布，包含與鄰居重疊的部分。數值更大時，樣本被推離其他類別：標籤變得明確，但點也擠進較小的範圍。在 3 使用冪次餘弦排程時，部分的分散程度回來了，符合度仍接近 1。' },
    panels: [
      { id: 'p', span: 6, ratio: 1, label: { en: 'Data of three classes and guided samples', zh: '三個類別的資料與引導後的樣本' }, caption: { en: 'Large dots: 300 samples. Small marks: data of the three classes (A dots, B crosses, C squares).', zh: '大圓點：300 個樣本。小記號：三個類別的資料（A 圓點、B 叉號、C 方形）。' } },
      { id: 'q', span: 6, ratio: 1, maxH: 420, label: { en: 'Agreement with the label and spread against guidance scale', zh: '標籤符合度與分散程度隨引導強度的變化' }, caption: { en: 'Agreement: average probability of the wanted class. Spread: standard deviation of the samples.', zh: '符合度：屬於指定類別的平均機率。分散程度：樣本的標準差。' } }
    ],
    controls: [
      { id: 'g', type: 'range', label: { en: 'Guidance scale γ', zh: '引導強度 γ' }, min: 0, max: 8, step: .5, value: 1 },
      { id: 'k', type: 'select', label: { en: 'Wanted class', zh: '指定類別' }, value: 0, options: [{ value: 0, label: 'A' }, { value: 1, label: 'B' }, { value: 2, label: 'C' }] },
      { id: 's', type: 'select', label: { en: 'Scale during sampling', zh: '取樣過程中的強度' }, value: 'const', options: [{ value: 'const', label: { en: 'constant', zh: '固定' } }, { value: 'lin', label: { en: 'rises linearly from 1', zh: '由 1 線性增加' } }, { value: 'cos', label: { en: 'power-cosine from 1 (s = 3)', zh: '由 1 依冪次餘弦增加（s = 3）' } }] }
    ],
    readouts: [{ id: 'q', label: { en: 'Agreement with the label', zh: '標籤符合度' } }, { id: 's', label: { en: 'Spread', zh: '分散程度' } }],
    draw: function (d) {
      var C = d.colors, k = d.v.k, p = d.panels.p, c = p.ctx, u = p.w / 5.2, X = function (v) { return p.w / 2 + v * u; }, Y = function (v) { return p.h / 2 - v * u; };
      var data = d.memo('data', [], function () { var g = CV.rng(4), r = []; for (var i = 0; i < 720; i++) { var q = TRI[i % TRI.length]; r.push([q.x + q.s * g.normal(0, 1), q.y + q.s * g.normal(0, 1), q.k]); } return r; });
      c.globalAlpha = .55; data.forEach(function (q) { var x = X(q[0]), y = Y(q[1]), col = [C.c1, C.c3, C.c4][q[2]]; if (q[2] === 0) { c.fillStyle = col; c.beginPath(); c.arc(x, y, 1.8, 0, 7); c.fill(); } else if (q[2] === 1) { D.line(c, x - 2, y - 2, x + 2, y + 2, col, 1.2); D.line(c, x - 2, y + 2, x + 2, y - 2, col, 1.2); } else { c.strokeStyle = col; c.lineWidth = 1.2; c.strokeRect(x - 1.8, y - 1.8, 3.6, 3.6); } }); c.globalAlpha = 1;
      var S = d.memo('s', [d.v.g, k, d.v.s], function () { return M.guided(300, 8, k, d.v.g, d.v.s, 40); }), Q = M.quality(S, k);
      S.forEach(function (q) { D.dot(c, X(q[0]), Y(q[1]), 3, C.c2, C.paper); });
      ['A', 'B', 'C'].forEach(function (s, i) { var a = Math.PI / 2 + i * 2 * Math.PI / 3; D.text(c, s, X(2.3 * Math.cos(a)), Y(2.3 * Math.sin(a)), { size: 16, bold: true, align: 'center', base: 'middle', color: [C.c1, C.c3, C.c4][i], halo: true }); });
      var cur = d.memo('curve', [d.v.s, k], function () { return GAMMAS.map(function (g) { return M.quality(M.guided(300, 8, k, g, d.v.s, 40), k); }); });
      p = d.panels.q; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 8], ylim: [0, 1.2], xlabel: { en: 'guidance scale γ', zh: '引導強度 γ' }, series: [
        { type: 'line', x: GAMMAS, y: cur.map(function (q) { return q.q; }), color: C.c3, label: { en: 'agreement', zh: '符合度' } }, { type: 'line', x: GAMMAS, y: cur.map(function (q) { return q.s; }), color: C.c2, dash: true, label: { en: 'spread', zh: '分散程度' } }, { type: 'vline', x: d.v.g, color: C.ink3 }] });
      d.out('q', CV.fix(Q.q, 2)); d.out('s', CV.fix(Q.s, 2));
    }
  });

  /* ───────────────────────────── 7. few steps: DDIM and DDPM ───────────────────────────── */
  M.paths = function (n, S, eta, startSeed, noiseSeed) {
    var g = CV.rng(startSeed), h = CV.rng(noiseSeed), T = M.times(1000, S), x = [], out, i, j; for (i = 0; i < n; i++) x.push(g.normal(0, 1)); out = [x];
    for (j = 0; j < S; j++) { x = x.map(function (v) { return M.step(v, M.eps(v, LIN[T[j]]), LIN[T[j]], LIN[T[j + 1]], eta, h.normal(0, 1)); }); out.push(x); } return out;
  };
  M.quantiles = function (n) { var r = [], c = 0, x = -4, h = .002; for (var i = 0; i < n; i++) { var u = (i + .5) / n; while (c < u) { c += h * M.pdf(x + h / 2, 1); x += h; } r.push(x); } return r; };
  M.w1 = function (a, q) { var s = Array.from(a).sort(function (u, v) { return u - v; }), e = 0; for (var i = 0; i < s.length; i++) e += Math.abs(s[i] - q[i]) / s.length; return e; };
  var STEPS = [1, 2, 3, 5, 10, 20, 50, 100];
  reg('dm-ddim', {
    title: { en: 'The same noise predictor, two samplers', zh: '同一個雜訊預測，兩種取樣器' },
    try: { en: 'Press “New random steps” a few times and watch both pictures. Then lower the number of steps from 50 to 5.', zh: '按幾次「更換途中雜訊」，觀察兩張圖。接著把步數從 50 降到 5。' },
    observe: { en: 'New random steps change every DDPM path, but no DDIM path: with DDIM the start alone decides the result. With 5 steps, both leave samples between the two groups. Read the lower plot at 10 steps: the error of DDIM is clearly smaller there. With 1 step both fail.', zh: '更換途中雜訊會改變每條 DDPM 路徑，DDIM 的路徑則完全不變：DDIM 的結果只由起點決定。只用 5 步時，兩者都有樣本落在兩群之間。看下圖 10 步的位置，DDIM 的誤差明顯較小。只用 1 步時兩者都失敗。' },
    panels: [
      { id: 'a', span: 6, height: function () { return 270; }, label: { en: 'DDIM paths', zh: 'DDIM 路徑' }, caption: { en: 'DDIM ($\\eta=0$): 24 starting points.', zh: 'DDIM（$\\eta=0$）：24 個起點。' } },
      { id: 'b', span: 6, height: function () { return 270; }, label: { en: 'DDPM paths', zh: 'DDPM 路徑' }, caption: { en: 'DDPM ($\\eta=1$): the same starting points.', zh: 'DDPM（$\\eta=1$）：相同的起點。' } },
      { id: 'c', span: 12, height: function () { return 250; }, label: { en: 'Error against number of steps', zh: '誤差與步數的關係' }, caption: { en: 'Average distance between the sorted samples and the data distribution (1000 samples; lower is better). Both axes are logarithmic.', zh: '排序後的樣本與資料分布的平均距離（1000 個樣本，越低越好）。兩軸皆為對數刻度。' } }
    ],
    controls: [
      { id: 'i', type: 'range', label: { en: 'Number of steps', zh: '步數' }, min: 0, max: STEPS.length - 1, step: 1, value: 6, format: function (v) { return String(STEPS[v]); } },
      { id: 'z', type: 'button', primary: true, label: { en: 'New random steps', zh: '更換途中雜訊' }, onClick: function (d) { d.state.z = (d.state.z || 1) + 1; } },
      { id: 's', type: 'button', label: { en: 'New starting points', zh: '更換起點' }, onClick: function (d) { d.state.s = (d.state.s || 1) + 1; } }
    ],
    readouts: [{ id: 'a', label: { en: 'Error of DDIM', zh: 'DDIM 的誤差' } }, { id: 'b', label: { en: 'Error of DDPM', zh: 'DDPM 的誤差' } }, { id: 'n', label: { en: 'Network calls per sample', zh: '每個樣本呼叫網路的次數' } }],
    draw: function (d) {
      var S = STEPS[d.v.i], s0 = 100 + (d.state.s || 1), z0 = 500 + (d.state.z || 1), C = d.colors, x = range(0, 1, S);
      [['a', 0, C.c1], ['b', 1, C.c2]].forEach(function (q) { var P = d.memo('p' + q[0], [S, s0, z0], function () { return M.paths(24, S, q[1], s0, z0); }); drawPaths(d.panels[q[0]], C, x, P[0].map(function (_, i) { return P.map(function (r) { return r[i]; }); }), function (v) { return String(Math.round(1000 * (1 - v))); }, q[2]); });
      var E = d.memo('err', [], function () { var q = M.quantiles(1000); return [0, 1].map(function (eta) { return STEPS.map(function (n) { return M.w1(M.paths(1000, n, eta, 31, 32)[n], q); }); }); });
      var lx = STEPS.map(function (v) { return Math.log10(v); }), ly = function (a) { return a.map(function (v) { return Math.log10(v); }); }, p = d.panels.c;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w - 8, h: p.h, xlim: [0, 2], ylim: [-2.3, .15], xticks: lx, xfmt: function (v) { return String(Math.round(Math.pow(10, v))); }, yticks: [-2, -1, 0], yfmt: function (v) { return String(+Math.pow(10, v).toFixed(2)); }, xlabel: { en: 'number of steps', zh: '步數' }, ylabel: { en: 'error', zh: '誤差' }, series: [
        { type: 'line', x: lx, y: ly(E[0]), color: C.c1, label: 'DDIM' }, { type: 'line', x: lx, y: ly(E[1]), color: C.c2, dash: true, label: 'DDPM' }, { type: 'vline', x: lx[d.v.i], color: C.ink3 }] });
      d.out('a', CV.fix(E[0][d.v.i], 3)); d.out('b', CV.fix(E[1][d.v.i], 3)); d.out('n', String(S));
    }
  });

  /* ───────────────────────────── 8. latent diffusion on 16 × 16 pictures ───────────────────────────── */
  var PX = 16, NP = PX * PX, NTR = 300, KMAX = 32;
  M.blob = function (cx, cy, r) { var a = new Float64Array(NP); for (var j = 0; j < PX; j++) for (var i = 0; i < PX; i++) a[j * PX + i] = 1 / (1 + Math.exp((Math.hypot(i + .5 - cx, j + .5 - cy) - r) / .35)); return a; };
  /* encoder and decoder: the best linear autoencoder, found by power iteration on the training pictures */
  M.latentModel = function () {
    var g = CV.rng(12), X = [], mean = new Float64Array(NP), i, j, k, it, V = [];
    for (i = 0; i < NTR; i++) { X.push(M.blob(g.range(4.5, 11.5), g.range(4.5, 11.5), g.range(2.4, 4))); for (j = 0; j < NP; j++) mean[j] += X[i][j] / NTR; }
    var R = X.map(function (x) { return x.map(function (v, q) { return v - mean[q]; }); });
    for (k = 0; k < KMAX; k++) {
      var v = new Float64Array(NP); for (j = 0; j < NP; j++) v[j] = g.normal(0, 1);
      for (it = 0; it < 12; it++) { var w = new Float64Array(NP); for (i = 0; i < NTR; i++) { var s = 0, r = R[i]; for (j = 0; j < NP; j++) s += r[j] * v[j]; for (j = 0; j < NP; j++) w[j] += s * r[j]; } var n = 0; for (j = 0; j < NP; j++) n += w[j] * w[j]; n = Math.sqrt(n); for (j = 0; j < NP; j++) v[j] = w[j] / n; }
      V.push(v); for (i = 0; i < NTR; i++) { s = 0; r = R[i]; for (j = 0; j < NP; j++) s += r[j] * v[j]; for (j = 0; j < NP; j++) r[j] -= s * v[j]; }
    }
    var Z = X.map(function (x) { return V.map(function (v) { var s = 0; for (var j = 0; j < NP; j++) s += (x[j] - mean[j]) * v[j]; return s; }); });
    return { X: X, mean: mean, V: V, Z: Z };
  };
  M.decode = function (L, z) { var a = Float64Array.from(L.mean); z.forEach(function (c, k) { var v = L.V[k]; for (var j = 0; j < NP; j++) a[j] += c * v[j]; }); return a; };
  /* DDIM in the latent space. The codes are divided by one number so that their variance is 1, as Stable Diffusion does. */
  M.latentSample = function (L, K, n, seed, S) {
    var sc = 0, Z = L.Z.map(function (z) { return z.slice(0, K); }); Z.forEach(function (z) { z.forEach(function (v) { sc += v * v / NTR / K; }); }); sc = Math.sqrt(sc); Z = Z.map(function (z) { return z.map(function (v) { return v / sc; }); });
    var g = CV.rng(seed), T = M.times(1000, S), h2 = .0016, out = [], tr = [];
    for (var m = 0; m < n; m++) {
      var x = [], hs = [], j, k, i; for (k = 0; k < K; k++) x.push(g.normal(0, 1)); hs.push(x);
      for (j = 0; j < S; j++) {
        var a = LIN[T[j]], b = LIN[T[j + 1]], A = Math.sqrt(a), v = a * h2 + 1 - a, q = [], best = Infinity, W = 0, e = new Array(K).fill(0);
        for (i = 0; i < NTR; i++) { var s = 0; for (k = 0; k < K; k++) { var u = x[k] - A * Z[i][k]; s += u * u; } q.push(s); best = Math.min(best, s); }
        for (i = 0; i < NTR; i++) { var w = Math.exp((best - q[i]) / 2 / v); if (w < 1e-9) continue; W += w; for (k = 0; k < K; k++) e[k] += w * (x[k] - A * Z[i][k]) / v; }
        x = x.map(function (c, k) { return M.step(c, Math.sqrt(1 - a) * e[k] / W, a, b, 0, 0); }); hs.push(x);
      }
      out.push(x.map(function (c) { return c * sc; })); tr.push(hs);
    }
    return { z: out, path: tr, scale: sc };
  };
  function pic(a) { return { w: PX, h: PX, d: Float32Array.from(a, function (v) { return 255 * CV.clamp(v, 0, 1); }) }; }
  function gridPics(p, rows, C, labels) {
    var top = 18, n = rows[0].length, gap = 6, s = Math.floor(Math.min((p.w - gap * (n - 1)) / n, (p.h - rows.length * (top + 4)) / rows.length));
    rows.forEach(function (r, j) { var y = j * (s + top + 4); D.text(p.ctx, labels[j], 0, y + 13, { size: 12, color: C.ink2 }); r.forEach(function (a, i) { D.image(p.ctx, pic(a), i * (s + gap), y + top, s, s, { min: 0, max: 255 }); }); });
  }
  reg('dm-latent', {
    title: { en: 'Diffusion on codes instead of pixels', zh: '在編碼上做擴散，而不是在像素上' },
    try: { en: 'Compare the first two rows for 2, 8 and 32 code numbers. Then look at the third row for the same values.', zh: '把編碼長度設為 2、8、32，比較前兩列。再看相同設定下的第三列。' },
    observe: { en: 'With 2 numbers even the reconstructions are vague clouds, and so are the generated pictures. With 32 numbers both show clear discs, still with an eighth of the values. The generated pictures are never sharper than what the decoder can draw.', zh: '編碼只有 2 個數字時，連重建都是模糊的雲，生成的圖也一樣。用 32 個數字時，兩者都是清楚的圓盤，而數值仍只有原來的八分之一。生成的影像不會比解碼器畫得出來的更清晰。' },
    panels: [
      { id: 'p', span: 7, height: function (w) { return Math.min(420, 3 * ((w - 30) / 6 + 22)); }, label: { en: 'Pictures, reconstructions and generated pictures', zh: '原圖、重建與生成的影像' }, caption: { en: 'Six training pictures, the same pictures after encoder and decoder, and six generated ones.', zh: '六張訓練影像、同樣的影像經過編碼與解碼，以及六張生成的影像。' } },
      { id: 'z', span: 5, height: function () { return 300; }, label: { en: 'First two code numbers during sampling', zh: '取樣過程中前兩個編碼數值' }, caption: { en: 'First two code numbers. Small dots: training pictures. Lines: the six sampling paths.', zh: '編碼的前兩個數值。小點：訓練影像。線條：六條取樣路徑。' } }
    ],
    controls: [
      { id: 'k', type: 'range', label: { en: 'Numbers in the code', zh: '編碼的長度' }, min: 2, max: KMAX, step: 1, value: 8 },
      { id: 'n', type: 'button', label: { en: 'Generate again', zh: '重新生成' }, onClick: function (d) { d.state.seed = (d.state.seed || 1) + 1; } }
    ],
    readouts: [{ id: 'c', label: { en: 'Values per step: pixels, code', zh: '每一步的數值個數：像素、編碼' } }, { id: 'r', label: { en: 'Reconstruction error (RMSE)', zh: '重建誤差（RMSE）' } }],
    draw: function (d) {
      var L = M._L || (M._L = M.latentModel()), K = d.v.k, seed = d.state.seed || 1, C = d.colors, idx = [0, 1, 2, 3, 4, 5];
      var G = d.memo('g', [K, seed], function () { return M.latentSample(L, K, 6, 40 + seed, 25); }), rec = function (i) { return M.decode(L, L.Z[i].slice(0, K)); };
      gridPics(d.panels.p, [idx.map(function (i) { return L.X[i]; }), idx.map(rec), G.z.map(function (z) { return M.decode(L, z); })], C, [{ en: 'training pictures', zh: '訓練影像' }, { en: 'encoded and decoded', zh: '編碼後再解碼' }, { en: 'generated in the latent space', zh: '在潛在空間生成' }]);
      var p = d.panels.z, sr = [{ type: 'scatter', x: L.Z.map(function (z) { return z[0] / G.scale; }), y: L.Z.map(function (z) { return z[1] / G.scale; }), r: 1.8, color: C.c1 }], lim = 7;
      G.path.forEach(function (h) { sr.push({ type: 'line', x: h.map(function (q) { return q[0]; }), y: h.map(function (q) { return q[1]; }), color: C.c2, width: 1.4 }); });
      sr.push({ type: 'scatter', x: G.path.map(function (h) { return h[h.length - 1][0]; }), y: G.path.map(function (h) { return h[h.length - 1][1]; }), r: 4, color: C.c2 });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-lim, lim], ylim: [-lim, lim], xticks: [-6, -3, 0, 3, 6], yticks: [-6, -3, 0, 3, 6], equal: true, legend: false, series: sr });
      var err = d.memo('r', [K], function () { var s = 0; for (var i = 0; i < 60; i++) { var a = rec(i); for (var j = 0; j < NP; j++) s += (a[j] - L.X[i][j]) * (a[j] - L.X[i][j]) / 60 / NP; } return Math.sqrt(s); });
      d.out('c', NP + ', ' + K); d.out('r', CV.fix(err, 3));
    }
  });

  /* ───────────────────────────── 9. cross-attention, and Prompt-to-Prompt ───────────────────────────── */
  var GS = 24, WORDS = {                                                         // key (4 numbers) and value (a colour); set by hand
    ball: { en: 'ball', zh: '球', k: [3, 0, 0, 0], v: [205, 70, 60] }, melon: { en: 'melon', zh: '西瓜', k: [0, 3, 0, 0], v: [60, 150, 70] }, moon: { en: 'moon', zh: '月亮', k: [0, 0, 3, 0], v: [240, 215, 110] },
    grass: { en: 'grass', zh: '草地', k: [0, 0, 0, 2], v: [150, 185, 95] }, sky: { en: 'sky', zh: '天空', k: [0, 0, 0, -2], v: [135, 180, 220] }
  };
  function bump(x, y, cx, cy, r) { return 1 / (1 + Math.exp((Math.hypot(x - cx, y - cy) - r) / .025)); }
  M.query = function (x, y) { return [4 * bump(x, y, .3, .62, .17), 4 * bump(x, y, .66, .6, .25), 4 * bump(x, y, .74, .24, .13), 2 * Math.tanh((y - .55) * 12)]; };   // features of one position
  M.attend = function (q, words) { var s = words.map(function (w) { var k = WORDS[w].k, a = 0; for (var i = 0; i < 4; i++) a += q[i] * k[i]; return a / 2; }), m = Math.max.apply(null, s), e = s.map(function (v) { return Math.exp(v - m); }), Z = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (v) { return v / Z; }); };   // softmax(q·k / √4)
  reg('dm-attention', {
    title: { en: 'Which place listens to which word', zh: '哪個位置聽哪個詞' },
    try: { en: 'Drag the point over the picture and read the weights. Then replace “ball” by “melon”, and switch “Keep the old attention maps” on and off.', zh: '在圖上拖曳控制點，讀出權重。接著把「球」換成「西瓜」，再開關「沿用原本的注意力圖」。' },
    observe: { en: 'The weights of one place always add up to 1. With new maps the melon appears where its own key fits, larger and further right. With the old maps it takes the place and the outline of the ball: only the content has changed.', zh: '同一個位置的權重總和永遠是 1。使用新的注意力圖時，西瓜出現在符合自己鍵向量的地方，較大也較靠右。沿用原本的圖時，它佔據球的位置與輪廓，改變的只有內容。' },
    panels: [
      { id: 'o', span: 5, ratio: 1, label: { en: 'Output of the attention layer', zh: '注意力層的輸出' }, caption: { en: 'Output: weighted sum of the value vectors, drawn as colours.', zh: '輸出：值向量的加權和，以顏色表示。' } },
      { id: 'm', span: 7, height: function (w) { return Math.min(190, (w - 20) / 3) + 135; }, label: { en: 'Attention map of each word and the weights at the point', zh: '每個詞的注意力圖，以及控制點處的權重' }, caption: { en: 'Above: one attention map per word (dark = weight 1). Below: the weights at the point.', zh: '上方：每個詞一張注意力圖（深色 = 權重 1）。下方：控制點處的權重。' } }
    ],
    points: [{ id: 'q', panel: 'o', x: .3, y: .6, bounds: [.02, .02, .98, .98], label: { en: 'Place in the picture', zh: '圖中的位置' }, color: 'c2' }],
    controls: [
      { id: 'w', type: 'select', label: { en: 'Prompt', zh: '提示' }, value: 'ball', options: [{ value: 'ball', label: { en: 'ball, grass, sky', zh: '球、草地、天空' } }, { value: 'melon', label: { en: 'melon, grass, sky', zh: '西瓜、草地、天空' } }, { value: 'moon', label: { en: 'moon, grass, sky', zh: '月亮、草地、天空' } }] },
      { id: 'f', type: 'checkbox', label: { en: 'Keep the old attention maps (of “ball”)', zh: '沿用原本的注意力圖（「球」）' }, value: false }
    ],
    readouts: [{ id: 'a', label: { en: 'Word with the largest weight', zh: '權重最大的詞' } }, { id: 's', label: { en: 'Sum of the weights', zh: '權重總和' } }],
    draw: function (d) {
      var C = d.colors, words = [d.v.w, 'grass', 'sky'], src = d.v.f ? ['ball', 'grass', 'sky'] : words, A = d.memo('A', [src[0]], function () { var r = []; for (var j = 0; j < GS; j++) for (var i = 0; i < GS; i++) r.push(M.attend(M.query((i + .5) / GS, (j + .5) / GS), src)); return r; });
      var p = d.panels.o, im = CV.rgb(GS, GS, function (x, y) { var a = A[y * GS + x], o = [0, 0, 0]; words.forEach(function (w, n) { for (var c = 0; c < 3; c++) o[c] += a[n] * WORDS[w].v[c]; }); return o; });
      D.image(p.ctx, im, 0, 0, p.w, p.h);
      p = d.panels.m; var gap = 10, s = Math.min(190, (p.w - 2 * gap) / 3), x = CV.clamp(Math.floor(d.pts.q.x * GS), 0, GS - 1), y = CV.clamp(Math.floor(d.pts.q.y * GS), 0, GS - 1), a = A[y * GS + x], top = a.indexOf(Math.max.apply(null, a));
      words.forEach(function (w, n) {
        var map = CV.img(GS, GS, function (i, j) { return 255 * (1 - A[j * GS + i][n]); }), ox = n * (s + gap), nm = { en: WORDS[w].en, zh: WORDS[w].zh };
        D.text(p.ctx, nm, ox + s / 2, 13, { size: 13, align: 'center', bold: true }); D.image(p.ctx, map, ox, 20, s, s, { min: 0, max: 255 }); p.ctx.strokeStyle = C.ruleStrong; p.ctx.lineWidth = 1; p.ctx.strokeRect(ox + .5, 20.5, s - 1, s - 1); D.dot(p.ctx, ox + (x + .5) / GS * s, 20 + (y + .5) / GS * s, 4, C.c2, '#fff');
        var yy = s + 48 + n * 30, L = 52, B = Math.max(40, Math.min(3 * s + 2 * gap, p.w) - L - 44); D.text(p.ctx, nm, 0, yy, { size: 13, base: 'middle' }); p.ctx.fillStyle = C.panel; p.ctx.fillRect(L, yy - 9, B, 18); p.ctx.fillStyle = C.c2; p.ctx.fillRect(L, yy - 9, B * a[n], 18); D.text(p.ctx, CV.fix(a[n], 2), L + B + 8, yy, { size: 13, base: 'middle' });
      });
      d.out('a', { en: WORDS[words[top]].en, zh: WORDS[words[top]].zh }); d.out('s', CV.fix(a[0] + a[1] + a[2], 2));
    }
  });
})();
