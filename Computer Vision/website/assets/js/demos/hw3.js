/* Assignment 3, Camera Calibration: interactive figures.
   Everything runs on a synthetic box and synthetic cameras, never on the supplied data. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, M = CV.mat, reg = CV.demo.register;
  var W = 640, H = 480, RAD = Math.PI / 180, K0 = [[820, 0, 330], [0, 820, 235], [0, 0, 1]];

  /* 36 corners, 9 rows of 4. fold = 90: top face and front face. gap: strip between the two patterns. */
  function target(fold, gap) {
    var c = Math.cos(fold * RAD), s = Math.sin(fold * RAD), p = [];
    for (var r = 0; r < 9; r++) for (var i = 0; i < 4; i++) p.push(place(i, r - 4, c, s, gap || 0));
    return p;
  }
  function place(i, a, c, s, gap) { if (a <= 0) return [i, a, 0]; a += gap; return [i, a * c, -a * s]; }
  var BOX = target(90, 0);

  /* camera on a sphere around the box; the frame has Y towards the viewer, like the assignment */
  function camera(az, el, dist, ty) {
    var T = [1.5, ty == null ? 1.2 : ty, -1.4], a = az * RAD, e = el * RAD, C = [T[0] + dist * Math.sin(a) * Math.cos(e), T[1] - dist * Math.cos(a) * Math.cos(e), T[2] + dist * Math.sin(e)];
    var f = M.unit(T.map(function (v, i) { return v - C[i]; })), r = M.unit(M.cross(f, [0, 0, 1])), d = M.cross(f, r);
    var R = [r, d, f].map(function (q) { return [q[0], -q[1], q[2]]; }), c = [C[0], -C[1], C[2]];
    return { R: R, axis: R[2], C: c, P: M.mul(K0, R.map(function (q) { return q.concat(-M.dot(q, c)); })) };
  }
  function project(P, X) { var h = M.vec(P, X.concat(1)); return [h[0] / h[2], h[1] / h[2]]; }
  function near(C, X) { return Math.hypot(C[0] - X[0], C[1] - X[1], C[2] - X[2]); }

  function fit(X, x) {
    var A = []; X.forEach(function (p, i) { var q = p.concat(1), z = [0, 0, 0, 0]; [0, 1].forEach(function (k) { var w = q.map(function (v) { return -x[i][k] * v; }); A.push(k ? z.concat(q, w) : q.concat(z, w)); }); });
    var n = M.nullvec(A), P = [n.slice(0, 4), n.slice(4, 8), n.slice(8)], s = 0, e = 0; X.forEach(function (p) { s += M.vec(P, p.concat(1))[2] > 0 ? 1 : -1; });
    if (s < 0) P = M.scale(P, -1);
    X.forEach(function (p, i) { var q = project(P, p); e += Math.pow(q[0] - x[i][0], 2) + Math.pow(q[1] - x[i][1], 2); });
    var B = P.map(function (r) { return r.slice(0, 3); }), S = M.mul(B, M.T(B)), h = M.nullvec(P); S = M.scale(S, 1 / S[2][2]);
    var c = [S[0][2], S[1][2]], v = S[1][1] - c[1] * c[1], u = S[0][1] - c[0] * c[1];
    return { P: P, B: B, C: [h[0] / h[3], h[1] / h[3], h[2] / h[3]], c: c, f: [Math.sqrt(S[0][0] - c[0] * c[0] - u * u / v), Math.sqrt(v)], axis: M.unit(B[2]), hand: M.det(B), rmse: Math.sqrt(e / X.length), front: Math.abs(s) === X.length };
  }

  /* ── drawing ── */
  function poly(ctx, q, fill, stroke) { ctx.beginPath(); q.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); } }
  var PAPER = 'rgb(236 238 240)', DARK = 'rgb(58 66 74)', BACK = 'rgb(168 178 186)', DOT = '#ffd23f', CROSS = '#5fd0ff';   // marks and greys of the synthetic photographs
  function squares(fold, gap, f) {   // the printed squares, one row and column larger than the marked corners
    var c = Math.cos(fold * RAD), s = Math.sin(fold * RAD);
    for (var r = -5; r < 5; r++) for (var i = -1; i < 4; i++) { var lo = r < 0 ? r : r + 1e-9; f([place(i, lo, c, s, gap), place(i + 1, lo, c, s, gap), place(i + 1, r + 1, c, s, gap), place(i, r + 1, c, s, gap)], (r + i) % 2 === 0, r); }
  }
  function photo(p, cam, fold, gap) {
    var k = p.w / W, to = function (X) { var q = project(cam.P, X); return [q[0] * k, q[1] * k]; };
    p.ctx.fillStyle = BACK; p.ctx.fillRect(0, 0, p.w, p.h);
    squares(fold, gap, function (q, dark) { poly(p.ctx, q.map(to), dark ? DARK : PAPER, dark ? DARK : PAPER); });
    if (gap) { var c = Math.cos(fold * RAD), s = Math.sin(fold * RAD); poly(p.ctx, [[-1, 0, 0], [4, 0, 0], [4, gap * c, -gap * s], [-1, gap * c, -gap * s]].map(to), PAPER); }
    return k;
  }
  function world(d, id, zoom) {
    var p = d.panels[id], v = d.view[id], view = CV.view3d({ yaw: v.yaw, pitch: v.pitch, scale: p.w / zoom, cx: p.w / 2, cy: p.h * .62 });
    return function (X) { return view([X[0] - 1.5, -(X[1] - 4), X[2] - 1]); };
  }
  function box3d(d, ctx, to, fold) { var L = []; squares(fold, 0, function (q, dark) { var g = q.map(to); L.push({ g: g, dark: dark, z: g[0][2] + g[1][2] + g[2][2] + g[3][2] }); }); L.sort(function (a, b) { return a.z - b.z; }).forEach(function (o) { poly(ctx, o.g, o.dark ? DARK : PAPER, d.colors.ink3); }); }
  function axes(d, ctx, to) { [['X', [6, 0, 0]], ['Y', [0, 4, 0]], ['Z', [0, 0, 3.4]]].forEach(function (a) { var o = to([0, 0, 0]), e = to(a[1]); D.arrow(ctx, o[0], o[1], e[0], e[1], d.colors.c4, 1.8); D.text(ctx, a[0], e[0] + 5, e[1] - 4, { size: 14, bold: true, color: d.colors.c4, halo: true }); }); }
  var RIM = [[-.45, -.3375], [.45, -.3375], [.45, .3375], [-.45, .3375]];
  function known(c) { return RIM.map(function (e) { return [0, 1, 2].map(function (j) { return e[0] * c.R[0][j] + e[1] * c.R[1][j]; }); }); }
  function fitted(c) {   // image frame around the principal point, seen from the centre at depth 1
    var n = M.norm(c.B[2]); return RIM.map(function (e) { return M.solve(c.B, [c.c[0] + e[0] * c.f[0], c.c[1] + e[1] * c.f[1], 1]).map(function (v, j) { return v * n - c.axis[j]; }); });
  }
  function pyramid(ctx, to, c, rim, sign, color, size, dash) {   // sign +1: opens along the optical axis, -1: against it
    var q = rim.map(function (e) { return to([0, 1, 2].map(function (j) { return c.C[j] + size * (e[j] + sign * c.axis[j]); })); }), o = to(c.C);
    q.forEach(function (e, i) { var n = q[(i + 1) % 4]; D.line(ctx, o[0], o[1], e[0], e[1], color, 1.8, dash); D.line(ctx, e[0], e[1], n[0], n[1], color, 1.8, dash); });
    D.dot(ctx, o[0], o[1], 4, color, false);
  }
  function ray(ctx, to, c, len, color) { var a = to(c.C), b = to([0, 1, 2].map(function (j) { return c.C[j] + len * c.axis[j]; })); D.arrow(ctx, a[0], a[1], b[0], b[1], color, 2.2); }
  function cross(ctx, x, y, col) { ['rgb(10 16 20 / .8)', col].forEach(function (c, i) { var w = i ? 1.8 : 3.8; D.line(ctx, x - 5, y - 5, x + 5, y + 5, c, w); D.line(ctx, x - 5, y + 5, x + 5, y - 5, c, w); }); }
  function sign(v) { return v > 0 ? '+1' : '−1'; }

  /* ───────────── 1. order and convention of the clicks ───────────── */
  var EYE = camera(24, 36, 14);
  function clicks(mode, noise) {
    var X = target(90, mode === 'gap' ? .5 : 0), x = X.map(function (p) { return project(EYE.P, p); }), r = CV.rng(11), out;
    if (mode === 'skip') { x.splice(9, 1); x.push(project(EYE.P, [0, 0, -5])); }
    x = x.map(function (q) { return [q[0] + r.normal(0, noise), q[1] + r.normal(0, noise)]; });
    out = x.map(function (q, i) { var row = i >> 2, c = i % 4; if (mode === 'rows') row = row === 5 ? 6 : row === 6 ? 5 : row; if (mode === 'rtl') c = 3 - c; if (mode === 'up') row = 8 - row; q = x[row * 4 + c]; return mode === 'yx' ? [q[1], q[0]] : q; });
    return out;
  }
  reg('hw3-order', {
    title: { en: 'What does a wrong click order do?', zh: '點選順序錯誤會怎樣？' },
    try: { en: 'Choose “two rows exchanged”, then “each row from right to left”. Compare the RMSE and the camera position. Then try the other mistakes.', zh: '先選「有兩列互換」，再選「每列由右到左」，比較 RMSE 與相機位置。接著試試其他錯誤。' },
    observe: { en: 'Exchanged rows and a skipped corner give an RMSE of many pixels. Three other mistakes leave the RMSE as small as in the correct case: rows clicked from right to left, rows clicked from bottom to top, and (row, column) instead of $(x,y)$. They only mirror the problem, so a mirrored camera explains them perfectly. The camera position, the principal point or the sign of $\\det R$ gives them away.', zh: '兩列互換或漏點一個角點時，RMSE 高達許多像素。另外三種錯誤的 RMSE 則和正確情況一樣小：每列由右到左、各列由下到上，以及把 $(x,y)$ 寫成（列，行）。這些錯誤只是把問題做了鏡射，鏡射後的相機能完美解釋它們。要從相機位置、主點或 $\\det R$ 的正負號才能看出來。' },
    panels: [
      { id: 'im', span: 7, ratio: .75, label: { en: 'Synthetic photograph with clicked and re-projected points', zh: '合成照片，標出點選點與重投影點' }, caption: { en: 'Yellow: clicked points, joined in the order of the file. Blue crosses: re-projection.', zh: '黃點：點選的點，依檔案中的順序相連。藍色叉號：重投影點。' } },
      { id: 'w', span: 5, ratio: 1.05, orbit: { yaw: 64, pitch: 36, limits: [-10, 88] }, label: { en: 'Box with the true and the recovered camera', zh: '方盒、真實相機與求得的相機' }, caption: { en: 'Dashed: true camera. Solid: recovered camera. Drag to turn.', zh: '虛線：真實相機。實線：求得的相機。拖曳可旋轉。' } }
    ],
    controls: [
      { id: 'm', type: 'select', label: { en: 'How the points were clicked', zh: '點選方式' }, value: 'ok', options: [
        { value: 'ok', label: { en: 'Correct: left to right, top to bottom', zh: '正確：由左到右、由上到下' } },
        { value: 'rows', label: { en: 'Two rows exchanged', zh: '有兩列互換' } },
        { value: 'skip', label: { en: 'Corner 10 skipped, one extra at the end', zh: '漏點第 10 點，最後多點一個' } },
        { value: 'rtl', label: { en: 'Each row from right to left', zh: '每列由右到左' } },
        { value: 'up', label: { en: 'Rows from bottom to top', zh: '各列由下到上' } },
        { value: 'yx', label: { en: 'Stored as (row, column)', zh: '存成（列，行）' } },
        { value: 'gap', label: { en: 'Correct clicks, but a gap of ½ square at the box edge', zh: '點選正確，但盒邊有半格空隙' } }] },
      { id: 'n', type: 'range', label: { en: 'Click error (standard deviation)', zh: '點選誤差（標準差）' }, min: 0, max: 4, step: .25, value: .5, unit: ' px' }
    ],
    readouts: [{ id: 'e', label: { en: 'RMSE', zh: 'RMSE' } }, { id: 'f', label: { en: 'Focal lengths (true 820, 820)', zh: '焦距（真值 820, 820）' } }, { id: 'c', label: { en: 'Principal point (true 330, 235)', zh: '主點（真值 330, 235）' } }, { id: 'g', label: { en: 'Camera position error', zh: '相機位置誤差' } }, { id: 'd', label: { en: 'det R, depths positive', zh: 'det R（深度為正時）' } }],
    draw: function (d) {
      var v = d.v, x = d.memo('x', [v.m, v.n], function () { return clicks(v.m, v.n); }), e = d.memo('e', [x], function () { return fit(BOX, x); }), p = d.panels.im, c = p.ctx, k = photo(p, EYE, 90, v.m === 'gap' ? .5 : 0);
      c.save(); c.beginPath(); c.rect(0, 0, p.w, p.h); c.clip();
      for (var i = 0; i < 35; i++) D.line(c, x[i][0] * k, x[i][1] * k, x[i + 1][0] * k, x[i + 1][1] * k, DOT, 1.1);
      x.forEach(function (q) { D.dot(c, q[0] * k, q[1] * k, 3.6, DOT); });
      BOX.forEach(function (X) { var q = project(e.P, X); cross(c, q[0] * k, q[1] * k, CROSS); });
      [0, 3, 4, 7, 32, 35].forEach(function (i) { var o = i % 4 ? -1 : 1, s = x[i][0] > x[i + o][0] ? 1 : -1; D.text(c, String(i + 1), x[i][0] * k + s * 9, x[i][1] * k + 5, { size: 14, bold: true, align: s > 0 ? 'left' : 'right', color: 'rgb(255 255 255)', halo: 'rgb(10 16 20)' }); });
      c.restore();
      var q = d.panels.w, to = world(d, 'w', 21); box3d(d, q.ctx, to, 90); axes(d, q.ctx, to);
      pyramid(q.ctx, to, EYE, known(EYE), 1, d.colors.ink2, 2.6, true); if (near(e.C, EYE.C) < 60) { pyramid(q.ctx, to, e, fitted(e), 1, d.colors.c2, 2.6); ray(q.ctx, to, e, 6, d.colors.c2); }
      var fx = function (a) { return Math.abs(a) < 1e5 ? CV.fix(a, 0) : CV.fmt(a, 2); };
      d.out('e', CV.fix(e.rmse, 2) + ' px'); d.out('f', fx(e.f[0]) + ', ' + fx(e.f[1])); d.out('c', fx(e.c[0]) + ', ' + fx(e.c[1])); var g = CV.fix(near(e.C, EYE.C), 1); d.out('g', { en: g + ' squares', zh: g + ' 格' }); d.out('d', e.front ? sign(e.hand) : { en: 'depths of both signs', zh: '深度有正有負' });
    }
  });

  /* ───────────── 2. a flat target is not enough ───────────── */
  var TRIALS = 40, HIGH = camera(24, 55, 19, -.2);
  reg('hw3-flat', {
    title: { en: 'Why a box and not a sheet?', zh: '為什麼要用方盒，不能只用一張紙？' },
    try: { en: 'Unfold the target step by step from 90° to 5°, then to 0°. Watch the spread of the focal length and the RMSE.', zh: '把標的物從 90° 逐步攤平到 5°，再到 0°，觀察焦距的散布與 RMSE。' },
    observe: { en: 'The RMSE hardly changes, yet the estimates of the focal length spread widely once the two faces come close to one plane. Between 90° and about 30° the spread changes little. At 0° every corner lies in one plane, many different matrices fit equally well, and no focal length can be computed.', zh: 'RMSE 幾乎不變，但兩個面接近同一平面時，焦距估計值會變得非常分散；在 90° 到約 30° 之間，散布則變化不大。到了 0°，所有角點都在同一平面上，許多不同的矩陣都一樣吻合，無法算出焦距。' },
    panels: [
      { id: 'im', span: 6, ratio: .75, label: { en: 'Synthetic photograph of the folded target', zh: '折疊標的物的合成照片' }, caption: { en: 'The camera stays where it is; only the second face turns.', zh: '相機不動，只有第二個面轉動。' } },
      { id: 'f', span: 6, ratio: .75, label: { en: 'Estimated focal length in repeated trials', zh: '多次試驗的焦距估計值' }, caption: { en: '40 calibrations with fresh click errors. Dashed: true value. Marks at the border lie outside the plot.', zh: '以不同點選誤差校正 40 次。虛線為真值。貼在邊界的點超出繪圖範圍。' } }
    ],
    controls: [
      { id: 'a', type: 'range', label: { en: 'Angle between the faces (0° = flat)', zh: '兩面夾角（0° 表示攤平）' }, min: 0, max: 90, step: 5, value: 90, unit: '°' },
      { id: 'n', type: 'range', label: { en: 'Click error (standard deviation)', zh: '點選誤差（標準差）' }, min: .1, max: 2, step: .1, value: 1, unit: ' px' }
    ],
    readouts: [{ id: 'e', label: { en: 'Median RMSE', zh: 'RMSE 中位數' } }, { id: 's', label: { en: 'Middle 80% of the focal lengths', zh: '中間 80% 的焦距範圍' } }, { id: 't', label: { en: 'True focal length', zh: '真實焦距' } }],
    draw: function (d) {
      var v = d.v, X = target(v.a, 0), T = d.memo('T', [v.a, v.n], function () {
        var r = CV.rng(5), o = []; if (!v.a) return o; for (var i = 0; i < TRIALS; i++) o.push(fit(X, X.map(function (p) { var q = project(HIGH.P, p); return [q[0] + r.normal(0, v.n), q[1] + r.normal(0, v.n)]; }))); return o;
      });
      var p = d.panels.im, k = photo(p, HIGH, v.a, 0); X.forEach(function (Y) { var q = project(HIGH.P, Y); D.dot(p.ctx, q[0] * k, q[1] * k, 3.2, DOT); });
      var F = T.map(function (e) { return e.f[0]; }), num = function (a, b) { return a - b; }, S = F.slice().sort(num), E = T.map(function (e) { return e.rmse; }).sort(num); p = d.panels.f;
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, TRIALS + 1], ylim: [400, 1240], yticks: [400, 600, 800, 1000, 1200], xlabel: { en: 'trial', zh: '試驗編號' }, ylabel: { en: 'focal length (px)', zh: '焦距（像素）' }, series: [{ type: 'hline', y: 820, color: d.colors.c3, dash: true }, { type: 'scatter', x: F.map(function (_, i) { return i + 1; }), y: F.map(function (f) { return CV.clamp(f, 400, 1240); }), color: d.colors.c1, r: 4 }] });
      if (!T.length) { var none = { en: 'not determined', zh: '無法決定' }; D.text(p.ctx, { en: 'one plane: no unique solution', zh: '共平面：沒有唯一解' }, pl.X(20.5), pl.Y(1100), { align: 'center', size: 15, bold: true, color: d.colors.c2, halo: true }); d.out('e', none); d.out('s', none); d.out('t', '820 px'); return; }
      var z = function (a) { return a >= 1e5 ? CV.fmt(a, 2) : CV.fix(a, 0); }; d.out('e', CV.fix(E[TRIALS >> 1], 2) + ' px'); d.out('s', z(S[4]) + ' – ' + z(S[TRIALS - 5]) + ' px'); d.out('t', '820 px');
    }
  });

  /* ───────────── 3. pose, sign and angle ───────────── */
  function turned(c) { var R = M.scale(c.R, -1); return { R: R, axis: R[2], C: c.C }; }   // the same known camera described by -P
  reg('hw3-pose', {
    title: { en: 'One flipped sign changes the angle', zh: '一個正負號翻轉就會改變角度' },
    try: { en: 'Tick “use −P for view 2” and read the angle. Untick it, then switch the drawing to the convention of visualize.py. Drag the scene to look from the side.', zh: '勾選「視角 2 改用 −P」並讀取角度。取消勾選後，把繪圖切換成 visualize.py 的方式。拖曳場景可從側面觀看。' },
    observe: { en: 'Both photographs and both camera centres stay the same when $P$ changes sign. Only the arrow of view 2 turns round, and the angle becomes 180° minus the right one. In the drawing style of visualize.py the pyramids open along the negative optical axis, so with positive depths they open away from the box although the pose is right.', zh: '$P$ 變號時，兩張照片與兩個相機中心都不變，只有視角 2 的箭頭反向，角度變成 180° 減去正確值。採用 visualize.py 的畫法時，角錐朝光軸的反方向張開，因此在深度為正的情況下，即使姿態正確，角錐也會背對方盒。' },
    panels: [
      { id: 'w', span: 6, ratio: .8, orbit: { yaw: 66, pitch: 46, limits: [-10, 88] }, label: { en: 'Box and two cameras', zh: '方盒與兩部相機' }, caption: { en: 'Arrows: third row of R, starting at the camera centre.', zh: '箭頭：由相機中心出發的 R 第三列。' } },
      { id: 'a', span: 3, spanM: 6, ratio: .75, label: { en: 'View 1', zh: '視角 1' }, caption: { en: 'View 1 (blue).', zh: '視角 1（藍色）。' } },
      { id: 'b', span: 3, spanM: 6, ratio: .75, label: { en: 'View 2', zh: '視角 2' }, caption: { en: 'View 2 (orange).', zh: '視角 2（橘色）。' } }
    ],
    controls: [
      { id: 'p', type: 'range', label: { en: 'Direction of camera 1', zh: '相機 1 的方位' }, min: -60, max: 60, step: 5, value: 35, unit: '°' },
      { id: 'q', type: 'range', label: { en: 'Direction of camera 2', zh: '相機 2 的方位' }, min: -60, max: 60, step: 5, value: -20, unit: '°' },
      { id: 's', type: 'checkbox', label: { en: 'Use −P for view 2', zh: '視角 2 改用 −P' }, value: false },
      { id: 'z', type: 'checkbox', label: { en: 'Draw pyramids as visualize.py does', zh: '依 visualize.py 的方式畫角錐' }, value: false }
    ],
    readouts: [{ id: 't', label: { en: 'Angle between the arrows', zh: '兩箭頭的夾角' } }, { id: 'd1', label: { en: 'View 1: depths, det R', zh: '視角 1：深度、det R' } }, { id: 'd2', label: { en: 'View 2: depths, det R', zh: '視角 2：深度、det R' } }],
    draw: function (d) {
      var v = d.v, c1 = camera(v.p, 34, 14), c2 = camera(v.q, 34, 14), a = c1, b = v.s ? turned(c2) : c2, p = d.panels.w, to = world(d, 'w', 21);
      photo(d.panels.a, c1, 90, 0); photo(d.panels.b, c2, 90, 0); box3d(d, p.ctx, to, 90); axes(d, p.ctx, to);
      [[a, 'c1', '1'], [b, 'c2', '2']].forEach(function (e) { pyramid(p.ctx, to, e[0], known(e[0]), v.z ? -1 : 1, d.colors[e[1]], 2.4); ray(p.ctx, to, e[0], 5, d.colors[e[1]]); var o = to(e[0].C); D.text(p.ctx, e[2], o[0] + 10, o[1] + 16, { size: 16, bold: true, color: d.colors[e[1]], halo: true }); });
      var dep = function (e) { var n = BOX.filter(function (X) { return M.dot(e.axis, X) - M.dot(e.axis, e.C) > 0; }).length, s = sign(M.det(e.R)); return n === 36 ? { en: 'positive, ' + s, zh: '為正，' + s } : { en: 'negative, ' + s, zh: '為負，' + s }; };
      d.out('t', CV.fix(Math.acos(CV.clamp(M.dot(a.axis, b.axis), -1, 1)) / RAD, 1) + '°'); d.out('d1', dep(a)); d.out('d2', dep(b));
    }
  });
})();
