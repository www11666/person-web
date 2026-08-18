# 内容模块（杂谈 / 项目 / 说说 / 友链 / 自建评论）实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有博客上扩展数据模型并新增「杂谈 / 项目 / 说说 / 友链」四个前台页面、对应后台管理页，以及替代 Giscus 的自建评论系统（含后台审核）。

**Architecture:** 沿用现有分层——Server Component 直查 prisma 做前台页；后台 API 统一 `ok/fail + requireAdmin + zod`；后台页面为 Server Component 列表 + 客户端表单/操作组件。数据层扩展 `Post.type` 并新增 Project/Note/Friend/Comment 四模型，SQLite 用 `String` 存 JSON（沿用 `SiteSetting.socialLinks` 模式）。

**Tech Stack:** Next.js 14 App Router、TypeScript、Prisma 5、Tailwind CSS、NextAuth v4、react-hook-form + zod、react-markdown + rehype-sanitize。

**Spec:** [docs/superpowers/specs/2026-08-15-content-module-design.md](../specs/2026-08-15-content-module-design.md)

## Global Constraints

- 全项目 TypeScript，**禁止 `any`**。
- API 统一返回 `{ success, data, error }`，使用 `src/lib/api.ts` 的 `ok` / `fail` / `requireAdmin` / `handleApiError` / `readJsonBody` / `isUniqueConstraintError` / `isForeignKeyConstraintError`。
- 后台 API 一律 `requireAdmin()` 鉴权，未登录 `fail("未登录", 401)`。
- SQLite 不支持 enum/Json：`Post.type` 用 `String`，JSON 数组字段用 `String` 存储 + `parseStringArray` / `serializeStringArray` 转换。
- 注释使用中文。
- 两个 schema 文件（`prisma/schema.prisma`、`prisma/schema.postgresql.prisma`）字段保持一致。
- **本项目无测试框架**（package.json 无 test script / vitest / jest）。每个任务的验证用：`pnpm exec tsc --noEmit`（类型检查）、`pnpm lint`、阶段末 `pnpm build`，以及手动 `pnpm dev` 操作 / `curl` 前台接口。不引入测试依赖。

---

## 任务依赖顺序

```
Task 1 数据模型 → Task 2 校验器 → Task 3 seed
       ↓
Task 4/5/6/7/8 后台 API  →  Task 9 前台 API  →  Task 10 前台 type 过滤
       ↓
Task 11-16 后台页面/组件
       ↓
Task 17-21 前台页面/评论组件
       ↓
Task 22 移除 giscus + 最终验证
```

---

### Task 1: 数据模型扩展 + 迁移 + 类型与工具函数

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `prisma/schema.postgresql.prisma`
- Create: `prisma/migrations/<timestamp>_content_module/migration.sql`（由 migrate 生成）
- Modify: `src/types/index.ts`
- Modify: `src/lib/utils.ts`

**Interfaces:**
- Produces: `PostType`、`POST_TYPES`、`ProjectListItem`、`NoteListItem`、`FriendListItem`、`CommentItem` 类型；`parseStringArray` / `serializeStringArray` 工具。后续所有任务依赖这些。

- [ ] **Step 1: 修改 SQLite schema**

在 `prisma/schema.prisma` 的 `Post` 模型 `updatedAt` 上方加一行：

```prisma
  type        String     @default("POST")   // POST / ESSAY，应用层 zod 约束
```

在文件末尾（`SiteSetting` 之后）追加四个模型，并在 `SiteSetting` 的 `socialLinks` 行后加 `commentEnabled`：

```prisma
model Project {
  id          String   @id @default(cuid())
  title       String
  description String
  coverImage  String?
  link        String?
  repo        String?
  tags        String   @default("[]")   // JSON 数组字符串
  sortOrder   Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Note {
  id        String   @id @default(cuid())
  content   String
  images    String   @default("[]")   // JSON 数组字符串
  mood      String?
  likes     Int      @default(0)
  createdAt DateTime @default(now())
}

model Friend {
  id          String   @id @default(cuid())
  name        String
  url         String
  avatar      String?
  description String?
  sortOrder   Int      @default(0)
  createdAt   DateTime @default(now())
}

model Comment {
  id         String    @id @default(cuid())
  postId     String
  parentId   String?
  nickname   String
  email      String?
  website    String?
  content    String
  isApproved Boolean   @default(false)
  createdAt  DateTime  @default(now())

  post     Post      @relation(fields: [postId], references: [id], onDelete: Cascade)
  parent   Comment?  @relation("CommentReplies", fields: [parentId], references: [id], onDelete: Cascade)
  replies  Comment[] @relation("CommentReplies")

  @@index([postId])
  @@index([parentId])
}
```

同时给 `Post` 模型加反向关系（在 `tags PostTag[]` 行后加）：

```prisma
  comments  Comment[]
```

给 `SiteSetting` 的 `socialLinks` 行后加：

```prisma
  commentEnabled Boolean   @default(true)
```

- [ ] **Step 2: 同步 PostgreSQL schema**

对 `prisma/schema.postgresql.prisma` 做与 Step 1 完全相同的修改（`Post.type`、四个新模型、`Post.comments`、`SiteSetting.commentEnabled`）。字段与默认值保持一致（均用 `String` 存 JSON，不引入 Postgres 专有的 enum/Json 类型）。

- [ ] **Step 3: 生成迁移**

Run: `pnpm db:migrate -- --name content_module`

Expected: 生成迁移文件，`prisma/dev.db` 现有数据保留（`Post.type` 回填默认 `"POST"`）。

- [ ] **Step 4: 新增类型定义**

在 `src/types/index.ts` 末尾追加：

```ts
/** 文章类型（数据库以 String 存储，应用层校验约束） */
export const POST_TYPES = ["POST", "ESSAY"] as const;

export type PostType = (typeof POST_TYPES)[number];

/** 项目列表项 */
export interface ProjectListItem {
  id: string;
  title: string;
  description: string;
  coverImage: string | null;
  link: string | null;
  repo: string | null;
  tags: string[];
  sortOrder: number;
  createdAt: Date;
}

/** 说说列表项 */
export interface NoteListItem {
  id: string;
  content: string;
  images: string[];
  mood: string | null;
  likes: number;
  createdAt: Date;
}

/** 友链列表项 */
export interface FriendListItem {
  id: string;
  name: string;
  url: string;
  avatar: string | null;
  description: string | null;
  sortOrder: number;
  createdAt: Date;
}

/** 评论项（不含 email，两层楼中楼） */
export interface CommentItem {
  id: string;
  postId: string;
  parentId: string | null;
  nickname: string;
  website: string | null;
  content: string;
  isApproved: boolean;
  createdAt: Date;
  replies?: CommentItem[];
}
```

- [ ] **Step 5: 新增 JSON 数组工具函数**

在 `src/lib/utils.ts` 末尾追加：

```ts
/** 解析 JSON 数组字符串（SQLite 存储），非法或非数组返回空数组 */
export function parseStringArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.trim() !== "");
  } catch {
    return [];
  }
}

/** 序列化字符串数组为 JSON 字符串（过滤空项） */
export function serializeStringArray(items: string[]): string {
  return JSON.stringify(items.filter((item) => typeof item === "string" && item.trim() !== ""));
}
```

- [ ] **Step 6: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma prisma/schema.postgresql.prisma prisma/migrations src/types/index.ts src/lib/utils.ts
git commit -m "feat: 扩展数据模型，新增项目/说说/友链/评论与文章类型"
```

---

### Task 2: zod 校验器 + Post type

**Files:**
- Modify: `src/lib/validators.ts`

**Interfaces:**
- Consumes: `POST_TYPES`（Task 1）。
- Produces: `postSchema`（含 `type`）、`projectSchema`、`noteSchema`、`friendSchema`、`commentSchema`。后续 API 任务依赖。

- [ ] **Step 1: 引入类型并新增 URL 校验**

在 `src/lib/validators.ts` 顶部 import 处，将 `import { POST_STATUSES } from "@/types";` 改为：

```ts
import { POST_STATUSES, POST_TYPES } from "@/types";
```

在 `slugPattern` 定义后新增：

```ts
const httpUrlPattern = /^https?:\/\/.+/i;
```

- [ ] **Step 2: postSchema 增加 type**

在 `postSchema` 对象内、`status` 行之前加：

```ts
  type: z.enum(POST_TYPES),
```

- [ ] **Step 3: 新增四个 schema**

在 `pageQuerySchema` 之前追加：

```ts
/** 项目表单 */
export const projectSchema = z.object({
  title: z.string().trim().min(1, "项目名称不能为空").max(100, "项目名称过长"),
  description: z.string().trim().min(1, "项目描述不能为空").max(2000, "项目描述过长"),
  coverImage: z.string().trim().max(500, "封面地址过长").optional().or(z.literal("")),
  link: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || httpUrlPattern.test(v), "项目链接需以 http:// 或 https:// 开头")
    .optional()
    .or(z.literal("")),
  repo: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || httpUrlPattern.test(v), "仓库地址需以 http:// 或 https:// 开头")
    .optional()
    .or(z.literal("")),
  tags: z.array(z.string().trim().min(1, "标签不能为空").max(30, "单个标签过长")).max(20, "标签数量过多").default([]),
});

/** 说说表单 */
export const noteSchema = z.object({
  content: z.string().trim().min(1, "内容不能为空").max(5000, "内容过长"),
  images: z.array(z.string().trim().max(500, "图片地址过长")).max(9, "最多 9 张图片").default([]),
  mood: z.string().trim().max(20, "心情标签过长").optional().or(z.literal("")),
});

/** 友链表单 */
export const friendSchema = z.object({
  name: z.string().trim().min(1, "站点名称不能为空").max(50, "名称过长"),
  url: z
    .string()
    .trim()
    .min(1, "链接不能为空")
    .max(500, "链接过长")
    .refine((v) => httpUrlPattern.test(v), "链接需以 http:// 或 https:// 开头"),
  avatar: z.string().trim().max(500, "头像地址过长").optional().or(z.literal("")),
  description: z.string().trim().max(300, "描述过长").optional().or(z.literal("")),
});

/** 访客评论提交 */
export const commentSchema = z.object({
  postId: z.string().min(1, "缺少文章 ID"),
  parentId: z.string().min(1).optional().or(z.literal("")),
  nickname: z.string().trim().min(1, "昵称不能为空").max(50, "昵称过长"),
  email: z.string().trim().min(1, "邮箱不能为空").max(200, "邮箱过长").email("邮箱格式不正确"),
  website: z
    .string()
    .trim()
    .max(500, "网址过长")
    .refine((v) => v === "" || httpUrlPattern.test(v), "网址需以 http:// 或 https:// 开头")
    .optional()
    .or(z.literal("")),
  content: z.string().trim().min(1, "评论内容不能为空").max(2000, "评论内容过长"),
});
```

- [ ] **Step 4: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

- [ ] **Step 5: Commit**

```bash
git add src/lib/validators.ts
git commit -m "feat: 新增项目/说说/友链/评论校验器，文章校验增加类型"
```

---

### Task 3: seed 更新（示例说说 / 友链 / 项目）

**Files:**
- Modify: `prisma/seed.ts`

**Interfaces:**
- Consumes: 新模型（Task 1）、`serializeStringArray`（Task 1）。
- Produces: 数据库含示例说说 1 条、友链 2 条、项目 1 个（幂等）。

- [ ] **Step 1: 在 seed 末尾追加示例数据**

在 `prisma/seed.ts` 的 `main()` 中、`console.log("数据库初始化完成 ✓");` 之前追加：

```ts
  // 5. 示例项目（仅在不存在任何项目时创建）
  const projectCount = await prisma.project.count();
  if (projectCount === 0) {
    await prisma.project.create({
      data: {
        title: "示例项目：个人主页",
        description: "一个用于演示项目展示页的示例项目。",
        coverImage: null,
        link: "https://example.com",
        repo: "https://github.com/example/demo",
        tags: serializeStringArray(["Next.js", "TypeScript"]),
        sortOrder: 0,
      },
    });
    console.log("示例项目已创建");
  }

  // 6. 示例说说（仅在不存在任何说说时创建）
  const noteCount = await prisma.note.count();
  if (noteCount === 0) {
    await prisma.note.create({
      data: {
        content: "这是一条示例说说，记录日常的碎碎念。",
        images: "[]",
        mood: "开心",
        likes: 0,
      },
    });
    console.log("示例说说已创建");
  }

  // 7. 示例友链（仅在不存在任何友链时创建）
  const friendCount = await prisma.friend.count();
  if (friendCount === 0) {
    await prisma.friend.createMany({
      data: [
        {
          name: "Next.js 官网",
          url: "https://nextjs.org",
          avatar: null,
          description: "React 框架",
          sortOrder: 0,
        },
        {
          name: "Prisma 官网",
          url: "https://www.prisma.io",
          avatar: null,
          description: "Node.js ORM",
          sortOrder: 1,
        },
      ],
    });
    console.log("示例友链已创建");
  }
```

同时在文件顶部 import 处加 `import { serializeStringArray } from "../src/lib/utils";`（注意：seed 由 tsx 运行，相对路径用 `../src/lib/utils`）。

- [ ] **Step 2: 运行 seed 验证**

Run: `pnpm db:seed`
Expected: 输出「示例项目已创建」「示例说说已创建」「示例友链已创建」。

- [ ] **Step 3: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat: seed 增加示例项目/说说/友链"
```

---

### Task 4: 后台项目 API（CRUD + 上移/下移）

**Files:**
- Create: `src/app/api/admin/projects/route.ts`
- Create: `src/app/api/admin/projects/[id]/route.ts`
- Create: `src/app/api/admin/projects/[id]/move/route.ts`

**Interfaces:**
- Consumes: `projectSchema`（Task 2）、`parseStringArray` / `serializeStringArray`（Task 1）、`ok/fail/requireAdmin/...`。
- Produces: 项目管理接口，供 Task 11 页面调用。

- [ ] **Step 1: 列表与新建 `route.ts`**

创建 `src/app/api/admin/projects/route.ts`：

```ts
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { projectSchema } from "@/lib/validators";
import { parseStringArray, serializeStringArray } from "@/lib/utils";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

/** 后台项目列表（按 sortOrder 升序） */
export async function GET() {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const projects = await prisma.project.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
    return ok(projects.map((p) => ({ ...p, tags: parseStringArray(p.tags) })));
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建项目（sortOrder 自动设为当前最大值 + 1） */
export async function POST(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = projectSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const max = await prisma.project.aggregate({ _max: { sortOrder: true } });
    const sortOrder = (max._max.sortOrder ?? -1) + 1;

    const project = await prisma.project.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        coverImage: parsed.data.coverImage || null,
        link: parsed.data.link || null,
        repo: parsed.data.repo || null,
        tags: serializeStringArray(parsed.data.tags),
        sortOrder,
      },
    });
    return ok({ ...project, tags: parseStringArray(project.tags) }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 2: 更新与删除 `[id]/route.ts`**

创建 `src/app/api/admin/projects/[id]/route.ts`：

```ts
import { prisma } from "@/lib/prisma";
import { projectSchema } from "@/lib/validators";
import { parseStringArray, serializeStringArray } from "@/lib/utils";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

/** 更新项目 */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = projectSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const project = await prisma.project.update({
      where: { id: params.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        coverImage: parsed.data.coverImage || null,
        link: parsed.data.link || null,
        repo: parsed.data.repo || null,
        tags: serializeStringArray(parsed.data.tags),
      },
    });
    return ok({ ...project, tags: parseStringArray(project.tags) });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("项目不存在", 404);
    return handleApiError(error);
  }
}

/** 删除项目 */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    await prisma.project.delete({ where: { id: params.id } });
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("项目不存在", 404);
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: 上移/下移 `[id]/move/route.ts`**

创建 `src/app/api/admin/projects/[id]/move/route.ts`：

```ts
import { prisma } from "@/lib/prisma";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

/** 上移 / 下移（交换与相邻项的 sortOrder） */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const direction = (bodyResult.data as { direction?: string }).direction;
    if (direction !== "up" && direction !== "down") return fail("方向参数错误", 400);

    const current = await prisma.project.findUnique({
      where: { id: params.id },
      select: { id: true, sortOrder: true },
    });
    if (!current) return fail("项目不存在", 404);

    const neighbor = await prisma.project.findFirst({
      where:
        direction === "up"
          ? { sortOrder: { lt: current.sortOrder } }
          : { sortOrder: { gt: current.sortOrder } },
      orderBy: direction === "up" ? { sortOrder: "desc" } : { sortOrder: "asc" },
      select: { id: true, sortOrder: true },
    });
    if (!neighbor) return ok({ moved: false });

    await prisma.$transaction([
      prisma.project.update({ where: { id: current.id }, data: { sortOrder: neighbor.sortOrder } }),
      prisma.project.update({ where: { id: neighbor.id }, data: { sortOrder: current.sortOrder } }),
    ]);
    return ok({ moved: true });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 4: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

- [ ] **Step 5: Commit**

```bash
git add src/app/api/admin/projects
git commit -m "feat: 后台项目 CRUD 与排序接口"
```

---

### Task 5: 后台说说 API（CRUD）

**Files:**
- Create: `src/app/api/admin/notes/route.ts`
- Create: `src/app/api/admin/notes/[id]/route.ts`

**Interfaces:**
- Consumes: `noteSchema`（Task 2）、`parseStringArray` / `serializeStringArray`（Task 1）。
- Produces: 说说管理接口，供 Task 12 页面调用。

- [ ] **Step 1: 列表与新建 `route.ts`**

创建 `src/app/api/admin/notes/route.ts`：

```ts
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { noteSchema } from "@/lib/validators";
import { parseStringArray, serializeStringArray } from "@/lib/utils";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

/** 后台说说列表（按创建时间倒序） */
export async function GET() {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const notes = await prisma.note.findMany({ orderBy: { createdAt: "desc" } });
    return ok(notes.map((n) => ({ ...n, images: parseStringArray(n.images) })));
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建说说 */
export async function POST(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = noteSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const note = await prisma.note.create({
      data: {
        content: parsed.data.content,
        images: serializeStringArray(parsed.data.images),
        mood: parsed.data.mood || null,
      },
    });
    return ok({ ...note, images: parseStringArray(note.images) }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 2: 更新与删除 `[id]/route.ts`**

创建 `src/app/api/admin/notes/[id]/route.ts`：

```ts
import { prisma } from "@/lib/prisma";
import { noteSchema } from "@/lib/validators";
import { parseStringArray, serializeStringArray } from "@/lib/utils";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

/** 更新说说 */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = noteSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const note = await prisma.note.update({
      where: { id: params.id },
      data: {
        content: parsed.data.content,
        images: serializeStringArray(parsed.data.images),
        mood: parsed.data.mood || null,
      },
    });
    return ok({ ...note, images: parseStringArray(note.images) });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("说说不存在", 404);
    return handleApiError(error);
  }
}

/** 删除说说 */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    await prisma.note.delete({ where: { id: params.id } });
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("说说不存在", 404);
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

- [ ] **Step 4: Commit**

```bash
git add src/app/api/admin/notes
git commit -m "feat: 后台说说 CRUD 接口"
```

---

### Task 6: 后台友链 API（CRUD + 上移/下移）

**Files:**
- Create: `src/app/api/admin/friends/route.ts`
- Create: `src/app/api/admin/friends/[id]/route.ts`
- Create: `src/app/api/admin/friends/[id]/move/route.ts`

**Interfaces:**
- Consumes: `friendSchema`（Task 2）。
- Produces: 友链管理接口，供 Task 13 页面调用。

结构与 Task 4 完全对称（`project` → `friend`，字段无 JSON 数组）。请照抄 Task 4 三个文件，替换为：

- 列表 `GET`：`prisma.friend.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] })`，直接 `ok(friends)`（无需 parseStringArray）。
- 新建 `POST`：聚合 `prisma.friend.aggregate({ _max: { sortOrder: true } })`，字段 `name/url/avatar/description/sortOrder`，`avatar: parsed.data.avatar || null`，`description: parsed.data.description || null`。
- 更新 `PUT`：字段同上，`sortOrder` 不更新。
- 删除 `DELETE`：`prisma.friend.delete`。
- `move`：`prisma.friend` 对应替换，`P2025` 时 `fail("友链不存在", 404)`。

- [ ] **Step 1: 创建三个文件**（照 Task 4 改写，注意不 import `parseStringArray`/`serializeStringArray`）
- [ ] **Step 2: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

- [ ] **Step 3: Commit**

```bash
git add src/app/api/admin/friends
git commit -m "feat: 后台友链 CRUD 与排序接口"
```

---

### Task 7: 后台评论 API（列表 / 通过 / 回复 / 删除）

**Files:**
- Create: `src/app/api/admin/comments/route.ts`
- Create: `src/app/api/admin/comments/[id]/route.ts`
- Create: `src/app/api/admin/comments/[id]/reply/route.ts`

**Interfaces:**
- Consumes: `requireAdmin`、`session.user.name`（回复时取管理员名）。
- Produces: 评论审核接口，供 Task 15 页面调用。

- [ ] **Step 1: 列表 `route.ts`（分页 + 状态筛选）**

创建 `src/app/api/admin/comments/route.ts`：

```ts
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, requireAdmin, handleApiError } from "@/lib/api";

const commentSelect = {
  id: true,
  postId: true,
  parentId: true,
  nickname: true,
  website: true,
  content: true,
  isApproved: true,
  createdAt: true,
  post: { select: { title: true, slug: true } },
} as const;

/** 后台评论列表：分页 + 状态筛选（all / approved / unapproved） */
export async function GET(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const searchParams = request.nextUrl.searchParams;
    const rawPage = Number(searchParams.get("page") ?? "1");
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const pageSize = 20;
    const status = searchParams.get("status") ?? "all";

    const where: { isApproved?: boolean } = {};
    if (status === "approved") where.isApproved = true;
    else if (status === "unapproved") where.isApproved = false;

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: commentSelect,
      }),
      prisma.comment.count({ where }),
    ]);

    return ok({
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      comments,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 2: 通过 / 删除 `[id]/route.ts`**

创建 `src/app/api/admin/comments/[id]/route.ts`：

```ts
import { prisma } from "@/lib/prisma";
import { ok, fail, requireAdmin, handleApiError } from "@/lib/api";

/** 审核通过 */
export async function PUT(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const comment = await prisma.comment.update({
      where: { id: params.id },
      data: { isApproved: true },
    });
    return ok(comment);
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("评论不存在", 404);
    return handleApiError(error);
  }
}

/** 删除评论（级联删除其回复） */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    await prisma.comment.delete({ where: { id: params.id } });
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("评论不存在", 404);
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: 管理员回复 `[id]/reply/route.ts`**

创建 `src/app/api/admin/comments/[id]/reply/route.ts`：

```ts
import { prisma } from "@/lib/prisma";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

/** 管理员回复（创建一条已审核评论，parentId 归一化为顶层） */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const content = String((bodyResult.data as { content?: string }).content ?? "").trim();
    if (!content) return fail("回复内容不能为空", 400);
    if (content.length > 2000) return fail("回复内容过长", 400);

    const target = await prisma.comment.findUnique({
      where: { id: params.id },
      select: { id: true, parentId: true, postId: true },
    });
    if (!target) return fail("评论不存在", 404);

    const parentId = target.parentId ?? target.id;
    const reply = await prisma.comment.create({
      data: {
        postId: target.postId,
        parentId,
        nickname: session.user.name ?? "管理员",
        email: null,
        website: null,
        content,
        isApproved: true,
      },
    });
    return ok(reply, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 4: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

- [ ] **Step 5: Commit**

```bash
git add src/app/api/admin/comments
git commit -m "feat: 后台评论审核接口（列表/通过/回复/删除）"
```

---

### Task 8: 后台 posts API 加 type + settings 加 commentEnabled + stats 过滤

**Files:**
- Modify: `src/app/api/admin/posts/route.ts`
- Modify: `src/app/api/admin/posts/[id]/route.ts`
- Modify: `src/app/api/admin/settings/route.ts`
- Modify: `src/app/api/admin/stats/route.ts`
- Modify: `src/components/admin/settings-form.tsx`
- Modify: `src/lib/validators.ts`

**Interfaces:**
- Consumes: `Post.type`（Task 1）、`settingsSchema`（Task 2 后需加 commentEnabled，见下）。
- Produces: 文章 API 支持 `type`；设置 API 读写 `commentEnabled`。

- [ ] **Step 1: 为 settingsSchema 加 commentEnabled**

在 `src/lib/validators.ts` 的 `settingsSchema` 对象内（`socialLinks` 字段之后）加：

```ts
  commentEnabled: z.boolean().default(true),
```

- [ ] **Step 2: posts GET 加 type 过滤**

在 `src/app/api/admin/posts/route.ts` 的 `GET` 中，`const status = ...` 之后加 `type` 读取，并在 `where` 里加过滤：

```ts
    const type = searchParams.get("type") ?? "POST";
    // ...
    const where: Record<string, unknown> = {};
    if (type === "POST" || type === "ESSAY") where.type = type;
```

- [ ] **Step 3: posts POST/PUT 写入 type**

在 `src/app/api/admin/posts/route.ts` 的 `POST` 与 `src/app/api/admin/posts/[id]/route.ts` 的 `PUT` 的 `prisma.post.create` / `prisma.post.update` 的 `data` 对象里，加一行：

```ts
        type: data.type,
```

（`data.type` 来自 `postSchema`，Task 2 已加。）

- [ ] **Step 4: settings API 加 commentEnabled**

在 `src/app/api/admin/settings/route.ts` 的 `GET` 返回对象、以及 `PUT` 的 `update` / `create` 里，加 `commentEnabled` 字段。`GET` 默认值里加 `commentEnabled: true`；`PUT` 的 `update`/`create` 加 `commentEnabled: data.commentEnabled`。

- [ ] **Step 5: 设置表单加评论开关**

在 `src/components/admin/settings-form.tsx` 中：
1. 在表单数据类型与 `defaultValues` 里加 `commentEnabled: true`。
2. 在「社交链接」字段之后，加一个开关字段（`Switch` + `Label`，`checked` 绑定 `watch("commentEnabled")`，`onCheckedChange` 用 `setValue("commentEnabled", value)`，`Label` 文案「开启评论」）。
3. 提交的 `JSON.stringify(values)` 中会带上 `commentEnabled`（表单数据已含该字段，无需额外处理）。

若当前文件没有 `Switch` 组件 import，则从 `@/components/ui/switch` 引入；`onCheckedChange` 回调参数为 `boolean`，`setValue` 需传 `{ shouldDirty: true }` 以触发保存态。

- [ ] **Step 6: stats 只统计文章**

在 `src/app/api/admin/stats/route.ts` 里，所有针对 `prisma.post` 的查询 `where` 加 `type: "POST"`（文章统计不包含杂谈）。若文件用 `where: { ... }` 已存在，则并入 `type: "POST"`。

- [ ] **Step 7: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

- [ ] **Step 8: Commit**

```bash
git add src/lib/validators.ts src/app/api/admin/posts src/app/api/admin/settings/route.ts src/app/api/admin/stats/route.ts src/components/admin/settings-form.tsx
git commit -m "feat: 文章接口支持类型，设置增加评论开关，统计仅计文章"
```

---

### Task 9: 前台评论 API（获取 / 提交）+ 说说点赞 API

**Files:**
- Create: `src/app/api/comments/route.ts`
- Create: `src/app/api/note/[id]/like/route.ts`

**Interfaces:**
- Consumes: `commentSchema`（Task 2）、`CommentItem`（Task 1）。
- Produces: `GET/POST /api/comments`、`POST /api/note/[id]/like`，供 Task 18 / 21 前台组件调用。

- [ ] **Step 1: 评论获取与提交 `route.ts`**

创建 `src/app/api/comments/route.ts`：

```ts
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { commentSchema } from "@/lib/validators";
import { ok, fail, handleApiError, readJsonBody } from "@/lib/api";
import type { CommentItem } from "@/types";

export const dynamic = "force-dynamic";

const commentSelect = {
  id: true,
  postId: true,
  parentId: true,
  nickname: true,
  website: true,
  content: true,
  isApproved: true,
  createdAt: true,
} as const;

/** 获取文章已审核评论（两层楼中楼，不含 email） */
export async function GET(request: NextRequest) {
  try {
    const postId = request.nextUrl.searchParams.get("postId") ?? "";
    if (!postId) return fail("缺少文章 ID", 400);

    const comments = await prisma.comment.findMany({
      where: { postId, isApproved: true },
      orderBy: { createdAt: "asc" },
      select: commentSelect,
    });

    const tops: CommentItem[] = comments
      .filter((c) => !c.parentId)
      .map((t) => ({
        ...t,
        replies: comments.filter((r) => r.parentId === t.id),
      }));

    return ok(tops);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 提交评论（默认待审核） */
export async function POST(request: NextRequest) {
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = commentSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    // 校验文章存在且已发布
    const post = await prisma.post.findUnique({
      where: { id: parsed.data.postId },
      select: { id: true, status: true },
    });
    if (!post || post.status !== "PUBLISHED") return fail("文章不存在", 404);

    // 归一化 parentId 到顶层
    let parentId: string | null = parsed.data.parentId || null;
    if (parentId) {
      const parent = await prisma.comment.findUnique({
        where: { id: parentId },
        select: { parentId: true },
      });
      if (!parent) return fail("回复的评论不存在", 400);
      parentId = parent.parentId ?? parentId;
    }

    const comment = await prisma.comment.create({
      data: {
        postId: parsed.data.postId,
        parentId,
        nickname: parsed.data.nickname,
        email: parsed.data.email,
        website: parsed.data.website || null,
        content: parsed.data.content,
        isApproved: false,
      },
      select: commentSelect,
    });

    return ok(comment, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 2: 说说点赞 `route.ts`**

创建 `src/app/api/note/[id]/like/route.ts`：

```ts
import { prisma } from "@/lib/prisma";
import { ok, fail, handleApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

/** 说说点赞：likes + 1 */
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  try {
    const note = await prisma.note.update({
      where: { id: params.id },
      data: { likes: { increment: 1 } },
      select: { id: true, likes: true },
    });
    return ok({ likes: note.likes });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("说说不存在", 404);
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

- [ ] **Step 4: 手动验证（dev server 启动后）**

Run: `pnpm dev`，然后 `curl "http://localhost:3000/api/comments?postId=<任意已发布文章id>"`，预期返回 `{"success":true,"data":[]}`。

- [ ] **Step 5: Commit**

```bash
git add src/app/api/comments src/app/api/note
git commit -m "feat: 前台评论接口与说说点赞接口"
```

---

### Task 10: 前台文章流 type 过滤（POST 与 ESSAY 隔离）

**Files:**
- Modify: `src/app/(public)/page.tsx`
- Modify: `src/app/(public)/archive/page.tsx`
- Modify: `src/app/(public)/category/[slug]/page.tsx`
- Modify: `src/app/(public)/tag/[slug]/page.tsx`
- Modify: `src/app/(public)/search/page.tsx`
- Modify: `src/app/api/posts/route.ts`
- Modify: `src/app/api/posts/[slug]/route.ts`
- Modify: `src/app/api/search/route.ts`
- Modify: `src/app/rss.xml/route.ts`
- Modify: `src/app/sitemap.ts`

**Interfaces:**
- Consumes: `Post.type`（Task 1）。
- Produces: 前台文章流只返回 `type="POST"` 的内容，杂谈不再混入。

- [ ] **Step 1: 为每个文件的 `where` 条件补 `type: "POST"`**

逐个打开上面列出的文件，把针对 `prisma.post` 的查询 `where` 对象加上 `type: "POST"`。具体：

- `page.tsx`：`prisma.post.count` 与 `prisma.post.findMany` 的 `where: { status: "PUBLISHED", publishedAt: { not: null } }` → `where: { type: "POST", status: "PUBLISHED", publishedAt: { not: null } }`。
- `archive/page.tsx`：`findMany` 的 `where: { status: "PUBLISHED", publishedAt: { not: null } }` 同样加 `type: "POST"`。
- `category/[slug]/page.tsx`、`tag/[slug]/page.tsx`、`search/page.tsx`：同理，在其 `where` 中加 `type: "POST"`。
- `src/app/api/posts/route.ts`：`const where = { status: "PUBLISHED" as const, publishedAt: { not: null } }` → 加 `type: "POST" as const`；若本接口需支持 `type` 查询参数，则改为从 `searchParams` 读 `type`，默认 `"POST"`，并校验 `POST/ESSAY`。
- `src/app/api/posts/[slug]/route.ts`：`findUnique` 后判断 `post.type !== "POST"` 也返回 404（与 `status !== "PUBLISHED"` 并列）。
- `src/app/api/search/route.ts`：`where` 加 `type: "POST"`。
- `src/app/rss.xml/route.ts`、`src/app/sitemap.ts`：`where` 加 `type: "POST"`。

- [ ] **Step 2: 类型检查**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

- [ ] **Step 3: Commit**

```bash
git add src/app
git commit -m "feat: 前台文章流与 RSS/Sitemap 仅返回文章（不含杂谈）"
```

---

### Task 11: 后台项目管理页面

**Files:**
- Create: `src/components/admin/project-form.tsx`
- Create: `src/components/admin/project-actions.tsx`
- Create: `src/app/admin/(protected)/projects/page.tsx`
- Create: `src/app/admin/(protected)/projects/new/page.tsx`
- Create: `src/app/admin/(protected)/projects/[id]/edit/page.tsx`

**Interfaces:**
- Consumes: `ProjectListItem`（Task 1）、`/api/admin/projects`（Task 4）。
- Produces: 项目管理 UI。

- [ ] **Step 1: 项目表单组件**

创建 `src/components/admin/project-form.tsx`（参照 `post-form.tsx` 结构，但字段更少）：

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { projectSchema } from "@/lib/validators";
import type { ProjectListItem } from "@/types";

type ProjectFormValues = z.infer<typeof projectSchema>;

export function ProjectForm({ project }: { project?: ProjectListItem }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: project
      ? {
          title: project.title,
          description: project.description,
          coverImage: project.coverImage ?? "",
          link: project.link ?? "",
          repo: project.repo ?? "",
          tags: project.tags,
        }
      : { title: "", description: "", coverImage: "", link: "", repo: "", tags: [] },
  });

  const tagsValue = watch("tags");

  async function onSubmit(values: ProjectFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(project ? `/api/admin/projects/${project.id}` : "/api/admin/projects", {
        method: project ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        setSaving(false);
        return;
      }
      router.push("/admin/projects");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">项目名称</Label>
        <Input id="title" {...register("title")} />
        {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">描述</Label>
        <Textarea id="description" className="min-h-[100px]" {...register("description")} />
        {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="coverImage">封面地址（可选）</Label>
        <Input id="coverImage" placeholder="/uploads/xxx.jpg 或 https://..." {...register("coverImage")} />
        {errors.coverImage && <p className="text-xs text-destructive">{errors.coverImage.message}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="link">项目链接（可选）</Label>
          <Input id="link" placeholder="https://..." {...register("link")} />
          {errors.link && <p className="text-xs text-destructive">{errors.link.message}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="repo">GitHub 仓库（可选）</Label>
          <Input id="repo" placeholder="https://github.com/..." {...register("repo")} />
          {errors.repo && <p className="text-xs text-destructive">{errors.repo.message}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="tags">标签（逗号分隔，可选）</Label>
        <Input
          id="tags"
          value={tagsValue.join(", ")}
          placeholder="Next.js, TypeScript"
          onChange={(event) =>
            setValue(
              "tags",
              event.target.value
                .split(/[,，]/)
                .map((t) => t.trim())
                .filter(Boolean),
              { shouldValidate: true }
            )
          }
        />
        <p className="text-xs text-muted-foreground">多个标签用逗号分隔</p>
      </div>
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/admin/projects")} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>{project ? "保存修改" : "创建项目"}</Button>
      </div>
    </form>
  );
}
```

- [ ] **Step 2: 项目操作组件（编辑/删除/上移/下移）**

创建 `src/components/admin/project-actions.tsx`：

```tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function ProjectActions({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function move(direction: "up" | "down") {
    setError(null);
    try {
      await fetch(`/api/admin/projects/${id}/move`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction }),
      });
      router.refresh();
    } catch {
      setError("移动失败");
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/projects/${id}`, { method: "DELETE" });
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
        <Button variant="ghost" size="icon" aria-label="上移" className="text-muted-foreground" onClick={() => move("up")}>
          <ArrowUp className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="下移" className="text-muted-foreground" onClick={() => move("down")}>
          <ArrowDown className="h-4 w-4" />
        </Button>
        <Link href={`/admin/projects/${id}/edit`} aria-label="编辑" className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground">
          <Pencil className="h-4 w-4" />
        </Link>
        <Button variant="ghost" size="icon" aria-label="删除" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmOpen(true)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <ConfirmDialog
        open={confirmOpen}
        title="删除项目"
        description={`确定要删除《${title}》吗？`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
```

- [ ] **Step 3: 列表页 `projects/page.tsx`**

创建 `src/app/admin/(protected)/projects/page.tsx`（参照 `posts/page.tsx` 表格结构，列：名称 / 链接 / 排序 / 操作）：

```tsx
import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { ProjectActions } from "@/components/admin/project-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "项目管理" };

export default async function AdminProjectsPage() {
  const projects = await prisma.project.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">项目管理</h1>
        <Link href="/admin/projects/new">
          <Button><Plus className="h-4 w-4" />新建项目</Button>
        </Link>
      </div>
      <Card>
        <CardHeader><CardTitle>项目列表（共 {projects.length} 个）</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead>标签</TableHead>
                <TableHead>链接</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="py-12 text-center text-muted-foreground">暂无项目</TableCell></TableRow>
              ) : (
                projects.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="max-w-[260px] truncate font-medium">{p.title}</TableCell>
                    <TableCell>{parseStringArray(p.tags).join("、") || "—"}</TableCell>
                    <TableCell className="truncate">{p.link ?? "—"}</TableCell>
                    <TableCell><ProjectActions id={p.id} title={p.title} /></TableCell>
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

- [ ] **Step 4: 新建 / 编辑页**

创建 `src/app/admin/(protected)/projects/new/page.tsx`：

```tsx
import { ProjectForm } from "@/components/admin/project-form";

export const metadata = { title: "新建项目" };

export default function NewProjectPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">新建项目</h1>
      <ProjectForm />
    </div>
  );
}
```

创建 `src/app/admin/(protected)/projects/[id]/edit/page.tsx`：

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { ProjectForm } from "@/components/admin/project-form";
import type { ProjectListItem } from "@/types";

export const metadata = { title: "编辑项目" };

export default async function EditProjectPage({ params }: { params: { id: string } }) {
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) notFound();

  const formProject: ProjectListItem = { ...project, tags: parseStringArray(project.tags) };
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑项目</h1>
      <ProjectForm project={formProject} />
    </div>
  );
}
```

- [ ] **Step 5: 类型检查 + 手动验证**

Run: `pnpm exec tsc --noEmit`
Expected: 无错误。

手动：`pnpm dev` 登录后台 → `/admin/projects` 新建一个项目 → 列表显示 → 上移/下移 → 编辑 → 删除。

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/project-form.tsx src/components/admin/project-actions.tsx src/app/admin/\(protected\)/projects
git commit -m "feat: 后台项目管理页面"
```

---

### Task 12: 后台说说管理页面

**Files:**
- Create: `src/components/admin/note-form.tsx`
- Create: `src/components/admin/note-actions.tsx`
- Create: `src/app/admin/(protected)/notes/page.tsx`
- Create: `src/app/admin/(protected)/notes/new/page.tsx`
- Create: `src/app/admin/(protected)/notes/[id]/edit/page.tsx`

**Interfaces:**
- Consumes: `NoteListItem`（Task 1）、`/api/admin/notes`（Task 5）。

- [ ] **Step 1: 说说表单组件**

创建 `src/components/admin/note-form.tsx`（字段：内容 Textarea、心情 Input、图片地址逗号分隔 Input）：

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { noteSchema } from "@/lib/validators";
import type { NoteListItem } from "@/types";

type NoteFormValues = z.infer<typeof noteSchema>;

export function NoteForm({ note }: { note?: NoteListItem }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<NoteFormValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: note
      ? { content: note.content, images: note.images, mood: note.mood ?? "" }
      : { content: "", images: [], mood: "" },
  });

  const imagesValue = watch("images");

  async function onSubmit(values: NoteFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(note ? `/api/admin/notes/${note.id}` : "/api/admin/notes", {
        method: note ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        setSaving(false);
        return;
      }
      router.push("/admin/notes");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="content">内容（支持轻量 Markdown）</Label>
        <Textarea id="content" className="min-h-[140px]" {...register("content")} />
        {errors.content && <p className="text-xs text-destructive">{errors.content.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="mood">心情（可选）</Label>
        <Input id="mood" placeholder="开心 / 摸鱼 / 努力中..." {...register("mood")} />
        {errors.mood && <p className="text-xs text-destructive">{errors.mood.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="images">图片地址（逗号分隔，可选）</Label>
        <Input
          id="images"
          value={imagesValue.join(", ")}
          placeholder="/uploads/1.jpg, /uploads/2.jpg"
          onChange={(event) =>
            setValue(
              "images",
              event.target.value.split(/[,，]/).map((t) => t.trim()).filter(Boolean),
              { shouldValidate: true }
            )
          }
        />
        <p className="text-xs text-muted-foreground">最多 9 张，多个地址用逗号分隔</p>
      </div>
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/admin/notes")} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>{note ? "保存修改" : "发布说说"}</Button>
      </div>
    </form>
  );
}
```

- [ ] **Step 2: 说说操作组件（编辑/删除）**

创建 `src/components/admin/note-actions.tsx`（参照 `post-actions.tsx`，仅编辑 + 删除，删除调 `/api/admin/notes/${id}`，编辑链接 `/admin/notes/${id}/edit`）。

- [ ] **Step 3: 列表页 `notes/page.tsx`**

创建 `src/app/admin/(protected)/notes/page.tsx`（表格列：内容（截断）/ 心情 / 点赞 / 日期 / 操作，`prisma.note.findMany({ orderBy: { createdAt: "desc" } })`，日期用 `formatDate`）。

- [ ] **Step 4: 新建 / 编辑页**

`notes/new/page.tsx` 与 `notes/[id]/edit/page.tsx`，结构同 Task 11 的 Step 4，编辑页 `prisma.note.findUnique` + `images: parseStringArray(...)`。

- [ ] **Step 5: 类型检查 + 手动验证**

Run: `pnpm exec tsc --noEmit`。手动：后台新建说说 → 列表 → 编辑 → 删除。

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/note-form.tsx src/components/admin/note-actions.tsx src/app/admin/\(protected\)/notes
git commit -m "feat: 后台说说管理页面"
```

---

### Task 13: 后台友链管理页面

**Files:**
- Create: `src/components/admin/friend-form.tsx`
- Create: `src/components/admin/friend-actions.tsx`
- Create: `src/app/admin/(protected)/friends/page.tsx`
- Create: `src/app/admin/(protected)/friends/new/page.tsx`
- Create: `src/app/admin/(protected)/friends/[id]/edit/page.tsx`

**Interfaces:**
- Consumes: `FriendListItem`（Task 1）、`/api/admin/friends`（Task 6）。

结构与 Task 11（项目）对称，字段：名称 / 链接 / 头像 / 描述；操作组件含上移/下移（调 `/api/admin/friends/${id}/move`）。列表列：名称 / 链接 / 排序 / 操作。

- [ ] **Step 1: 创建友链表单、操作、列表、新建、编辑五个文件**（照 Task 11 改写，`project` → `friend`，去掉 tags，加 `avatar` 字段）。
- [ ] **Step 2: 类型检查**

Run: `pnpm exec tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add src/components/admin/friend-form.tsx src/components/admin/friend-actions.tsx src/app/admin/\(protected\)/friends
git commit -m "feat: 后台友链管理页面"
```

---

### Task 14: 后台杂谈管理页面（复用 Post）

**Files:**
- Modify: `src/components/admin/post-form.tsx`
- Create: `src/app/admin/(protected)/essays/page.tsx`
- Create: `src/app/admin/(protected)/essays/new/page.tsx`
- Create: `src/app/admin/(protected)/essays/[id]/edit/page.tsx`

**Interfaces:**
- Consumes: `postSchema`（Task 2，已含 type）、`PostForm` 现签名。
- Produces: 杂谈管理入口（固定 `type=ESSAY`）。

- [ ] **Step 1: PostForm 支持 type 与回跳路径**

在 `src/components/admin/post-form.tsx`：
1. `PostFormProps` 加 `type: PostType;`，并从 `@/types` import `PostType`。
2. 函数签名改为 `export function PostForm({ categories, tags, post, type }: PostFormProps)`。
3. `defaultValues` 两处加 `type`（编辑时 `type`，新建时 `type`）。
4. `PostFormData` 加 `type: PostType;`。
5. `onSubmit` 成功后跳转改为 `router.push(type === "ESSAY" ? "/admin/essays" : "/admin/posts")`。

- [ ] **Step 2: 更新既有文章页面传 type**

- `src/app/admin/(protected)/posts/new/page.tsx`：`<PostForm categories={categories} tags={tags} type="POST" />`。
- `src/app/admin/(protected)/posts/[id]/edit/page.tsx`：`formPost` 加 `type: post.type as PostType`，`<PostForm ... type="POST" />`。

- [ ] **Step 3: 杂谈列表页**

创建 `src/app/admin/(protected)/essays/page.tsx`：复制 `posts/page.tsx`，但 `where` 固定加 `type: "ESSAY"`，标题改「杂谈管理」，新建链接 `/admin/essays/new`，分页 `basePath="/admin/essays"`，操作列用 `PostActions`（编辑链接 `/admin/essays/${id}/edit`，查看链接 `/essay/${slug}`）。`PostActions` 的编辑/查看链接需要参数化——为其加 `basePath` 与 `previewPath` prop（默认 `/admin/posts`、`/blog`），杂谈页传 `/admin/essays`、`/essay`。

- [ ] **Step 4: 杂谈新建 / 编辑页**

- `essays/new/page.tsx`：同 `posts/new/page.tsx`，`<PostForm ... type="ESSAY" />`，标题「新建杂谈」。
- `essays/[id]/edit/page.tsx`：同 `posts/[id]/edit/page.tsx`，但 `findUnique` 的 `where` 加 `type: "ESSAY"`，`formPost.type = "ESSAY"`，`<PostForm ... type="ESSAY" />`。

- [ ] **Step 5: 类型检查 + 手动验证**

Run: `pnpm exec tsc --noEmit`。手动：后台杂谈管理新建一条 → 列表只显示杂谈 → 文章管理列表不含该杂谈。

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/post-form.tsx src/components/admin/post-actions.tsx src/app/admin/\(protected\)/posts src/app/admin/\(protected\)/essays
git commit -m "feat: 后台杂谈管理页面（复用文章，固定 ESSAY）"
```

---

### Task 15: 后台评论审核页面

**Files:**
- Create: `src/components/admin/comment-list.tsx`
- Create: `src/app/admin/(protected)/comments/page.tsx`

**Interfaces:**
- Consumes: `/api/admin/comments`（Task 7）。

- [ ] **Step 1: 评论操作组件（客户端）**

创建 `src/components/admin/comment-list.tsx`（客户端组件，接收评论列表，逐条渲染；通过/删除/回复按钮，回复用 `prompt` 或内联输入框，调对应接口后 `router.refresh()`）：

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface AdminComment {
  id: string;
  nickname: string;
  content: string;
  website: string | null;
  isApproved: boolean;
  createdAt: string;
  post: { title: string; slug: string };
}

export function CommentList({ comments }: { comments: AdminComment[] }) {
  const router = useRouter();
  const [replying, setReplying] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  async function approve(id: string) {
    await fetch(`/api/admin/comments/${id}`, { method: "PUT" });
    router.refresh();
  }

  async function del(id: string) {
    await fetch(`/api/admin/comments/${id}`, { method: "DELETE" });
    setDeleting(null);
    router.refresh();
  }

  async function reply(id: string) {
    if (!replyText.trim()) return;
    await fetch(`/api/admin/comments/${id}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: replyText }),
    });
    setReplying(null);
    setReplyText("");
    router.refresh();
  }

  return (
    <ul className="flex flex-col gap-3">
      {comments.map((c) => (
        <li key={c.id} className="rounded-lg border border-border p-4">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{c.nickname}</span>
            <Badge variant={c.isApproved ? "success" : "secondary"}>
              {c.isApproved ? "已通过" : "待审核"}
            </Badge>
            <span className="text-muted-foreground">评论于《{c.post.title}》</span>
          </div>
          <p className="mb-3 whitespace-pre-wrap text-sm">{c.content}</p>
          <div className="flex flex-wrap items-center gap-2">
            {!c.isApproved && (
              <Button size="sm" onClick={() => approve(c.id)}>通过</Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setReplying(c.id)}>回复</Button>
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleting(c.id)}>
              删除
            </Button>
          </div>
          {replying === c.id && (
            <div className="mt-3 flex gap-2">
              <input
                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="输入回复内容..."
              />
              <Button size="sm" onClick={() => reply(c.id)}>发送</Button>
            </div>
          )}
          {deleting === c.id && (
            <ConfirmDialog
              open
              title="删除评论"
              description="确定删除该评论及其回复吗？"
              loading={false}
              onConfirm={() => del(c.id)}
              onCancel={() => setDeleting(null)}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
```

- [ ] **Step 2: 审核列表页（状态筛选 + 分页）**

创建 `src/app/admin/(protected)/comments/page.tsx`（Server Component，读取 `searchParams.status` / `searchParams.page`，`prisma.comment.findMany` 分页 + `include post`，用客户端筛选栏切换状态，列表交给 `CommentList`）。状态筛选栏参照 `PostFilterBar`，三个状态：全部 / 待审核 / 已通过，通过 query `status=all|unapproved|approved`。

- [ ] **Step 3: 类型检查 + 手动验证**

Run: `pnpm exec tsc --noEmit`。手动：前台提交一条评论 → 后台评论审核出现「待审核」→ 通过 → 前台展示。

- [ ] **Step 4: Commit**

```bash
git add src/components/admin/comment-list.tsx src/app/admin/\(protected\)/comments
git commit -m "feat: 后台评论审核页面"
```

---

### Task 16: 后台侧边栏导航 + 文章列表 type 过滤

**Files:**
- Modify: `src/components/admin/admin-sidebar.tsx`
- Modify: `src/app/admin/(protected)/posts/page.tsx`

**Interfaces:**
- Consumes: 各后台页面路由（Task 11-15）。

- [ ] **Step 1: 侧边栏加导航项**

在 `src/components/admin/admin-sidebar.tsx` 的 `NAV_ITEMS` 数组里，在「文章管理」后追加五项，并补充对应图标 import（`MessageSquare`, `Newspaper`, `FolderGit2`, `StickyNote`, `Link2`）：

```tsx
  { href: "/admin/essays", label: "杂谈管理", icon: Newspaper },
  { href: "/admin/projects", label: "项目管理", icon: FolderGit2 },
  { href: "/admin/notes", label: "说说管理", icon: StickyNote },
  { href: "/admin/friends", label: "友链管理", icon: Link2 },
  { href: "/admin/comments", label: "评论审核", icon: MessageSquare },
```

- [ ] **Step 2: 文章列表默认只显示文章**

在 `src/app/admin/(protected)/posts/page.tsx` 的 `where` 构造处，确保默认 `type = "POST"`（`const where: Record<string, unknown> = { type: "POST" };`，若已有 status/keyword 则并入）。

- [ ] **Step 3: 类型检查**

Run: `pnpm exec tsc --noEmit`

- [ ] **Step 4: Commit**

```bash
git add src/components/admin/admin-sidebar.tsx src/app/admin/\(protected\)/posts/page.tsx
git commit -m "feat: 后台侧边栏新增导航，文章列表默认仅文章"
```

---

### Task 17: 前台项目页

**Files:**
- Create: `src/app/(public)/project/page.tsx`

**Interfaces:**
- Consumes: `ProjectListItem`（Task 1）、`parseStringArray`（Task 1）。

- [ ] **Step 1: 创建项目页（卡片网格）**

```tsx
import type { Metadata } from "next";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "项目", description: "我的项目展示" };

export default async function ProjectPage() {
  const projects = await prisma.project.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2 py-4">
        <h1 className="text-3xl font-bold tracking-tight">项目</h1>
        <p className="text-muted-foreground">一些我做过的、正在做的项目</p>
      </header>

      {projects.length === 0 ? (
        <EmptyState title="暂无项目" description="管理员可在后台添加项目" />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const tags = parseStringArray(project.tags);
            return (
              <article key={project.id} className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                  {project.coverImage ? (
                    <Image src={project.coverImage} alt={project.title} fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover transition-transform duration-300 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-muted text-4xl font-bold text-muted-foreground/30">
                      <span className="font-mono">{project.title.charAt(0)}</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <h2 className="font-mono text-lg font-semibold tracking-tight">{project.title}</h2>
                  <p className="line-clamp-3 flex-1 text-sm text-muted-foreground">{project.description}</p>
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="px-2 py-0.5">{tag}</Badge>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    {project.link && (
                      <a href={project.link} target="_blank" rel="noopener noreferrer" className="rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground">访问项目</a>
                    )}
                    {project.repo && (
                      <a href={project.repo} target="_blank" rel="noopener noreferrer" className="rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground">GitHub</a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: 类型检查 + 手动验证**

Run: `pnpm exec tsc --noEmit`。手动：`/project` 展示 seed 里的示例项目。

- [ ] **Step 3: Commit**

```bash
git add src/app/\(public\)/project
git commit -m "feat: 前台项目展示页"
```

---

### Task 18: 前台说说页（含点赞）

**Files:**
- Create: `src/components/public/note-like-button.tsx`
- Create: `src/app/(public)/note/page.tsx`

**Interfaces:**
- Consumes: `NoteListItem`（Task 1）、`POST /api/note/[id]/like`（Task 9）。

- [ ] **Step 1: 点赞按钮（客户端，localStorage 去重）**

创建 `src/components/public/note-like-button.tsx`：

```tsx
"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "note_liked_ids";

export function NoteLikeButton({ noteId, initialLikes }: { noteId: string; initialLikes: number }) {
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(initialLikes);

  // 挂载后从 localStorage 恢复已点赞状态（避免 SSR 水合不一致）
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
      if (ids.includes(noteId)) setLiked(true);
    } catch {
      /* ignore */
    }
  }, [noteId]);

  async function toggleLike() {
    if (liked) return;
    setLiked(true);
    setLikes((v) => v + 1);
    try {
      const response = await fetch(`/api/note/${noteId}/like`, { method: "POST" });
      const result = (await response.json()) as { success: boolean; data?: { likes: number } };
      if (result.success && result.data) setLikes(result.data.likes);
      try {
        const ids = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
        if (!ids.includes(noteId)) localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids, noteId]));
      } catch {
        /* ignore */
      }
    } catch {
      /* 点赞失败时静默，保持本地状态 */
    }
  }

  return (
    <button
      type="button"
      onClick={toggleLike}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors",
        liked ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/50"
      )}
    >
      <Heart className={cn("h-4 w-4", liked && "fill-current")} />
      {likes}
    </button>
  );
}
```

- [ ] **Step 2: 说说页（时间线）**

创建 `src/app/(public)/note/page.tsx`（Server Component，`prisma.note.findMany({ orderBy: { createdAt: "desc" } })`，时间线布局，每条渲染 `MarkdownRenderer` 内容、图片、`Badge` 心情、日期、`NoteLikeButton`）：

```tsx
import type { Metadata } from "next";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { parseStringArray, formatDate } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { NoteLikeButton } from "@/components/public/note-like-button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "说说", description: "碎碎念与日常" };

export default async function NotePage() {
  const notes = await prisma.note.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2 py-4">
        <h1 className="text-3xl font-bold tracking-tight">说说</h1>
        <p className="text-muted-foreground">碎碎念与日常记录</p>
      </header>

      {notes.length === 0 ? (
        <EmptyState title="还没有说说" />
      ) : (
        <ul className="relative flex flex-col gap-6 border-l border-border pl-6">
          {notes.map((note) => {
            const images = parseStringArray(note.images);
            return (
              <li key={note.id} className="relative">
                <span className="absolute -left-[30px] top-2 h-3 w-3 rounded-full border-2 border-primary bg-background" />
                <div className="rounded-xl border border-border bg-card p-5">
                  {note.mood && <Badge variant="secondary" className="mb-2">{note.mood}</Badge>}
                  <div className="text-sm text-foreground">
                    <MarkdownRenderer content={note.content} />
                  </div>
                  {images.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {images.map((src, i) => (
                        <div key={i} className="relative h-24 w-24 overflow-hidden rounded-md border border-border">
                          <Image src={src} alt={`图片 ${i + 1}`} fill sizes="96px" className="object-cover" />
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-mono text-xs text-muted-foreground">{formatDate(note.createdAt)}</span>
                    <NoteLikeButton noteId={note.id} initialLikes={note.likes} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 3: 类型检查 + 手动验证**

Run: `pnpm exec tsc --noEmit`。手动：`/note` 展示示例说说，点赞后计数 +1，刷新后 localStorage 去重生效。

- [ ] **Step 4: Commit**

```bash
git add src/components/public/note-like-button.tsx src/app/\(public\)/note
git commit -m "feat: 前台说说页（含点赞）"
```

---

### Task 19: 前台友链页

**Files:**
- Create: `src/app/(public)/friend/page.tsx`

**Interfaces:**
- Consumes: `FriendListItem`（Task 1）。

- [ ] **Step 1: 创建友链页（卡片网格）**

`prisma.friend.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] })`；卡片：头像（`next/image`，无头像用首字占位）、名称、描述，整卡包 `<a target="_blank" rel="noopener noreferrer">`；空态 `EmptyState`。样式参照 Task 17 项目卡片。

- [ ] **Step 2: 类型检查 + 手动验证**

Run: `pnpm exec tsc --noEmit`。手动：`/friend` 展示示例友链。

- [ ] **Step 3: Commit**

```bash
git add src/app/\(public\)/friend
git commit -m "feat: 前台友链页"
```

---

### Task 20: 前台杂谈页（列表 + 详情）

**Files:**
- Create: `src/app/(public)/essay/page.tsx`
- Create: `src/app/(public)/essay/[slug]/page.tsx`

**Interfaces:**
- Consumes: `Post.type`（Task 1）、`MarkdownRenderer` / `extractHeadings` / `Toc` / `PrevNextNav`。

- [ ] **Step 1: 杂谈列表页**

`prisma.post.findMany({ where: { type: "ESSAY", status: "PUBLISHED", publishedAt: { not: null } }, orderBy: { publishedAt: "desc" }, select: {...} })`，复用 `PostCard`（`PostCard` 已接受 `PostListItem`，杂谈项结构相同，卡片链接指向 `/essay/${slug}`——需为 `PostCard` 加可选 `hrefPrefix` prop，默认 `/blog`，杂谈页传 `/essay`）。

- [ ] **Step 2: 杂谈详情页**

复制 `blog/[slug]/page.tsx`，改动：
1. 查询 `where: { slug, type: "ESSAY" }`。
2. 移除浏览量自增、`ViewCounter`、评论区（`GiscusComments`）、JSON-LD。
3. 上一篇/下一篇 `where` 加 `type: "ESSAY"`。
4. 返回链接与卡片链接指向 `/essay`。

- [ ] **Step 3: 类型检查 + 手动验证**

Run: `pnpm exec tsc --noEmit`。手动：后台建一条杂谈 → `/essay` 显示 → 详情正常，且文章流/归档不含它。

- [ ] **Step 4: Commit**

```bash
git add src/app/\(public\)/essay src/components/public/post-card.tsx
git commit -m "feat: 前台杂谈列表与详情页"
```

---

### Task 21: 自建评论组件 + 文章详情集成（替换 Giscus）+ 前台导航

**Files:**
- Create: `src/components/public/comment-section.tsx`
- Modify: `src/app/(public)/blog/[slug]/page.tsx`
- Modify: `src/components/public/nav-items.ts`

**Interfaces:**
- Consumes: `GET/POST /api/comments`（Task 9）、`CommentItem`（Task 1）、`MarkdownRenderer`。

- [ ] **Step 1: 评论组件（客户端）**

创建 `src/components/public/comment-section.tsx`（客户端组件，接收 `postId`；挂载后拉取评论渲染两层；提交表单含昵称/邮箱/网站/内容；回复定位到顶层）：

```tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/utils";
import type { CommentItem } from "@/types";

export function CommentSection({ postId }: { postId: string }) {
  const router = useRouter();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<string | null>(null);

  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [content, setContent] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/comments?postId=${postId}`);
      const result = (await response.json()) as { success: boolean; data?: CommentItem[] };
      if (result.success && result.data) setComments(result.data);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(parentId: string | null) {
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, parentId, nickname, email, website, content }),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "提交失败");
        return;
      }
      setMessage("评论已提交，审核通过后展示");
      setContent("");
      setReplyTo(null);
      router.refresh();
    } catch {
      setError("提交失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mt-12">
      <h2 className="mb-4 text-xl font-semibold tracking-tight">评论</h2>

      <form
        onSubmit={(e) => { e.preventDefault(); submit(null); }}
        className="mb-8 flex flex-col gap-3 rounded-xl border border-border bg-card p-5"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nickname">昵称</Label>
            <Input id="nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">邮箱</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="website">网站（可选）</Label>
            <Input id="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="content">内容</Label>
          <Textarea id="content" className="min-h-[100px]" value={content} onChange={(e) => setContent(e.target.value)} required />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {message && <p className="text-sm text-emerald-600 dark:text-emerald-400">{message}</p>}
        <div className="flex justify-end">
          <Button type="submit" loading={submitting}>提交评论</Button>
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-muted-foreground">加载评论中...</p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无评论，来抢沙发吧～</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {comments.map((top) => (
            <li key={top.id} className="rounded-xl border border-border bg-card p-4">
              <div className="mb-1 flex items-center gap-2 text-sm">
                <span className="font-medium">{top.nickname}</span>
                {top.website ? (
                  <a href={top.website} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-primary">网站</a>
                ) : null}
                <span className="text-xs text-muted-foreground">{formatDate(top.createdAt)}</span>
              </div>
              <div className="text-sm"><MarkdownRenderer content={top.content} /></div>
              <button type="button" onClick={() => setReplyTo(top.id)} className="mt-2 text-xs text-muted-foreground hover:text-primary">回复</button>

              {replyTo === top.id && (
                <div className="mt-3 flex flex-col gap-2">
                  <Textarea className="min-h-[70px]" placeholder={`回复 @${top.nickname}`} onChange={(e) => setContent(e.target.value)} value={content} />
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => setReplyTo(null)}>取消</Button>
                    <Button size="sm" onClick={() => submit(top.id)} disabled={submitting}>发送</Button>
                  </div>
                </div>
              )}

              {top.replies && top.replies.length > 0 && (
                <ul className="mt-3 flex flex-col gap-3 border-l border-border pl-4">
                  {top.replies.map((reply) => (
                    <li key={reply.id}>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium">{reply.nickname}</span>
                        <span className="text-xs text-muted-foreground">{formatDate(reply.createdAt)}</span>
                      </div>
                      <div className="text-sm"><MarkdownRenderer content={reply.content} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
```

- [ ] **Step 2: 文章详情集成评论并移除 Giscus**

在 `src/app/(public)/blog/[slug]/page.tsx`：
1. import `GiscusComments` 改为 import `CommentSection`。
2. `setting` 查询的 `select` 加 `commentEnabled: true`。
3. 将 `<GiscusComments />` 替换为：
   ```tsx
   {setting?.commentEnabled !== false && <CommentSection postId={post.id} />}
   ```

- [ ] **Step 3: 前台导航增补**

在 `src/components/public/nav-items.ts` 的 `NAV_ITEMS` 数组追加（在「归档」后）：

```ts
  { label: "杂谈", href: "/essay" },
  { label: "项目", href: "/project" },
  { label: "说说", href: "/note" },
  { label: "友链", href: "/friend" },
```

- [ ] **Step 4: 类型检查 + 手动验证**

Run: `pnpm exec tsc --noEmit`。手动：前台文章详情页提交评论 → 提示待审核；后台通过后刷新 → 评论展示，含楼中楼回复。

- [ ] **Step 5: Commit**

```bash
git add src/components/public/comment-section.tsx src/app/\(public\)/blog/\[slug\]/page.tsx src/components/public/nav-items.ts
git commit -m "feat: 自建评论系统替换 Giscus，更新前台导航"
```

---

### Task 22: 移除 giscus 依赖 + 最终验证

**Files:**
- Modify: `package.json`
- Delete: `src/components/public/giscus-comments.tsx`

**Interfaces:**
- 收尾：清理 Giscus 相关代码与依赖。

- [ ] **Step 1: 删除 Giscus 组件并移除依赖**

删除 `src/components/public/giscus-comments.tsx`。在 `package.json` 的 `dependencies` 中删除 `"@giscus/react": "3.0.0"`。然后运行：

Run: `pnpm install`
Expected: lockfile 更新，`@giscus/react` 被移除。

同时检查 `.env.example` / `README.md` 中 Giscus 相关说明，可保留但标注「已改用自建评论」（本任务仅删代码依赖，文档更新可选）。

- [ ] **Step 2: 全量类型检查 + lint + 构建**

Run: `pnpm exec tsc --noEmit`
Run: `pnpm lint`
Run: `pnpm build`
Expected: 全部通过，无错误。

- [ ] **Step 3: 端到端验收（对照 spec 第 11 节）**

`pnpm dev` 后逐项验证 spec 验收清单：后台 CRUD、前台四页、评论审核、点赞去重、评论开关、文章流不含杂谈、邮箱不回传等。

- [ ] **Step 4: Commit**

```bash
git add package.json pnpm-lock.yaml
git rm src/components/public/giscus-comments.tsx
git commit -m "chore: 移除 Giscus 依赖，改用自建评论"
```

---

## 注意事项（供执行者参考）

1. 本项目**当前不是 git 仓库**（环境判定 `is a git repository: false`）。若执行时仍非 git 仓库，跳过所有 `git commit` 步骤，仅完成文件修改与验证；若已初始化 git，则按计划提交。
2. `PostActions` 需在 Task 14 参数化编辑/查看链接（`basePath` / `previewPath`），否则杂谈列表的操作会跳回文章管理。
3. `PostCard` 需在 Task 20 加 `hrefPrefix` 属性，杂谈列表才能链接到 `/essay/[slug]`。
4. 涉及 `useForm` 的数组字段（`tags` / `images`）必须用 `watch` + `setValue` 受控处理，不能用 `register` 直接绑数组。
5. 所有 `prisma.post` 前台查询必须显式带 `type`，避免杂谈混入文章流（Task 10 覆盖清单）。
