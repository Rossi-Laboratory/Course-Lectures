/* Chapter 9, 3D Visual Effects: interactive figures.
   Every picture, curve and count is computed here while the page is open. Scenes are small and synthetic, so the
   true depth and the true hidden background are known and can be compared with the estimate.
   Pattern used below: first the mathematics as plain functions, then the demo that draws it. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, M = CV.vfx = {};     // CV.vfx: the mathematics, open to test scripts
  function log10(x) { return Math.log(x) / Math.LN10; }
  function range(a, b, n) { var o = []; for (var i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; }
  function pow10(v) { var x = Math.pow(10, v); return x >= 1e4 || x < 1e-3 ? '1e' + Math.round(v) : String(+x.toPrecision(2)); }
  function len(m) { return m < .01 ? CV.fmt(m * 1000, 2) + ' mm' : m < 1 ? CV.fmt(m * 100, 3) + ' cm' : CV.fmt(m, 3) + ' m'; }
  function si(x, unit) { var u = [[1e18, 'E'], [1e15, 'P'], [1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k']]; for (var i = 0; i < u.length; i++) if (x >= u[i][0]) return CV.fmt(x / u[i][0], 3) + ' ' + u[i][1] + unit; return CV.fmt(x, 3) + ' ' + unit; }
  function box(c, x, y, w, h, fill, stroke, lw) { if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.strokeRect(x, y, w, h); } }

  /* ───────────────────────────── 1. disparity, depth and the error interval ───────────────────────────── */
  M.stereo = function (Z, B, f, e) { var d = f * B / Z; return { d: d, dz: Z * Z * e / (f * B), near: f * B / (d + e), far: d > e ? f * B / (d - e) : Infinity }; };
  reg('vfx-stereo', {
    title: { en: 'A constant matching error, a growing depth error', zh: '固定的匹配誤差，不斷擴大的深度誤差' },
    try: { en: 'Move the distance from 1 m to 15 m and watch the orange band on the distance axis. Then stay at 15 m and raise the baseline from 12 to 120 mm.', zh: '把距離從 1 m 移到 15 m，觀察距離軸上的橘色區間。接著停在 15 m，把基線從 12 mm 加大到 120 mm。' },
    observe: { en: 'The disparity shrinks in proportion to 1/Z while the matching error stays the same, so the interval of possible depths widens. In the right plot every line has slope 2: ten times the distance gives a hundred times the error. A longer baseline moves the whole line down.', zh: '視差與 1/Z 成正比地縮小，匹配誤差卻不變，因此可能的深度區間越來越寬。右圖每條線的斜率都是 2：距離變 10 倍，誤差變 100 倍。基線加長時，整條線往下移。' },
    panels: [
      { id: 'a', span: 6, ratio: .85, label: { en: 'Disparity against distance', zh: '視差與距離的關係' }, caption: { en: 'Both axes are logarithmic. Orange: the disparity with its error, and the depths it allows.', zh: '兩軸皆為對數。橘色：帶有誤差的視差，以及它所容許的深度。' } },
      { id: 'b', span: 6, ratio: .85, label: { en: 'Depth error against distance', zh: '深度誤差與距離的關係' }, caption: { en: 'ΔZ = Z² Δd / (f B). Dashed: the same camera with a baseline of 12 mm.', zh: 'ΔZ = Z² Δd / (f B)。虛線：同一相機，基線為 12 mm。' } }
    ],
    controls: [
      { id: 'z', type: 'range', label: { en: 'Distance Z', zh: '距離 Z' }, min: .5, max: 20, step: .5, value: 3, unit: ' m' },
      { id: 'b', type: 'range', label: { en: 'Baseline B', zh: '基線 B' }, min: 4, max: 500, step: 4, value: 12, unit: ' mm' },
      { id: 'f', type: 'range', label: { en: 'Focal length f', zh: '焦距 f' }, min: 1000, max: 5000, step: 100, value: 3000, unit: ' px' },
      { id: 'e', type: 'range', label: { en: 'Matching error Δd', zh: '匹配誤差 Δd' }, min: .05, max: 1, step: .05, value: .25, unit: ' px' }
    ],
    readouts: [{ id: 'd', label: { en: 'Disparity', zh: '視差' } }, { id: 'dz', label: { en: 'Error by the formula', zh: '公式算出的誤差' } }, { id: 'i', label: { en: 'Depths that fit d ± Δd', zh: '符合 d ± Δd 的深度' } }, { id: 'r', label: { en: 'Relative error', zh: '相對誤差' } }],
    draw: function (d) {
      var v = d.v, B = v.b / 1000, s = M.stereo(v.z, B, v.f, v.e), col = d.colors, p = d.panels.a, xs = range(log10(.5), 2, 60), far = Math.min(100, s.far);
      var P = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [log10(.5), 2], ylim: [-1.5, 4], xticks: [0, 1, 2], yticks: [-1, 0, 1, 2, 3, 4], xfmt: pow10, yfmt: pow10, xlabel: { en: 'distance Z (m)', zh: '距離 Z（m）' }, ylabel: { en: 'disparity d (px)', zh: '視差 d（px）' }, series: [{ type: 'line', x: xs, y: xs.map(function (x) { return log10(v.f * B) - x; }), color: col.c1, width: 2.5 }] });
      var c = p.ctx, x0 = P.X(log10(s.near)), x1 = P.X(log10(far)), y1 = P.Y(log10(s.d + v.e)), y0 = s.d - v.e > .0316 ? P.Y(log10(s.d - v.e)) : P.Y(-1.5), base = P.Y(-1.5), left = P.X(log10(.5));
      x0 = Math.max(x0, left); c.save(); c.globalAlpha = .3; box(c, left, y1, x1 - left, Math.max(2, y0 - y1), col.c2); box(c, x0, y1, Math.max(2, x1 - x0), base - y1, col.c2); c.restore();
      D.line(c, x0, base, x1, base, col.c2, 6); D.dot(c, P.X(log10(v.z)), P.Y(log10(s.d)), 5, col.c2, col.paper);
      p = d.panels.b; var e = function (b) { return xs.map(function (x) { return log10(v.e / (v.f * b)) + 2 * x; }); };
      P = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [log10(.5), log10(25)], ylim: [-6, 2.5], xticks: [0, 1], yticks: [-6, -4, -2, 0, 2], xfmt: pow10, yfmt: pow10, xlabel: { en: 'distance Z (m)', zh: '距離 Z（m）' }, ylabel: { en: 'depth error ΔZ (m)', zh: '深度誤差 ΔZ（m）' }, legend: false, series: [{ type: 'line', x: xs, y: e(.012), color: col.ink3, dash: true }, { type: 'line', x: xs, y: e(B), color: col.c1, width: 2.5 }] });
      D.dot(p.ctx, P.X(log10(v.z)), P.Y(log10(s.dz)), 5, col.c2, col.paper);
      d.out('d', CV.fmt(s.d, 3) + ' px'); d.out('dz', '± ' + len(s.dz)); d.out('i', isFinite(s.far) ? CV.fmt(s.near, 4) + ' – ' + CV.fmt(s.far, 4) + ' m' : { en: CV.fmt(s.near, 3) + ' m to infinity', zh: CV.fmt(s.near, 3) + ' m 到無限遠' }); d.out('r', CV.fmt(100 * s.dz / v.z, 3) + ' %');
    }
  });

  /* ───────────────────────────── 2. matching along one row ───────────────────────────── */
  var MW = 160, DB = 5, DF = 14, FG = [112, 134], FLAT = [34, 62], REP = [66, 98], DMAX = 24;
  M.rows = function (sd, seed) {
    var r = CV.rng(11), tex = [], ftex = [], i, x, L = [], R = [], T = [], n = CV.rng(seed || 5);
    for (i = 0; i < MW + 60; i++) { tex.push(70 + 110 * r()); ftex.push(120 + 120 * r()); }
    for (i = FLAT[0]; i < FLAT[1]; i++) tex[i] = 128;
    for (i = REP[0]; i < REP[1]; i++) tex[i] = (i - REP[0]) % 6 < 3 ? 60 : 190;
    for (x = 0; x < MW; x++) {
      var f = x >= FG[0] && x < FG[1]; L.push((f ? ftex[x] : tex[x]) + sd * n.normal(0, 1)); T.push(f ? DF : DB);
      f = x + DF >= FG[0] && x + DF < FG[1]; R.push((f ? ftex[x + DF] : tex[x + DB]) + sd * n.normal(0, 1));
    }
    return { L: L, R: R, T: T };
  };
  M.matchCost = function (s, x, h) { var o = []; for (var q = 0; q <= DMAX; q++) { var a = 0, n = 0; for (var i = -h; i <= h; i++) { var l = x + i, r = l - q; if (l < 0 || l >= MW || r < 0) continue; a += (s.L[l] - s.R[r]) * (s.L[l] - s.R[r]); n++; } o.push(n > h ? a / n : NaN); } return o; };
  M.best = function (c) { var b = -1; c.forEach(function (v, i) { if (isFinite(v) && (b < 0 || v < c[b])) b = i; }); return b; };
  M.hidden = function (x) { return x >= FG[0] - (DF - DB) && x < FG[0]; };
  reg('vfx-match', {
    title: { en: 'Matching one pixel along a row', zh: '沿著一列影像匹配一個像素' },
    try: { en: 'Drag the marker through the five zones and compare the cost curves. Then set the window to 1 pixel, and to 21 pixels.', zh: '把標記拖過五個區域，比較代價曲線。再把視窗分別設為 1 個像素與 21 個像素。' },
    observe: { en: 'Textured pixels give one clear minimum at the true disparity. The flat zone gives a nearly level curve decided by noise, and the stripes give several equal minima, six pixels apart. In the hidden strip just left of the object no candidate is right, but the search still returns one.', zh: '有紋理的像素會在正確視差處出現一個明顯的最小值。平坦區的曲線幾乎是水平的，結果由雜訊決定；條紋區則有好幾個相等的最小值，彼此相隔 6 個像素。在物體左側的遮擋帶中，沒有任何候選是正確的，但搜尋仍會給出一個答案。' },
    panels: [
      { id: 'r', span: 12, ratio: .2, maxH: 170, label: { en: 'The same image row in both cameras', zh: '兩台相機中的同一列影像' }, caption: { en: 'Top: left camera, with the marker. Bottom: right camera. The bracket is the window at the best match.', zh: '上：左相機與標記。下：右相機。框線為最佳匹配位置的視窗。' } },
      { id: 'c', span: 5, ratio: .75, label: { en: 'Matching cost at the marker', zh: '標記處的匹配代價' }, caption: { en: 'Mean squared difference for each candidate disparity.', zh: '每個候選視差的均方差。' } },
      { id: 'm', span: 7, ratio: .53, label: { en: 'Best disparity for every pixel of the row', zh: '整列每個像素的最佳視差' }, caption: { en: 'Line: true disparity. Dots: result of the search.', zh: '線：真實視差。點：搜尋結果。' } }
    ],
    points: [{ id: 'q', panel: 'r', x: 20.5 / MW, y: .25, bounds: [12.5 / MW, .25, 155.5 / MW, .25], step: 1 / MW, color: 'c2', label: { en: 'Pixel to match', zh: '要匹配的像素' } }],
    controls: [
      { id: 'h', type: 'range', label: { en: 'Window width', zh: '視窗寬度' }, min: 1, max: 21, step: 2, value: 7, unit: ' px' },
      { id: 's', type: 'range', label: { en: 'Image noise', zh: '影像雜訊' }, min: 0, max: 20, step: 1, value: 4 }
    ],
    readouts: [{ id: 'z', label: { en: 'Zone', zh: '區域' } }, { id: 'b', label: { en: 'Found / true disparity', zh: '找到／真實視差' } }, { id: 'e', label: { en: 'Row pixels off by more than 1', zh: '整列中誤差超過 1 的像素' } }],
    draw: function (d) {
      var v = d.v, h = (v.h - 1) / 2, col = d.colors, s = d.memo('s', [v.s], function () { return M.rows(v.s); }), x = Math.max(0, Math.min(MW - 1, Math.floor(d.pts.q.x * MW)));
      var all = d.memo('all', [s, h], function () { return s.L.map(function (_, i) { return M.best(M.matchCost(s, i, h)); }); }), cost = M.matchCost(s, x, h), b = M.best(cost);
      var p = d.panels.r, c = p.ctx, k = p.w / MW, hh = p.h * .4, y2 = p.h * .55;
      for (var i = 0; i < MW; i++) { [[s.L, p.h * .05], [s.R, y2]].forEach(function (a) { var g = Math.round(CV.clamp(a[0][i], 0, 255)); c.fillStyle = 'rgb(' + g + ' ' + g + ' ' + g + ')'; c.fillRect(i * k, a[1], k + .6, hh); }); }
      D.rect(c, (x - h) * k, p.h * .05, (2 * h + 1) * k, hh, col.c2, 2); D.rect(c, (x - b - h) * k, y2, (2 * h + 1) * k, hh, col.c2, 2);
      p = d.panels.c; var fin = cost.filter(isFinite), top = Math.max.apply(null, fin.concat([50])) * 1.1;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, DMAX], ylim: [0, top], xlabel: { en: 'candidate disparity (px)', zh: '候選視差（px）' }, ylabel: { en: 'cost', zh: '代價' }, legend: false, series: [{ type: 'vline', x: s.T[x], color: col.c3, dash: true, label: { en: 'true', zh: '真實' } }, { type: 'line', x: cost.map(function (_, i) { return i; }), y: cost, color: col.c1, width: 2 }, { type: 'scatter', x: [b], y: [cost[b]], r: 5, color: col.c2 }] });
      p = d.panels.m; var X = s.T.map(function (_, i) { return i; });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, MW], ylim: [0, DMAX + 1], xlabel: { en: 'pixel in the left row', zh: '左影像列中的像素' }, ylabel: { en: 'disparity (px)', zh: '視差（px）' }, legend: false, series: [{ type: 'line', x: X, y: s.T, color: col.c3, width: 2 }, { type: 'scatter', x: X, y: all, r: 2.2, color: col.c1 }, { type: 'vline', x: x, color: col.c2 }] });
      var z = M.hidden(x) ? { en: 'hidden from the right camera', zh: '右相機看不到' } : x >= FG[0] && x < FG[1] ? { en: 'near object', zh: '近處物體' } : x >= FLAT[0] && x < FLAT[1] ? { en: 'flat', zh: '平坦' } : x >= REP[0] && x < REP[1] ? { en: 'stripes', zh: '條紋' } : { en: 'textured background', zh: '有紋理的背景' };
      d.out('z', z); d.out('b', b + ' / ' + (M.hidden(x) ? d.t({ en: 'no match exists', zh: '不存在匹配' }) : s.T[x])); d.out('e', all.filter(function (q, i) { return i > 12 && Math.abs(q - s.T[i]) > 1; }).length + ' / ' + (MW - 13));
    }
  });

  /* ───────────────────────────── 3. bokeh from a depth map ───────────────────────────── */
  var BW = 160, BH = 112, BF = 376;                                        // focal length in pixels of this small picture: 24° wide
  var BZ = [10, 2, 1];                                                     // wall with lights, subject, plant in front
  M.bokehScene = function () {
    var r = CV.rng(4), L = [], i;
    for (i = 0; i < 26; i++) L.push([r() * BW, r() * BH * .8, .8 + r() * .8, [[255, 214, 140], [255, 150, 110], [150, 200, 255], [250, 250, 235]][i % 4]]);
    var id = new Uint8Array(BW * BH), im = CV.rgb(BW, BH, function (x, y) {
        var k = y * BW + x, u = x - 84, w = y - 40;
        if (Math.hypot((x - 18) / 15, (y - 96) / 34) < 1 || Math.hypot((x - 34) / 10, (y - 104) / 20) < 1) { id[k] = 2; var s = (x * 7 + y * 3) % 11 < 5 ? 1 : .72; return [50 * s, 128 * s, 70 * s]; }
        if (Math.hypot(u / 21, w / 25) < 1) { id[k] = 1; if (Math.hypot(u + 8, w + 3) < 2.6 || Math.hypot(u - 8, w + 3) < 2.6) return [40, 34, 34]; if (Math.abs(w - 11) < 1.3 && Math.abs(u) < 8) return [150, 60, 60]; return w < -13 ? [96, 62, 40] : [232, 186, 152]; }
        if (y > 62 && Math.hypot(u / 42, (y - 112) / 50) < 1) { id[k] = 1; return (x + y) % 8 < 3 ? [58, 96, 168] : [212, 222, 236]; }
        var c = [34 + y * .16, 38 + y * .12, 60], j; if ((x % 32 < 2) || (y % 28 < 2)) c = [66, 64, 84];
        for (j = 0; j < L.length; j++) if (Math.hypot(x - L[j][0], y - L[j][1]) < L[j][2] + .6) return L[j][3]; return c;
      });
    return { im: im, id: id };
  };
  M.growSubject = function (id, r) { var o = id.slice(); if (r) for (var y = 0; y < BH; y++) for (var x = 0; x < BW; x++) if (!id[y * BW + x]) { for (var j = -r, hit = 0; j <= r && !hit; j++) for (var i = -r; i <= r; i++) if (i * i + j * j <= r * r && y + j >= 0 && y + j < BH && x + i >= 0 && x + i < BW && id[(y + j) * BW + x + i] === 1) { hit = 1; break; } if (hit) o[y * BW + x] = 1; } return o; };
  M.cocPx = function (Z, Zf, A) { return BF * A * Math.abs(1 / Z - 1 / Zf); };                                 // diameter in pixels, thin lens with f much smaller than Zf
  /* back to front: spread every layer over its own disc, then put it on top of what is already there */
  M.bokeh = function (S, id, Zf, A) {
    var n = BW * BH, C = [new Float32Array(n), new Float32Array(n), new Float32Array(n)], cov = new Float32Array(n), ch = [S.im.r, S.im.g, S.im.b], i, q;
    for (var l = 0; l < 3; l++) {
      var R = M.cocPx(BZ[l], Zf, A) / 2, m = Math.ceil(R), K = [], W = 0; for (var j = -m; j <= m; j++) for (i = -m; i <= m; i++) { var w = CV.clamp(R + .5 - Math.hypot(i, j), 0, 1); if (!m) w = 1; if (w > 0) { K.push([i, j, w]); W += w; } }
      var a = new Float32Array(n), s = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
      for (var y = 0; y < BH; y++) for (var x = 0; x < BW; x++) { var k = y * BW + x; if (id[k] !== l) continue; var c0 = ch[0][k], c1 = ch[1][k], c2 = ch[2][k]; for (q = 0; q < K.length; q++) { var X = x + K[q][0], Y = y + K[q][1]; if (X < 0 || Y < 0 || X >= BW || Y >= BH) continue; var g = K[q][2] / W, t = Y * BW + X; a[t] += g; s[0][t] += g * c0; s[1][t] += g * c1; s[2][t] += g * c2; } }
      for (i = 0; i < n; i++) { var al = Math.min(1, a[i]), u = a[i] > 1 ? 1 / a[i] : 1; cov[i] = al + (1 - al) * cov[i]; for (q = 0; q < 3; q++) C[q][i] = s[q][i] * u + (1 - al) * C[q][i]; }
    }
    return CV.rgb(BW, BH, function (x, y) { var k = y * BW + x, z = cov[k] || 1; return [C[0][k] / z, C[1][k] / z, C[2][k] / z]; });
  };
  reg('vfx-bokeh', {
    title: { en: 'Refocus after the shot', zh: '拍攝後重新對焦' },
    try: { en: 'Move the focus from 2 m to 1 m and then to 10 m. Return to 2 m, set the aperture to 4 mm (about a phone) and back to 40 mm. Finally let the depth map be wrong at the outline.', zh: '把對焦距離從 2 m 移到 1 m，再移到 10 m。回到 2 m 後，把光圈設為 4 mm（約為手機的大小），再調回 40 mm。最後讓深度圖在輪廓處出錯。' },
    observe: { en: 'Only the layer at the focus distance stays sharp, and the lights in the back become discs. At 4 mm the blur is below one pixel, so a phone cannot show the effect by optics alone. With a wrong outline, a rim of sharp background sticks to the person, best seen at the lights beside the shoulder and at the lines beside the head.', zh: '只有位於對焦距離的那一層保持清晰，後方的燈光變成圓盤。光圈為 4 mm 時，模糊不到 1 個像素，所以手機單靠光學無法呈現這種效果。輪廓出錯時，人物周圍會黏著一圈清晰的背景，在肩膀旁的燈光與頭部旁的線條處最明顯。' },
    panels: [
      { id: 'im', span: 8, ratio: BH / BW, label: { en: 'Computed picture', zh: '計算出的影像' }, caption: { en: 'A synthetic scene of 160 × 112 pixels, blurred layer by layer.', zh: '160 × 112 像素的合成場景，逐層計算模糊。' } },
      { id: 'z', span: 4, ratio: 1.4, label: { en: 'Blur diameter against depth', zh: '模糊直徑與深度的關係' }, caption: { en: 'Dots: plant, person, wall.', zh: '點：植物、人物、牆面。' } }
    ],
    controls: [
      { id: 'zf', type: 'range', label: { en: 'Focus distance', zh: '對焦距離' }, min: 1, max: 10, step: .1, value: 2, unit: ' m' },
      { id: 'a', type: 'range', label: { en: 'Aperture diameter', zh: '光圈直徑' }, min: 2, max: 50, step: 2, value: 40, unit: ' mm' },
      { id: 'e', type: 'range', label: { en: 'Depth map too wide at the outline by', zh: '深度圖在輪廓處多出' }, min: 0, max: 6, step: 1, value: 0, unit: ' px' },
      { id: 'show', type: 'checkbox', label: { en: 'Show the depth map', zh: '顯示深度圖' }, value: false }
    ],
    readouts: [{ id: 'w', label: { en: 'Blur of the wall', zh: '牆面的模糊直徑' } }, { id: 's', label: { en: 'Blur of the person', zh: '人物的模糊直徑' } }, { id: 'p', label: { en: 'Blur of the plant', zh: '植物的模糊直徑' } }],
    draw: function (d) {
      var v = d.v, S = d.memo('S', [], M.bokehScene), id = d.memo('id', [v.e], function () { return M.growSubject(S.id, v.e); }), A = v.a / 1000, col = d.colors, p = d.panels.im;
      var im = v.show ? CV.img(BW, BH, function (x, y) { return [60, 150, 235][id[y * BW + x]]; }) : d.memo('b', [id, v.zf, A], function () { return M.bokeh(S, id, v.zf, A); });
      D.image(p.ctx, im, 0, 0, p.w, p.h, { min: 0, max: 255, smooth: true });
      p = d.panels.z; var xs = range(.8, 11, 120);
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 11], ylim: [0, 22], xlabel: { en: 'depth Z (m)', zh: '深度 Z（m）' }, ylabel: { en: 'blur (px)', zh: '模糊（px）' }, legend: false, series: [{ type: 'line', x: xs, y: xs.map(function (z) { return M.cocPx(z, v.zf, A); }), color: col.c1, width: 2 }, { type: 'scatter', x: BZ, y: BZ.map(function (z) { return M.cocPx(z, v.zf, A); }), r: 5, color: col.c2 }] });
      ['w', 's', 'p'].forEach(function (k, i) { d.out(k, CV.fix(M.cocPx(BZ[i], v.zf, A), 1) + ' px'); });
    }
  });

  /* ───────────────────────────── 4. parallax and holes ───────────────────────────── */
  var PW = 192, PH = 108, PF = 180, PZ = [.8, 4, 30];                      // flower, wall with posters, skyline
  function layerColour(l, x, y) {                                          // colour of layer l at picture position x, also outside the frame; null = transparent
    var u, w, q;
    if (l === 0) {                                                         // blossom, stem and two leaves
      u = x - 78; w = y - 52; q = Math.hypot(u, w); if (q < 7) return [98, 62, 40];
      if (q < 13 + 4 * Math.cos(8 * Math.atan2(w, u))) return [242, 190, 60];
      if (Math.abs(u) < 2 && y > 52) return [74, 128, 62]; return Math.hypot((u - 9) / 9, (y - 92) / 4) < 1 || Math.hypot((u + 9) / 9, (y - 84) / 4) < 1 ? [92, 150, 76] : null;
    }
    if (l === 1) {                                                         // wall with posters, pavement in front
      if (y > 82) return (x + 400) % 24 < 1 || y === 92 ? [142, 142, 148] : [172, 172, 178]; if (x < 34 || x > 150 || y < 34) return null;
      q = Math.floor((x - 40) / 27); u = (x - 40) - 27 * q; if (x >= 40 && x < 148 && u < 21 && y > 42 && y < 72) { if (u < 2 || u > 18 || y < 45 || y > 69) return [240, 238, 230]; return [[186, 64, 70], [54, 104, 160], [66, 140, 112], [150, 88, 150]][q]; }
      return y % 8 < 1 || (x + (Math.floor(y / 8) % 2) * 8) % 16 < 1 ? [150, 118, 104] : [178, 140, 122];
    }
    q = Math.floor((x + 600) / 13); if (y > 26 + (q * 37 % 23)) return (x + 600) % 13 < 1 ? [112, 124, 146] : [128, 140, 160];
    return [150 + y * .8, 190 + y * .4, 226];
  }
  M.shift = function (t, Z) { return PF * t / Z; };                         // t in metres, camera to the right moves the picture content to the left
  M.photo = function () { var id = new Uint8Array(PW * PH), im = CV.rgb(PW, PH, function (x, y) { for (var l = 0; l < 3; l++) { var c = layerColour(l, x, y); if (c) { id[y * PW + x] = l; return c; } } }); return { im: im, id: id }; };
  M.trueView = function (t) { var s = PZ.map(function (z) { return Math.round(M.shift(t, z)); }); return CV.rgb(PW, PH, function (x, y) { for (var l = 0; l < 3; l++) { var c = layerColour(l, x + s[l], y); if (c) return c; } }); };
  M.warpView = function (P, t, fill) {
    var s = PZ.map(function (z) { return Math.round(M.shift(t, z)); }), hole = new Uint8Array(PW * PH), n = 0, dep = new Int8Array(PW * PH);
    var im = CV.rgb(PW, PH, function (x, y) { for (var l = 0; l < 3; l++) { var u = x + s[l]; if (u < 0 || u >= PW) continue; if (P.id[y * PW + u] === l) { var k = y * PW + u; dep[y * PW + x] = l; return [P.im.r[k], P.im.g[k], P.im.b[k]]; } } hole[y * PW + x] = 1; n++; return [235, 0, 200]; });
    if (fill) for (var y = 0; y < PH; y++) for (var x = 0; x < PW; x++) { var k = y * PW + x; if (!hole[k]) continue; var a = x, b = x; while (a >= 0 && hole[y * PW + a]) a--; while (b < PW && hole[y * PW + b]) b++; var u = a < 0 ? b : b >= PW ? a : dep[y * PW + a] > dep[y * PW + b] ? a : dep[y * PW + b] > dep[y * PW + a] ? b : x - a < b - x ? a : b; if (u < 0 || u >= PW) continue; u += y * PW; im.r[k] = im.r[u]; im.g[k] = im.g[u]; im.b[k] = im.b[u]; }
    return { im: im, n: n };
  };
  reg('vfx-parallax', {
    title: { en: 'Warp one photo to a new view', zh: '把一張照片變形到新視角' },
    try: { en: 'Move the camera from 0 to 12 cm and to −12 cm with the holes shown. Then stay at 12 cm and switch between “stretch the background” and “what is really there”.', zh: '顯示破洞，把相機從 0 移到 12 cm，再移到 −12 cm。接著停在 12 cm，切換「延伸背景」與「真實景象」。' },
    observe: { en: 'The flower moves about five times as far as the wall, and the skyline less than one pixel. Holes open beside the flower and the wall and at the edge of the frame, and they grow with the camera movement. The simple fill drags neighbouring colours into the hole; the posters that are really behind the flower look different.', zh: '花的位移約為牆面的五倍，遠方的大樓則不到 1 個像素。破洞出現在花朵旁、牆邊與畫面邊緣，並隨相機的移動而變大。簡單的填補只是把旁邊的顏色拉進破洞；花朵後方真正的海報並不是那樣。' },
    panels: [
      { id: 'im', span: 7, ratio: PH / PW, label: { en: 'View from the moved camera', zh: '相機移動後的畫面' }, caption: function (d) { return { warp: { en: 'One photo, warped by its depth. Magenta: positions no photo pixel lands on.', zh: '由單張照片依深度變形而成。洋紅色：沒有任何照片像素落在此處。' }, fill: { en: 'Holes filled by stretching the farther side of each row.', zh: '破洞以同一列中較遠一側的像素延伸填補。' }, truth: { en: 'The scene drawn again from the new position. A real photo does not contain this information.', zh: '從新位置重新畫出的場景。真實照片並不包含這些資訊。' } }[d.v.m]; } },
      { id: 's', span: 5, ratio: .8, label: { en: 'Shift against 1/Z', zh: '位移與 1/Z 的關係' }, caption: { en: 'From left to right: skyline, wall, flower.', zh: '由左到右：大樓、牆面、花朵。' } }
    ],
    controls: [
      { id: 't', type: 'range', label: { en: 'Camera movement to the right', zh: '相機向右移動' }, min: -12, max: 12, step: 1, value: 6, unit: ' cm' },
      { id: 'm', type: 'select', label: { en: 'Show', zh: '顯示' }, value: 'warp', options: [{ value: 'warp', label: { en: 'Warp with holes', zh: '變形後的破洞' } }, { value: 'fill', label: { en: 'Stretch the background', zh: '延伸背景' } }, { value: 'truth', label: { en: 'What is really there', zh: '真實景象' } }] }
    ],
    readouts: [{ id: 'a', label: { en: 'Shift of flower / wall / skyline', zh: '花朵／牆面／大樓的位移' } }, { id: 'h', label: { en: 'Pixels without a source', zh: '沒有來源的像素' } }],
    draw: function (d) {
      var t = d.v.t / 100, P = d.memo('P', [], M.photo), W = d.memo('W', [t, d.v.m], function () { return M.warpView(P, t, d.v.m === 'fill'); }), p = d.panels.im, col = d.colors, sh = PZ.map(function (z) { return M.shift(t, z); });
      D.image(p.ctx, d.v.m === 'truth' ? d.memo('T', [t], function () { return M.trueView(t); }) : W.im, 0, 0, p.w, p.h);
      p = d.panels.s; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1.4], ylim: [-30, 30], xlabel: { en: '1/Z (1/m)', zh: '1/Z（1/m）' }, ylabel: { en: 'shift to the left (px)', zh: '向左位移（px）' }, legend: false, series: [{ type: 'line', x: [0, 1.4], y: [0, PF * t * 1.4], color: col.c1, width: 2 }, { type: 'scatter', x: PZ.map(function (z) { return 1 / z; }), y: sh, r: 5, color: col.c2 }] });
      d.out('a', sh.map(function (s) { return CV.fix(s, 1); }).join(' / ') + ' px'); d.out('h', CV.fix(100 * W.n / PW / PH, 1) + ' %');
    }
  });

  /* ───────────────────────────── 5. inpainting by replacement in a diffusion model with an exact score ───────────────────────────── */
  var RC = [[-1.2, -1.2], [0, 1.2], [1.2, -.2]], RS = .12, RT = 50;
  M.repaint = function (seen, r, n, seed) {
    var R = CV.rng(seed), b = [], ab = [], p = 1, t, k, out = [];
    for (t = 0; t < RT; t++) { b.push((1e-4 + (.02 - 1e-4) * t / (RT - 1)) * 1000 / RT); p *= 1 - b[t]; ab.push(p); }
    for (k = 0; k < n; k++) {
      var x = R.normal(0, 1), y = R.normal(0, 1);
      for (t = RT - 1; t >= 0; t--) for (var u = 0; u < (t ? r : 1); u++) {
        var a = ab[t], q = Math.sqrt(a), v = a * RS * RS + 1 - a, W = 0, my = 0, L = RC.map(function (c) { return -((x - q * c[0]) * (x - q * c[0]) + (y - q * c[1]) * (y - q * c[1])) / 2 / v; }), m = Math.max.apply(null, L);
        for (var i = 0; i < 3; i++) { var w = Math.exp(L[i] - m); W += w; my += w * RC[i][1]; }
        var ap = t ? ab[t - 1] : 1, al = 1 - b[t]; y = (y - b[t] * (y - q * my / W) / v) / Math.sqrt(al) + (t ? Math.sqrt(b[t] * (1 - ap) / (1 - a)) * R.normal(0, 1) : 0);
        x = t ? Math.sqrt(ap) * seen + Math.sqrt(1 - ap) * R.normal(0, 1) : seen;                                      // replace the seen value, noised to the same step
        if (u < r - 1 && t) { x = Math.sqrt(al) * x + Math.sqrt(b[t]) * R.normal(0, 1); y = Math.sqrt(al) * y + Math.sqrt(b[t]) * R.normal(0, 1); }   // one step back up
      }
      out.push([x, y]);
    }
    return out;
  };
  M.agree = function (P, j) { return P.filter(function (q) { return Math.abs(q[1] - RC[j][1]) < 4 * RS; }).length / P.length; };
  reg('vfx-repaint', {
    title: { en: 'Keep what was seen, generate the rest', zh: '保留看到的，生成其餘的' },
    try: { en: 'The seen value is the horizontal one. Start with 1 pass per step, then raise it to 3 and to 10. Try the other two seen values as well.', zh: '「看到的值」是水平座標。先用每步 1 次，再提高到 3 次與 10 次。也試試另外兩個看到的值。' },
    observe: { en: 'Every result has the right seen value, because it was pasted in. With one pass and the middle value, only about 50 to 60 % of the generated values belong to it; the others would fit a different seen value. More passes let the two halves agree, at a proportional cost.', zh: '每個結果的「看到的值」都正確，因為它是直接貼上去的。每步只做 1 次且選擇中間值時，只有約 50 到 60 % 的生成值與它相配，其餘的適合另一個看到的值。增加次數可以讓兩半逐漸一致，但計算量也成比例增加。' },
    panels: [
      { id: 'a', span: 7, ratio: .8, label: { en: 'Generated pairs', zh: '生成的數對' }, caption: { en: 'Small dots: what the model knows (three clusters). Large dots: 200 results. Vertical line: the seen value.', zh: '小點：模型所知道的資料（三群）。大點：200 個結果。垂直線：看到的值。' } },
      { id: 'b', span: 5, ratio: 1.12, label: { en: 'Where the generated value lands', zh: '生成值的落點' }, caption: { en: 'Share of results near each cluster. Orange: the cluster that fits the seen value.', zh: '結果落在各群附近的比例。橘色：與看到的值相配的那一群。' } }
    ],
    controls: [
      { id: 'j', type: 'select', label: { en: 'Seen value', zh: '看到的值' }, value: '1', options: [{ value: '0', label: { en: 'left (−1.2)', zh: '左（−1.2）' } }, { value: '1', label: { en: 'middle (0)', zh: '中（0）' } }, { value: '2', label: { en: 'right (1.2)', zh: '右（1.2）' } }] },
      { id: 'r', type: 'range', label: { en: 'Passes per step', zh: '每步的次數' }, min: 1, max: 10, step: 1, value: 1 },
      { id: 's', type: 'button', label: { en: 'New noise', zh: '更換雜訊' }, onClick: function (d) { d.state.seed = (d.state.seed || 1) + 1; } }
    ],
    readouts: [{ id: 'ok', label: { en: 'Results that fit the seen value', zh: '與看到的值相配的結果' } }, { id: 'n', label: { en: 'Network evaluations per result', zh: '每個結果的網路計算次數' } }],
    draw: function (d) {
      var j = +d.v.j, seed = d.state.seed || 1, P = d.memo('P', [j, d.v.r, seed], function () { return M.repaint(RC[j][0], d.v.r, 200, seed); }), col = d.colors, p = d.panels.a, r = CV.rng(2), X = [], Y = [], i;
      for (i = 0; i < 240; i++) { X.push(RC[i % 3][0] + RS * r.normal(0, 1)); Y.push(RC[i % 3][1] + RS * r.normal(0, 1)); }
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-2, 2], ylim: [-2, 2], xlabel: { en: 'seen part', zh: '看到的部分' }, ylabel: { en: 'generated part', zh: '生成的部分' }, legend: false, series: [{ type: 'scatter', x: X, y: Y, r: 1.6, color: col.ink3 }, { type: 'vline', x: RC[j][0], color: col.c1 }, { type: 'scatter', x: P.map(function (q) { return q[0]; }), y: P.map(function (q) { return q[1]; }), r: 3.5, color: col.c2 }] });
      p = d.panels.b; var sh = [0, 1, 2].map(function (q) { return 100 * M.agree(P, q); });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, 2.6], ylim: [0, 105], xticks: [0, 1, 2], xfmt: function (q) { return ['−1.2', '1.2', '−0.2'][q]; }, xlabel: { en: 'generated value near', zh: '生成值接近' }, ylabel: { en: 'share (%)', zh: '比例（%）' }, series: [{ type: 'bar', x: [0, 1, 2], y: sh, width: .6, colors: [0, 1, 2].map(function (q) { return q === j ? col.c2 : col.c1; }) }] });
      d.out('ok', CV.fix(sh[j], 0) + ' %'); d.out('n', String(d.v.r * (RT - 1) + 1));
    }
  });

  /* ───────────────────────────── 6. time × viewpoint grid ───────────────────────────── */
  var GV = 7, GT = 9;
  M.grid = function (cap, want, tau, still) {
    var m = [], w = [], v, t; for (v = 0; v < GV; v++) { m.push([]); w.push([]); for (t = 0; t < GT; t++) { m[v].push(cap === 'walk' ? v === Math.round(t * (GV - 1) / (GT - 1)) : cap === 'tripod' ? v === 3 : v % 3 === 0); w[v].push(want === 'bullet' ? t === tau : want === 'path' ? v === GV - 1 - Math.round(t * (GV - 1) / (GT - 1)) : true); } }
    if (still) for (v = 0; v < GV; v++) if (m[v].some(Boolean)) m[v] = m[v].map(function () { return true; });
    var W = 0, G = 0; for (v = 0; v < GV; v++) for (t = 0; t < GT; t++) if (w[v][t]) { W++; if (!m[v][t]) G++; } return { m: m, w: w, W: W, G: G };
  };
  reg('vfx-grid', {
    title: { en: 'Which views were photographed?', zh: '哪些視角真的拍到了？' },
    try: { en: 'Keep “bullet time” and compare the three ways to film. Then film with a moving phone and tick “nothing in the scene moves”.', zh: '維持「子彈時間」，比較三種拍攝方式。接著選擇移動的手機，並勾選「場景完全靜止」。' },
    observe: { en: 'A single camera photographs one cell of the wanted column. Three cameras photograph three. If nothing moves, all columns are the same, so a walk around the scene measures everything: this is why photographing a building is easier than photographing a dancer.', zh: '單一相機只拍到目標行中的一格，三台相機拍到三格。如果場景完全不動，每一行都相同，繞著場景走一圈就量到所有視角。這就是為什麼拍攝建築物比拍攝舞者容易。' },
    panels: [{ id: 'g', span: 12, ratio: .5, maxH: 380, label: { en: 'Rows: viewpoint. Columns: moment', zh: '列：視角。行：時刻' }, caption: { en: 'Filled: photographed (P). Orange outline: wanted. G: wanted but not photographed, so it has to be generated.', zh: '填色：已拍到（P）。橘色外框：想要的畫面。G：想要但沒拍到，必須生成。' } }],
    controls: [
      { id: 'c', type: 'select', label: { en: 'Filmed with', zh: '拍攝方式' }, value: 'walk', options: [{ value: 'walk', label: { en: 'one phone, moving', zh: '一支移動的手機' } }, { value: 'tripod', label: { en: 'one phone on a tripod', zh: '一支固定的手機' } }, { value: 'rig', label: { en: 'three synchronised cameras', zh: '三台同步的相機' } }] },
      { id: 'w', type: 'select', label: { en: 'Wanted', zh: '想要的結果' }, value: 'bullet', options: [{ value: 'bullet', label: { en: 'bullet time', zh: '子彈時間' } }, { value: 'path', label: { en: 'the same event on a new camera path', zh: '同一事件，新的相機路徑' } }, { value: 'all', label: { en: 'any view at any time (4D)', zh: '任意時刻的任意視角（4D）' } }] },
      { id: 't', type: 'range', label: { en: 'Frozen moment', zh: '凍結的時刻' }, min: 1, max: GT, step: 1, value: 6 },
      { id: 's', type: 'checkbox', label: { en: 'Nothing in the scene moves', zh: '場景完全靜止' }, value: false }
    ],
    readouts: [{ id: 'w', label: { en: 'Cells wanted', zh: '想要的格數' } }, { id: 'g', label: { en: 'To be generated', zh: '需要生成' } }],
    draw: function (d) {
      var G = M.grid(d.v.c, d.v.w, d.v.t - 1, d.v.s), p = d.panels.g, c = p.ctx, col = d.colors, L = 30, B = 26, cw = (p.w - L - 4) / GT, ch = (p.h - B - 4) / GV;
      for (var v = 0; v < GV; v++) { D.text(c, 'θ' + (v + 1), L - 6, 4 + (v + .5) * ch, { align: 'right', base: 'middle', size: 13 }); for (var t = 0; t < GT; t++) { var x = L + t * cw, y = 4 + v * ch, m = G.m[v][t], w = G.w[v][t]; box(c, x + 2, y + 2, cw - 4, ch - 4, m ? col.c1Soft : null, col.rule); if (w) box(c, x + 3, y + 3, cw - 6, ch - 6, null, col.c2, 2.5); if (m || w) D.text(c, m ? 'P' : 'G', x + cw / 2, y + ch / 2, { align: 'center', base: 'middle', size: 14, bold: true, color: m ? col.c1 : col.c2 }); } }
      for (t = 0; t < GT; t++) D.text(c, 't' + (t + 1), L + (t + .5) * cw, p.h - 6, { align: 'center', size: 13 });
      d.out('w', String(G.W)); d.out('g', G.G + ' (' + CV.fix(100 * G.G / G.W, 0) + ' %)');
    }
  });

  /* ───────────────────────────── 7. cost of one transformer layer against tokens ───────────────────────────── */
  var DM = 1536, N0 = 3600;
  M.layer = function (n) { return { att: 2 * n * n * DM, rest: 12 * n * DM * DM }; };                       // multiplications: QKᵀ and weights·V; projections 4nd² and MLP 8nd²
  M.tokens = function (w, h, s) { return s ? (1 + 4 * s) * (w / 16) * (h / 16) : (w / 16) * (h / 16); };      // 16 fps, 4 × in time, 8 × in space, 2 × 2 patches
  reg('vfx-tokens', {
    title: { en: 'From one image to a video: what attention costs', zh: '從一張影像到一段影片：注意力的代價' },
    try: { en: 'Start with 5 s at 720p. Shorten it to 3 s, then change the frame size. Tick “source video as extra tokens”.', zh: '從 5 秒、720p 開始。先把長度縮短為 3 秒，再改變畫面大小。最後勾選「把來源影片當成額外的 token」。' },
    observe: { en: 'Doubling the tokens doubles the part that grows with n and quadruples the attention part. For the single picture attention is the smaller part; for the 5 s clip it is about eight times the rest. The whole layer therefore grows by less than the attention ratio.', zh: 'token 加倍時，與 n 成正比的部分加倍，注意力的部分則變成 4 倍。對單張影像而言，注意力是較小的部分；對 5 秒的影片，注意力約為其餘部分的 8 倍。因此整層的成長倍數小於注意力的倍數。' },
    panels: [{ id: 'a', span: 12, ratio: .5, maxH: 380, label: { en: 'Multiplications in one layer, for one denoising step', zh: '單一層在一個去噪步驟中的乘法次數' }, caption: { en: 'Both axes are logarithmic. Dashed line: one picture of 1280 × 720. Solid line: the chosen video. Width d = 1536.', zh: '兩軸皆為對數。虛線：一張 1280 × 720 的影像。實線：所選的影片。寬度 d = 1536。' } }],
    controls: [
      { id: 's', type: 'range', label: { en: 'Length', zh: '長度' }, min: 1, max: 10, step: 1, value: 5, unit: ' s' },
      { id: 'r', type: 'select', label: { en: 'Frame size', zh: '畫面大小' }, value: '1280x720', options: [{ value: '832x480', label: { en: '832 × 480', zh: '832 × 480' } }, { value: '1280x720', label: { en: '1280 × 720', zh: '1280 × 720' } }, { value: '1920x1088', label: { en: '1920 × 1088', zh: '1920 × 1088' } }] },
      { id: 'x', type: 'checkbox', label: { en: 'Source video as extra tokens', zh: '把來源影片當成額外的 token' }, value: false }
    ],
    readouts: [{ id: 'n', label: { en: 'Tokens', zh: 'token 數' } }, { id: 'a', label: { en: 'Attention, relative to the image', zh: '注意力，相對於單張影像' } }, { id: 'l', label: { en: 'Whole layer, relative to the image', zh: '整層，相對於單張影像' } }],
    draw: function (d) {
      var r = d.v.r.split('x'), n = M.tokens(+r[0], +r[1], d.v.s) * (d.v.x ? 2 : 1), a = M.layer(n), b = M.layer(N0), p = d.panels.a, col = d.colors, xs = range(3, 6, 60), P;
      P = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [3, 6], ylim: [9, 16], xticks: [3, 4, 5, 6], yticks: [9, 11, 13, 15], xfmt: pow10, yfmt: pow10, xlabel: { en: 'tokens n', zh: 'token 數 n' }, ylabel: { en: 'multiplications', zh: '乘法次數' }, series: [{ type: 'line', x: xs, y: xs.map(function (x) { return log10(M.layer(Math.pow(10, x)).att); }), color: col.c2, width: 2.5, label: { en: 'attention, 2n²d', zh: '注意力，2n²d' } }, { type: 'line', x: xs, y: xs.map(function (x) { return log10(M.layer(Math.pow(10, x)).rest); }), color: col.c1, width: 2.5, dash: true, label: { en: 'the rest, 12nd²', zh: '其餘部分，12nd²' } }, { type: 'vline', x: log10(N0), color: col.ink3, dash: true }, { type: 'vline', x: log10(n), color: col.ink }] });
      D.dot(p.ctx, P.X(log10(n)), P.Y(log10(a.att)), 5, col.c2, col.paper); D.dot(p.ctx, P.X(log10(n)), P.Y(log10(a.rest)), 5, col.c1, col.paper); D.dot(p.ctx, P.X(log10(N0)), P.Y(log10(b.att)), 5, col.c2, col.paper); D.dot(p.ctx, P.X(log10(N0)), P.Y(log10(b.rest)), 5, col.c1, col.paper);
      d.out('n', String(n).replace(/\B(?=(\d{3})+$)/g, ',')); d.out('a', CV.fmt(a.att / b.att, 3) + ' ×'); d.out('l', CV.fmt((a.att + a.rest) / (b.att + b.rest), 3) + ' ×');
    }
  });

  /* ───────────────────────────── 8. a picture made of Gaussians ───────────────────────────── */
  var QN = 64, QS = [1, 2, 4, 8], QMAX = 400, Q = null;
  function corr(f, s) { var r = Math.ceil(3 * s), g = [], i, x, y, t = new Float32Array(QN * QN), o = new Float32Array(QN * QN); for (i = -r; i <= r; i++) g.push(Math.exp(-i * i / 2 / s / s)); for (y = 0; y < QN; y++) for (x = 0; x < QN; x++) { var a = 0; for (i = Math.max(-r, -x); i <= Math.min(r, QN - 1 - x); i++) a += g[i + r] * f[y * QN + x + i]; t[y * QN + x] = a; } for (y = 0; y < QN; y++) for (x = 0; x < QN; x++) { a = 0; for (i = Math.max(-r, -y); i <= Math.min(r, QN - 1 - y); i++) a += g[i + r] * t[(y + i) * QN + x]; o[y * QN + x] = a; } return o; }
  M.pursuit = function () {                                                // greedy: always add the one Gaussian that lowers the squared error most
    var im = CV.resize(CV.test.scene(128, 128), QN, QN), n = QN * QN, mean = CV.stats(im).mean, res = Float32Array.from(im.d, function (v) { return v - mean; }), one = new Float32Array(n).fill(1);
    var norm = QS.map(function (s) { return corr(one, s / Math.SQRT2); }), o = { im: im, mean: mean, atoms: [], err: [], res: res };   // ⟨g, g⟩: g² is a Gaussian of width s/√2
    var e = function () { var a = 0; for (var i = 0; i < n; i++) a += res[i] * res[i]; return a / n; }; o.err.push(e());
    o.add = function () { var B = [-1, 0, 0]; QS.forEach(function (s, k) { var c = corr(res, s); for (var i = 0; i < n; i++) { var g = c[i] * c[i] / norm[k][i]; if (g > B[0]) B = [g, i, k, c[i] / norm[k][i]]; } }); var x0 = B[1] % QN, y0 = (B[1] - x0) / QN, s = QS[B[2]], r = Math.ceil(3 * s); for (var y = Math.max(0, y0 - r); y <= Math.min(QN - 1, y0 + r); y++) for (var x = Math.max(0, x0 - r); x <= Math.min(QN - 1, x0 + r); x++) res[y * QN + x] -= B[3] * Math.exp(-((x - x0) * (x - x0) + (y - y0) * (y - y0)) / 2 / s / s); o.atoms.push([x0, y0, s, B[3]]); o.err.push(e()); };
    return o;
  };
  M.psnr = function (e) { return 10 * log10(255 * 255 / Math.max(e, 1e-9)); };
  reg('vfx-gaussians', {
    title: { en: 'How quickly does quality rise with the number of Gaussians?', zh: '品質隨高斯數提升得多快？' },
    try: { en: 'Press Add and let it run to 400.', zh: '按下「增加」，讓它執行到 400 個。' },
    observe: { en: 'The first large Gaussians give the rough layout, later small ones go to the edges. On the logarithmic axis the PSNR is close to a straight line: each doubling of the number adds only a little more than 1 dB, while it doubles the memory.', zh: '最初的大高斯呈現大致的明暗分布，後來的小高斯集中在邊緣。在對數軸上，PSNR 接近一條直線：數量每加倍一次，PSNR 只增加 1 dB 多一點，記憶體卻也加倍。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Target, 64 × 64', zh: '目標影像，64 × 64' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'Sum of the Gaussians', zh: '高斯的總和' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'Where they sit', zh: '高斯的位置' }, caption: { en: 'Circles: one standard deviation.', zh: '圓圈：一個標準差。' } },
      { id: 'q', span: 12, ratio: .34, maxH: 260, label: { en: 'Quality against number', zh: '品質與數量的關係' } }
    ],
    controls: [{ id: 'go', type: 'button', primary: true, label: { en: 'Add', zh: '增加' }, onClick: function (d) { if (d.state.n >= QMAX) d.state.n = 0; d.every(60, function () { d.state.n = Math.min(QMAX, d.state.n + 4); return d.state.n < QMAX; }); } }, { id: 'st', type: 'button', label: { en: 'Stop', zh: '停止' }, onClick: function (d) { d.stop(); } }],
    init: function (d) { d.stop(); d.state.n = 20; },
    readouts: [{ id: 'n', label: { en: 'Gaussians', zh: '高斯數' } }, { id: 'p', label: { en: 'PSNR', zh: 'PSNR' } }, { id: 'm', label: { en: 'Memory as 3D Gaussians, 236 bytes each', zh: '若為三維高斯，每個 236 bytes' } }],
    draw: function (d) {
      Q = Q || M.pursuit(); var n = d.state.n, p = d.panels.a, col = d.colors; while (Q.atoms.length < n) Q.add();
      D.image(p.ctx, Q.im, 0, 0, p.w, p.h); p = d.panels.b;
      var im = d.memo('im', [n], function () { var o = CV.img(QN, QN, Q.mean); for (var k = 0; k < n; k++) { var a = Q.atoms[k], r = Math.ceil(3 * a[2]); for (var y = Math.max(0, a[1] - r); y <= Math.min(QN - 1, a[1] + r); y++) for (var x = Math.max(0, a[0] - r); x <= Math.min(QN - 1, a[0] + r); x++) o.d[y * QN + x] += a[3] * Math.exp(-((x - a[0]) * (x - a[0]) + (y - a[1]) * (y - a[1])) / 2 / a[2] / a[2]); } return o; });
      D.image(p.ctx, im, 0, 0, p.w, p.h, { min: 0, max: 255 }); p = d.panels.c; var c = p.ctx, k = p.w / QN; c.save(); c.beginPath(); c.rect(0, 0, p.w, p.h); c.clip(); for (var i = 0; i < n; i++) { var a = Q.atoms[i]; D.ellipse(c, (a[0] + .5) * k, (a[1] + .5) * k, a[2] * k, a[2] * k, 0, a[3] > 0 ? col.c2 : col.c1, null, 1.1); } c.restore();
      p = d.panels.q; var xs = [], ys = []; for (i = 1; i <= n; i++) { xs.push(log10(i)); ys.push(M.psnr(Q.err[i])); }
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, log10(QMAX)], ylim: [14, 28], xticks: [0, 1, 2], xfmt: pow10, xlabel: { en: 'number of Gaussians', zh: '高斯數' }, ylabel: { en: 'PSNR (dB)', zh: 'PSNR（dB）' }, series: [{ type: 'line', x: xs, y: ys, color: col.c2, width: 2.5 }] });
      d.out('n', String(n)); d.out('p', CV.fix(M.psnr(Q.err[n]), 1) + ' dB'); d.out('m', CV.fix(n * 236 / 1000, 1) + ' kB');
    }
  });

  /* ───────────────────────────── 9. compute of NeRF against bandwidth of splats ───────────────────────────── */
  M.NERF = 1186816;                                                        // operations for one query of the 8 × 256 network, two per weight
  M.nerfOps = function (px, s, fps) { return px * s * M.NERF * fps; };
  var FMT = { full: 236, half: 118, base: 28 };
  reg('vfx-cost', {
    title: { en: 'Operations or bytes', zh: '運算次數或位元組' },
    try: { en: 'Note both numbers at 1080p and 72 frames per second. Then lower the queries per ray to 8, and change the storage of the Gaussians.', zh: '先記下 1080p、每秒 72 張時的兩個數字。再把每條射線的查詢數降到 8，並改變高斯的儲存格式。' },
    observe: { en: 'NeRF is limited by arithmetic: even 8 queries per ray need more than 10¹⁵ operations per second. Splatting evaluates no network but reads many bytes; with full storage, two million visible Gaussians use half of the peak bandwidth of the memory drawn as a dashed line.', zh: 'NeRF 受限於計算量：即使每條射線只查詢 8 次，每秒仍需超過 10¹⁵ 次運算。潑濺不需要計算網路，卻要讀取大量位元組；以完整格式儲存時，兩百萬個可見高斯就會用掉虛線所示記憶體峰值頻寬的一半。' },
    panels: [
      { id: 'a', span: 6, ratio: .8, label: { en: 'NeRF: operations per second', zh: 'NeRF：每秒運算次數' }, caption: { en: 'Against queries per ray. Both axes logarithmic.', zh: '對每條射線的查詢數。兩軸皆為對數。' } },
      { id: 'b', span: 6, ratio: .8, label: { en: 'Splatting: bytes read per second', zh: '潑濺：每秒讀取的位元組' }, caption: { en: 'Dashed: 68 GB/s, a 64-bit LPDDR5X-8533 interface at its peak. Each Gaussian is read once per frame.', zh: '虛線：68 GB/s，即 64 位元 LPDDR5X-8533 介面的峰值。假設每個高斯每張畫面只讀取一次。' } }
    ],
    controls: [
      { id: 'r', type: 'select', label: { en: 'Resolution (NeRF)', zh: '解析度（NeRF）' }, value: '2073600', options: [{ value: '640000', label: { en: '800 × 800', zh: '800 × 800' } }, { value: '2073600', label: { en: '1920 × 1080', zh: '1920 × 1080' } }, { value: '8294400', label: { en: '3840 × 2160', zh: '3840 × 2160' } }] },
      { id: 'f', type: 'range', label: { en: 'Frames per second', zh: '每秒畫面數' }, min: 30, max: 120, step: 6, value: 72 },
      { id: 's', type: 'range', label: { en: 'Network queries per ray (NeRF)', zh: '每條射線的網路查詢數（NeRF）' }, min: 8, max: 256, step: 8, value: 256 },
      { id: 'n', type: 'range', label: { en: 'Visible Gaussians', zh: '可見的高斯數' }, min: .2, max: 6, step: .2, value: 2, unit: ' M' },
      { id: 'm', type: 'select', label: { en: 'Storage per Gaussian', zh: '每個高斯的儲存量' }, value: 'full', options: [{ value: 'full', label: { en: '236 B: colour degree 3, 32 bit', zh: '236 B：顏色 3 階，32 位元' } }, { value: 'half', label: { en: '118 B: the same, 16 bit', zh: '118 B：相同內容，16 位元' } }, { value: 'base', label: { en: '28 B: one colour for all directions, 16 bit', zh: '28 B：各方向同一顏色，16 位元' } }] }
    ],
    readouts: [{ id: 'q', label: { en: 'NeRF queries per frame', zh: 'NeRF 每張畫面的查詢數' } }, { id: 'o', label: { en: 'NeRF operations', zh: 'NeRF 運算量' } }, { id: 'b', label: { en: 'Splat traffic', zh: '潑濺的資料流量' } }, { id: 'g', label: { en: 'Splat memory', zh: '潑濺的記憶體' } }],
    draw: function (d) {
      var v = d.v, px = +v.r, o = M.nerfOps(px, v.s, v.f), by = FMT[v.m], bw = v.n * 1e6 * by * v.f / 1e9, col = d.colors, p = d.panels.a, xs = range(log10(8), log10(256), 30), P;
      P = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [log10(8), log10(300)], ylim: [14, 18], xticks: [1, 2], yticks: [14, 15, 16, 17, 18], xfmt: pow10, yfmt: pow10, xlabel: { en: 'queries per ray', zh: '每條射線的查詢數' }, ylabel: { en: 'operations per second', zh: '每秒運算次數' }, series: [{ type: 'line', x: xs, y: xs.map(function (x) { return log10(M.nerfOps(px, Math.pow(10, x), v.f)); }), color: col.c1, width: 2.5 }] });
      D.dot(p.ctx, P.X(log10(v.s)), P.Y(log10(o)), 5, col.c2, col.paper);
      p = d.panels.b; P = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 6.2], ylim: [0, 180], xlabel: { en: 'visible Gaussians (million)', zh: '可見的高斯（百萬）' }, ylabel: { en: 'GB per second', zh: '每秒 GB' }, legend: false, series: [{ type: 'hline', y: 68.3, dash: true, color: col.ink }, { type: 'line', x: [0, 6.2], y: [0, 6.2e-3 * by * v.f], color: col.c3, width: 2.5 }] });
      D.dot(p.ctx, P.X(v.n), P.Y(bw), 5, col.c2, col.paper);
      d.out('q', si(px * v.s, '')); d.out('o', si(o, 'FLOP/s')); d.out('b', CV.fmt(bw, 3) + ' GB/s'); d.out('g', CV.fmt(v.n * by, 3) + ' MB');
    }
  });

  /* ───────────────────────────── 10. cache or fast weights ───────────────────────────── */
  M.scene1 = function (s) { return 3 + 1.1 * Math.sin(5 * s) + (s > .42 && s < .56 ? -1.4 : 0) + .35 * Math.sin(23 * s); };   // depth along a corridor
  M.stream = function (K, eta, N) {
    var W = new Float64Array(K), r = CV.rng(9), S = [], w = 1 / (K - 1), phi = function (s) { var o = [], a = 0, i; for (i = 0; i < K; i++) { o.push(Math.exp(-Math.pow((s - i * w) / (.7 * w), 2) / 2)); a += o[i]; } return o.map(function (q) { return q / a; }); };
    for (var i = 0; i < K; i++) W[i] = 3;
    for (var t = 0; t < N; t++) {
      var u = (t % 80) / 40, c = u < 1 ? u : 2 - u, F = [], V = [], G = new Float64Array(K), lam = 0, j, k;        // the camera walks along the corridor and back
      for (j = 0; j < 8; j++) { var s = CV.clamp(c + (j / 7 - .5) * .16, 0, 1), y = M.scene1(s) + .08 * r.normal(0, 1); F.push(phi(s)); V.push(y); S.push([s, y]); }
      for (j = 0; j < 8; j++) { var row = 0; for (k = 0; k < 8; k++) { var a = 0; for (i = 0; i < K; i++) a += F[j][i] * F[k][i]; row += a; } lam = Math.max(lam, row); }           // bound on the curvature: steps below 2/λ are stable
      for (j = 0; j < 8; j++) { var e = -V[j]; for (i = 0; i < K; i++) e += F[j][i] * W[i]; for (i = 0; i < K; i++) G[i] += e * F[j][i]; }
      for (i = 0; i < K; i++) W[i] -= eta * G[i] / lam;
    }
    return { S: S, read: function (s) { var f = phi(s), a = 0; for (var i = 0; i < K; i++) a += f[i] * W[i]; return a; } };
  };
  reg('vfx-memory', {
    title: { en: 'Remember every frame, or write into weights', zh: '記住每一張畫面，或寫進權重' },
    try: { en: 'Raise the number of frames from 20 to 160. Then reduce the weights to 6, and return to 40. Finally go back to 40 frames, one walk to the end, and lower the step size to 0.1.', zh: '把畫面數從 20 增加到 160。接著把權重減到 6 個，再調回 40 個。最後把畫面數調回 40（剛好走到底一次），並把步長降到 0.1。' },
    observe: { en: 'The camera reaches the right end after 40 frames; until then the weights know nothing there. The cache grows with every frame, the weights never do. Six weights cannot hold the step in the depth, and a small step size leaves the scene only half learned after one walk; more walks repair this.', zh: '相機在 40 張畫面後到達右端；在那之前，權重對右側一無所知。快取隨每張畫面成長，權重則維持不變。6 個權重無法表示深度的突變；步長太小時，走過一次只能學到一半，多走幾次才能補足。' },
    panels: [
      { id: 'a', span: 8, ratio: .55, label: { en: 'Depth along a corridor', zh: '走廊沿線的深度' }, caption: { en: 'Dots: everything stored in the cache. Dashed: truth. Thick line: what the weights answer when asked.', zh: '點：快取中儲存的所有觀測。虛線：真實值。粗線：查詢權重得到的答案。' } },
      { id: 'b', span: 4, ratio: 1.1, label: { en: 'Stored numbers', zh: '儲存的數字個數' }, caption: { en: 'Against frames seen.', zh: '對已看過的畫面數。' } }
    ],
    controls: [
      { id: 'n', type: 'range', label: { en: 'Frames seen', zh: '看過的畫面數' }, min: 1, max: 160, step: 1, value: 20 },
      { id: 'k', type: 'range', label: { en: 'Fast weights', zh: '快速權重的個數' }, min: 4, max: 60, step: 2, value: 40 },
      { id: 'e', type: 'range', label: { en: 'Step size η', zh: '步長 η' }, min: .1, max: 1.5, step: .1, value: 1 }
    ],
    readouts: [{ id: 'c', label: { en: 'Cache (position and value)', zh: '快取（位置與數值）' } }, { id: 'w', label: { en: 'Weights', zh: '權重' } }, { id: 'r', label: { en: 'Error of the weights (RMS)', zh: '權重的誤差（RMS）' } }],
    draw: function (d) {
      var v = d.v, R = d.memo('R', [v.k, v.e, v.n], function () { return M.stream(v.k, v.e, v.n); }), xs = range(0, 1, 200), y = xs.map(R.read), t = xs.map(M.scene1), col = d.colors, p = d.panels.a, e = 0; y.forEach(function (q, i) { e += (q - t[i]) * (q - t[i]) / y.length; });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1], ylim: [0, 6], xlabel: { en: 'position', zh: '位置' }, ylabel: { en: 'depth (m)', zh: '深度（m）' }, legend: false, series: [{ type: 'scatter', x: R.S.map(function (q) { return q[0]; }), y: R.S.map(function (q) { return q[1]; }), r: 1.8, color: col.c1 }, { type: 'line', x: xs, y: t, color: col.ink, dash: true }, { type: 'line', x: xs, y: y, color: col.c2, width: 3 }] });
      p = d.panels.b; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 160], ylim: [0, 2700], xlabel: { en: 'frames', zh: '畫面數' }, legend: false, series: [{ type: 'line', x: [0, 160], y: [0, 2560], color: col.c1, width: 2 }, { type: 'line', x: [0, 160], y: [v.k, v.k], color: col.c2, width: 3 }, { type: 'scatter', x: [v.n], y: [16 * v.n], r: 5, color: col.c1 }] });
      d.out('c', String(16 * v.n)); d.out('w', String(v.k)); d.out('r', CV.fix(Math.sqrt(e), 2) + ' m');
    }
  });

  /* ───────────────────────────── 11. latency ───────────────────────────── */
  var PPD = 30;
  M.lag = function (v) { var all = v.k + v.r + (v.w ? 1 : 0) + v.d; return { all: all, eff: v.w ? 1 + v.d : all }; };
  reg('vfx-latency', {
    title: { en: 'How far does the world slide?', zh: '世界滑動了多少？' },
    try: { en: 'Read the slide with late warping on, then switch it off. Then let the renderer take 16 ms.', zh: '先在開啟延後變形時讀取滑動量，再把它關閉。接著讓渲染花費 16 ms。' },
    observe: { en: 'Without the late warp the picture is as old as the whole chain. With it, a head turn is corrected just before display, and only the last two stages count. A renderer slower than 13.9 ms still misses its slot, whether or not the warp helps.', zh: '沒有延後變形時，畫面的延遲等於整條流程的時間。開啟後，頭部轉動在顯示前才修正，只剩最後兩段計入。渲染若慢於 13.9 ms，無論有沒有變形修正，都會錯過時限。' },
    panels: [
      { id: 'a', span: 12, ratio: .2, maxH: 150, label: { en: 'From motion to light', zh: '從動作到光線' }, caption: { en: 'Assumed durations, for illustration. The warp is assumed to receive the newest pose without delay. Outlined in orange: the time that counts for a head rotation.', zh: '各段時間為示意用的假設值，並假設變形時能立即取得最新姿態。橘色外框：對頭部轉動真正計入的時間。' } },
      { id: 'b', span: 12, ratio: .3, maxH: 230, label: { en: 'A window 20° wide: real (dashed) and displayed (solid)', zh: '寬 20° 的視窗：真實位置（虛線）與顯示位置（實線）' } }
    ],
    controls: [
      { id: 'h', type: 'range', label: { en: 'Head rotation', zh: '頭部轉速' }, min: 0, max: 200, step: 10, value: 100, unit: ' °/s' },
      { id: 'k', type: 'range', label: { en: 'Measuring the pose', zh: '量測姿態' }, min: 1, max: 8, step: .5, value: 4, unit: ' ms' },
      { id: 'r', type: 'range', label: { en: 'Rendering', zh: '渲染' }, min: 2, max: 25, step: .5, value: 9, unit: ' ms' },
      { id: 'd', type: 'range', label: { en: 'Display', zh: '顯示' }, min: 1, max: 10, step: .5, value: 6, unit: ' ms' },
      { id: 'w', type: 'checkbox', label: { en: 'Late warp (1 ms)', zh: '延後變形（1 ms）' }, value: true }
    ],
    readouts: [{ id: 't', label: { en: 'Whole chain', zh: '整條流程' } }, { id: 'e', label: { en: 'Counts for rotation', zh: '對轉動計入的時間' } }, { id: 's', label: { en: 'Slide of the picture', zh: '畫面滑動量' } }, { id: 'm', label: { en: '72 Hz slot (13.9 ms)', zh: '72 Hz 的時限（13.9 ms）' } }],
    draw: function (d) {
      var v = d.v, L = M.lag(v), col = d.colors, p = d.panels.a, c = p.ctx, k = (p.w - 4) / 46, x = 2, y = p.h * .2, h = p.h * .45, S = [['pose', '姿態', v.k, col.c1Soft], ['render', '渲染', v.r, col.c5Soft]]; if (v.w) S.push(['warp', '變形', 1, col.c2Soft]); S.push(['display', '顯示', v.d, col.c3Soft]);
      S.forEach(function (s) { box(c, x, y, s[2] * k, h, s[3], col.ink3); var t = d.t({ en: s[0], zh: s[1] }); c.font = '13px sans-serif'; if (c.measureText(t).width < s[2] * k - 4) D.text(c, t, x + s[2] * k / 2, y + h / 2, { align: 'center', base: 'middle', size: 13 }); x += s[2] * k; });
      box(c, x - L.eff * k, y - 3, L.eff * k, h + 6, null, col.c2, 3); [0, 10, 20, 30, 40].forEach(function (t) { D.line(c, 2 + t * k, y + h + 6, 2 + t * k, y + h + 11, col.ink3, 1); D.text(c, t + (t === 40 ? ' ms' : ''), 2 + t * k, p.h - 4, { size: 12, align: t ? 'center' : 'left' }); });
      p = d.panels.b; c = p.ctx; var off = v.h * L.eff / 1000, g = p.w / 20, w = 4 * g, x0 = 4 * g, hh = p.h * .7, y0 = p.h * .15;
      c.save(); c.setLineDash([6, 5]); box(c, x0, y0, w, hh, null, col.ink, 2); c.restore(); x = x0 + off * g; box(c, x, y0, w, hh, null, col.c2, 3); D.line(c, x + w / 2, y0, x + w / 2, y0 + hh, col.c2, 2); D.line(c, x, y0 + hh / 2, x + w, y0 + hh / 2, col.c2, 2);
      d.out('t', CV.fix(L.all, 1) + ' ms'); d.out('e', CV.fix(L.eff, 1) + ' ms'); d.out('s', CV.fix(off, 2) + '° = ' + CV.fix(off * PPD, 0) + ' px (30 px/°)'); d.out('m', v.r <= 1000 / 72 ? { en: 'rendering fits', zh: '渲染來得及' } : { en: 'missed', zh: '錯過' });
    }
  });

  /* ───────────────────────────── 12. foveated rendering ───────────────────────────── */
  M.fovea = function (fov, f, m, q) { var full = Math.pow(60 * fov, 2), w = Math.min(fov, f + 2 * m), a = Math.pow(60 * w, 2), b = Math.pow(q * fov, 2); return { full: full, w: w, a: a, b: b, sum: a + b, ratio: full / (a + b) }; };
  reg('vfx-fovea', {
    title: { en: 'Spend pixels where the eye looks', zh: '把像素花在眼睛注視之處' },
    try: { en: 'Drag the gaze point. Lower the outer resolution to 5 px per degree, then add a safety margin of 10° for slow eye tracking.', zh: '拖曳注視點。把外圍解析度降到每度 5 px，再為較慢的眼動追蹤加上 10° 的安全邊界。' },
    observe: { en: 'With the defaults about 7 times fewer pixels are rendered. At 5 px per degree four fifths of the remaining pixels are in the sharp window, and the factor rises to 29. A margin of 10° on each side makes that window 5.4 times larger, and the factor drops to 6: slow eye tracking uses up much of the gain.', zh: '在預設值下，需要渲染的像素約減少為 1/7。外圍降到每度 5 px 時，剩下的像素有五分之四在清晰視窗內，減少倍數升到 29。兩側各加 10° 的邊界會讓這個視窗變成 5.4 倍大，減少倍數則降到 6：緩慢的眼動追蹤會吃掉不少節省的成果。' },
    panels: [
      { id: 'im', span: 6, ratio: 1, label: { en: 'Rendered in two resolutions', zh: '以兩種解析度渲染' }, caption: { en: 'The picture stands for the whole field of view. Its 200 × 200 pixels only show the ratio of the two resolutions.', zh: '畫面代表整個視野。它只有 200 × 200 像素，僅用來呈現兩種解析度的比例。' } },
      { id: 'b', span: 6, ratio: 1, label: { en: 'Pixels per eye (million)', zh: '每眼像素數（百萬）' }, caption: { en: 'Logarithmic axis.', zh: '對數軸。' } }
    ],
    points: [{ id: 'g', panel: 'im', x: .42, y: .55, bounds: [.03, .03, .97, .97], color: 'c2', label: { en: 'Gaze point', zh: '注視點' } }],
    controls: [
      { id: 'v', type: 'range', label: { en: 'Field of view', zh: '視野' }, min: 60, max: 120, step: 5, value: 90, unit: '°' },
      { id: 'f', type: 'range', label: { en: 'Sharp window', zh: '清晰視窗' }, min: 5, max: 30, step: 1, value: 15, unit: '°' },
      { id: 'q', type: 'range', label: { en: 'Outer resolution', zh: '外圍解析度' }, min: 5, max: 30, step: 5, value: 20, unit: ' px/°' },
      { id: 'm', type: 'range', label: { en: 'Safety margin on each side', zh: '每側的安全邊界' }, min: 0, max: 10, step: 1, value: 0, unit: '°' }
    ],
    readouts: [{ id: 'a', label: { en: 'Sharp everywhere', zh: '全部清晰' } }, { id: 'b', label: { en: 'Foveated', zh: '注視點渲染' } }, { id: 'r', label: { en: 'Fewer pixels by', zh: '像素減少倍數' } }, { id: 's', label: { en: 'Both eyes at 72 Hz', zh: '雙眼、72 Hz' } }],
    draw: function (d) {
      var v = d.v, F = M.fovea(v.v, v.f, v.m, v.q), N = 200, im = d.memo('im', [], function () { return CV.test.sceneRGB(N, N); }), k = 60 / v.q, n = Math.max(4, Math.round(N / k)), col = d.colors, p = d.panels.im, c = p.ctx;
      var low = d.memo('low', [n], function () { return CV.perChannel(im, function (q) { return CV.resize(CV.blur(q, k / 2.4), n, n); }); });
      D.image(c, low, 0, 0, p.w, p.h, { min: 0, max: 255 }); var w = F.w / v.v * p.w, x = d.pts.g.x * p.w - w / 2, y = d.pts.g.y * p.h - w / 2; c.save(); c.beginPath(); c.rect(x, y, w, w); c.clip(); D.image(c, im, 0, 0, p.w, p.h, { min: 0, max: 255 }); c.restore(); D.rect(c, x, y, w, w, col.c2, 2);
      p = d.panels.b; var B = [F.full, F.sum, F.a, F.b].map(function (q) { return log10(q / 1e6) + 2; });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, 3.6], ylim: [0, 4], xticks: [0, 1, 2, 3], yticks: [0, 1, 2, 3, 4], yfmt: function (q) { return pow10(q - 2); }, xfmt: function (q) { return d.t([{ en: 'full', zh: '全部' }, { en: 'foveated', zh: '注視點' }, { en: 'window', zh: '視窗' }, { en: 'outside', zh: '外圍' }][q]); }, series: [{ type: 'bar', x: [0, 1, 2, 3], y: B, width: .6, colors: [col.c1, col.c2, col.c3, col.c3] }] });
      d.out('a', CV.fmt(F.full / 1e6, 3) + ' Mpx'); d.out('b', CV.fmt(F.sum / 1e6, 3) + ' Mpx'); d.out('r', CV.fix(F.ratio, 1) + ' ×'); d.out('s', CV.fmt(F.full * 144 / 1e9, 3) + ' → ' + CV.fmt(F.sum * 144 / 1e9, 3) + ' Gpx/s');
    }
  });
})();
