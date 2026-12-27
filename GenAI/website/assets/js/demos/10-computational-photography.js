/* Chapter 10, Computational Photography: interactive figures.
   Everything is simulated here while the page is open, on small synthetic scenes with known answers. The camera
   models are toys: real sensors, control loops and generative networks are far more complicated.
   Pattern used below: first the mathematics as plain functions on CV.cp, then the demo that draws it. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, M = CV.cp = {};      // CV.cp: the mathematics, open to test scripts
  var RAD = Math.PI / 180;
  /* every caption starts with the name of its panel */
  function reg(id, c) { c.panels.forEach(function (p) { var q = p.caption || { en: '', zh: '' }; p.caption = { en: (p.label.en + '. ' + q.en).trim(), zh: p.label.zh + '。' + q.zh }; }); CV.demo.register(id, c); }
  M.enc = function (v) { v = CV.clamp(v, 0, 1); return 255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055); };   // linear light → sRGB
  M.dec = function (g) { g = CV.clamp(g / 255, 0, 1); return g <= .04045 ? g / 12.92 : Math.pow((g + .055) / 1.055, 2.4); };           // sRGB → linear light
  function pct(v) { return CV.fix(100 * v, v > .9995 || v < .0005 ? 0 : 1) + '%'; }

  /* ───────────────────────────── 1. zoom against walking ───────────────────────────── */
  var MAN = 1.7, TREE = 8, GAP = 10, FRAME = 36;                               // metres, and the width of a full frame in mm
  M.fov = function (d, f) { return 2 * Math.atan(d / 2 / f) / RAD; };
  M.size = function (h, z, f) { return f * h / z; };                           // height on the sensor in mm, h and z in metres
  reg('cp-dolly', {
    title: { en: 'Zoom in, or walk up?', zh: '該變焦，還是走近？' },
    try: { en: 'Move the focal length from 24 to 120 mm. Then set it back to 24, tick “keep the person the same size”, and move it again.', zh: '把焦距從 24 mm 移到 120 mm。接著調回 24 mm，勾選「讓人物維持同樣大小」，再移動一次。' },
    observe: { en: 'In the first run person and tree grow together and the ratio of their heights does not change. In the second run the camera walks back, the person keeps the same size, and the tree behind grows: the ratio changes only when the camera moves.', zh: '第一次操作時，人物與樹一起變大，兩者的高度比不變。第二次操作時相機往後退，人物維持同樣大小，後方的樹卻變大：只有相機移動時，比例才會改變。' },
    panels: [
      { id: 'top', span: 6, ratio: .75, label: { en: 'Seen from the side', zh: '從側面看' }, caption: { en: 'Camera, person (1.7 m) and tree (8 m, 10 m behind the person). The wedge is the vertical field of view.', zh: '相機、人物（1.7 m）與樹（8 m，在人物後方 10 m）。扇形是垂直視角。' } },
      { id: 'pic', span: 6, ratio: .75, label: { en: 'The picture', zh: '拍到的畫面' }, caption: { en: 'Pinhole projection onto a 36 × 27 mm frame. Whatever leaves the frame is cut off.', zh: '針孔投影到 36 × 27 mm 的畫面，超出畫面的部分會被裁掉。' } }
    ],
    controls: [
      { id: 'f', type: 'range', label: { en: 'Focal length', zh: '焦距' }, min: 24, max: 120, step: 1, value: 24, unit: ' mm', onChange: function (d) { if (d.v.lock) d.set('z', Math.min(20, (d.state.k || d.v.z / d.v.f) * d.v.f)); } },
      { id: 'z', type: 'range', label: { en: 'Distance to the person', zh: '與人物的距離' }, min: 2, max: 20, step: .1, value: 2.5, unit: ' m', onChange: function (d) { d.set('lock', false); } },
      { id: 'lock', type: 'checkbox', label: { en: 'Keep the person the same size', zh: '讓人物維持同樣大小' }, value: false, onChange: function (d) { d.state.k = d.v.z / d.v.f; } }
    ],
    readouts: [{ id: 'd', label: { en: 'Camera to person', zh: '相機到人物' } }, { id: 'v', label: { en: 'Horizontal field of view', zh: '水平視角' } }, { id: 'a', label: { en: 'Person on the sensor', zh: '人物在感測器上' } }, { id: 'b', label: { en: 'Tree on the sensor', zh: '樹在感測器上' } }, { id: 'r', label: { en: 'Tree ÷ person', zh: '樹 ÷ 人物' } }],
    draw: function (d) {
      var f = d.v.f, z = d.v.lock ? (d.state.k || d.v.z / f) * f : d.v.z, C = d.colors, p = d.panels.top, c = p.ctx;
      var far = Math.max(32, z + GAP + 4), k = p.w / (far + 1), gy = p.h * .72, X = function (m) { return (m + .6) * k; }, cam = far - GAP - 4 - z, eye = 1.5;
      cam = Math.max(0, cam); var px = cam + z, tx = px + GAP, half = 13.5 / f, L = tx + 4 - cam;
      c.save(); c.fillStyle = C.c1; c.globalAlpha = .16; c.beginPath(); c.moveTo(X(cam), gy - eye * k); c.lineTo(X(cam + L), gy - (eye + half * L) * k); c.lineTo(X(cam + L), gy - (eye - half * L) * k); c.closePath(); c.fill(); c.restore();
      D.line(c, 0, gy, p.w, gy, C.ink3, 1.2);
      function man(c, x, y, h, col) { c.save(); c.fillStyle = col; c.beginPath(); c.arc(x, y - h * .91, h * .09, 0, 7); c.fill(); c.fillRect(x - h * .11, y - h * .8, h * .22, h * .42); c.fillRect(x - h * .1, y - h * .4, h * .085, h * .4); c.fillRect(x + h * .015, y - h * .4, h * .085, h * .4); c.restore(); }
      function tree(c, x, y, h) { c.save(); c.fillStyle = C.ink3; c.fillRect(x - h * .035, y - h * .4, h * .07, h * .4); c.fillStyle = C.c3; [[0, .72, .28], [-.17, .55, .2], [.17, .55, .2]].forEach(function (b) { c.beginPath(); c.arc(x + b[0] * h, y - b[1] * h, b[2] * h, 0, 7); c.fill(); }); c.restore(); }
      tree(c, X(tx), gy, TREE * k); man(c, X(px), gy, MAN * k, C.c2);
      c.fillStyle = C.ink; c.fillRect(X(cam) - 9, gy - eye * k - 5, 12, 10); D.line(c, X(cam), gy - eye * k + 5, X(cam), gy, C.ink, 1.5);
      D.arrow(c, X((cam + px) / 2), gy + 14, X(cam), gy + 14, C.ink2, 1.2); D.arrow(c, X((cam + px) / 2), gy + 14, X(px), gy + 14, C.ink2, 1.2); D.text(c, CV.fix(z, 1) + ' m', X((cam + px) / 2), gy + 32, { align: 'center', size: 13, halo: true });
      p = d.panels.pic; c = p.ctx; var q = p.w / FRAME, hz = p.h * .5, zt = z + GAP;
      c.fillStyle = C.c1Soft; c.fillRect(0, 0, p.w, hz); c.fillStyle = C.panel; c.fillRect(0, hz, p.w, p.h - hz);
      tree(c, p.w * .5 + f * 1.2 / zt * q, hz + f * eye / zt * q, M.size(TREE, zt, f) * q); man(c, p.w * .5 - f * .25 / z * q, hz + f * eye / z * q, M.size(MAN, z, f) * q, C.c2);
      d.out('d', CV.fix(z, 1) + ' m'); d.out('v', CV.fix(M.fov(FRAME, f), 1) + '°'); d.out('a', CV.fix(M.size(MAN, z, f), 1) + ' mm'); d.out('b', CV.fix(M.size(TREE, zt, f), 1) + ' mm'); d.out('r', CV.fix(M.size(TREE, zt, f) / M.size(MAN, z, f), 2));
    }
  });

  /* ───────────────────────────── 2. Bayer mosaic and demosaicing ───────────────────────────── */
  /* RGGB: even row: R G R G, odd row: G B G B */
  M.site = function (x, y) { return y % 2 ? (x % 2 ? 'b' : 'g') : (x % 2 ? 'g' : 'r'); };
  M.mosaic = function (im) { return CV.img(im.w, im.h, function (x, y) { return im[M.site(x, y)][y * im.w + x]; }); };
  function mir(i, n) { return i < 0 ? -i : i >= n ? 2 * n - 2 - i : i; }        // mirror about the border pixel: keeps the colour of the site
  function at(m, x, y) { return m.d[mir(y, m.h) * m.w + mir(x, m.w)]; }
  function planes(m, green, diff) {                                             // fill red and blue by averaging neighbours; diff: average R − G and B − G instead
    var w = m.w, h = m.h, o = { w: w, h: h, r: new Float32Array(w * h), g: green, b: new Float32Array(w * h) };
    ['r', 'b'].forEach(function (ch) {
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var s = 0, n = 0; for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) { var u = mir(x + i, w), v = mir(y + j, h); if (M.site(u, v) !== ch) continue; var here = M.site(x, y) === ch; if (here && (i || j)) continue; s += m.d[v * w + u] - (diff ? green[v * w + u] : 0); n++; }
        o[ch][y * w + x] = s / n + (diff ? green[y * w + x] : 0);
      }
    });
    return o;
  }
  M.bilinear = function (m) {
    var g = new Float32Array(m.w * m.h); for (var y = 0; y < m.h; y++) for (var x = 0; x < m.w; x++) g[y * m.w + x] = M.site(x, y) === 'g' ? at(m, x, y) : (at(m, x - 1, y) + at(m, x + 1, y) + at(m, x, y - 1) + at(m, x, y + 1)) / 4;
    return planes(m, g, false);
  };
  /* after Hamilton and Adams: green along the direction that changes least, then colour differences */
  M.directed = function (m) {
    var g = new Float32Array(m.w * m.h); for (var y = 0; y < m.h; y++) for (var x = 0; x < m.w; x++) {
      var c = at(m, x, y), v = c; if (M.site(x, y) !== 'g') {
        var l = at(m, x - 1, y), r = at(m, x + 1, y), t = at(m, x, y - 1), b = at(m, x, y + 1), hh = 2 * c - at(m, x - 2, y) - at(m, x + 2, y), vv = 2 * c - at(m, x, y - 2) - at(m, x, y + 2);
        var dh = Math.abs(l - r) + Math.abs(hh), dv = Math.abs(t - b) + Math.abs(vv), a = (l + r) / 2 + hh / 4, e = (t + b) / 2 + vv / 4; v = dh < dv ? a : dv < dh ? e : (a + e) / 2;
      } g[y * m.w + x] = v; }
    return planes(m, g, true);
  };
  M.falseColour = function (a, b) { var s = 0, n = a.r.length; for (var i = 0; i < n; i++) { var u = (a.r[i] - a.g[i]) - (b.r[i] - b.g[i]), v = (a.b[i] - a.g[i]) - (b.b[i] - b.g[i]); s += (u * u + v * v) / 2; } return Math.sqrt(s / n); };
  M.rmse = function (a, b) { var s = 0, n = a.r.length; for (var i = 0; i < n; i++) s += (Math.pow(a.r[i] - b.r[i], 2) + Math.pow(a.g[i] - b.g[i], 2) + Math.pow(a.b[i] - b.b[i], 2)) / 3; return Math.sqrt(s / n); };
  M.zone = function (n, top, pad) { pad = pad || 0; return CV.rgb(n + 2 * pad, n + 2 * pad, function (x, y) { x -= pad; y -= pad; var r2 = x * x + y * y, v = 127.5 + 105 * Math.cos(Math.PI * top * r2 / n); return [v, v, v]; }); };   // local frequency top · r / n cycles per pixel
  function trim(im, p) { return CV.rgb(im.w - 2 * p, im.h - 2 * p, function (x, y) { var i = (y + p) * im.w + x + p; return [im.r[i], im.g[i], im.b[i]]; }); }
  reg('cp-bayer', {
    title: { en: 'One colour per pixel, and what fills the rest', zh: '每個像素一種顏色，其餘如何補上' },
    try: { en: 'The rings are purely grey. Compare the two methods at 0.3 cycles per pixel. Then raise the finest detail to 0.5 and compare again. Finally switch to the still life.', zh: '這些圓環完全是灰色的。先在每像素 0.3 週期比較兩種方法，再把最細的紋理調到 0.5 比較一次，最後切換到靜物場景。' },
    observe: { en: 'Colours appear in a scene that has none, mostly where the rings are finest. At 0.3 the edge-directed method removes most of them. At 0.5 it works up to a diagonal line and then fails suddenly. The method compares pixels that are two apart, and beyond this line such pixels differ least in the wrong direction. On the still life the errors sit at edges.', zh: '原本沒有顏色的場景出現了色彩，主要在圓環最細密的地方。在 0.3 時，沿邊緣內插能去除大部分假色。在 0.5 時，它到一條斜線為止都有效，之後突然失敗。這個方法比較的是相隔兩格的像素；越過這條線後，這些像素反而在錯誤的方向上差異最小。在靜物場景中，錯誤集中在邊緣。' },
    panels: [
      { id: 'a', span: 4, spanM: 6, ratio: 1, label: { en: 'Scene', zh: '場景' }, caption: { en: 'What a perfect three-colour sensor would record.', zh: '理想的三色感測器會記錄的影像。' } },
      { id: 'b', span: 4, spanM: 6, ratio: 1, label: { en: 'RAW mosaic', zh: 'RAW 馬賽克' }, caption: { en: 'One number per pixel, tinted with the colour of its filter.', zh: '每個像素只有一個數值，以濾光片的顏色呈現。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'After demosaicing', zh: '解馬賽克之後' }, caption: { en: 'Rebuilt from the middle picture alone.', zh: '只用中間那張圖重建的結果。' } }
    ],
    controls: [
      { id: 'im', type: 'select', label: { en: 'Scene', zh: '場景' }, value: 'zone', options: [{ value: 'zone', label: { en: 'Grey rings', zh: '灰色圓環' } }, { value: 'still', label: { en: 'Still life', zh: '靜物' } }] },
      { id: 'top', type: 'range', label: { en: 'Finest detail of the rings (cycles per pixel)', zh: '圓環最細的紋理（每像素週期數）' }, min: .1, max: .5, step: .01, value: .3 },
      { id: 'm', type: 'select', label: { en: 'Method', zh: '方法' }, value: 'bi', options: [{ value: 'bi', label: { en: 'Bilinear', zh: '雙線性內插' } }, { value: 'dir', label: { en: 'Edge-directed', zh: '沿邊緣內插' } }] }
    ],
    readouts: [{ id: 'f', label: { en: 'False colour, this method', zh: '假色，目前的方法' }, digits: 3 }, { id: 'g', label: { en: 'False colour, other method', zh: '假色，另一種方法' }, digits: 3 }, { id: 'e', label: { en: 'RMS error, this method', zh: '均方根誤差，目前的方法' }, digits: 3 }],
    draw: function (d) {
      var big = d.memo('im', [d.v.im, d.v.top], function () { return d.v.im === 'zone' ? M.zone(96, d.v.top, 4) : CV.test.sceneRGB(104, 104); });      // 4 extra pixels on each side keep border effects out
      var r = d.memo('r', [big], function () { var m = M.mosaic(big), im = trim(big, 4); return { im: im, m: M.mosaic(im), bi: trim(M.bilinear(m), 4), dir: trim(M.directed(m), 4) }; }), im = r.im, out = r[d.v.m], oth = r[d.v.m === 'bi' ? 'dir' : 'bi'];
      var tint = CV.rgb(im.w, im.h, function (x, y) { var s = M.site(x, y), v = r.m.d[y * im.w + x]; return [s === 'r' ? v : 0, s === 'g' ? v : 0, s === 'b' ? v : 0]; });
      var clip = CV.rgb(im.w, im.h, function (x, y) { var i = y * im.w + x; return [CV.clamp(out.r[i], 0, 255), CV.clamp(out.g[i], 0, 255), CV.clamp(out.b[i], 0, 255)]; });
      [['a', im], ['b', tint], ['c', clip]].forEach(function (e) { var p = d.panels[e[0]]; D.image(p.ctx, e[1], 0, 0, p.w, p.h); });
      d.out('f', M.falseColour(out, im)); d.out('g', M.falseColour(oth, im)); d.out('e', M.rmse(out, im));
    }
  });

  /* ───────────────────────────── 3. shot noise and burst merging ───────────────────────────── */
  M.poisson = function (lam, r) { if (lam <= 0) return 0; if (lam > 40) return Math.max(0, Math.round(lam + Math.sqrt(lam) * r.normal(0, 1))); var L = Math.exp(-lam), k = 0, p = r(); while (p > L) { k++; p *= r(); } return k; };
  M.snr = function (s, read, n) { return n * s / Math.sqrt(n * s + n * read * read); };            // n frames with s electrons each
  M.burst = function (lin, mean, read, n, seed) {                                // lin: relative light; the sum of k Poisson counts is a Poisson count with k times the mean
    var r = CV.rng(seed), m = 0, i, N = lin.length, one = new Float32Array(N), all = new Float32Array(N), sig = new Float32Array(N); for (i = 0; i < N; i++) m += lin[i] / N;
    for (i = 0; i < N; i++) { sig[i] = mean * lin[i] / m; one[i] = M.poisson(sig[i], r) + read * r.normal(0, 1); all[i] = n > 1 ? (one[i] + M.poisson((n - 1) * sig[i], r) + read * Math.sqrt(n - 1) * r.normal(0, 1)) / n : one[i]; }
    return { sig: sig, one: one, all: all, m: m };
  };
  M.measured = function (est, sig) { var e = 0, s = 0, N = sig.length; for (var i = 0; i < N; i++) { e += Math.pow(est[i] - sig[i], 2) / N; s += sig[i] / N; } return s / Math.sqrt(e); };
  reg('cp-noise', {
    title: { en: 'Counting photons, once and many times', zh: '數光子：一次與多次' },
    try: { en: 'Start with 10 electrons per pixel and raise the number of frames from 1 to 16. Then return to one frame and raise the light by a factor of 16 instead, to about 160. Finally set the light to 2 and move the read noise from 0 to 8.', zh: '從每像素 10 個電子開始，把張數從 1 增加到 16。接著回到一張，改把光量提高 16 倍到約 160。最後把光量設為 2，並把讀出雜訊從 0 調到 8。' },
    observe: { en: 'Sixteen frames raise the SNR four times. Sixteen times the light does slightly better, because the read noise enters only once. In very dim light the read noise decides everything, and the curve becomes steeper: there, twice the light gives almost twice the SNR.', zh: '十六張影像讓 SNR 提高為四倍。光量增為十六倍則略好一些，因為讀出雜訊只加入一次。在極暗的光線下，讀出雜訊決定一切，曲線也變陡：此時光量加倍，SNR 幾乎也加倍。' },
    panels: [
      { id: 'a', span: 4, spanM: 6, ratio: .75, label: { en: 'One frame', zh: '單張影像' }, caption: { en: 'Simulated electron counts, brightened to the same mean.', zh: '模擬的電子數，已調整到相同的平均亮度。' } },
      { id: 'b', span: 4, spanM: 6, ratio: .75, label: { en: 'Merged frames', zh: '合併後的影像' }, caption: { en: 'Average of the aligned frames. Nothing moves in this scene.', zh: '對齊後取平均。場景中沒有任何東西移動。' } },
      { id: 'c', span: 4, ratio: .95, label: { en: 'SNR against light', zh: 'SNR 與光量的關係' }, caption: { en: 'Curves: formula. Dots: measured in the two pictures. Both axes are logarithmic.', zh: '曲線：公式。圓點：由兩張影像量得。兩軸皆為對數刻度。' } }
    ],
    controls: [
      { id: 's', type: 'range', label: { en: 'Light: mean electrons per pixel and frame', zh: '光量：每張每像素的平均電子數' }, min: 0, max: 3, step: .01, value: 1, format: function (v) { var x = Math.pow(10, v); return x < 10 ? CV.fix(x, 1) : String(Math.round(x)); } },
      { id: 'n', type: 'range', label: { en: 'Number of frames', zh: '張數' }, min: 1, max: 32, step: 1, value: 4 },
      { id: 'r', type: 'range', label: { en: 'Read noise (electrons, one frame)', zh: '讀出雜訊（電子數，單張）' }, min: 0, max: 8, step: .5, value: 2 },
      { id: 'go', type: 'button', label: { en: 'Photograph again', zh: '重新拍攝' }, onClick: function (d) { d.state.seed = (d.state.seed || 1) + 1; } }
    ],
    readouts: [{ id: 'a', label: { en: 'SNR, one frame', zh: '單張 SNR' }, digits: 3 }, { id: 'b', label: { en: 'SNR, merged', zh: '合併後 SNR' }, digits: 3 }, { id: 'c', label: { en: 'Formula, merged', zh: '公式值，合併後' }, digits: 3 }, { id: 'g', label: { en: 'Gain, √n', zh: '增益 √n' }, digits: 3 }],
    draw: function (d) {
      var W = 128, H = 96, lin = d.memo('l', [], function () { return CV.test.scene(W, H).d.map(M.dec); }), s = Math.pow(10, d.v.s), n = d.v.n, r = d.v.r;
      var b = d.memo('b', [s, n, r, d.state.seed || 1], function () { return M.burst(lin, s, r, n, d.state.seed || 1); });
      [['a', b.one], ['b', b.all]].forEach(function (e) { var p = d.panels[e[0]], im = CV.img(W, H, 0); for (var i = 0; i < W * H; i++) im.d[i] = M.enc(e[1][i] / s * b.m); D.image(p.ctx, im, 0, 0, p.w, p.h); });
      var ma = M.measured(b.one, b.sig), mb = M.measured(b.all, b.sig), p = d.panels.c, lg = function (v) { return Math.log10(v); }, pw = function (v) { return v < 0 ? '0.1' : String(Math.pow(10, v)); };
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 3.15], ylim: [-1, 2.4], xticks: [0, 1, 2, 3], yticks: [-1, 0, 1, 2], xfmt: pw, yfmt: pw, xlabel: { en: 'electrons per frame', zh: '每張的電子數' }, ylabel: 'SNR', series: [
        { type: 'fn', f: function (x) { return lg(M.snr(Math.pow(10, x), r, 1)); }, color: d.colors.c1, label: { en: '1 frame', zh: '1 張' } },
        { type: 'fn', f: function (x) { return lg(M.snr(Math.pow(10, x), r, n)); }, color: d.colors.c2, dash: true, label: { en: 'merged', zh: '合併' } },
        { type: 'scatter', x: [d.v.s], y: [lg(ma)], color: d.colors.c1, r: 5 }, { type: 'scatter', x: [d.v.s], y: [lg(mb)], color: d.colors.c2, r: 5 }] });
      d.out('a', ma); d.out('b', mb); d.out('c', M.snr(s, r, n)); d.out('g', Math.sqrt(n));
    }
  });

  /* ───────────────────────────── 4. auto exposure as a control loop ───────────────────────────── */
  var FR = 60, AT = 5;
  /* b: brightness of each frame in stops relative to the target; e: exposure; the correction uses the frame `delay` earlier */
  M.loop = function (step, gain, delay) { var e = [0], b = []; for (var k = 0; k < FR; k++) { b.push((k >= AT ? step : 0) + e[k]); e.push(CV.clamp(e[k] - gain * (k - delay >= 0 ? b[k - delay] : 0), -10, 10)); } return { b: b, e: e.slice(0, FR) }; };
  M.gainStable = function (k) { return 2 * Math.sin(Math.PI / (2 * (2 * k + 1))); };
  M.gainSmooth = function (k) { return k ? Math.pow(k, k) / Math.pow(k + 1, k + 1) : 1; };
  reg('cp-ae', {
    title: { en: 'Auto exposure reacts to the past', zh: '自動曝光依據過去的畫面做反應' },
    try: { en: 'The light drops by 4 stops at frame 5. Raise the gain step by step from 0.1 to 0.7 with a delay of 2 frames. Then set the delay to 0 and keep the high gain.', zh: '光線在第 5 張時變暗 4 級。延遲維持 2 張，把增益從 0.1 逐步調高到 0.7。接著保留高增益，把延遲設為 0。' },
    observe: { en: 'With a small gain the picture recovers slowly. A middle gain is faster but overshoots. Above the stability limit the brightness swings more and more until the exposure reaches the end of its range. Without delay the same high gain settles within a few frames.', zh: '增益小時，畫面恢復得很慢。中等增益較快，但會過衝。超過穩定極限後，亮度擺盪愈來愈大，直到曝光到達調整範圍的盡頭。若沒有延遲，同樣的高增益只要幾張就能穩定。' },
    panels: [
      { id: 's', span: 12, height: function (w) { return w < 500 ? w * .75 : w / 16 + 20; }, label: { en: 'What the viewer sees, frames 3 to 14', zh: '觀看者看到的畫面，第 3 到 14 張' } },
      { id: 'p', span: 12, height: function (w) { return w * (w < 500 ? .75 : .36); }, label: { en: 'Brightness and exposure over time', zh: '亮度與曝光隨時間的變化' }, caption: { en: 'Stops relative to the target: 0 is correct, −1 is half as bright. This toy assumes that the brightness can always be measured, also when the picture is black or clipped.', zh: '以級數表示與目標的差距：0 為正確，−1 為一半亮度。這個玩具模型假設即使畫面全黑或過曝，仍能量得亮度。' } }
    ],
    controls: [
      { id: 'g', type: 'range', label: { en: 'Gain: share of the error corrected per frame', zh: '增益：每張修正的誤差比例' }, min: .05, max: 1, step: .01, value: .3 },
      { id: 'k', type: 'range', label: { en: 'Delay (frames)', zh: '延遲（張）' }, min: 0, max: 4, step: 1, value: 2 },
      { id: 'st', type: 'range', label: { en: 'Change of light (stops)', zh: '光線變化（級）' }, min: -4, max: 4, step: .5, value: -4 }
    ],
    readouts: [{ id: 'v', label: { en: 'Behaviour', zh: '行為' } }, { id: 'l', label: { en: 'Stable below gain', zh: '穩定的增益上限' }, digits: 3 }, { id: 'm', label: { en: 'No overshoot up to gain', zh: '不過衝的增益上限' }, digits: 3 }, { id: 'n', label: { en: 'Frames until the error stays below 0.25 stops', zh: '誤差維持在 0.25 級以內所需張數' } }],
    draw: function (d) {
      var g = d.v.g, k = d.v.k, R = M.loop(d.v.st, g, k), p = d.panels.s, c = p.ctx, small = p.w < 500, cols = small ? 4 : 12, W = p.w / cols, H = W * .75, i;
      var lin = d.memo('l', [], function () { var q = CV.test.sceneRGB(48, 36), o = {}; ['r', 'g', 'b'].forEach(function (ch) { o[ch] = q[ch].map(M.dec); }); return o; });
      for (i = 0; i < 12; i++) { var f = i + 3, m = Math.pow(2, R.b[f]), im = CV.rgb(48, 36, function (x, y) { var j = y * 48 + x; return [M.enc(m * lin.r[j]), M.enc(m * lin.g[j]), M.enc(m * lin.b[j])]; }), x0 = (i % cols) * W, y0 = Math.floor(i / cols) * (H + 18); D.image(c, im, x0 + 1, y0, W - 2, H, { smooth: true }); D.text(c, String(f), x0 + W / 2, y0 + H + 13, { align: 'center', size: 12 }); }
      var t = R.b.map(function (_, j) { return j; }), top = 1; R.b.concat(R.e).forEach(function (v) { top = Math.max(top, Math.abs(v)); }); top *= 1.1; p = d.panels.p;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, FR - 1], ylim: [-top, top], xlabel: { en: 'frame', zh: '第幾張' }, ylabel: { en: 'stops', zh: '級' }, series: [{ type: 'hline', y: 0, color: d.colors.ink3, width: 1 }, { type: 'line', x: t, y: R.b, color: d.colors.c2, label: { en: 'brightness of the picture', zh: '畫面亮度' } }, { type: 'line', x: t, y: R.e, color: d.colors.c1, dash: true, label: { en: 'exposure setting', zh: '曝光設定' } }] });
      var last = -1; for (i = AT; i < FR; i++) if (Math.abs(R.b[i]) >= .25) last = i;
      var lim = M.gainStable(k), sm = M.gainSmooth(k), near = Math.abs(g - lim) < .005;
      d.out('v', near ? { en: 'at the limit', zh: '位於極限' } : g > lim ? { en: 'unstable', zh: '不穩定' } : g > sm ? { en: 'overshoots, then settles', zh: '過衝後穩定' } : { en: 'settles smoothly', zh: '平順地穩定' });
      d.out('l', lim); d.out('m', sm); d.out('n', last < 0 ? '0' : last > FR - 4 ? { en: 'not within this plot', zh: '超出圖的範圍' } : String(last - AT + 1));
    }
  });

  /* ───────────────────────────── 5. white balance ───────────────────────────── */
  M.planck = function (nm, T) { var l = nm * 1e-9; return Math.pow(l, -5) / (Math.exp(.0143877688 / (l * T)) - 1); };
  M.light = function (T) { var a = [610, 540, 455].map(function (n) { return M.planck(n, T) / M.planck(n, 6500); }); return a.map(function (v) { return v / a[1]; }); };   // three narrow bands; 6500 K is taken as neutral
  M.angle = function (a, b) { var s = 0, p = 0, q = 0; for (var i = 0; i < 3; i++) { s += a[i] * b[i]; p += a[i] * a[i]; q += b[i] * b[i]; } return Math.acos(Math.min(1, s / Math.sqrt(p * q))) / RAD; };
  var PAINT = [[.62, .16, .14], [.12, .5, .52], [.16, .52, .18], [.5, .14, .48], [.14, .2, .6], [.52, .46, .06], [.72, .72, .72], [.2, .2, .2]];   // pairs of opposite colours, so the average is nearly grey
  M.wbScene = function (share) {                                                // reflectance: grass in the lower part, painted boards above, one white ball
    return CV.rgb(96, 72, function (x, y) {
      var c; if (y >= 72 * (1 - share)) { var n = CV.fbm(x * .35, y * .35, 5, 3); c = [.09 + .1 * n, .24 + .2 * n, .04 + .05 * n]; } else c = PAINT[(Math.floor(x / 12) + 3 * Math.floor(y / 12)) % 8];
      if (Math.hypot(x - 70, y - 60) < 7) c = [.88, .88, .88]; return c;
    });
  };
  M.estimate = function (im, how) { var o = ['r', 'g', 'b'].map(function (ch) { var a = im[ch], s = 0; if (how === 'gray') { for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; } return Math.max.apply(null, a); }); return [o[0] / o[1], 1, o[2] / o[1]]; };
  reg('cp-awb', {
    title: { en: 'Guessing the colour of the light', zh: '猜測光源的顏色' },
    try: { en: 'Move the colour temperature from 2500 K to 10,000 K with 10% grass. Then set the grass to 90% and compare the two assumptions.', zh: '草地維持 10%，把色溫從 2500 K 移到 10,000 K。接著把草地調到 90%，比較兩種假設。' },
    observe: { en: 'With varied colours the grey-world estimate stays close to the truth at every temperature. With 90% grass it takes the green of the grass for the light: the grass turns grey and the white ball pinkish. The brightest-is-white rule still works, because the ball really is white; it would fail without the ball or if the ball were overexposed.', zh: '顏色豐富時，灰世界的估計在各種色溫下都接近真值。草地占 90% 時，它把草的綠色誤認為光的顏色：草變成灰色，白球則偏粉紅。「最亮即白」的規則仍然有效，因為球確實是白的；如果沒有球，或球過曝，這個規則就會失敗。' },
    panels: [
      { id: 'a', span: 4, spanM: 6, ratio: .75, label: { en: 'Recorded', zh: '感測器記錄' }, caption: { en: 'Reflectance times the colour of the light.', zh: '反射率乘上光源的顏色。' } },
      { id: 'b', span: 4, spanM: 6, ratio: .75, label: { en: 'After white balance', zh: '白平衡之後' }, caption: { en: 'Divided by the estimated light.', zh: '除以估計的光源顏色。' } },
      { id: 'c', span: 4, spanM: 12, ratio: .75, label: { en: 'Truth', zh: '真值' }, caption: { en: 'The same scene under neutral light.', zh: '同一場景在中性光源下的樣子。' } }
    ],
    controls: [
      { id: 'T', type: 'range', label: { en: 'Colour temperature', zh: '色溫' }, min: 2500, max: 10000, step: 100, value: 2800, unit: ' K' },
      { id: 'q', type: 'range', label: { en: 'Share of grass', zh: '草地比例' }, min: 10, max: 90, step: 5, value: 10, unit: '%' },
      { id: 'm', type: 'select', label: { en: 'Assumption', zh: '假設' }, value: 'gray', options: [{ value: 'gray', label: { en: 'The average is grey', zh: '平均是灰色' } }, { value: 'max', label: { en: 'The brightest value is white', zh: '最亮的數值是白色' } }] }
    ],
    readouts: [{ id: 't', label: { en: 'True light, R : G : B', zh: '真實光源 R : G : B' } }, { id: 'e', label: { en: 'Estimated light', zh: '估計的光源' } }, { id: 'a', label: { en: 'Angle between them', zh: '兩者的夾角' } }],
    draw: function (d) {
      var S = d.memo('s', [d.v.q], function () { return M.wbScene(d.v.q / 100); }), L = M.light(d.v.T), rec = CV.rgb(96, 72, function (x, y) { var i = y * 96 + x; return [S.r[i] * L[0], S.g[i] * L[1], S.b[i] * L[2]]; }), E = M.estimate(rec, d.v.m);
      function show(id, k) { var p = d.panels[id]; D.image(p.ctx, CV.rgb(96, 72, function (x, y) { var i = y * 96 + x; return [M.enc(rec.r[i] * k[0]), M.enc(rec.g[i] * k[1]), M.enc(rec.b[i] * k[2])]; }), 0, 0, p.w, p.h); }
      var ex = 1 / Math.max(L[0], 1, L[2]); show('a', [ex, ex, ex]); show('b', E.map(function (v) { return 1 / v; })); show('c', L.map(function (v) { return 1 / v; }));
      var f = function (a) { return a.map(function (v) { return CV.fix(v, 2); }).join(' : '); }; d.out('t', f(L)); d.out('e', f(E)); d.out('a', CV.fix(M.angle(L, E), 1) + '°');
    }
  });

  /* ───────────────────────────── 6. rolling shutter ───────────────────────────── */
  M.prop = function (u, v, turn) { var r = Math.hypot(u, v); if (r < .1) return true; if (r > .82) return false; var c = Math.cos(2 * Math.PI * turn), s = Math.sin(2 * Math.PI * turn); return Math.abs(u * c + v * s) < .075 || Math.abs(v * c - u * s) < .075; };   // four straight blades of constant width
  M.posts = function (u, v, shift) { var a = (u - shift) % .5; if (a < 0) a += .5; return Math.abs(a - .25) < .07; };                // u from 0 to 1 across the frame
  reg('cp-rolling', {
    title: { en: 'A picture without a single moment', zh: '一張沒有單一時刻的照片' },
    try: { en: 'Raise the speed from 0 to 30 with the propeller. Set the readout time to 0. Then choose the posts and a readout of 20 ms.', zh: '選擇螺旋槳，把速度從 0 調到 30。接著把讀出時間設為 0，最後改選直柱，讀出時間設為 20 ms。' },
    observe: { en: 'The left picture is always correct. In the right picture the blades bend and differ in width, although they are identical and rigid. Posts stay straight but lean, because each row sees them shifted by the same amount more than the row above. With a readout time of 0 both pictures agree.', zh: '左圖永遠正確。右圖的葉片彎曲且寬度不一，但它們其實相同且不會變形。直柱仍是直的，卻會傾斜，因為每一列看到的位移都比上一列多出固定的量。讀出時間為 0 時，兩張圖相同。' },
    panels: [
      { id: 'a', span: 6, spanM: 6, ratio: 1, maxH: 300, label: { en: 'All rows at one instant', zh: '所有列同時拍攝' } },
      { id: 'b', span: 6, spanM: 6, ratio: 1, maxH: 300, label: { en: 'Row after row', zh: '逐列拍攝' }, caption: { en: 'Top row first. Each row is an instant; motion blur is left out.', zh: '由最上列開始。每一列代表一個瞬間，未加入動態模糊。' } }
    ],
    controls: [
      { id: 'o', type: 'select', label: { en: 'Object', zh: '物件' }, value: 'prop', options: [{ value: 'prop', label: { en: 'Propeller', zh: '螺旋槳' } }, { value: 'post', label: { en: 'Posts seen from a train', zh: '從火車上看到的直柱' } }] },
      { id: 's', type: 'range', label: { en: 'Speed (turns, or frame widths, per second)', zh: '速度（每秒圈數，或每秒畫面寬度數）' }, min: 0, max: 30, step: 1, value: 15 },
      { id: 'T', type: 'range', label: { en: 'Readout time', zh: '讀出時間' }, min: 0, max: 33, step: 1, value: 20, unit: ' ms' },
      { id: 'go', type: 'button', primary: true, label: { en: 'Play in slow motion', zh: '慢動作播放' }, onClick: function (d) { if (d.running()) { d.stop(); return; } var n = 120; d.every(50, function () { d.state.t = (d.state.t || 0) + .001; return --n > 0; }); } }
    ],
    readouts: [{ id: 'm', label: { en: 'Movement during the readout', zh: '讀出期間的移動量' } }, { id: 'l', label: { en: 'Lean of the posts', zh: '直柱傾斜角度' } }],
    draw: function (d) {
      var N = 160, s = d.v.s, T = d.v.T / 1000, t0 = d.state.t || 0, C = d.colors, dark = d.dark;
      ['a', 'b'].forEach(function (id) {
        var p = d.panels[id], z = Math.min(p.w, p.h), im = CV.img(N, N, function (x, y) { var t = t0 + (id === 'b' ? T * y / N : 0), u = (x + .5) / N, v = (y + .5) / N, on = d.v.o === 'prop' ? M.prop(2 * u - 1, 2 * v - 1, s * t + .08) : M.posts(u, v, s * t); return on ? (dark ? 225 : 45) : (dark ? 40 : 238); });
        D.image(p.ctx, im, (p.w - z) / 2, 0, z, z);
      });
      var mv = s * T; d.out('m', d.v.o === 'prop' ? { en: CV.fix(mv, 2) + ' turns', zh: CV.fix(mv, 2) + ' 圈' } : { en: CV.fix(mv, 2) + ' widths', zh: CV.fix(mv, 2) + ' 個畫面寬' });
      d.out('l', d.v.o === 'prop' ? { en: 'not used', zh: '不適用' } : CV.fix(Math.atan(mv) / RAD, 1) + '°');
    }
  });

  /* ───────────────────────────── 7. measured detail against a prior ───────────────────────────── */
  var F = { '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111', '3': '11111000100010000010000011000101110', '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110', '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000', '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001001100',
    A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110', J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001', N: '10001100011100110101100111000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001', Y: '10001100011000101010001000010000100', Z: '11111000010001000100010001000011111' };
  F['0'] = '01110100011001110101110011000101110';
  var KEYS = Object.keys(F), GW = 8, GH = 10, NG = GW * GH;                    // a glyph of 5 × 7 squares in a cell of 8 × 10 squares
  var ALIEN = ['00100010101000111111001000010011111', '11011110110010000100001001101111011', '10101010101111100100111111010110101', '11100001000111000010111000100000111'];     // four signs that are in no alphabet
  M.cell = function (bits) { var a = new Float64Array(NG); for (var r = 0; r < 7; r++) for (var c = 0; c < 5; c++) if (bits[r * 5 + c] === '1') a[(r + 1) * GW + c + 1] = 1; return a; };
  M.keys = KEYS; M.glyph = KEYS.map(function (k) { return M.cell(F[k]); }); M.alien = ALIEN.map(M.cell);
  /* one-dimensional box average of n squares by pixels of width p starting at −shift; rows of weights */
  M.box = function (n, p, shift) { var R = []; for (var a = -shift; a < n - 1e-9; a += p) { var w = new Float64Array(n); for (var i = 0; i < n; i++) w[i] = Math.max(0, Math.min(a + p, i + 1) - Math.max(a, i)) / p; R.push(w); } return R; };
  M.camera = function (perLetter, frames, seed) { var p = 7 / perLetter, r = CV.rng(seed), out = []; for (var k = 0; k < frames; k++) { var sx = k ? r() * p : 0, sy = k ? r() * p : 0; out.push({ X: M.box(GW, p, sx), Y: M.box(GH, p, sy) }); } return out; };
  M.shoot = function (cam, a) { return cam.map(function (f) { return f.Y.map(function (wy) { return f.X.map(function (wx) { var s = 0; for (var j = 0; j < GH; j++) if (wy[j]) for (var i = 0; i < GW; i++) s += wy[j] * wx[i] * a[j * GW + i]; return s; }); }); }); };
  function flat(Y) { var o = []; Y.forEach(function (f) { f.forEach(function (r) { r.forEach(function (v) { o.push(v); }); }); }); return o; }
  /* exact posterior over the 36 known signs, all equally likely beforehand, Gaussian noise of standard deviation s */
  M.posterior = function (tables, y, s) { var l = tables.map(function (t) { var e = 0; for (var i = 0; i < y.length; i++) e += (y[i] - t[i]) * (y[i] - t[i]); return -e / (2 * s * s); }), m = Math.max.apply(null, l), w = l.map(function (v) { return Math.exp(v - m); }), z = w.reduce(function (a, b) { return a + b; }, 0); return w.map(function (v) { return v / z; }); };
  M.pick = function (w, u) { for (var i = 0; i < w.length; i++) { u -= w[i]; if (u <= 0) return i; } return w.length - 1; };
  /* least squares with a weak pull towards zero: uses the measurements only, no knowledge of letters */
  M.normal = function (cam, lam) {
    var A = [], k = cam.map(function (f) { var g = function (W, n) { var G = []; for (var i = 0; i < n; i++) { G.push(new Float64Array(n)); for (var j = 0; j < n; j++) { var s = 0; W.forEach(function (w) { s += w[i] * w[j]; }); G[i][j] = s; } } return G; }; return { x: g(f.X, GW), y: g(f.Y, GH) }; });
    for (var a = 0; a < NG; a++) { A.push(new Float64Array(NG)); for (var b = 0; b <= a; b++) { var s = a === b ? lam : 0; k.forEach(function (q) { s += q.y[Math.floor(a / GW)][Math.floor(b / GW)] * q.x[a % GW][b % GW]; }); A[a][b] = s; } }
    for (var j = 0; j < NG; j++) { for (var i = j; i < NG; i++) { var t = A[i][j]; for (var m = 0; m < j; m++) t -= A[i][m] * A[j][m]; A[i][j] = i === j ? Math.sqrt(Math.max(t, 1e-12)) : t / A[j][j]; } }      // Cholesky
    return A;
  };
  M.solve = function (Lo, cam, Y) {
    var b = new Float64Array(NG), i, j; cam.forEach(function (f, n) { f.Y.forEach(function (wy, r) { f.X.forEach(function (wx, c) { var v = Y[n][r][c]; for (j = 0; j < GH; j++) if (wy[j]) for (i = 0; i < GW; i++) b[j * GW + i] += wy[j] * wx[i] * v; }); }); });
    for (i = 0; i < NG; i++) { for (j = 0; j < i; j++) b[i] -= Lo[i][j] * b[j]; b[i] /= Lo[i][i]; } for (i = NG - 1; i >= 0; i--) { for (j = i + 1; j < NG; j++) b[i] -= Lo[j][i] * b[j]; b[i] /= Lo[i][i]; } return b;
  };
  var WORDS = { a: 'R8B5', b: 'Q0DO', c: 'TX47' };
  function truth(id) { return id === 'x' ? M.alien : WORDS[id].split('').map(function (c) { return M.glyph[KEYS.indexOf(c)]; }); }
  reg('cp-prior', {
    title: { en: 'Four distant signs, read by a sensor and by a prior', zh: '四個遠方的符號：感測器與先驗各自怎麼看' },
    try: { en: 'Lower the pixels per letter from 7 to 4, then raise the number of frames to 16. Go back to one frame and 2 pixels and press “Photograph again” a few times. Finally choose “Signs from no alphabet” at 7 pixels.', zh: '把每個字母的像素數從 7 降到 4，再把張數增加到 16。接著回到一張、2 個像素，多按幾次「重新拍攝」。最後在 7 個像素下選擇「不屬於任何字母表的符號」。' },
    observe: { en: 'The picture from the prior is sharp at every setting, also when it is wrong. At 4 pixels, 16 shifted frames make the letters readable from the measurements alone. At 2 pixels and one frame, new photographs of the same signs give different letters. Signs that the prior does not know are replaced by letters and digits that it does know, often with a probability near 100%.', zh: '由先驗產生的影像在任何設定下都很清晰，錯的時候也一樣。在 4 個像素時，16 張有位移的影像只靠量測值就能讓字母變得可讀。在 2 個像素、一張影像時，重拍同樣的符號會得到不同的字母。先驗不認識的符號，會被換成它認識的字母或數字，機率還常常接近 100%。' },
    panels: [
      { id: 'a', span: 6, ratio: .3125, label: { en: 'Scene', zh: '場景' } },
      { id: 'b', span: 6, ratio: .3125, label: { en: 'First frame', zh: '第一張影像' } },
      { id: 'c', span: 6, ratio: .3125, label: { en: 'Solved from the measurements only', zh: '只用量測值求解' }, caption: { en: 'Regularised least squares over all frames.', zh: '對所有影像做正則化最小平方。' } },
      { id: 'e', span: 6, ratio: .3125, label: { en: 'Drawn with the prior', zh: '借助先驗繪製' }, caption: { en: 'One sample from the posterior over 36 letters and digits.', zh: '從 36 個字母與數字的後驗分布抽取一個樣本。' } },
      { id: 'p', span: 12, height: function (w) { return w * (w < 500 ? .42 : .135); }, label: { en: 'What the prior considers possible', zh: '先驗認為可能的答案' }, caption: { en: 'The three most probable characters for each sign.', zh: '每個符號最可能的三個字元。' } }
    ],
    controls: [
      { id: 'w', type: 'select', label: { en: 'Signs', zh: '符號' }, value: 'a', options: [{ value: 'a', label: 'R8B5' }, { value: 'b', label: 'Q0DO' }, { value: 'c', label: 'TX47' }, { value: 'x', label: { en: 'Signs from no alphabet', zh: '不屬於任何字母表的符號' } }] },
      { id: 'r', type: 'range', label: { en: 'Pixels per letter height', zh: '每個字母高度的像素數' }, min: 1, max: 10, step: .5, value: 7 },
      { id: 'n', type: 'range', label: { en: 'Number of frames', zh: '張數' }, min: 1, max: 16, step: 1, value: 1 },
      { id: 's', type: 'range', label: { en: 'Noise (share of full contrast)', zh: '雜訊（占全對比的比例）' }, min: .02, max: .3, step: .01, value: .1 },
      { id: 'go', type: 'button', primary: true, label: { en: 'Photograph again', zh: '重新拍攝' }, onClick: function (d) { d.state.seed = (d.state.seed || 1) + 1; } }
    ],
    readouts: [{ id: 'k', label: { en: 'Characters wrong in this picture', zh: '這張影像中錯誤的字元' } }, { id: 'q', label: { en: 'Mean probability given to the drawn characters', zh: '所繪字元的平均機率' } }, { id: 'h', label: { en: 'Wrong over 100 new photographs', zh: '重拍 100 次的錯誤率' } }],
    draw: function (d) {
      var v = d.v, seed = d.state.seed || 1, cam = d.memo('cam', [v.r, v.n], function () { return M.camera(v.r, v.n, 77); }), tab = d.memo('tab', [cam], function () { return M.glyph.map(function (g) { return flat(M.shoot(cam, g)); }); });
      var Lo = d.memo('lo', [cam, v.s], function () { return M.normal(cam, Math.max(.004, v.s * v.s * 4)); }), T = truth(v.w), rows = d.memo('clean', [cam, v.w], function () { return T.map(function (g) { return M.shoot(cam, g); }); });
      function one(sd) { var r = CV.rng(1000 + sd); return rows.map(function (Y) { var N = Y.map(function (f) { return f.map(function (q) { return q.map(function (x) { return x + v.s * r.normal(0, 1); }); }); }), w = M.posterior(tab, flat(N), v.s); return { Y: N, w: w, i: M.pick(w, r()) }; }); }
      var R = d.memo('one', [rows, v.s, seed, tab], function () { return one(seed); });
      function cell(id, k, w, h, f) { var p = d.panels[id], cw = p.w / 4, ch = Math.min(p.h, cw * 1.25), im = CV.img(w, h, f); p.ctx.save(); p.ctx.beginPath(); p.ctx.rect(k * cw + 2, 0, cw - 4, ch); p.ctx.clip(); return { p: p, x: k * cw + 2, w: cw - 4, h: ch, im: im }; }
      function show(q, sx, sy) { D.image(q.p.ctx, q.im, q.x, 0, sx || q.w, sy || q.h); q.p.ctx.restore(); }
      var ink = function (x) { return 235 - 205 * CV.clamp(x, 0, 1); }, wrong = 0, conf = 0;
      R.forEach(function (o, k) {
        show(cell('a', k, GW, GH, function (x, y) { return ink(T[k][y * GW + x]); }));
        var Y0 = o.Y[0], q = cell('b', k, Y0[0].length, Y0.length, function (x, y) { return ink(Y0[y][x]); }), pw = 7 / v.r; show(q, q.w * pw * Y0[0].length / GW, q.h * pw * Y0.length / GH);
        var u = M.solve(Lo, cam, o.Y); show(cell('c', k, GW, GH, function (x, y) { return ink(u[y * GW + x]); }));
        show(cell('e', k, GW, GH, function (x, y) { return ink(M.glyph[o.i][y * GW + x]); }));
        conf += o.w[o.i] / 4; if (v.w === 'x' || WORDS[v.w][k] !== KEYS[o.i]) wrong++;
        var p = d.panels.p, sm = p.w < 500, x0 = p.w / 4 * k + 4, ord = o.w.map(function (_, i) { return i; }).sort(function (a, b) { return o.w[b] - o.w[a]; }).slice(0, 3), rh = Math.min(30, p.h / 3.3), bw = p.w / 4 - (sm ? 22 : 80);
        ord.forEach(function (i, n) { var y = n * rh + 6, on = i === o.i; D.text(p.ctx, KEYS[i], x0, y + rh * .5, { base: 'middle', size: 14, bold: on, color: on ? d.colors.c2 : d.colors.ink }); p.ctx.fillStyle = on ? d.colors.c2 : d.colors.ink3; p.ctx.fillRect(x0 + 16, y + rh * .2, Math.max(1, bw * o.w[i]), rh * (sm ? .28 : .6)); D.text(p.ctx, pct(o.w[i]), sm ? x0 + 16 : x0 + 20 + bw, sm ? y + rh * .85 : y + rh * .5, { base: 'middle', size: 12, color: d.colors.ink2 }); });
      });
      var rate = d.memo('rate', [rows, tab, v.s, v.w], function () { if (v.w === 'x') return 1; var e = 0, W = WORDS[v.w]; for (var t = 0; t < 100; t++) one(5000 + t).forEach(function (o, k) { if (KEYS[o.i] !== W[k]) e++; }); return e / 400; });
      d.out('k', wrong + ' / 4'); d.out('q', pct(conf)); d.out('h', pct(rate));
    }
  });
})();
