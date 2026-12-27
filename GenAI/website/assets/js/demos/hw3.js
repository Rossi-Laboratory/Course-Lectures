/* Interactive figures of hw3. See AUTHORING.md, section 7.
   All three are toys: a 48 x 48 matrix, a 64-number "picture" and points in the plane. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw;

  /* the noise schedule of Stable Diffusion 1.5 (scaled linear, 1000 steps): signal share ab[t] */
  var AB = (function () { var a = Math.sqrt(.00085), b = Math.sqrt(.012), p = 1, o = [], i, s; for (i = 0; i < 1000; i++) { s = a + (b - a) * i / 999; p *= 1 - s * s; o.push(p); } return o; })();
  function mean(a, i, j) { var s = 0, k; for (k = i; k < j; k++) s += a[k]; return s / (j - i); }

  /* ── 1. Low-rank approximation ── */
  var N = 48;
  function change(kind) {
    var g = CV.rng(7), M = [], i, j, k, U = [], V = [];
    if (kind === 'few') for (k = 0; k < 5; k++) { U.push([]); V.push([]); for (i = 0; i < N; i++) { U[k].push(g.normal(0, 1)); V[k].push(g.normal(0, 1)); } }
    for (i = 0; i < N; i++) { M.push([]); for (j = 0; j < N; j++) {
      var v = 0;
      if (kind === 'few') { for (k = 0; k < 5; k++) v += U[k][i] * V[k][j] / Math.sqrt(5); v += .15 * g.normal(0, 1); }
      else if (kind === 'diag') v = 3 * Math.exp(-Math.pow((i - j) / 5, 2) / 2) - 1;
      else v = g.normal(0, 1);
      M[i].push(v);
    } }
    return M;
  }
  function decompose(kind) {
    var M = change(kind), q = CV.mat.svd(M), tot = 0, err = [], r, i, s = q.S;
    for (i = 0; i < N; i++) tot += s[i] * s[i];
    for (r = 0; r <= N; r++) { var rest = 0; for (i = r; i < N; i++) rest += s[i] * s[i]; err.push(Math.sqrt(rest / tot)); }
    return { M: M, U: q.U, S: s, V: q.V, err: err };
  }
  function product(q, r) {
    var o = [], i, j, k; for (i = 0; i < N; i++) { o.push([]); for (j = 0; j < N; j++) { var v = 0; for (k = 0; k < r; k++) v += q.U[i][k] * q.S[k] * q.V[j][k]; o[i].push(v); } } return o;
  }
  function show(p, M, lim) { D.image(p.ctx, CV.from(M), 0, 0, p.w, p.h, { min: -lim, max: lim, cmap: 'div' }); }
  CV.demo.register('hw3-lowrank', {
    title: { en: 'How much of a change fits into a low rank?', zh: '低秩能容納多少變化？' },
    try: { en: 'Move the rank from 1 to 12. Then choose “Random numbers” and compare the error at rank 8.', zh: '把秩從 1 移到 12，再選「隨機數值」，比較秩為 8 時的誤差。' },
    observe: { en: 'A change built from five directions is almost complete at rank 5; more rank adds little. Random numbers have no such structure, and rank 8 leaves most of them out. At rank 24 the two factors hold as many numbers as the full matrix, so nothing is saved.', zh: '由五個方向組成的變化，在秩為 5 時幾乎已完整呈現，再提高秩幫助不大。隨機數值沒有這種結構，秩為 8 時大部分都無法表示。秩為 24 時，兩個因子的數值個數與完整矩陣相同，不再節省。' },
    panels: [
      { id: 'a', span: 4, spanM: 6, ratio: 1, maxH: 260, label: { en: 'Wanted change of a 48 by 48 weight matrix', zh: '48 × 48 權重矩陣的目標變化' }, caption: { en: 'Wanted change $\\Delta W$', zh: '目標變化 $\\Delta W$' } },
      { id: 'b', span: 4, spanM: 6, ratio: 1, maxH: 260, label: { en: 'Best product BA of the chosen rank', zh: '在所選的秩下最好的乘積 BA' }, caption: { en: 'Best $BA$ of this rank', zh: '此秩下最好的 $BA$' } },
      { id: 'e', span: 4, height: function (w) { return Math.min(260, Math.max(200, w)); }, label: { en: 'Relative error against rank', zh: '相對誤差與秩的關係' }, caption: { en: 'What is left out', zh: '未能表示的部分' } }
    ],
    controls: [
      { id: 'r', type: 'range', label: { en: 'Rank r', zh: '秩 r' }, min: 1, max: 30, step: 1, value: 3 },
      { id: 'kind', type: 'select', label: { en: 'Wanted change', zh: '目標變化' }, value: 'few', options: [
        { value: 'few', label: { en: 'Five directions + a little noise', zh: '五個方向加少量雜訊' } },
        { value: 'diag', label: { en: 'Smooth band', zh: '平滑的帶狀' } },
        { value: 'rand', label: { en: 'Random numbers', zh: '隨機數值' } }] }
    ],
    readouts: [
      { id: 'full', label: { en: 'Numbers in ΔW', zh: 'ΔW 的數值個數' } },
      { id: 'low', label: { en: 'Numbers in A and B', zh: 'A 與 B 的數值個數' } },
      { id: 'err', label: { en: 'Left out (relative error)', zh: '未能表示（相對誤差）' } }
    ],
    draw: function (d) {
      var C = d.colors, r = d.v.r, q = d.memo('q', [d.v.kind], function () { return decompose(d.v.kind); });
      var m = d.memo('m', [q, r], function () { return product(q, r); }), e = d.panels.e, x = [], i;
      show(d.panels.a, q.M, 3); show(d.panels.b, m, 3);
      for (i = 0; i <= 30; i++) x.push(i);
      CV.plot(e.ctx, { w: e.w, h: e.h, xlim: [0, 30], ylim: [0, 1.02], yticks: [0, .5, 1], xlabel: { en: 'rank r', zh: '秩 r' }, ylabel: { en: 'relative error', zh: '相對誤差' }, series: [
        { type: 'line', x: x, y: q.err.slice(0, 31), color: C.c1 }, { type: 'vline', x: 24, color: C.ink3, dash: true, label: { en: 'no saving', zh: '不再節省' } }, { type: 'scatter', x: [r], y: [q.err[r]], r: 6, color: C.c2 }] });
      d.out('full', String(N * N)); d.out('low', String(2 * N * r)); d.out('err', CV.fix(100 * q.err[r], 0) + '%');
    }
  });

  /* ── 2. Why the loss curve is noisy ──
     Data: x0 = m* + S n in 64 dimensions. The model knows S but has a slightly wrong mean m.
     Its best noise estimate is sqrt(1-ab) (x_t - sqrt(ab) m) / (ab S^2 + 1 - ab). One gradient step on m per optimiser step, batch size 1. */
  var DIM = 64, STEPS = 500, SPREAD = .3, OFF = .2, RATE = .006;
  function one(m, x0, eps, t, grad) {             // loss of one example; grad receives d loss / d m times DIM/2
    var ab = AB[t], a = Math.sqrt(ab), b = Math.sqrt(1 - ab), v = ab * SPREAD * SPREAD + 1 - ab, L = 0, i, e;
    for (i = 0; i < DIM; i++) { e = b * (a * (x0[i] - m[i]) + b * eps[i]) / v - eps[i]; L += e * e; if (grad) grad[i] = -e * a * b / v; }
    return L / DIM;
  }
  function train(seed, learns, fixedT) {
    var g = CV.rng(100 + seed), h = CV.rng(5), m = [], x = new Float64Array(DIM), n = new Float64Array(DIM), G = new Float64Array(DIM), i, k, val = [], o = { t: [], loss: [], vx: [], vy: [] };
    for (i = 0; i < DIM; i++) m.push(OFF * h.normal(0, 1));       // the true mean is 0
    for (k = 0; k < 50; k++) { var q = { t: 10 + 20 * k, x: [], n: [] }; for (i = 0; i < DIM; i++) { q.x.push(SPREAD * h.normal(0, 1)); q.n.push(h.normal(0, 1)); } val.push(q); }
    for (k = 0; k <= STEPS; k++) {
      if (k % 20 === 0) { var s = 0; val.forEach(function (q) { s += one(m, q.x, q.n, q.t); }); o.vx.push(k); o.vy.push(s / val.length); }
      if (k === STEPS) break;
      var t = g.int(0, 999); if (fixedT) t = 300;
      for (i = 0; i < DIM; i++) { x[i] = SPREAD * g.normal(0, 1); n[i] = g.normal(0, 1); }
      o.t.push(t); o.loss.push(one(m, x, n, t, G));
      if (learns) for (i = 0; i < DIM; i++) m[i] -= RATE * G[i];
    }
    return o;
  }
  CV.demo.register('hw3-loss', {
    title: { en: 'A loss curve with one image per step', zh: '每步只有一張影像的損失曲線' },
    try: { en: 'Set the averaging window to 1, then raise it to 100. Press “Another seed” several times and compare the two means with the fixed set. Switch “The model learns” off and repeat. Finally, use the same time step in every step.', zh: '先把平均視窗設為 1，再提高到 100。接著按幾次「換一個種子」，比較兩個平均與固定集合。再取消「模型會學習」並重複一次。最後改成每一步都使用相同的時間步。' },
    observe: { en: 'The single values jump because each step draws another time step $t$, and the loss depends strongly on $t$ (second plot). In the draw shown first, the mean of the last 100 steps is higher than that of the first 100, although the model has improved. It was chosen to show that this can happen; it is not the usual case: among 200 seeds it happened 47 times. The running mean also wanders when the model does not learn at all. The loss on a fixed set of images, time steps and noise is the clean signal: it falls only if the model improves. With the same time step in every step, most of the jumps disappear.', zh: '單步數值上下跳動，是因為每一步都抽到不同的時間步 $t$，而損失與 $t$ 的關係很大（見第二張圖）。最先顯示的這次抽樣中，模型雖然進步了，最後 100 步的平均卻高於最初 100 步。這是為了說明可能發生這種情形而特意選的，並非常態：200 個種子中有 47 個如此。即使模型完全沒有學習，移動平均也會起伏。以固定的影像、時間步與雜訊計算的損失才是乾淨的訊號：只有模型變好時才會下降。若每一步都用相同的時間步，大部分的跳動就會消失。' },
    panels: [
      { id: 'c', span: 8, height: function (w) { return Math.max(260, w * .52); }, label: { en: 'Loss against optimiser step', zh: '損失與最佳化步數' } },
      { id: 's', span: 4, height: function (w) { return Math.max(250, Math.min(330, w)); }, label: { en: 'The same losses against their time step', zh: '相同的損失，改以時間步為橫軸' } }
    ],
    controls: [
      { id: 'w', type: 'range', label: { en: 'Averaging window (steps)', zh: '平均視窗（步）' }, min: 1, max: 100, step: 1, value: 50 },
      { id: 'mode', type: 'select', label: { en: 'Time step t', zh: '時間步 t' }, value: 'rand', options: [
        { value: 'rand', label: { en: 'Random, 0 to 999', zh: '隨機，0 到 999' } }, { value: 'same', label: { en: 'Always 300', zh: '固定為 300' } }] },
      { id: 'learn', type: 'checkbox', label: { en: 'The model learns', zh: '模型會學習' }, value: true },
      { id: 'val', type: 'checkbox', label: { en: 'Show loss on a fixed set', zh: '顯示固定集合的損失' }, value: true },
      { id: 'again', type: 'button', label: { en: 'Another seed', zh: '換一個種子' }, onClick: function (d) { d.state.seed = (d.state.seed || 0) + 1; d.redraw(); } }
    ],
    readouts: [
      { id: 'a', label: { en: 'Mean of steps 1–100', zh: '第 1–100 步平均' } }, { id: 'b', label: { en: 'Mean of steps 401–500', zh: '第 401–500 步平均' } },
      { id: 'v', label: { en: 'Fixed set, start → end', zh: '固定集合，開始 → 結束' } }
    ],
    draw: function (d) {
      var C = d.colors, sd = d.state.seed || 0, o = d.memo('o', [sd, d.v.learn, d.v.mode], function () { return train(sd, d.v.learn, d.v.mode === 'same'); });
      var x = [], y = [], i, w = d.v.w, p = d.panels.c, q = d.panels.s, all = [];
      for (i = 0; i < STEPS; i++) { all.push(i + 1); if (i + 1 >= w) { x.push(i + 1); y.push(mean(o.loss, i + 1 - w, i + 1)); } }
      var S = [{ type: 'scatter', x: all, y: o.loss, r: 1.7, color: C.ink3, label: { en: 'one step', zh: '單一步' } }, { type: 'line', x: x, y: y, color: C.c1, width: w > 5 ? 2.6 : 1, label: { en: 'running mean', zh: '移動平均' } }];
      if (d.v.val) S.push({ type: 'line', x: o.vx, y: o.vy, color: C.c2, dash: true, width: 2.6, label: { en: 'fixed set', zh: '固定集合' } });
      CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [0, 500], ylim: [0, 1.7], yticks: [0, .5, 1, 1.5], xlabel: { en: 'optimiser step', zh: '最佳化步數' }, ylabel: { en: 'loss', zh: '損失' }, series: S });
      CV.plot(q.ctx, { w: q.w - 10, h: q.h, xlim: [0, 1000], ylim: [0, 1.7], xticks: [0, 500, 1000], xfmt: String, yticks: [0, .5, 1, 1.5], xlabel: { en: 'time step t', zh: '時間步 t' }, ylabel: { en: 'loss', zh: '損失' }, series: [{ type: 'scatter', x: o.t, y: o.loss, r: 2, color: C.c1 }] });
      d.out('a', CV.fix(mean(o.loss, 0, 100), 3)); d.out('b', CV.fix(mean(o.loss, 400, 500), 3)); d.out('v', CV.fix(o.vy[0], 3) + ' → ' + CV.fix(o.vy[o.vy.length - 1], 3));
    }
  });

  /* ── 3. The same noise or new noise ──
     A point in the plane stands for an image. Deterministic (DDIM) sampling with the exact noise estimate of a mixture of three Gaussians. */
  var SHIFT = [.5, .3], CEN = [[-1.5, -.6], [.1, .9], [1.3, -.7]], SD = .28;
  function sample(z, c, steps) {
    var x = z[0], y = z[1], k, i;
    for (k = 0; k < steps; k++) {
      var t = 999 - Math.round(999 * k / steps), u = 999 - Math.round(999 * (k + 1) / steps), a = AB[t], b = k + 1 === steps ? 1 : AB[u], A = Math.sqrt(a), v = a * SD * SD + 1 - a, W = 0, ex = 0, ey = 0, q = [], m = 1e9;
      for (i = 0; i < c.length; i++) { q.push(Math.pow(x - A * c[i][0], 2) + Math.pow(y - A * c[i][1], 2)); m = Math.min(m, q[i]); }
      for (i = 0; i < c.length; i++) { var w = Math.exp((m - q[i]) / (2 * v)); W += w; ex += w * (x - A * c[i][0]); ey += w * (y - A * c[i][1]); }
      var s = Math.sqrt(1 - a), e = s * ex / W / v, f = s * ey / W / v;
      x = Math.sqrt(b) * (x - s * e) / A + Math.sqrt(1 - b) * e; y = Math.sqrt(b) * (y - s * f) / A + Math.sqrt(1 - b) * f;
    }
    return [x, y];
  }
  function noise(seed, n) { var g = CV.rng(seed), o = []; for (var i = 0; i < n; i++) o.push([g.normal(0, 1), g.normal(0, 1)]); return o; }
  CV.demo.register('hw3-seed', {
    title: { en: 'Same seeds or new seeds?', zh: '相同的種子，還是新的種子？' },
    try: { en: 'Choose “Same as before the training” as the after-model, then switch the seeds from “Same” to “New”. Go back to “Same” and change only the sampling steps.', zh: '把「之後的模型」設為「與訓練前相同」，再把種子由「相同」改為「新的」。接著改回「相同」，只改變取樣步數。' },
    observe: { en: 'With the same seeds and settings, an unchanged model gives no arrows, so every arrow you see is the effect of training. With new seeds even an unchanged model gives long arrows. Another number of sampling steps also moves the points, although the model is the same.', zh: '種子與設定都相同時，沒有改變的模型不會產生任何箭頭，因此看到的每個箭頭都是訓練的效果。換成新的種子後，即使模型沒有改變，也會出現很長的箭頭。只改變取樣步數，點同樣會移動，但模型其實是同一個。' },
    panels: [
      { id: 'z', span: 5, height: function (w) { return Math.max(230, Math.min(330, w * .8)); }, label: { en: 'Starting noise before and after', zh: '訓練前後的起始雜訊' }, caption: { en: 'Starting noise. Dot: before. Ring: after.', zh: '起始雜訊。實心點：之前；圓環：之後。' } },
      { id: 'x', span: 7, height: function (w) { return Math.max(230, Math.min(330, w * .6)); }, label: { en: 'Generated points before and after, joined by arrows', zh: '訓練前後的生成結果，以箭頭相連' }, caption: { en: 'Generated “images”. Each arrow joins before and after of one pair.', zh: '生成的「影像」。每個箭頭連接同一組的之前與之後。' } }
    ],
    controls: [
      { id: 'm', type: 'select', label: { en: 'After-model', zh: '之後的模型' }, value: 'ft', options: [{ value: 'ft', label: { en: 'Fine-tuned', zh: '經過微調' } }, { value: 'same', label: { en: 'Same as before the training', zh: '與訓練前相同' } }] },
      { id: 's', type: 'select', label: { en: 'Seeds for “after”', zh: '「之後」的種子' }, value: 'same', options: [{ value: 'same', label: { en: 'Same', zh: '相同' } }, { value: 'new', label: { en: 'New', zh: '新的' } }] },
      { id: 'k', type: 'range', label: { en: 'Sampling steps for “after” (before: 30)', zh: '「之後」的取樣步數（之前：30）' }, min: 3, max: 30, step: 1, value: 30 },
      { id: 'n', type: 'range', label: { en: 'Number of pairs', zh: '組數' }, min: 4, max: 40, step: 1, value: 4 },
      { id: 'again', type: 'button', label: { en: 'Other seeds', zh: '換一批種子' }, onClick: function (d) { d.state.seed = (d.state.seed || 1) + 1; d.redraw(); } }
    ],
    readouts: [{ id: 'len', label: { en: 'Mean arrow length', zh: '箭頭平均長度' } }, { id: 'true', label: { en: 'True shift by training', zh: '訓練造成的真實位移' } }],
    draw: function (d) {
      var C = d.colors, sd = d.state.seed || 1, n = d.v.n, i, L = 0;
      var o = d.memo('o', [sd, n, d.v.m, d.v.s, d.v.k], function () {
        var z0 = noise(20 + sd, n), z1 = d.v.s === 'same' ? z0 : noise(900 + sd, n), c1 = d.v.m === 'ft' ? CEN.map(function (c) { return [c[0] + SHIFT[0], c[1] + SHIFT[1]]; }) : CEN;
        return { z0: z0, z1: z1, x0: z0.map(function (z) { return sample(z, CEN, 30); }), x1: z1.map(function (z) { return sample(z, c1, d.v.k); }) };
      });
      function panel(p, a, b, arrows, sx, sy) {
        var u = Math.min(p.w / sx, p.h / sy), X = function (q) { return p.w / 2 + q[0] * u; }, Y = function (q) { return p.h / 2 - q[1] * u; }, j;
        D.line(p.ctx, 0, p.h / 2, p.w, p.h / 2, C.rule, 1); D.line(p.ctx, p.w / 2, 0, p.w / 2, p.h, C.rule, 1);
        if (arrows) for (j = 0; j < n; j++) D.arrow(p.ctx, X(a[j]), Y(a[j]), X(b[j]), Y(b[j]), C.ink3, 1.4);
        for (j = 0; j < n; j++) { D.dot(p.ctx, X(a[j]), Y(a[j]), 4, C.c1, false); p.ctx.strokeStyle = C.c2; p.ctx.lineWidth = 2; p.ctx.beginPath(); p.ctx.arc(X(b[j]), Y(b[j]), 7, 0, 7); p.ctx.stroke(); }
      }
      panel(d.panels.z, o.z0, o.z1, false, 6.4, 5.6); panel(d.panels.x, o.x0, o.x1, true, 6, 4.2);
      for (i = 0; i < n; i++) L += Math.hypot(o.x1[i][0] - o.x0[i][0], o.x1[i][1] - o.x0[i][1]) / n;
      d.out('len', CV.fix(L, 2)); d.out('true', CV.fix(d.v.m === 'ft' ? Math.hypot(SHIFT[0], SHIFT[1]) : 0, 2));
    }
  });
})();
