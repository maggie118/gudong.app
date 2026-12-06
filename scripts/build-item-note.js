#!/usr/bin/env node
/**
 * 藏品笔记生成器（FB 讨论帖 ↔ 站内长文 双轨模板）
 *
 * 一条命令产出一整套内容，把「FB 发讨论 / 站内发长文 / 两边互相链接」固化下来：
 *   1. insights/<slug>.html        —— 站内可收录长文（服务端直出、H1/H2/H3、JSON-LD Article，无 Product 节点）
 *   2. insights.html SERIES 条目    —— 自动进「收藏知识」列表与首页卡片
 *   3. api/sitemap.xml.js 条目      —— 自动进 sitemap
 *   4. items/<id>.html 回链区块     —— 藏品页 → 笔记（幂等，只插一次）
 *   5. social/fb/<slug>.md          —— FB 可直接粘贴的讨论帖文案（含 UTM 链接、A/B/C 互动钩子）
 *   6. content/item-notes.json      —— 注册表，记录某件藏品对应的笔记与 FB 帖
 *
 * 用法：
 *   node scripts/build-item-note.js --item item-limck-04
 *   node scripts/build-item-note.js --item item-limck-01 --slug qinghua-yuhuchunping-note
 *   node scripts/build-item-note.js --item item-limck-01 --fb https://www.facebook.com/.../posts/123
 *   node scripts/build-item-note.js --item item-limck-01 --dry-run        # 只打印，不写盘
 *   node scripts/build-item-note.js --item item-limck-01 --force          # 覆盖已存在的笔记
 *
 * 注意：生成的是「有事实骨架的初稿」——尺寸、重量、价格、图片、藏家都是真实数据，
 * 观察点由品类模板给出；发布前按实物补一句你自己的判断即可。不含任何 Product 结构化数据，
 * 避免再触发 Search Console 的 offers/review 严重问题。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data', 'listings.json');
const TEMPLATE = path.join(ROOT, 'templates', 'note-template.html');
const INSIGHTS_DIR = path.join(ROOT, 'insights');
const INSIGHTS_INDEX = path.join(ROOT, 'insights.html');
const SITEMAP = path.join(ROOT, 'api', 'sitemap.xml.js');
const REGISTRY = path.join(ROOT, 'content', 'item-notes.json');
const SITE = 'https://www.gudong.app';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i > -1 ? argv[i + 1] : d; };
const ITEM_ID = arg('--item');
const SLUG_ARG = arg('--slug');
const FB_URL = arg('--fb');
const DRY = argv.includes('--dry-run');
const FORCE = argv.includes('--force');

if (!ITEM_ID) {
  console.error('用法：node scripts/build-item-note.js --item <item_id> [--slug <slug>] [--fb <post_url>] [--dry-run] [--force]');
  process.exit(1);
}

const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const today = new Date();
const DATE = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

/* ---------------- 数据 ---------------- */
const raw = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const all = [...(raw.newListing || []), ...(raw.todayFinds || [])].filter(Boolean);
const item = all.find((f) => f && f.item_id === ITEM_ID);
if (!item) {
  console.error(`在 data/listings.json 里找不到 ${ITEM_ID}`);
  process.exit(1);
}

const slugify = (s) => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const SLUG = SLUG_ARG || slugify(ITEM_ID);
const NOTE_URL = `${SITE}/insights/${SLUG}`;
const ITEM_URL = `${SITE}/items/${encodeURIComponent(ITEM_ID)}`;

const images = String(item.img_file || '').trim().split(/\s+/).filter(Boolean);
const imgPath = (f) => `assets/images/${f.replace(/^\/+/, '')}`;
const priceNum = Number(String(item.fixed_price == null ? '' : item.fixed_price).replace(/[^0-9.]/g, ''));
const priceText = priceNum ? 'S$' + priceNum.toLocaleString('en-SG') : '私聊询价';
const dims = String(item.dimensions || '').trim();
const era = String(item.era_zh || '').trim();

/* ---------------- 品类模板 ---------------- */
const PROFILES = {
  铜器: {
    mark: '铜', kicker: { zh: '辨伪笔记 · 铜器', en: 'BRONZE' },
    obs: [
      { h: '第一看锈：是长出来的，还是刷上去的', p: '出土青铜的锈多是「贴骨锈」——从器壁里往外长，和铜体咬在一起，深浅起伏，边缘有土蚀啃过的痕。通体一色、均匀浮在表面的绿，更接近化学做旧或短期氧化。看锈要看断口：锈与铜之间有没有过渡层。' },
      { h: '第二看铸造：范线、垫片、壁厚', p: '传统整体范铸会留下范线、垫片痕、壁厚不均这些「不完美」；现代熔模或砂型铸造做出来的器身往往过于光洁，壁厚均匀到反常。这三处痕迹比纹饰更难伪造。' },
      { h: '第三看造型语言：符号化还是写实', p: '早期青铜人像、器物纹饰都在一套稳定的造型语法里：块面简写、几何化、比例不追求解剖准确。写实感强、转折柔和、像照着实物塑形的，通常要往后看年代。' }
    ],
    checklist: [
      '找不显眼的边角，看锈与铜之间有没有过渡层；一刮见亮铜、断口齐整，基本可判表层做旧。',
      '在器身找范线与垫片痕；全器光洁无痕要留意。',
      '称重量、量壁厚，与同尺寸馆藏数据对照，偏轻 20% 以上要打问号。',
      '最后才看造型风格与纹饰——这是最容易模仿的一层。'
    ],
    en: 'patina, casting marks (mould seams, spacers, wall thickness), and the visual grammar of the form'
  },
  瓷器: {
    mark: '瓷', kicker: { zh: '辨伪笔记 · 瓷器', en: 'PORCELAIN' },
    obs: [
      { h: '第一看胎：断面与手感', p: '老瓷胎土陈腐久、烧结透，断面致密但不发亮；新仿胎常偏白偏干，敲之声脆而短。有条件看底足露胎处，最能说明问题。' },
      { h: '第二看釉：气泡、橘皮与光泽', p: '柴窑釉面气泡大小不一、分布自然，侧光下有柔和橘皮；气窑、电窑的产品气泡细密均匀，光泽偏「贼」。做旧常用酸洗、打磨，会在釉面留下均匀的哑光和一擦就掉的脏。' },
      { h: '第三看画工与款识', p: '手绘的青花有浓淡、有笔触的提按与飞白；贴花、印花线条死板、色阶断层。款识要看书写节奏和青花下沉感，描红、印款最容易露怯。' }
    ],
    checklist: [
      '先看底足露胎：胎质、修足刀痕、火石红是否自然。',
      '侧光看釉面气泡与橘皮，别只看正面照片。',
      '找青花的笔触提按与浓淡过渡；整齐一律的多为贴花。',
      '款识对书法节奏，不只看字形对不对。'
    ],
    en: 'body clay at the foot, glaze bubbles and orange-peel texture, brushwork and the rhythm of the reign mark'
  },
  玉器: {
    mark: '玉', kicker: { zh: '辨伪笔记 · 玉器', en: 'JADE' },
    obs: [
      { h: '第一看玉质：结构还是颜色', p: '和田料的毡状结构在侧光下是细密的絮状交织；青海料偏水透，俄料偏白偏干。先定材质，再谈年代，反过来一定出错。' },
      { h: '第二看刀工：砣痕还是机工', p: '老工用解玉砂加砣具，线条有接刀痕、有起伏，阴线底部是圆弧的；现代高速机具线条利落、阴线底部平直锋利，转角处常见「过刀」。' },
      { h: '第三看沁与包浆', p: '真沁是沿着玉肌理的裂隙与结构渗进去的，由外向内渐淡；做沁多浮在表面、颜色集中在裂口，紫外灯下反应也不一样。' }
    ],
    checklist: [
      '侧光看结构：絮状交织还是颗粒均一。',
      '放大镜看阴线底部与转角，找接刀痕与过刀。',
      '看沁色是否顺着裂隙向内渐淡。',
      '上手盘一会儿，看油润感是浮在表面还是从里透出来。'
    ],
    en: 'jade structure under raking light, tool marks in the incisions, and whether the staining follows the stone'
  },
  钱币: {
    mark: '币', kicker: { zh: '辨伪笔记 · 钱币', en: 'COINS' },
    obs: [
      { h: '第一看版别：字口与穿郭', p: '同一朝代的钱有大量版别差异，字口深浅、穿郭宽窄、地章平整度都是断版依据。仿品常把不同版的特征拼在一起。' },
      { h: '第二看包浆与锈', p: '老包浆是几十年手泽与空气作用的结果，颜色过渡自然、越擦越亮；做旧包浆用化学药水或鞋油，颜色死、遇水易掉，凹处积色明显。' },
      { h: '第三看重量与声音', p: '历代铸钱有法定重量区间，偏轻偏厚都要查；真钱落地声沉，新铸声脆。重量是唯一能当场量化的指标。' }
    ],
    checklist: [
      '先称重量，对照该版别的标准区间。',
      '看字口深度与地章，找拼版痕迹。',
      '包浆用湿纸巾轻擦一角，看是否掉色。',
      '边道与穿口的内壁，机加工痕迹最难藏。'
    ],
    en: 'type/version details, patina behaviour, and weight against the documented range'
  },
  书画: {
    mark: '画', kicker: { zh: '辨伪笔记 · 书画', en: 'PAINTINGS' },
    obs: [
      { h: '第一看纸绢与装裱', p: '老纸绢有自然的帘纹、老化与虫蛀；做旧纸常用茶染、烟熏，颜色均匀发闷，迎光看不到自然的老化层次。' },
      { h: '第二看笔墨：气息比字形重要', p: '真迹的用笔有速度、有提按、有枯湿变化；摹本线条匀、缺少速度感，形似而气不似。先看整体气息，再看局部。' },
      { h: '第三看款印与题跋', p: '印章的印泥层次、钤盖力度、印文与纸张的咬合，比印蜕本身更难仿。题跋的纸张年代要与画心一致。' }
    ],
    checklist: [
      '迎光看纸绢帘纹与老化层次。',
      '看用笔速度与枯湿过渡，不看字形像不像。',
      '放大看印泥是否浮在纸面、有无渗透。',
      '核对题跋纸张与画心年代是否同期。'
    ],
    en: 'paper or silk ageing, the speed and dryness of the brushwork, and how the seals sit in the fibre'
  }
};
const BUDDHA = {
  mark: '像', kicker: { zh: '辨伪笔记 · 造像', en: 'SCULPTURE' },
  obs: [
    { h: '第一看铜质与皮壳', p: '老造像多为红铜或黄铜，铜质偏软，皮壳是长期供奉、擦拭、烟熏形成的，颜色有层次、越擦越润；新做皮壳常用化学发黑加鞋油，颜色死、凹处积色，酒精一擦就掉。' },
    { h: '第二看铸造与錾刻', p: '传统失蜡法铸造的造像，内壁有泥芯与流铜痕迹，手指、飘带、莲瓣的转折处会有修蜡刀的痕迹；现代模具批量件线条一律、内壁过于干净、壁厚均匀。錾花是后刻上去的，刀口有起伏；压模的花纹是浮起来的。' },
    { h: '第三看开脸与身量比例', p: '造像的开脸是判断年代与产地的第一眼依据：面部比例、眉眼弧度、唇线厚薄、宝冠形制，各时期各产地都有稳定的做法。开脸「好看但不对路」的，往往是照着图录做的。' }
  ],
  checklist: [
    '先看内壁：有没有泥芯、流铜、修蜡刀痕。',
    '皮壳用酒精棉轻擦不显眼处，看是否掉色。',
    '錾刻花纹侧光看刀口起伏，别只看正面照片。',
    '开脸与宝冠形制，对照同产地标准器。'
  ],
  en: 'copper alloy and patina, casting and chasing marks (including the interior), and the proportions of the face'
};

const GENERIC = {
  mark: '考', kicker: { zh: '辨伪笔记', en: 'ATTRIBUTION' },
  obs: [
    { h: '第一看材质与工艺痕迹', p: '任何门类的断代都从材质和工艺起手：材料是否属于那个年代的可得范围，工具痕迹是否与当时的加工方式吻合。风格可以模仿，工艺痕迹很难。' },
    { h: '第二看使用与老化痕迹', p: '真品的磨损是长期使用形成的，位置合乎逻辑、过渡自然；做旧磨损往往集中在「应该磨」的地方，反而更整齐。' },
    { h: '第三看有没有可对照的标准器', p: '有馆藏或出版著录可对照的，判断成本最低；没有的，只能靠工艺与痕迹推断，结论必须留余地。' }
  ],
  checklist: [
    '先定材质，再谈年代。',
    '找工具痕迹与工艺接缝。',
    '看磨损位置是否符合使用逻辑。',
    '找可对照的标准器或出版著录。'
  ],
  en: 'material, tool marks, wear logic, and the availability of comparable published pieces'
};
const isFigure = /观音|佛|菩萨|造像|立人|神像|佛像|deity|buddha|figure/i.test(`${item.title_zh || ''} ${item.title_en || ''}`);
const P = isFigure ? BUDDHA : (PROFILES[item.category] || GENERIC);

/* ---------------- 拼装内容 ---------------- */
const titleZh = String(item.title_zh || '').replace(/（[^）]*）|\([^)]*\)/g, '').trim() || item.title_zh || ITEM_ID;
const titleEn = String(item.title_en || '').replace(/\([^)]*\)/g, '').trim() || item.title_en || ITEM_ID;
const eraLabel = era || '未定（藏家未标年代）';

const factsRows = [
  ['品类', `${item.category || '—'}`],
  ['年代', eraLabel],
  ['尺寸 / 重量', dims || '—'],
  ['价格', priceText],
  ['藏家', item.seller_id || '—'],
  ['上架', item.listed_at || '—']
].map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');

const sectionsHtml = [
  ...P.obs.map((o) => `<h2>${esc(o.h)}</h2>\n    <p>${esc(o.p)}</p>`),
  images[1] ? `<div class="grid2">
      <figure><img src="../${imgPath(images[1])}" alt="${esc(titleZh)} 细节图 2" loading="lazy"><figcaption>细节：${esc(titleZh)}（第二视角）</figcaption></figure>
      ${images[2] ? `<figure><img src="../${imgPath(images[2])}" alt="${esc(titleZh)} 细节图 3" loading="lazy"><figcaption>局部：锈层/釉面/刀工细节</figcaption></figure>` : ''}
    </div>` : ''
].filter(Boolean).join('\n\n    ');

const stanceHtml = era
  ? `<p>藏品页把年代写作「${esc(era)}」，这是藏家提供的说法，平台上标注为「藏家自述」，不构成鉴定结论。<strong>年代是结论，不是描述</strong>：形制、工艺对得上某个时期，仍需要上手复核材质与痕迹，才能把年代写实。</p>
    <p>平台不经手交易、也不对真伪下裁定。我们能做的是：把可核验的物理事实（尺寸、重量、图片、来源）写清楚，把判断权交给看实物的人。</p>`
  : `<p>藏品页只写风格来源，不写年代——因为年代这一栏是空的。<strong>风格来源是描述，年代是结论</strong>，两件事不能混。形制对得上某个文化或朝代，不代表这件东西出于那个年代。</p>
    <p>平台不经手交易、也不对真伪下裁定。我们能做的是：把可核验的物理事实（尺寸、重量、图片、来源）写清楚，把判断权交给看实物的人。</p>`;

const checklistHtml = `<ol>\n      ${P.checklist.map((c) => `<li>${esc(c)}</li>`).join('\n      ')}\n    </ol>`;

const options = era
  ? ['年代可信，工艺与痕迹都对得上', '年代偏早，实际应往后放', '需要上手复看，照片不足以下判断']
  : ['原装，形制与工艺都属于那个时期', '旧仿（上世纪仿古作品），本身也有收藏价值', '现代工艺品'];
const discussHtml = `<p>我们把 ${esc(titleZh)} 放到公开场合讨论，是因为「${era ? esc(era) : '年代未定'}」这件事本身值得被追问。选一个，说说你的理由：</p>
    <ul class="choices">
      ${options.map((o, i) => `<li><b>${'ABC'[i]}</b> ${esc(o)}</li>`).join('\n      ')}
    </ul>
    <p>${FB_URL ? `讨论同步在 Facebook 公共主页「古董圈 gudong.app」：<a href="${esc(FB_URL)}" rel="noopener" target="_blank">去看这帖的评论区</a>。` : `讨论同步在 Facebook 公共主页「古董圈 gudong.app」（发帖后把链接填进这里）。`}也可以在藏品页直接联系藏家本人。</p>`;

const enSummary = `<p>${esc(titleEn)}${dims ? ` — ${esc(dims)}` : ''}, listed at ${priceNum ? esc(priceText) : 'price on enquiry'}. ${era ? `The era is recorded as the seller's attribution (${esc(era)}), not an authentication.` : 'No era is stated, because the field is blank: what the listing names is the stylistic source, not a date.'}</p>
      <p>What to look at first: ${esc(P.en)}.</p>
      <ul>
        ${P.checklist.slice(0, 3).map((c) => `<li>${esc(c)}</li>`).join('\n        ')}
      </ul>
      <p>The platform does not handle transactions and does not adjudicate authenticity — the physical facts are published, the verdict belongs to whoever handles the object.</p>`;

const jsonld = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: `${titleZh}：怎么看这件东西`,
  image: images.slice(0, 2).map((f) => `${SITE}/${imgPath(f)}`),
  datePublished: DATE,
  dateModified: DATE,
  inLanguage: 'zh-SG',
  mainEntityOfPage: { '@type': 'WebPage', '@id': NOTE_URL },
  url: NOTE_URL,
  author: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Gudong.app' },
  publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Gudong.app', logo: { '@type': 'ImageObject', url: `${SITE}/assets/icons/apple-touch-icon-180x180.png` } },
  about: { '@type': 'Thing', name: titleZh, sameAs: ITEM_URL }
});

const tpl = fs.readFileSync(TEMPLATE, 'utf8');
const fill = (t, map) => t.replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, k) => (k in map ? map[k] : m));

const html = fill(tpl, {
  SLUG,
  TITLE: esc(`${titleZh}：怎么看这件东西？| ${titleEn} | Gudong.app`),
  META_DESC: esc(`${titleZh}（${dims || '尺寸未标'}，${priceText}）的三个观察点：${P.obs.map((o) => o.h.replace(/^第.看/, '')).join('、')}。为什么藏品页只写风格不写年代。`),
  KEYWORDS: esc([titleZh, titleEn, item.category, era, '辨伪', 'antique authentication', 'gudong.app'].filter(Boolean).join(', ')),
  OG_TITLE: esc(`${titleZh}：怎么看这件东西？| Gudong.app`),
  OG_DESC: esc(`${dims || ''} ${priceText} — ${P.obs[0].h}`),
  OG_IMAGE: `${SITE}/${imgPath(images[0] || 'placeholder.jpg')}`,
  JSONLD: jsonld,
  DATE,
  READ_MIN: '5',
  EYEBROW: esc(`${P.kicker.zh} · 藏家公开笔记`),
  H1: esc(`${titleZh}：怎么看这件东西`),
  LEDE: esc(`${dims ? dims + '，' : ''}${priceText}。这件东西摆在台面上，值得说清楚的是「该看哪三处」——以及为什么页面上写的是风格来源，不是年代。`),
  MAIN_IMAGE: imgPath(images[0] || 'placeholder.jpg'),
  MAIN_IMAGE_ALT: esc(`${titleZh} ${titleEn} ${dims} gudong.app`),
  MAIN_IMAGE_CAPTION: esc(`${titleZh}${dims ? '，' + dims : ''}。图源：藏家 ${item.seller_id || ''}`),
  FACTS_ROWS: factsRows,
  SECTIONS_HTML: sectionsHtml,
  STANCE_HTML: stanceHtml,
  CHECKLIST_HTML: checklistHtml,
  DISCUSS_HTML: discussHtml,
  EN_SUMMARY: enSummary,
  ITEM_ID,
  YEAR: String(today.getFullYear())
});

/* ---------------- FB 草稿 ---------------- */
const fbLink = `${NOTE_URL}?utm_source=facebook&utm_medium=social&utm_campaign=${SLUG}`;
const cut = (s, n = 95) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
const hashtags = ['#' + (item.category || '古董'), '#古董圈', '#gudongapp', '#辨伪', '#antiques', '#collectors'];
const fbDraft = `# FB 讨论帖草稿 · ${titleZh}

> 发布位置：Facebook 公共主页「古董圈 gudong.app」（不用个人号）
> 配图：${images.slice(0, 3).map((f) => `assets/images/${f}`).join('、')}
> 站内长文：${NOTE_URL}

---

## 正文（直接复制）

${titleZh}，${dims || '尺寸见照片'}，${priceText}。

有人说它是那个年代的原装，也有人说是后来的仿古作品。先别急着站队，看三处：

① ${cut(P.obs[0].h.replace(/^第.看/, '看') + '：' + P.obs[0].p)}
② ${cut(P.obs[1].h.replace(/^第.看/, '看') + '：' + P.obs[1].p)}
③ ${cut(P.obs[2].h.replace(/^第.看/, '看') + '：' + P.obs[2].p)}

所以页面上${era ? `年代写的是藏家自述的「${era}」，不是我们的结论` : '我们没写年代，只写风格来源——风格是描述，不是断代'}。

你怎么看？
A ${options[0]}
B ${options[1]}
C ${options[2]}

评论区选一个，说说你的理由。高清图在这里：${fbLink}

古董圈 Gudong 是一个面向全球收藏家的古董收藏平台。
${hashtags.join(' ')}

---

## 英文版（可选，发第二条或作为首条评论）

${titleEn}${dims ? ` — ${dims}` : ''}, ${priceNum ? priceText : 'price on enquiry'}. Original, later copy, or modern work? Three things to check first: ${P.en}. Full note: ${fbLink}

---

## 发布后立刻做

1. 在第一条评论置顶补一句价格与链接，承接看完想了解的人。
2. 把这条 FB 帖的 permalink 回填：\`node scripts/build-item-note.js --item ${ITEM_ID} --slug ${SLUG} --fb <permalink> --force\`（会把「去看评论区」链接写进站内文章）。
3. GSC 对 ${NOTE_URL} 请求一次收录。
`;

/* ---------------- 落盘 ---------------- */
const notePath = path.join(INSIGHTS_DIR, `${SLUG}.html`);
const fbPath = path.join(ROOT, 'social', 'fb', `${SLUG}.md`);
const exists = fs.existsSync(notePath);
const actions = [];

function writeIf(cond, file, content, label) {
  if (!cond) return;
  if (DRY) { actions.push(`[dry-run] ${label} -> ${path.relative(ROOT, file)}`); return; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  actions.push(`${label} -> ${path.relative(ROOT, file)}`);
}

writeIf(!exists || FORCE, notePath, html, exists ? '覆盖笔记' : '生成笔记');
writeIf(!exists || FORCE, fbPath, fbDraft, exists ? '覆盖 FB 草稿' : '生成 FB 草稿');

/* insights.html SERIES 条目 */
if (!DRY) {
  let idx = fs.readFileSync(INSIGHTS_INDEX, 'utf8');
  if (!idx.includes(`slug: '${SLUG}'`)) {
    const q = (s) => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const entry = [
      `                    { slug: '${q(SLUG)}', tone: 'pitfall', mark: '${q(P.mark)}', kicker: { zh: '${q(P.kicker.zh)}', en: '${q(P.kicker.en)}' },`,
      `                      title: { zh: '${q(titleZh + '：怎么看这件东西')}', en: '${q(titleEn)}' },`,
      `                      desc: { zh: '${q(P.obs[0].h.replace(/^第.看/, '先看') + '——三个观察点与藏品页的处理方式。')}', en: 'Three things to check before you judge it.' },`,
      `                      tags: '${q([titleZh, titleEn, item.category, '辨伪'].filter(Boolean).join(' '))}', date: '${DATE}', read: { zh: '5 分钟', en: '5 min' } },`
    ].join('\n');
    idx = idx.replace(/const SERIES = \[\r?\n/, (m) => `${m}${entry}\n`);
    fs.writeFileSync(INSIGHTS_INDEX, idx);
    actions.push('insights.html 列表条目 -> 已插入');
  } else actions.push('insights.html 列表条目 -> 已存在，跳过');
}

/* sitemap */
if (!DRY) {
  let sm = fs.readFileSync(SITEMAP, 'utf8');
  const line = `  { loc: '/insights/${SLUG}', lastmod: '${DATE}' },`;
  if (!sm.includes(`/insights/${SLUG}'`)) {
    sm = sm.replace(/(\n\s*\/\/ gd-note:auto[^\n]*\n)/, `$1${line}\n`);
    fs.writeFileSync(SITEMAP, sm);
    actions.push('sitemap -> 已追加');
  } else actions.push('sitemap -> 已存在，跳过');
}

/* 注册表（先写，回链注入依赖它） */
if (!DRY) {
  const reg = fs.existsSync(REGISTRY) ? JSON.parse(fs.readFileSync(REGISTRY, 'utf8')) : {};
  reg[ITEM_ID] = {
    slug: SLUG, note: NOTE_URL, item: ITEM_URL,
    fb: FB_URL || (reg[ITEM_ID] && reg[ITEM_ID].fb) || '',
    title_zh: titleZh, category: item.category || '', created_at: DATE
  };
  fs.mkdirSync(path.dirname(REGISTRY), { recursive: true });
  fs.writeFileSync(REGISTRY, JSON.stringify(reg, null, 2) + '\n');
  actions.push('注册表 -> content/item-notes.json');
}

/* 藏品页回链（幂等；构建时 inject-item-note-links.js 也会再跑一次，防被 --force 覆盖） */
if (DRY) {
  actions.push('[dry-run] 藏品页回链');
} else {
  const r = require('./inject-item-note-links')([ITEM_ID]);
  actions.push(`藏品页回链 -> ${r.updated ? '已写入' : '跳过（无对应静态页）'}`);
}

console.log(`\n${ITEM_ID} → ${NOTE_URL}`);
actions.forEach((a) => console.log('  · ' + a));
if (!DRY) {
  console.log('\n下一步：');
  console.log(`  1. 打开 insights/${SLUG}.html，按实物补一句自己的判断（模板文字已可发布）`);
  console.log(`  2. 复制 social/fb/${SLUG}.md 的正文到「古董圈 gudong.app」公共主页发帖`);
  console.log(`  3. 拿帖子 permalink 回填：node scripts/build-item-note.js --item ${ITEM_ID} --slug ${SLUG} --fb <permalink> --force`);
  console.log(`  4. git add -A && git commit && git push（Vercel 自动部署）`);
}