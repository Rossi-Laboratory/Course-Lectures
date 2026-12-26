/* Site shell: manifest, header, menu, contents list, language and theme, maths,
   quizzes, tabs, progress. No build step, no modules, works from file://.
   Page content never depends on this file: without it the page is plain English HTML. */
(function (G) {
  'use strict';

  /* ── The one list of pages. Everything that links between pages is built from it. ── */
  var MODULES = [
    { id: 'images', en: 'Images', zh: '影像',
      den: 'How light becomes numbers, and what can be done to those numbers one pixel at a time.',
      dzh: '光如何變成數字，以及逐一像素能對這些數字做什麼。' },
    { id: 'features', en: 'Features and geometry', zh: '特徵與幾何',
      den: 'Edges, corners and lines, and the camera model that ties them to the world.',
      dzh: '邊緣、角點與直線，以及把它們連結到真實世界的相機模型。' },
    { id: 'recognition', en: 'Recognition', zh: '辨識',
      den: 'Grouping pixels, finding objects, naming them, and talking about them.',
      dzh: '把像素分組、找出物體、為物體命名，並用語言描述它們。' },
    { id: 'world', en: 'Depth and applications', zh: '深度與應用',
      den: 'Recovering three dimensions, and where the methods of this course are used.',
      dzh: '重建三維資訊，以及本課程方法的實際應用。' }
  ];
  var PAGES = [
    { id: 'index', kind: 'home', path: 'index.html', en: 'Computer Vision', zh: '電腦視覺', slides: 0 },
    ch('00-course-introduction', 'images', 'Course Introduction', '課程介紹', 'What the course covers, how it is graded, and how to use this site.', '課程內容、評量方式，以及如何使用本網站。'),
    ch('01-introduction', 'images', 'Introduction to Computer Vision', '電腦視覺導論', 'What it means for a machine to see, and why it is hard.', '機器「看見」是什麼意思，又為什麼困難。'),
    ch('02-image-formation', 'images', 'Image Formation', '影像形成', 'Light, lenses, sensors, sampling and colour.', '光、鏡頭、感測器、取樣與色彩。'),
    ch('03-intensity-transformation', 'images', 'Intensity Transformation', '強度轉換', 'Point operations, histograms and equalisation.', '點運算、直方圖與等化。'),
    ch('04-edge-detection', 'features', 'Edge Detection', '邊緣偵測', 'Filtering, gradients and the Canny detector.', '濾波、梯度與 Canny 偵測器。'),
    ch('05-corner-detection', 'features', 'Corner Detection', '角點偵測', 'The structure tensor, Harris, scale space and SIFT.', '結構張量、Harris、尺度空間與 SIFT。'),
    ch('06-line-detection', 'features', 'Line Detection', '直線偵測', 'Least squares, and Hough voting for lines, circles and arbitrary shapes.', '最小平方法，以及偵測直線、圓與任意形狀的霍夫投票。'),
    ch('07-camera-calibration', 'features', 'Camera Calibration', '相機校正', 'Projection matrices, intrinsics, extrinsics and how to estimate them.', '投影矩陣、內部與外部參數，以及估計方法。'),
    ch('08-image-segmentation', 'recognition', 'Image Segmentation', '影像分割', 'Grouping pixels by thresholds, clusters, regions and graphs.', '以閾值、分群、區域與圖論方法把像素分組。'),
    ch('09-object-detection', 'recognition', 'Object Detection', '物件偵測', 'From sliding windows to modern one-stage and two-stage detectors.', '從滑動視窗到現代的單階段與兩階段偵測器。'),
    ch('10-deep-segmentation', 'recognition', 'Deep Segmentation', '深度學習分割', 'Networks that label every pixel.', '為每一個像素標上類別的網路。'),
    ch('11-image-classification', 'recognition', 'Image Classification', '影像分類', 'Training neural networks, and CNNs from AlexNet to SENet.', '神經網路的訓練，以及從 AlexNet 到 SENet 的卷積網路。'),
    ch('12-vlm-lmm', 'recognition', 'Vision-Language and Multimodal Models', '視覺語言與多模態模型', 'Joining images and text in one model.', '在同一個模型中結合影像與文字。'),
    ch('13-3d-vision', 'world', '3D Vision', '三維視覺', 'Depth, voxels, points, meshes, NeRF and Gaussian splatting.', '深度圖、體素、點雲、網格、NeRF 與 Gaussian Splatting。'),
    ch('14-cv-applications', 'world', 'Applications', '電腦視覺應用', 'The methods of this course at work.', '本課程方法的實際應用。'),
    hw('hw1', 'images', 'Image Sensing Pipeline', '影像感測流程', ['02-image-formation', '03-intensity-transformation']),
    hw('hw2', 'features', 'Harris Corner Detection', 'Harris 角點偵測', ['05-corner-detection']),
    hw('hw3', 'features', 'Camera Calibration', '相機校正', ['07-camera-calibration']),
    hw('hw4', 'recognition', 'Sofa Component Segmentation', '沙發部件語意分割', ['10-deep-segmentation', '08-image-segmentation'])
  ];
  function ch(id, module, en, zh, den, dzh) {
    return { id: id, kind: 'chapter', no: +id.slice(0, 2), num: id.slice(0, 2), path: 'chapters/' + id + '.html', module: module, en: en, zh: zh, den: den, dzh: dzh };
  }
  function hw(id, module, en, zh, chapters) {
    return { id: id, kind: 'assignment', no: +id.slice(2), num: 'HW' + id.slice(2), path: 'assignments/' + id + '.html', module: module, en: en, zh: zh, chapters: chapters };
  }

  /* TeX shorthands available on every page */
  var MACROS = {
    '\\T': '^{\\mathsf T}', '\\R': '\\mathbb{R}', '\\tr': '\\operatorname{tr}',
    '\\argmin': '\\operatorname*{arg\\,min}', '\\argmax': '\\operatorname*{arg\\,max}',
    '\\vec': '\\mathbf{#1}', '\\norm': '\\left\\lVert #1\\right\\rVert'
  };

  var S = G.CVSite = { pages: PAGES, modules: MODULES, macros: MACROS };
  if (typeof document === 'undefined') return;          // tools/check.mjs stops here

  /* ── helpers ── */
  var root = document.documentElement;
  var self = document.currentScript && document.currentScript.getAttribute('src') || 'assets/js/site.js';
  var BASE = self.replace(/assets\/js\/site\.js.*$/, '');
  var memory = {}, saves = true;   /* when storage is blocked, choices last until the page is left */
  function get(k) { try { return localStorage.getItem(k); } catch (e) { saves = false; return k in memory ? memory[k] : null; } }
  function put(k, v) { memory[k] = v; try { localStorage.setItem(k, v); } catch (e) { saves = false; } }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function bi(en, zh) { return '<span class="en">' + en + '</span><span class="zh">' + zh + '</span>'; }
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  function emit(n) { document.dispatchEvent(new CustomEvent(n)); }
  S.bi = bi; S.base = BASE;
  S.lang = function () { return root.getAttribute('data-lang') === 'zh' ? 'zh' : 'en'; };
  S.theme = function () { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; };
  S.t = function (o) { return o == null ? '' : typeof o === 'object' ? o[S.lang()] : String(o); };

  /* ── language: attributes follow data-zh-<attr>, text follows .en/.zh through CSS ── */
  function applyLang() {
    var zh = S.lang() === 'zh';
    root.lang = zh ? 'zh-Hant-TW' : 'en';
    ['aria-label', 'title', 'alt', 'placeholder', 'content'].forEach(function (a) {
      $$('[data-zh-' + a + ']').forEach(function (n) {
        if (!n.hasAttribute('data-en-' + a)) n.setAttribute('data-en-' + a, n.getAttribute(a) || '');
        n.setAttribute(a, n.getAttribute((zh ? 'data-zh-' : 'data-en-') + a));
      });
    });
    var ti = $('title');
    if (ti) {
      if (!ti.hasAttribute('data-en')) ti.setAttribute('data-en', ti.textContent);
      document.title = zh && ti.getAttribute('data-zh') || ti.getAttribute('data-en');
    }
  }
  S.setLang = function (l, keep) {
    var anchor = readingAnchor();
    root.setAttribute('data-lang', l === 'zh' ? 'zh' : 'en');
    if (!keep) put('cv.lang', S.lang());
    applyLang(); emit('cv:lang'); restoreAnchor(anchor);
  };
  S.setTheme = function (t, keep) {
    root.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
    if (!keep) put('cv.theme', S.theme());
    emit('cv:theme');
  };
  /* The two languages differ in length: keep the block being read where it was. */
  function readingAnchor() {
    var list = $$('main section, main .fig, main .demo, main h3, main .katex-display'), best = null;
    for (var i = 0; i < list.length; i++) {
      var y = list[i].getBoundingClientRect().top;
      if (list[i].offsetParent !== null && y < innerHeight * .5 && (!best || y >= best.y)) best = { n: list[i], y: y };
    }
    return best && best.y > -innerHeight ? best : null;
  }
  function restoreAnchor(a) { if (a) scrollBy({ top: a.n.getBoundingClientRect().top - a.y, behavior: 'instant' }); }

  /* ── progress ── */
  function done() { try { var d = JSON.parse(get('cv.done')); return Array.isArray(d) ? d : []; } catch (e) { return []; } }
  S.done = done;
  S.setDone = function (id, on) {
    var d = done().filter(function (x) { return x !== id; });
    if (on) d.push(id);
    put('cv.done', JSON.stringify(d)); emit('cv:progress');
  };

  /* ── shell ── */
  var page = document.body.getAttribute('data-page') || 'index';
  var here = PAGES.filter(function (p) { return p.id === page; })[0] || PAGES[0];
  var href = function (p) { return BASE + p.path; };
  var tick = function (id) { return '<span class="tick" data-tick="' + id + '" hidden>✓<span class="sr">' + bi('completed', '已完成') + '</span></span>'; };

  function buildBar() {
    document.body.insertBefore(el('<a class="skip" href="#main">' + bi('Skip to content', '跳到主要內容') + '</a>'), document.body.firstChild);
    var bar = el('<header class="topbar"><a class="brand" href="' + href(PAGES[0]) + '">' + bi('Computer Vision', '電腦視覺') + '<small>NYCU IIAI30013</small></a>' +
      '<button class="tb" type="button" id="menu-btn" aria-haspopup="dialog" aria-expanded="false" aria-label="Chapters" data-zh-aria-label="章節選單"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h9"/></svg><span class="wide">' + bi('Chapters', '章節') + '</span></button>' +
      '<button class="tb" type="button" id="lang-btn"><span class="en" lang="zh-Hant">中文</span><span class="zh" lang="en">English</span></button>' +
      '<button class="tb" type="button" id="theme-btn"><svg class="i-moon" viewBox="0 0 20 20" aria-hidden="true"><path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z"/></svg><svg class="i-sun" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.4"/><path d="M10 1.8v2M10 16.2v2M1.8 10h2M16.2 10h2M4.200 4.200l1.400 1.400M14.400 14.400l1.400 1.400M4.200 15.800l1.400-1.400M14.400 5.600l1.400-1.400"/></svg></button></header>');
    document.body.insertBefore(bar, document.body.children[1]);
    $('#lang-btn').onclick = function () { S.setLang(S.lang() === 'zh' ? 'en' : 'zh'); };
    $('#theme-btn').onclick = function () { S.setTheme(S.theme() === 'dark' ? 'light' : 'dark'); };
    var names = function () {
      $('#lang-btn').setAttribute('aria-label', S.lang() === 'zh' ? '切換為英文 (English)' : 'Switch to Traditional Chinese (中文)');
      $('#theme-btn').setAttribute('aria-label', S.t(S.theme() === 'dark' ? { en: 'Switch to light theme', zh: '切換為淺色模式' } : { en: 'Switch to dark theme', zh: '切換為深色模式' }));
    };
    names(); document.addEventListener('cv:lang', names); document.addEventListener('cv:theme', names);
  }

  function row(p) {
    return '<li><a href="' + href(p) + '"' + (p === here ? ' aria-current="page"' : '') + '><span class="num">' + p.num + '</span><span>' + bi(esc(p.en), esc(p.zh)) + '</span>' + tick(p.id) + '</a></li>';
  }
  function buildDrawer() {
    var html = '<div class="drawer" id="drawer"><div class="veil"></div><nav role="dialog" aria-modal="true" aria-label="Course contents" data-zh-aria-label="課程目錄" tabindex="-1"><header>' + bi('Course contents', '課程目錄') +
      '<button class="tb" type="button" aria-label="Close" data-zh-aria-label="關閉"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button></header>';
    MODULES.forEach(function (m) {
      html += '<h2>' + bi(m.en, m.zh) + '</h2><ul>' + PAGES.filter(function (p) { return p.module === m.id && p.kind === 'chapter'; }).map(row).join('') + '</ul>';
    });
    html += '<h2>' + bi('Assignments', '作業') + '</h2><ul>' + PAGES.filter(function (p) { return p.kind === 'assignment'; }).map(row).join('') + '</ul></nav></div>';
    var d = el(html), nav = $('nav', d), btn = $('#menu-btn');
    document.body.appendChild(d);
    var toggle = function (on) {
      d.classList.toggle('open', on); btn.setAttribute('aria-expanded', on);
      document.body.style.overflow = on ? 'hidden' : '';
      (on ? $('[aria-current]', nav) || nav : btn).focus({ preventScroll: true });
      if (on && $('[aria-current]', nav)) $('[aria-current]', nav).scrollIntoView({ block: 'center' });
    };
    btn.onclick = function () { toggle(!d.classList.contains('open')); };
    $('.veil', d).onclick = $('header button', d).onclick = function () { toggle(false); };
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') toggle(false);
      if (e.key !== 'Tab') return;
      var f = $$('a,button', nav), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === nav)) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    });
  }

  function buildToc(main) {
    var secs = $$('section[id]', main).filter(function (s) { return s.parentNode === main && $('h2', s); });
    var wrap = el('<div class="layout"></div>');
    main.parentNode.insertBefore(wrap, main);
    if (secs.length > 2) {
      var n = 0, items = secs.map(function (s) {
        var h = $('h2', s), en = $('.en', h), zh = $('.zh', h), no = s.hasAttribute('data-slides') ? (here.kind === 'chapter' ? here.no + '.' : '') + (++n) : '';
        if (no) s.setAttribute('data-slides', s.getAttribute('data-slides').replace(/,\s*/g, ', '));
        return '<li><a href="#' + s.id + '"><span class="num">' + no + '</span><span>' + (en && zh ? bi(en.innerHTML, zh.innerHTML) : h.innerHTML) + '</span></a></li>';
      });
      var toc = el('<details class="toc"><summary>' + bi('On this page', '本頁目錄') + '</summary><nav aria-label="On this page" data-zh-aria-label="本頁目錄"><ol>' + items.join('') + '</ol></nav></details>');
      wrap.classList.add('with-toc'); wrap.appendChild(toc);
      var wide = matchMedia('(min-width: 68rem)'), fit = function () { toc.open = wide.matches; };
      fit(); wide.addEventListener('change', fit);
      toc.addEventListener('click', function (e) { if (e.target.closest('a') && !wide.matches) toc.open = false; });
      var links = $$('a', toc), busy = false, spy = function () {
        busy = false;
        var line = innerHeight * .3, k = 0;
        secs.forEach(function (s, i) { if (s.getBoundingClientRect().top < line) k = i; });
        if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) k = secs.length - 1;
        links.forEach(function (a, i) {
          if (i !== k) return a.removeAttribute('aria-current');
          if (a.hasAttribute('aria-current')) return;
          a.setAttribute('aria-current', 'true');
          if (wide.matches) { var r = a.offsetTop - toc.clientHeight / 2; if (toc.scrollHeight > toc.clientHeight) toc.scrollTop = r; }
        });
      };
      addEventListener('scroll', function () { if (!busy) { busy = true; requestAnimationFrame(spy); } }, { passive: true });
      spy();
    }
    wrap.appendChild(main);
  }

  function buildEnd(main) {
    var seq = PAGES.filter(function (p) { return p.kind === here.kind; }), i = seq.indexOf(here), prev = seq[i - 1], next = seq[i + 1];
    if (here.kind === 'chapter' && i === seq.length - 1) next = PAGES.filter(function (p) { return p.id === 'hw1'; })[0];
    var c = el('<div class="complete"><button type="button" class="btn" aria-pressed="false"></button><span class="hint">' + (done(), saves ? bi('Saved in this browser only.', '只記錄在這個瀏覽器中。') : bi('Your browser blocks storage, so this is forgotten when you leave the page.', '瀏覽器封鎖了儲存功能，離開本頁後不會保留。')) + '</span></div>');
    var b = $('button', c), show = function () {
      var on = done().indexOf(here.id) >= 0;
      b.setAttribute('aria-pressed', on);
      b.innerHTML = on ? '✓ ' + bi('Completed', '已完成') : bi('Mark as complete', '標示為已完成');
    };
    b.onclick = function () { S.setDone(here.id, b.getAttribute('aria-pressed') !== 'true'); };
    document.addEventListener('cv:progress', show); show();
    main.appendChild(c);
    var link = function (p, cls, en, zh) { return p ? '<a class="' + cls + '" href="' + href(p) + '"><span class="dir">' + bi(en, zh) + '</span><span class="num">' + p.num + '</span> ' + bi(esc(p.en), esc(p.zh)) + '</a>' : ''; };
    main.appendChild(el('<nav class="pager" aria-label="Previous and next" data-zh-aria-label="上一頁與下一頁">' + link(prev, 'prev', 'Previous', '上一頁') + link(next, 'next', 'Next', '下一頁') + '</nav>'));
  }

  function buildFoot() {
    document.body.appendChild(el('<footer class="site-foot"><p>' + bi('IIAI30013 Computer Vision, Institute of Artificial Intelligence Innovation, National Yang Ming Chiao Tung University. Instructor: YuanFu Yang.', 'IIAI30013 電腦視覺，國立陽明交通大學。授課教師：YuanFu Yang。') + '</p><p>' +
      bi('Announcements and submissions are on E3.', '公告與繳交方式請見 E3。') + '</p></footer>'));
  }

  function ticks() {
    var d = done();
    $$('[data-tick]').forEach(function (n) { n.hidden = d.indexOf(n.getAttribute('data-tick')) < 0; });
  }

  /* Home page: <div data-course-map></div> and <div data-progress></div> */
  function buildMap() {
    $$('[data-course-map]').forEach(function (box) {
      box.innerHTML = MODULES.map(function (m) {
        return '<section class="module"><div><h3>' + bi(m.en, m.zh) + '</h3><p>' + bi(m.den, m.dzh) + '</p></div><ol>' +
          PAGES.filter(function (p) { return p.module === m.id; }).map(function (p) {
            var hwk = p.kind === 'assignment';
            return '<li' + (hwk ? ' class="hw"' : '') + '><a href="' + href(p) + '"><span class="num">' + p.num + '</span><span><strong>' + bi((hwk ? 'Assignment: ' : '') + esc(p.en), (hwk ? '作業：' : '') + esc(p.zh)) + '</strong>' +
              (p.den ? '<span class="d">' + bi(esc(p.den), esc(p.dzh)) + '</span>' : '') + '</span>' + tick(p.id) + '</a></li>';
          }).join('') + '</ol></section>';
      }).join('');
    });
    $$('[data-progress]').forEach(function (box) {
      var show = function () {
        var all = PAGES.filter(function (p) { return p.kind !== 'home'; }), d = done(), n = all.filter(function (p) { return d.indexOf(p.id) >= 0; }).length;
        box.innerHTML = '<div class="bar" aria-hidden="true"><i style="width:' + (100 * n / all.length) + '%"></i></div><p>' + bi(n + ' of ' + all.length + ' pages completed', '已完成 ' + n + '／' + all.length + ' 頁') + '</p>';
      };
      show(); document.addEventListener('cv:progress', show);
    });
  }

  /* ── maths ── */
  S.renderMath = function (node) {
    if (!G.renderMathInElement) return;
    G.renderMathInElement(node, {
      delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option', 'svg'],
      macros: Object.assign({}, MACROS), throwOnError: false
    });
    keepPunctuation(node);
    markWide(node);
  };
  /* browsers may break a line between a formula and the Chinese punctuation that touches it: keep short formulas and their punctuation together */
  function keepPunctuation(node) {
    $$('.katex', node).forEach(function (k) {
      if (k.closest('.katex-display, .nobr') || $('.katex-html', k).textContent.length > 18) return;
      var box = k.parentNode.childNodes.length === 1 && k.parentNode.tagName === 'SPAN' && !k.parentNode.className ? k.parentNode : k;
      var a = box.previousSibling, b = box.nextSibling;
      var open = a && a.nodeType === 3 && /[（「『《〈]+$/.exec(a.data), shut = b && b.nodeType === 3 && /^[，。、；：？！）」』》〉]+/.exec(b.data);
      if (!open && !shut) return;
      var w = document.createElement('span'); w.className = 'nobr';
      box.parentNode.insertBefore(w, box);
      if (open) { w.appendChild(document.createTextNode(open[0])); a.data = a.data.slice(0, open.index); }
      w.appendChild(box);
      if (shut) { w.appendChild(document.createTextNode(shut[0])); b.data = b.data.slice(shut[0].length); }
    });
  }
  /* a formula, table or figure wider than its column scrolls: mark it and let the keyboard reach it */
  function markWide(node) {
    $$('.katex-display, .table-wrap, .fig-scroll', node).forEach(function (n) {
      if (!n.clientWidth) return;
      var wide = n.scrollWidth > n.clientWidth + 1;
      n.classList.toggle('wide', wide);
      if (wide) { n.tabIndex = 0; n.setAttribute('role', 'group'); n.setAttribute('aria-label', S.t({ en: 'Scrollable content', zh: '可左右捲動的內容' })); }
      else { n.removeAttribute('tabindex'); n.removeAttribute('role'); n.removeAttribute('aria-label'); }
    });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('cv:lang', function () { markWide(); });
    G.addEventListener('resize', function () { markWide(); });
  }

  /* ── quiz: <div class="quiz" [data-multi]><div class="quiz-q">…</div><ul class="quiz-options"><li [data-correct]><div class="opt">…</div><div class="why">…</div></li></ul></div> ── */
  function buildQuiz(q, k) {
    var multi = q.hasAttribute('data-multi'), lis = $$('.quiz-options > li', q), qid = q.id || 'quiz-' + k;
    var qq = $('.quiz-q', q); qq.id = qid + '-q';
    var list = $('.quiz-options', q); list.setAttribute('role', multi ? 'group' : 'radiogroup'); list.setAttribute('aria-labelledby', qq.id);
    lis.forEach(function (li, i) {
      var opt = $('.opt', li), lab = document.createElement('label'), inp = document.createElement('input');
      inp.type = multi ? 'checkbox' : 'radio'; inp.name = qid; inp.value = i;
      li.insertBefore(lab, opt); lab.appendChild(inp); lab.appendChild(opt);
      $('.why', li).insertAdjacentHTML('afterbegin', '<span class="verdict"></span>');
    });
    q.classList.add('live');
    var foot = el('<div class="quiz-foot"><button type="button" class="btn">' + bi('Check answer', '核對答案') + '</button><span role="status"></span></div>');
    q.appendChild(foot);
    if (multi) $('.quiz-q', q).appendChild(el('<p class="note-multi" style="font-weight:400;font-size:.92rem">' + bi('Select every answer that applies.', '可複選，請選出所有正確答案。') + '</p>'));
    var msg = $('[role=status]', foot), clear = function () { lis.forEach(function (li) { li.classList.remove('show', 'right', 'wrong'); }); msg.innerHTML = ''; };
    q.addEventListener('change', clear);
    $('button', foot).onclick = function () {
      clear();
      var picked = lis.filter(function (li) { return $('input', li).checked; });
      if (!picked.length) { msg.innerHTML = bi('Choose an answer first.', '請先選擇答案。'); return; }
      var ok = true;
      lis.forEach(function (li) {
        var good = li.hasAttribute('data-correct'), on = $('input', li).checked;
        if (good !== on) ok = false;
        if (on || good) {
          li.classList.add('show', good ? 'right' : 'wrong');
          $('.verdict', li).innerHTML = '<span class="' + (good ? 'v-right' : 'v-wrong') + '">' + (good ? (on ? bi('Correct. ', '正確。') : bi('This one is also correct. ', '這也是正確答案。').replace(multi ? '' : 'also ', '').replace(multi ? '' : '也', '')) : bi('Not this one. ', '不正確。')) + '</span>';
        }
      });
      msg.innerHTML = ok ? '<b class="v-right">' + bi('All correct.', '完全正確。') + '</b>' : bi('Read the explanations, then try again.', '看完說明後可以再試一次。');
    };
  }

  /* ── tabs: <div class="tabs"><section data-tab="English" data-zh-tab="中文">…</section>…</div> ── */
  function buildTabs(box, k) {
    var panes = $$(':scope > section', box), list = el('<div class="tab-list" role="tablist"></div>');
    var pick = function (i, focus) {
      panes.forEach(function (p, j) { p.hidden = j !== i; btns[j].setAttribute('aria-selected', j === i); btns[j].tabIndex = j === i ? 0 : -1; });
      if (focus) btns[i].focus();
    };
    var btns = panes.map(function (p, i) {
      var id = 'tab-' + k + '-' + i, b = el('<button type="button" role="tab" id="' + id + '" aria-controls="' + id + '-p">' + bi(esc(p.getAttribute('data-tab')), esc(p.getAttribute('data-zh-tab'))) + '</button>');
      p.id = p.id || id + '-p'; b.setAttribute('aria-controls', p.id); p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', id);
      b.onclick = function () { pick(i); }; list.appendChild(b); return b;
    });
    list.addEventListener('keydown', function (e) {
      var i = btns.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { pick((i + d + btns.length) % btns.length, true); e.preventDefault(); }
    });
    box.insertBefore(list, box.firstChild); pick(0);
  }

  function start() {
    var main = $('main');
    if (main && !main.id) main.id = 'main';
    if (main) main.tabIndex = -1;
    buildBar(); buildDrawer(); buildMap();
    if (main) S.renderMath(main);
    $$('.quiz').forEach(buildQuiz); $$('.tabs').forEach(buildTabs);
    markWide();
    if (main && here.kind !== 'home') { buildToc(main); buildEnd(main); }
    buildFoot();
    applyLang(); ticks(); document.addEventListener('cv:progress', ticks);
    // Dark ink on paper when printing, whatever the screen theme is
    var was; addEventListener('beforeprint', function () { was = S.theme(); S.setTheme('light', true); }); addEventListener('afterprint', function () { S.setTheme(was, true); });
    if (location.hash) { var t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) t.scrollIntoView(); }
    root.setAttribute('data-ready', '');
    emit('cv:ready');
  }
  start();
})(typeof globalThis !== 'undefined' ? globalThis : window);
