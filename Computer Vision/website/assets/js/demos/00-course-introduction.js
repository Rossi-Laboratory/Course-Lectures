/* Chapter 0, Course Introduction: refresher demos and the grade calculator.
   Everything is computed here; random samples come from a seeded generator. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', MARK2 = '#5fd0ff';           // marks drawn over pictures, legible on any grey

  /* contour line f = L over [x0, x1] × [y0, y1], marching squares on an n × n grid */
  function contour(ctx, f, L, X, Y, box, n) {
    var hx = (box[1] - box[0]) / n, hy = (box[3] - box[2]) / n, i, j, F = [];
    for (j = 0; j <= n; j++) for (i = 0; i <= n; i++) F.push(f(box[0] + i * hx, box[2] + j * hy) - L);
    ctx.beginPath();
    for (j = 0; j < n; j++) for (i = 0; i < n; i++) {
      var q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], c = [];
      for (var e = 0; e < 4; e++) {
        var a = q[e], b = q[(e + 1) % 4], u = F[a[1] * (n + 1) + a[0]], v = F[b[1] * (n + 1) + b[0]];
        if ((u > 0) !== (v > 0)) { var t = u / (u - v); c.push([X(box[0] + hx * (a[0] + t * (b[0] - a[0]))), Y(box[2] + hy * (a[1] + t * (b[1] - a[1])))]); }
      }
      for (e = 0; e + 1 < c.length; e += 2) { ctx.moveTo(c[e][0], c[e][1]); ctx.lineTo(c[e + 1][0], c[e + 1][1]); }
    }
    ctx.stroke();
  }

  /* ───────────────────────────── 1. what a 2 × 2 matrix does ───────────────────────────── */
  var R = 4, val = function (t, s) { return Math.round(s * (t - .5) * 2 * R * 10) / 10 + 0; };   // panel fraction → coordinate, one decimal
  var fr = function (x, y) { return { x: .5 + x / (2 * R), y: .5 - y / (2 * R) }; };
  var snap = function (x, y) { var q = fr(val(x, 1), val(y, -1)); return [q.x, q.y]; };
  function eig(a, b, c, d) {                          // real eigenpairs of [a b; c d]
    var m = (a + d) / 2, q = (a - d) * (a - d) / 4 + b * c; if (q < -1e-9) return [];
    q = Math.sqrt(Math.max(0, q));
    return (q < 1e-6 ? [m] : [m + q, m - q]).map(function (l) {
      var u = [b, l - a], v = [l - d, c], w = Math.hypot(u[0], u[1]) >= Math.hypot(v[0], v[1]) ? u : v, n = Math.hypot(w[0], w[1]);
      return { l: l, v: n < 1e-6 ? null : [w[0] / n, w[1] / n] };
    });
  }
  function example(en, zh, a, b, c, d) {
    return { id: 'b' + [a, b, c, d].join('_'), type: 'button', label: { en: en, zh: zh }, onClick: function (s) { s.set('p', fr(a, c)); s.set('q', fr(b, d)); } };
  }
  reg('intro0-matrix', {
    title: { en: 'What does a 2 × 2 matrix do to the plane?', zh: '2 × 2 矩陣對平面做了什麼？' },
    try: { en: 'Drag the orange vector $\\mathbf x$ on the left. Then drag the two columns of $A$ on the right, or press “Flatten”.', zh: '拖曳左圖的橘色向量 $\\mathbf x$，再拖曳右圖中 $A$ 的兩個行向量，或按下「壓扁」。' },
    observe: { en: 'The output is $x_1$ copies of the first column plus $x_2$ copies of the second. The area of the shaded square is multiplied by $|\\det A|$. After “Flatten” the determinant is 0 and every output lies on one line. When $\\mathbf x$ lies on a dashed line, $A\\mathbf x$ lies on the same line: that is an eigenvector.', zh: '輸出等於 $x_1$ 倍的第一行加上 $x_2$ 倍的第二行。塗色正方形的面積會變成原來的 $|\\det A|$ 倍。按下「壓扁」後，行列式為 0，所有輸出都落在同一條直線上。當 $\\mathbf x$ 位於虛線上時，$A\\mathbf x$ 也在同一條虛線上，這就是特徵向量。' },
    panels: [
      { id: 'a', span: 6, ratio: 1, label: { en: 'Input plane with vector x', zh: '輸入平面與向量 x' }, caption: { en: 'Before: the vector x and a unit square.', zh: '轉換前：向量 x 與單位正方形。' } },
      { id: 'b', span: 6, ratio: 1, label: { en: 'Output plane with the columns of A and the vector Ax', zh: '輸出平面、A 的兩個行向量與向量 Ax' }, caption: { en: 'After: a₁ and a₂ are the columns of A. The dashed path is x₁a₁ + x₂a₂.', zh: '轉換後：a₁、a₂ 是 A 的兩行，虛線路徑為 x₁a₁ + x₂a₂。' } }
    ],
    points: [
      { id: 'x', panel: 'a', x: fr(1.5, .5).x, y: fr(1.5, .5).y, bounds: [.25, .25, .75, .75], step: .1 / (2 * R), snap: snap, color: 'c2', label: { en: 'Input vector x', zh: '輸入向量 x' } },
      { id: 'p', panel: 'b', x: fr(2, 1).x, y: fr(2, 1).y, bounds: [.125, .125, .875, .875], step: .1 / (2 * R), snap: snap, color: 'c1', label: { en: 'First column of A', zh: 'A 的第一行（column）' } },
      { id: 'q', panel: 'b', x: fr(1, 2).x, y: fr(1, 2).y, bounds: [.125, .125, .875, .875], step: .1 / (2 * R), snap: snap, color: 'c3', label: { en: 'Second column of A', zh: 'A 的第二行（column）' } }
    ],
    controls: [
      example('Symmetric', '對稱', 2, 1, 1, 2), example('Rotate 90°', '旋轉 90°', 0, -1, 1, 0), example('Shear', '錯切', 1, 1, 0, 1), example('Flatten', '壓扁', 2, 1, 1, .5),
      { id: 'e', type: 'checkbox', label: { en: 'Show eigenvector directions', zh: '顯示特徵向量方向' }, value: true }
    ],
    readouts: [{ id: 'A', label: { en: 'A, row by row', zh: 'A（逐列）' } }, { id: 'x', label: 'x' }, { id: 'y', label: 'A x' }, { id: 'd', label: 'det A' }, { id: 'l', label: { en: 'Eigenvalues', zh: '特徵值' } }],
    draw: function (d) {
      var P = d.pts, C = d.colors, x = val(P.x.x, 1), y = val(P.x.y, -1), a = val(P.p.x, 1), c = val(P.p.y, -1), b = val(P.q.x, 1), e = val(P.q.y, -1);
      var T = { a: function (u, v) { return [u, v]; }, b: function (u, v) { return [a * u + b * v, c * u + e * v]; } }, E = eig(a, b, c, e), i;
      ['a', 'b'].forEach(function (k) {
        var p = d.panels[k], g = p.ctx, f = T[k], to = function (q) { return [p.w / 2 + q[0] * p.w / (2 * R), p.h / 2 - q[1] * p.h / (2 * R)]; };
        var seg = function (u, v, col, w, dash) { u = to(u); v = to(v); D.line(g, u[0], u[1], v[0], v[1], col, w, dash); };
        g.save(); g.beginPath(); g.rect(0, 0, p.w, p.h); g.clip();
        for (i = -R; i <= R; i++) { seg(f(i, -R), f(i, R), C.rule, 1); seg(f(-R, i), f(R, i), C.rule, 1); }
        seg([-R, 0], [R, 0], C.ink3, 1); seg([0, -R], [0, R], C.ink3, 1);
        g.beginPath(); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (q, n) { q = to(f(q[0], q[1])); n ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.fillStyle = C.c4; g.globalAlpha = .25; g.fill(); g.globalAlpha = 1; g.strokeStyle = C.c4; g.lineWidth = 1.5; g.stroke();
        if (d.v.e) E.forEach(function (q) { if (q.v) seg([-9 * q.v[0], -9 * q.v[1]], [9 * q.v[0], 9 * q.v[1]], C.c5, 1.8, [7, 5]); });
        var O = to([0, 0]), arrow = function (q, col, w) { q = to(q); D.arrow(g, O[0], O[1], q[0], q[1], col, w); };
        var name = function (s, q, col) { q = to(q); D.text(g, s, CV.clamp(q[0] + 12, 4, p.w - 26), CV.clamp(q[1] - 12, 16, p.h - 6), { size: 15, bold: true, color: col, halo: true }); };
        if (k === 'a') { arrow([x, y], C.c2, 3); name('x', [x, y], C.c2); }
        else {
          seg([0, 0], [a * x, c * x], C.c1, 2, true); seg([a * x, c * x], f(x, y), C.c3, 2, true);
          arrow([a, c], C.c1, 2.4); arrow([b, e], C.c3, 2.4); arrow(f(x, y), C.c2, 3);
          name('a₁', [a, c], C.c1); name('a₂', [b, e], C.c3); name('Ax', f(x, y), C.c2);
        }
        g.restore(); g.strokeStyle = C.rule; g.lineWidth = 1; g.strokeRect(.5, .5, p.w - 1, p.h - 1);
      });
      var n = function (v) { return String(Math.round(v * 100) / 100 + 0).replace('-', '−'); }, o = T.b(x, y);
      d.out('A', '[' + n(a) + '  ' + n(b) + ' ; ' + n(c) + '  ' + n(e) + ']'); d.out('x', '(' + n(x) + ', ' + n(y) + ')'); d.out('y', '(' + n(o[0]) + ', ' + n(o[1]) + ')'); d.out('d', n(a * e - b * c));
      d.out('l', E.length ? E.map(function (q) { return n(q.l); }).join(', ') : { en: 'not real', zh: '非實數' });
    }
  });

  /* ───────────────────────────── 2. gradient of a brightness function ───────────────────────────── */
  var N = 100, G2 = function (x, y, cx, cy, s) { return Math.exp(-((x - cx) * (x - cx) + (y - cy) * (y - cy)) / (2 * s * s)); };
  var SURF = {
    spots: { f: function (x, y) { return 40 + 170 * G2(x, y, 36, 40, 16) + 110 * G2(x, y, 72, 68, 11); },
      g: function (x, y) { var p = 170 * G2(x, y, 36, 40, 16) / 256, q = 110 * G2(x, y, 72, 68, 11) / 121; return [-p * (x - 36) - q * (x - 72), -p * (y - 40) - q * (y - 68)]; } },
    ramp: { f: function (x, y) { return 30 + 1.5 * x + .5 * y; }, g: function () { return [1.5, .5]; } },
    dome: { f: function (x, y) { return 230 - .025 * ((x - 50) * (x - 50) + 2 * (y - 50) * (y - 50)); }, g: function (x, y) { return [-.05 * (x - 50), -.1 * (y - 50)]; } }
  };
  reg('intro0-gradient', {
    title: { en: 'Which way is uphill, and how steep?', zh: '往哪個方向上升最快？有多陡？' },
    try: { en: 'Turn the direction $\\theta$ until the rate of change is as large as possible, then until it is close to zero. Next, raise the step $h$ and compare the two gradients in the readouts.', zh: '轉動方向 $\\theta$，先讓變化率達到最大，再讓它接近零。接著加大步長 $h$，比較下方兩個梯度數值。' },
    observe: { en: 'The rate is largest along the gradient, zero along the contour line, and most negative in the opposite direction. The central difference is close to the true gradient for a small $h$ and drifts away from it for a large $h$. On the ramp and the dome it is exact for every $h$, because they are polynomials of degree 1 and 2.', zh: '沿著梯度方向的變化率最大，沿著等高線為零，朝相反方向則為最小（負值）。$h$ 小時，中央差分接近真正的梯度；$h$ 大時就會偏離。斜面與圓頂分別是一次與二次多項式，因此不論 $h$ 多大，中央差分都完全準確。' },
    panels: [
      { id: 'im', span: 6, ratio: 1, label: { en: 'Brightness function with contour lines, gradient and chosen direction', zh: '亮度函數、等高線、梯度與所選方向' }, caption: { en: 'Yellow: gradient. Blue: chosen direction θ. As in every image, y points down.', zh: '黃色：梯度。藍色：所選方向 θ。與所有影像相同，y 軸朝下。' } },
      { id: 'pl', span: 6, ratio: 1, label: { en: 'Rate of change against direction', zh: '變化率與方向的關係' }, caption: { en: 'Rate of change in every direction. Dashed line: direction of the gradient.', zh: '各方向的變化率。虛線：梯度的方向。' } }
    ],
    points: [{ id: 'p', panel: 'im', x: .5, y: .3, bounds: [.05, .05, .95, .95], step: .01, color: 'c2', label: { en: 'Point where the gradient is taken', zh: '計算梯度的位置' } }],
    controls: [
      { id: 's', type: 'select', label: { en: 'Function f(x, y)', zh: '函數 f(x, y)' }, value: 'spots', options: [{ value: 'spots', label: { en: 'Two bright spots', zh: '兩個亮點' } }, { value: 'ramp', label: { en: 'Ramp', zh: '斜面' } }, { value: 'dome', label: { en: 'Dome', zh: '圓頂' } }] },
      { id: 't', type: 'range', label: { en: 'Direction θ, from x towards y', zh: '方向 θ（由 x 軸轉向 y 軸）' }, min: -180, max: 180, step: 5, value: 0, unit: '°' },
      { id: 'h', type: 'range', label: { en: 'Step h of the central difference', zh: '中央差分的步長 h' }, min: 1, max: 25, step: 1, value: 1, unit: ' px' }
    ],
    readouts: [{ id: 'g', label: { en: 'True gradient', zh: '真正的梯度' } }, { id: 'c', label: { en: 'Central difference', zh: '中央差分' } }, { id: 'm', label: { en: 'Length of the gradient', zh: '梯度長度' } }, { id: 'a', label: { en: 'Direction of the gradient', zh: '梯度方向' } }, { id: 'r', label: { en: 'Rate of change along θ', zh: '沿 θ 的變化率' } }],
    draw: function (d) {
      var S = SURF[d.v.s], f = S.f, x = d.pts.p.x * N, y = d.pts.p.y * N, g = S.g(x, y), h = d.v.h, th = d.v.t * Math.PI / 180, C = d.colors;
      var im = d.memo('im', [d.v.s], function () { return CV.img(N, N, function (i, j) { return f(i + .5, j + .5); }); });
      var cd = [(f(x + h, y) - f(x - h, y)) / (2 * h), (f(x, y + h) - f(x, y - h)) / (2 * h)], m = Math.hypot(g[0], g[1]), flat = m < 1e-3, an = Math.atan2(g[1], g[0]), rate = g[0] * Math.cos(th) + g[1] * Math.sin(th);
      var p = d.panels.im, k = p.w / N, X = function (v) { return v * k; }; D.image(p.ctx, im, 0, 0, p.w, p.h, { min: 0, max: 255, smooth: true });
      p.ctx.strokeStyle = 'rgb(95 125 150)'; p.ctx.lineWidth = 1; for (var L = 20; L < 250; L += 20) contour(p.ctx, f, L, X, X, [0, N, 0, N], 50);
      p.ctx.strokeStyle = 'rgb(95 125 150)'; p.ctx.lineWidth = 2.2; contour(p.ctx, f, f(x, y), X, X, [0, N, 0, N], 50);
      var ray = function (a, len, col) { D.line(p.ctx, X(x), X(y), X(x + (len - 3) * Math.cos(a)), X(y + (len - 3) * Math.sin(a)), 'rgb(10 16 20)', 5.5); D.arrow(p.ctx, X(x), X(y), X(x + len * Math.cos(a)), X(y + len * Math.sin(a)), col, 3); };
      ray(th, 14, MARK2); if (!flat) ray(an, 6 + 4 * Math.min(6, m), MARK);
      p = d.panels.pl; var top = Math.max(1, Math.ceil(m * 1.15)), pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-180, 180], ylim: [-top, top], xticks: [-180, -90, 0, 90, 180], xlabel: { en: 'direction θ (degrees)', zh: '方向 θ（度）' }, ylabel: { en: 'grey levels per pixel', zh: '每像素的灰階變化' },
        series: [{ type: 'hline', y: 0, color: C.ink3, width: 1.2 }].concat(flat ? [] : [{ type: 'vline', x: an * 180 / Math.PI, color: C.c5, dash: true, width: 2 }]).concat([{ type: 'fn', f: function (t) { t *= Math.PI / 180; return g[0] * Math.cos(t) + g[1] * Math.sin(t); }, color: C.c1 }]) });
      D.dot(p.ctx, pl.X(d.v.t), pl.Y(rate), 6, C.c2, C.paper);
      var n = function (v) { return CV.fix(Math.abs(v) < .005 ? 0 : v, 2); };
      d.out('g', '(' + n(g[0]) + ', ' + n(g[1]) + ')'); d.out('c', '(' + n(cd[0]) + ', ' + n(cd[1]) + ')'); d.out('m', n(m)); d.out('a', flat ? { en: 'none, flat here', zh: '無，此處平坦' } : CV.fix(an * 180 / Math.PI, 0) + '°'); d.out('r', n(rate));
    }
  });

  /* ───────────────────────────── 3. gradient descent on a quadratic ───────────────────────────── */
  var Q = 3;
  reg('intro0-descent', {
    title: { en: 'How large should a step downhill be?', zh: '往下走的一步應該多大？' },
    try: { en: 'Leave the curvature at 5 and raise the step size $\\eta$ from 0.10 to 0.35, then to 0.45.', zh: '把曲率保持在 5，將步長 $\\eta$ 從 0.10 調到 0.35，再調到 0.45。' },
    observe: { en: 'At 0.10 the path descends smoothly. At 0.35 it jumps back and forth across the valley but still arrives. Above $2/c=0.4$ every jump in $y$ is longer than the one before, and in the end $f$ grows without limit. A very small step is safe but slow.', zh: '步長 0.10 時，路徑平順下降；0.35 時會在谷底兩側來回跳動，但仍能到達最低點；超過 $2/c=0.4$ 之後，$y$ 方向每次都跳得比前一次更遠，$f$ 最後會無限增大。很小的步長雖然安全，但速度很慢。' },
    panels: [
      { id: 'm', span: 6, ratio: 1, label: { en: 'Contour lines of f and the descent path', zh: 'f 的等高線與下降路徑' }, caption: { en: 'Contour lines of f and the path of the steps. The minimum is at the centre.', zh: 'f 的等高線與每一步的路徑，最小值位於中心。' } },
      { id: 'l', span: 6, ratio: 1, label: { en: 'Value of f after each step', zh: '每一步之後的 f 值' }, caption: { en: 'f after each step. The axis ends at twice the starting value.', zh: '每一步之後的 f，縱軸上限為起始值的兩倍。' } }
    ],
    points: [{ id: 's', panel: 'm', x: .1, y: .27, bounds: [.04, .04, .96, .96], step: .01, color: 'c2', label: { en: 'Starting point', zh: '起點' } }],
    controls: [
      { id: 'e', type: 'range', label: { en: 'Step size η', zh: '步長 η' }, min: .01, max: .6, step: .01, value: .1 },
      { id: 'c', type: 'range', label: { en: 'Curvature c in the y direction', zh: 'y 方向的曲率 c' }, min: 1, max: 10, step: 1, value: 5 },
      { id: 'n', type: 'range', label: { en: 'Number of steps', zh: '步數' }, min: 1, max: 40, step: 1, value: 20 }
    ],
    readouts: [{ id: 'f0', label: { en: 'f at the start', zh: '起點的 f' } }, { id: 'f1', label: { en: 'f after the last step', zh: '最後一步的 f' } }, { id: 'u', label: { en: 'x is multiplied by, per step', zh: '每一步 x 乘以' } }, { id: 'v', label: { en: 'y is multiplied by, per step', zh: '每一步 y 乘以' } }, { id: 'k', label: { en: 'Result', zh: '結果' } }],
    draw: function (d) {
      var c = d.v.c, eta = d.v.e, C = d.colors, x = (d.pts.s.x - .5) * 2 * Q, y = (.5 - d.pts.s.y) * 2 * Q, f = function (u, v) { return .5 * (u * u + c * v * v); };
      if (Math.abs(x) < 1e-9) x = 0; if (Math.abs(y) < 1e-9) y = 0;
      var P = [[x, y]], F = [f(x, y)], i; for (i = 0; i < d.v.n; i++) { x -= eta * x; y -= eta * c * y; P.push([x, y]); F.push(f(x, y)); }
      var p = d.panels.m, g = p.ctx, X = function (v) { return p.w * (.5 + v / (2 * Q)); }, Y = function (v) { return p.h * (.5 - v / (2 * Q)); };
      g.save(); g.beginPath(); g.rect(0, 0, p.w, p.h); g.clip();
      for (i = 1; i <= 9; i++) { var L = .5 * (1 + (c - 1) * .5) * i * i * .16; g.beginPath(); g.ellipse(X(0), Y(0), Math.sqrt(2 * L) * p.w / (2 * Q), Math.sqrt(2 * L / c) * p.h / (2 * Q), 0, 0, 7); g.strokeStyle = C.ruleStrong; g.lineWidth = 1; g.stroke(); }
      D.line(g, X(0) - 6, Y(0), X(0) + 6, Y(0), C.ink, 2); D.line(g, X(0), Y(0) - 6, X(0), Y(0) + 6, C.ink, 2);
      var cl = function (v) { return CV.clamp(v, -1e3, 1e3); };
      for (i = 1; i < P.length; i++) D.line(g, X(cl(P[i - 1][0])), Y(cl(P[i - 1][1])), X(cl(P[i][0])), Y(cl(P[i][1])), C.c1, 2);
      for (i = 1; i < P.length; i++) if (Math.abs(P[i][0]) < Q && Math.abs(P[i][1]) < Q) D.dot(g, X(P[i][0]), Y(P[i][1]), 3.5, C.c1, C.paper);
      g.restore(); g.strokeStyle = C.rule; g.lineWidth = 1; g.strokeRect(.5, .5, p.w - 1, p.h - 1);
      p = d.panels.l; var top = Math.max(2 * F[0], .1), ix = F.map(function (_, k) { return k; });
      var over = F.map(function (v) { return Math.min(v, 3 * top); });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, Math.max(2, d.v.n)], ylim: [0, top], xlabel: { en: 'step', zh: '步數' }, ylabel: 'f', series: [{ type: 'line', x: ix, y: over, color: C.c1 }, { type: 'scatter', x: ix, y: over, r: 3.5, color: C.c1 }] });
      var a = P[0][0] ? Math.abs(1 - eta) : 0, b = P[0][1] ? Math.abs(1 - eta * c) : 0, r = Math.max(a, b), n = function (v) { return v >= 1e5 ? v.toExponential(1).replace('e+', ' × 10^') : v < 5e-4 ? (v ? '< 0.001' : '0') : CV.fmt(v, 3); };
      d.out('f0', n(F[0])); d.out('f1', n(F[F.length - 1])); d.out('u', CV.fix(1 - eta, 2)); d.out('v', CV.fix(1 - eta * c, 2));
      d.out('k', r > 1 + 1e-9 ? { en: 'diverges', zh: '發散' } : r > 1 - 1e-9 ? { en: 'never settles', zh: '永遠無法收斂' } : b && 1 - eta * c < -1e-9 ? { en: 'converges, zigzag', zh: '來回跳動後收斂' } : { en: 'converges', zh: '收斂' });
    }
  });

  /* ───────────────────────────── 4. Gaussian: μ, σ and samples ───────────────────────────── */
  var SHARE = { 1: .6827, 1.5: .8664, 2: .9545, 2.5: .9876, 3: .9973 }, COUNT = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
  reg('intro0-gaussian', {
    title: { en: 'What do μ and σ say about measured values?', zh: 'μ 與 σ 能告訴我們什麼？' },
    try: { en: 'Set the number of samples to 10 and press “New sample” several times. Then do the same with 5000.', zh: '把樣本數設為 10，連續按幾次「重新抽樣」，再把樣本數改為 5000 重做一次。' },
    observe: { en: 'With 10 samples the histogram, the mean and the share inside the band change a lot from one draw to the next. With 5000 they hardly move and stay close to the theory. The running mean settles as roughly $\\sigma/\\sqrt n$, so four times as many samples halve its typical error.', zh: '只有 10 個樣本時，直方圖、平均值與落在範圍內的比例，每次抽樣都差很多；有 5000 個樣本時則幾乎不變，而且接近理論值。累計平均的典型誤差約為 $\\sigma/\\sqrt n$，因此樣本數變成四倍，典型誤差就減半。' },
    panels: [
      { id: 'h', span: 7, ratio: .72, label: { en: 'Histogram of the samples with the Gaussian curve', zh: '樣本直方圖與高斯曲線' }, caption: { en: 'Bars: samples. Curve: the Gaussian they are drawn from. Shaded: μ ± kσ.', zh: '長條：樣本。曲線：樣本所來自的高斯分布。塗色：μ ± kσ。' } },
      { id: 'r', span: 5, ratio: 1.008, label: { en: 'Mean of the first n samples', zh: '前 n 個樣本的平均值' }, caption: { en: 'Mean of the first n samples. Dashed: μ ± σ/√n.', zh: '前 n 個樣本的平均值。虛線：μ ± σ/√n。' } }
    ],
    controls: [
      { id: 'm', type: 'range', label: { en: 'Mean μ', zh: '平均值 μ' }, min: 80, max: 170, step: 5, value: 125 },
      { id: 's', type: 'range', label: { en: 'Standard deviation σ', zh: '標準差 σ' }, min: 5, max: 25, step: 1, value: 15 },
      { id: 'n', type: 'range', label: { en: 'Number of samples', zh: '樣本數' }, min: 0, max: 9, step: 1, value: 5, format: function (i) { return String(COUNT[i]); } },
      { id: 'k', type: 'range', label: { en: 'Band half-width k', zh: '範圍半寬 k' }, min: 1, max: 3, step: .5, value: 1, unit: ' σ' },
      { id: 'go', type: 'button', primary: true, label: { en: 'New sample', zh: '重新抽樣' }, onClick: function (d) { d.state.seed = (d.state.seed || 1) + 1; } }
    ],
    readouts: [{ id: 'a', label: { en: 'Sample mean', zh: '樣本平均值' } }, { id: 'b', label: { en: 'Sample standard deviation', zh: '樣本標準差' } }, { id: 'c', label: { en: 'Share inside the band', zh: '落在範圍內的比例' } }, { id: 't', label: { en: 'Share in theory', zh: '理論比例' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, n = COUNT[v.n], seed = d.state.seed || 1, k = v.k;
      var Z = d.memo('z', [seed], function () { var r = CV.rng(seed * 7919), o = []; for (var i = 0; i < 5000; i++) o.push(r.normal(0, 1)); return o; });
      var S = Z.slice(0, n).map(function (z) { return v.m + v.s * z; }), sum = 0, xs = [], run = [], i, inside = 0, sq = 0;
      S.forEach(function (q, j) { sum += q; if (j < 40 || (j + 1) % Math.ceil(n / 250) === 0 || j === n - 1) { xs.push(Math.log10(j + 1)); run.push(sum / (j + 1)); } if (Math.abs(q - v.m) <= k * v.s) inside++; });
      var mean = sum / n; S.forEach(function (q) { sq += (q - mean) * (q - mean); });
      var lo = v.m - 4 * v.s, bins = 24, bw = 8 * v.s / bins, H = new Array(bins).fill(0), cx = []; S.forEach(function (q) { var b = Math.floor((q - lo) / bw); if (b >= 0 && b < bins) H[b] += 1 / (n * bw); }); for (i = 0; i < bins; i++) cx.push(lo + (i + .5) * bw);
      var pdf = function (x) { return Math.exp(-(x - v.m) * (x - v.m) / (2 * v.s * v.s)) / (v.s * Math.sqrt(2 * Math.PI)); }, top = Math.max(1.25 * pdf(v.m), 1.05 * Math.max.apply(null, H));
      var bx = [], by = []; for (i = 0; i <= 80; i++) { bx.push(v.m + k * v.s * (i / 40 - 1)); by.push(top); }
      var p = d.panels.h; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 255], ylim: [0, top], xticks: [0, 50, 100, 150, 200, 250], yticks: [], legend: false, xlabel: { en: 'measured grey level', zh: '量測到的灰階值' }, series: [{ type: 'area', x: bx, y: by, color: C.c5 }, { type: 'bar', x: cx, y: H, color: C.c1, width: .9 }, { type: 'fn', f: pdf, color: C.c2, width: 2.6 }, { type: 'vline', x: v.m, color: C.ink2, dash: true, label: 'μ' }] });
      p = d.panels.r; var X = [], U = [], W = []; for (i = 0; i <= 60; i++) { var e = Math.log10(n) * i / 60; X.push(e); U.push(v.m + v.s / Math.pow(10, e / 2)); W.push(v.m - v.s / Math.pow(10, e / 2)); }
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, Math.log10(n)], ylim: [v.m - 2 * v.s, v.m + 2 * v.s], xticks: [0, 1, 2, 3].filter(function (q) { return q <= Math.log10(n) + 1e-9; }), xfmt: function (q) { return String(Math.round(Math.pow(10, q))); }, xlabel: { en: 'n (logarithmic)', zh: 'n（對數刻度）' }, ylabel: { en: 'running mean', zh: '累計平均' }, series: [{ type: 'line', x: X, y: U, color: C.c5, dash: true }, { type: 'line', x: X, y: W, color: C.c5, dash: true }, { type: 'hline', y: v.m, color: C.ink3, width: 1 }, { type: 'line', x: xs, y: run, color: C.c1, width: 2.4 }] });
      d.out('a', CV.fix(mean, 1)); d.out('b', CV.fix(Math.sqrt(sq / (n - 1)), 1)); d.out('c', CV.fix(100 * inside / n, 1) + '%'); d.out('t', CV.fix(100 * SHARE[k], 1) + '%');
    }
  });

  /* ───────────────────────────── 5. the grade ───────────────────────────── */
  reg('intro0-grade', {
    title: { en: 'How do the parts add up?', zh: '各項成績如何加總？' },
    try: { en: 'Raise the midterm mark by 10 points and read the change in the result. Put it back and raise the final project by 10. Then add an absence.', zh: '把期中報告提高 10 分，觀察結果的變化；調回原值後，改把期末專題提高 10 分。最後增加一次缺席。' },
    observe: { en: 'Ten points on the midterm report move the result by 2, ten points on the assignments or on the final project move it by 4. One absence costs as much as 5 points on the midterm report.', zh: '期中報告差 10 分，結果差 2 分；作業或期末專題差 10 分，結果差 4 分。缺席一次的影響相當於期中報告的 5 分。' },
    panels: [{ id: 'b', span: 12, height: function () { return 170; }, label: { en: 'Contribution of each part to the final grade', zh: '各部分對學期成績的貢獻' }, caption: { en: 'Full width: the most each part can give. Vivid part: what these marks give.', zh: '全寬：該項最多可得的分數。鮮明的部分：目前分數所得。' } }],
    controls: [
      { id: 'a', type: 'range', label: { en: 'Assignments', zh: '作業' }, min: 0, max: 100, step: 1, value: 85 },
      { id: 'm', type: 'range', label: { en: 'Midterm report', zh: '期中報告' }, min: 0, max: 100, step: 1, value: 80 },
      { id: 'f', type: 'range', label: { en: 'Final project', zh: '期末專題' }, min: 0, max: 100, step: 1, value: 80 },
      { id: 'n', type: 'range', label: { en: 'Absences', zh: '缺席次數' }, min: 0, max: 10, step: 1, value: 0 }
    ],
    readouts: [{ id: 's', label: { en: 'Weighted sum', zh: '加權總和' } }, { id: 'd', label: { en: 'Absences', zh: '缺席扣分' } }, { id: 'r', label: { en: 'Result in this model', zh: '此模型的結果' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, p = d.panels.b, g = p.ctx, narrow = p.w < 480, L = 2, W = p.w - 4, y = 48, h = 44, x = L;
      var parts = [[.4, v.a, 'c1', { en: 'Assignments', zh: '作業' }], [.2, v.m, 'c2', { en: narrow ? 'Midterm' : 'Midterm report', zh: '期中報告' }], [.4, v.f, 'c3', { en: 'Final project', zh: '期末專題' }]], sum = 0;
      parts.forEach(function (q) {
        var w = q[0] * W, s = q[0] * q[1]; sum += s;
        D.text(g, q[3], x + 2, 18, { size: 13, bold: true, color: C[q[2]] }); D.text(g, CV.fix(s, 1) + ' / ' + CV.fix(100 * q[0], 0), x + 2, 38, { size: 13, color: C.ink2 });
        g.fillStyle = C[q[2] + 'Soft']; g.fillRect(x + 1, y, w - 2, h); g.fillStyle = C[q[2]]; g.fillRect(x + 1, y, (w - 2) * q[1] / 100, h); x += w;
      });
      var res = Math.max(0, sum - v.n), Y = y + h + 34, X = function (s) { return L + W * s / 100; };
      g.fillStyle = C.panel; g.fillRect(L, Y, W, 20); g.fillStyle = C.ink2; g.fillRect(L, Y, X(res) - L, 20);
      if (sum > res) { g.strokeStyle = C.bad; g.lineWidth = 2; g.strokeRect(X(res) + 1, Y + 1, Math.max(1, X(sum) - X(res) - 2), 18); }
      D.text(g, { en: 'Total', zh: '總分' }, L + 2, Y - 7, { size: 13, bold: true });
      [0, 20, 40, 60, 80, 100].forEach(function (t) { D.text(g, String(t), X(t), Y + 36, { size: 12, align: t === 0 ? 'left' : t === 100 ? 'right' : 'center', color: C.ink3 }); });
      d.out('s', CV.fix(sum, 1)); d.out('d', v.n ? '−' + v.n : '0'); d.out('r', CV.fix(res, 1));
    }
  });
})();
