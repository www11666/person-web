# 前台补全：七件套（名帖 · 播放器 · 搜索 · 壁纸 · 照片墙 · 状态栏）

- 日期：2026-08-26
- 状态：设计已由决策页确认（纯前端配置 / 单张名帖大卡 / 种子派生淡墨纹 / 页脚实时状态条，均采纳推荐项）
- 范围：`/u/[username]` 访客前台补全七项缺件；**不动数据库、不动 Admin、不动路由/IA**，深浅色切换与既有设计语言（活印章 · 纸墨 · hairline · 等宽数据）全程遵守
- 设计权威：本文件 + PRODUCT.md + `DESIGN.md` + `2026-08-25-public-parametric-identity-design.md`

## 方向契约 Direction Contract

- **THESIS** 七件套全部是「活印章」的展开：同一枚种子派生调色与节律，驱动名帖、壁纸、照片墙、播放器、状态条——访客看到的一切动态都是「同一枚印在呼吸」。
- **OWN-WORLD** 纸墨双态恒定、单一群青强调、hairline 排检线、等宽数字用于数据度量。卡片是「实物名帖」而非泛化方盒：它们是唯一需要"浮起"的一次性时刻。
- **STORY** 首屏是一张摊开的名帖（大印 + 姓名 + 数据 + 搜索），身后是种子淡墨纹的纸，往下是最近文章目录与片刻照片墙；右下角一枚可展开的迷你播放器，页脚一条活的状态栏——整站像一间随时可以再读的书房。
- **FIRST VIEWPORT** 名帖大卡 + 种子淡墨背景 + 阅读/搜索 CTA；整卡盖章入场，不复读其余区块的同款入场。
- **FORM** 参量化共生的前台组件：`identity-plate`（hero/compact 两态）、`ink-wallpaper`、`music-player`、`photo-wall`、`status-bar`；配置集中 `site-widgets.ts`，种子派生一切随机。
- **FINISH** unreviewed and undocumented is unfinished；构建通过 + 本 spec 评审 + lint 干净才收尾。

## 设计决策

### 数据：纯前端配置 `src/config/site-widgets.ts`

- 不新增 DB 模型。`musicPlaylist: Track[]`、`photoWall: Photo[]` 两个导出常量，TS 接口严格化，注释标明「替换成你的资源」。
- Track：`{ title, artist, cover?, src, duration? }`。演示用稳定公开样本（SoundHelix 等），`src` 换成真实音频直链即可生效。
- Photo：`{ src, alt, caption?, month? }`。演示用 `public/demo/ink-*.svg`（8 张手工墨染风占位图，自包含不联网）；替换为真实照片 URL 即生效。
- 一切「随机」由 content seed 经 `mulberry32` 派生（确定性、SSR 首帧一致、reduced-motion 可静态复现），不用 `Math.random`。

### 种子扩展 `src/lib/seed.ts`

新增纯函数 `mulberry32(seed)`（可复现 PRNG）与一组派生 helper：壁纸粒子数/轨迹、照片墙排布顺序、播放器高亮曲目索引。均与 seed 一一对应，防抖。

### 1 · 首页卡片 UI 与个人资料卡片 → `identity-plate.tsx`

一个组件两个变体，语义是「摊开的实物名帖」：

- **hero（首页首屏主角）**：大号活印章（~96px）+ 姓名 Display + 落款 bio + **等宽数据行**（文章数 · 总浏览 · 最近更新 · 建站 N 年）+ **主搜索框**（client，回车/按钮 → `/u/[u]/search?q=`）+「阅读最新 / 关于我」。纸底 + hairline 边 + surface 浮一层，唯一允许的极浅 `shadow-sm`（设计语言对"需要明确浮起的一次性时刻"的豁免）。整卡 `stamp-in` 入场；`prefers-reduced-motion` 全局降静态。
- **compact（about 页资料卡）**：替换 about 页现有顶部「头像+文字」区。内容：头像（有则显示，否则印章）+ 姓名 + bio + 等宽统计行 + 社交链接行，仍为名帖式单卡。
- 统计由 server helper `getSitePlateStats(userId)` 计算（count / `_sum` views / latestAt / createdAt），home 与 about 复用，SSR 直出，不经过 client。
- 数据行是**数据** → mono + `tabular-nums`。

### 2 · 音乐播放器 → `music-player.tsx`（右下角浮动迷你播放器）

- 挂在 site layout，跨页导航状态保持（layout 不卸载）。
- 折叠态：右下角一枚圆形音符钮，播放时内嵌三根「等响条」微动（`eq-bar`）；hover 染强调。
- 展开态：surface 底 + hairline 边小卡。曲目列表为目录行（当前曲目强调下划线），顶部显示标题/歌手 + 进度 + 播放/上一首/下一首。`<audio>`（`HTMLAudioElement`）真实播放，一首结束自动下一首。
- **不自动播放**；初始高亮曲目由 seed 派生。加载失败优雅降级为「音频暂不可用」，绝不死链崩溃。
- reduced-motion：等响条静止；其余为静态 UI。

### 3 · 搜索框（双位）

- 头部紧凑搜索钮保留不变。
- **新增首位**：名帖大卡内主搜索框（client 组件，focus 2px 群青 ring、hairline 边、Enter/按钮提交），与头部搜索共用 `/u/[u]/search` 目标。移动端同样可用。

### 4 · 壁纸动画 → `ink-wallpaper.tsx`（种子派生淡墨纹，整站后台）

- 固定在 site layout、`main` 内容之后的 `fixed inset-0 z-0 pointer-events-none` Canvas；内容包装 `relative z-10`。
- 绘制由 seed 派生 PRNG 决定的一层极淡「活印章经纬 + 墨点弥散」：光模式低透明度（~3-5%），暗模式更弱；色相取 `hueFromSeed(seed)`（随再生成变化）。
- 视觉语言：经纬线与墨点，`rect` 与 `arc`，无第三方库。设备像素比 >2 收敛；`visibilitychange` 隐藏时停帧；RAF 用时间差限速。
- reduced-motion（`matchMedia`）：仅绘制一个**静止帧**，不起动画。
- `aria-hidden`，绝不干扰阅读对比度；登录/后台/根目录页（无 seed provider）不出现。

### 5 · 照片墙 → `photo-wall.tsx`（「片刻 · Moments」区块）

- 放首页名帖与「最近文章」之后。不对称拼贴（Grid + 少量跨列），hairline 细框而非卡片盒；排布**顺序由 seed 派生**（同批照片每次访问换位）。
- hover：题注浮现 + 强调下划线；深色模式对比达标。图片用 `next/image`（本地 SVG 演示时 `unoptimized`，替换真实照片即受 sharp 管道管理）。
- 点击打开**灯箱**（内联 client）：`role="dialog" aria-modal`、backdrop-blur 浮层、上一张/下一张/关闭、方向键 + Esc、打开时锁 body 滚动、关闭还原焦点。
- reduced-motion：无入场动画，仅静态呈现。

### 6 · 实时站点状态栏 → `status-bar.tsx`（页脚顶条）

- 嵌在 Footer 顶部（hairline 上缘），等宽 mono 条：
  - `● 在线`（群青脉冲点）+ 本会话时长（每秒 tick，`tabular`）
  - 当前本地时刻 HH:MM:SS（client 实时）
  - 最近一次内容更新（server 注入的 latestAt，`YYYY-MM-DD`）
  - 时区（`Intl.DateTimeFormat().resolvedOptions().timeZone` 取短名）
- 纯前端真实感：时刻/时长是真数据，不是装饰；`reduced-motion` 下脉冲点静止而时刻照常走秒。
- 数据传递：site layout 已查询 latestAt（computeBaseSeed 用），顺带传入 Footer（新增 prop），不再多查一次。

### 动效语法（复用既有）

- 新增少量 keyframes：`pulse-dot`（状态条脉冲点）、`eq-bar`（播放器等响条）、壁纸淡入。统一 `--ease-out` / `--dur-*`。
- 入场克制：名帖盖章、照片墙 stagger 由 seed 派生，不复读同款；reduced-motion 全局坍缩（既有 globals.css 尾部规则已覆盖）。

### 组件清单（改动）

- 新建：`src/config/site-widgets.ts`、`src/components/brand/ink-wallpaper.tsx`、`src/components/public/identity-plate.tsx`（hero + compact）、`src/components/public/music-player.tsx`、`src/components/public/photo-wall.tsx`（内联灯箱）、`src/components/public/status-bar.tsx`、`public/demo/ink-*.svg` ×8
- 改：`src/lib/seed.ts`（mulberry32 + 派生）、`src/lib/site.ts`（getSitePlateStats）、`u/[username]/layout.tsx`（挂壁纸 + 播放器 + 传 latestAt）、`u/[username]/(public)/page.tsx`（名帖 + 照片墙）、`about/page.tsx`（compact 名帖）、`public/footer.tsx`（状态栏 + latestAt prop）、`globals.css`（少量 keyframes）

### 约束与保障

- 路由/栏目/内容/多用户作用域/安全/深浅色：全保留，零回归。
- 性能：壁纸 Canvas 粒子 ≤ ~40、dpr 收敛、隐藏停帧；图片 lazy；无 window scroll 监听。
- a11y：WCAG AA；focus-visible 环；`aria-label`（播放器/搜索/灯箱按钮）；灯箱可键控；reduced-motion 全塌缩。

## 范围外 Out of Scope

DB 迁移与 Admin CRUD（音乐/照片的未来"正式化"另行立项）、新路由、IA/URL 变化、正文与文案改写、自动化单测（仓库无测试基建，以 build + lint + 浏览器冒烟验证）。