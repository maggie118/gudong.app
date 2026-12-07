/* gudong.app · 瓷器款识指南 — 原生 ES6+，零依赖 */
(() => {
  'use strict';

  /* =====================================================================
     CONFIG —— 站内藏品联动区配置（集中修改这里即可）
     ===================================================================== */
  const CONFIG = {
    COLLECTION_DATA_URL: '/data/listings.json',   // ← 换成实际路径（首页现用快照为 data/listings.json，含 todayFinds/newListing/editorPicks/sellers 分组，已兼容）
    // 字段映射：每项为候选字段名，按顺序取第一个有值的；{zh,en} 为双语字段
    fields: {
      id:        ['item_id', 'id'],
      title:     {zh: ['title_zh', 'title', 'name'], en: ['title_en']},
      era:       {zh: ['era_zh', 'era', 'dynasty'], en: ['era_en']},
      kiln:      {zh: ['kiln_zh', 'kiln'], en: ['kiln_en']},
      mark:      {zh: ['mark_zh', 'mark', 'marks'], en: ['mark_en']},
      category:  ['category', 'category_zh'],
      image:     ['image', 'img_url', 'img_file', 'img'],
      url:       ['url', 'link'],
      collector: {zh: ['collector_zh', 'collector', 'seller_zh', 'seller_name'], en: ['collector_en', 'seller_en']},
      sellerId:  ['seller_id'],
      date:      ['date', 'created', 'created_at', 'updated_at'],
      featured:  ['featured', 'editor_pick', 'is_featured']
    },
    itemUrl: id => `/items/${encodeURIComponent(id)}`,   // 站内详情页规则；也可改为 `/item.html?id=${id}`
    imageBase: '/assets/images/',                         // 相对图片名的前缀
    porcelainRe: /瓷|porcelain|ceramic|青花|珐琅|粉彩/i,   // 判定“瓷器”分类
    groupKeys: ['items', 'listings', 'todayFinds', 'newListing', 'editorPicks'],
    min: 4, max: 6,
    defaultCollector: {zh: '私人藏家 · 新加坡', en: 'Private Collector · Singapore'}
  };
  let ITEMS = null;   // null=尚未加载；[]=加载失败/为空（将渲染演示卡）
  const $ = (s, r = document) => r.querySelector(s);
  const root = document.documentElement;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const bi = o => `<span class="zh">${esc(o.zh)}</span><span class="en">${esc(o.en)}</span>`;
  const S = {q: '', era: 'all', reign: '', type: 'all', sc: 'all'};
  let D = null, LANG = 'zh';

  /* ---------- 语言切换 ---------- */
  const PH = {zh: '搜索款识 / 朝代，如：成化、乾隆、慎德堂', en: 'Search marks, e.g. Chenghua, Qianlong, Shen De Tang', both: '搜索 Search：成化 · 乾隆 · 慎德堂 · peranakan'};
  function setLang(l) {
    LANG = ['zh', 'en', 'both'].includes(l) ? l : 'both';
    root.dataset.lang = LANG; document.body.dataset.lang = LANG; root.lang = LANG === 'en' ? 'en-SG' : 'zh-SG';
    try { localStorage.setItem('gudong_pm_lang', LANG); } catch (e) {}
    document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === LANG));
    const lb = $('.lang-btn'); if (lb) lb.textContent = {zh: '中', en: 'EN', both: '中/EN'}[LANG];
    const q = $('#q'); if (q) q.placeholder = PH[LANG];
  }
  let saved = null; try { saved = localStorage.getItem('gudong_pm_lang'); } catch (e) {}
  window.cycleLang = () => setLang({zh: 'en', en: 'both', both: 'zh'}[LANG]);
  setLang(saved || 'zh');
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.l)));


  /* ---------- 站点侧栏（同首页） ---------- */
  window.openSidebar = () => { $('#sidebar').classList.add('open'); $('#sidebarOverlay').classList.add('show'); document.body.style.overflow = 'hidden'; const t = $('#menuToggle'); t && t.setAttribute('aria-expanded', 'true'); };
  window.closeSidebar = () => { $('#sidebar').classList.remove('open'); $('#sidebarOverlay').classList.remove('show'); document.body.style.overflow = ''; const t = $('#menuToggle'); t && t.setAttribute('aria-expanded', 'false'); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSidebar(); });
  window.addEventListener('resize', () => { if (innerWidth > 900) closeSidebar(); });
  window.gdSharePage = () => {
    const url = ($('link[rel=canonical]') || location).href || location.href, title = document.title;
    if (navigator.share) { navigator.share({title, url}).catch(() => {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => alert(LANG === 'en' ? 'Link copied' : '链接已复制'), () => prompt('Copy:', url));
  };

  /* ---------- 检索归一化（繁→简，大小写） ---------- */
  const T2S = {製:'制',緒:'绪',豐:'丰',慶:'庆',齋:'斋',貴:'贵',雍:'雍',窯:'窑',熙:'熙',號:'号',寳:'宝',隆:'隆',清:'清',漢:'汉',歷:'历',曆:'历',壽:'寿',雅:'雅',德:'德',堂:'堂'};
  const norm = s => String(s || '').toLowerCase().replace(/[\u4e00-\u9fff]/g, c => T2S[c] || c).replace(/\s+/g, '');

  /* ---------- 数据 ---------- */
  const PATHS = ($('main').dataset.json || '/data/porcelain-marks.json,porcelain-marks.json').split(',');
  async function load() {
    for (const p of PATHS) {
      try { const r = await fetch(p.trim() + (p.includes('?') ? '&' : '?') + 'v=20261207d', {cache: 'no-store'}); if (r.ok) return await r.json(); } catch (e) {}
    }
    throw new Error('load');
  }
  const eraMap = {};
  function prep() {
    D.filters.era.forEach(g => g.reigns.forEach(r => eraMap[r.id] = {g: g.id, ...r}));
    D.marks.forEach(m => {
      m.groups = new Set(m.eras.map(e => (eraMap[e] || {}).g));
      m.hay = norm([m.name.zh, m.name.en, m.layout.zh, m.layout.en, (m.cols || []).join(''), ...(m.kw || []),
        ...m.eras.flatMap(e => [(eraMap[e] || {}).zh, (eraMap[e] || {}).en]),
        ...m.types.flatMap(t => D.filters.type.filter(x => x.id === t).map(x => x.zh + x.en))].join(' '));
    });
  }

  /* ---------- 控件 ---------- */
  const chip = (o, key, val, pressed) => `<button type="button" class="chip" data-k="${key}" data-v="${esc(val)}" aria-pressed="${pressed}">${bi(o)}</button>`;
  const ALL = {zh: '全部', en: 'All'};
  function controls() {
    const f = D.filters;
    $('#f-era').innerHTML = chip(ALL, 'era', 'all', S.era === 'all') + f.era.map(g => chip(g, 'era', g.id, S.era === g.id)).join('');
    const g = f.era.find(x => x.id === S.era);
    $('#f-reign-row').hidden = !g;
    $('#f-reign').innerHTML = g ? chip(ALL, 'reign', '', !S.reign) + g.reigns.map(r => chip(r, 'reign', r.id, S.reign === r.id)).join('') : '';
    $('#f-type').innerHTML = chip(ALL, 'type', 'all', S.type === 'all') + f.type.map(t => chip(t, 'type', t.id, S.type === t.id)).join('');
    $('#f-sc').innerHTML = chip(ALL, 'sc', 'all', S.sc === 'all') + f.script.map(t => chip(t, 'sc', t.id, S.sc === t.id)).join('');
  }
  $('.filters').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (b) {
      S[b.dataset.k] = b.dataset.v;
      if (b.dataset.k === 'era') S.reign = '';
      controls(); render();
    }
    if (e.target.closest('.reset')) { Object.assign(S, {q: '', era: 'all', reign: '', type: 'all', sc: 'all'}); $('#q').value = ''; controls(); render(); }
  });
  let tm; $('#q').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => { S.q = norm(e.target.value); render(); }, 120); });

  /* ---------- 图例 ---------- */
  const SYM = {
    lingzhi: '<svg class="sym blue" viewBox="0 0 100 100"><path d="M50 88c0-14 2-24 0-34"/><path d="M26 46c-8-14 6-26 18-20 4-10 22-10 26 0 12-6 26 6 18 20-6 10-20 8-24 2-4 6-14 6-20 0-4 4-14 4-18-2z"/></svg>',
    fangsheng: '<svg class="sym blue" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="38"/><path d="M38 28l22 22-22 22-22-22z"/><path d="M62 28l22 22-22 22-22-22z"/></svg>'
  };
  const specimen = m => m.sym ? SYM[m.sym] || '' :
    `<div class="mk ${esc(m.ink)} ${esc(m.frame)}">${m.cols.map(c => `<span>${esc(c)}</span>`).join('')}</div>`;

  /* ---------- 渲染 ---------- */
  function match(m) {
    if (S.q && !m.hay.includes(S.q)) return false;
    if (S.era !== 'all' && !m.groups.has(S.era)) return false;
    if (S.reign && !m.eras.includes(S.reign)) return false;
    if (S.type !== 'all' && !m.types.includes(S.type)) return false;
    if (S.sc !== 'all' && !m.sc.includes(S.sc)) return false;
    return true;
  }
  const typeOf = id => D.filters.type.find(t => t.id === id);
  const IMG_V = '20261207l';
  const imgSrc = m => esc(m.img) + (String(m.img).startsWith('/') ? `?v=${IMG_V}` : '');
  function card(m) {
    const tags = m.eras.slice(0, 2).map(e => eraMap[e] && `<span class="tag">${bi(eraMap[e])}</span>`).join('') +
      m.types.map(t => typeOf(t) && `<span class="tag t">${bi(typeOf(t))}</span>`).join('') +
      (m.indicative ? `<span class="tag ind">${bi({zh: '格式示意', en: 'Template'})}</span>` : '') +
      (m.photo ? `<span class="tag ph">${bi({zh: '实拍底款', en: 'Photographed'})}</span>` : '');
    const bg = m.img ? ` has-bg" style="background-image:url('${imgSrc(m)}')"` : '"';
    return `<article class="card" id="m-${esc(m.id)}">
      <button type="button" class="spec${bg} data-id="${esc(m.id)}" aria-label="放大 Enlarge">${specimen(m)}
      <span class="zoom">⤢</span></button>
      <div class="cbody"><h3 class="bi"><span class="zh">${esc(m.name.zh)}</span><span class="en">${esc(m.name.en)}</span></h3>
      <div class="tags">${tags}</div>
      <div class="layout bi">${bi(m.layout)}</div>
      <ul class="obs">${m.obs.zh.map((z, i) => `<li class="bi"><span class="zh">${esc(z)}</span><span class="en">${esc(m.obs.en[i] || '')}</span></li>`).join('')}</ul>
      <div class="warn bi"><b>${bi({zh: '⚠ 易混提示', en: '⚠ Confusion Alert'})}</b>${bi(m.warn)}</div>
      <a class="go" href="${esc(m.link)}">${bi({zh: '浏览本站该时期藏品 →', en: 'Browse this period in the collection →'})}</a></div></article>`;
  }
  function render() {
    const list = D.marks.filter(match), g = $('#grid');
    $('#count').innerHTML = bi({zh: `共 ${list.length} 条款识`, en: `${list.length} mark${list.length === 1 ? '' : 's'}`});
    g.innerHTML = list.length ? list.map(card).join('') :
      `<p class="empty">${bi({zh: '没有符合条件的款识，试试放宽筛选或换个关键词。', en: 'No marks match. Try loosening the filters or another keyword.'})}</p>`;
    // 图片走 CSS 背景，不依赖 load 事件；加载失败就退回字形示意图
    g.querySelectorAll('.spec.has-bg').forEach(b => {
      const url = (b.style.backgroundImage || '').replace(/^url\(["']?/, '').replace(/["']?\)$/, '');
      if (!url) { b.classList.remove('has-bg'); return; }
      const probe = new Image();
      probe.onerror = () => { b.classList.remove('has-bg'); b.style.backgroundImage = ''; };
      probe.src = url;
    });
    renderRelated();
  }

  /* ---------- 灯箱 ---------- */
  const lb = $('#lb');
  $('#grid').addEventListener('click', e => {
    const b = e.target.closest('.spec'); if (!b) return;
    const m = D.marks.find(x => x.id === b.dataset.id), hasImg = b.classList.contains('has-bg');
    $('#lb-body').innerHTML = `<div class="big">${hasImg ? `<img src="${esc(m.img)}${String(m.img).startsWith('/') ? `?v=${IMG_V}` : ''}" alt="${esc(m.name.zh)}">` : specimen(m)}</div>
      <h3 class="bi">${bi(m.name)}</h3><p class="layout bi" style="margin-top:.6rem">${bi(m.layout)}</p>`;
    lb.showModal();
  });
  lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('.close')) lb.close(); });


  /* ---------- 站内相关瓷器藏品 ---------- */
  const PHSVG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#F1ECE4"/><circle cx="200" cy="150" r="52" fill="none" stroke="#A49D94" stroke-width="3"/><circle cx="200" cy="150" r="44" fill="none" stroke="#A49D94" stroke-width="1.5"/></svg>');
  const DEMO = [
    {id: 'demo1', title: {zh: '清康熙 青花山水纹盘（演示）', en: 'Kangxi Blue-and-White Dish (Demo)'}, era: {zh: '清康熙', en: 'Qing Kangxi'}, kiln: {zh: '景德镇民窑', en: 'Jingdezhen'}, mark: {zh: '双圈款', en: 'Double-ring mark'}, cat: '瓷器 Porcelain'},
    {id: 'demo2', title: {zh: '清乾隆 粉彩花卉碗（演示）', en: 'Qianlong Famille-Rose Bowl (Demo)'}, era: {zh: '清乾隆', en: 'Qing Qianlong'}, kiln: {zh: '景德镇', en: 'Jingdezhen'}, mark: {zh: '篆书款', en: 'Seal-script mark'}, cat: '瓷器 Porcelain'},
    {id: 'demo3', title: {zh: '明万历 青花罐（演示）', en: 'Wanli Blue-and-White Jar (Demo)'}, era: {zh: '明万历', en: 'Ming Wanli'}, kiln: {zh: '景德镇民窑', en: 'Jingdezhen'}, mark: {zh: '无款', en: 'Unmarked'}, cat: '瓷器 Porcelain'},
    {id: 'demo4', title: {zh: '晚清 娘惹粉彩盖盒（演示）', en: 'Peranakan Famille-Rose Box (Demo)'}, era: {zh: '清光绪 · 娘惹瓷', en: 'Guangxu · Peranakan'}, kiln: {zh: '景德镇订制', en: 'Jingdezhen order'}, mark: {zh: '矾红堂号款', en: 'Iron-red hall mark'}, cat: '瓷器 Porcelain'}
  ].map(x => ({...x, url: '/collection', img: '', collector: CONFIG.defaultCollector, demo: true, hay: norm([x.title.zh, x.title.en, x.era.zh, x.era.en, x.kiln.zh, x.mark.zh].join(' '))}));

  const pick = (o, keys) => { for (const k of keys) if (o[k] != null && o[k] !== '') return o[k]; return ''; };
  const pairOf = (o, f) => { const z = String(pick(o, f.zh)), e = String(pick(o, f.en)); return {zh: z || e, en: e || z}; };
  function normItem(o, sellers, feat) {
    const F = CONFIG.fields, id = String(pick(o, F.id) || '').trim(), title = pairOf(o, F.title);
    if (!id || !title.zh) return null;
    let img = pick(o, F.image); if (Array.isArray(img)) img = img[0] && (img[0].url || img[0]);
    img = String(img || '').trim().split(/\s+/)[0];
    if (img && !/^(https?:|data:|\/)/i.test(img)) img = CONFIG.imageBase + img;
    const sid = String(pick(o, F.sellerId)), s = sellers[sid] || {};
    let col = pairOf(o, F.collector);
    if (!col.zh) col = (s.display_zh || s.display_en) ? {zh: s.display_zh || s.display_en, en: s.display_en || s.display_zh} : CONFIG.defaultCollector;
    const x = {id, title, era: pairOf(o, F.era), kiln: pairOf(o, F.kiln), mark: pairOf(o, F.mark), cat: String(pick(o, F.category)),
      img, url: String(pick(o, F.url)) || CONFIG.itemUrl(id), collector: col, date: String(pick(o, F.date)), feat: feat || !!pick(o, F.featured)};
    x.hay = norm([x.title.zh, x.title.en, x.era.zh, x.era.en, x.kiln.zh, x.kiln.en, x.mark.zh, x.mark.en, x.cat].join(' '));
    return x;
  }
  function parseItems(j) {
    const sellers = {}; (Array.isArray(j && j.sellers) ? j.sellers : []).forEach(s => { sellers[String(s.seller_id)] = s; });
    const rows = [];
    if (Array.isArray(j)) j.forEach(o => rows.push([o, false]));
    else CONFIG.groupKeys.forEach(k => Array.isArray(j && j[k]) && j[k].forEach(o => rows.push([o, k === 'editorPicks'])));
    const seen = new Map();
    rows.forEach(([o, f]) => { const x = normItem(o, sellers, f); if (!x) return; const p = seen.get(x.id); if (p) p.feat = p.feat || x.feat; else seen.set(x.id, x); });
    return [...seen.values()];
  }
  async function loadCollection() {
    try { const r = await fetch(CONFIG.COLLECTION_DATA_URL, {cache: 'no-cache'}); if (!r.ok) throw 0; ITEMS = parseItems(await r.json()); }
    catch (e) { ITEMS = []; }
    renderRelated();
  }
  const MAJOR = ['明', 'ming', '清', 'qing', '娘惹', 'peranakan', 'straits', '南洋', 'nanyang', '外销', 'export'];
  function relTerms() {
    const r = eraMap[S.reign];
    if (r) return {t: [r.zh, r.en], label: {zh: r.zh, en: r.en}};
    const g = D && D.filters.era.find(x => x.id === S.era);
    if (S.era === 'ming') return {t: ['明', 'Ming'], label: g};
    if (S.era === 'qing') return {t: ['清', 'Qing'], label: g};
    if (S.era === 'roc') return {t: ['民国', 'Republic', '外销', 'Export', '娘惹', 'Peranakan', 'Straits', '南洋', 'Nanyang'], label: g};
    const raw = $('#q') ? $('#q').value.trim() : '';
    return raw ? {t: [raw], label: {zh: raw, en: raw}} : {t: [], label: null};
  }
  const tagLine = x => { const j = k => [x.era[k], x.kiln[k], x.mark[k]].filter(Boolean).join(' · '); return {zh: j('zh'), en: j('en')}; };
  const relCard = x => `<a class="rel-card" href="${esc(x.url)}"><div class="rel-img"><img src="${esc(x.img || PHSVG)}" alt="${esc(x.title.zh)} ${esc(x.title.en)}" loading="lazy" decoding="async"></div>
    <div class="rel-body"><h3 class="bi">${bi(x.title)}</h3><div class="rel-tags bi">${bi(tagLine(x))}</div><div class="rel-by bi">${bi(x.collector)}</div></div></a>`;
  function renderRelated() {
    const g = $('#rel-grid'); if (!g || ITEMS === null) return;
    const base = ITEMS.length ? ITEMS : DEMO;
    let pool = base.filter(x => CONFIG.porcelainRe.test(x.cat) || x.demo); if (!pool.length) pool = base;
    pool = pool.slice().sort((a, b) => (b.feat - a.feat) || String(b.date || '').localeCompare(String(a.date || '')));
    const R = relTerms(), T = R.t.map(norm);
    let list = T.length ? pool.filter(x => T.some(t => x.hay.includes(t))) : pool;
    const hits = list.length; list = list.slice(0, CONFIG.max);
    let note = null;
    if (T.length && list.length < CONFIG.min) {
      let fb = pool.filter(x => !list.includes(x) && MAJOR.some(t => x.hay.includes(t))); if (!fb.length) fb = pool.filter(x => !list.includes(x));
      list = list.concat(fb.slice(0, CONFIG.min - list.length));
      const l = R.label || {zh: '', en: ''};
      note = hits ? {zh: `「${l.zh}」相关藏品 ${hits} 件，另补充站内其他明清及东南亚瓷器`, en: `${hits} match${hits > 1 ? 'es' : ''} for ${l.en}; plus other Ming–Qing and Southeast Asian porcelain on Gudong`}
                  : {zh: `站内暂无「${l.zh}」瓷器藏品，以下为其他明清及东南亚瓷器`, en: `No ${l.en} porcelain listed yet; showing other Ming–Qing and Southeast Asian porcelain`};
    }
    if (!ITEMS.length) note = {zh: '未读取到站内藏品数据，当前为演示占位卡片（上线后自动替换）', en: 'Collection data not found; showing demo placeholders (replaced automatically once data loads)'};
    $('#rel-note').innerHTML = note ? bi(note) : '';
    g.innerHTML = list.map(relCard).join('');
    g.querySelectorAll('img').forEach(im => im.addEventListener('error', () => { if (im.src !== PHSVG) im.src = PHSVG; }, {once: true}));
  }

  /* ---------- 启动 ---------- */
  loadCollection();
  load().then(d => { D = d; prep(); controls(); render(); })
    .catch(() => { $('#grid').innerHTML = `<p class="err">${bi({zh: '款识数据加载失败。若在本地预览，请用本地服务器打开（如 python3 -m http.server），而非直接双击文件。', en: 'Could not load mark data. If previewing locally, serve the folder (e.g. python3 -m http.server) instead of opening the file directly.'})}</p>`; });
})();

