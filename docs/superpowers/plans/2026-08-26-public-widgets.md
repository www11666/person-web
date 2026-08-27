# 前台七件套（名帖 · 播放器 · 壁纸 · 照片墙 · 状态栏）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **UI craft requirement (owner-mandated):** Before writing any UI component (`ink-wallpaper`, `status-bar`, `identity-plate`, `photo-wall`, `music-player`), load the `taste-skill:taste-skill` skill and apply its anti-templated/premium UI guidance. The project's `DESIGN.md` (活印章 · 纸墨 · hairline · 单强调色) is the **binding** design authority — the taste skill is a craft filter, never an override. Keep every new surface inside the existing token system.

**Goal:** 在同一枚「活印章」种子的驱动下，为 `/u/[username]` 前台补全七件缺件：首页名帖大卡、个人资料卡、右下角迷你播放器、主搜索框、种子淡墨壁纸、照片墙(含灯箱)、页脚实时状态条。

**Architecture:** 七件全是纯前台组件，零数据库/Admin 改动。`src/config/site-widgets.ts` 集中音乐/照片配置；`src/lib/seed.ts` 新增 `mulberry32` 派生一切「随机」（确定性、SSR 首帧一致、reduced-motion 可静态复现）；壁纸/照片墙/播放器/状态条为 `"use client"`，名帖为 server 组件 + client 子件（搜索、印章）。挂载统一落在 `src/app/u/[username]/layout.tsx`（站点包装层），登录/后台/根目录不出现。

**Tech Stack:** Next.js 14 App Router + TypeScript + Tailwind CSS 3 + Prisma 5（仅 home/about 读统计）+ lucide-react 图标 + 原生 `<audio>`/Canvas；无新依赖。

**Spec:** `docs/superpowers/specs/2026-08-26-public-widgets-design.md`（设计与本案同目录，执行者需先读 spec 再动手）

## Global Constraints

- 配色只用既有 token：`bg-background / text-foreground / bg-card / border-border / muted(-foreground) / primary / accent / accent-soft / ring / destructive`。禁止 `#000`/`#fff`、禁止第二个强调色、禁止硬边阴影；卡片是「唯一需要浮起的名帖」可 `shadow-sm`，其余一律 hairline。
- 字族纪律：数据/计数/时长/标签一律 `font-mono` + `tabular-nums`（等宽数字）；中文正文始终系统 CJK 栈，不引入 Web Font。
- 动效只动 `transform/opacity`，统一用 `--ease-out` / `--dur-*`；**`prefers-reduced-motion` 必须塌缩为静态帧**（globals.css 尾部已有全局规则，自有动画再自洽兜底一次）。
- 除非另有说明，所有「随机」必须经 `mulberry32(seed)` 确定性派生，**禁止** `Math.random()`。
- `@/` 路径别名可用；`useSeed()` 仅在 `SeedProvider` 内可调用（site 页），组件必须能容忍无 provider 情况或仅挂在 site layout。
- 不改数据库、不改 prisma schema、不改后台、不改路由；深浅色切换保持 `darkMode: "class"`。

---

## File Structure

**新建**
- `src/lib/seed.ts`（**修改**）— 追加 `mulberry32` / `wallpaperParams` / `photoOrder` / `playlistIndex`
- `scripts/verify-seed.ts` — 纯函数可复现性断言（小区测试替身）
- `src/config/site-widgets.ts` — `Track`/`Photo` 类型 + `musicPlaylist` + `photoWall`
- `src/lib/site.ts`（**修改**）— 追加 `SitePlateStats` + `getSitePlateStats(userId)`
- `public/demo/ink-{1..8}.svg` — 自包含墨染占位图（照片墙演示）
- `src/components/brand/ink-wallpaper.tsx` — 种子淡墨 Canvas
- `src/components/public/status-bar.tsx` — 页脚实时状态条
- `src/components/public/identity-plate.tsx` — 名帖（hero + compact）
- `src/components/public/plate-search.tsx` — 名帖内主搜索框（client）
- `src/components/public/photo-wall.tsx` — 照片墙 + 灯箱
- `src/components/public/music-player.tsx` — 右下角迷你播放器
- `src/app/globals.css`（**修改**）— 追加 `pulse-dot` / `eq-bar` / `ink-fade` keyframes

**修改（渲染集成）**
- `src/app/u/[username]/layout.tsx` — 挂壁纸+播放器、透传 latestPublishedAt
- `src/app/u/[username]/(public)/page.tsx` — 英雄区换名帖大卡、末段加照片墙
- `src/app/u/[username]/(public)/about/page.tsx` — 顶部换 compact 名帖
- `src/components/public/footer.tsx` — 顶部加工状态条、透传 latestPublishedAt

**任务依赖链：** T1(seed) → T2(widgets 配置)→ T3(SVG) → T4(stats) → T5(壁纸+layout) → T6(状态条+footer) → T7(名帖+搜索+home/about) → T8(照片墙+home) → T9(播放器+layout) → T10(终验 build/lint)。

---

### Task 1: 种子扩展 —— mulberry32 与派生 helper

**Files:**
- Modify: `src/lib/seed.ts`（文件末尾追加，不删任何现有导出）
- Create: `scripts/verify-seed.ts`

**Interfaces (Produced — later tasks consume):**
- `mulberry32(seed: number): () => number` — 可复现 [0,1) PRNG
- `wallpaperParams(seed: number): { particles: number; weaveLines: number; drift: number }`
- `photoOrder(seed: number, count: number): number[]` — `[0..count)` 确定性排列
- `playlistIndex(seed: number, count: number): number` — 0..count-1

- [ ] **Step 1: 追加种子扩展代码到 `src/lib/seed.ts` 末尾**

```ts
/** 可复现 PRNG（mulberry32）：同一 seed 永远产生同一序列；用于派生一切「活」的随机。 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WallpaperParams {
  /** 墨点数量 */
  particles: number;
  /** 经纬铺线条数 */
  weaveLines: number;
  /** 壁纸漂移周期（秒），仅作慢速 idle 参考 */
  drift: number;
}

export function wallpaperParams(seed: number): WallpaperParams {
  const rand = mulberry32(seed ^ 0x51ab);
  return {
    particles: 14 + Math.floor(rand() * 16), // 14–29
    weaveLines: 3 + Math.floor(rand() * 4),  // 3–6
    drift: 70 + Math.floor(rand() * 50),     // 70–119s
  };
}

/** 照片墙确定性重排：返回 [0..count) 的一个排列。 */
export function photoOrder(seed: number, count: number): number[] {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const idx = Array.from({ length: count }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

/** 播放器初始高亮曲目索引（0..count-1）。 */
export function playlistIndex(seed: number, count: number): number {
  return count > 0 ? Math.floor(mulberry32(seed ^ 0x85ebca6b)() * count) : 0;
}
```

- [ ] **Step 2: 写可复现性断言脚本 `scripts/verify-seed.ts`**

```ts
import {
  mulberry32,
  wallpaperParams,
  photoOrder,
  playlistIndex,
} from "../src/lib/seed";

function assert(cond: boolean, label: string) {
  if (!cond) throw new Error(`ASSERT FAIL: ${label}`);
}

// mulberry32 确定性
const a = mulberry32(123);
const b = mulberry32(123);
for (let i = 0; i < 5; i++) assert(a() === b(), "mulberry32 deterministic");
assert(mulberry32(1)() !== mulberry32(2)(), "mulberry32 differs by seed");

// wallpaperParams 确定性 + 范围
const w1 = wallpaperParams(42);
const w2 = wallpaperParams(42);
assert(w1.particles === w2.particles, "wallpaperParams deterministic");
assert(w1.particles >= 14 && w1.particles <= 29, "particles in 14..29");
assert(w1.weaveLines >= 3 && w1.weaveLines <= 6, "weaveLines in 3..6");

// photoOrder 是 [0..count) 的排列
const order = photoOrder(7, 8);
assert(order.length === 8, "photoOrder length");
assert(new Set(order).size === 8, "photoOrder is a permutation");
assert(photoOrder(7, 8).join(",") === order.join(","), "photoOrder deterministic");

// playlistIndex 越界安全
assert(playlistIndex(9, 5) >= 0 && playlistIndex(9, 5) < 5, "playlistIndex in range");
assert(playlistIndex(9, 0) === 0, "playlistIndex empty");

console.log("verify-seed: all assertions passed");
```

- [ ] **Step 3: 运行断言，确认全绿**

Run: `pnpm exec tsx scripts/verify-seed.ts`
Expected: 输出 `verify-seed: all assertions passed`（首行为 `ASSERT FAIL` 即失败）

- [ ] **Step 4: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误输出（若报了既有文件的错请先记录、仍以「无新增错误」为准）

- [ ] **Step 5: Commit**

```bash
git add src/lib/seed.ts scripts/verify-seed.ts
git commit -m "feat(seed): add mulberry32 PRNG and widget derive helpers"
```

---

### Task 2: 小部件配置 `src/config/site-widgets.ts`

**Files:**
- Create: `src/config/site-widgets.ts`

**Interfaces (Produced — consumed by T7/T8/T9):**
- `interface Track { title: string; artist: string; src: string }`
- `interface Photo { src: string; alt: string; caption?: string; month?: string }`
- `export const musicPlaylist: Track[]`（≥5 条）
- `export const photoWall: Photo[]`（8 条，指向 `/demo/ink-*.svg`）

- [ ] **Step 1: 写配置文件**

```ts
/**
 * 前台小部件配置（纯前端，第一版不落库）：
 * 把下面的占位资源替换成你自己的音乐直链 / 照片 URL 即生效。
 * 新增 DB 模型 + Admin 后台属未来立项（见 spec「范围外」）。
 */

export interface Track {
  title: string;
  artist: string;
  /** 音频直链（mp3 等）。演示用公开稳定样本，替换成你的即可 */
  src: string;
}

export interface Photo {
  /** 照片 URL（本地 /demo/*.svg 或你的图床 https 直链） */
  src: string;
  alt: string;
  caption?: string;
  /** 拍摄/月份标注，如 "2026.03" */
  month?: string;
}

/** 播放器曲库：列表即顺序，上一首/下一首按序轮转。 */
export const musicPlaylist: Track[] = [
  { title: "回廊", artist: "SoundHelix · 01", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { title: "雾港", artist: "SoundHelix · 02", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { title: "旧唱片", artist: "SoundHelix · 03", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" },
  { title: "夜航书", artist: "SoundHelix · 04", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3" },
  { title: "晨课", artist: "SoundHelix · 05", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3" },
];

/** 照片墙：8 张演示墨染占位图（本地自包含），替换成真实照片即享 sharp 管道。 */
export const photoWall: Photo[] = [
  { src: "/demo/ink-1.svg", alt: "晨光越过山坡", caption: "晨光越过山坡", month: "2026.03" },
  { src: "/demo/ink-2.svg", alt: "夜读的灯", caption: "夜读的灯", month: "2026.02" },
  { src: "/demo/ink-3.svg", alt: "海面褶皱", caption: "海面褶皱", month: "2026.01" },
  { src: "/demo/ink-4.svg", alt: "一页未写完的信", caption: "一页未写完的信", month: "2025.12" },
  { src: "/demo/ink-5.svg", alt: "雨后的窗", caption: "雨后的窗", month: "2025.11" },
  { src: "/demo/ink-6.svg", alt: "旧站台的黄昏", caption: "旧站台的黄昏", month: "2025.10" },
  { src: "/demo/ink-7.svg", alt: "山脊线", caption: "山脊线", month: "2025.09" },
  { src: "/demo/ink-8.svg", alt: "等一场雪", caption: "等一场雪", month: "2025.08" },
];
```

- [ ] **Step 2: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无新增错误

- [ ] **Step 3: Commit**

```bash
git add src/config/site-widgets.ts
git commit -m "feat(config): add music playlist and photo wall config"
```

---

### Task 3: 墨染占位图 `public/demo/ink-{1..8}.svg`

**Files:**
- Create: `public/demo/ink-1.svg` … `public/demo/ink-8.svg`（8 个文件）

**Interfaces (Produce — consumed by T8 photo-wall):** 8 个静态 SVG，viewBox 宽高如下：
- ink-1 `600 450`(4:3)、ink-2 `600 600`(1:1)、ink-3 `800 450`(16:9)、ink-4 `600 450`、ink-5 `600 800`(3:4)、ink-6 `600 450`、ink-7 `800 450`、ink-8 `600 450`

- [ ] **Step 1: 写前四张**

`ink-1.svg`：
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" role="img" aria-label="晨光越过山坡">
  <rect width="600" height="450" fill="#f6f5f1"/>
  <circle cx="470" cy="120" r="150" fill="#dde4ff" opacity="0.55"/>
  <circle cx="470" cy="120" r="46" fill="#2d4add" opacity="0.35"/>
  <path d="M0 340 Q150 300 300 336 T600 320 V450 H0 Z" fill="#1b1a17" opacity="0.14"/>
  <path d="M0 400 Q180 360 360 396 T600 384 V450 H0 Z" fill="#1b1a17" opacity="0.1"/>
  <rect width="600" height="450" filter="url(#grain)" opacity="0.5"/>
  <defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter></defs>
</svg>
```

`ink-2.svg`：
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" role="img" aria-label="夜读的灯">
  <rect width="600" height="600" fill="#16161a"/>
  <circle cx="300" cy="300" r="188" fill="#2d4add" opacity="0.32"/>
  <circle cx="300" cy="300" r="92" fill="#2d4add" opacity="0.5"/>
  <circle cx="300" cy="300" r="12" fill="#efeff4" opacity="0.9"/>
  <path d="M300 60 v480 M60 300 h480" stroke="#efeff4" stroke-width="1" opacity="0.18"/>
  <rect width="600" height="600" filter="url(#grain)" opacity="0.4"/>
  <defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch"/></filter></defs>
</svg>
```

`ink-3.svg`：
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" role="img" aria-label="海面褶皱">
  <rect width="800" height="450" fill="#f6f5f1"/>
  <path d="M0 180 Q100 120 200 180 T400 176 T600 182 T800 176" fill="none" stroke="#2d4add" stroke-width="3" opacity="0.25"/>
  <path d="M0 260 Q120 208 240 258 T480 252 T720 260 T800 254" fill="none" stroke="#1b1a17" stroke-width="2" opacity="0.28"/>
  <path d="M0 340 Q150 300 300 336 T600 332 T800 336" fill="none" stroke="#2d4add" stroke-width="1.5" opacity="0.3"/>
  <rect width="800" height="450" filter="url(#grain)" opacity="0.45"/>
  <defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter></defs>
</svg>
```

`ink-4.svg`：
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" role="img" aria-label="一页未写完的信">
  <rect width="600" height="450" fill="#f6f5f1"/>
  <g transform="rotate(-8 300 225)">
    <rect x="90" y="60" width="420" height="330" rx="8" fill="#faf9f6" stroke="#1b1a17" stroke-width="1" stroke-opacity="0.3"/>
    <path d="M130 120 h340 M130 170 h260 M130 220 h300 M130 270 h180" stroke="#1b1a17" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/>
    <rect x="150" y="310" width="300" height="3" rx="1.5" fill="#2d4add" opacity="0.7"/>
  </g>
  <rect width="600" height="450" filter="url(#grain)" opacity="0.4"/>
  <defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter></defs>
</svg>
```

- [ ] **Step 2: 写后四张**

`ink-5.svg`：
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" role="img" aria-label="雨后的窗">
  <rect width="600" height="800" fill="#f6f5f1"/>
  <g transform="rotate(-2 300 400)">
    <rect x="120" y="60" width="360" height="480" rx="4" fill="#faf9f6" stroke="#1b1a17" stroke-width="2" stroke-opacity="0.4"/>
    <rect x="140" y="80" width="150" height="210" fill="#dde4ff" opacity="0.8"/>
    <rect x="310" y="80" width="150" height="210" fill="#c9d4f6" opacity="0.9"/>
    <rect x="140" y="310" width="150" height="210" fill="#c9d4f6" opacity="0.85"/>
    <rect x="310" y="310" width="150" height="210" fill="#dde4ff" opacity="0.8"/>
    <path d="M140 300 h150 M310 300 h150 M295 80 v440 M460 80 v440" stroke="#1b1a17" stroke-width="2" stroke-opacity="0.35"/>
  </g>
  <path d="M80 560 L140 600 L200 560 L260 600 L320 560 L380 600 L440 560 L500 600 L560 560" stroke="#1b1a17" stroke-width="2" opacity="0.25"/>
  <rect width="600" height="800" filter="url(#grain)" opacity="0.4"/>
  <defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter></defs>
</svg>
```

`ink-6.svg`：
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" role="img" aria-label="旧站台的黄昏">
  <rect width="600" height="450" fill="#2b2118"/>
  <circle cx="186" cy="330" r="130" fill="#2d4add" opacity="0.5"/>
  <circle cx="186" cy="330" r="170" fill="#2d4add" opacity="0.22"/>
  <line x1="0" y1="360" x2="600" y2="300" stroke="#1b1a17" stroke-width="14" opacity="0.9"/>
  <rect x="0" y="382" width="600" height="68" fill="#16161a" opacity="0.9"/>
  <path d="M330 340 h220 M360 358 h160" stroke="#efeff4" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
  <rect width="600" height="450" filter="url(#grain)" opacity="0.4"/>
  <defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter></defs>
</svg>
```

`ink-7.svg`：
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" role="img" aria-label="山脊线">
  <rect width="800" height="450" fill="#f6f5f1"/>
  <path d="M0 300 L160 120 L300 260 L420 90 L560 300 L680 200 L800 260 V450 H0 Z" fill="#1b1a17" opacity="0.12"/>
  <path d="M0 330 L140 190 L270 300 L470 140 L600 320 L800 240 V450 H0 Z" fill="#1b1a17" opacity="0.18"/>
  <circle cx="560" cy="180" r="34" fill="#2d4add" opacity="0.45"/>
  <rect width="800" height="450" filter="url(#grain)" opacity="0.4"/>
  <defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter></defs>
</svg>
```

`ink-8.svg`：
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" role="img" aria-label="等一场雪">
  <rect width="600" height="450" fill="#16161a"/>
  <circle cx="300" cy="225" r="170" fill="#2d4add" opacity="0.2"/>
  <circle cx="300" cy="225" r="120" fill="#2d4add" opacity="0.14"/>
  <g fill="#efeff4">
    <circle cx="90" cy="70" r="3" opacity="0.8"/><circle cx="520" cy="90" r="2.4" opacity="0.7"/>
    <circle cx="200" cy="140" r="2" opacity="0.6"/><circle cx="430" cy="200" r="3" opacity="0.75"/>
    <circle cx="140" cy="330" r="2.6" opacity="0.7"/><circle cx="500" cy="360" r="2" opacity="0.55"/>
    <circle cx="360" cy="120" r="2.2" opacity="0.65"/><circle cx="260" cy="300" r="3" opacity="0.8"/>
  </g>
  <rect width="600" height="450" filter="url(#grain)" opacity="0.45"/>
  <defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch"/></filter></defs>
</svg>
```

- [ ] **Step 3: 校验文件就位**

Run: `ls public/demo/`
Expected: `ink-1.svg` … `ink-8.svg` 共 8 个文件

- [ ] **Step 4: Commit**

```bash
git add public/demo/
git commit -m "feat(demo): add 8 self-contained ink placeholders for photo wall"
```

---

### Task 4: 统计 helper `getSitePlateStats`

**Files:**
- Modify: `src/lib/site.ts`（末尾追加）

**Interfaces (Produced — consumed by T7):**
- `interface SitePlateStats { postCount: number; totalViews: number; latestPublishedAt: Date | null; createdAt: Date | null }`
- `export async function getSitePlateStats(userId: string): Promise<SitePlateStats>`

- [ ] **Step 1: 追加统计函数到 `src/lib/site.ts` 末尾**

```ts
/** 名帖数据行：文章数 · 总浏览 · 最近更新 · 建站年份。 */
export interface SitePlateStats {
  /** 已发布内容总数（文章 + 杂谈） */
  postCount: number;
  /** 已发布内容的总浏览量 */
  totalViews: number;
  latestPublishedAt: Date | null;
  /** 站点主建博时间 */
  createdAt: Date | null;
}

/** 计算名帖要展示的统计（home 与 about 复用，SSR 直出）。 */
export async function getSitePlateStats(userId: string): Promise<SitePlateStats> {
  const published = {
    authorId: userId,
    status: "PUBLISHED" as const,
    publishedAt: { not: null },
  };
  const [count, agg, latest, owner] = await Promise.all([
    prisma.post.count({ where: { ...published, type: { in: ["POST", "ESSAY"] } } }),
    prisma.post.aggregate({ where: published, _sum: { views: true } }),
    prisma.post.findFirst({
      where: published,
      orderBy: { publishedAt: "desc" },
      select: { publishedAt: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { createdAt: true },
    }),
  ]);
  return {
    postCount: count,
    totalViews: agg._sum.views ?? 0,
    latestPublishedAt: latest?.publishedAt ?? null,
    createdAt: owner?.createdAt ?? null,
  };
}
```

- [ ] **Step 2: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无新增错误

- [ ] **Step 3: Commit**

```bash
git add src/lib/site.ts
git commit -m "feat(site): add getSitePlateStats for identity plate data row"
```

---

### Task 5: 壁纸 `ink-wallpaper.tsx` + layout 挂载

**Files:**
- Create: `src/components/brand/ink-wallpaper.tsx`
- Modify: `src/app/globals.css`（追加 `ink-fade`）
- Modify: `src/app/u/[username]/layout.tsx`

**Interfaces (Consumes):** `useSeed()`、`hueFromSeed(seed)`、`wallpaperParams(seed)`、`mulberry32(seed)`
**Interfaces (Produces — consumed nowhere else):** `<InkWallpaper />` 自含组件

- [ ] **Step 1: 写壁纸组件**

```tsx
"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { useSeed } from "@/components/brand/seed-context";
import { hueFromSeed, mulberry32, wallpaperParams } from "@/lib/seed";

/**
 * 种子派生淡墨纹壁纸：尾随内容的一层极淡「活印章经纬 + 墨点弥散」。
 * - 色相随种子微调（再生成即重绘）；暗色比亮色更淡；
 * - prefers-reduced-motion → 只画一帧静止；
 * - 标签页隐藏停帧、dpr 收敛到 2；aria-hidden，绝不干扰阅读。
 */
export function InkWallpaper() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { seed } = useSeed();
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const hue = hueFromSeed(seed);
    const p = wallpaperParams(seed);
    const rand = mulberry32(seed ^ 0x51ab);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dark = resolvedTheme === "dark";
    // 亮色主墨 0.4，暗色更弱以保对比
    const ink = dark ? 0.22 : 0.4;

    const dots = Array.from({ length: p.particles }, () => ({
      x: rand() * 100,
      y: rand() * 100,
      r: 0.5 + rand() * 2.2,
      ph: rand() * Math.PI * 2,
    }));
    const lines = Array.from({ length: p.weaveLines }, (_, i) => ({
      a: (i / p.weaveLines) * Math.PI + rand() * 0.6,
      cx: 20 + rand() * 60,
      cy: 20 + rand() * 60,
    }));

    let width = 0;
    let height = 0;
    let raf = 0;
    let elapsed = 0;
    let running = true;

    function draw(t: number) {
      ctx.clearRect(0, 0, width, height);
      for (const d of dots) {
        const dx = Math.sin(t * 0.0005 + d.ph) * 1.2;
        const dy = Math.cos(t * 0.00035 + d.ph) * 1.2;
        const x = ((d.x + dx + 100) % 100) * (width / 100);
        const y = ((d.y + dy + 100) % 100) * (height / 100);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, d.r), 0, Math.PI * 2);
        ctx.fillStyle = `hsl(${hue} 66% 50% / ${0.03 * ink})`;
        ctx.fill();
      }
      for (const l of lines) {
        const cx = l.cx * (width / 100);
        const cy = l.cy * (height / 100);
        const reach = Math.max(width, height) * 0.9;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(l.a) * reach, cy - Math.sin(l.a) * reach);
        ctx.lineTo(cx + Math.cos(l.a) * reach, cy + Math.sin(l.a) * reach);
        ctx.strokeStyle = `hsl(${hue} 50% 42% / ${0.015 * ink})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(elapsed);
    }
    resize();

    if (reduce) {
      draw(0);
      return;
    }

    let last = performance.now();
    function frame(now: number) {
      if (!running) return;
      elapsed += now - last;
      last = now;
      draw(elapsed);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    function onVisibility() {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", resize);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", resize);
    };
  }, [seed, resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="ink-wallpaper pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
```

- [ ] **Step 2: 追加 `ink-fade` 到 `globals.css`（在「动效」小节 `seal-breathe` 之后追加）**

```css
/* 种子淡墨壁纸淡入 */
@keyframes ink-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
.ink-wallpaper {
  animation: ink-fade 1.2s var(--ease-out) both;
}
```

- [ ] **Step 3: 改造 `src/app/u/[username]/layout.tsx`**

把里面的取「最新发布」逻辑改为同时产出 `latestPublishedAt`，并挂载壁纸与内容包装：

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { fnv1a } from "@/lib/seed";
import { SeedProvider } from "@/components/brand/seed-context";
import { SiteSkin } from "@/components/brand/site-skin";
import { Header } from "@/components/public/header";
import { Footer } from "@/components/public/footer";
import { InkWallpaper } from "@/components/brand/ink-wallpaper";

/** 内容种子 = 用户名 + 最近一篇已发布内容的发布时间（ISO）。内容更新即换印。 */
async function computeSiteSeed(
  userId: string
): Promise<{ baseSeed: number; latestPublishedAt: string | null }> {
  const latest = await prisma.post.findFirst({
    where: {
      authorId: userId,
      status: "PUBLISHED",
      publishedAt: { not: null },
    },
    orderBy: { publishedAt: "desc" },
    select: { publishedAt: true },
  });
  return {
    baseSeed: fnv1a(`${latest?.publishedAt?.toISOString() ?? ""}`),
    latestPublishedAt: latest?.publishedAt?.toISOString() ?? null,
  };
}

export default async function SiteLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: { username: string };
}>) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const { baseSeed, latestPublishedAt } = await computeSiteSeed(user.id);

  return (
    <SeedProvider baseSeed={baseSeed}>
      <SiteSkin>
        <InkWallpaper />
        <div className="relative flex min-h-screen flex-col">
          <Header user={user} />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{children}</main>
          <Footer user={user} latestPublishedAt={latestPublishedAt} />
        </div>
      </SiteSkin>
    </SeedProvider>
  );
}
```

> 注意：`.site-param-skin` 包装不变；`InkWallpaper` 为 `fixed z-0`、内容改为 `relative` 保证内容绘制在壁纸之上；`Footer` 的新 prop 在 T6 落地，此刻 typescript 会报「无该 prop」——**这是本任务预期的中间态，T6 即修复**。

- [ ] **Step 4: 类型检查（允许「latestPublishedAt 不存在于 Footer props」一条已知报错）**

Run: `pnpm exec tsc --noEmit`
Expected: 唯一新增报错是 `FooterProps` 缺 `latestPublishedAt`（T6 解决），无其他错误

- [ ] **Step 5: Commit（layout 会暂报一脚，可先提交组件的确定性部分）**

```bash
git add src/components/brand/ink-wallpaper.tsx src/app/globals.css src/app/u/[username]/layout.tsx
git commit -m "feat(wallpaper): add seed-derived ink canvas wallpaper behind site content"
```

---

### Task 6: 状态条 `status-bar.tsx` + Footer 集成

**Files:**
- Create: `src/components/public/status-bar.tsx`
- Modify: `src/components/public/footer.tsx`
- Modify: `src/app/globals.css`（追加 `pulse-dot`）

**Interfaces (Consumes):** `latestPublishedAt: string | null`（来自 layout）
**Interfaces (Produces — consumed by T10 smoke):** `<StatusBar latestPublishedAt={string|null} />`

- [ ] **Step 1: 追加 `pulse-dot` keyframes（`ink-fade` 之后）**

```css
/* 状态栏「在线」脉冲点 */
@keyframes pulse-dot {
  0%, 100% { opacity: 1; box-shadow: 0 0 0 0 hsl(var(--primary) / 0.35); }
  50% { opacity: 0.82; box-shadow: 0 0 0 5px hsl(var(--primary) / 0); }
}
```

- [ ] **Step 2: 写状态条组件**

```tsx
"use client";

import { useEffect, useState } from "react";
import { formatDateShort } from "@/lib/utils";

/** 会话起点（模块级，仅客户端有值；SSR 走占位，水合后即真实秒数）。 */
const SESSION_START =
  typeof window === "undefined" ? 0 : window.performance.timeOrigin;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function fmtClock(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function fmtUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/**
 * 实时站点状态栏：在线脉冲 · 会话时长 · 当前时刻 · 最近更新 · 时区。
 * 纯前端脉搏（时钟/秒数是真数据），reduced-motion 下脉冲静止而时刻照走。
 */
export function StatusBar({ latestPublishedAt }: { latestPublishedAt: string | null }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // SSR/首帧占位，避免水合闪烁：未挂载前显示虚线
  const date = now ?? null;
  const uptimeSec = now ? Math.max(0, (now.getTime() - SESSION_START) / 1000) : -1;
  const tz = now ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 font-mono text-[11px] tabular-nums text-muted-foreground sm:px-6">
      <span className="inline-flex items-center gap-1.5">
        <span
          className="inline-block h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: "hsl(var(--primary))", animation: date ? "pulse-dot 2.2s ease-in-out infinite" : "none" }}
          aria-hidden="true"
        />
        {date ? "在线" : "——"}
      </span>
      <span>{date ? `会话 ${fmtUptime(uptimeSec)}` : "会话 ——"}</span>
      <span>{date ? fmtClock(date) : "——:——:——"}</span>
      <span>{latestPublishedAt ? `更新 ${formatDateShort(latestPublishedAt)}` : ""}</span>
      <span className="ml-auto hidden sm:inline">{tz}</span>
    </div>
  );
}
```

> `SESSION_START` 使用 `performance.timeOrigin` 确保与时钟同一时间基；`--` 占位避免水合错位。

- [ ] **Step 3: 集成到 Footer**

修改 `src/components/public/footer.tsx`：签名加 prop、顶部加状态条容器。

```tsx
import Link from "next/link";
import { parseSocialLinks } from "@/lib/utils";
import type { SiteUser } from "@/lib/site";
import { Github, Mail, Twitter, Globe, AtSign } from "lucide-react";
import { ReseedButton } from "@/components/brand/reseed-button";
import { StatusBar } from "@/components/public/status-bar";

const SOCIAL_ICONS = {
  github: Github,
  email: Mail,
  twitter: Twitter,
  weibo: AtSign,
  website: Globe,
} as const;

export function Footer({
  user,
  latestPublishedAt = null,
}: {
  user: SiteUser;
  latestPublishedAt?: string | null;
}) {
  const links = parseSocialLinks(user.socialLinks);
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-border bg-muted/30">
      <div className="border-b border-border">
        <StatusBar latestPublishedAt={latestPublishedAt} />
      </div>
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        {/* 原 footer 主体内容保持不变 */}
        <div className="max-w-sm">
          <p className="text-sm text-muted-foreground">
            © {year} <span className="font-medium text-foreground">{user.name}</span>
          </p>
          {user.bio && (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground/80">{user.bio}</p>
          )}
        </div>
        <div className="flex flex-col items-start gap-4">
          {Object.keys(links).length > 0 && (
            <div className="flex items-center gap-1">
              {Object.entries(links)
                .filter(([, value]) => value)
                .map(([key, value]) => {
                  const Icon = SOCIAL_ICONS[key as keyof typeof SOCIAL_ICONS] ?? Globe;
                  const href = key === "email" ? `mailto:${value}` : value;
                  return (
                    <Link
                      key={key}
                      href={href ?? "#"}
                      target={key === "email" ? undefined : "_blank"}
                      rel="noopener noreferrer"
                      aria-label={key}
                      className="press flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <Icon className="h-4 w-4" />
                    </Link>
                  );
                })}
            </div>
          )}
          <ReseedButton />
        </div>
      </div>
    </footer>
  );
}
```

> 保持与现有 footer 视觉一致；仅把原先 `Github, Mail, Twitter, Globe, AtSign` 的 `Record<string, typeof Github>` 换成 `as const` 字典。

- [ ] **Step 4: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无新增错误（T5 的「缺 prop」应已消失）

- [ ] **Step 5: Lint**

Run: `pnpm lint`
Expected: 无本任务相关新增告警（如既有告警出现，记录不动）

- [ ] **Step 6: Commit**

```bash
git add src/components/public/status-bar.tsx src/components/public/footer.tsx src/app/globals.css
git commit -m "feat(status): add live site status bar to footer"
```

---

### Task 7: 名帖 `identity-plate.tsx` + `plate-search.tsx` + home/about 集成

**Files:**
- Create: `src/components/public/identity-plate.tsx`
- Create: `src/components/public/plate-search.tsx`
- Modify: `src/app/u/[username]/(public)/page.tsx`
- Modify: `src/app/u/[username]/(public)/about/page.tsx`

**Interfaces (Consumes):** `SiteUser`、`SitePlateStats`、`getSitePlateStats`、`parseSocialLinks`、`formatDateShort`、`LivingSeal`、`Button`
**Interfaces (Produces — consumed by T8/T10):**
- `<IdentityPlate user: SiteUser, stats: SitePlateStats, variant: "hero"|"compact", basePath: string />`
- `<PlateSearch basePath: string />`

- [ ] **Step 1: 写名帖的搜索子件 `plate-search.tsx`**

```tsx
"use client";

import { FormEvent, useState } from "react";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/** 名帖大卡内的主搜索框：回车或按钮跳 /search?q=…。 */
export function PlateSearch({ basePath }: { basePath: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const keyword = q.trim();
    if (!keyword) return;
    router.push(`${basePath}/search?q=${encodeURIComponent(keyword)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex w-full max-w-md items-center gap-2">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="搜索文章、杂谈…"
          className="h-10 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        />
      </div>
      <Button type="submit">搜索</Button>
    </form>
  );
}
```

- [ ] **Step 2: 写名帖组件 `identity-plate.tsx`**

```tsx
import Link from "next/link";
import { ArrowRight, Github, Mail, Twitter, Globe, AtSign } from "lucide-react";
import type { SiteUser, SitePlateStats } from "@/lib/site";
import { parseSocialLinks } from "@/lib/utils";
import { LivingSeal } from "@/components/brand/living-seal";
import { PlateSearch } from "@/components/public/plate-search";
import { cn } from "@/lib/utils";

const SOCIAL_ICONS = {
  github: Github,
  email: Mail,
  twitter: Twitter,
  weibo: AtSign,
  website: Globe,
} as const;

const STAT_LABELS: Record<keyof Omit<SitePlateStats, "latestPublishedAt" | "createdAt">, string> = {
  postCount: "文章",
  totalViews: "总浏览",
};

export function statRows(stats: SitePlateStats) {
  const years = stats.createdAt
    ? Math.max(1, new Date().getFullYear() - new Date(stats.createdAt).getFullYear())
    : 0;
  return [
    { key: "postCount", value: stats.postCount.toLocaleString("zh-CN"), label: STAT_LABELS.postCount },
    { key: "totalViews", value: stats.totalViews.toLocaleString("zh-CN"), label: STAT_LABELS.totalViews },
    { key: "latest", value: stats.latestPublishedAt ? `${new Date(stats.latestPublishedAt).getFullYear()}.${String(new Date(stats.latestPublishedAt).getMonth() + 1).padStart(2, "0")}` : "——", label: "更新" },
    { key: "years", value: years ? `${years}` : "——", label: "建站·年" },
  ];
}

/**
 * 活印章名帖：整站唯一「需要明确浮起的一次性时刻」的卡片，允许 shadow-sm。
 * hero = 首页首屏主角（大印 + 姓名 + 落款 + 数据行 + 主搜索 + CTA）
 * compact = about 页资料卡（印章/头像 + 姓名 + bio + 数据行 + 社交）
 */
export function IdentityPlate({
  user,
  stats,
  variant = "hero",
  basePath,
}: {
  user: SiteUser;
  stats: SitePlateStats;
  variant?: "hero" | "compact";
  basePath: string;
}) {
  const links = parseSocialLinks(user.socialLinks);
  const latestHref = stats.latestPublishedAt ? `${basePath}/archive` : basePath;
  const isHero = variant === "hero";

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-lg border border-border bg-card shadow-sm",
        isHero ? "p-7 sm:p-10" : "p-6 sm:p-8"
      )}
    >
      {/* 右下宿主印章水印（纯装饰，极小透明） */}
      <div className="pointer-events-none absolute -bottom-10 -right-10 opacity-[0.04]" aria-hidden="true">
        <LivingSeal name={user.name} size={170} />
      </div>

      <div className={cn("relative flex items-start justify-between gap-6", !isHero && "flex-col-reverse sm:flex-row")}>
        <div className="min-w-0 flex-1">
          <h1
            className={cn(
              "font-bold tracking-tight",
              isHero ? "text-4xl sm:text-5xl" : "text-3xl"
            )}
          >
            {user.name}
          </h1>
          {user.bio && (
            <p className="mt-3 max-w-xl leading-relaxed text-muted-foreground">{user.bio}</p>
          )}

          {/* 数据行：数据 → mono + tabular */}
          <dl className={cn("mt-6 grid grid-cols-4 gap-3", !isHero && "mt-4")}>
            {statRows(stats).map((row) => (
              <div key={row.key} className="flex flex-col gap-1">
                <dd className="font-mono text-lg tabular-nums text-foreground">{row.value}</dd>
                <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  {row.label}
                </dt>
              </div>
            ))}
          </dl>

          {isHero && <PlateSearch basePath={basePath} />}

          {isHero ? (
            <div className="mt-7 flex items-center gap-5">
              <Link
                href={latestHref}
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-primary"
              >
                <span className="border-b-2 border-primary pb-0.5 transition-all duration-300 group-hover:pr-1">
                  阅读最新
                </span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href={`${basePath}/about`}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                关于我
              </Link>
            </div>
          ) : (
            Object.entries(links).filter(([, v]) => v).length > 0 && (
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                {Object.entries(links)
                  .filter(([, value]) => value)
                  .map(([key, value]) => {
                    const Icon = SOCIAL_ICONS[key as keyof typeof SOCIAL_ICONS] ?? Globe;
                    const href = key === "email" ? `mailto:${value}` : value;
                    return (
                      <Link
                        key={key}
                        href={href ?? "#"}
                        target={key === "email" ? undefined : "_blank"}
                        rel="noopener noreferrer"
                        aria-label={key}
                        className="inline-flex items-center gap-1.5 font-mono text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                      >
                        <Icon className="h-4 w-4" /> {key}
                      </Link>
                    );
                  })}
              </div>
            )
          )}
        </div>

        <div className={cn("shrink-0", isHero ? "pt-1" : "pt-1 sm:pt-1")}>
          <LivingSeal name={user.name} size={isHero ? 96 : 76} />
        </div>
      </div>
    </section>
  );
}
```

> `statRows` 导出的数据行在 about 复用；`latestHref` 引导至归档保证「阅读最新」永远可达。

- [ ] **Step 3: 改造首页 `src/app/u/[username]/(public)/page.tsx`**

把「身份首屏」替换为名帖 hero，并查询统计；文件末尾（分页之后）追加照片墙区（照片墙组件 T8 实现，此刻会暂缺——**预期中间态**）：

- 顶部 import 增加：
```ts
import { IdentityPlate } from "@/components/public/identity-plate";
import { PhotoWall } from "@/components/public/photo-wall";
import { getSitePlateStats } from "@/lib/site";
```
- `const baseWhere` 声明后追加：
```ts
const stats = await getSitePlateStats(user.id);
```
- 将原来的「身份首屏」`<section>…</section>` 整块替换为：
```tsx
<IdentityPlate user={user} stats={stats} variant="hero" basePath={basePath} />
```
- 将根 `<div className="flex flex-col gap-12">` 内的最后（分页 section 之后）追加：
```tsx
<PhotoWall />
```

- [ ] **Step 4: 改造 about 页 `src/app/u/[username]/(public)/about/page.tsx`**

把顶部「认识一下我」下那块 `border-y …` 的头像+文字区替换为 compact 名帖：

- 顶部 import 增加：`import { IdentityPlate } from "@/components/public/identity-plate";`、`import { getSitePlateStats } from "@/lib/site";`
- 移除 `Image`、`UserRound`、`parseSocialLinks`、社交图标 import 中仅该区块用到的部分（`Image`、`UserRound`、`Github/Mail/Twitter/Globe/AtSign`），保留 `PageHeader`、`LivingSeal`（compact 内部已用，若不再直接引用则移除）
- PageHeader 之后追加：
```ts
const stats = await getSitePlateStats(user.id);
```
- 把 `<div className="flex flex-col gap-8 border-y border-border py-8 sm:flex-row sm:items-center sm:gap-10">…</div>` 整块替换为：
```tsx
<div className="pt-2">
  <IdentityPlate user={user} stats={stats} variant="compact" basePath={`/u/${user.username}`} />
</div>
```

- [ ] **Step 5: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 唯一新增报错是首页引用尚未实现的 `PhotoWall`（T8 解决），无其他错误

- [ ] **Step 6: Commit**

```bash
git add src/components/public/identity-plate.tsx src/components/public/plate-search.tsx src/app/u/[username]/\(public\)/page.tsx src/app/u/[username]/\(public\)/about/page.tsx
git commit -m "feat(plate): add identity plate hero + compact profile card; wire home and about"
```

---

### Task 8: 照片墙 `photo-wall.tsx` + 首页集成

**Files:**
- Create: `src/components/public/photo-wall.tsx`
- Modify: `src/app/u/[username]/(public)/page.tsx`（T7 已预留挂载点）

**Interfaces (Consumes):** `useSeed()`、`photoOrder(seed, count)`、`photoWall`（config）、`Image`（next/image）
**Interfaces (Produces — consumed by T10 smoke):** `<PhotoWall />`

- [ ] **Step 1: 写照片墙组件（含灯箱）**

```tsx
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useSeed } from "@/components/brand/seed-context";
import { photoOrder } from "@/lib/seed";
import { photoWall } from "@/config/site-widgets";
import { cn } from "@/lib/utils";

/**
 * 片刻 · Moments：照片墙（非对称拼贴 + 灯箱）。
 * 排布顺序由种子确定性重排——同批照片，每次访问换位，与「活」同源。
 * 灯箱：方向键 / Esc / 点击遮罩关闭，打开时锁 body 滚动。
 */
export function PhotoWall() {
  const { seed } = useSeed();
  const [open, setOpen] = useState<number | null>(null);

  if (photoWall.length === 0) return null;
  const photos = photoOrder(seed, photoWall.length).map((i) => photoWall[i]);

  // 灯箱键控 + body 滚动锁
  useEffect(() => {
    if (open === null) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight")
        setOpen((v) => (v === null ? v : (v + 1) % photos.length));
      if (event.key === "ArrowLeft")
        setOpen((v) => (v === null ? v : (v - 1 + photos.length) % photos.length));
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, photos.length]);

  return (
    <section aria-label="照片墙" className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
          片刻 · Moments
        </h2>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground/70">
          {photoWall.length} 帧
        </span>
      </div>

      <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {photos.map((photo, i) => (
          <li
            key={i}
            className={cn(
              "group relative overflow-hidden rounded-md border border-border bg-muted",
              i === 1 && "col-span-2 row-span-2",
              i % 3 === 0 ? "aspect-square" : "aspect-[4/3]"
            )}
          >
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`查看照片：${photo.alt}`}
              className="block h-full w-full cursor-zoom-in text-left"
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                unoptimized
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-foreground/25 to-transparent p-2 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                <span className="text-xs text-foreground">{photo.caption ?? photo.alt}</span>
                {photo.month && (
                  <span className="font-mono text-[10px] tabular-nums text-foreground/80">
                    {photo.month}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {open !== null && photos[open] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`查看照片：${photos[open].alt}`}
          className="fixed inset-0 z-50 flex items-center justify-center gap-4 bg-background/85 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(null);
          }}
        >
          <button
            type="button"
            aria-label="关闭"
            onClick={() => setOpen(null)}
            className="press absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="上一张"
            onClick={() => setOpen((open - 1 + photos.length) % photos.length)}
            className="press hidden h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:text-foreground sm:flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <figure className="flex max-h-[86vh] max-w-3xl flex-col items-center gap-3">
            <img
              src={photos[open].src}
              alt={photos[open].alt}
              className="max-h-[72vh] w-auto rounded-md border border-border object-contain"
            />
            <figcaption className="font-mono text-xs text-muted-foreground">
              {photos[open].caption ?? photos[open].alt}
              {photos[open].month ? ` · ${photos[open].month}` : ""}
            </figcaption>
          </figure>
          <button
            type="button"
            aria-label="下一张"
            onClick={() => setOpen((open + 1) % photos.length)}
            className="press hidden h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:text-foreground sm:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </section>
  );
}
```

> 灯箱内用普通 `<img>`（避免 next/image 在浮层的额外优化），`fill` 拼贴图 `unoptimized` 处理 SVG 占位图；替换真实照片时方受 sharp 优化（spec 约束）。

- [ ] **Step 2: 确认首页挂载（T7 预留）**

确认 `src/app/u/[username]/(public)/page.tsx` 末尾（分页 section 之后）存在 `<PhotoWall />`；若无，补上。

- [ ] **Step 3: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无新增错误（T7 的「PhotoWall 不存在」应已消失）

- [ ] **Step 4: Lint**

Run: `pnpm lint`
Expected: 无本任务相关新增告警

- [ ] **Step 5: Commit**

```bash
git add src/components/public/photo-wall.tsx src/app/u/[username]/\(public\)/page.tsx
git commit -m "feat(photos): add seed-shuffled photo wall with lightbox on home"
```

---

### Task 9: 播放器 `music-player.tsx` + layout 挂载

**Files:**
- Create: `src/components/public/music-player.tsx`
- Modify: `src/app/globals.css`(追加 `eq-bar`)
- Modify: `src/app/u/[username]/layout.tsx`

**Interfaces (Consumes):** `useSeed()`、`playlistIndex(seed, count)`、`musicPlaylist`（config）、lucide 图标
**Interfaces (Produces — consumed by T10 smoke):** `<MusicPlayer />`

- [ ] **Step 1: 追加 `eq-bar` keyframes（`pulse-dot` 之后）**

```css
/* 播放器等响条 */
@keyframes eq-bar {
  0%, 100% { transform: scaleY(0.3); }
  50% { transform: scaleY(1); }
}
```

- [ ] **Step 2: 写播放器组件**

```tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Music, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useSeed } from "@/components/brand/seed-context";
import { playlistIndex } from "@/lib/seed";
import { musicPlaylist } from "@/config/site-widgets";
import { cn } from "@/lib/utils";

function fmtTime(s: number): string {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/**
 * 右下角浮动迷你播放器：折叠为圆形音符钮（播放中等响条微动），
 * 展开为小卡（曲目目录行 + 进度 + 控制）。不自动播放，一首接一首；
 * 加载失败优雅降级为「音频不可用」，绝不死链崩溃。
 */
export function MusicPlayer() {
  const { seed } = useSeed();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(() => playlistIndex(seed, musicPlaylist.length));
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** 当前曲目索引的可变副本：ended 回调在 effect 闭包里需要取「真·当前值」，setState 闭包取到的是首帧值。 */
  const currentRef = useRef(current);

  const track = musicPlaylist[current] ?? null;

  const playIndex = useMemo(
    () => (index: number) => {
      const audio = audioRef.current;
      const nextTrack = musicPlaylist[index];
      if (!audio || !nextTrack) return;
      currentRef.current = index;
      setCurrent(index);
      setFailed(false);
      audio.src = nextTrack.src;
      audio.play().then(() => setPlaying(true)).catch(() => setFailed(true));
    },
    []
  );

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;
    if (musicPlaylist.length > 0) {
      audio.src = musicPlaylist[current].src; // 预载元数据，但不播放
    }
    const onTime = () => setTime(audio.currentTime);
    const onMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setFailed(false);
    };
    const onEnded = () => {
      if (musicPlaylist.length > 0) {
        playIndex((currentRef.current + 1) % musicPlaylist.length);
      }
    };
    const onError = () => setFailed(true);
    const onPause = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMetadata);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("play", onPlay);
    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMetadata);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (musicPlaylist.length === 0) return null;

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    if (!audio.paused) {
      audio.pause();
    } else {
      audio.play().catch(() => setFailed(true));
    }
  };

  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <div className="fixed bottom-4 right-4 z-50" role="region" aria-label="音乐播放器">
      {open ? (
        <div className="w-72 rounded-lg border border-border bg-card p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{track?.title ?? "无曲目"}</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{track?.artist ?? "——"}</p>
            </div>
            <button
              type="button"
              aria-label="收起播放器"
              onClick={() => setOpen(false)}
              className="press text-muted-foreground transition-colors hover:text-foreground"
            >
              <SkipForward className="h-4 w-4 rotate-180" />
            </button>
          </div>

          {failed ? (
            <p className="mt-3 font-mono text-[11px] text-destructive">音频暂不可用</p>
          ) : (
            <div className="mt-3">
              <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-muted-foreground">
                <span>{fmtTime(time)}</span>
                <span>{fmtTime(duration)}</span>
              </div>
            </div>
          )}

          <div className="mt-3 flex items-center justify-center gap-4">
            <button
              type="button"
              aria-label="上一首"
              onClick={() => playIndex((current - 1 + musicPlaylist.length) % musicPlaylist.length)}
              className="press text-muted-foreground transition-colors hover:text-primary"
            >
              <SkipBack className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label={playing ? "暂停" : "播放"}
              onClick={toggle}
              className="press flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
            </button>
            <button
              type="button"
              aria-label="下一首"
              onClick={() => playIndex((current + 1) % musicPlaylist.length)}
              className="press text-muted-foreground transition-colors hover:text-primary"
            >
              <SkipForward className="h-5 w-5" />
            </button>
          </div>

          <ul className="mt-4 flex flex-col divide-y divide-border border-t border-border">
            {musicPlaylist.map((t, i) => (
              <li key={`${t.title}-${i}`}>
                <button
                  type="button"
                  onClick={() => playIndex(i)}
                  className="flex w-full items-center justify-between gap-2 py-1.5 text-left"
                >
                  <span className={cn("truncate text-xs", i === current ? "underline-accent active font-medium text-primary" : "text-muted-foreground")}>
                    {t.title}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground/70">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <button
          type="button"
          aria-label="打开音乐播放器"
          onClick={() => setOpen(true)}
          className="press flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-primary shadow-sm transition-colors hover:text-primary/80"
        >
          {playing ? (
            <span className="flex h-4 items-end gap-[2px]" aria-hidden="true">
              <span className="w-[3px] rounded-full bg-current" style={{ height: "100%", animation: "eq-bar 0.9s ease-in-out infinite", transformOrigin: "bottom" }} />
              <span className="w-[3px] rounded-full bg-current" style={{ height: "70%", animation: "eq-bar 0.7s ease-in-out 0.15s infinite", transformOrigin: "bottom" }} />
              <span className="w-[3px] rounded-full bg-current" style={{ height: "85%", animation: "eq-bar 1.1s ease-in-out 0.3s infinite", transformOrigin: "bottom" }} />
            </span>
          ) : (
            <Music className="h-5 w-5" />
          )}
        </button>
      )}
    </div>
  );
}
```

> `role="region"` + `aria-label` 让浮层对读屏可定位；`eq-bar`/`pulse-dot` 动画在 reduced-motion 下被全局规则压成 0.01ms，视觉静止但时钟/进度照常。

- [ ] **Step 3: 挂载到 layout**

在 `src/app/u/[username]/layout.tsx`：import 后于 `<Footer …/>` 之后、`</SiteSkin>` 之前加 `<MusicPlayer />`：

```tsx
import { MusicPlayer } from "@/components/public/music-player";
// ...在 <div className="relative flex min-h-screen flex-col">…</div> 之后：
        <MusicPlayer />
```

- [ ] **Step 4: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无新增错误

- [ ] **Step 5: Lint**

Run: `pnpm lint`
Expected: 无本任务相关新增告警

- [ ] **Step 6: Commit**

```bash
git add src/components/public/music-player.tsx src/app/globals.css src/app/u/[username]/layout.tsx
git commit -m "feat(music): add floating mini player with seeded highlight"
```

---

### Task 10: 终验 —— 全量构建 + lint + 浏览器冒烟

**Files:** 仅验证，不再改逻辑（除非冒烟发现缺陷 → 回退到对应任务修复并重新 commit）

- [ ] **Step 1: 全部断言脚本 + 类型 + lint**

```bash
pnpm exec tsx scripts/verify-seed.ts
pnpm exec tsc --noEmit
pnpm lint
```
Expected: 三个命令均通过；lint 若报既有告警记录即可，不以本次代码为准

- [ ] **Step 2: 生产构建**

Run: `pnpm build`
Expected: `next build` 成功，无 type 错误；预渲染能出 `production` 状态

- [ ] **Step 3: 启动 dev server 浏览器冒烟（可选可视化）**

Run: `pnpm dev`（若已有 `pnpm start`/dev 实例在跑可复用端口）
手工检查 `http://localhost:3000/u/admin`：
1. 首屏名帖大卡：印章盖章入场、数据行等宽对齐、主搜索框搜索「测试」可跳至 `/u/admin/search?q=测试`
2. 背景有极淡墨纹；暗色模式下更淡、整体对比不受损；后台 `/admin/dashboard` 无壁纸与播放器
3. 页脚状态条：在线圆点脉冲、会话时长每秒走秒、显示最近更新与时区
4. 照片墙：8 帧拼贴、hover 浮现题注、点击开灯箱可方向键/Esc 切换关闭
5. 右下播放器：折叠展开、播放/暂停/上一首/下一首、进度条；音频不可用时显示「音频暂不可用」
6. 刷新与 reseed：地址栏刷新后照片墙换位（seed 同则同序，重生成后换序），壁纸色相随调

- [ ] **Step 4: 若发现缺陷**

回到对应任务（T5/T6/T7/T8/T9）定位修复，重跑 Step1/Step2，追加独立 `fix(...)` commit，最后更新本 plan 的测欠。

---

## Self-Review（作者自查，写完后已跑一遍）

- **Spec 覆盖**：名帖 hero/compact ✓(T7)、主搜索框 ✓(T7)、播放器 ✓(T9)、淡墨壁纸 ✓(T5)、照片墙+灯箱 ✓(T8)、页脚状态条 ✓(T6)、统计 helper ✓(T4)、配置 ✓(T2)、种子扩展 ✓(T1)、SVG ✓(T3)、reduced-motion 自洽兜底 ✓（T5 静态帧、T6 脉冲降级、globals 全局规则）、零 DB/路由回归 ✓（仅 layout/home/about/footer 改动）。
- **占位扫描**：无 TBD/TODO；每个建块任务都给了完整可执行代码。
- **类型一致性**：`mulberry32`/`wallpaperParams`/`photoOrder`/`playlistIndex` 及 `SitePlateStats`/`IdentityPlate`/`PhotoWall`/`MusicPlayer`/`StatusBar` 的签名在任务间前后一致；`Footer.latestPublishedAt` 由 T5 引入、T6 定义、T10 验证，中间态尚未报错已在对应任务注明。