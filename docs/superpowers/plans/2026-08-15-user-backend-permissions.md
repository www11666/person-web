# 注册用户后台权限实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让注册用户（USER）登录后能进入后台管理自己的内容，并新增「用户管理」模块供超级用户（ADMIN）管理注册用户（查看/禁用/删除/提升降级）。

**Architecture:** 权限从「后台仅 ADMIN」改为「后台任意登录用户可进，细粒度角色/归属校验下沉到 API 层与页面层」。后台列表页与服务端页面均为**服务端组件直接查询 Prisma**，因此「只能管自己的内容」必须在 **API 路由** 与 **页面查询** 两层同时实现。新增 `disabled` 字段做禁用（登录与 `requireAuth` 双重拦截，禁用立即生效）。

**Tech Stack:** Next.js 14 App Router / TypeScript / Prisma 5（SQLite 开发 + PostgreSQL 生产双 schema）/ NextAuth v4 Credentials / react-hook-form + zod / tailwindcss + shadcn 风格 UI 组件。

**Spec:** `docs/superpowers/specs/2026-08-15-user-backend-permissions-design.md`

## Global Constraints

- **项目不是 git 仓库**：任务验收检查点用 `npx tsc --noEmit` 与 `pnpm build` 替代 git commit；如需版本快照可自行 `git init`，但本计划不强依赖。
- **项目无测试框架**（package.json 无 test 脚本）：TDD 无法直接落地，每个任务以「类型检查通过 + 构建通过」为最小验收，最后按 spec 第 9 节手工清单全量验证。
- 全项目禁止 `any`；TypeScript 严格模式。
- SQLite 不支持 `enum`：role 用 `String`，应用层 zod 常量约束（沿用现有约定，如 `Post.type`）。
- 双 schema（`prisma/schema.prisma` SQLite、`prisma/schema.postgresql.prisma` PostgreSQL）**必须同步修改**。
- 统一 API 响应 `{ success, data, error }`，用 `ok` / `fail` 工具函数。
- 后台 API 一律先鉴权再处理；注释使用中文。
- 不动 NextAuth v4 的登录机制本身；只改 `authorize` 的禁用校验与 `jwt/session` 回调透传 `disabled`。

---

### Task 1: Schema 迁移 + 回填 + seed 更新

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `prisma/schema.postgresql.prisma`
- Create: `prisma/backfill-authors.ts`
- Modify: `prisma/seed.ts`

**Interfaces:**
- Produces: `User.disabled: Boolean @default(false)`；`Note.authorId` / `Project.authorId` 必填外键；`User` 增加 `notes Note[]`、`projects Project[]` 反向关系。
- Produces: `pnpm db:backfill` 手动执行的回填脚本（说明见步骤）。

- [ ] **Step 1: 修改 SQLite schema（先可空）**

在 `prisma/schema.prisma` 中做如下改动（注意 `authorId` 先加为**可空**，供回填）：

`User` 模型新增 `disabled` 与反向关系：
```prisma
model User {
  id        String   @id @default(cuid())
  username  String   @unique
  email     String?  @unique
  password  String
  name      String
  avatar    String?
  // "ADMIN" | "USER"，应用层通过 zod/常量约束
  role      String   @default("USER")
  disabled  Boolean  @default(false)   // 新增：禁用后无法登录
  posts     Post[]
  notes     Note[]                      // 新增
  projects  Project[]                   // 新增
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

`Note` 模型新增作者字段（可空）：
```prisma
model Note {
  id        String   @id @default(cuid())
  content   String
  // JSON 数组字符串，应用层负责解析
  images    String   @default("[]")
  mood      String?
  likes     Int      @default(0)
  authorId  String?                     // 新增（可空，待回填）
  author    User?    @relation(fields: [authorId], references: [id])  // 新增
  createdAt DateTime @default(now())
}
```

`Project` 模型新增作者字段（可空）：
```prisma
model Project {
  id          String   @id @default(cuid())
  title       String
  description String
  coverImage  String?
  link        String?
  repo        String?
  // JSON 数组字符串，应用层负责解析
  tags        String   @default("[]")
  sortOrder   Int      @default(0)
  authorId    String?                     // 新增（可空，待回填）
  author      User?    @relation(fields: [authorId], references: [id])  // 新增
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}
```

- [ ] **Step 2: 同步修改 PostgreSQL schema**

在 `prisma/schema.postgresql.prisma` 做完全相同的三处改动（`User.disabled` + 关系、`Note.authorId`、`Project.authorId`，先可空）。

- [ ] **Step 3: 生成迁移 1**

Run: `pnpm db:migrate --name add_note_project_authors_disabled`
Expected: 成功生成迁移，`authorId` 为可空列、`disabled` 默认 false。若 Prisma 提示需重置数据，选择不重置（本步可安全执行）。

- [ ] **Step 4: 编写回填脚本**

创建 `prisma/backfill-authors.ts`：
```ts
/**
 * 回填 Note / Project 的作者：所有无主内容归入第一个 ADMIN 用户（admin）
 * 运行方式：npx tsx prisma/backfill-authors.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { id: true, username: true },
  });
  if (!admin) {
    console.error("未找到 ADMIN 用户，请先运行 pnpm db:seed");
    process.exit(1);
  }

  const notes = await prisma.note.updateMany({
    where: { authorId: null },
    data: { authorId: admin.id },
  });
  const projects = await prisma.project.updateMany({
    where: { authorId: null },
    data: { authorId: admin.id },
  });

  console.log(
    `回填完成：Note ${notes.count} 条、Project ${projects.count} 个 → ${admin.username}(${admin.id})`
  );
}

main()
  .catch((error) => {
    console.error("回填失败：", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

- [ ] **Step 5: 运行回填脚本**

Run: `npx tsx prisma/backfill-authors.ts`
Expected: 输出「回填完成：Note N 条、Project N 个 → admin(...)」，N 为存量无主数据量（≥0）。

- [ ] **Step 6: 收紧 authorId 为必填**

在两个 schema 中把 `Note.authorId` / `Project.authorId` 从 `String?` 改为 `String`，`author` 关系从 `User?` 改为 `User`。

- [ ] **Step 7: 生成迁移 2**

Run: `pnpm db:migrate --name require_note_project_authors`
Expected: 成功生成迁移（已回填，无数据丢失）；`pnpm db:generate` 同步 client。

- [ ] **Step 8: 更新 seed.ts 的 Note/Project 创建**

`prisma/seed.ts` 中示例数据创建处补 `authorId`：

```ts
    await prisma.note.create({
      data: {
        content: "这是一条示例说说，记录日常的碎碎念。",
        images: "[]",
        mood: "开心",
        likes: 0,
        authorId: admin.id,   // 新增
      },
    });
```

```ts
    await prisma.project.create({
      data: {
        title: "示例项目：个人主页",
        description: "一个用于演示项目展示页的示例项目。",
        coverImage: null,
        link: "https://example.com",
        repo: "https://github.com/example/demo",
        tags: serializeStringArray(["Next.js", "TypeScript"]),
        sortOrder: 0,
        authorId: admin.id,   // 新增
      },
    });
```

- [ ] **Step 9: 验收**

Run: `npx tsc --noEmit`
Expected: PASS（无类型错误）。确认 `prisma/schema.postgresql.prisma` 与 SQLite schema 改动一致。

---

### Task 2: 鉴权分层（auth.ts / types / middleware / lib/api / page-auth）

**Files:**
- Modify: `src/lib/auth.ts`
- Modify: `src/types/next-auth.d.ts`
- Modify: `src/middleware.ts`
- Modify: `src/lib/api.ts`
- Create: `src/lib/page-auth.ts`

**Interfaces:**
- Consumes: `User.disabled`（Task 1）。
- Produces: `requireAuth(): Promise<Session | null>`（任意登录用户 + 查库确认未禁用）；`requireAdmin()`（改为 requireAuth 基础上校验 `role === "ADMIN"`）；`canManageContent(session: Session, ownerId: string): boolean`；`requireAuthPage()` / `requireAdminPage()`（服务端页面重定向版，返回 `{ session, user }`）。

- [ ] **Step 1: 登录时拦截禁用用户 + JWT 透传 disabled**

`src/lib/auth.ts` `authorize` 中，在 `if (!user || !isValid) return null;` 之后加：

```ts
        const user = await prisma.user.findUnique({ where: { username } });

        // 无论用户是否存在都执行一次 bcrypt 比较，拉平时延，避免用户名枚举
        const isValid = await bcrypt.compare(password, user?.password ?? DUMMY_PASSWORD_HASH);
        if (!user || !isValid || user.disabled) return null;

        return {
          id: user.id,
          name: user.name,
          username: user.username,
          image: user.avatar,
          role: user.role,
          disabled: user.disabled,
        };
```

`jwt` 回调改为：

```ts
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.role = user.role;
        token.disabled = user.disabled;
      }
      return token;
    },
```

`session` 回调改为：

```ts
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id ?? "";
        session.user.username = token.username ?? "";
        session.user.role = token.role ?? "USER";
        session.user.disabled = token.disabled ?? false;
      }
      return session;
    },
```

- [ ] **Step 2: 类型补全 disabled**

`src/types/next-auth.d.ts`：

```ts
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      role: string;
      disabled: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    username: string;
    role: string;
    disabled: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    username?: string;
    role?: string;
    disabled?: boolean;
  }
}
```

- [ ] **Step 3: 中间件放开后台为「任意登录用户」**

`src/middleware.ts`：

```ts
  callbacks: {
    authorized({ req, token }) {
      const path = req.nextUrl.pathname;
      // 后台及后台接口：任意登录用户可进入；细粒度角色/禁用校验在 API 层与页面层完成
      if (path.startsWith("/admin") || path.startsWith("/api/admin")) {
        return Boolean(token);
      }
      return Boolean(token);
    },
  },
```

- [ ] **Step 4: lib/api.ts 新增 requireAuth / canManageContent，重构 requireAdmin**

`src/lib/api.ts` 顶部 import 追加 prisma：

```ts
import { prisma } from "@/lib/prisma";
```

替换现有 `requireAdmin` 为：

```ts
/** 后台 API 鉴权：任意登录用户，且查库确认未被禁用（禁用立即生效） */
export async function requireAuth(): Promise<Session | null> {
  const session = await getServerSession(authOptions);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { disabled: true },
  });
  if (!user || user.disabled) return null;

  return session;
}

/** 后台 API 鉴权：requireAuth 基础上再校验 ADMIN 角色 */
export async function requireAdmin(): Promise<Session | null> {
  const session = await requireAuth();
  if (!session) return null;
  if (session.user.role !== "ADMIN") return null;
  return session;
}

/** 内容归属校验：ADMIN 可管理一切，USER 仅本人 */
export function canManageContent(session: Session, ownerId: string): boolean {
  return session.user.role === "ADMIN" || session.user.id === ownerId;
}
```

> 注意：`requireAdmin` 的语义从「查 session 角色」升级为「requireAuth + 角色」，全站现有 ADMIN-only API 无需逐行改动（它们继续用 `requireAdmin`，但底层多了禁用校验）。

- [ ] **Step 5: 新增服务端页面鉴权 helper**

创建 `src/lib/page-auth.ts`：

```ts
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Session } from "next-auth";

/** 后台页面鉴权：未登录 → /login；被禁用 → /；返回 { session, user } */
export async function requireAuthPage(): Promise<{ session: Session; user: { id: string; role: string; disabled: boolean } }> {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, disabled: true },
  });
  if (!user || user.disabled) redirect("/");

  return { session, user };
}

/** 仅 ADMIN 页面：requireAuthPage 基础上校验角色，非 ADMIN → / */
export async function requireAdminPage(): Promise<{ session: Session; user: { id: string; role: string; disabled: boolean } }> {
  const ctx = await requireAuthPage();
  if (ctx.user.role !== "ADMIN") redirect("/");
  return ctx;
}
```

- [ ] **Step 6: 验收**

Run: `npx tsc --noEmit`
Expected: PASS。

---

### Task 3: 后台布局 / 外壳 / 侧边栏 / 登录页

**Files:**
- Modify: `src/app/admin/(protected)/layout.tsx`
- Modify: `src/components/admin/admin-shell.tsx`
- Modify: `src/components/admin/admin-sidebar.tsx`
- Modify: `src/app/admin/login/page.tsx`

**Interfaces:**
- Consumes: `requireAuthPage()`（Task 2）。
- Produces: `AdminShell` 新增 `role: string` prop；`AdminSidebar` 新增 `role: string` prop 并按角色过滤导航。

- [ ] **Step 1: 后台布局放开角色、保留登录/禁用校验**

`src/app/admin/(protected)/layout.tsx`：

```tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata = {
  title: "管理后台",
};

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { disabled: true },
  });
  if (!user || user.disabled) redirect("/");

  return (
    <AdminShell
      userName={session.user.name ?? session.user.username}
      role={session.user.role}
    >
      {children}
    </AdminShell>
  );
}
```

- [ ] **Step 2: AdminShell 透传 role**

`src/components/admin/admin-shell.tsx`：

```tsx
export function AdminShell({
  userName,
  role,
  children,
}: {
  userName: string;
  role: string;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} role={role} />
      <div className="flex min-h-screen flex-col lg:pl-64">
        <AdminHeader userName={userName} onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: AdminSidebar 按角色过滤导航**

`src/components/admin/admin-sidebar.tsx` 完整替换：

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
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
  UsersRound,
  UserCog,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: typeof FileText;
  adminOnly?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/admin/dashboard", label: "仪表盘", icon: LayoutDashboard },
  { href: "/admin/posts", label: "文章管理", icon: FileText },
  { href: "/admin/essays", label: "杂谈管理", icon: Newspaper },
  { href: "/admin/projects", label: "项目管理", icon: FolderGit2 },
  { href: "/admin/notes", label: "说说管理", icon: StickyNote },
  { href: "/admin/comments", label: "评论审核", icon: MessageSquare },
  { href: "/admin/account", label: "个人设置", icon: UserCog },
  { href: "/admin/categories", label: "分类管理", icon: FolderOpen, adminOnly: true },
  { href: "/admin/tags", label: "标签管理", icon: Tags, adminOnly: true },
  { href: "/admin/friends", label: "友链管理", icon: Link2, adminOnly: true },
  { href: "/admin/settings", label: "站点设置", icon: Settings, adminOnly: true },
  { href: "/admin/users", label: "用户管理", icon: UsersRound, adminOnly: true },
];

export function AdminSidebar({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: string;
}) {
  const pathname = usePathname();
  const visible = role === "ADMIN" ? NAV_ITEMS : NAV_ITEMS.filter((item) => !item.adminOnly);

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center gap-2 border-b border-border px-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            B
          </span>
          <span className="font-bold tracking-tight">博客管理后台</span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-4">
          {visible.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
                  active && "bg-accent text-accent-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-1 border-t border-border p-4">
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <ExternalLink className="h-4 w-4" />
            查看前台
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/admin/login" })}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
            退出登录
          </button>
        </div>
      </aside>
    </>
  );
}
```

- [ ] **Step 4: 登录页任意已登录用户跳转后台**

`src/app/admin/login/page.tsx` 第 15 行改为：

```tsx
  const session = await getServerSession(authOptions);
  // 任意已登录用户（含 USER）都跳后台；禁用用户无法登录故不会到达此处
  if (session) redirect("/admin/dashboard");
```

- [ ] **Step 5: 验收**

Run: `npx tsc --noEmit`
Expected: PASS。手动：USER 登录后进 `/admin/dashboard`，侧边栏不含分类/标签/友链/设置/用户管理；ADMIN 全量。

---

### Task 4: 用户管理模块（API + 页面 + 组件）

**Files:**
- Modify: `src/lib/validators.ts`
- Create: `src/app/api/admin/users/route.ts`
- Create: `src/app/api/admin/users/[id]/route.ts`
- Create: `src/app/admin/(protected)/users/page.tsx`
- Create: `src/components/admin/user-manager.tsx`

**Interfaces:**
- Consumes: `requireAdmin()`（Task 2）、`userUpdateSchema`。
- Produces: `GET /api/admin/users` 分页列表；`PATCH /api/admin/users/[id]`（禁用/恢复、提升/降级）；`DELETE /api/admin/users/[id]`（仅无内容用户）。

- [ ] **Step 1: 新增用户更新校验 schema**

`src/lib/validators.ts` 末尾追加：

```ts
/** 用户管理更新（禁用/恢复、提升/降级，至少提供一项） */
export const userUpdateSchema = z
  .object({
    disabled: z.boolean().optional(),
    role: z.enum(["ADMIN", "USER"]).optional(),
  })
  .refine((data) => data.disabled !== undefined || data.role !== undefined, {
    message: "请提供要修改的字段（disabled 或 role）",
  });
```

- [ ] **Step 2: 用户列表 API**

创建 `src/app/api/admin/users/route.ts`：

```ts
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, requireAdmin, handleApiError } from "@/lib/api";

const USER_SELECT = {
  id: true,
  username: true,
  email: true,
  name: true,
  role: true,
  disabled: true,
  createdAt: true,
  _count: { select: { posts: true, notes: true, projects: true } },
} as const;

/** 用户列表：分页 + 用户名/邮箱搜索 + 角色过滤 */
export async function GET(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    const searchParams = request.nextUrl.searchParams;
    const rawPage = Number(searchParams.get("page") ?? "1");
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const pageSize = 20;
    const keyword = searchParams.get("search")?.trim() ?? "";
    const role = searchParams.get("role") ?? "";

    const where: Record<string, unknown> = {};
    if (keyword) {
      where.OR = [{ username: { contains: keyword } }, { email: { contains: keyword } }];
    }
    if (role === "ADMIN" || role === "USER") where.role = role;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: USER_SELECT,
      }),
      prisma.user.count({ where }),
    ]);

    return ok({
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      users,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 3: 用户更新 / 删除 API**

创建 `src/app/api/admin/users/[id]/route.ts`：

```ts
import { prisma } from "@/lib/prisma";
import { userUpdateSchema } from "@/lib/validators";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

/** 更新用户：禁用/恢复、提升/降级（含守卫） */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    if (params.id === session.user.id) return fail("不能操作自己的账号", 403);

    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = userUpdateSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const target = await prisma.user.findUnique({ where: { id: params.id } });
    if (!target) return fail("用户不存在", 404);

    // 守卫：不能禁用/降级最后一个可用的超级管理员
    const disablingOrDemotingAdmin =
      target.role === "ADMIN" &&
      ((parsed.data.disabled === true && !target.disabled) || parsed.data.role === "USER");
    if (disablingOrDemotingAdmin) {
      const adminCount = await prisma.user.count({ where: { role: "ADMIN", disabled: false } });
      if (adminCount <= 1) return fail("不能禁用或降级最后一个超级管理员", 403);
    }

    const data: { disabled?: boolean; role?: string } = {};
    if (parsed.data.disabled !== undefined) data.disabled = parsed.data.disabled;
    if (parsed.data.role !== undefined) data.role = parsed.data.role;

    const updated = await prisma.user.update({
      where: { id: params.id },
      data,
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        role: true,
        disabled: true,
        createdAt: true,
      },
    });
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 删除用户：仅允许删除无内容用户；不能删除自己 */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    if (params.id === session.user.id) return fail("不能删除自己的账号", 403);

    const target = await prisma.user.findUnique({
      where: { id: params.id },
      select: { _count: { select: { posts: true, notes: true, projects: true } } },
    });
    if (!target) return fail("用户不存在", 404);

    const hasContent =
      target._count.posts + target._count.notes + target._count.projects > 0;
    if (hasContent) return fail("该用户有内容，无法删除，请改用禁用", 403);

    await prisma.user.delete({ where: { id: params.id } });
    return ok({ id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 4: 用户管理页面**

创建 `src/app/admin/(protected)/users/page.tsx`：

```tsx
import { requireAdminPage } from "@/lib/page-auth";
import { UserManager } from "@/components/admin/user-manager";

export const metadata = { title: "用户管理" };

export default async function AdminUsersPage() {
  await requireAdminPage();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">用户管理</h1>
      <UserManager />
    </div>
  );
}
```

- [ ] **Step 5: 用户管理客户端组件**

创建 `src/components/admin/user-manager.tsx`：

```tsx
"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatDate } from "@/lib/utils";

interface AdminUser {
  id: string;
  username: string;
  email: string | null;
  name: string;
  role: string;
  disabled: boolean;
  createdAt: string;
  _count: { posts: number; notes: number; projects: number };
}

export function UserManager() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  async function load(nextPage: number, nextSearch = search, nextRole = role) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(nextPage) });
      if (nextSearch) params.set("search", nextSearch);
      if (nextRole) params.set("role", nextRole);
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error ?? "加载失败");
        return;
      }
      setUsers(data.data.users);
      setTotal(data.data.total);
      setTotalPages(data.data.totalPages);
      setPage(data.data.page);
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1, search, role);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function update(id: string, data: { disabled?: boolean; role?: string }) {
    setError(null);
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (!res.ok || !result.success) {
      setError(result.error ?? "操作失败");
      return;
    }
    load(page, search, role);
  }

  async function remove(id: string) {
    setError(null);
    const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
    const result = await res.json();
    setDeleteTarget(null);
    if (!res.ok || !result.success) {
      setError(result.error ?? "删除失败");
      return;
    }
    load(page, search, role);
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    load(1, search, role);
  }

  return (
    <Card>
      <CardHeader className="gap-3">
        <CardTitle>用户列表（共 {total} 人）</CardTitle>
        <form onSubmit={submitSearch} className="flex flex-wrap items-center gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索用户名或邮箱"
            className="w-56"
          />
          <Select value={role} onChange={(e) => setRole(e.target.value)} className="w-36">
            <option value="">全部角色</option>
            <option value="ADMIN">超级用户</option>
            <option value="USER">普通用户</option>
          </Select>
          <Button type="submit" size="sm">搜索</Button>
        </form>
      </CardHeader>
      <CardContent>
        {error && (
          <p className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>用户名</TableHead>
              <TableHead>角色</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>内容数</TableHead>
              <TableHead>注册时间</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  没有符合条件的用户
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    {user.username}
                    {user.email && <p className="text-xs text-muted-foreground">{user.email}</p>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.role === "ADMIN" ? "success" : "secondary"}>
                      {user.role === "ADMIN" ? "超级用户" : "普通用户"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.disabled ? "secondary" : "default"}>
                      {user.disabled ? "已禁用" : "正常"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {user._count.posts + user._count.notes + user._count.projects}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(user.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => update(user.id, { disabled: !user.disabled })}
                      >
                        {user.disabled ? "恢复" : "禁用"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          update(user.id, { role: user.role === "ADMIN" ? "USER" : "ADMIN" })
                        }
                      >
                        {user.role === "ADMIN" ? "降级" : "提升"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => setDeleteTarget(user)}
                      >
                        删除
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-center gap-4">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => load(page - 1, search, role)}
            >
              上一页
            </Button>
            <span className="font-mono text-sm text-muted-foreground">
              第 {page} / {totalPages} 页
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => load(page + 1, search, role)}
            >
              下一页
            </Button>
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除用户"
        description={`确定要删除用户「${deleteTarget?.username ?? ""}」吗？此操作不可恢复。`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void remove(deleteTarget.id);
        }}
      />
    </Card>
  );
}
```

- [ ] **Step 6: 验收**

Run: `npx tsc --noEmit`
Expected: PASS。手动：ADMIN 访问 `/admin/users` 正常；USER 访问被重定向回 `/`；禁用用户后其登录被拒。

---

### Task 5: 内容 API 归属校验（posts/notes/projects/comments + stats/password/upload）

**Files:**
- Modify: `src/app/api/admin/posts/route.ts`
- Modify: `src/app/api/admin/posts/[id]/route.ts`
- Modify: `src/app/api/admin/notes/route.ts`
- Modify: `src/app/api/admin/notes/[id]/route.ts`
- Modify: `src/app/api/admin/projects/route.ts`
- Modify: `src/app/api/admin/projects/[id]/route.ts`
- Modify: `src/app/api/admin/projects/[id]/move/route.ts`
- Modify: `src/app/api/admin/comments/route.ts`
- Modify: `src/app/api/admin/comments/[id]/route.ts`
- Modify: `src/app/api/admin/comments/[id]/reply/route.ts`
- Modify: `src/app/api/admin/stats/route.ts`
- Modify: `src/app/api/admin/password/route.ts`
- Modify: `src/app/api/admin/upload/route.ts`

**Interfaces:**
- Consumes: `requireAuth()`、`canManageContent()`（Task 2）。
- Produces: 上述路由的 USER 归属约束（列表按本人过滤、增删改仅本人；ADMIN 全量）。

- [ ] **Step 1: posts 列表过滤 + 创建保持 authorId**

`src/app/api/admin/posts/route.ts`：
- GET：`requireAdmin` → `requireAuth`；在 `where` 构造后加 USER 过滤：

```ts
    const where: Record<string, unknown> = {};
    if (type === "POST" || type === "ESSAY") {
      where.type = type;
    }
    if (status === "DRAFT" || status === "PUBLISHED") {
      where.status = status;
    }
    if (keyword) {
      where.OR = [{ title: { contains: keyword } }, { content: { contains: keyword } }];
    }
    if (session.user.role !== "ADMIN") {
      where.authorId = session.user.id;
    }
```
- POST：`requireAdmin` → `requireAuth`（`authorId: session.user.id` 已存在，无需改）。

- [ ] **Step 2: posts/[id] PUT/DELETE 归属校验**

`src/app/api/admin/posts/[id]/route.ts`：
- 两处 `requireAdmin` → `requireAuth`。
- PUT 在事务前校验归属（在解析 body 后、`$transaction` 前）：

```ts
    const data = parsed.data;
    const tagIds = Array.from(new Set(data.tagIds));

    // 归属校验：非本人资源拒绝（ADMIN 除外）
    const existingPost = await prisma.post.findUnique({
      where: { id: params.id },
      select: { authorId: true },
    });
    if (!existingPost) return fail("文章不存在", 404);
    if (!canManageContent(session, existingPost.authorId)) return fail("无权操作", 403);
```
（`canManageContent` 需加入 import：`ok, fail, requireAuth, canManageContent, handleApiError, ...`）

- DELETE 在 `prisma.post.delete` 前：

```ts
    const existingPost = await prisma.post.findUnique({
      where: { id: params.id },
      select: { authorId: true },
    });
    if (!existingPost) return fail("文章不存在", 404);
    if (!canManageContent(session, existingPost.authorId)) return fail("无权操作", 403);

    await prisma.post.delete({ where: { id: params.id } });
```

- [ ] **Step 3: notes 列表/创建**

`src/app/api/admin/notes/route.ts`：
- import 改为 `requireAuth`。
- GET：`const session = await requireAuth();` 后，查询改为：

```ts
    const where = session.user.role !== "ADMIN" ? { authorId: session.user.id } : {};
    const notes = await prisma.note.findMany({ where, orderBy: { createdAt: "desc" } });
```
- POST：创建 data 补 `authorId: session.user.id`：

```ts
    const note = await prisma.note.create({
      data: {
        content: parsed.data.content,
        images: serializeStringArray(parsed.data.images),
        mood: parsed.data.mood || null,
        authorId: session.user.id,
      },
    });
```

- [ ] **Step 4: notes/[id] PUT/DELETE 归属校验**

`src/app/api/admin/notes/[id]/route.ts`：`requireAdmin` → `requireAuth`；两处更新/删除前加：

```ts
    const note = await prisma.note.findUnique({ where: { id: params.id }, select: { authorId: true } });
    if (!note) return fail("说说不存在", 404);
    if (!canManageContent(session, note.authorId)) return fail("无权操作", 403);
```
（注意原 PUT 中已有同名 `note` 变量保存 update 结果，改名避免冲突，如 `updatedNote`。）

- [ ] **Step 5: projects 列表/创建**

`src/app/api/admin/projects/route.ts`：同 Step 3 模式：
- GET：`requireAuth` + `const where = session.user.role !== "ADMIN" ? { authorId: session.user.id } : {};`，`findMany({ where, orderBy: [...] })`。
- POST：`requireAuth` + data 补 `authorId: session.user.id`。

- [ ] **Step 6: projects/[id] 与 move 归属校验**

`src/app/api/admin/projects/[id]/route.ts`：`requireAdmin` → `requireAuth`；PUT/DELETE 前查 `authorId` 并 `canManageContent`（404 文案「项目不存在」，403「无权操作」）。

`src/app/api/admin/projects/[id]/move/route.ts`：`requireAdmin` → `requireAuth`；在取 `current` 后加：

```ts
    const current = await prisma.project.findUnique({
      where: { id: params.id },
      select: { id: true, sortOrder: true, authorId: true },
    });
    if (!current) return fail("项目不存在", 404);
    if (!canManageContent(session, current.authorId)) return fail("无权操作", 403);
```
（需在 import 中加 `canManageContent`。）

- [ ] **Step 7: comments 列表过滤**

`src/app/api/admin/comments/route.ts`：`requireAdmin` → `requireAuth`；`where` 类型与构造改为：

```ts
    const where: { isApproved?: boolean; post?: { authorId: string } } = {};
    if (status === "approved") where.isApproved = true;
    else if (status === "unapproved") where.isApproved = false;
    // USER 只能看到自己文章的评论
    if (session.user.role !== "ADMIN") {
      where.post = { authorId: session.user.id };
    }
```

- [ ] **Step 8: comments/[id] PUT/DELETE 与 reply 归属校验**

`src/app/api/admin/comments/[id]/route.ts`：`requireAdmin` → `requireAuth`；PUT 与 DELETE 前加：

```ts
    const comment = await prisma.comment.findUnique({
      where: { id: params.id },
      select: { post: { select: { authorId: true } } },
    });
    if (!comment) return fail("评论不存在", 404);
    if (!canManageContent(session, comment.post.authorId)) return fail("无权操作", 403);
```

`src/app/api/admin/comments/[id]/reply/route.ts`：`requireAdmin` → `requireAuth`；在取 `target` 后加（`target` select 补 `post`）：

```ts
    const target = await prisma.comment.findUnique({
      where: { id: params.id },
      select: { id: true, parentId: true, postId: true, post: { select: { authorId: true } } },
    });
    if (!target) return fail("评论不存在", 404);
    if (!canManageContent(session, target.post.authorId)) return fail("无权操作", 403);
```

- [ ] **Step 9: stats 按角色裁剪**

`src/app/api/admin/stats/route.ts`：`requireAdmin` → `requireAuth`；USER 时只统计自己的内容，且不含分类/标签全局数：

```ts
export async function GET() {
  const session = await requireAuth();
  if (!session) return fail("未登录", 401);

  try {
    const isAdmin = session.user.role === "ADMIN";
    const scopeWherePost = isAdmin
      ? { type: "POST" }
      : { type: "POST", authorId: session.user.id };

    const [postCount, publishedCount, categoryCount, tagCount, totalViews, recentPosts] =
      await Promise.all([
        prisma.post.count({ where: scopeWherePost }),
        prisma.post.count({ where: { ...scopeWherePost, status: "PUBLISHED" } }),
        isAdmin ? prisma.category.count() : Promise.resolve(0),
        isAdmin ? prisma.tag.count() : Promise.resolve(0),
        prisma.post.aggregate({ where: scopeWherePost, _sum: { views: true } }),
        prisma.post.findMany({
          where: scopeWherePost,
          orderBy: { updatedAt: "desc" },
          take: 5,
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            views: true,
            publishedAt: true,
            updatedAt: true,
            category: { select: { name: true } },
          },
        }),
      ]);

    return ok({
      postCount,
      publishedCount,
      draftCount: postCount - publishedCount,
      categoryCount,
      tagCount,
      totalViews: totalViews._sum.views ?? 0,
      recentPosts,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
```

- [ ] **Step 10: password / upload 放开为登录即可**

- `src/app/api/admin/password/route.ts`：`requireAdmin` → `requireAuth`。
- `src/app/api/admin/upload/route.ts`：`requireAdmin` → `requireAuth`。

- [ ] **Step 11: 验收**

Run: `npx tsc --noEmit`
Expected: PASS。所有 `requireAdmin` 替换处确认 import 已更新为 `requireAuth`（若该文件不再使用 `requireAdmin`，需从 import 移除）。

---

### Task 6: 后台页面归属过滤（服务端组件）

**Files:**
- Modify: `src/app/admin/(protected)/dashboard/page.tsx`
- Modify: `src/app/admin/(protected)/posts/page.tsx`
- Modify: `src/app/admin/(protected)/essays/page.tsx`
- Modify: `src/app/admin/(protected)/notes/page.tsx`
- Modify: `src/app/admin/(protected)/projects/page.tsx`
- Modify: `src/app/admin/(protected)/comments/page.tsx`
- Modify: `src/app/admin/(protected)/posts/[id]/edit/page.tsx`
- Modify: `src/app/admin/(protected)/essays/[id]/edit/page.tsx`
- Modify: `src/app/admin/(protected)/notes/[id]/edit/page.tsx`
- Modify: `src/app/admin/(protected)/projects/[id]/edit/page.tsx`

**Interfaces:**
- Consumes: `requireAuthPage()`（Task 2）。
- Produces: 各列表页对 USER 只显示本人内容；各编辑页对非本人资源 `notFound()`。

- [ ] **Step 1: dashboard 按角色裁剪**

`src/app/admin/(protected)/dashboard/page.tsx` 顶部：

```tsx
import { requireAuthPage } from "@/lib/page-auth";
```

在组件内首行加入并作用域化查询：

```tsx
export default async function DashboardPage() {
  const { session, user } = await requireAuthPage();
  const isAdmin = user.role === "ADMIN";
  const scopeWhere = isAdmin ? {} : { authorId: session.user.id };
  const scopeWherePost = isAdmin ? {} : { type: "POST", authorId: session.user.id };

  const [postCount, publishedCount, categoryCount, tagCount, totalViews, recentPosts] =
    await Promise.all([
      prisma.post.count({ where: scopeWherePost }),
      prisma.post.count({ where: { ...scopeWherePost, status: "PUBLISHED" } }),
      isAdmin ? prisma.category.count() : Promise.resolve(0),
      isAdmin ? prisma.tag.count() : Promise.resolve(0),
      prisma.post.aggregate({ where: scopeWherePost, _sum: { views: true } }),
      prisma.post.findMany({
        where: scopeWherePost,
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          views: true,
          publishedAt: true,
          updatedAt: true,
          category: { select: { name: true } },
        },
      }),
    ]);
```
> 注意：原 `prisma.post.count()` 无过滤，现 USER 下要按 `type: "POST"` + `authorId` 统计；ADMIN 下为保持原语义（全部类型），`scopeWherePost` 用 `{}`。若希望 ADMIN 也只看 POST 类型，可在编辑时统一为 `{ type: "POST", ...(isAdmin ? {} : { authorId }) }`。

- [ ] **Step 2: posts / essays 列表页过滤**

`posts/page.tsx` 与 `essays/page.tsx`：顶部 import `requireAuthPage`；组件内首行：

```tsx
  const { session, user } = await requireAuthPage();
```

`where` 构造后加：

```tsx
  if (user.role !== "ADMIN") where.authorId = session.user.id;
```
（`posts` 页 `where` 已有 `type: "POST"`；`essays` 页 `type: "ESSAY"`。两者共用模式。）

- [ ] **Step 3: notes / projects 列表页过滤**

`notes/page.tsx`：顶部 import `requireAuthPage`；查询改为：

```tsx
  const { session, user } = await requireAuthPage();
  const where = user.role !== "ADMIN" ? { authorId: session.user.id } : {};
  const notes = await prisma.note.findMany({ where, orderBy: { createdAt: "desc" } });
```

`projects/page.tsx`：同样模式：

```tsx
  const { session, user } = await requireAuthPage();
  const where = user.role !== "ADMIN" ? { authorId: session.user.id } : {};
  const projects = await prisma.project.findMany({
    where,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
```

- [ ] **Step 4: comments 列表页过滤**

`comments/page.tsx`：顶部 import `requireAuthPage`；`where` 构造改为：

```tsx
  const { session, user } = await requireAuthPage();
  const where: { isApproved?: boolean; post?: { authorId: string } } = {};
  if (status === "approved") where.isApproved = true;
  else if (status === "unapproved") where.isApproved = false;
  if (user.role !== "ADMIN") where.post = { authorId: session.user.id };
```

- [ ] **Step 5: 编辑页归属校验（notFound）**

四个编辑页（posts、essays、notes、projects 的 `[id]/edit`）：顶部 import `requireAuthPage`；取资源后、`if (!post) notFound();` 处合并归属判断：

`posts/[id]/edit/page.tsx`：
```tsx
  const { session, user } = await requireAuthPage();
  const [post, categories, tags] = await Promise.all([...]);

  if (!post || (user.role !== "ADMIN" && post.authorId !== session.user.id)) notFound();
```

`essays/[id]/edit/page.tsx`：同理（`post` 字段含 `authorId`）。
`notes/[id]/edit/page.tsx`：
```tsx
  const { session, user } = await requireAuthPage();
  const note = await prisma.note.findUnique({ where: { id: params.id } });
  if (!note || (user.role !== "ADMIN" && note.authorId !== session.user.id)) notFound();
```
`projects/[id]/edit/page.tsx`：同理。

- [ ] **Step 6: 验收**

Run: `npx tsc --noEmit`
Expected: PASS。手动：USER 列表只见自己内容；直接输入他人资源的编辑 URL → 404。

---

### Task 7: 仅 ADMIN 页面守卫

**Files:**
- Modify: `src/app/admin/(protected)/categories/page.tsx`
- Modify: `src/app/admin/(protected)/tags/page.tsx`
- Modify: `src/app/admin/(protected)/settings/page.tsx`
- Modify: `src/app/admin/(protected)/friends/page.tsx`
- Modify: `src/app/admin/(protected)/friends/new/page.tsx`
- Modify: `src/app/admin/(protected)/friends/[id]/edit/page.tsx`

**Interfaces:**
- Consumes: `requireAdminPage()`（Task 2）。

- [ ] **Step 1: 各页顶部加守卫**

对上述 6 个页面，在文件顶部 import：

```tsx
import { requireAdminPage } from "@/lib/page-auth";
```

在组件函数第一行加入：

```tsx
  await requireAdminPage();
```

（settings 页组件是 `AdminSettingsPage`；friends 新/编辑页组件分别为 `NewFriendPage`、`EditFriendPage`。）

- [ ] **Step 2: 验收**

Run: `npx tsc --noEmit`
Expected: PASS。手动：USER 直接访问 `/admin/categories`、`/admin/settings`、`/admin/friends` → 重定向回 `/`。

---

### Task 8: 个人设置页（修改密码，所有登录用户可见）

**Files:**
- Create: `src/app/admin/(protected)/account/page.tsx`

**Interfaces:**
- Consumes: `PasswordForm`（已有组件，调用 `/api/admin/password`）。
- Produces: `/admin/account` 页面。

- [ ] **Step 1: 创建个人设置页**

创建 `src/app/admin/(protected)/account/page.tsx`：

```tsx
import { PasswordForm } from "@/components/admin/password-form";

export const metadata = { title: "个人设置" };

export default function AdminAccountPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">个人设置</h1>
      <PasswordForm />
    </div>
  );
}
```

- [ ] **Step 2: 验收**

Run: `npx tsc --noEmit`
Expected: PASS。手动：USER 与 ADMIN 侧边栏均见「个人设置」，可改密码。

---

### Task 9: 前台入口（登录用户显示后台管理）

**Files:**
- Modify: `src/components/public/header.tsx`
- Modify: `src/components/public/mobile-nav.tsx`

**Interfaces:**
- Consumes: `session` 登录态。
- Produces: 登录用户（含 USER）在前台 header 与移动端菜单可见「后台管理」入口。

- [ ] **Step 1: header 对任意登录用户显示后台入口**

`src/components/public/header.tsx`：

```tsx
  const isLoggedIn = Boolean(session);
  // 后台入口对任意登录用户显示（USER 也有后台）
  const isAdmin = session?.user.role === "ADMIN";
```

JSX 中 `{isAdmin && (...)}` 的桌面端后台按钮改为 `{isLoggedIn && (...)}`，并把 `isAdmin` 仍传给 `MobileNav`（移动端同步放开）或改传 `isLoggedIn`：

```tsx
          {isLoggedIn && (
            <Link href="/admin/dashboard" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm" aria-label="后台管理">
                <LayoutDashboard className="h-4 w-4" />
                后台管理
              </Button>
            </Link>
          )}
```

底部 `MobileNav` 传参：把 `isAdmin={isAdmin}` 改为 `isLoggedIn={isLoggedIn}`（见 Step 2）。

- [ ] **Step 2: mobile-nav 对任意登录用户显示后台入口**

`src/components/public/mobile-nav.tsx`：props 中去掉 `isAdmin`，改为仅用 `isLoggedIn`：

```tsx
export function MobileNav({
  items,
  isLoggedIn,
}: {
  items: NavItem[];
  isLoggedIn?: boolean;
}) {
```

菜单中 `{isAdmin && (...)}` 的「后台管理」链接改为 `{isLoggedIn && (...)}`。

- [ ] **Step 3: 验收**

Run: `npx tsc --noEmit`
Expected: PASS。手动：USER 登录后前台 header 显示「后台管理」。

---

### Task 10: 全量构建与手工验证

**Files:** 无（验证）。

- [ ] **Step 1: 类型与构建**

Run: `npx tsc --noEmit && pnpm build`
Expected: 两者均通过。

- [ ] **Step 2: 按 spec 第 9 节手工清单验证**

逐项核对 `docs/superpowers/specs/2026-08-15-user-backend-permissions-design.md` 第 9 节验证清单，重点：

1. 迁移后存量 Note/Project 归属 admin；新创建的归属当前登录用户。
2. USER 登录后：进后台、侧边栏受限、列表只见自己、改他人资源 403、编辑页 404、评论只见自己文章的。
3. ADMIN：全量可见可管，含「用户管理」。
4. 用户管理：禁用立即生效（登录被拒 + 已有会话被 API/页面拦截）；不能操作自己；不能动最后一个 ADMIN；有内容禁止删除；无内容删除成功；提升/降级生效。
5. 前台 header 登录用户可见「后台管理」。

- [ ] **Step 3: 收尾**

整理改动文件清单，向用户汇报：schema 迁移、鉴权分层、归属校验、用户管理模块、前台入口，以及已知取舍（Pagination 适配、stats 语义、无测试框架下的人工验证方式）。
