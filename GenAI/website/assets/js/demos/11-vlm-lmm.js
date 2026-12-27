/* Chapter 11, Vision-Language and Multimodal Models: interactive figures.
   No trained network runs here. Every number is computed in the page from toy vectors or procedural
   pictures, and each demo says which part is a toy or scripted. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var MARK = '#ffd23f', MARK2 = '#5fd0ff';           // marks drawn over pictures, legible on any grey

  function softmax(a) { var m = Math.max.apply(null, a), e = a.map(function (z) { return Math.exp(z - m); }), s = e.reduce(function (p, q) { return p + q; }, 0); return e.map(function (z) { return z / s; }); }
  function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  function pct(p) { return (100 * p).toFixed(p < .0995 ? 1 : 0) + '%'; }
  /* square table of numbers between 0 and 1 (or -1 and 1), with row and column heads */
  function table(d, p, M, rows, cols, o) {
    var ctx = p.ctx, L = o.left || 46, T = o.top || 40, cw = (p.w - L - 4) / cols.length, ch = (p.h - T - 4) / rows.length, map = CV.cmap(o.cmap || 'blue');
    if (o.colTitle) D.text(ctx, o.colTitle, L + (p.w - L) / 2, 13, { align: 'center', size: 12, color: d.colors.ink2 });
    cols.forEach(function (c, j) { D.text(ctx, c, L + (j + .5) * cw, T - 8, { align: 'center', size: 12, bold: true }); });
    rows.forEach(function (r, i) {
      D.text(ctx, r, L - 7, T + (i + .5) * ch, { align: 'right', base: 'middle', size: 12, bold: true });
      cols.forEach(function (_, j) {
        var v = M[i][j], off = v == null, t = off ? 0 : (o.signed ? (v + 1) / 2 : v), c = map(t), dark = .3 * c[0] + .59 * c[1] + .11 * c[2] < 128;
        ctx.fillStyle = off ? d.colors.panel : CV.css(c); ctx.fillRect(L + j * cw + 1, T + i * ch + 1, cw - 2, ch - 2);
        D.text(ctx, off ? '−∞' : v.toFixed(2), L + (j + .5) * cw, T + (i + .5) * ch, { align: 'center', base: 'middle', size: Math.min(14, cw * .32), color: off ? d.colors.ink3 : dark ? '#f4f7f8' : '#12181c' });
        if (o.hot && o.hot(i, j)) { ctx.strokeStyle = d.colors.c2; ctx.lineWidth = 3; ctx.strokeRect(L + j * cw + 2.5, T + i * ch + 2.5, cw - 5, ch - 5); }
      });
    });
  }

  /* ───────────────────────────── 1. attention over four toy tokens ───────────────────────────── */
  var WORDS = [{ en: 'cat', zh: '貓' }, { en: 'sleeps', zh: '睡' }, { en: 'sofa', zh: '沙發' }, { en: 'it', zh: '牠' }], RNG = 5;
  function wpt(id, x, y, k) { return { id: id, panel: 'pl', x: .5 + x / RNG, y: .5 - y / RNG, bounds: [.06, .06, .94, .94], step: .02, color: 'c1', label: { en: 'Vector of “' + WORDS[k].en + '”', zh: '「' + WORDS[k].zh + '」的向量' } }; }
  reg('vlm-attention', {
    title: { en: 'Attention over four toy tokens', zh: '四個示意 token 的注意力' },
    try: { en: 'Drag “cat” away from “it” and watch the last row. Then switch on the causal mask and choose “cat” as the query.', zh: '把「貓」拖離「牠」，觀察最後一列的變化。接著開啟因果遮罩，並選「貓」作為查詢。' },
    observe: { en: 'Each row sums to 1, and the output (diamond) is a weighted mean, so it never leaves the area spanned by the token vectors. A longer vector draws more weight from every query that points the same way. Under the causal mask “cat” sees only itself, so its output equals its own vector.', zh: '每一列總和為 1。輸出（菱形）是加權平均，因此不會跑到各 token 向量圍成的範圍之外。向量越長，就會從同方向的查詢取得越多權重。使用因果遮罩時，「貓」只看得到自己，輸出就等於自己的向量。' },
    panels: [
      { id: 'pl', span: 6, ratio: 1, label: { en: 'Token vectors and attention output', zh: 'Token 向量與注意力輸出' }, caption: { en: 'Toy 2-D vectors used as query, key and value at once. Line width: attention weight of the chosen query.', zh: '示意用的二維向量，同時當作查詢、鍵與值。線寬代表所選查詢的注意力權重。' } },
      { id: 'mx', span: 6, ratio: 1, label: { en: 'Attention weight matrix', zh: '注意力權重矩陣' }, caption: { en: 'Row: the token that asks. Column: the token that is looked at.', zh: '列（row）：發問的 token。行（column）：被注意的 token。' } }
    ],
    points: [wpt('p0', 1.5, 1.1, 0), wpt('p1', .5, 1.9, 1), wpt('p2', -1.5, .7, 2), wpt('p3', 1.3, -.1, 3)],
    controls: [
      { id: 'q', type: 'select', label: { en: 'Query token', zh: '查詢 token' }, value: 3, options: WORDS.map(function (w, i) { return { value: i, label: w }; }) },
      { id: 'm', type: 'select', label: { en: 'Mask', zh: '遮罩' }, value: 'none', options: [{ value: 'none', label: { en: 'None (encoder)', zh: '無（編碼器）' } }, { value: 'causal', label: { en: 'Causal (decoder)', zh: '因果（解碼器）' } }] },
      { id: 's', type: 'checkbox', label: { en: 'Divide the scores by √d', zh: '分數除以 √d' }, value: true },
      { id: 't', type: 'range', label: { en: 'Extra temperature', zh: '額外的溫度' }, min: .1, max: 4, step: .1, value: 1 }
    ],
    readouts: [{ id: 'o', label: { en: 'Output of the query', zh: '查詢的輸出' } }, { id: 'w', label: { en: 'Largest weight in its row', zh: '該列最大權重' } }, { id: 'e', label: { en: 'Tokens effectively used', zh: '實際用到的 token 數' } }],
    draw: function (d) {
      var v = d.v, X = [0, 1, 2, 3].map(function (i) { var p = d.pts['p' + i]; return [(p.x - .5) * RNG, (.5 - p.y) * RNG]; }), k = (v.s ? Math.SQRT2 : 1) * v.t;
      var A = X.map(function (q, i) { var n = v.m === 'causal' ? i + 1 : 4, w = softmax(X.slice(0, n).map(function (x) { return dot(q, x) / k; })); return [0, 1, 2, 3].map(function (j) { return j < n ? w[j] : null; }); });
      var row = A[v.q], out = [0, 0]; row.forEach(function (w, j) { if (w) { out[0] += w * X[j][0]; out[1] += w * X[j][1]; } });
      var p = d.panels.pl, c = p.ctx, S = p.w / RNG, px = function (a) { return [p.w / 2 + a[0] * S, p.h / 2 - a[1] * S]; }, C = d.colors;
      c.strokeStyle = C.rule; c.strokeRect(.5, .5, p.w - 1, p.h - 1); D.line(c, 0, p.h / 2, p.w, p.h / 2, C.rule, 1); D.line(c, p.w / 2, 0, p.w / 2, p.h, C.rule, 1);
      var o = px(out); X.forEach(function (x, j) { var a = px(x); D.line(c, p.w / 2, p.h / 2, a[0], a[1], C.ink3, 1); if (row[j]) D.line(c, a[0], a[1], o[0], o[1], C.c2, 1 + 11 * row[j]); });
      c.save(); c.translate(o[0], o[1]); c.rotate(Math.PI / 4); c.fillStyle = C.c2; c.strokeStyle = C.paper; c.lineWidth = 2; c.fillRect(-7, -7, 14, 14); c.strokeRect(-7, -7, 14, 14); c.restore();
      X.forEach(function (x, j) { var a = px(x), left = a[0] > p.w - 70; D.text(c, WORDS[j], a[0] + (left ? -17 : 17), a[1] - 13 + (a[1] < 30 ? 30 : 0), { bold: true, size: 14, halo: true, align: left ? 'right' : 'left', color: j === v.q ? C.c2 : C.ink }); });
      table(d, d.panels.mx, A, WORDS, WORDS, { left: 58, top: 28, hot: function (i) { return i === v.q; } });
      var best = 0, H = 0; row.forEach(function (w, j) { if (w > row[best]) best = j; if (w > 0) H -= w * Math.log(w); });
      d.out('o', '(' + CV.fix(out[0], 2) + ', ' + CV.fix(out[1], 2) + ')'); d.out('w', { en: WORDS[best].en + ', ' + pct(row[best]), zh: WORDS[best].zh + '，' + pct(row[best]) }); d.out('e', CV.fix(Math.exp(H), 2));
    }
  });

  /* ───────────────────────────── 2. why the scores are divided by √d ───────────────────────────── */
  var KEYS = 16, TRIALS = 120;
  reg('vlm-scaling', {
    title: { en: 'What √d does to the softmax', zh: '√d 對 softmax 的影響' },
    try: { en: 'Move the vector length d from 1 to 512 and compare the two histograms, then the two sets of bars.', zh: '把向量長度 d 從 1 調到 512，先比較兩個直方圖，再比較兩組長條。' },
    observe: { en: 'The variance of the raw scores grows like d, while the scaled scores keep a variance near 1. For large d the unscaled softmax gives nearly all weight to one key. Then 1 − Σp² goes to zero, and so does the gradient that should correct the choice.', zh: '原始分數的變異數約與 d 成正比，縮放後的變異數則維持在 1 附近。d 很大時，未縮放的 softmax 幾乎把所有權重給了同一個鍵；1 − Σp² 趨近零，用來修正選擇的梯度也跟著趨近零。' },
    panels: [
      { id: 'h', span: 6, ratio: .72, label: { en: 'Histogram of query-key scores', zh: '查詢與鍵分數的直方圖' }, caption: { en: 'Scores of random query-key pairs. Each histogram is scaled to height 1.', zh: '隨機查詢與鍵的分數。每個直方圖的高度都調整為 1。' } },
      { id: 'b', span: 6, ratio: .72, label: { en: 'Attention weights of one query', zh: '單一查詢的注意力權重' }, caption: { en: 'Softmax weights of one random query over 16 keys, largest first.', zh: '一個隨機查詢對 16 個鍵的 softmax 權重，由大到小排列。' } }
    ],
    controls: [{ id: 'e', type: 'range', label: { en: 'Vector length d', zh: '向量長度 d' }, min: 0, max: 9, step: 1, value: 6, format: function (e) { return String(Math.pow(2, e)); } }, { id: 'seed', type: 'range', label: { en: 'Random draw', zh: '隨機樣本' }, min: 1, max: 9, step: 1, value: 1 }],
    readouts: [{ id: 'v1', label: { en: 'Variance, raw', zh: '變異數（原始）' } }, { id: 'v2', label: { en: 'Variance, scaled', zh: '變異數（縮放後）' } }, { id: 'm1', label: { en: 'Mean largest weight, raw', zh: '平均最大權重（原始）' } }, { id: 'm2', label: { en: 'Mean largest weight, scaled', zh: '平均最大權重（縮放後）' } }, { id: 'g', label: { en: 'Mean 1 − Σp², raw / scaled', zh: '平均 1 − Σp²，原始／縮放後' } }],
    draw: function (d) {
      var n = Math.pow(2, d.v.e), S = d.memo('S', [n, d.v.seed], function () {
        var r = CV.rng(100 * d.v.seed + d.v.e), out = [];
        for (var t = 0; t < TRIALS; t++) { var q = []; for (var i = 0; i < n; i++) q.push(r.normal(0, 1)); var row = []; for (var k = 0; k < KEYS; k++) { var s = 0; for (i = 0; i < n; i++) s += q[i] * r.normal(0, 1); row.push(s); } out.push(row); }
        return out;
      });
      var sq = Math.sqrt(n), all = [].concat.apply([], S), vr = all.reduce(function (a, z) { return a + z * z; }, 0) / all.length, st = function (k) { var m = 0, g = 0; S.forEach(function (r) { var p = softmax(r.map(function (z) { return z / k; })); m += Math.max.apply(null, p) / TRIALS; g += (1 - dot(p, p)) / TRIALS; }); return [m, g]; }, a = st(1), b = st(sq);
      var lim = 48, B = 48, hist = function (k) { var h = new Array(B).fill(0); all.forEach(function (z) { var j = Math.floor((z / k + lim) / (2 * lim) * B); if (j >= 0 && j < B) h[j]++; }); var m = Math.max.apply(null, h); return h.map(function (z) { return z / m; }); }, xs = []; for (var i = 0; i < B; i++) xs.push(-lim + (i + .5) * 2 * lim / B);
      var p = d.panels.h, C = d.colors; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-lim, lim], ylim: [0, 1.08], yticks: [], xlabel: { en: 'score', zh: '分數' }, series: [{ type: 'bar', x: xs, y: hist(1), width: .95, color: C.c1, label: { en: 'raw q·k', zh: '原始 q·k' } }, { type: 'line', x: xs, y: hist(sq), color: C.c2, width: 2.4, label: { en: 'q·k / √d', zh: 'q·k / √d' } }] });
      var one = S[0], s1 = softmax(one).sort(function (x, y) { return y - x; }), s2 = softmax(one.map(function (z) { return z / sq; })).sort(function (x, y) { return y - x; });
      p = d.panels.b; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, 15.6], ylim: [0, 1.05], xticks: [0, 5, 10, 15], xfmt: function (z) { return String(z + 1); }, xlabel: { en: 'key, sorted by weight', zh: '鍵（依權重排序）' }, ylabel: { en: 'weight', zh: '權重' }, series: [{ type: 'bar', x: s1.map(function (_, i) { return i - .2; }), y: s1, width: .38, color: C.c1, label: { en: 'raw', zh: '原始' } }, { type: 'bar', x: s2.map(function (_, i) { return i + .2; }), y: s2, width: .38, color: C.c2, label: { en: 'scaled', zh: '縮放後' } }] });
      d.out('v1', vr); d.out('v2', vr / n); d.out('m1', pct(a[0])); d.out('m2', pct(b[0])); d.out('g', CV.fix(a[1], 2) + ' / ' + CV.fix(b[1], 2));
    }
  });

  /* ───────────────────────────── 3. sinusoidal position encoding ───────────────────────────── */
  var LEN = 50;
  reg('vlm-position', {
    title: { en: 'Sinusoidal position encoding', zh: '正弦位置編碼' },
    try: { en: 'Move the position k. Then set d = 4 and n = 100, and step through k = 0 to 3 to reproduce the table above.', zh: '移動位置 k。接著設 d = 4、n = 100，把 k 從 0 調到 3，重現上方的表格。' },
    observe: { en: 'Left columns oscillate fast and right columns slowly, like the digits of a number. The similarity curve has its maximum at k and only slides along when k changes, because it depends on the distance between two positions and not on where they are.', zh: '左側的行（column）變化快，右側變化慢，就像數字的個位與高位。相似度曲線的最大值在 k，改變 k 時整條曲線只是平移，因為它只取決於兩個位置的距離，與所在位置無關。' },
    panels: [
      { id: 'm', span: 6, ratio: .8, label: { en: 'Encoding matrix, one row per position', zh: '編碼矩陣，每列對應一個位置' }, caption: { en: 'Rows: positions 0 to 49. Columns: the d numbers. Orange +1, blue −1.', zh: '列（row）：位置 0 到 49。行（column）：d 個數值。橘色 +1，藍色 −1。' } },
      { id: 's', span: 6, ratio: .8, label: { en: 'Similarity of position k with all positions', zh: '位置 k 與所有位置的相似度' }, caption: { en: 'Dot product of row k with every row, divided by d/2.', zh: '第 k 列與每一列的內積，除以 d/2。' } }
    ],
    controls: [{ id: 'k', type: 'range', label: { en: 'Position k', zh: '位置 k' }, min: 0, max: LEN - 1, step: 1, value: 12 }, { id: 'd', type: 'range', label: { en: 'Vector length d', zh: '向量長度 d' }, min: 4, max: 64, step: 4, value: 32 }, { id: 'n', type: 'select', label: { en: 'Base n', zh: '底數 n' }, value: 10000, options: [{ value: 10000, label: '10000' }, { value: 100, label: '100' }] }],
    readouts: [{ id: 'r', label: { en: 'First four numbers of row k', zh: '第 k 列的前四個數值' } }, { id: 'a', label: { en: 'Similarity at distance 1', zh: '距離 1 的相似度' } }, { id: 'b', label: { en: 'Similarity at distance 10', zh: '距離 10 的相似度' } }],
    draw: function (d) {
      var v = d.v, PE = []; for (var k = 0; k < LEN; k++) { var r = []; for (var i = 0; i < v.d / 2; i++) { var w = k / Math.pow(v.n, 2 * i / v.d); r.push(Math.sin(w), Math.cos(w)); } PE.push(r); }
      var p = d.panels.m, c = p.ctx, L = 30, T = 6, W = p.w - L - 4, H = p.h - T - 24; D.image(c, CV.img(v.d, LEN, function (x, y) { return PE[y][x]; }), L, T, W, H, { min: -1, max: 1, cmap: 'div' });
      D.rect(c, L, T + v.k * H / LEN, W, H / LEN, MARK, 2); [0, 10, 20, 30, 40].forEach(function (y) { D.text(c, String(y), L - 6, T + (y + .5) * H / LEN, { align: 'right', base: 'middle', size: 12, color: d.colors.ink2 }); });
      D.text(c, { en: 'dimension 0', zh: '維度 0' }, L, p.h - 6, { size: 12, color: d.colors.ink2 }); D.text(c, String(v.d - 1), p.w - 4, p.h - 6, { size: 12, align: 'right', color: d.colors.ink2 });
      var y = PE.map(function (r) { return dot(r, PE[v.k]) / (v.d / 2); }), at = function (g) { var s = 0; for (var i = 0; i < v.d / 2; i++) s += Math.cos(g / Math.pow(v.n, 2 * i / v.d)); return s / (v.d / 2); };
      p = d.panels.s; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, LEN - 1], ylim: [-.6, 1.05], xlabel: { en: 'position', zh: '位置' }, ylabel: { en: 'similarity', zh: '相似度' }, series: [{ type: 'hline', y: 0, color: d.colors.ink3, width: 1 }, { type: 'line', x: y.map(function (_, i) { return i; }), y: y, color: d.colors.c1 }, { type: 'vline', x: v.k, color: d.colors.c2, dash: true, label: 'k' }] });
      d.out('r', PE[v.k].slice(0, 4).map(function (z) { return CV.fix(z, 2); }).join('  ')); d.out('a', CV.fix(at(1), 2)); d.out('b', CV.fix(at(10), 2));
    }
  });

  /* ───────────────────────────── 4. an image as a sequence of patches ───────────────────────────── */
  /* rows of patches, mean, and principal directions (from the smaller of the two Gram matrices) */
  /* largest eigenvectors of a symmetric matrix: full solver for small ones, subspace iteration for large ones */
  function topEig(A) {
    var n = A.length, m = 40; if (n <= 64) return CV.mat.eigSym(A);
    var rnd = CV.rng(7), Q = [], i, j, k, mul = function (v) { return A.map(function (r) { return dot(r, v); }); };
    var orth = function (V) { for (var a = 0; a < V.length; a++) for (var pass = 0; pass < 2; pass++) { for (var b = 0; b < a; b++) { var c = dot(V[a], V[b]); for (var t = 0; t < n; t++) V[a][t] -= c * V[b][t]; } var l = Math.sqrt(dot(V[a], V[a])) || 1; for (t = 0; t < n; t++) V[a][t] /= l; } return V; };
    for (i = 0; i < m; i++) { Q.push([]); for (j = 0; j < n; j++) Q[i].push(rnd() - .5); }
    for (k = 0; k < 8; k++) Q = orth(Q.map(mul));
    var B = Q.map(mul), e = CV.mat.eigSym(Q.map(function (q) { return B.map(function (b) { return dot(q, b); }); }));
    return { values: e.values, vectors: e.vectors.map(function (w) { var v = new Array(n).fill(0); for (var a = 0; a < m; a++) for (var t = 0; t < n; t++) v[t] += w[a] * Q[a][t]; return v; }) };
  }
  /* pictures and their patch analysis are kept, so that returning to a setting costs nothing */
  function keep(f) { var W = new WeakMap(); return function (im, n) { var m = W.get(im); if (!m) W.set(im, m = {}); return m[n] || (m[n] = f(im, n)); }; }
  var patches = keep(function (im, P) {
    var g = im.w / P, X = [], m = new Array(P * P).fill(0), i, j, k;
    for (j = 0; j < g; j++) for (i = 0; i < g; i++) { var r = new Array(P * P); for (k = 0; k < P * P; k++) r[k] = im.d[(j * P + Math.floor(k / P)) * im.w + i * P + k % P]; X.push(r); }
    X.forEach(function (r) { for (k = 0; k < m.length; k++) m[k] += r[k] / X.length; }); X = X.map(function (r) { return r.map(function (z, k) { return z - m[k]; }); });
    var n = X.length, q = P * P, U, e, tot = 0; X.forEach(function (r) { tot += dot(r, r); });
    if (q <= n) { var C = []; for (i = 0; i < q; i++) C.push(new Array(q).fill(0)); X.forEach(function (r) { for (var a = 0; a < q; a++) { var z = r[a], Ca = C[a]; for (var b = a; b < q; b++) Ca[b] += z * r[b]; } }); for (i = 0; i < q; i++) for (j = 0; j < i; j++) C[i][j] = C[j][i]; e = topEig(C); U = e.vectors.slice(0, 32); }
    else { var G = X.map(function (a) { return X.map(function (b) { return dot(a, b); }); }); e = topEig(G); U = []; e.vectors.slice(0, 32).forEach(function (w, h) { if (e.values[h] < 1e-6 * tot) return; var u = new Array(q).fill(0); for (var a = 0; a < n; a++) for (var b = 0; b < q; b++) u[b] += w[a] * X[a][b]; var l = Math.sqrt(dot(u, u)); U.push(u.map(function (z) { return z / l; })); }); }
    return { X: X, m: m, U: U, val: e.values, tot: tot, g: g, P: P };
  });
  var square = keep(function (im, R) { var s = Math.min(im.w, im.h), c = im.w === im.h ? im : CV.crop(im, Math.floor((im.w - s) / 2), Math.floor((im.h - s) / 2), s, s); return c.w === R ? c : CV.resize(c, R, R); });
  function unpatch(rows, F) { var P = F.P, g = F.g; return CV.img(g * P, g * P, function (x, y) { return CV.clamp(rows[Math.floor(y / P) * g + Math.floor(x / P)][(y % P) * P + x % P], 0, 255); }); }
  var PICS = [{ value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.scene(192, 192); } }, { value: 'coins', label: { en: 'Coins', zh: '硬幣' }, make: function () { return CV.test.coins(192, 192); } }, { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(192, 192); } }];
  PICS.forEach(function (o) { var f = o.make, im; o.make = function () { return im || (im = f()); }; });
  reg('vlm-patches', {
    title: { en: 'Turn a picture into tokens', zh: '把影像變成 token' },
    try: { en: 'Halve the patch size and watch the size of the attention matrix. Then move the round handle over the ball and over the wall, and change the token length D.', zh: '把區塊邊長減半，觀察注意力矩陣的大小。接著把圓形控制點移到球與牆面上，再調整 token 長度 D。' },
    observe: { en: 'Halving the patch side gives 4 times the tokens and almost 16 times the attention entries. With a few numbers per patch the main light and dark areas survive and fine detail is lost. The chosen patch is similar to patches with the same pattern, wherever they are, because nothing in the token says where it came from.', zh: '區塊邊長減半時，token 變成 4 倍，注意力矩陣的元素接近 16 倍。每個區塊只用幾個數值時，主要明暗仍在，細節則會消失。所選區塊與圖樣相同的區塊相似，不論它們在哪裡，因為 token 本身沒有位置資訊。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Image cut into patches', zh: '切成區塊的影像' }, caption: { en: 'Each square becomes one token.', zh: '每個方格變成一個 token。' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'Picture rebuilt from the tokens', zh: '由 token 重建的影像' }, caption: { en: 'Rebuilt from D numbers per patch (projection: PCA of this picture).', zh: '每個區塊只用 D 個數值重建（投影為此影像的 PCA）。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'Similarity with the chosen patch', zh: '與所選區塊的相似度' }, caption: { en: 'Cosine similarity of tokens with the chosen one. Orange +1, blue −1.', zh: '各 token 與所選 token 的餘弦相似度。橘色 +1，藍色 −1。' } }
    ],
    points: [{ id: 'p', panel: 'a', x: .28, y: .6, bounds: [.02, .02, .98, .98], step: 1 / 24, color: 'c2', label: { en: 'Chosen patch', zh: '所選區塊' } }],
    controls: [
      { id: 'img', type: 'image', max: 192, label: { en: 'Image', zh: '影像' }, value: 'scene', options: PICS },
      { id: 'R', type: 'select', label: { en: 'Image side', zh: '影像邊長' }, value: 128, options: [64, 128, 192].map(function (r) { return { value: r, label: r + ' px' }; }) },
      { id: 'P', type: 'select', label: { en: 'Patch side P', zh: '區塊邊長 P' }, value: 16, options: [8, 16, 32].map(function (r) { return { value: r, label: r + ' px' }; }) },
      { id: 'D', type: 'range', label: { en: 'Numbers per token D', zh: '每個 token 的數值個數 D' }, min: 1, max: 32, step: 1, value: 8 }
    ],
    readouts: [{ id: 'N', label: { en: 'Patches N', zh: '區塊數 N' } }, { id: 'L', label: { en: 'Sequence with class token', zh: '含類別 token 的序列長度' } }, { id: 'A', label: { en: 'Attention entries per head', zh: '每個注意力頭的矩陣元素' } }, { id: 'q', label: { en: 'Pixels → numbers per patch', zh: '每區塊像素 → 數值' } }, { id: 'v', label: { en: 'Variance kept', zh: '保留的變異' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), im = d.memo('im', [src, v.R], function () { return square(src, v.R); }), F = d.memo('F', [im, v.P], function () { return patches(im, v.P); }), k = Math.min(v.D, F.U.length), U = F.U.slice(0, k);
      var Z = d.memo('Z', [F, k], function () { return F.X.map(function (x) { return U.map(function (u) { return dot(x, u); }); }); }), rec = d.memo('rec', [Z], function () { return unpatch(Z.map(function (z) { var r = F.m.slice(); U.forEach(function (u, h) { for (var i = 0; i < r.length; i++) r[i] += z[h] * u[i]; }); return r; }), F); });
      var g = F.g, ci = Math.min(g - 1, Math.floor(d.pts.p.x * g)), cj = Math.min(g - 1, Math.floor(d.pts.p.y * g)), me = Z[cj * g + ci], nm = Math.sqrt(dot(me, me)) || 1;
      var p = d.panels.a, s = p.w / g; D.image(p.ctx, im, 0, 0, p.w, p.h); for (var i = 1; i < g; i++) { D.line(p.ctx, i * s, 0, i * s, p.h, 'rgb(255 255 255 / .55)', 1); D.line(p.ctx, 0, i * s, p.w, i * s, 'rgb(255 255 255 / .55)', 1); } D.rect(p.ctx, ci * s, cj * s, s, s, MARK, 2.5);
      p = d.panels.b; D.image(p.ctx, rec, 0, 0, p.w, p.h);
      p = d.panels.c; D.image(p.ctx, CV.img(g, g, function (x, y) { var z = Z[y * g + x]; return dot(z, me) / nm / (Math.sqrt(dot(z, z)) || 1); }), 0, 0, p.w, p.h, { min: -1, max: 1, cmap: 'div' }); D.rect(p.ctx, ci * s, cj * s, s, s, MARK, 2.5);
      var n = g * g, kept = 0; for (i = 0; i < k; i++) kept += F.val[i]; d.out('N', String(n)); d.out('L', String(n + 1)); d.out('A', String((n + 1) * (n + 1)).replace(/\B(?=(\d{3})+$)/g, ',')); d.out('q', v.P * v.P + ' → ' + k); d.out('v', pct(F.tot ? Math.min(1, kept / F.tot) : 1));
    }
  });

  /* ───────────────────────────── 5. contrastive training on a circle ───────────────────────────── */
  var CAP = [{ en: 'dog on grass', zh: '草地上的狗' }, { en: 'dog on a sofa', zh: '沙發上的狗' }, { en: 'red car', zh: '紅色汽車' }, { en: 'bowl of soup', zh: '一碗湯' }], RI = .39, RT = .25;
  var A0 = { I: [20, 75, 200, 290], T: [150, 330, 100, 245] };
  function onCircle(r) { return function (x, y) { var a = Math.atan2(y - .5, x - .5); return [.5 + r * Math.cos(a), .5 + r * Math.sin(a)]; }; }
  function cpt(k, i) { var r = k === 'I' ? RI : RT, a = A0[k][i] * Math.PI / 180; return { id: k + i, panel: 'c', x: .5 + r * Math.cos(a), y: .5 + r * Math.sin(a), step: .03, snap: onCircle(r), color: k === 'I' ? 'c1' : 'c3', label: { en: (k === 'I' ? 'Image ' : 'Text ') + (i + 1) + ', ' + CAP[i].en, zh: (k === 'I' ? '影像 ' : '文字 ') + (i + 1) + '，' + CAP[i].zh } }; }
  function angles(d, k) { return [0, 1, 2, 3].map(function (i) { var p = d.pts[k + i]; return Math.atan2(p.y - .5, p.x - .5); }); }
  /* loss, both directions, and the gradient with respect to the angles. Y[i][j]: share of the target */
  function contrast(a, b, tau, uni) {
    var n = 4, S = a.map(function (x) { return b.map(function (y) { return Math.cos(x - y); }); }), lab = uni ? [0, 0, 1, 2] : [0, 1, 2, 3], Y = lab.map(function (p) { var c = lab.filter(function (q) { return q === p; }).length; return lab.map(function (q) { return q === p ? 1 / c : 0; }); });
    var R = S.map(function (r) { return softmax(r.map(function (z) { return z / tau; })); }), Ct = [0, 1, 2, 3].map(function (j) { return softmax(S.map(function (r) { return r[j] / tau; })); }), it = 0, ti = 0, ga = [0, 0, 0, 0], gb = [0, 0, 0, 0];
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { if (Y[i][j]) { it -= Y[i][j] * Math.log(Math.max(1e-300, R[i][j])) / n; ti -= Y[i][j] * Math.log(Math.max(1e-300, Ct[j][i])) / n; } var g = (R[i][j] - Y[i][j] + Ct[j][i] - Y[i][j]) / (2 * n * tau), s = Math.sin(a[i] - b[j]); ga[i] -= g * s; gb[j] += g * s; }
    return { S: S, R: R, C: Ct, Y: Y, it: it, ti: ti, L: (it + ti) / 2, ga: ga, gb: gb };
  }
  function trainStep(d) {
    var a = angles(d, 'I'), b = angles(d, 'T'), q = contrast(a, b, d.v.tau, d.v.mode === 'uni'), h = d.state.h || (d.state.h = [q.L]), go = function (x, g) { return x - CV.clamp(1.2 * d.v.tau * g, -.12, .12); };
    a.map(function (x, i) { return go(x, q.ga[i]); }).forEach(function (t, i) { d.set('I' + i, { x: .5 + RI * Math.cos(t), y: .5 + RI * Math.sin(t) }); }); b.map(function (x, i) { return go(x, q.gb[i]); }).forEach(function (t, i) { d.set('T' + i, { x: .5 + RT * Math.cos(t), y: .5 + RT * Math.sin(t) }); });
    h.push(contrast(angles(d, 'I'), angles(d, 'T'), d.v.tau, d.v.mode === 'uni').L); if (h.length > 400) h.shift();
    return h.length < 400;
  }
  var clearHist = function (d) { d.state.h = null; };
  reg('vlm-clip', {
    title: { en: 'Contrastive training with four toy pairs', zh: '以四組示意配對做對比訓練' },
    try: { en: 'Press Run and let the loss settle. Then choose label-aware targets and run again. Finally drag one text away from its image, or change τ.', zh: '按「連續執行」，等損失穩定。接著改用考慮標籤的目標，再執行一次。最後把某段文字拖離它的影像，或改變 τ。' },
    observe: { en: 'With one target per row, every image ends beside its own text and the four pairs spread out, so the two dogs are pushed apart like any other pair. With label-aware targets the two dog images meet, with both dog captions close by. That loss cannot fall below ½ ln 2 ≈ 0.35, because two right answers share the probability.', zh: '每列只有一個目標時，影像會停在自己的文字旁，四組彼此散開，因此兩隻狗也像其他配對一樣被推開。改用考慮標籤的目標後，兩張狗的影像會重合，兩段狗的文字也在附近；此時損失不會低於 ½ ln 2 ≈ 0.35，因為機率由兩個正確答案平分。' },
    panels: [
      { id: 'c', span: 4, ratio: 1, label: { en: 'Toy embeddings on a circle', zh: '圓上的示意嵌入' }, caption: { en: 'Only the angle matters. Outer ring: images I. Inner ring: texts T.', zh: '只有角度有意義。外圈為影像 I，內圈為文字 T。' } },
      { id: 'm', span: 4, ratio: 1, label: { en: 'Table of similarities or probabilities', zh: '相似度或機率表' }, caption: { en: 'Orange frames: the targets. Texts: 1 dog on grass, 2 dog on a sofa, 3 red car, 4 bowl of soup.', zh: '橘框為目標。文字：1 草地上的狗、2 沙發上的狗、3 紅色汽車、4 一碗湯。' } },
      { id: 'h', span: 4, ratio: 1, label: { en: 'Loss during training', zh: '訓練過程的損失' }, caption: { en: 'Loss after each gradient step on the angles.', zh: '每次對角度做梯度更新後的損失。' } }
    ],
    points: [0, 1, 2, 3].map(function (i) { return cpt('I', i); }).concat([0, 1, 2, 3].map(function (i) { return cpt('T', i); })),
    controls: [
      { id: 'mode', type: 'select', label: { en: 'Targets', zh: '目標' }, value: 'clip', onChange: clearHist, options: [{ value: 'clip', label: { en: 'Diagonal only (CLIP)', zh: '只有對角線（CLIP）' } }, { value: 'uni', label: { en: 'Label-aware (UniCL)', zh: '考慮標籤（UniCL）' } }] },
      { id: 'show', type: 'select', label: { en: 'Table shows', zh: '表格內容' }, value: 'R', options: [{ value: 'S', label: { en: 'Cosine similarity', zh: '餘弦相似度' } }, { value: 'R', label: { en: 'P(text | image), rows', zh: 'P(文字 | 影像)，每列' } }, { value: 'C', label: { en: 'P(image | text), columns', zh: 'P(影像 | 文字)，每行' } }] },
      { id: 'tau', type: 'range', label: { en: 'Temperature τ', zh: '溫度 τ' }, min: .05, max: 1, step: .05, value: .2, onChange: clearHist },
      { id: 'st', type: 'button', label: { en: 'One step', zh: '一步' }, onClick: function (d) { d.stop(); trainStep(d); } },
      { id: 'run', type: 'button', primary: true, label: { en: 'Run / pause', zh: '連續執行／暫停' }, onClick: function (d) { if (d.running()) d.stop(); else d.every(50, trainStep); } }
    ],
    readouts: [{ id: 'i', label: { en: 'Loss, image → text', zh: '損失，影像 → 文字' } }, { id: 't', label: { en: 'Loss, text → image', zh: '損失，文字 → 影像' } }, { id: 'L', label: { en: 'Mean of both', zh: '兩者平均' } }, { id: 'n', label: { en: 'Images whose best text is right', zh: '最佳文字正確的影像數' } }],
    draw: function (d) {
      var q = contrast(angles(d, 'I'), angles(d, 'T'), d.v.tau, d.v.mode === 'uni'), p = d.panels.c, c = p.ctx, C = d.colors, w = p.w;
      [RI, RT].forEach(function (r) { c.beginPath(); c.arc(w / 2, w / 2, r * w, 0, 7); c.strokeStyle = C.ruleStrong; c.lineWidth = 1; c.stroke(); });
      for (var i = 0; i < 4; i++) { var a = d.pts['I' + i], b = d.pts['T' + i], A = angles(d, 'I')[i], B = angles(d, 'T')[i]; D.line(c, a.x * w, a.y * w, b.x * w, b.y * w, C.c2, 1.6, true); D.text(c, 'I' + (i + 1), w * (.5 + .467 * Math.cos(A)), w * (.5 + .467 * Math.sin(A)), { align: 'center', base: 'middle', bold: true, color: C.c1, halo: true }); D.text(c, 'T' + (i + 1), w * (.5 + .165 * Math.cos(B)), w * (.5 + .165 * Math.sin(B)), { align: 'center', base: 'middle', bold: true, color: C.c3, halo: true }); }
      var M = d.v.show === 'S' ? q.S : d.v.show === 'R' ? q.R : q.C[0].map(function (_, i) { return q.C.map(function (col) { return col[i]; }); });
      table(d, d.panels.m, M, ['I1', 'I2', 'I3', 'I4'], ['T1', 'T2', 'T3', 'T4'], { left: 30, top: 26, signed: d.v.show === 'S', cmap: d.v.show === 'S' ? 'div' : 'blue', hot: function (i, j) { return q.Y[i][j] > 0; } });
      var h = d.state.h && d.state.h.length > 1 ? d.state.h : [q.L, q.L]; p = d.panels.h; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, Math.max(40, h.length - 1)], ylim: [0, Math.max(1.5, Math.max.apply(null, h)) * 1.08], xlabel: { en: 'step', zh: '步數' }, ylabel: { en: 'loss', zh: '損失' }, series: [{ type: 'hline', y: Math.log(4), color: C.ink3, dash: true, width: 1.2, label: { en: 'guessing, ln 4', zh: '隨機猜測，ln 4' } }, { type: 'line', x: h.map(function (_, i) { return i; }), y: h, color: C.c1 }] });
      var ok = 0; q.S.forEach(function (r, i) { if (q.Y[i][r.indexOf(Math.max.apply(null, r))] > 0) ok++; }); d.out('i', CV.fix(q.it, 3)); d.out('t', CV.fix(q.ti, 3)); d.out('L', CV.fix(q.L, 3)); d.out('n', ok + ' / 4');
    }
  });

  /* ───────────────────────────── 6. zero-shot classification with hand-made encoders ───────────────────────────── */
  var AX = [{ en: 'red', zh: '紅' }, { en: 'green', zh: '綠' }, { en: 'blue', zh: '藍' }, { en: 'circle', zh: '圓' }, { en: 'square', zh: '方' }, { en: 'triangle', zh: '三角' }], INK = [[205, 52, 40], [40, 150, 84], [44, 92, 200]];
  var PIC = { rc: [[0, 'c', 48, 48, 24]], bs: [[2, 's', 48, 48, 22]], gt: [[1, 't', 48, 50, 28]], rcbs: [[0, 'c', 27, 48, 18], [2, 's', 69, 48, 16]], bcrs: [[2, 'c', 27, 48, 18], [0, 's', 69, 48, 16]], c3: [[0, 'c', 24, 30, 15], [0, 'c', 70, 36, 15], [0, 'c', 44, 70, 15]] };
  function paint(list) { return CV.rgb(96, 96, function (x, y) { var o = [226, 222, 212]; list.forEach(function (s) { var a = x - s[2], b = y - s[3], r = s[4], inn = s[1] === 'c' ? a * a + b * b < r * r : s[1] === 's' ? Math.abs(a) < r && Math.abs(b) < r : b < r * .8 && b > -r * .9 && Math.abs(a) < (b + r * .9) / 1.7 * 1.02; if (inn) o = INK[s[0]]; }); return o; }); }
  /* toy image encoder: colour by nearest ink, shape by how much of its bounding box a region fills */
  function look(im) {
    var f = [0, 0, 0, 0, 0, 0]; INK.forEach(function (k, c) {
      var m = CV.img(im.w, im.h, function (x, y) { var i = y * im.w + x; return Math.abs(im.r[i] - k[0]) + Math.abs(im.g[i] - k[1]) + Math.abs(im.b[i] - k[2]) < 60 ? 255 : 0; }), q = CV.components(m, true), B = [];
      for (var i = 0; i < q.labels.d.length; i++) { var l = q.labels.d[i]; if (!l) continue; var x = i % im.w, y = (i - x) / im.w, b = B[l] || (B[l] = [x, y, x, y]); b[0] = Math.min(b[0], x); b[2] = Math.max(b[2], x); b[1] = Math.min(b[1], y); b[3] = Math.max(b[3], y); }
      for (l = 1; l <= q.n; l++) { b = B[l]; var a = q.sizes[l], fill = a / ((b[2] - b[0] + 1) * (b[3] - b[1] + 1)), sh = fill > .92 ? 4 : fill > .66 ? 3 : 5; f[c] = 1; f[sh] = 1; }
    });
    var n = Math.sqrt(dot(f, f)) || 1; return f.map(function (z) { return z / n; });
  }
  var T = function (en, zh, on) { var f = [0, 1, 2, 3, 4, 5].map(function (i) { return on.indexOf(i) >= 0 ? 1 : 0; }), n = Math.sqrt(dot(f, f)); return { t: { en: en, zh: zh }, f: f.map(function (z) { return z / n; }) }; };
  var SETS = {
    colour: [T('something red', '紅色的東西', [0]), T('something green', '綠色的東西', [1]), T('something blue', '藍色的東西', [2])],
    shape: [T('a circle', '圓形', [3]), T('a square', '正方形', [4]), T('a triangle', '三角形', [5])],
    both: [T('a red circle', '紅色圓形', [0, 3]), T('a blue square', '藍色正方形', [2, 4]), T('a green triangle', '綠色三角形', [1, 5])],
    bind: [T('a red circle and a blue square', '紅色圓形與藍色正方形', [0, 3, 2, 4]), T('a blue circle and a red square', '藍色圓形與紅色正方形', [2, 3, 0, 4]), T('a green triangle', '綠色三角形', [1, 5])],
    count: [T('one red circle', '一個紅色圓形', [0, 3]), T('three red circles', '三個紅色圓形', [0, 3]), T('a blue square', '藍色正方形', [2, 4])]
  };
  reg('vlm-zeroshot', {
    title: { en: 'Zero-shot classification with a toy encoder', zh: '以示意編碼器做零樣本分類' },
    try: { en: 'Keep the picture and change the list of prompts. Then take the picture with two objects and the prompts “Which goes with which?”. Finally try the three circles with “How many?”.', zh: '影像不變，只更換提示清單。接著選有兩個物體的影像與「誰配誰」提示。最後以三個圓形搭配「有幾個」。' },
    observe: { en: 'The same picture vector serves every list, so new classes need no training. But this toy encoder only notes which colours and shapes occur. It gives “red circle and blue square” and “blue circle and red square” the same score, and it cannot count.', zh: '同一個影像向量可搭配任何清單，因此新類別不需要訓練。不過這個示意編碼器只記錄出現了哪些顏色與形狀，所以「紅色圓形與藍色正方形」和「藍色圓形與紅色正方形」分數相同，也無法計數。' },
    panels: [
      { id: 'a', span: 3, spanM: 5, ratio: 1, label: { en: 'Input picture', zh: '輸入影像' }, caption: { en: 'Procedural picture.', zh: '程式產生的影像。' } },
      { id: 'f', span: 4, spanM: 7, ratio: .92, label: { en: 'Toy embeddings of picture and prompts', zh: '影像與提示的示意嵌入' }, caption: { en: 'Unit vectors: image I, prompts 1 to 3.', zh: '單位向量：影像 I 與提示 1 到 3。' } },
      { id: 'b', span: 5, ratio: .74, label: { en: 'Probability of each prompt', zh: '各提示的機率' }, caption: { en: 'Softmax of cosine similarity divided by τ.', zh: '餘弦相似度除以 τ 後的 softmax。' } }
    ],
    controls: [
      { id: 'img', type: 'select', label: { en: 'Picture', zh: '影像' }, value: 'rc', options: [{ value: 'rc', label: { en: 'Red circle', zh: '紅色圓形' } }, { value: 'bs', label: { en: 'Blue square', zh: '藍色正方形' } }, { value: 'gt', label: { en: 'Green triangle', zh: '綠色三角形' } }, { value: 'rcbs', label: { en: 'Red circle, blue square', zh: '紅色圓形、藍色正方形' } }, { value: 'bcrs', label: { en: 'Blue circle, red square', zh: '藍色圓形、紅色正方形' } }, { value: 'c3', label: { en: 'Three red circles', zh: '三個紅色圓形' } }] },
      { id: 'set', type: 'select', label: { en: 'Prompts', zh: '提示' }, value: 'both', options: [{ value: 'both', label: { en: 'Colour and shape', zh: '顏色與形狀' } }, { value: 'colour', label: { en: 'Colour', zh: '顏色' } }, { value: 'shape', label: { en: 'Shape', zh: '形狀' } }, { value: 'bind', label: { en: 'Which goes with which?', zh: '誰配誰？' } }, { value: 'count', label: { en: 'How many?', zh: '有幾個？' } }] },
      { id: 'tau', type: 'range', label: { en: 'Temperature τ', zh: '溫度 τ' }, min: .05, max: 1, step: .05, value: .2 }
    ],
    readouts: [{ id: 'k', label: { en: 'Answer', zh: '答案' } }, { id: 'c', label: { en: 'Its cosine similarity', zh: '其餘弦相似度' } }, { id: 'p', label: { en: 'Its probability', zh: '其機率' } }],
    draw: function (d) {
      var v = d.v, im = d.memo('im', [v.img], function () { return paint(PIC[v.img]); }), f = d.memo('f', [im], function () { return look(im); }), S = SETS[v.set], s = S.map(function (t) { return dot(t.f, f); }), pr = softmax(s.map(function (z) { return z / v.tau; })), C = d.colors;
      var p = d.panels.a; D.image(p.ctx, im, 0, 0, p.w, p.h);
      p = d.panels.f; var c = p.ctx, rows = [f].concat(S.map(function (t) { return t.f; })), L = 18, tp = 40, cw = (p.w - L - 24) / 6, ch = (p.h - tp - 2) / 4, map = CV.cmap('blue');
      AX.forEach(function (a, j) { c.save(); c.translate(L + (j + .4) * cw, tp - 6); c.rotate(-.6); D.text(c, a, 0, 0, { size: 12, align: 'left' }); c.restore(); });
      rows.forEach(function (r, i) { D.text(c, i ? String(i) : 'I', L - 6, tp + (i + .5) * ch, { align: 'right', base: 'middle', bold: true }); r.forEach(function (z, j) { c.fillStyle = z ? CV.css(map(.25 + .7 * z)) : C.panel; c.fillRect(L + j * cw + 1, tp + i * ch + (i ? 2 : 0), cw - 2, ch - 3); }); });
      p = d.panels.b; c = p.ctx; var bh = p.h / 3; S.forEach(function (t, i) { var y = i * bh; D.text(c, { en: (i + 1) + '. a photo of ' + t.t.en, zh: (i + 1) + '. ' + t.t.zh + '的照片' }, 0, y + bh * .36, { size: 13 }); c.fillStyle = C.panel2; c.fillRect(0, y + bh * .48, p.w - 48, bh * .3); c.fillStyle = pr[i] >= Math.max.apply(null, pr) - 1e-9 ? C.c2 : C.c1; c.fillRect(0, y + bh * .48, (p.w - 48) * pr[i], bh * .3); D.text(c, pct(pr[i]), p.w, y + bh * .48 + bh * .15, { align: 'right', base: 'middle', bold: true }); });
      var m = Math.max.apply(null, s), w = s.map(function (z, i) { return z > m - 1e-9 ? i : -1; }).filter(function (i) { return i >= 0; });
      d.out('k', w.length > 1 ? { en: 'tie between ' + w.map(function (i) { return i + 1; }).join(' and '), zh: w.map(function (i) { return i + 1; }).join(' 與 ') + ' 平手' } : S[w[0]].t); d.out('c', CV.fix(m, 2)); d.out('p', pct(pr[w[0]]));
    }
  });

  /* ───────────────────────────── 7. attentive pooling into a fixed number of tokens ───────────────────────────── */
  var BETA = 24;
  function unit(v) { var n = Math.sqrt(dot(v, v)) || 1; return v.map(function (z) { return z / n; }); }
  reg('vlm-resampler', {
    title: { en: 'Pool many patch tokens into M', zh: '把大量區塊 token 池化成 M 個' },
    try: { en: 'Raise M from 2 to 16. Then change the image side from 64 to 192 pixels with M fixed, and compare the two token counts.', zh: '把 M 從 2 增加到 16。接著固定 M，把影像邊長從 64 改到 192 像素，比較兩個 token 數。' },
    observe: { en: 'The number of patch tokens grows with the image, the number of output tokens does not, so the language model sees a sequence of constant length. The price is detail: with few outputs, only the rough layout can be rebuilt. The queries are toy stand-ins, not trained ones.', zh: '區塊 token 數會隨影像變大，輸出 token 數則不變，因此語言模型看到的序列長度固定。代價是細節：輸出太少時，只能重建大致的布局。這裡的查詢是示意用的替代品，並非訓練所得。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Attention map of one query', zh: '單一查詢的注意力圖' }, caption: { en: 'Where the chosen query looks. Bright: large weight.', zh: '所選查詢注意的位置。越亮權重越大。' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'Query with the largest weight at each patch', zh: '各區塊權重最大的查詢' }, caption: { en: 'Colour: the query with the largest weight at each patch.', zh: '顏色代表在該區塊權重最大的查詢。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'Picture rebuilt from the M outputs', zh: '由 M 個輸出重建的影像' }, caption: { en: 'Each patch is a mixture of the M outputs, weighted by how well its own key matches each query.', zh: '每個區塊由 M 個輸出混合而成，權重取決於該區塊的鍵與各查詢的相符程度。' } }
    ],
    controls: [
      { id: 'img', type: 'image', max: 192, label: { en: 'Image', zh: '影像' }, value: 'scene', options: PICS },
      { id: 'R', type: 'select', label: { en: 'Image side (8 px patches)', zh: '影像邊長（區塊 8 px）' }, value: 128, options: [64, 128, 192].map(function (r) { return { value: r, label: r + ' px' }; }) },
      { id: 'M', type: 'range', label: { en: 'Output tokens M', zh: '輸出 token 數 M' }, min: 1, max: 16, step: 1, value: 6 },
      { id: 'q', type: 'range', label: { en: 'Show query', zh: '顯示查詢' }, min: 1, max: 16, step: 1, value: 1 },
      { id: 'w', type: 'range', label: { en: 'Weight of position', zh: '位置的權重' }, min: 0, max: 2, step: .1, value: 1 }
    ],
    readouts: [{ id: 'N', label: { en: 'Patch tokens in', zh: '輸入的區塊 token' } }, { id: 'M', label: { en: 'Tokens out', zh: '輸出 token' } }, { id: 'e', label: { en: 'RMS rebuild error (grey levels)', zh: '重建均方根誤差（灰階）' } }, { id: 'c', label: { en: 'LM attention entries with 32 words', zh: '加上 32 個字時 LM 的注意力元素' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), im = d.memo('im', [src, v.R], function () { return square(src, v.R); }), F = d.memo('F', [im], function () { return patches(im, 8); }), g = F.g, n = g * g;
      /* key: a few PCA numbers and the position; unit length, so a dot product measures closeness */
      var K = d.memo('K', [F, v.w], function () { var U = F.U.slice(0, 6), sd = Math.sqrt(F.tot / n) || 1; return F.X.map(function (x, i) { var a = ((i % g) + .5) / g - .5, b = (Math.floor(i / g) + .5) / g - .5; return unit(U.map(function (u) { return dot(x, u) / sd; }).concat([2.4 * v.w * a, 2.4 * v.w * b, 1])); }); });
      /* stand-in for trained queries: keys that lie far apart from each other */
      var Q = d.memo('Q', [K], function () { var near = K.map(function () { return -2; }), out = [], pick = 0, i; for (i = 1; i < n; i++) if (K[i][0] > K[pick][0]) pick = i; for (var q = 0; q < 16; q++) { out.push(K[pick]); var lo = 9; for (i = 0; i < n; i++) near[i] = Math.max(near[i], dot(K[i], K[pick])); for (i = 0; i < n; i++) if (near[i] < lo) { lo = near[i]; pick = i; } } return out; });
      var R = d.memo('R', [Q, v.M, F], function () {
        var qs = Q.slice(0, v.M), A = qs.map(function (q) { return softmax(K.map(function (k) { return BETA * dot(q, k); })); }), Z = A.map(function (a) { var r = new Array(64).fill(0); for (var i = 0; i < n; i++) { var x = F.X[i], w = a[i]; for (var k = 0; k < 64; k++) r[k] += w * x[k]; } return r; });
        var rec = K.map(function (k) { var w = softmax(qs.map(function (q) { return BETA * dot(q, k); })), r = F.m.slice(); Z.forEach(function (z, j) { for (var i = 0; i < 64; i++) r[i] += w[j] * z[i]; }); return r; }), e = 0; rec.forEach(function (r, i) { for (var k = 0; k < 64; k++) { var t = r[k] - F.m[k] - F.X[i][k]; e += t * t; } });
        return { A: A, im: unpatch(rec, F), e: Math.sqrt(e / n / 64) };
      });
      var j = Math.min(v.q, v.M) - 1, a = R.A[j], top = Math.max.apply(null, a), p = d.panels.a, hot = CV.cmap('heat');
      D.image(p.ctx, CV.rgb(v.R, v.R, function (x, y) { var c = hot(Math.sqrt(a[Math.floor(y / 8) * g + Math.floor(x / 8)] / top)), m = im.d[y * v.R + x]; return c.map(function (z) { return .72 * z + .28 * m; }); }), 0, 0, p.w, p.h); D.text(p.ctx, { en: 'query ' + (j + 1), zh: '查詢 ' + (j + 1) }, 8, 20, { bold: true, color: '#fff', halo: 'rgb(10 16 20 / .8)' });
      p = d.panels.b; var who = new Array(n).fill(0); for (var i = 0; i < n; i++) for (var q = 1; q < v.M; q++) if (R.A[q][i] > R.A[who[i]][i]) who[i] = q;
      D.image(p.ctx, CV.rgb(v.R, v.R, function (x, y) { var w = who[Math.floor(y / 8) * g + Math.floor(x / 8)], c = CV.hsv2rgb((w * 137.5) % 360, .6, .92), m = im.d[y * v.R + x]; return c.map(function (z) { return z * (.35 + .65 * m / 255); }); }), 0, 0, p.w, p.h);
      p = d.panels.c; D.image(p.ctx, R.im, 0, 0, p.w, p.h);
      var sep = function (z) { return String(z).replace(/\B(?=(\d{3})+$)/g, ','); }; d.out('N', String(n)); d.out('M', String(v.M)); d.out('e', CV.fix(R.e, 1)); d.out('c', sep((n + 32) * (n + 32)) + ' → ' + sep((v.M + 32) * (v.M + 32)));
    }
  });

  /* ───────────────────────────── 8. a scripted planner with real tools ───────────────────────────── */
  var SIDE = 160;
  function detect(im, fault) {   // threshold and connected components; the fault only changes the settings
    var t = fault === 'loose' ? 74 : fault === 'strict' ? 195 : CV.otsu(im).t, m = CV.threshold(fault === 'loose' ? CV.blur(im, 3) : im, t), q = CV.components(m, true), B = [], i;
    for (i = 0; i < q.labels.d.length; i++) { var l = q.labels.d[i]; if (!l) continue; var x = i % im.w, y = (i - x) / im.w, b = B[l] || (B[l] = { x0: x, y0: y, x1: x, y1: y, a: q.sizes[l] }); b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }
    return { mask: m, t: t, box: B.filter(function (b) { return b && b.a >= 60; }) };
  }
  function plan(v, W, S2) {   // fixed rules, written by hand: no language model
    var L = [], add = function (k, en, zh, view) { L.push({ k: k, t: { en: en, zh: zh }, view: view || 'photo' }); }, n = W.box.length, ar = W.box.map(function (b) { return b.a; }), mx = Math.max.apply(null, ar), mn = Math.min.apply(null, ar);
    if (v.q === 'where') { add('th', 'The question asks for a country. The tools are a detector, which also measures areas, and a calculator. Neither can answer it.', '問題問的是國家。可用工具有偵測器（也會量測面積）與計算機，都無法回答。'); add('an', 'I cannot answer this with my tools.', '以現有工具無法回答。'); return { L: L, ans: { en: 'declined', zh: '婉拒回答' }, truth: { en: 'not in the picture', zh: '影像中沒有此資訊' } }; }
    add('th', 'I cannot see the picture. I need the objects first.', '我看不到影像，必須先取得物體清單。'); add('ac', 'detector(image)', 'detector(image)', 'photo'); add('ob', n + ' objects, areas ' + ar.join(', ') + ' px.', n + ' 個物體，面積為 ' + ar.join('、') + ' px。', 'mask');
    if (v.chk) { add('ac', 'second_detector(image), to check the count', 'second_detector(image)，用來核對數量', 'mask'); add('ob', S2.box.length + ' objects.', S2.box.length + ' 個物體。', 'mask2'); if (S2.box.length !== n) { add('an', 'The two tools disagree (' + n + ' and ' + S2.box.length + '). I will not give a number.', '兩個工具的結果不一致（' + n + ' 與 ' + S2.box.length + '），因此不提供數字。', 'mask2'); return { L: L, ans: { en: 'flagged', zh: '標記為不一致' }, truth: v.q === 'count' ? '8' : '4.6' }; } }
    if (v.q === 'count') { add('an', 'There are ' + n + ' coins.', '共有 ' + n + ' 枚硬幣。', 'mask'); return { L: L, ans: String(n), truth: '8' }; }
    add('th', 'I need the largest and the smallest area, then a division.', '需要最大與最小面積，再做除法。', 'mask'); add('ac', 'calculator(' + mx + ' / ' + mn + ')', 'calculator(' + mx + ' / ' + mn + ')', 'mask'); add('ob', CV.fix(mx / mn, 1), CV.fix(mx / mn, 1), 'mask'); add('an', 'The largest coin has ' + CV.fix(mx / mn, 1) + ' times the area of the smallest.', '最大硬幣的面積是最小硬幣的 ' + CV.fix(mx / mn, 1) + ' 倍。', 'mask'); return { L: L, ans: CV.fix(mx / mn, 1), truth: '4.6' };
  }
  var KIND = { th: { en: 'Thought', zh: '思考' }, ac: { en: 'Action', zh: '動作' }, ob: { en: 'Observation', zh: '觀察' }, an: { en: 'Answer', zh: '回答' } };
  var toStart = function (d) { d.set('i', 1); };
  function run(d) { var im = d.memo('im', [], function () { return CV.test.coins(SIDE, SIDE); }), W = d.memo('W', [d.v.f], function () { return detect(im, d.v.f); }), S2 = d.memo('S2', [], function () { return detect(im, 'ok'); }); return { im: im, W: W, S2: S2, P: plan(d.v, W, S2) }; }
  reg('vlm-tools', {
    title: { en: 'Thought, action, observation (scripted planner)', zh: '思考、動作、觀察（腳本式規劃器）' },
    try: { en: 'Press Next until the answer appears. Then make the detector fail, press Next to the end again, and finally tick the check.', zh: '按「下一步」直到出現回答。接著讓偵測器出錯，再按到最後，最後勾選核對。' },
    observe: { en: 'The planner here is a list of hand-written rules, not a language model; the tools really compute on the picture. The planner sees only the text of the observation. When the detector is wrong, the wrong number travels through every later step and the answer sounds just as sure. (Even a working detector gives 4.7 instead of 4.6 for the ratio, because it counts whole pixels.) A second tool can reveal the conflict.', zh: '這裡的規劃器是手寫規則，不是語言模型；工具則確實在影像上計算。規劃器只看得到觀察結果的文字。偵測器出錯時，錯誤的數字會一路傳到後續步驟，而回答的語氣同樣肯定。（偵測器正常時，倍數也會是 4.7 而非 4.6，因為面積以整數像素計算。）第二個工具能揭露矛盾。' },
    panels: [
      { id: 'a', span: 3, spanM: 6, ratio: 1, label: { en: 'Picture that the user sent', zh: '使用者傳來的影像' }, caption: { en: 'What the user sees.', zh: '使用者看到的影像。' } },
      { id: 'b', span: 3, spanM: 6, ratio: 1, label: { en: 'Result of the current tool', zh: '目前工具的結果' }, caption: function (d) { return d.state.view === 'photo' ? { en: 'No tool result yet.', zh: '尚無工具結果。' } : { en: 'Regions found by the tool.', zh: '工具找到的區域。' }; } },
      { id: 'tr', span: 6, height: function () { return 4; }, label: { en: 'Trace of the planner', zh: '規劃器的執行紀錄' }, caption: function (d) { var o = { en: '', zh: '' }; ['en', 'zh'].forEach(function (l) { (d.state.trace || []).forEach(function (s) { o[l] += '<span style="display:block;margin-bottom:.35em"><b>' + KIND[s.k][l] + (l === 'en' ? '.' : '：') + '</b> ' + s.t[l] + '</span>'; }); }); return o; } }
    ],
    controls: [
      { id: 'q', type: 'select', label: { en: 'Question', zh: '問題' }, value: 'count', onChange: toStart, options: [{ value: 'count', label: { en: 'How many coins are there?', zh: '有幾枚硬幣？' } }, { value: 'ratio', label: { en: 'How much larger is the largest than the smallest?', zh: '最大的面積是最小的幾倍？' } }, { value: 'where', label: { en: 'Which country are they from?', zh: '這些硬幣來自哪個國家？' } }] },
      { id: 'f', type: 'select', label: { en: 'Detector', zh: '偵測器' }, value: 'ok', onChange: toStart, options: [{ value: 'ok', label: { en: 'works', zh: '正常' } }, { value: 'loose', label: { en: 'blurs and merges coins', zh: '模糊並黏合硬幣' } }, { value: 'strict', label: { en: 'misses darker coins', zh: '漏掉較暗的硬幣' } }] },
      { id: 'chk', type: 'checkbox', label: { en: 'Check the count with a second tool', zh: '以第二個工具核對數量' }, value: false, onChange: toStart },
      { id: 'i', type: 'range', label: { en: 'Step', zh: '步驟' }, min: 1, max: 9, step: 1, value: 1 },
      { id: 'nx', type: 'button', primary: true, label: { en: 'Next', zh: '下一步' }, onClick: function (d) { d.set('i', Math.min(run(d).P.L.length, d.v.i + 1)); } }
    ],
    readouts: [{ id: 's', label: { en: 'Step', zh: '步驟' } }, { id: 'a', label: { en: 'Answer', zh: '回答' } }, { id: 't', label: { en: 'Truth', zh: '正確答案' } }],
    draw: function (d) {
      var r = run(d), n = r.P.L.length, i = Math.min(d.v.i, n), cur = r.P.L[i - 1]; d.state.trace = r.P.L.slice(0, i); d.state.view = cur.view;
      var p = d.panels.a; D.image(p.ctx, r.im, 0, 0, p.w, p.h, { smooth: true });
      p = d.panels.b; var c = p.ctx; if (cur.view === 'photo') { c.fillStyle = d.colors.panel; c.fillRect(0, 0, p.w, p.h); D.text(c, '…', p.w / 2, p.h / 2, { align: 'center', size: 22, color: d.colors.ink3 }); }
      else { var W = cur.view === 'mask2' ? r.S2 : r.W, k = p.w / SIDE; D.image(c, CV.zip(r.im, W.mask, function (a, m) { return m ? .55 * a + 90 : .35 * a; }), 0, 0, p.w, p.h); W.box.forEach(function (b, j) { D.rect(c, b.x0 * k, b.y0 * k, (b.x1 - b.x0 + 1) * k, (b.y1 - b.y0 + 1) * k, MARK, 2); D.text(c, String(j + 1), (b.x0 + b.x1 + 1) / 2 * k, (b.y0 + b.y1 + 1) / 2 * k, { align: 'center', base: 'middle', bold: true, color: '#fff', halo: 'rgb(10 16 20 / .85)' }); }); }
      p = d.panels.tr; D.line(p.ctx, 0, 2, p.w * i / n, 2, d.colors.accent, 3);
      d.out('s', i + ' / ' + n); d.out('a', i === n ? r.P.ans : { en: 'not yet', zh: '尚未回答' }); d.out('t', r.P.truth);
    }
  });

  /* ───────────────────────────── 9. value maps and a path on a table ───────────────────────────── */
  var G2 = 72;
  function costToGo(cost, tx, ty) {   // fast marching: |∇T| = cost, the continuous version of Dijkstra's shortest path
    var n = G2 * G2, T = new Float64Array(n).fill(Infinity), done = new Uint8Array(n), H = [], s = ty * G2 + tx;
    var push = function (k, i) { var c = H.length; H.push([k, i]); while (c) { var u = (c - 1) >> 1; if (H[u][0] <= H[c][0]) break; var t = H[u]; H[u] = H[c]; H[c] = t; c = u; } };
    var pop = function () { var r = H[0], e = H.pop(); if (H.length) { H[0] = e; for (var c = 0; ;) { var l = 2 * c + 1, m = c; if (l < H.length && H[l][0] < H[m][0]) m = l; if (l + 1 < H.length && H[l + 1][0] < H[m][0]) m = l + 1; if (m === c) break; var t = H[m]; H[m] = H[c]; H[c] = t; c = m; } } return r; };
    var get = function (x, y) { return x < 0 || y < 0 || x >= G2 || y >= G2 ? Infinity : T[y * G2 + x]; };
    for (var b = -3; b <= 3; b++) for (var a = -3; a <= 3; a++) { var u = tx + a, w = ty + b; if (u >= 0 && w >= 0 && u < G2 && w < G2) { T[w * G2 + u] = Math.hypot(a, b) * cost.d[w * G2 + u]; push(T[w * G2 + u], w * G2 + u); } }
    T[s] = 0;
    while (H.length) {
      var i = pop()[1]; if (done[i]) continue; done[i] = 1; var x = i % G2, y = (i - x) / G2;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (q) { var u = x + q[0], w = y + q[1], j = w * G2 + u; if (u < 0 || w < 0 || u >= G2 || w >= G2 || done[j]) return; var p = Math.min(get(u - 1, w), get(u + 1, w)), r = Math.min(get(u, w - 1), get(u, w + 1)), c = cost.d[j], t = Math.abs(p - r) < c ? (p + r + Math.sqrt(2 * c * c - (p - r) * (p - r))) / 2 : Math.min(p, r) + c; if (t < T[j]) { T[j] = t; push(t, j); } });
    }
    return CV.img(G2, G2, function (x, y) { return T[y * G2 + x]; });
  }
  function descend(T, s, t) {   // follow the steepest descent of T from s to t
    var P = [s.slice()], x = s[0], y = s[1]; for (var k = 0; k < 1500 && Math.hypot(x - t[0], y - t[1]) > 1; k++) { var gx = CV.sample(T, x + .5, y) - CV.sample(T, x - .5, y), gy = CV.sample(T, x, y + .5) - CV.sample(T, x, y - .5), l = Math.hypot(gx, gy) || 1; x = CV.clamp(x - .4 * gx / l, 0, G2 - 1); y = CV.clamp(y - .4 * gy / l, 0, G2 - 1); P.push([x, y]); }
    P.push(t.slice()); return P;
  }
  reg('vlm-valuemap', {
    title: { en: 'From a sentence to a value map to a path', zh: '從一句話到價值圖，再到路徑' },
    try: { en: 'Set the weight of “watch out” to 0, then raise it. Afterwards drag the vase to another place on the table.', zh: '先把「小心」的權重設為 0，再逐步調高。接著把花瓶拖到桌面上的其他位置。' },
    observe: { en: 'With weight 0 the path runs straight through the place of the vase. A larger weight buys distance from the vase with a longer path. Nothing was trained for this scene: a new sentence only changes the maps, and the same search finds the path.', zh: '權重為 0 時，路徑會直接穿過花瓶所在的位置。權重越大，就以較長的路徑換取與花瓶的距離。這個場景不需要任何訓練：換一句話只會改變價值圖，搜尋方法不變。' },
    panels: [
      { id: 'a', span: 6, ratio: 1, label: { en: 'Avoidance map and path, seen from above', zh: '迴避圖與路徑（俯視）' }, caption: { en: 'Bright: places to avoid. Line: planned path.', zh: '越亮表示越應避開。線條為規劃的路徑。' } },
      { id: 'b', span: 6, ratio: 1, label: { en: 'Cost to reach the handle', zh: '到達把手的成本' }, caption: { en: 'Total cost from every place to the handle. The path follows the steepest descent.', zh: '從各位置到把手的總成本，路徑沿著成本下降最快的方向前進。' } }
    ],
    points: [{ id: 's', panel: 'a', x: .14, y: .72, bounds: [.03, .03, .97, .97], step: 1 / G2, color: 'c1', label: { en: 'Gripper', zh: '夾爪' } }, { id: 'v', panel: 'a', x: .5, y: .5, bounds: [.05, .05, .95, .95], step: 1 / G2, color: 'c4', label: { en: 'Vase', zh: '花瓶' } }, { id: 't', panel: 'a', x: .86, y: .3, bounds: [.03, .03, .97, .97], step: 1 / G2, color: 'c3', label: { en: 'Drawer handle', zh: '抽屜把手' } }],
    controls: [{ id: 'w', type: 'range', label: { en: 'Weight of “watch out for that vase”', zh: '「小心那個花瓶」的權重' }, min: 0, max: 10, step: .5, value: 4 }, { id: 'r', type: 'range', label: { en: 'Width of the avoidance zone', zh: '迴避範圍的寬度' }, min: 3, max: 20, step: 1, value: 10, unit: ' cm' }],
    readouts: [{ id: 'l', label: { en: 'Path length', zh: '路徑長度' } }, { id: 'q', label: { en: 'Straight-line distance', zh: '直線距離' } }, { id: 'c', label: { en: 'Closest approach to the vase centre', zh: '與花瓶中心的最近距離' } }],
    draw: function (d) {   // the table is 100 cm wide
      var u = 100 / G2, cell = function (p) { return [CV.clamp(Math.floor(p.x * G2), 0, G2 - 1), CV.clamp(Math.floor(p.y * G2), 0, G2 - 1)]; }, s = cell(d.pts.s), o = cell(d.pts.v), t = cell(d.pts.t), v = d.v;
      var av = CV.img(G2, G2, function (x, y) { var q = Math.hypot(x - o[0], y - o[1]) * u; return Math.exp(-q * q / 2 / v.r / v.r); }), E = d.memo('E', [s.join(), o.join(), t.join(), v.w, v.r], function () { return costToGo(CV.map(av, function (z) { return 1 + v.w * z; }), t[0], t[1]); }), path = descend(E, s, t), len = 0, close = 1e9;
      path.forEach(function (a, j) { if (j) len += Math.hypot(a[0] - path[j - 1][0], a[1] - path[j - 1][1]) * u; close = Math.min(close, Math.hypot(a[0] - o[0], a[1] - o[1]) * u); });
      var mx = CV.stats(E).max;
      [['a', av, { min: 0, max: 1.05, cmap: 'heat', smooth: true }], ['b', CV.map(E, function (z) { return -z; }), { min: -mx, max: 0, cmap: 'heat', smooth: true }]].forEach(function (q) {
        var p = d.panels[q[0]], c = p.ctx, k = p.w / G2; D.image(c, q[1], 0, 0, p.w, p.h, q[2]);
        [[5.5, 'rgb(10 16 20 / .8)'], [2.8, MARK]].forEach(function (z) { c.beginPath(); path.forEach(function (a, j) { j ? c.lineTo((a[0] + .5) * k, (a[1] + .5) * k) : c.moveTo((a[0] + .5) * k, (a[1] + .5) * k); }); c.lineWidth = z[0]; c.strokeStyle = z[1]; c.lineJoin = 'round'; c.stroke(); });
        [[s, { en: 'gripper', zh: '夾爪' }], [o, { en: 'vase', zh: '花瓶' }], [t, { en: 'handle', zh: '把手' }]].forEach(function (z) { var X = (z[0][0] + .5) * k, Y = (z[0][1] + .5) * k; if (q[0] === 'b') D.dot(c, X, Y, 5, '#fff'); D.text(c, z[1], CV.clamp(X, 32, p.w - 32), Y + (Y > p.h - 40 ? -20 : 30), { align: 'center', bold: true, color: '#fff', halo: 'rgb(10 16 20 / .85)' }); });
      });
      d.out('l', CV.fix(len, 0) + ' cm'); d.out('q', CV.fix(Math.hypot(s[0] - t[0], s[1] - t[1]) * u, 0) + ' cm'); d.out('c', CV.fix(close, 0) + ' cm');
    }
  });
})();
