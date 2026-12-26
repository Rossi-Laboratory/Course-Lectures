/* HW1, Image Sensing Pipeline: interactive figures.
   Everything is computed here on the picture shown. The tone curve is a stand-in, not the assignment's table. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, M = CV.mat, reg = CV.demo.register, K = ['r', 'g', 'b'];
  var MARK = '#ffd23f', INK = 'rgb(12 18 22)', TINT = { R: [235, 92, 60], G: [92, 190, 96], B: [78, 132, 235] };
  var PAT = ['RGGB', 'BGGR', 'GRBG', 'GBRG'], FR = .7715567, FB = .906848;

  /* pictures are {w, h, r, g, b} with values from 0 to 1 */
  function each(im, f) { var o = { w: im.w, h: im.h }; K.forEach(function (k, c) { o[k] = im[k].map(function (v) { return f(v, c); }); }); return o; }
  function unit(im) { return each(im, function (v) { return v / 255; }); }
  function clip(im) { return each(im, function (v) { return CV.clamp(v, 0, 1); }); }
  function show(p, im) { fitted(p, each(im, function (v) { return 255 * CV.clamp(v, 0, 1); })); }
  function box(p, im) { var s = Math.min(p.w / im.w, p.h / im.h); return [(p.w - im.w * s) / 2, (p.h - im.h * s) / 2, im.w * s, im.h * s, s]; }
  function fitted(p, im, o) { var b = box(p, im); D.image(p.ctx, im, b[0], b[1], b[2], b[3], o); return b; }
  function mse(a, b) { var s = 0, n = a.r.length; K.forEach(function (k) { for (var i = 0; i < n; i++) { var e = a[k][i] - b[k][i]; s += e * e; } }); return s / 3 / n; }
  function dB(e) { return e < 1e-12 ? { en: 'no error', zh: '沒有誤差' } : CV.fix(-10 * Math.log10(e), 1) + ' dB'; }
  function worst(a, b) { var m = 0, n = a.r.length; K.forEach(function (k) { for (var i = 0; i < n; i++) m = Math.max(m, Math.abs(a[k][i] - b[k][i])); }); return m; }
  function gap(a, b, gain) { var o = { w: a.w, h: a.h }; K.forEach(function (k) { o[k] = a[k].map(function (v, i) { return Math.min(1, gain * Math.abs(v - b[k][i])); }); }); return o; }
  function mix(im, A) { return CV.rgb(im.w, im.h, function (x, y) { var i = y * im.w + x; return M.vec(A, [im.r[i], im.g[i], im.b[i]]); }); }
  function gains(im, g) { return each(im, function (v, c) { return v * g[c]; }); }

  var S = .06, up = function (v) { v = Math.max(0, v); return S * v + (1 - S) * v * v; }, down = function (v) { return (Math.sqrt(S * S + 4 * (1 - S) * Math.max(0, v)) - S) / 2 / (1 - S); };
  var XYZ = [[.4124564, .3575761, .1804375], [.2126729, .7151522, .072175], [.0193339, .119192, .9503041]];
  var PRINTED = [[2.04720944, -.54963846, -.08908884], [-.59391878, 1.59546609, .27727791], [-.45329066, -.04582763, .81181092]], KEEP = M.T(PRINTED);

  function filt(p, x, y) { return p.charAt((y & 1) * 2 + (x & 1)); }
  function sense(im, p) { return CV.img(im.w, im.h, function (x, y) { return im[filt(p, x, y).toLowerCase()][y * im.w + x]; }); }
  function gate(raw, p, g) { return CV.img(raw.w, raw.h, function (x, y) { return raw.d[y * raw.w + x] * g['RGB'.indexOf(filt(p, x, y))]; }); }
  var TENT = [[1, 2, 1], [2, 4, 2], [1, 2, 1]];
  function bilinear(raw, p) {
    return CV.merge.apply(null, ['R', 'G', 'B'].map(function (c) {
      var on = CV.img(raw.w, raw.h, function (x, y) { return +(filt(p, x, y) === c); }), a = CV.conv2d(CV.zip(raw, on, function (u, v) { return u * v; }), TENT, { border: 'zero' }), b = CV.conv2d(on, TENT, { border: 'zero' });
      return CV.zip(a, b, function (u, v) { return u / v; });
    }));
  }
  /* Malvar, He and Cutler, 2004 */
  var F5 = [[[0, 0, -1, 0, 0], [0, 0, 2, 0, 0], [-1, 2, 4, 2, -1], [0, 0, 2, 0, 0], [0, 0, -1, 0, 0]], [[0, 0, .5, 0, 0], [0, -1, 0, -1, 0], [-1, 4, 5, 4, -1], [0, -1, 0, -1, 0], [0, 0, .5, 0, 0]], [[0, 0, -1.5, 0, 0], [0, 2, 0, 2, 0], [-1.5, 0, 6, 0, -1.5], [0, 2, 0, 2, 0], [0, 0, -1.5, 0, 0]]].map(function (k) { return M.scale(k, 1 / 8); });
  function malvar(raw, p) {
    var f = [F5[0], F5[1], M.T(F5[1]), F5[2]].map(function (k) { return CV.conv2d(raw, k, { border: 'reflect' }); });
    return CV.merge.apply(null, ['R', 'G', 'B'].map(function (c) {
      return CV.img(raw.w, raw.h, function (x, y) { var i = y * raw.w + x, q = filt(p, x, y); return q === c ? raw.d[i] : c === 'G' ? f[0].d[i] : q !== 'G' ? f[3].d[i] : filt(p, x + 1, y) === c ? f[1].d[i] : f[2].d[i]; });
    }));
  }

  function picture(max) {
    return { id: 'img', type: 'image', color: true, max: max, label: { en: 'Picture', zh: '影像' }, value: 'scene', options: [
      { value: 'scene', label: { en: 'Still life', zh: '靜物場景' }, make: function () { return CV.test.sceneRGB(max, Math.round(max * .75)); } },
      { value: 'patches', label: { en: 'Colour patches', zh: '色塊' }, make: function () { return patches(max, Math.round(max * .75)); } },
      { value: 'grey', label: { en: 'Constant grey', zh: '均勻灰色' }, make: function () { return CV.rgb(max, Math.round(max * .75), function () { return [128, 128, 128]; }); } }] };
  }
  var CARD = [[255, 255, 255], [160, 160, 160], [70, 70, 70], [16, 16, 16], [200, 60, 50], [70, 150, 70], [50, 80, 170], [225, 190, 50], [185, 85, 150], [40, 140, 165], [205, 150, 125], [100, 120, 60]];
  function patches(w, h) { return CV.rgb(w, h, function (x, y) { return CARD[Math.floor(y / h * 3) * 4 + Math.floor(x / w * 4)]; }); }
  function pct(v) { return CV.fix(v, 2); }

  /* ───────────────────────────── 1. Bayer explorer ───────────────────────────── */
  var Z = 8;
  reg('hw1-bayer', {
    title: { en: 'Which of the three numbers survives?', zh: '三個數值中，哪一個會留下？' },
    try: { en: 'Leave the handle on the blue ball and switch through the four patterns. Then move it one pixel at a time with the arrow keys. Finally change how the RAW image is displayed.', zh: '讓控制點停在藍色球上，依序切換四種排列。接著用方向鍵一次移動一個像素。最後改變 RAW 影像的顯示方式。' },
    observe: { en: 'The scene does not change, but the stored number does, because another filter sits on the pixel. Every 2 × 2 block holds two greens, one red and one blue. On the constant grey picture all four patterns give the same RAW image, so grey cannot reveal a wrong pattern. The yellow-green look is only a colour map: the stored values are the same in all three displays.', zh: '場景沒有改變，存下的數值卻不同，因為這個像素上換成了另一種濾光片。每個 2 × 2 區塊都有兩個綠、一個紅、一個藍。在均勻灰色影像上，四種排列得到相同的 RAW 影像，因此灰色無法揭露排列錯誤。黃綠色的外觀只是色彩映射：三種顯示方式背後的數值都相同。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Colour picture with the examined area', zh: '彩色影像與觀察區域' }, caption: { en: 'H × W × 3. The square marks the area enlarged in the last panel.', zh: 'H × W × 3。方框為最後一格放大的區域。' } },
      { id: 'b', span: 4, ratio: .75, label: { en: 'RAW image after the mosaic', zh: '馬賽克取樣後的 RAW 影像' }, caption: { en: 'H × W. One number per pixel.', zh: 'H × W。每個像素只有一個數值。' } },
      { id: 'c', span: 4, ratio: 1, maxH: 340, label: { en: 'Enlarged RAW pixels with the filter of each pixel', zh: '放大的 RAW 像素與各自的濾光片' }, caption: { en: 'Letter: filter on that pixel. The outlined pixel is the one read out.', zh: '字母為該像素上的濾光片。框起的像素即為讀數所指。' } }
    ],
    points: [{ id: 'p', panel: 'a', x: 38.5 / 128, y: 58.5 / 96, step: 1 / 128, snap: function (x, y, d) { var im = d.image('img'), p = d.panels.a, b = box(p, im), g = function (t, o, n) { return o + (CV.clamp(Math.floor((t - o) / b[4]), 0, n - 1) + .5) * b[4]; }; return [g(x * p.w, b[0], im.w) / p.w, g(y * p.h, b[1], im.h) / p.h]; }, color: 'c2', label: { en: 'Examined pixel', zh: '觀察的像素' } }],
    controls: [
      { id: 'pat', type: 'select', label: { en: 'Bayer pattern', zh: 'Bayer 排列' }, value: 'RGGB', options: PAT.map(function (p) { return { value: p, label: p }; }) },
      { id: 'how', type: 'select', label: { en: 'Display RAW as', zh: 'RAW 顯示方式' }, value: 'gray', options: [{ value: 'gray', label: { en: 'grey levels', zh: '灰階' } }, { value: 'heat', label: { en: 'false colour map', zh: '假色色彩映射' } }, { value: 'tint', label: { en: 'colour of the filter', zh: '濾光片顏色' } }] },
      picture(128)
    ],
    readouts: [{ id: 'v', label: { en: 'Picture at this pixel (R, G, B)', zh: '此像素原本的 (R, G, B)' } }, { id: 'f', label: { en: 'Filter here', zh: '此處的濾光片' } }, { id: 's', label: { en: 'Stored RAW value', zh: '存下的 RAW 值' } }, { id: 'm', label: { en: 'Mean of the whole RAW image', zh: '整張 RAW 的平均值' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), im = d.memo('im', [src], function () { return unit(src); }), raw = d.memo('raw', [im, v.pat], function () { return sense(im, v.pat); });
      var tint = v.how === 'tint', pic = d.memo('pic', [raw, v.how], function () { return tint ? CV.rgb(raw.w, raw.h, function (x, y) { var q = raw.d[y * raw.w + x]; return TINT[filt(v.pat, x, y)].map(function (t) { return t * q; }); }) : raw; }), opt = tint ? {} : { min: 0, max: 1, cmap: v.how };
      var p = d.panels.a, b = fitted(p, src), px = CV.clamp(Math.floor((d.pts.p.x * p.w - b[0]) / b[4]), 0, im.w - 1), py = CV.clamp(Math.floor((d.pts.p.y * p.h - b[1]) / b[4]), 0, im.h - 1);
      var x0 = CV.clamp(px - 4, 0, im.w - Z), y0 = CV.clamp(py - 4, 0, im.h - Z); D.rect(p.ctx, b[0] + x0 * b[4], b[1] + y0 * b[4], Z * b[4], Z * b[4], MARK, 2);
      p = d.panels.b; b = fitted(p, pic, opt); D.rect(p.ctx, b[0] + x0 * b[4], b[1] + y0 * b[4], Z * b[4], Z * b[4], MARK, 2);
      p = d.panels.c; var s = Math.min(p.w, p.h) / Z, ox = (p.w - s * Z) / 2, map = CV.cmap(v.how === 'heat' ? 'heat' : 'gray');
      for (var j = 0; j < Z; j++) for (var i = 0; i < Z; i++) {
        var q = raw.d[(y0 + j) * im.w + x0 + i], c = filt(v.pat, x0 + i, y0 + j), rgb = tint ? TINT[c].map(function (t) { return t * q; }) : map(q); p.ctx.fillStyle = CV.css(rgb); p.ctx.fillRect(ox + i * s, j * s, s + .5, s + .5);
        D.text(p.ctx, c, ox + (i + .5) * s, (j + .5) * s, { align: 'center', base: 'middle', size: Math.min(15, s * .42), color: .3 * rgb[0] + .59 * rgb[1] + .11 * rgb[2] > 120 ? INK : 'rgb(240 244 246)' });
      }
      D.rect(p.ctx, ox + (px - x0) * s + 1, (py - y0) * s + 1, s - 2, s - 2, MARK, 3);
      var at = py * im.w + px, f = filt(v.pat, px, py), sum = 0; raw.d.forEach(function (z) { sum += z; });
      d.out('v', K.map(function (k) { return pct(im[k][at]); }).join(', ')); d.out('f', { R: { en: 'red', zh: '紅' }, G: { en: 'green', zh: '綠' }, B: { en: 'blue', zh: '藍' } }[f]); d.out('s', pct(raw.d[at])); d.out('m', CV.fix(sum / raw.d.length, 3));
    }
  });

  /* ───────────────────────────── 2. white point ───────────────────────────── */
  reg('hw1-white-point', {
    title: { en: 'The white-point test', zh: '白點測試' },
    try: { en: 'Look at the white patch in the upper left corner, then switch the first control. After that, let the way back use the other convention. Repeat with clipping switched off.', zh: '先看左上角的白色色塊，再切換第一個控制項。接著讓回程使用另一種慣例。最後關閉截斷，再試一次。' },
    observe: { en: 'With one convention white and the greys stay as they are; with the other, white turns yellow, and after clipping the way back cannot repair it. Clipping costs a few strongly coloured patches in both cases. Without clipping, both conventions return exactly, as long as both directions agree. Mixing the two fails with or without clipping.', zh: '採用其中一種慣例時，白色與灰色維持不變；採用另一種時，白色變成黃色，截斷之後回程也無法修復。不論哪一種，截斷都會損失一些鮮豔的色塊。不做截斷時，只要兩個方向一致，兩種慣例都能完全還原。混用兩種慣例，不論有沒有截斷都會失敗。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Input', zh: '輸入' }, caption: { en: 'Input', zh: '輸入' } },
      { id: 'b', span: 4, ratio: .75, label: { en: 'After ccm', zh: '套用 ccm 之後' }, caption: { en: 'After ccm', zh: '套用 ccm 之後' } },
      { id: 'c', span: 4, ratio: .75, label: { en: 'After ccm and ccm_inv', zh: '套用 ccm 與 ccm_inv 之後' }, caption: { en: 'After ccm, then ccm_inv', zh: '先套用 ccm，再套用 ccm_inv' } }
    ],
    controls: [
      { id: 'go', type: 'select', label: { en: 'A pixel is treated as', zh: '把像素視為' }, value: 'col', options: [{ value: 'col', label: { en: 'a column, matrix on its left', zh: '行向量（column），矩陣在左' } }, { value: 'row', label: { en: 'a row, matrix on its right', zh: '列向量（row），矩陣在右' } }] },
      { id: 'back', type: 'select', label: { en: 'The way back uses', zh: '回程使用' }, value: 'same', options: [{ value: 'same', label: { en: 'the same convention', zh: '相同的慣例' } }, { value: 'other', label: { en: 'the other convention', zh: '另一種慣例' } }] },
      { id: 'cut', type: 'checkbox', label: { en: 'Clip to 0…1 after each matrix', zh: '每次矩陣運算後截斷到 0…1' }, value: true },
      (function () { var c = picture(120); c.value = 'patches'; return c; })()
    ],
    readouts: [{ id: 'w', label: { en: 'White (1, 1, 1) becomes, before clipping', zh: '白色 (1, 1, 1) 變成（截斷前）' } }, { id: 'n', label: { en: 'Values outside 0…1 after ccm', zh: 'ccm 之後超出 0…1 的數值' } }, { id: 'e', label: { en: 'PSNR of the round trip', zh: '來回一趟的 PSNR' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), im = d.memo('im', [src], function () { return unit(src); }), A = v.go === 'col' ? PRINTED : KEEP, B = M.inv((v.go === 'col') === (v.back === 'same') ? PRINTED : KEEP);
      var o = d.memo('o', [im, v.go, v.back, v.cut], function () { var a = mix(im, A), n = 0, q = v.cut ? clip : function (z) { return z; }; K.forEach(function (k) { a[k].forEach(function (z) { n += z < -1e-6 || z > 1 + 1e-6; }); }); return { a: a, n: n / 3 / a.r.length, b: q(mix(q(a), B)) }; });
      show(d.panels.a, im); show(d.panels.b, o.a); show(d.panels.c, o.b);
      d.out('w', '(' + M.vec(A, [1, 1, 1]).map(function (z) { return CV.fix(z, 2); }).join(', ') + ')'); d.out('n', CV.fix(100 * o.n, 0) + '%'); d.out('e', dB(mse(im, o.b)));
    }
  });

  /* ───────────────────────────── 3. order ───────────────────────────── */
  var PAIR = {
    gm: [{ en: 'white balance, colour matrix', zh: '白平衡、色彩矩陣' }], gt: [{ en: 'white balance, tone curve', zh: '白平衡、色調曲線' }], mt: [{ en: 'colour matrix, tone curve', zh: '色彩矩陣、色調曲線' }],
    gb: [{ en: 'white balance, bilinear demosaic', zh: '白平衡、雙線性去馬賽克' }], gv: [{ en: 'white balance, Malvar demosaic', zh: '白平衡、Malvar 去馬賽克' }]
  };
  reg('hw1-order', {
    title: { en: 'May these two steps change places?', zh: '這兩個步驟可以對調嗎？' },
    try: { en: 'Go through the five pairs and read the largest difference. Then return to the first pair and move both gains to 1.', zh: '依序查看五組步驟，讀出最大差異。最後回到第一組，把兩個增益都調到 1。' },
    observe: { en: 'Swapping white balance with the matrix or with the curve changes the colours, unless both gains are 1. The matrix and the curve do not swap either. White balance and bilinear demosaicing do swap, because bilinear interpolation never mixes channels. Malvar’s method borrows detail from the other channels, so its result changes slightly, mostly along edges.', zh: '把白平衡與矩陣或曲線對調，顏色就會改變，除非兩個增益都是 1。矩陣與曲線也不能對調。白平衡與雙線性去馬賽克則可以對調，因為雙線性內插不會混合通道。Malvar 的方法會借用其他通道的細節，因此結果略有不同，主要出現在邊緣附近。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Result in the listed order', zh: '依列出順序的結果' }, caption: { en: 'Listed order', zh: '依列出的順序' } },
      { id: 'b', span: 4, ratio: .75, label: { en: 'Result with the two steps swapped', zh: '兩步驟對調的結果' }, caption: { en: 'Swapped', zh: '對調之後' } },
      { id: 'c', span: 4, ratio: .75, label: { en: 'Difference, amplified five times', zh: '差異，放大五倍' }, caption: { en: 'Absolute difference, 5 times amplified', zh: '絕對差異，放大 5 倍' } }
    ],
    controls: [
      { id: 'pair', type: 'select', label: { en: 'Two neighbouring ISP steps', zh: '兩個相鄰的 ISP 步驟' }, value: 'gm', options: Object.keys(PAIR).map(function (k) { return { value: k, label: PAIR[k][0] }; }) },
      { id: 'fr', type: 'range', label: { en: 'fr (red is multiplied by 1/fr)', zh: 'fr（紅色乘以 1/fr）' }, min: .4, max: 1, step: .01, value: .77 },
      { id: 'fb', type: 'range', label: { en: 'fb (blue is multiplied by 1/fb)', zh: 'fb（藍色乘以 1/fb）' }, min: .4, max: 1, step: .01, value: .91 },
      picture(128)
    ],
    readouts: [{ id: 'm', label: { en: 'Largest difference (scale 0 to 1)', zh: '最大差異（範圍 0 到 1）' } }, { id: 'p', label: { en: 'PSNR between the two', zh: '兩者之間的 PSNR' } }, { id: 'k', label: { en: 'May they change places?', zh: '可以對調嗎？' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), im = d.memo('im', [src], function () { return unit(src); }), g = [1 / v.fr, 1, 1 / v.fb], h = [v.fr, 1, v.fb], T = v.pair;
      var o = d.memo('o', [im, T, v.fr, v.fb], function () {
        var W = function (z) { return gains(z, g); }, C = function (z) { return mix(z, M.inv(KEEP)); }, U = function (z) { return each(z, up); }, a, b, s;
        if (T === 'gm') { s = gains(mix(im, KEEP), h); a = C(W(s)); b = W(C(s)); }
        else if (T === 'gt') { s = gains(each(im, down), h); a = U(W(s)); b = W(U(s)); }
        else if (T === 'mt') { s = mix(each(im, down), KEEP); a = U(C(s)); b = C(U(s)); }
        else { s = sense(gains(im, h), 'RGGB'); var F = T === 'gb' ? bilinear : malvar; a = F(gate(s, 'RGGB', g), 'RGGB'); b = W(F(s, 'RGGB')); }
        return [clip(a), clip(b)];
      });
      var m = worst(o[0], o[1]), same = m < 1e-5; show(d.panels.a, o[0]); show(d.panels.b, o[1]); show(d.panels.c, gap(o[0], o[1], 5));
      d.out('m', same ? '0.000' : CV.fix(m, 3)); d.out('p', same ? { en: 'identical', zh: '完全相同' } : dB(mse(o[0], o[1]))); d.out('k', same ? { en: 'yes, here', zh: '此處可以' } : { en: 'no', zh: '不可以' });
    }
  });

  /* ───────────────────────────── 4. one planted mistake ───────────────────────────── */
  function loop(im, bug) {
    var P = 'RGGB', Q = bug === 'swap' ? 'BGGR' : bug === 'shift' ? 'GRBG' : P, x = mix(each(im, down), XYZ);
    var raw = gate(sense(clip(mix(x, KEEP)), P), P, [FR, 1, FB]);
    if (bug === 'byte') raw = CV.map(raw, function (z) { return Math.floor(z * 255) / 255; });
    raw = CV.map(gate(raw, bug === 'mask' ? 'BGGR' : P, bug === 'gain' ? [FR, 1, FB] : [1 / FR, 1, 1 / FB]), function (z) { return CV.clamp(z, 0, 1); });
    x = clip(mix(clip(malvar(raw, Q)), bug === 'ccm' ? KEEP : M.inv(bug === 'flip' ? PRINTED : KEEP)));
    x = mix(x, M.inv(XYZ)); return clip(each(x, bug === 'tone' ? down : up));
  }
  reg('hw1-faults', {
    title: { en: 'One planted mistake: what does it look like?', zh: '埋入一個錯誤：看起來會怎樣？' },
    try: { en: 'Start with no mistake and note the PSNR. Then go through the list and describe each symptom in your own words before you move on.', zh: '先看沒有錯誤的情況，並記下 PSNR。接著逐一切換清單，先用自己的話描述每種症狀，再看下一個。' },
    observe: { en: 'Without a mistake, what remains is coloured fringes along sharp edges and some error in very bright places. Channel mistakes shift the colour of the whole picture. A pattern shifted by one pixel destroys the colours and adds a fine grid. A wrong curve changes brightness. Truncating RAW to 8 bits is hidden by the other errors here; choose the constant grey picture and it becomes measurable.', zh: '沒有錯誤時，只剩銳利邊緣旁的彩色鑲邊，以及極亮處的一些誤差。通道方面的錯誤會讓整張影像偏色。排列錯開一個像素會破壞色彩，並出現細密的格紋。曲線用錯會改變明暗。把 RAW 截成 8 位元的影響，在這裡會被其他誤差蓋過；改選均勻灰色影像，就能量測出來。' },
    panels: [
      { id: 'a', span: 4, ratio: .75, label: { en: 'Original picture', zh: '原始影像' }, caption: { en: 'Original', zh: '原始影像' } },
      { id: 'b', span: 4, ratio: .75, label: { en: 'Picture after inverse ISP and ISP', zh: '經過逆 ISP 與 ISP 的影像' }, caption: { en: 'After the whole loop', zh: '走完整個迴圈之後' } },
      { id: 'c', span: 4, ratio: .75, label: { en: 'Difference, amplified five times', zh: '差異，放大五倍' }, caption: { en: 'Absolute difference, 5 times amplified', zh: '絕對差異，放大 5 倍' } }
    ],
    controls: [
      { id: 'bug', type: 'select', label: { en: 'Planted mistake', zh: '埋入的錯誤' }, value: 'none', options: [
        { value: 'none', label: { en: 'none', zh: '沒有' } },
        { value: 'swap', label: { en: 'demosaic told BGGR instead of RGGB', zh: '去馬賽克誤設為 BGGR（應為 RGGB）' } },
        { value: 'shift', label: { en: 'demosaic told GRBG instead of RGGB', zh: '去馬賽克誤設為 GRBG（應為 RGGB）' } },
        { value: 'gain', label: { en: 'white balance not inverted in the ISP', zh: 'ISP 中的白平衡沒有取倒數' } },
        { value: 'mask', label: { en: 'ISP mask built for BGGR', zh: 'ISP 遮罩依 BGGR 建立' } },
        { value: 'ccm', label: { en: 'ccm used twice, never inverted', zh: 'ccm 用了兩次，沒有取反矩陣' } },
        { value: 'flip', label: { en: 'the two matrices use different conventions', zh: '兩個矩陣採用不同慣例' } },
        { value: 'tone', label: { en: 'inverse tone curve used twice', zh: '逆色調曲線用了兩次' } },
        { value: 'byte', label: { en: 'RAW truncated to 8 bits', zh: 'RAW 被截成 8 位元' } }] },
      picture(128)
    ],
    readouts: [{ id: 'p', label: { en: 'PSNR (peak 1, data 0…1)', zh: 'PSNR（峰值 1，資料 0…1）' } }, { id: 'o', label: { en: 'Mean R, G, B of the original', zh: '原始影像的 R、G、B 平均' } }, { id: 'q', label: { en: 'Mean R, G, B of the result', zh: '結果的 R、G、B 平均' } }],
    draw: function (d) {
      var v = d.v, src = d.image('img'), im = d.memo('im', [src], function () { return unit(src); }), o = d.memo('o', [im, v.bug], function () { return loop(im, v.bug); });
      var mean = function (z) { return K.map(function (k) { var s = 0; z[k].forEach(function (q) { s += q; }); return pct(s / z[k].length); }).join(', '); };
      show(d.panels.a, im); show(d.panels.b, o); show(d.panels.c, gap(im, o, 5)); d.out('p', dB(mse(im, o))); d.out('o', mean(im)); d.out('q', mean(o));
    }
  });

  /* ───────────────────────────── 5. PSNR ───────────────────────────── */
  var shift = 20 * Math.log10(255);
  reg('hw1-psnr', {
    title: { en: 'A PSNR meter', zh: 'PSNR 量測器' },
    try: { en: 'Change the kind of error while the size stays the same. Then set the peak to 255 although the picture uses values from 0 to 1.', zh: '保持誤差大小不變，切換誤差的種類。接著把峰值設為 255，但影像數值仍為 0 到 1。' },
    observe: { en: 'Noise, a uniform offset and stripes of equal RMS error give the same PSNR, although they look quite different. A peak that does not fit the data adds or removes 48.13 dB and changes nothing in the picture.', zh: '均方根誤差相同的雜訊、整體偏移與條紋，PSNR 完全相同，看起來卻差很多。峰值與資料範圍不符時，結果會憑空增加或減少 48.13 dB，影像本身則毫無改變。' },
    panels: [
      { id: 'a', span: 5, ratio: .75, label: { en: 'Picture with the error added', zh: '加入誤差後的影像' }, caption: { en: 'Picture with the error added', zh: '加入誤差後的影像' } },
      { id: 'b', span: 7, ratio: .55, label: { en: 'PSNR against the RMS error', zh: 'PSNR 與均方根誤差的關係' } }
    ],
    controls: [
      { id: 'kind', type: 'select', label: { en: 'Kind of error', zh: '誤差種類' }, value: 'noise', options: [{ value: 'noise', label: { en: 'random noise', zh: '隨機雜訊' } }, { value: 'offset', label: { en: 'uniform offset', zh: '整體偏移' } }, { value: 'stripes', label: { en: 'stripes', zh: '條紋' } }] },
      { id: 's', type: 'range', label: { en: 'RMS error, in grey levels of 255', zh: '均方根誤差（以 255 階計）' }, min: 1, max: 40, step: .5, value: 5.5 },
      { id: 'data', type: 'select', label: { en: 'Values are stored from', zh: '數值範圍' }, value: 'one', options: [{ value: 'one', label: { en: '0 to 1', zh: '0 到 1' } }, { value: 'byte', label: { en: '0 to 255', zh: '0 到 255' } }] },
      { id: 'peak', type: 'select', label: { en: 'Peak in the formula', zh: '公式中的峰值' }, value: 'one', options: [{ value: 'one', label: '1' }, { value: 'byte', label: '255' }] }
    ],
    readouts: [{ id: 'e', label: { en: 'MSE in the stored units', zh: '以儲存單位計的 MSE' } }, { id: 'p', label: { en: 'PSNR with the chosen peak', zh: '以所選峰值計算的 PSNR' } }, { id: 'q', label: { en: 'PSNR with the fitting peak', zh: '以正確峰值計算的 PSNR' } }, { id: 'k', label: { en: 'Peak and data', zh: '峰值與資料' } }],
    draw: function (d) {
      var v = d.v, src = d.memo('src', [], function () { return CV.test.sceneRGB(160, 120); });
      var im = d.memo('im', [v.kind, v.s], function () {
        var r = CV.rng(4), n = src.r.length, f = { noise: function () { return r.normal(); }, offset: function () { return 1; }, stripes: function (i) { return Math.floor(i % 160 / 5) % 2 ? 1 : -1; } }[v.kind], e = K.map(function () { var a = new Float32Array(n); for (var i = 0; i < n; i++) a[i] = f(i); return a; }), q = 0;
        e.forEach(function (a) { a.forEach(function (z) { q += z * z; }); }); q = v.s / Math.sqrt(q / 3 / n); var o = { w: src.w, h: src.h }; K.forEach(function (k, c) { o[k] = src[k].map(function (z, i) { return z + q * e[c][i]; }); }); return o;
      });
      var u = v.data === 'one' ? 1 / 255 : 1, E = mse(src, im) * u * u, L = v.peak === 'one' ? 1 : 255, R = v.data === 'one' ? 1 : 255, db = function (l) { return 10 * Math.log10(l * l / E); }, off = 20 * Math.log10(L / R);
      fitted(d.panels.a, each(im, function (z) { return CV.clamp(z, 0, 255); }), { smooth: true });
      var p = d.panels.b, line = function (z) { return function (x) { return 20 * Math.log10(255 / x) + z; }; }, ser = [{ type: 'fn', f: line(0), color: d.colors.c1, label: { en: 'fitting peak', zh: '正確峰值' } }];
      if (L !== R) ser.push({ type: 'fn', f: line(off), color: d.colors.c2, dash: true, label: { en: 'chosen peak', zh: '所選峰值' } });
      var pl = CV.plot(p.ctx, { x: 0, y: 0, w: p.w, h: p.h, xlim: [1, 40], ylim: [-35, 100], yticks: [-25, 0, 25, 50, 75, 100], xticks: [1, 10, 20, 30, 40], xlabel: { en: 'RMS error in grey levels', zh: '均方根誤差（灰階）' }, ylabel: 'PSNR (dB)', series: ser });
      D.dot(p.ctx, pl.X(v.s), pl.Y(line(0)(v.s)), 5.5, d.colors.c1, d.colors.paper); if (L !== R) D.dot(p.ctx, pl.X(v.s), pl.Y(line(off)(v.s)), 5.5, d.colors.c2, d.colors.paper);
      d.out('e', E < .001 ? E.toExponential(2).replace('-', '−') : E); d.out('p', CV.fix(db(L), 1) + ' dB'); d.out('q', CV.fix(db(R), 1) + ' dB'); d.out('k', L === R ? { en: 'they fit', zh: '相符' } : { en: 'off by ' + (L > R ? '+' : '−') + CV.fix(shift, 2) + ' dB', zh: '相差 ' + (L > R ? '+' : '−') + CV.fix(shift, 2) + ' dB' });
    }
  });
})();
