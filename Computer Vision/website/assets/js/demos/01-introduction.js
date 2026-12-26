/* Chapter 1, Introduction to Computer Vision: interactive figures.
   Everything shown is computed here. The cell model and the networks are deliberately tiny, and the page says so. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, reg = CV.demo.register, MARK = '#ffd23f', MARK2 = '#5fd0ff';

  /* ───────────────────────────── 1. what a computer receives ───────────────────────────── */
  var N = 96;
  function yard(ball) {   // sky, ground, a house and, optionally, a ball
    return CV.blur(CV.img(N, N, function (x, y) {
      var v = y < 62 ? 205 - y * .7 : 120 + (y - 62) * .5;
      if (x > 14 && x < 50 && y > 34 && y < 70) v = 92;                                   // wall
      if (y > 16 && y <= 34 && Math.abs(x - 32) < (y - 14) * 1.15) v = 48;                 // roof
      if (x > 27 && x < 37 && y > 50 && y < 70) v = 30;                                   // door
      if (x > 19 && x < 25 && y > 42 && y < 49) v = 215;                                  // window
      if (ball) { var a = (x - 71) / 9, b = (y - 73) / 9, q = a * a + b * b; if (q < 1) v = 60 + 180 * Math.max(0, .75 * Math.sqrt(1 - q) - .35 * a - .5 * b); }
      return CV.clamp(v, 0, 255);
    }), .5);
  }
  var whole = function (im) { return CV.map(im, function (v) { return CV.clamp(Math.round(v), 0, 255); }); };
  reg('intro-numbers', {
    title: { en: 'What the computer receives', zh: '電腦實際收到的資料' },
    try: { en: 'Go through the changes one by one. For each, first judge by eye how different the second picture is, then read the numbers. Drag the handle to move the 8 × 8 window.', zh: '逐一切換各種變化。每次先用眼睛判斷第二張圖差多少，再看下方的數字。拖曳控制點可移動 8 × 8 的視窗。' },
    observe: { en: 'More light changes every pixel, yet you see the same yard. Removing the ball changes fewer than 4% of the pixels, yet it is the only change that alters what is in the scene. The size of a numerical difference says little about its meaning.', zh: '變亮會改變每一個像素，但你看到的仍是同一個院子。移除球只改變不到 4% 的像素，卻是唯一改變場景內容的操作。數值差異的大小，幾乎無法說明它的意義。' },
    panels: [
      { id: 'a', span: 4, spanM: 6, ratio: 1, label: { en: 'Original picture', zh: '原影像' }, caption: { en: 'Original.', zh: '原影像。' } },
      { id: 'b', span: 4, spanM: 6, ratio: 1, label: { en: 'Changed picture', zh: '變化後的影像' }, caption: { en: 'After the change.', zh: '變化後。' } },
      { id: 'n', span: 4, ratio: 1, label: { en: 'Grey values in the window of the changed picture', zh: '變化後影像中視窗內的灰階值' }, caption: { en: 'The window as numbers. Orange: value differs from the original.', zh: '視窗內的數字。橘色：與原影像不同。' } }
    ],
    points: [{ id: 'p', panel: 'a', x: .74, y: .76, bounds: [.05, .05, .95, .95], step: 1 / N, color: 'c2', label: { en: 'Window centre', zh: '視窗中心' } }],
    controls: [
      { id: 'k', type: 'select', label: { en: 'Change', zh: '變化' }, value: 'light', options: [
        { value: 'light', label: { en: 'More light', zh: '光線變亮' } }, { value: 'shift', label: { en: 'Camera moves by one pixel', zh: '相機移動一個像素' } }, { value: 'noise', label: { en: 'Sensor noise', zh: '感測器雜訊' } }, { value: 'shade', label: { en: 'A shadow falls on the left half', zh: '左半邊有陰影' } }, { value: 'ball', label: { en: 'The ball is gone', zh: '球不見了' } }, { value: 'none', label: { en: 'No change', zh: '沒有變化' } }] }
    ],
    readouts: [{ id: 'c', label: { en: 'Pixels with a new value', zh: '數值改變的像素' } }, { id: 'm', label: { en: 'Mean absolute difference', zh: '平均絕對差' } }, { id: 's', label: { en: 'Numbers in the picture', zh: '影像中的數字個數' } }],
    draw: function (d) {
      var A = d.memo('a', [], function () { return whole(yard(true)); }), k = d.v.k;
      var Bm = d.memo('b', [k], function () {
        return whole(k === 'light' ? CV.map(A, function (v) { return v + 20; }) : k === 'shift' ? CV.img(N, N, function (x, y) { return CV.at(A, x + 1, y); }) : k === 'noise' ? CV.test.addNoise(A, 6, 4) : k === 'shade' ? CV.img(N, N, function (x, y) { return A.d[y * N + x] * (x < N / 2 ? .6 : 1); }) : k === 'ball' ? yard(false) : A);
      });
      var n = 0, s = 0; A.d.forEach(function (v, i) { var q = Math.abs(v - Bm.d[i]); s += q; if (q >= 1) n++; });
      var x0 = CV.clamp(Math.round(d.pts.p.x * N) - 4, 0, N - 8), y0 = CV.clamp(Math.round(d.pts.p.y * N) - 4, 0, N - 8);
      [['a', A], ['b', Bm]].forEach(function (q) { var p = d.panels[q[0]], z = p.w / N; D.image(p.ctx, q[1], 0, 0, p.w, p.h); D.rect(p.ctx, x0 * z, y0 * z, 8 * z, 8 * z, MARK, 2); });
      var p = d.panels.n, z = p.w / 8; for (var j = 0; j < 8; j++) for (var i = 0; i < 8; i++) { var a = CV.at(A, x0 + i, y0 + j), b = CV.at(Bm, x0 + i, y0 + j), ch = a !== b; p.ctx.fillStyle = ch ? d.colors.c2Soft : d.colors.panel; p.ctx.fillRect(i * z + .5, j * z + .5, z - 1, z - 1); D.text(p.ctx, String(b), (i + .5) * z, (j + .5) * z, { align: 'center', base: 'middle', size: Math.min(13, z * .42), bold: ch }); }
      d.out('c', CV.fix(100 * n / N / N, 1) + '%'); d.out('m', CV.fix(s / N / N, 2)); d.out('s', '96 × 96 = 9216');
    }
  });

  /* ───────────────────────────── 2. a simple and a complex cell ───────────────────────────── */
  var M = 41, C0 = 20, SH = [-9, -6, -3, 0, 3, 6, 9];
  /* one centre-surround field: narrow minus wide Gaussian, each with unit sum */
  function dog(x, y) { var q = x * x + y * y; return Math.exp(-q / 2 / 2.2) / (2 * Math.PI * 2.2) - Math.exp(-q / 2 / 12) / (2 * Math.PI * 12); }
  /* simple cell: five centre-surround fields in a vertical row, moved sideways by s */
  function field(s) { return CV.img(M, M, function (x, y) { var t = 0; for (var i = -2; i <= 2; i++) t += dog(x - C0 - s, y - C0 - 4 * i); return t; }); }
  function bar(deg, u) {  // bright bar, 3 px by 21 px, tilted clockwise from vertical, centre moved sideways by u
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return CV.img(M, M, function (x, y) { var X = x - C0 - u, Y = y - C0, w = Math.abs(c * X + s * Y), l = Math.abs(-s * X + c * Y); return CV.clamp(2 - w, 0, 1) * CV.clamp(11 - l, 0, 1); });
  }
  function dot(a, b) { var t = 0; for (var i = 0; i < a.d.length; i++) t += a.d[i] * b.d[i]; return t; }
  reg('intro-cells', {
    title: { en: 'A simple cell and a complex cell', zh: '簡單細胞與複雜細胞' },
    try: { en: 'Turn the bar with the first slider. Set it back to 0°, then move it sideways with the second slider. Raise the threshold and repeat.', zh: '用第一個滑桿轉動光條。調回 0° 後，再用第二個滑桿左右移動光條。接著提高閾值，重複一次。' },
    observe: { en: 'Both cells prefer a vertical bar. When the bar moves sideways by 3 pixels, the simple cell falls silent, while the complex cell responds fully again, because a neighbouring simple cell takes over. In between, it dips but does not stop. A higher threshold narrows the angle curve.', zh: '兩個細胞都偏好垂直光條。光條橫移 3 個像素時，簡單細胞就沒有反應，複雜細胞卻再次完全反應，因為相鄰的簡單細胞接手了；移動途中它的反應會稍降，但不會停止。閾值提高時，角度曲線會變窄。' },
    panels: [
      { id: 'st', span: 4, spanM: 6, ratio: 1, label: { en: 'Stimulus with the field outlines', zh: '刺激與感受野輪廓' }, caption: { en: 'Bar on the screen. Solid: field centre of the simple cell. Dashed: its six neighbours.', zh: '螢幕上的光條。實線：簡單細胞的感受野中心。虛線：六個相鄰的簡單細胞。' } },
      { id: 'rf', span: 4, spanM: 6, ratio: 1, label: { en: 'Receptive field of the simple cell', zh: '簡單細胞的感受野' }, caption: { en: 'Weights of the simple cell. Orange excites, blue inhibits.', zh: '簡單細胞的權重。橘色為興奮，藍色為抑制。' } },
      { id: 'br', span: 4, ratio: .8, label: { en: 'Responses of the seven simple cells', zh: '七個簡單細胞的響應' }, caption: { en: 'Seven simple cells. The complex cell reports the largest bar.', zh: '七個簡單細胞的響應。複雜細胞輸出其中最大值。' } },
      { id: 'an', span: 6, ratio: .56, label: { en: 'Response against bar angle', zh: '響應對光條角度' }, caption: { en: 'Response against angle, at the present position.', zh: '目前位置下，響應對角度的變化。' } },
      { id: 'po', span: 6, ratio: .56, label: { en: 'Response against bar position', zh: '響應對光條位置' }, caption: { en: 'Response against position, at the present angle.', zh: '目前角度下，響應對位置的變化。' } }
    ],
    controls: [
      { id: 'a', type: 'range', label: { en: 'Bar angle from vertical', zh: '光條與垂直方向的夾角' }, min: -90, max: 90, step: 5, value: 0, unit: '°' },
      { id: 'u', type: 'range', label: { en: 'Bar position', zh: '光條位置' }, min: -12, max: 12, step: 1, value: 0, unit: ' px' },
      { id: 't', type: 'range', label: { en: 'Firing threshold', zh: '放電閾值' }, min: 0, max: 60, step: 5, value: 20, unit: '%' }
    ],
    readouts: [{ id: 's', label: { en: 'Simple cell', zh: '簡單細胞' } }, { id: 'c', label: { en: 'Complex cell', zh: '複雜細胞' } }],
    draw: function (d) {
      var v = d.v, F = d.memo('F', [], function () { return SH.map(field); }), top = d.memo('top', [], function () { return dot(F[3], bar(0, 0)); });
      /* response in percent of the best possible one, after the threshold */
      var fire = function (q) { return Math.max(0, 100 * q / top - v.t) / (100 - v.t) * 100; };
      var raw = function (a, u) { var b = bar(a, u); return F.map(function (f) { return dot(f, b); }); }, mx = function (r) { return Math.max.apply(null, r); };
      var AN = [], PO = []; for (var i = -90; i <= 90; i += 5) AN.push(i); for (i = -12; i <= 12; i++) PO.push(i);
      var ra = d.memo('ra', [v.u], function () { return AN.map(function (a) { return raw(a, v.u); }); }), rp = d.memo('rp', [v.a], function () { return PO.map(function (u) { return raw(v.a, u); }); }), now = raw(v.a, v.u).map(fire), cx = mx(now);
      var p = d.panels.st, z = p.w / M; D.image(p.ctx, bar(v.a, v.u), 0, 0, p.w, p.h, { min: 0, max: 1.05 }); SH.forEach(function (s) { D.rect(p.ctx, (C0 + s - 1) * z, (C0 - 10) * z, 3 * z, 21 * z, s ? MARK2 : MARK, s ? 1 : 2.2, !!s); });
      p = d.panels.rf; D.image(p.ctx, F[3], 0, 0, p.w, p.h, { range: 'sym', cmap: 'div' }); p.ctx.strokeStyle = d.colors.rule; p.ctx.strokeRect(.5, .5, p.w - 1, p.h - 1);
      p = d.panels.br; CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.6, 6.6], ylim: [0, 108], xticks: [0, 1, 2, 3, 4, 5, 6], yticks: [0, 50, 100], xfmt: function (q) { return String(SH[q]).replace('-', '−'); }, xlabel: { en: 'field position (px)', zh: '感受野位置（像素）' }, ylabel: { en: 'response (%)', zh: '響應（%）' }, series: [{ type: 'bar', x: [0, 1, 2, 3, 4, 5, 6], y: now, colors: SH.map(function (s) { return s ? d.colors.c1 : d.colors.c2; }) }, { type: 'hline', y: cx, color: d.colors.c3, dash: true, label: { en: 'complex', zh: '複雜' } }] });
      [['an', AN, ra, v.a, { en: 'bar angle (°)', zh: '光條角度（°）' }], ['po', PO, rp, v.u, { en: 'bar position (px)', zh: '光條位置（像素）' }]].forEach(function (q) {
        var P = d.panels[q[0]]; CV.plot(P.ctx, { x: 0, y: 0, w: P.w, h: P.h, xlim: [q[1][0], q[1][q[1].length - 1]], ylim: [0, 108], yticks: [0, 50, 100], xticks: q[0] === 'an' ? [-90, -45, 0, 45, 90] : [-12, -6, 0, 6, 12], xlabel: q[4], ylabel: { en: 'response (%)', zh: '響應（%）' }, series: [{ type: 'line', x: q[1], y: q[2].map(function (r) { return fire(mx(r)); }), color: d.colors.c3, dash: true, width: 2.6, label: { en: 'complex cell', zh: '複雜細胞' } }, { type: 'line', x: q[1], y: q[2].map(function (r) { return fire(r[3]); }), color: d.colors.c2, label: { en: 'simple cell', zh: '簡單細胞' } }, { type: 'vline', x: q[3], color: d.colors.ink3 }] });
      });
      d.out('s', CV.fix(now[3], 0) + '%'); d.out('c', CV.fix(cx, 0) + '%');
    }
  });

  /* ───────────────────────────── 3. timeline ───────────────────────────── */
  /* lane 0: seeing; lane 1: learning. The table on the page gives the same entries with their sources. */
  var EV = [
    [1957, 1, 'Perceptron', { en: 'A machine can adjust its own weights from examples.', zh: '機器可以從範例調整自己的權重。' }],
    [1959, 0, 'Hubel–Wiesel', { en: 'Cells in the visual cortex respond to oriented edges and bars.', zh: '視覺皮質的細胞對特定方向的邊緣與光條有反應。' }],
    [1963, 0, 'Roberts', { en: 'From a photograph to a line drawing to a 3D block model.', zh: '由照片到線條圖，再到三維積木模型。' }],
    [1969, 1, 'Perceptrons', { en: 'A proof of what one layer cannot compute.', zh: '證明單層網路無法計算哪些函數。' }],
    [1980, 1, 'Neocognitron', { en: 'Alternating layers of feature cells and position-tolerant cells.', zh: '特徵細胞層與容許位移的細胞層交替排列。' }],
    [1982, 0, 'Marr', { en: 'Vision as a sequence of representations, from sketch to 3D model.', zh: '把視覺看成一連串表徵，由草圖到三維模型。' }],
    [1986, 0, 'Canny', { en: 'Edge detection stated as an optimisation problem.', zh: '把邊緣偵測寫成最佳化問題。' }],
    [1986, 1, 'Backpropagation', { en: 'Errors pass backwards and train the hidden layers.', zh: '誤差往回傳遞，用來訓練隱藏層。' }],
    [1997, 0, 'Normalized cuts', { en: 'Segmentation as cutting a graph of pixels.', zh: '把影像分割視為切割像素構成的圖。' }],
    [1998, 1, 'LeNet-5', { en: 'A convolutional network trained end to end reads digits.', zh: '端到端訓練的卷積網路能讀取手寫數字。' }],
    [1999, 0, 'SIFT', { en: 'Local features that survive changes of scale and rotation.', zh: '不受尺度與旋轉影響的局部特徵。' }],
    [2001, 0, 'Viola–Jones', { en: 'Learned face detection in real time.', zh: '以學習方法即時偵測人臉。' }],
    [2009, 0, 'ImageNet', { en: 'A labelled image collection large enough to train deep networks.', zh: '規模足以訓練深度網路的標註影像資料庫。' }],
    [2012, 1, 'AlexNet', { en: 'A deep network wins the ImageNet challenge by a wide margin.', zh: '深度網路以大幅差距贏得 ImageNet 競賽。' }],
    [2014, 1, 'GAN', { en: 'Two networks compete, and one learns to produce images.', zh: '兩個網路互相競爭，其中一個學會產生影像。' }],
    [2015, 1, 'U-Net', { en: 'Skip connections give a label to every pixel with fine detail.', zh: '跳接讓網路能為每個像素標上類別並保留細節。' }],
    [2017, 1, 'Transformer', { en: 'Attention replaces recurrence, first for text.', zh: '以注意力取代遞迴結構，最初用於文字。' }],
    [2020, 1, 'DDPM', { en: 'Images are generated by removing noise step by step.', zh: '逐步去除雜訊來產生影像。' }]
  ];
  var ZH = { Perceptron: '感知器', Perceptrons: '《Perceptrons》', Backpropagation: '反向傳播', 'Normalized cuts': '正規化切割' };
  var byName = EV.map(function (e, i) { return { value: i, label: { en: e[0] + ' ' + e[2], zh: e[0] + ' 年 ' + (ZH[e[2]] || e[2]) } }; });
  reg('intro-timeline', {
    title: { en: 'How long did an idea wait?', zh: '一個想法等了多久？' },
    try: { en: 'Keep the first event on the Neocognitron and step the second one forward to LeNet-5 and then AlexNet. Then choose your own pairs.', zh: '第一個事件保持在 Neocognitron，把第二個事件往後移到 LeNet-5，再移到 AlexNet。接著自行挑選配對。' },
    observe: { en: 'The alternation of feature and pooling layers appeared in 1980. A network of this kind was trained end to end in 1989, LeNet-5 followed in 1998, and the design dominated image classification only after 2012. In between came a training method, labelled data and faster hardware.', zh: '特徵層與池化層交替的結構出現於 1980 年；1989 年已有這類網路以端到端方式訓練，1998 年有了 LeNet-5，2012 年之後才主導影像分類。中間陸續補上的是訓練方法、標註資料與更快的硬體。' },
    panels: [{ id: 't', span: 12, height: function (w) { return w < 520 ? 250 : 230; }, label: { en: 'Timeline with two lanes: seeing and learning', zh: '兩條時間軸：視覺與學習' }, caption: function (d) {
      var a = EV[d.v.a], b = EV[d.v.b]; return { en: '<b>' + a[0] + ', ' + a[2] + '.</b> ' + a[3].en + '<br><b>' + b[0] + ', ' + b[2] + '.</b> ' + b[3].en, zh: '<b>' + a[0] + '，' + (ZH[a[2]] || a[2]) + '：</b>' + a[3].zh + '<br><b>' + b[0] + '，' + (ZH[b[2]] || b[2]) + '：</b>' + b[3].zh };
    } }],
    controls: [
      { id: 'a', type: 'select', label: { en: 'First event', zh: '第一個事件' }, value: 4, options: byName },
      { id: 'b', type: 'range', label: { en: 'Second event', zh: '第二個事件' }, min: 0, max: EV.length - 1, step: 1, value: 9, format: function (i) { return { en: EV[i][2], zh: ZH[EV[i][2]] || EV[i][2] }; } }
    ],
    readouts: [{ id: 'g', label: { en: 'Years between them', zh: '相隔年數' } }],
    draw: function (d) {
      var p = d.panels.t, c = p.ctx, K = d.colors, X = function (y) { return 16 + (y - 1955) / 67 * (p.w - 32); }, Y = [62, p.h - 78], a = d.v.a, b = d.v.b;
      for (var y = 1960; y <= 2020; y += 10) { D.line(c, X(y), 30, X(y), p.h - 24, K.rule, 1); D.text(c, p.w < 520 ? '’' + String(y).slice(2) : String(y), X(y), p.h - 8, { align: 'center', size: 12, color: K.ink3 }); }
      D.text(c, { en: 'Seeing', zh: '視覺' }, 4, 20, { bold: true, color: K.c1 }); D.text(c, { en: 'Learning', zh: '學習' }, 4, p.h - 104, { bold: true, color: K.c4, halo: true });
      [0, 1].forEach(function (l) { D.line(c, 8, Y[l], p.w - 8, Y[l], l ? K.c4 : K.c1, 2); });
      EV.forEach(function (e, i) { if (i !== a && i !== b) D.dot(c, X(e[0]), Y[e[1]], 5, e[1] ? K.c4 : K.c1, K.paper); });
      var A = EV[a], B2 = EV[b], x0 = X(A[0]), x1 = X(B2[0]), m = (Y[0] + Y[1]) / 2 - 2;
      if (a !== b) { D.line(c, x0, Y[A[1]], x0, m, K.ink2, 1.3, true); D.line(c, x1, Y[B2[1]], x1, m, K.ink2, 1.3, true); D.arrow(c, x0, m, x1, m, K.ink2, 1.8); }
      [[A, x0, 0], [B2, x1, 1]].forEach(function (q) { var up = q[0][1] === 0, s = q[0][0] + ' ' + q[0][2]; c.save(); c.font = '650 13px ' + K.font; var w = c.measureText(s).width / 2 + 3; c.restore(); D.dot(c, q[1], Y[q[0][1]], 7.5, K.c2, K.paper); D.text(c, s, CV.clamp(q[1], w, p.w - w), up ? Y[0] - (q[2] ? 32 : 14) : Y[1] + (q[2] ? 38 : 22), { align: 'center', bold: true, halo: true }); });
      d.out('g', String(Math.abs(A[0] - B2[0])));
    }
  });

  /* ───────────────────────────── 4. perceptron and XOR ───────────────────────────── */
  var PT = [[0, 0], [0, 1], [1, 0], [1, 1]], GATE = { and: [0, 0, 0, 1], or: [0, 1, 1, 1], nand: [1, 1, 1, 0], xor: [0, 1, 1, 0] }, sg = function (z) { return 1 / (1 + Math.exp(-z)); };
  function fresh(d) {
    var r = CV.rng(100 + d.v.seed), w = []; for (var i = 0; i < 9; i++) w.push(r.range(-1, 1)); d.stop();
    d.state.w = d.v.net === 'one' ? [0, 0, 0] : w; d.state.k = 0; d.state.upd = 0; d.state.hist = []; d.state.last = -1; note(d);
  }
  function value(d, x, y) { var w = d.state.w; if (d.v.net === 'one') return w[0] * x + w[1] * y + w[2]; var a = sg(w[0] * x + w[1] * y + w[2]), b = sg(w[3] * x + w[4] * y + w[5]); return w[6] * a + w[7] * b + w[8]; }
  function wrong(d) { var t = GATE[d.v.g]; return PT.filter(function (p, i) { return (value(d, p[0], p[1]) > 0 ? 1 : 0) !== t[i]; }).length; }
  function note(d) { d.state.hist.push(wrong(d)); }
  function pass(d, n) {   // one unit: n single examples; hidden layer: n * 25 full gradient steps
    var s = d.state, w = s.w, t = GATE[d.v.g], q, i;
    for (q = 0; q < n; q++) {
      if (d.v.net === 'one') { i = s.k % 4; var e = t[i] - (value(d, PT[i][0], PT[i][1]) > 0 ? 1 : 0); w[0] += e * PT[i][0]; w[1] += e * PT[i][1]; w[2] += e; if (e) s.upd++; s.last = i; s.k++; }
      else { for (var r = 0; r < 25; r++) { var g = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (i = 0; i < 4; i++) { var x = PT[i][0], y = PT[i][1], a = sg(w[0] * x + w[1] * y + w[2]), b = sg(w[3] * x + w[4] * y + w[5]), dz = sg(w[6] * a + w[7] * b + w[8]) - t[i], da = dz * w[6] * a * (1 - a), db = dz * w[7] * b * (1 - b); [da * x, da * y, da, db * x, db * y, db, dz * a, dz * b, dz].forEach(function (h, j) { g[j] += h; }); } for (i = 0; i < 9; i++) w[i] -= .5 * g[i]; s.k++; s.upd++; } }
      note(d);
    }
  }
  reg('intro-perceptron', {
    title: { en: 'Train one unit, then a hidden layer', zh: '先訓練單一神經元，再訓練隱藏層' },
    try: { en: 'Press Run with OR and with AND. Then choose XOR and run again. Finally switch the model to the hidden layer, with XOR still selected, and try several starting weights.', zh: '先分別以 OR 與 AND 按「執行」。再選 XOR 執行一次。最後在 XOR 之下把模型換成含隱藏層的網路，並試試不同的起始權重。' },
    observe: { en: 'One unit solves OR and AND within a few rounds and then stops changing. On XOR its line keeps moving and at least one point is always wrong. With two hidden units the network bends the boundary and usually reaches zero errors, but not from every start: gradient descent can get stuck.', zh: '單一神經元只要幾輪就能解 OR 與 AND，之後不再改變。遇到 XOR 時，直線會不停移動，而且永遠至少有一點分錯。加入兩個隱藏神經元後，邊界可以彎曲，通常能達到零錯誤，但並非每個起點都行：梯度下降可能卡住。' },
    panels: [
      { id: 'p', span: 6, ratio: .9, label: { en: 'Four examples and the decision regions', zh: '四個範例與決策區域' }, caption: { en: 'Orange region: the model says 1. Filled dots should be 1, open dots 0. Cross: wrong.', zh: '橘色區域：模型輸出 1。實心點應為 1，空心點應為 0。叉號：分類錯誤。' } },
      { id: 'h', span: 6, ratio: .9, label: { en: 'Number of wrong points during training', zh: '訓練過程中的錯誤點數' }, caption: function (d) { return d.v.net === 'one' ? { en: 'Wrong points after each example shown.', zh: '每看一個範例之後的錯誤點數。' } : { en: 'Wrong points; one tick is 25 gradient steps.', zh: '錯誤點數；每格為 25 次梯度更新。' }; } }
    ],
    controls: [
      { id: 'g', type: 'select', label: { en: 'Function to learn', zh: '要學習的函數' }, value: 'or', options: ['or', 'and', 'nand', 'xor'].map(function (g) { return { value: g, label: g.toUpperCase() }; }), onChange: fresh },
      { id: 'net', type: 'select', label: { en: 'Model', zh: '模型' }, value: 'one', options: [{ value: 'one', label: { en: 'One unit (perceptron rule)', zh: '單一神經元（感知器規則）' } }, { value: 'hid', label: { en: 'Two hidden units (backpropagation)', zh: '兩個隱藏神經元（反向傳播）' } }], onChange: fresh },
      { id: 'seed', type: 'range', label: { en: 'Starting weights (hidden layer)', zh: '起始權重（隱藏層模型）' }, min: 1, max: 12, step: 1, value: 1, onChange: fresh },
      { id: 'step', type: 'button', label: { en: 'One step', zh: '執行一步' }, onClick: function (d) { d.stop(); pass(d, 1); } },
      { id: 'run', type: 'button', primary: true, label: { en: 'Run / pause', zh: '執行／暫停' }, onClick: function (d) { if (d.running()) return d.stop(); if (d.state.hist.length > 200) fresh(d); d.every(d.v.net === 'one' ? 220 : 50, function (d) { pass(d, 1); var h = d.state.hist, z = h.slice(-5); return h.length <= 200 && !(z.length === 5 && z.every(function (e) { return e === 0; })); }); } },
      { id: 'again', type: 'button', label: { en: 'Start again', zh: '重新開始' }, onClick: fresh }
    ],
    readouts: [{ id: 'e', label: { en: 'Wrong points now', zh: '目前分錯的點數' } }, { id: 'b', label: { en: 'Fewest so far', zh: '至今最少' } }, { id: 'u', label: { en: 'Weight updates', zh: '權重更新次數' } }, { id: 'w', label: { en: 'Line (one unit)', zh: '直線（單一神經元）' } }],
    init: fresh,
    draw: function (d) {
      var p = d.panels.p, s = d.state, t = GATE[d.v.g], K = d.colors, pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [-.5, 1.5], ylim: [-.5, 1.5], equal: true, grid: false, xticks: [0, 1], yticks: [0, 1], xlabel: 'x₁', ylabel: 'x₂', series: [] }), B = pl.box, n = 64, c = p.ctx;
      c.save(); c.fillStyle = K.c2Soft; for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) if (value(d, -.5 + 2 * (i + .5) / n, 1.5 - 2 * (j + .5) / n) > 0) c.fillRect(B.x + i * B.w / n, B.y + j * B.h / n, B.w / n + .6, B.h / n + .6); c.restore();
      c.strokeStyle = K.ink3; c.strokeRect(B.x, B.y, B.w, B.h);
      PT.forEach(function (q, i) { var x = pl.X(q[0]), y = pl.Y(q[1]), bad = (value(d, q[0], q[1]) > 0 ? 1 : 0) !== t[i]; if (s.last === i && d.v.net === 'one') { c.beginPath(); c.arc(x, y, 17, 0, 7); c.strokeStyle = K.ink3; c.lineWidth = 1.5; c.stroke(); } c.beginPath(); c.arc(x, y, 10, 0, 7); c.fillStyle = t[i] ? K.c2 : K.paper; c.fill(); c.lineWidth = 2.5; c.strokeStyle = t[i] ? K.c2 : K.c1; c.stroke(); if (bad) { D.line(c, x - 15, y - 15, x + 15, y + 15, K.ink, 2.5); D.line(c, x - 15, y + 15, x + 15, y - 15, K.ink, 2.5); } });
      p = d.panels.h; var h = s.hist, xs = h.map(function (_, i) { return i; }); CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [0, Math.max(20, h.length - 1)], ylim: [0, 4.2], yticks: [0, 1, 2, 3, 4], xlabel: d.v.net === 'one' ? { en: 'examples shown', zh: '已看過的範例數' } : { en: 'gradient steps / 25', zh: '梯度更新次數 ÷ 25' }, ylabel: { en: 'wrong points', zh: '錯誤點數' }, series: [{ type: 'line', x: xs, y: h, color: K.c1 }, { type: 'scatter', x: [h.length - 1], y: [h[h.length - 1]], r: 5, color: K.c1 }] });
      var f = function (z) { return (z < 0 ? '−' : '') + Math.abs(z); }, w = s.w; d.out('e', h[h.length - 1] + ' / 4'); d.out('b', Math.min.apply(null, h) + ' / 4'); d.out('u', String(s.upd)); d.out('w', d.v.net === 'one' ? f(w[0]) + '·x₁ ' + (w[1] < 0 ? '− ' : '+ ') + Math.abs(w[1]) + '·x₂ ' + (w[2] < 0 ? '− ' : '+ ') + Math.abs(w[2]) + ' = 0' : { en: 'curved boundary', zh: '邊界為曲線' });
    }
  });

  /* ───────────────────────────── 5. forward diffusion ───────────────────────────── */
  var AB = [1]; for (var t = 1; t <= 1000; t++) AB.push(AB[t - 1] * (1 - (1e-4 + (.02 - 1e-4) * (t - 1) / 999)));
  reg('intro-diffusion', {
    title: { en: 'Adding noise, and taking it away again', zh: '加入雜訊，再把它拿掉' },
    try: { en: 'Move t from 0 to 1000 and find the point where you no longer recognise the picture. Then set the error of the noise estimate to 5% and compare the right-hand picture at t = 100 and t = 800.', zh: '把 t 從 0 移到 1000，找出你認不出內容的位置。接著把雜訊估計誤差設為 5%，比較 t = 100 與 t = 800 時右邊的影像。' },
    observe: { en: 'With the exact noise the picture comes back at any t, because the equation is simply solved for the original. With a small error it still works for small t and fails for large t, where the error is multiplied by a large factor. This is why sampling goes back in many small steps instead of one jump.', zh: '若知道確切的雜訊，任何 t 都能還原影像，因為只是把等式反解。只要估計稍有誤差，t 小時仍然可行，t 大時就會失敗，因為誤差會被放大許多倍。這就是取樣要分成許多小步、而不是一步到位的原因。' },
    panels: [
      { id: 'x', span: 4, spanM: 6, ratio: 1, label: { en: 'Noisy picture x at time t', zh: '時間 t 的加噪影像' }, caption: { en: '$x_t$: picture and noise mixed.', zh: '$x_t$：影像與雜訊混合。' } },
      { id: 'r', span: 4, spanM: 6, ratio: 1, label: { en: 'Original computed back from the noisy picture', zh: '由加噪影像反算的原影像' }, caption: { en: 'Original computed back in one jump from the noise estimate.', zh: '利用雜訊估計值一步反算出的原影像。' } },
      { id: 'c', span: 4, ratio: 1, label: { en: 'Weights of picture and noise over time', zh: '影像與雜訊權重隨時間的變化' }, caption: { en: 'Weights of the two parts. Their squares add up to 1.', zh: '兩個成分的權重，平方和為 1。' } }
    ],
    controls: [
      { id: 't', type: 'range', label: { en: 'Time step t', zh: '時間步 t' }, min: 0, max: 1000, step: 10, value: 200 },
      { id: 'e', type: 'range', label: { en: 'Error of the noise estimate', zh: '雜訊估計的誤差' }, min: 0, max: 30, step: 1, value: 0, unit: '%' },
      { id: 'img', type: 'image', max: 96, label: { en: 'Picture', zh: '影像' }, value: 'yard', options: [{ value: 'yard', label: { en: 'Yard', zh: '院子' }, make: function () { return yard(true); } }, { value: 'shapes', label: { en: 'Shapes', zh: '幾何圖形' }, make: function () { return CV.test.shapes(96, 96); } }] }
    ],
    readouts: [{ id: 'a', label: { en: 'Weight of the picture', zh: '影像的權重' } }, { id: 'n', label: { en: 'Weight of the noise', zh: '雜訊的權重' } }, { id: 'f', label: { en: 'Error is multiplied by', zh: '誤差放大倍數' } }, { id: 'r', label: { en: 'RMS error of the result (grey levels)', zh: '還原結果的均方根誤差（灰階）' } }],
    draw: function (d) {
      var im = d.image('img'), v = d.v, a = Math.sqrt(AB[v.t]), b = Math.sqrt(1 - AB[v.t]), er = v.e / 100, s = 0;
      var g = d.memo('g', [im], function () { var r = CV.rng(7), q = CV.rng(8); return [CV.map(im, function () { return r.normal(0, 1); }), CV.map(im, function () { return q.normal(0, 1); })]; });
      var x = CV.map(im, function (z, i) { return a * (z / 127.5 - 1) + b * g[0].d[i]; });
      var rec = CV.map(x, function (z, i) { return 127.5 * ((z - b * (g[0].d[i] + er * g[1].d[i])) / a + 1); }); rec.d.forEach(function (z, i) { s += (z - im.d[i]) * (z - im.d[i]); });
      var fit = function (p, m, o) { var k = Math.min(p.w / m.w, p.h / m.h); D.image(p.ctx, m, (p.w - m.w * k) / 2, (p.h - m.h * k) / 2, m.w * k, m.h * k, o); };
      fit(d.panels.x, x, { min: -1.6, max: 1.6 }); fit(d.panels.r, rec);
      var p = d.panels.c, T = []; for (var i = 0; i <= 1000; i += 20) T.push(i);
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w - 10, h: p.h, xlim: [0, 1000], ylim: [0, 1.05], xticks: [0, 500, 1000], yticks: [0, .5, 1], xlabel: { en: 'time step t', zh: '時間步 t' }, series: [{ type: 'line', x: T, y: T.map(function (q) { return Math.sqrt(AB[q]); }), color: d.colors.c1, label: { en: 'picture', zh: '影像' } }, { type: 'line', x: T, y: T.map(function (q) { return Math.sqrt(1 - AB[q]); }), color: d.colors.c2, dash: true, label: { en: 'noise', zh: '雜訊' } }, { type: 'vline', x: v.t, color: d.colors.ink3 }] });
      D.dot(p.ctx, pl.X(v.t), pl.Y(a), 5, d.colors.c1, d.colors.paper); D.dot(p.ctx, pl.X(v.t), pl.Y(b), 5, d.colors.c2, d.colors.paper);
      var rms = Math.sqrt(s / im.d.length); d.out('a', CV.fix(a, 3)); d.out('n', CV.fix(b, 3)); d.out('f', CV.fmt(b / a) + '×'); d.out('r', rms < .05 ? '0.0' : rms > 999 ? '> 999' : CV.fix(rms, 1));
    }
  });
})();
