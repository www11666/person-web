# 多用户独立站点改造实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将单管理员博客改造为多租户平台——每个注册用户在 `/u/用户名` 拥有独立公开站点与 `/admin/*` 个人后台，`/` 为用户目录页，admin 为超级管理员。

**Architecture:** 数据层给所有归属模型加 `userId`/复合唯一约束；鉴权层将 `requireAdmin()` 拆成 `requireUser()`（内容接口）与 `requireAdmin()`（用户/全局设置），新增 `ownerWhere()` 助手按登录用户过滤；前台 `(public)` 路由组整体移入 `/u/[username]/`，通过 `layout.tsx` 读取用户资料渲染站点骨架；后台路径不变但数据按会话用户隔离。

**Tech Stack:** Next.js 14 App Router、Prisma 5（SQLite 开发）、NextAuth 4（JWT）、TypeScript、Tailwind CSS、zod。

**Spec:** `docs/superpowers/specs/2026-08-19-multi-user-independent-sites-design.md`

## Global Constraints

- 项目**非 git 仓库**：每个任务的"Commit"步骤改为执行验证步骤；不用 `git` 命令。
- 项目**无测试框架**：验证采用 `curl` 命令 + `npx tsc --noEmit` + `pnpm lint` + 浏览器手动冒烟。写代码前可先用 curl 验证旧行为，改后验证新行为。
- 开发数据库为 SQLite（`prisma/dev.db`），迁移使用 `pnpm db:migrate -- --create-only` 生成后手工编辑回填，再 `pnpm db:migrate`。
- `Post` 的归属字段为 `authorId`；`Category/Tag/Project/Note/Friend` 的归属字段为 `userId`。
- 会话用户字段：`session.user.id`、`session.user.role`（`"ADMIN" | "USER"`）、`session.user.username`。
- 全局唯一性变化：`Post.slug`、`Category.slug`、`Tag.slug` 由全局唯一改为**按用户唯一**（`@@unique([owner, slug])`）。
- 前台路径 `/u/*`、`/`、`/login`、`/register` 全部**公开**（当前 middleware 要求登录，本次需放开）。
- 所有文案沿用现有中文风格；不引入新依赖。

---

## Phase 1 — 数据层

### Task 1: Prisma schema 多租户改造

**Files:**
- Modify: `prisma/schema.prisma`

**Interfaces:**
- Produces: 新的数据模型（`User.bio/socialLinks`、各模型 `userId` 字段与复合唯一），供 Task 2 迁移与后续所有任务使用。

- [ ] **Step 1: 修改 User 模型**，新增个人资料字段：

```prisma
model User {
  id          String   @id @default(cuid())
  username    String   @unique
  email       String?  @unique
  password    String
  name        String
  avatar      String?
  bio         String?
  socialLinks String   @default("{}")   // JSON 字符串，应用层解析
  // "ADMIN" | "USER"
  role        String   @default("USER")
  posts       Post[]
  categories  Category[]
  tags        Tag[]
  projects    Project[]
  notes       Note[]
  friends     Friend[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}
```

- [ ] **Step 2: 修改 Post 模型**——slug 改为按作者唯一，并加级联删除：

```prisma
model Post {
  id          String     @id @default(cuid())
  title       String
  slug        String
  excerpt     String?
  content     String
  coverImage  String?
  type        String     @default("POST")
  status      String     @default("DRAFT")
  views       Int        @default(0)
  categoryId  String
  authorId    String
  publishedAt DateTime?
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt

  category Category @relation(fields: [categoryId], references: [id])
  author   User     @relation(fields: [authorId], references: [id], onDelete: Cascade)
  tags     PostTag[]
  comments Comment[]

  @@unique([authorId, slug])
  @@index([status, publishedAt])
  @@index([categoryId])
  @@index([authorId])
}
```

> 注意：删除了 `slug @unique` 这一行，改为 `@@unique([authorId, slug])`。

- [ ] **Step 3: 修改 Category 模型**——加 `userId`、复合唯一：

```prisma
model Category {
  id          String   @id @default(cuid())
  name        String
  slug        String
  description String?
  userId      String
  posts       Post[]
  owner       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt   DateTime @default(now())

  @@unique([userId, slug])
}
```

- [ ] **Step 4: 修改 Tag 模型**——加 `userId`、复合唯一：

```prisma
model Tag {
  id        String    @id @default(cuid())
  name      String
  slug      String
  userId    String
  posts     PostTag[]
  owner     User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime  @default(now())

  @@unique([userId, slug])
}
```

- [ ] **Step 5: 修改 Project / Note / Friend 模型**——各自新增 `userId String` 与 `owner User @relation(fields: [userId], references: [id], onDelete: Cascade)`：

```prisma
model Project {
  id          String   @id @default(cuid())
  title       String
  description String
  coverImage  String?
  link        String?
  repo        String?
  tags        String   @default("[]")
  sortOrder   Int      @default(0)
  userId      String
  owner       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Note {
  id        String   @id @default(cuid())
  content   String
  images    String   @default("[]")
  mood      String?
  likes     Int      @default(0)
  userId    String
  owner     User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
}

model Friend {
  id          String   @id @default(cuid())
  name        String
  url         String
  avatar      String?
  description String?
  sortOrder   Int      @default(0)
  userId      String
  owner       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt   DateTime @default(now())
}
```

- [ ] **Step 6: 修改 Comment 模型**——`post` 关系加级联删除（删除用户文章时评论一并清除）：

```prisma
model Comment {
  // ...其余字段不变
  post     Post      @relation(fields: [postId], references: [id], onDelete: Cascade)
  parent   Comment?  @relation("CommentReplies", fields: [parentId], references: [id], onDelete: Cascade)
  replies  Comment[] @relation("CommentReplies")
  // ...其余不变
}
```

- [ ] **Step 7: 验证 schema 合法**

Run: `cd "d:/person web" && npx prisma validate`
Expected: 输出 `The schema at prisma/schema.prisma is valid`，无报错。

---

### Task 2: 生成迁移、数据回填、更新 seed

**Files:**
- Create: `prisma/migrations/*_multi_user/*.sql`（由命令生成后编辑）
- Modify: `prisma/seed.ts`

**Interfaces:**
- Consumes: Task 1 的新 schema。
- Produces: 迁移后的数据库：现有数据归属 admin；seed 可在新结构下重复运行。

- [ ] **Step 1: 生成迁移骨架（不应用）**

Run: `cd "d:/person web" && pnpm db:migrate -- --create-only --name multi_user`
Expected: 生成 `prisma/migrations/<timestamp>_multi_user/migration.sql`，提示"Migration ... created"。

- [ ] **Step 2: 在迁移 SQL 中插入数据回填**

打开生成的 `migration.sql`，在**新增列语句之后、收紧 NOT NULL/唯一索引之前**插入（SQLite 对含 NULL 的列加 NOT NULL 会失败，必须先回填）：

```sql
-- 回填：把现有内容全部归属到 admin 用户
UPDATE "Category" SET "userId" = (SELECT "id" FROM "User" WHERE "username" = 'admin') WHERE "userId" IS NULL OR "userId" = '';
UPDATE "Tag"      SET "userId" = (SELECT "id" FROM "User" WHERE "username" = 'admin') WHERE "userId" IS NULL OR "userId" = '';
UPDATE "Project"  SET "userId" = (SELECT "id" FROM "User" WHERE "username" = 'admin') WHERE "userId" IS NULL OR "userId" = '';
UPDATE "Note"     SET "userId" = (SELECT "id" FROM "User" WHERE "username" = 'admin') WHERE "userId" IS NULL OR "userId" = '';
UPDATE "Friend"   SET "userId" = (SELECT "id" FROM "User" WHERE "username" = 'admin') WHERE "userId" IS NULL OR "userId" = '';
```

> 若 Prisma 生成的 SQL 是先重建表（SQLite 迁移常见做法）再插数据，则把上面 5 条 UPDATE 放在 `INSERT`（数据迁移）之后、创建新索引之前。核心要求：**任何行在加 NOT NULL/唯一索引前必须已有合法 `userId`**。

- [ ] **Step 3: 应用迁移**

Run: `cd "d:/person web" && pnpm db:migrate`
Expected: 迁移成功应用，数据库更新为新结构；随后 `pnpm db:generate` 重新生成 Prisma Client（`db:migrate` 会自动执行 generate）。

- [ ] **Step 4: 验证回填**

Run: `cd "d:/person web" && node -e "const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();Promise.all([p.category.findMany({select:{name:true,userId:true}}),p.tag.findMany({select:{name:true,userId:true}}),p.friend.findMany({select:{name:true,userId:true}}),p.post.findMany({select:{slug:true,authorId:true}})]).then(([c,t,f,po])=>{console.log('分类归属:',c.map(x=>x.userId));console.log('标签归属:',t.map(x=>x.userId));console.log('友链归属:',f.map(x=>x.userId));console.log('文章归属:',po.map(x=>x.authorId));return p.\$disconnect();});"`
Expected: 输出的所有 `userId`/`authorId` 均为 admin 用户的 id（可先用 `node -e "...p.user.findUnique({where:{username:'admin'}})"` 查出 admin id 对照）。

- [ ] **Step 5: 更新 seed.ts**

在 `prisma/seed.ts` 的 main() 中，把创建/更新 admin 用户的代码改为返回 admin id，并将分类、标签、示例文章、项目、说说、友链的创建数据带上归属：

```ts
// 2. 默认管理员 admin / admin123
const passwordHash = await bcrypt.hash("admin123", 10);
const admin = await prisma.user.upsert({
  where: { username: "admin" },
  update: { role: "ADMIN" },
  create: {
    username: "admin",
    password: passwordHash,
    name: "管理员",
    role: "ADMIN",
  },
});
console.log(`默认管理员已就绪：${admin.username} / admin123`);

// 3. 默认分类与标签（归属 admin）
const category = await prisma.category.upsert({
  where: { slug_userId: { slug: "tech", userId: admin.id } },
  update: {},
  create: {
    name: "技术",
    slug: "tech",
    description: "技术相关文章",
    userId: admin.id,
  },
});
// 标签：where 改为 { slug_userId: { slug, userId: admin.id } }，create 加 userId: admin.id
// 示例文章：create 数据不变（已有 authorId: admin.id）
// 示例项目：create 加 userId: admin.id
// 示例说说：create 加 userId: admin.id
// 示例友链：createMany 每条加 userId: admin.id
```

> 注意 Prisma 复合唯一生成的条件 where 名称是 `<字段>_<字段>`，即 `slug_userId`。

- [ ] **Step 6: 验证 seed 可重复执行**

Run: `cd "d:/person web" && pnpm db:seed`
Expected: 输出 `数据库初始化完成 ✓`，无重复键/外键错误。

---

## Phase 2 — 鉴权核心

### Task 3: 拆分 requireUser / requireAdmin，新增 ownerWhere

**Files:**
- Modify: `src/lib/api.ts`

**Interfaces:**
- Produces（后续所有 API 任务依赖）：
  - `requireUser(): Promise<Session | null>` — 登录即可。
  - `requireAdmin(): Promise<Session | null>` — 仅 ADMIN（重定义为更严格版本）。
  - `ownerWhere(session, ownerField, userId?): Record<string, unknown>`。

- [ ] **Step 1: 修改 `src/lib/api.ts`**，把现有 `requireAdmin`（第 27-32 行）替换为三个函数：

```ts
/** 登录即可（USER 或 ADMIN），未登录返回 null */
export async function requireUser(): Promise<Session | null> {
  const session = await getServerSession(authOptions);
  if (!session) return null;
  return session;
}

/** 仅 ADMIN 返回 session，否则 null */
export async function requireAdmin(): Promise<Session | null> {
  const session = await requireUser();
  if (!session || session.user.role !== "ADMIN") return null;
  return session;
}

/**
 * 构建按归属过滤的 where：
 *  USER  → { [ownerField]: session.user.id }
 *  ADMIN → 传 userId 则 { [ownerField]: userId }，否则 {}（全部可见）
 */
export function ownerWhere(
  session: Session,
  ownerField: "authorId" | "userId" = "userId",
  userId?: string
): Record<string, unknown> {
  if (session.user.role === "ADMIN") {
    return userId ? { [ownerField]: userId } : {};
  }
  return { [ownerField]: session.user.id };
}
```

- [ ] **Step 2: 验证类型与编译**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误（此步只加函数不改调用方，编译应通过）。

---

### Task 4: 改造 middleware.ts（前台公开、后台登录、超级接口 ADMIN）

**Files:**
- Modify: `src/middleware.ts`

**Interfaces:**
- Consumes: 会话 `token.role`（JWT）。
- Produces: 新访问规则——前台公开；`/admin/*` 与 `/api/admin/*` 登录即可；`/api/admin/users/*`、`/api/admin/settings/*` 仅 ADMIN。

- [ ] **Step 1: 替换 `authorized` 回调**

```ts
import { withAuth } from "next-auth/middleware";

export default withAuth({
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
      // 前台（/、/u/*、/login、/register、静态资源等）公开
      return true;
    },
  },
});

export const config = {
  matcher: [
    "/((?!api/auth|api/register|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|login|admin/login|register|uploads/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|woff2?)$).*)",
  ],
};
```

- [ ] **Step 2: 验证前台公开、后台拦截**

确保 dev server 在跑（`pnpm dev`）。Run:
```bash
curl -s -o /dev/null -w "前台 /: %{http_code}\n" http://localhost:3000/u/admin
curl -s -o /dev/null -w "后台 /admin/dashboard（未登录）: %{http_code}\n" http://localhost:3000/admin/dashboard
```
Expected: `/u/admin` 返回 200（若 admin 无内容也应是 200 或 404，而非重定向登录）；`/admin/dashboard` 返回 307/302（重定向到 /login）。

---

### Task 5: 新增前台站点上下文助手 lib/site.ts

**Files:**
- Create: `src/lib/site.ts`

**Interfaces:**
- Produces（Phase 6 前台页面与 Task 27 公开 API 依赖）：
  - `getSiteUser(username: string): Promise<{ id, username, name, avatar, bio, socialLinks } | null>`
  - `getSiteSetting(): Promise<{ commentEnabled: boolean; siteTitle: string }>`

- [ ] **Step 1: 创建文件**

```ts
/**
 * 前台独立站点上下文：按用户名解析站点归属用户与全局设置
 */
import { prisma } from "@/lib/prisma";

export type SiteUser = {
  id: string;
  username: string;
  name: string;
  avatar: string | null;
  bio: string | null;
  socialLinks: string;
};

/** 按用户名解析站点主人；用户不存在返回 null */
export async function getSiteUser(username: string): Promise<SiteUser | null> {
  return prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      name: true,
      avatar: true,
      bio: true,
      socialLinks: true,
    },
  });
}

/** 全局站点设置（仅需前台用到的字段） */
export async function getSiteSetting() {
  return prisma.siteSetting.findUnique({
    where: { id: "singleton" },
    select: { commentEnabled: true, siteTitle: true },
  });
}
```

- [ ] **Step 2: 验证编译**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

## Phase 3 — admin API 数据隔离

> 通用模式（每个内容资源路由重复应用）：
> 1. `requireAdmin()` → `requireUser()`。
> 2. 列表 GET 的 `where` 合并 `ownerWhere(session, "authorId" | "userId")`。
> 3. 创建 POST 写入归属字段（Post 已有 `authorId: session.user.id`；其余写 `userId: session.user.id`）。
> 4. `[id]` 路由 PUT/DELETE 前用 `findFirst({ where: id + 归属 })` 校验归属，USER 查不到返回 404。

### Task 6: posts 接口隔离（含 essays）

**Files:**
- Modify: `src/app/api/admin/posts/route.ts`
- Modify: `src/app/api/admin/posts/[id]/route.ts`

**Interfaces:**
- Consumes: `requireUser`、`ownerWhere`（Task 3）。
- Produces: posts/essays 的增删改查全部按 `authorId` 隔离。

- [ ] **Step 1: `posts/route.ts` GET**——第 22 行 `requireAdmin()` 改 `requireUser()`；第 34 行 `const where: Record<string, unknown> = {};` 改为：

```ts
const session = await requireUser();
if (!session) return fail("未登录", 401);
// ...其余不变
const where: Record<string, unknown> = {
  ...ownerWhere(session, "authorId"),
};
```

- [ ] **Step 2: `posts/route.ts` POST**——第 70 行 `requireAdmin()` 改 `requireUser()`。`authorId: session.user.id`（第 103 行）保持不变。

- [ ] **Step 3: `posts/[id]/route.ts` PUT**——第 24 行 `requireAdmin()` 改 `requireUser()`；在 `prisma.$transaction` 内第 50 行 `existing` 查询前增加归属校验：

```ts
const session = await requireUser();
if (!session) return fail("未登录", 401);
// ...
const updated = await prisma.$transaction(async (tx) => {
  // 归属校验：USER 只能改自己的文章
  const owned = await tx.post.findFirst({
    where:
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, authorId: session.user.id },
    select: { id: true, publishedAt: true },
  });
  if (!owned) return null;

  // 原逻辑使用 owned.publishedAt 作为保留值
  await tx.postTag.deleteMany({ where: { postId: params.id } });
  return tx.post.update({
    where: { id: params.id },
    // ...data 中 publishedAt 用 owned.publishedAt 兜底
  });
});
if (!updated) return fail("文章不存在", 404);
```

> 具体修改点：把原 `existing` 查询替换为 `owned`（含归属条件）；`existing?.publishedAt ?? new Date()` 改为 `owned.publishedAt ?? new Date()`；`$transaction` 返回 `null` 表示越权/不存在，外层判断后返回 404。

- [ ] **Step 4: `posts/[id]/route.ts` DELETE**——第 106 行 `requireAdmin()` 改 `requireUser()`；删除改为按归属删除：

```ts
const session = await requireUser();
if (!session) return fail("未登录", 401);
try {
  const where =
    session.user.role === "ADMIN"
      ? { id: params.id }
      : { id: params.id, authorId: session.user.id };
  const result = await prisma.post.deleteMany({ where });
  if (result.count === 0) return fail("文章不存在", 404);
  return ok({ id: params.id });
}
```

- [ ] **Step 5: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。手动冒烟见 Task 28。

---

### Task 7: categories 接口隔离

**Files:**
- Modify: `src/app/api/admin/categories/route.ts`
- Modify: `src/app/api/admin/categories/[id]/route.ts`

**Interfaces:**
- Consumes: `requireUser`、`ownerWhere`。
- Produces: 分类按 `userId` 隔离。

- [ ] **Step 1: `categories/route.ts`**——`requireAdmin()` 改 `requireUser()`；GET 的 `where` 合并 `...ownerWhere(session)`；POST 的 `create` 数据加 `userId: session.user.id`。

- [ ] **Step 2: `categories/[id]/route.ts`**——`requireAdmin()` 改 `requireUser()`；PUT 前 `findFirst({ where: id + 归属(userId) })`，查不到返回 404；DELETE 用 `deleteMany({ where: id + 归属 })`，count 为 0 返回 404。

- [ ] **Step 3: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

### Task 8: tags 接口隔离

**Files:**
- Modify: `src/app/api/admin/tags/route.ts`
- Modify: `src/app/api/admin/tags/[id]/route.ts`

**Interfaces:**
- Consumes: `requireUser`、`ownerWhere`。
- Produces: 标签按 `userId` 隔离。

- [ ] **Step 1: `tags/route.ts`**——`requireAdmin()` 改 `requireUser()`；GET `where` 合并 `...ownerWhere(session)`；POST `create` 加 `userId: session.user.id`。

- [ ] **Step 2: `tags/[id]/route.ts`**——`requireAdmin()` 改 `requireUser()`；PUT 归属校验、DELETE 归属删除（同 Task 7 模式，ownerField 为 `userId`）。

- [ ] **Step 3: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

### Task 9: projects 接口隔离

**Files:**
- Modify: `src/app/api/admin/projects/route.ts`
- Modify: `src/app/api/admin/projects/[id]/route.ts`
- Modify: `src/app/api/admin/projects/[id]/move/route.ts`

**Interfaces:**
- Consumes: `requireUser`、`ownerWhere`。
- Produces: 项目按 `userId` 隔离，排序操作同样受限。

- [ ] **Step 1: `projects/route.ts`**——`requireAdmin()` 改 `requireUser()`；GET `where` 合并 `...ownerWhere(session)`；POST `create` 加 `userId: session.user.id`。

- [ ] **Step 2: `projects/[id]/route.ts`**——`requireAdmin()` 改 `requireUser()`；PUT 归属校验、DELETE 归属删除。

- [ ] **Step 3: `projects/[id]/move/route.ts`**——`requireAdmin()` 改 `requireUser()`；操作目标项目的查询加入归属条件（USER 只能对 `id + userId: session.user.id` 的项目排序）。

- [ ] **Step 4: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

### Task 10: notes 接口隔离

**Files:**
- Modify: `src/app/api/admin/notes/route.ts`
- Modify: `src/app/api/admin/notes/[id]/route.ts`

**Interfaces:**
- Consumes: `requireUser`、`ownerWhere`。
- Produces: 说说按 `userId` 隔离。

- [ ] **Step 1: `notes/route.ts`**——`requireAdmin()` 改 `requireUser()`；GET `where` 合并 `...ownerWhere(session)`；POST `create` 加 `userId: session.user.id`。

- [ ] **Step 2: `notes/[id]/route.ts`**——`requireAdmin()` 改 `requireUser()`；PUT 归属校验、DELETE 归属删除。

- [ ] **Step 3: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

### Task 11: friends 接口隔离

**Files:**
- Modify: `src/app/api/admin/friends/route.ts`
- Modify: `src/app/api/admin/friends/[id]/route.ts`
- Modify: `src/app/api/admin/friends/[id]/move/route.ts`

**Interfaces:**
- Consumes: `requireUser`、`ownerWhere`。
- Produces: 友链按 `userId` 隔离。

- [ ] **Step 1: `friends/route.ts`**——`requireAdmin()` 改 `requireUser()`；GET `where` 合并 `...ownerWhere(session)`；POST `create` 加 `userId: session.user.id`。

- [ ] **Step 2: `friends/[id]/route.ts`**——`requireAdmin()` 改 `requireUser()`；PUT 归属校验、DELETE 归属删除。

- [ ] **Step 3: `friends/[id]/move/route.ts`**——`requireAdmin()` 改 `requireUser()`；目标友链查询加入归属条件。

- [ ] **Step 4: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

### Task 12: comments 接口隔离（按文章归属审核）

**Files:**
- Modify: `src/app/api/admin/comments/route.ts`
- Modify: `src/app/api/admin/comments/[id]/route.ts`
- Modify: `src/app/api/admin/comments/[id]/reply/route.ts`

**Interfaces:**
- Consumes: `requireUser`、`ownerWhere`。
- Produces: USER 仅能审核/回复自己文章下的评论；ADMIN 全部。

- [ ] **Step 1: `comments/route.ts`**——`requireAdmin()` 改 `requireUser()`；GET 列表：USER 时通过 `post: { authorId: session.user.id }` 过滤（评论属于 post，post.authorId 是归属），ADMIN 全部。

```ts
const where: Record<string, unknown> = {};
if (session.user.role !== "ADMIN") {
  where.post = { authorId: session.user.id };
}
```

- [ ] **Step 2: `comments/[id]/route.ts`**（审核/删除）——`requireAdmin()` 改 `requireUser()`；操作前校验评论所属文章的归属：

```ts
const comment = await prisma.comment.findFirst({
  where: { id: params.id },
  select: { post: { select: { authorId: true } } },
});
if (!comment) return fail("评论不存在", 404);
if (session.user.role !== "ADMIN" && comment.post.authorId !== session.user.id) {
  return fail("无权操作该评论", 403);
}
```

- [ ] **Step 3: `comments/[id]/reply/route.ts`**——`requireAdmin()` 改 `requireUser()`；回复前做与 Step 2 相同的归属校验（对 `params.id` 对应的评论）。

- [ ] **Step 4: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

### Task 13: stats / password / upload 调整

**Files:**
- Modify: `src/app/api/admin/stats/route.ts`
- Modify: `src/app/api/admin/password/route.ts`
- Modify: `src/app/api/admin/upload/route.ts`

**Interfaces:**
- Consumes: `requireUser`、`ownerWhere`。
- Produces: 统计按用户隔离；密码修改登录即可；上传登录即可且按用户目录。

- [ ] **Step 1: `stats/route.ts`**——`requireAdmin()` 改 `requireUser()`；所有统计查询加归属：

```ts
const session = await requireUser();
if (!session) return fail("未登录", 401);
const scope = ownerWhere(session, "authorId");
// postCount / publishedCount / totalViews / recentPosts 的 where 均合并 scope
// categoryCount / tagCount 用 ownerWhere(session)（userId）
```

- [ ] **Step 2: `password/route.ts`**——`requireAdmin()` 改 `requireUser()`；更新密码时按 `session.user.id` 定位用户（原有逻辑如果查 username 需改为查 id，防止改别人密码）。

- [ ] **Step 3: `upload/route.ts`**——`requireAdmin()` 改 `requireUser()`；保存目录改为按用户隔离：

```ts
const session = await requireUser();
if (!session) return fail("未登录", 401);
// ...
const uploadDir = path.join(process.cwd(), "public", "uploads", session.user.id);
```

- [ ] **Step 4: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

## Phase 4 — 新后台功能

### Task 14: 个人资料 API（PUT /api/admin/profile）

**Files:**
- Modify: `src/lib/validators.ts`
- Create: `src/app/api/admin/profile/route.ts`

**Interfaces:**
- Consumes: `requireUser`、`parseSocialLinks`/`serializeSocialLinks`（`src/lib/utils.ts` 已有）。
- Produces: `profileSchema`、`PUT /api/admin/profile`。供 Task 16 个人资料页使用。

- [ ] **Step 1: 在 `src/lib/validators.ts` 末尾新增 profileSchema**

```ts
/** 个人资料表单 */
export const profileSchema = z.object({
  name: z.string().trim().min(1, "昵称不能为空").max(50, "昵称过长"),
  avatar: z.string().trim().max(500, "头像地址过长").optional().or(z.literal("")),
  bio: z.string().trim().max(500, "简介过长").optional().or(z.literal("")),
  socialLinks: z
    .record(z.string().regex(socialKeyPattern), z.string().trim().max(500))
    .refine((links) => Object.keys(links).length <= 20, {
      message: "社交链接数量不能超过 20 个",
    }),
});
```

- [ ] **Step 2: 创建 `src/app/api/admin/profile/route.ts`**

```ts
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { profileSchema } from "@/lib/validators";
import { parseSocialLinks, serializeSocialLinks } from "@/lib/utils";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 读取当前登录用户个人资料 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, avatar: true, bio: true, socialLinks: true },
    });
    if (!user) return fail("用户不存在", 404);
    return ok({ ...user, socialLinks: parseSocialLinks(user.socialLinks) });
  } catch (error) {
    return handleApiError(error);
  }
}

/** 更新当前登录用户个人资料 */
export async function PUT(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = profileSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const data = parsed.data;
    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name: data.name,
        avatar: data.avatar || null,
        bio: data.bio || null,
        socialLinks: serializeSocialLinks(data.socialLinks),
      },
      select: { name: true, avatar: true, bio: true, socialLinks: true },
    });
    return ok({ ...user, socialLinks: parseSocialLinks(user.socialLinks) });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: 验证编译**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

### Task 15: 用户管理 API（仅 ADMIN）

**Files:**
- Create: `src/app/api/admin/users/route.ts`
- Create: `src/app/api/admin/users/[id]/route.ts`

**Interfaces:**
- Consumes: `requireAdmin`（Task 3）。
- Produces: `GET /api/admin/users`、`PATCH /api/admin/users/[id]`、`DELETE /api/admin/users/[id]`。供 Task 17 用户管理页使用。

- [ ] **Step 1: 创建 `users/route.ts`**

```ts
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, requireAdmin, handleApiError } from "@/lib/api";

/** 用户列表（仅 ADMIN）：含文章数 */
export async function GET(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return fail("无权限", 403);

  try {
    const searchParams = request.nextUrl.searchParams;
    const keyword = searchParams.get("search")?.trim() ?? "";

    const where: Record<string, unknown> = {};
    if (keyword) {
      where.OR = [
        { username: { contains: keyword } },
        { name: { contains: keyword } },
        { email: { contains: keyword } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        createdAt: true,
        _count: { select: { posts: true } },
      },
    });

    return ok({
      users: users.map(({ _count, ...u }) => ({ ...u, postCount: _count.posts })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 2: 创建 `users/[id]/route.ts`**

```ts
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

const roleSchema = z.enum(["ADMIN", "USER"]);

/** 修改用户角色（仅 ADMIN） */
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("无权限", 403);

  try {
    if (params.id === session.user.id) {
      return fail("不能修改自己的角色", 400);
    }
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;
    const parsed = roleSchema.safeParse(bodyResult.data?.role);
    if (!parsed.success) return fail("角色参数错误", 400);

    const user = await prisma.user.update({
      where: { id: params.id },
      data: { role: parsed.data },
      select: { id: true, username: true, name: true, role: true },
    });
    return ok(user);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 删除用户及其全部内容（仅 ADMIN） */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("无权限", 403);

  try {
    if (params.id === session.user.id) {
      return fail("不能删除自己", 400);
    }
    // 保留至少一个 ADMIN
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    const target = await prisma.user.findUnique({ where: { id: params.id }, select: { role: true } });
    if (!target) return fail("用户不存在", 404);
    if (target.role === "ADMIN" && adminCount <= 1) {
      return fail("系统至少保留一个管理员", 400);
    }
    // 级联删除：先删内容再删用户
    await prisma.$transaction([
      prisma.comment.deleteMany({ where: { post: { authorId: params.id } } }),
      prisma.postTag.deleteMany({ where: { post: { authorId: params.id } } }),
      prisma.post.deleteMany({ where: { authorId: params.id } }),
      prisma.category.deleteMany({ where: { userId: params.id } }),
      prisma.tag.deleteMany({ where: { userId: params.id } }),
      prisma.project.deleteMany({ where: { userId: params.id } }),
      prisma.note.deleteMany({ where: { userId: params.id } }),
      prisma.friend.deleteMany({ where: { userId: params.id } }),
      prisma.user.delete({ where: { id: params.id } }),
    ]);
    return ok({ id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: 验证编译与权限**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。手动验证：未登录/USER 角色访问 `GET /api/admin/users` 返回 403（见 Task 28）。

---

## Phase 5 — 后台 UI

### Task 16: 个人资料页

**Files:**
- Create: `src/app/admin/(protected)/profile/page.tsx`
- Create: `src/components/admin/profile-form.tsx`

**Interfaces:**
- Consumes: `PUT/GET /api/admin/profile`（Task 14）、`/api/admin/upload`（Task 13）、`/api/admin/password`。
- Produces: 后台「个人资料」页面（含改密码区块）。

- [ ] **Step 1: 创建 `profile-form.tsx`**（"use client"）

结构参照现有表单组件（如 `src/components/admin/settings-form.tsx` 的 fetch 与校验模式）：
- 打开时 `GET /api/admin/profile` 回填昵称/头像/简介/社交链接（社交链接用 key-value 输入行）。
- 提交 `PUT /api/admin/profile`。
- 头像/封面图上传复用现有上传组件/逻辑（`POST /api/admin/upload`）。
- 独立区块「修改密码」：三个字段（当前密码/新密码/确认新密码），提交 `PUT /api/admin/password`。

- [ ] **Step 2: 创建 `profile/page.tsx`**（服务端组件）

```tsx
import { ProfileForm } from "@/components/admin/profile-form";

export const metadata = { title: "个人资料" };

export default function ProfilePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">个人资料</h1>
      <ProfileForm />
    </div>
  );
}
```

- [ ] **Step 3: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。浏览器手动验证：登录后访问 `/admin/profile` 可保存资料与改密码。

---

### Task 17: 用户管理页（仅 ADMIN）

**Files:**
- Create: `src/app/admin/(protected)/users/page.tsx`
- Create: `src/components/admin/user-actions.tsx`

**Interfaces:**
- Consumes: `GET /api/admin/users`、`PATCH/DELETE /api/admin/users/[id]`（Task 15）。
- Produces: 后台「用户管理」页面。

- [ ] **Step 1: 创建 `user-actions.tsx`**（"use client"）

每个用户行的操作：
- 角色切换（USER ↔ ADMIN）：`PATCH /api/admin/users/${id}`，body `{ role }`。
- 删除：`DELETE /api/admin/users/${id}`，需 `window.confirm` 二次确认。
- 错误提示用现有 UI 组件（`src/components/ui/*`）。

- [ ] **Step 2: 创建 `users/page.tsx`**（服务端组件）

- 展示所有用户表格：用户名、昵称、邮箱、角色、文章数、注册时间、操作。
- 顶部可选关键词搜索（`GET /api/admin/users?search=`）。

- [ ] **Step 3: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。浏览器手动验证：admin 登录后访问 `/admin/users`，可改角色、删普通用户；USER 角色访问被中间件重定向/403。

---

### Task 18: 后台布局与侧边栏角色化

**Files:**
- Modify: `src/app/admin/(protected)/layout.tsx`
- Modify: `src/components/admin/admin-shell.tsx`
- Modify: `src/components/admin/admin-sidebar.tsx`

**Interfaces:**
- Consumes: 会话 `role`。
- Produces: USER 与 ADMIN 都能进后台；侧边栏菜单按角色渲染；「查看前台」指向 `/u/<当前用户名>`。

- [ ] **Step 1: 修改 `admin/(protected)/layout.tsx`**——去掉 ADMIN 拦截，改为未登录重定向：

```tsx
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata = { title: "管理后台" };

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  return (
    <AdminShell
      userName={session.user.name ?? session.user.username}
      isAdmin={session.user.role === "ADMIN"}
      username={session.user.username ?? ""}
    >
      {children}
    </AdminShell>
  );
}
```

- [ ] **Step 2: 修改 `admin-shell.tsx`**——接收并透传 `isAdmin`、`username` 两个新 prop 给 `AdminSidebar`。

- [ ] **Step 3: 修改 `admin-sidebar.tsx`**：

- 新增 props：`{ open, onClose, isAdmin, username }`。
- `NAV_ITEMS` 拆成两份：

```tsx
const COMMON_ITEMS = [
  { href: "/admin/dashboard", label: "仪表盘", icon: LayoutDashboard },
  { href: "/admin/posts", label: "文章管理", icon: FileText },
  { href: "/admin/essays", label: "杂谈管理", icon: Newspaper },
  { href: "/admin/projects", label: "项目管理", icon: FolderGit2 },
  { href: "/admin/notes", label: "说说管理", icon: StickyNote },
  { href: "/admin/friends", label: "友链管理", icon: Link2 },
  { href: "/admin/comments", label: "评论审核", icon: MessageSquare },
  { href: "/admin/categories", label: "分类管理", icon: FolderOpen },
  { href: "/admin/tags", label: "标签管理", icon: Tags },
  { href: "/admin/profile", label: "个人资料", icon: UserCircle },
];
const ADMIN_ITEMS = [
  { href: "/admin/users", label: "用户管理", icon: Users },
  { href: "/admin/settings", label: "站点设置", icon: Settings },
];
```

- `nav` 渲染 `[...COMMON_ITEMS, ...(isAdmin ? ADMIN_ITEMS : [])]`。
- 「查看前台」链接改为 `/u/${username}`。
- 需要新增 lucide 图标 `UserCircle`、`Users` 到 import。

- [ ] **Step 4: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。手动验证：USER 登录 `/admin/dashboard` 可访问，侧边栏无「用户管理/站点设置」；ADMIN 有。

---

### Task 19: admin 列表页服务端组件数据隔离

**Files:**
- Modify: `src/app/admin/(protected)/dashboard/page.tsx`
- Modify: `src/app/admin/(protected)/posts/page.tsx`
- Modify: `src/app/admin/(protected)/essays/page.tsx`
- Modify: `src/app/admin/(protected)/categories/page.tsx`
- Modify: `src/app/admin/(protected)/tags/page.tsx`
- Modify: `src/app/admin/(protected)/projects/page.tsx`
- Modify: `src/app/admin/(protected)/notes/page.tsx`
- Modify: `src/app/admin/(protected)/friends/page.tsx`
- Modify: `src/app/admin/(protected)/comments/page.tsx`

**Interfaces:**
- Consumes: `getServerSession`/`authOptions`、`ownerWhere` 逻辑。
- Produces: 后台列表页（服务端直查 Prisma）按登录用户过滤。

- [ ] **Step 1: 在每个列表页顶部获取会话并构建归属 where**

以 `posts/page.tsx` 为例（第 27-34 行附近）：

```tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export default async function AdminPostsPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const scope =
    session.user.role === "ADMIN" ? {} : { authorId: session.user.id };

  const where: Record<string, unknown> = { type: "POST", ...scope };
  // ...其余不变
```

- 各页的归属字段：posts/essays/dashboard → `authorId`；categories/tags/projects/notes/friends → `userId`；comments → `post: { authorId: session.user.id }`（USER 时）。
- ADMIN 时保持全部可见（如需按用户筛选，后续可加 `searchParams.userId`，本次范围不含）。

- [ ] **Step 2: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

## Phase 6 — 前台独立站点

### Task 20: /u/[username] 站点骨架（layout + Header/Footer 改造）

**Files:**
- Create: `src/app/u/[username]/layout.tsx`
- Delete: `src/app/(public)/layout.tsx`
- Modify: `src/components/public/header.tsx`
- Modify: `src/components/public/footer.tsx`
- Modify: `src/components/public/nav-items.ts`

**Interfaces:**
- Consumes: `getSiteUser`（Task 5）、`parseSocialLinks`。
- Produces: 每个用户的独立站点骨架。后续所有 `/u/[username]` 页面在其下渲染。

- [ ] **Step 1: 删除旧 `src/app/(public)/layout.tsx`**。

- [ ] **Step 2: 创建 `src/app/u/[username]/layout.tsx`**

```tsx
import { notFound } from "next/navigation";
import { getSiteUser } from "@/lib/site";
import { Header } from "@/components/public/header";
import { Footer } from "@/components/public/footer";

export default async function SiteLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: { username: string };
}>) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      <Footer user={user} />
    </div>
  );
}
```

- [ ] **Step 3: 改造 `src/components/public/header.tsx`**——从服务端直查全局设置改为接收 `user` prop：

```tsx
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { parseSocialLinks } from "@/lib/utils";
import type { SiteUser } from "@/lib/site";
import { LayoutDashboard, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeaderNav } from "@/components/public/header-nav";
import { MobileNav } from "@/components/public/mobile-nav";
import { LogoutButton } from "@/components/public/logout-button";
import { SearchBar } from "@/components/public/search-bar";
import { ThemeToggle } from "@/components/public/theme-toggle";

const NAV_ITEMS = [
  { label: "首页", href: "/" },
  { label: "归档", href: "/archive" },
  { label: "杂谈", href: "/essay" },
  { label: "项目", href: "/project" },
  { label: "说说", href: "/note" },
  { label: "友链", href: "/friend" },
  { label: "标签", href: "/tag" },
  { label: "关于", href: "/about" },
];

export async function Header({ user }: { user: SiteUser }) {
  const session = await getServerSession(authOptions);
  const isLoggedIn = Boolean(session);
  const siteTitle = user.name;
  const basePath = `/u/${user.username}`;
  const items = NAV_ITEMS.map((item) => ({
    ...item,
    href: `${basePath}${item.href === "/" ? "" : item.href}`,
  }));

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href={basePath} className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-mono text-sm font-bold text-primary-foreground">
            {siteTitle.charAt(0)}
          </span>
          <span className="font-mono text-lg font-bold tracking-tight">{siteTitle}</span>
        </Link>

        <HeaderNav items={items} />

        <div className="flex items-center gap-0.5">
          {isLoggedIn && (
            <Link href="/admin/dashboard" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm" aria-label="后台管理">
                <LayoutDashboard className="h-4 w-4" />
                后台管理
              </Button>
            </Link>
          )}
          {isLoggedIn ? (
            <LogoutButton className="hidden sm:inline-flex" />
          ) : (
            <Link href="/login" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm" aria-label="登录">
                <LogIn className="h-4 w-4" />
                登录
              </Button>
            </Link>
          )}
          <SearchBar username={user.username} />
          <ThemeToggle />
          <MobileNav items={items} isLoggedIn={isLoggedIn} isAdmin={isLoggedIn} />
        </div>
      </div>
    </header>
  );
}
```

> 说明：站点标题改用用户昵称（`user.name`）；导航链接拼上 `/u/[username]` 前缀；「后台管理」改为任何登录用户可见（`MobileNav` 的 `isAdmin` 传 `isLoggedIn`，因为登录用户都能进后台）；搜索栏传 `username`（Step 4 配套）。

- [ ] **Step 4: 保留 `nav-items.ts` 仅导出类型，去掉常量**

`HeaderNav` 与 `MobileNav` 都 `import type { NavItem } from "@/components/public/nav-items"`，因此**不能删除**该文件。改为只保留接口：

```ts
/** 前台导航项类型 */
export interface NavItem {
  label: string;
  href: string;
}
```

删掉文件里的 `NAV_ITEMS` 常量数组（导航定义已移入 Header）。

- [ ] **Step 5: 改造 `src/components/public/search-bar.tsx`**——接收 `username` prop，路由到该用户站内搜索：

```tsx
"use client";

import { FormEvent, useState } from "react";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function SearchBar({ username }: { username: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = keyword.trim();
    if (!q) return;
    router.push(`/u/${username}/search?q=${encodeURIComponent(q)}`);
    setOpen(false);
    setKeyword("");
  }
  // ...渲染部分与原来一致
}
```

- [ ] **Step 6: 改造 `src/components/public/footer.tsx`**——接收 `user` prop，社交链接改用用户资料：

```tsx
import Link from "next/link";
import { parseSocialLinks } from "@/lib/utils";
import type { SiteUser } from "@/lib/site";
import { Github, Mail, Twitter, Globe, AtSign } from "lucide-react";

const SOCIAL_ICONS: Record<string, typeof Github> = {
  github: Github,
  email: Mail,
  twitter: Twitter,
  weibo: AtSign,
  website: Globe,
};

export function Footer({ user }: { user: SiteUser }) {
  const links = parseSocialLinks(user.socialLinks);
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-border bg-muted/40">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
        <p className="text-sm text-muted-foreground">
          © {year} {user.name} · {user.bio ?? ""}
        </p>
        <div className="flex items-center gap-2">
          {Object.entries(links)
            .filter(([, value]) => value)
            .map(([key, value]) => {
              const Icon = SOCIAL_ICONS[key] ?? Globe;
              const href = key === "email" ? `mailto:${value}` : value;
              return (
                <Link
                  key={key}
                  href={href ?? "#"}
                  target={key === "email" ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  aria-label={key}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <Icon className="h-4 w-4" />
                </Link>
              );
            })}
        </div>
      </div>
    </footer>
  );
}
```

- [ ] **Step 7: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误（`mobile-nav.tsx` 里 `NavItem` 类型 import 仍有效，因为 nav-items.ts 保留接口；`SearchBar` 新 prop 调用方已更新）。

---

### Task 21: 站点首页 + 文章详情页（/u/[username]）

**Files:**
- Create: `src/app/u/[username]/(public)/page.tsx`（迁移原 `src/app/(public)/page.tsx`）
- Create: `src/app/u/[username]/(public)/blog/[slug]/page.tsx`（迁移原 `src/app/(public)/blog/[slug]/page.tsx`）
- Delete: `src/app/(public)/page.tsx`、`src/app/(public)/blog/[slug]/page.tsx`
- Modify: `src/components/public/post-card.tsx`

**Interfaces:**
- Consumes: `getSiteUser`、`getSiteSetting`；`PostCard` 的 `hrefPrefix`。
- Produces: 该用户站点首页（自己的文章分页）与文章详情（按 `author.username + slug` 定位）。

- [ ] **Step 1: 删除原 `src/app/(public)/page.tsx` 与 `blog/[slug]/page.tsx`。**

- [ ] **Step 2: 创建 `u/[username]/(public)/page.tsx`**——在旧首页基础上加用户解析与归属过滤：

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { getPagination } from "@/lib/utils";
import { PostCard } from "@/components/public/post-card";
import { Pagination } from "@/components/public/pagination";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 6;

export default async function SiteHomePage({
  params,
  searchParams,
}: {
  params: { username: string };
  searchParams: { page?: string };
}) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const baseWhere = {
    authorId: user.id,
    status: "PUBLISHED" as const,
    publishedAt: { not: null },
  };
  const [total, posts] = await Promise.all([
    prisma.post.count({ where: baseWhere }),
    prisma.post.findMany({
      where: { type: "POST", ...baseWhere },
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, title: true, slug: true, excerpt: true, content: true,
        coverImage: true, views: true, publishedAt: true,
        category: { select: { name: true, slug: true } },
        tags: { select: { tag: { select: { name: true, slug: true } } } },
      },
    }),
  ]);

  const pagination = getPagination(total, page, PAGE_SIZE);
  const basePath = `/u/${user.username}`;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-2 py-6 text-center">
        <h1 className="font-mono text-3xl font-bold tracking-tight sm:text-4xl">{user.name}</h1>
        {user.bio && <p className="text-muted-foreground">{user.bio}</p>}
      </section>

      <section>
        {posts.length === 0 ? (
          <EmptyState title="暂无文章" description="作者还没有发布文章" />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} hrefPrefix={`${basePath}/blog`} />
            ))}
          </div>
        )}
      </section>

      <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} basePath={basePath} />
    </div>
  );
}
```

- [ ] **Step 3: 修改 `post-card.tsx`**——标签链接也走 `hrefPrefix`：

将第 62-63 行的标签链接：
```tsx
<Link key={tag.slug} href={`/tag/${tag.slug}`} ...>
```
改为：
```tsx
<Link key={tag.slug} href={`${hrefPrefix.replace(/\/blog$/, "")}/tag/${tag.slug}`} ...>
```

- [ ] **Step 4: 创建 `u/[username]/(public)/blog/[slug]/page.tsx`**——基于旧详情页，核心改动：

- props 增加 `params.username`。
- 顶部解析用户，`notFound()` 若不存在。
- `prisma.post.findUnique({ where: { slug } })` 改为 `findFirst({ where: { slug: params.slug, authorId: user.id } })`。
- 上一篇/下一篇查询的 where 增加 `authorId: user.id`。
- 页面内链接（返回首页、tag、PrevNextNav、canonical）全部用 `/u/${username}` 前缀。
- `<CommentSection postId={post.id} />` 保留；`<ViewCounter slug={post.slug} initialViews={post.views} />` 增加 `username={user.username}`（Task 27 配套）。

- [ ] **Step 5: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。手动：`/u/admin` 显示 admin 的文章；`/u/admin/blog/welcome-to-my-blog` 打开详情。

---

### Task 22: 随笔 / 分类 / 标签页面（/u/[username]）

**Files:**
- Create（迁移原文件）：
  - `src/app/u/[username]/(public)/essay/page.tsx`
  - `src/app/u/[username]/(public)/essay/[slug]/page.tsx`
  - `src/app/u/[username]/(public)/category/page.tsx`
  - `src/app/u/[username]/(public)/category/[slug]/page.tsx`
  - `src/app/u/[username]/(public)/tag/page.tsx`
  - `src/app/u/[username]/(public)/tag/[slug]/page.tsx`
- Delete：原 `src/app/(public)/essay/...`、`category/...`、`tag/...` 下对应文件。

**Interfaces:**
- Consumes: `getSiteUser`。
- Produces: 该用户的随笔、分类、标签页面。

- [ ] **Step 1: 删除原目录下对应文件。**

- [ ] **Step 2: 迁移各页面**——通用模式：

1. props 增加 `params: { username, ... }`。
2. 顶部 `const user = await getSiteUser(params.username); if (!user) notFound();`。
3. 所有按 slug 的查询加上 `{ userId: user.id }`（分类/标签）或 `{ authorId: user.id }`（随笔）；随笔详情用 `findFirst({ where: { slug, authorId: user.id } })`。
4. 站内链接加 `/u/${params.username}` 前缀（Pagination basePath、PostCard hrefPrefix、标签/分类链接、返回链接）。
5. 随笔详情页与文章详情页相同处理（ViewCounter 加 username、上一篇下一篇按作者过滤）。

- [ ] **Step 3: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

### Task 23: 归档 / 搜索 / 关于 / 项目 / 说说 / 友链页面

**Files:**
- Create（迁移原文件）：
  - `src/app/u/[username]/(public)/archive/page.tsx`
  - `src/app/u/[username]/(public)/search/page.tsx`
  - `src/app/u/[username]/(public)/about/page.tsx`
  - `src/app/u/[username]/(public)/project/page.tsx`
  - `src/app/u/[username]/(public)/note/page.tsx`
  - `src/app/u/[username]/(public)/friend/page.tsx`
- Delete：原 `src/app/(public)/archive|search|about|project|note|friend/page.tsx`。

**Interfaces:**
- Consumes: `getSiteUser`、`searchQuerySchema`。
- Produces: 该用户站点的归档、搜索、关于、项目、说说、友链页。

- [ ] **Step 1: 删除原目录下对应文件。**

- [ ] **Step 2: 迁移各页面**——通用模式（同 Task 22 Step 2）：

- 归档：`where` 加 `authorId: user.id`；归档链接加 `/u/[username]` 前缀。
- 搜索：服务端组件直查 Prisma，`where` 加 `authorId: user.id`（与其它前台页面一致，不调用 `/api/search`）；结果链接加 `/u/[username]/blog/[slug]` 前缀。
- 关于：展示 `user` 的资料（昵称/头像/简介/社交链接）。
- 项目/说说/友链：`where` 加 `userId: user.id`；点赞接口 `/api/note/[id]/like` 不变。

- [ ] **Step 3: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

### Task 24: 按用户 RSS（/u/[username]/rss.xml）

**Files:**
- Create: `src/app/u/[username]/rss.xml/route.ts`（迁移原 `src/app/rss.xml/route.ts`）
- Delete: `src/app/rss.xml/route.ts`

**Interfaces:**
- Consumes: `getSiteUser`。
- Produces: 每个用户站点的 RSS。

- [ ] **Step 1: 删除原 `src/app/rss.xml/route.ts`。**

- [ ] **Step 2: 创建新路由**——在旧逻辑基础上：

- 顶部解析 `params.username`，用户不存在返回 404。
- 查询 posts 加 `authorId: user.id`。
- RSS 链接（`<link>` 与每篇文章的 URL）使用 `/u/${username}/blog/${slug}`。
- channel 标题用 `user.name`。

- [ ] **Step 3: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。手动：`curl -s http://localhost:3000/u/admin/rss.xml | head -5` 返回合法 XML。

---

### Task 25: 根路径 / 用户目录页

**Files:**
- Create: `src/app/page.tsx`
- Modify: `src/app/sitemap.ts`（可选：改为列出各用户站点）

**Interfaces:**
- Consumes: `prisma`、`parseSocialLinks`（可选）。
- Produces: `/` 显示所有博主列表。

- [ ] **Step 1: 创建 `src/app/page.tsx`**

```tsx
import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "博主们",
  description: "所有博主目录",
};

export default async function DirectoryPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      username: true,
      name: true,
      avatar: true,
      bio: true,
      _count: { select: { posts: { where: { status: "PUBLISHED" } } } },
    },
  });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6">
      <section className="py-6 text-center">
        <h1 className="font-mono text-3xl font-bold tracking-tight sm:text-4xl">博主们</h1>
        <p className="mt-2 text-muted-foreground">选择一位博主进入他的站点</p>
      </section>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {users.map((user) => (
          <Link
            key={user.id}
            href={`/u/${user.username}`}
            className="group flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-6 text-center shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="relative h-16 w-16 overflow-hidden rounded-full bg-muted">
              {user.avatar ? (
                <Image src={user.avatar} alt={user.name} fill className="object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-muted-foreground/40">
                  {user.name.charAt(0)}
                </div>
              )}
            </div>
            <div>
              <div className="font-mono text-lg font-semibold group-hover:text-primary">{user.name}</div>
              <div className="mt-1 text-sm text-muted-foreground">
                @{user.username} · {user._count.posts} 篇文章
              </div>
              {user.bio && <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{user.bio}</p>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。手动：`curl -s http://localhost:3000/ | grep -o "博主们"` 返回 200 且含标题。

---

### Task 26: 旧前台 URL 重定向

**Files:**
- Create: `src/app/blog/[slug]/page.tsx`（重定向）
- Create: `src/app/essay/[...rest]/page.tsx`、`src/app/category/[...rest]/page.tsx`、`src/app/tag/[...rest]/page.tsx`、`src/app/archive/page.tsx`、`src/app/search/page.tsx`、`src/app/about/page.tsx`、`src/app/project/page.tsx`、`src/app/note/page.tsx`、`src/app/friend/page.tsx`（重定向）

**Interfaces:**
- Produces: 旧 URL → `/u/admin/...` 对应路径。

- [ ] **Step 1: 创建重定向路由**

用 Next.js `redirect`（服务端组件）或 `next.config` redirects。推荐在 `next.config.mjs` 中配置 redirects，示例：

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/blog/:slug", destination: "/u/admin/blog/:slug", permanent: true },
      { source: "/essay/:slug", destination: "/u/admin/essay/:slug", permanent: true },
      { source: "/category/:slug", destination: "/u/admin/category/:slug", permanent: true },
      { source: "/tag/:slug", destination: "/u/admin/tag/:slug", permanent: true },
      { source: "/archive", destination: "/u/admin/archive", permanent: true },
      { source: "/search", destination: "/u/admin/search", permanent: true },
      { source: "/about", destination: "/u/admin/about", permanent: true },
      { source: "/project", destination: "/u/admin/project", permanent: true },
      { source: "/note", destination: "/u/admin/note", permanent: true },
      { source: "/friend", destination: "/u/admin/friend", permanent: true },
      { source: "/rss.xml", destination: "/u/admin/rss.xml", permanent: true },
    ];
  },
};

export default nextConfig;
```

> 注意：`next.config.mjs` 当前已有内容（`next.config.mjs` 228 字节），修改时保留原有配置。

- [ ] **Step 2: 重启 dev server 并验证**

重启 `pnpm dev` 后 Run:
```bash
curl -s -o /dev/null -w "旧文章 URL: %{http_code}\n" http://localhost:3000/blog/welcome-to-my-blog
curl -s -o /dev/null -w "旧归档 URL: %{http_code}\n" http://localhost:3000/archive
```
Expected: 均为 308（permanent redirect）。

---

### Task 27: 公开 API 按用户隔离 + ViewCounter

**Files:**
- Modify: `src/app/api/posts/[slug]/route.ts`
- Modify: `src/app/api/search/route.ts`
- Modify: `src/components/public/view-counter.tsx`

**Interfaces:**
- Consumes: `getSiteUser`（Task 5）。
- Produces: `/api/posts/[slug]?user=` 与 `/api/search?user=` 按用户过滤；ViewCounter 传 `username`。

- [ ] **Step 1: 修改 `/api/posts/[slug]/route.ts`**——按用户定位文章：

```ts
import { prisma } from "@/lib/prisma";
import { ok, fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: { slug: string } }) {
  try {
    const url = new URL(request.url);
    const username = url.searchParams.get("user") ?? "";
    const owner = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });
    if (!owner) return fail("文章不存在", 404);

    const post = await prisma.post.findFirst({
      where: { slug: params.slug, authorId: owner.id },
      include: {
        category: true,
        author: { select: { id: true, name: true, avatar: true } },
        tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
      },
    });
    if (!post || post.type !== "POST" || post.status !== "PUBLISHED") {
      return fail("文章不存在", 404);
    }

    const updated = await prisma.post.update({
      where: { id: post.id },
      data: { views: { increment: 1 } },
      include: {
        category: true,
        author: { select: { id: true, name: true, avatar: true } },
        tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
      },
    });
    return ok(updated);
  } catch (error) {
    console.error("文章详情接口错误：", error);
    return fail("获取文章失败", 500);
  }
}
```

- [ ] **Step 2: 修改 `/api/search/route.ts`**——加 `user` 参数，按该用户过滤（`where: { authorId: owner.id, ...原条件 }`）；用户不存在返回空结果或 404（参照现有返回格式）。

- [ ] **Step 3: 修改 `view-counter.tsx`**——接收 `username` prop，请求带 `?user=`：

```tsx
"use client";
import { useEffect, useRef, useState } from "react";

export function ViewCounter({
  slug,
  username,
  initialViews,
}: {
  slug: string;
  username: string;
  initialViews: number;
}) {
  const counted = useRef(false);
  const [views, setViews] = useState(initialViews);

  useEffect(() => {
    if (counted.current) return;
    counted.current = true;
    fetch(`/api/posts/${slug}?user=${encodeURIComponent(username)}`, { method: "GET" })
      .then((response) => response.json())
      .then((result: { success?: boolean; data?: { views?: number } }) => {
        if (result?.success && typeof result.data?.views === "number") {
          setViews(result.data.views);
        } else {
          setViews((value) => value + 1);
        }
      })
      .catch(() => {});
  }, [slug, username]);

  return <>{views} 次阅读</>;
}
```

> 所有使用 `<ViewCounter>` 的详情页（blog/[slug]、essay/[slug]）在 Task 21/22 中已传 `username`。

- [ ] **Step 4: 验证**

Run: `cd "d:/person web" && npx tsc --noEmit`
Expected: 无错误。

---

## Phase 7 — 全流程验证

### Task 28: 全流程冒烟 + 类型/规范检查

**Files:**
- 无新文件（验证任务）

**Interfaces:**
- Consumes: 以上所有任务。

- [ ] **Step 1: 类型检查与 lint**

Run: `cd "d:/person web" && npx tsc --noEmit && pnpm lint`
Expected: 均通过。

- [ ] **Step 2: 数据库迁移一致性**

Run: `cd "d:/person web" && pnpm db:generate && node -e "const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();Promise.all([p.user.count(),p.post.count(),p.category.count()]).then(([u,po,c])=>{console.log({users:u,posts:po,categories:c});return p.\$disconnect();});"`
Expected: 数据完整，无异常。

- [ ] **Step 3: 冒烟流程（浏览器手动）**

1. 访问 `/` → 显示用户目录，含 admin 与 huangshiqi。
2. 访问 `/u/admin` → admin 独立站点首页（示例文章）。
3. 未登录访问 `/u/huangshiqi/blog/<slug>` → 正常浏览（公开）。
4. 注册新账号 → 登录 → `/admin/dashboard` 可访问 → 新建文章 → `/u/<新账号>` 可见该文章，且 `/u/huangshiqi` **看不到**该文章。
5. 新账号后台：侧边栏无「用户管理/站点设置」，有「个人资料」；改昵称/简介后 `/u/<新账号>` 页头变化。
6. admin 登录：后台有「用户管理/站点设置」；`/admin/users` 可把新账号提升为 ADMIN、可删除普通用户（不能删自己）。
7. 越权测试：用新账号（USER）直接 `curl -s -X DELETE http://localhost:3000/api/admin/posts/<admin文章id>`（带该账号 cookie/session 时）→ 返回 404/403，admin 文章未被删除。
8. 评论：在新账号文章下提交评论 → 该账号在 `/admin/comments` 可审核。

- [ ] **Step 4: 回归检查旧功能**

- `/login`、`/register` 正常。
- `/u/admin/rss.xml` 输出合法 XML。
- 深色/浅色主题切换正常。

---

## 自审记录

**Spec 覆盖对照：**
- 数据模型（spec §3）→ Task 1、2
- 鉴权拆分与中间件（spec §5.1、§5.3）→ Task 3、4
- admin 内容接口隔离（spec §5.2）→ Task 6-13
- 个人资料/用户管理/密码/统计（spec §6）→ Task 13-17
- 后台布局与列表页（spec §5.4、§5.2）→ Task 18、19
- 前台 /u 独立站点与根目录（spec §4）→ Task 20-26
- 公开接口按用户隔离（spec §5.3.1）→ Task 27
- 全流程验收（spec §9）→ Task 28

**已知取舍：** 项目无测试框架，验证以 curl + 类型检查 + 浏览器手动冒烟为主（Global Constraints 已声明）。
