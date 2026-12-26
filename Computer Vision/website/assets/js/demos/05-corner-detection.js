/* Chapter 5, Corner Detection: interactive figures.
   All results are computed here from procedural images; nothing is precomputed. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', MARK2 = '#5fd0ff';           // marks drawn over pictures, legible on any grey

  /* What a pair of eigenvalues means. The limits are for grey levels per pixel, squared. */
  function verdict(l1, l2) {
    if (l1 < 4) return { en: 'flat', zh: '平坦' };
    if (l2 < .12 * l1) return { en: 'edge', zh: '邊緣' };
    return { en: 'corner', zh: '角點' };
  }

  /* ───────────────────────────── 1. window shift and E(u, v) ───────────────────────────── */
  var N = 64;
  function patch(kind) {
    var f = {
      corner: function (x, y) { return x > 31.5 && y > 31.5 ? 35 : 220; },
      edge: function (x, y) { return x * .94 + y * .34 > 41 ? 35 : 220; },
      stripes: function (x, y) { return 128 + 90 * Math.sin((x * .8 + y * .6) * .8); },
      blob: function (x, y) { return Math.hypot(x - 32, y - 32) < 5 ? 35 : 220; },
      texture: function (x, y) { return 255 * CV.clamp(1.7 * (CV.fbm(x / 6, y / 6, 4, 3) - .5) + .5, 0, 1); }
    }[kind];
    return CV.blur(CV.img(N, N, f), 1);
  }
  var S = 6;
  reg('corner-window-shift', {
    title: { en: 'Shift a window and measure the change', zh: '移動視窗並量測變化' },
    try: { en: 'Drag the round handle to place the window on the corner, then on an edge, then on a flat area. Watch how many directions of the surface rise.', zh: '拖曳圓形控制點，把視窗依序放在角點、邊緣和平坦區域，觀察曲面往哪些方向升高。' },
    observe: { en: 'A flat area gives a flat sheet, an edge gives a valley that runs along the edge, and a corner gives a bowl that rises in every direction. The quadratic surface matches the exact one near the centre and drifts away from it for larger shifts.', zh: '平坦區域得到平面，邊緣得到沿邊緣方向延伸的山谷，角點則得到往各方向都升高的碗形。二次曲面在中心附近與精確曲面吻合，位移變大後就逐漸偏離。' },
    panels: [
      { id: 'im', span: 4, ratio: 1, label: { en: 'Image with the window and its shifted copy', zh: '影像、視窗與位移後的視窗' }, caption: { en: 'Solid: window W. Dashed: W shifted by (u, v).', zh: '實線：視窗 W。虛線：位移 (u, v) 後的視窗。' } },
      { id: 'surf', span: 5, ratio: .8, orbit: { yaw: 35, pitch: 32, limits: [5, 85] }, label: { en: 'Surface of E over all shifts', zh: '所有位移所對應的 E 曲面' }, caption: { en: 'E(u, v) for shifts of up to 6 px. Drag to turn.', zh: '位移 6 像素以內的 E(u, v)。拖曳可旋轉。' } },
      { id: 'diff', span: 3, ratio: 1, label: { en: 'Difference between shifted and original window', zh: '位移後與原視窗的差異' }, caption: { en: 'Shifted minus original, pixel by pixel.', zh: '位移後減去原視窗的逐像素差。' } }
    ],
    points: [{ id: 'c', panel: 'im', x: .5, y: .5, bounds: [.23, .23, .77, .77], step: 1 / N, color: 'c2', label: { en: 'Window centre', zh: '視窗中心' } }],
    controls: [
      { id: 'kind', type: 'select', label: { en: 'Patch', zh: '影像區塊' }, value: 'corner', options: [{ value: 'corner', label: { en: 'Corner', zh: '角點' } }, { value: 'edge', label: { en: 'Edge', zh: '邊緣' } }, { value: 'stripes', label: { en: 'Parallel stripes', zh: '平行條紋' } }, { value: 'blob', label: { en: 'Isolated spot', zh: '孤立斑點' } }, { value: 'texture', label: { en: 'Texture', zh: '紋理' } }] },
      { id: 'u', type: 'range', label: { en: 'Shift u (right)', zh: '位移 u（向右）' }, min: -S, max: S, step: 1, value: 3, unit: ' px' },
      { id: 'v', type: 'range', label: { en: 'Shift v (down)', zh: '位移 v（向下）' }, min: -S, max: S, step: 1, value: 2, unit: ' px' },
      { id: 'r', type: 'range', label: { en: 'Window size', zh: '視窗大小' }, min: 1, max: 7, step: 1, value: 4, format: function (r) { return (2 * r + 1) + ' × ' + (2 * r + 1); } },
      { id: 'q', type: 'checkbox', label: { en: 'Show the quadratic approximation', zh: '改為顯示二次近似曲面' }, value: false }
    ],
    readouts: [{ id: 'e', label: { en: 'E(u, v), exact', zh: 'E(u, v) 精確值' } }, { id: 'a', label: { en: 'E(u, v), quadratic', zh: 'E(u, v) 二次近似' } }, { id: 'm', label: { en: 'Smallest E over 8 one-pixel shifts', zh: '8 個單像素位移中最小的 E' } }, { id: 'k', label: { en: 'Window looks like', zh: '視窗內容判斷' } }],
    draw: function (d) {
      var v = d.v, im = d.memo('im', [v.kind], function () { return patch(v.kind); }), g = d.memo('g', [im], function () { return CV.central(im); });
      var cx = Math.round(d.pts.c.x * N - .5), cy = Math.round(d.pts.c.y * N - .5), r = v.r, n = (2 * r + 1) * (2 * r + 1), a = 0, b = 0, c = 0, i, j;
      for (j = -r; j <= r; j++) for (i = -r; i <= r; i++) { var gx = CV.at(g.gx, cx + i, cy + j), gy = CV.at(g.gy, cx + i, cy + j); a += gx * gx / n; b += gx * gy / n; c += gy * gy / n; }
      var E = function (u, w) { var s = 0; for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) { var q = CV.at(im, cx + i + u, cy + j + w) - CV.at(im, cx + i, cy + j); s += q * q; } return s / n; };
      var Q = function (u, w) { return a * u * u + 2 * b * u * w + c * w * w; };
      var ax = [], Z = []; for (i = -S; i <= S; i++) ax.push(i);
      ax.forEach(function (w) { Z.push(ax.map(function (u) { return v.q ? Q(u, w) : E(u, w); })); });
      var top = 1; ax.forEach(function (w) { ax.forEach(function (u) { top = Math.max(top, E(u, w)); }); }); top = Math.max(top, 400);

      var p = d.panels.im, k = p.w / N, x0 = (cx - r) * k, y0 = (cy - r) * k, sz = (2 * r + 1) * k; D.image(p.ctx, im, 0, 0, p.w, p.h);
      D.rect(p.ctx, x0, y0, sz, sz, MARK, 2.5); D.rect(p.ctx, x0 + v.u * k, y0 + v.v * k, sz, sz, MARK2, 2, true);

      p = d.panels.surf; var view = CV.view3d({ yaw: d.view.surf.yaw, pitch: d.view.surf.pitch, scale: p.w / 21, cx: p.w / 2, cy: p.h * .74 }), H = 9, map = CV.cmap('heat');
      var hgt = Z.map(function (R) { return R.map(function (z) { return H * Math.min(1.15, z / top); }); }), yb = ax.map(function (w) { return -w; });
      var floor = [[-S, -S], [S, -S], [S, S], [-S, S]].map(function (e) { return view([e[0], e[1], 0]); }); p.ctx.beginPath(); floor.forEach(function (e, i) { i ? p.ctx.lineTo(e[0], e[1]) : p.ctx.moveTo(e[0], e[1]); }); p.ctx.closePath(); p.ctx.strokeStyle = d.colors.ink3; p.ctx.stroke();
      D.surface(p.ctx, view, ax, yb, hgt, function (z) { return CV.css(map(.1 + .85 * Math.min(1, z / H))); });
      var ez = H * Math.min(1.15, Z[v.v + S][v.u + S] / top), P1 = view([v.u, -v.v, ez]), P0 = view([0, 0, 0]); D.dot(p.ctx, P1[0], P1[1], 5.5, MARK2);
      var U = view([S + 1.6, 0, 0]), V = view([0, -S - 1.6, 0]); D.arrow(p.ctx, P0[0], P0[1], U[0], U[1], d.colors.ink2, 1.2); D.arrow(p.ctx, P0[0], P0[1], V[0], V[1], d.colors.ink2, 1.2);
      D.text(p.ctx, 'u', CV.clamp(U[0] + 4, 2, p.w - 14), CV.clamp(U[1] + 4, 12, p.h - 4), { italic: true, size: 17, halo: true }); D.text(p.ctx, 'v', CV.clamp(V[0] + 4, 2, p.w - 14), CV.clamp(V[1] + 4, 12, p.h - 4), { italic: true, size: 17, halo: true });

      p = d.panels.diff; var df = CV.img(2 * r + 1, 2 * r + 1, function (x, y) { return CV.at(im, cx + x - r + v.u, cy + y - r + v.v) - CV.at(im, cx + x - r, cy + y - r); });
      D.image(p.ctx, df, 0, 0, p.w, p.h, { min: -190, max: 190, cmap: 'div' }); p.ctx.strokeStyle = d.colors.ruleStrong; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1);

      var m = Infinity; for (j = -1; j < 2; j++) for (i = -1; i < 2; i++) if (i || j) m = Math.min(m, E(i, j));
      var e = CV.eig2(a, b, c); d.out('e', E(v.u, v.v)); d.out('a', Q(v.u, v.v)); d.out('m', m < .005 ? '0.00' : m); d.out('k', verdict(e.l1, e.l2));
    }
  });

  /* ───────────────────────────── 2. structure tensor as an ellipse ───────────────────────────── */
  var W2 = 120;
  reg('corner-tensor', {
    title: { en: 'The structure tensor of a window', zh: '視窗的結構張量' },
    try: { en: 'Drag the window over a corner, a straight side and the disc. Then enlarge the window until it covers two shapes at once.', zh: '把視窗拖到角點、直邊和圓盤上，再把視窗放大到同時涵蓋兩個圖形。' },
    observe: { en: 'On a straight side the gradients fall on one line through the origin, one eigenvalue is near zero, and the ellipse becomes long and thin along the edge. At a corner they spread in two directions, both eigenvalues are large, and the ellipse is small and round. A large window that catches two sides with different directions can also report a corner, although none is inside.', zh: '在直邊上，梯度落在通過原點的一條線上，其中一個特徵值接近零，橢圓沿著邊緣方向變得細長。在角點上，梯度往兩個方向散開，兩個特徵值都大，橢圓小而圓。視窗大到同時碰到兩條不同方向的邊時，即使裡面沒有角點，也可能被判為角點。' },
    panels: [
      { id: 'im', span: 4, ratio: 1, label: { en: 'Image, window and ellipse', zh: '影像、視窗與橢圓' }, caption: { en: 'Blue: all shifts (u, v) with E = 900, drawn 4× enlarged.', zh: '藍色：所有 E = 900 的位移 (u, v)，放大 4 倍繪製。' } },
      { id: 'sc', span: 4, ratio: 1, label: { en: 'Gradients of the window pixels', zh: '視窗內各像素的梯度' }, caption: { en: 'One dot per pixel: its gradient. Lines: eigenvectors, length √λ.', zh: '每個點是一個像素的梯度。線段為特徵向量，長度為 √λ。' } },
      { id: 'pl', span: 4, ratio: 1, label: { en: 'Position in the eigenvalue plane', zh: '在特徵值平面上的位置' }, caption: { en: 'Square-root axes. Dashed: R = 0 for k = 0.05.', zh: '座標軸取平方根。虛線：k = 0.05 時的 R = 0。' } }
    ],
    points: [{ id: 'c', panel: 'im', x: .408, y: .358, bounds: [.06, .06, .94, .94], step: 1 / W2, color: 'c2', label: { en: 'Window centre', zh: '視窗中心' } }],
    controls: [
      { id: 'r', type: 'range', label: { en: 'Window size', zh: '視窗大小' }, min: 1, max: 15, step: 1, value: 4, format: function (r) { return (2 * r + 1) + ' × ' + (2 * r + 1); } },
      { id: 's', type: 'range', label: { en: 'Smoothing σ before the gradient', zh: '計算梯度前的平滑 σ' }, min: 0, max: 3, step: .5, value: 1, unit: ' px' },
      { id: 'n', type: 'range', label: { en: 'Image noise', zh: '影像雜訊' }, min: 0, max: 30, step: 5, value: 0 }
    ],
    readouts: [{ id: 'M', label: { en: 'M (mean over the window)', zh: 'M（視窗內平均）' } }, { id: 'l1', label: 'λ₁' }, { id: 'l2', label: 'λ₂' }, { id: 'R', label: { en: 'R, k = 0.05', zh: 'R（k = 0.05）' } }, { id: 'k', label: { en: 'Window looks like', zh: '視窗內容判斷' } }],
    draw: function (d) {
      var v = d.v, im = d.memo('im', [v.n], function () { return CV.test.addNoise(CV.test.shapes(W2, W2), v.n, 3); }), g = d.memo('g', [im, v.s], function () { return CV.sobel(CV.blur(im, v.s), 1 / 8); });
      var cx = Math.round(d.pts.c.x * W2 - .5), cy = Math.round(d.pts.c.y * W2 - .5), r = v.r, X = [], Y = [], a = 0, b = 0, c = 0;
      for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) { var x = cx + i, y = cy + j; if (x < 0 || y < 0 || x >= W2 || y >= W2) continue; var gx = g.gx.d[y * W2 + x], gy = g.gy.d[y * W2 + x]; X.push(gx); Y.push(gy); a += gx * gx; b += gx * gy; c += gy * gy; }
      a /= X.length; b /= X.length; c /= X.length; var e = CV.eig2(a, b, c), l2 = Math.max(0, e.l2);

      var p = d.panels.im, k = p.w / W2; D.image(p.ctx, im, 0, 0, p.w, p.h); D.rect(p.ctx, (cx - r) * k, (cy - r) * k, (2 * r + 1) * k, (2 * r + 1) * k, MARK, 2.5);
      var ax = function (l) { return Math.min(3 * W2, 4 * 30 / Math.sqrt(Math.max(l, 1e-6))) * k; }; D.ellipse(p.ctx, (cx + .5) * k, (cy + .5) * k, ax(e.l1), ax(l2), e.angle, 'rgb(10 16 20 / .7)', null, 4.5); D.ellipse(p.ctx, (cx + .5) * k, (cy + .5) * k, ax(e.l1), ax(l2), e.angle, MARK2, null, 2.5);

      p = d.panels.sc; var L = 45, pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-L, L], ylim: [-L, L], equal: true, xticks: [-40, 0, 40], yticks: [-40, 0, 40], xlabel: 'Iₓ', ylabel: { en: 'I_y (up = brighter downwards)', zh: 'I_y（向上表示往下變亮）' }, series: [{ type: 'hline', y: 0, color: d.colors.rule }, { type: 'vline', x: 0, color: d.colors.rule }, { type: 'scatter', x: X, y: Y, r: 2.6, color: d.colors.c1 }] });
      [[e.l1, 0, 'c2'], [l2, Math.PI / 2, 'c3']].forEach(function (q) { var m = Math.sqrt(q[0]), t = e.angle + q[1]; D.line(p.ctx, pl.X(-m * Math.cos(t)), pl.Y(-m * Math.sin(t)), pl.X(m * Math.cos(t)), pl.Y(m * Math.sin(t)), d.colors[q[2]], 3); });

      p = d.panels.pl; var T = [0, 100, 400, 900], q = 17.944, f = Math.sqrt(q);     // R = 0 where λ₂/λ₁ = 17.944 or its inverse
      pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 32], ylim: [0, 32], equal: true, xticks: [0, 10, 20, 30], yticks: [0, 10, 20, 30], xfmt: function (z) { return String(z * z); }, yfmt: function (z) { return String(z * z); }, xlabel: 'λ₁', ylabel: 'λ₂', series: [{ type: 'line', x: [0, 32], y: [0, 32 * f], color: d.colors.ink2, dash: true, width: 1.3 }, { type: 'line', x: [0, 32], y: [0, 32 / f], color: d.colors.ink2, dash: true, width: 1.3 }] });
      D.text(p.ctx, { en: 'corner', zh: '角點' }, pl.X(21), pl.Y(21), { align: 'center', color: d.colors.ink3 }); D.text(p.ctx, { en: 'edge', zh: '邊緣' }, pl.X(26), pl.Y(1.6), { align: 'center', color: d.colors.ink3 }); D.text(p.ctx, { en: 'edge', zh: '邊緣' }, pl.X(.8), pl.Y(27), { color: d.colors.ink3 }); D.text(p.ctx, { en: 'flat', zh: '平坦' }, pl.X(1), pl.Y(1), { color: d.colors.ink3, halo: true });
      D.dot(p.ctx, pl.X(Math.min(32, Math.sqrt(e.l1))), pl.Y(Math.min(32, Math.sqrt(l2))), 6, d.colors.c2, d.colors.paper);
      var n = function (z) { return CV.fix(z, Math.abs(z) < 100 ? 1 : 0); };
      d.out('M', '[' + n(a) + '  ' + n(b) + ' ; ' + n(b) + '  ' + n(c) + ']'); d.out('l1', n(e.l1)); d.out('l2', n(l2)); d.out('R', a * c - b * b - .05 * (a + c) * (a + c)); d.out('k', verdict(e.l1, l2));
    }
  });

  /* ───────────────────────────── 3. response functions over the eigenvalue plane ───────────────────────────── */
  var RESP = {
    harris: function (a, b, k) { return a * b - k * (a + b) * (a + b); },
    noble: function (a, b) { return a + b ? a * b / (a + b) : 0; },
    shi: function (a, b) { return Math.min(a, b); }
  };
  reg('corner-response-plane', {
    title: { en: 'Three ways to score two eigenvalues', zh: '用兩個特徵值評分的三種方法' },
    try: { en: 'Move k from 0.04 towards 0.25 and watch the region with a positive Harris score close. Then switch to the other two measures.', zh: '把 k 從 0.04 往 0.25 移動，觀察 Harris 分數為正的區域如何縮小。接著切換到另外兩種量測。' },
    observe: { en: 'Only the Harris score goes negative on edges. A larger k demands more equal eigenvalues, and at k = 0.25 no point scores above zero. The other two measures have no k; they approach zero on edges instead.', zh: '只有 Harris 分數會在邊緣上變成負值。k 越大，兩個特徵值就必須越接近；到了 k = 0.25，沒有任何點的分數大於零。另外兩種量測沒有參數 k，在邊緣上則是趨近於零。' },
    panels: [
      { id: 'pl', span: 6, ratio: .92, label: { en: 'Score over the eigenvalue plane', zh: '特徵值平面上的分數' }, caption: { en: 'Orange: positive. Blue: negative. Thick line: score = 0. Thin lines: equal score.', zh: '橘色為正，藍色為負。粗線：分數為 0。細線：等分數線。' } },
      { id: 'cut', span: 6, ratio: .92, label: { en: 'Score along a line of constant sum', zh: '沿著總和固定的線之分數' }, caption: { en: 'Same total λ₁ + λ₂ as the marked point, shared differently.', zh: '總和 λ₁ + λ₂ 與標記點相同，只改變分配比例。' } }
    ],
    points: [],
    controls: [
      { id: 'f', type: 'select', label: { en: 'Measure', zh: '量測方式' }, value: 'harris', options: [{ value: 'harris', label: { en: 'Harris: det − k·trace²', zh: 'Harris：det − k·trace²' } }, { value: 'noble', label: { en: 'Noble: det / trace', zh: 'Noble：det / trace' } }, { value: 'shi', label: { en: 'Shi–Tomasi: smaller eigenvalue', zh: 'Shi–Tomasi：較小的特徵值' } }] },
      { id: 'k', type: 'range', label: 'k', min: .01, max: .25, step: .01, value: .05 },
      { id: 'a', type: 'range', label: 'λ₁', min: 0, max: 5, step: .1, value: 4 },
      { id: 'b', type: 'range', label: 'λ₂', min: 0, max: 5, step: .1, value: 1 }
    ],
    readouts: [{ id: 's', label: { en: 'Score at the marked point', zh: '標記點的分數' } }, { id: 'q', label: { en: 'Ratio λmax / λmin', zh: '比值 λmax / λmin' } }, { id: 'z', label: { en: 'Harris score is zero at ratio', zh: 'Harris 分數為零的比值' } }],
    draw: function (d) {
      var v = d.v, F = RESP[v.f], f = function (a, b) { return F(a, b, v.k); }, n = 90, im = CV.img(n, n, function (x, y) { return f((x + .5) / n * 5, 5 - (y + .5) / n * 5); });
      var p = d.panels.pl, pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 5], ylim: [0, 5], equal: true, grid: false, xlabel: 'λ₁', ylabel: 'λ₂', series: [] }), B = pl.box, lim = v.f === 'harris' ? 12 : v.f === 'noble' ? 2.5 : 5;
      D.image(p.ctx, im, B.x, B.y, B.w, B.h, { min: -lim, max: lim, cmap: 'div', smooth: true });
      var levels = v.f === 'harris' ? [-4, -2, -1, 1, 2, 4, 8, 12] : v.f === 'noble' ? [.25, .5, 1, 1.5, 2] : [.5, 1, 2, 3, 4];
      levels.concat(0).forEach(function (L) { p.ctx.save(); p.ctx.strokeStyle = d.colors.ink; p.ctx.globalAlpha = L ? .45 : 1; p.ctx.lineWidth = L ? 1 : 2.6; contour(p.ctx, f, L, pl, 60); p.ctx.restore(); });
      D.dot(p.ctx, pl.X(v.a), pl.Y(v.b), 6, d.colors.c2, d.colors.paper);
      var T = Math.max(.1, v.a + v.b), xs = [], ys = [], i; for (i = 0; i <= 100; i++) { xs.push(i / 100); ys.push(f(T * (1 - i / 100), T * i / 100)); }
      p = d.panels.cut; var s = f(v.a, v.b), lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), pad = .12 * (hi - lo) + .02;
      var pc = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1], ylim: [Math.min(lo, 0) - pad, Math.max(hi, 0) + pad], xlabel: 'λ₂ / (λ₁ + λ₂)', ylabel: { en: 'score', zh: '分數' }, series: [{ type: 'hline', y: 0, color: d.colors.ink3, width: 1.2 }, { type: 'line', x: xs, y: ys, color: d.colors.c1 }] });
      D.dot(p.ctx, pc.X(v.a + v.b ? v.b / T : .5), pc.Y(s), 6, d.colors.c2, d.colors.paper);
      var mn = Math.min(v.a, v.b), mx = Math.max(v.a, v.b); d.out('s', s); d.out('q', mn > 0 ? CV.fmt(mx / mn) : { en: 'infinite', zh: '無限大' });
      d.out('z', v.k >= .25 ? '1.00' : (1 - 2 * v.k + Math.sqrt(1 - 4 * v.k)) / (2 * v.k));
    }
  });
  /* marching squares, enough for smooth functions */
  function contour(ctx, f, L, pl, n) {
    var h = 5 / n; ctx.beginPath();
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(function (q) { return [q[0] * h, q[1] * h, f(q[0] * h, q[1] * h) - L]; }), c = [];
      for (var e = 0; e < 4; e++) { var a = P[e], b = P[(e + 1) % 4]; if ((a[2] > 0) !== (b[2] > 0)) { var t = a[2] / (a[2] - b[2]); c.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } }
      if (c.length === 2) { ctx.moveTo(pl.X(c[0][0]), pl.Y(c[0][1])); ctx.lineTo(pl.X(c[1][0]), pl.Y(c[1][1])); }
    }
    ctx.stroke();
  }

  /* ───────────────────────────── 4. the whole Harris detector ───────────────────────────── */
  var H = 150;
  function response(im, v) { return CV.harris(CV.tensor(CV.sobel(CV.blur(im, v.s), 1 / 8), { box: 2 * v.w + 1 }), v.k); }
  reg('corner-harris', {
    title: { en: 'The Harris detector, step by step', zh: 'Harris 偵測器逐步執行' },
    try: { en: 'First set the suppression radius to 0 and back to 4. Then rotate the image, shrink it, and finally halve the contrast with a fixed threshold.', zh: '先把抑制半徑設為 0，再調回 4。接著旋轉影像、縮小影像，最後在固定閾值下把對比度減半。' },
    observe: { en: 'Without suppression each corner is a cluster of pixels. Repeatability stays high under rotation and drops clearly once the shapes are shrunk to half size or less. Halving the contrast divides R by 16, so a fixed threshold loses most corners, while a threshold relative to the maximum keeps them. Watch the count there: the rate compares only the corners that are left.', zh: '不做抑制時，每個角點都是一團像素。旋轉後重複率仍然很高；幾何圖形縮小到一半以下時，重複率明顯下降。對比度減半會使 R 變成 1/16，因此固定閾值會漏掉大部分角點，相對於最大值的閾值則能保留。此時請看角點數，因為重複率只比較剩下的角點。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Corner response R', zh: '角點響應 R' }, caption: { en: '1. Response R. Orange positive, blue negative (signed square root).', zh: '1. 響應 R。橘色為正、藍色為負（取帶號平方根）。' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'Pixels above the threshold', zh: '超過閾值的像素' }, caption: { en: '2. Pixels with R above the threshold.', zh: '2. R 大於閾值的像素。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'Detected corners on the image', zh: '影像上偵測到的角點' }, caption: { en: '3. Local maxima. Yellow: also found in the original. Blue: not.', zh: '3. 局部極大值。黃色：原影像中也有找到；藍色：沒有。' } }
    ],
    controls: [
      { id: 'img', type: 'image', max: H, label: { en: 'Image', zh: '影像' }, value: 'shapes', options: [
        { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(H, H); } },
        { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.scene(200, H); } },
        { value: 'checker', label: { en: 'Checkerboard', zh: '棋盤格' }, make: function () { return CV.blur(CV.test.checker(H, H, 25), .5); } },
        { value: 'text', label: { en: 'Letters', zh: '文字' }, make: function () { return CV.test.text('VISION', 4, 35, 225, 3); } }] },
      { id: 's', type: 'range', label: { en: 'Smoothing σ', zh: '平滑 σ' }, min: 0, max: 4, step: .5, value: 1, unit: ' px' },
      { id: 'w', type: 'range', label: { en: 'Tensor window', zh: '張量視窗' }, min: 1, max: 10, step: 1, value: 2, format: function (r) { return (2 * r + 1) + ' × ' + (2 * r + 1); } },
      { id: 'k', type: 'range', label: 'k', min: .02, max: .24, step: .01, value: .05 },
      { id: 't', type: 'range', label: { en: 'Threshold, share of the maximum', zh: '閾值（占最大值的比例）' }, min: .005, max: .5, step: .005, value: .05 },
      { id: 'mode', type: 'select', label: { en: 'Threshold is', zh: '閾值方式' }, value: 'rel', options: [{ value: 'rel', label: { en: 'relative to this image', zh: '相對於目前影像' } }, { value: 'abs', label: { en: 'fixed from the original', zh: '固定為原影像的值' } }] },
      { id: 'n', type: 'range', label: { en: 'Suppression radius', zh: '抑制半徑' }, min: 0, max: 15, step: 1, value: 4, unit: ' px' },
      { id: 'rot', type: 'range', label: { en: 'Rotate image', zh: '旋轉影像' }, min: 0, max: 180, step: 5, value: 0, unit: '°' },
      { id: 'sc', type: 'range', label: { en: 'Scale image', zh: '縮放影像' }, min: .3, max: 1.5, step: .05, value: 1, unit: '×' },
      { id: 'g', type: 'range', label: { en: 'Contrast gain a', zh: '對比度增益 a' }, min: .2, max: 1, step: .05, value: 1 },
      { id: 'o', type: 'range', label: { en: 'Brightness offset b', zh: '亮度偏移 b' }, min: 0, max: 60, step: 5, value: 0 }
    ],
    readouts: [{ id: 'n0', label: { en: 'Corners in the original', zh: '原影像的角點數' } }, { id: 'n1', label: { en: 'Corners in this image', zh: '目前影像的角點數' } }, { id: 'rep', label: { en: 'Repeatability', zh: '重複率' } }, { id: 'mx', label: { en: 'Largest R / original', zh: '最大 R ÷ 原值' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), key = [src, v.s, v.w, v.k], m = 6;
      var R0 = d.memo('R0', key, function () { return response(src, v); }), max0 = Math.max(1e-9, CV.stats(R0).max);
      var W = Math.max(24, Math.round(src.w * v.sc)), Hh = Math.max(24, Math.round(src.h * v.sc)), a = v.rot * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), ux = src.w / W, uy = src.h / Hh;
      var inv = function (x, y) { var X = x - (W - 1) / 2, Y = y - (Hh - 1) / 2; return [(src.w - 1) / 2 + (co * X + si * Y) * ux, (src.h - 1) / 2 + (co * Y - si * X) * uy]; };
      var im = d.memo('im', [src, v.rot, v.sc, v.g, v.o], function () { var q = v.sc < 1 ? CV.blur(src, .5 * Math.sqrt(1 / v.sc / v.sc - 1)) : src; return CV.map(v.rot || v.sc !== 1 ? CV.warp(q, inv, W, Hh, 128) : q, function (z) { return v.g * z + v.o; }); });
      var R = d.memo('R', [im, v.s, v.w, v.k], function () { return response(im, v); }), max1 = Math.max(1e-9, CV.stats(R).max), thr = v.t * (v.mode === 'rel' ? max1 : max0);
      var inside = function (q, w, h) { return q[0] >= m && q[1] >= m && q[0] <= w - 1 - m && q[1] <= h - 1 - m; };
      var P0 = CV.peaks(R0, v.n, v.t * max0).filter(function (p) { return inside([p.x, p.y], src.w, src.h); }), P1 = CV.peaks(R, v.n, thr).filter(function (p) { return inside([p.x, p.y], W, Hh) && inside(inv(p.x, p.y), src.w, src.h); });
      /* only original corners that are visible in the new frame can be found again */
      var fwd = function (p) { var X = (p.x - (src.w - 1) / 2) / ux, Y = (p.y - (src.h - 1) / 2) / uy; return [(W - 1) / 2 + co * X - si * Y, (Hh - 1) / 2 + si * X + co * Y]; }, vis = P0.filter(function (p) { return inside(fwd(p), W, Hh); });
      var used = {}, hit = 0, tol = 2.5 * Math.max(1, ux); P1.forEach(function (p) { var q = inv(p.x, p.y), best = tol, bi = -1; vis.forEach(function (o, i) { if (used[i]) return; var z = Math.hypot(o.x - q[0], o.y - q[1]); if (z <= best) { best = z; bi = i; } }); p.ok = bi >= 0; if (p.ok) { used[bi] = 1; hit++; } });
      /* same pixels-per-image-pixel for every scale, so shrinking is visible */
      var fit = function (p) { var S = Math.min(p.w / Math.max(src.w, W), p.h / Math.max(src.h, Hh)); return [(p.w - W * S) / 2, (p.h - Hh * S) / 2, S]; };
      var p = d.panels.a, f = fit(p), rt = d.memo('rt', [R], function () { return CV.map(R, function (z) { return Math.sign(z) * Math.sqrt(Math.abs(z)); }); }); D.image(p.ctx, rt, f[0], f[1], W * f[2], Hh * f[2], { range: 'sym', cmap: 'div' });
      p = d.panels.b; D.image(p.ctx, CV.threshold(R, thr), f[0], f[1], W * f[2], Hh * f[2]);
      p = d.panels.c; D.image(p.ctx, im, f[0], f[1], W * f[2], Hh * f[2]); P1.forEach(function (c) { D.dot(p.ctx, f[0] + (c.x + .5) * f[2], f[1] + (c.y + .5) * f[2], v.n ? 3.6 : 1.6, c.ok ? MARK : MARK2); });
      ['a', 'b', 'c'].forEach(function (k) { var c = d.panels[k].ctx; c.strokeStyle = d.colors.rule; c.strokeRect(f[0] + .5, f[1] + .5, W * f[2] - 1, Hh * f[2] - 1); });
      var den = Math.min(vis.length, P1.length); d.out('n0', String(P0.length)); d.out('n1', String(P1.length)); d.out('rep', den ? Math.round(100 * hit / den) + '% (' + hit + '/' + den + ')' : { en: 'no corners', zh: '沒有角點' }); d.out('mx', max1 / max0);
    }
  });

  /* ───────────────────────────── 5. characteristic scale ───────────────────────────── */
  /* response of the scale-normalised kernel at one position, computed directly */
  function atPoint(im, x, y, s, dog) {
    var k = 1.26, r = Math.ceil(3.6 * s * (dog ? k : 1)), t = 0, s2 = s * s, w0 = 0, wn = 0, wb = 0, vb = 0, va = 0; x = Math.round(x); y = Math.round(y);
    for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) { var q = i * i + j * j, z = CV.at(im, x + i, y + j), g = Math.exp(-q / 2 / s2); if (dog) { var g2 = Math.exp(-q / 2 / s2 / k / k); wn += g; va += g * z; wb += g2; vb += g2 * z; } else { var l = (q / s2 - 2) * g; wn += g; t += l * z; w0 += l; va += g * z; } }
    return dog ? (vb / wb - va / wn) / (k - 1) : (t - w0 * va / wn) / wn;
  }
  var SIG = []; for (var i0 = 0; i0 < 34; i0++) SIG.push(1.2 * Math.pow(26 / 1.2, i0 / 33));
  function peakOf(y) { var b = -1; for (var i = 1; i + 1 < y.length; i++) if (y[i] > y[i - 1] && y[i] >= y[i + 1] && (b < 0 || y[i] > y[b])) b = i; if (b < 0) return null; var a = Math.log(SIG[1] / SIG[0]), q = (y[b - 1] - y[b + 1]) / (2 * (y[b - 1] - 2 * y[b] + y[b + 1]) || 1); return SIG[b] * Math.exp(CV.clamp(q, -.5, .5) * a); }
  reg('corner-scale', {
    title: { en: 'Finding the characteristic scale', zh: '尋找特徵尺度' },
    try: { en: 'Leave the handle on the large coin and move the image scale. Then drag the handle to a smaller coin, and to a point between coins.', zh: '讓控制點停在大硬幣上，改變影像縮放比例。再把控制點拖到較小的硬幣，以及硬幣之間的位置。' },
    observe: { en: 'Each curve is computed from its own image alone, yet the ratio of the two peak positions follows the scale factor, and the circles cover the same part of the coin. On a bright disc of radius r the peak of the Laplacian lies near σ = r/√2. For the DoG it is about 11% lower, because the DoG stands for scales between σ and kσ.', zh: '兩條曲線各自只用自己的影像計算，但兩個峰值位置的比值會跟著縮放比例走，圓圈也涵蓋硬幣的相同部分。對半徑為 r 的明亮圓盤，Laplacian 的峰值大約落在 σ = r/√2；DoG 的峰值約低 11%，因為它代表 σ 到 kσ 之間的尺度。' },
    panels: [
      { id: 'a', span: 3, spanM: 6, ratio: 1, label: { en: 'Image 1', zh: '影像 1' }, caption: { en: 'Image 1. Circle radius √2 σ*.', zh: '影像 1。圓半徑為 √2 σ*。' } },
      { id: 'b', span: 3, spanM: 6, ratio: 1, label: { en: 'Image 2, rescaled', zh: '縮放後的影像 2' }, caption: { en: 'Image 2, the same scene rescaled.', zh: '影像 2：同一場景縮放後的結果。' } },
      { id: 'c', span: 6, ratio: .56, label: { en: 'Response against scale for both images', zh: '兩張影像的響應對尺度曲線' } }
    ],
    points: [{ id: 'p', panel: 'a', x: .3, y: .62, bounds: [.05, .05, .95, .95], step: 1 / 160, color: 'c2', label: { en: 'Examined point', zh: '觀察點' } }],
    controls: [
      { id: 'sc', type: 'range', label: { en: 'Scale of image 2', zh: '影像 2 的縮放比例' }, min: .35, max: 1, step: .05, value: .5, unit: '×' },
      { id: 'ker', type: 'select', label: { en: 'Kernel', zh: '核' }, value: 'log', options: [{ value: 'log', label: { en: 'Normalised Laplacian, σ²∇²G', zh: '正規化 Laplacian，σ²∇²G' } }, { value: 'dog', label: { en: 'DoG, G(kσ) − G(σ), k = 1.26', zh: 'DoG，G(kσ) − G(σ)，k = 1.26' } }] },
      { id: 'img', type: 'image', upload: true, max: 160, label: { en: 'Image', zh: '影像' }, value: 'coins', options: [{ value: 'coins', label: { en: 'Coins', zh: '硬幣' }, make: function () { return CV.test.coins(160, 160); } }, { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(160, 160); } }] }
    ],
    readouts: [{ id: 's1', label: { en: 'σ* in image 1', zh: '影像 1 的 σ*' } }, { id: 's2', label: { en: 'σ* in image 2', zh: '影像 2 的 σ*' } }, { id: 'q', label: { en: 'Ratio σ₂* / σ₁*', zh: '比值 σ₂* ÷ σ₁*' } }, { id: 'f', label: { en: 'True scale factor', zh: '實際縮放比例' } }],
    draw: function (d) {
      var v = d.v, A = d.image('img'), B = d.memo('B', [A, v.sc], function () { return v.sc === 1 ? A : CV.resize(CV.blur(A, .5 * Math.sqrt(1 / v.sc / v.sc - 1)), Math.round(A.w * v.sc), Math.round(A.h * v.sc)); });
      var S = Math.min(d.panels.a.w / A.w, d.panels.a.h / A.h), px = CV.clamp(d.pts.p.x * d.panels.a.w / S - .5, 0, A.w - 1), py = CV.clamp(d.pts.p.y * d.panels.a.h / S - .5, 0, A.h - 1), qx = (px + .5) * B.w / A.w - .5, qy = (py + .5) * B.h / A.h - .5;
      var run = function (im, x, y) { return SIG.map(function (s) { return Math.abs(atPoint(im, x, y, s, v.ker === 'dog')); }); };
      var y1 = d.memo('y1', [A, Math.round(px), Math.round(py), v.ker], function () { return run(A, px, py); }), y2 = d.memo('y2', [B, Math.round(qx), Math.round(qy), v.ker], function () { return run(B, qx, qy); }), s1 = peakOf(y1), s2 = peakOf(y2);
      var p = d.panels.a; D.image(p.ctx, A, 0, 0, A.w * S, A.h * S, { smooth: true }); if (s1) D.ring(p.ctx, (px + .5) * S, (py + .5) * S, Math.SQRT2 * s1 * S, MARK, 2.2);
      p = d.panels.b; p.ctx.strokeStyle = d.colors.rule; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1); D.image(p.ctx, B, 0, 0, B.w * S, B.h * S, { smooth: true }); D.dot(p.ctx, (qx + .5) * S, (qy + .5) * S, 3.5, MARK2); if (s2) D.ring(p.ctx, (qx + .5) * S, (qy + .5) * S, Math.SQRT2 * s2 * S, MARK2, 2.2);
      p = d.panels.c; var lx = SIG.map(Math.log), ser = [{ type: 'line', x: lx, y: y1, color: d.colors.c5, label: { en: 'image 1', zh: '影像 1' } }, { type: 'line', x: lx, y: y2, color: d.colors.c1, label: { en: 'image 2', zh: '影像 2' } }];
      if (s1) ser.push({ type: 'vline', x: Math.log(s1), color: d.colors.c5, dash: true, label: 'σ₁*' }); if (s2) ser.push({ type: 'vline', x: Math.log(s2), color: d.colors.c1, dash: true, label: 'σ₂*', row: 1 });
      var tk = [1.5, 3, 6, 12, 24]; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [lx[0], lx[33]], ylim: [0, Math.max(5, Math.max.apply(null, y1.concat(y2))) * 1.12], xticks: tk.map(Math.log), xfmt: function (z) { return String(+Math.exp(z).toFixed(1)); }, xlabel: { en: 'σ in pixels (log axis)', zh: 'σ（像素，對數軸）' }, ylabel: { en: '|response|', zh: '|響應|' }, series: ser });
      var no = { en: 'no peak', zh: '沒有峰值' }; d.out('s1', s1 ? CV.fix(s1, 1) + ' px' : no); d.out('s2', s2 ? CV.fix(s2, 1) + ' px' : no); d.out('q', s1 && s2 ? CV.fix(s2 / s1, 2) : no); d.out('f', CV.fix(v.sc, 2));
    }
  });

  /* ───────────────────────────── 6. DoG extrema in space and scale ───────────────────────────── */
  var LV = 13, K3 = Math.pow(2, 1 / 3);
  reg('corner-dog', {
    title: { en: 'Extrema of the DoG stack', zh: 'DoG 堆疊的極值' },
    try: { en: 'Step through the DoG levels and see which structures light up. Then lower the contrast limit, and switch the edge test off.', zh: '逐一切換 DoG 層級，看看哪些結構產生強烈響應。接著調低對比度門檻，並關閉邊緣測試。' },
    observe: { en: 'Small structures respond at small σ and large ones at large σ. Orange extrema are dark blobs, here the gaps enclosed by bright coins. A lower contrast limit adds many weak extrema. With the edge test off, extra points appear on elongated structures, such as the rims of coins or the ring in the Shapes image, where the position along the structure is not well determined.', zh: '小結構在小 σ 有響應，大結構在大 σ 有響應。橘色的極值是暗斑點，在這裡就是被明亮硬幣圍住的空隙。調低對比度門檻會多出許多微弱的極值。關閉邊緣測試後，細長結構上會多出一些點，例如硬幣的邊緣，或「幾何圖形」影像中的圓環；這些點沿著結構方向的位置並不穩定。' },
    panels: [
      { id: 'a', span: 6, ratio: .75, label: { en: 'One DoG level', zh: '單一 DoG 層級' }, caption: function (d) { var s = CV.fix(1.6 * Math.pow(K3, d.v.l), 1), q = CV.fix(1.6 * Math.pow(K3, d.v.l + 1), 1); return { en: 'DoG level ' + d.v.l + ': σ = ' + q + ' minus σ = ' + s + '. Orange positive, blue negative.', zh: 'DoG 第 ' + d.v.l + ' 層：σ = ' + q + ' 減去 σ = ' + s + '。橘色為正，藍色為負。' }; } },
      { id: 'b', span: 6, ratio: .75, label: { en: 'Keypoints as circles', zh: '以圓圈表示的關鍵點' }, caption: { en: 'Keypoints kept; radius √2 σ. Yellow: found at the level shown on the left.', zh: '保留的關鍵點，半徑為 √2 σ。黃色：在左圖所示層級找到。' } }
    ],
    controls: [
      { id: 'img', type: 'image', max: 128, label: { en: 'Image', zh: '影像' }, value: 'coins', options: [{ value: 'coins', label: { en: 'Coins', zh: '硬幣' }, make: function () { return CV.test.coins(128, 96); } }, { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.scene(128, 96); } }, { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(128, 96); } }] },
      { id: 'l', type: 'range', label: { en: 'DoG level', zh: 'DoG 層級' }, min: 1, max: LV - 2, step: 1, value: 5 },
      { id: 'c', type: 'range', label: { en: 'Contrast limit (intensity 0 to 1)', zh: '對比度門檻（強度 0 到 1）' }, min: 0, max: .1, step: .005, value: .03 },
      { id: 'e', type: 'checkbox', label: { en: 'Reject edge-like points (ratio r = 10)', zh: '剔除類似邊緣的點（比值 r = 10）' }, value: true }
    ],
    readouts: [{ id: 'n', label: { en: 'Extrema among 26 neighbours', zh: '26 個鄰點中的極值' } }, { id: 'm', label: { en: 'After the contrast test', zh: '通過對比度測試' } }, { id: 'q', label: { en: 'After the edge test', zh: '通過邊緣測試' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), w = src.w, h = src.h;
      var st = d.memo('st', [src], function () {
        var u = CV.map(src, function (z) { return z / 255; }), L = [CV.blur(u, Math.sqrt(1.6 * 1.6 - .25))], s = 1.6, i; for (i = 1; i <= LV; i++) { L.push(CV.blur(L[i - 1], s * Math.sqrt(K3 * K3 - 1))); s *= K3; }
        var G = []; for (i = 0; i < LV; i++) G.push(CV.sub(L[i + 1], L[i]));
        var pts = []; for (var k = 1; k < LV - 1; k++) for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
          var z = G[k].d[y * w + x], sg = Math.sign(z), ok = Math.abs(z) > 1e-4; for (var c = -1; ok && c < 2; c++) for (var b = -1; ok && b < 2; b++) for (var a = -1; a < 2; a++) if ((a || b || c) && sg * G[k + c].d[(y + b) * w + x + a] >= sg * z) { ok = false; break; }
          if (!ok) continue; var D0 = G[k].d, i0 = y * w + x, xx = D0[i0 + 1] + D0[i0 - 1] - 2 * z, yy = D0[i0 + w] + D0[i0 - w] - 2 * z, xy = (D0[i0 + w + 1] - D0[i0 + w - 1] - D0[i0 - w + 1] + D0[i0 - w - 1]) / 4, det = xx * yy - xy * xy;
          pts.push({ x: x, y: y, k: k, v: z, edge: !(det > 0 && (xx + yy) * (xx + yy) / det < 12.1) });
        }
        return { G: G, pts: pts };
      });
      var A = st.pts.filter(function (p) { return Math.abs(p.v) >= v.c; }), B = A.filter(function (p) { return !v.e || !p.edge; });
      var fit = function (p) { var s = Math.min(p.w / w, p.h / h); return [(p.w - w * s) / 2, (p.h - h * s) / 2, s]; };
      var p = d.panels.a, f = fit(p); D.image(p.ctx, st.G[v.l], f[0], f[1], w * f[2], h * f[2], { min: -.16, max: .16, cmap: 'div', smooth: true });
      p = d.panels.b; f = fit(p); D.image(p.ctx, src, f[0], f[1], w * f[2], h * f[2], { smooth: true }); p.ctx.save(); p.ctx.beginPath(); p.ctx.rect(f[0], f[1], w * f[2], h * f[2]); p.ctx.clip();
      B.sort(function (a, b) { return (a.k === v.l) - (b.k === v.l); }).forEach(function (q) { D.ring(p.ctx, f[0] + (q.x + .5) * f[2], f[1] + (q.y + .5) * f[2], Math.SQRT2 * 1.6 * Math.pow(K3, q.k) * f[2], q.k === v.l ? MARK : MARK2, q.k === v.l ? 2.6 : 1.6); }); p.ctx.restore();
      d.out('n', String(st.pts.length)); d.out('m', String(A.length)); d.out('q', v.e ? String(B.length) : { en: 'test off', zh: '未啟用' });
    }
  });

  /* ───────────────────────────── 7. SIFT orientation and descriptor ───────────────────────────── */
  function orientations(g, x, y, s) {   // 36 bins, Gaussian weight 1.5 s, two smoothing passes, peaks above 80 %
    var h = new Array(36).fill(0), r = Math.ceil(4.5 * s), w = 1.5 * s, i, j;
    for (j = -r; j <= r; j++) for (i = -r; i <= r; i++) { var a = CV.sample(g.gx, x + i, y + j), b = CV.sample(g.gy, x + i, y + j), m = Math.hypot(a, b) * Math.exp(-(i * i + j * j) / 2 / w / w), t = ((Math.atan2(b, a) / 2 / Math.PI + 1) % 1) * 36 - .5, k = Math.floor(t), f = t - k; h[(k + 36) % 36] += m * (1 - f); h[(k + 1) % 36] += m * f; }
    for (var q = 0; q < 2; q++) h = h.map(function (z, i) { return (h[(i + 35) % 36] + z + h[(i + 1) % 36]) / 3; });
    var top = Math.max.apply(null, h), pk = []; if (top > 1e-6) h.forEach(function (z, i) { var a = h[(i + 35) % 36], b = h[(i + 1) % 36]; if (z > a && z >= b && z >= .8 * top) pk.push({ v: z, deg: ((i + .5 + .5 * (a - b) / (a - 2 * z + b)) * 10 + 360) % 360 }); });
    return { h: h, top: top, peaks: pk.sort(function (a, b) { return b.v - a.v; }) };
  }
  function descriptor(g, x, y, s, deg) {   // 4×4 cells of width 3 s, 8 orientations, trilinear votes, normalise, clip at 0.2, normalise
    var t = deg * Math.PI / 180, c = Math.cos(t), q = Math.sin(t), v = new Array(128).fill(0), u, w;
    for (var j = 0; j < 16; j++) for (var i = 0; i < 16; i++) {
      var a = (i - 7.5) / 4, b = (j - 7.5) / 4, X = x + 3 * s * (c * a - q * b), Y = y + 3 * s * (q * a + c * b), gx = CV.sample(g.gx, X, Y), gy = CV.sample(g.gy, X, Y), m = Math.hypot(gx, gy) * Math.exp(-(a * a + b * b) / 8), o = (((Math.atan2(gy, gx) - t) / 2 / Math.PI + 2) % 1) * 8, k = Math.floor(o), fo = o - k, A = a + 1.5, B = b + 1.5, ia = Math.floor(A), ib = Math.floor(B);
      for (u = 0; u < 2; u++) for (w = 0; w < 2; w++) { var ca = ia + u, cb = ib + w; if (ca < 0 || cb < 0 || ca > 3 || cb > 3) continue; var z = m * (u ? A - ia : 1 - A + ia) * (w ? B - ib : 1 - B + ib), n = (cb * 4 + ca) * 8; v[n + k % 8] += z * (1 - fo); v[n + (k + 1) % 8] += z * fo; }
    }
    var unit = function (v) { var n = Math.hypot.apply(null, v) || 1; return v.map(function (z) { return z / n; }); };
    return unit(unit(v).map(function (z) { return Math.min(.2, z); }));
  }
  var Z = 180;
  reg('corner-sift', {
    title: { en: 'Orientation histogram and descriptor', zh: '方向直方圖與描述子' },
    try: { en: 'Rotate the image and watch the grid turn with it. Then untick the orientation box and rotate again. Finally change gain and offset.', zh: '旋轉影像，觀察網格如何跟著轉動。接著取消勾選方向對齊，再旋轉一次。最後調整增益與偏移。' },
    observe: { en: 'The histogram peak moves by the rotation angle and the descriptor hardly changes, so the distance to the original stays small. Without the orientation step the distance grows quickly. Offset has no effect and gain is removed by normalisation, until pixels saturate at 255.', zh: '直方圖的峰值會隨旋轉角度移動，描述子則幾乎不變，因此與原描述子的距離很小。少了方向對齊，距離會迅速變大。偏移沒有影響，增益也會被正規化消除，直到像素在 255 飽和為止。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Image with the oriented 4 × 4 grid', zh: '影像與對齊方向的 4 × 4 網格' }, caption: { en: 'Keypoint grid; the arrow is the assigned orientation.', zh: '關鍵點網格；箭頭為指派的方向。' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'Orientation histogram with 36 bins', zh: '36 格方向直方圖' }, caption: { en: '36 bins of 10°. Orange bins are accepted peaks.', zh: '36 格，每格 10°。橘色長條為被接受的峰值。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'Descriptor: 4 × 4 cells with 8 directions', zh: '描述子：4 × 4 格、每格 8 個方向' }, caption: { en: 'The 128 numbers: 8 directions in each of 16 cells.', zh: '128 個數值：16 格、每格 8 個方向。' } }
    ],
    points: [{ id: 'p', panel: 'a', x: .6, y: .4, bounds: [.2, .2, .8, .8], step: 1 / Z, color: 'c2', label: { en: 'Keypoint', zh: '關鍵點' } }],
    controls: [
      { id: 'rot', type: 'range', label: { en: 'Rotate image', zh: '旋轉影像' }, min: 0, max: 355, step: 5, value: 0, unit: '°' },
      { id: 's', type: 'range', label: { en: 'Keypoint scale σ', zh: '關鍵點尺度 σ' }, min: 1.5, max: 4, step: .5, value: 2.5, unit: ' px' },
      { id: 'g', type: 'range', label: { en: 'Gain a', zh: '增益 a' }, min: .3, max: 3, step: .1, value: 1 },
      { id: 'o', type: 'range', label: { en: 'Offset b', zh: '偏移 b' }, min: 0, max: 80, step: 5, value: 0 },
      { id: 'al', type: 'checkbox', label: { en: 'Align the grid with the orientation', zh: '讓網格對齊方向' }, value: true }
    ],
    readouts: [{ id: 'd', label: { en: 'Orientation', zh: '方向' } }, { id: 'n', label: { en: 'Peaks above 80%', zh: '超過 80% 的峰值數' } }, { id: 'e', label: { en: 'Distance to original descriptor', zh: '與原描述子的距離' } }, { id: 'm', label: { en: 'Largest value (clipped, renormalised)', zh: '最大分量（截斷並重新正規化後）' } }],
    draw: function (d) {
      var v = d.v, src = d.memo('src', [], function () { return CV.test.shapes(Z, Z); }), c0 = (Z - 1) / 2, a = v.rot * Math.PI / 180;
      var im = d.memo('im', [v.rot, v.g, v.o], function () { var q = v.rot ? CV.rotate(src, v.rot, 130) : src; return CV.map(q, function (z) { return CV.clamp(v.g * z + v.o, 0, 255); }); });
      var g0 = d.memo('g0', [v.s], function () { return CV.central(CV.blur(src, v.s)); }), g = d.memo('g', [im, v.s], function () { return CV.central(CV.blur(im, v.s)); });
      /* the handle stays on the same scene point: it lives in the unrotated image */
      var U = d.pts.p.x * Z - .5 - c0, V = d.pts.p.y * Z - .5 - c0, st = d.state; if (st.rot == null) st.rot = 0; if (st.rot !== v.rot) { var o = st.rot * Math.PI / 180, u = Math.cos(o) * U + Math.sin(o) * V, w = -Math.sin(o) * U + Math.cos(o) * V; U = Math.cos(a) * u - Math.sin(a) * w; V = Math.sin(a) * u + Math.cos(a) * w; st.rot = v.rot; d.pts.p.x = (U + c0 + .5) / Z; d.pts.p.y = (V + c0 + .5) / Z; d._sync.forEach(function (f) { f(); }); }
      var x = U + c0, y = V + c0, x0 = Math.cos(a) * U + Math.sin(a) * V + c0, y0 = -Math.sin(a) * U + Math.cos(a) * V + c0;
      var H1 = orientations(g, x, y, v.s), H0 = orientations(g0, x0, y0, v.s), t0 = H0.peaks.length ? H0.peaks[0].deg : 0, best = null;
      /* a keypoint may have several orientations; compare with the closest one, as matching would */
      var ref = descriptor(g0, x0, y0, v.s, v.al ? t0 : 0), list = v.al && H1.peaks.length ? H1.peaks.map(function (p) { return p.deg; }) : [0];
      list.forEach(function (deg) { var f = descriptor(g, x, y, v.s, deg), e = Math.hypot.apply(null, f.map(function (z, i) { return z - ref[i]; })); if (!best || e < best.e) best = { f: f, e: e, deg: deg }; });

      var p = d.panels.a, S = p.w / Z, L = 6 * v.s, tt = best.deg * Math.PI / 180, R = function (i, j) { return [(x + .5 + Math.cos(tt) * i - Math.sin(tt) * j) * S, (y + .5 + Math.sin(tt) * i + Math.cos(tt) * j) * S]; }; D.image(p.ctx, im, 0, 0, p.w, p.h, { smooth: true });
      ['rgb(10 16 20 / .75)', MARK2].forEach(function (col, n) { for (var i = -2; i <= 2; i++) { var q = i * L / 2, w = n ? 1.4 : 3.4, A = R(q, -L), B = R(q, L), C = R(-L, q), E = R(L, q); D.line(p.ctx, A[0], A[1], B[0], B[1], col, w); D.line(p.ctx, C[0], C[1], E[0], E[1], col, w); } });
      var O = R(0, 0), Q = R(L * 1.5, 0); D.arrow(p.ctx, O[0], O[1], Q[0], Q[1], 'rgb(10 16 20 / .75)', 5); D.arrow(p.ctx, O[0], O[1], Q[0], Q[1], MARK, 2.8);

      p = d.panels.b; var norm = H1.h.map(function (z) { return H1.top ? 100 * z / H1.top : 0; }), xs = norm.map(function (_, i) { return i * 10 + 5; });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 360], ylim: [0, 112], xticks: [0, 90, 180, 270, 360], yticks: [0, 50, 100], xfmt: function (z) { return z + '°'; }, xlabel: { en: 'gradient direction, clockwise from right', zh: '梯度方向（由右方起順時針）' }, ylabel: { en: '% of the peak', zh: '占峰值 %' }, series: [{ type: 'bar', x: xs, y: norm, colors: xs.map(function (z) { return H1.peaks.some(function (q) { return Math.abs(((q.deg - z + 540) % 360) - 180) <= 5; }) ? d.colors.c2 : d.colors.c1; }) }, { type: 'hline', y: 80, color: d.colors.ink2, dash: true, label: '80%' }] });

      p = d.panels.c; var cs = p.w / 4, mx = Math.max.apply(null, best.f) || 1; for (var j = 0; j < 4; j++) for (var i = 0; i < 4; i++) { p.ctx.strokeStyle = d.colors.rule; p.ctx.strokeRect(i * cs + .5, j * cs + .5, cs - 1, cs - 1); for (var k = 0; k < 8; k++) { var z = best.f[(j * 4 + i) * 8 + k] / mx * cs * .46, r = k * Math.PI / 4; if (z > 1) D.arrow(p.ctx, (i + .5) * cs, (j + .5) * cs, (i + .5) * cs + z * Math.cos(r), (j + .5) * cs + z * Math.sin(r), d.colors.c1, 1.7); } }
      d.out('d', H1.peaks.length ? CV.fix(H1.peaks[0].deg, 0) + '°' : { en: 'none (no gradient)', zh: '無（沒有梯度）' }); d.out('n', String(H1.peaks.length)); d.out('e', CV.fix(best.e, 3)); d.out('m', CV.fix(Math.max.apply(null, best.f), 3));
    }
  });
})();
