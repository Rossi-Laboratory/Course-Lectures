/* Shared image computing, linear algebra and drawing for the demos.
   Works in the browser (global CV) and in node (tools/test-cv.mjs).
   Grey image: {w, h, d: Float32Array}, values 0..255, row-major, origin top left, y down.
   Colour image: {w, h, r, g, b} with three Float32Arrays, 0..255. */
(function (G) {
  'use strict';
  var CV = G.CV = G.CV || {};
  var hasDOM = typeof document !== 'undefined';

  /* ── language and number helpers ── */
  CV.lang = function () { return hasDOM && document.documentElement.getAttribute('data-lang') === 'zh' ? 'zh' : 'en'; };
  CV.t = function (o) { return o == null ? '' : typeof o === 'object' ? o[CV.lang()] : String(o); };
  /* Significant digits for people: 12 340 → "12,340", 0.012345 → "0.0123", tiny/huge → "1.2 × 10⁵" */
  CV.fmt = function (x, n) {
    n = n == null ? 3 : n;
    if (x === Infinity || x === -Infinity) return (x < 0 ? '−' : '') + '∞';
    if (typeof x !== 'number' || x !== x) return 'NaN';   // visible on purpose: the browser test looks for it
    var a = Math.abs(x), s;
    if (a < 1e-12) return '0';
    if (a >= 1e6 || a < 1e-3) {
      var e = Math.floor(Math.log10(a)), m = (a / Math.pow(10, e)).toFixed(Math.max(0, n - 1));
      if (parseFloat(m) >= 10) { m = (parseFloat(m) / 10).toFixed(Math.max(0, n - 1)); e++; }
      s = m + ' × 10' + String(e).replace(/[-0-9]/g, function (c) { return c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]; });
    } else {
      s = a.toFixed(Math.max(0, n - 1 - Math.floor(Math.log10(a))));
      if (a >= 1000) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
    return (x < 0 ? '−' : '') + s;
  };
  CV.fix = function (x, d) { return typeof x === 'number' && isFinite(x) ? (Math.abs(x) < .5 * Math.pow(10, -d) ? (0).toFixed(d) : x.toFixed(d).replace('-', '−')) : CV.fmt(x); };
  CV.clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  CV.lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ── seeded random numbers (mulberry32) ── */
  CV.rng = function (seed) {
    var s = (seed == null ? 1 : seed) >>> 0, spare = null;
    var f = function () { s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    f.range = function (a, b) { return a + (b - a) * f(); };
    f.int = function (a, b) { return Math.floor(f.range(a, b + 1)); };
    f.normal = function (mu, sd) {
      var z; if (spare !== null) { z = spare; spare = null; }
      else { var u = 1 - f(), v = f(), r = Math.sqrt(-2 * Math.log(u)); z = r * Math.cos(2 * Math.PI * v); spare = r * Math.sin(2 * Math.PI * v); }
      return (mu || 0) + (sd == null ? 1 : sd) * z;
    };
    return f;
  };

  /* ── images ── */
  CV.img = function (w, h, fill) {
    var o = { w: w, h: h, d: new Float32Array(w * h) };
    if (typeof fill === 'function') for (var y = 0, i = 0; y < h; y++) for (var x = 0; x < w; x++) o.d[i++] = fill(x, y);
    else if (fill) o.d.fill(fill);
    return o;
  };
  CV.from = function (rows) { return CV.img(rows[0].length, rows.length, function (x, y) { return rows[y][x]; }); };
  CV.rows = function (im) { var r = []; for (var y = 0; y < im.h; y++) r.push(Array.prototype.slice.call(im.d, y * im.w, (y + 1) * im.w)); return r; };
  CV.map = function (im, f) { var o = CV.img(im.w, im.h); for (var i = 0; i < o.d.length; i++) o.d[i] = f(im.d[i], i); return o; };
  CV.zip = function (a, b, f) { var o = CV.img(a.w, a.h); for (var i = 0; i < o.d.length; i++) o.d[i] = f(a.d[i], b.d[i], i); return o; };
  CV.sub = function (a, b) { return CV.zip(a, b, function (p, q) { return p - q; }); };
  CV.stats = function (im) {
    var lo = Infinity, hi = -Infinity, s = 0, q = 0, n = im.d.length;
    for (var i = 0; i < n; i++) { var v = im.d[i]; if (v < lo) lo = v; if (v > hi) hi = v; s += v; q += v * v; }
    return { min: lo, max: hi, mean: s / n, std: Math.sqrt(Math.max(0, q / n - s * s / n / n)) };
  };
  CV.normalize = function (im, a, b) { a = a || 0; b = b == null ? 255 : b; var s = CV.stats(im), r = s.max - s.min || 1; return CV.map(im, function (v) { return a + (v - s.min) / r * (b - a); }); };
  CV.crop = function (im, x0, y0, w, h, border) { return CV.img(w, h, function (x, y) { return CV.at(im, x0 + x, y0 + y, border); }); };

  /* index of a possibly outside coordinate; -1 means "zero" */
  function bidx(i, n, mode) {
    if (i >= 0 && i < n) return i;
    if (mode === 'zero') return -1;
    if (mode === 'wrap') return ((i % n) + n) % n;
    if (mode === 'reflect') { if (n === 1) return 0; var p = 2 * n - 2; i = ((i % p) + p) % p; return i < n ? i : p - i; }   // reflect-101: dcb|abcd|cba
    return i < 0 ? 0 : n - 1;                                                                                              // replicate
  }
  CV.at = function (im, x, y, border) { var i = bidx(x, im.w, border), j = bidx(y, im.h, border); return i < 0 || j < 0 ? 0 : im.d[j * im.w + i]; };
  CV.sample = function (im, x, y, border) {   // bilinear
    var x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0;
    return (1 - b) * ((1 - a) * CV.at(im, x0, y0, border) + a * CV.at(im, x0 + 1, y0, border)) + b * ((1 - a) * CV.at(im, x0, y0 + 1, border) + a * CV.at(im, x0 + 1, y0 + 1, border));
  };

  /* ── colour ── */
  CV.rgb = function (w, h, f) {
    var o = { w: w, h: h, r: new Float32Array(w * h), g: new Float32Array(w * h), b: new Float32Array(w * h) };
    if (f) for (var y = 0, i = 0; y < h; y++) for (var x = 0; x < w; x++, i++) { var c = f(x, y); o.r[i] = c[0]; o.g[i] = c[1]; o.b[i] = c[2]; }
    return o;
  };
  CV.isRGB = function (im) { return !!im.r; };
  CV.gray = function (im) { if (im.d) return im; var o = CV.img(im.w, im.h); for (var i = 0; i < o.d.length; i++) o.d[i] = .299 * im.r[i] + .587 * im.g[i] + .114 * im.b[i]; return o; };  // Rec. 601 luma
  CV.split = function (im) { return ['r', 'g', 'b'].map(function (k) { return { w: im.w, h: im.h, d: im[k] }; }); };
  CV.merge = function (r, g, b) { return { w: r.w, h: r.h, r: r.d, g: g.d, b: b.d }; };
  CV.perChannel = function (im, f) { if (im.d) return f(im); var c = CV.split(im).map(f); return CV.merge(c[0], c[1], c[2]); };
  CV.rgb2hsv = function (r, g, b) {  // in 0..255, out h 0..360, s 0..1, v 0..1
    r /= 255; g /= 255; b /= 255; var M = Math.max(r, g, b), m = Math.min(r, g, b), c = M - m, h = 0;
    if (c) h = M === r ? ((g - b) / c + 6) % 6 : M === g ? (b - r) / c + 2 : (r - g) / c + 4;
    return [h * 60, M ? c / M : 0, M];
  };
  CV.hsv2rgb = function (h, s, v) {
    h = ((h % 360) + 360) % 360 / 60; var c = v * s, x = c * (1 - Math.abs(h % 2 - 1)), m = v - c;
    var t = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6];
    return t.map(function (q) { return (q + m) * 255; });
  };

  /* ── filtering ── */
  /* kernel: array of rows. True convolution (kernel flipped) unless opt.correlate. Even sizes anchor at floor(n/2). */
  CV.conv2d = function (im, K, opt) {
    opt = opt || {}; var kh = K.length, kw = K[0].length, cx = kw >> 1, cy = kh >> 1, o = CV.img(im.w, im.h), border = opt.border || 'replicate', w = im.w, h = im.h, i, j, x, y;
    var list = [];
    for (j = 0; j < kh; j++) for (i = 0; i < kw; i++) if (K[j][i] !== 0) list.push(opt.correlate ? [i - cx, j - cy, K[j][i]] : [cx - i, cy - j, K[j][i]]);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var s = 0;
      for (i = 0; i < list.length; i++) { var e = list[i]; s += e[2] * CV.at(im, x + e[0], y + e[1], border); }
      o.d[y * w + x] = s;
    }
    return o;
  };
  /* separable symmetric-friendly pass: correlates rows with kx, then columns with ky (odd lengths) */
  CV.sep = function (im, kx, ky, border) {
    var w = im.w, h = im.h, t = new Float32Array(w * h), o = CV.img(w, h), a = kx.length >> 1, b = ky.length >> 1, x, y, i, s, q;
    for (x = 0; x < w; x++) { var ix = []; for (i = 0; i < kx.length; i++) ix.push(bidx(x + i - a, w, border)); for (y = 0; y < h; y++) { s = 0; for (i = 0; i < kx.length; i++) if (ix[i] >= 0) s += kx[i] * im.d[y * w + ix[i]]; t[y * w + x] = s; } }
    for (y = 0; y < h; y++) { var iy = []; for (i = 0; i < ky.length; i++) iy.push(bidx(y + i - b, h, border)); for (x = 0; x < w; x++) { s = 0; for (i = 0; i < ky.length; i++) if ((q = iy[i]) >= 0) s += ky[i] * t[q * w + x]; o.d[y * w + x] = s; } }
    return o;
  };
  CV.gauss1d = function (sigma, radius) {
    var r = radius == null ? Math.max(1, Math.ceil(3 * sigma)) : radius, k = [], s = 0, i;
    if (!(sigma > 0)) return [1];
    for (i = -r; i <= r; i++) { var v = Math.exp(-i * i / (2 * sigma * sigma)); k.push(v); s += v; }
    return k.map(function (v) { return v / s; });
  };
  CV.gaussKernel = function (sigma, radius) { var k = CV.gauss1d(sigma, radius); return k.map(function (a) { return k.map(function (b) { return a * b; }); }); };
  CV.blur = function (im, sigma, border) { if (!(sigma > 0)) return CV.map(im, function (v) { return v; }); var k = CV.gauss1d(sigma); return CV.sep(im, k, k, border); };
  CV.box = function (im, n, border) { var k = []; for (var i = 0; i < n; i++) k.push(1 / n); return CV.sep(im, k, k, border); };
  CV.median = function (im, n, border) { var r = n >> 1; return CV.img(im.w, im.h, function (x, y) { var a = []; for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) a.push(CV.at(im, x + i, y + j, border)); a.sort(function (p, q) { return p - q; }); return a[a.length >> 1]; }); };
  /* gx: positive when brightness grows to the right; gy: positive when it grows downwards. scale 1/8 gives grey levels per pixel. */
  CV.sobel = function (im, scale, border) {
    var s = scale == null ? 1 : scale, gx = CV.sep(im, [-s, 0, s], [1, 2, 1], border), gy = CV.sep(im, [1, 2, 1], [-s, 0, s], border);
    return { gx: gx, gy: gy, mag: CV.zip(gx, gy, function (a, b) { return Math.hypot(a, b); }), ang: CV.zip(gy, gx, Math.atan2) };
  };
  CV.central = function (im, border) { return { gx: CV.sep(im, [-.5, 0, .5], [1], border), gy: CV.sep(im, [1], [-.5, 0, .5], border) }; };
  CV.laplacian = function (im, border) { return CV.conv2d(im, [[0, 1, 0], [1, -4, 1], [0, 1, 0]], { border: border }); };
  /* scale-normalised Laplacian of Gaussian, sigma^2 (Gxx + Gyy) * I, from the exact derivative kernels */
  CV.log = function (im, sigma, border) {
    var r = Math.ceil(4 * sigma), g = CV.gauss1d(sigma, r), g2 = [], s2 = sigma * sigma, sum = 0, m2 = 0, i;
    for (i = -r; i <= r; i++) { g2.push(g[i + r] * (i * i / s2 - 1)); sum += g2[i + r]; }     // sigma^2 g''
    for (i = -r; i <= r; i++) { g2[i + r] -= sum * g[i + r]; m2 += g2[i + r] * i * i; }        // zero response to a constant
    g2 = g2.map(function (v) { return v * 2 * s2 / m2; });                                     // exact on a parabola
    return CV.zip(CV.sep(im, g2, g, border), CV.sep(im, g, g2, border), function (a, b) { return a + b; });
  };

  /* ── histograms and thresholds ── */
  CV.histogram = function (im, bins) { bins = bins || 256; var h = new Array(bins).fill(0); for (var i = 0; i < im.d.length; i++) h[CV.clamp(Math.floor(im.d[i] * bins / 256), 0, bins - 1)]++; return h; };
  CV.cdf = function (h) { var n = h.reduce(function (a, b) { return a + b; }, 0), s = 0; return h.map(function (v) { s += v; return s / n; }); };
  CV.equalize = function (im) { var c = CV.cdf(CV.histogram(im)); return CV.map(im, function (v) { return Math.round(255 * c[CV.clamp(Math.floor(v), 0, 255)]); }); };
  CV.threshold = function (im, t) { return CV.map(im, function (v) { return v > t ? 255 : 0; }); };
  CV.otsu = function (im) {   // returns t: classes are v <= t and v > t
    var h = CV.histogram(im), n = im.d.length, tot = 0, w = 0, s = 0, best = -1, t = 0, i;
    for (i = 0; i < 256; i++) tot += i * h[i];
    for (i = 0; i < 256; i++) { w += h[i]; s += i * h[i]; if (!w || w === n) continue; var d = s / w - (tot - s) / (n - w), v = w * (n - w) * d * d; if (v > best * (1 + 1e-12)) { best = v; t = i; } }
    return { t: t, between: best / n / n };
  };

  /* ── local maxima, edges, regions ── */
  /* points strictly above thr that are the maximum of their (2r+1)² window; ties go to the first in scan order */
  CV.peaks = function (im, r, thr) {
    var out = [], w = im.w, h = im.h;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var v = im.d[y * w + x], ok = v > thr; if (!ok) continue;
      for (var j = Math.max(0, y - r); ok && j <= Math.min(h - 1, y + r); j++) for (var i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) {
        var q = im.d[j * w + i]; if (q > v || (q === v && (j < y || (j === y && i < x)))) { ok = false; break; }
      }
      if (ok) out.push({ x: x, y: y, v: v });
    }
    return out.sort(function (a, b) { return b.v - a.v; });
  };
  CV.thin = function (g) {   // Canny non-maximum suppression across the edge, neighbours interpolated along the gradient
    return CV.img(g.mag.w, g.mag.h, function (x, y) {
      var i = y * g.mag.w + x, m = g.mag.d[i]; if (!m) return 0;
      var ux = g.gx.d[i] / m, uy = g.gy.d[i] / m;
      return m >= CV.sample(g.mag, x + ux, y + uy) && m > CV.sample(g.mag, x - ux, y - uy) ? m : 0;
    });
  };
  CV.hysteresis = function (im, lo, hi) {
    var o = CV.img(im.w, im.h), st = [], i; for (i = 0; i < im.d.length; i++) if (im.d[i] >= hi) { o.d[i] = 255; st.push(i); }
    while (st.length) { i = st.pop(); var x = i % im.w, y = (i - x) / im.w; for (var b = -1; b < 2; b++) for (var a = -1; a < 2; a++) { var X = x + a, Y = y + b, k = Y * im.w + X; if (X >= 0 && Y >= 0 && X < im.w && Y < im.h && !o.d[k] && im.d[k] >= lo) { o.d[k] = 255; st.push(k); } } }
    return o;
  };
  CV.canny = function (im, sigma, lo, hi) { return CV.hysteresis(CV.thin(CV.sobel(CV.blur(im, sigma), 1 / 8)), lo, hi); };
  CV.components = function (im, eight) {
    var L = CV.img(im.w, im.h), n = 0, sizes = [0], nb = eight ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var s = 0; s < im.d.length; s++) if (im.d[s] && !L.d[s]) { n++; var st = [s], c = 0; L.d[s] = n; while (st.length) { var i = st.pop(), x = i % im.w, y = (i - x) / im.w; c++; nb.forEach(function (e) { var X = x + e[0], Y = y + e[1], k = Y * im.w + X; if (X >= 0 && Y >= 0 && X < im.w && Y < im.h && im.d[k] && !L.d[k]) { L.d[k] = n; st.push(k); } }); } sizes.push(c); }
    return { labels: L, n: n, sizes: sizes };
  };
  function morph(im, r, f, init) { return CV.img(im.w, im.h, function (x, y) { var v = init; for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) if (x + i >= 0 && y + j >= 0 && x + i < im.w && y + j < im.h) v = f(v, im.d[(y + j) * im.w + x + i]); return v; }); }
  CV.dilate = function (im, r) { return morph(im, r, Math.max, -Infinity); };
  CV.erode = function (im, r) { return morph(im, r, Math.min, Infinity); };

  /* ── structure tensor and corner response (used from chapter 5 on) ── */
  /* window: {box: n} or {sigma: s}. Entries are window-weighted means of Ix², IxIy, Iy². */
  CV.tensor = function (g, win) {
    var f = win.box ? function (p) { return CV.box(p, win.box, 'zero'); } : function (p) { return CV.blur(p, win.sigma, 'zero'); };
    return { xx: f(CV.zip(g.gx, g.gx, mulf)), xy: f(CV.zip(g.gx, g.gy, mulf)), yy: f(CV.zip(g.gy, g.gy, mulf)) };
  };
  function mulf(a, b) { return a * b; }
  CV.harris = function (T, k) { return CV.map(T.xx, function (a, i) { var b = T.xy.d[i], c = T.yy.d[i], tr = a + c; return a * c - b * b - k * tr * tr; }); };
  /* eigenvalues l1 >= l2 of [[a,b],[b,c]] and the angle of the l1 eigenvector */
  CV.eig2 = function (a, b, c) { var m = (a + c) / 2, r = Math.hypot((a - c) / 2, b); return { l1: m + r, l2: m - r, angle: .5 * Math.atan2(2 * b, a - c) }; };

  /* ── geometry ── */
  CV.resize = function (im, w, h, method) {   // pixel-centre aligned; bilinear unless 'nearest'. No anti-alias: blur first when shrinking.
    if (im.r) return CV.perChannel(im, function (c) { return CV.resize(c, w, h, method); });
    var sx = im.w / w, sy = im.h / h;
    return CV.img(w, h, function (x, y) { var u = (x + .5) * sx - .5, v = (y + .5) * sy - .5; return method === 'nearest' ? CV.at(im, Math.round(u), Math.round(v)) : CV.sample(im, u, v); });
  };
  /* output pixel (x,y) takes its value from inv(x,y) = [u,v] in the input */
  CV.warp = function (im, inv, w, h, fill) {
    if (im.r) return CV.perChannel(im, function (c) { return CV.warp(c, inv, w, h, fill); });
    return CV.img(w || im.w, h || im.h, function (x, y) { var p = inv(x, y); return fill != null && (p[0] < -.5 || p[1] < -.5 || p[0] > im.w - .5 || p[1] > im.h - .5) ? fill : CV.sample(im, p[0], p[1]); });
  };
  CV.rotate = function (im, deg, fill) {   // clockwise on screen (y down) about the centre, same size
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cx = (im.w - 1) / 2, cy = (im.h - 1) / 2;
    return CV.warp(im, function (x, y) { var X = x - cx, Y = y - cy; return [cx + c * X + s * Y, cy - s * X + c * Y]; }, im.w, im.h, fill);
  };

  /* ── linear algebra on arrays of rows ── */
  var M = CV.mat = {};
  M.zeros = function (r, c) { var o = []; for (var i = 0; i < r; i++) o.push(new Array(c == null ? r : c).fill(0)); return o; };
  M.eye = function (n) { var o = M.zeros(n); for (var i = 0; i < n; i++) o[i][i] = 1; return o; };
  M.copy = function (A) { return A.map(function (r) { return r.slice(); }); };
  M.T = function (A) { return A[0].map(function (_, j) { return A.map(function (r) { return r[j]; }); }); };
  M.mul = function (A, B) { return A.map(function (r) { return B[0].map(function (_, j) { var s = 0; for (var k = 0; k < B.length; k++) s += r[k] * B[k][j]; return s; }); }); };
  M.vec = function (A, x) { return A.map(function (r) { return M.dot(r, x); }); };
  M.add = function (A, B) { return A.map(function (r, i) { return r.map(function (v, j) { return v + B[i][j]; }); }); };
  M.scale = function (A, s) { return A.map(function (r) { return r.map(function (v) { return v * s; }); }); };
  M.dot = function (a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  M.norm = function (a) { return Math.sqrt(M.dot(a, a)); };
  M.unit = function (a) { var n = M.norm(a) || 1; return a.map(function (v) { return v / n; }); };
  M.cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  M.skew = function (a) { return [[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]; };
  /* Gauss–Jordan with partial pivoting; returns null when singular */
  function gj(A, B) {
    var n = A.length, a = M.copy(A), b = M.copy(B), det = 1, big = Math.max.apply(null, A.map(function (r) { return Math.max.apply(null, r.map(Math.abs)); })) || 1;
    for (var c = 0; c < n; c++) {
      var p = c, i, j; for (i = c + 1; i < n; i++) if (Math.abs(a[i][c]) > Math.abs(a[p][c])) p = i;
      if (Math.abs(a[p][c]) < 1e-13 * big) return { x: null, det: 0 };
      if (p !== c) { var t = a[p]; a[p] = a[c]; a[c] = t; t = b[p]; b[p] = b[c]; b[c] = t; det = -det; }
      var d = a[c][c]; det *= d; for (j = 0; j < n; j++) a[c][j] /= d; for (j = 0; j < b[c].length; j++) b[c][j] /= d;
      for (i = 0; i < n; i++) if (i !== c && a[i][c]) { var f = a[i][c]; for (j = 0; j < n; j++) a[i][j] -= f * a[c][j]; for (j = 0; j < b[i].length; j++) b[i][j] -= f * b[c][j]; }
    }
    return { x: b, det: det };
  }
  M.inv = function (A) { return gj(A, M.eye(A.length)).x; };
  M.det = function (A) { return gj(A, M.eye(A.length)).det; };
  M.solve = function (A, b) { var r = gj(A, b.map(function (v) { return [v]; })).x; return r && r.map(function (v) { return v[0]; }); };
  /* symmetric eigen-decomposition by Jacobi rotations; values descending, vectors[i] is the unit eigenvector of values[i] */
  M.eigSym = function (A) {
    var n = A.length, a = M.copy(A), V = M.eye(n), p, q, k;
    for (var sweep = 0; sweep < 60; sweep++) {
      var off = 0, dia = 0; for (p = 0; p < n; p++) { dia += a[p][p] * a[p][p]; for (q = p + 1; q < n; q++) off += a[p][q] * a[p][q]; }
      if (off <= 1e-30 * (dia + off)) break;
      for (p = 0; p < n; p++) for (q = p + 1; q < n; q++) {
        if (a[p][q] === 0) continue;
        var th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c, x, y;
        for (k = 0; k < n; k++) { x = a[k][p]; y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
        for (k = 0; k < n; k++) { x = a[p][k]; y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
        for (k = 0; k < n; k++) { x = V[k][p]; y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
      }
    }
    var id = a.map(function (_, i) { return i; }).sort(function (i, j) { return a[j][j] - a[i][i]; });
    return { values: id.map(function (i) { return a[i][i]; }), vectors: id.map(function (i) { return V.map(function (r) { return r[i]; }); }) };
  };
  /* thin SVD A = U diag(S) V^T (one-sided Jacobi). U: m×n columns, V: n×n columns, S descending. Works for m < n too. */
  M.svd = function (A) {
    var m = A.length, n = A[0].length, U = M.copy(A), V = M.eye(n), p, q, k;
    while (U.length < n) U.push(new Array(n).fill(0));
    for (var sweep = 0; sweep < 60; sweep++) {
      var rot = false;
      for (p = 0; p < n; p++) for (q = p + 1; q < n; q++) {
        var al = 0, be = 0, ga = 0; for (k = 0; k < U.length; k++) { al += U[k][p] * U[k][p]; be += U[k][q] * U[k][q]; ga += U[k][p] * U[k][q]; }
        if (Math.abs(ga) <= 1e-15 * Math.sqrt(al * be) || ga === 0) continue;
        rot = true; var z = (be - al) / (2 * ga), t = (z >= 0 ? 1 : -1) / (Math.abs(z) + Math.sqrt(1 + z * z)), c = 1 / Math.sqrt(1 + t * t), s = c * t, x;
        for (k = 0; k < U.length; k++) { x = U[k][p]; U[k][p] = c * x - s * U[k][q]; U[k][q] = s * x + c * U[k][q]; }
        for (k = 0; k < n; k++) { x = V[k][p]; V[k][p] = c * x - s * V[k][q]; V[k][q] = s * x + c * V[k][q]; }
      }
      if (!rot) break;
    }
    var S = [], j; for (j = 0; j < n; j++) { var r = 0; for (k = 0; k < U.length; k++) r += U[k][j] * U[k][j]; S.push(Math.sqrt(r)); }
    var id = S.map(function (_, i) { return i; }).sort(function (i, l) { return S[l] - S[i]; }), pick = function (X) { return X.map(function (r) { return id.map(function (i) { return r[i]; }); }); };
    var tol = 1e-13 * Math.max.apply(null, S);
    U = U.map(function (row) { return row.map(function (v, i) { return S[i] > tol ? v / S[i] : 0; }); });
    return { U: pick(U).slice(0, m), S: id.map(function (i) { return S[i]; }), V: pick(V) };
  };
  M.nullvec = function (A) { var s = M.svd(A), n = s.V.length; return s.V.map(function (r) { return r[n - 1]; }); };   // unit x minimising |Ax|
  M.lstsq = function (A, b) {   // minimum-norm least squares through the SVD
    var s = M.svd(A), n = s.S.length, x = new Array(n).fill(0);
    for (var j = 0; j < n; j++) if (s.S[j] > 1e-10 * s.S[0]) { var c = 0; for (var i = 0; i < b.length; i++) c += s.U[i][j] * b[i]; c /= s.S[j]; for (i = 0; i < n; i++) x[i] += c * s.V[i][j]; }
    return x;
  };
  M.qr = function (A) {   // Gram–Schmidt twice, R with positive diagonal; A must have full column rank
    var n = A[0].length, q = [], R = M.zeros(n), cols = M.T(A);
    for (var j = 0; j < n; j++) { var v = cols[j].slice(); for (var pass = 0; pass < 2; pass++) for (var i = 0; i < j; i++) { var c = M.dot(q[i], v); R[i][j] += c; v = v.map(function (x, k) { return x - c * q[i][k]; }); } R[j][j] = M.norm(v); q.push(v.map(function (x) { return x / (R[j][j] || 1); })); }
    return { Q: M.T(q), R: R };
  };
  M.rq = function (A) {   // square A = R Q, R upper triangular with positive diagonal (camera K, R)
    var n = A.length, flip = function (X) { return X.slice().reverse(); }, f = M.qr(M.T(flip(A)));
    var R = M.T(f.R).map(function (r) { return r.slice().reverse(); }).reverse();
    return { R: R, Q: flip(M.T(f.Q)) };
  };
  M.rot = function (axis, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return axis === 'x' ? [[1, 0, 0], [0, c, -s], [0, s, c]] : axis === 'y' ? [[c, 0, s], [0, 1, 0], [-s, 0, c]] : [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };

  /* ── procedural test images; sizes are free, results depend only on the arguments ── */
  var T = CV.test = {};
  function ss(n, f) { return function (x, y) { var s = 0; for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) s += f(x + (i + .5) / n - .5, y + (j + .5) / n - .5); return s / n / n; }; }   // supersampling
  function hash(x, y, s) { var h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
  function vnoise(x, y, s) { var a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return CV.lerp(CV.lerp(hash(a, b, s), hash(a + 1, b, s), u), CV.lerp(hash(a, b + 1, s), hash(a + 1, b + 1, s), u), v); }
  CV.fbm = function (x, y, s, oct) { var v = 0, a = .5, n = 0; for (var i = 0; i < (oct || 4); i++) { v += a * vnoise(x, y, (s || 0) + i); n += a; x *= 2; y *= 2; a /= 2; } return v / n; };
  T.checker = function (w, h, cell, lo, hi) { lo = lo == null ? 30 : lo; hi = hi == null ? 225 : hi; return CV.img(w, h, function (x, y) { return (Math.floor(x / cell) + Math.floor(y / cell)) % 2 ? hi : lo; }); };
  T.gradient = function (w, h, a, b, deg) { var t = (deg || 0) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), L = Math.abs(c) * (w - 1) + Math.abs(s) * (h - 1) || 1; a = a || 0; b = b == null ? 255 : b; return CV.img(w, h, function (x, y) { return a + (b - a) * (((x - (w - 1) / 2) * c + (y - (h - 1) / 2) * s) / L + .5); }); };
  T.noise = function (w, h, mean, sd, seed) { var r = CV.rng(seed); return CV.img(w, h, function () { return CV.clamp(r.normal(mean, sd), 0, 255); }); };
  T.addNoise = function (im, sd, seed) { var r = CV.rng(seed); return CV.map(im, function (v) { return CV.clamp(v + r.normal(0, sd), 0, 255); }); };
  T.saltPepper = function (im, p, seed) { var r = CV.rng(seed); return CV.map(im, function (v) { var u = r(); return u < p / 2 ? 0 : u < p ? 255 : v; }); };
  /* polygons, a disc, a ring and a star on a mid-grey ground: many clean corners */
  T.shapes = function (w, h) {
    var poly = function (pts) { return function (x, y) { var c = false; for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; }; };
    var star = []; for (var i = 0; i < 10; i++) { var r = i % 2 ? .075 : .17, a = -Math.PI / 2 + i * Math.PI / 5; star.push([.76 + r * Math.cos(a), .74 + r * Math.sin(a)]); }
    var L = [[poly([[.08, .1], [.38, .07], [.41, .36], [.1, .4]]), 220], [poly([[.17, .18], [.3, .17], [.31, .28], [.18, .3]]), 60], [poly([[.55, .1], [.9, .22], [.62, .42]]), 40], [poly(star), 235],
      [function (x, y) { return Math.hypot(x - .27, y - .72) < .17; }, 55], [function (x, y) { return Math.hypot(x - .27, y - .72) < .09; }, 200]];
    return CV.img(w, h, ss(3, function (x, y) { var u = (x + .5) / w, v = (y + .5) / h, g = 130; L.forEach(function (s) { if (s[0](u, v)) g = s[1]; }); return g; }));
  };
  /* touching-free coins of different size and brightness, uneven light optional */
  T.coins = function (w, h, opt) {
    opt = opt || {}; var c = [[.18, .25, .11, 200], [.45, .2, .08, 175], [.74, .27, .14, 210], [.3, .62, .15, 190], [.61, .62, .09, 220], [.85, .7, .1, 180], [.52, .87, .07, 205], [.1, .87, .07, 185]];
    return CV.img(w, h, ss(2, function (x, y) { var g = opt.bg == null ? 70 : opt.bg, m = Math.min(w, h); c.forEach(function (k) { var d = Math.hypot(x - k[0] * w, y - k[1] * h) / (k[2] * m); if (d < 1) g = k[3] - (d > .82 ? 35 : 0) + 14 * CV.fbm(x / 5, y / 5, 7, 2) - 7; }); return CV.clamp(g + (opt.light || 0) * (x / w - .5), 0, 255); }));
  };
  T.disc = function (w, h, cx, cy, r, bg, fg, soft) { return CV.img(w, h, function (x, y) { return bg + (fg - bg) * CV.clamp((r - Math.hypot(x - cx, y - cy)) / (soft || 1) + .5, 0, 1); }); };
  /* 5×7 block letters */
  var FONT = { A: '01110100011000111111100011000110001', C: '01111100001000010000100001000001111', E: '11111100001000011110100001000011111', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111', L: '10000100001000010000100001000011111', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', V: '10001100011000110001100010101000100', Y: '10001100010101000100001000010000100', ' ': '' };
  T.text = function (str, px, lo, hi, pad) { pad = pad == null ? 1 : pad; lo = lo == null ? 35 : lo; hi = hi == null ? 225 : hi; var n = str.length, w = (n * 6 - 1 + 2 * pad) * px, h = (7 + 2 * pad) * px; return CV.img(w, h, function (x, y) { var c = Math.floor(x / px) - pad, r = Math.floor(y / px) - pad, k = Math.floor(c / 6), f = FONT[str[k]] || ''; return c >= 0 && r >= 0 && r < 7 && c % 6 < 5 && f[r * 5 + c % 6] === '1' ? lo : hi; }); };
  /* A small rendered still life: table, tiled wall, shaded ball, box with a label, cone. Real shading and texture, no photograph. */
  T.sceneRGB = function (w, h) {
    return CV.rgb(w, h, function (px, py) {
      var acc = [0, 0, 0];
      for (var q = 0; q < 4; q++) {
        var x = (px + (q % 2 ? .75 : .25)) / w * 4 / 3, y = (py + (q > 1 ? .75 : .25)) / h, c, light = 1.05 - .28 * x, n, d;   // frame is 4:3, x in 0..1.333
        if (y < .56) {                                              // tiled wall and a window
          var tx = x * 5.5, ty = y * 5.5, gx = tx - Math.floor(tx), gy = ty - Math.floor(ty), s = hash(Math.floor(tx), Math.floor(ty), 3);
          c = [168 + 22 * s, 176 + 20 * s, 172 + 16 * s]; if (gx < .05 || gy < .05) c = [120, 126, 124];
          if (x > .09 && x < .47 && y > .07 && y < .4) { var fr = x < .115 || x > .445 || y < .095 || y > .375 || Math.abs(x - .28) < .009 || Math.abs(y - .235) < .009; c = fr ? [92, 66, 48] : [205 + 40 * (1 - y), 222 + 20 * (1 - y), 238]; if (!fr && y > .27 + .05 * Math.sin(x * 17)) c = [88, 122, 84]; light = 1; }
        } else { n = CV.fbm(x * 3, y * 40, 11, 4); c = [150 + 50 * n, 104 + 40 * n, 66 + 30 * n]; light = .8 + .3 * (y - .56); if (Math.abs(y - .565) < .008) light *= .6; }
        d = Math.hypot((x - .43) / .23, (y - .845) / .05); if (y >= .56 && d < 1) light *= .5 + .5 * d;           // shadows
        d = Math.hypot((x - .95) / .3, (y - .865) / .045); if (y >= .56 && d < 1) light *= .55 + .45 * d;
        /* box: front and side */
        if (x > .72 && x < 1.05 && y > .4 && y < .86) { c = [196, 84, 52]; light = 1; if (y > .5 && y < .72 && x > .77 && x < 1) { c = [236, 226, 200]; var li = (y - .53) / .035; if (y > .53 && y < .69 && li % 1 < .45 && x > .79 && x < .98 - .1 * hash(Math.floor(li), 1, 5)) c = [50, 48, 52]; } }
        if (x >= 1.05 && x < 1.17 && y > .4 - (x - 1.05) * .5 && y < .86 - (x - 1.05) * .5) { c = [140, 54, 34]; light = .85; }
        if (y <= .4 && y > .34 && x > .72 + (.4 - y) * 2 && x < 1.05 + (.4 - y) * 2) { c = [222, 116, 78]; light = 1.05; }
        /* cone */
        var cy = (y - .42) / .4; if (cy > 0 && cy < 1 && Math.abs(x - .62) < .11 * cy) { n = (x - .62) / (.11 * cy); c = [70, 128, 96]; light = .55 + .55 * Math.max(0, .75 - .75 * n); if (cy * 7 % 2 < .5) c = [214, 206, 170]; }
        /* ball */
        var bx = (x - .36) / .2, by = (y - .66) / .2, r2 = bx * bx + by * by;
        if (r2 < 1) { var bz = Math.sqrt(1 - r2), l = Math.max(0, -.5 * bx - .6 * by + .62 * bz), sp = Math.pow(Math.max(0, -.29 * bx - .35 * by + .89 * bz), 60); c = Math.abs(by * .9 - bx * .3) < .17 ? [232, 228, 214] : [48, 96, 164]; c = c.map(function (v) { return v * (.22 + .95 * l) + 190 * sp; }); light = 1; }
        for (n = 0; n < 3; n++) acc[n] += CV.clamp(c[n] * light, 0, 255) / 4;
      }
      n = (hash(px, py, 99) - .5) * 5; return [CV.clamp(acc[0] + n, 0, 255), CV.clamp(acc[1] + n, 0, 255), CV.clamp(acc[2] + n, 0, 255)];
    });
  };
  T.scene = function (w, h) { return CV.gray(T.sceneRGB(w, h)); };

  /* ── colours and colour maps ── */
  var RAMPS = {
    gray: [[0, 0, 0], [255, 255, 255]],
    heat: [[13, 22, 38], [23, 62, 98], [26, 112, 128], [83, 162, 126], [186, 200, 110], [250, 232, 150]],      // sequential, dark to light
    blue: [[240, 246, 252], [150, 190, 232], [58, 124, 200], [14, 56, 112]]                                       // sequential, light to dark
  };
  function ramp(R, t) { t = CV.clamp(t, 0, 1) * (R.length - 1); var i = Math.min(R.length - 2, Math.floor(t)), f = t - i; return [0, 1, 2].map(function (k) { return R[i][k] + (R[i + 1][k] - R[i][k]) * f; }); }
  /* cmap(name)(t in 0..1) → [r,g,b]. 'div' is diverging with 0.5 = zero; 'hue' is cyclic for angles. */
  CV.cmap = function (name) {
    if (typeof name === 'function') return name;
    if (name === 'hue') return function (t) { return CV.hsv2rgb(360 * t, .62, .9); };
    if (name === 'div') { var dk = hasDOM && document.documentElement.getAttribute('data-theme') === 'dark', R = dk ? [[120, 186, 245], [40, 90, 150], [32, 40, 46], [150, 66, 32], [250, 160, 120]] : [[14, 70, 140], [110, 165, 220], [240, 242, 243], [232, 145, 108], [150, 45, 10]]; return function (t) { return ramp(R, t); }; }
    return function (t) { return ramp(RAMPS[name || 'gray'], t); };
  };
  CV.css = function (c, a) { return 'rgb(' + c.map(Math.round).join(' ') + (a == null ? '' : ' / ' + a) + ')'; };
  /* current theme colours by role */
  CV.colors = function () {
    var s = getComputedStyle(document.documentElement), o = {};
    ['paper', 'panel', 'panel-2', 'rule', 'rule-strong', 'ink', 'ink-2', 'ink-3', 'accent', 'accent-soft', 'c1', 'c2', 'c3', 'c4', 'c5', 'c1-soft', 'c2-soft', 'c3-soft', 'c4-soft', 'c5-soft', 'good', 'bad'].forEach(function (k) { o[k.replace(/-(\w)/, function (_, c) { return c.toUpperCase(); })] = s.getPropertyValue('--' + k).trim(); });
    o.font = s.getPropertyValue('--ui-font') || 'sans-serif'; return o;
  };

  /* ── drawing on a 2D context, all in CSS pixels ── */
  var D = CV.draw = {};
  /* opt: min,max (default 0,255; 'auto' uses the data range; 'sym' centres zero), cmap, smooth */
  D.toCanvas = function (im, opt) {
    opt = opt || {}; var c = document.createElement('canvas'); c.width = im.w; c.height = im.h; var x = c.getContext('2d'), o = x.createImageData(im.w, im.h), p = o.data, n = im.w * im.h, i;
    if (im.r) for (i = 0; i < n; i++) { p[4 * i] = im.r[i]; p[4 * i + 1] = im.g[i]; p[4 * i + 2] = im.b[i]; p[4 * i + 3] = 255; }
    else {
      var lo = opt.min == null ? 0 : opt.min, hi = opt.max == null ? 255 : opt.max, st;
      if (opt.range === 'auto') { st = CV.stats(im); lo = st.min; hi = st.max; } else if (opt.range === 'sym') { st = CV.stats(im); hi = Math.max(Math.abs(st.min), Math.abs(st.max)); lo = -hi; }
      var f = CV.cmap(opt.cmap), lut = []; for (i = 0; i < 256; i++) lut.push(f(i / 255)); var k = 255 / ((hi - lo) || 1);
      for (i = 0; i < n; i++) { var q = lut[CV.clamp(Math.round((im.d[i] - lo) * k), 0, 255)] || lut[0]; p[4 * i] = q[0]; p[4 * i + 1] = q[1]; p[4 * i + 2] = q[2]; p[4 * i + 3] = 255; }
    }
    x.putImageData(o, 0, 0); return c;
  };
  D.image = function (ctx, im, x, y, w, h, opt) { ctx.save(); ctx.imageSmoothingEnabled = !!(opt && opt.smooth); ctx.drawImage(D.toCanvas(im, opt), x, y, w, h); ctx.restore(); };
  /* opt: size (px, min 11), align, base, color, bold, halo (true: outlined with the paper colour), italic */
  D.text = function (ctx, s, x, y, opt) {
    opt = opt || {}; var C = CV.colors(); ctx.save();
    ctx.font = (opt.italic ? 'italic ' : '') + (opt.bold ? '650 ' : '') + Math.max(11, opt.size || 13) + 'px ' + (opt.italic ? '"Times New Roman", Cambria, serif' : C.font);
    ctx.textAlign = opt.align || 'left'; ctx.textBaseline = opt.base || 'alphabetic';
    if (opt.halo) { ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = opt.halo === true ? C.paper : opt.halo; ctx.strokeText(CV.t(s), x, y); }
    ctx.fillStyle = opt.color || C.ink; ctx.fillText(CV.t(s), x, y); ctx.restore();
  };
  D.line = function (ctx, x0, y0, x1, y1, color, w, dash) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = w || 1.5; ctx.lineCap = 'round'; if (dash) ctx.setLineDash(dash === true ? [5, 4] : dash); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore(); };
  D.arrow = function (ctx, x0, y0, x1, y1, color, w) {
    var L = Math.hypot(x1 - x0, y1 - y0); if (L < .5) return; w = w || 1.8; var a = Math.atan2(y1 - y0, x1 - x0), s = Math.min(3.2 + 2.6 * w, L * .7);
    ctx.save(); ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - .7 * s * Math.cos(a), y1 - .7 * s * Math.sin(a)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - s * Math.cos(a - .42), y1 - s * Math.sin(a - .42)); ctx.lineTo(x1 - s * Math.cos(a + .42), y1 - s * Math.sin(a + .42)); ctx.fill(); ctx.restore();
  };
  /* marks drawn over pictures get a dark casing so they show on any grey */
  D.dot = function (ctx, x, y, r, color, casing) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); if (casing !== false) { ctx.lineWidth = 3; ctx.strokeStyle = casing || 'rgb(10 16 20 / .8)'; ctx.stroke(); } ctx.fillStyle = color; ctx.fill(); ctx.restore(); };
  D.ring = function (ctx, x, y, r, color, w) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = (w || 2) + 2; ctx.strokeStyle = 'rgb(10 16 20 / .7)'; ctx.stroke(); ctx.lineWidth = w || 2; ctx.strokeStyle = color; ctx.stroke(); ctx.restore(); };
  D.rect = function (ctx, x, y, w, h, color, lw, dash) { ctx.save(); ctx.lineWidth = (lw || 2) + 2; ctx.strokeStyle = 'rgb(10 16 20 / .7)'; ctx.strokeRect(x, y, w, h); if (dash) ctx.setLineDash([5, 4]); ctx.lineWidth = lw || 2; ctx.strokeStyle = color; ctx.strokeRect(x, y, w, h); ctx.restore(); };
  D.ellipse = function (ctx, x, y, a, b, ang, stroke, fill, w) { ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, a), Math.max(0, b), ang, 0, 7); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = w || 2; ctx.strokeStyle = stroke; ctx.stroke(); } ctx.restore(); };
  /* numbers printed on their pixels; cells need ~26 px */
  D.numbers = function (ctx, im, x, y, cw, chh, f) { for (var j = 0; j < im.h; j++) for (var i = 0; i < im.w; i++) { var v = im.d[j * im.w + i]; D.text(ctx, f ? f(v) : String(Math.round(v)), x + (i + .5) * cw, y + (j + .5) * chh, { align: 'center', base: 'middle', size: Math.min(13, cw * .42), color: v > 128 ? '#12181c' : '#f4f7f8' }); } };

  /* ── plots ──
     CV.plot(ctx, {x,y,w,h, xlim,ylim, xlabel,ylabel, xticks,yticks, equal, grid, legend, series:[
       {type:'line', x:[],y:[], color, width, dash, label} | {type:'fn', f, color, label} | {type:'scatter', x,y, r, color, label}
       | {type:'bar', y:[], x:[], width, color or colors[]} | {type:'vline', x, label} | {type:'hline', y, label} | {type:'area', x,y} ]})
     returns {X, Y, invX, invY, box} mapping data to pixels. */
  function ticks(a, b, n) { var r = b - a; if (!(r > 0) || !isFinite(r)) return [a]; var s = Math.pow(10, Math.floor(Math.log10(r / n))), e = r / n / s; s *= e > 5 ? 10 : e > 2 ? 5 : e > 1 ? 2 : 1; var o = []; for (var v = Math.ceil(a / s - 1e-9) * s; v <= b + 1e-9 * r; v += s) o.push(Math.abs(v) < s * 1e-6 ? 0 : v); return o; }
  CV.ticks = ticks;
  CV.plot = function (ctx, o) {
    var C = CV.colors(), S = o.series || [], named = S.filter(function (s) { return s.label && s.type !== 'vline' && s.type !== 'hline'; }), leg = o.legend !== false && named.length > 1;
    var xs = o.xlim, ys = o.ylim;
    if (!xs || !ys) { var X0 = [], Y0 = []; S.forEach(function (s) { if (s.x && s.x.length) X0 = X0.concat(Array.from(s.x)); if (s.y && s.y.length) Y0 = Y0.concat(Array.from(s.y)); }); X0 = X0.filter(isFinite); Y0 = Y0.filter(isFinite); var lo = Math.min.apply(null, Y0.length ? Y0 : [0]), hi = Math.max.apply(null, Y0.length ? Y0 : [1]), pad = (hi - lo || 1) * .07; xs = xs || [Math.min.apply(null, X0.length ? X0 : [0]), Math.max.apply(null, X0.length ? X0 : [1])]; ys = ys || [lo - pad, hi + pad]; }
    if (!(xs[1] > xs[0])) xs = [xs[0] - .5, xs[0] + .5]; if (!(ys[1] > ys[0])) ys = [ys[0] - .5, ys[0] + .5];
    ctx.save(); ctx.font = '12px ' + C.font;
    var ox = o.x || 0, oy = o.y || 0, yt = o.yticks || ticks(ys[0], ys[1], Math.max(2, o.h / 55)), f = o.yfmt || short, g = o.xfmt || short, yw = o.yticks && !o.yticks.length ? 0 : Math.max.apply(null, yt.map(function (v) { return ctx.measureText(f(v)).width; }).concat(0));
    var L = ox + yw + 10, R = ox + o.w - 10, Tp = oy + 8 + (o.ylabel ? 18 : 0), B = oy + o.h - 20 - (o.xlabel ? 19 : 0), rows = [], i;
    if (leg) { var lx = 0, ln = []; named.forEach(function (s) { var wd = ctx.measureText(CV.t(s.label)).width + 36; if (lx + wd > R - L && ln.length) { rows.push(ln); ln = []; lx = 0; } ln.push([s, lx]); lx += wd; }); rows.push(ln); Tp += 18 * rows.length + 2; }
    if (o.equal) { var k = Math.min((R - L) / (xs[1] - xs[0]), (B - Tp) / (ys[1] - ys[0])), nw = k * (xs[1] - xs[0]), nh = k * (ys[1] - ys[0]), dx = (R - L - nw) / 2; L += dx; R -= dx; Tp = B - nh; }
    var X = function (v) { return L + (v - xs[0]) / (xs[1] - xs[0]) * (R - L); }, Y = function (v) { return B - (v - ys[0]) / (ys[1] - ys[0]) * (B - Tp); };
    ctx.lineWidth = 1; ctx.strokeStyle = C.rule; ctx.fillStyle = C.ink3; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    yt.forEach(function (v) { if (o.grid !== false) { ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(R, Y(v)); ctx.stroke(); } ctx.fillText(f(v), L - 7, Y(v)); });
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'; (o.xticks || ticks(xs[0], xs[1], Math.max(2, (R - L) / 70))).forEach(function (v) { var hw = ctx.measureText(g(v)).width / 2; ctx.fillText(g(v), Math.max(ox + hw, Math.min(ox + o.w - hw, X(v))), B + 6); ctx.beginPath(); ctx.moveTo(X(v), B); ctx.lineTo(X(v), B + 4); ctx.strokeStyle = C.ink3; ctx.stroke(); });
    ctx.strokeStyle = C.ink3; ctx.beginPath(); ctx.moveTo(L, B); ctx.lineTo(R, B); ctx.stroke();
    if (o.xlabel) D.text(ctx, o.xlabel, (L + R) / 2, oy + o.h - 4, { align: 'center', size: 12, color: C.ink2 });
    if (o.ylabel) D.text(ctx, o.ylabel, ox + 2, oy + 12, { size: 12, color: C.ink2 });
    ctx.save(); ctx.beginPath(); ctx.rect(L - 1, Tp - 5, R - L + 2, B - Tp + 6); ctx.clip();
    S.forEach(function (s, n) {
      var col = s.color || [C.c1, C.c2, C.c3, C.c4, C.c5][n % 5], x = s.x, y = s.y; ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = s.width || 2; ctx.setLineDash(s.dash ? (s.dash === true ? [5, 4] : s.dash) : []); ctx.lineJoin = 'round';
      if (s.type === 'fn') { x = []; y = []; for (i = 0; i <= 200; i++) { x.push(xs[0] + (xs[1] - xs[0]) * i / 200); y.push(s.f(x[i])); } }
      if (s.type === 'bar') { x = x || y.map(function (_, j) { return j; }); var bw = Math.max(1, (s.width || .85) * (X(1) - X(0)) * (x.length > 1 ? Math.abs(x[1] - x[0]) : 1)), z = Y(CV.clamp(0, ys[0], ys[1])); for (i = 0; i < y.length; i++) { if (s.colors) ctx.fillStyle = s.colors[i] || col; ctx.fillRect(X(x[i]) - bw / 2, Math.min(z, Y(y[i])), bw, Math.abs(z - Y(y[i]))); } }
      else if (s.type === 'scatter') for (i = 0; i < x.length; i++) { ctx.beginPath(); ctx.arc(X(x[i]), Y(y[i]), s.r || 4, 0, 7); if (s.colors) ctx.fillStyle = s.colors[i]; ctx.fill(); if ((s.r || 4) > 3) { ctx.setLineDash([]); ctx.lineWidth = 1.5; ctx.strokeStyle = C.paper; ctx.stroke(); } }
      else if (s.type === 'vline') D.line(ctx, X(s.x), Tp - 4, X(s.x), B, col, s.width || 1.5, s.dash);
      else if (s.type === 'hline') D.line(ctx, L, Y(s.y), R, Y(s.y), col, s.width || 1.5, s.dash);
      else { ctx.beginPath(); var pen = false; for (i = 0; i < x.length; i++) { if (!isFinite(y[i])) { pen = false; continue; } pen ? ctx.lineTo(X(x[i]), Y(y[i])) : ctx.moveTo(X(x[i]), Y(y[i])); pen = true; } if (s.type === 'area') { ctx.lineTo(X(x[x.length - 1]), Y(Math.max(0, ys[0]))); ctx.lineTo(X(x[0]), Y(Math.max(0, ys[0]))); ctx.globalAlpha = .25; ctx.fill(); ctx.globalAlpha = 1; } else ctx.stroke(); }
    });
    ctx.restore();
    S.forEach(function (s) { if (!s.label) return; if (s.type === 'vline') { var r = X(s.x) > (L + R) / 2; D.text(ctx, s.label, X(s.x) + (r ? -5 : 5), Tp + 7 + 15 * (s.row || 0), { size: 12, align: r ? 'right' : 'left', halo: true }); } if (s.type === 'hline') D.text(ctx, s.label, R - 2, Y(s.y) - 6, { size: 12, align: 'right', halo: true }); });
    rows.forEach(function (ln, j) { ln.forEach(function (e) { var yy = Tp - 18 * (rows.length - j) + 2, col = e[0].color || [C.c1, C.c2, C.c3, C.c4, C.c5][S.indexOf(e[0]) % 5], a = L + e[1]; if (e[0].type === 'scatter') D.dot(ctx, a + 9, yy, 4, col, false); else if (e[0].type === 'bar' || e[0].type === 'area') { ctx.fillStyle = col; ctx.fillRect(a + 3, yy - 5, 12, 10); } else D.line(ctx, a, yy, a + 18, yy, col, 2.2, e[0].dash); D.text(ctx, e[0].label, a + 23, yy, { size: 12, base: 'middle', color: C.ink2 }); }); });
    ctx.restore();
    return { X: X, Y: Y, invX: function (p) { return xs[0] + (p - L) / (R - L) * (xs[1] - xs[0]); }, invY: function (p) { return ys[0] + (B - p) / (B - Tp) * (ys[1] - ys[0]); }, box: { x: L, y: Tp, w: R - L, h: B - Tp } };
  };
  function short(v) { var a = Math.abs(v); if (a >= 1e6) return +(v / 1e6).toPrecision(3) + 'M'; if (a >= 1e4) return +(v / 1e3).toPrecision(3) + 'k'; if (a && a < 1e-3) return v.toExponential(0).replace('-', '−'); return String(+v.toPrecision(4)).replace('-', '−'); }

  /* ── 3D view: orthographic by default, z up. view(p) → [px, py, depth]; larger depth is nearer ── */
  CV.view3d = function (o) {   // yaw, pitch in degrees; scale px per unit; cx, cy; persp = camera distance in units (optional)
    var a = o.yaw * Math.PI / 180, b = o.pitch * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    return function (p) { var x = ca * p[0] - sa * p[1], y = sa * p[0] + ca * p[1], d = cb * y * -1 + sb * p[2], v = sb * y + cb * p[2], k = o.scale * (o.persp ? o.persp / Math.max(.05, o.persp - d) : 1); return [o.cx + k * x, o.cy - k * v, d]; };
  };
  /* height field z[j][i] over x[i], y[j]; painter's algorithm; color(zvalue) → css */
  D.surface = function (ctx, view, x, y, z, color, line) {
    var q = []; for (var j = 0; j + 1 < y.length; j++) for (var i = 0; i + 1 < x.length; i++) { var P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(function (e) { return view([x[e[0]], y[e[1]], z[e[1]][e[0]]]); }); q.push({ p: P, d: (P[0][2] + P[1][2] + P[2][2] + P[3][2]) / 4, z: (z[j][i] + z[j][i + 1] + z[j + 1][i] + z[j + 1][i + 1]) / 4 }); }
    q.sort(function (a, b) { return a.d - b.d; });
    ctx.save(); ctx.lineWidth = .7; ctx.lineJoin = 'round'; q.forEach(function (f) { ctx.beginPath(); f.p.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); ctx.fillStyle = color(f.z); ctx.fill(); ctx.strokeStyle = line || 'rgb(10 16 20 / .35)'; ctx.stroke(); }); ctx.restore();
  };

  /* A picture chosen by the reader. Decoded in the page, never sent anywhere. */
  CV.loadFile = function (file, maxSide, cb) {
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () { var k = Math.min(1, maxSide / Math.max(im.width, im.height)), w = Math.max(8, Math.round(im.width * k)), h = Math.max(8, Math.round(im.height * k)), c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h); URL.revokeObjectURL(url); var d = x.getImageData(0, 0, w, h).data; cb(CV.rgb(w, h, function (X, Y) { var i = 4 * (Y * w + X); return [d[i], d[i + 1], d[i + 2]]; })); };
    im.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    im.src = url;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
