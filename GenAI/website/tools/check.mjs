// Static checks for the course site. No dependencies.
//   node tools/check.mjs                 every page that exists
//   node tools/check.mjs chapters/05-corner-detection.html ...
// Exit code 1 when there is an error. Warnings do not fail.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const katex = require('../assets/vendor/katex/katex.min.js');
require('../assets/js/site.js');
const { pages: PAGES, macros: MACROS, course: COURSE } = globalThis.CVSite;

// number of slides in each lecture, from course.js
const SLIDES = Object.fromEntries(PAGES.filter((p) => p.kind === 'chapter').map((p) => [p.num, p.slides || 0]));
const REQUIRED = { chapter: ['objectives', 'worked-example', 'quiz', 'summary', 'glossary', 'references'], assignment: ['objectives', 'references'], home: [] };

// characters that exist only in the simplified script
const SIMPLIFIED = new Set('们这为说对时会过还进动现样图实线见边点关机应该经问题变换处组织给结统类别计设术种数据库开发头门无从长两严丧丰临举义乌乐习书买乱争亏亚产亩亲亿仅从仑仓仪价众优伙伟传伤伦伪体侧侨俩债倾偿儿党兰兴养兽冈册写军农冯决况冻净凉减凑凤凭击凿刍刘则刚创删刹剂剑剥剧劝办务励劲劳势勋匀华协单卖卢卫却厂厅历厉压厌厕县参双叙叠叹吗吨听启吴呐员呜咏响哑哟唤啸喷嘱团园围国圆圣场坏块坚坛坝坟坠垄垒垦垫墙壮声壳壶复够夺奋奖妆妇妈娄娱婴学宁宝宠审宪宫宽宾寝寻导寿将尔尘尝层屉届属岁岂岗岛岭峡崭币帅师帐帘带帧帮并广庆庐库庙废开异弃张弥弯弹强归录彻忆忧怀态怜总恋恳恶恼悦悬惊惧惨惯愤愿懒戏战户扎扑执扩扫扬扰抚抛抢护报担拟拢拣拥拦拧拨择挂挚挟挠挡挣挤挥损捡据掷揽搀搁搂搅携摄摆摇摊撑敌斋斓断旧旷昼显晋晒晓晕暂术朴机杀杂权杨极构枢枣枪柜标栈栋栏树样桥档梦检楼横欢欧歼残殴毁毕毙氢汇汉汤沟没沪沥沦沧泪泻泼泽洁洒浅浆浇测济浑浓涂涛涝润涧涨涩渊渐渔温湾湿溃滚满滤滥滩潇潜灭灯灵灾炉炼烁烂烛烟烦烧热焕爱爷牍牵犹狈狞独狭狮狱猎猪猫献环现玛玺珑琐琼瑶电画畅疗疟疮疯痒瘫皱盏盐监盖盗盘着睁瞒矫矿码砖础硕确碍礼祷祸离秃积称税稳穷窃窍窑窜窝竞笔笺笼筑筛签简篮类粪粮紧纠红纤约级纪纯纱纲纳纵纷纸纹纺纽线练组细织终绍经绑绒结绕绘给络绝统继绩绪续维绵综绿缓编缘缝缩网罗罚罢羡翘耸聂聋职联聪肃肠肤肾肿胀胁胆胜胶脉脏脑脚脱脸腊腻舆舰艰艺节芜苍苏苹茎荐荡荣药莲获莹营萧萨葱蒋蓝蔷虏虑虚虫虽虾蚀蚁蚂蜗蝇补衬袄袜装裤观规视览觉触誉计订认讨让训议讯记讲许论讼设访诀证评识诈诉词译试诗诚话诞诡询该详语误诱说请诸诺读课谁调谅谈谊谋谎谐谓谜谢谣谦谨谱贝负贡财责贤败货质贩贪贫购贮贯贱贴贵贷贸费贺贼资赋赌赏赐赔赖赚赛赞赠赢赵趋跃践踊车轨转轮软轰轴轻载较辅辆辈辉辑输辞辩边辽达迁过迈运还进远违连迟适选逊递逻遗邓邮邻郑酱酿释里钟钢钥钩钱钻铁铃铅铜铝银铺链销锁锅锋锐错锡锣锤锦键锯镇镜长门闪闭问闯闲间闷闸闹闻阀阁阅阔队阳阴阵阶际陆陈险随隐难雏雾霉静韦韧韩页顶顷项顺须顾顿颁颂预领颇颈频颗题颜额风飞饥饭饮饰饱饲饶饼饿馆马驰驱驳驴驶驻驾骂骄验骑骗骤鱼鲁鲜鸟鸡鸣鸭鸽鹅鹤鹰麦黄齐齿龄龙龟别内麽'
  .replace(/[里扎据虫朴]/g, ''));   // also ordinary traditional characters
const TERMS = [[/圖像/, '影像'], [/視頻/, '影片'], [/(?<!演)算法/, '演算法'], [/信息/, '資訊'], [/數據(?!機)/, '資料'], [/優化/, '最佳化'], [/軟件/, '軟體'], [/硬件/, '硬體'], [/默認/, '預設'], [/魯棒/, '穩健'], [/計算機視覺/, '電腦視覺'], [/屏幕/, '螢幕'], [/鼠標/, '滑鼠'], [/代碼/, '程式碼'], [/網絡/, '網路'], [/(?<!機率)質量(?!中心)/, '品質'], [/攝像頭|攝像機/, '相機'], [/分辨率/, '解析度'], [/矢量/, '向量'], [/(?<!運)算子/, '運算子'], [/激活/, '激發／活化'], [/目標檢測/, '物件偵測'], [/檢測/, '偵測'], [/掩碼|掩膜/, '遮罩'], [/缺省/, '預設'], [/加載/, '載入'], [/實例分割/, '實例分割 → 實體分割'], [/人臉識別/, '人臉辨識']].filter(([re]) => !(COURSE.allowTerms || []).some((t) => re.test(t)));
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/, VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));

/* ── a small HTML parser: enough for our own well-formed pages, strict about closing tags ── */
function parse(src, problems) {
  const top = { tag: '#root', attrs: {}, kids: [], line: 1 }; let cur = top, i = 0, line = 1;
  const adv = (n) => { for (let k = i; k < n; k++) if (src[k] === '\n') line++; i = n; };
  while (i < src.length) {
    if (src.startsWith('<!--', i)) { adv(src.indexOf('-->', i) + 3 || src.length); continue; }
    if (src.startsWith('<!', i)) { adv(src.indexOf('>', i) + 1); continue; }
    if (src[i] === '<' && /[a-z/]/i.test(src[i + 1] || '')) {
      const m = /^<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/.exec(src.slice(i, i + 6000));
      if (!m) { problems.push([line, 'malformed tag near ' + JSON.stringify(src.slice(i, i + 40))]); adv(i + 1); continue; }
      const [all, close, name, rest, self] = m, tag = name.toLowerCase(), at = line; adv(i + all.length);
      if (close) {
        let p = cur; while (p && p.tag !== tag) p = p.up;
        if (!p) problems.push([at, `</${tag}> closes nothing`]); else { if (p !== cur) problems.push([at, `</${tag}> closes over an open <${cur.tag}> from line ${cur.line}`]); cur = p.up; }
        continue;
      }
      const attrs = {}; for (const a of rest.matchAll(/([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) { const k = a[1].toLowerCase(); if (k in attrs) problems.push([at, `duplicate attribute ${k}`]); attrs[k] = a[2] ?? a[3] ?? a[4] ?? ''; }
      const node = { tag, attrs, kids: [], up: cur, line: at }; cur.kids.push(node);
      if (tag === 'script' || tag === 'style') { const e = src.indexOf(`</${tag}>`, i); node.kids.push({ text: src.slice(i, e), up: node, line }); adv(e + tag.length + 3); continue; }
      if (!VOID.has(tag) && !self) cur = node;
      continue;
    }
    let e = src.indexOf('<', i + 1); if (e < 0) e = src.length; cur.kids.push({ text: src.slice(i, e), up: cur, line }); adv(e);
  }
  if (cur !== top) problems.push([cur.line, `<${cur.tag}> is never closed`]);
  return top;
}
const walk = (n, f) => { if (f(n) === false) return; (n.kids || []).forEach((k) => walk(k, f)); };
const cls = (n) => (n.attrs?.class || '').split(/\s+/);
const has = (n, c) => cls(n).includes(c);
const up = (n, f) => { for (let p = n; p; p = p.up) if (p.attrs && f(p)) return p; return null; };
const decode = (s) => s.replace(/&(lt|gt|amp|quot|nbsp|#39|times|minus|ndash|deg);/g, (_, k) => ({ lt: '<', gt: '>', amp: '&', quot: '"', nbsp: ' ', '#39': "'", times: '×', minus: '−', ndash: '–', deg: '°' })[k]);
const textOf = (n) => n.text ?? n.kids.map(textOf).join('');
const noMath = (s) => s.replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, ' ');

let errors = 0, warnings = 0;
const args = process.argv.slice(2);
const files = args.length ? args.map((a) => path.resolve(a)).map((a) => fs.existsSync(a) ? a : path.join(ROOT, path.relative(process.cwd(), a))) : PAGES.map((p) => path.join(ROOT, p.path)).filter((f) => fs.existsSync(f));
const idsCache = new Map();
const idsOf = (file) => { if (!idsCache.has(file)) { const s = new Set(); walk(parse(fs.readFileSync(file, 'utf8'), []), (n) => { if (n.attrs?.id) s.add(n.attrs.id); }); idsCache.set(file, s); } return idsCache.get(file); };

function zhText(s, where, E) {
  const bad = [...new Set([...s].filter((c) => SIMPLIFIED.has(c)))]; if (bad.length) E(where, `simplified characters: ${bad.join(' ')}  in “${s.trim().slice(0, 40)}”`);
  for (const [re, use] of TERMS) { const m = re.exec(s); if (m) E(where, `term “${m[0]}”: use ${use}  in “${s.slice(Math.max(0, m.index - 8), m.index + 12).trim()}”`); }
}
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;

function checkDemos(node, file, E, W) {
  const scripts = []; walk(node, (n) => { if (n.tag === 'script' && n.attrs.src) scripts.push([n, path.resolve(path.dirname(file), n.attrs.src)]); });
  const mounts = []; walk(node, (n) => { if (n.attrs?.['data-demo'] != null) mounts.push(n); });
  const local = scripts.filter(([, f]) => /[\\/]demos[\\/]/.test(f));
  const ctx = vm.createContext({ console, setTimeout, clearTimeout }); vm.runInContext('globalThis.window = globalThis', ctx);
  for (const f of ['cv.js', 'demo.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8'), ctx, { filename: f });
  for (const [n, f] of local) {
    if (!fs.existsSync(f)) continue;
    const src = fs.readFileSync(f, 'utf8'); if (EMAIL.test(src)) E(n.line, 'e-mail address in ' + path.basename(f)); if (/\b(fetch|XMLHttpRequest|importScripts|WebSocket)\s*\(|https?:\/\/(?!www\.w3\.org)/.test(src)) E(n.line, 'network access or URL in ' + path.basename(f)); if (/['"]#[0-9a-f]{3,8}['"]/i.test(src)) W(n.line, 'literal colour in ' + path.basename(f) + ' (use d.colors; fine only for marks on pictures)');
    try { vm.runInContext(src, ctx, { filename: f }); } catch (e) { E(n.line, `${path.basename(f)} throws at load: ${e.message}`); }
    // every {en, zh} literal in the source, including text used only while drawing
    const en = (src.match(/\ben\s*:/g) || []).length, zh = (src.match(/\bzh\s*:/g) || []).length; if (en !== zh) E(n.line, `${path.basename(f)}: ${en} en: but ${zh} zh:`);
    for (const m of src.matchAll(/\bzh\s*:\s*(['"`])((?:\\.|(?!\1).)*)\1/g)) zhText(m[2], path.basename(f) + ':' + src.slice(0, m.index).split('\n').length, E);
    for (const m of src.matchAll(/\ben\s*:\s*(['"`])((?:\\.|(?!\1).)*)\1/g)) if (CJK.test(m[2])) E(path.basename(f), `Chinese text in en: “${m[2].slice(0, 40)}”`);
  }
  const defs = ctx.CV.demo.defs, seen = new Set();
  for (const m of mounts) {
    const id = m.attrs['data-demo']; if (seen.has(id)) E(m.line, `demo “${id}” mounted twice`); seen.add(id);
    const d = defs[id]; if (!d) { E(m.line, `data-demo="${id}" is not registered`); continue; }
    if (!has(m, 'demo')) E(m.line, `demo “${id}” needs class="demo"`); if (!m.kids.some((k) => k.attrs && has(k, 'demo-fallback'))) E(m.line, `demo “${id}” has no .demo-fallback text`);
    const pair = (o, w) => { if (!o || typeof o !== 'object' || !o.en || !o.zh) E(m.line, `demo “${id}”: ${w} needs {en, zh}`); };
    pair(d.title, 'title'); pair(d.try, 'try'); pair(d.observe, 'observe'); if (typeof d.draw !== 'function') E(m.line, `demo “${id}”: draw(d) missing`); if (!Array.isArray(d.panels) || !d.panels.length) { E(m.line, `demo “${id}”: panels missing`); continue; }
    const ids = [...(d.controls || []), ...(d.points || [])].map((c) => c.id); if (new Set(ids).size !== ids.length) E(m.line, `demo “${id}”: duplicate control id`);
    d.panels.forEach((p) => { pair(p.label, `panel ${p.id} label`); if (p.caption && typeof p.caption === 'object') pair(p.caption, `panel ${p.id} caption`); });
    (d.controls || []).forEach((c) => { if (typeof c.label !== 'string' || /[a-z]{4,}/.test(c.label)) pair(c.label, `control ${c.id} label`); (c.options || []).forEach((o) => { if (typeof o.label !== 'string' || /[a-z]{4,}/.test(o.label)) pair(o.label, `option ${o.value} of ${c.id}`); }); if (c.options && !c.options.some((o) => o.value === c.value)) E(m.line, `demo “${id}”: initial value of ${c.id} is not an option`); if (c.type === 'range' && !(c.min <= c.value && c.value <= c.max)) E(m.line, `demo “${id}”: initial value of ${c.id} out of range`); });
    (d.points || []).forEach((p) => pair(p.label, `point ${p.id} label`)); (d.readouts || []).forEach((r) => { if (typeof r.label !== 'string') pair(r.label, `readout ${r.id} label`); });
  }
  for (const id of Object.keys(defs)) if (!seen.has(id)) W(1, `demo “${id}” is registered but never mounted`);
  return mounts.length;
}

for (const file of files) {
  const rel = path.relative(ROOT, file).replaceAll('\\', '/'), page = PAGES.find((p) => p.path === rel), out = [];
  const E = (l, m) => { errors++; out.push(`  error  ${typeof l === 'number' ? 'line ' + l : l}: ${m}`); }, W = (l, m) => { warnings++; out.push(`  warn   ${typeof l === 'number' ? 'line ' + l : l}: ${m}`); };
  if (!fs.existsSync(file)) { console.log(`${rel}\n  error  file not found`); errors++; continue; }
  if (!page) { console.log(`${rel}\n  error  not in the manifest in assets/js/site.js`); errors++; continue; }
  const src = fs.readFileSync(file, 'utf8'), problems = [], doc = parse(src, problems); problems.forEach(([l, m]) => E(l, m));
  const find = (f) => { const r = []; walk(doc, (n) => { if (n.attrs && f(n)) r.push(n); }); return r; };

  // head
  const html = find((n) => n.tag === 'html')[0], title = find((n) => n.tag === 'title')[0], body = find((n) => n.tag === 'body')[0], main = find((n) => n.tag === 'main')[0];
  if (!html?.attrs.lang) E(1, '<html lang> missing'); if (!title?.attrs['data-zh']) E(1, '<title data-zh="…"> missing'); if (body?.attrs['data-page'] !== page.id) E(1, `<body data-page> must be “${page.id}”`); if (!main) { E(1, '<main> missing'); }
  if (!find((n) => n.tag === 'meta' && n.attrs.name === 'viewport').length) E(1, 'viewport meta missing'); if (!src.includes(`getItem('${COURSE.key}.theme')`)) E(1, 'inline theme/language snippet missing from <head>');
  if (page.kind === 'chapter' && !new RegExp(`--ch:\\s*${page.no}\\b`).test(main?.attrs.style || '')) E(1, `<main style="--ch:${page.no}"> missing (numbers headings and figures)`);
  if (find((n) => n.tag === 'h1').length !== 1) E(1, 'exactly one <h1> expected');

  // ids
  const ids = new Map(); find((n) => n.attrs.id).forEach((n) => { if (ids.has(n.attrs.id)) E(n.line, `duplicate id “${n.attrs.id}”`); ids.set(n.attrs.id, n); });
  for (const r of page.no === 0 ? ['objectives', 'references'] : REQUIRED[page.kind]) if (!ids.has(r)) E(1, `section #${r} missing`);

  // bilingual pairs
  let pairs = 0;
  walk(doc, (n) => {
    if (!n.attrs) return; const sibs = n.up?.kids.filter((k) => k.attrs) || [], i = sibs.indexOf(n);
    if (has(n, 'en')) { pairs++; const z = sibs[i + 1]; if (!z || !has(z, 'zh') || z.tag !== n.tag) E(n.line, `<${n.tag} class="en"> is not followed by <${n.tag} class="zh">: “${textOf(n).trim().slice(0, 40)}”`); if (up(n.up, (p) => has(p, 'en') || has(p, 'zh'))) E(n.line, 'nested language elements'); const t = noMath(textOf(n)); if (CJK.test(t) && !up(n, (p) => 'data-bi' in p.attrs)) E(n.line, `Chinese text inside .en: “${t.trim().slice(0, 40)}”`); if (!t.trim() && !textOf(n).trim() && !n.kids.some((k) => k.attrs)) E(n.line, 'empty .en'); }
    if (has(n, 'zh')) { const e = sibs[i - 1]; if (!e || !has(e, 'en')) E(n.line, `.zh without .en before it: “${textOf(n).trim().slice(0, 30)}”`); const t = noMath(textOf(n)); if (!textOf(n).trim()) E(n.line, 'empty .zh'); else if (!CJK.test(t) && (t.match(/[a-z]{3,}/gi) || []).length > 3) W(n.line, `.zh looks untranslated: “${t.trim().slice(0, 50)}”`);
      if (CJK.test(t) && /[\u4e00-\u9fff]\s*[,;:?!](?!\d)|[\u4e00-\u9fff]\s*\((?=[\u4e00-\u9fff])/.test(decode(t))) W(n.line, `half-width punctuation in Chinese: “${/.{0,10}[\u4e00-\u9fff]\s*[,;:?!(].{0,8}/.exec(decode(t))?.[0]}”`); }
    for (const a of ['aria-label', 'title', 'alt', 'placeholder']) if (n.attrs[a] && /[a-z]{3,}/i.test(n.attrs[a])) { if (!n.attrs['data-zh-' + a]) E(n.line, `${a}="${n.attrs[a].slice(0, 30)}" has no data-zh-${a}`); else zhText(n.attrs['data-zh-' + a], 'line ' + n.line, E); }
    if (n.attrs['data-tab'] && !n.attrs['data-zh-tab']) E(n.line, 'data-tab without data-zh-tab');
    if (n.tag === 'svg' && n.attrs['aria-hidden'] !== 'true' && !(n.attrs.role === 'img' && n.attrs['aria-label'])) E(n.line, '<svg> needs role="img" with aria-label, or aria-hidden="true"');
    if (/(fill|stroke|stop-color)\s*[:=]\s*["']?\s*(#[0-9a-f]{3,8}|rgb)/i.test(Object.entries(n.attrs).map(([k, v]) => k + '="' + v + '"').join(' '))) E(n.line, `literal colour on <${n.tag}>: use the classes in site.css`);
    if (n.tag === 'canvas') E(n.line, 'write demos through CV.demo, not a bare <canvas>');
  });
  walk(doc, (n) => {
    if (n.tag && ['script', 'style', 'title', 'head'].includes(n.tag)) return false;
    if (n.text == null) return;
    zhText(noMath(n.text), 'line ' + n.line, E);
    if (n.up && !up(n.up, (p) => has(p, 'en') || has(p, 'zh') || 'data-bi' in p.attrs || ['code', 'pre', 'noscript'].includes(p.tag))) { const t = noMath(decode(n.text)); if (/[a-z]{3,}/i.test(t) || CJK.test(t)) E(n.line, `text in one language only: “${t.trim().slice(0, 50)}” (wrap in .en/.zh, or data-bi if it is the same in both)`); }
  });
  if (title) zhText(title.attrs['data-zh'] || '', 'title', E);
  if (EMAIL.test(src)) E(1, 'e-mail address: ' + EMAIL.exec(src)[0]);

  // links and resources
  const planned = new Set();
  const exists = (f, line, what) => { if (fs.existsSync(f)) return true; const p = PAGES.find((q) => path.join(ROOT, q.path) === f); if (p) { if (!planned.has(p)) W(line, `${what} → ${p.path} is planned but not written yet`); planned.add(p); } else E(line, `${what} → missing file ${path.relative(ROOT, f)}`); return false; };
  walk(doc, (n) => {
    if (!n.attrs) return; const ref = n.tag === 'a' ? n.attrs.href : n.attrs.src ?? (n.tag === 'link' ? n.attrs.href : null) ?? null; if (ref == null) return;
    if (/^(https?:)?\/\//i.test(ref)) { if (n.tag !== 'a') E(n.line, `external resource ${ref}`); else if (!/^https:/.test(ref)) W(n.line, `not https: ${ref}`); return; }
    if (/^(mailto|javascript|data):/i.test(ref)) return E(n.line, `forbidden link ${ref.slice(0, 40)}`); if (ref.startsWith('/')) return E(n.line, `root-relative link ${ref} breaks under a subpath`);
    const [p, hash] = decodeURIComponent(ref).split('#'), f = p ? path.resolve(path.dirname(file), p) : file; if (!exists(f, n.line, ref)) return;
    if (hash && f.endsWith('.html') && !idsOf(f).has(hash) && hash !== 'main') E(n.line, `anchor #${hash} not found in ${path.relative(ROOT, f)}`);
  });
  if (/url\(\s*['"]?https?:/i.test(src)) E(1, 'external url() in styles');
  for (const s of ['assets/js/course.js', 'assets/js/site.js', 'assets/css/site.css']) if (!src.includes(s)) E(1, `${s} not loaded`);

  // slides
  let cover = '';
  if (page.kind === 'chapter') {
    const total = SLIDES[page.num], seen = new Set();
    find((n) => 'data-slides' in n.attrs).forEach((n) => { if (n.tag !== 'section' || !n.attrs.id) E(n.line, 'data-slides belongs on a <section id>'); for (const part of n.attrs['data-slides'].split(',')) { const m = /^\s*(\d+)(?:-(\d+))?\s*$/.exec(part); if (!m) { E(n.line, `bad data-slides “${n.attrs['data-slides']}” (use 21-34, 40)`); continue; } const a = +m[1], b = +(m[2] || a); if (a < 1 || b > (total || Infinity) || b < a) E(n.line, `slides ${part.trim()} outside 1-${total}`); for (let k = a; k <= b; k++) seen.add(k); } });
    const miss = []; for (let k = 1; k <= total; k++) if (!seen.has(k)) miss.push(k); const runs = []; miss.forEach((k) => { const l = runs.at(-1); if (l && l[1] === k - 1) l[1] = k; else runs.push([k, k]); });
    cover = `slides ${total - miss.length}/${total}`; if (miss.length) W(1, `slides not covered: ${runs.map(([a, b]) => a === b ? a : a + '-' + b).join(', ')} (title, outline and Q&A pages may stay out)`);
  }

  // quiz
  const quizzes = find((n) => has(n, 'quiz')); let nq = 0;
  quizzes.forEach((q) => { nq++; const lis = []; walk(q, (n) => { if (n.tag === 'li' && n.up && has(n.up, 'quiz-options')) lis.push(n); }); const ok = lis.filter((l) => 'data-correct' in l.attrs).length; if (lis.length < 2) E(q.line, 'quiz needs at least two options'); if (!ok) E(q.line, 'quiz has no data-correct option'); if (ok > 1 && !('data-multi' in q.attrs)) E(q.line, 'several correct options: add data-multi'); if (!q.kids.some((k) => k.attrs && has(k, 'quiz-q'))) E(q.line, '.quiz-q missing'); lis.forEach((l) => { for (const c of ['opt', 'why']) if (!l.kids.some((k) => k.attrs && has(k, c))) E(l.line, `quiz option without .${c}`); }); });
  if (page.kind === 'chapter' && page.no > 0 && nq < 6) E(1, `${nq} quiz questions, at least 6 required`);

  // maths: same delimiters as the page uses, throwOnError on
  let formulas = 0;
  walk(doc, (n) => {
    if (n.attrs && ['script', 'style', 'pre', 'code', 'svg', 'head'].includes(n.tag)) { if (n.tag === 'svg' && /\$[^$]+\$/.test(textOf(n))) E(n.line, 'TeX does not render inside <svg>: use text classes'); return false; }
    if (!n.kids) return; const run = n.kids.map((k) => k.text ?? '\u0000').join('');
    const rest = run.replace(/\$\$([\s\S]*?)\$\$|\$([^$]*)\$/g, (all, d, s) => { formulas++; const tex = decode(d ?? s); if (tex.includes('\u0000')) E(n.line, `HTML tag inside a formula: ${tex.slice(0, 40)}`); else { if (/\\text\{[^}]*[a-z]{3,}/i.test(tex) && !up(n, (p) => has(p, 'en') || has(p, 'zh') || 'data-bi' in p.attrs)) E(n.line, `English words inside a shared formula: write an .en/.zh pair of <div class="eq">  “${tex.slice(0, 40)}”`); try { katex.renderToString(tex, { displayMode: d != null, throwOnError: true, macros: { ...MACROS }, strict: (c) => c === 'unicodeTextInMathMode' ? 'error' : 'ignore' }); } catch (e) { E(n.line, `KaTeX: ${e.message.slice(0, 140)}`); } } return ''; });
    if (rest.includes('$')) E(n.line, 'unbalanced $');
  });
  const demos = checkDemos(doc, file, E, W);
  console.log(`${rel}: ${pairs} pairs, ${formulas} formulas, ${nq} quiz questions, ${demos} demos${cover ? ', ' + cover : ''}`); out.forEach((o) => console.log(o));
}
const css = fs.readFileSync(path.join(ROOT, 'assets/css/site.css'), 'utf8'); if (/@import|url\(\s*['"]?(https?:)?\/\//.test(css)) { errors++; console.log('assets/css/site.css\n  error  external resource'); }
if (!args.length) { const miss = PAGES.filter((p) => !fs.existsSync(path.join(ROOT, p.path))); if (miss.length) console.log(`not written yet (${miss.length}): ${miss.map((p) => p.id).join(', ')}`); }
console.log(`\n${files.length} page(s), ${errors} error(s), ${warnings} warning(s)`); process.exit(errors ? 1 : 0);
