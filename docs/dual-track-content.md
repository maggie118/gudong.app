> **状态：已停用（2026-12-06）。** 用户口径：Facebook 公共主页发出的内容不再镜像成站内笔记；已有两篇（item-limck-01、item-limck-04）已下架并 301 到各自藏品页。本文件保留作为方法记录，不再执行。

# 双轨内容模板：FB 发讨论 · 站内发长文 · 两边互链

一句话：**Facebook 负责传播，gudong.app 负责被搜到。** 因为 Facebook 的帖子页带 `noindex`，无论多公开都不会进 Google 索引；能被收录的只能是自有域名上的页面。所以每发一条藏品讨论帖，都要有一条同主题的站内长文接住流量。

## 一条命令产出什么

```bash
node scripts/build-item-note.js --item item-limck-01 --slug four-arm-guanyin-bronze-note
# 或 npm run note:new -- --item item-limck-01
```

| 产物 | 说明 |
|---|---|
| `insights/<slug>.html` | 站内长文。服务端直出、H1/H2/H3 分层、图片带 alt、双语小结、JSON-LD 只含 `Article` + `about: Thing`（**不含 Product**，避免 Search Console 的 `offers` 严重问题） |
| `insights.html` | 自动插入「收藏知识」列表条目，前端渲染首页卡片 |
| `api/sitemap.xml.js` | 在 `// gd-note:auto` 段落自动追加 URL + lastmod |
| `items/<id>.html` | 藏品页插入「延伸阅读 · 辨伪笔记」回链（幂等） |
| `item.html` | 前端读 `data/item-notes.json` 渲染回链，覆盖 `/items/:id` 重写路由的情况 |
| `social/fb/<slug>.md` | FB 讨论帖文案：钩子 + 三个观察点 + A/B/C 选项 + 带 UTM 的站内链接 + 英文版 + 发布后动作 |
| `data/item-notes.json` | 注册表：藏品 ID ↔ 笔记 ↔ FB 帖 permalink |

事实（尺寸、重量、价格、藏家、图片、年代字段）全部来自 `data/listings.json`，不手抄。观察点由品类模板给出：

- 铜器 → 锈 / 铸造 / 造型语言
- 瓷器 → 胎 / 釉 / 画工与款识
- 玉器 → 玉质 / 刀工 / 沁与包浆
- 钱币 → 版别 / 包浆 / 重量
- 书画 → 纸绢 / 笔墨 / 款印
- 造像（标题含观音/佛/菩萨/造像等，自动识别）→ 铜质与皮壳 / 铸造与錾刻 / 开脸比例
- 其它 → 材质工艺 / 老化痕迹 / 标准器

## 标准流程

1. **生成**：`node scripts/build-item-note.js --item <id> --slug <英文短slug>`
2. **补一句人话**：打开 `insights/<slug>.html`，在「我们的处理方式」里按实物写一句你自己的判断（模板文字本身可发布）。
3. **发 FB**：复制 `social/fb/<slug>.md` 的「正文（直接复制）」到「古董圈 gudong.app」**企业公共主页**（不用个人号）。配图用草稿里列出的 3 张。
4. **回填 permalink**：
   ```bash
   node scripts/build-item-note.js --item <id> --slug <slug> --fb <FB 帖子链接> --force
   ```
   文章里的「去看这帖的评论区」就会指向真实帖子。
5. **上线**：`git add -A && git commit -m "content: <slug>" && git push`。Vercel 直接发布静态文件。
6. **GSC**：对 `https://www.gudong.app/insights/<slug>` 请求一次收录（每周 10–15 条额度内，先给带 FB 流量的页）。

## 为什么回链要单独一个脚本

`build-item-pages.js --force` 每次都会用模板重生成 `items/*.html`，任何手写进页面的内容都会丢。所以回链由 `scripts/inject-item-note-links.js` 在页面生成之后注入，并且已挂在 `npm run build` 的链条里（`build-item-pages.js --force` 之后、`normalize-founder-seats.js` 之前）。单独跑：

```bash
node scripts/inject-item-note-links.js            # 全部
node scripts/inject-item-note-links.js item-limck-01   # 单条
```

## 已上线的样板

- 藏品 `item-limck-04` 东山文化款青铜立人 ↔ 笔记 `/insights/dongson-bronze-figure-authenticity` ↔ FB 帖 `122106622119564639`
- 藏品 `item-limck-01` 四臂观音造像 ↔ 笔记 `/insights/four-arm-guanyin-bronze-note`（FB 帖待发）

## 边界

- 不写年代结论。年代栏有值写成「藏家自述」，空着就写"只写风格来源"。
- 不写价格以外的商业承诺；平台不经手交易、不抽佣的表述保持全站一致。
- 结构化数据只放 `Article` / `FAQPage` / `about: Thing`。带价格的商品页若要做 Product 富媒体，必须同时给 `offers`（price、priceCurrency、availability），否则又会被判严重问题。