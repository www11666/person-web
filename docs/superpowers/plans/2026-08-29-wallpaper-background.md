# 动态壁纸背景（Wallpaper Engine）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Support uploading Wallpaper Engine wallpapers (video .mp4/.webm and web-zip projects), manage them as a library in admin, and render the enabled one as the full-site dynamic background — falling back to the existing generative ink wallpaper when none is enabled.

**Architecture:** New Prisma `Wallpaper` model with owner-scoped CRUD. Two new streaming/zip upload endpoints. Public `u/[username]` layout queries the enabled wallpaper server-side and renders it via a new `SiteBackground` client component (video element or sandboxed iframe), with a paper-tint scrim for readability and `prefers-reduced-motion` fallbacks. Middleware adds `Content-Security-Policy: sandbox` headers to wallpaper files as defense-in-depth.

**Tech Stack:** Next.js 14 App Router, Prisma 5 (SQLite dev / PostgreSQL prod), Zod, react-hook-form, NextAuth, Tailwind CSS, lucide-react, adm-zip (new).

**Spec:** `docs/superpowers/specs/2026-08-29-wallpaper-background-design.md`

## Global Constraints

- Dual schema: every Prisma model change goes in BOTH `prisma/schema.prisma` (SQLite) AND `prisma/schema.postgresql.prisma` (PostgreSQL)
- API responses use `ok()` / `fail()` from `@/lib/api` with `ApiResponse<T>` shape; errors are Chinese strings
- Auth: `requireUser()` for admin routes; owner scoping via `ownerWhere(session)` for lists, ownership check for update/delete
- Zod validation in `src/lib/validators.ts` for all form inputs
- Admin forms use react-hook-form + zodResolver, call API via fetch, then `router.push()` + `router.refresh()`
- Uploads go to `public/uploads/{userId}/` with `{timestamp}-{uuid}.{ext}` naming (wallpaper folder: `{uuid}/`)
- New dependencies allowed ONLY: `adm-zip` + `@types/adm-zip`, installed with pnpm
- Repo has NO test runner — per-task verification is `npx tsc --noEmit` / targeted scripts via `npx tsx`; end-to-end verification is manual + headless Edge screenshots
- Windows + Git Bash environment; NEVER run two dev servers in parallel (machine freezes) — check port 3000 before starting one
- Commit style: conventional commits (`feat(api): …`)

---

## File Map

### New Files
| File | Responsibility |
|------|---------------|
| `src/app/api/admin/upload/video/route.ts` | Video upload: magic detection + streaming to disk (200MB cap) |
| `src/lib/wallpaper-zip.ts` | Pure zip validation: entry path safety (zip-slip) + root-prefix resolution |
| `src/app/api/admin/upload/wallpaper-zip/route.ts` | Web wallpaper upload: zip validation + selective extraction |
| `src/app/api/admin/wallpapers/route.ts` | Admin: list + create wallpapers |
| `src/app/api/admin/wallpapers/[id]/route.ts` | Admin: patch (enable/rename) + delete (with file cleanup) |
| `src/app/admin/(protected)/wallpapers/page.tsx` | Wallpaper library list page |
| `src/app/admin/(protected)/wallpapers/new/page.tsx` | New wallpaper page |
| `src/components/admin/wallpaper-form.tsx` | Wallpaper create form (video / zip / poster uploads) |
| `src/components/admin/wallpaper-actions.tsx` | Card actions: enable/disable + delete |
| `src/components/public/site-background.tsx` | Public dynamic background renderer (video / iframe / ink fallback) |
| `scripts/scan-wallpapers.mjs` | Optional helper: classify local WE workshop wallpapers |

### Modified Files
| File | Change |
|------|--------|
| `prisma/schema.prisma` | Add `Wallpaper` model + `User.wallpapers` relation |
| `prisma/schema.postgresql.prisma` | Same |
| `src/types/index.ts` | Add `WALLPAPER_TYPES`, `WallpaperListItem` |
| `src/lib/validators.ts` | Add `wallpaperSchema`, `wallpaperUpdateSchema` |
| `src/components/admin/admin-sidebar.tsx` | Add「壁纸背景」nav item |
| `src/app/u/[username]/layout.tsx` | Query enabled wallpaper; render `SiteBackground` instead of bare `InkWallpaper` |
| `src/app/globals.css` | `.site-bg` layers, reduced-motion visibility classes, `.bg-scrim` |
| `src/middleware.ts` | Un-exclude `uploads/` from matcher; add CSP sandbox + nosniff headers |
| `package.json` | `adm-zip` dependency |

---

### Task 1: Database Schema — Wallpaper Model

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `prisma/schema.postgresql.prisma`

**Interfaces:**
- Produces: `Wallpaper` Prisma model (`id`, `name`, `type`, `src`, `poster`, `enabled`, `userId`, `owner`, timestamps) available to all later tasks

- [ ] **Step 1: Add Wallpaper model to SQLite schema**

Add to the end of `prisma/schema.prisma` (after the `Photo` model):

```prisma
model Wallpaper {
  id        String   @id @default(cuid())
  name      String
  type      String   // "video" | "web"，应用层 zod 约束
  src       String   // video: /uploads/{uid}/videos/x.mp4；web: /uploads/{uid}/wallpapers/{folderId}/index.html
  poster    String?
  enabled   Boolean  @default(false)
  userId    String
  owner     User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([userId])
  @@index([enabled])
}
```

Add `wallpapers Wallpaper[]` to the `User` model relations (after the `photos Photo[]` line).

- [ ] **Step 2: Add Wallpaper model to PostgreSQL schema**

Add the same model to the end of `prisma/schema.postgresql.prisma`, and `wallpapers Wallpaper[]` to the `User` model there too.

- [ ] **Step 3: Run migration**

```bash
cd "d:/person web" && npx prisma migrate dev --name add-wallpaper
```

Expected: migration created under `prisma/migrations/`, client regenerated, no errors.

- [ ] **Step 4: Commit**

```bash
git add prisma/
git commit -m "feat(db): add Wallpaper model"
```

---

### Task 2: Types & Validators

**Files:**
- Modify: `src/types/index.ts`
- Modify: `src/lib/validators.ts`

**Interfaces:**
- Produces: `WALLPAPER_TYPES` (`readonly ["video", "web"]`), `WallpaperListItem`, `wallpaperSchema` (`{ name, type, src, poster? }`), `wallpaperUpdateSchema` (`{ name?, poster?, enabled? }` — all optional)

- [ ] **Step 1: Add types to `src/types/index.ts`**

Append at the end of the file:

```ts
/** 壁纸类型（数据库以 String 存储，应用层校验约束） */
export const WALLPAPER_TYPES = ["video", "web"] as const;

export type WallpaperType = (typeof WALLPAPER_TYPES)[number];

/** 壁纸列表项 */
export interface WallpaperListItem {
  id: string;
  name: string;
  type: string;
  src: string;
  poster: string | null;
  enabled: boolean;
  createdAt: Date;
}
```

- [ ] **Step 2: Add validators to `src/lib/validators.ts`**

Extend the existing import at the top:

```ts
import { POST_STATUSES, POST_TYPES, WALLPAPER_TYPES } from "@/types";
```

Append at the end of the file:

```ts
/** 壁纸表单 */
export const wallpaperSchema = z.object({
  name: z.string().trim().min(1, "壁纸名称不能为空").max(50, "名称过长"),
  type: z.enum(WALLPAPER_TYPES),
  src: z.string().trim().min(1, "请先上传壁纸文件").max(2000, "地址过长"),
  poster: z.string().trim().max(500, "封面地址过长").optional().or(z.literal("")),
});

/** 壁纸更新（v1 仅启用切换；name/poster 端点保留，UI 暂不提供编辑页） */
export const wallpaperUpdateSchema = z.object({
  name: z.string().trim().min(1, "壁纸名称不能为空").max(50, "名称过长").optional(),
  poster: z.string().trim().max(500, "封面地址过长").optional().or(z.literal("")),
  enabled: z.boolean().optional(),
});
```

- [ ] **Step 3: Verify types compile**

```bash
cd "d:/person web" && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/types/index.ts src/lib/validators.ts
git commit -m "feat(lib): add wallpaper types and validators"
```

---

### Task 3: Video Upload Endpoint

**Files:**
- Create: `src/app/api/admin/upload/video/route.ts`

**Interfaces:**
- Produces: `POST /api/admin/upload/video` accepting a raw file body (`Content-Type: video/mp4` etc.), responding `{ success, data: { url, filename } }` where `url` = `/uploads/{userId}/videos/{ts}-{uuid}.{ext}`; 200MB cap; errors 400/413/401

- [ ] **Step 1: Create the endpoint**

```ts
import { mkdir, rm } from "node:fs/promises";
import { createWriteStream, type WriteStream } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ok, fail, requireUser } from "@/lib/api";

const MAX_SIZE = 200 * 1024 * 1024; // 200MB（Wallpaper Engine 视频普遍 30-100MB）

/** 视频魔数检测（首块）：mp4 = offset 4 起 "ftyp"；webm = EBML 头 1A 45 DF A3 */
function detectVideoType(chunk: Buffer): string | null {
  if (chunk.length >= 8 && chunk.subarray(4, 8).toString("ascii") === "ftyp") return "mp4";
  if (
    chunk.length >= 4 &&
    chunk[0] === 0x1a && chunk[1] === 0x45 && chunk[2] === 0xdf && chunk[3] === 0xa3
  ) {
    return "webm";
  }
  return null;
}

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  const userId = session.user?.id;
  if (!userId) return fail("登录状态异常，请重新登录", 401);

  // Content-Length 预检（实际大小以流式累计为准）
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_SIZE + 1024 * 1024) {
    return fail("视频文件不能超过 200MB", 413);
  }
  if (!request.body) return fail("请选择要上传的视频文件", 400);

  let stream: WriteStream | null = null;
  let filePath = "";

  try {
    // 大文件流式写盘：不走 formData 全量缓冲，避免 200MB 内存尖峰
    const reader = request.body.getReader();
    let extension: string | null = null;
    let received = 0;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);

      if (!stream) {
        extension = detectVideoType(chunk);
        if (!extension) {
          await reader.cancel();
          return fail("仅支持 MP4 / WebM 格式的视频", 400);
        }
        const filename = `${Date.now()}-${randomUUID()}.${extension}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads", userId, "videos");
        filePath = path.join(uploadDir, filename);
        await mkdir(uploadDir, { recursive: true });
        stream = createWriteStream(filePath);
      }

      received += chunk.length;
      if (received > MAX_SIZE) {
        await reader.cancel();
        return fail("视频文件不能超过 200MB", 413);
      }
      if (!stream.write(chunk)) {
        await new Promise<void>((resolve) => stream!.once("drain", resolve));
      }
    }

    if (!stream) return fail("请选择要上传的视频文件", 400);

    await new Promise<void>((resolve, reject) => {
      stream!.on("error", reject);
      stream!.end(() => resolve());
    });

    const filename = path.basename(filePath);
    return ok({ url: `/uploads/${userId}/videos/${filename}`, filename }, { status: 201 });
  } catch (error) {
    console.error("视频上传失败：", error);
    return fail("上传失败，请稍后重试", 500);
  } finally {
    // 失败路径清理半成品：流未正常写完即销毁并删除文件
    if (stream && !stream.writableFinished) {
      stream.destroy();
      await rm(filePath, { force: true }).catch(() => {});
    }
  }
}
```

- [ ] **Step 2: Verify types compile**

```bash
cd "d:/person web" && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/admin/upload/video/route.ts
git commit -m "feat(api): add streaming video upload endpoint"
```

---

### Task 4: Web Wallpaper Zip Upload

**Files:**
- Modify: `package.json` (adm-zip)
- Create: `src/lib/wallpaper-zip.ts`
- Create: `src/app/api/admin/upload/wallpaper-zip/route.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks (pure lib + endpoint)
- Produces: `safeEntryPath(entryName: string): string | null` and `resolveRootPrefix(entries: { entryName: string; isDirectory: boolean }[]): string | null` from `@/lib/wallpaper-zip`; `POST /api/admin/upload/wallpaper-zip` accepting multipart `file` field, responding `{ success, data: { url, folder } }` where `url` = `/uploads/{userId}/wallpapers/{folderId}/index.html`

- [ ] **Step 1: Install adm-zip**

```bash
cd "d:/person web" && pnpm add adm-zip && pnpm add -D @types/adm-zip
```

- [ ] **Step 2: Write the pure validation lib**

Create `src/lib/wallpaper-zip.ts`:

```ts
/**
 * 网页壁纸 zip 校验（纯函数，便于单独验证）：
 *  - safeEntryPath：zip-slip 防护（绝对路径 / .. 段 / 盘符 → null）
 *  - resolveRootPrefix：根目录判定（根部有 index.html 直接用；
 *    否则恰好一层包裹文件夹且其下有 index.html 时自动下钻）
 */

/** 归一化并校验单个 zip 条目路径；非法返回 null */
export function safeEntryPath(entryName: string): string | null {
  const normalized = entryName.replace(/\\/g, "/");
  if (/^[a-zA-Z]:/.test(normalized)) return null; // 盘符
  if (normalized.startsWith("/")) return null; // 绝对路径
  const parts = normalized.split("/");
  if (parts.some((p) => p === "..")) return null; // 路径穿越
  return parts.join("/");
}

export type ZipEntryInfo = { entryName: string; isDirectory: boolean };

/**
 * 计算解压根目录前缀：
 *  - 根部直接有 index.html → ""
 *  - 恰好一个顶层文件夹且其下有 index.html → "文件夹名/"
 *  - 其余（找不到入口 / 多个顶层文件夹）→ null
 */
export function resolveRootPrefix(entries: ZipEntryInfo[]): string | null {
  const files = entries
    .filter((e) => !e.isDirectory)
    .map((e) => safeEntryPath(e.entryName))
    .filter((p): p is string => p !== null);
  if (files.some((p) => p === "index.html")) return "";
  const tops = new Set(files.map((p) => p.split("/")[0]));
  if (tops.size !== 1) return null;
  const prefix = `${[...tops][0]}/`;
  if (files.some((p) => p === `${prefix}index.html`)) return prefix;
  return null;
}
```

- [ ] **Step 3: Verify the pure lib with adversarial fixtures (mini-TDD, no framework)**

```bash
cd "d:/person web" && npx tsx -e "
import { safeEntryPath, resolveRootPrefix } from './src/lib/wallpaper-zip';

const eq = (a: unknown, b: unknown, msg: string) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('FAIL:', msg, a, '!=', b); process.exit(1); }
  console.log('ok -', msg);
};

// safeEntryPath
eq(safeEntryPath('index.html'), 'index.html', '普通路径放行');
eq(safeEntryPath('assets\\\\img.png'), 'assets/img.png', '反斜杠归一化');
eq(safeEntryPath('../evil.js'), null, '.. 段拒绝');
eq(safeEntryPath('a/../../evil.js'), null, '深层 .. 拒绝');
eq(safeEntryPath('/abs/evil.js'), null, '绝对路径拒绝');
eq(safeEntryPath('C:/evil.js'), null, '盘符拒绝');

// resolveRootPrefix
eq(resolveRootPrefix([{ entryName: 'index.html', isDirectory: false }]), '', '根部 index.html');
eq(resolveRootPrefix([
  { entryName: 'wallpaper/index.html', isDirectory: false },
  { entryName: 'wallpaper/js/app.js', isDirectory: false },
]), 'wallpaper/', '单层包裹下钻');
eq(resolveRootPrefix([{ entryName: 'js/app.js', isDirectory: false }]), null, '无 index.html');
eq(resolveRootPrefix([
  { entryName: 'a/index.html', isDirectory: false },
  { entryName: 'b/index.html', isDirectory: false },
]), null, '双包裹文件夹拒绝');
console.log('ALL PASS');
"
```

Expected: `ALL PASS`（任一 FAIL 即停下来修 `wallpaper-zip.ts`，重跑直到通过）.

- [ ] **Step 4: Create the endpoint**

Create `src/app/api/admin/upload/wallpaper-zip/route.ts`:

```ts
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import AdmZip from "adm-zip";
import { ok, fail, requireUser } from "@/lib/api";
import { resolveRootPrefix, safeEntryPath } from "@/lib/wallpaper-zip";

const MAX_ZIP_SIZE = 100 * 1024 * 1024; // 压缩包上限
const MAX_UNPACKED_SIZE = 300 * 1024 * 1024; // 解压累计上限（zip 炸弹防护）

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  const userId = session.user?.id;
  if (!userId) return fail("登录状态异常，请重新登录", 401);

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_ZIP_SIZE + 1024 * 1024) {
      return fail("压缩包不能超过 100MB", 413);
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) return fail("请选择要上传的 zip 压缩包", 400);
    if (file.size > MAX_ZIP_SIZE) return fail("压缩包不能超过 100MB", 400);

    const bytes = Buffer.from(await file.arrayBuffer());
    // zip 魔数 PK\x03\x04（兼容空 zip PK\x05\x06）
    const isZip =
      bytes.length >= 4 &&
      bytes[0] === 0x50 && bytes[1] === 0x4b &&
      (bytes[2] === 0x03 || bytes[2] === 0x05);
    if (!isZip) return fail("仅支持 zip 格式的压缩包", 400);

    const zip = new AdmZip(bytes);
    const entries = zip.getEntries();

    // zip-slip：任一条目路径非法即整体拒绝
    for (const entry of entries) {
      if (safeEntryPath(entry.entryName) === null) {
        return fail("压缩包内包含非法路径，已拒绝", 400);
      }
    }

    // 累计解压体积
    let totalUnpacked = 0;
    for (const entry of entries) totalUnpacked += entry.header.size;
    if (totalUnpacked > MAX_UNPACKED_SIZE) {
      return fail("压缩包解压后超过 300MB，已拒绝", 413);
    }

    // 根目录判定：根部没有 index.html 时，允许恰好一层包裹文件夹
    const prefix = resolveRootPrefix(
      entries.map((e) => ({ entryName: e.entryName, isDirectory: e.isDirectory }))
    );
    if (prefix === null) {
      return fail(
        "压缩包中找不到 index.html：请在壁纸文件夹内全选文件（不含外层文件夹）压缩，确保 index.html 位于压缩包根部",
        400
      );
    }

    const folderId = randomUUID();
    const targetRoot = path.join(process.cwd(), "public", "uploads", userId, "wallpapers", folderId);

    try {
      for (const entry of entries) {
        if (entry.isDirectory) continue;
        const rel = safeEntryPath(entry.entryName)!;
        if (!rel.startsWith(prefix)) continue; // 包裹层外的杂项文件跳过
        const dest = path.join(targetRoot, rel.slice(prefix.length));
        if (!dest.startsWith(targetRoot + path.sep)) {
          return fail("压缩包内包含非法路径，已拒绝", 400);
        }
        await mkdir(path.dirname(dest), { recursive: true });
        await writeFile(dest, entry.getData());
      }
    } catch (error) {
      // 解包中途失败：清掉半成品目录再上抛
      await rm(targetRoot, { recursive: true, force: true }).catch(() => {});
      throw error;
    }

    return ok(
      { url: `/uploads/${userId}/wallpapers/${folderId}/index.html`, folder: folderId },
      { status: 201 }
    );
  } catch (error) {
    console.error("网页壁纸上传失败：", error);
    return fail("上传失败，请稍后重试", 500);
  }
}
```

- [ ] **Step 5: Verify types compile**

```bash
cd "d:/person web" && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/lib/wallpaper-zip.ts src/app/api/admin/upload/wallpaper-zip/route.ts package.json pnpm-lock.yaml
git commit -m "feat(api): add web wallpaper zip upload endpoint"
```

---

### Task 5: Admin Wallpapers API

**Files:**
- Create: `src/app/api/admin/wallpapers/route.ts`
- Create: `src/app/api/admin/wallpapers/[id]/route.ts`

**Interfaces:**
- Consumes: `Wallpaper` model (Task 1), `wallpaperSchema` / `wallpaperUpdateSchema` (Task 2)
- Produces:
  - `GET /api/admin/wallpapers` → list (ownerWhere, createdAt desc)
  - `POST /api/admin/wallpapers` → create (`{ name, type, src, poster? }`)
  - `PATCH /api/admin/wallpapers/[id]` → `{ enabled: true }` runs the enable-exclusive transaction; `{ name? }` / `{ poster? }` rename
  - `DELETE /api/admin/wallpapers/[id]` → deletes row + files (web: whole wallpaper folder; video: single file); file cleanup is best-effort

- [ ] **Step 1: Create list + create route**

Create `src/app/api/admin/wallpapers/route.ts`:

```ts
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { wallpaperSchema } from "@/lib/validators";
import { ok, fail, requireUser, ownerWhere, handleApiError, readJsonBody } from "@/lib/api";

/** 后台壁纸列表 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const wallpapers = await prisma.wallpaper.findMany({
      where: ownerWhere(session),
      orderBy: { createdAt: "desc" },
    });
    return ok(wallpapers);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新增壁纸 */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = wallpaperSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const wallpaper = await prisma.wallpaper.create({
      data: {
        name: parsed.data.name,
        type: parsed.data.type,
        src: parsed.data.src,
        poster: parsed.data.poster || null,
        userId: session.user.id,
      },
    });
    return ok(wallpaper, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 2: Create patch + delete route**

Create `src/app/api/admin/wallpapers/[id]/route.ts`:

```ts
import { rm, unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { wallpaperUpdateSchema } from "@/lib/validators";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 仅允许操作本用户 /uploads/{userId}/ 下的路径，返回磁盘绝对路径 */
function resolveOwnedUploadPath(urlPath: string, userId: string): string | null {
  const prefix = `/uploads/${userId}/`;
  if (!urlPath.startsWith(prefix)) return null;
  const base = path.join(process.cwd(), "public", "uploads", userId);
  const target = path.join(base, urlPath.slice(prefix.length));
  if (!target.startsWith(base + path.sep)) return null;
  return target;
}

/** 更新壁纸（启用切换 / 改名 / 换封面） */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = wallpaperUpdateSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const owned = await prisma.wallpaper.findFirst({
      where:
        session.user.role === "ADMIN"
          ? { id: params.id }
          : { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("壁纸不存在", 404);

    // 启用 = 独占：事务内先全停再启用
    if (parsed.data.enabled === true) {
      const [, enabled] = await prisma.$transaction([
        prisma.wallpaper.updateMany({
          where: { userId: owned.userId },
          data: { enabled: false },
        }),
        prisma.wallpaper.update({ where: { id: owned.id }, data: { enabled: true } }),
      ]);
      return ok(enabled);
    }

    const wallpaper = await prisma.wallpaper.update({
      where: { id: owned.id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.poster !== undefined ? { poster: parsed.data.poster || null } : {}),
      },
    });
    return ok(wallpaper);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 删除壁纸（含文件清理，best-effort） */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const where =
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id };
    const owned = await prisma.wallpaper.findFirst({ where });
    if (!owned) return fail("壁纸不存在", 404);

    const target = resolveOwnedUploadPath(owned.src, owned.userId);
    if (target) {
      // web 壁纸 src 指向 …/index.html → 删其所在目录；video → 删单个文件
      const cleanup =
        owned.type === "web"
          ? rm(path.dirname(target), { recursive: true, force: true })
          : unlink(target);
      await cleanup.catch((e) => console.error("壁纸文件清理失败：", e));
    }

    await prisma.wallpaper.deleteMany({ where });
    return ok({ id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: Verify types compile**

```bash
cd "d:/person web" && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/admin/wallpapers/
git commit -m "feat(api): add admin wallpaper CRUD endpoints"
```

---

### Task 6: Admin UI — Library Pages

**Files:**
- Modify: `src/components/admin/admin-sidebar.tsx`
- Create: `src/app/admin/(protected)/wallpapers/page.tsx`
- Create: `src/app/admin/(protected)/wallpapers/new/page.tsx`
- Create: `src/components/admin/wallpaper-form.tsx`
- Create: `src/components/admin/wallpaper-actions.tsx`

**Interfaces:**
- Consumes: API from Task 5; `WallpaperListItem` / `wallpaperSchema` from Task 2; UI primitives `Button` (`variant`: primary/outline/ghost, `size`: sm/icon, `loading` prop), `Input`, `Label`, `Card`/`CardContent`/`CardHeader`/`CardTitle`, `ConfirmDialog` (`open/title/description/loading/onConfirm/onCancel`)
- Produces: working admin pages at `/admin/wallpapers` and `/admin/wallpapers/new`

- [ ] **Step 1: Add sidebar entry**

In `src/components/admin/admin-sidebar.tsx`:

1. Add `Wallpaper` to the `lucide-react` import list (after `ImageIcon`).
2. Add after the photos entry in `COMMON_ITEMS`:

```ts
  { href: "/admin/wallpapers", label: "壁纸背景", icon: Wallpaper, group: CONTENT_GROUP },
```

- [ ] **Step 2: Create the list page**

Create `src/app/admin/(protected)/wallpapers/page.tsx`:

```tsx
import Link from "next/link";
import { Plus, Wallpaper as WallpaperIcon } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { WallpaperActions } from "@/components/admin/wallpaper-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "壁纸背景" };

/** 卡片预览：视频直接静音循环播放；网页壁纸用沙箱 iframe */
function WallpaperPreview({ type, src, name }: { type: string; src: string; name: string }) {
  if (type === "web") {
    return (
      <iframe
        src={src}
        title={`${name} 预览`}
        sandbox="allow-scripts"
        className="h-full w-full border-0"
      />
    );
  }
  return (
    <video
      src={src}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      className="h-full w-full object-cover"
    />
  );
}

export default async function AdminWallpapersPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const wallpapers = await prisma.wallpaper.findMany({
    where: userScope,
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">壁纸背景</h1>
        <Link href="/admin/wallpapers/new">
          <Button>
            <Plus className="h-4 w-4" />
            添加壁纸
          </Button>
        </Link>
      </div>

      {wallpapers.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            <WallpaperIcon className="mx-auto mb-3 h-10 w-10 opacity-30" />
            <p>还没有壁纸，点击「添加壁纸」上传 Wallpaper Engine 壁纸</p>
            <p className="mt-1 text-xs">支持视频壁纸（MP4 / WebM）与网页壁纸（zip）</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {wallpapers.map((wallpaper) => (
            <Card key={wallpaper.id} className="overflow-hidden">
              <div className="relative aspect-video bg-muted">
                <WallpaperPreview type={wallpaper.type} src={wallpaper.src} name={wallpaper.name} />
                {wallpaper.enabled && (
                  <span className="absolute left-2 top-2">
                    <Badge>使用中</Badge>
                  </span>
                )}
              </div>
              <CardContent className="flex items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{wallpaper.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {wallpaper.type === "web" ? "网页壁纸" : "视频壁纸"} · {formatDate(wallpaper.createdAt)}
                  </p>
                </div>
                <WallpaperActions
                  id={wallpaper.id}
                  name={wallpaper.name}
                  enabled={wallpaper.enabled}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
```

Note: remove `CardHeader`/`CardTitle` from imports if unused by the final markup you settle on — keep imports exactly matching usage (the code above uses only `Card`/`CardContent`; import only those two).

- [ ] **Step 3: Create the actions component**

Create `src/components/admin/wallpaper-actions.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Power, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function WallpaperActions({
  id,
  name,
  enabled,
}: {
  id: string;
  name: string;
  enabled: boolean;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggleEnable() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/wallpapers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !enabled }),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "操作失败");
        setBusy(false);
        return;
      }
      router.refresh();
    } catch {
      setError("操作失败，请稍后重试");
    }
    setBusy(false);
  }

  async function handleDelete() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/wallpapers/${id}`, { method: "DELETE" });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "删除失败");
        setBusy(false);
        return;
      }
      setConfirmOpen(false);
      router.refresh();
    } catch {
      setError("删除失败，请稍后重试");
      setBusy(false);
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        variant={enabled ? "outline" : "primary"}
        size="sm"
        disabled={busy}
        onClick={toggleEnable}
      >
        <Power className="mr-1 h-3.5 w-3.5" />
        {enabled ? "停用" : "启用"}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="删除"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        disabled={busy}
        onClick={() => setConfirmOpen(true)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <ConfirmDialog
        open={confirmOpen}
        title="删除壁纸"
        description={`确定要删除「${name}」吗？壁纸文件将一并删除，删除后无法恢复。`}
        loading={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
```

- [ ] **Step 4: Create the form component**

Create `src/components/admin/wallpaper-form.tsx`:

```tsx
"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Film, Globe, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { wallpaperSchema } from "@/lib/validators";

type WallpaperFormValues = z.infer<typeof wallpaperSchema>;

type UploadKind = "video" | "web";

const UPLOAD_CONFIG: Record<UploadKind, { accept: string; endpoint: string; hint: string; label: string }> = {
  video: {
    accept: "video/mp4,video/webm",
    endpoint: "/api/admin/upload/video",
    hint: "支持 MP4 / WebM，最大 200MB（Wallpaper Engine 视频壁纸可直接上传）",
    label: "选择视频文件",
  },
  web: {
    accept: ".zip",
    endpoint: "/api/admin/upload/wallpaper-zip",
    hint: "上传壁纸文件夹打包的 zip（需含 index.html），最大 100MB",
    label: "选择 zip 压缩包",
  },
};

export function WallpaperForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<UploadKind>("video");
  const [uploading, setUploading] = useState(false);
  const [src, setSrc] = useState("");
  const [poster, setPoster] = useState("");
  const [posterUploading, setPosterUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<WallpaperFormValues>({
    resolver: zodResolver(wallpaperSchema),
    defaultValues: { name: "", type: "video", src: "", poster: "" },
  });

  function switchKind(next: UploadKind) {
    if (next === kind) return;
    setKind(next);
    setSrc(""); // 类型切换后旧文件地址失效，清空重传
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(UPLOAD_CONFIG[kind].endpoint, { method: "POST", body: formData });
      const result = (await response.json()) as { success: boolean; data?: { url: string }; error?: string };
      if (!response.ok || !result.success) {
        setError(result.error ?? "上传失败");
        setUploading(false);
        return;
      }
      setSrc(result.data!.url);
    } catch {
      setError("上传失败，请稍后重试");
    }
    setUploading(false);
  }

  async function handlePosterUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPosterUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/upload/image", { method: "POST", body: formData });
      const result = (await response.json()) as { success: boolean; data?: { url: string }; error?: string };
      if (!response.ok || !result.success) {
        setError(result.error ?? "封面上传失败");
        setPosterUploading(false);
        return;
      }
      setPoster(result.data!.url);
    } catch {
      setError("封面上传失败，请稍后重试");
    }
    setPosterUploading(false);
  }

  async function onSubmit(values: WallpaperFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/wallpapers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, src, poster }),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        setSaving(false);
        return;
      }
      router.push("/admin/wallpapers");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-2xl flex-col gap-5">
      {/* 壁纸类型 */}
      <div className="flex flex-col gap-2">
        <Label>壁纸类型</Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={kind === "video" ? "primary" : "outline"}
            size="sm"
            onClick={() => switchKind("video")}
          >
            <Film className="mr-1.5 h-3.5 w-3.5" />
            视频壁纸
          </Button>
          <Button
            type="button"
            variant={kind === "web" ? "primary" : "outline"}
            size="sm"
            onClick={() => switchKind("web")}
          >
            <Globe className="mr-1.5 h-3.5 w-3.5" />
            网页壁纸
          </Button>
        </div>
      </div>

      {/* 文件上传 */}
      <div className="flex flex-col gap-2">
        <Label>壁纸文件</Label>
        <input
          ref={fileInputRef}
          type="file"
          accept={UPLOAD_CONFIG[kind].accept}
          className="hidden"
          onChange={handleFileUpload}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? "上传中..." : src ? "重新选择文件" : UPLOAD_CONFIG[kind].label}
        </Button>
        <p className="text-xs text-muted-foreground">{UPLOAD_CONFIG[kind].hint}</p>
        {src && <p className="text-xs text-green-600 dark:text-green-400">✓ 文件已上传</p>}
      </div>

      {/* 封面图（仅视频壁纸，可选） */}
      {kind === "video" && (
        <div className="flex flex-col gap-2">
          <Label>封面图（可选）</Label>
          <input
            ref={posterInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handlePosterUpload}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => posterInputRef.current?.click()}
            disabled={posterUploading}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {posterUploading ? "上传中..." : poster ? "重新选择封面" : "选择封面图片"}
          </Button>
          <p className="text-xs text-muted-foreground">
            用户开启「减少动态效果」时显示这张静帧；不传则回落墨纹背景
          </p>
          {poster && (
            <div className="relative h-28 w-48 overflow-hidden rounded-md border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={poster} alt="封面预览" className="h-full w-full object-cover" />
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="name">壁纸名称</Label>
        <Input id="name" placeholder="如：雨夜霓虹" {...register("name")} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      <input type="hidden" {...register("type")} value={kind} />

      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/admin/wallpapers")} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>添加壁纸</Button>
      </div>
    </form>
  );
}
```

- [ ] **Step 5: Create the new page**

Create `src/app/admin/(protected)/wallpapers/new/page.tsx`:

```tsx
import { WallpaperForm } from "@/components/admin/wallpaper-form";

export const metadata = { title: "添加壁纸" };

export default function NewWallpaperPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">添加壁纸</h1>
      <WallpaperForm />
    </div>
  );
}
```

- [ ] **Step 6: Verify types compile + check Badge exists**

```bash
cd "d:/person web" && npx tsc --noEmit
```

Expected: no errors.（`@/components/ui/badge` 已确认存在，可直接使用）

- [ ] **Step 7: Commit**

```bash
git add src/components/admin/admin-sidebar.tsx src/components/admin/wallpaper-form.tsx src/components/admin/wallpaper-actions.tsx "src/app/admin/(protected)/wallpapers/"
git commit -m "feat(admin): add wallpaper management UI"
```

---

### Task 7: Public Site Background

**Files:**
- Create: `src/components/public/site-background.tsx`
- Modify: `src/app/u/[username]/layout.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `Wallpaper` rows (`type`/`src`/`poster`) from DB; `InkWallpaper` component (existing)
- Produces: `SiteBackground({ wallpaper }: { wallpaper: { type: string; src: string; poster: string | null } | null })` — renders the full background layer stack; CSS classes `.site-bg`, `.site-bg-motion`, `.site-bg-still`, `.bg-scrim`

- [ ] **Step 1: Add background CSS to `src/app/globals.css`**

Append after the `.grain-overlay` block (before the 动效 section):

```css
/* =========================================================
   动态壁纸背景层（Wallpaper Engine）
   层序：墨纹(z-0) → 壁纸(z-0，DOM 靠后) → 纸感蒙层(z-0) → 颗粒(z-1) → 内容(relative)
   ========================================================= */
.site-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border: 0;
}
/* 动效层：仅在允许动效时显示 */
@media (prefers-reduced-motion: reduce) {
  .site-bg-motion {
    display: none;
  }
}
/* 静帧层：仅在 reduced-motion 下显示 */
@media (prefers-reduced-motion: no-preference) {
  .site-bg-still {
    display: none;
  }
}
/* 纸感蒙层：压住壁纸保证衬线正文可读（亮=纸、暗=墨）；浓度可按截图效果微调 */
.bg-scrim {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: hsl(246 245 241 / 0.72);
}
.dark .bg-scrim {
  background: hsl(16 16 20 / 0.62);
}
```

- [ ] **Step 2: Create `SiteBackground`**

Create `src/components/public/site-background.tsx`:

```tsx
"use client";

import { useEffect, useRef } from "react";
import { InkWallpaper } from "@/components/brand/ink-wallpaper";

export type SiteWallpaper = {
  type: string;
  src: string;
  poster: string | null;
};

/**
 * 全站动态背景（Wallpaper Engine）：
 *  - 无启用壁纸 → 生成式墨纹（原行为）；
 *  - video → 全屏静音循环视频；标签页隐藏时暂停（对齐墨纹停帧行为）；
 *  - web  → sandbox iframe（无 allow-same-origin，第三方 JS 触不到主站会话）。
 * reduced-motion：动效层由 CSS（.site-bg-motion）隐藏，露出海报静帧
 * （.site-bg-still）或底下的墨纹；墨纹组件自身也只画一帧。
 * 蒙层只伴随动效层出现（同为 .site-bg-motion），静帧/墨纹不需要。
 */
export function SiteBackground({ wallpaper }: { wallpaper: SiteWallpaper | null }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (wallpaper?.type !== "video") return;
    function onVisibility() {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) {
        video.pause();
      } else {
        void video.play().catch(() => {});
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [wallpaper?.type]);

  const active = wallpaper?.type === "video" || wallpaper?.type === "web";

  return (
    <>
      <InkWallpaper />
      {wallpaper?.type === "video" && (
        <>
          <video
            ref={videoRef}
            src={wallpaper.src}
            poster={wallpaper.poster ?? undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            className="site-bg site-bg-motion pointer-events-none"
          />
          {wallpaper.poster && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={wallpaper.poster}
              alt=""
              aria-hidden="true"
              className="site-bg site-bg-still pointer-events-none"
            />
          )}
        </>
      )}
      {wallpaper?.type === "web" && (
        <iframe
          src={wallpaper.src}
          title="动态壁纸"
          sandbox="allow-scripts"
          aria-hidden="true"
          className="site-bg site-bg-motion pointer-events-none"
        />
      )}
      {active && <div aria-hidden="true" className="bg-scrim site-bg-motion" />}
    </>
  );
}
```

- [ ] **Step 3: Wire the layout**

In `src/app/u/[username]/layout.tsx`:

1. Replace the import:

```tsx
// 旧：
import { InkWallpaper } from "@/components/brand/ink-wallpaper";
// 新：
import { SiteBackground } from "@/components/public/site-background";
```

2. Inside `SiteLayout`, after `computeSiteSeed`, add the query:

```tsx
  const wallpaper = await prisma.wallpaper.findFirst({
    where: { userId: user.id, enabled: true },
    select: { type: true, src: true, poster: true },
  });
```

3. In the JSX, replace `<InkWallpaper />` with:

```tsx
        <SiteBackground wallpaper={wallpaper} />
```

- [ ] **Step 4: Verify types compile**

```bash
cd "d:/person web" && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/public/site-background.tsx "src/app/u/[username]/layout.tsx" src/app/globals.css
git commit -m "feat(public): render dynamic wallpaper background"
```

---

### Task 8: Middleware CSP Headers

**Files:**
- Modify: `src/middleware.ts`

**Interfaces:**
- Produces: responses for `/uploads/**/wallpapers/**` carry `Content-Security-Policy: sandbox allow-scripts`; all `/uploads/**` carry `X-Content-Type-Options: nosniff`

- [ ] **Step 1: Rewrite `src/middleware.ts`**

```ts
import { withAuth, type NextRequestWithAuth } from "next-auth/middleware";

// 网页壁纸是第三方任意 JS：直接访问其文件也要被浏览器沙箱隔离（绕过 iframe 的兜底）。
const authMiddleware = withAuth({
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ req, token }) {
      const path = req.nextUrl.pathname;
      // 后台及后台接口：登录即可；用户管理与全局设置仅 ADMIN
      if (path.startsWith("/api/admin/users") || path.startsWith("/api/admin/settings")) {
        return token?.role === "ADMIN";
      }
      if (path.startsWith("/admin") || path.startsWith("/api/admin")) {
        return Boolean(token);
      }
      // 前台（/、/u/*、/login、/register、静态资源、上传文件等）公开
      return true;
    },
  },
});

export default async function middleware(req: NextRequestWithAuth) {
  const res = await authMiddleware(req);
  const path = req.nextUrl.pathname;
  if (path.startsWith("/uploads/")) {
    res.headers.set("X-Content-Type-Options", "nosniff");
    if (path.includes("/wallpapers/")) {
      res.headers.set("Content-Security-Policy", "sandbox allow-scripts");
    }
  }
  return res;
}

export const config = {
  matcher: [
    // 注意：uploads 不再排除——壁纸 HTML 需要 CSP sandbox 响应头；
    // 常规图片/字体扩展名仍跳过以减负（壁纸 index.html 不在排除名单里）
    "/((?!api/auth|api/register|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|login|admin/login|register|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|woff2?)$).*)",
  ],
};
```

Key change vs. the old file: `uploads/` was removed from the matcher's negation list (previously uploads never reached middleware, so response headers were impossible to add there).

- [ ] **Step 2: Verify types compile**

```bash
cd "d:/person web" && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/middleware.ts
git commit -m "feat(security): sandbox wallpaper responses via CSP headers"
```

---

### Task 9: Workshop Scanner Script (Optional Helper)

**Files:**
- Create: `scripts/scan-wallpapers.mjs`

**Interfaces:**
- Produces: CLI `node scripts/scan-wallpapers.mjs [workshopDir]` printing every workshop wallpaper classified as `web` / `video` / `scene` / `app`

- [ ] **Step 1: Create the script**

```js
#!/usr/bin/env node
/**
 * 扫描 Wallpaper Engine 工坊目录，按类型列出壁纸：
 *   web   → 含 index.html（网页壁纸，浏览器可用）
 *   video → 含 .mp4 / .webm（视频壁纸，可直接上传）
 *   scene → 仅 .pkg（浏览器不支持）
 *   app   → 含 .exe（不支持）
 *
 * 用法：node scripts/scan-wallpapers.mjs [workshopDir]
 * workshopDir 默认自动探测常见 Steam 库路径。
 */
import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { homedir } from "node:os";

const CANDIDATES = [
  "C:/Program Files (x86)/Steam/steamapps/workshop/content/431960",
  "D:/Steam/steamapps/workshop/content/431960",
  "D:/SteamLibrary/steamapps/workshop/content/431960",
  "E:/SteamLibrary/steamapps/workshop/content/431960",
  path.join(homedir(), "AppData/Roaming/Steam/steamapps/workshop/content/431960"),
];

const dir = process.argv[2] ?? CANDIDATES.find((d) => existsSync(d));
if (!dir || !existsSync(dir)) {
  console.error("未找到 Wallpaper Engine 工坊目录，请把路径作为参数传入：");
  console.error('  node scripts/scan-wallpapers.mjs "<steamapps>/workshop/content/431960"');
  process.exit(1);
}

const ids = await readdir(dir);
const rows = [];

for (const id of ids) {
  const itemDir = path.join(dir, id);
  let files;
  try {
    files = await readdir(itemDir, { recursive: true });
  } catch {
    continue;
  }
  const lower = files.map((f) => f.toLowerCase());
  let title = id;
  const projectFile = files.find((f) => f.toLowerCase() === "project.json");
  if (projectFile) {
    try {
      title = JSON.parse(await readFile(path.join(itemDir, projectFile), "utf8")).title ?? id;
    } catch {
      // 读取失败就用 id 当标题
    }
  }
  const has = (pred) => lower.some(pred);
  const type = has((f) => f.endsWith("index.html"))
    ? "web"
    : has((f) => f.endsWith(".mp4") || f.endsWith(".webm"))
      ? "video"
      : has((f) => f.endsWith(".exe"))
        ? "app"
        : "scene";
  const media = files.find((f) => /\.(mp4|webm)$/i.test(f));
  rows.push({ id, title, type, file: type === "video" ? (media ?? "—") : type === "web" ? "index.html" : "—" });
}

rows.sort((a, b) => (a.type === b.type ? a.title.localeCompare(b.title) : a.type.localeCompare(b.type)));
console.log(`共 ${rows.length} 个工坊壁纸（${dir}）\n`);
for (const r of rows) {
  console.log(`[${r.type.padEnd(5)}] ${r.title}`);
  console.log(`        id=${r.id}  文件=${r.file}`);
}
console.log("\nweb / video 类型可直接上传使用；scene / app 浏览器不支持。");
```

- [ ] **Step 2: Smoke-run it**

```bash
cd "d:/person web" && node scripts/scan-wallpapers.mjs
```

Expected: either a classified listing (if Steam library found) or the friendly「未找到…请传入路径」message. Both are pass states; a crash is not.

- [ ] **Step 3: Commit**

```bash
git add scripts/scan-wallpapers.mjs
git commit -m "chore(scripts): add WE workshop wallpaper scanner"
```

---

### Task 10: End-to-End Verification

**Files:** none (verification only)

**Interfaces:**
- Consumes: everything above; a real Wallpaper Engine wallpaper file (video .mp4, and a web wallpaper folder zipped with `index.html` at root)

- [ ] **Step 1: Build check**

```bash
cd "d:/person web" && pnpm build
```

Expected: build succeeds.

- [ ] **Step 2: Start dev server (check for an existing one first!)**

```bash
netstat -ano | grep :3000 || echo "port free"
```

If port 3000 is busy, an existing dev server is already running — use it, do NOT start a second one (Windows machine freezes with two). Otherwise:

```bash
cd "d:/person web" && pnpm dev
```

(run in background; log to `.dev-server.log`)

- [ ] **Step 3: Admin flow (manual, browser)**

1. Log into `/admin`, open 壁纸背景 → empty state shows
2. 添加壁纸 → 视频壁纸 → upload a real WE .mp4 → ✓ 文件已上传 → name it → 添加壁纸
3. Back on list: card shows looping preview → click 启用 → badge 使用中 shows
4. Add a second wallpaper (web type): zip a WE web wallpaper folder (with `index.html` at zip root) → upload → 启用 → first one auto-disabled (only one 使用中 badge)
5. Upload rejection checks: renamed `.txt` as video → 「仅支持 MP4 / WebM 格式的视频」; zip without index.html → the 压缩 hint message; zip with a `../` entry → 非法路径 message
6. Delete the video wallpaper → row disappears; verify `public/uploads/<uid>/videos/` file is gone

- [ ] **Step 4: Public page screenshots (headless Edge, established flow)**

```bash
"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless --disable-gpu --window-size=1440,900 --force-device-scale-factor=1.5 --screenshot="d:/person web/.shot-video.png" "http://localhost:3000/u/admin"
```

Check `.shot-video.png`: wallpaper visible behind content, scrim keeps serif text readable (light mode). Repeat for:

- dark mode (toggle theme first or append theme cookie as applicable)
- a `/u/admin/blog/...` article page (readability in prose)
- reduced motion: add `--force-prefers-reduced-motion` → poster frame (or ink wallpaper if no poster) shows instead of video
- web wallpaper state: iframe renders the wallpaper (this screenshot tells you if middleware/iframe headers break anything)

Tune `.bg-scrim` opacity in `globals.css` if text contrast is poor or the wallpaper is too washed out (start 0.72 light / 0.62 dark).

- [ ] **Step 5: CSP header verification**

```bash
curl -sI "http://localhost:3000/uploads/<uid>/wallpapers/<folderId>/index.html" | grep -iE "content-security-policy|x-content-type"
```

Expected: both headers present (`Content-Security-Policy: sandbox allow-scripts`). Also open the wallpaper URL directly in a normal browser tab — the page should render sandboxed (localStorage access throws, `document.cookie` is isolated).

**Contingency (spec):** if the CSP header does NOT appear on static file responses, the middleware-static-files assumption failed → add a forwarding route handler under `/uploads/...` that sets headers explicitly and point wallpaper `src` through it. Document which path was taken in the commit message of the fix.

- [ ] **Step 6: Stop the dev server you started**

Kill the background process; confirm `.dev-server.log` has no unexpected errors.

---

## Self-Review Notes

- Spec coverage: model (T1), types/validators (T2), video upload (T3), zip upload + zip-slip + auto-drill + bombs (T4), CRUD + enable transaction + file cleanup (T5), admin UI + sidebar (T6), public rendering + scrim + reduced-motion + visibility pause (T7), middleware CSP + nosniff + matcher change (T8), scanner (T9), all spec 测试方式 items mapped into T10 steps
- Type consistency: `WallpaperListItem`/`wallpaperSchema`/`wallpaperUpdateSchema` names used identically across T2/T5/T6; `SiteWallpaper` shape matches the layout's `select` in T7; upload endpoint response shapes (`{ url, filename }` / `{ url, folder }`) match form usage in T6
- Known deferred (by design, per spec): no edit page in v1; poster files not garbage-collected on wallpaper delete; PostgreSQL schema currently lacks the Photo model from earlier work — out of scope here, only `Wallpaper` is added
