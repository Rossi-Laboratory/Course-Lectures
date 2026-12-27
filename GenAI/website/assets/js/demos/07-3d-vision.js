/* Interactive figures of 07-3d-vision.
   Every number is computed here, in the page. Scenes and networks are small toys and are called toys in the text. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  function poly(ctx, P) { ctx.beginPath(); P.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }

  /* ───────────────────────────── 1. depth map to point cloud ───────────────────────────── */
  /* A ray-cast room. Camera frame in metres: X right, Y down, Z forward. f in pixels. */
  var RW = 96, RH = 72, RF = 80, FB = 8;             // FB = focal length × baseline of the simulated stereo sensor (px·m)
  function room() {
    var n = RW * RH, Z = new Float32Array(n), id = new Uint8Array(n), im = CV.rgb(RW, RH, function (px, py) {
      var u = (px - (RW - 1) / 2) / RF, v = (py - (RH - 1) / 2) / RF, z = 4, k = 0, N = [0, 0, -1], c = [176, 186, 196], t;
      if (Math.abs(u * 4) < 1.1 && v * 4 < -.35 && v * 4 > -1.35) c = Math.abs(u * 4) < .04 ? [120, 128, 136] : [206, 224, 240];
      if (v > 0 && 1 / v < z) { z = 1 / v; k = 1; N = [0, -1, 0]; c = (Math.floor(u * z / .5) + Math.floor(z / .5)) & 1 ? [150, 128, 104] : [190, 168, 140]; }
      /* sphere: centre (−0.6, 0.5, 2.4), radius 0.5 */
      var S = [-.6, .5, 2.4], a = u * u + v * v + 1, b = u * S[0] + v * S[1] + S[2], q = b * b - a * (S[0] * S[0] + S[1] * S[1] + S[2] * S[2] - .25);
      if (q > 0) { t = (b - Math.sqrt(q)) / a; if (t < z) { z = t; k = 2; N = [(u * t - S[0]) / .5, (v * t - S[1]) / .5, (t - S[2]) / .5]; c = [70, 126, 206]; } }
      /* box: 0.35 < X < 1.15, 0.2 < Y < 1, 2.2 < Z < 3 */
      var lo = [.35, .2, 2.2], hi = [1.15, 1, 3], d = [u, v, 1], tn = -1e9, tf = 1e9, ax = 0;
      for (var i = 0; i < 3; i++) { var t1 = lo[i] / d[i], t2 = hi[i] / d[i]; if (t1 > t2) { var s = t1; t1 = t2; t2 = s; } if (t1 > tn) { tn = t1; ax = i; } tf = Math.min(tf, t2); }
      if (tn < tf && tn > 0 && tn < z) { z = tn; k = 3; N = [0, 0, 0]; N[ax] = d[ax] > 0 ? -1 : 1; c = [226, 124, 66]; }
      var l = .45 + .6 * Math.max(0, -.37 * N[0] - .74 * N[1] - .56 * N[2]); Z[py * RW + px] = z; id[py * RW + px] = k;
      return c.map(function (g) { return CV.clamp(g * l, 0, 255); });
    });
    var e = CV.rng(5), noise = new Float32Array(n); for (var i = 0; i < n; i++) noise[i] = e.normal(0, 1);
    return { im: im, Z: Z, id: id, noise: noise };
  }
  reg('v3d-depth-unproject', {
    title: { en: 'From a depth map to a point cloud', zh: '從深度圖到點雲' },
    try: { en: 'Turn the point cloud. Then read the stored value as distance along the ray and look at the back wall. Set it back, add sensor noise, and finally change the overall scale.', zh: '旋轉點雲。接著把儲存的數值改當成沿射線的距離，觀察後方牆面。改回來之後加入感測器雜訊，最後調整整體尺度。' },
    observe: { en: 'With the correct reading the wall is flat; with the wrong one it bends. Disparity noise hurts the far wall much more than the near sphere. A change of scale moves every point along its own ray, so the image stays the same: the plain log error grows, the scale-invariant one does not.', zh: '讀法正確時牆面是平的，讀錯就會彎曲。視差雜訊對遠處牆面的影響遠大於近處的球。改變尺度時，每個點都沿著自己的射線移動，影像完全不變：一般的對數誤差會增加，尺度不變誤差則不會。' },
    panels: [
      { id: 'im', span: 3, spanM: 6, ratio: .75, label: { en: 'Colour image of a toy room', zh: '玩具房間的彩色影像' }, caption: { en: 'Colour, 3 × H × W.', zh: '彩色影像，3 × H × W。' } },
      { id: 'z', span: 3, spanM: 6, ratio: .75, label: { en: 'Depth map', zh: '深度圖' }, caption: { en: 'Depth, 1 × H × W. Dark is near.', zh: '深度，1 × H × W。暗處較近。' } },
      { id: 'pc', span: 6, ratio: .72, orbit: { yaw: 38, pitch: 28, limits: [-10, 89] }, label: { en: 'Point cloud seen from another place', zh: '從另一個位置看到的點雲' }, caption: { en: 'One point per pixel. Drag to turn. Orange: the camera.', zh: '每個像素一個點。拖曳可旋轉。橘色為相機。' } }
    ],
    controls: [
      { id: 'mode', type: 'select', label: { en: 'Read the stored value as', zh: '把儲存的數值當成' }, value: 'z', options: [{ value: 'z', label: { en: 'depth Z along the optical axis', zh: '沿光軸的深度 Z' } }, { value: 'r', label: { en: 'distance along the ray (wrong here)', zh: '沿射線的距離（此處為誤用）' } }] },
      { id: 'n', type: 'range', label: { en: 'Disparity noise', zh: '視差雜訊' }, min: 0, max: .2, step: .01, value: 0, unit: ' px' },
      { id: 's', type: 'range', label: { en: 'Overall scale of the depth', zh: '深度的整體尺度' }, min: .6, max: 1.4, step: .05, value: 1, unit: '×' }
    ],
    readouts: [{ id: 'w', label: { en: 'Back wall, farthest − nearest Z', zh: '後方牆面最遠減最近的 Z' } }, { id: 'e1', label: { en: 'RMS depth error, sphere', zh: '球的深度均方根誤差' } }, { id: 'e2', label: { en: 'RMS depth error, wall', zh: '牆面的深度均方根誤差' } }, { id: 'l0', label: { en: 'Log error, λ = 0', zh: '對數誤差（λ = 0）' } }, { id: 'l1', label: { en: 'Scale-invariant error, λ = 1', zh: '尺度不變誤差（λ = 1）' } }],
    draw: function (d) {
      var v = d.v, R = d.memo('room', [], room), n = RW * RH, i;
      var M = d.memo('m', [v.n, v.s, v.mode], function () {
        var P = [], z = CV.img(RW, RH, 0), se = [0, 0, 0, 0], ct = [0, 0, 0, 0], lo = 1e9, hi = -1e9, a = 0, b = 0;
        for (i = 0; i < n; i++) {
          var u = (i % RW - (RW - 1) / 2) / RF, w = (Math.floor(i / RW) - (RH - 1) / 2) / RF, q = v.s * FB / Math.max(.4, FB / R.Z[i] + v.n * R.noise[i]); z.d[i] = q;
          var Z = v.mode === 'r' ? q / Math.sqrt(1 + u * u + w * w) : q, k = R.id[i], e = Math.log(Z / R.Z[i]); P.push([u * Z, w * Z, Z, i]);
          se[k] += (Z - R.Z[i]) * (Z - R.Z[i]); ct[k]++; a += e * e / n; b += e / n; if (k === 0) { lo = Math.min(lo, Z); hi = Math.max(hi, Z); }
        }
        return { P: P, z: z, wall: hi - lo, s: Math.sqrt(se[2] / ct[2]), w: Math.sqrt(se[0] / ct[0]), a: a, b: Math.max(0, a - b * b) };
      });
      var p = d.panels.im; D.image(p.ctx, R.im, 0, 0, p.w, p.h); p = d.panels.z; D.image(p.ctx, M.z, 0, 0, p.w, p.h, { min: 1.5, max: 4.6, cmap: 'heat' });
      p = d.panels.pc; var g = p.ctx, view = CV.view3d({ yaw: d.view.pc.yaw, pitch: d.view.pc.pitch, scale: p.w / 6, cx: p.w * .56, cy: p.h * .62 }), at = function (X, Y, Z) { return view([X, Z - 2.3, -Y]); };
      var Q = M.P.map(function (q) { var s = at(q[0], q[1], q[2]); s.push(q[3]); return s; }).sort(function (a, b) { return a[2] - b[2]; }), r = Math.max(1.6, p.w / 230);
      g.fillStyle = '#10181e'; g.fillRect(0, 0, p.w, p.h);
      Q.forEach(function (q) { var j = q[3]; g.fillStyle = 'rgb(' + (R.im.r[j] | 0) + ' ' + (R.im.g[j] | 0) + ' ' + (R.im.b[j] | 0) + ')'; g.fillRect(q[0] - r / 2, q[1] - r / 2, r, r); });
      var O = at(0, 0, 0), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { return at(c[0] * .6 * .8, c[1] * .45 * .8, .8); }); C.forEach(function (c, j) { D.line(g, O[0], O[1], c[0], c[1], '#ff9d5c', 1.6); D.line(g, c[0], c[1], C[(j + 1) % 4][0], C[(j + 1) % 4][1], '#ff9d5c', 1.6); });
      d.out('w', CV.fix(M.wall, 2) + ' m'); d.out('e1', CV.fix(M.s, 3) + ' m'); d.out('e2', CV.fix(M.w, 3) + ' m'); d.out('l0', CV.fix(M.a, 4)); d.out('l1', CV.fix(M.b, 4));
    }
  });

  /* ───────────────────────────── 2. voxels and octrees ───────────────────────────── */
  function inBox(p, b) { return p[0] > b[0] && p[0] < b[1] && p[1] > b[2] && p[1] < b[3] && p[2] > b[4] && p[2] < b[5]; }
  var CHAIR = [[.2, .8, .2, .8, .42, .54], [.2, .8, .7, .82, .5, .96], [.2, .28, .2, .28, .04, .46], [.72, .8, .2, .28, .04, .46], [.2, .28, .74, .82, .04, .46], [.72, .8, .74, .82, .04, .46]];
  var SOLID = {
    chair: function (p) { return CHAIR.some(function (b) { return inBox(p, b); }); },
    sphere: function (p) { return Math.hypot(p[0] - .5, p[1] - .5, p[2] - .5) < .42; },
    torus: function (p) { return Math.hypot(Math.hypot(p[0] - .5, p[1] - .5) - .3, p[2] - .5) < .14; }
  };
  function voxelise(f, V) {
    var o = new Uint8Array(V * V * V), x, y, z, n = 0, s = 0; for (z = 0; z < V; z++) for (y = 0; y < V; y++) for (x = 0; x < V; x++) if (f([(x + .5) / V, (y + .5) / V, (z + .5) / V])) { o[(z * V + y) * V + x] = 1; n++; }
    var at = function (x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < V && y < V && z < V ? o[(z * V + y) * V + x] : 0; }, faces = [];
    for (z = 0; z < V; z++) for (y = 0; y < V; y++) for (x = 0; x < V; x++) if (at(x, y, z)) { var e = 0; for (var a = 0; a < 6; a++) { var g = a & 1 ? 1 : -1, k = a >> 1; if (!at(x + (k === 0) * g, y + (k === 1) * g, z + (k === 2) * g)) { e = 1; faces.push([x, y, z, k, g]); } } s += e; }
    /* octree: split every block that is neither empty nor full */
    var lo = o, hi = o, W = V, nodes = 1; while (W > 1) { var h = W / 2, L = new Uint8Array(h * h * h).fill(1), H = new Uint8Array(h * h * h); for (z = 0; z < W; z++) for (y = 0; y < W; y++) for (x = 0; x < W; x++) { var i = ((z >> 1) * h + (y >> 1)) * h + (x >> 1), j = (z * W + y) * W + x; if (!lo[j]) L[i] = 0; if (hi[j]) H[i] = 1; } for (i = 0; i < h * h * h; i++) if (H[i] && !L[i]) nodes += 8; lo = L; hi = H; W = h; }
    return { V: V, n: n, surface: s, nodes: nodes, faces: faces };
  }
  function bytes(b) { return b < 1024 ? b + ' B' : b < 1048576 ? CV.fmt(b / 1024) + ' KiB' : CV.fmt(b / 1048576) + ' MiB'; }
  reg('v3d-voxel', {
    title: { en: 'What resolution costs', zh: '解析度的代價' },
    try: { en: 'Start with the chair at V = 8 and raise V step by step. Compare the three curves on the right. Then switch to the sphere.', zh: '從 V = 8 的椅子開始，逐步提高 V，並比較右圖的三條曲線。接著切換成球體。' },
    observe: { en: 'At V = 8 the chair has no legs, because no cell centre falls inside them; they appear at V = 16. Each doubling of V multiplies the dense grid by 8. For the sphere, the surface cells and the octree grow only by about 4; the thin parts of the chair make its curves less regular.', zh: 'V = 8 時椅子沒有腳，因為沒有任何格子的中心落在椅腳內；V = 16 時才出現。V 每加倍一次，密集網格變為 8 倍，球體的表面格子與八元樹則只變為約 4 倍；椅子的細部使曲線較不規則。' },
    panels: [
      { id: 'vx', span: 6, ratio: .85, orbit: { yaw: 28, pitch: 24, limits: [-5, 89] }, label: { en: 'Occupied voxels', zh: '被占據的體素' }, caption: { en: 'Cells whose centre lies inside the shape. Drag to turn.', zh: '中心落在形狀內的格子。拖曳可旋轉。' } },
      { id: 'pl', span: 6, ratio: .85, label: { en: 'Number of cells against resolution', zh: '格子數量對解析度' }, caption: { en: 'Both axes are logarithmic. The dot column marks the current V.', zh: '兩軸皆為對數。圓點標出目前的 V。' } }
    ],
    controls: [
      { id: 'f', type: 'select', label: { en: 'Shape', zh: '形狀' }, value: 'chair', options: [{ value: 'chair', label: { en: 'Chair with thin legs', zh: '細腳椅子' } }, { value: 'sphere', label: { en: 'Sphere', zh: '球體' } }, { value: 'torus', label: { en: 'Torus', zh: '環面' } }] },
      { id: 'k', type: 'range', label: { en: 'Resolution V', zh: '解析度 V' }, min: 2, max: 6, step: 1, value: 3, format: function (k) { return String(1 << k); } }
    ],
    readouts: [{ id: 'd', label: { en: 'Dense grid, cells', zh: '密集網格的格子數' } }, { id: 'm', label: { en: 'Dense grid, float32', zh: '密集網格（float32）' } }, { id: 'o', label: { en: 'Occupied cells', zh: '被占據的格子' } }, { id: 's', label: { en: 'Surface cells', zh: '表面格子' } }, { id: 't', label: { en: 'Octree nodes', zh: '八元樹節點' } }],
    draw: function (d) {
      var v = d.v, all = d.memo('all', [v.f], function () { return [4, 8, 16, 32, 64].map(function (V) { return voxelise(SOLID[v.f], V); }); }), G = all[v.k - 2], V = G.V;
      var p = d.panels.vx, g = p.ctx, view = CV.view3d({ yaw: d.view.vx.yaw, pitch: d.view.vx.pitch, scale: p.w * .62, cx: p.w / 2, cy: p.h * .5 }), a = d.view.vx.yaw * Math.PI / 180, b = d.view.vx.pitch * Math.PI / 180;
      var dir = [-Math.cos(b) * Math.sin(a), -Math.cos(b) * Math.cos(a), Math.sin(b)], P = function (x, y, z) { return view([x / V - .5, y / V - .5, z / V - .5]); };
      var E = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]].map(function (q) { return P(q[0] * V, q[1] * V, q[2] * V); }); [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(function (e) { D.line(g, E[e[0]][0], E[e[0]][1], E[e[1]][0], E[e[1]][1], d.colors.rule, 1); });
      var F = G.faces.filter(function (f) { return dir[f[3]] * f[4] > 0; }).map(function (f) { var c = [f[0] + .5, f[1] + .5, f[2] + .5]; c[f[3]] += f[4] / 2; return { f: f, z: dir[0] * c[0] + dir[1] * c[1] + dir[2] * c[2] }; }).sort(function (x, y) { return x.z - y.z; });
      g.lineWidth = .6; F.forEach(function (o) { var f = o.f, k = f[3], q = f[4] > 0 ? 1 : 0, c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(function (e) { var r = [f[0], f[1], f[2]]; r[k] += q; r[(k + 1) % 3] += e[0]; r[(k + 2) % 3] += e[1]; return P(r[0], r[1], r[2]); }); poly(g, c); g.fillStyle = d.colors.c1; g.fill(); g.fillStyle = k === 2 ? 'rgb(255 255 255 / .28)' : k === 0 ? 'rgb(0 0 0 / .32)' : 'rgb(0 0 0 / .08)'; g.fill(); if (V < 64) { g.strokeStyle = 'rgb(10 16 20 / .5)'; g.stroke(); } });
      if (!F.length) D.text(g, { en: 'no cell centre is inside', zh: '沒有任何格子中心在形狀內' }, p.w / 2, p.h / 2, { align: 'center', halo: true });
      p = d.panels.pl; var lg = function (x) { return Math.log(x) / Math.LN10; }, xs = [2, 3, 4, 5, 6], S = [['dense V³', '密集 V³', 'c2', function (q) { return q.V * q.V * q.V; }], ['octree nodes', '八元樹節點', 'c1', function (q) { return q.nodes; }], ['surface cells', '表面格子', 'c3', function (q) { return Math.max(1, q.surface); }]];
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [1.8, 6.2], ylim: [0, 6], xticks: xs, yticks: [0, 1, 2, 3, 4, 5, 6], xfmt: function (x) { return String(1 << x); }, yfmt: function (y) { return ['1', '10', '100', '1k', '10k', '100k', '1M'][y]; }, xlabel: { en: 'resolution V', zh: '解析度 V' }, ylabel: { en: 'cells or nodes', zh: '格子或節點數' },
        series: S.map(function (s) { return { type: 'line', x: xs, y: all.map(function (q) { return lg(s[3](q)); }), color: d.colors[s[2]], label: { en: s[0], zh: s[1] }, dash: s[2] === 'c3' }; }).concat(S.map(function (s) { return { type: 'scatter', x: [v.k], y: [lg(s[3](G))], r: 5, color: d.colors[s[2]] }; })) });
      var n = function (x) { return String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }; d.out('d', n(V * V * V)); d.out('m', bytes(4 * V * V * V)); d.out('o', n(G.n)); d.out('s', n(G.surface)); d.out('t', n(G.nodes));
    }
  });

  /* ───────────────────────────── 3. order and pooling ───────────────────────────── */
  var PLANE = [[.5, .06], [.5, .16], [.5, .27], [.5, .38], [.5, .5], [.5, .62], [.5, .74], [.5, .86], [.41, .42], [.32, .48], [.23, .54], [.14, .6], [.05, .66], [.59, .42], [.68, .48], [.77, .54], [.86, .6], [.95, .66], [.42, .88], [.34, .93], [.58, .88], [.66, .93]], PK = 12;
  var NET = (function () { var r = CV.rng(7), W1 = [], W2 = [], C = [], i, j; for (i = 0; i < 24; i++) W1.push([r.normal(0, 2), r.normal(0, 2), r.normal(0, .6)]); for (i = 0; i < PK; i++) { W2.push([]); for (j = 0; j < 24; j++) W2[i].push(r.normal(.04, .3)); C.push([]); for (j = 0; j < 44; j++) C[i].push(r.normal(.06, .3)); } return { W1: W1, W2: W2, C: C }; })();
  function pointFeature(p) { var x = 2 * p[0] - 1, y = 2 * p[1] - 1, h = NET.W1.map(function (w) { return Math.max(0, w[0] * x + w[1] * y + w[2]); }); return NET.W2.map(function (w) { var s = 0; for (var j = 0; j < 24; j++) s += w[j] * h[j]; return Math.max(0, s); }); }
  function pool(pts, how) {
    var F = pts.map(pointFeature), g = [], who = [];
    for (var k = 0; k < PK; k++) { var s = 0, b = -1, i; if (how === 'concat') { for (i = 0; i < pts.length; i++) s += NET.C[k][2 * i] * (2 * pts[i][0] - 1) + NET.C[k][2 * i + 1] * (2 * pts[i][1] - 1); } else if (how === 'mean') { for (i = 0; i < pts.length; i++) s += F[i][k] / pts.length; } else for (i = 0; i < pts.length; i++) if (F[i][k] > s) { s = F[i][k]; b = i; } g.push(s); who.push(b); }
    return { g: g, who: who };
  }
  reg('v3d-permutation', {
    title: { en: 'Does the order of the points matter?', zh: '點的順序會影響結果嗎？' },
    try: { en: 'Press “Shuffle the order” with max pooling, then with the other two options. After that keep only the critical points, again with max and with mean.', zh: '先在最大池化下按「打亂順序」，再換另外兩種方式。接著只保留關鍵點，同樣比較最大池化與平均池化。' },
    observe: { en: 'Max and mean pooling give the same vector in every order. The concatenated list does not. Max pooling also ignores every point that never supplies a maximum: the ringed points alone produce exactly the same vector.', zh: '最大池化與平均池化在任何順序下都得到相同的向量，串接清單則不然。最大池化也會忽略從未提供最大值的點：只用圈起來的點，就能得到完全相同的向量。' },
    panels: [
      { id: 'pt', span: 5, ratio: 1, label: { en: 'Point set with the order of the points', zh: '點集合與各點的順序' }, caption: { en: '22 points of a toy aeroplane. Number: position in the list. Ring: critical for max pooling.', zh: '玩具飛機的 22 個點。數字為清單中的位置，圓圈為最大池化的關鍵點。' } },
      { id: 'g', span: 7, ratio: .71, label: { en: 'Global feature vector', zh: '全域特徵向量' }, caption: { en: 'The 12 numbers after pooling: reference order and full set against the current list.', zh: '池化後的 12 個數值：原始順序的完整集合，與目前清單的比較。' } }
    ],
    controls: [
      { id: 'how', type: 'select', label: { en: 'Combine the points by', zh: '合併各點的方式' }, value: 'max', options: [{ value: 'max', label: { en: 'max pooling', zh: '最大池化' } }, { value: 'mean', label: { en: 'mean pooling', zh: '平均池化' } }, { value: 'concat', label: { en: 'concatenation, one weight per slot', zh: '串接，每個位置各有權重' } }] },
      { id: 'sub', type: 'select', label: { en: 'Points used', zh: '使用的點' }, value: 'all', options: [{ value: 'all', label: { en: 'all 22 points', zh: '全部 22 點' } }, { value: 'crit', label: { en: 'only the critical points', zh: '只用關鍵點' } }, { value: 'half', label: { en: 'every second point', zh: '每兩點取一點' } }] },
      { id: 'sh', type: 'button', primary: true, label: { en: 'Shuffle the order', zh: '打亂順序' }, onClick: function (d) { var r = CV.rng(100 + (d.state.n = (d.state.n || 0) + 1)), p = PLANE.map(function (_, i) { return i; }); for (var i = p.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; } d.state.perm = p; } }
    ],
    readouts: [{ id: 'o', label: { en: 'Order', zh: '順序' } }, { id: 'n', label: { en: 'Points used', zh: '使用的點數' } }, { id: 'c', label: { en: 'Critical points', zh: '關鍵點數' } }, { id: 'e', label: { en: 'Change of the vector (Euclidean)', zh: '向量的變化量（歐氏距離）' } }],
    draw: function (d) {
      var v = d.v, crit = {}, mx = pool(PLANE, 'max'); mx.who.forEach(function (i) { if (i >= 0) crit[i] = 1; });
      var perm = (d.state.perm || PLANE.map(function (_, i) { return i; })).filter(function (i) { return v.sub === 'all' || (v.sub === 'crit' ? crit[i] : i % 2 === 0); }), g0 = pool(PLANE, v.how).g, g = pool(perm.map(function (i) { return PLANE[i]; }), v.how).g;
      var p = d.panels.pt, X = function (q) { return (.06 + .88 * q[0]) * p.w; }, Y = function (q) { return (.03 + .92 * q[1]) * p.h; }; p.ctx.strokeStyle = d.colors.rule; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1);
      PLANE.forEach(function (q, i) { var k = perm.indexOf(i); D.dot(p.ctx, X(q), Y(q), 3.6, k < 0 ? d.colors.rule : d.colors.c1, false); if (crit[i] && k >= 0) { p.ctx.beginPath(); p.ctx.arc(X(q), Y(q), 7.5, 0, 7); p.ctx.strokeStyle = d.colors.c2; p.ctx.lineWidth = 2; p.ctx.stroke(); } if (k >= 0) D.text(p.ctx, String(k + 1), X(q) + 9, Y(q) + 13, { size: 12, color: d.colors.ink2, halo: true }); });
      p = d.panels.g; var xs = g.map(function (_, i) { return i + 1; }), lo = Math.min(0, Math.min.apply(null, g.concat(g0))), hi = Math.max.apply(null, g.concat(g0)) || 1;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [.4, PK + .6], ylim: [lo * 1.08, hi * 1.08], xticks: xs, xlabel: { en: 'component of the pooled vector', zh: '池化向量的分量' }, ylabel: { en: 'value', zh: '數值' }, series: [{ type: 'bar', x: xs.map(function (x) { return x - .2; }), y: g0, width: .36, color: d.colors.c5, label: { en: 'reference', zh: '原始' } }, { type: 'bar', x: xs.map(function (x) { return x + .2; }), y: g, width: .36, color: d.colors.c2, label: { en: 'current list', zh: '目前清單' } }] });
      d.out('o', d.state.perm ? { en: 'shuffle ' + d.state.n, zh: '第 ' + d.state.n + ' 次打亂' } : { en: 'original', zh: '原始' }); d.out('n', String(perm.length)); d.out('c', String(Object.keys(crit).length)); d.out('e', CV.fix(Math.hypot.apply(null, g.map(function (z, i) { return z - g0[i]; })), 3));
    }
  });

  /* ───────────────────────────── 4. Chamfer distance ───────────────────────────── */
  var GT = [[2, 2], [2, 5], [2, 8], [5, 8], [8, 8]], CP = [[3, 2.6], [3.2, 5.4], [3.4, 7], [7, 6.6]];
  function setPred(d, L) { L.forEach(function (q, i) { d.pts['p' + i].x = q[0] / 10; d.pts['p' + i].y = q[1] / 10; }); }
  reg('v3d-chamfer', {
    title: { en: 'Two directions of the Chamfer distance', zh: 'Chamfer 距離的兩個方向' },
    try: { en: 'Press “Pile up on one point” and compare the two terms. Then drag the orange points to make the total as small as you can.', zh: '按「全部疊在同一點」，比較兩個項。接著拖曳橘色的點，讓總和盡可能變小。' },
    observe: { en: 'When all predictions sit on one true point, the first term is exactly 0 although most of the shape is missing. Only the second term notices. With 4 predictions for 5 true points the total cannot reach 0.', zh: '當所有預測都疊在同一個真實點上，第一項恰好為 0，儘管大部分形狀都不見了，只有第二項察覺得到。用 4 個預測點對應 5 個真實點，總和不可能降到 0。' },
    panels: [
      { id: 'a', span: 6, ratio: .9, label: { en: 'Prediction to truth', zh: '預測到真實' }, caption: { en: 'Term 1: each predicted point (orange disc) to its nearest true point (blue square). Drag the discs.', zh: '第一項：每個預測點（橘色圓點）到最近的真實點（藍色方塊）。可拖曳圓點。' } },
      { id: 'b', span: 6, ratio: .9, label: { en: 'Truth to prediction', zh: '真實到預測' }, caption: { en: 'Term 2: each true point to its nearest predicted point.', zh: '第二項：每個真實點到最近的預測點。' } }
    ],
    points: CP.map(function (q, i) { return { id: 'p' + i, panel: 'a', x: q[0] / 10, y: q[1] / 10, bounds: [.05, .05, .95, .95], step: .02, color: 'c2', label: { en: 'Predicted point ' + (i + 1), zh: '預測點 ' + (i + 1) } }; }),
    controls: [
      { id: 'pile', type: 'button', primary: true, label: { en: 'Pile up on one point', zh: '全部疊在同一點' }, onClick: function (d) { setPred(d, [GT[2], GT[2], GT[2], GT[2]]); } },
      { id: 'fit', type: 'button', label: { en: 'Put them on four true points', zh: '放到其中四個真實點上' }, onClick: function (d) { setPred(d, [GT[0], GT[2], GT[3], GT[4]]); } }
    ],
    readouts: [{ id: 't1', label: { en: 'Term 1, prediction → truth', zh: '第一項，預測 → 真實' } }, { id: 't2', label: { en: 'Term 2, truth → prediction', zh: '第二項，真實 → 預測' } }, { id: 't', label: { en: 'Chamfer distance (sum of squares)', zh: 'Chamfer 距離（平方和）' } }],
    draw: function (d) {
      var P = CP.map(function (_, i) { return [d.pts['p' + i].x * 10, d.pts['p' + i].y * 10]; });
      var near = function (A, B) { return A.map(function (a) { var b = 0, m = 1e9; B.forEach(function (q, j) { var e = (a[0] - q[0]) * (a[0] - q[0]) + (a[1] - q[1]) * (a[1] - q[1]); if (e < m) { m = e; b = j; } }); return [b, m]; }); }, N1 = near(P, GT), N2 = near(GT, P), sum = function (N) { return N.reduce(function (s, q) { return s + q[1]; }, 0); };
      [['a', P, GT, N1, 'c2'], ['b', GT, P, N2, 'c1']].forEach(function (q) {
        var p = d.panels[q[0]], g = p.ctx, X = function (a) { return a[0] * p.w / 10; }, Y = function (a) { return a[1] * p.h / 10; }; g.strokeStyle = d.colors.rule; for (var i = 1; i < 10; i++) { D.line(g, i * p.w / 10, 0, i * p.w / 10, p.h, d.colors.rule, .7); D.line(g, 0, i * p.h / 10, p.w, i * p.h / 10, d.colors.rule, .7); }
        q[1].forEach(function (a, j) { var b = q[2][q[3][j][0]]; D.line(g, X(a), Y(a), X(b), Y(b), d.colors[q[4]], 2.6); if (q[3][j][1] > .3) D.text(g, CV.fix(q[3][j][1], 1), (X(a) + X(b)) / 2, (Y(a) + Y(b)) / 2 - 7, { size: 12, halo: true, align: 'center' }); });
        GT.forEach(function (a) { g.fillStyle = d.colors.c1; g.fillRect(X(a) - 6, Y(a) - 6, 12, 12); }); P.forEach(function (a) { D.dot(g, X(a), Y(a), 5.5, d.colors.c2, d.colors.paper); });
      });
      d.out('t1', CV.fix(sum(N1), 2)); d.out('t2', CV.fix(sum(N2), 2)); d.out('t', CV.fix(sum(N1) + sum(N2), 2));
    }
  });

  /* ───────────────────────────── 5. signed distance, CSG and a stored grid ───────────────────────────── */
  function sdCircle(x, y, cx, cy, r) { return Math.hypot(x - cx, y - cy) - r; }
  function sdBox(x, y, cx, cy, a, b) { var u = Math.abs(x - cx) - a, v = Math.abs(y - cy) - b; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0); }
  /* marching squares on values g(i, j); returns segments in grid units */
  function march(g, n) {
    var out = []; for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = P.map(function (q) { return g(q[0], q[1]); }), c = [];
      for (var e = 0; e < 4; e++) { var a = v[e], b = v[(e + 1) % 4]; if ((a < 0) !== (b < 0)) { var t = a / (a - b), A = P[e], B = P[(e + 1) % 4]; c.push([A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1])]); } }
      if (c.length === 2) out.push([c[0], c[1]]); else if (c.length === 4) { var m = (v[0] + v[1] + v[2] + v[3] < 0) === (v[0] < 0); out.push(m ? [c[0], c[1]] : [c[3], c[0]], m ? [c[2], c[3]] : [c[1], c[2]]); }   // the mean decides the ambiguous case
    }
    return out;
  }
  reg('v3d-sdf', {
    title: { en: 'Shapes as functions', zh: '以函數表示形狀' },
    try: { en: 'Drag the circle away from the rectangle and back. Try the other operations. Then lower the grid resolution, and move the level.', zh: '把圓形拖離矩形再拖回來。試試其他運算。接著降低網格解析度，並移動等值。' },
    observe: { en: 'Pieces merge and split without any bookkeeping, because only numbers on a grid change. A coarse grid cuts off corners and loses area. Raising the level grows the shape, lowering it shrinks the shape and can break it apart.', zh: '各部分會合併或分離，卻不需要任何額外處理，因為改變的只是網格上的數值。粗糙的網格會削掉角落，面積也隨之變小。提高等值會使形狀變大，降低則會縮小，甚至斷開。' },
    panels: [
      { id: 'f', span: 6, ratio: 1, label: { en: 'Signed distance field and extracted contour', zh: '有號距離場與擷取出的輪廓' }, caption: { en: 'Blue: inside (negative). Orange: outside. Thick: contour from the grid. Dashed: the exact shape.', zh: '藍色：內部（負值）。橘色：外部。粗線：由網格求得的輪廓。虛線：精確形狀。' } },
      { id: 's', span: 6, ratio: 1, orbit: { yaw: 30, pitch: 38, limits: [5, 85] }, label: { en: 'The function as a surface, cut at the level', zh: '把函數畫成曲面並在等值處切開' }, caption: { en: 'Height is −f, so inside is a hill. The line is where the level plane cuts it. Drag to turn.', zh: '高度為 −f，因此內部是山丘。線條是等值平面切過的位置。拖曳可旋轉。' } }
    ],
    points: [{ id: 'c', panel: 'f', x: .6, y: .4, bounds: [.1, .1, .9, .9], step: .02, color: 'c2', label: { en: 'Centre of the circle', zh: '圓心' } }],
    controls: [
      { id: 'op', type: 'select', label: { en: 'Operation', zh: '運算' }, value: 'u', options: [{ value: 'u', label: { en: 'union, min(f, g)', zh: '聯集，min(f, g)' } }, { value: 'i', label: { en: 'intersection, max(f, g)', zh: '交集，max(f, g)' } }, { value: 'd', label: { en: 'rectangle minus circle, max(f, −g)', zh: '矩形減去圓形，max(f, −g)' } }, { value: 's', label: { en: 'smooth union', zh: '平滑聯集' } }] },
      { id: 'n', type: 'range', label: { en: 'Grid resolution', zh: '網格解析度' }, min: 5, max: 40, step: 1, value: 14, format: function (n) { return n + ' × ' + n; } },
      { id: 'l', type: 'range', label: { en: 'Level c in f = c', zh: 'f = c 的等值 c' }, min: -.15, max: .15, step: .01, value: 0 }
    ],
    readouts: [{ id: 'p', label: { en: 'Separate pieces', zh: '分離的部分數' } }, { id: 'a', label: { en: 'Enclosed area', zh: '圍住的面積' } }, { id: 'e', label: { en: 'Area error of the grid', zh: '網格造成的面積誤差' } }, { id: 'm', label: { en: 'Numbers stored', zh: '儲存的數值個數' } }],
    draw: function (d) {
      var v = d.v, cx = d.pts.c.x, cy = d.pts.c.y, F = function (x, y) { var a = sdBox(x, y, .38, .6, .24, .17), b = sdCircle(x, y, cx, cy, .17), h; if (v.op === 'u') h = Math.min(a, b); else if (v.op === 'i') h = Math.max(a, b); else if (v.op === 'd') h = Math.max(a, -b); else { var k = .14, t = Math.max(k - Math.abs(a - b), 0) / k; h = Math.min(a, b) - t * t * k / 4; } return h - v.l; };
      var n = v.n - 1, G = []; for (var j = 0; j <= n; j++) for (var i = 0; i <= n; i++) G.push(F(i / n, j / n));
      var at = function (i, j) { return G[j * (n + 1) + i]; }, bil = function (x, y) { var i = Math.min(n - 1, Math.floor(x * n)), j = Math.min(n - 1, Math.floor(y * n)), u = x * n - i, w = y * n - j; return (1 - w) * ((1 - u) * at(i, j) + u * at(i + 1, j)) + w * ((1 - u) * at(i, j + 1) + u * at(i + 1, j + 1)); };
      var N = 100, im = CV.img(N, N, function (x, y) { return bil((x + .5) / N, (y + .5) / N); }), mask = CV.map(im, function (z) { return z < 0 ? 255 : 0; }), area = CV.stats(mask).mean / 255, ex = 0; for (j = 0; j < N; j++) for (i = 0; i < N; i++) if (F((i + .5) / N, (j + .5) / N) < 0) ex += 1 / N / N;
      var p = d.panels.f, g = p.ctx; D.image(g, im, 0, 0, p.w, p.h, { min: -.45, max: .45, cmap: 'div', smooth: true });
      if (v.n <= 22) for (j = 0; j <= n; j++) for (i = 0; i <= n; i++) { g.globalAlpha = .5; D.dot(g, i / n * p.w, j / n * p.h, 1.6, d.colors.ink, false); g.globalAlpha = 1; }
      march(function (i, j) { return F(i / 90, j / 90); }, 90).forEach(function (s, k) { if (k % 4 < 2) D.line(g, s[0][0] / 90 * p.w, s[0][1] / 90 * p.h, s[1][0] / 90 * p.w, s[1][1] / 90 * p.h, d.colors.ink3, 1.6); });
      var seg = march(at, n); seg.forEach(function (s) { D.line(g, s[0][0] / n * p.w, s[0][1] / n * p.h, s[1][0] / n * p.w, s[1][1] / n * p.h, d.colors.ink, 2.8); });
      p = d.panels.s; g = p.ctx; var view = CV.view3d({ yaw: d.view.s.yaw, pitch: d.view.s.pitch, scale: p.w * .62, cx: p.w / 2, cy: p.h * .46 }), m = Math.min(n, 26), xs = [], ys = [], Z = []; for (i = 0; i <= m; i++) { xs.push(i / m - .5); ys.push(.5 - i / m); } for (j = 0; j <= m; j++) { Z.push([]); for (i = 0; i <= m; i++) Z[j].push(-1.1 * Math.min(.5, bil(i / m, j / m))); }
      D.surface(g, view, xs, ys, Z, function (z) { return z > 0 ? d.colors.c1 : d.colors.panel; }, d.dark ? 'rgb(200 215 225 / .28)' : 'rgb(10 16 20 / .25)');
      seg.forEach(function (s) { var a = view([s[0][0] / n - .5, .5 - s[0][1] / n, .004]), b = view([s[1][0] / n - .5, .5 - s[1][1] / n, .004]); D.line(g, a[0], a[1], b[0], b[1], d.colors.c2, 3); });
      var cp = CV.components(mask, false); d.out('p', String(cp.n)); d.out('a', CV.fix(area, 3)); d.out('e', CV.fix(area - ex, 3)); d.out('m', String(v.n * v.n));
    }
  });

  /* ───────────────────────────── 6. volume rendering along one ray ───────────────────────────── */
  var CA = [238, 128, 60], CB = [72, 140, 224];
  function bell(t, m, w) { var z = (t - m) / w; return Math.exp(-z * z * z * z); }        // flat-topped bump
  function march1(s1, s2, N, jit) {
    var h = 6 / N, r = CV.rng(9), t = [], q = [], T = 1, C = [0, 0, 0], dep = 0, wsum = 0, i;
    for (i = 0; i < N; i++) t.push((i + (jit ? r() : .5)) * h);
    for (i = 0; i < N; i++) {
      var a = s1 * bell(t[i], 2, .45), b = s2 * bell(t[i], 4.2, .5), s = a + b, dl = (i + 1 < N ? t[i + 1] : 6) - t[i], al = 1 - Math.exp(-s * dl), w = T * al, c = s > 0 ? [0, 1, 2].map(function (k) { return (a * CA[k] + b * CB[k]) / s; }) : [0, 0, 0];
      q.push({ t: t[i], s: s, T: T, al: al, w: w, c: c }); for (var k = 0; k < 3; k++) C[k] += w * c[k]; dep += w * t[i]; wsum += w; T *= 1 - al;
    }
    return { q: q, C: C, left: T, depth: wsum > .01 ? dep / wsum : null, w1: q.reduce(function (s, o) { return s + (o.t < 3.1 ? o.w : 0); }, 0), w2: q.reduce(function (s, o) { return s + (o.t >= 3.1 ? o.w : 0); }, 0) };
  }
  reg('v3d-volume-render', {
    title: { en: 'Volume rendering along one ray', zh: '沿著一條射線的體積渲染' },
    try: { en: 'Raise the density of the orange object to 8 and follow the blue one. Then return to 1 and reduce the number of samples to 4.', zh: '把橘色物體的密度提高到 8，觀察藍色物體的變化。接著調回 1，並把取樣數降到 4。' },
    observe: { en: 'The density of the blue object never changes, yet its weight falls towards zero when the object in front becomes opaque. That is occlusion. With too few samples the objects are hit by chance, and the colour differs clearly from the reference.', zh: '藍色物體的密度從未改變，但前方物體變得不透明後，它的權重趨近於零，這就是遮擋。取樣太少時，能否取到物體全憑運氣，顏色會與參考值明顯不同。' },
    panels: [
      { id: 'a', span: 6, ratio: .68, label: { en: 'Density and transmittance along the ray', zh: '沿射線的密度與透射率' }, caption: { en: 'Density σ (filled) and transmittance T, scaled to the height of the plot.', zh: '密度 σ（填色）與透射率 T，後者放大到圖的高度。' } },
      { id: 'b', span: 6, ratio: .68, label: { en: 'Weights of the samples', zh: '各取樣點的權重' }, caption: { en: 'Weight w = T·α of each sample, in the colour of the sample.', zh: '每個取樣點的權重 w = T·α，以該點的顏色繪製。' } },
      { id: 'c', span: 12, height: function (w) { return w < 500 ? 118 : 104; }, label: { en: 'Resulting pixel colour', zh: '得到的像素顏色' } }
    ],
    controls: [
      { id: 's1', type: 'range', label: { en: 'Density of the orange object', zh: '橘色物體的密度' }, min: 0, max: 8, step: .25, value: 1 },
      { id: 's2', type: 'range', label: { en: 'Density of the blue object', zh: '藍色物體的密度' }, min: 0, max: 8, step: .25, value: 4 },
      { id: 'n', type: 'range', label: { en: 'Samples N', zh: '取樣數 N' }, min: 2, max: 96, step: 1, value: 48 },
      { id: 'j', type: 'checkbox', label: { en: 'Random position within each interval (stratified)', zh: '在每個區間內隨機取樣（分層取樣）' }, value: false }
    ],
    readouts: [{ id: 'w1', label: { en: 'Total weight, orange', zh: '橘色的總權重' } }, { id: 'w2', label: { en: 'Total weight, blue', zh: '藍色的總權重' } }, { id: 'l', label: { en: 'Light left at the end, T', zh: '射線末端剩餘的 T' } }, { id: 'z', label: { en: 'Expected depth', zh: '期望深度' } }, { id: 'e', label: { en: 'Largest colour error (0–255)', zh: '最大顏色誤差（0–255）' } }],
    draw: function (d) {
      var v = d.v, R = march1(v.s1, v.s2, v.n, v.j), ref = d.memo('ref', [v.s1, v.s2], function () { return march1(v.s1, v.s2, 4000, false); }), top = 1.12 * Math.max(1, v.s1, v.s2), f = function (g) { return ref.q.filter(function (_, i) { return i % 16 === 0; }).map(g); }, tx = f(function (q) { return q.t; });
      var p = d.panels.a, pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 6], ylim: [0, top], xlabel: { en: 'distance t along the ray', zh: '沿射線的距離 t' }, ylabel: { en: 'σ', zh: 'σ' }, series: [{ type: 'area', x: tx, y: f(function (q) { return q.s; }), color: d.colors.c5, label: { en: 'density σ', zh: '密度 σ' } }, { type: 'line', x: tx, y: f(function (q) { return q.T * top / 1.12; }), color: d.colors.c3, label: { en: 'T (1 at the start)', zh: 'T（起點為 1）' } }] });
      R.q.forEach(function (q) { D.dot(p.ctx, pl.X(q.t), pl.Y(q.s), v.n > 60 ? 1.8 : 2.8, d.colors.ink, false); });
      p = d.panels.b; var mw = Math.max.apply(null, R.q.map(function (q) { return q.w; }).concat(.02)); pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 6], ylim: [0, mw * 1.12], xlabel: { en: 'distance t along the ray', zh: '沿射線的距離 t' }, ylabel: { en: 'weight w', zh: '權重 w' }, series: [] });
      var bw = Math.max(2, pl.box.w / v.n * .7); R.q.forEach(function (q) { if (q.w <= 0) return; p.ctx.fillStyle = CV.css(q.c); p.ctx.fillRect(pl.X(q.t) - bw / 2, pl.Y(q.w), bw, pl.Y(0) - pl.Y(q.w)); });
      p = d.panels.c; var y0 = 22, bh = 30, sw = Math.min(110, p.w * .24), W = p.w - 2 * sw - 28; D.text(p.ctx, { en: 'samples, faded by T', zh: '取樣點，亮度依 T 遞減' }, 0, 14, { size: 12, color: d.colors.ink2 }); p.ctx.fillStyle = '#000'; p.ctx.fillRect(0, y0, W, bh);
      R.q.forEach(function (q, i) { p.ctx.fillStyle = CV.css(q.c.map(function (c) { return c * q.T * Math.min(1, q.s / 2); })); p.ctx.fillRect(i * W / v.n, y0, W / v.n + .5, bh); });
      [[R.C, { en: 'pixel', zh: '像素' }], [ref.C, { en: 'reference', zh: '參考值' }]].forEach(function (q, i) { var x = W + 14 + i * (sw + 14); p.ctx.fillStyle = CV.css(q[0]); p.ctx.fillRect(x, y0, sw, bh); p.ctx.strokeStyle = d.colors.ruleStrong; p.ctx.strokeRect(x + .5, y0 + .5, sw - 1, bh - 1); D.text(p.ctx, q[1], x, 14, { size: 12, color: d.colors.ink2 }); D.text(p.ctx, q[0].map(Math.round).join(' '), x, y0 + bh + 17, { size: 12 }); });
      D.text(p.ctx, { en: 'camera', zh: '相機' }, 0, y0 + bh + 17, { size: 12, color: d.colors.ink3 }); D.text(p.ctx, { en: 'far', zh: '遠端' }, W, y0 + bh + 17, { size: 12, align: 'right', color: d.colors.ink3 }); D.text(p.ctx, { en: 'The reference uses 4000 samples.', zh: '參考值使用 4000 個取樣點。' }, 0, p.h - 6, { size: 12, color: d.colors.ink3 });
      d.out('w1', CV.fix(R.w1, 3)); d.out('w2', CV.fix(R.w2, 3)); d.out('l', CV.fix(R.left, 3)); d.out('z', R.depth == null ? { en: 'nothing hit', zh: '未碰到物體' } : CV.fix(R.depth, 2)); d.out('e', CV.fix(Math.max.apply(null, R.C.map(function (c, k) { return Math.abs(c - ref.C[k]); })), 1));
    }
  });

  /* ───────────────────────────── 7. positional encoding: a network trained in the page ───────────────────────────── */
  var HID = 24, NT = 64;
  function target(x) { return .45 * Math.sin(2.2 * x + .4) + .4 * Math.exp(-Math.pow((x - .25) / .6, 2)) * Math.sin(14 * Math.PI * x); }
  function encode(x, L) { var o = [x]; for (var k = 0; k < L; k++) { var a = Math.pow(2, k) * Math.PI * x; o.push(Math.sin(a), Math.cos(a)); } return o; }
  function Mlp(L) {      // in → 24 → 24 → 1, ReLU, Adam, full batch
    var r = CV.rng(4), n = [2 * L + 1, HID, HID, 1], S = this; S.L = L; S.n = n; S.step = 0; S.loss = [];
    S.W = [0, 1, 2].map(function (l) { var w = new Float64Array((n[l] + 1) * n[l + 1]), s = Math.sqrt(2 / n[l]); for (var i = 0; i < w.length; i++) w[i] = i % (n[l] + 1) === n[l] ? r.range(-.5, .5) : r.normal(0, s); return w; });
    S.m = S.W.map(function (w) { return new Float64Array(w.length); }); S.v = S.W.map(function (w) { return new Float64Array(w.length); }); S.g = S.W.map(function (w) { return new Float64Array(w.length); });
    S.X = []; S.Y = []; for (var i = 0; i < NT; i++) { var x = -1 + 2 * (i + .5) / NT; S.X.push(encode(x, L)); S.Y.push(target(x)); }
  }
  Mlp.prototype.run = function (x) { var A = [x], n = this.n; for (var l = 0; l < 3; l++) { var a = A[l], W = this.W[l], c = n[l] + 1, o = new Float64Array(n[l + 1]); for (var j = 0; j < o.length; j++) { var s = W[j * c + c - 1]; for (var i = 0; i < c - 1; i++) s += W[j * c + i] * a[i]; o[j] = l < 2 && s < 0 ? 0 : s; } A.push(o); } return A; };
  Mlp.prototype.train = function (steps) {
    var S = this, n = S.n; for (var q = 0; q < steps; q++) {
      var E = 0; S.g.forEach(function (g) { g.fill(0); });
      for (var b = 0; b < NT; b++) { var A = S.run(S.X[b]), e = A[3][0] - S.Y[b], dl = [2 * e / NT]; E += e * e / NT; for (var l = 2; l >= 0; l--) { var a = A[l], c = n[l] + 1, W = S.W[l], G = S.g[l], nd = new Float64Array(n[l]); for (var j = 0; j < dl.length; j++) { var t = dl[j]; if (!t) continue; G[j * c + c - 1] += t; for (var i = 0; i < c - 1; i++) { G[j * c + i] += t * a[i]; if (a[i] > 0) nd[i] += t * W[j * c + i]; } } dl = nd; } }
      S.step++; S.loss.push(E); var k1 = 1 - Math.pow(.9, S.step), k2 = 1 - Math.pow(.999, S.step);
      for (l = 0; l < 3; l++) for (i = 0; i < S.W[l].length; i++) { var g = S.g[l][i]; S.m[l][i] = .9 * S.m[l][i] + .1 * g; S.v[l][i] = .999 * S.v[l][i] + .001 * g * g; S.W[l][i] -= .003 * (S.m[l][i] / k1) / (Math.sqrt(S.v[l][i] / k2) + 1e-8); }
    }
  };
  reg('v3d-posenc', {
    title: { en: 'A small network learns a curve', zh: '小型網路學習一條曲線' },
    try: { en: 'Press “Train” and wait until step 1000. Set L = 0 and train again. Then try L = 8 and look between the training samples.', zh: '按「訓練」並等到第 1000 步。把 L 設為 0 再訓練一次。接著試試 L = 8，並觀察訓練取樣點之間的曲線。' },
    observe: { en: 'Without encoding the network finds the slow trend and leaves out most of the fast ripple. With L = 3 or 4 it follows both. With L = 8 the training error is small too, but the curve swings between the samples, so the error on unseen positions is much larger.', zh: '沒有編碼時，網路只找到緩慢的趨勢，大部分的快速起伏都學不到。L 為 3 或 4 時兩者都能跟上。L = 8 時訓練誤差同樣很小，但曲線會在取樣點之間擺盪，因此在未見過的位置上誤差大得多。' },
    panels: [
      { id: 'f', span: 8, ratio: .56, label: { en: 'Target, training samples and network output', zh: '目標、訓練取樣點與網路輸出' }, caption: { en: 'Dashed: target. Dots: 64 training samples. Solid: the network.', zh: '虛線：目標。圓點：64 個訓練取樣點。實線：網路輸出。' } },
      { id: 'l', span: 4, ratio: 1.12, label: { en: 'Training error over the steps', zh: '訓練誤差隨步數的變化' }, caption: { en: 'Mean squared training error, logarithmic.', zh: '訓練的均方誤差（對數軸）。' } }
    ],
    controls: [
      { id: 'L', type: 'range', label: { en: 'Number of frequencies L', zh: '頻率數量 L' }, min: 0, max: 8, step: 1, value: 4, onChange: function (d) { d.stop(); d.state.net = null; } },
      { id: 'go', type: 'button', primary: true, label: { en: 'Train / pause', zh: '訓練／暫停' }, onClick: function (d) { if (d.running()) return d.stop(); if (!d.state.net || d.state.net.step >= 1000) d.state.net = new Mlp(d.v.L); d.every(40, function () { d.state.net.train(25); if (d.state.net.step >= 1000) return false; }); } },
      { id: 'rs', type: 'button', label: { en: 'Start again', zh: '重新開始' }, onClick: function (d) { d.stop(); d.state.net = null; } }
    ],
    readouts: [{ id: 's', label: { en: 'Training step', zh: '訓練步數' } }, { id: 'i', label: { en: 'Network inputs', zh: '網路輸入維度' } }, { id: 'a', label: { en: 'Error at the samples (RMS)', zh: '取樣點上的誤差（RMS）' } }, { id: 'b', label: { en: 'Error in between (RMS)', zh: '取樣點之間的誤差（RMS）' } }],
    draw: function (d) {
      var net = d.state.net; if (!net) { net = d.state.net = new Mlp(d.v.L); net.train(50); }
      var xs = [], y = [], z = [], e = 0, a = 0, i; for (i = 0; i <= 400; i++) { var x = -1 + i / 200; xs.push(x); y.push(net.run(encode(x, net.L))[3][0]); z.push(target(x)); }
      for (i = 0; i < NT; i++) { x = -1 + 2 * (i + .5) / NT; e = net.run(net.X[i])[3][0] - net.Y[i]; a += e * e / NT; } var b = 0; for (i = 1; i < NT; i++) { x = -1 + 2 * i / NT; e = net.run(encode(x, net.L))[3][0] - target(x); b += e * e / (NT - 1); }
      var p = d.panels.f; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-1, 1], ylim: [-1, 1], xlabel: { en: 'position x', zh: '位置 x' }, series: [{ type: 'line', x: xs, y: z, color: d.colors.ink3, dash: true, width: 1.6, label: { en: 'target', zh: '目標' } }, { type: 'line', x: xs, y: y, color: d.colors.c2, width: 2.2, label: { en: 'network', zh: '網路' } }, { type: 'scatter', x: net.X.map(function (q) { return q[0]; }), y: net.Y, r: 2.6, color: d.colors.c1, label: { en: 'samples', zh: '取樣點' } }] });
      p = d.panels.l; var lx = [], ly = []; net.loss.forEach(function (q, k) { if (k % 5 === 0) { lx.push(k); ly.push(Math.log(Math.max(q, 1e-7)) / Math.LN10); } }); CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, 1000], ylim: [-6, 0.5], xticks: [0, 400, 800], yticks: [-6, -4, -2, 0], yfmt: function (q) { return q ? '10' + ({ '-6': '⁻⁶', '-4': '⁻⁴', '-2': '⁻²' })[q] : '1'; }, xlabel: { en: 'step', zh: '步數' }, ylabel: { en: 'error', zh: '誤差' }, series: [{ type: 'line', x: lx, y: ly, color: d.colors.c2 }] });
      d.out('s', String(net.step)); d.out('i', String(net.n[0])); d.out('a', CV.fix(Math.sqrt(a), 3)); d.out('b', CV.fix(Math.sqrt(b), 3));
    }
  });

  /* ───────────────────────────── 8. splatting four Gaussians ───────────────────────────── */
  var SPX = 128, SF = 150, SD = 4;                   // image side, focal length in pixels, camera distance
  function cov(R, s) { var M = CV.mat, A = M.mul(R, [[s[0], 0, 0], [0, s[1], 0], [0, 0, s[2]]]); return M.mul(A, M.T(A)); }
  reg('v3d-splat', {
    title: { en: 'Splatting four Gaussians', zh: '潑濺四個高斯' },
    try: { en: 'Turn the camera by half a circle, first with sorting and then without. Then flatten the orange Gaussian by setting one of its scales to the minimum, and rotate it.', zh: '把相機轉半圈，先開啟排序，再關閉排序。接著把橘色高斯的其中一個尺度設為最小，使它變扁，再旋轉它。' },
    observe: { en: 'With sorting, a near Gaussian covers what lies behind it. Without it the fixed list order decides, and from behind the picture is wrong. A Gaussian with one tiny scale is a thin disc: wide from the front, a line from the side.', zh: '開啟排序時，較近的高斯會遮住後方的高斯。關閉後由固定的清單順序決定，從背面看時畫面就錯了。其中一個尺度很小的高斯是一片薄圓盤：正面看很寬，側面看只是一條線。' },
    panels: [
      { id: 'im', span: 6, ratio: 1, orbit: { yaw: 0, pitch: 18, limits: [-10, 80] }, label: { en: 'Rendered image', zh: '渲染影像' }, caption: { en: 'Rendered at 128 × 128 from the four projected Gaussians. Drag to move the camera.', zh: '由四個投影後的高斯渲染而成，128 × 128。拖曳可移動相機。' } },
      { id: 'top', span: 6, ratio: 1, label: { en: 'The scene from above', zh: '從上方看的場景' }, caption: { en: 'Seen from above: outlines at 1 standard deviation. The camera is drawn closer than it is. Numbers: list order.', zh: '俯視圖：一個標準差的輪廓。相機畫得比實際距離近。數字為清單順序。' } }
    ],
    controls: [
      { id: 'a', type: 'range', label: { en: 'Orange, scale 1', zh: '橘色，尺度 1' }, min: .04, max: .8, step: .02, value: .5 },
      { id: 'b', type: 'range', label: { en: 'Orange, scale 2', zh: '橘色，尺度 2' }, min: .04, max: .8, step: .02, value: .2 },
      { id: 'c', type: 'range', label: { en: 'Orange, scale 3 (up)', zh: '橘色，尺度 3（垂直）' }, min: .04, max: .8, step: .02, value: .3 },
      { id: 'r', type: 'range', label: { en: 'Orange, rotation about the vertical', zh: '橘色，繞垂直軸旋轉' }, min: 0, max: 180, step: 5, value: 25, unit: '°' },
      { id: 'o', type: 'range', label: { en: 'Peak opacity of all', zh: '所有高斯的峰值不透明度' }, min: .1, max: 1, step: .05, value: .9 },
      { id: 'sort', type: 'checkbox', label: { en: 'Sort by depth', zh: '依深度排序' }, value: true },
      { id: 'tiles', type: 'checkbox', label: { en: 'Show 16 × 16 pixel tiles', zh: '顯示 16 × 16 像素的圖磚' }, value: false }
    ],
    readouts: [{ id: 'ord', label: { en: 'Composited front to back', zh: '由前到後的合成順序' } }, { id: 'S', label: { en: 'Projected covariance, orange (px²)', zh: '橘色的投影共變異數（px²）' } }, { id: 'ax', label: { en: 'Half-axes in the image', zh: '影像中的半軸長' } }, { id: 'n', label: { en: 'Gaussians per pixel, with tiles', zh: '使用圖磚時每像素的高斯數' } }],
    draw: function (d) {
      var v = d.v, M = CV.mat, G = [
        { m: [0, -.75, 0], s: [v.a, v.b, v.c], R: M.rot('z', v.r), c: CA }, { m: [.35, .7, .1], s: [.42, .42, .42], R: M.eye(3), c: CB },
        { m: [-.75, .1, .15], s: [.16, .16, .5], R: M.eye(3), c: [92, 190, 120] }, { m: [0, 0, -.6], s: [1, 1, .05], R: M.eye(3), c: [176, 176, 168] }];
      var a = d.view.im.yaw * Math.PI / 180, b = d.view.im.pitch * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      var W = [[ca, -sa, 0], [-sb * sa, -sb * ca, -cb], [cb * sa, cb * ca, -sb]];       // rows: right, down, forward
      G.forEach(function (g, i) {
        g.S3 = cov(g.R, g.s); var p = M.mul(W, g.m.map(function (q) { return [q]; })).map(function (q) { return q[0]; }); p[2] += SD; g.z = p[2]; g.i = i; g.u = [SPX / 2 + SF * p[0] / p[2], SPX / 2 + SF * p[1] / p[2]];
        var J = [[SF / p[2], 0, -SF * p[0] / p[2] / p[2]], [0, SF / p[2], -SF * p[1] / p[2] / p[2]]], A = M.mul(J, W), S = M.mul(M.mul(A, g.S3), M.T(A)); g.S = S; g.I = M.inv(S); g.e = [3 * Math.sqrt(S[0][0]), 3 * Math.sqrt(S[1][1])];
      });
      var L = v.sort ? G.slice().sort(function (p, q) { return p.z - q.z; }) : G, hits = 0;
      var im = CV.rgb(SPX, SPX, function (x, y) { var T = 1, C = [0, 0, 0]; for (var k = 0; k < 4; k++) { var g = L[k], dx = x + .5 - g.u[0], dy = y + .5 - g.u[1], q = g.I[0][0] * dx * dx + 2 * g.I[0][1] * dx * dy + g.I[1][1] * dy * dy; if (q > 9) continue; var al = v.o * Math.exp(-q / 2), w = T * al; C[0] += w * g.c[0]; C[1] += w * g.c[1]; C[2] += w * g.c[2]; T *= 1 - al; } return [C[0] + T * 22, C[1] + T * 28, C[2] + T * 34]; });
      var p = d.panels.im, k = p.w / SPX; D.image(p.ctx, im, 0, 0, p.w, p.h, { smooth: true });
      for (var ty = 0; ty < 8; ty++) for (var tx = 0; tx < 8; tx++) { var n = G.filter(function (g) { return g.u[0] + g.e[0] > tx * 16 && g.u[0] - g.e[0] < tx * 16 + 16 && g.u[1] + g.e[1] > ty * 16 && g.u[1] - g.e[1] < ty * 16 + 16; }).length; hits += n / 64; if (v.tiles) { p.ctx.strokeStyle = 'rgb(255 255 255 / .35)'; p.ctx.lineWidth = 1; p.ctx.strokeRect(tx * 16 * k, ty * 16 * k, 16 * k, 16 * k); D.text(p.ctx, String(n), (tx * 16 + 8) * k, (ty * 16 + 8) * k, { size: 12, align: 'center', base: 'middle', color: '#fff', halo: 'rgb(10 16 20 / .7)' }); } }
      p = d.panels.top; var g2 = p.ctx, sc = p.w / 5.2, X = function (q) { return p.w / 2 + q[0] * sc; }, Y = function (q) { return p.h * .5 - q[1] * sc; }; g2.strokeStyle = d.colors.rule; g2.lineWidth = 1; g2.strokeRect(.5, .5, p.w - 1, p.h - 1);
      G.slice().reverse().forEach(function (g) { var e = CV.eig2(g.S3[0][0], g.S3[0][1], g.S3[1][1]), col = CV.css(g.c); D.ellipse(g2, X(g.m), Y(g.m), Math.sqrt(e.l1) * sc, Math.sqrt(Math.max(0, e.l2)) * sc, -e.angle, col, CV.css(g.c, .3), 2); });
      G.forEach(function (g) { var t = g.i === 3 ? [.72, -.45] : g.m; D.text(g2, String(g.i + 1), X(t), Y(t), { size: 14, bold: true, align: 'center', base: 'middle', halo: true }); });
      var cam = [-cb * sa * 2.15, -cb * ca * 2.15], cx = X(cam), cy = Y(cam), fx = sa, fy = -ca; D.dot(g2, cx, cy, 5, d.colors.ink, false); if (cb > .05) { [-.4, .4].forEach(function (t) { var c = Math.cos(t), s = Math.sin(t); D.line(g2, cx, cy, cx + 44 * (c * fx - s * fy), cy + 44 * (s * fx + c * fy), d.colors.ink, 1.6); }); } D.text(g2, { en: 'camera', zh: '相機' }, CV.clamp(cx + 10, 4, p.w - 52), CV.clamp(cy + 5, 14, p.h - 6), { size: 12, halo: true });
      var S = G[0].S, e = CV.eig2(S[0][0], S[0][1], S[1][1]), r0 = function (z) { return CV.fix(z, 0); }; d.out('ord', L.map(function (g) { return g.i + 1; }).join(' → ')); d.out('S', '[' + r0(S[0][0]) + '  ' + r0(S[0][1]) + ' ; ' + r0(S[1][0]) + '  ' + r0(S[1][1]) + ']'); d.out('ax', CV.fix(Math.sqrt(e.l1), 1) + ' / ' + CV.fix(Math.sqrt(Math.max(0, e.l2)), 1) + ' px'); d.out('n', CV.fix(hits, 2));
    }
  });

  /* ───────────────────────────── 9. score distillation on a flat toy world ───────────────────────────── */
  /* Scene: G × G brightness values in [0, 1]. A picture is one row of G numbers: the scene summed along the viewing direction (an X-ray, so the renderer is linear).
     The image model is exact: typical pictures are m_k ± SDS, one m_k per direction, taken from a hidden reference scene. */
  var GN = 24, GV = 36, SDS = .05, GSTEPS = 400;
  function world() {
    var ref = new Float64Array(GN * GN), P = [], i, k; [[-.3, -.42, .26], [.42, -.1, .17], [-.1, .45, .13]].forEach(function (b) { for (i = 0; i < ref.length; i++) { var u = (i % GN + .5) / GN * 2 - 1, w = (Math.floor(i / GN) + .5) / GN * 2 - 1; ref[i] = Math.min(1, ref[i] + CV.clamp((b[2] - Math.hypot(u - b[0], w - b[1])) * GN / 2 + .5, 0, 1)); } });
    for (k = 0; k < GV; k++) { var a = 2 * Math.PI * k / GV, c = Math.cos(a), s = Math.sin(a), J = new Int16Array(ref.length), F = new Float64Array(ref.length); for (i = 0; i < ref.length; i++) { var t = (((i % GN + .5) / GN * 2 - 1) * c + ((Math.floor(i / GN) + .5) / GN * 2 - 1) * s + 1) / 2 * GN - .5; J[i] = Math.floor(t); F[i] = t - J[i]; } P.push({ J: J, F: F }); }
    var W = { ref: ref, P: P }; W.M = P.map(function (_, q) { return shoot(W, ref, q); }); return W;
  }
  function shoot(W, th, k) { var x = new Float64Array(GN), J = W.P[k].J, F = W.P[k].F; for (var i = 0; i < th.length; i++) { var j = J[i], z = th[i] / 6; if (!z) continue; if (j >= 0 && j < GN) x[j] += (1 - F[i]) * z; if (j >= -1 && j < GN - 1) x[j + 1] += F[i] * z; } return x; }
  function Distil() { var r = this.r = CV.rng(3); this.n = 0; this.th = new Float64Array(GN * GN).map(function () { return .25 + .1 * r(); }); }
  Distil.prototype.step = function (W, hint, one, count) {
    var S = this, r = S.r, i, j; for (; count > 0 && S.n < GSTEPS; count--, S.n++) {
      var g = new Float64Array(GN * GN), B = 6; for (var b = 0; b < B; b++) {
        var k = one ? 0 : Math.floor(r() * GV), x = shoot(W, S.th, k), t = .02 + .96 * r(), ab = Math.pow(Math.cos(Math.PI * t / 2), 2), sa = Math.sqrt(ab), sn = Math.sqrt(1 - ab), e = x.map(function () { return r.normal(0, 1); }), xt = x.map(function (q, i) { return sa * q + sn * e[i]; }), va = ab * SDS * SDS + 1 - ab, m = W.M[k];
        if (!hint) {      // mixture over all directions, frontal pictures (direction 0) most frequent
          var l = W.M.map(function (q, v) { var d = 0; for (i = 0; i < GN; i++) d += (xt[i] - sa * q[i]) * (xt[i] - sa * q[i]); return Math.log(Math.exp(3 * (Math.cos(2 * Math.PI * v / GV) - 1)) + .02) - d / 2 / va; }), top = Math.max.apply(null, l), sum = 0; m = new Float64Array(GN);
          l.forEach(function (q, v) { var w = Math.exp(q - top); sum += w; for (i = 0; i < GN; i++) m[i] += w * W.M[v][i]; }); m = m.map(function (q) { return q / sum; });
        }
        var D = xt.map(function (q, i) { return (1 - ab) * (sn * (q - sa * m[i]) / va - e[i]); }), J = W.P[k].J, F = W.P[k].F;      // w(t) · (predicted noise − noise)
        for (i = 0; i < g.length; i++) { j = J[i]; if (j >= 0 && j < GN) g[i] += (1 - F[i]) * D[j] / 6 / B; if (j >= -1 && j < GN - 1) g[i] += F[i] * D[j + 1] / 6 / B; }
      }
      var lr = 1 * Math.min(1, 2 * (1 - S.n / GSTEPS) + .05); for (i = 0; i < g.length; i++) S.th[i] = CV.clamp(S.th[i] - lr * g[i], 0, 1);
    }
  };
  function correlation(a, b) { var n = a.length, x = 0, y = 0, p = 0, q = 0, r = 0, i; for (i = 0; i < n; i++) { x += a[i] / n; y += b[i] / n; } for (i = 0; i < n; i++) { p += (a[i] - x) * (b[i] - y); q += (a[i] - x) * (a[i] - x); r += (b[i] - y) * (b[i] - y); } return q > 1e-12 ? p / Math.sqrt(q * r) : 0; }
  var restart = function (d) { d.stop(); d.state.run = null; };
  reg('v3d-sds', {
    title: { en: 'An image model teaches a scene', zh: '影像模型教導場景' },
    try: { en: 'Press “Optimise” and wait until step 400. Then choose “does not know the view” and optimise again. Finally go back and use one camera only.', zh: '按「最佳化」並等到第 400 步。接著選擇「不知道視角」，再最佳化一次。最後改回來，並只使用一台相機。' },
    observe: { en: 'With the viewing direction, three separate discs appear, although the model has only ever judged one-dimensional pictures. Without it, every side is pulled towards the frontal picture with its two bumps: the rows of the middle panel become nearly the same, and the scene turns into a ring. With a single camera that one picture is right, but the brightness is smeared along the line of sight.', zh: '知道觀看方向時，會出現三個分離的圓盤，儘管模型只評判過一維照片。不知道方向時，每一側都被拉向有兩個隆起的正面照片：中間圖的各列變得幾乎相同，場景則變成一個環。只用一台相機時，那一張照片是對的，但亮度沿著視線方向拉長成條狀。' },
    panels: [
      { id: 's', span: 4, ratio: 1, label: { en: 'The scene being optimised', zh: '最佳化中的場景' }, caption: { en: 'The scene, seen from above. Bright is dense. Direction 0 looks along the vertical axis.', zh: '從上方看的場景，亮處密度高。方向 0 沿垂直軸觀看。' } },
      { id: 'r', span: 4, ratio: 1, label: { en: 'Pictures of the scene from all directions', zh: '場景從各方向拍攝的照片' }, caption: { en: 'Its pictures: one row per direction, from 0° (top) to 350°.', zh: '場景的照片：每個方向一列，由上而下為 0° 到 350°。' } },
      { id: 'm', span: 4, ratio: 1, label: { en: 'Typical pictures of the toy image model', zh: '玩具影像模型的典型照片' }, caption: function (d) { return d.v.hint === 'yes' ? { en: 'What the image model finds typical for each direction.', zh: '影像模型認為各方向的典型照片。' } : { en: 'The pictures the image model knows. It cannot tell which direction it is shown, and the frontal ones (top and bottom rows) are the most common.', zh: '影像模型認識的照片。它不知道眼前的照片來自哪個方向，而正面的照片（最上與最下方的列）最常見。' }; } }
    ],
    controls: [
      { id: 'hint', type: 'select', label: { en: 'The image model', zh: '影像模型' }, value: 'yes', options: [{ value: 'yes', label: { en: 'knows the viewing direction', zh: '知道觀看方向' } }, { value: 'no', label: { en: 'does not know the view', zh: '不知道視角' } }], onChange: restart },
      { id: 'cam', type: 'select', label: { en: 'Cameras', zh: '相機' }, value: 'all', options: [{ value: 'all', label: { en: 'random, all directions', zh: '隨機，所有方向' } }, { value: 'one', label: { en: 'direction 0 only', zh: '只有方向 0' } }], onChange: restart },
      { id: 'go', type: 'button', primary: true, label: { en: 'Optimise / pause', zh: '最佳化／暫停' }, onClick: function (d) { if (d.running()) return d.stop(); if (!d.state.run || d.state.run.n >= GSTEPS) d.state.run = new Distil(); d.every(40, function () { d.state.run.step(d.state.W, d.v.hint === 'yes', d.v.cam === 'one', 4); if (d.state.run.n >= GSTEPS) return false; }); } },
      { id: 'rs', type: 'button', label: { en: 'Start again', zh: '重新開始' }, onClick: restart }
    ],
    readouts: [{ id: 'n', label: { en: 'Step', zh: '步數' } }, { id: 'c', label: { en: 'Correlation with the hidden shape', zh: '與隱藏形狀的相關係數' } }, { id: 'e0', label: { en: 'Picture error, direction 0 (RMS)', zh: '方向 0 的照片誤差（RMS）' } }, { id: 'e', label: { en: 'Picture error, all directions (RMS)', zh: '所有方向的照片誤差（RMS）' } }],
    draw: function (d) {
      var W = d.state.W = d.memo('world', [], world), S = d.state.run; if (!S) { S = d.state.run = new Distil(); S.step(W, d.v.hint === 'yes', d.v.cam === 'one', 4); }
      var X = W.P.map(function (_, k) { return shoot(W, S.th, k); }), p = d.panels.s, o = { min: 0, max: 1, cmap: 'gray' }, top = 0; W.M.forEach(function (q) { q.forEach(function (z) { top = Math.max(top, z); }); });
      D.image(p.ctx, CV.img(GN, GN, function (x, y) { return S.th[y * GN + x]; }), 0, 0, p.w, p.h, o);
      p = d.panels.r; D.image(p.ctx, CV.img(GN, GV, function (x, y) { return X[y][x]; }), 0, 0, p.w, p.h, { min: 0, max: top, cmap: 'gray' }); p = d.panels.m; D.image(p.ctx, CV.img(GN, GV, function (x, y) { return W.M[y][x]; }), 0, 0, p.w, p.h, { min: 0, max: top, cmap: 'gray' });
      var se = X.map(function (q, k) { var s = 0; for (var i = 0; i < GN; i++) s += (q[i] - W.M[k][i]) * (q[i] - W.M[k][i]) / GN; return s; });
      d.out('n', S.n + ' / ' + GSTEPS); d.out('c', CV.fix(correlation(S.th, W.ref), 3)); d.out('e0', CV.fix(Math.sqrt(se[0]), 3)); d.out('e', CV.fix(Math.sqrt(se.reduce(function (a, b) { return a + b / GV; }, 0)), 3));
    }
  });
})();
