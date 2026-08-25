---
name: 活印章 · 生成式身份
description: 纸墨双态 + 一枚由内容种子派生的群青印章，驱动全场调色与节律的中文个人站
colors:
  paper: "rgb(246 245 241)"
  ink: "rgb(27 26 23)"
  ink-deep: "rgb(16 16 20)"
  paper-bright: "rgb(239 238 244)"
  surface: "rgb(250 249 246)"
  surface-dark: "rgb(22 22 27)"
  hairline: "rgb(226 224 218)"
  hairline-dark: "rgb(44 44 51)"
  muted-ink: "rgb(104 102 96)"
  muted-ink-dark: "rgb(156 155 163)"
  primary: "rgb(36 72 219)"
  primary-dark: "rgb(114 140 243)"
  accent-echo: "rgb(217 223 247)"
  accent-echo-dark: "rgb(39 60 145)"
  accent-soft: "rgb(119 137 207)"
  accent-soft-dark: "rgb(65 89 185)"
typography:
  display:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans SC, Noto Sans CJK SC, sans-serif"
    fontSize: "clamp(2rem, 5vw, 3rem)"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
  headline:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, PingFang SC, Microsoft YaHei, Noto Sans SC, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.015em
  title:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, PingFang SC, Microsoft YaHei, Noto Sans SC, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: -0.01em
  body:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, PingFang SC, Microsoft YaHei, Noto Sans SC, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.85
  label:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "0.6875rem"
    fontWeight: 500
    letterSpacing: "0.12em"
    textTransform: "uppercase"
  data:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
spacing:
  xs: "8px"
  sm: "16px"
  md: "24px"
  lg: "40px"
  xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted-ink}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
---

# Design System: 活印章 · 生成式身份

## Overview

**Creative North Star: "活印章 —— 一枚随内容每次落笔都会微调的姓名印。"**

这是一个中文自我表达个人站的世界：访客一期站，像翻开一个人的藏书目录——纸墨双态恒定，文字即主角；唯一的一枚强调色（群青藏蓝）由内容种子派生，在母色系内小幅波动，驱动链接、按钮、印章、分隔线与焦点，让「活」成为可回访的记忆点。站点的标识不是固定 logo，而是一枚**生成式印章**（以姓名首字为底），每次访问、每发新文章都被重绘几度；访客还可经页脚「再生成印记」主动微调全场调色与印章形态。

版式语言是**排检线与抽屉标签**：文章与条目多呈目录行（日期在左、标题与摘录在中、封面在右），以 hairline 分隔，忌处处盒子卡片；细节处的动效（印章盖章、强调下划线生长、按下缩放）只动 transform/opacity，`prefers-reduced-motion` 下全静态。暗色不是默认对调，而是「深墨+暖白」的另一套纸墨。

**Key Characteristics:**
- 纸墨双态（暖白纸 246 245 241 / 深墨 16 16 20），无纯黑纯白
- 单一强调色：群青藏蓝，种子派生，母色 228±4° 内小幅波动
- 生成式印章（姓名首字 + 种子派生几何）为品牌符号
- 目录行 / hairline / 抽屉标签主导版式，盒子与圆角卡片是例外而非默认
- 中文优先：系统 CJK 字族 + 宽松行高；数据一律等宽数字
- 动效是编排的一个时刻，不是每区块雷同的入场

## Colors

纸墨两态的暖纸与深墨恒定；唯一有生命的强调色是种子派生的一枚群青。

### Primary
- **群青藏蓝（种子强调）** (light `rgb(36 72 219)` / dark `rgb(114 140 243)`): 全场唯一强调色。用于链接、按钮、印章、active 抽屉标签、焦点环、选区、滚动条 hover。由内容种子在 `hsl(224–232, 72–84%, 50–70%)` 带内小幅波动——每次内容更新微调几度，辨识度靠「同一家族的几度之差」而非随机换色。
- **印章回音（accent echo）** (light `rgb(217 223 247)` / dark `rgb(39 60 145)`): 强调的一级回音，用于 hover 填充、浅层背景。
- **印泥浅调（accent soft）** (light `rgb(119 137 207)` / dark `rgb(65 89 185)`): 更弱的回音，用于行内代码底、隔底色。

### Neutral
- **暖白纸（paper）** (`rgb(246 245 241)`): 亮色地面。文字、卡片、表单都落在这里。
- **近墨（ink）** (`rgb(27 26 23)`): 亮色正文字；标题与之同。
- **深墨（ink-deep）** (`rgb(16 16 20)`): 暗色地面，配暖白文字 `rgb(239 238 244)`。
- **纸面（surface）** (`rgb(250 249 246)` / dark `rgb(22 22 27)`): 卡片/浮层底色，比纸或墨更亮/更深一级。
- **排检线（hairline）** (`rgb(226 224 218)` / dark `rgb(44 44 51)`): 所有边框、分隔线、目录分条。细、灰、无处不在。
- **弱墨（muted ink）** (`rgb(104 102 96)` / dark `rgb(156 155 163)`): 次级文字（日期、说明、标签）。对纸面 ≥5.2:1，暗色 ≥6.9:1。

### Named Rules
**The One Seal Rule.** 全场只有一个强调色（种子家族内波动），它的稀有是其杠杆：印章、链接、CTA、焦点是被它点亮的唯一几处；其余全部让位纸墨。
**The No-Black Rule.** 没有纯黑纯白。随便哪一处，地面要么是纸的暖、要么是墨的深，绝不落进 #000/#fff。
**The Hairline Rule.** 分隔靠一根 1px 排检线，不靠边框盒子与阴影；阴影只存在于「需要明确浮起」的一次性时刻。

## Typography

**Display / Body / Headline:** 系统 CJK 栈（PingFang SC / Microsoft YaHei / Noto Sans SC / Noto Sans CJK）——中文自托管字体过重，负权衡后以系统字族为排印底座，用字重、字号与字距承担层级。
**Label / Mono:** 等宽栈，只用于**数据与度量**：日期、计数、时长、标签、页码、种子读数。不是「技术感」的道具。

**Character:** 字形安静、锐利，靠层级而非花体说话；长文中文保持宽松行高（1.85）与克制的度量（≤46rem）。

### Hierarchy
- **Display** (700, `clamp(2rem,5vw,3rem)`, 1.15, `-0.02em`): 站点与文章首屏标题；一次页面只有一个。
- **Headline** (700, 1.875rem, 1.2): 栏目页标题、文章内 h3。
- **Title** (600, 1.125rem, 1.4): 目录行标题、卡片标题。
- **Body** (400, 0.9375rem, 1.85): 正文；prose 度量 ≤46rem，段落距充足。
- **Label** (500, 0.75rem, mono): 区块眉题（「最近文章」）、按钮等——g 权小于标题，永不出现在标题上方。
- **Data** (400, 0.8125rem, mono, `tabular-nums`): 日期/计数/时长；数字必须等宽对齐。

### Named Rules
**The Data-Mono Rule.** 等宽字只给数据与度量，不给排版装饰；「技术感」靠真实出现的终端细节，不靠字族演技。

## Layout

- 容器 `max-w-5xl`（1024px），左右 `px-4/6`；站壳 = 粘性 Header + 目录主区 + 落款 Footer。
- **目录行（directory row）**：网格 `[6.5rem 1fr auto]`——日期列、内容列、封面缩略列；`divide-y` hairline 分条，行距 `py-5`。文章流、归档、搜索、栏目列表共用这一种形态。
- 章节节奏：区块间距 40px（`gap-10`），标题之上空间 ≥ 标题之下空间；段落 `max-w-2xl`。
- 响应式：≥1024 桌面向量导航（抽屉标签）；<1024 单列 + 抽屉式全屏菜单；移动端目录行降为「日期在上、内容在下」两层。
- 首屏（首页）：印章 + 姓名大字 + 一行落款 + 「阅读最新」强调下划线 CTA，下接最近文章目录。

## Elevation & Depth

**扁平为主，浮起靠边界变化，不靠阴影。** 分隔依赖 1px hairline；悬浮态用「边框染强调（hover:border-primary/50）」或「强调回音填充」，按压缩放（`scale 0.98`）表达触觉；Header 用 `backdrop-blur` 保证读到内容下的可读性（这是一个具体用途，不是装饰）。仅主按钮保留极浅 `shadow-sm`；无硬边阴影、无渐变。

**The Flat-By-Default Rule.** 表面默认是纸是墨是线；阴影与模糊只出现在被明确需要的时间点。

## Shapes

- 圆角体系小且克制：sm 4px、md 6px、lg 8px。标签/小徽章 4px，按钮 6px，封面 8px。
- 边界语言 = 1px hairline 边框（`--border`），绝无双线、无粗描边、无渐变边框。
- 唯一「有机」轮廓是印章：带切角倾向的圆角方框 + 回音内框 + 经纬铺线 + 角落压印点，生成式而非贴纸式。

## Components

### Buttons
- **Shape:** 圆角 6px。**Primary:** 群青填充、纸色字、`10px 16px`；hover 微降透明度，按下 `scale 0.98`，focus 2px ring 群青。**Ghost:** 无底，hover 用强调回音填充。**Outline:** 1px hairline 边，hover 染强调。
- **Font:** 默认 sans 500；仅登出/退出等「动作」类可省文案。

### Inputs / Fields
- **Style:** 纸底、1px hairline 边、圆角 6px，无阴影。**Focus:** 2px 群青 ring，无边框位移。**Placeholder:** 弱墨（≥4.5:1）。**Error:** 玫红（destructive）文字 + 轻底。

### Chips / Badges
- **Style:** 浅灰底、弱墨字、圆角 4px、等宽字体、`2px 8px`。用于分类、心情、标签计数。标签云为「目录索引式内联条目」：`#name·n`，hover 下划线染强调，非胶囊。

### Navigation
- **Style:** 品牌 = 活印章 + 站点名；**active 项 = 一条自左生长的群青下划线**（2px），非 pills 框；hover 同样生长下划线。移动端为抽屉式全屏列表，条目 hairline 分条。
- **Theme:** 仅切换亮/暗，无第三态。

### Directory Entry（签名组件）
- **Structure:** 日期（等宽数字）| 标题 + 摘录 + `#标签` | 封面缩略。整行可点（stretched link），标签为独立链接（不嵌套 `<a>`）。
- **States:** hover 标题染群青、封面微缩、标签下划线；focus 整行 ring。

### Living Seal（签名组件）
- **Circle:** 以姓名首字为底，外框线宽、内框偏移、经纬铺线、呼吸时长全部由内容种子派生；`key=seed` 使再生成时重新盖章（stamp-in 0.6s）。
- **Motion:** 载入盖章（scale 1.18→1 + rotate -6→0）；idle 经纬呼吸；hover 微放大+微旋转；reduced-motion 全静态。

### Reseed Button（签名交互）
- 页脚「再生成印记 + 印·NNN」：点击令 revision 递增，全站强调色与印章重绘几度，读写 sessionStorage 保持跨页一致；是「活」的访客可触碰的证据。

## Do's and Don'ts

### Do:
- **Do** 让纸墨双态恒温，任何改动不得引入纯黑纯白。
- **Do** 把文章流排成目录行与 hairline，宁可留白也不套卡片盒子。
- **Do** 让每一处强调色都在种子家族带（224–232°）内——它是可识别的颜色，其次才是会变的颜色。
- **Do** 用等宽数字排日期、计数与时长；数字必须 tabular 对齐。
- **Do** 尊重 `prefers-reduced-motion`：动效只是纸上的印章，不是必需品。

### Don't:
- **Don't** 在标题上方放 eyebrow/kicker 眉题——标题自己扛得住。
- **Don't** 让每个区块都用同一个入场动画；动效是一个被编排的时刻（印章盖章），不是全站复读。
- **Don't** 用等宽字扮演「技术感」，除非那里真有代码、数据或度量。
- **Don't** 引入第二个强调色；连误差都不行——印章的红只属于印章（destructive 例外保留给错误态）。
- **Don't** 给目录行加阴影或悬停浮起；hover 只染强调。