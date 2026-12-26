/* Chapter 2, Image Formation: interactive figures.
   Every result is computed here from procedural images and the formulas of the chapter; nothing is precomputed. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', RGBC = ['c2', 'c3', 'c1'];                 // R, G, B are drawn with the site's orange-red, green and blue

  /* ───────────────────────────── 1. pinhole: geometry against diffraction ───────────────────────────── */
  function J0(x) {                                                // rational approximation, error below 1e-7
    var a = Math.abs(x), y, z, p, q;
    if (a < 8) { y = x * x; p = 57568490574 + y * (-13362590354 + y * (651619640.7 + y * (-11214424.18 + y * (77392.33017 + y * -184.9052456)))); q = 57568490411 + y * (1029532985 + y * (9494680.718 + y * (59272.64853 + y * (267.8532712 + y)))); return p / q; }
    z = 8 / a; y = z * z; var t = a - .785398164;
    p = 1 + y * (-.1098628627e-2 + y * (.2734510407e-4 + y * (-.2073370639e-5 + y * .2093887211e-6)));
    q = -.1562499995e-1 + y * (.1430488765e-3 + y * (-.6911147651e-5 + y * (.7621095161e-6 - y * .934945152e-7)));
    return Math.sqrt(.636619772 / a) * (Math.cos(t) * p - z * Math.sin(t) * q);
  }
  /* Fresnel diffraction of a distant point behind a circular hole. All lengths in units of sqrt(wavelength × distance),
     so one function serves every camera. Returns the intensity on a radial grid and the diameter that holds 84% of the light. */
  function spot(dl) {
    var a = dl / 2, R = .75 * dl + 3.4 / dl, n = 170, m = Math.ceil(40 + 12 * a * (a + 2 * R)), I = new Float64Array(n + 1), h = R / n, k, j;
    for (k = 0; k <= n; k++) { var re = 0, im = 0, r = k * h; for (j = 0; j < m; j++) { var p = (j + .5) / m * a, w = J0(2 * Math.PI * p * r) * p, f = Math.PI * p * p; re += w * Math.cos(f); im += w * Math.sin(f); } I[k] = (re * re + im * im) * a * a / m / m; }
    var tot = a * a / 2 / (4 * Math.PI * Math.PI), s = 0, w84 = 2 * R;
    for (k = 1; k <= n; k++) { var s1 = s + h * (I[k] * k * h + I[k - 1] * (k - 1) * h) / 2; if (s < .838 * tot && s1 >= .838 * tot) { w84 = 2 * h * (k - 1 + (.838 * tot - s) / (s1 - s)); break; } s = s1; }
    return { I: I, h: h, R: R, width: w84 };
  }
  var PX = .1;                                                    // mm on the film per picture element
  function chart1() {
    var im = CV.img(120, 80, 12), put = function (s, px, x, y) { var t = CV.test.text(s, px, 245, 12, 0); for (var j = 0; j < t.h; j++) for (var i = 0; i < t.w; i++) if (x + i < 120 && y + j < 80) im.d[(y + j) * 120 + x + i] = t.d[j * t.w + i]; };
    put('LENS', 4, 14, 7); put('VISION', 2, 25, 43); put('THIS IS A TINY LINE', 1, 3, 65); return im;
  }
  function convolve(im, K, r) {                                   // zero outside, plain loops for speed
    var w = im.w, h = im.h, o = CV.img(w, h), n = 2 * r + 1, base = im.d[0];
    for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) { var k = K[(j + r) * n + i + r]; if (k < 1e-7) continue; for (var y = Math.max(0, -j); y < Math.min(h, h - j); y++) { var p = y * w, q = (y + j) * w + i; for (var x = Math.max(0, -i), e = Math.min(w, w - i); x < e; x++) o.d[p + x] += k * (im.d[q + x] - base); } }
    for (i = 0; i < o.d.length; i++) o.d[i] += base; return o;
  }
  var pinCurve, pinBest;                                         // the same for every setting, so computed once
  reg('form-pinhole', {
    title: { en: 'How small should the hole be?', zh: '針孔應該多小？' },
    try: { en: 'Make the hole smaller, step by step, and stop where the letters are sharpest. Then go on to the smallest hole. Finally tick the fixed exposure time.', zh: '逐步縮小針孔，在文字最清楚的地方停下來，再繼續縮到最小。最後勾選固定曝光時間。' },
    observe: { en: 'The blur first shrinks with the hole and then grows again. The minimum lies where the straight-line shadow of the hole and the diffraction spot are about equally wide. A longer camera needs a larger hole. With a fixed exposure time the sharpest hole gives a dark picture.', zh: '模糊先隨針孔縮小而減輕，之後又變嚴重。最小值出現在針孔的直線投影與繞射光斑大約同寬之處。相機越長，最佳針孔越大。若曝光時間固定，最清楚的針孔拍出的影像很暗。' },
    panels: [
      { id: 'im', span: 5, ratio: 80 / 120, label: { en: 'Picture on the film', zh: '底片上的影像' }, caption: { en: 'A distant sign, 12 mm wide on the film, in light of 550 nm.', zh: '遠方的招牌，在底片上寬 12 mm，光的波長為 550 nm。' } },
      { id: 'sp', span: 3, ratio: 1, label: { en: 'Image of one point', zh: '單一光點的成像' }, caption: { en: 'Image of a single far point, 3 mm wide. Dashed: the hole.', zh: '遠處單一光點的成像，範圍寬 3 mm。虛線：針孔大小。' } },
      { id: 'pl', span: 4, ratio: .95, label: { en: 'Blur against hole diameter', zh: '模糊寬度與針孔直徑的關係' }, caption: { en: 'Diameter that holds 84% of the light.', zh: '涵蓋 84% 光量的直徑。' } }
    ],
    controls: [
      { id: 'e', type: 'range', label: { en: 'Hole diameter d', zh: '針孔直徑 d' }, min: -1.15, max: .3, step: .05, value: .1, format: function (v) { return CV.fix(Math.pow(10, v), 2) + ' mm'; } },
      { id: 'f', type: 'range', label: { en: 'Distance to the film f', zh: '針孔到底片的距離 f' }, min: 40, max: 200, step: 10, value: 100, unit: ' mm' },
      { id: 't', type: 'checkbox', label: { en: 'Keep the exposure time fixed', zh: '曝光時間固定' }, value: false }
    ],
    readouts: [{ id: 'g', label: { en: 'Shadow of the hole (geometry)', zh: '針孔的投影（幾何）' } }, { id: 'a', label: { en: 'Diffraction, 2.44 λf/d', zh: '繞射 2.44 λf/d' } }, { id: 'w', label: { en: 'Computed blur', zh: '計算所得的模糊' } }, { id: 'o', label: { en: 'Best hole for this f', zh: '此 f 的最佳針孔' } }, { id: 'n', label: { en: 'f-number f/d', zh: '光圈值 f/d' } }],
    draw: function (d) {
      var dm = Math.pow(10, d.v.e), L = 550e-6 * d.v.f, u = Math.sqrt(L), mm = function (x) { return CV.fix(x, 2) + ' mm'; };
      var U = pinCurve = pinCurve || (function () { var x = [], y = []; for (var i = 0; i <= 30; i++) { x.push(.2 * Math.pow(50, i / 30)); y.push(spot(x[i]).width); } return { x: x, y: y }; })();
      var best = pinBest = pinBest || (function () { var b = [0, 9]; for (var q = 1.4; q < 2; q += .02) { var w = spot(q).width; if (w < b[1]) b = [q, w]; } return b; })();
      var S = d.memo('S', [dm, L], function () { return spot(dm / u); }), at = function (r) { var q = r / u / S.h, i = Math.floor(q); return i >= S.I.length - 1 ? 0 : S.I[i] + (q - i) * (S.I[i + 1] - S.I[i]); };
      var src = d.memo('src', [], chart1);
      var out = d.memo('out', [S], function () {
        var r = Math.min(34, Math.ceil(S.R * u / PX)), n = 2 * r + 1, K = new Float64Array(n * n), s = 0, q = 5; for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { var v = 0; for (var b = 0; b < q; b++) for (var a = 0; a < q; a++) v += at(PX * Math.hypot(i - r + (a + .5) / q - .5, j - r + (b + .5) / q - .5)); K[j * n + i] = v; s += v; }
        for (i = 0; i < K.length; i++) K[i] /= s; return convolve(src, K, r);
      });
      var gain = d.v.t ? Math.pow(dm / d.v.f / (1 / 100), 2) : 1, p = d.panels.im; D.image(p.ctx, CV.map(out, function (v) { return Math.min(255, v * gain); }), 0, 0, p.w, p.h, { smooth: true });
      p = d.panels.sp; var N = 100, c0 = Math.max(1e-12, Math.max.apply(null, Array.from(S.I))); D.image(p.ctx, CV.img(N, N, function (x, y) { return 255 * Math.pow(at(3 / N * Math.hypot(x - N / 2 + .5, y - N / 2 + .5)) / c0, .6); }), 0, 0, p.w, p.h, { smooth: true });
      p.ctx.save(); p.ctx.setLineDash([5, 4]); p.ctx.strokeStyle = MARK; p.ctx.lineWidth = 1.8; p.ctx.beginPath(); p.ctx.arc(p.w / 2, p.h / 2, dm / 2 * p.w / 3, 0, 7); p.ctx.stroke(); p.ctx.restore();
      p = d.panels.pl; var X = U.x.map(function (x) { return x * u; }), C = d.colors, pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 2], ylim: [0, 2], xticks: [0, .5, 1, 1.5, 2], yticks: [0, .5, 1, 1.5, 2], xlabel: { en: 'hole d (mm)', zh: '針孔 d（mm）' }, ylabel: { en: 'blur (mm)', zh: '模糊（mm）' }, series: [
        { type: 'line', x: [0, 2.2], y: [0, 2.2], color: C.c1, dash: true, width: 1.6, label: { en: 'geometry', zh: '幾何' } }, { type: 'line', x: X, y: X.map(function (x) { return 2.44 * L / x; }), color: C.c3, dash: [2, 4], width: 2, label: { en: 'diffraction', zh: '繞射' } }, { type: 'line', x: X, y: U.y.map(function (y) { return y * u; }), color: C.c2, width: 2.6, label: { en: 'computed', zh: '計算值' } }] });
      D.dot(p.ctx, pl.X(dm), pl.Y(Math.min(2, S.width * u)), 6, C.c2, C.paper);
      d.out('g', mm(dm)); d.out('a', mm(2.44 * L / dm)); d.out('w', mm(S.width * u)); d.out('o', mm(best[0] * u)); d.out('n', 'f/' + CV.fmt(d.v.f / dm));
    }
  });

  /* ───────────────────────────── 2. refraction ───────────────────────────── */
  var MEDIA = [{ value: 1, label: { en: 'Air, n = 1.00', zh: '空氣，n = 1.00' } }, { value: 1.33, label: { en: 'Water, n = 1.33', zh: '水，n = 1.33' } }, { value: 1.52, label: { en: 'Glass, n = 1.52', zh: '玻璃，n = 1.52' } }, { value: 2.42, label: { en: 'Diamond, n = 2.42', zh: '鑽石，n = 2.42' } }];
  reg('form-refraction', {
    title: { en: 'A ray meets a boundary', zh: '光線遇到介面' },
    try: { en: 'Increase the angle from 0° for light that goes from air into glass. Then swap the two media and increase it again.', zh: '先讓光從空氣進入玻璃，把角度由 0° 逐漸加大。接著對調兩種介質，再次加大角度。' },
    observe: { en: 'At 0° the ray goes straight on, although the waves are already slower and closer together. Into the denser medium the ray turns towards the normal. On the way out it turns away from it, and beyond the critical angle nothing passes: all light is reflected.', zh: '在 0° 時光線直進，但波速已變慢、波前間距已變密。進入較密的介質時，光線偏向法線；離開時則偏離法線，超過臨界角後就沒有光穿過，全部反射。' },
    panels: [
      { id: 'a', span: 7, ratio: .72, label: { en: 'Ray, normal and wavefronts', zh: '光線、法線與波前' }, caption: { en: 'Thin bars are wavefronts, one wavelength apart (enlarged).', zh: '短線為波前，間隔一個波長（已放大）。' } },
      { id: 'b', span: 5, ratio: 1, label: { en: 'Angle out against angle in', zh: '折射角與入射角的關係' }, caption: { en: 'Angle of refraction. Dashed: no bending.', zh: '折射角曲線。虛線：不偏折。' } }
    ],
    controls: [
      { id: 't', type: 'range', label: { en: 'Angle of incidence θ₁', zh: '入射角 θ₁' }, min: 0, max: 89, step: 1, value: 45, unit: '°' },
      { id: 'n1', type: 'select', label: { en: 'From (above)', zh: '來自（上方）' }, value: 1, options: MEDIA },
      { id: 'n2', type: 'select', label: { en: 'Into (below)', zh: '進入（下方）' }, value: 1.52, options: MEDIA },
      { id: 'sw', type: 'button', label: { en: 'Swap the media', zh: '對調介質' }, onClick: function (d) { var q = d.v.n1; d.v.n1 = d.v.n2; d.v.n2 = q; } }
    ],
    readouts: [{ id: 't2', label: { en: 'Angle of refraction θ₂', zh: '折射角 θ₂' } }, { id: 'tc', label: { en: 'Critical angle', zh: '臨界角' } }, { id: 'v', label: { en: 'Speed below / speed above', zh: '下方波速 ÷ 上方波速' } }, { id: 'r', label: { en: 'Reflected share (unpolarised)', zh: '反射比例（非偏振光）' } }],
    draw: function (d) {
      var n1 = d.v.n1, n2 = d.v.n2, a = d.v.t * Math.PI / 180, s = n1 / n2 * Math.sin(a), tir = s > 1, b = tir ? 0 : Math.asin(s), C = d.colors, p = d.panels.a, c = p.ctx, x0 = p.w / 2, y0 = p.h / 2, R = Math.min(x0, y0) * 1.02, W = p.w / 13;
      var tint = function (n) { return .06 + .3 * (n - 1); }; c.save(); c.fillStyle = C.c1; c.globalAlpha = tint(n1) - .05; c.fillRect(0, 0, p.w, y0); c.globalAlpha = tint(n2) - .05; c.fillRect(0, y0, p.w, y0); c.restore();
      D.line(c, 0, y0, p.w, y0, C.ink2, 1.5); D.line(c, x0, 6, x0, p.h - 6, C.ink3, 1.2, true);
      var ca = Math.cos(a), sa = Math.sin(a), rr = tir ? 1 : n1 === n2 ? 0 : (Math.pow((n1 * ca - n2 * Math.cos(b)) / (n1 * ca + n2 * Math.cos(b)), 2) + Math.pow((n1 * Math.cos(b) - n2 * ca) / (n1 * Math.cos(b) + n2 * ca), 2)) / 2;
      var ray = function (dx, dy, col, inward, lam, alpha) { c.save(); c.globalAlpha = alpha; var x1 = x0 + dx * R, y1 = y0 + dy * R; inward ? D.arrow(c, x1, y1, x0, y0, col, 2.6) : D.arrow(c, x0, y0, x1, y1, col, 2.6); for (var q = lam * .5; q < R * .86; q += lam) { var X = x0 + dx * q, Y = y0 + dy * q; D.line(c, X - dy * 11, Y + dx * 11, X + dy * 11, Y - dx * 11, col, 1.4); } c.restore(); };
      ray(-sa, -ca, C.c2, true, W / n1, 1); if (rr > 0) ray(sa, -ca, C.c5, false, W / n1, Math.max(.28, Math.min(1, rr * 2))); if (!tir) ray(Math.sin(b), Math.cos(b), C.c3, false, W / n2, 1);
      var arc = function (from, to, r) { c.beginPath(); c.strokeStyle = C.ink; c.lineWidth = 1.3; c.arc(x0, y0, r, Math.min(from, to), Math.max(from, to)); c.stroke(); };
      if (d.v.t > 4) { arc(-Math.PI / 2 - a, -Math.PI / 2, R * .34); D.text(c, 'θ₁', x0 - Math.sin(a / 2) * R * .46, y0 - Math.cos(a / 2) * R * .46 + 5, { align: 'center', halo: true }); }
      if (!tir && b > .07) { arc(Math.PI / 2 - b, Math.PI / 2, R * .34); D.text(c, 'θ₂', x0 + Math.sin(b / 2) * R * .48, y0 + Math.cos(b / 2) * R * .48 + 5, { align: 'center', halo: true }); }
      D.text(c, 'n₁ = ' + CV.fix(n1, 2), p.w - 10, 20, { align: 'right', halo: true }); D.text(c, 'n₂ = ' + CV.fix(n2, 2), p.w - 10, p.h - 10, { align: 'right', halo: true }); if (tir) D.text(c, { en: 'total internal reflection', zh: '全反射' }, x0, y0 + 30, { align: 'center', bold: true });
      p = d.panels.b; var X = [], Y = []; for (var i = 0; i <= 180; i++) { var q = n1 / n2 * Math.sin(i / 2 * Math.PI / 180); X.push(i / 2); Y.push(q > 1 ? NaN : Math.asin(q) * 180 / Math.PI); }
      var S = [{ type: 'line', x: [0, 90], y: [0, 90], color: C.ink3, dash: true, width: 1.3 }, { type: 'line', x: X, y: Y, color: C.c3, width: 2.6 }], tc = n1 > n2 ? Math.asin(n2 / n1) * 180 / Math.PI : null; if (tc) S.push({ type: 'vline', x: tc, color: C.c5, dash: true, label: { en: 'critical', zh: '臨界角' } });
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 90], ylim: [0, 90], equal: true, xticks: [0, 30, 60, 90], yticks: [0, 30, 60, 90], xlabel: 'θ₁ (°)', ylabel: 'θ₂ (°)', series: S }); if (!tir) D.dot(p.ctx, pl.X(d.v.t), pl.Y(b * 180 / Math.PI), 6, C.c2, C.paper);
      d.out('t2', tir ? { en: 'none', zh: '無' } : CV.fix(b * 180 / Math.PI, 1) + '°'); d.out('tc', tc ? CV.fix(tc, 1) + '°' : { en: 'none', zh: '無' }); d.out('v', CV.fix(n1 / n2, 2)); d.out('r', CV.fix(100 * rr, 1) + '%');
    }
  });

  /* ───────────────────────────── 3. thin lens ───────────────────────────── */
  var ZL = 520, ZR = 150, C0 = .5;                                // mm to the left and right of the lens; accepted blur in mm
  reg('form-lens', {
    title: { en: 'Focus and the circle of confusion', zh: '對焦與模糊圈' },
    try: { en: 'Move the sensor until the blur circle is smallest. Leave it there and drag the object away. Then halve the aperture. At last bring the object closer than f.', zh: '移動感測器，直到模糊圈最小。固定感測器後，把物體拖遠，再把光圈直徑減半。最後把物體移到比 f 更近的位置。' },
    observe: { en: 'Only one object distance is sharp for a given sensor position. The blur of the other distances is proportional to the aperture, so half the aperture gives half the blur and a longer sharp range. Closer than f the rays leave the lens still diverging and never meet.', zh: '感測器位置固定時，只有一個物距清晰。其他距離的模糊與光圈直徑成正比，因此光圈減半，模糊也減半，清晰範圍變長。物體比 f 更近時，光線離開鏡頭後仍然發散，永遠不會交會。' },
    panels: [
      { id: 'a', span: 12, height: function (w) { return Math.max(200, w * .36); }, label: { en: 'Rays from the object through the lens to the sensor', zh: '由物體經鏡頭到感測器的光線' }, caption: { en: 'Vertical sizes are enlarged. F: focal points. Drag the tip of the object.', zh: '垂直方向已放大。F 為焦點。可拖曳物體頂端。' } },
      { id: 'b', span: 8, ratio: .5, label: { en: 'Blur against object distance', zh: '模糊圈與物距的關係' }, caption: { en: 'Blur circle for every object distance at this sensor position. Shaded: blur up to 0.5 mm.', zh: '在此感測器位置下，各物距的模糊圈直徑。陰影：模糊不超過 0.5 mm。' } },
      { id: 's', span: 4, ratio: 1, label: { en: 'Blur circle on the sensor', zh: '感測器上的模糊圈' }, caption: { en: 'The blur circle on a grid of 0.5 mm.', zh: '間距 0.5 mm 格線上的模糊圈。' } }
    ],
    points: [{ id: 'o', panel: 'a', x: (ZL - 200) / (ZL + ZR), y: .5 - 22 / 90, bounds: [.03, .14, (ZL - 32) / (ZL + ZR), .44], step: 5 / (ZL + ZR), color: 'c1', label: { en: 'Tip of the object', zh: '物體頂端' } }],
    controls: [
      { id: 'vs', type: 'range', label: { en: 'Sensor distance', zh: '感測器距離' }, min: 45, max: 140, step: .5, value: 80, unit: ' mm' },
      { id: 'f', type: 'range', label: { en: 'Focal length f', zh: '焦距 f' }, min: 30, max: 80, step: 1, value: 50, unit: ' mm' },
      { id: 'A', type: 'range', label: { en: 'Aperture diameter A', zh: '光圈直徑 A' }, min: 2, max: 40, step: 1, value: 20, unit: ' mm' }
    ],
    readouts: [{ id: 'u', label: { en: 'Object distance u', zh: '物距 u' } }, { id: 'v', label: { en: 'Image distance v', zh: '像距 v' } }, { id: 'm', label: { en: 'Magnification v/u', zh: '放大率 v/u' } }, { id: 'c', label: { en: 'Blur circle c', zh: '模糊圈 c' } }, { id: 'n', label: { en: 'f-number', zh: '光圈值' } }, { id: 'r', label: { en: 'Range with c ≤ 0.5 mm', zh: 'c ≤ 0.5 mm 的範圍' } }],
    draw: function (d) {
      var C = d.colors, f = d.v.f, A = d.v.A, vs = d.v.vs, u = Math.max(5, ZL - d.pts.o.x * (ZL + ZR)), yo = (.5 - d.pts.o.y) * 90, inv = 1 / f - 1 / u, real = inv > 1e-5, v = real ? 1 / inv : Infinity, blur = function (U) { return A * vs * Math.abs(1 / f - 1 / U - 1 / vs); }, cc = blur(u);
      var p = d.panels.a, c = p.ctx, X = function (z) { return (z + ZL) / (ZL + ZR) * p.w; }, Y = function (y) { return p.h / 2 - y / 90 * p.h; };
      c.save(); c.beginPath(); c.rect(0, 0, p.w, p.h); c.clip();
      D.line(c, 0, Y(0), p.w, Y(0), C.ink3, 1.2); [f, -f].forEach(function (z) { D.dot(c, X(z), Y(0), 3.5, C.ink, C.paper); D.text(c, 'F', X(z), Y(0) + 18, { align: 'center', halo: true }); });
      D.ellipse(c, X(0), Y(0), 7, 22 / 90 * p.h, 0, C.accent, C.accentSoft, 1.6); [1, -1].forEach(function (s) { c.fillStyle = C.ink; c.fillRect(X(0) - 2.5, s > 0 ? 0 : Y(-A / 2), 5, s > 0 ? Y(A / 2) : p.h); });
      [A / 2, 0, -A / 2].forEach(function (h, i) { var k = (h - yo) / u - h / f; D.line(c, X(-u), Y(yo), X(0), Y(h), C.c1, i === 1 ? 1.4 : 1.9); D.line(c, X(0), Y(h), X(ZR), Y(h + k * ZR), C.c1, i === 1 ? 1.4 : 1.9); if (!real) D.line(c, X(0), Y(h), X(-ZL), Y(h - k * ZL), C.c1, 1, true); });
      D.arrow(c, X(-u), Y(0), X(-u), Y(yo), C.ink, 2.6); if (real && v < ZR) { D.arrow(c, X(v), Y(0), X(v), Y(-yo * v / u), C.c3, 2.6); }
      D.line(c, X(vs), 8, X(vs), p.h - 8, C.c2, 3); var ym = -yo * vs / u; D.line(c, X(vs), Y(ym) - cc / 90 * p.h / 2, X(vs), Y(ym) + cc / 90 * p.h / 2, C.c5, 7); D.text(c, { en: 'sensor', zh: '感測器' }, Math.min(X(vs) + 7, p.w - 48), p.h - 10, { color: C.c2, halo: true }); c.restore();
      var q = C0 / (A * vs), us = 1 / f - 1 / vs, near = us + q > 1e-9 ? 1 / (us + q) : null, far = us - q > 1e-6 ? 1 / (us - q) : Infinity; p = d.panels.b; var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [30, ZL], ylim: [0, 6], xlabel: { en: 'object distance u (mm)', zh: '物距 u（mm）' }, ylabel: { en: 'blur c (mm)', zh: '模糊圈 c（mm）' }, series: [{ type: 'hline', y: C0, color: C.ink3, dash: true }, { type: 'fn', f: function (U) { return blur(U); }, color: C.c1, width: 2.4 }] });
      if (near && near < ZL) { var x1 = pl.X(Math.max(30, near)), x2 = pl.X(Math.min(ZL, far)); p.ctx.save(); p.ctx.globalAlpha = .22; p.ctx.fillStyle = C.c3; if (x2 > x1) p.ctx.fillRect(x1, pl.box.y, x2 - x1, pl.box.h); p.ctx.restore(); }
      D.dot(p.ctx, pl.X(CV.clamp(u, 30, ZL)), pl.Y(Math.min(6, cc)), 6, C.c2, C.paper);
      p = d.panels.s; c = p.ctx; var g = p.w / 12, i; for (i = 0; i <= 12; i++) { D.line(c, i * g, 0, i * g, p.h, C.rule, 1); D.line(c, 0, i * g, p.w, i * g, C.rule, 1); } c.save(); c.beginPath(); c.rect(0, 0, p.w, p.h); c.clip(); D.ellipse(c, p.w / 2, p.h / 2, Math.max(2, cc / 2 * p.w / 6), Math.max(2, cc / 2 * p.w / 6), 0, C.c5, C.c5Soft, 2.5); c.restore();
      var no = { en: 'none (virtual image)', zh: '無（虛像）' }, mm = function (x, k) { return CV.fix(x, k) + ' mm'; };
      d.out('u', mm(u, 0)); d.out('v', real ? (v > 9999 ? '∞' : mm(v, 1)) : no); d.out('m', real ? CV.fix(v / u, 2) : no); d.out('c', mm(cc, 2)); d.out('n', 'f/' + CV.fix(f / A, 1));
      d.out('r', !near || near > 1e4 ? { en: 'none', zh: '無' } : far === Infinity ? CV.fix(near, 0) + ' mm – ∞' : CV.fix(near, 0) + '–' + CV.fix(far, 0) + ' mm');
    }
  });

  /* ───────────────────────────── 4. sampling and quantisation ───────────────────────────── */
  var N4 = 128;
  reg('form-sampling', {
    title: { en: 'Sampling and quantisation', zh: '取樣與量化' },
    try: { en: 'With the rings, raise the sampling step to 4 and look for rings that do not exist. Tick the filter. Then set the step back to 1, choose the smooth shading, and lower the number of bits.', zh: '選用同心環，把取樣間隔調到 4，找出原本不存在的圓環，再勾選濾波。接著把間隔調回 1，改選平滑明暗，並減少位元數。' },
    observe: { en: 'Fine rings do not simply vanish when the samples are too far apart: they return as coarse false rings. Blurring before sampling removes them, and that detail turns grey instead. With few bits a smooth shading breaks into bands with visible contours.', zh: '取樣點太疏時，細密的圓環不只是消失，還會變成粗大的假圓環再次出現。取樣前先模糊可以去除它們，該處細節則變成灰色。位元數少時，平滑的明暗會斷成色帶，出現明顯的輪廓線。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Original image with the sampled row', zh: '原影像與取樣列' }, caption: { en: 'Original. Line: the row plotted below.', zh: '原影像。橫線：下方曲線所取的列。' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'Sampled and quantised image', zh: '取樣並量化後的影像' }, caption: { en: 'After sampling and quantisation.', zh: '取樣與量化之後。' } },
      { id: 'e', span: 4, ratio: 1, label: { en: 'Difference', zh: '差異' }, caption: { en: 'Result minus original.', zh: '結果減去原影像。' } },
      { id: 'c', span: 12, height: function (w) { return Math.max(170, w * .24); }, label: { en: 'Grey values along the marked row', zh: '標示列上的灰階值' }, caption: { en: 'Grey values along the row. Dots: stored samples.', zh: '該列的灰階值。圓點：儲存下來的樣本。' } }
    ],
    points: [{ id: 'y', panel: 'a', x: .5, y: .5, bounds: [.5, .02, .5, .98], step: 1 / N4, color: 'c2', label: { en: 'Row to plot', zh: '要繪製的列' } }],
    controls: [
      { id: 'im', type: 'image', max: N4, label: { en: 'Image', zh: '影像' }, value: 'rings', options: [
        { value: 'rings', label: { en: 'Rings', zh: '同心環' }, make: function () { return CV.img(N4, N4, function (x, y) { x -= N4 / 2 - .5; y -= N4 / 2 - .5; return 127.5 + 115 * Math.cos(Math.PI * (x * x + y * y) / 210); }); } },
        { value: 'smooth', label: { en: 'Smooth shading', zh: '平滑明暗' }, make: function () { return CV.img(N4, N4, function (x, y) { return 25 + 205 * Math.exp(-(Math.pow(x - 45, 2) + Math.pow(y - 50, 2)) / 3600); }); } },
        { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.crop(CV.test.scene(172, N4), 22, 0, N4, N4); } }] },
      { id: 's', type: 'select', label: { en: 'Sampling step', zh: '取樣間隔' }, value: 1, options: [1, 2, 4, 8].map(function (s) { return { value: s, label: { en: s + ' px', zh: s + ' 像素' } }; }) },
      { id: 'pre', type: 'checkbox', label: { en: 'Blur before sampling', zh: '取樣前先模糊' }, value: false },
      { id: 'b', type: 'range', label: { en: 'Bits per sample', zh: '每個樣本的位元數' }, min: 1, max: 8, step: 1, value: 8, format: function (b) { return b + ' (' + Math.pow(2, b) + ')'; } }
    ],
    readouts: [{ id: 'n', label: { en: 'Samples', zh: '樣本數' } }, { id: 'k', label: { en: 'Storage', zh: '儲存量' } }, { id: 'r', label: { en: 'RMS difference', zh: '均方根差異' } }, { id: 'q', label: { en: 'Step / √12', zh: '量化間距 ÷ √12' } }],
    draw: function (d) {
      var im = d.image('im'), s = d.v.s, B = Math.pow(2, d.v.b), st = 255 / (B - 1), src = d.memo('pre', [im, s, d.v.pre], function () { return d.v.pre && s > 1 ? CV.blur(im, .5 * s) : im; }), W = Math.ceil(im.w / s), H = Math.ceil(im.h / s);
      var sm = d.memo('sm', [src, s, B], function () { return CV.img(W, H, function (x, y) { return Math.round(CV.at(src, x * s + (s >> 1), y * s + (s >> 1)) / st) * st; }); });
      var big = d.memo('big', [sm], function () { return CV.img(im.w, im.h, function (x, y) { return sm.d[Math.floor(y / s) * W + Math.floor(x / s)]; }); }), df = CV.sub(big, im), rms = 0; df.d.forEach(function (v) { rms += v * v; }); rms = Math.sqrt(rms / df.d.length);
      var F = function (p, I, o) { var k = Math.min(p.w / I.w, p.h / I.h), w = I.w * k, h = I.h * k; D.image(p.ctx, I, (p.w - w) / 2, (p.h - h) / 2, w, h, o); return [(p.w - w) / 2, (p.h - h) / 2, w, h]; };
      var p = d.panels.a, g = F(p, im), row = CV.clamp(Math.floor((d.pts.y.y * p.h - g[1]) / g[3] * im.h), 0, im.h - 1), R = Math.floor(row / s); D.line(p.ctx, g[0], g[1] + (row + .5) / im.h * g[3], g[0] + g[2], g[1] + (row + .5) / im.h * g[3], MARK, 2);
      F(d.panels.b, big); F(d.panels.e, df, { min: -200, max: 200, cmap: 'div' });
      p = d.panels.c; var xs = [], ys = [], X = [], Y = [], i, rs = Math.min(im.h - 1, R * s + (s >> 1)); for (i = 0; i < im.w; i++) { xs.push(i); ys.push(im.d[rs * im.w + i]); } for (i = 0; i < W; i++) { X.push(i * s + (s >> 1)); Y.push(sm.d[R * W + i]); }
      var C = d.colors; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, im.w - 1], ylim: [0, 262], yticks: [0, 128, 255], xlabel: { en: 'position x (px)', zh: '位置 x（像素）' }, series: [{ type: 'line', x: xs, y: ys, color: C.c1, width: 1.6, label: { en: 'original', zh: '原影像' } }, { type: 'line', x: X, y: Y, color: C.c2, width: 1.3, dash: true }, { type: 'scatter', x: X, y: Y, r: s === 1 ? 2 : 3.6, color: C.c2, label: { en: 'samples', zh: '樣本' } }] });
      d.out('n', W + ' × ' + H); d.out('k', { en: CV.fmt(W * H * d.v.b / 8) + ' bytes', zh: CV.fmt(W * H * d.v.b / 8) + ' 位元組' }); d.out('r', CV.fix(rms, 2)); d.out('q', CV.fix(st / Math.sqrt(12), 2));
    }
  });

  /* ───────────────────────────── 5. colour filter array and demosaicing ───────────────────────────── */
  var TILE = { RGGB: 'RGGB', BGGR: 'BGGR', GRBG: 'GRBG', GBRG: 'GBRG' };
  function colourAt(t, x, y) { return t[2 * (y & 1) + (x & 1)]; }
  function filterArray(im, t) { return CV.img(im.w, im.h, function (x, y) { return im[colourAt(t, x, y).toLowerCase()][y * im.w + x]; }); }
  /* 5 × 5 kernels, divided by 8. a: green at red/blue; b: colour whose samples are left and right; c: above and below; e: on the diagonals */
  var KB = { a: [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2]], b: [[1, 0, 4], [-1, 0, 4]], c: [[0, 1, 4], [0, -1, 4]], e: [[1, 1, 2], [-1, 1, 2], [1, -1, 2], [-1, -1, 2]] };
  var KM = (function () { var ring = function (v) { return [[2, 0, v], [-2, 0, v], [0, 2, v], [0, -2, v]]; }, dg = [[1, 1, -1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1]]; return { a: KB.a.concat(ring(-1), [[0, 0, 4]]), b: KB.b.concat(dg, [[2, 0, -1], [-2, 0, -1], [0, 2, .5], [0, -2, .5], [0, 0, 5]]), c: KB.c.concat(dg, [[0, 2, -1], [0, -2, -1], [2, 0, .5], [-2, 0, .5], [0, 0, 5]]), e: KB.e.concat(ring(-1.5), [[0, 0, 6]]) }; })();
  function interpolate(raw, t, how) {
    var o = CV.rgb(raw.w, raw.h), K = how === 'grad' ? KM : KB, get = function (x, y) { return CV.at(raw, x, y, 'reflect'); };
    for (var y = 0; y < raw.h; y++) for (var x = 0; x < raw.w; x++) {
      var own = colourAt(t, x, y), i = y * raw.w + x;
      'RGB'.split('').forEach(function (c) {
        var v; if (c === own) v = raw.d[i];
        else {
          var side = colourAt(t, x + 1, y) === c, up = colourAt(t, x, y + 1) === c;
          if (how === 'near') v = side ? get(x ^ 1, y) : up ? get(x, y ^ 1) : get(x ^ 1, y ^ 1);
          else { var L = K[side && up ? 'a' : side ? 'b' : up ? 'c' : 'e'], s = 0; for (var k = 0; k < L.length; k++) s += L[k][2] * get(x + L[k][0], y + L[k][1]); v = CV.clamp(s / 8, 0, 255); }
        }
        o[c.toLowerCase()][i] = v;
      });
    }
    return o;
  }
  function fourSpot(im) { return CV.perChannel(im, function (c) { return CV.img(c.w, c.h, function (x, y) { return (CV.at(c, x, y) + CV.at(c, x + 1, y) + CV.at(c, x, y + 1) + CV.at(c, x + 1, y + 1)) / 4; }); }); }
  function rmsDiff(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - b[i]) * (a[i] - b[i]); return Math.sqrt(s / a.length); }
  var W5 = 144, H5 = 108;
  reg('form-bayer', {
    title: { en: 'One colour per pixel, then three', zh: '每個像素先有一種顏色，再補成三種' },
    try: { en: 'Move the frame over the picture and compare the mosaic with the result. Choose the grey rings, whose true colour is neutral everywhere, and change the interpolation. Then tick the optical filter.', zh: '在影像上移動方框，比較馬賽克與結果。改選灰色圓環（真實顏色處處為中性灰），切換不同的內插方法，再勾選光學濾鏡。' },
    observe: { en: 'Two of three values at each pixel are guesses. On smooth areas they are good. On fine grey detail the three colours are sampled at different places, and false colours appear. A method that lets the channels help each other reduces them, and so does a slight optical blur before the sensor.', zh: '每個像素的三個值中有兩個是推測的。在平滑區域推測得很準；在細密的灰色紋理上，三種顏色在不同位置取樣，就會出現假色。讓各通道互相輔助的方法可以減輕假色，在感測器前加一點光學模糊也有同樣效果。' },
    panels: [
      { id: 'z', span: 4, ratio: 1, label: { en: 'Mosaic, enlarged', zh: '放大的馬賽克' }, caption: { en: 'What the sensor records inside the frame.', zh: '方框內感測器實際記錄的值。' } },
      { id: 'q', span: 4, ratio: 1, label: { en: 'Interpolated, enlarged', zh: '放大的內插結果' }, caption: { en: 'The same pixels after interpolation.', zh: '相同像素在內插之後的結果。' } },
      { id: 't', span: 4, ratio: 1, label: { en: 'True colours, enlarged', zh: '放大的真實顏色' }, caption: { en: 'The true colours of these pixels.', zh: '這些像素的真實顏色。' } },
      { id: 'a', span: 6, ratio: H5 / W5, label: { en: 'Whole result with the frame', zh: '整張結果與方框' }, caption: { en: 'Whole picture after interpolation. Drag the frame.', zh: '內插後的整張影像。可拖曳方框。' } },
      { id: 'e', span: 6, ratio: H5 / W5, label: { en: 'Error in colour', zh: '顏色誤差' }, caption: { en: 'Error of the difference R − G: where the colour is wrong. All errors are measured against the light that reaches the sensor, so after the optical filter if it is on.', zh: 'R − G 的誤差：顏色出錯的位置。所有誤差都與到達感測器的光相比；開啟光學濾鏡時，則與濾鏡之後的影像相比。' } }
    ],
    points: [{ id: 'c', panel: 'a', x: .34, y: .52, bounds: [.06, .08, .94, .92], step: 1 / W5, color: 'c2', label: { en: 'Enlarged area', zh: '放大區域' } }],
    controls: [
      { id: 'im', type: 'image', color: true, max: W5, label: { en: 'Scene', zh: '場景' }, value: 'scene', options: [
        { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.sceneRGB(W5, H5); } },
        { value: 'rings', label: { en: 'Grey rings', zh: '灰色圓環' }, make: function () { return CV.rgb(W5, H5, function (x, y) { var v = 127.5 + 100 * Math.cos(Math.PI * (x * x + y * y) / 370); return [v, v, v]; }); } },
        { value: 'edge', label: { en: 'Red and blue areas', zh: '紅色與藍色區域' }, make: function () { return CV.rgb(W5, H5, function (x, y) { return x * .9 + y * .4 > 80 ? [205, 60, 45] : [40, 80, 190]; }); } }] },
      { id: 't', type: 'select', label: { en: 'Pattern', zh: '排列方式' }, value: 'RGGB', options: Object.keys(TILE).map(function (k) { return { value: k, label: k }; }) },
      { id: 'how', type: 'select', label: { en: 'Interpolation', zh: '內插方法' }, value: 'bil', options: [{ value: 'near', label: { en: 'Copy a neighbour', zh: '複製相鄰像素' } }, { value: 'bil', label: { en: 'Bilinear, each channel alone', zh: '雙線性，各通道獨立' } }, { value: 'grad', label: { en: 'Gradient-corrected (Malvar)', zh: '梯度修正（Malvar）' } }] },
      { id: 'aa', type: 'checkbox', label: { en: 'Optical low-pass filter', zh: '光學低通濾鏡' }, value: false }
    ],
    readouts: [{ id: 'r', label: { en: 'RMS error R', zh: 'R 的均方根誤差' } }, { id: 'g', label: { en: 'RMS error G', zh: 'G 的均方根誤差' } }, { id: 'b', label: { en: 'RMS error B', zh: 'B 的均方根誤差' } }, { id: 'f', label: { en: 'False colour (error of R − G)', zh: '假色（R − G 的誤差）' } }],
    draw: function (d) {
      var im = d.image('im'), t = d.v.t, C = d.colors, seen = d.memo('aa', [im, d.v.aa], function () { return d.v.aa ? fourSpot(im) : im; }), raw = d.memo('raw', [seen, t], function () { return filterArray(seen, t); }), out = d.memo('out', [raw, d.v.how], function () { return interpolate(raw, t, d.v.how); });
      var p = d.panels.a, k = Math.min(p.w / im.w, p.h / im.h), ox = (p.w - im.w * k) / 2, oy = (p.h - im.h * k) / 2, n = 14, x0 = CV.clamp(Math.round((d.pts.c.x * p.w - ox) / k - n / 2), 0, Math.max(0, im.w - n)), y0 = CV.clamp(Math.round((d.pts.c.y * p.h - oy) / k - n / 2), 0, Math.max(0, im.h - n));
      D.image(p.ctx, out, ox, oy, im.w * k, im.h * k); D.rect(p.ctx, ox + x0 * k, oy + y0 * k, n * k, n * k, MARK, 2);
      var cut = function (I) { return CV.perChannel(I, function (c) { return CV.crop(c, x0, y0, n, n); }); };
      p = d.panels.z; D.image(p.ctx, CV.rgb(n, n, function (x, y) { var c = colourAt(t, x0 + x, y0 + y), v = CV.at(raw, x0 + x, y0 + y); return [c === 'R' ? v : 0, c === 'G' ? v : 0, c === 'B' ? v : 0]; }), 0, 0, p.w, p.h);
      D.image(d.panels.q.ctx, cut(out), 0, 0, d.panels.q.w, d.panels.q.h); D.image(d.panels.t.ctx, cut(im), 0, 0, d.panels.t.w, d.panels.t.h);
      var fc = d.memo('fc', [out, seen], function () { return CV.img(im.w, im.h, function (x, y) { var i = y * im.w + x; return out.r[i] - out.g[i] - seen.r[i] + seen.g[i]; }); }), z = 0; fc.d.forEach(function (v) { z += v * v; });
      p = d.panels.e; D.image(p.ctx, fc, ox, oy, im.w * k, im.h * k, { min: -110, max: 110, cmap: 'div' }); p.ctx.strokeStyle = C.rule; p.ctx.strokeRect(ox + .5, oy + .5, im.w * k - 1, im.h * k - 1);
      ['r', 'g', 'b'].forEach(function (c) { d.out(c, CV.fix(rmsDiff(out[c], seen[c]), 1)); }); d.out('f', CV.fix(Math.sqrt(z / fc.d.length), 1));
    }
  });

  /* ───────────────────────────── 6. exposure and noise ───────────────────────────── */
  var FULL = 20000, STOPS = [2, 2.8, 4, 5.6, 8, 11, 16], TIMES = [4, 8, 15, 30, 60, 125, 250, 500, 1000];
  function poisson(r, m) {                                        // exact for small means, normal approximation above 40
    if (m > 40) return Math.max(0, Math.round(r.normal(m, Math.sqrt(m)))); var L = Math.exp(-m), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1;
  }
  reg('form-exposure', {
    title: { en: 'Aperture, time and gain', zh: '光圈、時間與增益' },
    try: { en: 'Close the aperture from f/4 to f/16 and look at the noise. Go back and shorten the time to 1/500 s instead. Then untick the automatic gain, and raise the ISO by hand.', zh: '把光圈從 f/4 縮到 f/16，觀察雜訊。調回後改把時間縮短到 1/500 秒。接著取消自動增益，手動提高 ISO。' },
    observe: { en: 'With automatic gain the brightness hardly changes, but every stop of light that is lost raises the relative noise. The number of electrons sets the SNR; the gain does not enter it. Too much gain clips the bright parts. A long time collects more light but smears the shaking picture.', zh: '使用自動增益時亮度幾乎不變，但每損失一級光量，相對雜訊就升高。決定 SNR 的是電子數，與增益無關。增益過高會使亮部飽和。長時間曝光收集較多光，但會讓晃動的畫面拖成一片。' },
    panels: [
      { id: 'a', span: 6, ratio: 120 / 160, label: { en: 'Simulated photograph', zh: '模擬的照片' }, caption: { en: 'Simulated photograph, shown with gamma 1/2.2.', zh: '模擬的照片，以 gamma 1/2.2 顯示。' } },
      { id: 'b', span: 6, ratio: 120 / 160, label: { en: 'Signal-to-noise ratio against electrons', zh: '訊雜比與電子數的關係' }, caption: { en: 'SNR of one pixel, both axes logarithmic. Dots: a dark, a mid-grey and a white surface.', zh: '單一像素的 SNR，兩軸皆為對數。圓點：暗、中灰與白色表面。' } }
    ],
    controls: [
      { id: 'N', type: 'range', label: { en: 'Aperture', zh: '光圈' }, min: 0, max: 6, step: 1, value: 2, format: function (i) { return 'f/' + STOPS[i]; } },
      { id: 't', type: 'range', label: { en: 'Exposure time', zh: '曝光時間' }, min: 0, max: 8, step: 1, value: 4, format: function (i) { return { en: '1/' + TIMES[i] + ' s', zh: '1/' + TIMES[i] + ' 秒' }; } },
      { id: 'auto', type: 'checkbox', label: { en: 'Gain follows automatically', zh: '增益自動調整' }, value: true },
      { id: 'iso', type: 'range', label: { en: 'ISO, if not automatic', zh: 'ISO（非自動時）' }, min: 0, max: 8, step: 1, value: 0, format: function (i) { return String(100 * Math.pow(2, i)); } },
      { id: 'r', type: 'range', label: { en: 'Read noise', zh: '讀出雜訊' }, min: 0, max: 30, step: 1, value: 5, unit: ' e⁻' },
      { id: 'sh', type: 'range', label: { en: 'Camera shake', zh: '相機晃動' }, min: 0, max: 200, step: 20, value: 100, unit: ' px/s' }
    ],
    readouts: [{ id: 'e', label: { en: 'Electrons, white surface', zh: '白色表面的電子數' } }, { id: 'i', label: { en: 'ISO used', zh: '使用的 ISO' } }, { id: 's', label: { en: 'SNR, mid grey', zh: '中灰的 SNR' } }, { id: 'c', label: { en: 'Clipped pixels', zh: '飽和像素' } }, { id: 'm', label: { en: 'Shake during exposure', zh: '曝光期間的晃動' } }],
    draw: function (d) {
      var i0 = d.v.N, j0 = d.v.t, stop = 2 - i0 + 4 - j0, white = .9 * FULL * Math.pow(2, stop), iso = d.v.auto ? 100 * Math.pow(2, Math.max(0, -stop)) : 100 * Math.pow(2, d.v.iso), len = d.v.sh / TIMES[j0], sr = d.v.r;
      var lin = d.memo('lin', [], function () { return CV.map(CV.test.scene(160, 120), function (v) { return Math.pow(v / 255, 2.2); }); });
      var mv = d.memo('mv', [len], function () { var n = Math.max(1, Math.ceil(len * 2)); return n < 2 ? lin : CV.img(160, 120, function (x, y) { var s = 0; for (var k = 0; k < n; k++) s += CV.sample(lin, x + ((k + .5) / n - .5) * len, y); return s / n; }); });
      var clip = 0, im = d.memo('im', [mv, white, iso, sr], function () { var r = CV.rng(7), g = iso / 100, q = 4095; clip = 0; var o = CV.map(mv, function (v) { var e = Math.min(FULL, poisson(r, v * white)) + (sr ? r.normal(0, sr) : 0), dn = CV.clamp(Math.round(e * g / FULL * q), 0, q); if (dn >= q) clip++; return 255 * Math.pow(dn / q, 1 / 2.2); }); o.clip = clip; return o; });
      var p = d.panels.a, C = d.colors; D.image(p.ctx, im, 0, 0, p.w, p.h);
      p = d.panels.b; var snr = function (S) { return S / Math.sqrt(S + sr * sr); }, X = [], Y = [], Z = []; for (var k = 0; k <= 90; k++) { X.push(k / 20); var S = Math.pow(10, k / 20); Y.push(Math.log10(snr(S))); Z.push(k / 40); }
      var ten = function (v) { return String(Math.round(Math.pow(10, v))).replace(/\B(?=(\d{3})+$)/g, ','); };
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 4.5], ylim: [-1, 2.4], xticks: [0, 1, 2, 3, 4], yticks: [-1, 0, 1, 2], xfmt: ten, yfmt: function (v) { return v < 0 ? '0.1' : ten(v); }, xlabel: { en: 'electrons S', zh: '電子數 S' }, ylabel: 'SNR', series: [{ type: 'line', x: X, y: Z, color: C.c3, dash: true, label: { en: 'photon noise only, √S', zh: '只有光子雜訊，√S' } }, { type: 'line', x: X, y: Y, color: C.c1, width: 2.5, label: { en: 'with read noise', zh: '加上讀出雜訊' } }] });
      [.03, .18, .9].forEach(function (r, q) { var S = Math.min(FULL, r * white / .9), x = Math.max(0, Math.log10(S)), y = CV.clamp(Math.log10(snr(S)), -1, 2.4); D.dot(p.ctx, pl.X(x), pl.Y(y), 6, [C.ink, C.c5, C.c2][q], C.paper); });
      var m = Math.min(FULL, .2 * white); d.out('e', white > FULL ? { en: 'full (' + CV.fmt(FULL) + ')', zh: '已滿（' + CV.fmt(FULL) + '）' } : CV.fmt(white)); d.out('i', String(iso)); d.out('s', CV.fmt(snr(m))); d.out('c', CV.fix(100 * im.clip / im.d.length, 1) + '%'); d.out('m', { en: CV.fix(len, 1) + ' px', zh: CV.fix(len, 1) + ' 像素' });
    }
  });

  /* ───────────────────────────── 7. from RAW to JPEG ───────────────────────────── */
  var LIGHT = { day: [.55, .9, .66], bulb: [.88, .82, .3], shade: [.42, .9, .88] };       // response of the toy camera to a white surface
  var QY = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
  var QC = (function () { var q = new Array(64).fill(99); [[0, 17], [1, 18], [2, 24], [3, 47], [8, 18], [9, 21], [10, 26], [11, 66], [16, 24], [17, 26], [18, 56], [24, 47], [25, 66]].forEach(function (e) { q[e[0]] = e[1]; }); return q; })();
  var COS = []; for (var u0 = 0; u0 < 8; u0++) for (var x0 = 0; x0 < 8; x0++) COS.push((u0 ? .5 : .5 * Math.SQRT1_2) * Math.cos((2 * x0 + 1) * u0 * Math.PI / 16));
  function dct(B, back) { var t = new Float64Array(64), o = new Float64Array(64), i, j, k, s; for (i = 0; i < 8; i++) for (j = 0; j < 8; j++) { s = 0; for (k = 0; k < 8; k++) s += B[i * 8 + k] * (back ? COS[k * 8 + j] : COS[j * 8 + k]); t[i * 8 + j] = s; } for (i = 0; i < 8; i++) for (j = 0; j < 8; j++) { s = 0; for (k = 0; k < 8; k++) s += t[k * 8 + i] * (back ? COS[k * 8 + j] : COS[j * 8 + k]); o[j * 8 + i] = s; } return o; }
  /* the lossy part of baseline JPEG: YCbCr, 2 × 2 chroma averaging, 8 × 8 DCT, rounding to the standard tables */
  function jpeg(im, q) {
    var w = im.w, h = im.h, sc = q < 50 ? 50 / q : 2 - q / 50, kept = 0, all = 0, n = w * h, Y = CV.img(w, h), U = CV.img(w, h), V = CV.img(w, h), i;
    for (i = 0; i < n; i++) { Y.d[i] = .299 * im.r[i] + .587 * im.g[i] + .114 * im.b[i]; U.d[i] = 128 + .564 * (im.b[i] - Y.d[i]); V.d[i] = 128 + .713 * (im.r[i] - Y.d[i]); }
    var half = function (c) { return CV.img(Math.ceil(w / 2), Math.ceil(h / 2), function (x, y) { return (CV.at(c, 2 * x, 2 * y) + CV.at(c, 2 * x + 1, 2 * y) + CV.at(c, 2 * x, 2 * y + 1) + CV.at(c, 2 * x + 1, 2 * y + 1)) / 4; }); };
    var code = function (c, T) { var o = CV.img(c.w, c.h); for (var by = 0; by < c.h; by += 8) for (var bx = 0; bx < c.w; bx += 8) { var B = new Float64Array(64), k; for (k = 0; k < 64; k++) B[k] = CV.at(c, bx + k % 8, by + (k >> 3)) - 128; var F = dct(B); for (k = 0; k < 64; k++) { var s = CV.clamp(Math.floor(T[k] * sc + .5), 1, 255), z = Math.round(F[k] / s); all++; if (z) kept++; F[k] = z * s; } B = dct(F, true); for (k = 0; k < 64; k++) { var x = bx + k % 8, y = by + (k >> 3); if (x < c.w && y < c.h) o.d[y * c.w + x] = B[k] + 128; } } return o; };
    var y2 = code(Y, QY), u2 = code(half(U), QC), v2 = code(half(V), QC), up = function (c, x, y) { return CV.at(c, x >> 1, y >> 1) - 128; }, o = CV.rgb(w, h, function (x, y) { var l = y2.d[y * w + x], a = up(u2, x, y), b = up(v2, x, y); return [l + 1.402 * b, l - .344 * a - .714 * b, l + 1.772 * a].map(function (z) { return CV.clamp(z, 0, 255); }); });
    o.kept = kept / (3 * n); return o;
  }
  function scaleRGB(im, g) { var i = 0; return CV.perChannel(im, function (c) { var k = g[i++]; return CV.map(c, function (v) { return CV.clamp(v * k, 0, 255); }); }); }
  function percentile(d, q) { var a = Float32Array.from(d).sort(); return a[Math.min(a.length - 1, Math.floor(q * a.length))]; }
  var STAGE = [['raw', 'RAW mosaic', 'RAW 馬賽克'], ['dem', 'Demosaicing', '去馬賽克'], ['shp', 'Sharpening', '銳化'], ['wb', 'White balance', '白平衡'], ['gam', 'Gamma', 'Gamma'], ['jpg', 'JPEG', 'JPEG']];
  reg('form-isp', {
    title: { en: 'From RAW to JPEG, stage by stage', zh: '從 RAW 到 JPEG 的每個階段' },
    try: { en: 'Step through the stages from RAW to JPEG. At the last stage, change the light to a bulb and compare the ways to set the white balance. Then lower the JPEG quality to 10.', zh: '從 RAW 逐一切換到 JPEG。停在最後階段，把光源改成燈泡，比較各種白平衡方法。再把 JPEG 品質降到 10。' },
    observe: { en: 'Before white balance the picture is greenish, before gamma it is dark. Without white balance the bulb turns everything yellow-orange. Grey world and brightest patch only guess the light, so a small angle usually remains. At low quality the 8 × 8 blocks become visible.', zh: '白平衡之前影像偏綠，gamma 之前影像偏暗。燈泡光下若不做白平衡，整張影像會偏橘黃。灰色世界與最亮區塊只是在猜測光源，因此通常仍留有一些角度誤差。品質低時會看到 8 × 8 的方塊。' },
    panels: [
      { id: 'a', span: 7, ratio: H5 / W5, label: { en: 'Picture after the chosen stage', zh: '所選階段之後的影像' }, caption: function (d) { var s = STAGE.filter(function (q) { return q[0] === d.v.st; })[0]; return { en: 'Picture after: ' + s[1] + '.', zh: '此階段之後的影像：' + s[2] + '。' }; } },
      { id: 'h', span: 5, ratio: .95, label: { en: 'Histograms of the three channels', zh: '三個通道的直方圖' }, caption: { en: 'Share of pixels for each value, per channel.', zh: '各通道中每個數值所占的像素比例。' } }
    ],
    controls: [
      { id: 'st', type: 'select', label: { en: 'Show the picture after', zh: '顯示此階段之後的影像' }, value: 'raw', options: STAGE.map(function (s) { return { value: s[0], label: { en: s[1], zh: s[2] } }; }) },
      { id: 'li', type: 'select', label: { en: 'Light in the scene', zh: '場景光源' }, value: 'day', options: [{ value: 'day', label: { en: 'Daylight', zh: '日光' } }, { value: 'bulb', label: { en: 'Light bulb', zh: '燈泡' } }, { value: 'shade', label: { en: 'Open shade', zh: '陰影處' } }] },
      { id: 'wb', type: 'select', label: { en: 'White balance', zh: '白平衡' }, value: 'gw', options: [{ value: 'off', label: { en: 'Off', zh: '關閉' } }, { value: 'gw', label: { en: 'Automatic: grey world', zh: '自動：灰色世界' } }, { value: 'wp', label: { en: 'Automatic: brightest patch', zh: '自動：最亮區塊' } }, { value: 'cus', label: { en: 'Custom: measured on white paper', zh: '自訂：以白紙量測' } }, { value: 'man', label: { en: 'By hand', zh: '手動' } }] },
      { id: 'gr', type: 'range', label: { en: 'Red gain, by hand', zh: '紅色增益（手動）' }, min: .5, max: 3.5, step: .05, value: 1.6 },
      { id: 'gb', type: 'range', label: { en: 'Blue gain, by hand', zh: '藍色增益（手動）' }, min: .5, max: 3.5, step: .05, value: 1.4 },
      { id: 'sh', type: 'range', label: { en: 'Sharpening', zh: '銳化強度' }, min: 0, max: 3, step: .25, value: .5 },
      { id: 'g', type: 'range', label: { en: 'Gamma γ (exponent 1/γ)', zh: 'Gamma γ（指數為 1/γ）' }, min: 1, max: 3, step: .1, value: 2.2 },
      { id: 'q', type: 'range', label: { en: 'JPEG quality', zh: 'JPEG 品質' }, min: 5, max: 95, step: 5, value: 90 }
    ],
    readouts: [{ id: 'gn', label: { en: 'Gains R, G, B', zh: '增益 R、G、B' } }, { id: 'an', label: { en: 'Error of the light estimate', zh: '光源估計誤差' } }, { id: 'ms', label: { en: 'Mean R, G, B at this stage', zh: '此階段的 R、G、B 平均' } }, { id: 'k', label: { en: 'DCT coefficients kept', zh: '保留的 DCT 係數' } }],
    draw: function (d) {
      var v = d.v, L = LIGHT[v.li], C = d.colors, i;
      var raw = d.memo('raw', [v.li], function () { var s = CV.test.sceneRGB(W5, H5), r = CV.rng(5), k = 0, l = CV.perChannel(s, function (c) { var g = L[k++]; return CV.map(c, function (z) { return 255 * g * Math.pow(z / 255, 2.2); }); }); return CV.map(filterArray(l, 'RGGB'), function (z) { return CV.clamp(z + r.normal(0, Math.sqrt(z / 255 * 1.2 + .02)), 0, 255); }); });
      var dem = d.memo('dem', [raw], function () { return interpolate(raw, 'RGGB', 'grad'); });
      var shp = d.memo('shp', [dem, v.sh], function () { return v.sh ? CV.perChannel(dem, function (c) { return CV.zip(c, CV.blur(c, 1), function (a, b) { return CV.clamp(a + v.sh * (a - b), 0, 255); }); }) : dem; });
      var S = CV.split(dem), g = d.memo('g', [dem, v.wb, v.gr, v.gb], function () { if (v.wb === 'off') return [1, 1, 1]; if (v.wb === 'man') return [v.gr, 1, v.gb]; var m = v.wb === 'cus' ? L : S.map(function (c) { return v.wb === 'gw' ? CV.stats(c).mean : percentile(c.d, .99); }); return [m[1] / m[0], 1, m[1] / m[2]]; });
      var wb = d.memo('wb', [shp, g], function () { return scaleRGB(shp, g); }), gam = d.memo('gam', [wb, v.g], function () { return CV.perChannel(wb, function (c) { return CV.map(c, function (z) { return 255 * Math.pow(z / 255, 1 / v.g); }); }); }), jp = d.memo('jpg', [gam, v.q], function () { return jpeg(gam, v.q); });
      var now = { raw: raw, dem: dem, shp: shp, wb: wb, gam: gam, jpg: jp }[v.st], p = d.panels.a; D.image(p.ctx, now, 0, 0, p.w, p.h);
      var ch = v.st === 'raw' ? 'RGB'.split('').map(function (c) { var a = []; for (var y = 0; y < H5; y++) for (var x = 0; x < W5; x++) if (colourAt('RGGB', x, y) === c) a.push(raw.d[y * W5 + x]); return { w: a.length, h: 1, d: Float32Array.from(a) }; }) : CV.split(now);
      var top = 0, H = ch.map(function (c) { var h = CV.histogram(c, 32).map(function (z) { return 100 * z / c.d.length; }); top = Math.max(top, Math.max.apply(null, h)); return h; }), xs = H[0].map(function (_, k) { return k * 8 + 4; });
      p = d.panels.h; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 255], ylim: [0, top * 1.05], xticks: [0, 64, 128, 192, 255], xlabel: { en: 'value', zh: '數值' }, ylabel: { en: '% of pixels', zh: '像素比例（%）' }, series: H.map(function (h, k) { return { type: 'line', x: xs, y: h, color: C[RGBC[k]], dash: [null, [7, 3], [2, 3]][k], label: 'RGB'[k], width: 2.2 }; }) });
      var e = CV.mat.unit(g.map(function (z) { return 1 / z; })), t = CV.mat.unit(L), a = Math.acos(Math.min(1, CV.mat.dot(e, t))) * 180 / Math.PI, f = function (z) { return CV.fix(z, 2); };
      d.out('gn', g.map(f).join('  ')); d.out('an', CV.fix(a, 1) + '°'); d.out('ms', ch.map(function (c) { return CV.fix(CV.stats(c).mean, 0); }).join('  ')); d.out('k', CV.fix(100 * jp.kept, 1) + '%');
    }
  });
})();
