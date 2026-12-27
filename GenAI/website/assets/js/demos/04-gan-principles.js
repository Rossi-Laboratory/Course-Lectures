/* Chapter 4, GANs: interactive figures.
   Everything is computed here while the page is open: divergences by numerical integration, and a real but tiny GAN
   (two networks with 24 units per hidden layer) that is trained in the browser. Mathematics first, then the demos. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, M = CV.gan = {};     // CV.gan: the mathematics, open to test scripts
  function sig(x) { return 1 / (1 + Math.exp(-x)); }
  function softplus(x) { return x > 30 ? x : Math.log1p(Math.exp(x)); }
  function logG(x, m, s) { var u = (x - m) / s; return -.5 * u * u - Math.log(s) - .9189385332; }
  function grid(a, b, n) { var x = []; for (var i = 0; i <= n; i++) x.push(a + (b - a) * i / n); return x; }

  /* ───────────────────────────── 1. optimal discriminator, JS and W1 ───────────────────────────── */
  M.compare = function (m0, s0, m1, s1) {                                    // data N(m0, s0²), generator N(m1, s1²)
    var a = Math.min(m0 - 6 * s0, m1 - 6 * s1), b = Math.max(m0 + 6 * s0, m1 + 6 * s1), n = 1200, h = (b - a) / n, js = 0, w = 0, F = 0;
    for (var i = 0; i < n; i++) { var x = a + (i + .5) * h, lp = logG(x, m0, s0), lq = logG(x, m1, s1), p = Math.exp(lp), q = Math.exp(lq); js += .5 * h * (p * (Math.LN2 - softplus(lq - lp)) + q * (Math.LN2 - softplus(lp - lq))); F += h * (p - q); w += Math.abs(F) * h; }
    return { js: Math.max(0, js), w: w };
  };
  var MU = grid(-5, 5, 80), XS = grid(-7, 7, 420);
  reg('gan-optimal-d', {
    title: { en: 'The best discriminator, and what it tells the generator', zh: '最佳判別器，以及它能告訴生成器的事' },
    try: { en: 'Move the generator from −3 to 0 and watch all four plots. Then set both widths to 0.2 and move it again.', zh: '把生成器從 −3 移到 0，觀察四張圖。接著把兩個寬度都設為 0.2，再移動一次。' },
    observe: { en: 'Where the two densities are equal, D* is 1/2. When they coincide (same mean and same width), D* is 1/2 everywhere and both distances are 0. With narrow densities the JS curve is a flat plateau at ln 2 = 0.693 with a narrow well: from the plateau no direction looks better. W₁ is a straight slope towards the data from any distance.', zh: '兩個密度相等的地方，D* 等於 1/2。兩者完全重合（平均值與寬度都相同）時，D* 處處為 1/2，兩種距離都是 0。密度很窄時，JS 曲線是高度 ln 2 = 0.693 的平坦高原，中間只有一道窄井：站在高原上，往哪個方向看都沒有差別。W₁ 則不論多遠，都是一路通往資料的斜坡。' },
    panels: [
      { id: 'p', span: 6, spanM: 12, ratio: .62, label: { en: 'Densities', zh: '密度' }, caption: { en: 'Solid: data. Dashed: generator.', zh: '實線：資料。虛線：生成器。' } },
      { id: 'd', span: 6, spanM: 12, ratio: .62, label: { en: 'Optimal discriminator D*(x)', zh: '最佳判別器 D*(x)' }, caption: { en: 'Probability that a sample at x is real.', zh: '位於 x 的樣本為真的機率。' } },
      { id: 'j', span: 6, spanM: 12, ratio: .62, label: { en: 'JS divergence for every generator position', zh: '生成器在各個位置時的 JS 散度' }, caption: { en: 'The dot is the current position.', zh: '圓點是目前的位置。' } },
      { id: 'w', span: 6, spanM: 12, ratio: .62, label: { en: 'W₁ distance for every generator position', zh: '生成器在各個位置時的 W₁ 距離' }, caption: { en: 'Same horizontal axis.', zh: '橫軸相同。' } }
    ],
    controls: [
      { id: 'm', type: 'range', label: { en: 'Generator mean', zh: '生成器的平均值' }, min: -5, max: 5, step: .1, value: -3 },
      { id: 's0', type: 'range', label: { en: 'Width of the data σ', zh: '資料的寬度 σ' }, min: .2, max: 1.5, step: .1, value: 1 },
      { id: 's1', type: 'range', label: { en: 'Width of the generator σ', zh: '生成器的寬度 σ' }, min: .2, max: 1.5, step: .1, value: .8 }
    ],
    readouts: [{ id: 'dg', label: { en: 'D* at the generator mean', zh: '生成器平均值處的 D*' } }, { id: 'js', label: { en: 'JS (at most 0.693)', zh: 'JS（最大 0.693）' } }, { id: 'v', label: { en: 'max V = 2 JS − ln 4', zh: 'max V = 2 JS − ln 4' } }, { id: 'w1', label: { en: 'W₁', zh: 'W₁' } }],
    draw: function (d) {
      var v = d.v, c = d.colors, P = d.panels, r = M.compare(0, v.s0, v.m, v.s1), dstar = function (x) { return sig(logG(x, 0, v.s0) - logG(x, v.m, v.s1)); };
      var y0 = XS.map(function (x) { return Math.exp(logG(x, 0, v.s0)); }), y1 = XS.map(function (x) { return Math.exp(logG(x, v.m, v.s1)); }), top = .42 / Math.min(v.s0, v.s1);
      var all = d.memo('curve', [v.s0, v.s1], function () { return MU.map(function (m) { return M.compare(0, v.s0, m, v.s1); }); });
      CV.plot(P.p.ctx, { w: P.p.w, h: P.p.h, xlim: [-7, 7], ylim: [0, top], xlabel: 'x', series: [{ type: 'line', x: XS, y: y0, color: c.c1, width: 2.4, label: { en: 'data', zh: '資料' } }, { type: 'line', x: XS, y: y1, color: c.c2, width: 2.4, dash: true, label: { en: 'generator', zh: '生成器' } }] });
      CV.plot(P.d.ctx, { w: P.d.w, h: P.d.h, xlim: [-7, 7], ylim: [0, 1.04], yticks: [0, .5, 1], xlabel: 'x', series: [{ type: 'hline', y: .5, dash: true, color: c.ink3 }, { type: 'line', x: XS, y: XS.map(dstar), color: c.c3, width: 2.4 }] });
      [['j', 'js', .75], ['w', 'w', 5.4]].forEach(function (k) { var p = P[k[0]], pl = CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [-5.2, 5.2], ylim: [0, k[2]], xlabel: { en: 'generator mean', zh: '生成器的平均值' }, series: [{ type: 'line', x: MU, y: all.map(function (q) { return q[k[1]]; }), color: c.c4, width: 2.4 }] }); D.dot(p.ctx, pl.X(v.m), pl.Y(r[k[1]]), 6, c.c2, c.paper); });
      d.out('dg', dstar(v.m)); d.out('js', CV.fix(r.js, 3)); d.out('v', CV.fix(2 * r.js - Math.log(4), 3)); d.out('w1', CV.fix(r.w, 3));
    }
  });

  /* ───────────────────────────── 2. three generator losses ───────────────────────────── */
  M.gLoss = { mm: function (p) { return Math.log(1 - p); }, ns: function (p) { return -Math.log(p); }, ml: function (p) { return -p / (1 - p); } };
  M.gSlope = { mm: function (p) { return p; }, ns: function (p) { return 1 - p; }, ml: function (p) { return p / (1 - p); } };   // size of the derivative with respect to the logit
  var PS = grid(.02, .95, 186), LN = [['mm', 'c1', false, { en: 'minimax', zh: '極小極大' }], ['ns', 'c3', false, { en: 'non-saturating', zh: '非飽和' }], ['ml', 'c2', true, { en: 'maximum likelihood', zh: '最大概似' }]];
  reg('gan-generator-loss', {
    title: { en: 'Which samples teach the generator?', zh: '哪些樣本能教會生成器？' },
    try: { en: 'Start at D(G(z)) = 0.02, a sample that is easily recognised as fake. Move the slider to 0.5 and then to 0.95.', zh: '從 D(G(z)) = 0.02 開始，這是一眼就能看穿的假樣本。把滑桿移到 0.5，再移到 0.95。' },
    observe: { en: 'At 0.02 the non-saturating loss pushes 49 times as hard as the minimax loss. At 0.5 the two push equally hard. The maximum likelihood cost is as weak as minimax for bad samples and lets the few best samples dominate.', zh: '在 0.02 時，非飽和損失的推力是極小極大損失的 49 倍；在 0.5 時兩者相同。最大概似的代價對差的樣本與極小極大一樣無力，並讓少數最好的樣本主導一切。' },
    panels: [
      { id: 'l', span: 6, ratio: .78, label: { en: 'Loss of one generated sample', zh: '單一生成樣本的損失' }, caption: { en: 'All three fall to the right: all want D(G(z)) to rise.', zh: '三條曲線都向右下降：都希望 D(G(z)) 上升。' } },
      { id: 'g', span: 6, ratio: .78, label: { en: 'Size of the gradient (logarithmic axis)', zh: '梯度大小（對數軸）' }, caption: { en: 'Derivative of the loss with respect to the logit a, where D = σ(a).', zh: '損失對 logit a 的導數，其中 D = σ(a)。' } }
    ],
    controls: [{ id: 'p', type: 'range', label: { en: 'D(G(z)), probability of real', zh: 'D(G(z))，判為真的機率' }, min: .02, max: .95, step: .01, value: .02 }],
    readouts: [{ id: 'mm', label: { en: 'Minimax gradient', zh: '極小極大的梯度' } }, { id: 'ns', label: { en: 'Non-saturating gradient', zh: '非飽和的梯度' } }, { id: 'ml', label: { en: 'Maximum likelihood gradient', zh: '最大概似的梯度' } }],
    draw: function (d) {
      var c = d.colors, p = d.panels, v = d.v.p, lg = function (x) { return Math.log10(x); };
      var A = CV.plot(p.l.ctx, { w: p.l.w, h: p.l.h, xlim: [0, 1], ylim: [-20, 5], xlabel: 'D(G(z))', series: LN.map(function (q) { return { type: 'line', x: PS, y: PS.map(M.gLoss[q[0]]), color: c[q[1]], dash: q[2], width: 2.4, label: q[3] }; }) });
      var B = CV.plot(p.g.ctx, { w: p.g.w, h: p.g.h, xlim: [0, 1], ylim: [-2, 1.5], yticks: [-2, -1, 0, 1], yfmt: function (x) { return String(+Math.pow(10, x).toFixed(2)); }, xlabel: 'D(G(z))', series: LN.map(function (q) { return { type: 'line', x: PS, y: PS.map(function (u) { return lg(M.gSlope[q[0]](u)); }), color: c[q[1]], dash: q[2], width: 2.4, label: q[3] }; }) });
      LN.forEach(function (q) { D.dot(p.l.ctx, A.X(v), A.Y(M.gLoss[q[0]](v)), 5, c[q[1]], c.paper); D.dot(p.g.ctx, B.X(v), B.Y(lg(M.gSlope[q[0]](v))), 5, c[q[1]], c.paper); d.out(q[0], CV.fix(M.gSlope[q[0]](v), 2)); });
    }
  });

  /* ───────────────────────────── 3. the game V = x·y ───────────────────────────── */
  M.game = function (how, eta, n) {                                          // x descends, y ascends; start at (1, 0)
    var x = 1, y = 0, P = [[x, y]]; for (var i = 0; i < n; i++) { var nx = x - eta * y, ny = how === 'alt' ? y + eta * nx : y + eta * (x - (how === 'reg' ? y : 0)); x = nx; y = ny; P.push([x, y]); } return P;
  };
  reg('gan-bilinear', {
    title: { en: 'Two players chasing each other', zh: '互相追逐的兩位玩家' },
    try: { en: 'Raise the number of steps to 200 with simultaneous updates. Then switch to alternating updates, and to the penalised second player.', zh: '在「同時更新」下把步數增加到 200。接著切換到「輪流更新」，再切換到「第二位玩家加上懲罰」。' },
    observe: { en: 'The equilibrium is the centre. Simultaneous updates move away from it by the same factor in every step. Alternating updates go round for ever without coming closer. Only the penalised game spirals in.', zh: '均衡點在正中央。同時更新時，每一步都以相同的倍率遠離它；輪流更新則永遠繞圈，不會更靠近；只有加上懲罰的賽局會螺旋收斂。' },
    panels: [
      { id: 'q', span: 6, ratio: 1, label: { en: 'Path of the two players', zh: '兩位玩家的路徑' }, caption: { en: 'Ring: start. Dot: last step. Cross: equilibrium.', zh: '圓圈：起點。圓點：最後一步。十字：均衡點。' } },
      { id: 'r', span: 6, ratio: 1, label: { en: 'Distance to the equilibrium', zh: '與均衡點的距離' }, caption: { en: 'A method that converges must reach 0.', zh: '會收斂的方法必須降到 0。' } }
    ],
    controls: [
      { id: 'how', type: 'select', label: { en: 'Updates', zh: '更新方式' }, value: 'sim', options: [{ value: 'sim', label: { en: 'Simultaneous', zh: '同時更新' } }, { value: 'alt', label: { en: 'Alternating', zh: '輪流更新' } }, { value: 'reg', label: { en: 'Simultaneous, second player penalised', zh: '同時更新，第二位玩家加上懲罰' } }] },
      { id: 'n', type: 'range', label: { en: 'Steps', zh: '步數' }, min: 0, max: 200, step: 5, value: 60 },
      { id: 'e', type: 'range', label: { en: 'Learning rate η', zh: '學習率 η' }, min: .05, max: .15, step: .01, value: .1 }
    ],
    readouts: [{ id: 'd', label: { en: 'Final distance (start: 1)', zh: '最後的距離（起點為 1）' } }, { id: 'v', label: { en: 'Value x·y at the end', zh: '最後的 x·y' } }],
    draw: function (d) {
      var P = M.game(d.v.how, d.v.e, d.v.n), R = P.map(function (p) { return Math.hypot(p[0], p[1]); }), m = Math.max.apply(null, R) * 1.12, c = d.colors, p = d.panels.q, l = P[P.length - 1];
      var a = CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [-m, m], ylim: [-m, m], equal: true, xlabel: { en: 'x (minimises)', zh: 'x（最小化）' }, ylabel: { en: 'y (maximises)', zh: 'y（最大化）' }, series: [{ type: 'line', x: P.map(function (q) { return q[0]; }), y: P.map(function (q) { return q[1]; }), color: c.c2, width: 2 }] });
      D.line(p.ctx, a.X(0) - 6, a.Y(0), a.X(0) + 6, a.Y(0), c.ink, 2); D.line(p.ctx, a.X(0), a.Y(0) - 6, a.X(0), a.Y(0) + 6, c.ink, 2); D.ellipse(p.ctx, a.X(1), a.Y(0), 6, 6, 0, c.c1, null, 2); D.dot(p.ctx, a.X(l[0]), a.Y(l[1]), 5, c.c2, c.paper);
      p = d.panels.r; CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [0, Math.max(5, d.v.n)], ylim: [0, m], xlabel: { en: 'step', zh: '步' }, series: [{ type: 'line', x: R.map(function (_, i) { return i; }), y: R, color: c.c2, width: 2.4 }] });
      d.out('d', CV.fix(R[R.length - 1], 3)); d.out('v', CV.fix(l[0] * l[1], 3));
    }
  });

  /* ───────────────────────────── 4. a tiny GAN ───────────────────────────── */
  /* ── a small multilayer perceptron, batch by batch, with exact gradients ── */
  var LEAK = .2;
  function mlp(sizes, rng, gain) {
    var L = []; for (var l = 0; l + 1 < sizes.length; l++) { var a = sizes[l], b = sizes[l + 1], W = new Float64Array(a * b), s = gain * Math.sqrt(2 / a); for (var i = 0; i < a * b; i++) W[i] = rng.normal(0, s); L.push({ a: a, b: b, W: W, c: new Float64Array(b), gW: new Float64Array(a * b), gc: new Float64Array(b), mW: new Float64Array(a * b), vW: new Float64Array(a * b), mc: new Float64Array(b), vc: new Float64Array(b) }); }
    return { L: L, t: 0 };
  }
  /* returns the inputs of every layer and the slopes of the leaky ReLU; X holds n rows */
  function forward(N, X, n) {
    var h = [X], S = []; N.L.forEach(function (q, l) {
      var last = l === N.L.length - 1, x = h[l], y = new Float64Array(n * q.b), sl = last ? null : new Float64Array(n * q.b);
      var W = q.W, c = q.c, a = q.a, b = q.b;
      for (var k = 0; k < n; k++) for (var j = 0; j < b; j++) { var s = c[j], o = j * a, r = k * a; for (var i = 0; i < a; i++) s += W[o + i] * x[r + i]; if (!last) { var m = s > 0 ? 1 : LEAK; sl[k * b + j] = m; s *= m; } y[k * b + j] = s; }
      h.push(y); S.push(sl);
    }); return { h: h, S: S, out: h[h.length - 1] };
  }
  function clear(N) { N.L.forEach(function (q) { q.gW.fill(0); q.gc.fill(0); }); }
  /* adds the gradient for dLoss/dout = g and returns dLoss/dinput */
  function backward(N, F, g, n) {
    for (var l = N.L.length - 1; l >= 0; l--) {
      var q = N.L[l], x = F.h[l], a = q.a, b = q.b, W = q.W, gW = q.gW, gc = q.gc, p = new Float64Array(n * a), sl = F.S[l];
      for (var k = 0; k < n; k++) for (var j = 0; j < b; j++) { var e = g[k * b + j]; if (sl) e *= sl[k * b + j]; if (e === 0) continue; gc[j] += e; var o = j * a, r = k * a; for (var i = 0; i < a; i++) { gW[o + i] += e * x[r + i]; p[r + i] += e * W[o + i]; } }
      g = p;
    } return g;
  }
  function adam(N, lr, b1, b2) {
    N.t++; var f = lr * Math.sqrt(1 - Math.pow(b2, N.t)) / (1 - Math.pow(b1, N.t));
    N.L.forEach(function (q) { [['W', 'gW', 'mW', 'vW'], ['c', 'gc', 'mc', 'vc']].forEach(function (u) { var w = q[u[0]], g = q[u[1]], m = q[u[2]], v = q[u[3]]; for (var i = 0; i < w.length; i++) { m[i] = b1 * m[i] + (1 - b1) * g[i]; v[i] = b2 * v[i] + (1 - b2) * g[i] * g[i]; w[i] -= f * m[i] / (Math.sqrt(v[i]) + 1e-8); } }); });
  }
  /* gradient penalty λ·mean (‖∇D(x)‖ − 1)². Between two kinks D is linear in x, so the slopes are constants
     and the second backward pass reduces to one more product along the layers. Exact for this three-layer critic. */
  function penalty(N, X, n, lam) {
    var F = forward(N, X, n), A = N.L[0], B = N.L[1], C = N.L[2], tot = 0;
    for (var k = 0; k < n; k++) {
      var r2 = new Float64Array(B.b), r1 = new Float64Array(A.b), g = [0, 0], i, j;
      for (j = 0; j < B.b; j++) r2[j] = C.W[j] * F.S[1][k * B.b + j];
      for (j = 0; j < B.b; j++) for (i = 0; i < A.b; i++) r1[i] += r2[j] * B.W[j * B.a + i];
      for (i = 0; i < A.b; i++) { r1[i] *= F.S[0][k * A.b + i]; g[0] += r1[i] * A.W[2 * i]; g[1] += r1[i] * A.W[2 * i + 1]; }
      var len = Math.hypot(g[0], g[1]) + 1e-12, f = 2 * lam * (len - 1) / len / n, u = [f * g[0], f * g[1]], a1 = new Float64Array(A.b); tot += lam * (len - 1) * (len - 1) / n;
      for (i = 0; i < A.b; i++) { a1[i] = F.S[0][k * A.b + i] * (A.W[2 * i] * u[0] + A.W[2 * i + 1] * u[1]); A.gW[2 * i] += r1[i] * u[0]; A.gW[2 * i + 1] += r1[i] * u[1]; }
      for (j = 0; j < B.b; j++) { var s = 0; for (i = 0; i < A.b; i++) { s += B.W[j * B.a + i] * a1[i]; B.gW[j * B.a + i] += r2[j] * a1[i]; } C.gW[j] += F.S[1][k * B.b + j] * s; }
    } return tot;
  }
  M.mlp = mlp; M.forward = forward; M.backward = backward; M.clear = clear; M.penalty = penalty;

  /* ── the toy GAN: eight Gaussians on a circle ── */
  var MODES = 8, RAD = 1.5, SD = .1, NZ = 4, BATCH = 32, HID = 24;
  M.centre = function (k) { var a = 2 * Math.PI * k / MODES; return [RAD * Math.cos(a), RAD * Math.sin(a)]; };
  function real(r, n) { var X = new Float64Array(2 * n); for (var i = 0; i < n; i++) { var c = M.centre(r.int(0, MODES - 1)); X[2 * i] = c[0] + r.normal(0, SD); X[2 * i + 1] = c[1] + r.normal(0, SD); } return X; }
  function noise(r, n) { var Z = new Float64Array(NZ * n); for (var i = 0; i < Z.length; i++) Z[i] = r.normal(); return Z; }
  M.newGan = function (seed) { var r = CV.rng(seed * 101 + 7); return { r: r, G: mlp([NZ, HID, HID, 2], r, .8), D: mlp([2, HID, HID, 1], r, .8), step: 0, dl: NaN }; };
  /* one generator step after k discriminator steps; loss is 'mm', 'ns' or 'wgp' */
  M.ganStep = function (S, loss, k, P) {
    P = P || M.HP; var n = BATCH, w = loss === 'wgp', i, r = S.r, b1 = w ? 0 : .5, b2 = w ? .9 : .999;
    for (var s = 0; s < k; s++) {
      var X = real(r, n), Y = forward(S.G, noise(r, n), n).out; clear(S.D);
      var fr = forward(S.D, X, n), ff = forward(S.D, Y, n), gr = new Float64Array(n), gf = new Float64Array(n), L = 0;
      for (i = 0; i < n; i++) if (w) { gr[i] = -1 / n; gf[i] = 1 / n; L += (fr.out[i] - ff.out[i]) / n; } else { var p = sig(fr.out[i]), q = sig(ff.out[i]); gr[i] = (p - 1) / n; gf[i] = q / n; L += (softplus(-fr.out[i]) + softplus(ff.out[i])) / n; }
      backward(S.D, fr, gr, n); backward(S.D, ff, gf, n); S.dl = L;
      if (w) { var H = new Float64Array(2 * n); for (i = 0; i < n; i++) { var e = r(); H[2 * i] = e * X[2 * i] + (1 - e) * Y[2 * i]; H[2 * i + 1] = e * X[2 * i + 1] + (1 - e) * Y[2 * i + 1]; } penalty(S.D, H, n, P.lam); }
      adam(S.D, w ? P.wlr : P.dlr, b1, b2);
    }
    var fg = forward(S.G, noise(r, n), n), fd = forward(S.D, fg.out, n), g = new Float64Array(n);
    for (i = 0; i < n; i++) { var d = sig(fd.out[i]); g[i] = (w ? -1 : loss === 'ns' ? d - 1 : -d) / n; }
    clear(S.G); backward(S.G, fg, backward(S.D, fd, g, n), n); adam(S.G, w ? P.wlr : P.glr, b1, b2); S.step++;
  };
  M.HP = { dlr: .005, glr: .002, wlr: .004, lam: 1 };
  var EVAL = null;
  M.sample = function (S, n) { if (!EVAL || EVAL.length !== NZ * n) EVAL = noise(CV.rng(5), n); return forward(S.G, EVAL, n).out; };
  /* a mode counts as covered when at least 2% of the samples lie within three standard deviations of it (12.5% would be fair) */
  M.coverage = function (Y) { var n = Y.length / 2, c = new Array(MODES).fill(0), good = 0; for (var i = 0; i < n; i++) for (var k = 0; k < MODES; k++) { var m = M.centre(k); if (Math.hypot(Y[2 * i] - m[0], Y[2 * i + 1] - m[1]) < 3 * SD) { c[k]++; good++; } } return { modes: c.filter(function (v) { return v >= .02 * n; }).length, good: good / n, count: c }; };
  var TOTAL = 1600, KIND = { a: ['ns', 1], b: ['ns', 5], c: ['mm', 5], d: ['wgp', 5] }, LIM = 2.6;
  function ganReset(d) { d.stop(); d.state.S = M.newGan(d.v.seed); d.state.H = [[0, M.coverage(M.sample(d.state.S, 300)).modes]]; }
  reg('gan-tiny', {
    title: { en: 'A real GAN with eight targets', zh: '有八個目標的真實 GAN' },
    try: { en: 'Press Train and wait for 1600 steps. Then choose “Non-saturating, 5 D steps” and train again. Finally try the Wasserstein critic. Other seeds give other starts.', zh: '按下「訓練」，等 1600 步跑完。接著選「非飽和，判別器 5 步」再訓練一次，最後試試 Wasserstein 評論器。不同的種子有不同的起點。' },
    observe: { en: 'With one discriminator step the samples spread over all eight groups, though many land between them. With five steps several groups end up empty. The Wasserstein critic also gets five steps and still reaches all eight. This holds for the learning rates chosen here and is not a general rule.', zh: '判別器每次一步時，樣本分散到全部八群，但有許多落在群與群之間。改成五步後，最後有好幾群是空的。Wasserstein 評論器同樣訓練五步，仍能涵蓋全部八群。這是此處所選學習率下的結果，並非通則。' },
    panels: [
      { id: 'im', span: 6, ratio: 1, label: { en: 'Data and generated samples', zh: '資料與生成的樣本' }, caption: { en: 'Large rings: the eight groups of the data, drawn at three standard deviations. Dots: 300 generated samples. Shading: output of D, stronger blue means more real. A few samples may lie outside the frame.', zh: '大圓圈：資料的八個群，以三個標準差畫出。圓點：300 個生成樣本。底色：D 的輸出，藍色越濃代表越像真的。少數樣本可能落在畫面之外。' } },
      { id: 'h', span: 6, ratio: 1, label: { en: 'Groups that receive samples', zh: '有樣本落入的群數' }, caption: { en: 'A group counts when at least 2% of the samples fall inside its ring.', zh: '至少有 2% 的樣本落在圓圈內，才算涵蓋該群。' } }
    ],
    controls: [
      { id: 'k', type: 'select', label: { en: 'Loss and discriminator steps', zh: '損失與判別器步數' }, value: 'a', onChange: ganReset, options: [{ value: 'a', label: { en: 'Non-saturating, 1 D step', zh: '非飽和，判別器 1 步' } }, { value: 'b', label: { en: 'Non-saturating, 5 D steps', zh: '非飽和，判別器 5 步' } }, { value: 'c', label: { en: 'Minimax, 5 D steps', zh: '極小極大，判別器 5 步' } }, { value: 'd', label: { en: 'Wasserstein + gradient penalty, 5 critic steps', zh: 'Wasserstein + 梯度懲罰，評論器 5 步' } }] },
      { id: 'seed', type: 'range', label: { en: 'Seed', zh: '亂數種子' }, min: 1, max: 10, step: 1, value: 1, onChange: ganReset },
      { id: 'go', type: 'button', primary: true, label: { en: 'Train', zh: '訓練' }, onClick: function (d) {
        if (d.state.S.step >= TOTAL) ganReset(d); var q = KIND[d.v.k];
        d.every(50, function () { var S = d.state.S; /* at most 22 ms of work per tick, so that the page stays responsive; the result depends only on the step count */
          for (var i = 0, t0 = performance.now(); i < 16 && S.step < TOTAL && (i === 0 || performance.now() - t0 < 22); i++) { M.ganStep(S, q[0], q[1]); if (S.step % 16 === 0) d.state.H.push([S.step, M.coverage(M.sample(S, 300)).modes]); } return S.step < TOTAL; });
      } },
      { id: 'new', type: 'button', label: { en: 'Start over', zh: '重新開始' }, onClick: ganReset }
    ],
    init: ganReset,
    readouts: [{ id: 't', label: { en: 'Generator step', zh: '生成器步數' } }, { id: 'm', label: { en: 'Groups covered (of 8)', zh: '涵蓋的群數（共 8）' }, digits: 0 }, { id: 'g', label: { en: 'Samples inside a ring', zh: '落在圓圈內的樣本' } }],
    draw: function (d) {
      var S = d.state.S, Y = M.sample(S, 300), C = M.coverage(Y), p = d.panels.im, c = p.ctx, u = p.w / 2 / LIM, X = function (x) { return (x + LIM) * u; }, T = function (y) { return (LIM - y) * u; }, n = 40, Q = new Float64Array(2 * n * n), i, lo = Infinity, hi = -Infinity;
      for (i = 0; i < n * n; i++) { Q[2 * i] = LIM * (2 * (i % n + .5) / n - 1); Q[2 * i + 1] = LIM * (1 - 2 * (Math.floor(i / n) + .5) / n); }
      var o = M.forward(S.D, Q, n * n).out, w = d.v.k === 'd'; for (i = 0; i < o.length; i++) { lo = Math.min(lo, o[i]); hi = Math.max(hi, o[i]); }
      c.fillStyle = d.colors.c1; for (i = 0; i < o.length; i++) { c.globalAlpha = .55 * (w ? (o[i] - lo) / (hi - lo || 1) : sig(o[i])); var gx = i % n, gy = Math.floor(i / n), x0 = Math.round(gx * p.w / n), y0 = Math.round(gy * p.h / n); c.fillRect(x0, y0, Math.round((gx + 1) * p.w / n) - x0, Math.round((gy + 1) * p.h / n) - y0); } c.globalAlpha = 1;
      for (i = 0; i < MODES; i++) { var m = M.centre(i); D.ellipse(c, X(m[0]), T(m[1]), 3 * SD * u, 3 * SD * u, 0, d.colors.ink, null, 1.6); }
      for (i = 0; i < 300; i++) D.dot(c, X(Y[2 * i]), T(Y[2 * i + 1]), 2.6, d.colors.c2, d.colors.paper);
      p = d.panels.h; CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [0, TOTAL], ylim: [0, 8.5], yticks: [0, 2, 4, 6, 8], xlabel: { en: 'generator step', zh: '生成器步數' }, series: [{ type: 'hline', y: 8, dash: true, color: d.colors.ink3 }, { type: 'line', x: d.state.H.map(function (q) { return q[0]; }), y: d.state.H.map(function (q) { return q[1]; }), color: d.colors.c2, width: 2.4 }] });
      d.out('t', S.step); d.out('m', C.modes); d.out('g', Math.round(100 * C.good) + '%');
    }
  });

  /* ───────────────────────────── 5. the Fenchel conjugate ───────────────────────────── */
  var L = Math.log;
  M.F = {
    kl: { f: function (u) { return u * L(u); }, g: function (u) { return L(u) + 1; }, c: function (t) { return Math.exp(t - 1); } },
    rkl: { f: function (u) { return -L(u); }, g: function (u) { return -1 / u; }, c: function (t) { return -1 - L(-t); } },
    chi: { f: function (u) { return (u - 1) * (u - 1); }, g: function (u) { return 2 * (u - 1); }, c: function (t) { return t * t / 4 + t; } },
    gan: { f: function (u) { return u * L(u) - (u + 1) * L(u + 1); }, g: function (u) { return L(u / (u + 1)); }, c: function (t) { return -L(1 - Math.exp(t)); } }
  };
  var UA = .2, UB = 3.5, US = grid(UA, UB, 160);
  reg('gan-conjugate', {
    title: { en: 'A convex function as an envelope of lines', zh: '把凸函數看成直線的包絡' },
    try: { en: 'Move u and watch the tangent on the left and the matching line on the right. Then change the number of lines from 3 to 20, and try the other functions.', zh: '移動 u，觀察左圖的切線與右圖對應的直線。接著把直線數目從 3 調到 20，再換其他函數試試。' },
    observe: { en: 'Each u gives one straight line u·t − f(u) in the right plot. The highest line at each t is f*(t), so a few lines give a polygon and many give a smooth curve. On the left the tangent with slope t cuts the vertical axis at −f*(t).', zh: '每個 u 在右圖對應一條直線 u·t − f(u)。在每個 t 取最高的那條，就是 f*(t)：直線少時是折線，直線多時就成為平滑曲線。左圖中，斜率為 t 的切線與縱軸交於 −f*(t)。' },
    panels: [
      { id: 'a', span: 6, ratio: .85, label: { en: 'f(u) and its tangent of slope t', zh: 'f(u) 與斜率為 t 的切線' }, caption: { en: 'Square: −f*(t), where the tangent meets u = 0.', zh: '方塊：切線在 u = 0 處的高度，即 −f*(t)。' } },
      { id: 'b', span: 6, ratio: .85, label: { en: 'Lines u·t − f(u) and their maximum', zh: '直線 u·t − f(u) 與它們的最大值' }, caption: { en: 'Thick: the conjugate f*(t). Dashed: the line of the chosen u.', zh: '粗線：共軛函數 f*(t)。虛線：所選 u 的直線。' } }
    ],
    controls: [
      { id: 'k', type: 'select', label: { en: 'Function', zh: '函數' }, value: 'kl', options: [{ value: 'kl', label: 'KL: u log u' }, { value: 'rkl', label: { en: 'Reverse KL: −log u', zh: '反向 KL：−log u' } }, { value: 'chi', label: { en: 'Chi-square: (u − 1)²', zh: '卡方：(u − 1)²' } }, { value: 'gan', label: 'GAN: u log u − (u + 1) log(u + 1)' }] },
      { id: 'u', type: 'range', label: { en: 'Point u', zh: '點 u' }, min: UA, max: UB, step: .1, value: 1 },
      { id: 'n', type: 'range', label: { en: 'Number of lines', zh: '直線數目' }, min: 3, max: 20, step: 1, value: 5 }
    ],
    readouts: [{ id: 't', label: { en: 'Slope t = f′(u)', zh: '斜率 t = f′(u)' } }, { id: 'c', label: { en: 'Conjugate f*(t) = u·t − f(u)', zh: '共軛 f*(t) = u·t − f(u)' } }, { id: 'e', label: { en: 'Closed formula', zh: '封閉公式' } }],
    draw: function (d) {
      var F = M.F[d.v.k], c = d.colors, u = d.v.u, t = F.g(u), val = u * t - F.f(u), ys = US.map(F.f), ic = [UA, UB].map(function (q) { return F.f(q) - q * F.g(q); }), all = ys.concat(ic, [0]), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * .08, p = d.panels.a;
      var a = CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [0, UB + .1], ylim: [lo - pad, hi + pad], xlabel: 'u', series: [{ type: 'line', x: US, y: ys, color: c.c1, width: 2.6 }, { type: 'line', x: [0, UB + .1], y: [-val, -val + t * (UB + .1)], color: c.c2, width: 2, dash: true }] });
      D.dot(p.ctx, a.X(u), a.Y(F.f(u)), 5, c.c2, c.paper); p.ctx.fillStyle = c.c3; p.ctx.fillRect(a.X(0) - 5, a.Y(-val) - 5, 10, 10);
      var ta = F.g(UA), tb = F.g(UB), ts = grid(ta, tb, 120), cs = ts.map(F.c), h2 = Math.max.apply(null, cs), l2 = Math.min.apply(null, cs), g2 = (h2 - l2) * .25; p = d.panels.b;
      var ser = grid(UA, UB, d.v.n - 1).map(function (q) { return { type: 'line', x: [ta, tb], y: [q * ta - F.f(q), q * tb - F.f(q)], color: c.ink3, width: 1.2 }; });
      ser.push({ type: 'line', x: ts, y: cs, color: c.c3, width: 3 }, { type: 'line', x: [ta, tb], y: [u * ta - F.f(u), u * tb - F.f(u)], color: c.c2, width: 2, dash: true });
      var b = CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [ta, tb], ylim: [l2 - g2, h2 + g2 * .3], xlabel: 't', series: ser }); D.dot(p.ctx, b.X(t), b.Y(val), 5, c.c2, c.paper);
      d.out('t', CV.fix(t, 3)); d.out('c', CV.fix(val, 3)); d.out('e', CV.fix(F.c(t), 3));
    }
  });

  /* ───────────────────────────── 6. moving plans ───────────────────────────── */
  var PQ = { hill: [[5, 3, 2, 0, 7, 3], [1, 4, 7, 5, 2, 1]], shift: [[6, 8, 6, 0, 0, 0], [0, 0, 0, 6, 8, 6]], near: [[6, 8, 6, 0, 0, 0], [0, 6, 8, 6, 0, 0]] }, NB = 6;
  /* walk along both histograms and match the earth in order; `rev` matches the first of P with the last of Q */
  M.plan = function (P, Q, how) {
    var tot = P.reduce(function (a, b) { return a + b; }, 0), G = P.map(function () { return new Array(NB).fill(0); }), i, j;
    if (how === 'mix') { for (i = 0; i < NB; i++) for (j = 0; j < NB; j++) G[i][j] = P[i] * Q[j] / tot / tot; return G; }
    var a = P.slice(), b = Q.slice(), rev = how === 'rev'; i = 0; j = rev ? NB - 1 : 0;
    while (i < NB && j >= 0 && j < NB) { var m = Math.min(a[i], b[j]); G[i][j] += m / tot; a[i] -= m; b[j] -= m; if (a[i] === 0) i++; else j += rev ? -1 : 1; }
    return G;
  };
  M.cost = function (G) { var s = 0; G.forEach(function (r, i) { r.forEach(function (g, j) { s += g * Math.abs(i - j); }); }); return s; };
  M.jsHist = function (P, Q) { var tp = P.reduce(function (a, b) { return a + b; }), s = 0; P.forEach(function (x, i) { var a = x / tp, b = Q[i] / tp; if (a) s += .5 * a * L(2 * a / (a + b)); if (b) s += .5 * b * L(2 * b / (a + b)); }); return s; };
  reg('gan-transport', {
    title: { en: 'Moving one pile of earth onto another', zh: '把一堆土搬成另一堆' },
    try: { en: 'Compare the three plans for the first pair of piles. Then choose the plan “in order” and switch between “moved by 1” and “moved by 3”.', zh: '先在第一組土堆上比較三種計畫。接著選「依序」計畫，在「平移 1 格」與「平移 3 格」之間切換。' },
    observe: { en: 'All plans build the same pile Q, for the first pair at very different cost. In one dimension the plan that keeps the order is a cheapest one, and its cost is W. Moving the pile three times as far makes W three times as large. There all three plans cost the same, because all the earth has to go right.', zh: '每種計畫都堆出相同的 Q，但在第一組土堆上代價相差很多。在一維的情況下，保持先後順序的計畫就是最省的計畫之一，它的代價就是 W。把土堆移到三倍遠，W 也變成三倍；這時三種計畫的代價相同，因為所有的土都必須往右搬。' },
    panels: [
      { id: 'p', span: 6, ratio: .55, label: { en: 'P, the earth we have', zh: 'P：現有的土' }, caption: { en: 'Letters name the place of origin.', zh: '字母代表土的來源位置。' } },
      { id: 'm', span: 6, spanM: 12, ratio: 1.1, maxH: 380, label: { en: 'Plan γ: percent moved from row to column', zh: '計畫 γ：由列搬到行（column）的百分比' }, caption: { en: 'Rows add up to P, columns to Q. On the diagonal nothing moves.', zh: '每一列（row）加總為 P，每一行（column）加總為 Q。對角線上的土不必移動。' } },
      { id: 'q', span: 6, ratio: .55, label: { en: 'Q, built from P', zh: 'Q：由 P 堆成' }, caption: { en: 'The letters show where each part came from.', zh: '字母顯示每一塊來自哪裡。' } }
    ],
    controls: [
      { id: 'k', type: 'select', label: { en: 'Piles', zh: '土堆' }, value: 'hill', options: [{ value: 'hill', label: { en: 'Two uneven piles', zh: '兩堆不規則的土' } }, { value: 'near', label: { en: 'The same pile moved by 1', zh: '同一堆平移 1 格' } }, { value: 'shift', label: { en: 'The same pile moved by 3', zh: '同一堆平移 3 格' } }] },
      { id: 'how', type: 'select', label: { en: 'Plan', zh: '計畫' }, value: 'rev', options: [{ value: 'rev', label: { en: 'Left goes right, right goes left', zh: '左邊搬到右邊，右邊搬到左邊' } }, { value: 'mix', label: { en: 'Spread every part over all of Q', zh: '每一份都分散到整個 Q' } }, { value: 'opt', label: { en: 'In order (cheapest)', zh: '依序（最省）' } }] }
    ],
    readouts: [{ id: 'b', label: { en: 'Average distance of this plan', zh: '這個計畫的平均距離' } }, { id: 'w', label: { en: 'Best plan, W(P, Q)', zh: '最佳計畫，W(P, Q)' } }, { id: 'j', label: { en: 'JS(P, Q)', zh: 'JS(P, Q)' } }],
    draw: function (d) {
      var P = PQ[d.v.k][0], Q = PQ[d.v.k][1], G = M.plan(P, Q, d.v.how), best = M.plan(P, Q, 'opt'), cl = d.colors, col = [cl.c1Soft, cl.c2Soft, cl.c3Soft, cl.c4Soft, cl.c5Soft, cl.rule], NM = 'ABCDEF', tot = P.reduce(function (a, b) { return a + b; }, 0);
      var bars = function (p, parts) { var c = p.ctx, bw = p.w / NB, H = p.h - 24, top = 8 / tot * 1.05; for (var j = 0; j < NB; j++) { var y = H; for (var i = 0; i < NB; i++) { var h = parts(i, j) / top * H; if (h < .01) continue; c.fillStyle = col[i]; c.fillRect(j * bw + 3, y - h, bw - 6, h); c.strokeStyle = cl.ink2; c.lineWidth = 1; c.strokeRect(j * bw + 3, y - h, bw - 6, h); if (h > 13) D.text(c, NM[i], (j + .5) * bw, y - h / 2, { align: 'center', base: 'middle', size: 13, color: cl.ink }); y -= h; } D.text(c, String(j + 1), (j + .5) * bw, p.h - 5, { align: 'center', size: 12, color: cl.ink2 }); } D.line(c, 0, H, p.w, H, cl.ink, 1.4); };
      bars(d.panels.p, function (i, j) { return i === j ? P[i] / tot : 0; }); bars(d.panels.q, function (i, j) { return G[i][j]; });
      var p = d.panels.m, c = p.ctx, s = Math.min((p.w - 26) / NB, (p.h - 24) / NB), ox = (p.w - s * NB) / 2 + 10, big = 0; G.forEach(function (r) { r.forEach(function (g) { big = Math.max(big, g); }); });
      for (var i = 0; i < NB; i++) { D.text(c, NM[i], ox - 12, 20 + (i + .5) * s, { align: 'center', base: 'middle', size: 13, color: cl.ink2 }); D.text(c, String(i + 1), ox + (i + .5) * s, 13, { align: 'center', size: 12, color: cl.ink2 }); for (var j = 0; j < NB; j++) { var g = G[i][j], x = ox + j * s, y = 20 + i * s; if (g > 1e-9) { c.fillStyle = col[i]; c.fillRect(x, y, s, s); D.text(c, CV.fix(100 * g, g < .0995 && d.v.how === 'mix' ? 1 : 0), x + s / 2, y + s / 2, { align: 'center', base: 'middle', size: Math.min(13, s * .36), color: cl.ink }); } c.strokeStyle = i === j ? cl.ink2 : cl.rule; c.lineWidth = i === j ? 1.6 : 1; c.strokeRect(x + .5, y + .5, s - 1, s - 1); } }
      d.out('b', CV.fix(M.cost(G), 3)); d.out('w', CV.fix(M.cost(best), 3)); d.out('j', CV.fix(M.jsHist(P, Q), 3));
    }
  });
})();
