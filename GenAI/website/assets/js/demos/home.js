/* Home page: a diffusion model run backwards on points in the plane, with the exact score. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw;
  var N = 700, T = 60, HOT = 14, COLD = .012;      // particles, steps, first and last ratio of noise to signal

  /* A data set is a set of centres; the data distribution puts a small Gaussian on each. Unit: about one standard deviation. */
  function fit(p, width) {                         // centre, then scale to the given half width
    var x = p.map(function (q) { return q[0]; }), y = p.map(function (q) { return q[1]; });
    var x0 = Math.min.apply(0, x), x1 = Math.max.apply(0, x), y0 = Math.min.apply(0, y), y1 = Math.max.apply(0, y), k = 2 * width / (x1 - x0);
    return p.map(function (q) { return [(q[0] - (x0 + x1) / 2) * k, (q[1] - (y0 + y1) / 2) * k]; });
  }
  var DATA = {
    word: function () {                            // G E N A I as strokes, one centre every .055 units
      var p = [], i;
      function line(x0, y0, x1, y1) { var n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / .055)); for (var j = 0; j <= n; j++) p.push([x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n]); }
      for (i = 0; i <= 44; i++) { var t = (45 + 315 * i / 44) * Math.PI / 180; p.push([.5 + .48 * Math.cos(t), .7 + .7 * Math.sin(t)]); }
      line(.98, .7, .55, .7);
      line(1.35, 0, 1.35, 1.4); line(1.35, 1.4, 2.05, 1.4); line(1.35, .72, 1.95, .72); line(1.35, 0, 2.05, 0);
      line(2.45, 0, 2.45, 1.4); line(2.45, 1.4, 3.3, 0); line(3.3, 0, 3.3, 1.4);
      line(4.0, 0, 4.5, 1.4); line(4.5, 1.4, 5.0, 0); line(4.18, .5, 4.82, .5);
      line(5.45, 0, 5.45, 1.4);
      return { c: fit(p, 2.3), s: .02 };
    },
    spiral: function () {
      var p = [], i, a; for (i = 0; i < 90; i++) { a = 1.6 + 11 * Math.sqrt(i / 89); p.push([a * Math.cos(a), a * Math.sin(a)]); }
      return { c: fit(p, 1.15), s: .02 };
    },
    clusters: function () {
      var p = [], i; for (i = 0; i < 8; i++) p.push([2.2 * Math.cos(i * Math.PI / 4), .95 * Math.sin(i * Math.PI / 4)]);
      return { c: p, s: .08 };
    }
  };
  function angle(k) { return Math.atan(HOT * Math.pow(COLD / HOT, k / T)); }   // signal cos(a), noise sin(a)
  /* E[noise | x] for the mixture after noising: x = cos(a) x0 + sin(a) noise. This is what a trained network approximates. */
  function noiseAt(x, y, a, S) {
    var A = Math.cos(a), B = Math.sin(a), v = A * A * S.s * S.s + B * B, c = S.c, m = 1e9, i, dx, dy, q, w, W = 0, ex = 0, ey = 0;
    for (i = 0; i < c.length; i++) { dx = x - A * c[i][0]; dy = y - A * c[i][1]; q = dx * dx + dy * dy; if (q < m) m = q; }
    for (i = 0; i < c.length; i++) { dx = x - A * c[i][0]; dy = y - A * c[i][1]; w = Math.exp((m - dx * dx - dy * dy) / (2 * v)); W += w; ex += w * dx; ey += w * dy; }
    return [B * ex / W / v, B * ey / W / v];
  }
  function run(S, seed) {                          // DDIM: deterministic steps from noise to data
    var g = CV.rng(seed), path = [], i, k, x, y, a, b, e, X, Y;
    for (k = 0; k <= T; k++) path.push(new Float32Array(2 * N));
    for (i = 0; i < N; i++) {
      x = g.normal(0, 1); y = g.normal(0, 1); path[0][2 * i] = x; path[0][2 * i + 1] = y;
      for (k = 0; k < T; k++) {
        a = angle(k); b = angle(k + 1); e = noiseAt(x, y, a, S);
        X = (x - Math.sin(a) * e[0]) / Math.cos(a); Y = (y - Math.sin(a) * e[1]) / Math.cos(a);
        x = Math.cos(b) * X + Math.sin(b) * e[0]; y = Math.cos(b) * Y + Math.sin(b) * e[1];
        path[k + 1][2 * i] = x; path[k + 1][2 * i + 1] = y;
      }
    }
    return path;
  }

  CV.demo.register('home-diffusion', {
    title: { en: 'From noise to data', zh: '從雜訊到資料' },
    try: { en: 'Press Play, or drag the step slider back and forth. Then draw new noise.', zh: '按「播放」，或來回拖曳步數滑桿，再換一組新的雜訊。' },
    observe: { en: 'Every run starts from different random points and ends on the same shape: the model has learnt where data lie, not one fixed picture. Here the ideal denoiser is computed exactly from the shape; a real model has to learn it from examples.', zh: '每次都從不同的隨機點出發，最後都落在同一個形狀上：模型學到的是資料分布在哪裡，不是某一張固定的圖。這裡的理想去噪器直接由形狀精確算出；真正的模型則必須從範例中學習。' },
    panels: [{ id: 'p', span: 12, height: function (w) { return Math.max(210, w * .4); }, label: { en: 'Points moving from random noise to a shape', zh: '點從隨機雜訊逐步移動成一個形狀' } }],
    controls: [
      { id: 'play', type: 'button', primary: true, label: { en: 'Play', zh: '播放' }, onClick: function (d) {
        if (d.running()) { d.stop(); return; }
        if (d.v.k >= T) d.set('k', 0);
        d.every(50, function () { d.set('k', Math.min(T, d.v.k + 1)); return d.v.k < T; });
      } },
      { id: 'k', type: 'range', label: { en: 'Denoising step', zh: '去噪步數' }, min: 0, max: T, step: 1, value: 46 },
      { id: 'set', type: 'select', label: { en: 'Data', zh: '資料' }, value: 'word', options: [
        { value: 'word', label: { en: 'Letters', zh: '字母' } }, { value: 'spiral', label: { en: 'Spiral', zh: '螺旋' } }, { value: 'clusters', label: { en: 'Eight clusters', zh: '八個群集' } }] },
      { id: 'trail', type: 'checkbox', label: { en: 'Show paths', zh: '顯示路徑' }, value: true },
      { id: 'again', type: 'button', label: { en: 'New noise', zh: '新的雜訊' }, onClick: function (d) { d.state.seed = (d.state.seed || 1) + 1; d.redraw(); } }
    ],
    readouts: [{ id: 'sig', label: { en: 'Signal weight', zh: '訊號權重' } }, { id: 'noi', label: { en: 'Noise weight', zh: '雜訊權重' } }],
    draw: function (d) {
      var P = d.panels.p, c = P.ctx, C = d.colors, seed = d.state.seed || 1, k = d.v.k, i, j;
      var S = d.memo('data', [d.v.set], function () { return DATA[d.v.set](); });
      var path = d.memo('path', [S, seed], function () { return run(S, seed); });
      var u = Math.min(P.w / 5.6, P.h / 3.1), q = path[k], from = Math.max(0, k - 12);
      function X(v) { return P.w / 2 + v * u; } function Y(v) { return P.h / 2 - v * u; }
      if (d.v.trail) {
        c.strokeStyle = C.c1; c.lineWidth = 1; c.globalAlpha = d.dark ? .3 : .22; c.beginPath();
        for (i = 0; i < N; i += 2) for (j = from; j <= k; j++) c[j === from ? 'moveTo' : 'lineTo'](X(path[j][2 * i]), Y(path[j][2 * i + 1]));
        c.stroke(); c.globalAlpha = 1;
      }
      c.fillStyle = C.c1; var r = P.w < 480 ? 1.5 : 2.1;
      for (i = 0; i < N; i++) { c.beginPath(); c.arc(X(q[2 * i]), Y(q[2 * i + 1]), r, 0, 7); c.fill(); }
      d.out('sig', CV.fix(Math.cos(angle(k)), 2)); d.out('noi', CV.fix(Math.sin(angle(k)), 2));
    }
  });
})();
