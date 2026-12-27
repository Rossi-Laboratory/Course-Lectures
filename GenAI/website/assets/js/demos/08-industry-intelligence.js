/* Chapter 8, Generative AI in industry: interactive figures.
   Every number is computed here from the controls. The formulas are upper bounds (peak bandwidth, peak compute), not measurements.
   Pattern used below: first the arithmetic as plain functions in CV.edge, then the demo that draws it. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, E = CV.edge = {};     // CV.edge: the arithmetic, open to test scripts
  var SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  function pow10(v) { return '10' + String(Math.round(v)).split('').map(function (c) { return SUP[c]; }).join(''); }
  function lg(v) { return Math.log(v) / Math.LN10; }
  function seq(a, b, s) { var r = []; for (var v = a; v <= b + 1e-9; v += s) r.push(v); return r; }
  function pick(list, unit) { return function (i) { return list[Math.round(i)] + ' ' + unit; }; }
  function big(v) { return v >= 1e12 ? CV.fmt(v / 1e12, 3) + ' × 10¹²' : v >= 1e9 ? CV.fmt(v / 1e9, 3) + ' × 10⁹' : CV.fmt(v / 1e6, 3) + ' × 10⁶'; }

  /* ───────────────────────────── 1. a capability profile and its level ───────────────────────────── */
  var TASKS = 8, LEFT = .28, TOP = .03, BOT = .91;                                // the plot area as fractions of the panel
  var LEVELS = [{ en: 'below 1', zh: '未達 1' }, { en: '1 Emerging', zh: '1 初現' }, { en: '2 Competent', zh: '2 勝任' }, { en: '3 Expert', zh: '3 專家' }, { en: '4 Exceptional', zh: '4 卓越' }, { en: '5 Superhuman', zh: '5 超越人類' }];
  var PROFILE = { mixed: [2.5, 2.4, 1.5, 1.6, 1.3, 2.2, 1.4, 1.2], chess: [.3, .3, 5.5, .3, .3, .3, .3, .3], even: [2.4, 2.5, 2.3, 2.6, 2.4, 2.2, 2.5, 2.3] };
  /* highest level reached by at least `need` tasks */
  E.level = function (scores, need) { for (var L = 5; L > 0; L--) if (scores.filter(function (s) { return Math.floor(s) >= L; }).length >= need) return L; return 0; };
  function colX(i) { return LEFT + (1 - LEFT - .02) * (i + .5) / TASKS; }
  function yOf(s) { return BOT - (BOT - TOP) * s / 6; }
  function sOf(y) { return CV.clamp((BOT - y) / (BOT - TOP) * 6, 0, 5.99); }
  function setProfile(d) { PROFILE[d.v.who].forEach(function (s, i) { d.set('t' + i, { x: colX(i), y: yOf(s) }); }); }
  reg('agi-profile', {
    title: { en: 'From eight task scores to one level', zh: '從八項任務的表現得出一個等級' },
    try: { en: 'Choose “One superb skill”, then “Even profile”. Then return to “Uneven assistant” and drag tasks up until the general level changes.', zh: '先選「單項絕技」，再選「均衡型」。接著回到「能力不均的助理」，把任務往上拖，直到通用等級改變為止。' },
    observe: { en: 'One superb skill gives a level 5 narrow system and no general level at all. The even profile never exceeds level 2 on any task, yet it is the only one of the three that reaches general level 2.', zh: '單項絕技是第 5 級的專用系統，卻完全達不到任何通用等級。均衡型沒有一項任務超過第 2 級，卻是三者中唯一達到通用第 2 級的。' },
    panels: [{ id: 'im', span: 12, height: function (w) { return w * (w < 500 ? 1.05 : .5); }, label: { en: 'Performance on eight kinds of task (invented scores)', zh: '八類任務的表現（虛構的分數）' }, caption: { en: 'Tasks: 1 writing, 2 coding, 3 board games, 4 mathematics, 5 facts, 6 pictures, 7 learning a new skill, 8 knowing when to ask for help. Orange line: general level.', zh: '任務：1 寫作、2 程式、3 棋類、4 數學、5 事實、6 看圖、7 學習新技能、8 知道何時該求助。橘線：通用等級。' } }],
    points: PROFILE.mixed.map(function (s, i) { return { id: 't' + i, panel: 'im', x: colX(i), y: yOf(s), color: 'c1', bounds: [0, TOP, 1, BOT], step: .03, snap: function (x, y) { return [colX(i), y]; }, label: { en: 'Task ' + (i + 1), zh: '任務 ' + (i + 1) } }; }),
    controls: [
      { id: 'who', type: 'select', label: { en: 'System', zh: '系統' }, value: 'mixed', options: [{ value: 'mixed', label: { en: 'Uneven assistant', zh: '能力不均的助理' } }, { value: 'chess', label: { en: 'One superb skill', zh: '單項絕技' } }, { value: 'even', label: { en: 'Even profile', zh: '均衡型' } }], onChange: setProfile },
      { id: 'need', type: 'range', label: { en: '“Most tasks” means at least', zh: '「大多數任務」指至少' }, min: 4, max: 8, step: 1, value: 6, format: function (v) { return v + ' / 8'; } }
    ],
    readouts: [{ id: 'g', label: { en: 'General level', zh: '通用等級' } }, { id: 'b', label: { en: 'Best single task', zh: '最佳單項' } }, { id: 'n', label: { en: 'Tasks at the next level', zh: '達到下一級的任務數' } }],
    draw: function (d) {
      var p = d.panels.im, c = p.ctx, S = seq(0, TASKS - 1, 1).map(function (i) { return sOf(d.pts['t' + i].y); }), g = E.level(S, d.v.need), k, y;
      for (k = 0; k < 6; k++) { y = yOf(k) * p.h; D.line(c, LEFT * p.w, y, p.w * .99, y, k ? d.colors.rule : d.colors.ink3, 1); D.text(c, LEVELS[k], 4, (yOf(k + .5)) * p.h, { size: 12, base: 'middle', color: k === g && g ? d.colors.c2 : d.colors.ink2, bold: k === g && g > 0 }); }
      S.forEach(function (s, i) { var x = colX(i) * p.w, w = Math.min(26, p.w * .05); c.fillStyle = d.colors.c1Soft; c.fillRect(x - w / 2, yOf(s) * p.h, w, (yOf(0) - yOf(s)) * p.h); D.text(c, String(i + 1), x, BOT * p.h + 17, { size: 13, align: 'center', color: d.colors.ink }); });
      if (g) D.line(c, LEFT * p.w, yOf(g) * p.h, p.w * .99, yOf(g) * p.h, d.colors.c2, 3);
      d.out('g', g ? LEVELS[g] : { en: 'none', zh: '無' }); d.out('b', LEVELS[E.level(S, 1)]);
      d.out('n', g === 5 ? { en: 'top level', zh: '已是最高級' } : S.filter(function (s) { return Math.floor(s) > g; }).length + ' / ' + d.v.need);
    }
  });

  /* ───────────────────────────── 2. Moore's law ───────────────────────────── */
  var CHIPS = [[1971, 2300], [1972, 3500], [1974, 4500], [1978, 29e3], [1982, 134e3], [1985, 275e3], [1989, 1.2e6], [1993, 3.1e6], [1995, 5.5e6], [1997, 7.5e6], [2000, 42e6], [2006, 291e6], [2020, 16e9], [2024, 208e9]];
  E.moore = function (year, T) { return 2300 * Math.pow(2, (year - 1971) / T); };
  E.off = function (T) { var s = 0; CHIPS.forEach(function (q) { var e = lg(q[1] / E.moore(q[0], T)); s += e * e / CHIPS.length; }); return Math.pow(10, Math.sqrt(s)); };
  reg('moore-doubling', {
    title: { en: 'Which doubling time fits 53 years of chips?', zh: '哪一個倍增時間符合 53 年來的晶片？' },
    try: { en: 'Move the doubling time to 1.5 and then to 3 years. Then look for the value with the smallest typical error.', zh: '把倍增時間調到 1.5 年，再調到 3 年。接著找出典型誤差最小的數值。' },
    observe: { en: 'On a logarithmic axis steady doubling is a straight line. Going from 2 to 2.5 years lowers the end of the line about 40 times, and going from 2 to 1.5 years raises it more than 400 times. The best fit lies near two years.', zh: '在對數座標上，穩定倍增是一條直線。倍增時間從 2 年改為 2.5 年，直線末端會低約 40 倍；從 2 年改為 1.5 年，則會高出 400 倍以上。最符合資料的數值在兩年附近。' },
    panels: [{ id: 'pl', span: 12, height: function (w) { return w * (w < 500 ? .95 : .48); }, label: { en: 'Transistors in one processor', zh: '單一處理器的電晶體數' }, caption: { en: 'Dots: 14 processors, 1971 to 2024. Line: 2,300 transistors in 1971, doubled at the chosen rate.', zh: '圓點：1971 至 2024 年的 14 款處理器。直線：從 1971 年的 2,300 個電晶體開始，依所選速度倍增。' } }],
    controls: [{ id: 'T', type: 'range', label: { en: 'Doubling time', zh: '倍增時間' }, min: 1.5, max: 3, step: .05, value: 2, format: function (v) { return CV.t({ en: CV.fix(v, 2) + ' years', zh: CV.fix(v, 2) + ' 年' }); } }],
    readouts: [{ id: 'n', label: { en: 'Doublings, 1971 to 2024', zh: '1971 至 2024 年的倍增次數' } }, { id: 'p', label: { en: 'Predicted for 2024', zh: '2024 年的預測值' } }, { id: 'r', label: { en: 'Prediction ÷ actual (2024)', zh: '預測 ÷ 實際（2024）' } }, { id: 'e', label: { en: 'Typical error, all chips', zh: '典型誤差（全部晶片）' } }],
    draw: function (d) {
      var p = d.panels.pl, T = d.v.T, end = E.moore(2024, T);
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [1969, 2027], ylim: [3, 14.3], xticks: p.w < 500 ? [1970, 1990, 2010] : seq(1970, 2020, 10), xfmt: String, yticks: seq(4, 14, 2), yfmt: pow10, xlabel: { en: 'year', zh: '年' }, ylabel: { en: 'transistors', zh: '電晶體數' },
        series: [{ type: 'line', x: [1971, 2024], y: [lg(2300), lg(end)], color: d.colors.c2, label: { en: 'steady doubling', zh: '穩定倍增' } }, { type: 'scatter', x: CHIPS.map(function (q) { return q[0]; }), y: CHIPS.map(function (q) { return lg(q[1]); }), color: d.colors.c1, r: 5, label: { en: 'processors', zh: '處理器' } }] });
      d.out('n', CV.fix(53 / T, 1)); d.out('p', big(end)); d.out('r', CV.fmt(end / 208e9, 3) + '×'); d.out('e', { en: 'factor ' + CV.fix(E.off(T), 2), zh: CV.fix(E.off(T), 2) + ' 倍' });
    }
  });

  /* ───────────────────────────── 3. latency budget ───────────────────────────── */
  var UP = 20e6, PROMPT = 100, EREAD = .6e-3, CREAD = .1e-3, CRATE = 80;            // bit/s; tokens; s per prompt token on device and server; tokens/s on the server
  E.latency = function (o) {
    var cloud = [o.rtt / 1e3, o.mb * 8e6 / UP, o.queue / 1e3, PROMPT * CREAD, o.n / CRATE], edge = [0, 0, 0, PROMPT * EREAD, o.n / o.rate], sum = function (a, k) { return a.slice(0, k).reduce(function (x, y) { return x + y; }, 0); };
    return { cloud: cloud, edge: edge, c1: sum(cloud, 4), e1: sum(edge, 4), c: sum(cloud, 5), e: sum(edge, 5), even: o.rate >= CRATE ? Infinity : Math.max(0, (sum(cloud, 4) - sum(edge, 4)) / (1 / o.rate - 1 / CRATE)) };
  };
  reg('edge-latency', {
    title: { en: 'Where does the waiting time go?', zh: '等待的時間花在哪裡？' },
    try: { en: 'Lower the answer length to 5 tokens. Then set it to 60 and raise the upload to 5 MB, as for a photo.', zh: '把回答長度降到 5 個 token。接著設為 60，並把上傳量提高到 5 MB，相當於一張照片。' },
    observe: { en: 'The fast server wins for long text answers. The device wins when the answer is short, because the round trip and the queue are paid before the first token, and when much data would have to be uploaded first.', zh: '回答很長時，快速的伺服器勝出。回答很短時，裝置勝出，因為往返與排隊的時間在第一個 token 之前就得付出；需要先上傳大量資料時也是如此。' },
    panels: [{ id: 'im', span: 12, height: function (w) { return w * (w < 500 ? .75 : .34); }, label: { en: 'Time until the answer is complete', zh: '回答完成所需的時間' }, caption: { en: 'Assumed and fixed: a prompt of 100 tokens; the device reads it at 0.6 ms per token, the server at 0.1 ms; the server writes 80 tokens/s; uplink 20 Mbit/s.', zh: '固定的假設：提示長度 100 個 token；裝置讀取每個 token 需 0.6 ms，伺服器需 0.1 ms；伺服器每秒寫出 80 個 token；上傳速度 20 Mbit/s。' } }],
    controls: [
      { id: 'n', type: 'range', label: { en: 'Answer length', zh: '回答長度' }, min: 5, max: 500, step: 5, value: 100, unit: ' tokens' },
      { id: 'rate', type: 'range', label: { en: 'Device writes', zh: '裝置寫出速度' }, min: 5, max: 60, step: 1, value: 30, unit: ' tokens/s' },
      { id: 'rtt', type: 'range', label: { en: 'Network round trip', zh: '網路往返時間' }, min: 10, max: 400, step: 10, value: 60, unit: ' ms' },
      { id: 'queue', type: 'range', label: { en: 'Queue at the server', zh: '伺服器排隊時間' }, min: 0, max: 2000, step: 50, value: 200, unit: ' ms' },
      { id: 'mb', type: 'range', label: { en: 'Data to upload', zh: '上傳資料量' }, min: 0, max: 10, step: .5, value: 0, unit: ' MB' }
    ],
    readouts: [{ id: 'c1', label: { en: 'First token, cloud', zh: '第一個 token（雲端）' } }, { id: 'e1', label: { en: 'First token, device', zh: '第一個 token（裝置）' } }, { id: 'c', label: { en: 'Complete, cloud', zh: '全部完成（雲端）' } }, { id: 'e', label: { en: 'Complete, device', zh: '全部完成（裝置）' } }, { id: 'b', label: { en: 'Device faster below', zh: '裝置較快的回答長度上限' } }],
    draw: function (d) {
      var r = E.latency(d.v), p = d.panels.im, c = p.ctx, max = Math.max(r.c, r.e), narrow = p.w < 500, x0 = 4, W = p.w - 8, k = W / max, bh = Math.min(38, p.h * .16), col = [d.colors.c4, d.colors.c5, d.colors.ink3, d.colors.c3, d.colors.c1];
      var name = [{ en: 'round trip', zh: '往返' }, { en: 'upload', zh: '上傳' }, { en: 'queue', zh: '排隊' }, { en: 'read prompt', zh: '讀取提示' }, { en: 'write answer', zh: '寫出回答' }];
      [[r.cloud, r.c, { en: 'Cloud', zh: '雲端' }], [r.edge, r.e, { en: 'Device', zh: '裝置' }]].forEach(function (row, j) {
        var y = p.h * (.1 + .32 * j), x = x0; D.text(c, CV.t(row[2]) + '  ' + CV.fix(row[1], 2) + ' s', x0, y, { size: 14, bold: true, color: d.colors.ink, base: 'middle' });
        row[0].forEach(function (t, i) { c.fillStyle = col[i]; c.fillRect(x, y + 12, t * k, bh); x += t * k; });
      });
      var lx = x0, ly = p.h * (narrow ? .8 : .86); name.forEach(function (t, i) { c.font = '13px sans-serif'; var w = c.measureText(CV.t(t)).width + 34; if (lx + w > p.w) { lx = x0; ly += 20; } c.fillStyle = col[i]; c.fillRect(lx, ly - 6, 12, 12); D.text(c, t, lx + 17, ly, { size: 12, base: 'middle', color: d.colors.ink2 }); lx += w; });
      ['c1', 'e1', 'c', 'e'].forEach(function (id) { d.out(id, CV.fix(r[id], 2) + ' s'); });
      d.out('b', r.even === Infinity ? { en: 'any length', zh: '任何長度' } : r.even < 1 ? { en: 'never', zh: '沒有' } : { en: Math.floor(r.even) + ' tokens', zh: Math.floor(r.even) + ' 個 token' });
    }
  });

  /* ───────────────────────────── 4. roofline ───────────────────────────── */
  var PEAK = [1, 2, 5, 10, 20, 40, 80, 160, 312, 500, 1000], BAND = [10, 20, 40, 60, 80, 120, 250, 500, 1000, 2039, 4000];      // TOPS; GB/s
  E.roof = function (peakTops, gbs, I) { return Math.min(peakTops * 1000, gbs * I); };                                           // GOPS
  E.convI = function (bits) { var k = 3, ch = 64, s = 256; return 2 * k * k * ch * ch * s * s / ((k * k * ch * ch + 2 * ch * s * s) * bits / 8); };
  reg('edge-roofline', {
    title: { en: 'The roofline of a device', zh: '裝置的 roofline' },
    try: { en: 'Raise the peak compute from 40 to 1000 TOPS and watch W. Then raise the bandwidth instead. Finally change the weights from 8 to 4 bits.', zh: '把峰值算力從 40 提高到 1000 TOPS，觀察 W。接著改為提高頻寬。最後把權重從 8 位元改成 4 位元。' },
    observe: { en: 'More TOPS lift only the flat part of the roof. Writing one token at a time sits far down the slope, so it gains nothing from them; it gains from bandwidth and from smaller weights. With the starting values the convolution lies just left of the ridge, and a prompt of 512 tokens just right of it.', zh: 'TOPS 增加只會抬高屋頂平坦的部分。逐一寫出 token 的工作位於斜坡底部，因此毫無幫助；提高頻寬或縮小權重才有用。在初始設定下，卷積層位於屋脊點左側不遠處，512 個 token 的提示則在右側不遠處。' },
    panels: [{ id: 'pl', span: 12, height: function (w) { return w * (w < 500 ? 1 : .5); }, label: { en: 'Attainable speed against operational intensity (both logarithmic)', zh: '可達速度與運算強度的關係（兩軸皆為對數）' }, caption: { en: 'W: language model writing one token at a time. R: the same model reading a prompt. C: a 3 × 3 convolution, 64 to 64 channels, 256 × 256 positions.', zh: 'W：語言模型逐一寫出 token。R：同一模型讀取提示。C：3 × 3 卷積，64 到 64 個通道，256 × 256 個位置。' } }],
    controls: [
      { id: 'hw', type: 'select', label: { en: 'Example', zh: '範例' }, value: 'dev', options: [{ value: 'dev', label: { en: 'Device (assumed values)', zh: '裝置（假設值）' } }, { value: 'dc', label: { en: 'Data-centre GPU (A100)', zh: '資料中心 GPU（A100）' } }], onChange: function (d) { var a = d.v.hw === 'dc'; d.set('pk', a ? 8 : 5); d.set('bw', a ? 9 : 3); d.set('b', a ? '16' : '8'); } },
      { id: 'pk', type: 'range', label: { en: 'Peak compute', zh: '峰值算力' }, min: 0, max: 10, step: 1, value: 5, format: pick(PEAK, 'TOPS') },
      { id: 'bw', type: 'range', label: { en: 'Memory bandwidth', zh: '記憶體頻寬' }, min: 0, max: 10, step: 1, value: 3, format: pick(BAND, 'GB/s') },
      { id: 'b', type: 'select', label: { en: 'Bits per value', zh: '每個數值的位元數' }, value: '8', options: ['16', '8', '4'].map(function (v) { return { value: v, label: { en: v, zh: v } }; }) },
      { id: 'n', type: 'range', label: { en: 'Prompt tokens read together', zh: '一起讀取的提示 token 數' }, min: 0, max: 10, step: 1, value: 9, format: function (v) { return String(Math.pow(2, v)); } }
    ],
    readouts: [{ id: 'r', label: { en: 'Ridge', zh: '屋脊點' } }, { id: 'w', label: { en: 'W uses of the peak', zh: 'W 使用的峰值比例' } }, { id: 'p', label: { en: 'R uses of the peak', zh: 'R 使用的峰值比例' } }, { id: 'c', label: { en: 'C uses of the peak', zh: 'C 使用的峰值比例' } }],
    draw: function (d) {
      var P = PEAK[Math.round(d.v.pk)], B = BAND[Math.round(d.v.bw)], b = +d.v.b, I = [16 / b, 16 * Math.pow(2, d.v.n) / b, E.convI(b)], ridge = P * 1000 / B, p = d.panels.pl, xs = seq(-.5, 5.2, .02);
      var A = I.map(function (i) { return E.roof(P, B, i); }), g = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.5, 5.2], ylim: [.5, 6.5], xticks: seq(0, 5, 1), yticks: seq(1, 6, 1), xfmt: pow10, yfmt: pow10, xlabel: { en: 'operations per byte read from memory', zh: '每從記憶體讀取一個位元組所做的運算數' }, ylabel: { en: '10⁹ operations per second', zh: '每秒 10⁹ 次運算' },
        series: [{ type: 'line', x: xs, y: xs.map(function (x) { return lg(E.roof(P, B, Math.pow(10, x))); }), color: d.colors.ink, width: 2.6 }] });
      /* label places: W above left; R straight above; C on the side away from R, so that no letter sits at another point */
      var side = I[1] >= I[2] ? 'l' : 'r', at = [[-9, -9, 'right'], [0, -12, 'center'], side === 'l' ? [-9, -9, 'right'] : [9, 20, 'left']];
      ['W', 'R', 'C'].forEach(function (s, i) { var x = g.X(lg(I[i])), y = g.Y(lg(A[i])), col = [d.colors.c2, d.colors.c1, d.colors.c3][i]; D.line(p.ctx, x, y, x, g.box.y + g.box.h, col, 1.5, true); D.dot(p.ctx, x, y, 6, col, d.colors.paper); D.text(p.ctx, s, x + at[i][0], y + at[i][1], { size: 15, bold: true, align: at[i][2], color: col, halo: true }); });
      var pc = function (a) { return CV.fmt(100 * a / (P * 1000), 3) + '%'; };
      d.out('r', { en: CV.fmt(ridge, 3) + ' ops/byte', zh: CV.fmt(ridge, 3) + ' 次/位元組' }); d.out('w', pc(A[0])); d.out('p', pc(A[1])); d.out('c', pc(A[2]));
    }
  });

  /* ───────────────────────────── 5. uniform quantisation ───────────────────────────── */
  var GROUP = 32, NG = 64;
  E.weights = function (outliers) {
    var r = CV.rng(8), w = []; for (var g = 0; g < NG; g++) { var sd = .1 * Math.exp(r.normal(0, .5)); for (var i = 0; i < GROUP; i++) w.push(r.normal(0, sd)); }
    if (outliers) [40, 700, 1300, 1900].forEach(function (k, i) { w[k] = i % 2 ? -1.6 : 1.6; });
    return w;
  };
  /* symmetric uniform quantiser: step s = max|w| / (2^(b−1) − 1), one step for every `size` weights */
  E.quantise = function (w, b, size) {
    var q = [], steps = [], top = Math.pow(2, b - 1) - 1;
    for (var a = 0; a < w.length; a += size) { var part = w.slice(a, a + size), m = 0; part.forEach(function (v) { m = Math.max(m, Math.abs(v)); }); var s = m / top; steps.push(s); part.forEach(function (v) { q.push(Math.round(v / s) * s); }); }
    var S = 0, N = 0; w.forEach(function (v, i) { S += v * v; N += (v - q[i]) * (v - q[i]); });
    return { q: q, steps: steps, snr: 10 * lg(S / N) };
  };
  reg('edge-quantise', {
    title: { en: 'Rounding weights to a few levels', zh: '把權重捨入到少數幾個階' },
    try: { en: 'Move the bits from 8 down to 2. At 4 bits switch between one step for all weights and one for each group. Then add the four outliers and switch again.', zh: '把位元數從 8 降到 2。在 4 位元時，切換「全部共用一個步長」與「每組各有步長」。接著加入四個離群值，再切換一次。' },
    observe: { en: 'Each bit is worth about 6 dB; at the lowest settings the points leave the dashed line. At 4 bits the outliers cost the shared step 5.7 dB here, almost one bit, because they stretch the step for everybody. With a step for each group, only the groups that contain them suffer, and the loss is 2.3 dB. Both numbers belong to this one sample: other random weights mostly give 1 to 7 dB and 2 to 3.5 dB.', zh: '每個位元約值 6 dB，位元數最低時則會偏離虛線。在 4 位元時，離群值會把共用的步長拉大，連累所有權重，此處損失 5.7 dB，將近一個位元。若每組各有步長，只有含離群值的那幾組受影響，損失 2.3 dB。這兩個數字只屬於這一組樣本：換成其他隨機權重，大多分別落在 1 至 7 dB 與 2 至 3.5 dB。' },
    panels: [
      { id: 'w', span: 7, ratio: .72, label: { en: 'The first 128 of 2,048 weights', zh: '2,048 個權重中的前 128 個' }, caption: { en: 'Blue: weight. Orange: its rounded value. Lines: the allowed levels (up to 4 bits). Synthetic weights in groups of 32.', zh: '藍：原權重。橘：捨入後的值。橫線：可用的階（最多畫到 4 位元）。權重為人工產生，每 32 個一組。' } },
      { id: 's', span: 5, ratio: 1.01, label: { en: 'Signal-to-noise ratio', zh: '訊雜比' }, caption: { en: 'Dashed: slope of 6.02 dB for each bit, drawn through the 8-bit point.', zh: '虛線：通過 8 位元的點，斜率為每位元 6.02 dB。' } }
    ],
    controls: [
      { id: 'b', type: 'range', label: { en: 'Bits', zh: '位元數' }, min: 2, max: 8, step: 1, value: 4 },
      { id: 'per', type: 'select', label: { en: 'Step size', zh: '步長' }, value: 'all', options: [{ value: 'all', label: { en: 'One for all weights', zh: '全部共用一個' } }, { value: 'grp', label: { en: 'One for each group of 32', zh: '每 32 個一組各有一個' } }] },
      { id: 'o', type: 'checkbox', label: { en: 'Add four outliers', zh: '加入四個離群值' }, value: false }
    ],
    readouts: [{ id: 'q', label: { en: 'Signal-to-noise ratio', zh: '訊雜比' } }, { id: 'e', label: { en: 'Bits for each weight, steps included', zh: '每個權重的位元數（含步長）' } }, { id: 'g', label: { en: 'Size of 8 billion weights', zh: '80 億個權重的大小' } }],
    draw: function (d) {
      var w = d.memo('w', [d.v.o], function () { return E.weights(d.v.o); }), size = d.v.per === 'all' ? w.length : GROUP, b = d.v.b, r = E.quantise(w, b, size), p = d.panels.w, lim = d.v.o ? 1.75 : .8, i, k;
      var g = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-1, 128], ylim: [-lim, lim], xticks: [0, 32, 64, 96, 128], xlabel: { en: 'weight number', zh: '權重編號' }, ylabel: { en: 'value', zh: '數值' }, grid: false, series: [] });
      if (b <= 4) for (i = 0; i < 4; i++) for (k = -(Math.pow(2, b - 1) - 1); k < Math.pow(2, b - 1); k++) { var s = r.steps[size === GROUP ? i : 0] * k; D.line(p.ctx, g.X(i * 32), g.Y(s), g.X(i * 32 + 31), g.Y(s), d.colors.rule, 1.2); }
      for (i = 0; i < 128; i++) { D.line(p.ctx, g.X(i), g.Y(w[i]), g.X(i), g.Y(r.q[i]), d.colors.ink3, 1); D.dot(p.ctx, g.X(i), g.Y(w[i]), 2.4, d.colors.c1, false); D.dot(p.ctx, g.X(i), g.Y(r.q[i]), 2.4, d.colors.c2, false); }
      var bits = seq(2, 8, 1), Y = d.memo('Y', [d.v.o, d.v.per], function () { return bits.map(function (v) { return E.quantise(w, v, size).snr; }); }); p = d.panels.s;
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [1.7, 8.3], ylim: [-6, 48], xticks: bits, yticks: seq(0, 40, 10), xlabel: { en: 'bits', zh: '位元數' }, ylabel: 'dB', legend: false, series: [{ type: 'line', x: [2, 8], y: [Y[6] - 36.12, Y[6]], dash: true, color: d.colors.ink3 }, { type: 'line', x: bits, y: Y, color: d.colors.c1 }, { type: 'scatter', x: bits, y: Y, color: d.colors.c1, r: 3 }, { type: 'scatter', x: [b], y: [r.snr], color: d.colors.c2, r: 6 }] });
      var eff = b + 16 / size; d.out('q', CV.fix(r.snr, 1) + ' dB'); d.out('e', CV.fix(eff, 2)); d.out('g', CV.fix(eff, 1) + ' GB');
    }
  });

  /* ───────────────────────────── 6. tokens per second ───────────────────────────── */
  var MODEL = { s: { w: 3e9, kv: 2 * 28 * 8 * 128 }, m: { w: 8e9, kv: 2 * 32 * 8 * 128 }, l: { w: 70e9, kv: 2 * 80 * 8 * 128 } }, PJ = 160e-12;       // weights; cached values per token; joules per byte (45 nm figure)
  E.speed = function (m, bits, gbs, ctx) { var W = MODEL[m].w * bits / 8, K = MODEL[m].kv * 2 * ctx, by = W + K; return { W: W / 1e9, K: K / 1e9, mem: by / 1e9, rate: gbs * 1e9 / by, joule: by * PJ }; };
  reg('edge-tokens', {
    title: { en: 'How fast can a language model write?', zh: '語言模型最快能寫多快？' },
    try: { en: 'Start with the 8B model and change the bits from 4 to 16. Go back to 4 and lengthen the context to 32,000 tokens. Then try the 70B model.', zh: '從 8B 模型開始，把位元數從 4 改成 16。改回 4，把上下文加長到 32,000 個 token。接著試試 70B 模型。' },
    observe: { en: 'The limit is bandwidth divided by the bytes read for each token. Halving the bits nearly doubles the speed while the context is short. At 32,000 tokens the cache of the 8B model is as large as its 4-bit weights, and the speed has halved.', zh: '上限等於頻寬除以每個 token 要讀取的位元組數。上下文很短時，位元數減半，速度幾乎加倍。到 32,000 個 token 時，8B 模型的快取已與它的 4 位元權重一樣大，速度也減半了。' },
    panels: [{ id: 'pl', span: 12, height: function (w) { return w * (w < 500 ? .95 : .46); }, label: { en: 'Upper limit of the writing speed', zh: '寫出速度的上限' }, caption: { en: 'Curves for 16, 8 and 4 bits; the large dot marks the chosen setting. The vertical axis is logarithmic. The starting values of 60 GB/s and 6 GB are assumptions. Energy: 160 pJ per byte, an old figure from the 45 nm era; current memory needs less.', zh: '曲線分別為 16、8 與 4 位元；大圓點為目前的設定。縱軸為對數。初始值 60 GB/s 與 6 GB 為假設。能量以每位元組 160 pJ 估算，這是 45 nm 時代的舊數值，現在的記憶體更省電。' } }],
    controls: [
      { id: 'm', type: 'select', label: { en: 'Model', zh: '模型' }, value: 'm', options: [{ value: 's', label: { en: '3B (example)', zh: '3B（範例）' } }, { value: 'm', label: { en: '8B (Llama 3 layout)', zh: '8B（Llama 3 架構）' } }, { value: 'l', label: { en: '70B (Llama 3 layout)', zh: '70B（Llama 3 架構）' } }] },
      { id: 'b', type: 'select', label: { en: 'Bits per weight', zh: '每個權重的位元數' }, value: '4', options: ['16', '8', '4'].map(function (v) { return { value: v, label: { en: v, zh: v } }; }) },
      { id: 'bw', type: 'range', label: { en: 'Memory bandwidth', zh: '記憶體頻寬' }, min: 0, max: 10, step: 1, value: 3, format: pick(BAND, 'GB/s') },
      { id: 'c', type: 'range', label: { en: 'Context so far', zh: '目前的上下文長度' }, min: 0, max: 32000, step: 1000, value: 1000, unit: ' tokens' },
      { id: 'mem', type: 'range', label: { en: 'Memory free for the model', zh: '可供模型使用的記憶體' }, min: 2, max: 32, step: 1, value: 6, unit: ' GB' }
    ],
    readouts: [{ id: 'r', label: { en: 'At most', zh: '速度上限' } }, { id: 'w', label: { en: 'Weights', zh: '權重' } }, { id: 'k', label: { en: 'Cache', zh: '快取' } }, { id: 'f', label: { en: 'Fits in memory?', zh: '記憶體放得下嗎？' } }, { id: 'j', label: { en: 'Memory energy per token (old figure)', zh: '每個 token 的記憶體能量（舊數值）' } }],
    draw: function (d) {
      var B = BAND[Math.round(d.v.bw)], r = E.speed(d.v.m, +d.v.b, B, d.v.c), xs = seq(0, 32000, 1000), p = d.panels.pl, col = { 16: d.colors.c1, 8: d.colors.c3, 4: d.colors.c4 };
      var S = [16, 8, 4].map(function (b) { return { type: 'line', x: xs, y: xs.map(function (x) { return lg(E.speed(d.v.m, b, B, x).rate); }), color: col[b], width: +d.v.b === b ? 3 : 1.6, dash: b === 16 ? [2, 4] : b === 8 ? [7, 4] : false, label: { en: b + ' bits', zh: b + ' 位元' } }; });
      S.push({ type: 'scatter', x: [d.v.c], y: [lg(r.rate)], color: d.colors.c2, r: 7 });
      CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-600, 32600], ylim: [-1.4, 3.6], xticks: p.w < 500 ? [0, 16000, 32000] : seq(0, 32000, 8000), xfmt: function (v) { return v ? v / 1000 + 'k' : '0'; }, yticks: seq(-1, 3, 1), yfmt: function (v) { return v < 0 ? '0.1' : String(Math.pow(10, v)); }, xlabel: { en: 'context (tokens)', zh: '上下文（token）' }, ylabel: { en: 'tokens per second', zh: '每秒 token 數' }, series: S });
      d.out('r', CV.fmt(r.rate, 3) + ' tokens/s'); d.out('w', CV.fmt(r.W, 3) + ' GB'); d.out('k', CV.fmt(r.K, 3) + ' GB'); d.out('f', r.mem <= d.v.mem ? { en: 'yes', zh: '可以' } : { en: 'no, needs ' + CV.fmt(r.mem, 3) + ' GB', zh: '不行，需要 ' + CV.fmt(r.mem, 3) + ' GB' }); d.out('j', CV.fmt(r.joule, 3) + ' J');
    }
  });
})();
