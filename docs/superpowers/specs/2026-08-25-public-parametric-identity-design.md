# 前台视觉重塑：活印章 · 生成式身份

- 日期：2026-08-25
- 状态：已确认（方向由决策页锁定 challenger-parametric；母色系=群青藏蓝；重绘=自动+访客控件）
- 范围：`/u/[username]` 访客前台视觉重塑；后台仅 token 级一致性（功能不动）
- 设计权威：本文件 + PRODUCT.md；构建期监督与完成评审依据本规格

## 方向契约 Direction Contract

- **THESIS** 站点像一枚随内容每次落笔都会微调的姓名印：同一枚印记，随最新内容与时间重绘几度，成为全场调色与节律的唯一源头。拒绝「固定 logo + 固定强调色 + 卡片网格」的模板默认。
- **OWN-WORLD** 纸墨双态恒定（亮=暖白纸+近墨文字，暗=深墨+暖白文字，无纯黑纯白）；**单一强调色派生自内容种子**，锁定在群青藏蓝母色系内小幅波动，全场使用；一枚派生「回音」弱化色用于图形线与浅层；标记=生成式印章（姓名首字为底，边框/经纬/墨色由种子派生）；UI 排印用中性几何 sans + 稳健 CJK 栈，日期/统计数据用等宽数字；版式用排检线与抽屉标签（来自被拒挑战者的捐赠纪律），忌处处盒子卡片。
- **STORY** 访客在几秒内知道“这是谁、为什么值得读”：一枚特别的印、一句落款、一眼可读的文章目录；翻开是一页舒适的阅读页面。每一次再访，调色与节律都被悄悄微调几度——“活”成为可回访的记忆点。
- **FIRST VIEWPORT** 首屏：生成式印章 + 姓名大字 + 一行落款（bio）+ 「阅读最新」强调下划线 CTA；下方是最近文章的**排检目录式列表**（时间轴排检线，非 6 卡盒子）。印章 hover 重绘；区块入场与渐显由同一枚种子派生（deterministic），reduced-motion 全静态。
- **FORM** 参数化生成身份（生成式印章×书卷排检），来自 catalog challenger `generative-parametric-identity`（competitive）。签名交互：页脚「再生成印记」控件 + 每次访问自动微调。
- **FINISH** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## 设计决策

### 母色系：群青藏蓝（ultramarine）
- 母色 ~hue 228，种子在其 ±4° 内波动（220–236），快速变化被夹紧以保辨识度。
- 亮色（light）：
  - `--background`: warm paper `246 245 241`（#f6f5f1）
  - `--foreground`: near-ink `27 26 23`（#1b1a17）
  - `--card`: `250 249 246`；`--card-foreground`: ink
  - `--accent`(primary): ultramarine `45 74 221`（#2d4add）
  - `--accent-echo`: 弱化回音（indigo tint）`221 228 255`（#dde4ff）
  - `--rule`: hairline `226 224 218`（#e2e0da）
  - `--muted`: `240 239 234`；`--muted-foreground`: `112 110 104`
- 暗色（dark）：
  - `--background`: deep ink `16 16 20`（#101014）
  - `--foreground`: warm paper `239 238 244`（#efeff4）
  - `--card`: `22 22 27`
  - `--accent`: brighter ultramarine `124 148 255`（#7c94ff）
  - `--accent-echo`: `37 48 112`
  - `--rule`: `44 44 51`
  - `--muted`: `28 28 34`；`--muted-foreground`: `156 155 163`
- 强调色全场一致锁定：active 链接、按钮、印章、分隔强调、焦点环、选区、滚动条 hover。
- `--seed-hue`、`--seed-accent-rgb`、`--seed-accent-echo-rgb` 由种子派生并写入作用域（site 包装 div），Root 兜底默认静态肤色。后台无种子 → 用 Root 兜底。

### 生成式印章（living-seal）
- `src/lib/seed.ts`：FNV-1a 哈希 `username + latestPublishedAt(ISO)` → 整数 seed。SSR 在 site 布局计算，保证首帧一致；reduced 状态下仅一个静态帧。
- `src/components/brand/living-seal.tsx`（"use client"）：SVG 印章，方形，含：
  - 外框：圆角方框，线宽由 seed 派生（2–4px），一角被“切角”（如盖章时不齐）；
  - 内部经纬：以 seed 派生的 N 条放射/栅格线，角度与粗细随 seed；
  - 中央：姓名首字（`user.name.charAt(0)`），字形稳、墨色=强调色；
  - 动效：载入时“盖章”压下（印章弹入 + 轻微 scale in）；hover 时经纬微动；idle 呼吸（opacity/scale 脉动，低强度）；reduced-motion → 静态帧。
- 重新生成：密封种子 revision（`seed ^= revision`）。自动：页面载入 / 内容更新产生新 seed。控件：页脚 `ReseedButton`（"再生成一枚印"）点击后本地产生新 seed 的 revision，更新作用域 CSS 变量并重绘印章；同步将 revision 存 sessionStorage 以在站点内保持一致。

### 排印
- UI sans（CJK 稳健栈）：保留 incumben 的系统栈，微调权重与字距；正文默认 16px/1.8。
- Display：姓名与文章标题用 `tracking-tight`，较大字号用更重的权重而不是加粗堆叠。
- Mono：日期与统计数据（等宽数字，`font-variant-numeric: tabular-nums`）。
- 正文排版（.prose-custom）：重做——段落留白、h2 边界、代码块（纸墨风格）、表格、引用；行高 1.8，段距 fix。
- 不引入 Web Font（中文重、性能差），用系统字族 + 语言属性。

### 动效语法（MOTION：8/10）
- 依赖：新增 `motion`(framer 系) 包，client-leaf 隔离。
- 入场：印章盖章、区块 reveal（stagger 由 seed 派生，deterministic per seed）、CTA 下划线滑动。
- 交互：触觉按压（`scale 0.98`）、hover 由强调色回音填充、磁吸仅用于印章 hover。
- 只动 transform/opacity；无 window scroll 监听；reduced-motion 全部降为静态帧。
- “动态效果全部加上” → 每个区块都有动机明确的入场，但克制、读过即静。

### 布局系统
- 首页：印章+姓名+bio+CTA 首屏 → 最近文章排检列表（日期|标题|摘要|标签，hairline 分隔）→ 分页。
- 博客详情：阅读排版为主，桌面端右侧/上方 TOC 锚点，顶部阅读进度条，底部上一篇/下一篇+标签+浏览量+Giscus。
- 归档：年月时间线（排检线）。分类/标签：索引式列表/云的变体。杂谈/说说/项目/友链/关于/搜索：各自成系统但仍同一语法（hairlines、抽屉标签、印章水印）。
- 目录页 `/`（博主们）：保持功能，重排为名录式。
- Header：印章+姓名（左），抽屉标签导航（单一强调色 active 线，非 pills）。
- Footer：bio 落款式 + 社交 + 再生成控件 + seed 读数。
- 移动端：单列、抽屉式导航重排。

### 组件清单（改动）
- 重写 tokens：`src/app/globals.css`
- 新建：`src/lib/seed.ts`、`src/components/brand/living-seal.tsx`、`src/components/brand/reseed-button.tsx`、`src/components/public/site-identity-provider.tsx`（seed hooks + CSS 变量注入）、`src/components/public/directory-list.tsx`（排检目录）
- 改：`Header`、`Footer`、`MobileNav`、`HeaderNav`、`PostCard`、`Pagination`、`SearchBar`、`TagCloud`、`Toc`、`ReadingProgress`、`CommentSection`、`MarkdownRenderer`、`ThemeToggle`、ui/*（Button/Card/Badge/Input/Select/EmptyState/Skeleton/Table/Tag 等）
- 改：`u/[username]/layout.tsx`、home、blog/[slug]、archive、category、tag、essay、note、project、friend、about、search 页；根 `/` 目录页；`login`/`register`/`404`/`error`/`loading`
- 后台：仅由 `globals.css` token 级眼睛级一致化；不改管理与表单行为。

### 约束与保障
- 路由/栏目命名/内容/多用户作用域/安全/深浅色切换：全部保留，不回归。
- 性能：印章为轻量 SVG；动效只 transform/opacity；LCP 图用 next/image。
- a11y：WCAG AA；focus-visible 环；reduced-motion；印章含 aria-label；按钮可写说明文字。
- 后台维持功能与视觉优先级（Operate 模式），前台为 Experience 模式。

## 范围外（Out of Scope）
- Admin 功能与表单行为改动、IA/URL 变化、正文内容与文案统计数字改写、新增商用/数据声明。