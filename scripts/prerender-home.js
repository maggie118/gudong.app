#!/usr/bin/env node
/**
 * 首页静态预渲染
 * 目的：把「今日发现」「近期释出」的真实藏品直接写进 index.html，
 * 让不执行 JS 的爬虫 / AI 抓取器也能看到藏品名称、图片、价格，而不是空的容器。
 * 页面加载后前端脚本仍会重新渲染并接管交互，这里只是首屏兜底内容。
 * 幂等：每次构建覆盖写，重复执行结果一致。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data', 'listings.json');
const INDEX = path.join(ROOT, 'index.html');

const esc = (v) =>
  String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const catKey = (c) => {
  const v = String(c || '').toLowerCase();
  if (/瓷|porcelain|ceram/.test(v)) return 'porcelain';
  if (/玉|jade/.test(v)) return 'jade';
  if (/铜|bronze/.test(v)) return 'bronze';
  if (/币|钱|coin|numis/.test(v)) return 'coins';
  if (/画|书|paint|callig/.test(v)) return 'paintings';
  return 'misc';
};

const price = (f) => {
  const n = Number(String(f.fixed_price == null ? '' : f.fixed_price).replace(/[^0-9.]/g, ''));
  if (!n) return { enquiry: true };
  return { text: 'S$' + n.toLocaleString('en-SG'), enquiry: false };
};

const img = (f) => {
  const file = String(f.img_file || '').trim().split(/\s+/)[0];
  if (!file) return 'assets/images/placeholder.jpg';
  return 'assets/images/' + file.replace(/^\/+/, '');
};

function itemCard(f) {
  const p = price(f);
  const priceHtml = p.enquiry
    ? '<div class="item-price"><span class="price-main price-main--enquiry"><span class="zh">私聊询价 →</span><span class="en">Enquire →</span></span></div>'
    : `<div class="item-price"><span class="price-main zh">${esc(p.text)}</span><span class="price-main en">${esc(p.text)}</span></div>`;
  const kw = [f.title_zh, f.title_en, f.era_zh, f.era_en, f.category].filter(Boolean).join(' ');
  return `
                  <a href="/items/${encodeURIComponent(f.item_id)}" class="item-card" data-cat="${catKey(f.category)}" data-keywords="${esc(kw)}" aria-label="${esc(f.title_zh || f.title_en)}">
                    <div class="item-image">
                      <img src="${img(f)}" alt="${esc(f.title_zh)} ${esc(f.title_en)} - Chinese antiques Singapore" loading="lazy" decoding="async">
                    </div>
                    <div class="item-info">
                      <div class="item-title zh">${esc(f.title_zh || f.title_en)}</div>
                      <div class="item-title en">${esc(f.title_en || f.title_zh)}</div>
                      ${priceHtml}
                    </div>
                  </a>`;
}

function findsCard(f) {
  const p = price(f);
  const priceHtml = p.enquiry
    ? '<div class="finds-price"><span class="price-main price-main--enquiry"><span class="zh">私聊询价 →</span><span class="en">Enquire →</span></span></div>'
    : `<div class="finds-price"><span class="price-main zh">${esc(p.text)}</span><span class="price-main en">${esc(p.text)}</span></div>`;
  const reasonZh = f.reason_zh || f.reason || '';
  const reasonEn = f.reason_en || reasonZh;
  const reasonHtml = reasonZh || reasonEn
    ? `<div class="finds-reason zh">${esc(reasonZh || reasonEn)}</div><div class="finds-reason en">${esc(reasonEn)}</div>`
    : '';
  return `
                <a href="items/${esc(f.item_id)}" class="finds-card ${f.is_today_finds ? 'finds-card--promoted' : 'finds-card--organic'}" data-cat="${catKey(f.category)}">
                  <div class="finds-image">
                    <img src="${img(f)}" alt="${esc(f.title_zh)} ${esc(f.title_en)} - Chinese antiques Singapore" loading="lazy" decoding="async">
                  </div>
                  <div class="finds-title zh">${esc(f.title_zh)}</div><div class="finds-title en">${esc(f.title_en)}</div>
                  ${priceHtml}
                  ${reasonHtml}
                </a>`;
}

const raw = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const all = (raw.newListing || []).filter((f) => f && f.item_id);
const byDate = all.slice().sort((a, b) => String(b.listed_at || '').localeCompare(String(a.listed_at || '')));

const finds = (raw.todayFinds && raw.todayFinds.length ? raw.todayFinds : byDate).slice(0, 4);
const recent = byDate.slice(0, 6);

// 统计
const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const todayStr = iso(today);
const weekAgo = iso(new Date(today.getTime() - 6 * 86400000));
const statToday = all.filter((f) => String(f.listed_at || '').slice(0, 10) === todayStr).length;
const statWeek = all.filter((f) => String(f.listed_at || '').slice(0, 10) >= weekAgo).length;
const statTotal = all.length;
const statSellers = new Set(all.map((f) => f.seller_id).filter(Boolean)).size;

let html = fs.readFileSync(INDEX, 'utf8');
const before = html;

html = html.replace(/(<div class="finds-grid" id="todayFindsGrid">)[\s\S]*?(<\/div>\s*<div class="finds-more">)/, (m, a, b) => `${a}${finds.map(findsCard).join('')}\n            ${b}`);
html = html.replace(/(<div class="goods-list" id="itemList">)[\s\S]*?(<\/div>\s*<div id="noResult")/, (m, a, b) => `${a}${recent.map(itemCard).join('')}\n            ${b}`);

html = html.replace(/<div class="intel-stats" id="intelStats"[^>]*>/, '<div class="intel-stats" id="intelStats" data-prerendered="1">');
html = html.replace(/(<b id="statToday">)[^<]*(<\/b>)/, (m, a, b) => `${a}${statToday}${b}`);
html = html.replace(/(<b id="statWeek">)[^<]*(<\/b>)/, (m, a, b) => `${a}${statWeek}${b}`);
html = html.replace(/(<b id="statTotal">)[^<]*(<\/b>)/, (m, a, b) => `${a}${statTotal}${b}`);
html = html.replace(/(<b id="statSellersLive">)[^<]*(<\/b>)/, (m, a, b) => `${a}${statSellers}${b}`);

if (html === before) {
  console.log('prerender-home: no change');
} else {
  fs.writeFileSync(INDEX, html);
  console.log(`prerender-home: today ${finds.length} / recent ${recent.length} / live ${statTotal} / sellers ${statSellers}`);
}

/* ---------- collection.html：把全部藏品写成「可见」的静态卡片 ----------
 * 2026-12-06：以前是把清单塞进一个视觉隐藏的 div 给爬虫看，容易被判定为隐藏文本；
 * 现在直接渲染成和 JS 一模一样的卡片，爬虫与用户看到的是同一份内容。
 * 前端 gudong-data.js 加载成功后会原样重渲染，失败则保留这份静态兜底。
 */
function colCard(f) {
  const p = price(f);
  const priceStr = p.enquiry ? '私聊询价' : p.text;
  const priceEn = p.enquiry ? 'Enquire' : p.text;
  return `
              <a href="/items/${encodeURIComponent(f.item_id)}" class="item-card" data-cat="${catKey(f.category)}">
                <div class="item-image">
                  <img src="${img(f)}" alt="${esc(f.title_zh)} ${esc(f.title_en)} - Chinese antiques Singapore" loading="lazy" decoding="async">
                </div>
                <div class="item-body">
                  <div class="item-title zh">${esc(f.title_zh || f.title_en)}</div>
                  <div class="item-title en">${esc(f.title_en || f.title_zh)}</div>
                  <div class="item-meta zh">${esc(f.era_zh || '年代待考')} · ${esc(f.category || '')}</div>
                  <div class="item-meta en">${esc(f.category || '')} · ${esc(f.era_en || f.era_zh || '')}</div>
                  <div class="item-cta zh">${esc(priceStr)}</div>
                  <div class="item-cta en">${esc(priceEn)}</div>
                </div>
              </a>`;
}

const COL = path.join(ROOT, 'collection.html');
const CS = '<!-- gd-cards:start -->';
const CE = '<!-- gd-cards:end -->';
const OLD_START = '<!-- gd-static-list:start -->';
const OLD_END = '<!-- gd-static-list:end -->';
const cardsHtml = `${CS}${byDate.map(colCard).join('')}${CE}`;

let col = fs.readFileSync(COL, 'utf8');
const colBefore = col;

// 清掉旧版隐藏清单
if (col.includes(OLD_START) && col.includes(OLD_END)) {
  col = col.replace(new RegExp('\\s*' + OLD_START + '[\\s\\S]*?' + OLD_END), '');
}

if (col.includes(CS) && col.includes(CE)) {
  col = col.replace(new RegExp(CS + '[\\s\\S]*?' + CE), () => cardsHtml);
} else if (col.includes('<div class="col-grid" id="allItemsGrid"></div>')) {
  col = col.replace('<div class="col-grid" id="allItemsGrid"></div>', `<div class="col-grid" id="allItemsGrid">${cardsHtml}</div>`);
} else {
  // 兜底：往空网格标签里塞
  col = col.replace(/<div class="col-grid" id="allItemsGrid">([\s\S]*?)<\/div>/, (m, inner) => `<div class="col-grid" id="allItemsGrid">${cardsHtml}</div>`);
}

if (col !== colBefore) {
  fs.writeFileSync(COL, col);
  console.log(`prerender-home: collection static cards ${byDate.length} items`);
} else {
  console.log('prerender-home: collection no change');
}