#!/usr/bin/env node
/**
 * build-category-pages.js —— 类目页静态化（2026-12-06）
 *
 * 背景：categories/*.html 原本只有 hero + 一个空的 #itemList，卡片全靠
 * gudong-data.js 前端渲染，爬虫看到的是空容器——等于把「瓷器 / 玉器 / 铜器 /
 * 钱币 / 书画 / 杂项」这些类目词的入场券白送了。
 *
 * 本脚本做三件事，全部幂等（重复跑结果一致）：
 *   1) 把 data/listings.json 里该品类的藏品渲染成静态卡片，塞进 #itemList，
 *      并给容器打 data-prerendered="1"，前端脚本据此不再清空。
 *   2) 在 #list 之前插入一段可抓取的品类说明（H2/H3 + 常见问题），
 *      中英双语，与站内 .zh/.en 切换保持一致。
 *   3) 在 </head> 前追加 ItemList + BreadcrumbList + FAQPage 三块 JSON-LD。
 *
 * 用法：node scripts/build-category-pages.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://www.gudong.app';
const LISTINGS = path.join(ROOT, 'data', 'listings.json');

const CATS = [
  { key: 'porcelain', file: 'porcelain.html' },
  { key: 'jade', file: 'jade.html' },
  { key: 'bronze', file: 'bronze.html' },
  { key: 'coins', file: 'coins.html' },
  { key: 'paintings', file: 'paintings.html' },
  { key: 'misc', file: 'misc.html' }
];

const CAT_MAP = {
  porcelain: { zh: '瓷器', en: 'Porcelain' },
  jade: { zh: '玉器', en: 'Jade' },
  bronze: { zh: '铜器', en: 'Bronze' },
  coins: { zh: '钱币', en: 'Coins' },
  paintings: { zh: '书画', en: 'Paintings' },
  misc: { zh: '杂项', en: 'Miscellaneous' }
};

/* ---------- 品类正文 ---------- */
const CONTENT = {
  porcelain: {
    h2zh: '瓷器怎么看：先定位窑口与年代，再谈价格',
    h2en: 'How to read Chinese porcelain: place it first, price it second',
    paras: [
      {
        zh: '站内上架的瓷器大致分三类：明清带款识的官窑风格器、宋元至明的窑口器（龙泉、影青、哥釉、定窑），以及晚清民国的民窑精品。分类没定之前谈价，几乎一定谈错。',
        en: 'Listings here fall into three rough groups: Ming-Qing wares carrying reign marks, Song-Yuan kiln pieces (Longquan, Yingqing, Ge, Ding), and fine late-Qing and Republican pieces. Price before category and you will almost certainly price it wrong.'
      },
      {
        zh: '判断顺序建议固定下来：先看胎——粗细、杂质、烧结度；再看釉——厚薄、开片、光泽是不是「贼」；再看画工——线条有没有起笔收笔的力度；最后才看款。款识是最容易后加的一环，放在最后验证，而不是最先相信。',
        en: 'Keep the order fixed: body first (fineness, impurities, firing), then glaze (thickness, crackle, whether the shine is glassy-fake), then painting (does the brush line have entry and exit pressure), and only then the mark. The mark is the easiest thing to add later, so verify it last — never trust it first.'
      },
      {
        zh: '每件藏品都附有藏家提供的尺寸、重量、品相与多角度细节图，可直接 WhatsApp 联系藏家。古董圈 Gudong 是一个面向全球收藏家的古董收藏平台，仅展示信息，不鉴定真伪、不经手交易、不收佣金。',
        en: 'Each listing carries the seller\'s measurements, weight, condition notes and multi-angle detail shots, with direct WhatsApp contact. Gudong shows information only: no authentication, no handling of payment, no commission.'
      }
    ],
    faqs: [
      {
        qzh: '明清青花怎么大致断代？',
        qen: 'How do I roughly date Ming-Qing blue and white?',
        azh: '主要看青料与发色：永宣的苏麻离青有铁锈斑并下沉入胎；成化平等青淡雅；嘉万回青浓艳泛紫；康熙珠明料翠蓝有层次。发色对不对，再看笔触与器型是否自洽。',
        aen: 'Read the cobalt and its tone: Xuande-era cobalt shows iron-rust spots that sink into the body, Chenghua is pale and quiet, Jiajing-Wanli cobalt runs violet, Kangxi cobalt is a layered bright blue. Then check that brushwork and form agree with that date.'
      },
      {
        qzh: '有款识就一定是官窑吗？',
        qen: 'Does a reign mark mean imperial ware?',
        azh: '不是。款识只能作为最后一道验证：后加款、寄托款、堂名款都很常见。必须与胎、釉、画工三者自洽，任何一项对不上，年份就要往下调。',
        aen: 'No. Marks get added later, and apocryphal or hall marks are common. A mark must agree with body, glaze and painting; if any one of them disagrees, move the date later.'
      },
      {
        qzh: '在新加坡买瓷器要注意什么？',
        qen: 'What should buyers in Singapore watch for?',
        azh: '先确认来源与出口手续，涉及象牙、犀角、珊瑚等濒危材质的要符合 CITES 规定；再确认品相——冲线、修复、补彩都会明显影响价格，务必要求看紫外灯下的照片。',
        aen: 'Confirm provenance and export paperwork first; CITES rules apply to ivory, rhino horn and coral. Then confirm condition: hairlines, restoration and repainting all move the price, so ask for UV-light photos.'
      }
    ],
    links: [['/chinese-porcelain', '中国瓷器：四层证据'], ['/blue-and-white', '青花瓷：发色与笔触'], ['/antiques', '古董入门：分类与品相']]
  },
  jade: {
    h2zh: '玉器怎么看：玉质、刀工、沁色，三样缺一不可',
    h2en: 'Reading jade: material, carving technique, and alteration colour',
    paras: [
      {
        zh: '玉器判断从来不是「像不像老」，而是三件事同时成立：玉质对不对、刀工是不是那个时代的手法、沁色有没有自然的过渡。只对其中一样，基本可以判为新工。',
        en: 'Judging jade is never "does it look old". Three things must hold at once: the material is right, the carving belongs to that period, and any alteration colour transitions naturally. If only one holds, assume later work.'
      },
      {
        zh: '和田籽料看毛孔与皮色过渡，山料看结构与油脂感；高古玉看砣痕的断续感和钻孔的喇叭口；明清件看乾隆工的规整、抛光的细腻与阴线的收刀。玉器不上手只看照片，判断一定要留余地。',
        en: 'For Hetian seed jade, read the pore surface and how the skin colour transitions; for mountain material, read structure and grease. Early jade shows interrupted lapidary grinding marks and flared drill holes; Ming-Qing pieces show regular Qianlong-period work, fine polish and clean incised lines. From photos alone, always leave room for doubt.'
      },
      {
        zh: '古董圈 Gudong 是一个面向全球收藏家的古董收藏平台。玉器品类目前以预约上架为主，平台仅展示信息，不鉴定真伪、不经手交易、不收佣金。',
        en: 'Gudong is an antique collecting platform for collectors worldwide. Jade listings are currently by arrangement; the platform shows information only and does not authenticate, handle payment, or take commission.'
      }
    ],
    faqs: [
      {
        qzh: '籽料和山料怎么区分？',
        qen: 'How do I tell seed jade from mountain material?',
        azh: '看表面毛孔是否细密自然、皮色是否由外向内过渡，以及整体的油脂感。籽料结构更细，手感更「糯」，但高仿会做毛孔与假皮，必须结合雕工一起看。',
        aen: 'Look at whether the pore surface is fine and irregular, whether the skin colour fades inward, and at the overall grease. Seed jade is finer and feels denser, but good fakes reproduce pores and skin — judge with the carving, not alone.'
      },
      {
        qzh: '沁色能造假吗？',
        qen: 'Can alteration colour be faked?',
        azh: '能，酸咬加染色是最常见的手法。真沁通常沿玉肌理的裂隙自然渗入，深浅有层次；假沁颜色浮在表面、边界生硬，放大镜下常见染料聚集。',
        aen: 'Yes — acid etching plus dye is the usual method. Genuine alteration follows fissures and fades in layers; fake colour sits on the surface with hard edges and shows dye pooling under magnification.'
      },
      {
        qzh: '有证书就能确认年代吗？',
        qen: 'Does a certificate confirm the period?',
        azh: '不能。多数证书只解决材质问题（是不是和田玉、是否经过处理），不解决年代。年代要看工、看沁、看器型与同墓同窑的比对材料。',
        aen: 'No. Most certificates only establish material — whether it is nephrite and whether it has been treated — not the period. Dating needs workmanship, alteration, form and comparison material.'
      }
    ],
    links: [['/jade', '玉器鉴别指南：玉质、刀工、沁色'], ['/antiques', '古董入门：分类与品相'], ['/collection', '全部在售藏品']]
  },
  bronze: {
    h2zh: '铜器怎么看：锈色、皮壳、铸造痕迹',
    h2en: 'Reading bronze: patina, surface skin, casting traces',
    paras: [
      {
        zh: '铜器的第一关是锈。自然生成的锈分层生长，从器物表面往里咬，颜色有过渡；做旧的锈是「贴」上去的，颜色均匀、浮在表面、敲之易落。',
        en: 'Patina comes first. Natural corrosion grows in layers, bites into the metal, and shows colour transitions; artificial patina sits on top, is even in tone and flakes when tapped.'
      },
      {
        zh: '第二关是铸造。商周范铸法会留下范线、垫片痕与修补痕；失蜡法器物内壁更平滑。第三关是皮壳与重量——老铜经过数百年氧化，手感沉稳，声音偏哑，不会是清亮的「当当」声。',
        en: 'Second, casting. Piece-mould casting of the Shang-Zhou leaves mould seams, spacer marks and repairs; lost-wax work has smoother interiors. Third, surface skin and weight: centuries of oxidation leave old bronze heavy in hand and dull in sound, not a bright ring.'
      },
      {
        zh: '古董圈 Gudong 是一个面向全球收藏家的古董收藏平台，仅展示信息，不鉴定真伪、不经手交易、不收佣金。涉及出土文物来源的器物，请自行确认当地法规与出口合规。',
        en: 'Gudong shows information only: no authentication, no handling of payment, no commission. For excavated material, confirm local law and export compliance yourself.'
      }
    ],
    faqs: [
      {
        qzh: '绿锈越多越老吗？',
        qen: 'Does more green mean older?',
        azh: '不是。锈的层次与结合力比数量重要。真锈有硬结、有结晶感、断面有层次；假锈粉状、易剥落，用针一挑就掉。',
        aen: 'No. Layering and adhesion matter more than quantity. Real corrosion is hard, crystalline and layered in section; fake corrosion is powdery, flakes off and lifts with a needle.'
      },
      {
        qzh: '宣德炉怎么判断？',
        qen: 'How is a Xuande censer judged?',
        azh: '真正的宣德本朝炉存世极少，市面多为明清仿制。看铜质（风磨铜的细腻与重量）、看皮色是否自然、看款识的铸造方式与内膛处理，不能只看「大明宣德年制」六个字。',
        aen: 'Original Xuande-period censers are extremely rare; most are Ming-Qing copies. Read the alloy, the weight, whether the surface colour is natural, the casting of the mark and the interior finish — never the six characters alone.'
      }
    ],
    links: [['/antiques', '古董入门：分类与品相'], ['/insights/dongson-bronze-figure-authenticity', '东山文化青铜立人：真伪讨论']]
  },
  coins: {
    h2zh: '钱币怎么看：版别、包浆、重量',
    h2en: 'Reading coins: variety, patina, weight',
    paras: [
      {
        zh: '钱币的第一价值不在年份，而在版别。同一年的钱，不同钱局、不同字口、不同穿口，价格能差十倍。先定版别，再谈品相，最后才谈价。',
        en: 'For coins the first value is variety, not age. Same year, different mint, different character strokes or different central hole, and the price differs tenfold. Fix the variety first, then condition, then price.'
      },
      {
        zh: '包浆看的是「入骨」程度：真包浆与铜质结合紧密，颜色由内而外；做旧包浆浮、发灰、有化学味。重量与直径是最容易被忽略的硬指标——真钱有固定的铸造区间，轻了重了都要解释。',
        en: 'Patina is judged by how deeply it has entered the metal: genuine patina bonds with the alloy and reads from the inside out, while artificial patina sits on the surface, greys out and smells chemical. Weight and diameter are the most ignored hard data: genuine casts cluster in a range, and any deviation needs explaining.'
      },
      {
        zh: '古董圈 Gudong 是一个面向全球收藏家的古董收藏平台，仅展示信息，不鉴定真伪、不经手交易、不收佣金。',
        en: 'Gudong shows information only: no authentication, no handling of payment, no commission.'
      }
    ],
    faqs: [
      {
        qzh: '清洗过的钱币会掉价吗？',
        qen: 'Does cleaning reduce a coin\'s value?',
        azh: '会。酸洗、打磨会破坏原始包浆与铸造痕迹，藏品级别直接降到通货。老钱宁可保留土锈，也不要「洗得发亮」。',
        aen: 'Yes. Acid baths and polishing destroy original patina and casting traces, dropping a collectible to bullion grade. Keep the earth crust rather than a scrubbed shine.'
      },
      {
        qzh: '评级盒一定比裸币好吗？',
        qen: 'Is a graded slab always better?',
        azh: '不一定。评级解决的是真伪与品相标准化，但如果分数偏低、或盒子来源不清晰，价格可能不如同品相的裸币。看分数，也看评级公司。',
        aen: 'Not always. Grading standardises authenticity and condition, but a low grade or an unclear grading source can price below a comparable raw coin. Read the number and the grader.'
      }
    ],
    links: [['/antiques', '古董入门：分类与品相'], ['/collection', '全部在售藏品']]
  },
  paintings: {
    h2zh: '书画怎么看：纸绢、笔墨、款印',
    h2en: 'Reading paintings: paper and silk, brushwork, signature and seals',
    paras: [
      {
        zh: '书画的第一道关卡是材料。纸绢的年代上限决定了作品的年代上限——宋纸、明绢、清末洋纸的手感、帘纹、老化方式都不同，材料不对，后面全不用看。',
        en: 'Material is the first gate. The age of paper or silk caps the age of the work: Song paper, Ming silk and late-Qing imported paper differ in hand, chain lines and how they age. If the material fails, nothing after it matters.'
      },
      {
        zh: '第二道是笔墨。真迹的线条有速度与呼吸，起笔重、行笔稳、收笔有回锋；临本往往匀、滑、无顿挫。第三道才是款印——印章可以翻刻，款识可以补写，必须与前两者自洽。',
        en: 'Second, brushwork. Authentic lines carry speed and breath: firm entry, steady travel, a turned-back exit; copies run even, slick and without pause. Signature and seals come third — seals get recut and inscriptions added, and must agree with everything before them.'
      },
      {
        zh: '古董圈 Gudong 是一个面向全球收藏家的古董收藏平台，仅展示信息，不鉴定真伪、不经手交易、不收佣金。书画品类目前以预约上架为主。',
        en: 'Gudong shows information only: no authentication, no handling of payment, no commission. Paintings are currently listed by arrangement.'
      }
    ],
    faqs: [
      {
        qzh: '装裱能判断年代吗？',
        qen: 'Can mounting date a painting?',
        azh: '只能作参考。老画常被重裱，裱工年代晚于画心很正常；反过来，新画也可以配老裱。看裱是为了找线索，不是为了定案。',
        aen: 'Only as a clue. Old paintings are frequently remounted, so later mounting is normal; new works can also be given old mounts. Use mounting for leads, not conclusions.'
      },
      {
        qzh: '没有著录的作品能买吗？',
        qen: 'Can I buy a work with no publication record?',
        azh: '能，但要更依赖材料与笔墨判断，并把价格定在「无名可靠」的区间。有出版著录的作品溢价明显，反过来说，无著录不该按名家价买。',
        aen: 'Yes, but lean harder on material and brushwork and price it as an anonymous but sound work. Published works carry a clear premium; without a record, do not pay a name price.'
      }
    ],
    links: [['/antiques', '古董入门：分类与品相'], ['/collection', '全部在售藏品']]
  },
  misc: {
    h2zh: '杂项怎么看：先归类，再定标准',
    h2en: 'Reading miscellaneous pieces: classify first, then set the standard',
    paras: [
      {
        zh: '杂项包罗很广——竹木牙角、漆器、珐琅、织绣、文房、造像。每一类的判断标准都不一样，所以第一步永远是「归到哪一类」，而不是「像不像老东西」。',
        en: 'Miscellaneous covers a wide field — bamboo, wood, ivory and horn, lacquer, enamel, textiles, scholar\'s objects, figures. Each has its own standard, so the first step is always "which class is this", not "does it look old".'
      },
      {
        zh: '归好类之后，找这一类最核心的两个指标：竹刻看刀口与包浆的贴合，漆器看断纹与胎体，珐琅看釉面气泡与掐丝，造像看铜质、錾刻与开脸比例。抓住核心两项，比记十条口诀有用。',
        en: 'Once classified, find the two decisive indicators for that class: bamboo carving — how the cut meets the patina; lacquer — crackle pattern and core; enamel — glaze bubbles and wire inlay; figures — alloy, chased detail and facial proportion. Two core indicators beat ten mnemonics.'
      },
      {
        zh: '古董圈 Gudong 是一个面向全球收藏家的古董收藏平台，仅展示信息，不鉴定真伪、不经手交易、不收佣金。涉及象牙、犀角、珊瑚、沉香等受管制材质，请先确认 CITES 与本地法规。',
        en: 'Gudong shows information only: no authentication, no handling of payment, no commission. For ivory, rhino horn, coral and agarwood, check CITES and local rules before anything else.'
      }
    ],
    faqs: [
      {
        qzh: '受管制材质还能交易吗？',
        qen: 'Can restricted materials still be traded?',
        azh: '多数不能，或少有例外。象牙、犀角在多数司法辖区禁止商业交易；新加坡对濒危物种制品执行 CITES 规定。上架前请先确认材质与法规，平台不代办许可。',
        aen: 'Mostly no, with few exceptions. Ivory and rhino horn are banned from commercial trade in most jurisdictions, and Singapore enforces CITES. Confirm material and law before listing; the platform does not obtain permits.'
      },
      {
        qzh: '杂项最难判断的是哪一类？',
        qen: 'Which class is hardest to judge?',
        azh: '木器与漆器。材质本身的老化容易被人工加速，且修复普遍。建议把「有没有大修」作为议价前提，而不是等买回来再发现。',
        aen: 'Wood and lacquer. Their ageing is easily accelerated and restoration is common. Make "any major restoration" a precondition of price, not a post-purchase discovery.'
      }
    ],
    links: [['/antiques', '古董入门：分类与品相'], ['/collection', '全部在售藏品']]
  }
};

/* ---------- 工具 ---------- */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function money(n) {
  const v = Number(String(n).replace(/[S$\s,]/g, ''));
  if (!isFinite(v) || v <= 0) return '';
  return 'S$' + new Intl.NumberFormat('en-SG', { maximumFractionDigits: 0 }).format(v);
}
function priceOf(f) {
  const type = String(f.price_type || '').trim();
  const enquiry = { zh: '私聊询价', en: 'Enquire', enquiry: true };
  if (/私聊|询价|面议|enquir|inquir|message/i.test(type)) return enquiry;
  const fixed = money(f.fixed_price);
  if (fixed && (!type || /一口价|fixed/i.test(type))) return { zh: fixed, en: fixed, enquiry: false };
  const lo = money(f.price_min), hi = money(f.price_max);
  if (lo && hi && lo !== hi) return { zh: '估价区间：' + lo + '–' + hi, en: 'Estimated range: ' + lo + '–' + hi, enquiry: false };
  if (lo) return { zh: lo + ' 起', en: 'From ' + lo, enquiry: false };
  if (hi) return { zh: '至 ' + hi, en: 'Up to ' + hi, enquiry: false };
  if (fixed) return { zh: fixed, en: fixed, enquiry: false };
  return enquiry;
}
function catKeyOf(item) {
  const c = String(item.category || '').trim().toLowerCase();
  const hit = Object.keys(CAT_MAP).find((k) => CAT_MAP[k].zh === String(item.category || '').trim() || CAT_MAP[k].en.toLowerCase() === c);
  return hit || 'misc';
}

/* ---------- 卡片 ---------- */
function cardHtml(f, catKey) {
  const id = String(f.item_id).trim();
  const img = String(f.img_file || '').split(/[\s,;]+/).filter(Boolean)[0] || 'placeholder.jpg';
  const p = priceOf(f);
  const kw = [f.title_zh, f.title_en, f.era_zh, f.era_en, f.category].filter(Boolean).join(' ');
  return `<a href="/items/${encodeURIComponent(id)}" class="item-card" data-cat="${esc(CAT_MAP[catKey].zh)}" data-keywords="${esc(kw)}">`
    + `<div class="item-image"><img src="../assets/images/${esc(img)}" alt="${esc(f.title_zh)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/images/placeholder.jpg'"></div>`
    + `<div class="item-body">`
    + `<h3 class="item-title zh">${esc(f.title_zh)}</h3><h3 class="item-title en">${esc(f.title_en)}</h3>`
    + `<div class="item-meta zh">${esc([f.era_zh, CAT_MAP[catKey].zh].filter(Boolean).join(' · '))}</div>`
    + `<div class="item-meta en">${esc([f.era_en, CAT_MAP[catKey].en].filter(Boolean).join(' · '))}</div>`
    + `<div class="gd-price${p.enquiry ? ' gd-price--enquiry' : ''}"><span class="zh">${esc(p.zh)}</span><span class="en">${esc(p.en)}</span></div>`
    + `<div class="item-cta zh">查看详情 →</div><div class="item-cta en">View Details →</div>`
    + `</div></a>`;
}

/* ---------- 正文区块 ---------- */
function seoBlock(c, items) {
  const paras = c.paras.map((p) => `            <p style="color:#5C564F;font-size:.94rem;line-height:1.9;margin:0 0 .9rem;"><span class="zh">${esc(p.zh)}</span><span class="en">${esc(p.en)}</span></p>`).join('\n');
  const faqs = c.faqs.map((f) => `            <div style="border-top:1px solid #EDE7DE;padding:.85rem 0;">
                <h3 style="font-size:.95rem;font-weight:600;color:#3A342D;margin:0 0 .35rem;"><span class="zh">${esc(f.qzh)}</span><span class="en">${esc(f.qen)}</span></h3>
                <p style="color:#6B655D;font-size:.9rem;line-height:1.85;margin:0;"><span class="zh">${esc(f.azh)}</span><span class="en">${esc(f.aen)}</span></p>
            </div>`).join('\n');
  const count = items.length
    ? `<span class="zh">当前在售 ${items.length} 件。</span><span class="en">${items.length} piece(s) currently listed.</span>`
    : `<span class="zh">该品类暂无在售，欢迎藏家入驻发布。</span><span class="en">No pieces currently listed — collectors are welcome to list.</span>`;
  const links = c.links.map(([href, label]) => `<a href="${href}" style="color:#68432D;text-decoration:none;border-bottom:1px solid #D9CDBD;padding-bottom:1px;margin-right:1.1rem;font-size:.9rem;">${esc(label)}</a>`).join('\n                ');
  return `    <!-- gd-cat-seo:start -->
    <section class="gd-cat-seo" style="max-width:1080px;margin:0 auto;padding:2.2rem 20px 0;">
        <div style="background:#fff;border:1px solid #E4DED5;border-radius:10px;padding:1.5rem 1.6rem;">
            <h2 style="font-family:'Noto Serif SC',serif;font-size:1.22rem;letter-spacing:.02em;margin:0 0 1rem;color:#2E2924;"><span class="zh">${esc(c.h2zh)}</span><span class="en">${esc(c.h2en)}</span></h2>
${paras}
            <p style="color:#8A8378;font-size:.85rem;line-height:1.8;margin:1rem 0 1.2rem;">${count}</p>
            <div style="display:flex;flex-wrap:wrap;row-gap:.6rem;">
                ${links}
            </div>
        </div>
        <div style="background:#fff;border:1px solid #E4DED5;border-radius:10px;padding:1.4rem 1.6rem;margin-top:14px;">
            <h2 style="font-family:'Noto Serif SC',serif;font-size:1.05rem;margin:0 0 .6rem;color:#2E2924;"><span class="zh">常见问题</span><span class="en">Common questions</span></h2>
${faqs}
        </div>
    </section>
    <!-- gd-cat-seo:end -->
`;
}

/* ---------- JSON-LD ---------- */
function ldBlock(c, items, url) {
  const list = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: c.h2zh,
    numberOfItems: items.length,
    itemListElement: items.map((f, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${SITE}/items/${encodeURIComponent(String(f.item_id).trim())}`,
      name: f.title_zh
    }))
  };
  const crumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '首页', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: c.h2zh.split('：')[0], item: url }
    ]
  };
  const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: c.faqs.map((f) => ({
      '@type': 'Question',
      name: f.qzh,
      acceptedAnswer: { '@type': 'Answer', text: f.azh }
    }))
  };
  return `    <!-- gd-cat-ld:start -->
    <script type="application/ld+json">${JSON.stringify(list).replace(/</g, '\\u003c')}</script>
    <script type="application/ld+json">${JSON.stringify(crumb).replace(/</g, '\\u003c')}</script>
    <script type="application/ld+json">${JSON.stringify(faq).replace(/</g, '\\u003c')}</script>
    <!-- gd-cat-ld:end -->
`;
}

/* ---------- 主流程 ---------- */
function main() {
  if (!fs.existsSync(LISTINGS)) {
    console.error('缺少 data/listings.json');
    process.exit(1);
  }
  const raw = JSON.parse(fs.readFileSync(LISTINGS, 'utf8'));
  const seen = new Map();
  ['newListing', 'todayFinds', 'editorPicks'].forEach((k) => {
    (raw[k] || []).forEach((f) => {
      if (!f || !f.item_id) return;
      const id = String(f.item_id).trim();
      if (!seen.has(id)) seen.set(id, f);
    });
  });
  const all = [...seen.values()];

  CATS.forEach((cat) => {
    const file = path.join(ROOT, 'categories', cat.file);
    if (!fs.existsSync(file)) { console.warn('跳过（文件不存在）：' + cat.file); return; }
    let html = fs.readFileSync(file, 'utf8');
    const items = all.filter((f) => catKeyOf(f) === cat.key);
    const cards = items.map((f) => cardHtml(f, cat.key)).join('\n              ');

    // 1) 卡片：优先替换已有标记段，否则插到 #itemList 之后
    const cardBlock = `\n              <!-- gd-cat:start -->\n              ${cards}\n              <!-- gd-cat:end -->`;
    if (/<!-- gd-cat:start -->[\s\S]*?<!-- gd-cat:end -->/.test(html)) {
      html = html.replace(/<!-- gd-cat:start -->[\s\S]*?<!-- gd-cat:end -->/, cardBlock.trim().replace(/^\n\s*/, ''));
    } else {
      const anchor = /<div class="list-grid" id="itemList">/;
      if (!anchor.test(html)) { console.warn('跳过（找不到 #itemList）：' + cat.file); return; }
      html = html.replace(anchor, `<div class="list-grid" id="itemList" data-prerendered="1">` + cardBlock);
    }
    if (!/data-prerendered="1"/.test(html)) {
      html = html.replace(/<div class="list-grid" id="itemList">/, '<div class="list-grid" id="itemList" data-prerendered="1">');
    }

    // 2) 正文区块：插在 <section id="list"> 之前
    const seo = seoBlock(CONTENT[cat.key], items);
    if (/<!-- gd-cat-seo:start -->[\s\S]*?<!-- gd-cat-seo:end -->\s*/.test(html)) {
      html = html.replace(/<!-- gd-cat-seo:start -->[\s\S]*?<!-- gd-cat-seo:end -->\s*/, seo);
    } else if (/<section id="list">/.test(html)) {
      html = html.replace(/<section id="list">/, seo + '<section id="list">');
    } else {
      console.warn('跳过正文（找不到 <section id="list">）：' + cat.file);
    }

    // 3) JSON-LD：追加到 </head> 前
    const url = `${SITE}/categories/${cat.key}`;
    const ld = ldBlock(CONTENT[cat.key], items, url);
    if (/<!-- gd-cat-ld:start -->[\s\S]*?<!-- gd-cat-ld:end -->\s*/.test(html)) {
      html = html.replace(/<!-- gd-cat-ld:start -->[\s\S]*?<!-- gd-cat-ld:end -->\s*/, ld);
    } else {
      html = html.replace('</head>', ld + '</head>');
    }

    fs.writeFileSync(file, html, 'utf8');
    console.log(`categories/${cat.file}: ${items.length} 张静态卡片`);
  });
}

if (require.main === module) main();
module.exports = { main };