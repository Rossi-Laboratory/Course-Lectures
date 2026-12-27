/* Chapter 1, Introduction to Generative AI: interactive figures.
   Everything is computed here while the page is open. The models are toys: counting tables, hand-made vectors
   and a list of six rules. The mathematics is open to test scripts as CV.gen. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, M = CV.gen = {};
  function L10(x) { return Math.log(x) / Math.LN10; }
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function pow10(e) { return '10' + String(Math.round(e)).replace(/./g, function (c) { return SUP[c] || c; }); }
  function sci(x) { var e = Math.floor(L10(x) + 1e-9), m = CV.fix(x / Math.pow(10, e), 1); if (m === '10.0') { m = '1.0'; e++; } return m + ' × ' + pow10(e); }

  /* ───────────────────────────── 1. size of the space ───────────────────────────── */
  M.logCount = function (V, L) { return L * L10(V); };                       // log10 of V^L
  M.LOG_SEARCH = 80 + 18 + L10(13.8e9 * 365.25 * 86400);                    // 10^80 atoms, 10^18 trials a second each, since the Big Bang
  function passes(e) { return Math.floor(80 / e + 1e-9) + 1; }
  reg('gen-space', {
    title: { en: 'How many objects are there to choose from?', zh: '有多少物件可以選？' },
    try: { en: 'Start from the example of the lecture: 100 words from a vocabulary of 1,000. Shorten the text until your bar is shorter than the one for the atoms. Then enlarge the vocabulary.', zh: '從課堂的例子開始：詞彙量 1,000，寫 100 個詞。把文章縮短，直到你的長條短於「原子數」那一條，再把詞彙量加大。' },
    observe: { en: 'With 1,000 words, a text of 26 words has fewer possibilities than there are atoms, and one of 27 words has more. Length counts more than vocabulary: doubling the length squares the number of texts. Every step along the axis multiplies the exponent by ten, not the number.', zh: '詞彙量 1,000 時，26 個詞的文章種類仍少於原子數，27 個詞就超過了。長度比詞彙量更重要：長度加倍，種類變成原來的平方。橫軸每前進一格，是指數乘以十，而不是數目乘以十。' },
    panels: [{ id: 'b', span: 12, height: function (w) { return w < 520 ? 330 : 290; }, label: { en: 'Number of possible objects, as powers of ten', zh: '可能的物件數，以 10 的次方表示' }, caption: { en: 'The search row assumes $10^{80}$ atoms that each test $10^{18}$ objects per second for 13.8 billion years.', zh: '「窮舉搜尋」一列假設 $10^{80}$ 個原子各自以每秒 $10^{18}$ 個的速度測試了 138 億年。' } }],
    controls: [
      { id: 'v', type: 'range', label: { en: 'Vocabulary size', zh: '詞彙量' }, min: 1, max: 5, step: .1, value: 3, format: function (v) { return String(Math.round(Math.pow(10, v))); } },
      { id: 'l', type: 'range', label: { en: 'Length in words', zh: '長度（詞）' }, min: 1, max: 400, step: 1, value: 100 }
    ],
    readouts: [{ id: 'n', label: { en: 'Possible texts', zh: '可能的文章數' } }, { id: 'm', label: { en: 'Length that passes the atoms', zh: '超過原子數所需的長度' } }],
    draw: function (d) {
      var e = d.v.l * d.v.v, p = d.panels.b, c = p.ctx, small = p.w < 520;
      var rows = [
        { t: { en: 'your text', zh: '你的文章' }, e: e, hot: true },
        { t: { en: 'atoms in the observable universe (estimate)', zh: '可觀測宇宙的原子數（估計）' }, e: 80 },
        { t: { en: 'objects tested by an exhaustive search', zh: '窮舉搜尋能測試的物件數' }, e: M.LOG_SEARCH },
        { t: { en: '28 × 28 pictures, black or white', zh: '28 × 28 黑白影像' }, e: M.logCount(2, 784) },
        { t: { en: '32 × 32 pictures, 8-bit RGB', zh: '32 × 32 影像，8 位元 RGB' }, e: M.logCount(256, 3072) },
        { t: { en: 'one second of sound, 16,000 samples of 8 bits', zh: '一秒聲音，16,000 個 8 位元取樣點' }, e: M.logCount(256, 16000) }
      ], x0 = 10, x1 = p.w - 70, X = function (v) { return x0 + (x1 - x0) * CV.clamp(L10(Math.max(1, v)) / 5, 0, 1); }, rh = (p.h - 26) / rows.length, bh = Math.max(8, rh - 26);
      [1, 10, 100, 1000, 10000, 100000].forEach(function (v, i) { D.line(c, X(v), 0, X(v), p.h - 24, d.colors.rule, 1); if (!small || i % 2) D.text(c, pow10(v), X(v), p.h - 7, { size: 12, align: i ? 'center' : 'left', color: d.colors.ink3 }); });
      rows.forEach(function (r, i) {
        var y = i * rh + 2; D.text(c, r.t, x0, y + 14, { size: 13, bold: r.hot, color: r.hot ? d.colors.ink : d.colors.ink2, halo: true });
        c.fillStyle = r.hot ? d.colors.c2 : d.colors.c1; c.fillRect(x0, y + 19, Math.max(2, X(r.e) - x0), bh);
        D.text(c, pow10(r.e), X(r.e) + 6, y + 19 + bh / 2, { size: 13, base: 'middle', bold: r.hot, halo: true });
      });
      d.out('n', pow10(e)); d.out('m', { en: passes(d.v.v) + ' words', zh: passes(d.v.v) + ' 個詞' });
    }
  });

  /* ───────────────────────────── 2. word chain: a real n-gram model ───────────────────────────── */
  M.TEXT = {
    en: 'the cat sat on the wall . the cat saw a bird on the wall . the bird sang in the garden . the old man sat in the garden . the old man read a book in the garden . the girl read a letter . the girl saw the cat . the cat ran to the river . the dog ran after the cat . the dog slept under the tree . the bird sat in the tree . the girl sat under the tree . the old dog slept on the floor . the old cat slept on the book . a boat came down the river . the girl saw a boat on the river . the old man saw the girl . the man gave the girl a book . the girl gave the dog a fish . the cat ate the fish . the dog saw the fish in the river . the bird ate the bread . the man ate bread in the garden . a letter came from the old man . the boat came from the sea . the sea was quiet . the garden was quiet . the river was cold . the old wall was cold . the girl ran to the sea .',
    zh: '貓 坐 在 牆 上 。 貓 看見 一 隻 鳥 在 牆 上 。 鳥 在 花園 裡 唱歌 。 老人 坐 在 花園 裡 。 老人 在 花園 裡 看書 。 女孩 坐 在 樹 下 。 女孩 看見 一 隻 貓 。 貓 跑 到 河 邊 。 狗 追 著 貓 跑 。 狗 睡 在 樹 下 。 鳥 坐 在 樹 上 。 老 狗 睡 在 地 上 。 老 貓 睡 在 書 上 。 一 艘 船 從 河 上 來 。 女孩 看見 一 艘 船 在 河 上 。 老人 看見 女孩 。 老人 給 女孩 一 本 書 。 女孩 給 狗 一 條 魚 。 貓 吃 魚 。 狗 看見 魚 在 河 裡 。 鳥 吃 麵包 。 老人 在 花園 裡 吃 麵包 。 一 封 信 從 海 邊 來 。 船 從 海 上 來 。 海 很 安靜 。 花園 很 安靜 。 河 很 冷 。 牆 很 冷 。 女孩 跑 到 海 邊 。 女孩 在 樹 下 看書 。'
  };
  M.train = function (words) {                                              // counts of the next word for every context of 0 to 3 words
    var T = {}, n = words.length;
    for (var i = 0; i < n; i++) for (var k = 0; k <= 3; k++) { var ctx = []; for (var j = k; j > 0; j--) ctx.push(words[(i - j + n) % n]); var key = k + '|' + ctx.join(' '); (T[key] = T[key] || {})[words[i]] = (T[key][words[i]] || 0) + 1; }
    return T;
  };
  M.next = function (T, hist, k) {                                          // longest context up to k words that has been counted
    for (k = Math.min(k, hist.length); k >= 0; k--) { var c = T[k + '|' + hist.slice(hist.length - k).join(' ')]; if (c) return c; }
  };
  M.shape = function (counts, temp, topk) {                                 // sorted list with p (as counted) and q (after temperature and top-k)
    var tot = 0, a = Object.keys(counts).map(function (w) { tot += counts[w]; return { w: w, n: counts[w] }; }).sort(function (x, y) { return y.n - x.n || (x.w < y.w ? -1 : 1); }), s = 0;
    a.forEach(function (o, i) { o.p = o.n / tot; o.q = i < topk ? Math.exp(Math.log(o.n / a[0].n) / temp) : 0; s += o.q; });
    a.forEach(function (o) { o.q /= s; }); return a;
  };
  M.pick = function (a, u) { for (var i = 0; i < a.length; i++) { u -= a[i].q; if (u < 0) return a[i].w; } return a[0].w; };
  M.write = function (T, stop, steps, k, temp, topk, seed) {
    var r = CV.rng(seed), h = [stop]; for (var i = 0; i < steps; i++) h.push(M.pick(M.shape(M.next(T, h, k), temp, topk), r()));
    return h;
  };
  M.copied = function (words, h, m) {                                       // share of m-word stretches of h that occur in the training text
    var S = {}, n = words.length, i, hit = 0, all = 0; for (i = 0; i < n; i++) { var g = []; for (var j = 0; j < m; j++) g.push(words[(i + j) % n]); S[g.join(' ')] = 1; }
    for (i = 0; i + m <= h.length; i++) { all++; if (S[h.slice(i, i + m).join(' ')]) hit++; } return all ? hit / all : null;
  };
  var MODEL = {};
  function model() { var l = CV.t({ en: 'en', zh: 'zh' }); if (!MODEL[l]) { var w = M.TEXT[l].split(' '); MODEL[l] = { l: l, words: w, T: M.train(w), stop: l === 'en' ? '.' : '。' }; } return MODEL[l]; }
  function sizeOf(l) { var w = M.TEXT[l].split(' '), s = {}; w.forEach(function (x) { s[x] = 1; }); return [w.length, Object.keys(s).length]; }
  var EN = sizeOf('en'), ZH = sizeOf('zh');
  reg('gen-ngram', {
    title: { en: 'A word chain that learns by counting', zh: '靠計數學會的文字接龍' },
    try: { en: 'Press “Add one word” a few times; each time a word is drawn from the bars. Press “Add 20 words” three times. Then move the context from 0 to 3 words. Finally press “Clear”, set the context back to 1 and move the temperature from 0.2 to 2.', zh: '按幾次「接一個詞」，每次都從長條所示的分布抽出一個詞。再按三次「接 20 個詞」。接著把上文長度從 0 調到 3 個詞。最後按「清除」，把上文長度調回 1，再把溫度從 0.2 調到 2。' },
    observe: { en: 'With no context the output is a bag of words. With one word, neighbours fit. With three, sentences read well, but most five-word stretches are copied from the training text. A low temperature favours the most frequent continuation; a high one narrows the gap between frequent and rare words. The entropy measures how open the choice is: 0 bits means that only one word is possible.', zh: '沒有上文時，輸出只是一堆散亂的詞。上文有一個詞時，相鄰的詞能接得上。有三個詞時，句子讀來通順，但五個詞的片段大多照抄自訓練文字。溫度低時偏向最常見的接續；溫度高時，常見詞與罕見詞的差距縮小。熵表示選擇有多不確定：0 位元代表只有一個詞可選。' },
    panels: [
      { id: 'b', span: 5, height: function () { return 330; }, label: { en: 'Distribution of the next word', zh: '下一個詞的分布' }, caption: { en: 'The ten most frequent continuations. Wide bar: share in the training text. Narrow bar: after temperature and top-k; the next word is drawn from this.', zh: '最常見的十個接續詞。寬長條：在訓練文字中的比例。窄長條：經溫度與 top-k 調整後的機率，下一個詞就從這裡抽出。' } },
      { id: 't', span: 7, height: function () { return 330; }, label: { en: 'Generated text', zh: '生成的文字' }, caption: { en: 'A toy model trained on ' + EN[0] + ' tokens (' + EN[1] + ' different ones, the full stop included) written for this page. Orange: the context that the next prediction uses.', zh: '示意模型，以本頁自編的 ' + ZH[0] + ' 個 token（共 ' + ZH[1] + ' 種，含句號）訓練。橘色：下一次預測所使用的上文。' } }
    ],
    controls: [
      { id: 'k', type: 'range', label: { en: 'Context (words)', zh: '上文長度（詞）' }, min: 0, max: 3, step: 1, value: 1 },
      { id: 'T', type: 'range', label: { en: 'Temperature', zh: '溫度' }, min: .2, max: 2, step: .1, value: 1 },
      { id: 'top', type: 'range', label: { en: 'Top-k', zh: 'Top-k' }, min: 1, max: 20, step: 1, value: 20, format: function (v) { return v === 20 ? { en: 'all', zh: '全部' } : String(v); } },
      { id: 'one', type: 'button', primary: true, label: { en: 'Add one word', zh: '接一個詞' }, onClick: function (d) { d.state.n = Math.min(80, d.state.n + 1); } },
      { id: 'more', type: 'button', label: { en: 'Add 20 words', zh: '接 20 個詞' }, onClick: function (d) { d.state.n = Math.min(80, d.state.n + 20); } },
      { id: 'new', type: 'button', label: { en: 'Other random numbers', zh: '換一組亂數' }, onClick: function (d) { d.state.seed++; } },
      { id: 'clr', type: 'button', label: { en: 'Clear', zh: '清除' }, onClick: function (d) { d.state.n = 0; } }
    ],
    init: function (d) { d.state.n = 12; d.state.seed = 1; },
    readouts: [{ id: 'c', label: { en: 'Possible next words', zh: '可能的下一個詞' } }, { id: 'h', label: { en: 'Entropy of the draw (bits)', zh: '抽樣的熵（位元）' } }, { id: 'z', label: { en: 'Five-word stretches copied', zh: '五詞片段照抄的比例' } }],
    draw: function (d) {
      var m = model(), topk = d.v.top === 20 ? 1e9 : d.v.top, h = M.write(m.T, m.stop, d.state.n, d.v.k, d.v.T, topk, d.state.seed), a = M.shape(M.next(m.T, h, d.v.k), d.v.T, topk);
      var p = d.panels.b, c = p.ctx, lw = 62, rh = (p.h - 8) / 10, W = p.w - lw - 52;
      a.slice(0, 10).forEach(function (o, i) {
        var y = 4 + i * rh; D.text(c, o.w, lw - 8, y + rh / 2, { size: 14, align: 'right', base: 'middle' });
        c.fillStyle = d.colors.c1Soft; c.fillRect(lw, y + 3, W * o.p, rh - 6); c.fillStyle = d.colors.c1; c.fillRect(lw, y + rh * .3, W * o.q, rh * .4);
        D.text(c, CV.fix(100 * o.q, 0) + '%', lw + W * Math.max(o.p, o.q) + 6, y + rh / 2, { size: 12, base: 'middle', color: d.colors.ink2 });
      });
      p = d.panels.t; c = p.ctx; var size = p.w < 420 ? 14 : 16, x = 4, y = 24, en = m.l === 'en';
      h.slice(1).forEach(function (w, i) {
        var ctx = i + 1 > h.length - 1 - d.v.k, punct = w === m.stop, start = h[i] === m.stop, s = en && start ? w.charAt(0).toUpperCase() + w.slice(1) : w;
        c.font = (ctx ? '600 ' : '') + size + 'px ' + d.colors.font; var gap = en && !punct && x > 5 ? 5 : 0, wd = c.measureText(s).width;
        if (x + gap + wd > p.w - 6 && !punct) { x = 4; y += size * 1.55; gap = 0; }
        if (y < p.h - 6) D.text(c, s, x + gap, y, { size: size, color: ctx ? d.colors.c2 : d.colors.ink, bold: ctx }); x += gap + wd;
      });
      if (y < p.h - 6) D.line(c, x + 5, y + 3, x + 5, y - size, d.colors.accent, 2);
      var H = 0; a.forEach(function (o) { if (o.q > 0) H -= o.q * Math.log(o.q) / Math.LN2; }); var z = M.copied(m.words, h.slice(1), 5);
      d.out('c', String(a.filter(function (o) { return o.q > 0; }).length)); d.out('h', CV.fix(Math.abs(H), 2)); d.out('z', z == null ? { en: 'text too short', zh: '文字太短' } : CV.fix(100 * z, 0) + '%');
    }
  });

  /* ───────────────────────────── 3. pixel chain ───────────────────────────── */
  var S = M.S = 32;
  M.PIX = {
    bricks: function (x, y) { var r = Math.floor(y / 5); return y % 5 === 4 || (x + (r % 2) * 5) % 10 === 9 ? 0 : 1; },
    waves: function (x, y) { return ((y + Math.round(2.2 * Math.sin(2 * Math.PI * x / 16)) + 32) % 8) < 4 ? 1 : 0; },
    stripes: function (x, y) { return (x + y) % 6 < 3 ? 1 : 0; }
  };
  /* earlier pixels in reading order, nearest first */
  M.OFF = (function () { var a = []; for (var dy = -5; dy <= 0; dy++) for (var dx = -5; dx <= 5; dx++) if (dy < 0 || dx < 0) a.push([dx, dy]); return a.sort(function (p, q) { return p[0] * p[0] + p[1] * p[1] - q[0] * q[0] - q[1] * q[1] || q[1] - p[1] || p[0] - q[0]; }); })();
  function key(P, x, y, k) { var s = ''; for (var i = 0; i < k; i++) { var u = x + M.OFF[i][0], v = y + M.OFF[i][1]; s += u < 0 || v < 0 || u >= S ? '2' : P[v * S + u]; } return s; }
  M.pixTrain = function (P, k) {
    var T = {}, seen = {}, bits = 0, n = 0; for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) { var s = key(P, x, y, k), v = P[y * S + x]; seen[s] = 1; for (var j = 0; j <= k; j++) { var q = s.slice(0, j); (T[q] = T[q] || [0, 0])[v]++; } }
    Object.keys(seen).forEach(function (s) { var c = T[s], t = c[0] + c[1]; n++; c.forEach(function (a) { if (a) bits -= a * Math.log(a / t) / Math.LN2; }); });
    return { T: T, contexts: n, bits: bits / (S * S) };
  };
  M.pixDraw = function (P, m, k, given, seed) {
    var r = CV.rng(seed), O = P.slice(0, given * S), y, x; for (y = given; y < S; y++) for (x = 0; x < S; x++) { var s = key(O, x, y, k), c; while (!(c = m.T[s])) s = s.slice(0, -1); O.push(r() < c[1] / (c[0] + c[1]) ? 1 : 0); } return O;
  };
  M.picture = function (name) { var P = []; for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) P.push(M.PIX[name](x, y)); return P; };
  function paint(d, p, P, n, given) {
    var g = p.w / S, c = p.ctx; for (var i = 0; i < S * S; i++) { var x = i % S, y = Math.floor(i / S); c.fillStyle = i >= n ? d.colors.panel : P[i] ? d.colors.c1Soft : d.colors.c1; c.fillRect(x * g, y * g, g + .5, g + .5); }
    if (given) D.line(c, 0, given * g, p.w, given * g, d.colors.c2, 3);
  }
  reg('gen-pixels', {
    title: { en: 'A pixel chain that learns from one picture', zh: '從一張圖學會的像素接龍' },
    try: { en: 'Move the context from 0 to 24 pixels. Press “Draw pixel by pixel”. Then give the model the first 16 rows and let it complete the picture.', zh: '把上文從 0 調到 24 個像素，再按「逐一畫出像素」。然後把前 16 列（row）交給模型，讓它補完整張圖。' },
    observe: { en: 'With no context the bricks become noise with the right share of mortar pixels. With 4 pixels lines appear. With 24 the rows of bricks have the right height (all of them in about four runs out of five), but the upright joints stay irregular, even when the first 16 rows are given: a joint repeats after 10 pixels, farther than this context reaches. Meanwhile the bits per pixel fall, so the model is less and less surprised by its training picture.', zh: '沒有上文時，磚牆變成雜訊，只有灰縫像素的比例正確。有 4 個像素時開始出現線條。有 24 個時，各排磚塊的高度都對了（約五次有四次全對），直向接縫卻仍不規則，即使給了前 16 列也一樣：接縫每 10 個像素才重複一次，超出這段上文看得到的範圍。同時每像素位元數下降，表示模型對訓練影像越來越不意外。' },
    panels: [
      { id: 'a', span: 6, spanM: 6, ratio: 1, label: { en: 'Training picture', zh: '訓練影像' }, caption: { en: 'The only training picture, 32 × 32, two values. Orange frame: a pixel to be predicted. Other frames: its context.', zh: '唯一的訓練影像，32 × 32，只有兩種值。橘框：要預測的像素。其他框線：它的上文。' } },
      { id: 'o', span: 6, spanM: 6, ratio: 1, label: { en: 'Generated picture', zh: '生成的影像' }, caption: { en: 'Drawn from the top left, row by row. Rows above an orange line were given.', zh: '從左上角起逐列畫出。橘線以上是事先給定的列。' } }
    ],
    controls: [
      { id: 'pic', type: 'select', label: { en: 'Training picture', zh: '訓練影像' }, value: 'bricks', options: [{ value: 'bricks', label: { en: 'Bricks', zh: '磚牆' } }, { value: 'waves', label: { en: 'Waves', zh: '波浪' } }, { value: 'stripes', label: { en: 'Stripes', zh: '斜紋' } }] },
      { id: 'k', type: 'range', label: { en: 'Context (pixels)', zh: '上文（像素）' }, min: 0, max: 24, step: 1, value: 4 },
      { id: 'g', type: 'range', label: { en: 'Given rows', zh: '給定的列數' }, min: 0, max: 24, step: 1, value: 0 },
      { id: 'go', type: 'button', primary: true, label: { en: 'Draw pixel by pixel', zh: '逐一畫出像素' }, onClick: function (d) { d.state.n = d.v.g * S; d.every(30, function () { d.state.n += 6; return d.state.n < S * S; }); } },
      { id: 'new', type: 'button', label: { en: 'Other random numbers', zh: '換一組亂數' }, onClick: function (d) { d.state.seed++; } }
    ],
    init: function (d) { d.state.n = S * S; d.state.seed = 1; },
    readouts: [{ id: 'c', label: { en: 'Different contexts seen', zh: '見過的上文種類' } }, { id: 'b', label: { en: 'Bits per pixel, training picture', zh: '每像素位元數（訓練影像）' } }, { id: 'n', label: { en: 'Predictions for one picture', zh: '畫一張圖所需的預測次數' } }],
    draw: function (d) {
      var P = d.memo('P', [d.v.pic], function () { return M.picture(d.v.pic); }), m = d.memo('m', [P, d.v.k], function () { return M.pixTrain(P, d.v.k); }), O = d.memo('O', [m, d.v.g, d.state.seed], function () { return M.pixDraw(P, m, d.v.k, d.v.g, d.state.seed); });
      var p = d.panels.a, g = p.w / S, c = p.ctx, x0 = 16, y0 = 18; paint(d, p, P, S * S, 0);
      c.strokeStyle = d.colors.ink; c.lineWidth = 1.6; for (var i = 0; i < d.v.k; i++) c.strokeRect((x0 + M.OFF[i][0]) * g + 1, (y0 + M.OFF[i][1]) * g + 1, g - 2, g - 2);
      c.strokeStyle = d.colors.c2; c.lineWidth = 3.5; c.strokeRect(x0 * g, y0 * g, g, g);
      if (!d.running()) d.state.n = S * S; paint(d, d.panels.o, O, d.state.n, d.v.g);
      d.out('c', String(m.contexts)); d.out('b', CV.fix(Math.abs(m.bits), 3)); d.out('n', S * (S - d.v.g));
    }
  });

  /* ───────────────────────────── 4. arithmetic in a shared space ───────────────────────────── */
  M.AXES = [{ en: 'dog', zh: '狗' }, { en: 'bird', zh: '鳥' }, { en: 'vehicle', zh: '車輛' }, { en: 'sea', zh: '海' }, { en: 'forest', zh: '森林' }];
  M.IMG = { beach: [0, 0, 0, 1, 0], woods: [0, 0, 0, 0, 1], street: [.1, 0, 1, 0, 0] };
  M.SND = { bark: [1, 0, 0, 0, 0], song: [0, 1, 0, 0, .35], engine: [0, 0, 1, 0, 0] };
  M.LIB = [
    { t: { en: 'dog on a sofa', zh: '沙發上的狗' }, v: [1, 0, 0, 0, 0] }, { t: { en: 'empty beach', zh: '空曠的海灘' }, v: [0, 0, 0, 1, 0] }, { t: { en: 'dog at the beach', zh: '海灘上的狗' }, v: [1, 0, 0, 1, 0] },
    { t: { en: 'dog in a forest', zh: '森林裡的狗' }, v: [1, 0, 0, 0, 1] }, { t: { en: 'gull over the sea', zh: '海上的海鷗' }, v: [0, 1, 0, 1, 0] }, { t: { en: 'bird on a branch', zh: '樹枝上的鳥' }, v: [0, 1, 0, 0, .8] },
    { t: { en: 'motorboat', zh: '汽艇' }, v: [0, 0, 1, 1, 0] }, { t: { en: 'truck in a forest', zh: '森林裡的卡車' }, v: [0, 0, 1, 0, 1] }, { t: { en: 'busy street', zh: '繁忙的街道' }, v: [0, 0, 1, 0, 0] }, { t: { en: 'dog in a car', zh: '車裡的狗' }, v: [1, 0, 1, 0, 0] }
  ];
  function unit(v) { var n = Math.hypot.apply(null, v); return v.map(function (a) { return a / n; }); }
  M.mix = function (a, b, w) { a = unit(a); b = unit(b); return unit(a.map(function (x, i) { return (1 - w) * x + w * b[i]; })); };
  M.rank = function (q) { return M.LIB.map(function (o) { var u = unit(o.v), s = 0; u.forEach(function (x, i) { s += x * q[i]; }); return { t: o.t, s: s }; }).sort(function (a, b) { return b.s - a.s; }); };
  reg('gen-bind', {
    title: { en: 'A picture plus a sound', zh: '一張影像加上一段聲音' },
    try: { en: 'Read the best match for beach plus barking. Move the weight to 0 and to 1. Then change the sound and the picture.', zh: '先看「海灘＋狗叫聲」的最佳配對，再把權重分別移到 0 與 1。接著更換聲音與影像。' },
    observe: { en: 'For beach and barking: at weight 0 only the picture counts and the empty beach wins, at weight 1 only the sound counts and the dog on a sofa wins, and in the middle the winner contains both. Nothing new is drawn; the best entry of a fixed list is looked up.', zh: '以海灘與狗叫聲為例：權重為 0 時只看影像，空曠的海灘勝出；權重為 1 時只看聲音，沙發上的狗勝出；權重在中間時，勝出的影像兩者兼具。這裡沒有畫出任何新影像，只是從固定的清單裡找出最接近的一項。' },
    panels: [
      { id: 'v', span: 5, height: function () { return 300; }, label: { en: 'The query vector', zh: '查詢向量' }, caption: { en: 'Blue: share from the picture. Orange: share from the sound. The five meanings are set by hand; the directions of a trained space have no names.', zh: '藍色：來自影像的部分。橘色：來自聲音的部分。五個方向的意義是人工設定的；訓練得到的空間，各方向並沒有名稱。' } },
      { id: 'r', span: 7, height: function () { return 300; }, label: { en: 'Cosine similarity with ten pictures', zh: '與十張影像的餘弦相似度' }, caption: { en: 'Ten pictures, represented by words, sorted by similarity to the query.', zh: '十張影像（以文字代表），依與查詢向量的相似度排序。' } }
    ],
    controls: [
      { id: 'im', type: 'select', label: { en: 'Picture', zh: '影像' }, value: 'beach', options: [{ value: 'beach', label: { en: 'Beach', zh: '海灘' } }, { value: 'woods', label: { en: 'Forest', zh: '森林' } }, { value: 'street', label: { en: 'Street', zh: '街道' } }] },
      { id: 'sn', type: 'select', label: { en: 'Sound', zh: '聲音' }, value: 'bark', options: [{ value: 'bark', label: { en: 'Barking', zh: '狗叫聲' } }, { value: 'song', label: { en: 'Birdsong', zh: '鳥鳴' } }, { value: 'engine', label: { en: 'Engine', zh: '引擎聲' } }] },
      { id: 'w', type: 'range', label: { en: 'Weight of the sound', zh: '聲音的權重' }, min: 0, max: 1, step: .05, value: .5 }
    ],
    readouts: [{ id: 'b', label: { en: 'Best match', zh: '最佳配對' } }, { id: 's', label: { en: 'Its similarity', zh: '相似度' }, digits: 3 }],
    draw: function (d) {
      var a = unit(M.IMG[d.v.im]), b = unit(M.SND[d.v.sn]), w = d.v.w, q = M.mix(a, b, w), n = Math.hypot.apply(null, a.map(function (x, i) { return (1 - w) * x + w * b[i]; }));
      var p = d.panels.v, c = p.ctx, lw = 66, W = p.w - lw - 48, rh = p.h / 5;
      M.AXES.forEach(function (t, i) { var y = i * rh + rh * .25, x1 = W * (1 - w) * a[i] / n, x2 = W * w * b[i] / n; D.text(c, t, lw - 8, i * rh + rh / 2, { size: 13, align: 'right', base: 'middle' }); D.line(c, lw, i * rh + 4, lw, (i + 1) * rh - 4, d.colors.ruleStrong, 1); c.fillStyle = d.colors.c1; c.fillRect(lw, y, x1, rh * .5); c.fillStyle = d.colors.c2; c.fillRect(lw + x1, y, x2, rh * .5); D.text(c, CV.fix(q[i], 2), lw + x1 + x2 + 6, i * rh + rh / 2, { size: 12, base: 'middle', color: d.colors.ink2 }); });
      var R = M.rank(q); p = d.panels.r; c = p.ctx; lw = 134; W = p.w - lw - 44; rh = p.h / R.length;
      R.forEach(function (o, i) { D.text(c, o.t, lw - 8, i * rh + rh / 2, { size: 13, align: 'right', base: 'middle', bold: !i }); c.fillStyle = i ? d.colors.c1Soft : d.colors.c3; c.fillRect(lw, i * rh + 4, W * Math.max(0, o.s), rh - 8); D.text(c, CV.fix(o.s, 2), lw + W * Math.max(0, o.s) + 6, i * rh + rh / 2, { size: 12, base: 'middle', color: d.colors.ink2 }); });
      d.out('b', R[0].t); d.out('s', R[0].s);
    }
  });

  /* ───────────────────────────── 5. examples in the prompt as evidence ───────────────────────────── */
  M.RULES = [
    { id: 'copy', t: { en: 'repeat x', zh: '照抄 x' }, f: function (x) { return x; }, p: .3 }, { id: 'inc', t: { en: 'x + 1', zh: 'x + 1' }, f: function (x) { return x + 1; }, p: .25 },
    { id: 'add', t: { en: 'x + 2', zh: 'x + 2' }, f: function (x) { return x + 2; }, p: .12 }, { id: 'dbl', t: { en: '2 · x', zh: '2 · x' }, f: function (x) { return 2 * x; }, p: .15 },
    { id: 'sq', t: { en: 'x · x', zh: 'x · x' }, f: function (x) { return x * x; }, p: .1 }, { id: 'neg', t: { en: '10 − x', zh: '10 − x' }, f: function (x) { return 10 - x; }, p: .08 }
  ];
  M.XS = [2, 3, 5]; M.QUERY = 7; M.EPS = .05;
  function rule(id) { return M.RULES.filter(function (r) { return r.id === id; })[0]; }
  /* posterior over the rules: prior × likelihoods; an answer follows the rule with 1 − EPS, otherwise it is any of 100 numbers.
     An instruction raises the prior of the named rule to 0.9. */
  M.posterior = function (ex, instr) {
    var w = M.RULES.map(function (r) { var p = !instr ? r.p : r.id === instr ? .9 : .1 * r.p / (1 - rule(instr).p); ex.forEach(function (e) { p *= (r.f(e[0]) === e[1] ? 1 - M.EPS : 0) + M.EPS / 100; }); return p; }), s = w.reduce(function (a, b) { return a + b; }, 0);
    return w.map(function (x) { return x / s; });
  };
  M.examples = function (task, k, bad) { var f = rule(task).f; return M.XS.slice(0, k).map(function (x, i) { return [x, f(x) + (bad && i === k - 1 ? 17 : 0)]; }); };
  reg('gen-prompt', {
    title: { en: 'Examples in the prompt, seen as evidence', zh: '把提示中的例子看成證據' },
    try: { en: 'Add the examples one at a time and watch the answer for 7. Go back to one example and change the intended task. Then set the examples to 0 and tick the instruction.', zh: '一次增加一個例子，觀察模型對 7 的回答。回到只有一個例子時，更換想要的任務。最後把例子數設為 0，改勾選「加上指令」。' },
    observe: { en: 'Without examples the habit from training wins: repeat x. The example 2 → 4 fits three rules at once, so with one example the intended task makes no difference. The second example decides. A clear instruction does the same without any example.', zh: '沒有例子時，由訓練得到的習慣勝出：照抄 x。例子 2 → 4 同時符合三條規則，因此只有一個例子時，換成哪個任務結果都一樣，要到第二個例子才能分出高下。清楚的指令不需要例子也能做到。' },
    panels: [
      { id: 'r', span: 6, height: function () { return 260; }, label: { en: 'Belief in each rule', zh: '對每條規則的相信程度' }, caption: { en: 'Wide bar: before reading the prompt (set by hand). Narrow bar: after reading it, by Bayes’ rule.', zh: '寬長條：讀提示之前（人工設定）。窄長條：讀提示之後，由貝氏定理算出。' } },
      { id: 'y', span: 6, height: function () { return 260; }, label: { en: 'Prompt and answer distribution', zh: '提示與答案的分布' }, caption: { en: 'Left: the prompt. Right: the probability of each answer to its last line.', zh: '左：提示的內容。右：最後一行各種答案的機率。' } }
    ],
    controls: [
      { id: 'task', type: 'select', label: { en: 'Intended task', zh: '想要的任務' }, value: 'sq', options: [{ value: 'sq', label: { en: 'Square', zh: '平方' } }, { value: 'dbl', label: { en: 'Double', zh: '兩倍' } }, { value: 'add', label: { en: 'Add 2', zh: '加 2' } }] },
      { id: 'k', type: 'range', label: { en: 'Solved examples', zh: '已解出的例子數' }, min: 0, max: 3, step: 1, value: 1 },
      { id: 'ins', type: 'checkbox', label: { en: 'Add an instruction that names the task', zh: '加上寫明任務的指令' }, value: false },
      { id: 'bad', type: 'checkbox', label: { en: 'Last example has a wrong answer', zh: '最後一個例子的答案是錯的' }, value: false }
    ],
    readouts: [{ id: 'a', label: { en: 'Most likely answer', zh: '最可能的答案' } }, { id: 'p', label: { en: 'Its probability', zh: '機率' } }, { id: 'w', label: { en: 'Weights changed', zh: '改動的權重數' } }],
    draw: function (d) {
      var ex = M.examples(d.v.task, d.v.k, d.v.bad), P = M.posterior(ex, d.v.ins ? d.v.task : null), p = d.panels.r, c = p.ctx, lw = 70, W = p.w - lw - 50, rh = p.h / 6;
      M.RULES.forEach(function (r, i) { var y = i * rh; D.text(c, r.t, lw - 8, y + rh / 2, { size: 14, align: 'right', base: 'middle' }); c.fillStyle = d.colors.c1Soft; c.fillRect(lw, y + 5, W * r.p, rh - 10); c.fillStyle = d.colors.c1; c.fillRect(lw, y + rh * .3, W * P[i], rh * .4); D.text(c, CV.fix(100 * P[i], 0) + '%', lw + W * Math.max(r.p, P[i]) + 6, y + rh / 2, { size: 12, base: 'middle', color: d.colors.ink2 }); });
      p = d.panels.y; c = p.ctx; var y = 20, name = { sq: { en: 'Square it.', zh: '求平方。' }, dbl: { en: 'Double it.', zh: '求兩倍。' }, add: { en: 'Add 2.', zh: '加 2。' } }[d.v.task];
      if (d.v.ins) { D.text(c, name, 8, y, { size: 14 }); y += 24; } ex.forEach(function (e, i) { D.text(c, e[0] + ' → ' + e[1], 8, y, { size: 14, color: d.v.bad && i === ex.length - 1 ? d.colors.c2 : d.colors.ink }); y += 24; }); D.text(c, M.QUERY + ' → ?', 8, y, { size: 14, bold: true });
      var A = {}; M.RULES.forEach(function (r, i) { var v = r.f(M.QUERY); A[v] = (A[v] || 0) + P[i]; }); var a = Object.keys(A).map(function (v) { return { v: v, p: A[v] }; }).sort(function (m, n) { return n.p - m.p; });
      var x0 = p.w * .42, WW = p.w - x0 - 50, r2 = p.h / a.length; a.forEach(function (o, i) { D.text(c, o.v, x0 - 8, i * r2 + r2 / 2, { size: 14, align: 'right', base: 'middle', bold: !i }); c.fillStyle = i ? d.colors.c1 : d.colors.c3; c.fillRect(x0, i * r2 + r2 * .28, Math.max(1, WW * o.p), r2 * .44); D.text(c, CV.fix(100 * o.p, 0) + '%', x0 + WW * o.p + 6, i * r2 + r2 / 2, { size: 12, base: 'middle', color: d.colors.ink2 }); });
      d.out('a', a[0].v); d.out('p', CV.fix(100 * a[0].p, 1) + '%'); d.out('w', '0');
    }
  });

  /* ───────────────────────────── 6. planning once or looking again ───────────────────────────── */
  /* the robot believes that each step moves it exactly as commanded; in truth the floor pushes it sideways */
  M.walk = function (every, drift, moved, seed) {
    var r = CV.rng(seed), pos = [0, 0], est = [0, 0], goal = [12, 3], bel = goal.slice(), path = [[0, 0]], looks = 1;
    for (var t = 0; t < 60; t++) {
      if (moved && t === 6) goal = [12, 6.5];
      if (t && every && t % every === 0) { est = pos.slice(); bel = goal.slice(); looks++; }
      var dx = bel[0] - est[0], dy = bel[1] - est[1], n = Math.hypot(dx, dy); if (n < .05) break; var s = Math.min(.6, n), ux = dx / n * s, uy = dy / n * s, a = r.normal(0, .5), b = r.normal(0, .5);
      est = [est[0] + ux, est[1] + uy]; pos = [pos[0] + ux + drift * a, pos[1] + uy - drift * (1 + b)]; path.push(pos.slice());
    }
    return { path: path, goal: goal, looks: looks, err: Math.hypot(pos[0] - goal[0], pos[1] - goal[1]) };
  };
  M.meanErr = function (every, drift, moved) { var s = 0; for (var i = 1; i <= 100; i++) s += M.walk(every, drift, moved, i).err / 100; return s; };
  reg('gen-loop', {
    title: { en: 'Plan once, or look again?', zh: '只規劃一次，還是邊走邊看？' },
    try: { en: 'Set the drift to 0, then raise it to 0.2. Move the interval between looks from 1 to 12. Then let the goal be moved while the robot is walking.', zh: '先把偏移設為 0，再提高到 0.2。把觀察間隔從 1 調到 12。最後讓目標在機器人行走途中被移動。' },
    observe: { en: 'Without drift one plan is enough. With drift the single plan ends below the goal, although the robot believes that it has arrived. Looking again ends closer, and on average short intervals do better than long ones. The curve is not smooth, because the result also depends on how many steps the robot takes after its last look. A goal that has moved is noticed only at the next look, so the single plan never notices it.', zh: '沒有偏移時，規劃一次就夠。有偏移時，只規劃一次的機器人停在目標下方，卻以為自己到了。重新觀察的結果較近，而且平均而言，間隔短比間隔長好。曲線並不平滑，因為結果也取決於最後一次觀察之後又走了幾步。目標被移動後，要到下一次觀察才會發現，所以只規劃一次的機器人永遠不會知道。' },
    panels: [
      { id: 'm', span: 7, ratio: .76, label: { en: 'Paths seen from above', zh: '從上方看的路徑' }, caption: { en: 'Orange, dashed: one plan from the first look. Green: looks again at the chosen interval. Circle: the goal.', zh: '橘色虛線：只依第一眼規劃。綠色：依選定的間隔重新觀察。圓圈：目標。' } },
      { id: 'e', span: 5, ratio: 1.06, label: { en: 'Mean final distance against the interval', zh: '平均最終距離隨觀察間隔的變化' }, caption: { en: 'Mean over 100 random runs for every interval. The dashed line is the single plan.', zh: '每個間隔取 100 次隨機模擬的平均。虛線是只規劃一次的結果。' } }
    ],
    controls: [
      { id: 'k', type: 'range', label: { en: 'Steps between looks', zh: '觀察間隔（步）' }, min: 1, max: 12, step: 1, value: 4 },
      { id: 'dr', type: 'range', label: { en: 'Drift per step', zh: '每步的偏移' }, min: 0, max: .3, step: .02, value: .14 },
      { id: 'mv', type: 'checkbox', label: { en: 'Someone moves the goal', zh: '途中有人移動目標' }, value: false },
      { id: 'new', type: 'button', label: { en: 'Other random numbers', zh: '換一組亂數' }, onClick: function (d) { d.state.seed++; } }
    ],
    init: function (d) { d.state.seed = 1; },
    readouts: [{ id: 'a', label: { en: 'Final distance, one plan', zh: '最終距離：只規劃一次' } }, { id: 'b', label: { en: 'Final distance, looking again', zh: '最終距離：重新觀察' } }, { id: 'n', label: { en: 'Looks taken', zh: '觀察次數' } }],
    draw: function (d) {
      var A = M.walk(0, d.v.dr, d.v.mv, d.state.seed), B = M.walk(d.v.k, d.v.dr, d.v.mv, d.state.seed), p = d.panels.m, c = p.ctx, k = p.w / 16.5, X = function (x) { return (x + 1.5) * k; }, Y = function (y) { return p.h - (y + 5.4) * k; };
      for (var i = 0; i < 17; i++) { D.line(c, i * k, 0, i * k, p.h, d.colors.rule, 1); if (i * k < p.h) D.line(c, 0, i * k, p.w, i * k, d.colors.rule, 1); }
      if (d.v.mv) { D.ellipse(c, X(12), Y(3), 10, 10, 0, d.colors.ink3, null, 1.2); D.arrow(c, X(12), Y(3) - 13, X(12), Y(6.5) + 15, d.colors.ink3, 1.4); }
      D.ellipse(c, X(A.goal[0]), Y(A.goal[1]), 11, 11, 0, d.colors.ink, null, 2.4);
      var line = function (P, col, dash) { c.save(); c.strokeStyle = col; c.lineWidth = 2.6; c.setLineDash(dash ? [6, 5] : []); c.beginPath(); P.forEach(function (q, j) { if (j) c.lineTo(X(q[0]), Y(q[1])); else c.moveTo(X(q[0]), Y(q[1])); }); c.stroke(); c.restore(); var e = P[P.length - 1]; D.dot(c, X(e[0]), Y(e[1]), 6, col, d.colors.paper); };
      line(A.path, d.colors.c2, true); line(B.path, d.colors.c3, false); D.text(c, { en: 'start', zh: '起點' }, X(0) - 6, Y(0) + 20, { size: 13, halo: true });
      var E = d.memo('e', [d.v.dr, d.v.mv], function () { var y = []; for (var q = 1; q <= 12; q++) y.push(M.meanErr(q, d.v.dr, d.v.mv)); return { y: y, one: M.meanErr(0, d.v.dr, d.v.mv) }; });
      p = d.panels.e; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [.5, 12.5], ylim: [0, 1.2 * Math.max(1, E.one, Math.max.apply(null, E.y))], xticks: [1, 4, 8, 12], xlabel: { en: 'steps between looks', zh: '觀察間隔（步）' }, ylabel: { en: 'mean final distance', zh: '平均最終距離' }, legend: false, series: [{ type: 'hline', y: E.one, dash: true, color: d.colors.c2, label: { en: 'one plan', zh: '只規劃一次' } }, { type: 'line', x: E.y.map(function (_, j) { return j + 1; }), y: E.y, color: d.colors.c3 }, { type: 'scatter', x: [d.v.k], y: [E.y[d.v.k - 1]], color: d.colors.c3, r: 6 }] });
      d.out('a', CV.fix(A.err, 2)); d.out('b', CV.fix(B.err, 2)); d.out('n', String(B.looks));
    }
  });

  /* ───────────────────────────── 7. parameters, data and compute ───────────────────────────── */
  /* parameters and training operations as printed in the papers; Chinchilla: 6ND from the numbers in its table */
  M.MODELS = [['BERT-Large', 355e6, 5.33e20, 2018], ['T5-11B', 11e9, 3.3e22, 2019], ['GPT-3', 174.6e9, 3.14e23, 2020], ['Gopher', 280e9, 6.3e23, 2021], ['Chinchilla', 70e9, 6 * 70e9 * 1.4e12, 2022], ['PaLM', 540e9, 2.56e24, 2022], ['Llama 3', 405e9, 3.8e25, 2024]];
  M.flops = function (N, T) { return 6 * N * T; };
  reg('gen-scale', {
    title: { en: 'What does a training run cost?', zh: '訓練一次要花多少計算？' },
    try: { en: 'Set N to 1.6 × 10¹¹ and D to 3.2 × 10¹¹, close to GPT-3. Then raise D by a factor of ten, and after that N.', zh: '把 N 設為 1.6 × 10¹¹、D 設為 3.2 × 10¹¹，接近 GPT-3。接著把 D 調高十倍，再把 N 調高十倍。' },
    observe: { en: 'Your point lands next to GPT-3. A factor of ten in either slider is a factor of ten in operations, so both together cost a hundred times as much. Chinchilla lies far to the left of Gopher at almost the same height: fewer parameters, more data, a similar bill.', zh: '你的點會落在 GPT-3 旁邊。任一滑桿乘以十，運算量就乘以十，兩者都乘就是一百倍。Chinchilla 位於 Gopher 左方較遠處，高度卻幾乎相同：參數較少、資料較多，花費相近。' },
    panels: [{ id: 'g', span: 12, height: function (w) { return w < 520 ? 380 : 420; }, label: { en: 'Training operations against parameters', zh: '訓練運算量對參數量' }, caption: { en: 'Both axes are logarithmic. Dashed lines: $6ND$ for a fixed number of tokens $D$. Large orange dot: your choice.', zh: '兩軸皆為對數刻度。虛線：token 數 $D$ 固定時的 $6ND$。較大的橘點：你的設定。' } }],
    controls: [
      { id: 'n', type: 'range', label: { en: 'Parameters N', zh: '參數量 N' }, min: 8, max: 12.5, step: .1, value: 9.5, format: function (v) { return sci(Math.pow(10, v)); } },
      { id: 't', type: 'range', label: { en: 'Training tokens D', zh: '訓練 token 數 D' }, min: 9, max: 13.5, step: .1, value: 11, format: function (v) { return sci(Math.pow(10, v)); } }
    ],
    readouts: [{ id: 'c', label: { en: 'Operations, 6ND', zh: '運算量 6ND' } }, { id: 'd', label: { en: 'Days on 1,000 processors', zh: '1,000 個處理器所需天數' } }, { id: 'm', label: { en: 'Size of the weights, 2 bytes each', zh: '權重大小（每個 2 位元組）' } }],
    draw: function (d) {
      var N = Math.pow(10, d.v.n), T = Math.pow(10, d.v.t), C = M.flops(N, T), p = d.panels.g, small = p.w < 520;
      var ser = [9, 10, 11, 12, 13].map(function (t) { return { type: 'line', x: [7.9, 12.7], y: [L10(6) + 7.9 + t, L10(6) + 12.7 + t], color: d.colors.ruleStrong, width: 1.2, dash: true }; });
      ser.push({ type: 'scatter', x: M.MODELS.map(function (m) { return L10(m[1]); }), y: M.MODELS.map(function (m) { return L10(m[2]); }), color: d.colors.c1, r: 5 }, { type: 'scatter', x: [d.v.n], y: [L10(C)], color: d.colors.c2, r: 8 });
      var q = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [7.9, 12.7], ylim: [17.5, 27.5], xticks: [8, 9, 10, 11, 12], yticks: [18, 20, 22, 24, 26], xfmt: pow10, yfmt: pow10, xlabel: { en: 'parameters', zh: '參數量' }, ylabel: { en: 'training operations', zh: '訓練運算量' }, legend: false, series: ser });
      [9, 11, 13].forEach(function (t) { D.text(p.ctx, 'D = ' + pow10(t), q.X(7.95), q.Y(L10(6) + 7.95 + t) - 12, { size: 12, color: d.colors.ink3, halo: true }); });
      var side = { 'GPT-3': [-2, 21, 'left'], Gopher: [10, 10, 'left'] };
      M.MODELS.forEach(function (m) { var s = side[m[0]] || [-9, -5, 'right']; D.text(p.ctx, m[0] + (small ? '' : ' (' + m[3] + ')'), q.X(L10(m[1])) + s[0], q.Y(L10(m[2])) + s[1], { size: 12, align: s[2], halo: true }); });
      var days = C / (1000 * 5e14) / 86400, gb = 2 * N / 1e9; d.out('c', sci(C)); d.out('d', days < .1 ? { en: 'less than 0.1', zh: '不到 0.1' } : CV.fix(days, days < 10 ? 1 : 0)); d.out('m', gb < 1000 ? CV.fix(gb, gb < 10 ? 1 : 0) + ' GB' : CV.fix(gb / 1000, 1) + ' TB');
    }
  });
})();
