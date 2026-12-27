/* Chapter 5, GANs: Applications. Interactive figures.
   Everything is computed here while the page is open. The models are toys: densities on one axis, eight numbered items,
   and pictures of 32 × 32 or 128 × 128 pixels. First the mathematics as plain functions, then the demo that draws it. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, M = CV.gan5 = {};      // CV.gan5: the mathematics, open to test scripts
  function gauss(x, m, s) { var u = (x - m) / s; return Math.exp(-.5 * u * u) / (s * Math.sqrt(2 * Math.PI)); }
  function range(a, b, n) { var o = []; for (var i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; }
  function argmin(a) { var k = 0; for (var i = 1; i < a.length; i++) if (a[i] < a[k] + 1e-12) k = i; return k; }                                       // on a tie: the larger answer
  function minus(s) { return String(s).replace('-', '−'); }

  /* ───────────── 1. a judge that sees the output, and a judge that sees the pair ───────────── */
  var SLOPE = .8, SD = .16, NX = 40, NY = 120, YM = 1.5;                          // real data: x uniform on [−1, 1], y = 0.8 x + noise
  function condRow(s, j) { var y = -YM + 2 * YM * j / NY, r = []; for (var i = 0; i <= NX; i++) r.push(gauss(y, s * (-1 + 2 * i / NX), SD)); return r; }
  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
  function jsPart(p, q) { var m = (p + q) / 2, s = 0; if (p > 1e-300) s += .5 * p * Math.log2(p / m); if (q > 1e-300) s += .5 * q * Math.log2(q / m); return s; }
  /* Jensen-Shannon divergence in bits between real data and generator y = s x + noise: outputs alone, and pairs (x, y) */
  M.jsPair = function (s) {
    var out = 0, pair = 0, dy = 2 * YM / NY;
    for (var j = 0; j <= NY; j++) { var a = condRow(SLOPE, j), b = condRow(s, j), t = []; for (var i = 0; i <= NX; i++) t.push(jsPart(a[i], b[i])); pair += mean(t) * dy; out += jsPart(mean(a), mean(b)) * dy; }
    return { out: Math.max(0, out), pair: Math.max(0, pair) };
  };
  var SL = range(-1, 1, 40);
  reg('gan5-pair', {
    title: { en: 'Same outputs, wrong pairs', zh: '輸出相同，配對錯誤' },
    try: { en: 'Move the slope of the generator from 0.8 to −0.8. Then switch the judge from “the output only” to “the pair”.', zh: '把生成器的斜率由 0.8 移到 −0.8，再把判別器看到的內容由「只有輸出」切換為「成對資料」。' },
    observe: { en: 'At slope −0.8 the generator answers every input with the output that belongs to its opposite. As a collection, its outputs are still exactly those of the data, so the judge that sees only outputs stays at 0.5 everywhere and its curve is back at 0. The judge that sees pairs tells the two apart, except near $x=0$, where both answers coincide. Its curve reaches 0 only at slope 0.8.', zh: '斜率為 −0.8 時，生成器對每個輸入都給出屬於相反輸入的答案。但就整體而言，這些輸出仍與資料完全相同，因此只看輸出的判別器處處停在 0.5，它的曲線也回到 0。看成對資料的判別器則能分辨兩者，只有在兩種答案重合的 $x=0$ 附近例外；它的曲線只在斜率 0.8 時降到 0。' },
    panels: [
      { id: 'map', span: 6, ratio: .92, label: { en: 'Best possible judge, with real and generated pairs', zh: '最佳判別器，以及真實與生成的配對' }, caption: { en: 'Background: probability of “real”, from orange (0) through neutral (0.5) to blue (1). Dots: real pairs. Crosses: generated pairs.', zh: '背景：判為真實的機率，由橘色（0）經中性色（0.5）到藍色（1）。圓點：真實配對。叉號：生成配對。' } },
      { id: 'js', span: 6, ratio: .92, label: { en: 'What each judge can detect', zh: '兩種判別器各能偵測到什麼' }, caption: { en: 'Jensen–Shannon divergence between data and generator, in bits. 0: the judge can only guess.', zh: '資料與生成器之間的 Jensen–Shannon 散度，單位為位元。0 代表判別器只能猜測。' } }
    ],
    controls: [
      { id: 's', type: 'range', label: { en: 'Slope of the generator', zh: '生成器的斜率' }, min: -1, max: 1, step: .05, value: .8, format: function (v) { return minus(CV.fix(v, 2)); } },
      { id: 'see', type: 'select', label: { en: 'The judge sees', zh: '判別器看到' }, value: 'out', options: [{ value: 'out', label: { en: 'the output only, D(y)', zh: '只有輸出，D(y)' } }, { value: 'pair', label: { en: 'the pair, D(x, y)', zh: '成對資料，D(x, y)' } }] }
    ],
    readouts: [{ id: 'o', label: { en: 'Divergence of the outputs', zh: '輸出之間的散度' } }, { id: 'p', label: { en: 'Divergence of the pairs', zh: '配對之間的散度' } }],
    draw: function (d) {
      var s = d.v.s, C = d.colors, pair = d.v.see === 'pair', P = d.panels.map, i, j;
      var im = d.memo('im', [s, pair], function () {
        var g = CV.img(NX + 1, NY + 1);
        for (j = 0; j <= NY; j++) { var a = condRow(SLOPE, NY - j), b = condRow(s, NY - j), ma = mean(a), mb = mean(b); for (i = 0; i <= NX; i++) { var p = pair ? a[i] : ma, q = pair ? b[i] : mb; g.d[j * (NX + 1) + i] = (p + .004) / (p + q + .008); } }
        return g;
      });
      var pl = CV.plot(P.ctx, { w: P.w, h: P.h, xlim: [-1, 1], ylim: [-YM, YM], grid: false, xlabel: { en: 'input x', zh: '輸入 x' }, ylabel: { en: 'output y', zh: '輸出 y' }, series: [] }), B = pl.box;
      var col = function (h) { var n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, lo = [217, 119, 40], hi = [56, 118, 200], mid = d.dark ? [44, 50, 54] : [240, 240, 236];
      var pic = CV.rgb(im.w, im.h, function (x, y) { var t = 2 * im.d[y * im.w + x] - 1, e = t < 0 ? lo : hi, k = .62 * Math.abs(t); return [0, 1, 2].map(function (c) { return mid[c] + k * (e[c] - mid[c]); }); });
      D.image(P.ctx, pic, B.x, B.y, B.w, B.h, { smooth: true });
      var r = CV.rng(5);
      for (i = 0; i < 70; i++) { var x = r.range(-1, 1), y = SLOPE * x + r.normal(0, SD); D.dot(P.ctx, pl.X(x), pl.Y(y), 3, C.c1, C.paper); x = r.range(-1, 1); y = s * x + r.normal(0, SD); var u = pl.X(x), v = pl.Y(y); D.line(P.ctx, u - 3.5, v - 3.5, u + 3.5, v + 3.5, C.ink, 1.7); D.line(P.ctx, u - 3.5, v + 3.5, u + 3.5, v - 3.5, C.ink, 1.7); }
      var cur = d.memo('cur', [], function () { return SL.map(M.jsPair); }), now = M.jsPair(s); P = d.panels.js;
      CV.plot(P.ctx, { w: P.w, h: P.h, xlim: [-1, 1], ylim: [-.02, 1], xlabel: { en: 'slope of the generator', zh: '生成器的斜率' }, ylabel: { en: 'divergence (bits)', zh: '散度（位元）' }, series: [
        { type: 'line', x: SL, y: cur.map(function (q) { return q.pair; }), color: C.c1, width: pair ? 3 : 1.6, label: { en: 'pairs', zh: '配對' } }, { type: 'line', x: SL, y: cur.map(function (q) { return q.out; }), color: C.c2, dash: true, width: pair ? 1.6 : 3, label: { en: 'outputs only', zh: '只有輸出' } },
        { type: 'vline', x: s, color: C.ink3, dash: true }, { type: 'scatter', x: [s, s], y: [now.pair, now.out], r: 5, colors: [C.c1, C.c2] }] });
      d.out('o', CV.fix(now.out, 3)); d.out('p', CV.fix(now.pair, 3));
    }
  });

  /* ───────────── 2. the best single answer when two colours are plausible ───────────── */
  var YS = range(0, 1, 400), BLUE = [58, 112, 205], ORANGE = [228, 126, 40];
  function mixPdf(w, sd) { var a = YS.map(function (y) { return (1 - w) * gauss(y, .2, sd) + w * gauss(y, .8, sd); }), s = 0; a.forEach(function (v) { s += v / 400; }); return a.map(function (v) { return v / s; }); }
  /* expected loss of answering v for every v; D is the best judge against fakes spread evenly over [0, 1] */
  M.answers = function (w, sd, lam) {
    var p = mixPdf(w, sd), S = p.reduce(function (a, b) { return a + b; }, 0), l2 = [], l1 = [], adv = [], sum = [];
    YS.forEach(function (v, i) { var a = 0, b = 0; for (var j = 0; j < YS.length; j++) { var e = v - YS[j]; a += p[j] * e * e; b += p[j] * Math.abs(e); } l2.push(a / S); l1.push(b / S); adv.push(-Math.log(p[i] / (p[i] + 1))); sum.push(adv[i] + lam * l1[i]); });
    return { p: p, l2: l2, l1: l1, adv: adv, sum: sum, best: { l2: YS[argmin(l2)], l1: YS[argmin(l1)], adv: YS[argmin(adv)], sum: YS[argmin(sum)] } };
  };
  function scaled(a) { var lo = Math.min.apply(null, a), hi = Math.max.apply(null, a); return a.map(function (v) { return (v - lo) / (hi - lo); }); }
  function colour(t) { return CV.css([0, 1, 2].map(function (c) { return CV.lerp(BLUE[c], ORANGE[c], t); })); }
  reg('gan5-average', {
    title: { en: 'One pixel, two plausible colours, one answer', zh: '一個像素、兩種合理的顏色、一個答案' },
    try: { en: 'Compare the four answers. Raise $\\lambda$ from 1 to 40. Then set the share of orange to 0.5.', zh: '比較四個答案。把 $\\lambda$ 由 1 調高到 40，接著再把橘色的比例設為 0.5。' },
    observe: { en: 'The L2 answer lies between the two colours, where data is rare: a greyish mixture. The L1 answer is the median. It leans towards the more frequent colour, but with equal shares it is the same mixture as the L2 answer. The adversarial term puts its answer on a peak. In the sum, a small $\\lambda$ keeps the answer near the peak, and a large $\\lambda$ pulls it towards the L1 answer. With equal shares both peaks are equally good, and the figure shows the orange one.', zh: 'L2 的答案落在兩種顏色之間、資料很少出現的地方，是偏灰的混色。L1 的答案是中位數，會偏向較常見的顏色；但兩種顏色比例相同時，它與 L2 一樣是混色。對抗項的答案則落在峰上。兩者相加時，較小的 $\\lambda$ 讓答案留在峰的附近，較大的 $\\lambda$ 會把它拉向 L1 的答案。比例相同時兩個峰一樣好，圖中顯示的是橘色那一個。' },
    panels: [
      { id: 'pdf', span: 6, ratio: .72, label: { en: 'Colours seen in the training data', zh: '訓練資料中出現的顏色' }, caption: { en: 'Density of the target colour for this input. Marks: the answers that minimise each loss.', zh: '在此輸入下目標顏色的密度。標記：讓各損失最小的答案。' } },
      { id: 'loss', span: 6, ratio: .72, label: { en: 'Expected loss of each possible answer', zh: '每個可能答案的期望損失' }, caption: { en: 'Every curve is scaled to run from 0 to 1, so only the position of its minimum counts.', zh: '每條曲線都縮放到 0 至 1，因此只需要看最小值的位置。' } },
      { id: 'sw', span: 12, height: function () { return 92; }, label: { en: 'The answers as colours', zh: '以顏色呈現各答案' }, caption: { en: 'Left: the two true colours. Right: the answer of each loss.', zh: '左：兩種真實的顏色。右：各損失的答案。' } }
    ],
    controls: [
      { id: 'w', type: 'range', label: { en: 'Share of orange', zh: '橘色的比例' }, min: .2, max: .8, step: .05, value: .6 },
      { id: 'sd', type: 'range', label: { en: 'Spread of each colour', zh: '每種顏色的分散程度' }, min: .06, max: .16, step: .01, value: .12 },
      { id: 'lam', type: 'range', label: { en: 'Weight λ of L1 in the sum', zh: '總和中 L1 的權重 λ' }, min: 0, max: 40, step: 1, value: 1 }
    ],
    readouts: [{ id: 'l2', label: { en: 'L2 answer', zh: 'L2 的答案' } }, { id: 'l1', label: { en: 'L1 answer', zh: 'L1 的答案' } }, { id: 'adv', label: { en: 'Adversarial answer', zh: '對抗項的答案' } }, { id: 'sum', label: { en: 'Answer of the sum', zh: '總和的答案' } }],
    draw: function (d) {
      var v = d.v, C = d.colors, A = d.memo('a', [v.w, v.sd, v.lam], function () { return M.answers(v.w, v.sd, v.lam); }), P = d.panels.pdf, b = A.best, xl = { en: 'colour: 0 blue, 1 orange', zh: '顏色：0 為藍，1 為橘' };
      CV.plot(P.ctx, { w: P.w, h: P.h, xlim: [0, 1], ylim: [0, 5.6], xlabel: xl, ylabel: { en: 'density', zh: '密度' }, series: [{ type: 'area', x: YS, y: A.p, color: C.c1 }, { type: 'line', x: YS, y: A.p, color: C.c1 },
        { type: 'vline', x: b.l2, color: C.c2, width: 2.5, label: 'L2', row: 0 }, { type: 'vline', x: b.l1, color: C.c4, width: 2.5, dash: true, label: 'L1', row: 1 }, { type: 'vline', x: b.adv, color: C.c3, width: 2.5, label: { en: 'adversarial', zh: '對抗項' }, row: 2 }] });
      P = d.panels.loss;
      var S = [['l2', C.c2, false, 'L2'], ['l1', C.c4, true, 'L1'], ['adv', C.c3, false, { en: 'adversarial', zh: '對抗項' }], ['sum', C.ink, [2, 4], { en: 'sum', zh: '總和' }]], ser = S.map(function (q) { return { type: 'line', x: YS, y: scaled(A[q[0]]), color: q[1], dash: q[2], label: q[3] }; });
      ser.push({ type: 'scatter', x: S.map(function (q) { return b[q[0]]; }), y: [0, 0, 0, 0], r: 5, colors: S.map(function (q) { return q[1]; }) });
      CV.plot(P.ctx, { w: P.w, h: P.h, xlim: [0, 1], ylim: [-.05, 1], xlabel: xl, ylabel: { en: 'scaled loss', zh: '縮放後的損失' }, series: ser });
      P = d.panels.sw; var cells = [[.2, { en: 'true', zh: '真實' }], [.8, { en: 'true', zh: '真實' }], [b.l2, 'L2'], [b.l1, 'L1'], [b.adv, { en: 'advers.', zh: '對抗項' }], [b.sum, { en: 'sum', zh: '總和' }]], gap = 10, w = (P.w - 6 * gap - 14) / 6;
      cells.forEach(function (q, i) { var x = gap / 2 + i * (w + gap) + (i > 1 ? 14 : 0); P.ctx.fillStyle = colour(q[0]); P.ctx.fillRect(x, 6, w, P.h - 34); D.text(P.ctx, q[1], x + w / 2, P.h - 9, { align: 'center', size: 13 }); });
      ['l2', 'l1', 'adv', 'sum'].forEach(function (k) { d.out(k, CV.fix(b[k], 2)); });
    }
  });

  /* ───────────── 3. what a judge of N × N patches can see ───────────── */
  /* A toy world of house fronts, 32 × 32. One wall colour per house (1 or 2), windows (3) every 8 pixels, a drainpipe (0) of width 6 in the middle. */
  var W = 32, PIPE = 13, PW = 6, PAL = [[52, 58, 64], [196, 106, 78], [104, 146, 190], [250, 236, 176]];
  function front(left, right, phase) {
    var a = new Uint8Array(W * W);
    for (var y = 0; y < W; y++) for (var x = 0; x < W; x++) {
      var q = 0; if (x < PIPE || x >= PIPE + PW) { var u = x < PIPE ? PIPE - 1 - x : x - PIPE - PW, v = (y + phase) % 8; q = x < PIPE ? left : right; if (u % 7 >= 2 && u % 7 <= 4 && v >= 2 && v <= 5) q = 3; }
      a[y * W + x] = q;
    }
    return a;
  }
  M.fakes = {
    real: function () { return front(1, 1, 3); },
    shuffle: function () { var a = front(1, 1, 3), r = CV.rng(4); for (var i = a.length - 1; i > 0; i--) { var j = r.int(0, i), t = a[i]; a[i] = a[j]; a[j] = t; } return a; },
    window: function () { var a = front(1, 1, 3); [[21, 16], [22, 16], [23, 17], [21, 18], [22, 19]].forEach(function (p) { var i = p[1] * W + p[0]; a[i] = a[i] === 3 ? 1 : 3; }); return a; },
    walls: function () { return front(1, 2, 3); }
  };
  function patchKey(a, x, y, n) { var s = ''; for (var j = y; j < y + n; j++) for (var i = x; i < x + n; i++) s += a[j * W + i]; return s; }
  /* the ideal judge of this toy world: a patch passes if some real house contains it, at any place */
  M.judge = function (a, n) {
    var known = new Set(), m = W - n + 1, x, y, bad = [], k = 0;
    for (var c = 1; c < 3; c++) for (var ph = 0; ph < 8; ph++) { var r = front(c, c, ph); for (y = 0; y < m; y++) for (x = 0; x < m; x++) known.add(patchKey(r, x, y, n)); }
    for (y = 0; y < m; y++) for (x = 0; x < m; x++) { var f = known.has(patchKey(a, x, y, n)) ? 0 : 1; bad.push(f); k += f; }
    return { m: m, bad: bad, fake: k };
  };
  reg('gan5-patch', {
    title: { en: 'Which faults can a patch judge see?', zh: '區塊判別器看得到哪些瑕疵？' },
    try: { en: 'For each of the three generated pictures, increase the patch size from 1 × 1 and note the first size that finds a fault.', zh: '針對三張生成影像，分別把區塊大小由 1 × 1 往上調，記下第一個能找到瑕疵的大小。' },
    observe: { en: 'Shuffled pixels have the right colours, so a 1 × 1 judge accepts them and every larger one objects. The damaged window is found from 2 × 2 on. The house with two wall colours passes every judge up to 4 × 4, because no such patch spans the pipe of 6 pixels. With 32 × 32 there is a single verdict, and it does not say where the fault lies.', zh: '打亂的像素顏色都對，所以 1 × 1 的判別器會接受，更大的都會反對。損壞的窗戶從 2 × 2 開始就能找到。兩種牆色的房子能通過 4 × 4 以下的所有判別器，因為這些區塊都跨不過寬 6 像素的水管。32 × 32 只有一個判決，也無法指出瑕疵在哪裡。' },
    panels: [
      { id: 'im', span: 6, ratio: 1, label: { en: 'Picture under examination', zh: '受檢的影像' }, caption: { en: 'Frame: the size of one patch, at the marker.', zh: '外框：標記處一個區塊的大小。' } },
      { id: 'map', span: 6, ratio: 1, label: { en: 'Verdict for every patch', zh: '每個區塊的判決' }, caption: { en: 'One cell per patch position. Orange: judged fake. Not filled: judged real. Thick outline: the framed patch.', zh: '每格對應一個區塊位置。橘色：判為假。未填色：判為真。粗框：外框所在的區塊。' } }
    ],
    points: [{ id: 'p', panel: 'im', x: .5, y: .5, color: 'c2', step: 1 / 32, label: { en: 'Patch position', zh: '區塊位置' } }],
    controls: [
      { id: 'f', type: 'select', label: { en: 'Picture', zh: '影像' }, value: 'walls', options: [{ value: 'real', label: { en: 'a real house', zh: '真實的房子' } }, { value: 'shuffle', label: { en: 'generated: pixels shuffled', zh: '生成：像素打亂' } }, { value: 'window', label: { en: 'generated: damaged window', zh: '生成：窗戶損壞' } }, { value: 'walls', label: { en: 'generated: two wall colours', zh: '生成：兩種牆色' } }] },
      { id: 'n', type: 'select', label: { en: 'Patch size', zh: '區塊大小' }, value: 4, options: [1, 2, 4, 8, 16, 32].map(function (n) { return { value: n, label: n + ' × ' + n }; }) }
    ],
    readouts: [{ id: 'm', label: { en: 'Number of verdicts', zh: '判決數量' } }, { id: 'k', label: { en: 'Judged fake', zh: '判為假' } }],
    draw: function (d) {
      var n = +d.v.n, a = d.memo('a', [d.v.f], function () { return M.fakes[d.v.f](); }), J = d.memo('j', [a, n], function () { return M.judge(a, n); }), P = d.panels.im, k = P.w / W, C = d.colors;
      D.image(P.ctx, CV.rgb(W, W, function (x, y) { return PAL[a[y * W + x]]; }), 0, 0, P.w, P.h);
      var ux = CV.clamp(Math.round(d.pts.p.x * W - n / 2), 0, J.m - 1), uy = CV.clamp(Math.round(d.pts.p.y * W - n / 2), 0, J.m - 1), q = Math.min(2, n * k / 4);
      D.rect(P.ctx, ux * k + q, uy * k + q, n * k - 2 * q, n * k - 2 * q, '#ffffff', 2.5);
      P = d.panels.map; var c = P.ctx, g = Math.min(P.w * .96 / J.m, P.w * .4), o = (P.w - g * J.m) / 2; c.lineWidth = J.m > 20 ? .5 : 1; c.strokeStyle = C.rule;
      for (var y = 0; y < J.m; y++) for (var x = 0; x < J.m; x++) { c.fillStyle = J.bad[y * J.m + x] ? C.c2 : C.panel; c.fillRect(o + x * g, o + y * g, g, g); c.strokeRect(o + x * g, o + y * g, g, g); }
      c.lineWidth = 3; c.strokeStyle = C.ink; c.strokeRect(o + ux * g, o + uy * g, g, g);
      d.out('m', J.m + ' × ' + J.m + ' = ' + J.m * J.m); d.out('k', J.fake + ' (' + CV.fix(100 * J.fake / J.m / J.m, 0) + '%)');
    }
  });

  /* ───────────── 4. cycle consistency on eight inputs and eight outputs ───────────── */
  var N = 8, POS = range(-1, 1, N - 1), PERM = [4, 7, 1, 6, 0, 3, 5, 2];
  /* G uses k different outputs. F answers each output with the median of the inputs that lead to it, the best reply for the L1 cycle loss. */
  M.cycle = function (k, scr) {
    var G = [], F = [], i, j, used = [], fw = 0, bw = 0;
    for (i = 0; i < N; i++) { var g = Math.floor(i * k / N), c = Math.floor((g + .5) * N / k); G.push(scr ? PERM[c] : c); }
    for (j = 0; j < N; j++) { var pre = []; for (i = 0; i < N; i++) if (G[i] === j) pre.push(POS[i]); F.push(pre.length ? (pre[Math.floor((pre.length - 1) / 2)] + pre[Math.ceil((pre.length - 1) / 2)]) / 2 : null); if (pre.length) used.push(j); }
    for (i = 0; i < N; i++) fw += Math.abs(F[G[i]] - POS[i]) / N;
    for (j = 0; j < N; j++) { var u = used.reduce(function (a, b) { return Math.abs(POS[b] - POS[j]) < Math.abs(POS[a] - POS[j]) ? b : a; }); bw += Math.abs(POS[u] - POS[j]) / N; }      // an output that G never makes comes back as the nearest one it does make
    var right = 0; for (i = 0; i < N; i++) right += G[i] === i ? 1 : 0;
    return { G: G, F: F, used: used, fw: fw, bw: bw, right: right };
  };
  reg('gan5-cycle', {
    title: { en: 'There and back again', zh: '過去，再回來' },
    try: { en: 'Raise the number of different outputs from 1 to 8 and watch both cycle losses. Then tick “scramble the partners”.', zh: '把不同輸出的數量由 1 調高到 8，觀察兩個循環損失。接著勾選「打亂對應關係」。' },
    observe: { en: 'When several inputs share one output, $F$ has to answer all of them with one compromise. The more inputs share an output, the larger the forward loss. With eight different outputs both cycle losses are 0. They are still 0 after scrambling, although no input gets its intended partner: cycle consistency demands a mapping that can be undone, not the correct one.', zh: '多個輸入共用一個輸出時，$F$ 只能以同一個折衷答案回覆它們；共用的輸入越多，前向的損失越大。有八個不同的輸出時，兩個循環損失都是 0。打亂之後仍然是 0，儘管沒有任何輸入得到預期的對象：循環一致性要求的是可以還原的映射，並不保證是正確的映射。' },
    panels: [
      { id: 'map', span: 7, ratio: .74, label: { en: 'x to G(x) and back to F(G(x))', zh: '由 x 到 G(x)，再回到 F(G(x))' }, caption: { en: 'Eight inputs, eight real outputs, and the reconstructed inputs. Hollow: a real output that $G$ never produces.', zh: '八個輸入、八個真實輸出，以及重建的輸入。空心：$G$ 從未產生的真實輸出。' } },
      { id: 'bar', span: 5, ratio: 1.03, label: { en: 'Cycle losses', zh: '循環損失' }, caption: { en: 'Mean distance after the round trip, for every number of different outputs. Larger dots: the current setting.', zh: '各種不同輸出數量下，往返一趟之後的平均距離。較大的點：目前的設定。' } }
    ],
    controls: [
      { id: 'k', type: 'range', label: { en: 'Different outputs of G', zh: 'G 的不同輸出數' }, min: 1, max: 8, step: 1, value: 2 },
      { id: 'scr', type: 'checkbox', label: { en: 'Scramble the partners', zh: '打亂對應關係' }, value: false }
    ],
    readouts: [{ id: 'f', label: { en: 'Forward cycle, |F(G(x)) − x|', zh: '前向循環，|F(G(x)) − x|' } }, { id: 'b', label: { en: 'Backward cycle, |G(F(y)) − y|', zh: '反向循環，|G(F(y)) − y|' } }, { id: 'r', label: { en: 'Inputs with the intended partner', zh: '得到預期對象的輸入' } }],
    draw: function (d) {
      var R = M.cycle(d.v.k, d.v.scr), C = d.colors, P = d.panels.map, c = P.ctx, X = [.1, .5, .9].map(function (f) { return f * P.w; }), top = 40, Y = function (v) { return top + (v + 1) / 2 * (P.h - top - 18); }, i;
      ['x', 'G(x)', 'F(G(x))'].forEach(function (t, j) { D.text(c, t, X[j], 20, { align: 'center', size: 16, italic: true }); });
      for (i = 0; i < N; i++) { var y = Y(POS[R.G[i]]); D.arrow(c, X[0] + 9, Y(POS[i]), X[1] - 9, y, C.ink3, 1.5); }
      R.used.forEach(function (j) { D.arrow(c, X[1] + 9, Y(POS[j]), X[2] - 9, Y(R.F[j]), C.ink3, 1.5); });
      for (i = 0; i < N; i++) { D.dot(c, X[0], Y(POS[i]), 6.5, C.c1, C.paper); var e = Y(R.F[R.G[i]]), t = Y(POS[i]); if (Math.abs(e - t) > 2) D.line(c, X[2], t, X[2], e, C.c2, 4); }
      for (i = 0; i < N; i++) { if (R.used.indexOf(i) >= 0) D.dot(c, X[1], Y(POS[i]), 6.5, C.c3, C.paper); else D.ellipse(c, X[1], Y(POS[i]), 6, 6, 0, C.ink3, C.paper, 1.5); D.ellipse(c, X[2], Y(POS[i]), 4, 4, 0, C.c1, C.paper, 1.5); }
      R.used.forEach(function (j) { D.dot(c, X[2], Y(R.F[j]), 6.5, C.c2, C.paper); });
      P = d.panels.bar; var ks = range(1, 8, 7), all = ks.map(function (k) { return M.cycle(k, d.v.scr); }), f = all.map(function (q) { return q.fw; }), b = all.map(function (q) { return q.bw; });
      CV.plot(P.ctx, { w: P.w, h: P.h, xlim: [.7, 8.3], ylim: [-.03, 1.05], xticks: ks, xlabel: { en: 'different outputs', zh: '不同輸出數' }, ylabel: { en: 'cycle loss', zh: '循環損失' }, series: [{ type: 'line', x: ks, y: f, color: C.c2, label: { en: 'forward', zh: '前向' } }, { type: 'line', x: ks, y: b, color: C.c3, dash: true, label: { en: 'backward', zh: '反向' } }, { type: 'scatter', x: [d.v.k, d.v.k], y: [R.fw, R.bw], r: 6, colors: [C.c2, C.c3] }] });
      d.out('f', CV.fix(R.fw, 3)); d.out('b', CV.fix(R.bw, 3)); d.out('r', R.right + ' / 8');
    }
  });

  /* ───────────── 5. Laplacian pyramid ───────────── */
  M.down = function (im) { var b = CV.blur(im, 1); return CV.img(im.w >> 1, im.h >> 1, function (x, y) { return (CV.at(b, 2 * x, 2 * y) + CV.at(b, 2 * x + 1, 2 * y) + CV.at(b, 2 * x, 2 * y + 1) + CV.at(b, 2 * x + 1, 2 * y + 1)) / 4; }); };
  M.up = function (im) { return CV.resize(im, im.w * 2, im.h * 2); };
  M.pyramid = function (im, K) { var I = [im], h = []; for (var k = 0; k < K; k++) { I.push(M.down(I[k])); h.push(CV.sub(I[k], M.up(I[k + 1]))); } return { I: I, h: h }; };
  M.rebuild = function (base, h, n) { var a = base; for (var k = h.length - 1; k >= 0; k--) { a = M.up(a); if (h.length - k <= n) a = CV.zip(a, h[k], function (p, q) { return p + q; }); } return a; };
  M.coins = function () { return CV.test.coins(128, 128); };
  var LV = 3;
  reg('gan5-pyramid', {
    title: { en: 'A picture as one tiny image and three layers of detail', zh: '一張影像等於一張小圖加上三層細節' },
    try: { en: 'Raise the number of detail layers from 0 to 3. Then keep 3 layers and take the details from the other picture.', zh: '把細節層數由 0 調高到 3。接著維持 3 層，改用另一張影像的細節。' },
    observe: { en: 'Without details the 16 × 16 image is only an enlarged blur. Each layer adds finer edges, and with all three the picture returns exactly. Details from another picture are just as sharp, but they do not fit: outlines appear where the coarse image has none. A generator of details therefore has to see the coarse image.', zh: '沒有細節時，16 × 16 的影像只能放大成一片模糊。每加一層，邊緣就更細緻；三層都加上之後，影像完全還原。取自另一張影像的細節同樣銳利，卻不相符：粗略影像中沒有輪廓的地方也出現了輪廓。因此，生成細節的生成器必須看得到粗略的影像。' },
    panels: [
      { id: 'pyr', span: 7, ratio: .8, label: { en: 'Pyramid: difference images and base', zh: '金字塔：差異影像與最底層影像' }, caption: { en: 'Difference images $h_0$, $h_1$, $h_2$ (mid-grey is 0) and the base $I_3$. Framed: used in the result.', zh: '差異影像 $h_0$、$h_1$、$h_2$（中間灰為 0）與最粗略的 $I_3$。加框者：用於右圖的結果。' } },
      { id: 'out', span: 5, ratio: 1, label: { en: 'Result', zh: '結果' }, caption: { en: 'Enlarge, add the difference image, repeat.', zh: '放大、加上差異影像，再重複。' } }
    ],
    controls: [
      { id: 'im', type: 'image', label: { en: 'Picture', zh: '影像' }, value: 'shapes', max: 128, upload: false, options: [{ value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(128, 128); } }, { value: 'scene', label: { en: 'Scene', zh: '場景' }, make: function () { return CV.test.scene(128, 128); } }] },
      { id: 'n', type: 'range', label: { en: 'Detail layers added', zh: '加入的細節層數' }, min: 0, max: 3, step: 1, value: 1 },
      { id: 'src', type: 'select', label: { en: 'Details from', zh: '細節來源' }, value: 'own', options: [{ value: 'own', label: { en: 'the same picture', zh: '同一張影像' } }, { value: 'other', label: { en: 'another picture (coins)', zh: '另一張影像（硬幣）' } }] }
    ],
    readouts: [{ id: 'e', label: { en: 'Mean absolute error (grey levels)', zh: '平均絕對誤差（灰階）' } }, { id: 'c', label: { en: 'Numbers stored', zh: '儲存的數值個數' } }],
    draw: function (d) {
      var im = d.image('im'), A = d.memo('A', [im], function () { return M.pyramid(im, LV); }), O = d.memo('O', [], function () { return M.pyramid(M.coins(), LV); }), h = d.v.src === 'own' ? A.h : O.h, n = d.v.n, R = d.memo('R', [A, h, n], function () { return M.rebuild(A.I[LV], h, n); });
      var P = d.panels.pyr, c = P.ctx, pad = 6, s = Math.min((P.w - 4 * pad) / 1.5, P.h - 32), x = pad, sz = [s, s / 2, s / 4, s / 8], y = 26, C = d.colors, xs = [pad, pad * 2 + s, pad * 2 + s, pad * 2 + s], ys = [y, y, y + s / 2 + 26, y + s * .75 + 50];
      for (var k = 0; k <= LV; k++) {
        if (k < LV) D.image(c, h[k], xs[k], ys[k], sz[k], sz[k], { min: -120, max: 120 }); else D.image(c, A.I[LV], xs[k], ys[k], sz[k], sz[k]);
        if (k === LV || LV - k <= n) { c.lineWidth = 3; c.strokeStyle = C.c2; c.strokeRect(xs[k], ys[k], sz[k], sz[k]); }
        D.text(c, k < LV ? 'h' + '₀₁₂'[k] + '  ' + (128 >> k) + ' × ' + (128 >> k) : 'I₃  16 × 16', xs[k], ys[k] - 7, { size: 12.5 });
      }
      P = d.panels.out; D.image(P.ctx, R, 0, 0, P.w, P.h);
      var e = CV.stats(CV.zip(R, im, function (a, b) { return Math.abs(a - b); })).mean; d.out('e', CV.fix(e, 2)); var t = 256; for (k = LV - n; k < LV; k++) t += (128 >> k) * (128 >> k); d.out('c', String(t));
    }
  });
})();
