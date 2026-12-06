#!/usr/bin/env node
/**
 * 把「藏品笔记」回链注入到静态藏品页 items/<id>.html
 *
 * 为什么单独成一个脚本：build-item-pages.js --force 每次构建都会用模板重生成 items/*.html，
 * 直接手改页面会被覆盖。所以回链必须放在构建链里、在页面生成之后执行。
 *
 * 数据源：content/item-notes.json（由 scripts/build-item-note.js 写入）
 * 幂等：同一条藏品重复执行只保留一个回链区块。
 *
 * 用法（不传参数 = 全部）：node scripts/inject-item-note-links.js [item_id]
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const REGISTRY = path.join(ROOT, 'content', 'item-notes.json');
const ITEMS_DIR = path.join(ROOT, 'items');

const S = '<!-- gd-note-link:start -->';
const E = '<!-- gd-note-link:end -->';

const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function block(entry) {
  return `${S}
    <div class="gd-note-link" style="max-width:760px;margin:2.4rem auto 0;padding:1.1rem 1.2rem;background:#F1E8DF;border-radius:10px;font-size:.92rem;line-height:1.8;">
      <strong>延伸阅读 · 辨伪笔记</strong><br>
      <a href="/insights/${esc(entry.slug)}">${esc(entry.title_zh || entry.slug)}：怎么看这件东西</a> — 三个观察点与藏品页的处理方式。
    </div>
    ${E}`;
}

function inject(ids) {
  if (!fs.existsSync(REGISTRY)) return { updated: 0, skipped: 0 };
  const reg = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
  const targets = ids && ids.length ? ids : Object.keys(reg);
  let updated = 0;
  let skipped = 0;

  for (const id of targets) {
    const entry = reg[id];
    if (!entry || !entry.slug) { skipped++; continue; }
    const file = path.join(ITEMS_DIR, `${id}.html`);
    if (!fs.existsSync(file)) { skipped++; continue; }

    let html = fs.readFileSync(file, 'utf8');
    const blk = block(entry);

    if (html.includes(S)) {
      html = html.replace(new RegExp(`${S}[\\s\\S]*?${E}`), blk);
    } else if (html.includes('</main>')) {
      html = html.replace('</main>', `${blk}\n</main>`);
    } else {
      skipped++;
      continue;
    }
    fs.writeFileSync(file, html);
    updated++;
  }
  return { updated, skipped };
}

module.exports = inject;

if (require.main === module) {
  const ids = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const r = inject(ids);
  console.log(`inject-item-note-links: ${r.updated} updated, ${r.skipped} skipped`);
}