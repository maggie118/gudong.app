// 批量生成 1200×630 横版分享卡（Facebook / X / WhatsApp 链接预览专用）
// 本地运行：node scripts/build-share-cards.js
// 依赖：本机 Chrome（headless 截图）；sharp 可选（用于 PNG→JPG 瘦身，缺失时保留 PNG）
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'share');
const TMP_DIR = path.join(ROOT, '.share-tmp');
const SRC = path.join(ROOT, 'data', 'listings.json');
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const W = 1200, H = 630;

function loadListings(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const items = [];
  for (const key of ['todayFinds', 'editorPicks', 'newListing']) {
    const v = data[key];
    if (!v) continue;
    (Array.isArray(v) ? v : [v]).forEach((i) => { if (i && i.item_id) items.push(i); });
  }
  const uniq = new Map();
  items.forEach((i) => { if (!uniq.has(i.item_id)) uniq.set(i.item_id, i); });
  const sellers = new Map();
  (data.sellers || []).forEach((s) => { if (s && s.seller_id) sellers.set(String(s.seller_id).trim(), s); });
  return { items: [...uniq.values()], sellers };
}

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (n) => 'S$' + Number(n).toLocaleString('en-US');

function priceText(item) {
  if (item.fixed_price) return money(item.fixed_price);
  if (item.price_min || item.price_max) {
    const lo = item.price_min ? money(item.price_min) : '';
    const hi = item.price_max ? money(item.price_max) : '';
    return lo && hi ? `${lo} – ${hi}` : (lo || hi);
  }
  return '价格面议';
}

function fileUrl(p) {
  return 'file:///' + p.replace(/\\/g, '/').replace(/ /g, '%20').replace(/#/g, '%23');
}

function page(item, sellers) {
  const imgs = String(item.img_file || '').split(/\s+/).filter(Boolean);
  const mainImg = imgs[0] || '';
  const imgAbs = path.join(ROOT, 'assets', 'images', mainImg);
  const seller = sellers.get(String(item.seller_id || '').trim()) || {};
  const badge = String(seller.founding_no || '').trim();
  const badgeHtml = badge ? `<span class="badge">创始藏家 ${esc(badge)}</span>` : '';
  const titleZh = String(item.title_zh || '').trim();
  const titleEn = String(item.title_en || '').trim();
  const dims = String(item.dimensions || '').trim().replace(/高度：|口径：|底径：/g, (m) => m.replace('：', ' '));
  const meta = [item.era_zh, item.category, dims].filter(Boolean).join(' · ');

  return `<!doctype html><html lang="zh"><head><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:${W}px;height:${H}px;background:#17140F;color:#F3ECDD;font-family:"Microsoft YaHei","Segoe UI",sans-serif;overflow:hidden}
  .bg{position:absolute;inset:0;background:radial-gradient(900px 500px at 78% 42%, #2A241C 0%, #17140F 70%)}
  .left{position:absolute;left:64px;top:56px;width:470px;bottom:88px}
  .kicker{font-size:13px;letter-spacing:.34em;color:#C9A96B}
  h1{font-size:34px;line-height:1.32;margin-top:16px;font-weight:700;letter-spacing:.01em}
  .en{font-size:14px;line-height:1.5;color:#B4A794;margin-top:14px}
  .rule{width:64px;height:1px;background:#C9A96B;margin:22px 0 16px;opacity:.8}
  .meta{font-size:14px;color:#C9A96B;letter-spacing:.02em}
  .price{position:absolute;left:0;bottom:0;font-size:26px;font-weight:700}
  .price small{display:block;font-size:11px;font-weight:400;color:#9E927F;letter-spacing:.16em;margin-top:6px}
  .photo{position:absolute;left:600px;top:36px;width:540px;height:560px;background:#211C16;border:1px solid #3A3226;overflow:hidden;display:flex;align-items:center;justify-content:center}
  .photo img{max-width:100%;max-height:100%;width:auto;height:auto;display:block}
  .foot{position:absolute;left:64px;right:560px;bottom:18px;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#9E927F;letter-spacing:.06em}
  .badge{border:1px solid #C9A96B;color:#D8BC85;padding:4px 10px;border-radius:999px;font-size:11px;letter-spacing:.08em}
  </style></head><body>
  <div class="bg"></div>
  <div class="left">
    <div class="kicker">GUDONG · SINGAPORE</div>
    <h1>${esc(titleZh)}</h1>
    <div class="en">${esc(titleEn)}</div>
    <div class="rule"></div>
    <div class="meta">${esc(meta)}</div>
    <div class="price">${esc(priceText(item))}<small>藏家直供 · 零佣金</small></div>
  </div>
  <div class="photo"><img src="${fileUrl(imgAbs)}"></div>
  <div class="foot"><span>gudong.app · 古董圈</span><span>${badgeHtml}</span></div>
  </body></html>`;
}

async function main() {
  const { items, sellers } = loadListings(SRC);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });
  let sharp = null;
  try { sharp = require(process.env.SHARP_PATH || 'sharp'); } catch { /* 无 sharp 就保留 PNG */ }
  let done = 0; const skipped = [];
  for (const item of items) {
    const id = String(item.item_id).trim();
    const imgs = String(item.img_file || '').split(/\s+/).filter(Boolean);
    if (!imgs.length) { skipped.push(id + ': 无图'); continue; }
    if (!fs.existsSync(path.join(ROOT, 'assets', 'images', imgs[0]))) { skipped.push(id + ': 主图文件缺失'); continue; }
    const htmlFile = path.join(TMP_DIR, id + '.html');
    fs.writeFileSync(htmlFile, page(item, sellers), 'utf8');
    const png = path.join(TMP_DIR, id + '.png');
    execFileSync(CHROME, [
      '--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--hide-scrollbars',
      `--window-size=${W},${H}`, `--screenshot=${png}`, fileUrl(htmlFile),
    ], { stdio: 'ignore' });
    if (sharp) {
      await sharp(png).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(OUT_DIR, id + '.jpg'));
    } else {
      fs.copyFileSync(png, path.join(OUT_DIR, id + '.png'));
    }
    done += 1;
  }
  console.log(`build-share-cards: ${done} 张已生成${sharp ? '（JPG）' : '（PNG）'}${skipped.length ? '\nSKIP: ' + skipped.join(' ; ') : ''}`);
}

main();
