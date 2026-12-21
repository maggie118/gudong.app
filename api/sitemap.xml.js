// /api/sitemap.xml.js
// Dynamic sitemap — static pages hardcoded, /items/ pulled from the SSG snapshot.
// Route: vercel.json rewrites /sitemap.xml -> /api/sitemap.xml
//
// v2 (2026-11-01, snapshot-first):
//  - No longer calls Airtable. Items are read from the static data/listings.json
//    that refresh-listings.js generates at build time, so sitemap generation is
//    always 0-cost and never 504s on a dead Airtable.
//  - lastmod updated for the launch-ready content refresh.
import fs from 'fs';
import path from 'path';

const SITE = 'https://www.gudong.app';
const LAUNCH = '2026-11-01';

// 分批上线的 insights 文章 lastmod（未列出的走 LAUNCH）
const RECENT_LAST_MOD = {
  'nyonya-silver-value-singapore': '2026-12-07',
  'bencharong-authenticity-thailand': '2026-12-07',
  'sell-inherited-chinese-porcelain-uk': '2026-12-07',
  'singapore-porcelain-white-bloom': '2026-12-14',
  'burmese-mandalay-lacquerware': '2026-12-14',
  'us-estate-sale-chinese-porcelain': '2026-12-14',
  'singapore-yuan-shikai-value-2026': '2026-12-21',
  'malaysia-pewter-antique-authenticity': '2026-12-21',
  'france-regional-auction-chinese-antiques': '2026-12-21',
};

// ---------- Static pages (no data dependency) ----------
// lastmod format: YYYY-MM-DD.
const STATIC = [
  { loc: '/',                       lastmod: LAUNCH },
  { loc: '/about',                  lastmod: LAUNCH },
  { loc: '/collection',             lastmod: '2026-12-07' },
  { loc: '/insights',                lastmod: '2026-12-07' },
  { loc: '/pricing', lastmod: '2026-12-07' },
  { loc: '/privacy',                lastmod: LAUNCH },
  { loc: '/terms',                  lastmod: LAUNCH },
  { loc: '/sellers/',                lastmod: LAUNCH },
  { loc: '/tools/',                 lastmod: LAUNCH },
  // Collector utility tools
  { loc: '/tools/era-lookup',        lastmod: LAUNCH },
  { loc: '/tools/porcelain-marks', lastmod: '2026-12-07' },
  { loc: '/tools/ganzhi',            lastmod: LAUNCH },
  { loc: '/tools/year-since',        lastmod: LAUNCH },
  { loc: '/tools/checklist',         lastmod: LAUNCH },
  { loc: '/tools/contract',          lastmod: LAUNCH },
  // Categories
  { loc: '/categories/bronze',     lastmod: LAUNCH },
  { loc: '/categories/coins',       lastmod: LAUNCH },
  { loc: '/categories/jade',         lastmod: LAUNCH },
  { loc: '/categories/misc',        lastmod: LAUNCH },
  { loc: '/categories/paintings',   lastmod: LAUNCH },
  { loc: '/categories/porcelain',   lastmod: LAUNCH },
  // Legacy / orphan gallery page (not in listings.json sellers)
  { loc: '/sellers/seller-lim-ck',  lastmod: LAUNCH },
  // Insights articles (static slugs)
  ...[
    'amber-baked-vs-natural','ancient-jade-stains','antique-shipping','antique-terms-glossary','auction-house-watch',
    'bamboo-ivory-cracks','bronze-age-copper','bronze-censer-patina','bronze-patina-soil',
    'burial-climate-north-south','canton-thirteen-hongs','coin-aging-tricks','coin-casting-dating',
    'coin-cleaning','coin-patina-types','conservator-questions','first-collection',
    'furniture-joinery-dating','furniture-patina','glaze-crackle-basics','grand-canal-porcelain',
    'hetian-seeds-vs-mountain','how-to-brief-a-sourcing','how-to-negotiate','how-to-store-collection','how-to-value-antique-singapore',
    'jade-buyer-pitfalls','jade-road-hetian','jade-tool-marks','jadeite-abc',
    'jingdezhen-geography','late-qing-outflow','malacca-strait-antiques','maritime-silk-road-ports',
    'metal-jade-cleaning','ming-furniture-minimalism','ming-porcelain-dating','nyonya-ware',
    'painting-mold-rescue','painting-mounting','painting-prints-vs-hand','painting-seals-signatures',
    'porcelain-aging-tricks','porcelain-crack-repair','porcelain-marks','provenance-basics',
    'qing-porcelain-dating','qing-three-reigns-porcelain','qinghua-cobalt','quanzhou-yuan-blue',
    'republic-antique-fakes','republic-porcelain-dating','restoration-process','silver-dollar-edges',
    'silver-patina','singapore-antique-export-cites','singapore-chinese-antiques','singapore-coin-market','singapore-dealers-history',
    'singapore-flea-market-map','singapore-jade-market','singapore-painting-market','singapore-porcelain-market',
    'song-five-kilns','storage-mistakes','sumali-cobalt-origin','sumali-cobalt-zhenghe',
    'tang-ceramics-trade','what-is-jianlou','woodware-oil-damage','xuande-censer-legacy',
    'yangtze-kilns','zhushan-eight-friends',
    // 2026-11-26 第二批长尾文章
    'singapore-where-to-buy-antiques','nyonya-porcelain-collecting','southeast-asia-trade-ceramics',
    'selling-antiques-in-singapore','antique-customs-gst-singapore','family-provenance-record',
    'singapore-humidity-art-storage','nanyang-collectors-legends','song-yuan-monochrome-appeal',
    'first-1000-budget-antiques',
    // 2026-11-27 第三批长尾文章
    'ming-qing-small-porcelain-price-bands','judging-porcelain-from-photos','seals-collecting-guide',
    // 2026-11-29 第四批长尾文章
    'yixing-teapot-singapore','peranakan-silver-collecting','porcelain-shards-value',
    // 2026-11-30 第五批长尾文章（新加坡/东南亚/欧美）
    'hongmu-table-value-singapore','chu-dau-vs-jingdezhen','chinese-export-porcelain-europe',
    // 2026-12-07 第六批长尾文章（新加坡/东南亚·泰国/欧美·英国）
    'nyonya-silver-value-singapore','bencharong-authenticity-thailand','sell-inherited-chinese-porcelain-uk',
    // 2026-12-14 第七批长尾文章（新加坡/东南亚·缅甸/欧美·美国）
    'singapore-porcelain-white-bloom','burmese-mandalay-lacquerware','us-estate-sale-chinese-porcelain',
    // 2026-12-21 第八批长尾文章（新加坡/东南亚·马来西亚/欧美·法国）
    'singapore-yuan-shikai-value-2026','malaysia-pewter-antique-authenticity','france-regional-auction-chinese-antiques',
  ].map(slug => ({ loc: `/insights/${slug}`, lastmod: RECENT_LAST_MOD[slug] || LAUNCH })),
  // 2026-12-06 辨伪笔记（配合 Facebook 讨论帖，承接站外流量）
  // gd-note:auto —— 由 scripts/build-item-note.js 自动追加，勿手改此段
  // gd-hub:auto
  { loc: '/antiques', lastmod: '2026-12-06' },
  { loc: '/chinese-porcelain', lastmod: '2026-12-06' },
  { loc: '/blue-and-white', lastmod: '2026-12-06' },
  { loc: '/jade', lastmod: '2026-12-06' },
];

// ---------- Read the SSG snapshot for live item URLs ----------
// 定位 data/listings.json 所在目录。关键约束：Vercel 会把本函数打包成 CJS 运行
// （package.json 无 "type":"module"），此时 import.meta 是 ESM 专属语法，会被
// 当成 SyntaxError 导致整个函数加载失败(500)——绝不能用 import.meta.url。
// 正确做法：优先用 Vercel CJS 运行时提供的 __dirname，原生 ESM 下退回 process.cwd()。
function snapshotDir() {
  if (typeof __dirname !== 'undefined') return __dirname;
  return process.cwd();
}
function readSnapshot() {
  const here = snapshotDir();
  const candidates = [
    path.join(process.cwd(), 'data', 'listings.json'),
    path.join(here, '..', 'data', 'listings.json'),
    path.join(here, 'data', 'listings.json'),
    'data/listings.json',
    './data/listings.json',
  ];
  for (const p of candidates) {
    try {
      const j = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (j && Array.isArray(j.newListing)) return { ok: true, data: j };
    } catch (e) { /* try next */ }
  }
  return { ok: false };
}

function toDateStr(v) {
  if (!v) return '';
  return String(v).slice(0, 10);
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function buildXml(staticUrls, items, sellers) {
  const parts = ['<?xml version="1.0" encoding="UTF-8"?>'];
  parts.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">');
  const seen = new Set();
  for (const u of staticUrls) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    parts.push(`  <url>`);
    parts.push(`    <loc>${esc(SITE + u.loc)}</loc>`);
    if (u.lastmod) parts.push(`    <lastmod>${esc(u.lastmod)}</lastmod>`);
    parts.push(`  </url>`);
  }
  for (const s of sellers) {
    if (seen.has(s.loc)) continue;
    seen.add(s.loc);
    parts.push(`  <url>`);
    parts.push(`    <loc>${esc(SITE + s.loc)}</loc>`);
    if (s.lastmod) parts.push(`    <lastmod>${esc(s.lastmod)}</lastmod>`);
    parts.push(`  </url>`);
  }
  for (const it of items) {
    parts.push(`  <url>`);
    // 优先用预渲染的 /items/<id>（有独立 title、canonical、JSON-LD，Google 能直接收录）。
    // /item?id=<id> 是 SPA 兜底路由，它的 canonical 会指向另一个地址，放进 sitemap 只会在
    // Search Console 里换来「网页会自动重定向 / 重复网页，未编入索引」，所以仅用于没有预渲染
    // 页面的新条目（例如刚上架、图片还没处理完的）。
    parts.push(`    <loc>${esc(SITE + '/items/' + encodeURIComponent(it.item_id))}</loc>`);
    if (it.lastmod) parts.push(`    <lastmod>${esc(it.lastmod)}</lastmod>`);
    for (const img of (it.images || [])) {
      parts.push(`    <image:image>`);
      parts.push(`      <image:loc>${esc(img)}</image:loc>`);
      parts.push(`    </image:image>`);
    }
    parts.push(`  </url>`);
  }
  parts.push('</urlset>');
  return parts.join('\n');
}

export default function handler(req, res) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const snap = readSnapshot();
  const items = (snap.ok && Array.isArray(snap.data.newListing))
    ? snap.data.newListing
        .map(it => ({
          item_id: String(it.item_id || ''),
          lastmod: toDateStr(it.listed_at || it._createdTime || ''),
          // build-item-pages.js 只给有图的条目生成页面，这里用同一条判据
          prerendered: !!String(it.img_file || '').trim(),
          images: String(it.img_file || '').trim().split(/\s+/).filter(Boolean).slice(0, 4)
            .map(f => SITE + '/assets/images/' + f.split('/').map(encodeURIComponent).join('/'))
        }))
        .filter(it => it.item_id)
    : [];

  // 卖家（专属藏馆）：从 SSG 快照 data/listings.json.sellers 自动生成，
  // 只收录真正建馆的卖家（gallery=TRUE，与 build-sellers.js 建页判据一致），
  // 否则 page_url 指向的藏馆页并不存在，sitemap 里会出现 404。
  const sellers = (snap.ok && Array.isArray(snap.data.sellers))
    ? snap.data.sellers
        .filter(s => s && s.seller_id && (s.gallery === true || s.gallery === 'true' || s.gallery === 1))
        .map(s => {
          // page_url 在 Airtable 里可能存为相对路径（如 "../sellers/seller-xxx"）。
          // 统一规范为绝对路由：去 "../"、去 .html、去末尾斜杠，缺 "/" 前缀则补上。
          const raw = String(s.page_url || '').trim().replace(/^\.\.\//, '');
          const clean = raw.replace(/\.html$/, '').replace(/\/+$/g, '');
          const loc = (clean.startsWith('/') ? clean : '/' + clean)
            || `/sellers/seller-${slugify(s.seller_id)}-antiques`;
          return { loc, lastmod: toDateStr(s.since_year ? `${s.since_year}-01-01` : '') || LAUNCH };
        })
        .filter(s => s.loc.startsWith('/sellers/'))
    : [];

  const xml = buildXml(STATIC, items, sellers);
  res.status(200).send(xml);
}

function slugify(id) {
  return String(id == null ? '' : id).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
