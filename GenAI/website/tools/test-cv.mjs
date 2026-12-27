// Unit tests for assets/js/cv.js with known answers.  node tools/test-cv.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../assets/js/cv.js');
const CV = globalThis.CV, M = CV.mat;
let n = 0, bad = 0;
const near = (a, b, e = 1e-6) => Array.isArray(a) ? a.length === b.length && a.every((v, i) => near(v, b[i], e)) : Math.abs(a - b) <= e;
function t(name, got, want, eps) { n++; if (!near(got, want, eps)) { bad++; console.log('FAIL', name, '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)); } }
const px = (im) => Array.from(im.d);

// random numbers are reproducible and have the right moments
{ const a = CV.rng(5), b = CV.rng(5); t('rng repeat', [a(), a()], [b(), b()]); const r = CV.rng(1); let s = 0, q = 0; for (let i = 0; i < 1e5; i++) { const z = r.normal(); s += z; q += z * z; } t('normal mean', s / 1e5, 0, .02); t('normal var', q / 1e5, 1, .02); }

// borders
{ const im = CV.from([[1, 2, 3, 4]]); const row = (m) => [-3, -2, -1, 4, 5, 6].map(i => CV.at(im, i, 0, m));
  t('replicate', row('replicate'), [1, 1, 1, 4, 4, 4]); t('zero', row('zero'), [0, 0, 0, 0, 0, 0]); t('reflect', row('reflect'), [4, 3, 2, 3, 2, 1]); t('wrap', row('wrap'), [2, 3, 4, 1, 2, 3]); }

// convolution flips, correlation does not
{ const d = CV.img(3, 3); d.d[4] = 1; const K = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  t('conv impulse', px(CV.conv2d(d, K, { border: 'zero' })), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  t('corr impulse', px(CV.conv2d(d, K, { border: 'zero', correlate: true })), [9, 8, 7, 6, 5, 4, 3, 2, 1]);
  const im = CV.test.noise(9, 8, 100, 30, 2), k = CV.gaussKernel(1.1, 3);
  t('separable = 2D', px(CV.blur(im, 1)), px(CV.conv2d(im, CV.gaussKernel(1, 3))), 1e-3); t('gauss sums to 1', k.flat().reduce((a, b) => a + b), 1, 1e-12); }
t('gauss 1D sigma 1', CV.gauss1d(1, 1), [.27406862, .45186276, .27406862], 1e-7);

// derivatives of a ramp I = 3x + 2y and of a parabola
{ const r = CV.img(9, 9, (x, y) => 3 * x + 2 * y), s = CV.sobel(r), c = 4 * 9 + 4;
  t('sobel gx', s.gx.d[c], 24); t('sobel gy', s.gy.d[c], 16); t('sobel/8', CV.sobel(r, 1 / 8).gx.d[c], 3); t('angle', s.ang.d[c], Math.atan2(2, 3)); t('central', [CV.central(r).gx.d[c], CV.central(r).gy.d[c]], [3, 2]);
  const p = CV.img(41, 41, (x, y) => (x - 20) ** 2 + 2 * (y - 20) ** 2), m = 20 * 41 + 20; t('laplacian', CV.laplacian(p).d[m], 6); t('LoG = s^2 lap', CV.log(p, 2).d[m], 24, 1e-3); t('LoG of constant', CV.log(CV.img(30, 30, 80), 2).d[465], 0, 1e-4); }
// blob of radius r: scale-normalised LoG peaks at sigma = r / sqrt 2
{ const r = 10, d = CV.test.disc(121, 121, 60, 60, r, 0, 100); let best = 0, bs = 0; for (let s = 5; s < 10; s += .1) { const v = Math.abs(CV.log(d, s).d[60 * 121 + 60]); if (v > best) { best = v; bs = s; } } t('LoG blob scale', bs, r / Math.SQRT2, .11); t('LoG blob height 2/e', best, 200 / Math.E, 1); }

// histogram, equalisation, Otsu
{ const im = CV.from([[0, 0, 128, 255]]); const h = CV.histogram(im); t('hist', [h[0], h[128], h[255]], [2, 1, 1]); t('cdf', CV.cdf([2, 1, 1]), [.5, .75, 1]); t('equalize', px(CV.equalize(im)), [128, 128, 191, 255]);
  const two = CV.from([[10, 10, 12, 200, 202, 202]]), o = CV.otsu(two).t; t('otsu separates', px(CV.threshold(two, o)), [0, 0, 0, 255, 255, 255]);
  t('otsu variance', CV.otsu(CV.from([[0, 0, 100, 100]])).between, 2500); }

// peaks, components, morphology, colour
{ const im = CV.from([[0, 0, 0, 0, 0], [0, 5, 5, 0, 0], [0, 0, 0, 0, 7], [0, 0, 0, 0, 0]]); t('peaks', CV.peaks(im, 1, 1).map(p => [p.x, p.y, p.v]).flat(), [4, 2, 7, 1, 1, 5]);
  const c = CV.components(CV.from([[1, 0, 1], [1, 0, 0], [0, 1, 0]])); t('4-components', c.n, 3); t('8-components', CV.components(CV.from([[1, 0, 1], [1, 0, 0], [0, 1, 0]]), true).n, 2);
  t('dilate', px(CV.dilate(CV.from([[0, 0, 9, 0]]), 1)), [0, 9, 9, 9]); t('erode', px(CV.erode(CV.from([[9, 9, 9, 0]]), 1)), [9, 9, 0, 0]); t('median', CV.median(CV.from([[1, 1, 1], [1, 99, 1], [1, 1, 2]]), 3).d[4], 1);
  t('hsv', CV.rgb2hsv(255, 128, 0), [30.1176, 1, 1], 1e-3); t('hsv back', CV.hsv2rgb(...CV.rgb2hsv(12, 200, 77)), [12, 200, 77], 1e-6); t('gray', CV.gray(CV.rgb(1, 1, () => [255, 0, 0])).d[0], 76.245, 1e-3); }

// Harris on the worked example of chapter 5 and basic invariances
{ const e = CV.eig2(5, 2, 2); t('eig2', [e.l1, e.l2], [6, 1]); t('eig2 angle', Math.tan(e.angle), .5);
  const im = CV.test.shapes(60, 60), R = CV.harris(CV.tensor(CV.sobel(im), { sigma: 1.5 }), .05), R2 = CV.harris(CV.tensor(CV.sobel(CV.map(im, v => 2 * v + 9)), { sigma: 1.5 }), .05);
  t('R scales with a^4', CV.stats(R2).max / CV.stats(R).max, 16, 1e-3); }

// geometry
{ const im = CV.from([[1, 2, 3], [4, 5, 6], [7, 8, 9]]); t('rotate 90 cw', px(CV.rotate(im, 90)), [7, 4, 1, 8, 5, 2, 9, 6, 3], 1e-4); t('resize centre', CV.resize(CV.from([[0, 10]]), 4, 1).d[1], 2.5); t('sample', CV.sample(im, .5, .5), 3); }

// linear algebra
{ const A = [[4, 1, 2], [1, 3, 0], [2, 0, 5]]; t('det', M.det(A), 43, 1e-9); t('inv', M.mul(A, M.inv(A)), M.eye(3), 1e-12); t('solve', M.solve(A, [7, 4, 7]), [1, 1, 1], 1e-12); if (M.inv([[1, 2], [2, 4]]) !== null) { bad++; console.log('FAIL singular'); }
  const e = M.eigSym(A); t('eig trace', e.values.reduce((a, b) => a + b), 12, 1e-10); e.values.forEach((l, i) => t('Av = lv', M.vec(A, e.vectors[i]), e.vectors[i].map(v => v * l), 1e-10));
  t('eig 2x2', M.eigSym([[2, 1], [1, 2]]).values, [3, 1], 1e-12);
  for (const B of [[[3, 0], [4, 5]], [[1, 2, 3], [4, 5, 6]], [[1, 2], [3, 4], [5, 6], [7, 9]]]) { const s = M.svd(B), k = Math.min(B.length, B[0].length); const D = M.zeros(s.S.length); s.S.forEach((v, i) => D[i][i] = v); t('svd rebuild', M.mul(M.mul(s.U, D), M.T(s.V)), B, 1e-10); t('svd V orthogonal', M.mul(M.T(s.V), s.V), M.eye(s.V.length), 1e-12); }
  t('svd values', M.svd([[3, 0], [4, 5]]).S, [Math.sqrt(45), Math.sqrt(5)], 1e-12);
  const nv = M.nullvec([[1, 2, 3], [4, 5, 6], [7, 8, 9]]); t('null vector', M.vec([[1, 2, 3], [4, 5, 6], [7, 8, 9]], nv), [0, 0, 0], 1e-10); t('null vector unit', M.norm(nv), 1, 1e-12);
  t('line fit', M.lstsq([[0, 1], [1, 1], [2, 1], [3, 1]], [1, 3, 5, 7]), [2, 1], 1e-12); t('line fit residual', M.lstsq([[0, 1], [1, 1], [2, 1]], [0, 1, 5]), [2.5, -.5], 1e-12);
  const { Q, R } = M.qr(A); t('qr', M.mul(Q, R), A, 1e-12); t('q orth', M.mul(M.T(Q), Q), M.eye(3), 1e-12);
  const K = [[800, 2, 320], [0, 780, 240], [0, 0, 1]], Rt = M.mul(M.rot('x', 20), M.mul(M.rot('y', -35), M.rot('z', 12))), f = M.rq(M.mul(K, Rt)); t('rq K', f.R, K, 1e-9); t('rq R', f.Q, Rt, 1e-12); t('rotation det', M.det(Rt), 1, 1e-12);
  t('cross', M.cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]); t('skew', M.vec(M.skew([1, 2, 3]), [4, 5, 6]), M.cross([1, 2, 3], [4, 5, 6])); }

// gradient magnitude must not depend on the pixel index; Canny must follow a known circle
{ const s = CV.sobel(CV.test.scene(40, 30), 1 / 8); let e = 0; s.mag.d.forEach((v, i) => { e = Math.max(e, Math.abs(v - Math.sqrt(s.gx.d[i] ** 2 + s.gy.d[i] ** 2))); }); t('sobel mag', e, 0, 1e-3);
  const E = CV.canny(CV.test.disc(80, 80, 40, 40, 20, 50, 200), 1, 3, 7); let n0 = 0, off = 0; E.d.forEach((v, i) => { if (v) { n0++; off = Math.max(off, Math.abs(Math.hypot(i % 80 - 40, Math.floor(i / 80) - 40) - 20)); } }); t('canny circle found', n0 > 90 && n0 < 180 ? 1 : 0, 1); t('canny circle place', off < 1.6 ? 1 : 0, 1); }

// formatting
{ const f = [[12345, '12,345'], [.012345, '0.0123'], [-2.5, '−2.50'], [1234567, '1.23 × 10⁶'], [0, '0'], [9999999, '1.00 × 10⁷'], [3.2e-5, '3.20 × 10⁻⁵']]; for (const [x, w] of f) { n++; if (CV.fmt(x) !== w) { bad++; console.log('FAIL fmt', x, CV.fmt(x), w); } } }
console.log(`${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
