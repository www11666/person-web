# 音乐管理功能 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a full music management subsystem — database model, audio upload, CRUD API, admin UI, and player data-source migration — so admins can import and manage songs (e.g. 邓紫棋) through the backend.

**Architecture:** New Prisma `Track` model with owner-scoped CRUD. Audio files uploaded via a new dedicated endpoint (mp3/wav/ogg/flac, 50MB limit). Public `/api/tracks` serves the playlist. The existing `MusicPlayer` component switches from hardcoded config to API data.

**Tech Stack:** Next.js 14 App Router, Prisma 5 (SQLite dev / PostgreSQL prod), Zod, react-hook-form, NextAuth, Tailwind CSS, lucide-react icons.

**Spec:** `docs/superpowers/specs/2026-08-27-music-management-design.md`

## Global Constraints

- Dual schema: every Prisma model change must go in BOTH `prisma/schema.prisma` (SQLite) AND `prisma/schema.postgresql.prisma` (PostgreSQL)
- API responses use `ok()` / `fail()` from `@/lib/api` with `ApiResponse<T>` shape
- Auth: `requireUser()` for admin routes, no auth for public `/api/tracks`
- Owner scoping: `ownerWhere(session)` for list queries; ownership check for update/delete
- Zod validation in `src/lib/validators.ts` for all form inputs
- Admin forms use react-hook-form + zodResolver, call API via fetch, then `router.push()` + `router.refresh()`
- File uploads go to `public/uploads/{userId}/` with `{timestamp}-{uuid}.{ext}` naming
- No new npm dependencies

---

## File Map

### New Files
| File | Responsibility |
|------|---------------|
| `src/app/api/admin/upload/audio/route.ts` | Audio file upload endpoint |
| `src/app/api/admin/tracks/route.ts` | Admin: list + create tracks |
| `src/app/api/admin/tracks/[id]/route.ts` | Admin: update + delete track |
| `src/app/api/tracks/route.ts` | Public: serve playlist |
| `src/components/admin/track-form.tsx` | Track create/edit form |
| `src/components/admin/track-actions.tsx` | Track list row actions (edit/delete) |
| `src/app/admin/(protected)/tracks/page.tsx` | Track list page |
| `src/app/admin/(protected)/tracks/new/page.tsx` | New track page |
| `src/app/admin/(protected)/tracks/[id]/edit/page.tsx` | Edit track page |

### Modified Files
| File | Change |
|------|--------|
| `prisma/schema.prisma` | Add `Track` model |
| `prisma/schema.postgresql.prisma` | Add `Track` model |
| `src/lib/validators.ts` | Add `trackSchema` |
| `src/types/index.ts` | Add `TrackListItem` type |
| `src/components/admin/admin-sidebar.tsx` | Add "音乐管理" nav item |
| `src/components/public/music-player.tsx` | Fetch tracks from API instead of hardcoded config |
| `next.config.mjs` | Add `api.bodySizeLimit: '50mb'` |

---

### Task 1: Database Schema — Track Model

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `prisma/schema.postgresql.prisma`

**Interfaces:**
- Produces: `Track` Prisma model available for all subsequent tasks

- [ ] **Step 1: Add Track model to SQLite schema**

Add to the end of `prisma/schema.prisma` (before the empty final line):

```prisma
model Track {
  id         String   @id @default(cuid())
  title      String
  artist     String
  album      String?
  cover      String?
  src        String
  sourceType String   @default("url")
  duration   Float?
  sortOrder  Int      @default(0)
  userId     String
  owner      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([userId])
  @@index([sortOrder])
}
```

Also add `tracks Track[]` to the `User` model relations (after the `friends` line):

```prisma
  tracks     Track[]
```

- [ ] **Step 2: Add Track model to PostgreSQL schema**

Add the same `Track` model to `prisma/schema.postgresql.prisma` (at the end), and add `tracks Track[]` to the `User` model there too.

- [ ] **Step 3: Run migration**

```bash
cd "d:/person web" && npx prisma migrate dev --name add-track
```

Expected: migration created, Prisma client regenerated, no errors.

- [ ] **Step 4: Commit**

```bash
git add prisma/
git commit -m "feat(db): add Track model for music management"
```

---

### Task 2: Types & Validator

**Files:**
- Modify: `src/types/index.ts`
- Modify: `src/lib/validators.ts`

**Interfaces:**
- Consumes: Track model fields from Task 1
- Produces: `TrackListItem` type, `trackSchema` Zod schema — used by Tasks 4-7

- [ ] **Step 1: Add TrackListItem type**

Append to `src/types/index.ts`:

```typescript
/** 音乐曲目列表项 */
export interface TrackListItem {
  id: string;
  title: string;
  artist: string;
  album: string | null;
  cover: string | null;
  src: string;
  sourceType: string;
  duration: number | null;
  sortOrder: number;
  createdAt: Date;
}
```

- [ ] **Step 2: Add trackSchema validator**

Append to `src/lib/validators.ts`:

```typescript
/** 音乐曲目表单 */
export const trackSchema = z.object({
  title: z.string().trim().min(1, "歌曲名不能为空").max(100, "歌曲名过长"),
  artist: z.string().trim().min(1, "歌手名不能为空").max(50, "歌手名过长"),
  album: z.string().trim().max(100, "专辑名过长").optional().or(z.literal("")),
  cover: z.string().trim().max(500, "封面地址过长").optional().or(z.literal("")),
  src: z.string().trim().min(1, "请提供音频来源").max(2000, "音频地址过长"),
  sourceType: z.enum(["upload", "url"]).default("url"),
  duration: z.number().positive().nullable().optional(),
});
```

- [ ] **Step 3: Commit**

```bash
git add src/types/index.ts src/lib/validators.ts
git commit -m "feat(types): add TrackListItem type and trackSchema validator"
```

---

### Task 3: Audio Upload Endpoint

**Files:**
- Create: `src/app/api/admin/upload/audio/route.ts`
- Modify: `next.config.mjs`

**Interfaces:**
- Produces: `POST /api/admin/upload/audio` → `{ url: string, filename: string }`

- [ ] **Step 1: Increase API body size limit**

In `next.config.mjs`, add `api` config:

```javascript
const nextConfig = {
  api: {
    bodySizeLimit: "50mb",
  },
  images: {
    // ...existing
```

- [ ] **Step 2: Create audio upload route**

Create `src/app/api/admin/upload/audio/route.ts`:

```typescript
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ok, fail, requireUser } from "@/lib/api";

const MAX_SIZE = 50 * 1024 * 1024; // 50MB
const MAX_BODY_SIZE = MAX_SIZE + 1024 * 1024;

/** 音频魔数签名检测 */
const AUDIO_SIGNATURES: Array<{
  ext: string;
  match: (buf: Buffer) => boolean;
}> = [
  {
    ext: "mp3",
    match: (b) =>
      b.length >= 3 &&
      ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || // ID3
        (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)),          // FF FB/F3/F2
  },
  {
    ext: "wav",
    match: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString("ascii") === "RIFF" &&
      b.subarray(8, 12).toString("ascii") === "WAVE",
  },
  {
    ext: "ogg",
    match: (b) =>
      b.length >= 4 &&
      b.subarray(0, 4).toString("ascii") === "OggS",
  },
  {
    ext: "flac",
    match: (b) =>
      b.length >= 4 &&
      b.subarray(0, 4).toString("ascii") === "fLaC",
  },
];

function detectAudioType(buf: Buffer): string | null {
  for (const sig of AUDIO_SIGNATURES) {
    if (sig.match(buf)) return sig.ext;
  }
  return null;
}

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  const userId = session.user?.id;
  if (!userId) return fail("登录状态异常，请重新登录", 401);

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_BODY_SIZE) {
      return fail("音频文件不能超过 50MB", 413);
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return fail("请选择要上传的音频文件", 400);
    }

    if (file.size > MAX_SIZE) {
      return fail("音频文件不能超过 50MB", 400);
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const extension = detectAudioType(bytes);
    if (!extension) {
      return fail("仅支持 MP3 / WAV / OGG / FLAC 格式的音频", 400);
    }

    const filename = `${Date.now()}-${randomUUID()}.${extension}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", userId, "audio");
    const filePath = path.join(uploadDir, filename);

    await mkdir(uploadDir, { recursive: true });
    await writeFile(filePath, bytes);

    return ok({ url: `/uploads/${userId}/audio/${filename}`, filename }, { status: 201 });
  } catch (error) {
    console.error("音频上传失败：", error);
    return fail("上传失败，请稍后重试", 500);
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/admin/upload/audio/ next.config.mjs
git commit -m "feat(upload): add audio upload endpoint with magic-number validation"
```

---

### Task 4: Admin Track API Routes

**Files:**
- Create: `src/app/api/admin/tracks/route.ts`
- Create: `src/app/api/admin/tracks/[id]/route.ts`

**Interfaces:**
- Consumes: `trackSchema` from Task 2
- Produces: CRUD endpoints consumed by admin UI (Task 6) and public endpoint (Task 5)

- [ ] **Step 1: Create admin tracks list + create route**

Create `src/app/api/admin/tracks/route.ts`:

```typescript
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { trackSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  readJsonBody,
} from "@/lib/api";

/** 后台曲目列表 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const tracks = await prisma.track.findMany({
      where: ownerWhere(session),
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return ok(tracks);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建曲目 */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = trackSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const max = await prisma.track.aggregate({ _max: { sortOrder: true } });
    const sortOrder = (max._max.sortOrder ?? -1) + 1;

    const track = await prisma.track.create({
      data: {
        title: parsed.data.title,
        artist: parsed.data.artist,
        album: parsed.data.album || null,
        cover: parsed.data.cover || null,
        src: parsed.data.src,
        sourceType: parsed.data.sourceType,
        duration: parsed.data.duration ?? null,
        sortOrder,
        userId: session.user.id,
      },
    });
    return ok(track, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 2: Create admin tracks update + delete route**

Create `src/app/api/admin/tracks/[id]/route.ts`:

```typescript
import { prisma } from "@/lib/prisma";
import { trackSchema } from "@/lib/validators";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 更新曲目 */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = trackSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const owned = await prisma.track.findFirst({
      where:
        session.user.role === "ADMIN"
          ? { id: params.id }
          : { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("曲目不存在", 404);

    const track = await prisma.track.update({
      where: { id: params.id },
      data: {
        title: parsed.data.title,
        artist: parsed.data.artist,
        album: parsed.data.album || null,
        cover: parsed.data.cover || null,
        src: parsed.data.src,
        sourceType: parsed.data.sourceType,
        duration: parsed.data.duration ?? null,
      },
    });
    return ok(track);
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("曲目不存在", 404);
    return handleApiError(error);
  }
}

/** 删除曲目 */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const where =
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id };
    const result = await prisma.track.deleteMany({ where });
    if (result.count === 0) return fail("曲目不存在", 404);
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("曲目不存在", 404);
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/admin/tracks/
git commit -m "feat(api): add admin track CRUD endpoints"
```

---

### Task 5: Public Tracks API

**Files:**
- Create: `src/app/api/tracks/route.ts`

**Interfaces:**
- Consumes: Track model from Task 1
- Produces: `GET /api/tracks` — public playlist endpoint consumed by MusicPlayer (Task 8)

- [ ] **Step 1: Create public tracks route**

Create `src/app/api/tracks/route.ts`:

```typescript
import { prisma } from "@/lib/prisma";
import { ok, fail, handleApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

/** 公开曲目列表（播放器使用） */
export async function GET() {
  try {
    const tracks = await prisma.track.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        artist: true,
        album: true,
        cover: true,
        src: true,
        duration: true,
      },
    });
    return ok(tracks);
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/tracks/
git commit -m "feat(api): add public tracks endpoint for music player"
```

---

### Task 6: Admin Sidebar + Track Form Component

**Files:**
- Modify: `src/components/admin/admin-sidebar.tsx`
- Create: `src/components/admin/track-form.tsx`
- Create: `src/components/admin/track-actions.tsx`

**Interfaces:**
- Consumes: `trackSchema`, `TrackListItem` from Task 2
- Produces: `TrackForm` component (used by Task 7 pages), `TrackActions` component (used by Task 7 list page), sidebar nav entry

- [ ] **Step 1: Add Music to sidebar**

In `src/components/admin/admin-sidebar.tsx`, add `Music` to the lucide-react import:

```typescript
import {
  LayoutDashboard,
  FileText,
  FolderOpen,
  Tags,
  Settings,
  ExternalLink,
  LogOut,
  Newspaper,
  FolderGit2,
  StickyNote,
  Link2,
  MessageSquare,
  UserCircle,
  Users,
  Music,
} from "lucide-react";
```

Add the nav item to `COMMON_ITEMS` array, after the `tags` entry:

```typescript
  { href: "/admin/tracks", label: "音乐管理", icon: Music, group: CONTENT_GROUP },
```

- [ ] **Step 2: Create track form component**

Create `src/components/admin/track-form.tsx`:

```typescript
"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Upload, Link as LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trackSchema } from "@/lib/validators";
import type { TrackListItem } from "@/types";

type TrackFormValues = z.infer<typeof trackSchema>;

export function TrackForm({ track }: { track?: TrackListItem }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState<"upload" | "url">(track?.sourceType === "upload" ? "upload" : "url");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<TrackFormValues>({
    resolver: zodResolver(trackSchema),
    defaultValues: track
      ? {
          title: track.title,
          artist: track.artist,
          album: track.album ?? "",
          cover: track.cover ?? "",
          src: track.src,
          sourceType: (track.sourceType as "upload" | "url") ?? "url",
          duration: track.duration,
        }
      : { title: "", artist: "", album: "", cover: "", src: "", sourceType: "url", duration: null },
  });

  const srcValue = watch("src");

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/upload/audio", { method: "POST", body: formData });
      const result = (await response.json()) as { success: boolean; data?: { url: string }; error?: string };
      if (!response.ok || !result.success) {
        setError(result.error ?? "上传失败");
        setUploading(false);
        return;
      }
      setValue("src", result.data!.url, { shouldValidate: true });
      setValue("sourceType", "upload", { shouldValidate: true });
    } catch {
      setError("上传失败，请稍后重试");
    }
    setUploading(false);
  }

  async function onSubmit(values: TrackFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(track ? `/api/admin/tracks/${track.id}` : "/api/admin/tracks", {
        method: track ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, sourceType }),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        setSaving(false);
        return;
      }
      router.push("/admin/tracks");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">歌曲名</Label>
        <Input id="title" placeholder="如：泡沫" {...register("title")} />
        {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="artist">歌手</Label>
        <Input id="artist" placeholder="如：邓紫棋" {...register("artist")} />
        {errors.artist && <p className="text-xs text-destructive">{errors.artist.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="album">专辑（可选）</Label>
        <Input id="album" placeholder="如：Xposed" {...register("album")} />
        {errors.album && <p className="text-xs text-destructive">{errors.album.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="cover">封面图地址（可选）</Label>
        <Input id="cover" placeholder="/uploads/cover.jpg 或 https://..." {...register("cover")} />
        {errors.cover && <p className="text-xs text-destructive">{errors.cover.message}</p>}
      </div>

      {/* 音频来源切换 */}
      <div className="flex flex-col gap-2">
        <Label>音频来源</Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={sourceType === "upload" ? "default" : "outline"}
            size="sm"
            onClick={() => setSourceType("upload")}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            上传文件
          </Button>
          <Button
            type="button"
            variant={sourceType === "url" ? "default" : "outline"}
            size="sm"
            onClick={() => setSourceType("url")}
          >
            <LinkIcon className="mr-1.5 h-3.5 w-3.5" />
            填写链接
          </Button>
        </div>

        {sourceType === "upload" ? (
          <div className="flex flex-col gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp3,.wav,.ogg,.flac,audio/mpeg,audio/wav,audio/ogg,audio/flac"
              className="hidden"
              onChange={handleFileUpload}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? "上传中..." : srcValue && sourceType === "upload" ? "重新选择文件" : "选择音频文件"}
            </Button>
            <p className="text-xs text-muted-foreground">支持 MP3 / WAV / OGG / FLAC，最大 50MB</p>
            {srcValue && sourceType === "upload" && (
              <p className="text-xs text-green-600 dark:text-green-400">✓ 音频已上传</p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Input placeholder="https://example.com/song.mp3" {...register("src")} />
            <p className="text-xs text-muted-foreground">填写在线音频的直链地址</p>
          </div>
        )}
        {errors.src && <p className="text-xs text-destructive">{errors.src.message}</p>}
      </div>

      <input type="hidden" {...register("sourceType")} value={sourceType} />

      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/admin/tracks")} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>{track ? "保存修改" : "添加歌曲"}</Button>
      </div>
    </form>
  );
}
```

- [ ] **Step 3: Create track actions component**

Create `src/components/admin/track-actions.tsx`:

```typescript
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function TrackActions({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/tracks/${id}`, { method: "DELETE" });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "删除失败");
        setDeleting(false);
        return;
      }
      setConfirmOpen(false);
      router.refresh();
    } catch {
      setError("删除失败，请稍后重试");
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <Link
          href={`/admin/tracks/${id}/edit`}
          aria-label="编辑"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <Pencil className="h-4 w-4" />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          aria-label="删除"
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <ConfirmDialog
        open={confirmOpen}
        title="删除歌曲"
        description={`确定要删除「${title}」吗？删除后无法恢复。`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add src/components/admin/admin-sidebar.tsx src/components/admin/track-form.tsx src/components/admin/track-actions.tsx
git commit -m "feat(admin): add track form, actions, and sidebar nav entry"
```

---

### Task 7: Admin Track Pages

**Files:**
- Create: `src/app/admin/(protected)/tracks/page.tsx`
- Create: `src/app/admin/(protected)/tracks/new/page.tsx`
- Create: `src/app/admin/(protected)/tracks/[id]/edit/page.tsx`

**Interfaces:**
- Consumes: `TrackForm` from Task 6, `TrackActions` from Task 6, `TrackListItem` from Task 2

- [ ] **Step 1: Create tracks list page**

Create `src/app/admin/(protected)/tracks/page.tsx`:

```typescript
import Link from "next/link";
import { Plus, Music } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { TrackActions } from "@/components/admin/track-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "音乐管理" };

export default async function AdminTracksPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const tracks = await prisma.track.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">音乐管理</h1>
        <Link href="/admin/tracks/new">
          <Button>
            <Plus className="h-4 w-4" />
            添加歌曲
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>歌曲列表（共 {tracks.length} 首）</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>歌曲名</TableHead>
                <TableHead>歌手</TableHead>
                <TableHead>来源</TableHead>
                <TableHead>排序</TableHead>
                <TableHead>日期</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tracks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                    <Music className="mx-auto mb-2 h-8 w-8 opacity-30" />
                    还没有歌曲，点击「添加歌曲」开始导入
                  </TableCell>
                </TableRow>
              ) : (
                tracks.map((track) => (
                  <TableRow key={track.id}>
                    <TableCell className="font-medium">{track.title}</TableCell>
                    <TableCell className="text-muted-foreground">{track.artist}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {track.sourceType === "upload" ? "已上传" : "外部链接"}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{track.sortOrder}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(track.createdAt)}</TableCell>
                    <TableCell>
                      <TrackActions id={track.id} title={track.title} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 2: Create new track page**

Create `src/app/admin/(protected)/tracks/new/page.tsx`:

```typescript
import { TrackForm } from "@/components/admin/track-form";

export const metadata = { title: "添加歌曲" };

export default function NewTrackPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">添加歌曲</h1>
      <TrackForm />
    </div>
  );
}
```

- [ ] **Step 3: Create edit track page**

Create `src/app/admin/(protected)/tracks/[id]/edit/page.tsx`:

```typescript
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TrackForm } from "@/components/admin/track-form";
import type { TrackListItem } from "@/types";

export const metadata = { title: "编辑歌曲" };

export default async function EditTrackPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  const track = await prisma.track.findFirst({
    where:
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id },
  });
  if (!track) notFound();

  const formTrack: TrackListItem = {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    cover: track.cover,
    src: track.src,
    sourceType: track.sourceType,
    duration: track.duration,
    sortOrder: track.sortOrder,
    createdAt: track.createdAt,
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑歌曲</h1>
      <TrackForm track={formTrack} />
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add src/app/admin/\(protected\)/tracks/
git commit -m "feat(admin): add track management pages (list/new/edit)"
```

---

### Task 8: Music Player — Switch to API Data Source

**Files:**
- Modify: `src/components/public/music-player.tsx`

**Interfaces:**
- Consumes: `GET /api/tracks` from Task 5

- [ ] **Step 1: Rewrite music player to fetch from API**

Replace the entire content of `src/components/public/music-player.tsx` with:

```typescript
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Music, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { cn } from "@/lib/utils";

interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string | null;
  cover?: string | null;
  src: string;
  duration?: number | null;
}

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
  const [open, setOpen] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentRef = useRef(current);

  // 加载曲目列表
  useEffect(() => {
    fetch("/api/tracks")
      .then((r) => r.json())
      .then((res: { success: boolean; data: Track[] | null }) => {
        if (res.success && res.data && res.data.length > 0) {
          setTracks(res.data);
        }
      })
      .catch(() => {
        // 加载失败不渲染播放器
      });
  }, []);

  const track = tracks[current] ?? null;

  const playIndex = useMemo(
    () => (index: number) => {
      const audio = audioRef.current;
      const nextTrack = tracks[index];
      if (!audio || !nextTrack) return;
      currentRef.current = index;
      setCurrent(index);
      setFailed(false);
      audio.src = nextTrack.src;
      audio.play().then(() => setPlaying(true)).catch(() => setFailed(true));
    },
    [tracks]
  );

  useEffect(() => {
    if (tracks.length === 0) return;

    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;
    audio.src = tracks[current].src;

    const onTime = () => setTime(audio.currentTime);
    const onMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setFailed(false);
    };
    const onEnded = () => {
      if (tracks.length > 0) {
        playIndex((currentRef.current + 1) % tracks.length);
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
      audio.removeAttribute("src");
      audio.load();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMetadata);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks.length]);

  if (tracks.length === 0) return null;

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
              onClick={() => playIndex((current - 1 + tracks.length) % tracks.length)}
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
              onClick={() => playIndex((current + 1) % tracks.length)}
              className="press text-muted-foreground transition-colors hover:text-primary"
            >
              <SkipForward className="h-5 w-5" />
            </button>
          </div>

          <ul className="mt-4 flex flex-col divide-y divide-border border-t border-border">
            {tracks.map((t, i) => (
              <li key={t.id}>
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

Key changes from the original:
- Removed imports: `useSeed`, `playlistIndex`, `musicPlaylist`
- Added `tracks` state, fetched from `/api/tracks` on mount
- Removed seed-based index — starts at index 0 (first track)
- Tracks loaded asynchronously; renders nothing until data arrives
- All `musicPlaylist` references replaced with `tracks`

- [ ] **Step 2: Commit**

```bash
git add src/components/public/music-player.tsx
git commit -m "feat(player): switch music player to API-driven track list"
```

---

### Task 9: Final Verification

- [ ] **Step 1: Run Prisma migration**

```bash
cd "d:/person web" && npx prisma migrate dev
```

Expected: migration applied, no errors.

- [ ] **Step 2: Build check**

```bash
cd "d:/person web" && npx next build
```

Expected: no TypeScript errors, no build failures.

- [ ] **Step 3: Manual smoke test**

1. Start dev server: `pnpm dev`
2. Login to `/admin`
3. Navigate to `/admin/tracks` — should show empty list
4. Click "添加歌曲" → fill in title="泡沫", artist="邓紫棋", sourceType=url, src="https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" → save
5. Verify redirect to list page, new track appears
6. Click edit → change title → save → verify change
7. Visit public home page → click music player icon → verify "泡沫" / "邓紫棋" shows and plays
8. Delete the track → verify it disappears from list and player

- [ ] **Step 4: Final commit (if any fixes needed)**

```bash
git add -A && git commit -m "fix: music management final adjustments"
```
