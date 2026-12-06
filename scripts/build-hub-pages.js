#!/usr/bin/env node
/**
 * 品类枢纽页生成器（SEO 落地页）
 *
 * 为什么要有：站点此前只有首页、藏品页、文章页，没有任何一页把「古董」「中国瓷器」「青花瓷」
 * 当作主题来写，Google 无法把这类词与站点建立关联。枢纽页就是这些词的地基。
 *
 * 产出：
 *   antiques.html            目标词：古董 / 中国古董 / antiques
 *   chinese-porcelain.html   目标词：中国瓷器 / 瓷器鉴定 / chinese porcelain
 *   blue-and-white.html      目标词：青花瓷 / 青花瓷鉴别 / blue and white porcelain
 *
 * 每页：单 H1、H2/H3 分层、内链到相关文章与藏品库、CollectionPage + BreadcrumbList + FAQPage 结构化数据。
 * 纯静态、无 JS 依赖，爬虫直读。
 *
 * 用法：node scripts/build-hub-pages.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://www.gudong.app';

const HUBS = [
  {
    file: 'antiques.html',
    slug: '/antiques',
    title: '古董入门：中国古董怎么分类、怎么看、怎么买｜古董圈 Gudong.app',
    desc: '中国古董的分类、年代判断、品相与价格形成，以及在新加坡与东南亚买卖古董的实际问题。古董圈 Gudong 是一个面向全球收藏家的古董收藏平台。',
    keywords: '古董,中国古董,古董收藏,古董鉴定,新加坡古董,antiques,chinese antiques',
    h1: '古董：先分清分类、年代、品相三件事',
    lede: '很多人第一次买古董，是从「这件东西值多少钱」开始的。这个问题几乎一定问错顺序——先要知道它属于哪一类、年代靠不靠得住、品相有没有硬伤，价格才有讨论的基础。这页把顺序讲清楚。',
    sections: [
      {
        h: '中国古董大致分哪几类',
        p: [
          '按材质与工艺，市面上的中国古董通常分成瓷器、玉器、铜器（含造像与香炉）、书画、钱币、木器家具、杂项七类。分类不是学术问题，而是实操问题：每一类的辨伪逻辑完全不同——瓷器看胎釉与画工，玉器看玉质与刀工，铜器看锈与铸造，书画看纸绢与笔墨。',
          '跨类比较价格意义不大。一件品相完整的清中期铜香炉，和一件普通民窑青花盘，价格可能接近，但它们的买家和流通渠道几乎是两群人。'
        ]
      },
      {
        h: '年代：从「款」到「结论」隔着什么',
        p: [
          '底款写「大清乾隆年制」，不等于乾隆本朝。款识只是线索，年代要靠胎、釉、工艺痕迹、皮壳一层层推。业内常用的做法是先定「下限」——最早不可能早于什么时候，再看上限能推到多早。',
          '卖家标「明」而你看到的是清末做法，价差可能是十倍。所以看任何一件东西，先问：这个年代判断的依据是什么？是藏家自述、拍卖记录，还是上手看过？'
        ]
      },
      {
        h: '品相与「修」：哪些缺陷致命',
        p: [
          '瓷器的冲线、磕缺、后配盖，玉器的绺裂与染色，铜器的补配与焊接，书画的揭裱与挖补——这些是价格的分水岭。行业里说「十分品相打七折」，实际交易中冲线常常直接腰斩。',
          '要特别小心「精修」：用树脂补缺、用颜料补彩、用胶水粘接后打磨。自然光下侧看、紫外灯照、放大镜看接缝，三招能挡掉大部分。'
        ]
      },
      {
        h: '在新加坡和东南亚买卖，要额外注意什么',
        p: [
          '一是气候。新加坡常年 80% 以上湿度，瓷器本身不怕，但木器、书画、青铜的锈会加速变化；家里存放建议恒湿柜或除湿机，书画不要挂外墙。',
          '二是合规。象牙、犀角、玳瑁、部分珊瑚与沉香涉及 CITES 管制，跨境邮寄有法律风险；高古文物出口还涉及来源国法规。买之前先确认材质与产地，别等清关时才问。',
          '三是税费。新加坡对进口货物征 GST，个人携带与邮寄的起征点不同，交易前算清楚落地成本。'
        ]
      }
    ],
    faq: [
      ['新手应该从哪一类古董开始？', '从你自己真的会看、会用的东西开始。日用瓷器、文房小件、铜香炉这类有大量可比对的公开资料，试错成本低。不建议一上手就买高古或书画。'],
      ['没有证书能不能买？', '能，但要把「没有第三方鉴定」这件事折进价格。证书只证明某位鉴定者的意见，不证明真伪；有拍卖记录、出版著录、来源链条，比一纸证书更有说服力。'],
      ['在 Gudong 上买古董安全吗？', '平台不经手交易、不抽佣，买家直接与藏家沟通、自行验货与交割。我们做的是把藏品信息、尺寸、图片与藏家身份摆到台面上，真伪判断与交易风险由双方自行承担。']
    ],
    links: [
      ['青花瓷：怎么从照片判断年代', '/blue-and-white'],
      ['中国瓷器：胎、釉、画工三处入手', '/chinese-porcelain'],
      ['玉器鉴别：玉质、刀工、沁色', '/jade'],
      ['全部在售藏品', '/collection'],
      ['上架方案与价格', '/pricing']
    ]
  },
  {
    file: 'chinese-porcelain.html',
    slug: '/chinese-porcelain',
    title: '中国瓷器：胎、釉、画工、款识怎么看｜古董圈 Gudong.app',
    desc: '中国瓷器的断代与辨伪：从胎土、釉面气泡、青花发色、画工笔触到款识书写，四层证据怎么互相印证。古董圈 Gudong 是一个面向全球收藏家的古董收藏平台。',
    keywords: '中国瓷器,瓷器鉴定,瓷器断代,青花瓷,粉彩,单色釉,chinese porcelain,porcelain identification',
    h1: '中国瓷器：四层证据，缺一层都别下结论',
    lede: '瓷器的断代不是「看一眼感觉对」，而是四层证据互相印证：胎、釉、画工、款识。任何一层对不上，结论就得往后退。这页讲每层该看什么。',
    sections: [
      {
        h: '第一层：胎与底足',
        p: [
          '底足是瓷器最诚实的地方——它不承担装饰功能，工艺痕迹最直接。看三处：露胎处的胎色与颗粒（麻仓土、高岭土的表现不同）、修足的刀痕（手工修足有起伏，模制修足规整）、火石红的自然程度（自然氧化的火石红由内向外，做旧的多浮在表面）。',
          '手感也有用：老瓷烧结透，敲击声短而沉；新仿胎土陈腐不足，声脆而长。当然这需要对比经验。'
        ]
      },
      {
        h: '第二层：釉与气泡',
        p: [
          '柴窑烧成的釉面气泡大小不一、分布自然，侧光下有柔和橘皮；气窑、电窑的气泡细密均匀，光泽偏「贼」。做旧常用酸洗、打磨，会在釉面留下均匀哑光与一擦就掉的脏。',
          '单色釉尤其要看釉层的流动感：真品的釉在口沿与转折处厚薄变化自然，仿品常常整器均匀得像喷上去的。'
        ]
      },
      {
        h: '第三层：画工与青花发色',
        p: [
          '手绘有速度：起笔重、行笔提按、收笔出锋，浓淡是自然过渡的。贴花、印花线条死板，色阶断层，放大看有网点感。',
          '青花发色与钴料、烧成温度、气氛都有关。同一时期不同窑口差别很大，所以发色只能作为参考，不能单独断代；但它能有效排除「时代错位」——比如用现代化学钴料画出明早期的浓艳效果，往往是仿品。'
        ]
      },
      {
        h: '第四层：款识与书写节奏',
        p: [
          '款识要看书写的节奏感，不只看字形。官窑款多由专人书写，笔画有力、结构稳；后仿款常见描摹痕迹——笔画犹豫、转折处停笔、青花下沉不自然。',
          '还有一个笨办法很有效：把同一年号的标准款找三五件并排看，差异立刻显形。'
        ]
      }
    ],
    faq: [
      ['照片能鉴定瓷器吗？', '能排除，不能确认。照片足以看出贴花、明显后补彩、款识描摹这类问题；但胎土手感、釉面光泽、重量这些必须上手。任何只凭照片下「真」的结论都不成立。'],
      ['民窑和官窑差在哪？', '工艺标准与稀缺性。官窑有专人督造、胎釉精选、画工规整；民窑产量大、水平参差，但精品不少。价格差主要来自稀缺与来源，不等于民窑没有价值。'],
      ['新加坡哪里可以看实物？', '可以先在藏品库按品类筛，再与藏家约看。平台不经手交易，也不提供鉴定服务，实物验收请自行安排或有经验的朋友同行。']
    ],
    links: [
      ['青花瓷：从照片判断年代', '/blue-and-white'],
      ['古董入门：分类、年代、品相', '/antiques'],
      ['瓷器类在售藏品', '/collection'],
      ['收藏知识全部文章', '/insights']
    ]
  },
  {
    file: 'blue-and-white.html',
    slug: '/blue-and-white',
    title: '青花瓷：发色、画工、款识怎么看｜古董圈 Gudong.app',
    desc: '青花瓷的断代与辨伪：钴料发色、青花下沉、画工笔触、款识书写，以及元青花、永宣、康熙青花各自的辨识要点。古董圈 Gudong 是一个面向全球收藏家的古董收藏平台。',
    keywords: '青花瓷,元青花,永宣青花,康熙青花,青花瓷鉴别,blue and white porcelain,ming porcelain',
    h1: '青花瓷：先看发色，再看笔，最后看款',
    lede: '青花是最好卖、也最容易仿的中国瓷器。仿的人能把纹样画准，却很难同时把钴料发色、笔触速度、釉面质感三样都做对。这页按顺序讲怎么看。',
    sections: [
      {
        h: '第一步：青花发色与下沉感',
        p: [
          '青花是釉下彩，钴料画在胎上、罩釉后高温一次烧成，所以颜色是「沉」进釉里的，侧光看有微微凹陷与层次；贴花、转印是浮在表面的。',
          '不同时期的钴料差别明显：元青花用进口苏麻离青，发色浓艳带铁锈斑与晕散；永宣时期类似但更沉稳；成化用平等青，发色淡雅；康熙用珠明料，蓝中带翠、层次分明。这些是排除法的依据，不是断代的充分条件。'
        ]
      },
      {
        h: '第二步：笔触与纹样的「呼吸」',
        p: [
          '手绘的青花线条有起笔的顿、行笔的提按、收笔的飞白；同一片叶子两笔之间会留白，浓淡有过渡。仿品最常见的破绽是「匀」——所有线条粗细一致、色阶平，因为它是印上去的。',
          '另一个细节是青花与釉的交界：真品边缘常有极细的晕散，来自釉在高温下的流动；印花边缘干净锐利。'
        ]
      },
      {
        h: '第三步：款识、胎底与器型比例',
        p: [
          '款识看书写节奏（见上一节）。胎底看修足与胎色。器型比例是最容易被忽略的一层：仿品常按图录放大缩小，导致颈腹比例、圈足高度与原器差一截。',
          '如果有条件，把器物放在水平面上看它的重心——老器的重心位置往往更稳，这是长期拉坯修坯留下的手感。'
        ]
      },
      {
        h: '常见的三类「坑」',
        p: [
          '一是老胎新彩：用清代素胎后加青花，再低温复烧。看青花与釉的结合处会有不自然的下陷，釉面可能有第二次入窑的细裂纹。',
          '二是接底：上半截新、下半截老，接缝在圈足附近。紫外灯与侧光能看出胶与色差。',
          '三是化学做旧：酸洗去贼光、高锰酸钾做土沁。这类器物通体哑光、脏色集中在凹处，一擦就掉。'
        ]
      }
    ],
    faq: [
      ['元青花真的那么稀少吗？', '存世量确实少，完整器更少，这也是它价格极高的原因。市场上标「元青花」的绝大多数是后世仿品或高仿，看到「元青花」三个字，第一反应应该是提高警惕而不是兴奋。'],
      ['青花瓷可以用水洗吗？', '可以，用中性洗涤剂与软布，避免钢丝球与强酸强碱。有冲线的器物不要浸泡，水会沿裂纹渗入。'],
      ['怎么判断青花是不是贴花？', '侧光看有无浮起感、放大看有无网点、看同一纹样是否有完全重复的色阶断层。手绘每一笔都不同，贴花一定能找到完全相同的第二处。']
    ],
    links: [
      ['中国瓷器：四层证据', '/chinese-porcelain'],
      ['古董入门：分类、年代、品相', '/antiques'],
      ['青花类在售藏品', '/collection'],
      ['收藏知识全部文章', '/insights']
    ]
  },
  {
    file: 'jade.html',
    slug: '/jade',
    title: '玉器鉴别：和田玉与古玉怎么看｜古董圈 Gudong.app',
    desc: '玉器鉴别的三条主线：玉质（籽料与山料、油脂与结构）、刀工（砣痕断代）、沁色（真沁入骨、假沁浮面），以及和田玉、翡翠、地方玉的区别与新加坡买玉的注意事项。古董圈 Gudong 是一个面向全球收藏家的古董收藏平台。',
    keywords: '玉器鉴别,和田玉鉴别,古玉沁色,籽料,山料,乾隆工,砣痕,玉器收藏,新加坡玉器,jade identification,hetian jade',
    h1: '玉器鉴别：玉质、刀工、沁色，三样缺一不可',
    lede: '玉器是最容易「看着像」的一类古董——照片上温润洁白，上手却是另一种东西。真伪不由感觉决定，而由三件事同时成立决定：玉质对不对、刀工是不是那个时代的手法、沁色有没有自然的过渡。这页把这三条讲清楚。',
    sections: [
      {
        h: '先分清玉种：和田玉不等于「白石头」，翡翠也不是玉',
        p: [
          '中文语境里的「玉」是个很宽的筐。软玉（和田玉、青海料、俄料、韩料）以透闪石为主，硬度 6–6.5，油脂感强；硬玉（翡翠）以辉石为主，硬度 6.5–7，玻璃光泽，看的是「水」与「色」；再往下还有岫玉、独山玉、玛瑙、料器（玻璃）与合成材料。判断一件东西，第一步永远是先确认它属于哪一类，而不是先问年代。',
          '这直接决定价格量级：一件真正的和田籽料小件，克价可能高于一件同尺寸的青海料十倍；而一件「老玉」如果是岫玉或料器，年代再老也进不了收藏级。很多纠纷不是真伪之争，而是买卖双方对「玉种」的默认理解不同。'
        ]
      },
      {
        h: '玉质：看结构、看油脂、看毛孔',
        p: [
          '和田玉看三样：结构、油脂、毛孔。结构上，打灯侧看有没有「云絮状」交织结构，颗粒是否细腻均匀；油脂上，真正的籽料是「糯」而不是「亮」——光泽像凝固的动物油脂，反光柔和，不会像玻璃那样刺眼；毛孔上，籽料表面有细密不规则的汗毛孔，是河水长期冲刷与矿物沁入的结果，天然毛孔深浅不一、边缘柔和。',
          '籽料与山料的核心差别不在白度，而在「熟度」：籽料结构更紧、手感更沉、油性更好。俄料常见白度高但发「干」，青海料偏「水透」，韩料结构粗、色偏黄绿。这些判断都需要对比样本——只看一件，很难建立标尺。'
        ]
      },
      {
        h: '刀工与砣痕：断代最硬的证据',
        p: [
          '玉器断代，最可靠的证据是加工痕迹，因为玉的硬度决定了它只能被「磨」出来，不能被刀刻出来。新石器时代的砣碾痕迹粗、接刀明显；商周出现「一面坡」的斜刀；汉代「汉八刀」以极简的斜切面完成造型，线条挺拔；唐宋开始出现更细的阴线；明清「乾隆工」追求规整对称、抛光极致、阴线收刀干脆。',
          '现代高速机雕留下的痕迹完全不同：线条深浅一致、转折生硬、沟底有平行的机加工纹，放大镜下常见「跳刀」。仿古者常用喷砂、滚筒、酸洗来消除机雕痕，但处理过的表面会失去自然包浆，光泽发闷、发「死」。',
          '还有一个常被忽略的点：钻孔。高古玉多为两面对钻，孔壁留有台痕与螺旋纹，孔口呈喇叭状；现代钻孔一次贯通，孔壁光滑、孔口平齐。'
        ]
      },
      {
        h: '沁色与包浆：真沁入骨，假沁浮面',
        p: [
          '沁是玉长期埋藏后，周围土壤中的矿物离子渗入玉肌理形成的颜色变化。真沁有三个特征：一是沿裂隙与结构自然渗入，深浅有层次；二是颜色与玉质结合紧密，不会只停在表面；三是过渡柔和，从有沁到无沁之间有一段渐变。',
          '常见类型有土沁（黄褐）、水沁（白化）、血沁（红褐，实为铁离子）、钙化与鸡骨白（失透发白）。注意「血沁」几乎都不是血，而是铁锰元素的沁入，把它讲成「墓中血浸」的多半是在讲故事。',
          '假沁的手法主要是酸咬加染色：先用酸腐蚀表面制造「土蚀」，再上色。破绽是颜色集中在凹处与裂隙口、边界生硬、紫外灯下有异常荧光，放大镜下可见染料沿颗粒间隙聚集。'
        ]
      },
      {
        h: '三类最常见的坑',
        p: [
          '一是老玉新工：用素面的老玉料（残件、旧料）重新雕刻。料是老的，工是新的，最容易骗过只看包浆的人。看雕刻处的包浆是否与素面处一致，是新工最难补的一环。',
          '二是新玉做旧：整体酸咬、染色、滚砂，做出「出土感」。这类器物通体哑光、颜色浮、手感发涩。',
          '三是料器与合成：玻璃、树脂、石粉压制。料器常见气泡与流动纹，手感轻、导热快；合成材料放大镜下呈均匀颗粒，没有天然交织结构。'
        ]
      },
      {
        h: '在新加坡与东南亚买玉，额外注意什么',
        p: [
          '一是湿度不是问题，温差才是。玉本身不怕潮，但频繁进出空调房会造成表面结露，长期可能加速表面失光；存放建议软布包裹、避免与硬物摩擦。',
          '二是证书只解决材质。多数证书只写「和田玉」或「翡翠 A 货」，证明的是材质与是否经过处理，不证明年代。买古玉时，把证书当材质凭证，把工与沁当年代凭证，两者不要混用。',
          '三是来源与合规。玉器本身不涉及 CITES 濒危物种管制，但高古玉涉及来源国文物出口法规；缅甸翡翠的进口路径也要留意制裁与报关要求。跨境交易前先确认单据。'
        ]
      }
    ],
    faq: [
      ['照片能看出玉器真假吗？', '能排除明显问题，不能确认。照片可以看结构是否粗、油性是否发干、机雕痕是否明显；但玉的密度、手感、沁色的层次必须上手。任何只凭照片下「真」的结论都不成立。'],
      ['籽料一定比山料贵吗？', '同品质下通常是的，因为籽料稀缺且油性更好。但「籽料」这两个字本身经常被滥用——市面上大量所谓籽料是山料滚磨加做皮。判断顺序应是先看玉质，再看是否真籽，而不是先信标签。'],
      ['古玉一定要盘吗？', '不必。盘玩会让表面包浆变化，也可能让沁色与土蚀处的信息变得模糊。对有意研究或转手的藏品，建议保持原状；只有明确要佩戴的件才谈盘玩。'],
      ['在新加坡哪里能看玉器实物？', '可以先在藏品库按品类筛选，再与藏家约看。平台不经手交易、不抽佣、不提供鉴定服务，实物验收请自行安排，或请有经验的朋友同行。']
    ],
    links: [
      ['古董入门：分类、年代、品相', '/antiques'],
      ['玉器类目：鉴别要点与在售', '/categories/jade'],
      ['全部在售藏品', '/collection'],
      ['收藏知识全部文章', '/insights']
    ]
  }
];

const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const today = new Date().toISOString().slice(0, 10);

function build(h) {
  const url = `${SITE}${h.slug}`;
  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage',
      name: h.h1, description: h.desc, url, inLanguage: 'zh-SG',
      isPartOf: { '@type': 'WebSite', '@id': `${SITE}/#website`, name: '古董圈 Gudong.app', url: SITE },
      about: { '@type': 'Thing', name: h.h1.split('：')[0] },
      publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Gudong.app' }
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: h.h1.split('：')[0], item: url }
      ]
    },
    {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: h.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
    }
  ];

  const sections = h.sections.map((s) => `    <h2>${esc(s.h)}</h2>\n` + s.p.map((t) => `    <p>${esc(t)}</p>`).join('\n')).join('\n\n');
  const faqHtml = h.faq.map(([q, a]) => `      <h3>${esc(q)}</h3>\n      <p>${esc(a)}</p>`).join('\n');
  const linksHtml = h.links.map(([t, u]) => `      <li><a href="${u}">${esc(t)}</a></li>`).join('\n');

  return `<!DOCTYPE html>
<html lang="zh-SG" data-lang="zh">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(h.title)}</title>
<link rel="canonical" href="${url}">
<meta name="description" content="${esc(h.desc)}">
<meta name="keywords" content="${esc(h.keywords)}">
<meta property="og:site_name" content="古董圈 Gudong.app">
<meta property="og:title" content="${esc(h.title)}">
<meta property="og:description" content="${esc(h.desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og-cover-v2.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#8A5A3B">
<link rel="icon" type="image/x-icon" href="/favicon.ico">
<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon-180x180.png" sizes="180x180">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Noto+Serif+SC:wght@400;600;700&display=swap" rel="stylesheet">
<script type="application/ld+json">${JSON.stringify(ld[0])}</script>
<script type="application/ld+json">${JSON.stringify(ld[1])}</script>
<script type="application/ld+json">${JSON.stringify(ld[2])}</script>
<style>
:root{--bg:#F5F2EC;--surface:#FFF;--border:#E4DED5;--primary:#8A5A3B;--primary-dark:#68432D;--primary-light:#F1E8DF;--text:#25221E;--text2:#5C564F;--muted:#A49D94;--gold:#B08A45;--serif:"Playfair Display","Noto Serif SC","Songti SC",Georgia,serif;--sans:"Inter","PingFang SC","Microsoft YaHei",Helvetica,Arial,sans-serif}
*{margin:0;padding:0;box-sizing:border-box}
body{background:var(--bg);color:var(--text);font-family:var(--sans);line-height:1.85;-webkit-font-smoothing:antialiased}
a{color:var(--primary-dark)}
.wrap{max-width:760px;margin:0 auto;padding:0 20px}
header.site{background:var(--surface);border-bottom:1px solid var(--border)}
header.site .wrap{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:14px 20px;max-width:1080px}
.brand{font-family:var(--serif);font-size:1.05rem;letter-spacing:.04em;color:var(--text);text-decoration:none}
.brand small{display:block;font-family:var(--sans);font-size:.68rem;letter-spacing:.16em;color:var(--muted);text-transform:uppercase}
.navlinks{display:flex;gap:1.1rem;font-size:.82rem}
.navlinks a{text-decoration:none;color:var(--text2)}
.navlinks a:hover{color:var(--primary)}
@media(max-width:600px){.navlinks{display:none}}
main{padding:2.6rem 0 3.4rem}
.crumb{font-size:.74rem;color:var(--muted);margin-bottom:1rem}
.crumb a{color:var(--muted);text-decoration:none}
h1{font-family:var(--serif);font-size:clamp(1.5rem,3.4vw,2.05rem);line-height:1.4;margin-bottom:.9rem}
.lede{font-size:1.02rem;color:var(--text2);margin-bottom:1.6rem}
h2{font-family:var(--serif);font-size:1.16rem;margin:2.2rem 0 .8rem;padding-top:.5rem;border-top:1px solid var(--border)}
h3{font-family:var(--serif);font-size:.98rem;margin:1.3rem 0 .3rem}
p{margin-bottom:1.05rem}
ul{margin:0 0 1rem 1.2rem}
li{margin-bottom:.45rem}
.cta{background:var(--primary-light);border-radius:10px;padding:1.3rem 1.2rem;margin:2.2rem 0}
.cta p{margin-bottom:.8rem;font-size:.95rem}
.btn{display:inline-block;background:var(--primary);color:#fff;text-decoration:none;padding:.7rem 1.2rem;border-radius:8px;font-size:.88rem;margin:.2rem .4rem .2rem 0}
.btn.ghost{background:transparent;color:var(--primary-dark);border:1px solid var(--primary)}
.brandline{font-size:.86rem;color:var(--text2);border-left:3px solid var(--gold);padding:.2rem 0 .2rem .9rem;margin:1.6rem 0}
footer.site{background:var(--surface);border-top:1px solid var(--border);padding:2rem 0;font-size:.78rem;color:var(--text2)}
footer.site .wrap{max-width:760px}
.disc{font-size:.72rem;color:var(--muted);line-height:1.7}
</style>
</head>
<body>
<header class="site">
  <div class="wrap">
    <a class="brand" href="/">古董圈 GUDONG<small>gudong.app · Singapore</small></a>
    <nav class="navlinks">
      <a href="/antiques">古董</a>
      <a href="/chinese-porcelain">中国瓷器</a>
      <a href="/blue-and-white">青花瓷</a>
      <a href="/jade">玉器</a>
      <a href="/collection">藏品库</a>
      <a href="/pricing">上架方案</a>
    </nav>
  </div>
</header>

<main>
  <article class="wrap">
    <p class="crumb"><a href="/">首页</a> › ${esc(h.h1.split('：')[0])}</p>
    <h1>${esc(h.h1)}</h1>
    <p class="lede">${esc(h.lede)}</p>

${sections}

    <h2>常见问题</h2>
${faqHtml}

    <div class="cta">
      <p><strong>想上手看实物，或想把自己的藏品放上来？</strong></p>
      <a class="btn" href="/collection">浏览在售藏品</a>
      <a class="btn ghost" href="/pricing">上架方案</a>
    </div>

    <h2>相关阅读</h2>
    <ul>
${linksHtml}
    </ul>

    <p class="brandline">古董圈 Gudong 是一个面向全球收藏家的古董收藏平台。</p>
  </article>
</main>

<footer class="site">
  <div class="wrap">
    <p><strong>gudong.app — 高端古董发现平台与藏家网络</strong></p>
    <p class="disc">本平台仅为古董艺术品信息展示与藏家联络目录，现阶段不参与任何买卖交易、不收取交易佣金，不对藏品真伪及交易纠纷承担法律责任。文中内容为公开知识整理与学习参考，不构成鉴定意见。买卖双方请自行鉴别与线下交割。</p>
    <p class="disc">© ${today.slice(0, 4)} gudong.app · <a href="/about">关于</a> · <a href="/insights">收藏知识</a> · <a href="/antiques">古董</a> · <a href="/chinese-porcelain">中国瓷器</a> · <a href="/blue-and-white">青花瓷</a>
      <a href="/jade">玉器</a></p>
  </div>
</footer>
</body>
</html>`;
}

let n = 0;
for (const h of HUBS) {
  const out = path.join(ROOT, h.file);
  fs.writeFileSync(out, build(h));
  n++;
  console.log(`hub -> ${h.file}  (${h.slug})`);
}

/* sitemap 追加 */
const SM = path.join(ROOT, 'api', 'sitemap.xml.js');
let sm = fs.readFileSync(SM, 'utf8');
const lines = HUBS.map((h) => `  { loc: '${h.slug}', lastmod: '${today}' },`).join('\n');
const marker = '// gd-hub:auto';
if (!sm.includes(marker)) {
  sm = sm.replace(/(\n\s*\/\/ gd-note:auto[^\n]*\n)/, `$1  ${marker}\n${lines}\n`);
} else {
  sm = sm.replace(new RegExp(`\\s*// gd-hub:auto[\\s\\S]*?(?=\\n\\s*\\/\\/ gd-note:auto|\\n\\];)`), `\n  ${marker}\n${lines}`);
}
fs.writeFileSync(SM, sm);
console.log(`sitemap: 已写入 ${HUBS.length} 条枢纽页 URL`);
console.log(`共 ${n} 页`);