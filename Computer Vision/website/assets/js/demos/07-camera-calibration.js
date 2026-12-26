/* Chapter 7, Camera Calibration: interactive figures.
   All results are computed here from synthetic scenes; nothing is precomputed.
   Camera axes follow the page: x right, y down, z forward. World axes: Z up. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, M = CV.mat, reg = CV.demo.register;
  var MARK = '#ffd23f', RAD = Math.PI / 180;

  /* MARK is drawn on pictures only, so it is the same in both themes */

  /* ── helpers shared by several demos ── */
  function polygon(ctx, P, fill, stroke, w) { ctx.save(); ctx.beginPath(); P.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w || 1.4; ctx.lineJoin = 'round'; ctx.stroke(); } ctx.restore(); }
  function frame(p, C) { p.ctx.strokeStyle = C.ruleStrong; p.ctx.lineWidth = 1; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1); }
  function clipped(ctx, x, y, w, h, f) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); f(); ctx.restore(); }
  /* a small camera seen from above; the opening points along angle a (canvas radians) */
  function camIcon(ctx, x, y, a, s, color, paper) { var q = function (u, v) { return [x + s * (u * Math.cos(a) - v * Math.sin(a)), y + s * (u * Math.sin(a) + v * Math.cos(a))]; }; polygon(ctx, [q(0, 0), q(1, -.62), q(1, .62)], paper, color, 2); D.dot(ctx, x, y, 3.6, color, false); }
  function apply(P, X) { var h = M.vec(P, X.concat(1)); return [h[0] / h[2], h[1] / h[2], h[2]]; }
  function quantile(a, q) { var s = a.slice().sort(function (x, y) { return x - y; }), i = q * (s.length - 1), k = Math.floor(i); return s[k] + (s[Math.min(k + 1, s.length - 1)] - s[k]) * (i - k); }

  /* ───────────────────────────── 1. one pixel is a whole ray ───────────────────────────── */
  var FA = 500, Z0 = 4, S0 = .32, DIR = -.12;           // image 1: focal length in px of a 500 px wide view, reference depth and radius
  reg('calib-ambiguity', {
    title: { en: 'Slide an object along its viewing ray', zh: '讓物體沿著視線滑動' },
    try: { en: 'Move the disc from near to far and watch both images. Then set the camera spacing to 0, and move the disc again.', zh: '把圓盤由近移到遠，同時觀察兩張影像。接著把相機間距設為 0，再移動一次。' },
    observe: { en: 'In camera 1 nothing changes, because the disc grows in proportion to its distance. In camera 2 it slides along a line, and each position on that line belongs to one depth. With zero spacing the second image is a copy of the first and the depth is lost again.', zh: '在相機 1 中沒有任何變化，因為圓盤的大小與距離等比例增加。在相機 2 中，它沿著一條線滑動，線上每個位置都對應一個深度。間距為 0 時，第二張影像只是第一張的複本，深度又無從得知。' },
    panels: [
      { id: 'top', span: 6, ratio: .84, label: { en: 'Scene from above', zh: '場景俯視圖' }, caption: { en: 'Plan view. Dashed: the viewing ray of camera 1.', zh: '俯視圖。虛線：相機 1 的視線。' } },
      { id: 'a', span: 3, spanM: 6, ratio: 1, label: { en: 'Image of camera 1', zh: '相機 1 的影像' }, caption: { en: 'Image 1.', zh: '影像 1。' } },
      { id: 'b', span: 3, spanM: 6, ratio: 1, label: { en: 'Image of camera 2', zh: '相機 2 的影像' }, caption: { en: 'Image 2. Rings: the disc at 3, 4, 6 and 12 m.', zh: '影像 2。圓環：圓盤位於 3、4、6、12 公尺時的位置。' } }
    ],
    controls: [
      { id: 'z', type: 'range', label: { en: 'Distance of the disc', zh: '圓盤的距離' }, min: 3, max: 12, step: .1, value: 4, unit: ' m' },
      { id: 'b', type: 'range', label: { en: 'Camera spacing', zh: '相機間距' }, min: 0, max: 1, step: .05, value: .7, unit: ' m' },
      { id: 'lock', type: 'checkbox', label: { en: 'Grow the disc with its distance', zh: '圓盤隨距離等比例放大' }, value: true }
    ],
    readouts: [{ id: 'r', label: { en: 'True radius', zh: '實際半徑' } }, { id: 'p1', label: { en: 'Image 1: position, radius', zh: '影像 1：位置、半徑' } }, { id: 'p2', label: { en: 'Image 2: position, radius', zh: '影像 2：位置、半徑' } }, { id: 'zz', label: { en: 'Depth from the two positions', zh: '由兩個位置求得的深度' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, rad = function (z) { return v.lock ? S0 * z / Z0 : S0; }, X = DIR * v.z, r = rad(v.z), u1 = FA * X / v.z, u2 = FA * (X - v.b) / v.z, q = FA * r / v.z;
      var p = d.panels.top, k = p.h / 14.2, cx = p.w * .52, y0 = p.h - 1.0 * k, sx = function (x) { return cx + x * k; }, sy = function (z) { return y0 - z * k; };
      [3, 6, 9, 12].forEach(function (z) { D.line(p.ctx, 0, sy(z), p.w, sy(z), C.rule, 1); D.text(p.ctx, z + ' m', 4, sy(z) - 4, { size: 11, color: C.ink3 }); });
      D.line(p.ctx, sx(0), sy(0), sx(DIR * 13), sy(13), C.c1, 1.6, true); D.line(p.ctx, sx(v.b), sy(0), sx(v.b + (X - v.b) * 13 / v.z), sy(13), C.c3, 1.6);
      camIcon(p.ctx, sx(v.b), sy(0), -Math.PI / 2, 15, C.c3, C.paper); camIcon(p.ctx, sx(0), sy(0), -Math.PI / 2, 15, C.c1, C.paper);
      D.line(p.ctx, sx(X - r), sy(v.z), sx(X + r), sy(v.z), C.c2, 6); D.dot(p.ctx, sx(X), sy(v.z), 4, C.c2, C.paper);
      D.text(p.ctx, { en: 'camera 1', zh: '相機 1' }, sx(0) - 14, sy(0) + 5, { align: 'right', color: C.c1 }); D.text(p.ctx, { en: 'camera 2', zh: '相機 2' }, sx(v.b) + 16, sy(0) + 5, { color: C.c3 });
      var view = function (p, off, colour, ghosts) {
        var s = p.w / FA, m = p.w / 2; D.line(p.ctx, 0, m, p.w, m, C.rule, 1); D.line(p.ctx, m, 0, m, p.h, C.rule, 1);
        clipped(p.ctx, 0, 0, p.w, p.h, function () {
          D.dot(p.ctx, m + u(X, v.z) * s, m, q * s, C.c2, C.paper);
          if (ghosts) [3, 4, 6, 12].forEach(function (z) { D.ellipse(p.ctx, m + u(DIR * z, z) * s, m, FA * rad(z) / z * s, FA * rad(z) / z * s, 0, C.ink3, null, 1.2); });
        }); frame(p, C); function u(x, z) { return FA * (x - off) / z; }
      };
      view(d.panels.a, 0, C.c1); view(d.panels.b, v.b, C.c3, true);
      var f = function (u) { return 'x = ' + CV.fix(u, 0) + ', r = ' + CV.fix(q, 0) + ' px'; };
      d.out('r', CV.fix(r, 2) + ' m'); d.out('p1', f(u1)); d.out('p2', f(u2)); d.out('zz', v.b ? CV.fix(FA * v.b / (u1 - u2), 1) + ' m' : { en: 'not determined', zh: '無法決定' });
    }
  });

  /* ───────────────────────────── 2. stereo depth and its uncertainty ───────────────────────────── */
  reg('calib-stereo', {
    title: { en: 'Depth from disparity, and how far to trust it', zh: '由視差求深度，以及它有多可靠' },
    try: { en: 'Move the point from 5 m to 10 m and compare the depth spread. Then double the baseline.', zh: '把點從 5 公尺移到 10 公尺，比較深度的分散程度。接著把基線加倍。' },
    observe: { en: 'Twice the distance halves the disparity but makes the depth error four times as large. Doubling the baseline, or the focal length in pixels, halves the error at the same distance. Far away the histogram also leans towards large depths: noise that shortens a small disparity costs more than noise that lengthens it.', zh: '距離加倍時，視差減半，深度誤差卻變為四倍。基線加倍，或以像素表示的焦距加倍，都能讓同一距離的誤差減半。距離很遠時，直方圖還會往較大的深度偏斜：雜訊把很小的視差變得更小，造成的影響大於把它變大。' },
    panels: [
      { id: 'top', span: 4, ratio: 1.05, label: { en: 'Two viewing rays seen from above', zh: '兩條視線的俯視圖' }, caption: { en: 'Plan view, sideways stretched. Orange: the range of depth for ±1σ of disparity noise.', zh: '俯視圖，橫向已拉寬。橘色：±1σ 視差雜訊對應的深度範圍。' } },
      { id: 'hist', span: 4, ratio: 1.05, label: { en: 'Histogram of measured depths', zh: '量測深度的直方圖' }, caption: { en: '2000 simulated measurements of the same point.', zh: '對同一點模擬 2000 次量測。' } },
      { id: 'curve', span: 4, ratio: 1.05, label: { en: 'Depth error against depth', zh: '深度誤差對深度' }, caption: { en: 'Line: $Z^2\\sigma_d/(fB)$. Dot: spread of the simulation.', zh: '曲線：$Z^2\\sigma_d/(fB)$。圓點：模擬結果的分散程度。' } }
    ],
    controls: [
      { id: 'z', type: 'range', label: { en: 'True depth Z', zh: '真實深度 Z' }, min: 2, max: 20, step: .5, value: 5, unit: ' m' },
      { id: 'b', type: 'range', label: { en: 'Baseline B', zh: '基線 B' }, min: 5, max: 60, step: 1, value: 12, unit: ' cm' },
      { id: 'f', type: 'range', label: { en: 'Focal length f', zh: '焦距 f' }, min: 400, max: 2000, step: 50, value: 1000, unit: ' px' },
      { id: 's', type: 'range', label: { en: 'Disparity noise σ', zh: '視差雜訊 σ' }, min: 0, max: 1, step: .05, value: .5, unit: ' px' }
    ],
    readouts: [{ id: 'd', label: { en: 'Disparity fB/Z', zh: '視差 fB/Z' } }, { id: 'e', label: { en: 'Depth error, formula', zh: '深度誤差（公式）' } }, { id: 'm', label: { en: 'Depth error, simulated', zh: '深度誤差（模擬）' } }, { id: 'q', label: { en: 'Median depth', zh: '深度中位數' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, B = v.b / 100, fb = v.f * B, disp = fb / v.z, err = v.z * v.z / fb * v.s;
      var noise = d.memo('n', [], function () { var g = CV.rng(7), a = []; for (var i = 0; i < 2000; i++) a.push(g.normal(0, 1)); return a; });
      var Z = noise.map(function (n) { var t = disp + v.s * n; return t > 1e-3 ? fb / t : Infinity; }), lo = quantile(Z, .1587), md = quantile(Z, .5), hi = quantile(Z, .8413), sim = (hi - lo) / 2;

      var p = d.panels.top, top = v.z * 1.45 + 1, y0 = p.h - 26, sy = function (z) { return y0 - z / top * (p.h - 40); }, sx = function (x) { return p.w / 2 + x * p.w / 1.1; };
      var ray = function (x0, u, col, w, dash) { D.line(p.ctx, sx(x0), sy(0), sx(x0 + u / v.f * top), sy(top), col, w, dash); }, ul = B / 2 / v.z * v.f, near = fb / (disp + v.s), far = disp > v.s ? fb / (disp - v.s) : 2 * top;
      clipped(p.ctx, 0, 0, p.w, p.h, function () {
        ray(-B / 2, ul, C.c1, 1.7); ray(B / 2, -ul, C.c3, 1.7); D.line(p.ctx, sx(0), sy(near), sx(0), sy(far), C.c2, 7); D.dot(p.ctx, sx(0), sy(v.z), 3, C.paper, false);
      });
      D.line(p.ctx, sx(-B / 2), sy(0), sx(B / 2), sy(0), C.ink2, 1.4); camIcon(p.ctx, sx(-B / 2), sy(0), -Math.PI / 2, 12, C.c1, C.paper); camIcon(p.ctx, sx(B / 2), sy(0), -Math.PI / 2, 12, C.c3, C.paper);
      D.text(p.ctx, 'B = ' + v.b + ' cm', p.w / 2, y0 + 20, { align: 'center' }); D.text(p.ctx, CV.fix(v.z, 1) + ' m', sx(0) + 14, sy(v.z) + 4, { halo: true });

      p = d.panels.hist; var half = Math.max(1.5, 3.5 * err), a = Math.max(0, v.z - half), b = v.z + half, n = 41, bins = new Array(n).fill(0), xs = bins.map(function (_, i) { return a + (i + .5) * (b - a) / n; }); Z.forEach(function (z) { if (z >= a && z < b) bins[Math.floor((z - a) / (b - a) * n)]++; });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [a, b], ylim: [0, Math.max.apply(null, bins) * 1.18], xlabel: { en: 'measured depth (m)', zh: '量測深度（公尺）' }, ylabel: { en: 'count', zh: '次數' }, series: [{ type: 'bar', x: xs, y: bins, color: C.c1 }, { type: 'vline', x: v.z, color: C.c2, width: 2, label: { en: 'true', zh: '真值' } }] });

      p = d.panels.curve; var top2 = Math.max(.05, 400 / fb * Math.max(v.s, .05)) * 1.05, pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 20], ylim: [0, top2], xlabel: { en: 'depth Z (m)', zh: '深度 Z（公尺）' }, ylabel: { en: 'depth error (m)', zh: '深度誤差（公尺）' }, series: [{ type: 'fn', f: function (z) { return z * z / fb * v.s; }, color: C.c1 }] });
      if (isFinite(sim) && sim < top2 * 1.1) D.dot(p.ctx, pl.X(v.z), pl.Y(Math.min(sim, top2)), 6, C.c2, C.paper);
      var none = { en: 'unbounded', zh: '無上限' }; d.out('d', CV.fix(disp, 1) + ' px'); d.out('e', '±' + CV.fix(err, 2) + ' m'); d.out('m', isFinite(sim) ? '±' + CV.fix(sim, 2) + ' m' : none); d.out('q', isFinite(md) ? CV.fix(md, 2) + ' m' : none);
    }
  });

  /* ───────────────────────────── 3. the complete camera ───────────────────────────── */
  var W = 640, H = 480, CAM0 = { f: 600, u0: 320, v0: 240, th: 90, ar: 1, cx: 2.2, cy: -6, cz: 2.2, yaw: -20, tilt: 10 };
  /* the house: vertices in metres, faces with a colour role */
  var HV = [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [-1, -1, 1.4], [1, -1, 1.4], [1, 1, 1.4], [-1, 1, 1.4], [0, -1, 2.3], [0, 1, 2.3], [-.3, -1, 0], [.3, -1, 0], [.3, -1, .9], [-.3, -1, .9]];
  var HF = [[[0, 1, 5, 8, 4], 'c1Soft'], [[1, 2, 6, 5], 'c3Soft'], [[2, 3, 7, 9, 6], 'c1Soft'], [[3, 0, 4, 7], 'c3Soft'], [[5, 6, 9, 8], 'c2Soft'], [[7, 4, 8, 9], 'c2Soft'], [[10, 11, 12, 13], 'c5Soft']];
  function camera(v) {
    var a = v.yaw * RAD, b = v.tilt * RAD, x = [Math.cos(a), -Math.sin(a), 0], z = [Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), -Math.sin(b)], R = [x, M.cross(z, x), z], c = [v.cx, v.cy, v.cz];
    var t = M.vec(R, c).map(function (q) { return -q; }), th = v.th * RAD, K = [[v.f, -v.f * Math.cos(th) / Math.sin(th), v.u0], [0, v.f * v.ar / Math.sin(th), v.v0], [0, 0, 1]];
    return { K: K, R: R, t: t, C: c, Rt: R.map(function (r, i) { return r.concat(t[i]); }) };
  }
  /* projects a polyline or polygon, cutting away what lies behind the plane Z = 0.1 m */
  function project(cam, pts, closed) {
    var Q = pts.map(function (X) { return M.vec(cam.Rt, X.concat(1)); }), out = [], n = Q.length, near = .1;
    for (var i = 0; i < n; i++) { var a = Q[i], b = Q[(i + 1) % n]; if (a[2] >= near) out.push(a); if ((closed || i < n - 1) && (a[2] >= near) !== (b[2] >= near)) { var s = (near - a[2]) / (b[2] - a[2]); out.push(a.map(function (q, j) { return q + s * (b[j] - q); })); } }
    return out.map(function (q) { var h = M.vec(cam.K, q); return [h[0] / h[2], h[1] / h[2]]; });
  }
  /* far faces first; the door (last) lies in the front wall and is painted right after it */
  function facesByDepth(depth) { return HF.map(function (f, i) { var m = 0, w = i === 6 ? HF[0][0] : f[0]; w.forEach(function (j) { m += depth(HV[j]) / w.length; }); return { f: f, d: i === 6 ? m - 1e-6 : m }; }).sort(function (a, b) { return b.d - a.d; }); }
  function facing(eye, f) { var a = HV[f[0]], b = HV[f[1]], c = HV[f[2]], n = M.cross(b.map(function (q, i) { return q - a[i]; }), c.map(function (q, i) { return q - b[i]; })); return M.dot(n, a.map(function (q, i) { return eye[i] - q; })) > 0; }
  reg('calib-camera', {
    title: { en: 'Every parameter of the camera', zh: '相機的每一個參數' },
    try: { en: 'First change only the principal point. Then press Reset and move the camera to X = 1 m. Compare how the house differs from the dashed outline.', zh: '先只改變主點。接著按重設，把相機移到 X = 1 公尺。比較房子與虛線輪廓的差別。' },
    observe: { en: 'Moving the principal point shifts the whole picture without changing its shape. Moving the camera changes the shape too: near edges shift more than far ones, and the side wall disappears from view. The focal length only magnifies about the principal point. An intrinsic parameter never reveals a surface that was hidden behind another.', zh: '移動主點只會讓整張影像平移，形狀不變。移動相機則連形狀也會改變：近處的邊移動得比遠處多，側面的牆也從畫面中消失。焦距只是以主點為中心放大。內部參數永遠不會讓被其他表面遮住的部分顯現。' },
    panels: [
      { id: 'world', span: 4, ratio: 1, orbit: { yaw: 62, pitch: 28, limits: [4, 88] }, label: { en: 'World with house and camera', zh: '世界中的房子與相機' }, caption: { en: 'The world. Drag to turn. The camera axes are orange x, green y, blue z.', zh: '世界。拖曳可旋轉。相機座標軸：橘 x、綠 y、藍 z。' } },
      { id: 'im', span: 4, ratio: .75, label: { en: 'Image taken by the camera', zh: '相機拍到的影像' }, caption: { en: 'The 640 × 480 image. Cross: principal point. Dashed: the picture at the starting values.', zh: '640 × 480 的影像。十字：主點。虛線：初始參數下的畫面。' } },
      { id: 'mat', span: 4, ratio: .92, label: { en: 'Matrices K, R and t, and P', zh: '矩陣 K、R 與 t，以及 P' }, caption: { en: 'The matrices behind the image.', zh: '產生這張影像的矩陣。' } }
    ],
    controls: [
      { id: 'f', type: 'range', label: { en: 'Focal length f', zh: '焦距 f' }, min: 300, max: 1200, step: 10, value: CAM0.f, unit: ' px' },
      { id: 'u0', type: 'range', label: { en: 'Principal point u₀', zh: '主點 u₀' }, min: 120, max: 520, step: 5, value: CAM0.u0, unit: ' px' },
      { id: 'v0', type: 'range', label: { en: 'Principal point v₀', zh: '主點 v₀' }, min: 90, max: 390, step: 5, value: CAM0.v0, unit: ' px' },
      { id: 'th', type: 'range', label: { en: 'Angle θ between pixel axes', zh: '像素軸夾角 θ' }, min: 60, max: 120, step: 1, value: 90, unit: '°' },
      { id: 'ar', type: 'range', label: { en: 'Pixel width / height, ρu/ρv', zh: '像素寬高比 ρu/ρv' }, min: .6, max: 1.6, step: .05, value: 1 },
      { id: 'cx', type: 'range', label: { en: 'Camera position X', zh: '相機位置 X' }, min: -4, max: 4, step: .1, value: CAM0.cx, unit: ' m' },
      { id: 'cy', type: 'range', label: { en: 'Camera position Y', zh: '相機位置 Y' }, min: -9, max: -3, step: .1, value: CAM0.cy, unit: ' m' },
      { id: 'cz', type: 'range', label: { en: 'Camera height Z', zh: '相機高度 Z' }, min: .3, max: 4, step: .1, value: CAM0.cz, unit: ' m' },
      { id: 'yaw', type: 'range', label: { en: 'Turn right', zh: '向右轉' }, min: -45, max: 45, step: 1, value: CAM0.yaw, unit: '°' },
      { id: 'tilt', type: 'range', label: { en: 'Tilt down', zh: '向下俯' }, min: -20, max: 35, step: 1, value: CAM0.tilt, unit: '°' }
    ],
    readouts: [{ id: 'fov', label: { en: 'Horizontal field of view', zh: '水平視角' } }, { id: 'c', label: { en: 'Centre from −Rᵀt', zh: '由 −Rᵀt 求得的中心' } }, { id: 'p', label: { en: 'Pixel of the world origin', zh: '世界原點的像素座標' } }, { id: 'z', label: { en: 'Depth of the world origin', zh: '世界原點的深度' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, cam = camera(v), ref = camera(CAM0), P = M.mul(cam.K, cam.Rt), i;
      var ground = []; for (i = -3; i <= 3; i++) { ground.push([[i, -3, 0], [i, 3, 0]]); ground.push([[-3, i, 0], [3, i, 0]]); }

      var p = d.panels.world, view = CV.view3d({ yaw: d.view.world.yaw, pitch: d.view.world.pitch, scale: p.w / 10.5, cx: p.w * .5, cy: p.h * .56 }), at = function (X) { return view([X[0], X[1] + 2.5, X[2]]); };
      ground.forEach(function (g) { var a = at(g[0]), b = at(g[1]); D.line(p.ctx, a[0], a[1], b[0], b[1], C.rule, 1); });
      facesByDepth(function (X) { return -at(X)[2]; }).forEach(function (e) { polygon(p.ctx, e.f[0].map(function (j) { return at(HV[j]); }), C[e.f[1]], C.ink2, 1.1); });
      var ax = [[2, 0, 0], [0, 2, 0], [0, 0, 3]], o = at([0, 0, 0]); ['X', 'Y', 'Z'].forEach(function (s, j) { var a = at(ax[j].map(function (q) { return q * 1.6; })); D.arrow(p.ctx, o[0], o[1], a[0], a[1], C.ink3, 1.1); D.text(p.ctx, s, CV.clamp(a[0] + 3, 2, p.w - 12), CV.clamp(a[1], 12, p.h - 4), { italic: true, size: 15, color: C.ink2, halo: true }); });
      var out = function (x, y, z) { return at(cam.C.map(function (c, j) { return c + cam.R[0][j] * x + cam.R[1][j] * y + cam.R[2][j] * z; })); }, L = 1.5, Ki = M.inv(cam.K), cor = [[0, 0], [W, 0], [W, H], [0, H]].map(function (q) { var r = M.vec(Ki, [q[0], q[1], 1]); return out(r[0] * L, r[1] * L, L); }), c0 = out(0, 0, 0);
      cor.forEach(function (q) { D.line(p.ctx, c0[0], c0[1], q[0], q[1], C.c4, 1.2); }); polygon(p.ctx, cor, C.c4Soft, C.c4, 1.6);
      [[1, 0, 0, C.c2], [0, 1, 0, C.c3], [0, 0, 1, C.c1]].forEach(function (a) { var q = out(a[0] * 1.3, a[1] * 1.3, a[2] * 2.4); D.arrow(p.ctx, c0[0], c0[1], q[0], q[1], a[3], 2.2); });

      p = d.panels.im; var k = p.w / W, sc = function (q) { return [q[0] * k, q[1] * k]; };
      clipped(p.ctx, 0, 0, p.w, p.h, function () {
        ground.forEach(function (g) { var q = project(cam, g).map(sc); if (q.length > 1) D.line(p.ctx, q[0][0], q[0][1], q[1][0], q[1][1], C.rule, 1); });
        facesByDepth(function (X) { return Math.hypot(X[0] - cam.C[0], X[1] - cam.C[1], X[2] - cam.C[2]); }).forEach(function (e) { if (!facing(cam.C, e.f[0])) return; var q = project(cam, e.f[0].map(function (j) { return HV[j]; }), true).map(sc); if (q.length > 2) polygon(p.ctx, q, C[e.f[1]], C.ink, 1.5); });
        p.ctx.save(); p.ctx.setLineDash([4, 4]); HF.forEach(function (f) { if (facing(ref.C, f[0])) polygon(p.ctx, project(ref, f[0].map(function (j) { return HV[j]; }), true).map(sc), null, C.c2, 1.2); }); p.ctx.restore();
        var u = v.u0 * k, w = v.v0 * k; D.line(p.ctx, u - 8, w, u + 8, w, C.c1, 2.4); D.line(p.ctx, u, w - 8, u, w + 8, C.c1, 2.4);
      }); frame(p, C);

      p = d.panels.mat; var num = function (x) { var a = Math.abs(x); return CV.fix(x, a >= 100 ? 0 : a >= 10 ? 1 : 2); }, row = p.h / 11.6, y = row * .95, size = Math.min(14, p.w / 25);
      [['K', cam.K, C.c1], ['[R | t]', cam.Rt, C.c4], ['P = K [R | t]', P, C.c2]].forEach(function (m) {
        D.text(p.ctx, m[0], 8, y, { size: size, bold: true, color: m[2] }); var n = m[1][0].length, cw = (p.w - 24) / 4.1;
        m[1].forEach(function (r, i) { r.forEach(function (x, j) { D.text(p.ctx, num(x), 14 + (j + 1) * cw - 4, y + (i + 1) * row * .86, { align: 'right', size: size, color: C.ink }); }); });
        D.line(p.ctx, 10, y + row * .22, 10, y + row * 2.85, C.ink3, 1.4); D.line(p.ctx, 16 + n * cw, y + row * .22, 16 + n * cw, y + row * 2.85, C.ink3, 1.4); y += row * 3.8;
      });
      var cc = M.vec(M.T(cam.R), cam.t).map(function (q) { return CV.fix(-q, 1); }), og = apply(P, [0, 0, 0]);
      d.out('fov', CV.fix((Math.atan(v.u0 / v.f) + Math.atan((W - v.u0) / v.f)) / RAD, 0) + '°'); d.out('c', '(' + cc.join(', ') + ') m'); d.out('p', og[2] > .1 ? '(' + CV.fix(og[0], 0) + ', ' + CV.fix(og[1], 0) + ')' : { en: 'behind the camera', zh: '位於相機後方' }); d.out('z', CV.fix(og[2], 2) + ' m');
    }
  });

  /* ───────────────────────────── 4. lens distortion ───────────────────────────── */
  var DW = 160, DH = 120, DF = 100, OK = 1e-4;          // focal length in px: the corner of the picture lies at r = 1
  function lens(k) { return function (x, y) { var r = x * x + y * y, g = 1 + k.k1 * r + k.k2 * r * r; return [x * g + 2 * k.p1 * x * y + k.p2 * (r + 2 * x * x), y * g + k.p1 * (r + 2 * y * y) + 2 * k.p2 * x * y]; }; }
  /* the inverse has no closed form: Newton's method on two equations, null where no scene point exists */
  function unlens(k) {
    var L = lens(k); return function (a, b) {
      var x = a, y = b; for (var i = 0; i < 12; i++) {
        var r = x * x + y * y, g = 1 + k.k1 * r + k.k2 * r * r, h = 2 * (k.k1 + 2 * k.k2 * r), q = L(x, y), ex = q[0] - a, ey = q[1] - b; if (ex * ex + ey * ey < 1e-14) return [x, y];
        var A = g + h * x * x + 2 * k.p1 * y + 6 * k.p2 * x, B = h * x * y + 2 * k.p1 * x + 2 * k.p2 * y, E = g + h * y * y + 6 * k.p1 * y + 2 * k.p2 * x, det = A * E - B * B; if (det < .02) return null;
        x -= (E * ex - B * ey) / det; y -= (A * ey - B * ex) / det; if (x * x + y * y > 9) return null;
      } var e = L(x, y); return Math.hypot(e[0] - a, e[1] - b) < OK ? [x, y] : null;
    };
  }
  function resample(im, f) { return CV.warp(im, function (u, v) { var q = f((u - (DW - 1) / 2) / DF, (v - (DH - 1) / 2) / DF); return q ? [q[0] * DF + (DW - 1) / 2, q[1] * DF + (DH - 1) / 2] : [-99, -99]; }, DW, DH, 30); }
  function facade() { return CV.blur(CV.img(DW, DH, function (x, y) { if (y > 104) return 95; if (x < 14 || x > 145 || y < 14) return 205; var a = (x - 14) % 22, b = (y - 14) % 23; if (a < 2 || b < 2) return 70; if (a > 6 && a < 17 && b > 6 && b < 19) return (a === 11 || b === 12) ? 200 : 45; return 160; }), .5); }
  reg('calib-distortion', {
    title: { en: 'Bend a picture, then straighten it', zh: '先彎曲影像，再把它拉直' },
    try: { en: 'Move $k_1$ from negative to positive with the correction off. Then set $k_1=-0.25$ and $k_2=0.06$, and compare “correct $k_1$ only” with the full correction.', zh: '先關閉校正，把 $k_1$ 由負值移到正值。接著設 $k_1=-0.25$、$k_2=0.06$，比較「只校正 $k_1$」與完整校正。' },
    observe: { en: 'Negative $k_1$ gives barrel, positive $k_1$ gives pincushion distortion, and the centre hardly moves in either case. With the true coefficients all lines become straight again. With $k_1$ alone the borders stay curved. What the lens pushed out of the frame cannot be recovered and stays dark.', zh: '$k_1$ 為負是桶狀畸變，為正是枕狀畸變，兩種情況下中心都幾乎不動。使用正確的係數時，所有直線都會恢復筆直；只用 $k_1$ 時，邊緣仍然彎曲。被鏡頭推到畫面外的內容無法復原，因此維持黑色。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Picture through the lens', zh: '通過鏡頭的影像' }, caption: { en: 'What the camera records. Dark: beyond the edge of the flat test picture.', zh: '相機記錄的影像。暗處：超出平面測試圖的範圍。' } },
      { id: 'b', span: 4, ratio: .75, label: { en: 'Corrected picture', zh: '校正後的影像' }, caption: { en: 'After the correction. Thin lines are straight guides.', zh: '校正之後。細線是筆直的參考線。' } },
      { id: 'c', span: 4, ratio: .75, label: { en: 'Radius in the picture against ideal radius', zh: '影像半徑對理想半徑' }, caption: { en: 'Radial part only. Dashed: an ideal lens.', zh: '只畫徑向部分。虛線：理想鏡頭。' } }
    ],
    controls: [
      { id: 'img', type: 'image', max: DW, upload: false, label: { en: 'Picture', zh: '影像' }, value: 'facade', options: [{ value: 'facade', label: { en: 'Building front', zh: '建築立面' }, make: facade }, { value: 'grid', label: { en: 'Grid', zh: '格線' }, make: function () { return CV.blur(CV.img(DW, DH, function (x, y) { return x % 16 < 2 || y % 16 < 2 ? 40 : 230; }), .4); } }, { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.scene(DW, DH); } }] },
      { id: 'k1', type: 'range', label: 'k₁', min: -.25, max: .3, step: .01, value: -.2 },
      { id: 'k2', type: 'range', label: 'k₂', min: -.02, max: .1, step: .01, value: 0 },
      { id: 'p1', type: 'range', label: 'p₁', min: -.02, max: .02, step: .002, value: 0 },
      { id: 'p2', type: 'range', label: 'p₂', min: -.02, max: .02, step: .002, value: 0 },
      { id: 'fix', type: 'select', label: { en: 'Correction', zh: '校正方式' }, value: 'all', options: [{ value: 'none', label: { en: 'Off', zh: '關閉' } }, { value: 'k1', label: { en: 'Correct k₁ only', zh: '只校正 k₁' } }, { value: 'all', label: { en: 'Correct all four', zh: '校正全部四個係數' } }] }
    ],
    readouts: [{ id: 'kind', label: { en: 'Type (radial part)', zh: '類型（徑向部分）' } }, { id: 'e', label: { en: 'Radius change at the image corner', zh: '影像角落的半徑變化' } }, { id: 'h', label: { en: 'Radius change half-way out', zh: '半徑一半處的變化' } }, { id: 'r', label: { en: 'Largest error left after correction', zh: '校正後剩餘的最大誤差' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, im = d.image('img'), K = { k1: v.k1, k2: v.k2, p1: v.p1, p2: v.p2 }, U = v.fix === 'all' ? K : { k1: v.fix === 'k1' ? v.k1 : 0, k2: 0, p1: 0, p2: 0 };
      var bent = d.memo('bent', [im, v.k1, v.k2, v.p1, v.p2], function () { return resample(im, unlens(K)); }), flat = d.memo('flat', [bent, v.fix], function () { return resample(bent, lens(U)); });
      var p = d.panels.a; D.image(p.ctx, bent, 0, 0, p.w, p.h, { smooth: true }); frame(p, C);
      p = d.panels.b; D.image(p.ctx, flat, 0, 0, p.w, p.h, { smooth: true }); [.09, .91].forEach(function (q) { D.line(p.ctx, q * p.w, 0, q * p.w, p.h, MARK, 1); }); [.1225, .7].forEach(function (q) { D.line(p.ctx, 0, q * p.h, p.w, q * p.h, MARK, 1); }); frame(p, C);
      var g = function (r) { return r * (1 + v.k1 * r * r + v.k2 * r * r * r * r); };
      p = d.panels.c; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1], ylim: [0, 1.4], xticks: [0, .5, 1], yticks: [0, .5, 1], xlabel: { en: 'ideal radius r', zh: '理想半徑 r' }, ylabel: { en: 'radius in the picture', zh: '影像中的半徑' }, series: [{ type: 'line', x: [0, 1], y: [0, 1], dash: true, color: C.ink3, width: 1.4 }, { type: 'fn', f: g, color: C.c1 }] });
      /* error left: send ideal points through the true lens, then through the inverse of the assumed one */
      var L = lens(K), I = unlens(U), worst = 0; for (var j = -4; j <= 4; j++) for (var i = -5; i <= 5; i++) { var x = i / 5 * .72, y = j / 4 * .54, q = L(x, y), w = I(q[0], q[1]); if (w) worst = Math.max(worst, Math.hypot(w[0] - x, w[1] - y) * DF); }
      var pc = function (r) { var q = 100 * (g(r) / r - 1); return (q > 0 ? '+' : '') + CV.fix(q, 1) + '%'; }, m = g(1) - 1, edge = g(.6) / .6 - 1;
      d.out('kind', Math.abs(m) < 1e-9 && Math.abs(edge) < 1e-9 ? { en: 'none', zh: '無' } : m * edge < 0 ? { en: 'mixed (moustache)', zh: '混合型（鬍子狀）' } : m + edge < 0 ? { en: 'barrel', zh: '桶狀' } : { en: 'pincushion', zh: '枕狀' });
      d.out('e', pc(1)); d.out('h', pc(.5)); d.out('r', CV.fix(worst, 1) + ' px');
    }
  });

  /* ───────────────────────────── 5. estimating the camera from known points ───────────────────────────── */
  var KT = [[1500, 0, 960], [0, 1500, 540], [0, 0, 1]], CT = [12, -40, 24], AIM = [0, 0, 5], RUNS = 40;      // true camera, centimetres
  var TRUE = (function () { var z = M.unit(AIM.map(function (q, i) { return q - CT[i]; })), x = M.unit(M.cross(z, [0, 0, 1])), R = [x, M.cross(z, x), z], t = M.vec(R, CT); return M.mul(KT, R.map(function (r, i) { return r.concat(-t[i]); })); })();
  var CHECK = []; [-9, 0, 9].forEach(function (x) { [-9, -3, 3].forEach(function (y) { [0, 5, 10].forEach(function (z) { CHECK.push([x, y, z]); }); }); });
  function target(fold) { var h = fold / 2 * RAD, A = [], B = []; for (var i = 0; i < 5; i++) for (var j = 0; j < 5; j++) { var a = 1 + 2 * i, z = 1 + 2 * j; A.push([-a * Math.cos(h), a * Math.sin(h), z]); B.push([a * Math.cos(h), a * Math.sin(h), z]); } return [A, B]; }
  function unitise(p) { var n = p.length, k = p[0].length, c = p[0].map(function (_, i) { var s = 0; p.forEach(function (q) { s += q[i] / n; }); return s; }), m = 0; p.forEach(function (q) { m += M.norm(q.map(function (x, i) { return x - c[i]; })) / n; }); var s = Math.sqrt(k) / m; return M.eye(k + 1).map(function (r, i) { return i === k ? r : r.map(function (x, j) { return j === k ? -s * c[i] : x * s; }); }); }
  /* points in one plane leave more than one solution, however exact the measurements are */
  function coplanar(X) { var c = [0, 1, 2].map(function (i) { return X.reduce(function (s, q) { return s + q[i] / X.length; }, 0); }), Y = X.map(function (q) { return q.map(function (z, i) { return z - c[i]; }); }), e = M.eigSym(M.mul(M.T(Y), Y)).values; return Math.min.apply(null, e) < 1e-9 * Math.max.apply(null, e); }
  function fit(X, x, mode) {
    var free = mode === 'unit' || mode === 'one', T = free ? M.eye(3) : unitise(x), U = free ? M.eye(4) : unitise(X), a = x.map(function (q) { return M.vec(T, q.concat(1)); }), b = X.map(function (q) { return M.vec(U, q.concat(1)); }), E = [], o = [0, 0, 0, 0], p;
    b.forEach(function (h, i) { [0, 1].forEach(function (r) { var w = h.map(function (q) { return -a[i][r] * q; }); E.push((r ? o.concat(h) : h.concat(o)).concat(w)); }); });
    var Q = M.qr(E).R;   // 12 × 12, same solutions as the full system
    p = mode === 'one' ? M.lstsq(Q.map(function (r) { return r.slice(0, 11); }), Q.map(function (r) { return -r[11]; })).concat(1) : M.svd(Q).V.map(function (r) { return r[11]; });
    if (mode === 'geo') p = refine(p, a, b);
    return M.mul(M.inv(T), M.mul([p.slice(0, 4), p.slice(4, 8), p.slice(8)], U));
  }
  /* Levenberg–Marquardt on the reprojection error, twelve entries, scale left to the damping */
  function refine(p, a, b) {
    var cost = function (p) { var s = 0; b.forEach(function (h, i) { var w = M.dot(p.slice(8), h), e = M.dot(p.slice(0, 4), h) / w - a[i][0], g = M.dot(p.slice(4, 8), h) / w - a[i][1]; s += e * e + g * g; }); return s; }, c = cost(p), mu = 1e-3;
    for (var it = 0; it < 15; it++) {
      var N = M.zeros(12), g = new Array(12).fill(0);
      b.forEach(function (h, i) { var w = M.dot(p.slice(8), h); [0, 1].forEach(function (r) { var y = M.dot(p.slice(4 * r, 4 * r + 4), h) / w, J = new Array(12).fill(0), e = y - a[i][r]; for (var k = 0; k < 4; k++) { J[4 * r + k] = h[k] / w; J[8 + k] = -y * h[k] / w; } for (var m = 0; m < 12; m++) if (J[m]) { g[m] += J[m] * e; for (var n = 0; n < 12; n++) N[m][n] += J[m] * J[n]; } }); });
      var tr = 0; N.forEach(function (r, i) { tr += r[i] / 12; }); N.forEach(function (r, i) { r[i] += mu * tr; }); var s = M.solve(N, g); if (!s) break; var q = p.map(function (x, i) { return x - s[i]; }), c2 = cost(q);
      if (c2 < c) { var gain = c - c2; p = M.unit(q); c = c2; mu = Math.max(1e-9, mu / 10); if (gain < 1e-10 * c) break; } else mu *= 10;
    } return p;
  }
  /* focal length from the symmetric matrix K Kᵀ, centre as the point that P maps to zero */
  function inspect(P) { var A = P.map(function (r) { return r.slice(0, 3); }), B = M.mul(A, M.T(A)), k = B[2][2], v = B[1][2] / k; return { f: Math.sqrt(Math.max(0, B[1][1] / k - v * v)), C: M.solve(A, P.map(function (r) { return -r[3]; })) }; }
  function rms(P, X, x) { var s = 0; X.forEach(function (q, i) { var h = apply(P, q); s += Math.pow(h[0] - x[i][0], 2) + Math.pow(h[1] - x[i][1], 2); }); return Math.sqrt(s / X.length); }
  reg('calib-dlt', {
    title: { en: 'Calibrate a camera from known points', zh: '用已知點校正相機' },
    try: { en: 'Lower the number of points to 6 and compare the two errors. Return to 24 and fold the target flat, step by step. Finally restore 90°, choose “last entry = 1” and move the world origin to 40 cm.', zh: '把點數降到 6，比較兩種誤差。再調回 24，逐步把校正物攤平。最後恢復 90°，選擇「最後一個元素設為 1」，並把世界原點移到 40 公分。' },
    observe: { en: 'With 6 points, or with a nearly flat target, the error on the calibration points stays small while the error on other points becomes many times larger and the camera centres scatter widely. A small reprojection error alone proves little. Fixing the last entry to 1 is harmless while the origin lies on the target and harmful when it does not. With this setting, normalisation and the final refinement change the result only slightly.', zh: '只有 6 個點，或校正物接近平面時，校正點上的誤差仍然很小，其他點的誤差卻變成好幾倍，相機中心也散得很開。重投影誤差小，單獨來看說明不了什麼。原點在校正物上時，把最後一個元素設為 1 沒有壞處；原點離開後就會出問題。在這個設定下，正規化與最後的精修只帶來些微改變。' },
    panels: [
      { id: 'im', span: 4, ratio: .82, label: { en: 'Image with measured and reprojected points', zh: '影像上的量測點與重投影點' }, caption: { en: 'Part of image 1. Dots: measured. Lines: reprojection error, drawn 10 times too long.', zh: '第 1 次影像的局部。圓點：量測位置。線段：重投影誤差，放大 10 倍。' } },
      { id: 'top', span: 4, ratio: .82, label: { en: 'Target and estimated camera centres from above', zh: '校正物與估計相機中心的俯視圖' }, caption: { en: 'Seen from above. Blue: 40 estimated camera centres. Orange cross: the truth.', zh: '俯視圖。藍點：40 次估計的相機中心。橘色十字：真值。' } },
      { id: 'sc', span: 4, ratio: .82, label: { en: 'Error on calibration points against error on other points', zh: '校正點誤差對其他點誤差' }, caption: { en: 'Each dot is one simulated calibration. Vertical axis is logarithmic.', zh: '每個點是一次模擬校正。縱軸為對數。' } }
    ],
    controls: [
      { id: 'n', type: 'range', label: { en: 'Points used', zh: '使用的點數' }, min: 6, max: 50, step: 2, value: 24 },
      { id: 's', type: 'range', label: { en: 'Measurement noise σ', zh: '量測雜訊 σ' }, min: 0, max: 3, step: .25, value: 1, unit: ' px' },
      { id: 'g', type: 'range', label: { en: 'Fold between the two faces (0° = flat)', zh: '兩面之間的摺角（0° 為平面）' }, min: 0, max: 90, step: 5, value: 90, unit: '°' },
      { id: 'o', type: 'range', label: { en: 'World origin, distance from the target', zh: '世界原點與校正物的距離' }, min: 0, max: 100, step: 5, value: 0, unit: ' cm' },
      { id: 'm', type: 'select', label: { en: 'Method', zh: '方法' }, value: 'norm', options: [{ value: 'one', label: { en: 'Last entry = 1', zh: '最後一個元素設為 1' } }, { value: 'unit', label: { en: 'Length 1', zh: '長度設為 1' } }, { value: 'norm', label: { en: 'Length 1, normalised points', zh: '長度設為 1，並正規化點座標' } }, { value: 'geo', label: { en: 'Normalised, then refined', zh: '正規化後再精修' } }] }
    ],
    readouts: [{ id: 'a', label: { en: 'RMSE, calibration points', zh: 'RMSE（校正點）' } }, { id: 'b', label: { en: 'RMSE, 27 other points', zh: 'RMSE（另外 27 點）' } }, { id: 'f', label: { en: 'Error of the focal length', zh: '焦距誤差' } }, { id: 'c', label: { en: 'Error of the camera centre', zh: '相機中心誤差' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, off = [-v.o * .8, -v.o, v.o * .3].map(function (q) { return q * .77; });
      var res = d.memo('res', [v.n, v.s, v.g, v.o, v.m], function () {
        var g = CV.rng(11), T = target(v.g), out = [];
        for (var t = 0; t < RUNS; t++) {
          var pick = function (F) { return F.map(function (q) { return [g(), q]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, v.n / 2).map(function (q) { return q[1]; }); }, X = pick(T[0]).concat(pick(T[1]));
          var x = X.map(function (q) { var h = apply(TRUE, q); return [h[0] + v.s * g.normal(0, 1), h[1] + v.s * g.normal(0, 1)]; }), P = fit(X.map(function (q) { return q.map(function (z, i) { return z - off[i]; }); }), x, v.m), e = { X: X, x: x };
          if (!coplanar(X)) { P = M.mul(P, [[1, 0, 0, -off[0]], [0, 1, 0, -off[1]], [0, 0, 1, -off[2]], [0, 0, 0, 1]]); var q = inspect(P); if (q.C) { e.P = P; e.a = rms(P, X, x); e.b = rms(P, CHECK, CHECK.map(function (z) { return apply(TRUE, z); })); e.f = 100 * Math.abs(q.f / KT[1][1] - 1); e.C = q.C; e.c = M.norm(q.C.map(function (z, i) { return z - CT[i]; })); } }
          out.push(e);
        } return out;
      }), ok = res.filter(function (e) { return e.P && isFinite(e.b); }), first = res[0];

      var p = d.panels.im, k = p.w / 590, sx = function (x) { return p.w / 2 + (x - 975) * k; }, sy = function (y) { return p.h / 2 + (y - 495) * k; }, F = target(v.g), h = v.g / 2 * RAD;
      clipped(p.ctx, 0, 0, p.w, p.h, function () {
        [-1, 1].forEach(function (s) { var q = [[0, 0], [10, 0], [10, 10], [0, 10]].map(function (e) { var a = apply(TRUE, [s * e[0] * Math.cos(h), e[0] * Math.sin(h), e[1]]); return [sx(a[0]), sy(a[1])]; }); polygon(p.ctx, q, s < 0 ? C.c1Soft : C.c3Soft, C.ruleStrong, 1); });
        F[0].concat(F[1]).forEach(function (X) { var a = apply(TRUE, X); D.dot(p.ctx, sx(a[0]), sy(a[1]), 1.5, C.ink3, false); });
        first.X.forEach(function (X, i) { var q = first.x[i], a = sx(q[0]), b = sy(q[1]); if (first.P) { var r = apply(first.P, X); D.line(p.ctx, a, b, a + 10 * (r[0] - q[0]) * k, b + 10 * (r[1] - q[1]) * k, C.c2, 2); } D.dot(p.ctx, a, b, 3.4, C.c1, C.paper); });
      }); frame(p, C);

      p = d.panels.top; var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-34, 58], ylim: [-68, 10], equal: true, xlabel: 'X (cm)', ylabel: 'Y (cm)', series: [] }), bx = pl.box;
      clipped(p.ctx, bx.x, bx.y, bx.w, bx.h, function () {
        [-1, 1].forEach(function (s) { D.line(p.ctx, pl.X(0), pl.Y(0), pl.X(s * 10 * Math.cos(h)), pl.Y(10 * Math.sin(h)), s < 0 ? C.c1 : C.c3, 4); });
        D.line(p.ctx, pl.X(CT[0]), pl.Y(CT[1]), pl.X(0), pl.Y(0), C.rule, 1.2, true); ok.forEach(function (e) { D.dot(p.ctx, pl.X(e.C[0]), pl.Y(e.C[1]), 3, C.c1, false); });
        var a = pl.X(CT[0]), b = pl.Y(CT[1]); D.line(p.ctx, a - 8, b, a + 8, b, C.c2, 3); D.line(p.ctx, a, b - 8, a, b + 8, C.c2, 3);
        if (v.o) { a = pl.X(off[0]); b = pl.Y(off[1]); D.dot(p.ctx, a, b, 4, C.c4, C.paper); D.text(p.ctx, { en: 'origin', zh: '原點' }, a + 7, b + 4, { size: 12, color: C.c4, halo: true }); }
      });

      p = d.panels.sc; var lg = function (q) { return Math.log10(CV.clamp(q, .1, 1000)); }, xmax = Math.max(3, 1.7 * v.s);
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, xmax], ylim: [-1.05, 3.1], yticks: [-1, 0, 1, 2, 3], yfmt: function (q) { return String(+Math.pow(10, q).toPrecision(1)); }, xlabel: { en: 'RMSE on calibration points (px)', zh: '校正點的 RMSE（像素）' }, ylabel: { en: 'RMSE on other points (px)', zh: '其他點的 RMSE（像素）' }, series: [{ type: 'scatter', x: ok.map(function (e) { return e.a; }), y: ok.map(function (e) { return lg(e.b); }), r: 3.5, color: C.c1 }] });
      var none = { en: 'no unique solution', zh: '沒有唯一解' }, med = function (key, u, n) { return ok.length < RUNS / 2 ? none : (function (q) { return q > 9999 ? { en: 'more than 9999' + u, zh: '超過 9999' + u } : CV.fix(q, q >= 100 ? 0 : n) + u; })(quantile(ok.map(function (e) { return e[key]; }), .5)); };
      d.out('a', med('a', ' px', 2)); d.out('b', med('b', ' px', 2)); d.out('f', med('f', '%', 1)); d.out('c', med('c', ' cm', 1));
    }
  });

  /* ───────────────────────────── 6. steepest descent and Newton ───────────────────────────── */
  var XS = [2, -2];                                      // minimum of the lecture's quadratic
  /* κ = 3.5 gives A = [[3, 2], [2, 6]]; other values keep its axes and its larger eigenvalue 7 */
  function hessian(kappa) { var l = 7 / kappa, a = 1 / Math.sqrt(5), b = 2 / Math.sqrt(5); return [[7 * a * a + l * b * b, (7 - l) * a * b], [(7 - l) * a * b, 7 * b * b + l * a * a]]; }
  function run(A, x, method, step, n) {
    var P = [x.slice()]; for (var i = 0; i < n; i++) { var e = [x[0] - XS[0], x[1] - XS[1]], g = M.vec(A, e), gg = M.dot(g, g); if (gg < 1e-24) { P.push(x.slice()); continue; } var h; if (method === 'newton') h = M.solve(A, g).map(function (q) { return -q; }); else { var a = method === 'exact' ? gg / M.dot(g, M.vec(A, g)) : step; h = g.map(function (q) { return -a * q; }); } x = [x[0] + h[0], x[1] + h[1]]; P.push(x.slice()); if (Math.hypot(x[0], x[1]) > 1e4) break; }
    return P;
  }
  function gap(A, x) { var e = [x[0] - XS[0], x[1] - XS[1]]; return .5 * M.dot(e, M.vec(A, e)); }
  reg('calib-descent', {
    title: { en: 'Walk down a quadratic', zh: '沿著二次函數往下走' },
    try: { en: 'Raise the ratio κ to 30 and count the zigzags. Switch to Newton. Then choose the fixed step and raise α to 0.32.', zh: '把比值 κ 提高到 30，觀察來回折返的次數。接著切換為牛頓法。最後選擇固定步長，把 α 調到 0.32。' },
    observe: { en: 'Steepest descent makes quick progress at first and then zigzags; on the logarithmic plot its error falls along a nearly straight line, which is what “linear rate” means. Newton needs one step on a quadratic, whatever κ is. A fixed step beyond 2/7 ≈ 0.286 diverges, because 7 is the largest eigenvalue.', zh: '最陡下降法一開始進展很快，之後就來回折返；在對數圖上，它的誤差幾乎沿著直線下降，這就是「線性收斂」的意思。對二次函數，不論 κ 多大，牛頓法都只需要一步。固定步長超過 2/7 ≈ 0.286 就會發散，因為 7 是最大的特徵值。' },
    panels: [
      { id: 'map', span: 6, ratio: .92, label: { en: 'Contour map with the path', zh: '等高線圖與路徑' }, caption: { en: 'Contours of F. Drag the starting point.', zh: 'F 的等高線。可拖曳起點。' } },
      { id: 'err', span: 6, ratio: .92, label: { en: 'Error against iteration', zh: '誤差對迭代次數' }, caption: { en: 'Distance of F from its minimum, logarithmic. Dashed: the guaranteed rate for exact steps.', zh: 'F 與最小值的差距，對數軸。虛線：精確步長所保證的收斂率。' } }
    ],
    points: [{ id: 's', panel: 'map', x: .1, y: .28, bounds: [.03, .03, .97, .97], step: .02, color: 'c2', label: { en: 'Starting point', zh: '起點' } }],
    controls: [
      { id: 'm', type: 'select', label: { en: 'Method', zh: '方法' }, value: 'exact', options: [{ value: 'exact', label: { en: 'Steepest descent, exact step', zh: '最陡下降法，精確步長' } }, { value: 'fixed', label: { en: 'Steepest descent, fixed step α', zh: '最陡下降法，固定步長 α' } }, { value: 'newton', label: { en: 'Newton', zh: '牛頓法' } }] },
      { id: 'k', type: 'range', label: { en: 'Eigenvalue ratio κ', zh: '特徵值比值 κ' }, min: 1, max: 50, step: .5, value: 3.5 },
      { id: 'a', type: 'range', label: { en: 'Fixed step α', zh: '固定步長 α' }, min: .01, max: .32, step: .01, value: .1 },
      { id: 'n', type: 'range', label: { en: 'Steps shown', zh: '顯示的步數' }, min: 0, max: 40, step: 1, value: 8 }
    ],
    readouts: [{ id: 'g', label: { en: 'F − minimum after these steps', zh: '走完後 F 與最小值的差' } }, { id: 'c', label: { en: 'Steps until 10⁻⁶ of the start', zh: '降到起始值 10⁻⁶ 所需步數' } }, { id: 'r', label: { en: 'Worst factor per step, exact', zh: '精確步長每步最差倍率' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, A = d.memo('A', [v.k], function () { return hessian(v.k); }), p = d.panels.map, S = 10 / p.w, X = function (x) { return (x + 4) / S; }, Y = function (y) { return p.h / 2 - (y + 2) / S; }, x0 = [d.pts.s.x * p.w * S - 4, (p.h / 2 - d.pts.s.y * p.h) * S - 2];
      var im = d.memo('im', [A, p.w, p.h], function () { return CV.img(90, Math.round(90 * p.h / p.w), function (x, y) { return Math.sqrt(gap(A, [(x + .5) / 9 - 4, (p.h / 2 - (y + .5) * p.w / 90) * S - 2])); }); });
      p.ctx.globalAlpha = .33; D.image(p.ctx, im, 0, 0, p.w, p.h, { min: 0, max: 14, cmap: function (t) { return d.dark ? [30 + 60 * t, 80 + 70 * t, 120 + 80 * t] : [230 - 130 * t, 238 - 90 * t, 246 - 40 * t]; }, smooth: true }); p.ctx.globalAlpha = 1;
      var ang = Math.atan2(2, 1); [1, 4, 10, 20, 35, 55, 80, 115, 160].forEach(function (c) { D.ellipse(p.ctx, X(2), Y(-2), Math.sqrt(2 * c / 7) / S, Math.sqrt(2 * c * v.k / 7) / S, -ang, C.ink3, null, 1); });
      D.line(p.ctx, X(0), 0, X(0), p.h, C.rule, 1); D.line(p.ctx, 0, Y(0), p.w, Y(0), C.rule, 1); D.text(p.ctx, 'x₁', p.w - 18, Y(0) - 6, { size: 14, halo: true }); D.text(p.ctx, 'x₂', X(0) + 6, 14, { size: 14, halo: true });
      var path = run(A, x0, v.m, v.a, v.n); for (var i = 1; i < path.length; i++) { var a = path[i - 1], b = path[i]; if (Math.max(Math.abs(b[0]), Math.abs(b[1])) < 1e3) D.line(p.ctx, X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), C.c2, 2.2); }
      path.slice(1).forEach(function (q) { if (Math.abs(q[0]) < 50 && Math.abs(q[1]) < 50) D.dot(p.ctx, X(q[0]), Y(q[1]), 2.8, C.c2, C.paper); }); D.line(p.ctx, X(2) - 6, Y(-2), X(2) + 6, Y(-2), C.c1, 2.6); D.line(p.ctx, X(2), Y(-2) - 6, X(2), Y(-2) + 6, C.c1, 2.6); frame(p, C);

      p = d.panels.err; var s = gap(A, x0) || 1e-12, rate = Math.pow((v.k - 1) / (v.k + 1), 2), all = run(A, x0, v.m, v.a, 40), lg = function (q) { return Math.log10(Math.max(q, 1e-10)); }, xs = all.map(function (_, i) { return i; }), ys = all.map(function (q) { return lg(gap(A, q)); });
      var ser = [{ type: 'line', x: xs.slice(0, v.n + 1), y: ys.slice(0, v.n + 1), color: C.c2 }, { type: 'scatter', x: xs.slice(0, v.n + 1), y: ys.slice(0, v.n + 1), r: 3.4, color: C.c2 }];
      if (v.m === 'exact') ser.unshift({ type: 'fn', f: function (n) { return rate > 0 ? Math.max(-12, Math.log10(s) + n * Math.log10(rate)) : n < .01 ? Math.log10(s) : -12; }, color: C.ink3, dash: true, width: 1.4 });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 40], ylim: [-10, 5], yticks: [-10, -5, 0, 5], yfmt: function (q) { return q ? '10' + String(q).replace('-', '⁻').replace('10', '¹⁰').replace('5', '⁵') : '1'; }, xlabel: { en: 'iteration', zh: '迭代次數' }, ylabel: { en: 'F − minimum', zh: 'F 與最小值的差' }, series: ser });
      var now = gap(A, path[path.length - 1]), long = run(A, x0, v.m, v.a, 3000), hit = -1; for (i = 0; i < long.length; i++) if (gap(A, long[i]) <= 1e-6 * s) { hit = i; break; }
      d.out('g', now < 1e-10 ? { en: 'below 10⁻¹⁰', zh: '低於 10⁻¹⁰' } : now); d.out('c', hit >= 0 ? String(hit) : v.m === 'fixed' && v.a > 2 / 7 ? { en: 'never, it diverges', zh: '永遠達不到（發散）' } : { en: 'more than 3000', zh: '超過 3000' }); d.out('r', CV.fix(rate, 3));
    }
  });
})();
