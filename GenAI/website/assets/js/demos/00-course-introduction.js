/* Interactive figures of 00-course-introduction. See AUTHORING.md, section 7. */
(function () {
  'use strict';
  var CV = window.CV, D = CV.draw, WEIGHT = { a: .3, m: .3, f: .4 };       // slide 6

  CV.demo.register('intro-grade', {
    title: { en: 'How do the three parts add up?', zh: '三個項目如何加總？' },
    try: { en: 'Raise the assignments by 10 points and read the total. Put them back and raise the final project by 10 instead. Then reset and set the target to 90.', zh: '把作業提高 10 分，觀察總分；調回原值後，改把期末專題提高 10 分。接著按「重設」，再把目標總分設為 90。' },
    observe: { en: 'Ten points on the assignments or on the midterm report move the total by 3, ten points on the final project by 4. With the starting marks, a total of 90 is out of reach: even 100 on the final project gives only 89.5.', zh: '作業或期中報告差 10 分，總分差 3 分；期末專題差 10 分，總分差 4 分。以初始分數來說，總分 90 無法達到：期末專題即使拿 100 分，總分也只有 89.5。' },
    panels: [{ id: 'b', span: 12, height: function () { return 176; }, label: { en: 'What each part adds to the total', zh: '各項目對總分的貢獻' }, caption: { en: 'Upper bar: the full width of a part is the most it can give, the strong colour is what your mark gives. Lower bar: the total; the vertical line is the target. Additional points and absences are not included; this is not the official grade.', zh: '上方長條：每一段的全寬是該項最多可得的分數，鮮明的部分是目前所得。下方長條：總分，垂直線是目標總分。不計入額外加分與缺席，也不是正式成績。' } }],
    controls: [
      { id: 'a', type: 'range', label: { en: 'Assignments', zh: '作業' }, min: 0, max: 100, step: 1, value: 85 },
      { id: 'm', type: 'range', label: { en: 'Midterm report', zh: '期中報告' }, min: 0, max: 100, step: 1, value: 80 },
      { id: 'f', type: 'range', label: { en: 'Final project', zh: '期末專題' }, min: 0, max: 100, step: 1, value: 80 },
      { id: 't', type: 'range', label: { en: 'Target total', zh: '目標總分' }, min: 0, max: 100, step: 1, value: 80 }
    ],
    readouts: [
      { id: 'sum', label: { en: 'Total', zh: '總分' } },
      { id: 'need', label: { en: 'Final project mark needed for the target', zh: '達到目標所需的期末專題分數' } }
    ],
    draw: function (d) {
      var v = d.v, C = d.colors, p = d.panels.b, g = p.ctx, L = 2, W = p.w - 4, y = 46, h = 40, x = L, sum = 0, narrow = p.w < 480;
      [['a', 'c1', { en: 'Assignments', zh: '作業' }], ['m', 'c2', { en: narrow ? 'Midterm' : 'Midterm report', zh: '期中報告' }], ['f', 'c3', { en: 'Final project', zh: '期末專題' }]].forEach(function (q) {
        var k = WEIGHT[q[0]], w = k * W, s = k * v[q[0]];
        sum += s;
        D.text(g, q[2], x + 2, 16, { size: 13, bold: true, color: C[q[1]] });
        D.text(g, CV.fix(s, 1) + ' / ' + CV.fix(100 * k, 0), x + 2, 36, { size: 13, color: C.ink2 });
        g.fillStyle = C[q[1] + 'Soft']; g.fillRect(x + 1, y, w - 2, h);
        g.fillStyle = C[q[1]]; g.fillRect(x + 1, y, (w - 2) * v[q[0]] / 100, h);
        x += w;
      });
      var Y = 122, X = function (s) { return L + W * s / 100; }, tx = CV.clamp(X(v.t), L + 1.5, L + W - 1.5);
      D.text(g, { en: 'Total', zh: '總分' }, L + 2, Y - 8, { size: 13, bold: true });
      g.fillStyle = C.panel; g.fillRect(L, Y, W, 20);
      g.fillStyle = C.ink3; g.fillRect(L, Y, X(sum) - L, 20);
      D.line(g, tx, Y - 6, tx, Y + 26, C.accent, 3);
      [0, 20, 40, 60, 80, 100].forEach(function (t) { D.text(g, String(t), X(t), Y + 44, { size: 12, align: t === 0 ? 'left' : t === 100 ? 'right' : 'center', color: C.ink3 }); });
      // Lowest whole mark that reaches the target; integers avoid rounding errors
      var need = Math.ceil((10 * v.t - 3 * v.a - 3 * v.m) / 4);
      d.out('sum', CV.fix(sum, 1));
      d.out('need', need > 100 ? { en: 'not reachable', zh: '無法達到' } : String(Math.max(0, need)));
    }
  });
})();
