/* Home page: one picture read in six ways side by side, and the resume link. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw;
  var BANDS = [
    { en: 'Numbers', zh: '數字' }, { en: 'Brightness', zh: '亮度' }, { en: 'Gradient', zh: '梯度' },
    { en: 'Edges', zh: '邊緣' }, { en: 'Corners', zh: '角點' }, { en: 'Regions', zh: '區域' }
  ];
  var N = BANDS.length, STRIP = 26;               // STRIP: height of the band names above the picture

  /* A bay: x runs from 0 to 2, y from 0 (top) to 1. Each pixel is the mean of its four corner samples. */
  function bay(w, h) {
    var W = w + 1, s = new Array(W * (h + 1));
    for (var j = 0; j <= h; j++) for (var i = 0; i <= w; i++) s[j * W + i] = colour(i / w * 2, j / h);
    return CV.rgb(w, h, function (x, y) {
      var k = y * W + x, a = s[k], b = s[k + 1], c = s[k + W], d = s[k + W + 1];
      return [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4];
    });
  }
  function lit(c, t) { return [c[0] * t, c[1] * t, c[2] * t]; }
  function colour(x, y) {
    var c = [146 + 84 * y, 190 + 38 * y, 226 + 8 * y], t, u, v, r;                              // sky
    if (y > .3 && y > .36 + .05 * Math.sin(x * 4 + 1) + .02 * Math.sin(x * 11)) c = [126, 152, 170];   // hills
    if (y > .56) { t = Math.sin(y * 120 + 5 * Math.sin(x * 7)) * (y - .5) * 14; c = [40 + t, 106 + t, 142 + t]; }   // sea
    if (x < .7) {                                                                                // rock and lighthouse
      if (y > .4 && y > .66 - .22 * Math.exp(-Math.pow((x - .333) / .2, 4)) + .012 * Math.sin(x * 37) && x < .56 + .22 * (y - .6)) c = lit([112, 102, 88], 1.1 - .5 * x);
      u = Math.abs(x - .333); v = (x - .333) / (.047 + .035 * (y - .14));
      if (y > .15 && y < .5 && v > -1 && v < 1) c = lit(Math.floor((y - .15) / .07) % 2 ? [196, 58, 44] : [240, 236, 226], .91 - .19 * v);
      if (y > .09 && y <= .15 && u < .04) c = u < .026 && y > .1 ? [252, 226, 130] : [52, 56, 62];
      if (y > .05 && y <= .09 && u < 1.05 * (y - .05)) c = [150, 42, 34];
      if (y > .145 && y < .162 && u < .068) c = [52, 56, 62];
    }
    if (x > .6 && x < .88 && y < .5) {                                                           // balloon
      u = (x - .74) / .125; v = (y - .235) / .15; r = u * u + v * v;
      if (r < 1) { t = Math.asin(u / Math.sqrt(1 - v * v)); c = lit(Math.floor((t + 1.5708) / 3.1416 * 5) % 2 ? [246, 222, 150] : [214, 96, 48], .62 + .5 * Math.max(0, -.45 * u - .45 * v + .75 * Math.sqrt(1 - r))); }
      if (y > .43 && y < .48 && Math.abs(x - .74) < .026) c = [112, 74, 44];
      if (y > .37 && y <= .43 && r >= 1 && Math.abs(Math.abs(x - .74) - .026 - (.43 - y) * .5) < .004) c = [70, 60, 54];
    }
    if (x > .9 && x < 1.38 && y > .2 && y < .8) {                                                // sailing boat
      if (Math.abs(x - 1.09) < .006 && y < .7) c = [70, 50, 38];
      if (x > 1.105 && y > .24 && y < .64 && x < 1.105 + .5 * (y - .24)) c = [246, 244, 236];
      if (x < 1.075 && y > .3 && y < .64 && x > 1.075 - .34 * (y - .3)) c = [222, 206, 178];
      if (y > .69 && y < .79 && x > .92 + (y - .69) * .7 && x < 1.36 - (y - .69) * .9) c = y < .715 ? [238, 234, 224] : [150, 46, 38];
    }
    if (x > 1.42) {                                                                              // quay and houses
      if (y > .76) c = y < .785 ? [204, 196, 180] : [142, 134, 122];
      else { c = house(c, x, y, 1.46, .43, [226, 178, 96], [150, 70, 48]); c = house(c, x, y, 1.7, .31, [208, 216, 208], [84, 92, 104]); }
    }
    return c;
  }
  function house(c, x, y, x0, top, wall, tile) {
    var a = (x - x0) / .24; if (a < -.06 || a > 1.06) return c;
    if (y <= top + .01) return y > top - .13 * (1 - Math.abs(2 * a - 1)) ? tile : c;
    if (a < 0 || a > 1) return c;
    var col = Math.floor(a * 3), f = a * 3 - col, r = (y - top - .05) / .13, g = r - Math.floor(r);
    if (col === 1 && y > .63) return f > .22 && f < .78 ? [96, 58, 40] : wall;
    return r > 0 && y < .66 && f > .27 && f < .73 && g > .1 && g < .72 ? [58, 74, 92] : wall;
  }

  /* ── the readings, each computed from the picture ── */
  function rgb(hex) { return [1, 3, 5].map(function (k) { return parseInt(hex.substr(k, 2), 16); }); }
  function gradientPicture(q, paper, dark) {      // hue: direction of the gradient; strength: its magnitude
    var hue = [], z = CV.rgb(q.mag.w, q.mag.h, function () { return paper; }), i;
    for (i = 0; i < 360; i++) hue.push(CV.hsv2rgb(i, dark ? .6 : .85, dark ? .98 : .76));
    for (i = 0; i < z.r.length; i++) {
      var a = Math.min(1, q.mag.d[i] / 16), c = hue[Math.floor(q.ang.d[i] * 180 / Math.PI + 720) % 360];
      z.r[i] += (c[0] - z.r[i]) * a; z.g[i] += (c[1] - z.g[i]) * a; z.b[i] += (c[2] - z.b[i]) * a;
    }
    return z;
  }
  /* k-means on the three colour values, then every connected piece becomes a region;
     pieces under 0.05 % of the picture join the piece before them */
  function regions(im, k) {
    var w = im.w, h = im.h, n = w * h, s = im, rng = CV.rng(4), C = [], i, j, q, best, d, e;
    function near(p) { best = 0; e = 1e9; for (var j = 0; j < C.length; j++) { var a = s.r[p] - C[j][0], b = s.g[p] - C[j][1], c = s.b[p] - C[j][2], d = a * a + b * b + c * c; if (d < e) { e = d; best = j; } } return best; }
    C.push([s.r[0], s.g[0], s.b[0]]);             // first centres: spread out, seeded
    while (C.length < k) { var far = 0, m = -1; for (i = 0; i < 400; i++) { q = rng.int(0, n - 1); near(q); if (e > m) { m = e; far = q; } } C.push([s.r[far], s.g[far], s.b[far]]); }
    for (var it = 0; it < 8; it++) {
      var sum = C.map(function () { return [0, 0, 0, 0]; });
      for (i = 0; i < n; i += 11) { q = sum[near(i)]; q[0] += s.r[i]; q[1] += s.g[i]; q[2] += s.b[i]; q[3]++; }
      C = C.map(function (c, j) { q = sum[j]; return q[3] ? [q[0] / q[3], q[1] / q[3], q[2] / q[3]] : c; });
    }
    var lab = new Uint8Array(n), id = new Int32Array(n).fill(-1), st = new Int32Array(n), mean = [], min = n / 2000;
    for (i = 0; i < n; i++) lab[i] = near(i);
    for (i = 0; i < n; i++) if (id[i] < 0) {
      var top = 1, len = 1, r = mean.length, a = [0, 0, 0]; st[0] = i; id[i] = r;
      for (j = 0; j < len; j++) {
        var p = st[j], x = p % w; a[0] += im.r[p]; a[1] += im.g[p]; a[2] += im.b[p];
        if (x && id[p - 1] < 0 && lab[p - 1] === lab[i]) { id[p - 1] = r; st[len++] = p - 1; }
        if (x < w - 1 && id[p + 1] < 0 && lab[p + 1] === lab[i]) { id[p + 1] = r; st[len++] = p + 1; }
        if (p >= w && id[p - w] < 0 && lab[p - w] === lab[i]) { id[p - w] = r; st[len++] = p - w; }
        if (p < n - w && id[p + w] < 0 && lab[p + w] === lab[i]) { id[p + w] = r; st[len++] = p + w; }
      }
      if (len < min && i) { q = i % w ? id[i - 1] : id[i - w]; for (j = 0; j < len; j++) id[st[j]] = q; mean.push(null); }
      else mean.push([a[0] / len, a[1] / len, a[2] / len]);
    }
    return CV.rgb(w, h, function (x, y) { return mean[id[y * w + x]]; });
  }
  /* mean brightness of the picture inside each cell of a coarse grid */
  function coarse(g, c, cols, rows) {
    return CV.img(cols, rows, function (i, j) {
      var x0 = Math.floor(c.x + i * c.w / cols), x1 = Math.max(x0 + 1, Math.floor(c.x + (i + 1) * c.w / cols)), y0 = Math.floor(c.y + j * c.h / rows), y1 = Math.max(y0 + 1, Math.floor(c.y + (j + 1) * c.h / rows)), s = 0, n = 0;
      for (var y = y0; y < y1 && y < g.h; y++) for (var x = x0; x < x1 && x < g.w; x++) { s += g.d[y * g.w + x]; n++; }
      return n ? s / n : 0;
    });
  }

  /* ── layout: one line on wide screens; on phones the picture breaks into two lines, like text ──
     A boundary is a position t in 0..1 along the whole picture, kept in d.state.t. */
  var GAP = .035;
  function lines(w) { return w < 600 ? 2 : 1; }
  function handleAt(d, i) {
    var n = lines(d.panels.im.w), t = d.state.t[i] * n, r = Math.min(n - 1, Math.floor(t + 1e-9)), h = d.panels.im.h / n;
    return { x: CV.clamp(t - r, .005, .995), y: (r * h + STRIP + (h - STRIP) / 2) / d.panels.im.h };
  }
  function boundary(i) {
    return {
      id: 'b' + i, panel: 'im', x: i / N, y: .5, step: .01, color: 'accent',
      label: { en: 'Boundary between ' + BANDS[i - 1].en + ' and ' + BANDS[i].en, zh: '「' + BANDS[i - 1].zh + '」與「' + BANDS[i].zh + '」的分界' },
      snap: function (x, y, d) {
        var n = lines(d.panels.im.w), r = Math.min(n - 1, Math.floor(y * n)), t = d.state.t, j;
        if (r < n - 1 && x > .996) { r++; x = .005; } else if (r > 0 && x < .004) { r--; x = .995; }     // past the end of a line
        t[i] = CV.clamp((r + x) / n, i * GAP, 1 - (N - i) * GAP);
        for (j = i + 1; j < N; j++) t[j] = Math.max(t[j], t[j - 1] + GAP);                                // push the others along
        for (j = i - 1; j > 0; j--) t[j] = Math.min(t[j], t[j + 1] - GAP);
        var p = handleAt(d, i); return [p.x, p.y];
      },
      onMove: function (d) { arrange(d); }
    };
  }
  function arrange(d) { for (var i = 1; i < N; i++) d.set('b' + i, handleAt(d, i)); }

  CV.demo.register('home-bands', {
    title: { en: 'One picture, six readings', zh: '一張影像，六種解讀' },
    try: { en: 'Drag a boundary to widen a band, or open a picture of your own; its middle part is shown.', zh: '拖曳分界線可以改變各段的寬度，也可以開啟自己的影像（顯示中間的部分）。' },
    observe: { en: 'All six bands are computed on this page from the same pixels. None of them says what the objects are; recognising them is the subject of chapters 9 to 12.', zh: '六段都是在這個頁面上，由同一組像素計算出來的。沒有任何一段說得出畫面裡是什麼物體；如何辨識物體，是第 9 到 12 章的主題。' },
    panels: [{ id: 'im', span: 12, height: function (w) { var n = lines(w); return n * (STRIP + w * n * .41); }, label: { en: 'One picture in six bands: numbers, brightness, gradient, edges, corners, regions', zh: '同一張影像分成六段：數字、亮度、梯度、邊緣、角點、區域' } }],
    points: [1, 2, 3, 4, 5].map(boundary),
    controls: [{ id: 'img', type: 'image', label: { en: 'Picture', zh: '影像' }, value: 'bay', max: 200, color: true, options: [
      { value: 'bay', label: { en: 'Bay', zh: '海灣' }, make: function () { return bay(272, 136); } },
      { value: 'table', label: { en: 'Objects on a table', zh: '桌上的物品' }, make: function () { return CV.test.sceneRGB(152, 114); } }] }],
    init: function (d) { d.state.t = BANDS.map(function (b, i) { return i / N; }); },
    draw: function (d) {
      var P = d.panels.im, ctx = P.ctx, C = d.colors, W = P.w, n = lines(W), lineH = P.h / n, H = lineH - STRIP, L = W * n, i, j, b, r;
      if (d.state.w !== W) { d.state.w = W; arrange(d); }
      var im = d.image('img'), g = d.memo('g', [im], function () { return CV.gray(im); });
      var q = d.memo('q', [g], function () { return CV.sobel(CV.blur(g, 1), 1 / 8); });
      /* the part c of the picture that fills the frame, k screen pixels per picture pixel */
      var k = Math.max(L / im.w, H / im.h), c = { w: L / k, h: H / k };
      c.x = (im.w - c.w) / 2; c.y = (im.h - c.h) * (d.v.img === 'bay' ? .15 : .5);
      function show(canvas, smooth) { ctx.imageSmoothingEnabled = smooth; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(canvas, c.x, c.y, c.w, c.h, 0, 0, L, H); }
      function grey() { show(d.memo('grey', [g], function () { return D.toCanvas(g); }), true); }
      /* every painter works in picture coordinates: x from 0 to L, y from 0 to H */
      var paint = [
        function (x0, x1) {
          var cols = n * Math.round(W / 27), rows = Math.round(H / 21), cw = L / cols, ch = H / rows, m = d.memo('cells', [g, cols, rows, c.y], function () { return coarse(g, c, cols, rows); });
          var base = d.dark ? 24 : 252; ctx.font = '12px ' + C.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          for (i = Math.floor(x0 / cw); i < cols && i * cw < x1; i++) for (j = 0; j < rows; j++) {
            var v = m.d[j * cols + i], t = Math.min(1, ((i + .5) * cw - x0) / (x1 - x0)), al = .12 + .83 * t, z = Math.round(v);       // the grey itself fades in
            ctx.fillStyle = 'rgb(' + z + ' ' + z + ' ' + z + ' / ' + al + ')'; ctx.fillRect(i * cw, j * ch, cw, ch);
            if ((i + 1) * cw > x1 + 3) continue;                             // no half numbers at the boundary
            ctx.fillStyle = CV.lerp(base, v, al) > 118 ? '#12181c' : '#f4f7f8'; ctx.fillText(z, (i + .5) * cw, (j + .5) * ch + 1);
          }
        },
        grey,
        function () { show(d.memo('grad', [q, d.dark], function () { return D.toCanvas(gradientPicture(q, rgb(C.paper), d.dark)); }), true); },
        function () {
          show(d.memo('edges', [q, d.dark], function () {
            var a = rgb(C.paper), z = rgb(C.ink);
            return D.toCanvas(CV.hysteresis(CV.thin(q), 2, 5), { cmap: function (t) { return t > .5 ? z : a; } });
          }), false);
        },
        function () {
          var f = d.memo('corners', [q], function () { var R = CV.harris(CV.tensor(q, { sigma: 1.5 }), .05); return CV.peaks(R, 3, .01 * CV.stats(R).max); });
          ctx.globalAlpha = .4; grey(); ctx.globalAlpha = 1;
          f.forEach(function (o) { D.dot(ctx, (o.x + .5 - c.x) * k, (o.y + .5 - c.y) * k, 3.6, C.c2, C.paper); });
        },
        function () { show(d.memo('regions', [im], function () { return D.toCanvas(regions(im, 11)); }), false); }
      ];
      /* a new picture is worked out over two frames: corners and regions follow in the second */
      if (d.state.im !== im) { d.state.im = im; paint[4] = paint[5] = grey; d.redraw(); }
      var at = d.state.t.map(function (t) { return t * L; }).concat(L);
      for (r = 0; r < n; r++) for (b = 0; b < N; b++) {
        var x0 = Math.max(at[b], r * W), x1 = Math.min(at[b + 1], (r + 1) * W); if (x1 - x0 < 1) continue;
        ctx.save(); ctx.translate(-r * W, r * lineH + STRIP);
        ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, H); ctx.clip(); paint[b](at[b], at[b + 1]); ctx.restore();
        if (x0 > r * W) D.line(ctx, x0, 0, x0, H, C.paper, 3);
        ctx.font = '600 14px ' + C.font; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.ink;
        var name = d.t(BANDS[b]); if (ctx.measureText(name).width + 4 < x1 - x0) ctx.fillText(name, x0 + (x0 > r * W ? 2 : 0), -9);
        ctx.restore();
      }
    }
  });

  /* ── resume link: the first page, in lecture order, that is not marked as complete ── */
  if (typeof document === 'undefined') return;          // tools/check.mjs stops here
  var S = window.CVSite, link = document.getElementById('resume');
  function resume() {
    var done = S.done(), all = S.pages.filter(function (p) { return p.kind !== 'home'; }), next = all.filter(function (p) { return done.indexOf(p.id) < 0; })[0], any = all.some(function (p) { return done.indexOf(p.id) >= 0; });
    if (!next) { link.href = '#map'; link.innerHTML = S.bi('All pages completed: back to the course map', '全部頁面都已完成：回到課程地圖'); return; }
    var hw = next.kind === 'assignment', en = (hw ? 'HW' : 'Chapter ') + next.no + ', ' + next.en, zh = (hw ? 'HW' + next.no : '第 ' + next.no + ' 章') + '「' + next.zh + '」';
    link.href = S.base + next.path; link.innerHTML = S.bi((any ? 'Continue: ' : 'Start: ') + en, (any ? '繼續：' : '開始：') + zh);
  }
  if (S && link) {
    resume(); document.addEventListener('cv:progress', resume);
    addEventListener('pageshow', function (e) { if (e.persisted) document.dispatchEvent(new CustomEvent('cv:progress')); });    // back button: marks may have changed
  }
})();
