/* Chapter 6, Line Detection: interactive figures.
   All results are computed here from procedural images and seeded points; nothing is precomputed.
   Convention everywhere: rho = x cos(theta) + y sin(theta), 0 <= theta < 180 degrees, rho signed. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', MARK2 = '#5fd0ff', MARK3 = '#ff8a5c', CASE = 'rgb(10 16 20 / .7)';   // marks drawn over pictures
  var RAD = Math.PI / 180, NONE = { en: 'none', zh: '無' };

  /* ───────────────────────────── shared: line Hough transform ───────────────────────────── */
  /* P: [{x, y, a}] (a = gradient angle, optional). opt.soft: spread a vote over three rho cells; opt.win: vote only within ±win degrees of a */
  var TRIG = {};
  function trig(dt, dr) {   // cos and sin of every angle, divided by the cell size
    var key = dt + '/' + dr, T = TRIG[key], n = Math.round(180 / dt), j; if (T) return T;
    T = TRIG[key] = { n: n, c: new Float64Array(n), s: new Float64Array(n) };
    for (j = 0; j < n; j++) { T.c[j] = Math.cos(j * dt * RAD) / dr; T.s[j] = Math.sin(j * dt * RAD) / dr; }
    return T;
  }
  function hough(P, W, H, dt, dr, opt) {
    opt = opt || {}; var T = trig(dt, dr), C = T.c, S = T.s, nt = T.n, c = Math.ceil(Math.hypot(W, H) / dr) + 1, nr = 2 * c + 1, A = CV.img(nt, nr), a = A.d, w = opt.win ? Math.round(opt.win / dt) : 0, n = opt.win ? Math.min(nt, 2 * w + 1) : nt, max = 0;
    for (var k = 0; k < P.length; k++) {
      var p = P[k], x = p.x, y = p.y, j = opt.win ? (((Math.round(p.a / RAD / dt) - w) % nt) + nt) % nt : 0;
      for (var q = 0; q < n; q++) {
        var i = (c + Math.round(x * C[j] + y * S[j])) * nt + j; if (++j === nt) j = 0;
        if (opt.soft) { a[i] += .5; a[i - nt] += .25; a[i + nt] += .25; } else if (++a[i] > max) max = a[i];
      }
    }
    return { A: A, nt: nt, nr: nr, c: c, dt: dt, dr: dr, votes: n * P.length, max: opt.soft ? CV.stats(A).max : max };
  }
  /* strongest cells first; each one silences its neighbourhood. (theta + 180°, -rho) is the same line, so the angle axis wraps with a sign change */
  function lines(h, n, min, sepT, sepR) {
    var L = [], d = h.A.d, id = [], i, k; for (i = 0; i < d.length; i++) if (d[i] >= min && d[i] > 0) id.push(i);
    while (id.length && L.length < n) {
      var b = id[0]; for (k = 1; k < id.length; k++) if (d[id[k]] > d[b]) b = id[k];
      var t = b % h.nt * h.dt, r = (Math.floor(b / h.nt) - h.c) * h.dr; L.push({ t: t, r: r, v: d[b] });
      id = id.filter(function (q) { var a = Math.abs(t - q % h.nt * h.dt), z = (Math.floor(q / h.nt) - h.c) * h.dr; return a > 90 ? 180 - a > sepT || Math.abs(r + z) > sepR : a > sepT || Math.abs(r - z) > sepR; });
    }
    return L;
  }
  function residual(p, l) { return p.x * Math.cos(l.t * RAD) + p.y * Math.sin(l.t * RAD) - l.r; }
  /* ends of the line inside [0, W] × [0, H], or null */
  function clip(l, W, H) {
    var c = Math.cos(l.t * RAD), s = Math.sin(l.t * RAD), q = [], add = function (x, y) { if (x > -1e-6 && x < W + 1e-6 && y > -1e-6 && y < H + 1e-6 && !q.some(function (e) { return Math.hypot(e[0] - x, e[1] - y) < 1e-3; })) q.push([x, y]); };
    if (Math.abs(s) > 1e-9) { add(0, l.r / s); add(W, (l.r - W * c) / s); } if (Math.abs(c) > 1e-9) { add(l.r / c, 0); add((l.r - H * s) / c, H); }
    return q.length > 1 ? q : null;
  }
  function pline(ctx, a, b, color, w) { D.line(ctx, a[0], a[1], b[0], b[1], CASE, w + 2.5); D.line(ctx, a[0], a[1], b[0], b[1], color, w); }
  function overlay(p, l, W, H, color, w) { var e = clip(l, W, H), k = p.w / W; if (e) { p.ctx.save(); p.ctx.beginPath(); p.ctx.rect(0, 0, p.w, p.h); p.ctx.clip(); pline(p.ctx, [(e[0][0] + .5) * k, (e[0][1] + .5) * k], [(e[1][0] + .5) * k, (e[1][1] + .5) * k], color, w || 2); p.ctx.restore(); } }
  /* accumulator with axes; returns the map (theta, rho) → pixel. rho grows downwards, as rows do */
  function accPanel(d, p, h, L, lo, hi, gamma) {
    var x = 40, y = 6, w = p.w - 48, ht = p.h - 46, i0 = Math.max(0, Math.floor(h.c + lo / h.dr)), i1 = Math.min(h.nr - 1, Math.ceil(h.c + hi / h.dr)), n = i1 - i0 + 1, m = h.max || 1, g = gamma || .7;
    var im = d.memo('acc', [h, i0, i1, g], function () { return CV.map(CV.crop(h.A, 0, i0, h.nt, n), function (v) { return v ? Math.pow(v / m, g) : 0; }); });
    D.image(p.ctx, im, x, y, w, ht, { min: 0, max: 1, cmap: 'heat' });
    var X = function (t) { return x + (t / h.dt + .5) / h.nt * w; }, Y = function (r) { return y + (r / h.dr + h.c - i0 + .5) / im.h * ht; }, C = d.colors;
    [0, 45, 90, 135].forEach(function (t) { D.line(p.ctx, X(t), y + ht, X(t), y + ht + 4, C.ink3, 1); D.text(p.ctx, t + '°', X(t), y + ht + 17, { align: t ? 'center' : 'left', size: 12, color: C.ink3 }); });
    CV.ticks(lo, hi, 5).forEach(function (r) { if (Y(r) > y + 5 && Y(r) < y + ht - 3) D.text(p.ctx, CV.fmt(r).replace('.00', '').replace('.0', ''), x - 5, Y(r), { align: 'right', base: 'middle', size: 12, color: C.ink3 }); });
    D.text(p.ctx, 'θ', x + w / 2, p.h - 6, { italic: true, size: 16, align: 'center' }); D.text(p.ctx, 'ρ', 4, y + 13, { italic: true, size: 16 });
    (L || []).forEach(function (l) { D.ring(p.ctx, X(l.t), Y(l.r), 7, MARK, 2); });
    return { X: X, Y: Y };
  }

  /* ───────────────────────────── 1. closing gaps in an edge map ───────────────────────────── */
  var CW = 120, CH = 90;
  function truthY(x) { return 74 - 58 / (1 + Math.exp(-(x - 58) / 11)) - .06 * (x - 60); }
  function brokenMap(gap, dots, seed) {
    var im = CV.img(CW, CH), r = CV.rng(seed), x, y;
    var dist = function (x, y) { var m = 99; for (var u = x - 6; u <= x + 6; u += .5) m = Math.min(m, Math.hypot(u - x, truthY(u) - y)); return m; };
    var g = [28, 53, 70, 96], h = gap / 2;
    for (y = 0; y < CH; y++) for (x = 5; x < CW - 5; x++) { if (dist(x, y) > 1.05) continue; var cut = g.some(function (c) { return Math.hypot(x - c, y - truthY(c)) < h; }); if (!cut) im.d[y * CW + x] = 255; }
    for (var i = 0; i < dots; i++) { var a = r.int(4, CW - 6), b = r.int(4, CH - 6); if (dist(a, b) < 9) continue; im.d[b * CW + a] = im.d[b * CW + a + 1] = im.d[(b + 1) * CW + a] = im.d[(b + 1) * CW + a + 1] = 255; }
    return im;
  }
  /* Zhang and Suen's parallel thinning (1984) */
  function thinning(im) {
    var o = CV.map(im, function (v) { return v ? 1 : 0; }), w = o.w, h = o.h, go = true;
    while (go) { go = false; for (var s = 0; s < 2; s++) { var del = [];
      for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) { var i = y * w + x; if (!o.d[i]) continue;
        var p = [o.d[i - w], o.d[i - w + 1], o.d[i + 1], o.d[i + w + 1], o.d[i + w], o.d[i + w - 1], o.d[i - 1], o.d[i - w - 1]], B = 0, A = 0; for (var k = 0; k < 8; k++) { B += p[k]; if (!p[k] && p[(k + 1) % 8]) A++; }
        if (B < 2 || B > 6 || A !== 1) continue; if (s ? p[0] * p[2] * p[6] || p[0] * p[4] * p[6] : p[0] * p[2] * p[4] || p[2] * p[4] * p[6]) continue; del.push(i); }
      if (del.length) go = true; del.forEach(function (i) { o.d[i] = 0; }); } }
    return CV.map(o, function (v) { return 255 * v; });
  }
  reg('line-closing', {
    title: { en: 'Repair a broken edge map', zh: '修補斷裂的邊緣圖' },
    try: { en: 'Compare the four operations. Then return to “expand” and lower the radius until the gaps open again. Finally set the size filter to 0.', zh: '比較四種運算。接著回到「膨脹」，把半徑調小，直到缺口再次出現。最後把面積篩選設為 0。' },
    observe: { en: 'Expanding by at least half the gap length joins the pieces, and thinning gives back a one-pixel curve. Closing repairs less: on the oblique parts of a thin boundary the shrinking step opens the gaps again. Shrinking first removes the dots, but it deletes the boundary as well. Only the size filter removes the dots and keeps the boundary, and it has to run before expanding.', zh: '膨脹半徑達到缺口長度的一半以上，就能接起各段，細線化再還原成一個像素寬的曲線。閉合運算修補得較少：在細邊界的斜向部分，侵蝕步驟會讓缺口再次打開。先侵蝕雖然會去除雜點，但也會把邊界本身刪掉。只有面積篩選能去除雜點又保留邊界，而且必須在膨脹之前做。' },
    panels: [
      { id: 'a', span: 4, ratio: CH / CW, label: { en: 'Edge map with gaps and dots', zh: '有缺口與雜點的邊緣圖' }, caption: { en: 'Input: a boundary with four gaps and isolated dots.', zh: '輸入：有四個缺口的邊界，以及孤立的雜點。' } },
      { id: 'b', span: 4, ratio: CH / CW, label: { en: 'After morphology', zh: '形態學運算之後' }, caption: { en: 'After the size filter and then the chosen operation.', zh: '先做面積篩選，再做所選的運算。' } },
      { id: 'c', span: 4, ratio: CH / CW, label: { en: 'After thinning', zh: '細線化之後' }, caption: { en: 'Thinned to one pixel; the pale band is the true boundary.', zh: '細線化到一個像素寬；淺色帶是真實邊界。' } }
    ],
    controls: [
      { id: 'op', type: 'select', label: { en: 'Operation', zh: '運算' }, value: 'dil', options: [{ value: 'dil', label: { en: 'Expand (dilation)', zh: '膨脹' } }, { value: 'close', label: { en: 'Expand, then shrink (closing)', zh: '先膨脹、再侵蝕（閉合）' } }, { value: 'open', label: { en: 'Shrink, then expand (opening)', zh: '先侵蝕、再膨脹（斷開）' } }, { value: 'none', label: { en: 'Neither', zh: '都不做' } }] },
      { id: 'r', type: 'range', label: { en: 'Radius', zh: '半徑' }, min: 1, max: 6, step: 1, value: 3, unit: ' px' },
      { id: 'g', type: 'range', label: { en: 'Gap length', zh: '缺口長度' }, min: 2, max: 12, step: 1, value: 6, unit: ' px' },
      { id: 'm', type: 'range', label: { en: 'Remove pieces smaller than', zh: '移除小於此面積的區塊' }, min: 0, max: 30, step: 2, value: 12, unit: ' px' }
    ],
    readouts: [{ id: 'n0', label: { en: 'Pieces before', zh: '處理前的區塊數' } }, { id: 'n1', label: { en: 'Pieces after', zh: '處理後的區塊數' } }, { id: 'k', label: { en: 'Boundary covered', zh: '邊界覆蓋率' } }],
    draw: function (d) {
      var v = d.v, im = d.memo('im', [v.g], function () { return brokenMap(v.g, 16, 4); }), P = d.panels;
      var m = d.memo('m', [im, v.op, v.r, v.m], function () {
        var q = CV.components(im, true), o = CV.map(im, function (z, i) { return z && q.sizes[q.labels.d[i]] >= v.m ? 255 : 0; });
        return v.op === 'dil' ? CV.dilate(o, v.r) : v.op === 'close' ? CV.erode(CV.dilate(o, v.r), v.r) : v.op === 'open' ? CV.dilate(CV.erode(o, v.r), v.r) : o;
      }), t = d.memo('t', [m], function () { return thinning(m); });
      var paint = function (p, a) { D.image(p.ctx, a, 0, 0, p.w, p.h); p.ctx.strokeStyle = d.colors.ruleStrong; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1); };
      paint(P.a, im); paint(P.b, m); paint(P.c, t);
      var k = P.c.w / CW, c = P.c.ctx, x; c.save(); c.globalAlpha = .35; c.lineWidth = 3.2 * k; c.strokeStyle = MARK2; c.beginPath(); for (x = 5; x < CW - 5; x++) c[x > 5 ? 'lineTo' : 'moveTo']((x + .5) * k, (truthY(x) + .5) * k); c.stroke(); c.restore();
      var hit = 0, n = 0; for (x = 5; x < CW - 5; x += .5) { var y = Math.round(truthY(x)), X = Math.round(x), ok = false; for (var j = -2; j < 3; j++) for (var i = -2; i < 3; i++) if (CV.at(t, X + i, y + j, 'zero')) ok = true; n++; if (ok) hit++; }
      d.out('n0', String(CV.components(im, true).n)); d.out('n1', String(CV.components(m, true).n)); d.out('k', Math.round(100 * hit / n) + ' %');
    }
  });

  /* ───────────────────────────── 2. divide and conquer ───────────────────────────── */
  var VW = 144, VH = 96;
  function curveY(x) { return 52 - 26 * Math.sin((x - 8) / 128 * Math.PI * 1.55) * (1 - .15 * x / VW) + .04 * x; }
  function region(distract) { return CV.test.addNoise(CV.blur(CV.img(VW, VH, function (x, y) { var g = y > curveY(x) ? 95 : 175; if (distract && Math.hypot(x - 70, y - 15) < 9) g = 20; return g; }), 1), 4, 2); }
  reg('line-divide', {
    title: { en: 'Divide and conquer between two points', zh: '在兩點之間分而治之' },
    try: { en: 'Raise the number of rounds from 0 to 4. Then switch on the dark disc and widen the search range.', zh: '把回合數從 0 增加到 4。接著開啟深色圓盤，並放寬搜尋範圍。' },
    observe: { en: 'Each round doubles the number of segments and the polyline settles on the boundary. The search knows nothing about shape: with a wide range, the strong edge of the disc wins over the true boundary, and the later rounds cannot undo the wrong break point.', zh: '每一回合會讓線段數加倍，折線逐漸貼合邊界。這個搜尋並不了解形狀：範圍放寬後，圓盤的強邊緣會勝過真正的邊界，之後的回合也無法挽回錯誤的斷點。' },
    panels: [{ id: 'im', span: 6, ratio: VH / VW, label: { en: 'Image with the polyline', zh: '影像與折線' }, caption: { en: 'Yellow: polyline. Blue dashes: bisectors searched in the last round.', zh: '黃色：折線。藍色虛線：最後一回合搜尋的中垂線。' } }, { id: 'g', span: 6, ratio: VH / VW, label: { en: 'Gradient magnitude', zh: '梯度強度' }, caption: { en: 'Edge strength, the quantity that is searched.', zh: '邊緣強度，也就是搜尋時比較的量。' } }],
    points: [{ id: 'A', panel: 'im', x: .06, y: .54, color: 'c2', step: 1 / VW, bounds: [.02, .03, .98, .97], label: { en: 'End point A', zh: '端點 A' } }, { id: 'B', panel: 'im', x: .95, y: .775, color: 'c2', step: 1 / VW, bounds: [.02, .03, .98, .97], label: { en: 'End point B', zh: '端點 B' } }],
    controls: [
      { id: 'n', type: 'range', label: { en: 'Rounds', zh: '回合數' }, min: 0, max: 5, step: 1, value: 2 },
      { id: 'f', type: 'range', label: { en: 'Search range on each side, share of the segment length', zh: '兩側搜尋範圍（占線段長度比例）' }, min: .1, max: .6, step: .05, value: .2 },
      { id: 'x', type: 'checkbox', label: { en: 'Add a dark disc', zh: '加入深色圓盤' }, value: false }
    ],
    readouts: [{ id: 's', label: { en: 'Segments', zh: '線段數' } }, { id: 'e', label: { en: 'Mean distance to the true boundary', zh: '與真實邊界的平均距離' } }],
    draw: function (d) {
      var v = d.v, im = d.memo('im', [v.x], function () { return region(v.x); }), g = d.memo('g', [im], function () { return CV.sobel(CV.blur(im, 1), 1 / 8).mag; });
      var P = [[d.pts.A.x * VW - .5, d.pts.A.y * VH - .5], [d.pts.B.x * VW - .5, d.pts.B.y * VH - .5]], last = [];
      for (var q = 0; q < v.n; q++) {
        var N = [P[0]]; last = [];
        for (var i = 0; i + 1 < P.length; i++) {
          var a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, R = v.f * L, best = -1, t0 = 0;
          for (var t = 0; t <= R; t += .5) [t, -t].forEach(function (s) { var x = mx + s * nx, y = my + s * ny; if (x < 0 || y < 0 || x > VW - 1 || y > VH - 1) return; var m = CV.sample(g, x, y); if (m > best + 1e-9) { best = m; t0 = s; } });
          last.push([[mx - R * nx, my - R * ny], [mx + R * nx, my + R * ny]]); N.push([mx + t0 * nx, my + t0 * ny], b);
        }
        P = N;
      }
      var k = d.panels.im.w / VW, S = function (p) { return [(p[0] + .5) * k, (p[1] + .5) * k]; };
      D.image(d.panels.im.ctx, im, 0, 0, d.panels.im.w, d.panels.im.h); D.image(d.panels.g.ctx, g, 0, 0, d.panels.g.w, d.panels.g.h, { range: 'auto', cmap: 'heat' });
      var c = d.panels.im.ctx; last.forEach(function (e) { var a = S(e[0]), b = S(e[1]); D.line(c, a[0], a[1], b[0], b[1], CASE, 3); D.line(c, a[0], a[1], b[0], b[1], MARK2, 1.5, true); });
      for (i = 0; i + 1 < P.length; i++) pline(c, S(P[i]), S(P[i + 1]), MARK, 2.2);
      P.slice(1, -1).forEach(function (p) { p = S(p); D.dot(c, p[0], p[1], 3.5, '#fff'); });
      var s = 0, n = 0; for (i = 0; i + 1 < P.length; i++) { var m = Math.max(2, Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]))); for (var j = 0; j < m; j++) { var x = CV.lerp(P[i][0], P[i + 1][0], j / m), y = CV.lerp(P[i][1], P[i + 1][1], j / m), w = Infinity; for (var u = 0; u < VW; u++) w = Math.min(w, Math.hypot(u - x, curveY(u) - .5 - y)); s += w; n++; } }
      d.out('s', String(P.length - 1)); d.out('e', CV.fix(s / n, 1) + ' px');
    }
  });

  /* ───────────────────────────── 3. vertical and perpendicular least squares ───────────────────────────── */
  var SETS = {
    tilt: [[1, 2.1], [2.2, 2.6], [3.4, 3.9], [4.4, 3.8], [5.6, 5.3], [6.8, 5.4], [7.8, 6.7], [9, 6.8]],
    steep: [[4.6, .8], [5.4, 2], [4.9, 3.1], [5.5, 4.3], [4.5, 5.5], [5.3, 6.6], [4.7, 7.9], [5.2, 9.1]],
    out: [[1, 2.1], [2.2, 2.6], [3.4, 3.9], [4.4, 3.8], [5.6, 5.3], [6.8, 5.4], [7.8, 6.7], [9, .7]]
  };
  function fit(P) {
    var n = P.length, mx = 0, my = 0, a = 0, b = 0, c = 0; P.forEach(function (p) { mx += p[0] / n; my += p[1] / n; }); P.forEach(function (p) { a += (p[0] - mx) * (p[0] - mx); b += (p[0] - mx) * (p[1] - my); c += (p[1] - my) * (p[1] - my); });
    var e = CV.eig2(a, b, c); return { n: n, mx: mx, my: my, a: a, b: b, c: c, m: a > 1e-9 ? b / a : NaN, dir: e.angle, l2: Math.max(0, e.l2) };
  }
  reg('line-fit', {
    title: { en: 'Vertical offsets or perpendicular distances?', zh: '垂直偏差，還是垂線距離？' },
    try: { en: 'Choose “Nearly vertical points” and compare the two lines. Then choose “One outlier” and drag the stray point back up.', zh: '選擇「接近鉛直的點」，比較兩條直線。再選擇「一個離群點」，把偏離的點往上拖回去。' },
    observe: { en: 'For a moderate slope the two lines nearly coincide. For steep points the ordinary fit lies far from the points, while the perpendicular fit follows them. One outlier pulls both lines away: neither method is robust.', zh: '斜率適中時，兩條直線幾乎重合。點列很陡時，一般最小平方的直線遠離這些點，總體最小平方則緊貼它們。單一離群點會把兩條直線都拉走：兩種方法都不穩健。' },
    panels: [
      { id: 'p', span: 6, ratio: 1, label: { en: 'Points and fitted lines', zh: '資料點與擬合直線' }, caption: { en: 'Orange, dashed: ordinary least squares. Green, solid: total least squares.', zh: '橘色虛線：一般最小平方。綠色實線：總體最小平方。' } },
      { id: 'e', span: 6, ratio: 1, label: { en: 'Error against line angle', zh: '誤差與直線角度的關係' }, caption: { en: 'Root mean square error of a line through the centroid, against its angle. Dots: minima.', zh: '通過重心的直線之均方根誤差，隨角度變化。圓點為最小值。' } }
    ],
    points: SETS.tilt.map(function (q, i) { return { id: 'p' + i, panel: 'p', x: q[0] / 10, y: 1 - q[1] / 10, color: 'c1', step: .01, bounds: [.02, .02, .98, .98], label: { en: 'Point ' + (i + 1), zh: '第 ' + (i + 1) + ' 點' } }; }),
    controls: [
      { id: 's', type: 'select', label: { en: 'Points', zh: '資料點' }, value: 'tilt', options: [{ value: 'tilt', label: { en: 'Moderate slope', zh: '適中的斜率' } }, { value: 'steep', label: { en: 'Nearly vertical points', zh: '接近鉛直的點' } }, { value: 'out', label: { en: 'One outlier', zh: '一個離群點' } }], onChange: function (d) { SETS[d.v.s].forEach(function (q, i) { d.set('p' + i, { x: q[0] / 10, y: 1 - q[1] / 10 }); }); } },
      { id: 'o', type: 'select', label: { en: 'Draw offsets for', zh: '畫出偏差' }, value: 'ls', options: [{ value: 'ls', label: { en: 'Ordinary least squares', zh: '一般最小平方' } }, { value: 'tls', label: { en: 'Total least squares', zh: '總體最小平方' } }] }
    ],
    readouts: [{ id: 'm', label: { en: 'Ordinary: slope m', zh: '一般：斜率 m' } }, { id: 't', label: { en: 'Ordinary: line angle', zh: '一般：直線角度' } }, { id: 'u', label: { en: 'Total: line angle', zh: '總體：直線角度' } }, { id: 'q', label: { en: 'RMS perpendicular distance, ordinary / total', zh: '垂線距離均方根，一般 / 總體' } }],
    draw: function (d) {
      var P = SETS.tilt.map(function (_, i) { var q = d.pts['p' + i]; return [10 * q.x, 10 * (1 - q.y)]; }), f = fit(P), p = d.panels.p, c = p.ctx, C = d.colors, X = function (x) { return x / 10 * p.w; }, Y = function (y) { return p.h - y / 10 * p.h; }, i;
      for (i = 0; i <= 10; i++) { D.line(c, X(i), 0, X(i), p.h, C.rule, 1); D.line(c, 0, Y(i), p.w, Y(i), C.rule, 1); } c.strokeStyle = C.ink3; c.strokeRect(.5, .5, p.w - 1, p.h - 1);
      D.text(c, 'x', p.w - 14, p.h - 8, { italic: true, size: 17, halo: true }); D.text(c, 'y', 8, 18, { italic: true, size: 17, halo: true });
      var ls = f.m === f.m ? Math.atan(f.m) : Math.PI / 2, ray = function (a, col, dash) { D.line(c, X(f.mx - 20 * Math.cos(a)), Y(f.my - 20 * Math.sin(a)), X(f.mx + 20 * Math.cos(a)), Y(f.my + 20 * Math.sin(a)), col, 2.6, dash); };
      P.forEach(function (q) { var x, y; if (d.v.o === 'ls') { x = q[0]; y = f.m === f.m ? f.my + f.m * (q[0] - f.mx) : q[1]; } else { var s = (q[0] - f.mx) * Math.cos(f.dir) + (q[1] - f.my) * Math.sin(f.dir); x = f.mx + s * Math.cos(f.dir); y = f.my + s * Math.sin(f.dir); } D.line(c, X(q[0]), Y(q[1]), X(x), Y(y), C.ink2, 1.6); });
      if (f.m === f.m) ray(ls, C.c2, [8, 6]); ray(f.dir, C.c3);
      var ang = [], ev = [], ep = [], rv = function (a) { var m = Math.tan(a); return Math.sqrt(Math.max(0, f.c - 2 * m * f.b + m * m * f.a) / f.n); }, rp = function (a) { var s = Math.sin(a), k = Math.cos(a); return Math.sqrt(Math.max(0, s * s * f.a - 2 * s * k * f.b + k * k * f.c) / f.n); };
      for (i = -90; i <= 90; i++) { ang.push(i); ev.push(Math.abs(i) === 90 ? NaN : rv(i * RAD)); ep.push(rp(i * RAD)); }
      var top = 1.25 * Math.max(rp(0), rp(Math.PI / 2), rp(Math.PI / 4), rp(-Math.PI / 4), .5), pe = d.panels.e, deg = function (a) { var q = a / RAD; return q <= -90 ? q + 180 : q > 90 ? q - 180 : q; };
      var s = [{ type: 'line', x: ang, y: ev.map(function (z) { return z > 1.2 * top ? NaN : z; }), color: C.c2, dash: [8, 6], label: { en: 'vertical offsets', zh: '垂直偏差' } }, { type: 'line', x: ang, y: ep, color: C.c3, label: { en: 'perpendicular distances', zh: '垂線距離' } }];
      var pl = CV.plot(pe.ctx, { x: 0, y: 0, w: pe.w - 8, h: pe.h, xlim: [-90, 90], ylim: [0, top], xticks: [-90, -45, 0, 45, 90], xfmt: function (z) { return String(z).replace('-', '−') + '°'; }, xlabel: { en: 'angle of the line', zh: '直線的角度' }, ylabel: { en: 'RMS error', zh: '均方根誤差' }, series: s });
      if (f.m === f.m) D.dot(pe.ctx, pl.X(deg(ls)), pl.Y(rv(ls)), 5.5, C.c2, C.paper); D.dot(pe.ctx, pl.X(deg(f.dir)), pl.Y(rp(f.dir)), 5.5, C.c3, C.paper);
      d.out('m', f.m === f.m ? CV.fix(f.m, 2) : { en: 'does not exist', zh: '不存在' }); d.out('t', f.m === f.m ? CV.fix(ls / RAD, 1) + '°' : { en: 'does not exist', zh: '不存在' }); d.out('u', CV.fix(deg(f.dir), 1) + '°'); d.out('q', (f.m === f.m ? CV.fix(rp(ls), 2) : '–') + ' / ' + CV.fix(Math.sqrt(f.l2 / f.n), 2));
    }
  });

  /* ───────────────────────────── 4. duality of points and lines ───────────────────────────── */
  var COL = ['c1', 'c2', 'c3'], MB = { x: [-3, 3], y: [-22, 32] }, PT = { x: [0, 180], y: [-10, 15] };
  reg('line-duality', {
    title: { en: 'One point, a whole family of lines', zh: '一個點，一整族直線' },
    try: { en: 'Drag the purple handle in the right panel to the crossing of the curves, and watch the dashed line on the left. Then line up A and B vertically and switch between the two parameterisations.', zh: '把右圖的紫色控制點拖到曲線交點，觀察左圖的虛線。接著把 A、B 上下對齊，並切換兩種參數化。' },
    observe: { en: 'Every image point becomes a curve on the right, and every position on the right is one line on the left. Where the curves of two points cross is the line through both. When A and B are one above the other, their lines in the (m, b) plane become parallel and never cross; in the (ρ, θ) plane the curves still cross, at θ = 0.', zh: '左圖的每一點對應右圖的一條曲線，右圖的每個位置則對應左圖的一條直線。兩點的曲線交會處，就是通過這兩點的直線。A、B 上下對齊時，它們在 (m, b) 平面上的直線互相平行、永不相交；在 (ρ, θ) 平面上，曲線仍會在 θ = 0 相交。' },
    panels: [
      { id: 'im', span: 5, ratio: 1, label: { en: 'Image space', zh: '影像空間' }, caption: { en: 'Image space, y down. Dashed: the line chosen on the right.', zh: '影像空間，y 朝下。虛線：右圖所選的直線。' } },
      { id: 'pr', span: 7, ratio: .72, label: { en: 'Parameter space', zh: '參數空間' }, caption: function (d) { return d.v.f === 'mb' ? { en: 'Parameter space (m, b): each point gives the line b = y − m x.', zh: '參數空間 (m, b)：每個點對應直線 b = y − m x。' } : { en: 'Parameter space (θ, ρ): each point gives a sinusoid.', zh: '參數空間 (θ, ρ)：每個點對應一條正弦曲線。' }; } }
    ],
    points: [{ id: 'A', panel: 'im', x: .2, y: .75, color: 'c1', bounds: [.02, .02, .98, .98], step: .01, label: { en: 'Point A', zh: '點 A' } }, { id: 'B', panel: 'im', x: .5, y: .55, color: 'c2', bounds: [.02, .02, .98, .98], step: .01, label: { en: 'Point B', zh: '點 B' } }, { id: 'C', panel: 'im', x: .8, y: .35, color: 'c3', bounds: [.02, .02, .98, .98], step: .01, label: { en: 'Point C', zh: '點 C' } },
      { id: 'q', panel: 'pr', x: .26, y: .47, color: 'c4', bounds: [.09, .08, .98, .86], step: .005, label: { en: 'Chosen line', zh: '所選直線' } }],
    controls: [
      { id: 'f', type: 'select', label: { en: 'Parameters', zh: '參數' }, value: 'pt', options: [{ value: 'pt', label: { en: 'Normal form (ρ, θ)', zh: '法線式 (ρ, θ)' } }, { value: 'mb', label: { en: 'Slope and intercept (m, b)', zh: '斜率與截距 (m, b)' } }] },
      { id: 'v', type: 'button', label: { en: 'Put A above B', zh: '讓 A、B 上下對齊' }, onClick: function (d) { d.set('A', { x: d.pts.B.x, y: .85 }); if (d.pts.B.y > .7) d.set('B', { x: d.pts.B.x, y: .3 }); } },
      { id: 'w', type: 'button', label: { en: 'Put all three on a line', zh: '讓三點共線' }, onClick: function (d) { d.set('A', { x: .2, y: .75 }); d.set('B', { x: .5, y: .55 }); d.set('C', { x: .8, y: .35 }); } }
    ],
    readouts: [{ id: 'x', label: { en: 'Curves of A and B cross at', zh: 'A、B 的曲線交點' } }, { id: 'l', label: { en: 'Line at the purple handle', zh: '紫色控制點所選的直線' } }, { id: 'n', label: { en: 'Points within 0.2 of that line', zh: '距該直線 0.2 以內的點數' } }],
    draw: function (d) {
      var C = d.colors, mb = d.v.f === 'mb', R = mb ? MB : PT, T = ['A', 'B', 'C'].map(function (k) { return { x: 10 * d.pts[k].x, y: 10 * d.pts[k].y }; }), p = d.panels.pr;
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w - 8, h: p.h, xlim: R.x, ylim: R.y, xticks: mb ? [-3, -2, -1, 0, 1, 2, 3] : [0, 45, 90, 135, 180], xfmt: mb ? null : function (z) { return z + '°'; }, xlabel: mb ? 'm' : 'θ', ylabel: mb ? 'b' : 'ρ', legend: false, series: T.map(function (t, i) { return { type: 'fn', color: C[COL[i]], width: 2.4, f: mb ? function (m) { return t.y - m * t.x; } : function (a) { return t.x * Math.cos(a * RAD) + t.y * Math.sin(a * RAD); } }; }) });
      T.forEach(function (t, i) { var u = mb ? [-2.8, -2.45, -2.1][i] : [18, 48, 160][i], y = mb ? t.y - u * t.x : t.x * Math.cos(u * RAD) + t.y * Math.sin(u * RAD); D.text(p.ctx, 'ABC'[i], pl.X(u), CV.clamp(pl.Y(y) - 7, 30, p.h - 45), { bold: true, color: C[COL[i]], halo: true, align: 'center' }); });
      var A = T[0], B = T[1], dx = B.x - A.x, dy = B.y - A.y, X = null;
      if (Math.hypot(dx, dy) > .02) { if (mb) { if (Math.abs(dx) > .02) { var m = dy / dx; X = [m, A.y - m * A.x]; } } else { var a = Math.atan2(dx, -dy) / RAD; a = ((a % 180) + 180) % 180; if (a > 179.999) a = 0; X = [a, A.x * Math.cos(a * RAD) + A.y * Math.sin(a * RAD)]; } }
      if (X && X[0] >= R.x[0] && X[0] <= R.x[1] && X[1] >= R.y[0] && X[1] <= R.y[1]) D.ring(p.ctx, pl.X(X[0]), pl.Y(X[1]), 10, MARK, 2);
      var q = [CV.clamp(pl.invX(d.pts.q.x * p.w), R.x[0], R.x[1]), CV.clamp(pl.invY(d.pts.q.y * p.h), R.y[0], R.y[1])], l = mb ? (function () { var t = Math.atan2(1, -q[0]) / RAD, k = Math.hypot(q[0], 1); return { t: t, r: q[1] / k }; })() : { t: q[0], r: q[1] };
      p = d.panels.im; var c = p.ctx, k = p.w / 10, i; for (i = 0; i <= 10; i++) { D.line(c, i * k, 0, i * k, p.h, C.rule, 1); D.line(c, 0, i * k, p.w, i * k, C.rule, 1); } c.strokeStyle = C.ink3; c.strokeRect(.5, .5, p.w - 1, p.h - 1);
      D.text(c, 'x', p.w - 16, 18, { italic: true, size: 17, halo: true }); D.text(c, 'y', 8, p.h - 10, { italic: true, size: 17, halo: true });
      var e = clip(l, 10, 10); if (e) D.line(c, e[0][0] * k, e[0][1] * k, e[1][0] * k, e[1][1] * k, C.c4, 2.4, [8, 6]);
      T.forEach(function (t, i) { D.text(c, 'ABC'[i], t.x * k + 13, t.y * k - 9, { bold: true, color: C[COL[i]], halo: true }); });
      d.out('x', X ? mb ? 'm = ' + CV.fix(X[0], 2) + ', b = ' + CV.fix(X[1], 1) : 'θ = ' + CV.fix(X[0], 1) + '°, ρ = ' + CV.fix(X[1], 2) : { en: 'no crossing', zh: '沒有交點' });
      d.out('l', mb ? 'm = ' + CV.fix(q[0], 2) + ', b = ' + CV.fix(q[1], 1) : 'θ = ' + CV.fix(q[0], 1) + '°, ρ = ' + CV.fix(q[1], 2));
      d.out('n', String(T.filter(function (t) { return Math.abs(residual(t, l)) <= .2; }).length));
    }
  });

  /* ───────────────────────────── 5. votes, bins, jitter and clutter ───────────────────────────── */
  var HW = 100, TRUE = [{ t: 56, r: 74 }, { t: 128, r: 6 }];
  function onLine(l, n, sd, r) { var e = clip(l, HW - 1, HW - 1), o = []; for (var i = 0; i < n; i++) { var u = (i + .5) / n, j = sd ? r.normal(0, sd) : 0; o.push({ x: CV.lerp(e[0][0], e[1][0], u) + j * Math.cos(l.t * RAD), y: CV.lerp(e[0][1], e[1][1], u) + j * Math.sin(l.t * RAD) }); } return o; }
  function clutter(n, r) { var o = []; for (var i = 0; i < n; i++) o.push({ x: r.range(0, HW - 1), y: r.range(0, HW - 1) }); return o; }
  reg('line-hough', {
    title: { en: 'Vote for lines', zh: '為直線投票' },
    try: { en: 'Raise the jitter to 2 px and watch the peak blur. Then try coarser and finer ρ cells. Finally set the points per line to 0 and raise the clutter.', zh: '把抖動提高到 2 像素，觀察峰值如何擴散。再試試較粗與較細的 ρ 格子。最後把每條直線的點數設為 0，並增加雜點。' },
    observe: { en: 'With no jitter the curves meet in one cell. Jitter spreads the votes, and larger cells collect them again at the price of position accuracy. Clutter alone also produces a strongest cell, so a peak means something only when compared with what chance would give.', zh: '沒有抖動時，曲線交會在同一格。抖動會讓選票分散；較大的格子能重新收集選票，但會犧牲位置準確度。只有雜點時也會有得票最高的格子，因此必須與隨機情況相比，峰值才有意義。' },
    panels: [
      { id: 'im', span: 5, ratio: 1, label: { en: 'Edge points and detected lines', zh: '邊緣點與偵測到的直線' }, caption: { en: 'Points in a 100 × 100 px image. Green: detected. Dashed: true lines.', zh: '100 × 100 像素影像中的點。綠色：偵測結果。虛線：真實直線。' } },
      { id: 'ac', span: 7, ratio: .7, label: { en: 'Accumulator', zh: '累加器' }, caption: { en: 'Accumulator: brighter means more votes. Rings: cells that were chosen.', zh: '累加器：越亮票數越多。圓圈：被選出的格子。' } }
    ],
    controls: [
      { id: 'L', type: 'select', label: { en: 'Number of lines', zh: '直線數量' }, value: 1, options: [{ value: 1, label: { en: 'One', zh: '一條' } }, { value: 2, label: { en: 'Two', zh: '兩條' } }] },
      { id: 'n', type: 'range', label: { en: 'Points per line', zh: '每條直線的點數' }, min: 0, max: 40, step: 5, value: 20 },
      { id: 's', type: 'range', label: { en: 'Jitter (standard deviation)', zh: '抖動（標準差）' }, min: 0, max: 5, step: .5, value: 0, unit: ' px' },
      { id: 'c', type: 'range', label: { en: 'Clutter points', zh: '雜點數' }, min: 0, max: 200, step: 10, value: 20 },
      { id: 'dr', type: 'range', label: { en: 'Cell size Δρ', zh: '格子大小 Δρ' }, min: .5, max: 10, step: .5, value: 1, unit: ' px' },
      { id: 'dt', type: 'select', label: { en: 'Cell size Δθ', zh: '格子大小 Δθ' }, value: 1, options: [{ value: .5, label: '0.5°' }, { value: 1, label: '1°' }, { value: 2, label: '2°' }, { value: 5, label: '5°' }, { value: 10, label: '10°' }] },
      { id: 'so', type: 'checkbox', label: { en: 'Spread each vote over three ρ cells', zh: '每張票分散到三個 ρ 格子' }, value: false }
    ],
    readouts: [{ id: 'm', label: { en: 'Most votes in one cell', zh: '單一格子的最高票數' } }, { id: 'k', label: { en: 'Cells in the accumulator', zh: '累加器格子數' } }, { id: 'e', label: { en: 'Strongest line', zh: '最強的直線' } }, { id: 'w', label: { en: 'True line 1', zh: '真實直線 1' } }],
    draw: function (d) {
      var v = d.v, P = d.memo('P', [v.L, v.n, v.s, v.c], function () { var r = CV.rng(8), o = []; for (var i = 0; i < v.L; i++) o = o.concat(onLine(TRUE[i], v.n, v.s, r)); return o.concat(clutter(v.c, CV.rng(21))); });
      var h = d.memo('h', [P, v.dr, v.dt, v.so], function () { return hough(P, HW, HW, v.dt, v.dr, { soft: v.so }); }), L = P.length ? lines(h, v.L, .5, 12, Math.max(6, 1.5 * v.dr)) : [], p = d.panels.im, k = p.w / HW, c = p.ctx, C = d.colors;
      c.strokeStyle = C.ink3; c.strokeRect(.5, .5, p.w - 1, p.h - 1); P.forEach(function (q) { if (q.x > -.5 && q.y > -.5 && q.x < HW && q.y < HW) { c.beginPath(); c.arc((q.x + .5) * k, (q.y + .5) * k, 2.8, 0, 7); c.fillStyle = C.c1; c.fill(); } });
      if (v.n) TRUE.slice(0, v.L).forEach(function (l) { var e = clip(l, HW - 1, HW - 1); D.line(c, (e[0][0] + .5) * k, (e[0][1] + .5) * k, (e[1][0] + .5) * k, (e[1][1] + .5) * k, C.ink2, 1.6, [6, 5]); });
      L.forEach(function (l) { var e = clip(l, HW - 1, HW - 1); if (e) { c.globalAlpha = .75; D.line(c, (e[0][0] + .5) * k, (e[0][1] + .5) * k, (e[1][0] + .5) * k, (e[1][1] + .5) * k, C.c3, 2.6); c.globalAlpha = 1; } });
      accPanel(d, d.panels.ac, h, L, -100, 141);
      d.out('m', P.length ? CV.fix(h.max, v.so ? 2 : 0) : '0'); d.out('k', h.nt + ' × ' + h.nr); d.out('e', L.length ? 'θ = ' + CV.fix(L[0].t, 1) + '°, ρ = ' + CV.fix(L[0].r, 1) : NONE); d.out('w', v.n ? 'θ = ' + TRUE[0].t + '°, ρ = ' + TRUE[0].r : NONE);
    }
  });

  /* ───────────────────────────── 6. how the maximum behaves, averaged over many point sets ───────────────────────────── */
  var RUNS = 12, NC = [20, 40, 60, 80, 100, 120, 140, 160, 180, 200], SD = [0, .5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10];
  function meanMax(make, dt, dr) { var s = 0; for (var i = 0; i < RUNS; i++) s += hough(make(CV.rng(100 + 17 * i)), HW, HW, dt, dr).max; return s / RUNS; }
  reg('line-votes', {
    title: { en: 'How many votes does chance collect?', zh: '純粹靠機率能得到幾票？' },
    try: { en: 'Read both curves for Δρ = 1 px, then raise Δρ to 4 px.', zh: '先看 Δρ = 1 像素時的兩條曲線，再把 Δρ 提高到 4 像素。' },
    observe: { en: 'The strongest cell of pure clutter grows with the number of points, while the peak of a real 20-point line falls as jitter grows. Larger cells lift both curves: they protect the line from jitter and help chance at the same time.', zh: '純雜點中最強格子的票數會隨點數增加，而由 20 個點組成的真實直線，其峰值會隨抖動增加而下降。較大的格子會同時抬高兩條曲線：既能保護直線不受抖動影響，也讓隨機巧合更容易得票。' },
    panels: [
      { id: 'a', span: 6, ratio: .75, label: { en: 'Maximum votes for random points', zh: '隨機點的最高票數' }, caption: { en: 'Random points only, no line. Mean over 12 point sets.', zh: '只有隨機點，沒有直線。12 組點的平均。' } },
      { id: 'b', span: 6, ratio: .75, label: { en: 'Maximum votes for a jittered line', zh: '抖動直線的最高票數' }, caption: { en: '20 points on one line plus jitter, no clutter. Mean over 12 point sets.', zh: '一條直線上的 20 個點加上抖動，沒有雜點。12 組點的平均。' } }
    ],
    controls: [{ id: 'dr', type: 'range', label: { en: 'Cell size Δρ', zh: '格子大小 Δρ' }, min: 1, max: 8, step: 1, value: 1, unit: ' px' }, { id: 'dt', type: 'select', label: { en: 'Cell size Δθ', zh: '格子大小 Δθ' }, value: 1, options: [{ value: 1, label: '1°' }, { value: 2, label: '2°' }, { value: 5, label: '5°' }] }],
    readouts: [{ id: 'a', label: { en: '200 random points', zh: '200 個隨機點' } }, { id: 'b', label: { en: 'Line, jitter 0', zh: '直線，抖動 0' } }, { id: 'c', label: { en: 'Line, jitter 2 px', zh: '直線，抖動 2 像素' } }, { id: 'e', label: { en: 'Line, jitter 10 px', zh: '直線，抖動 10 像素' } }],
    draw: function (d) {
      var v = d.v, A = d.memo('A', [v.dt, v.dr], function () { return NC.map(function (n) { return meanMax(function (r) { return clutter(n, r); }, v.dt, v.dr); }); }), B = d.memo('B', [v.dt, v.dr], function () { return SD.map(function (s) { return meanMax(function (r) { var t = r.range(0, 180), l = { t: t, r: 49.5 * (Math.cos(t * RAD) + Math.sin(t * RAD)) }; return onLine(l, 20, s, r); }, v.dt, v.dr); }); });
      var C = d.colors, yl = { en: 'maximum votes', zh: '最高票數' }, p = d.panels.a, q = d.panels.b;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 210], ylim: [0, Math.max(22, 1.1 * A[A.length - 1])], xlabel: { en: 'number of random points', zh: '隨機點數' }, ylabel: yl, legend: false, series: [{ type: 'line', x: NC, y: A, color: C.c1 }, { type: 'scatter', x: NC, y: A, color: C.c1, r: 4 }] });
      CV.plot(q.ctx, { x: 0, y: 0, w: q.w, h: q.h, xlim: [0, 10.4], ylim: [0, 22], xlabel: { en: 'jitter, standard deviation (px)', zh: '抖動標準差（像素）' }, ylabel: yl, legend: false, series: [{ type: 'line', x: SD, y: B, color: C.c2 }, { type: 'scatter', x: SD, y: B, color: C.c2, r: 4 }] });
      d.out('a', CV.fix(A[9], 1)); d.out('b', CV.fix(B[0], 1)); d.out('c', CV.fix(B[4], 1)); d.out('e', CV.fix(B[10], 1));
    }
  });

  /* ───────────────────────────── 7. a picture ───────────────────────────── */
  function road(w, h) {   // toy road scene in one-point perspective
    return CV.test.addNoise(CV.blur(CV.img(w, h, function (x, y) {
      var u = (x + .5) / w, v = (y + .5) / h, hz = .36, g; if (v < hz) { g = 205 - 60 * v; if (u < .22 && v > .12 + .25 * u) g = 105 + 25 * (Math.floor(u * 40) % 2); if (u > .8 && v > .2) g = 90; return g; }
      var s = (v - hz) / (1 - hz), c = (u - .52) / Math.max(s, .004); g = Math.abs(c) < .62 ? 80 : 135 + 30 * (CV.fbm(x / 4, y / 4, 5, 2) - .5); if (Math.abs(Math.abs(c) - .55) < .018) g = 225; if (Math.abs(c) < .016 && Math.floor(1.6 / (s + .13)) % 2 === 0) g = 235; return g;
    }), .6), 2, 5);
  }
  reg('line-hough-image', {
    title: { en: 'From a picture to lines', zh: '從影像到直線' },
    try: { en: 'Change the number of lines on the road picture. Then restrict the votes to the gradient direction and compare the number of votes cast. Tick “only the supported parts” last.', zh: '在道路影像上改變直線數量。接著把投票限制在梯度方向附近，比較投票總數。最後勾選「只畫有邊緣支持的部分」。' },
    observe: { en: 'Each bright spot in the accumulator is one line. Restricting the angle to ±10° removes almost 90 % of the votes and keeps the main lines; a weaker one may change. The transform returns infinite lines; where a line starts and ends has to be read from the edge pixels afterwards.', zh: '累加器中每個亮點就是一條直線。把角度限制在 ±10° 內可省下將近 90% 的投票，主要的直線依然找得到，較弱的則可能改變。轉換得到的是無限長的直線；起點與終點必須事後再從邊緣像素判斷。' },
    panels: [
      { id: 'im', span: 4, ratio: .75, label: { en: 'Picture with detected lines', zh: '影像與偵測到的直線' }, caption: { en: 'Detected lines.', zh: '偵測到的直線。' } },
      { id: 'e', span: 4, ratio: .75, label: { en: 'Edge map', zh: '邊緣圖' }, caption: { en: 'Canny edges, the only input to the vote.', zh: 'Canny 邊緣，投票唯一的輸入。' } },
      { id: 'ac', span: 4, ratio: .75, label: { en: 'Accumulator', zh: '累加器' }, caption: { en: 'Accumulator, Δθ = 1°, Δρ = 1 px.', zh: '累加器，Δθ = 1°，Δρ = 1 像素。' } }
    ],
    controls: [
      { id: 'img', type: 'image', max: 160, label: { en: 'Image', zh: '影像' }, value: 'road', options: [{ value: 'road', label: { en: 'Road (drawn)', zh: '道路（繪製）' }, make: function () { return road(160, 120); } }, { value: 'scene', label: { en: 'Still life', zh: '靜物' }, make: function () { return CV.test.scene(160, 120); } }, { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(144, 108); } }] },
      { id: 's', type: 'range', label: { en: 'Smoothing σ', zh: '平滑 σ' }, min: .5, max: 3, step: .5, value: 1, unit: ' px' },
      { id: 'hi', type: 'range', label: { en: 'High edge threshold (low = 0.4 ×)', zh: '邊緣高閾值（低閾值為 0.4 倍）' }, min: 2, max: 30, step: 1, value: 9 },
      { id: 'n', type: 'range', label: { en: 'Lines to report', zh: '輸出的直線數' }, min: 1, max: 15, step: 1, value: 6 },
      { id: 'g', type: 'checkbox', label: { en: 'Vote only within ±10° of the gradient', zh: '只在梯度方向 ±10° 內投票' }, value: false },
      { id: 'u', type: 'checkbox', label: { en: 'Draw only the supported parts', zh: '只畫有邊緣支持的部分' }, value: false }
    ],
    readouts: [{ id: 'k', label: { en: 'Edge pixels', zh: '邊緣像素數' }, digits: 4 }, { id: 'v', label: { en: 'Votes cast', zh: '投票總數' } }, { id: 'm', label: { en: 'Strongest cell', zh: '最高票數' } }, { id: 'f', label: { en: 'Weakest reported line', zh: '輸出中最弱的直線' } }],
    draw: function (d) {
      var v = d.v, im = d.image('img'), g = d.memo('g', [im, v.s], function () { return CV.sobel(CV.blur(im, v.s), 1 / 8); }), th = d.memo('th', [g], function () { return CV.thin(g); }), e = d.memo('e', [th, v.hi], function () { return CV.hysteresis(th, .4 * v.hi, v.hi); });
      var P = d.memo('P', [e], function () { var o = []; for (var i = 0; i < e.d.length; i++) { var x = i % e.w, y = (i - x) / e.w; if (e.d[i] && x > 1 && y > 1 && x < e.w - 2 && y < e.h - 2) o.push({ x: x, y: y, a: g.ang.d[i] }); } return o; });
      var h = d.memo('h', [P, v.g], function () { return hough(P, e.w, e.h, 1, 1, v.g ? { win: 10 } : null); }), L = d.memo('L', [h], function () { return P.length ? lines(h, 15, Math.max(8, .15 * h.max), 6, 6) : []; }).slice(0, v.n), p = d.panels.im, fitp = function (p) { var k = Math.min(p.w / e.w, p.h / e.h); return { ctx: p.ctx, w: e.w * k, h: e.h * k, k: k }; }, q = fitp(p);
      D.image(p.ctx, im, 0, 0, q.w, q.h);
      if (v.u) L.forEach(function (l) { P.forEach(function (t) { var da = Math.abs(Math.cos(t.a - l.t * RAD)); if (Math.abs(residual(t, l)) <= 1.2 && da > .94) { p.ctx.fillStyle = MARK; p.ctx.fillRect(t.x * q.k - .5, t.y * q.k - .5, q.k + 1, q.k + 1); } }); }); else L.forEach(function (l) { overlay(q, l, e.w, e.h, MARK, 1.8); });
      q = fitp(d.panels.e); D.image(q.ctx, e, 0, 0, q.w, q.h);
      accPanel(d, d.panels.ac, h, L, -e.w, Math.hypot(e.w, e.h));
      d.out('k', P.length.toLocaleString('en')); d.out('v', h.votes ? h.votes.toLocaleString('en') : '0'); d.out('m', String(P.length ? h.max : 0)); d.out('f', L.length ? { en: L[L.length - 1].v + ' votes', zh: L[L.length - 1].v + ' 票' } : NONE);
    }
  });

  /* ───────────────────────────── 8. circles ───────────────────────────── */
  var KW = 128;
  function darkDiscs() { var c = [[34, 36, 18], [90, 34, 18], [64, 88, 24], [108, 92, 12]]; return CV.test.addNoise(CV.img(KW, KW, function (x, y) { var g = 200; c.forEach(function (k) { g += (50 - 200) * CV.clamp(k[2] - Math.hypot(x - k[0], y - k[1]) + .5, 0, 1); }); return g; }), 5, 6); }
  /* one vote per edge point and cell; cells are 2 × 2 px. side: +1 along the gradient, -1 against it, 0 both, null whole circle */
  function circleVotes(P, r, side) {
    var n = KW / 2, A = CV.img(n, n), stamp = new Int32Array(n * n), votes = 0, max = 0, m = Math.ceil(2 * Math.PI * r), X = new Float64Array(m), Y = new Float64Array(m), j;
    var add = function (x, y, id) { var a = Math.floor((x + .5) / 2), b = Math.floor((y + .5) / 2); if (a < 0 || b < 0 || a >= n || b >= n) return; var i = b * n + a; if (stamp[i] === id) return; stamp[i] = id; if (++A.d[i] > max) max = A.d[i]; votes++; };
    for (j = 0; j < m; j++) { X[j] = r * Math.cos(2 * Math.PI * j / m); Y[j] = r * Math.sin(2 * Math.PI * j / m); }
    P.forEach(function (p, id) { id++; if (side === null) for (var j = 0; j < m; j++) add(p.x + X[j], p.y + Y[j], id); else { if (side >= 0) add(p.x + r * p.c, p.y + r * p.s, id); if (side <= 0) add(p.x - r * p.c, p.y - r * p.s, id); } });
    return { A: A, votes: votes, max: max };
  }
  reg('line-circle', {
    title: { en: 'Find circles by voting for their centres', zh: '讓圓心得票，找出圓形' },
    try: { en: 'Move the radius to 18 px and then to other peaks of the curve on the right. Switch the votes to “along the gradient”, then load the dark discs.', zh: '把半徑移到 18 像素，再移到右側曲線的其他峰值。把投票方式改為「沿梯度方向」，再換成深色圓盤。' },
    observe: { en: 'Only circles of the chosen radius collect their votes in one place. Using the gradient cuts the votes to one or two per edge pixel. With one fixed sign the method finds bright discs but misses dark ones, so vote on both sides unless the polarity is known.', zh: '只有半徑相符的圓，選票才會集中在一處。使用梯度後，每個邊緣像素只需投一或兩票。若固定一個方向，只能找到亮圓盤而漏掉暗圓盤，因此除非已知明暗關係，否則應該往兩側都投票。' },
    panels: [
      { id: 'im', span: 4, ratio: 1, label: { en: 'Image with detected circles', zh: '影像與偵測到的圓' }, caption: { en: 'Circles of the chosen radius with enough votes.', zh: '票數足夠且半徑相符的圓。' } },
      { id: 'ac', span: 4, ratio: 1, label: { en: 'Accumulator over centre positions', zh: '圓心位置的累加器' }, caption: { en: 'Accumulator A(a, b) for this radius, cells of 2 px.', zh: '此半徑的累加器 A(a, b)，格子大小 2 像素。' } },
      { id: 'pr', span: 4, ratio: 1, label: { en: 'Best score for every radius', zh: '各半徑的最高分' }, caption: { en: 'Votes of the best cell, divided by the circumference. Cells are 2 px wide, so rim and inner ring can add up to more than 100 %.', zh: '最佳格子的票數除以圓周長。格子寬 2 像素，外緣與內圈的票可能相加而超過 100%。' } }
    ],
    controls: [
      { id: 'img', type: 'image', upload: false, label: { en: 'Image', zh: '影像' }, value: 'coins', options: [{ value: 'coins', label: { en: 'Bright coins', zh: '亮色硬幣' }, make: function () { return CV.test.coins(KW, KW); } }, { value: 'dark', label: { en: 'Dark discs', zh: '深色圓盤' }, make: darkDiscs }] },
      { id: 'r', type: 'range', label: { en: 'Radius r', zh: '半徑 r' }, min: 6, max: 28, step: 1, value: 14, unit: ' px' },
      { id: 'm', type: 'select', label: { en: 'Votes of each edge pixel', zh: '每個邊緣像素的投票方式' }, value: 'all', options: [{ value: 'all', label: { en: 'Whole circle of centres', zh: '整圈圓心位置' } }, { value: 'both', label: { en: 'Both sides along the gradient', zh: '沿梯度的兩側' } }, { value: 'plus', label: { en: 'Along the gradient (towards bright)', zh: '沿梯度方向（往亮處）' } }] },
      { id: 't', type: 'range', label: { en: 'Votes needed, share of the circumference', zh: '所需票數（占圓周長比例）' }, min: .2, max: .9, step: .05, value: .45 }
    ],
    readouts: [{ id: 'n', label: { en: 'Circles found', zh: '找到的圓' } }, { id: 'm', label: { en: 'Strongest cell', zh: '最高票數' } }, { id: 'v', label: { en: 'Votes cast', zh: '投票總數' } }, { id: 'e', label: { en: 'Edge pixels', zh: '邊緣像素數' } }],
    draw: function (d) {
      var v = d.v, im = d.image('img'), side = { all: null, both: 0, plus: 1 }[v.m];
      var P = d.memo('P', [im], function () { var g = CV.sobel(CV.blur(im, 1), 1 / 8), e = CV.hysteresis(CV.thin(g), 5, 12), o = []; for (var i = 0; i < e.d.length; i++) if (e.d[i]) o.push({ x: i % KW, y: Math.floor(i / KW), c: g.gx.d[i] / g.mag.d[i], s: g.gy.d[i] / g.mag.d[i] }); return o; });
      var h = d.memo('h', [P, v.r, v.m], function () { return circleVotes(P, v.r, side); }), R = d.memo('R', [P, v.m], function () { var x = [], y = []; for (var r = 6; r <= 28; r++) { x.push(r); y.push(circleVotes(P, r, side).max / (2 * Math.PI * r)); } return { x: x, y: y }; });
      var K = CV.peaks(h.A, 3, v.t * 2 * Math.PI * v.r - 1e-6), p = d.panels.im, k = p.w / KW; D.image(p.ctx, im, 0, 0, p.w, p.h);
      K.forEach(function (q) { var x = (2 * q.x + 1) * k, y = (2 * q.y + 1) * k; D.ring(p.ctx, x, y, v.r * k, MARK, 2.4); D.dot(p.ctx, x, y, 3, MARK); });
      p = d.panels.ac; D.image(p.ctx, h.A, 0, 0, p.w, p.h, { min: 0, max: h.max || 1, cmap: 'heat' }); K.forEach(function (q) { D.ring(p.ctx, (2 * q.x + 1) * k, (2 * q.y + 1) * k, 8, MARK, 2); });
      p = d.panels.pr; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [5, 29], ylim: [0, 1.4], xticks: [6, 10, 14, 18, 22, 26], yfmt: function (z) { return Math.round(100 * z) + '%'; }, xlabel: { en: 'radius (px)', zh: '半徑（像素）' }, legend: false, series: [{ type: 'hline', y: v.t, color: d.colors.ink3, dash: true }, { type: 'vline', x: v.r, color: d.colors.c2 }, { type: 'line', x: R.x, y: R.y, color: d.colors.c1 }] });
      d.out('n', String(K.length)); d.out('m', String(h.max)); d.out('v', h.votes.toLocaleString('en')); d.out('e', String(P.length));
    }
  });

  /* ───────────────────────────── 9. generalised Hough transform ───────────────────────────── */
  var TW = 88, SW = 160, SH = 120, NB = 48;
  function leaf(x, y, cx, cy, s, rot) { var dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx) - rot, r = s * (1 + .3 * Math.cos(2 * a + .5) + .2 * Math.sin(3 * a)); return CV.clamp(r - Math.hypot(dx, dy) + .5, 0, 1); }
  function edgesOf(im) { var g = CV.sobel(CV.blur(im, 1), 1 / 8), e = CV.hysteresis(CV.thin(g), 4, 10), o = []; for (var i = 0; i < e.d.length; i++) if (e.d[i]) o.push({ x: i % im.w, y: Math.floor(i / im.w), a: Math.atan2(g.gy.d[i], g.gx.d[i]) }); return { map: e, P: o }; }
  function bin(a) { return ((Math.floor(a / (2 * Math.PI) * NB) % NB) + NB) % NB; }
  var MODEL = null;
  function model() {
    if (MODEL) return MODEL; var c = TW / 2, im = CV.img(TW, TW, function (x, y) { return CV.lerp(70, 205, leaf(x, y, c, c, 24, 0)); }), e = edgesOf(im), T = []; for (var i = 0; i < NB; i++) T.push([]);
    e.P.forEach(function (p) { p.b = bin(p.a); T[p.b].push([c - p.x, c - p.y]); }); return MODEL = { im: im, P: e.P, T: T, c: c };
  }
  function sceneWith(x0, y0, rot, occ, clut) {
    var r = CV.rng(12), K = []; for (var i = 0; i < clut; i++) K.push([r.range(8, SW - 8), r.range(8, SH - 8), r.range(4, 11), r.range(0, 3.14), r() < .5 ? 205 : 25, r() < .5]);
    return CV.test.addNoise(CV.img(SW, SH, function (x, y) {
      var g = 70; K.forEach(function (k) { var dx = x - k[0], dy = y - k[1], a = dx * Math.cos(k[3]) + dy * Math.sin(k[3]), b = -dx * Math.sin(k[3]) + dy * Math.cos(k[3]); if (k[5] ? Math.hypot(dx, dy) < k[2] : Math.abs(a) < k[2] && Math.abs(b) < .5 * k[2]) g = k[4]; });
      g = CV.lerp(g, 205, leaf(x, y, x0, y0, 24, rot)); if (occ && x > x0 + 34 - 68 * occ && x < x0 + 40 && Math.abs(y - y0) < 40) g = 120; return g;
    }), 3, 9);
  }
  reg('line-ght', {
    title: { en: 'Detect a shape that has no equation', zh: '偵測沒有方程式的形狀' },
    try: { en: 'Drag the handle around the model outline and watch which outline points share a table row. Then raise the occlusion, and finally rotate the object with the rotation search switched off and on.', zh: '沿著模型輪廓拖曳控制點，觀察哪些輪廓點共用表格的同一列。接著提高遮擋比例，最後旋轉物體，並比較關閉與開啟旋轉搜尋的結果。' },
    observe: { en: 'Outline points with the same gradient direction share one row, so a scene edge votes once for each of them. The peak shrinks with occlusion but stays in place. After a rotation of 40° the plain table fails; searching over rotation recovers the object and costs about 36 times as many votes.', zh: '梯度方向相同的輪廓點共用一列，因此場景中的一個邊緣點會為其中每一項各投一票。遮擋會讓峰值降低，但位置不變。旋轉 40° 之後，原本的表格就失效；加入旋轉搜尋可以找回物體，投票數則變成約 36 倍。' },
    panels: [
      { id: 'mo', span: 3, ratio: 1, label: { en: 'Model with reference point', zh: '模型與參考點' }, caption: { en: 'Model. Arrows: all displacements stored in the selected row.', zh: '模型。箭頭：所選那一列儲存的所有位移。' } },
      { id: 'sc', span: 5, ratio: SH / SW, label: { en: 'Scene', zh: '場景' }, caption: { en: 'Scene with clutter. Yellow: model outline drawn at the detected position.', zh: '有雜物的場景。黃色：在偵測位置畫出的模型輪廓。' } },
      { id: 'ac', span: 4, ratio: SH / SW, label: { en: 'Accumulator over the reference point', zh: '參考點位置的累加器' }, caption: { en: 'Accumulator over the reference point, cells of 2 px, best rotation.', zh: '參考點位置的累加器，格子 2 像素，取最佳旋轉。' } }
    ],
    points: [{ id: 'e', panel: 'mo', x: .2, y: .45, color: 'c2', step: .02, label: { en: 'Selected outline point', zh: '所選的輪廓點' }, snap: function (x, y) { var b = null, m = 1e9; model().P.forEach(function (p) { var q = Math.hypot((p.x + .5) / TW - x, (p.y + .5) / TW - y); if (q < m) { m = q; b = p; } }); return [(b.x + .5) / TW, (b.y + .5) / TW]; } },
      { id: 'o', panel: 'sc', x: .62, y: .5, color: 'c3', step: .01, bounds: [.25, .3, .75, .7], label: { en: 'Position of the object', zh: '物體的位置' } }],
    controls: [
      { id: 'occ', type: 'range', label: { en: 'Occlusion (covered width)', zh: '遮擋（遮住的寬度）' }, min: 0, max: .8, step: .1, value: 0, format: function (z) { return Math.round(100 * z) + ' %'; } },
      { id: 'cl', type: 'range', label: { en: 'Clutter objects', zh: '雜物數量' }, min: 0, max: 40, step: 5, value: 20 },
      { id: 'rot', type: 'range', label: { en: 'Rotation of the object', zh: '物體的旋轉' }, min: 0, max: 180, step: 10, value: 0, unit: '°' },
      { id: 's', type: 'checkbox', label: { en: 'Search over 36 rotations', zh: '搜尋 36 個旋轉角度' }, value: false }
    ],
    readouts: [{ id: 'row', label: { en: 'Selected row: direction, entries', zh: '所選列：方向、項目數' } }, { id: 'm', label: { en: 'Peak votes', zh: '峰值票數' } }, { id: 'v', label: { en: 'Votes cast', zh: '投票總數' } }, { id: 'er', label: { en: 'Position error', zh: '位置誤差' } }, { id: 'ro', label: { en: 'Rotation found', zh: '找到的旋轉' } }],
    init: function (d) { var q = d.def.points[0].snap(.2, .45); d.pts.e.x = q[0]; d.pts.e.y = q[1]; },
    draw: function (d) {
      var v = d.v, M = model(), x0 = Math.round(d.pts.o.x * SW), y0 = Math.round(d.pts.o.y * SH), im = d.memo('im', [x0, y0, v.rot, v.occ, v.cl], function () { return sceneWith(x0, y0, v.rot * RAD, v.occ, v.cl); }), E = d.memo('E', [im], function () { return edgesOf(im); });
      var H = d.memo('H', [E, v.s], function () {
        var w = SW / 2, h = SH / 2, best = null, votes = 0;
        for (var q = 0; q < (v.s ? 36 : 1); q++) {
          var t = q * 10 * RAD, c = Math.cos(t), s = Math.sin(t), A = CV.img(w, h);
          E.P.forEach(function (p) { var L = M.T[bin(p.a - t)]; for (var i = 0; i < L.length; i++) { var a = Math.floor((p.x + c * L[i][0] - s * L[i][1] + .5) / 2), b = Math.floor((p.y + s * L[i][0] + c * L[i][1] + .5) / 2); votes++; if (a >= 0 && b >= 0 && a < w && b < h) A.d[b * w + a]++; } });
          var B = CV.img(w, h, function (x, y) { return A.d[y * w + x] + (CV.at(A, x - 1, y, 'zero') + CV.at(A, x + 1, y, 'zero') + CV.at(A, x, y - 1, 'zero') + CV.at(A, x, y + 1, 'zero')) / 2; }), m = 0, at = 0;     // each vote also counts half in the four neighbouring cells
          for (var i = 0; i < B.d.length; i++) if (B.d[i] > m) { m = B.d[i]; at = i; }
          if (!best || m > best.m) best = { m: m, x: 2 * (at % w) + .5, y: 2 * Math.floor(at / w) + .5, A: B, q: q };
        }
        best.votes = votes; return best;
      });
      var p = d.panels.mo, c = p.ctx, k = p.w / TW, sel = M.P[0], q = 1e9; D.image(c, M.im, 0, 0, p.w, p.h); M.P.forEach(function (e) { var z = Math.hypot((e.x + .5) / TW - d.pts.e.x, (e.y + .5) / TW - d.pts.e.y); if (z < q) { q = z; sel = e; } });
      M.P.forEach(function (e) { if (e.b === sel.b) { var a = [(e.x + .5) * k, (e.y + .5) * k], b = [(M.c + .5) * k, (M.c + .5) * k]; D.arrow(c, a[0], a[1], b[0], b[1], CASE, 3.4); D.arrow(c, a[0], a[1], b[0], b[1], MARK2, 1.6); D.dot(c, a[0], a[1], 3, MARK2); } });
      D.dot(c, (M.c + .5) * k, (M.c + .5) * k, 4.5, MARK); var g = [(sel.x + .5) * k, (sel.y + .5) * k]; D.arrow(c, g[0], g[1], g[0] + 26 * Math.cos(sel.a), g[1] + 26 * Math.sin(sel.a), MARK3, 2.6);
      p = d.panels.sc; c = p.ctx; k = p.w / SW; D.image(c, im, 0, 0, p.w, p.h); var t = H.q * 10 * RAD, co = Math.cos(t), si = Math.sin(t);
      M.P.forEach(function (e) { var dx = e.x - M.c, dy = e.y - M.c; D.dot(c, (H.x + co * dx - si * dy + .5) * k, (H.y + si * dx + co * dy + .5) * k, 1.5, MARK, false); }); D.dot(c, (H.x + .5) * k, (H.y + .5) * k, 4, MARK);
      p = d.panels.ac; D.image(p.ctx, H.A, 0, 0, p.w, p.h, { min: 0, max: H.m || 1, cmap: 'heat' }); D.ring(p.ctx, (H.x + .5) * p.w / SW, (H.y + .5) * p.w / SW, 9, MARK, 2);
      d.out('row', Math.round(((sel.a / RAD) + 360) % 360) + '°, ' + M.T[sel.b].length); d.out('m', String(H.m)); d.out('v', H.votes.toLocaleString('en')); d.out('er', CV.fix(Math.hypot(H.x - x0, H.y - y0), 1) + ' px'); d.out('ro', v.s ? H.q * 10 + '°' : { en: 'not searched', zh: '未搜尋' });
    }
  });
})();
