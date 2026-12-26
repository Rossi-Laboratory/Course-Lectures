/* HW4, sofa components: interactive figures on a procedurally drawn toy sofa.
   Everything is computed here when the reader moves a control; nothing is precomputed. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register;
  var NAMES = [{ en: 'background', zh: '背景' }, { en: 'cushion', zh: '椅墊' }, { en: 'armrest', zh: '扶手' }, { en: 'leg', zh: '椅腳' }, { en: 'seat base', zh: '椅座' }, { en: 'backrest', zh: '椅背' }];
  var PAL = [[255, 255, 255], [60, 180, 90], [110, 40, 40], [50, 10, 70], [180, 200, 60], [100, 100, 100]];
  var DEALT = [PAL[0], PAL[1], PAL[2], PAL[5], PAL[4], PAL[3]];          // leg and backrest colours exchanged
  var css = function (c) { return CV.css(c); };

  /* ───────────────────────────── the toy sofa: exact class of every point ───────────────────────────── */
  function round(x, y, x0, y0, x1, y1, r) { var a = Math.max(x0 + r - x, x - x1 + r, 0), b = Math.max(y0 + r - y, y - y1 + r, 0); return x >= x0 && x <= x1 && y >= y0 && y <= y1 && a * a + b * b <= r * r; }
  var BASE = { cx: .5, hw: .37, arm: .12, armTop: .42, backTop: .13, seatTop: .56, seatBot: .69, bot: .8, leg: .13, cushion: .11, cu: .06, fabric: [196, 122, 74] };
  var KINDS = { chair: {}, plain: { cushion: 0, fabric: [70, 118, 150], backTop: .2 }, stool: { stool: true, fabric: [205, 128, 60] } };
  function geo(over) { var g = {}, k; for (k in BASE) g[k] = BASE[k]; for (k in over) g[k] = over[k]; return g; }
  function part(g, x, y) {
    var u = x - g.cx, a = Math.abs(u), i = g.hw - g.arm, t;
    if (g.stool) {
      if (round(x, y, .2, .34, .8, .6, .09)) return 4;
      t = (y - .58) / .32; return t >= 0 && t <= 1 && (Math.abs(a - .2 - .09 * t) < .03 - .01 * t || a < .022 - .006 * t) ? 3 : 0;
    }
    if (a > i && round(a, y, i, g.armTop, g.hw, g.bot, .05) || round(x, y, g.cx - g.hw, g.seatBot, g.cx + g.hw, g.bot, .03)) return 2;
    if (a <= i && y >= g.seatTop && y <= g.seatBot) return 4;
    if (g.cushion) { var X = u - g.cu, Y = y - g.seatTop + g.cushion * 1.02, c = .978, s = .208, p = c * X + s * Y, q = c * Y - s * X; if (round(p, q, -g.cushion, -g.cushion, g.cushion, g.cushion, .03) && y < g.seatTop) return 1; }
    if (round(x, y, g.cx - i - .01, g.backTop, g.cx + i + .01, g.seatTop + .1, .06) && y < g.seatTop) return 5;
    t = (y - g.bot) / g.leg; return t >= 0 && t <= 1 && Math.abs(a - g.hw + .07 - .015 * t) < .026 - .01 * t ? 3 : 0;
  }
  function labels(g, n) { var L = new Uint8Array(n * n); for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) L[y * n + x] = part(g, (x + .5) / n, (y + .5) / n); return L; }
  /* fabric with a different shade on every part, 2 × 2 samples per pixel */
  var SHADE = [0, 1.18, .82, .34, 1.06, .95];
  function photo(g, n) {
    return CV.rgb(n, n, function (px, py) {
      var o = [0, 0, 0]; for (var k = 0; k < 4; k++) { var x = (px + .25 + .5 * (k & 1)) / n, y = (py + .25 + .5 * (k >> 1)) / n, c = part(g, x, y), s = c ? SHADE[c] * (1.08 - .22 * y) * (c === 3 ? 1 : 1 + .035 * Math.sin(150 * x) * Math.sin(150 * y)) : 0; for (var j = 0; j < 3; j++) o[j] += c ? Math.min(255, g.fabric[j] * s) / 4 : 63.75; } return o;
    });
  }
  function paint(L, n, pal, only) { return CV.rgb(n, n, function (x, y) { var c = L[y * n + x]; return only != null && c !== only ? pal[c].map(function (v) { return 255 - .22 * (255 - v); }) : pal[c]; }); }
  function closest(pal, r, g, b) { var m = 0, e = Infinity; pal.forEach(function (q, i) { var z = (q[0] - r) * (q[0] - r) + (q[1] - g) * (q[1] - g) + (q[2] - b) * (q[2] - b); if (z < e) { e = z; m = i; } }); return m; }
  function frame(p, d) { p.ctx.strokeStyle = d.colors.ruleStrong; p.ctx.lineWidth = 1; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1); }
  function count(L) { var h = [0, 0, 0, 0, 0, 0]; L.forEach(function (c) { h[c]++; }); return h; }
  function pct(v, k) { return CV.fix(100 * v, k == null ? 1 : k) + '%'; }
  /* horizontal bars, one per class; value null means "does not exist" */
  function bars(p, d, rows, lim) {
    var L = 86, R = p.w - 56, h = p.h / rows.length;
    rows.forEach(function (r, i) {
      var y = i * h + h * .22, H = Math.min(26, h * .56), w = r.v == null ? 0 : Math.max(0, (R - L) * r.v / lim); p.ctx.fillStyle = d.colors.panel2 || d.colors.panel; p.ctx.fillRect(L, y, R - L, H);
      p.ctx.fillStyle = css(r.color); p.ctx.fillRect(L, y, w, H); p.ctx.strokeStyle = d.colors.ink3; p.ctx.lineWidth = 1; p.ctx.strokeRect(L + .5, y + .5, R - L - 1, H - 1);
      D.text(p.ctx, r.name, L - 8, y + H / 2, { align: 'right', base: 'middle', size: 13, bold: r.on }); D.text(p.ctx, r.v == null ? { en: 'none', zh: '無' } : r.text, R + 7, y + H / 2, { base: 'middle', size: 13, bold: r.on });
    });
  }
  var SOFAS = [{ value: 'chair', label: { en: 'Armchair with a cushion', zh: '有椅墊的單人沙發' } }, { value: 'plain', label: { en: 'Armchair without a cushion', zh: '沒有椅墊的單人沙發' } }, { value: 'stool', label: { en: 'Stool: seat and legs only', zh: '圓凳：只有椅座與椅腳' } }];

  /* ───────────────────────────── 1. parts and class shares ───────────────────────────── */
  var N = 160;
  reg('sofa-parts', {
    title: { en: 'One sofa, six classes', zh: '一張沙發，六個類別' },
    try: { en: 'Choose each part in turn and compare its share of the picture. Then switch the middle panel to class indices.', zh: '依序選擇每個部件，比較它們占畫面的比例。接著把中間的圖切換為類別編號。' },
    observe: { en: 'Background is the largest class and the legs are the smallest one present. A prediction that says “background” everywhere is right on every background pixel and useless for every part. The index map, stored as grey values 0 to 5, looks black although it is correct.', zh: '背景是最大的類別，椅腳則是畫面中最小的類別。把所有像素都預測為「背景」時，背景像素全對，但對每個部件都毫無用處。編號圖以灰階 0 到 5 儲存，看起來一片黑，內容卻是正確的。' },
    panels: [
      { id: 'im', span: 4, ratio: 1, label: { en: 'Toy sofa picture', zh: '示意沙發影像' }, caption: { en: 'Input. The chosen part is outlined.', zh: '輸入影像。所選部件以外框標示。' } },
      { id: 'mk', span: 4, ratio: 1, label: { en: 'Class map', zh: '類別圖' }, caption: function (d) { return d.v.view === 'idx' ? { en: 'Class indices 0 to 5, shown as grey values 0 to 5.', zh: '類別編號 0 到 5，直接以灰階值 0 到 5 顯示。' } : { en: 'Colour mask in the assignment colours.', zh: '以作業指定顏色繪製的彩色遮罩。' }; } },
      { id: 'bar', span: 4, ratio: 1, label: { en: 'Share of all pixels for each class', zh: '各類別占全部像素的比例' }, caption: { en: 'Share of all pixels.', zh: '占全部像素的比例。' } }
    ],
    controls: [
      { id: 'sofa', type: 'select', label: { en: 'Picture', zh: '影像' }, value: 'chair', options: SOFAS },
      { id: 'c', type: 'select', label: { en: 'Part', zh: '部件' }, value: 3, options: [1, 2, 3, 4, 5, 0].map(function (i) { return { value: i, label: NAMES[i] }; }) },
      { id: 'view', type: 'select', label: { en: 'Middle panel shows', zh: '中間的圖顯示' }, value: 'col', options: [{ value: 'col', label: { en: 'Colour mask', zh: '彩色遮罩' } }, { value: 'idx', label: { en: 'Class indices', zh: '類別編號' } }] }
    ],
    readouts: [{ id: 'rgb', label: { en: 'Colour in the mask', zh: '遮罩顏色' } }, { id: 'n', label: { en: 'Pixels', zh: '像素數' } }, { id: 's', label: { en: 'Share of the picture', zh: '占畫面比例' } }, { id: 'q', label: { en: 'Pixel accuracy of “all background”', zh: '「全部預測為背景」的像素準確率' } }],
    draw: function (d) {
      var v = d.v, g = geo(KINDS[v.sofa]), L = d.memo('L', [v.sofa], function () { return labels(g, N); }), im = d.memo('im', [v.sofa], function () { return photo(g, N); }), h = count(L), p = d.panels.im, k = p.w / N, x, y;
      D.image(p.ctx, im, 0, 0, p.w, p.h, { smooth: true });
      ['rgb(10 16 20 / .85)', 'rgb(255 210 63)'].forEach(function (col, m) { p.ctx.strokeStyle = col; p.ctx.lineWidth = m ? 2 : 4; p.ctx.beginPath(); for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var a = L[y * N + x] === v.c; if (x + 1 < N && a !== (L[y * N + x + 1] === v.c)) { p.ctx.moveTo((x + 1) * k, y * k); p.ctx.lineTo((x + 1) * k, (y + 1) * k); } if (y + 1 < N && a !== (L[(y + 1) * N + x] === v.c)) { p.ctx.moveTo(x * k, (y + 1) * k); p.ctx.lineTo((x + 1) * k, (y + 1) * k); } } p.ctx.stroke(); }); frame(p, d);
      p = d.panels.mk; if (v.view === 'idx') D.image(p.ctx, CV.img(N, N, function (x, y) { return L[y * N + x]; }), 0, 0, p.w, p.h); else D.image(p.ctx, paint(L, N, PAL, v.c), 0, 0, p.w, p.h); frame(p, d);
      bars(d.panels.bar, d, [0, 1, 2, 3, 4, 5].map(function (i) { return { name: NAMES[i], color: PAL[i], v: h[i] ? h[i] / N / N : null, text: pct(h[i] / N / N), on: i === v.c }; }), .7);
      d.out('rgb', PAL[v.c].join(', ')); d.out('n', String(h[v.c])); d.out('s', h[v.c] ? pct(h[v.c] / N / N) : { en: 'not in this picture', zh: '此影像中沒有' }); d.out('q', pct(h[0] / N / N));
    }
  });

  /* ───────────────────────────── 2. resizing a colour mask ───────────────────────────── */
  reg('sofa-resize', {
    title: { en: 'What resizing does to a colour mask', zh: '縮放對彩色遮罩的影響' },
    try: { en: 'Switch the interpolation to nearest neighbour and back. Then change the size.', zh: '把內插方式切換為最近鄰，再切回來。接著改變大小。' },
    observe: { en: 'Nearest neighbour never creates a new colour. Bilinear interpolation blends the colours on every boundary. If each blended pixel is then given the class with the closest colour, some of them become a class that none of the pixels involved had: a mix of white with leg purple or armrest red can lie closest to backrest grey or to seat yellow, so thin false lines of these two parts appear along the legs and the armrests.', zh: '最近鄰不會產生新顏色。雙線性內插則會在每條邊界上混合顏色。若再把混合後的像素歸到顏色最接近的類別，有些像素會變成參與混合的像素都不具有的類別：白色與椅腳紫色或扶手暗紅色混合後，可能最接近椅背的灰色或椅座的黃色，因此椅腳與扶手邊緣會出現這兩個部件的細線。' },
    panels: [
      { id: 'a', span: 4, ratio: 1, label: { en: 'Resized colour mask', zh: '縮放後的彩色遮罩' }, caption: { en: 'Resized mask. The square marks the enlarged part.', zh: '縮放後的遮罩。方框標示放大的範圍。' } },
      { id: 'b', span: 4, ratio: 1, label: { en: 'Enlarged leg in the resized mask', zh: '縮放後遮罩中放大的椅腳' }, caption: { en: 'Colours after resizing.', zh: '縮放後的顏色。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'The same area after choosing the closest class colour', zh: '同一範圍歸到最接近類別顏色後的結果' }, caption: { en: 'Class with the closest colour. Framed: a class that none of the blended pixels had.', zh: '顏色最接近的類別。加框者：參與混合的像素都不屬於這個類別。' } }
    ],
    controls: [
      { id: 'm', type: 'select', label: { en: 'Interpolation', zh: '內插方式' }, value: 'bilinear', options: [{ value: 'bilinear', label: { en: 'Bilinear', zh: '雙線性' } }, { value: 'nearest', label: { en: 'Nearest neighbour', zh: '最近鄰' } }] },
      { id: 'n', type: 'range', label: { en: 'New size (original: 160 × 160)', zh: '新的大小（原圖 160 × 160）' }, min: 60, max: 240, step: 4, value: 128, format: function (n) { return n + ' × ' + n; } }
    ],
    readouts: [{ id: 'k', label: { en: 'Different colours in the mask', zh: '遮罩中的顏色種類' } }, { id: 's', label: { en: 'Pixels outside the palette', zh: '不屬於指定顏色的像素' } }, { id: 'f', label: { en: 'Pixels with an invented class', zh: '憑空出現類別的像素' } }],
    draw: function (d) {
      var v = d.v, n = v.n, L = d.memo('L', [], function () { return labels(geo({}), N); }), src = d.memo('src', [], function () { return paint(L, N, PAL); });
      var R = d.memo('R', [v.m, n], function () {
        var im = CV.resize(src, n, n, v.m), C = new Uint8Array(n * n), bad = new Uint8Array(n * n), seen = {}, stray = 0, f = 0, i, own = {}; PAL.forEach(function (c) { own[c.join()] = 1; });
        for (i = 0; i < n * n; i++) {
          var q = [Math.round(im.r[i]), Math.round(im.g[i]), Math.round(im.b[i])], key = q.join(); seen[key] = 1; if (!own[key]) stray++; C[i] = closest(PAL, q[0], q[1], q[2]);
          var X = ((i % n) + .5) * N / n - .5, Y = (Math.floor(i / n) + .5) * N / n - .5, ok = false; for (var k = 0; k < 4; k++) if (L[CV.clamp(Math.floor(Y) + (k >> 1), 0, N - 1) * N + CV.clamp(Math.floor(X) + (k & 1), 0, N - 1)] === C[i]) ok = true; if (!ok) { bad[i] = 1; f++; }
        }
        return { im: im, C: C, bad: bad, k: Object.keys(seen).length, stray: stray, f: f };
      });
      var p = d.panels.a, s = Math.max(10, Math.round(n * .15)), x0 = Math.round(n * .125), y0 = Math.round(n * .76); D.image(p.ctx, R.im, 0, 0, p.w, p.h); D.rect(p.ctx, x0 / n * p.w, y0 / n * p.h, s / n * p.w, s / n * p.h, 'rgb(255 210 63)', 2.5); frame(p, d);
      var crop = function (f) { return CV.rgb(s, s, function (x, y) { return f((y0 + y) * n + x0 + x); }); };
      p = d.panels.b; D.image(p.ctx, crop(function (i) { return [R.im.r[i], R.im.g[i], R.im.b[i]]; }), 0, 0, p.w, p.h); frame(p, d);
      p = d.panels.c; D.image(p.ctx, crop(function (i) { return PAL[R.C[i]]; }), 0, 0, p.w, p.h); var z = p.w / s; for (var y = 0; y < s; y++) for (var x = 0; x < s; x++) if (R.bad[(y0 + y) * n + x0 + x]) { p.ctx.strokeStyle = 'rgb(255 120 0)'; p.ctx.lineWidth = 2; p.ctx.strokeRect(x * z + 1.5, y * z + 1.5, z - 3, z - 3); } frame(p, d);
      d.out('k', String(R.k)); d.out('s', R.stray + ' (' + pct(R.stray / n / n) + ')'); d.out('f', String(R.f));
    }
  });

  /* ───────────────────────────── 3. two scores for one mistake ───────────────────────────── */
  var M = 128;
  function compare(P, G) { var I = [0, 0, 0, 0, 0, 0], U = [0, 0, 0, 0, 0, 0], ok = 0; for (var i = 0; i < G.length; i++) { if (P[i] === G[i]) { I[G[i]]++; U[G[i]]++; ok++; } else { U[P[i]]++; U[G[i]]++; } } return { iou: U.map(function (u, c) { return u ? I[c] / u : null; }), acc: ok / G.length }; }
  function decibel(A, B) { var s = 0, n = A.r.length; for (var i = 0; i < n; i++) s += Math.pow(A.r[i] - B.r[i], 2) + Math.pow(A.g[i] - B.g[i], 2) + Math.pow(A.b[i] - B.b[i], 2); return s ? 10 * Math.log10(65025 * 3 * n / s) : Infinity; }
  reg('sofa-metrics', {
    title: { en: 'The same mistake, two scores', zh: '同一個錯誤，兩種分數' },
    try: { en: 'Keep the mistake “cushion called backrest” and change only the colour table. Then compare “cushion called background” and “one leg missing”. Finally choose the stool with no mistake and change the rule for absent classes.', zh: '先維持「椅墊誤判為椅背」，只改變顏色表。接著比較「椅墊誤判為背景」與「少一隻椅腳」。最後選擇圓凳、不加任何錯誤，再改變缺席類別的處理規則。' },
    observe: { en: 'For “cushion called backrest”, the other colour table lowers PSNR by more than 5 dB and leaves every IoU alone. Calling the cushion background gives a better mean IoU than calling it backrest, and yet a much worse PSNR. In the armchair, losing one of two legs halves the leg IoU while 99.4% of the pixels stay correct. For the stool, the mean of a perfect prediction depends on the rule you chose.', zh: '在「椅墊誤判為椅背」時，換成另一個顏色表會讓 PSNR 下降超過 5 dB，所有 IoU 則完全不變。把椅墊誤判為背景，平均 IoU 比誤判為椅背好，PSNR 卻差很多。單人沙發的兩隻椅腳少了一隻時，椅腳 IoU 減半，但仍有 99.4% 的像素正確。對圓凳而言，即使預測完全正確，平均值也取決於你選的規則。' },
    panels: [
      { id: 'g', span: 4, spanM: 6, ratio: 1, label: { en: 'Ground truth', zh: '標準答案' }, caption: { en: 'Ground truth.', zh: '標準答案（GT）。' } },
      { id: 'p', span: 4, spanM: 6, ratio: 1, label: { en: 'Prediction as saved', zh: '儲存的預測結果' }, caption: { en: 'Prediction, as saved to the file.', zh: '儲存成檔案的預測。' } },
      { id: 'b', span: 4, height: function (w) { return Math.min(w, 300); }, label: { en: 'IoU of the five parts', zh: '五個部件的 IoU' }, caption: { en: 'IoU of each part.', zh: '各部件的 IoU。' } }
    ],
    controls: [
      { id: 'sofa', type: 'select', label: { en: 'Picture', zh: '影像' }, value: 'chair', options: SOFAS },
      { id: 'e', type: 'select', label: { en: 'Mistake', zh: '錯誤' }, value: 'back', options: [{ value: 'none', label: { en: 'None', zh: '沒有錯誤' } }, { value: 'back', label: { en: 'Cushion called backrest', zh: '椅墊誤判為椅背' } }, { value: 'bg', label: { en: 'Cushion called background', zh: '椅墊誤判為背景' } }, { value: 'leg', label: { en: 'One leg missing', zh: '少一隻椅腳' } }, { value: 'shift', label: { en: 'Everything shifted right', zh: '整體向右偏移' } }, { value: 'bgr', label: { en: 'Red and blue exchanged when saving', zh: '儲存時紅藍通道對調' } }] },
      { id: 's', type: 'range', label: { en: 'Shift, for the shifted case (picture is 128 px wide)', zh: '偏移量，僅用於偏移（影像寬 128 px）' }, min: 1, max: 10, step: 1, value: 2, unit: ' px' },
      { id: 'pal', type: 'select', label: { en: 'Colour table for both pictures', zh: '兩張圖共用的顏色表' }, value: 'hw', options: [{ value: 'hw', label: { en: 'As in the assignment', zh: '與作業相同' } }, { value: 'x', label: { en: 'Leg and backrest colours exchanged', zh: '椅腳與椅背的顏色互換' } }] },
      { id: 'abs', type: 'select', label: { en: 'A part absent from both pictures', zh: '兩張圖中都沒有的部件' }, value: 'skip', options: [{ value: 'skip', label: { en: 'is left out of the mean', zh: '不列入平均' } }, { value: 'zero', label: { en: 'counts as 0', zh: '以 0 計' } }, { value: 'one', label: { en: 'counts as 1', zh: '以 1 計' } }] }
    ],
    readouts: [{ id: 'm', label: { en: 'Mean IoU of the parts', zh: '部件平均 IoU' } }, { id: 'l', label: { en: 'Leg IoU', zh: '椅腳 IoU' } }, { id: 'db', label: { en: 'PSNR', zh: 'PSNR 值' } }, { id: 'a', label: { en: 'Pixel accuracy', zh: '像素準確率' } }],
    draw: function (d) {
      var v = d.v, pal = v.pal === 'hw' ? PAL : DEALT, G = d.memo('G', [v.sofa], function () { return labels(geo(KINDS[v.sofa]), M); }), A = d.memo('A', [G, pal], function () { return paint(G, M, pal); });
      var S = d.memo('S', [G, v.e, v.s, pal], function () {
        var P = Uint8Array.from(G, function (c, i) { var x = i % M; if (v.e === 'back' && c === 1) return 5; if (v.e === 'bg' && c === 1) return 0; if (v.e === 'leg' && c === 3 && x > M * .55) return 0; if (v.e === 'shift') return x >= v.s ? G[i - v.s] : 0; return c; }), B = paint(P, M, pal);
        if (v.e === 'bgr') { B = { w: M, h: M, r: B.b, g: B.g, b: B.r }; P = P.map(function (_, i) { return closest(pal, B.r[i], B.g[i], B.b[i]); }); }   // the file is read back with the correct table
        return { B: B, s: compare(P, G), db: decibel(A, B) };
      });
      D.image(d.panels.g.ctx, A, 0, 0, d.panels.g.w, d.panels.g.h); frame(d.panels.g, d); D.image(d.panels.p.ctx, S.B, 0, 0, d.panels.p.w, d.panels.p.h); frame(d.panels.p, d);
      var five = [1, 2, 3, 4, 5].map(function (c) { return S.s.iou[c]; }); bars(d.panels.b, d, five.map(function (z, i) { return { name: NAMES[i + 1], color: pal[i + 1], v: z, text: z == null ? '' : pct(z, z === 1 ? 0 : 1) }; }), 1);
      var use = five.map(function (z) { return z == null ? { skip: null, zero: 0, one: 1 }[v.abs] : z; }).filter(function (z) { return z != null; });
      d.out('m', pct(use.reduce(function (a, b) { return a + b; }, 0) / use.length)); d.out('l', pct(five[2])); d.out('db', S.db === Infinity ? { en: 'infinite', zh: '無限大' } : CV.fix(S.db, 2) + ' dB'); d.out('a', pct(S.s.acc));
    }
  });

  /* ───────────────────────────── 4. a real, very small training run ─────────────────────────────
     Per-pixel softmax regression on position and colour features of 32 × 32 toy sofas. Not a segmentation network. */
  var T = 32, K = 6, GR = 9, F = GR * GR + 4, EP = 200;
  var POS = (function () { var a = new Float32Array(T * T * GR * GR); for (var i = 0; i < T * T; i++) for (var j = 0; j < GR * GR; j++) { var x = ((i % T) + .5) / T - (j % GR) / (GR - 1), y = (Math.floor(i / T) + .5) / T - Math.floor(j / GR) / (GR - 1); var z = Math.exp(-(x * x + y * y) / 2 / .085 / .085); a[i * GR * GR + j] = z < .01 ? 0 : z; } return a; })();
  var USE = []; for (var i0 = 0; i0 < T * T; i0++) { var u0 = []; for (var j0 = 0; j0 < F; j0++) if (j0 >= GR * GR || POS[i0 * GR * GR + j0]) u0.push(j0); USE.push(u0); }   // features that are not zero at each pixel
  function sample(r) {
    var g = geo({ cx: .5 + r.range(-.07, .07), hw: r.range(.28, .42), arm: r.range(.08, .14), armTop: r.range(.36, .5), backTop: r.range(.08, .26), leg: r.range(.08, .17), cushion: r() < .5 ? r.range(.08, .12) : 0, cu: r.range(-.08, .08), fabric: [r.range(60, 230), r.range(60, 210), r.range(50, 210)] });
    var im = photo(g, T), L = labels(g, T), X = new Float32Array(T * T * F); for (var i = 0; i < T * T; i++) { X.set(POS.subarray(i * GR * GR, (i + 1) * GR * GR), i * F); X[i * F + F - 4] = im.r[i] / 128 - 1; X[i * F + F - 3] = im.g[i] / 128 - 1; X[i * F + F - 2] = im.b[i] / 128 - 1; X[i * F + F - 1] = 1; }
    return { im: im, L: L, X: X };
  }
  var pool = null; function data() { if (!pool) { var r = CV.rng(11); pool = { tr: [], va: [] }; var i; for (i = 0; i < 12; i++) pool.tr.push(sample(r)); for (i = 0; i < 8; i++) pool.va.push(sample(r)); } return pool; }
  function forward(s, W, prob, i) { var m = -Infinity, z = 0, c, j, b = i * F, u = USE[i], n = u.length; for (c = 0; c < K; c++) { var q = 0; for (j = 0; j < n; j++) q += W[c * F + u[j]] * s.X[b + u[j]]; prob[c] = q; if (q > m) m = q; } for (c = 0; c < K; c++) { prob[c] = Math.exp(prob[c] - m); z += prob[c]; } for (c = 0; c < K; c++) prob[c] /= z; }
  function test(set, W) { var pr = new Float64Array(K), loss = 0, P = new Uint8Array(set.length * T * T), G = new Uint8Array(P.length); set.forEach(function (s, k) { for (var i = 0; i < T * T; i++) { forward(s, W, pr, i); loss -= Math.log(pr[s.L[i]] + 1e-12); var b = 0; for (var c = 1; c < K; c++) if (pr[c] > pr[b]) b = c; P[k * T * T + i] = b; G[k * T * T + i] = s.L[i]; } }); var all = compare(P, G).iou, q = all.slice(1).filter(function (z) { return z != null; }); return { loss: loss / P.length, miou: q.reduce(function (a, b) { return a + b; }, 0) / q.length, leg: all[3] || 0 }; }
  function begin(d) { d.state.run = { W: new Float64Array(K * F), a: new Float64Array(K * F), b: new Float64Array(K * F), t: 0, tr: [], va: [], mi: [], lg: [], keep: [] }; note(d); }
  function note(d) { var r = d.state.run, D0 = data(), a = test(D0.tr.slice(0, d.v.n), r.W), b = test(D0.va, r.W); r.tr.push(a.loss); r.va.push(b.loss); r.mi.push(b.miou); r.lg.push(b.leg); r.keep.push(r.W.slice()); }
  function epoch(d) {
    var r = d.state.run, set = data().tr.slice(0, d.v.n), G = new Float64Array(K * F), pr = new Float64Array(K), h = [0, 0, 0, 0, 0, 0], sw = 0, i, c, j; if (r.t >= EP) return false;
    set.forEach(function (s) { s.L.forEach(function (q) { h[q]++; }); }); var w = h.map(function (z) { return d.v.w === 'eq' || !z ? 1 : 1 / z; }); h.forEach(function (z, c) { sw += z * w[c]; });
    set.forEach(function (s) { for (i = 0; i < T * T; i++) { forward(s, r.W, pr, i); var y = s.L[i], b = i * F, u = USE[i]; for (c = 0; c < K; c++) { var e = (pr[c] - (c === y ? 1 : 0)) * w[y] / sw; if (Math.abs(e) > 1e-9) for (j = 0; j < u.length; j++) G[c * F + u[j]] += e * s.X[b + u[j]]; } } });
    r.t++; for (i = 0; i < G.length; i++) { r.a[i] = .9 * r.a[i] + .1 * G[i]; r.b[i] = .999 * r.b[i] + .001 * G[i] * G[i]; r.W[i] -= .15 * r.a[i] / (1 - Math.pow(.9, r.t)) / (Math.sqrt(r.b[i] / (1 - Math.pow(.999, r.t))) + 1e-8); }
    note(d); d.v.ep = r.t; d._sync.forEach(function (f) { f(); }); return r.t < EP;
  }
  function restart(d) { d.stop(); d.state.run = null; d.v.ep = 0; d._sync.forEach(function (f) { f(); }); }
  reg('sofa-train', {
    title: { en: 'Train a toy model and choose a checkpoint', zh: '訓練玩具模型並挑選檢查點' },
    try: { en: 'Press Train and let it reach epoch 200. Move the epoch slider back to the lowest validation loss. Then train again with 12 sofas, and once more with weighted classes.', zh: '按下「訓練」，讓它跑到第 200 個 epoch。把 epoch 滑桿移回驗證損失最低的位置。接著改用 12 張沙發重新訓練，再試一次加上類別權重。' },
    observe: { en: 'With 2 sofas the training loss keeps falling, while the validation loss is lowest near epoch 27 and then rises. With 12 sofas it still falls at the end, and the IoU is higher. After 10 epochs without weights no leg has been found; with weighted classes the leg IoU is already about 40%.', zh: '只有 2 張沙發時，訓練損失持續下降，驗證損失則在第 27 個 epoch 附近最低，之後上升。使用 12 張時，驗證損失到最後仍在下降，IoU 也較高。沒有加權時，訓練 10 個 epoch 後仍找不到任何椅腳；加上類別權重後，椅腳 IoU 已達約 40%。' },
    panels: [
      { id: 'l', span: 6, ratio: .62, label: { en: 'Training and validation loss', zh: '訓練與驗證損失' }, caption: { en: 'Mean cross-entropy without class weights. Dashed: the epoch shown.', zh: '未加權的平均交叉熵。虛線：目前顯示的 epoch。' } },
      { id: 'm', span: 6, ratio: .62, label: { en: 'Validation IoU', zh: '驗證 IoU' }, caption: { en: 'IoU on the 8 validation sofas, pixels pooled.', zh: '8 張驗證沙發的 IoU，像素合併計算。' } },
      { id: 'v', span: 12, height: function (w) { return Math.round(Math.min(w, 660) * .37); }, label: { en: 'Input, output and ground truth of a validation sofa', zh: '一張驗證沙發的輸入、輸出與標準答案' }, caption: { en: 'One validation sofa at the epoch shown: input, output, ground truth (32 × 32 pixels).', zh: '一張驗證沙發在該 epoch 的輸入、輸出與標準答案（32 × 32 像素）。' } }
    ],
    controls: [
      { id: 'n', type: 'select', label: { en: 'Training sofas', zh: '訓練用沙發數' }, value: 2, options: [{ value: 2, label: '2' }, { value: 4, label: '4' }, { value: 12, label: '12' }], onChange: restart },
      { id: 'w', type: 'select', label: { en: 'Loss', zh: '損失函數' }, value: 'eq', options: [{ value: 'eq', label: { en: 'Every pixel counts the same', zh: '每個像素權重相同' } }, { value: 'inv', label: { en: 'Every class counts the same', zh: '每個類別權重相同' } }], onChange: restart },
      { id: 'ep', type: 'range', label: { en: 'Epoch shown', zh: '顯示的 epoch' }, min: 0, max: EP, step: 1, value: 0, onChange: function (d) { d.stop(); var t = d.state.run ? d.state.run.t : 0; if (d.v.ep > t) { d.v.ep = t; d._sync.forEach(function (f) { f(); }); } } },
      { id: 'k', type: 'range', label: { en: 'Validation sofa', zh: '驗證沙發' }, min: 1, max: 8, step: 1, value: 1 },
      { id: 'go', type: 'button', primary: true, label: { en: 'Train / pause', zh: '訓練／暫停' }, onClick: function (d) { if (d.running()) return d.stop(); if (!d.state.run) begin(d); d.every(40, epoch); } },
      { id: 'one', type: 'button', label: { en: 'One epoch', zh: '前進一個 epoch' }, onClick: function (d) { d.stop(); if (!d.state.run) begin(d); epoch(d); } }
    ],
    readouts: [{ id: 'a', label: { en: 'Training loss', zh: '訓練損失' }, digits: 3 }, { id: 'b', label: { en: 'Validation loss', zh: '驗證損失' }, digits: 3 }, { id: 'e', label: { en: 'Lowest validation loss so far at', zh: '目前驗證損失最低的 epoch' } }, { id: 'c', label: { en: 'Validation mean IoU', zh: '驗證平均 IoU' } }, { id: 'f', label: { en: 'Validation leg IoU', zh: '驗證椅腳 IoU' } }],
    draw: function (d) {
      if (!d.state.run) begin(d); var r = d.state.run, t = Math.min(d.v.ep, r.t), xs = r.tr.map(function (_, i) { return i; }), best = 0; r.va.forEach(function (z, i) { if (z < r.va[best]) best = i; });
      var now = { type: 'vline', x: t, color: d.colors.ink2, dash: true }, p = d.panels.l; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, EP], ylim: [0, 1.85], xlabel: 'epoch', ylabel: { en: 'loss', zh: '損失' }, series: [{ type: 'line', x: xs, y: r.tr, color: d.colors.c1, label: { en: 'training', zh: '訓練' } }, { type: 'line', x: xs, y: r.va, color: d.colors.c2, label: { en: 'validation', zh: '驗證' } }, now] });
      p = d.panels.m; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, EP], ylim: [0, 1], xlabel: 'epoch', ylabel: 'IoU', series: [{ type: 'line', x: xs, y: r.mi, color: d.colors.c3, label: { en: 'mean of the parts', zh: '部件平均' } }, { type: 'line', x: xs, y: r.lg, color: d.colors.c4, dash: true, label: { en: 'leg', zh: '椅腳' } }, now] });
      var s = data().va[d.v.k - 1], W = r.keep[t], pr = new Float64Array(K), P = new Uint8Array(T * T); for (var i = 0; i < P.length; i++) { forward(s, W, pr, i); var b = 0; for (var c = 1; c < K; c++) if (pr[c] > pr[b]) b = c; P[i] = b; }
      p = d.panels.v; var q = p.h - 22, gap = Math.min(24, (p.w - 3 * q) / 2), x0 = (p.w - 3 * q - 2 * gap) / 2; if (gap < 6) { gap = 6; q = (p.w - 12) / 3; x0 = 0; }
      [[s.im, { en: 'input', zh: '輸入' }], [paint(P, T, PAL), { en: 'output', zh: '輸出' }], [paint(s.L, T, PAL), { en: 'ground truth', zh: '標準答案' }]].forEach(function (e, j) { var x = x0 + j * (q + gap); D.text(p.ctx, e[1], x + q / 2, 14, { align: 'center', size: 13 }); D.image(p.ctx, e[0], x, 21, q, q); p.ctx.strokeStyle = d.colors.ruleStrong; p.ctx.lineWidth = 1; p.ctx.strokeRect(x + .5, 21.5, q - 1, q - 1); });
      d.out('a', r.tr[t]); d.out('b', r.va[t]); d.out('e', r.t ? 'epoch ' + best : { en: 'not trained yet', zh: '尚未訓練' }); d.out('c', pct(r.mi[t])); d.out('f', pct(r.lg[t]));
    }
  });
})();
