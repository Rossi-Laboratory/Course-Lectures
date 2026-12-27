/* Interactive figures of the guide to assignment 2. Toy models only; nothing here is a solution of the homework. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, MARK = '#ffd23f';

  /* Toy conditional GAN on numbers: x in [-1, 1], target y on one of two branches. Both networks: one tanh hidden layer, Adam. */
  function branch(x) { return .55 + .2 * Math.sin(3 * x); }
  function Net(nIn, nH, rng) {
    var n = nH * (nIn + 1) + nH + 1, w = new Float64Array(n), i;
    for (i = 0; i < n; i++) w[i] = rng.normal(0, 1) * (i < nH * (nIn + 1) ? 1.2 : .15);
    this.a = nIn; this.h = nH; this.w = w; this.g = new Float64Array(n); this.m = new Float64Array(n); this.v = new Float64Array(n); this.t = 0; this.z = new Float64Array(nH);
  }
  Net.prototype.f = function (p, q) {               // q is ignored by a net with one input
    var s = this.w[this.w.length - 1], k = 0, o = this.h * (this.a + 1);
    for (var j = 0; j < this.h; j++) { var u = this.w[k++] * p; if (this.a > 1) u += this.w[k++] * q; u += this.w[k++]; this.z[j] = Math.tanh(u); s += this.w[o + j] * this.z[j]; }
    return s;
  };
  Net.prototype.b = function (p, q, e, g) {          // e = dLoss/doutput; adds to g if given; returns dLoss/dq. Uses the last f().
    var k = 0, o = this.h * (this.a + 1), dq = 0; if (g) g[this.w.length - 1] += e;
    for (var j = 0; j < this.h; j++) {
      var d = e * this.w[o + j] * (1 - this.z[j] * this.z[j]); if (g) { g[o + j] += e * this.z[j]; g[k] += d * p; } k++;
      if (this.a > 1) { dq += d * this.w[k]; if (g) g[k] += d * q; k++; } if (g) g[k] += d; k++;
    }
    return dq;
  };
  Net.prototype.step = function (g, lr) {
    this.t++; var c1 = 1 - Math.pow(.5, this.t), c2 = 1 - Math.pow(.999, this.t);
    for (var i = 0; i < g.length; i++) { this.m[i] = .5 * this.m[i] + .5 * g[i]; this.v[i] = .999 * this.v[i] + .001 * g[i] * g[i]; this.w[i] -= lr * this.m[i] / c1 / (Math.sqrt(this.v[i] / c2) + 1e-8); }
  };
  function sig(s) { return 1 / (1 + Math.exp(-s)); }
  function nll(s) { return s > 0 ? Math.log1p(Math.exp(-s)) : -s + Math.log1p(Math.exp(s)); }   // −log sigmoid(s)
  function norm(g) { var s = 0; for (var i = 0; i < g.length; i++) s += g[i] * g[i]; return Math.sqrt(s); }
  function trainToy(reaches, lam, seed) {
    var r = CV.rng(seed), G = new Net(1, 10, r), Dn = new Net(2, 16, r), B = 32, E = 60, I = 15, out = { d: [], g: [], adv: [], l1: [], gAdv: [], gL1: [], G: G };
    for (var e = 0; e < E; e++) {
      var sd = 0, sg = 0, sa = 0, sl = 0, na = 0, nl = 0;
      for (var it = 0; it < I; it++) {
        var gd = new Float64Array(Dn.w.length), ga = new Float64Array(G.w.length), gl = new Float64Array(G.w.length), xs = [], ys = [], i, x, y, s, f, o;
        for (i = 0; i < B; i++) { x = r.range(-1, 1); xs.push(x); ys.push((r() < .5 ? -1 : 1) * branch(x) + r.normal(0, .06)); }
        for (i = 0; i < B; i++) {                    // discriminator: real pairs to 1, generated pairs to 0
          s = Dn.f(xs[i], ys[i]); sd += nll(s) / 2 / B; Dn.b(xs[i], ys[i], (sig(s) - 1) / 2 / B, gd);
          f = G.f(xs[i]); s = Dn.f(xs[i], f); sd += nll(-s) / 2 / B; Dn.b(xs[i], f, sig(s) / 2 / B, gd);
        }
        Dn.step(gd, .01);
        for (i = 0; i < B; i++) {                    // generator: the two terms are kept apart so that each gradient can be measured
          f = G.f(xs[i]); s = Dn.f(xs[i], f); sa += nll(s) / B; o = Dn.b(xs[i], f, (sig(s) - 1) / B, null);
          if (reaches) G.b(xs[i], 0, o, ga);
          sl += Math.abs(f - ys[i]) / B; G.b(xs[i], 0, lam * Math.sign(f - ys[i]) / B, gl);
        }
        na += norm(ga); nl += norm(gl); for (i = 0; i < ga.length; i++) ga[i] += gl[i];
        G.step(ga, .004);
      }
      sg = sa + lam * sl; out.d.push(sd / I); out.g.push(sg / I); out.adv.push(sa / I); out.l1.push(sl / I); out.gAdv.push(na / I); out.gL1.push(nl / I);
    }
    return out;
  }

  reg('hw2-signal', {
    title: { en: 'Does the adversarial term train the generator?', zh: '對抗項真的在訓練生成器嗎？' },
    try: { en: 'Untick the box, so that the gradient of the adversarial term no longer reaches the generator. Compare all three panels. Then, with the box still unticked, change $\\lambda$ among 1, 3 and 10.', zh: '取消勾選，讓對抗項的梯度不再傳到生成器，比較三個圖。接著保持未勾選，把 $\\lambda$ 在 1、3、10 之間切換。' },
    observe: { en: 'Without the signal, the discriminator loss sinks towards 0 and the generator loss climbs. A discriminator that is simply too strong can give the same picture, so the loss curves do not settle the cause. The generated curve wanders between the branches, and changing $\\lambda$ changes the generator loss but leaves that curve as it was. The gradient panel shows the cause directly: one line lies at 0.', zh: '沒有訊號時，判別器損失逐漸趨近 0，生成器損失則往上爬。判別器單純太強時，也可能出現相同的畫面，所以只看損失曲線無法確定原因。生成的曲線在兩個分支之間游移；改變 $\\lambda$ 只會改變生成器損失的大小，這條曲線維持不變。梯度圖直接顯示原因：其中一條線停在 0。' },
    panels: [
      { id: 'loss', span: 4, ratio: .85, label: { en: 'Losses per epoch', zh: '每個 epoch 的損失' }, caption: { en: 'Generator loss: adversarial term plus $\\lambda$ times L1.', zh: '生成器損失：對抗項加上 $\\lambda$ 乘以 L1。' } },
      { id: 'out', span: 4, ratio: .85, label: { en: 'Data and generated values', zh: '資料與生成值' }, caption: { en: 'For each input $x$ the target lies on the upper or the lower branch, each half of the time.', zh: '每個輸入 $x$ 的目標落在上方或下方分支，機率各半。' } },
      { id: 'grad', span: 4, ratio: .85, label: { en: 'Gradient arriving at the generator', zh: '到達生成器的梯度' }, caption: { en: 'Length of the gradient, measured separately for the two terms.', zh: '兩個項分別量測的梯度長度。' } }
    ],
    controls: [
      { id: 'on', type: 'checkbox', label: { en: 'Adversarial gradient reaches the generator', zh: '對抗項的梯度會到達生成器' }, value: true },
      { id: 'lam', type: 'select', label: { en: 'Weight λ of the L1 term', zh: 'L1 項的權重 λ' }, value: '10', options: ['1', '3', '10'].map(function (v) { return { value: v, label: { en: v, zh: v } }; }) },
      { id: 'seed', type: 'range', label: { en: 'Random seed', zh: '隨機種子' }, min: 1, max: 5, step: 1, value: 1 }
    ],
    readouts: [
      { id: 'd', label: { en: 'D loss, last 10 epochs', zh: 'D 損失，最後 10 個 epoch' }, digits: 3 },
      { id: 'a', label: { en: 'Adversarial term, last 10', zh: '對抗項，最後 10 個' }, digits: 3 },
      { id: 'l', label: { en: 'L1, last 10', zh: 'L1，最後 10 個' }, digits: 3 },
      { id: 'n', label: { en: 'Mean distance to the nearer branch', zh: '與較近分支的平均距離' }, digits: 2 }
    ],
    draw: function (d) {
      var v = d.v, o = d.memo('t' + v.on + v.lam + '/' + v.seed, [], function () { return trainToy(v.on, +v.lam, v.seed); }), C = d.colors, ep = o.d.map(function (_, i) { return i + 1; }), xl = { en: 'epoch', zh: 'epoch' };
      function last(a) { return a.slice(-10).reduce(function (p, q) { return p + q; }, 0) / 10; }
      var p = d.panels.loss;
      CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [1, ep.length], ylim: [0, Math.max.apply(null, o.g) * 1.05], xlabel: xl, series: [{ type: 'line', x: ep, y: o.g, color: C.c1, label: { en: 'generator', zh: '生成器' } }, { type: 'line', x: ep, y: o.d, color: C.c2, dash: true, label: { en: 'discriminator', zh: '判別器' } }] });
      var r = CV.rng(77), sx = [], sy = [], gx = [], gy = [], m = 0, i, x, y;
      for (i = 0; i < 160; i++) { x = r.range(-1, 1); sx.push(x); sy.push((r() < .5 ? -1 : 1) * branch(x) + r.normal(0, .06)); }
      for (i = 0; i <= 60; i++) { x = -1 + i / 30; y = o.G.f(x); gx.push(x); gy.push(y); m += Math.min(Math.abs(y - branch(x)), Math.abs(y + branch(x))) / 61; }
      p = d.panels.out;
      CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [-1, 1], ylim: [-1.3, 1.3], xlabel: { en: 'input x', zh: '輸入 x' }, series: [{ type: 'scatter', x: sx, y: sy, r: 2, color: C.c1, label: { en: 'data', zh: '資料' } }, { type: 'line', x: gx, y: gy, color: C.c2, width: 3, label: { en: 'generated', zh: '生成' } }] });
      p = d.panels.grad;
      CV.plot(p.ctx, { w: p.w, h: p.h, xlim: [1, ep.length], ylim: [-.04 * Math.max.apply(null, o.gL1.concat(o.gAdv)), 1.05 * Math.max.apply(null, o.gL1.concat(o.gAdv))], xlabel: xl, series: [{ type: 'line', x: ep, y: o.gAdv, color: C.c2, width: 2.6, label: { en: 'adversarial', zh: '對抗項' } }, { type: 'line', x: ep, y: o.gL1, color: C.c3, dash: true, label: { en: 'λ × L1', zh: 'λ × L1' } }] });
      d.out('d', last(o.d)); d.out('a', last(o.adv)); d.out('l', last(o.l1)); d.out('n', m);
    }
  });

  /* Receptive field of a stack of 4 × 4 convolutions with padding 1: a layers of stride 2, then b of stride 1. */
  function stack(n, a, b) {
    var j = 1, r = 1, s = .5, i;                     // spacing, field, centre of the first unit in input pixels
    for (i = 0; i < a + b; i++) { var st = i < a ? 2 : 1; r += 3 * j; s += .5 * j; j *= st; n = Math.floor((n - 2) / st) + 1; }
    return { n: n, r: r, j: j, s: s };
  }
  reg('hw2-patch', {
    title: { en: 'What one score of a PatchGAN sees', zh: 'PatchGAN 的一個分數看到多大範圍' },
    try: { en: 'Lower the number of layers with stride 2 from 3 to 1, and drag the marker over the picture.', zh: '把步幅 2 的層數由 3 降到 1，並在影像上拖曳標記。' },
    observe: { en: 'With 3 + 2 layers one score depends on 70 × 70 pixels, more than this whole 64 × 64 picture. With fewer layers the patches get smaller and the map of scores gets larger.', zh: '使用 3 + 2 層時，一個分數取決於 70 × 70 像素，比這張 64 × 64 的影像還大。層數較少時，區塊變小，分數圖則變大。' },
    panels: [
      { id: 'im', span: 6, ratio: 1, label: { en: 'Input picture with the patch of one score', zh: '輸入影像與一個分數對應的區塊' }, caption: { en: 'Frame: pixels that can change the chosen score. Parts outside the picture are padding. Every layer here has a 4 × 4 kernel, as in the paper, and padding 1.', zh: '外框：能影響所選分數的像素。超出影像的部分是填補。這裡每一層的核都是 4 × 4（與論文相同），填補為 1。' } },
      { id: 'map', span: 6, ratio: 1, label: { en: 'Map of scores', zh: '分數圖' }, caption: { en: 'One cell per score. The filled cell belongs to the frame.', zh: '每格代表一個分數，填滿的格子對應外框。' } }
    ],
    points: [{ id: 'p', panel: 'im', x: .5, y: .5, color: 'c2', step: 1 / 32, label: { en: 'Chosen place', zh: '選取位置' } }],
    controls: [
      { id: 'a', type: 'range', label: { en: 'Layers with stride 2', zh: '步幅 2 的層數' }, min: 1, max: 4, step: 1, value: 3 },
      { id: 'b', type: 'range', label: { en: 'Further layers with stride 1', zh: '其後步幅 1 的層數' }, min: 1, max: 2, step: 1, value: 2 }
    ],
    readouts: [
      { id: 'r', label: { en: 'Receptive field', zh: '感受野' } }, { id: 'n', label: { en: 'Map of scores', zh: '分數圖' } },
      { id: 's', label: { en: 'Picture inside the frame', zh: '外框涵蓋的影像比例' } }
    ],
    draw: function (d) {
      var im = d.memo('im', [], function () { return CV.test.sceneRGB(64, 64); }), q = stack(64, d.v.a, d.v.b), p = d.panels.im, sz = Math.min(p.w, p.h), k = sz / 64;
      function unit(f) { return CV.clamp(Math.round((f * 64 - q.s) / q.j), 0, q.n - 1); }
      var ux = unit(d.pts.p.x), uy = unit(d.pts.p.y), cx = q.s + ux * q.j, cy = q.s + uy * q.j, x0 = Math.max(0, cx - q.r / 2), x1 = Math.min(64, cx + q.r / 2), y0 = Math.max(0, cy - q.r / 2), y1 = Math.min(64, cy + q.r / 2);
      D.image(p.ctx, im, 0, 0, p.w, p.h); p.ctx.fillStyle = 'rgb(10 16 20 / .55)';
      p.ctx.beginPath(); p.ctx.rect(0, 0, p.w, p.h); p.ctx.rect(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k); p.ctx.fill('evenodd');
      D.rect(p.ctx, x0 * k + 2, y0 * k + 2, (x1 - x0) * k - 4, (y1 - y0) * k - 4, MARK, 2.5);
      p = d.panels.map; var c = p.ctx, g = Math.min(p.w, p.h) * .9 / q.n, ox = (p.w - g * q.n) / 2, oy = (p.h - g * q.n) / 2;
      c.lineWidth = 1; c.strokeStyle = d.colors.ruleStrong;
      for (var j = 0; j < q.n; j++) for (var i = 0; i < q.n; i++) { c.fillStyle = i === ux && j === uy ? d.colors.c2 : d.colors.panel; c.fillRect(ox + i * g, oy + j * g, g, g); c.strokeRect(ox + i * g, oy + j * g, g, g); }
      d.out('r', q.r + ' × ' + q.r); d.out('n', q.n + ' × ' + q.n); d.out('s', Math.round(100 * (x1 - x0) * (y1 - y0) / 4096) + ' %');
    }
  });

  reg('hw2-range', {
    title: { en: 'One picture, three ways to display it', zh: '同一張影像的三種顯示方式' },
    try: { en: 'Compare the three panels. Then raise the blur from 0 and read the two PSNR values.', zh: '比較三個圖，再把模糊程度由 0 往上調，讀出兩個 PSNR。' },
    observe: { en: 'All three panels hold the same numbers between −1 and 1. Clipping turns the darker half black; wrapping gives false colours with dark and bright outlines side by side. A perfect copy has no finite PSNR, and for every blurred copy a data range of 1 instead of 2 gives 6.02 dB less.', zh: '三個圖的數值完全相同，都介於 −1 與 1。截斷會讓較暗的一半變黑；溢位環繞則產生錯誤的色彩，並出現暗線與亮線緊鄰的輪廓。完全相同的複製品沒有有限的 PSNR；只要有模糊，把資料範圍設為 1 而不是 2，結果就會少 6.02 dB。' },
    panels: [
      { id: 'ok', span: 4, ratio: 1, label: { en: 'Mapped back to the display range', zh: '先轉回顯示範圍' }, caption: { en: 'Mapped back.', zh: '已轉回顯示範圍。' } },
      { id: 'clip', span: 4, ratio: 1, label: { en: 'Negative values clipped', zh: '負值被截斷' }, caption: { en: 'Passed on as they are; negative values clipped to 0.', zh: '直接顯示，負值截斷為 0。' } },
      { id: 'wrap', span: 4, ratio: 1, label: { en: 'Negative values wrapped to 8 bits', zh: '負值在 8 位元中環繞' }, caption: { en: 'Times 255, then stored in 8 bits without sign; negative values wrap round.', zh: '乘以 255 後存成 8 位元無號整數，負值發生環繞。' } }
    ],
    controls: [{ id: 'b', type: 'range', label: { en: 'Blur of the copy', zh: '複製品的模糊程度' }, min: 0, max: 3, step: .25, value: 0, unit: ' px' }],
    readouts: [{ id: 'p2', label: { en: 'PSNR, data range 2', zh: 'PSNR，資料範圍 2' } }, { id: 'p1', label: { en: 'PSNR, data range 1', zh: 'PSNR，資料範圍 1' } }],
    draw: function (d) {
      var im = d.memo('im', [], function () { return CV.test.sceneRGB(64, 64); }), b = d.v.b, bl = d.memo('b', [b], function () { return b ? CV.perChannel(im, function (c) { return CV.blur(c, b); }) : im; });
      function norm(v) { return v / 127.5 - 1; }
      function show(id, f) { var q = CV.perChannel(bl, function (c) { return CV.map(c, function (v) { return f(norm(v)); }); }), p = d.panels[id]; D.image(p.ctx, q, 0, 0, p.w, p.h); }
      show('ok', function (v) { return (v + 1) * 127.5; });
      show('clip', function (v) { return 255 * CV.clamp(v, 0, 1); });
      show('wrap', function (v) { return ((Math.trunc(v * 255) % 256) + 256) % 256; });
      var e = 0, n = 0; ['r', 'g', 'b'].forEach(function (c) { for (var i = 0; i < im[c].length; i++) { var t = norm(im[c][i]) - norm(bl[c][i]); e += t * t; n++; } }); e /= n;
      var inf = { en: 'infinite', zh: '無限大' };
      d.out('p2', e ? CV.fix(10 * Math.log10(4 / e), 2) + ' dB' : inf); d.out('p1', e ? CV.fix(10 * Math.log10(1 / e), 2) + ' dB' : inf);
    }
  });
})();
