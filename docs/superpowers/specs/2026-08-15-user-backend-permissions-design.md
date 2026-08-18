# 注册用户后台权限设计文档

> 日期：2026-08-15
> 状态：草案
> 关联：2026-08-15-user-registration-design（用户注册与角色权限，上一迭代）

## 1. 背景与目标

上一迭代建立了开放注册与两级角色（`ADMIN` / `USER`），但后台 `/admin/*` 仅对 `ADMIN` 开放，注册用户（`USER`）被拦在后台之外。

本次需求（已与用户确认）：**注册用户也要有后台管理**，但只能管理**自己的内容**；新增**超级用户（ADMIN）管理注册用户**的模块（查看、禁用/删除、提升/降级）。

### 1.1 需求决策（已与用户确认）

| 决策项 | 结论 |
| --- | --- |
| 注册用户后台范围 | **只能管理自己的内容**：自己的文章/杂谈/说说/项目、自己文章的评论、修改自己的密码；看不到全站设置 |
| 超级用户管理操作 | 查看用户列表、禁用/恢复用户、删除用户、提升/降级角色 |
| 评论审核归属 | 用户审自己文章的评论；ADMIN 审全站 |
| 删除有内容用户 | **禁止删除**，提示先处理内容或改用禁用 |
| 现有无主内容归属 | 迁移时现有说说/项目**归超级用户（admin）** |
| 前台入口 | 登录用户均显示「后台管理」入口（不再仅 ADMIN） |

### 1.2 范围边界

**本次包含**：
- 数据模型：`User.disabled`、`Note.authorId`、`Project.authorId`（双 schema + 迁移 + 回填）
- 鉴权分层：中间件、`requireAuth`、后台布局、侧边栏按角色过滤
- 后台 API 归属校验：posts/notes/projects/comments/stats/password/upload
- 新增「用户管理」模块（页面 + API）
- 前台 header / mobile-nav 入口

**本次不包含（YAGNI）**：
- 找回密码 / 邮箱验证
- 用户个人主页 / 用户间交互
- 用户自主注销账号
- 内容多作者协作（一篇文章多个作者）

## 2. 技术约束（沿用现状）

- Next.js 14 App Router + TypeScript（全项目禁止 `any`）
- Prisma 5，SQLite（开发）/ PostgreSQL（生产），**双 schema 同步维护**
- SQLite 不支持 `enum`：role 用 `String @default("USER")`，应用层 zod/常量约束（沿用现有约定）
- NextAuth v4 Credentials Provider（保持不动）
- 统一 API 响应 `{ success, data, error }`，`ok` / `fail` 工具函数
- 后台 API 一律鉴权 + zod 校验
- 注释使用中文

## 3. 数据模型

```prisma
model User {
  id        String   @id @default(cuid())
  username  String   @unique
  email     String?  @unique
  password  String
  name      String
  avatar    String?
  role      String   @default("USER")  // "ADMIN" | "USER"
  disabled  Boolean  @default(false)   // 新增：禁用后无法登录
  posts     Post[]
  notes     Note[]                      // 新增
  projects  Project[]                   // 新增
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model Note {
  id        String   @id @default(cuid())
  content   String
  images    String   @default("[]")
  mood      String?
  likes     Int      @default(0)
  authorId  String                       // 新增
  author    User     @relation(fields: [authorId], references: [id])  // 新增
  createdAt DateTime @default(now())
}

model Project {
  id          String   @id @default(cuid())
  title       String
  description String
  coverImage  String?
  link        String?
  repo        String?
  tags        String   @default("[]")
  sortOrder   Int      @default(0)
  authorId    String                     // 新增
  author      User     @relation(fields: [authorId], references: [id])  // 新增
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}
```

### 3.1 迁移与回填策略

SQLite 加必填列需两步，避免存量数据违反约束：

1. **迁移 1**：`Note` / `Project` 加 `authorId`（可空 `String?`），`User` 加 `disabled` 默认 `false`；同步 `schema.postgresql.prisma`
2. **回填脚本**：`prisma/backfill-authors.ts`（或并入 seed 的幂等步骤）：
   - 取 `admin` 用户 id（不存在则报错提示先 `db:seed`）
   - `UPDATE Note SET authorId = <adminId> WHERE authorId IS NULL`
   - `UPDATE Project SET authorId = <adminId> WHERE authorId IS NULL`
3. **迁移 2**：`authorId` 改为必填 `String`（存量已回填，可安全收紧）
4. `prisma generate`

> 若 Prisma 迁移对「可空→必填」在 SQLite 下需重建表，按 Prisma 生成的 SQL 走即可（数据已回填，重建无数据丢失风险）。

## 4. 鉴权分层（安全核心）

现状：中间件 `authorized` 要求 `/admin/*`、`/api/admin/*` 角色为 ADMIN；`requireAdmin` 仅查 session 角色；后台布局要求角色为 ADMIN。

改动后的分层责任：

| 层 | 现状 | 改动 |
| --- | --- | --- |
| `src/lib/auth.ts` | authorize 返回 role；jwt/session 回调透传 role | 增加：`user.disabled` 时返回 null（禁用用户无法登录）；jwt 回调透传 `token.disabled` |
| `src/types/next-auth.d.ts` | role 类型已补全 | 增加 `disabled?: boolean`（Session.user / JWT） |
| `src/middleware.ts` | `/admin/*`、`/api/admin/*` 要求 `role === "ADMIN"` | 改为：`/admin/*`、`/api/admin/*` 仅要求 `Boolean(token)`（任意登录用户）；其余路由保持 `Boolean(token)` |
| `src/lib/api.ts` | `requireAdmin()` | 新增 `requireAuth()`（任意登录用户 + **查库确认未禁用**，禁用立即生效不等 JWT 过期）；`requireAdmin()` 改为「requireAuth 基础上再校验 role === ADMIN」 |
| `src/app/admin/(protected)/layout.tsx` | 未登录 → `/login`；非 ADMIN → `/` | 改为：未登录 → `/login`；查库确认未禁用（禁用 → `/`）；把 `role` 传给 `AdminShell` → `AdminSidebar` 过滤菜单 |
| `src/app/admin/login/page.tsx` | 仅 `role === "ADMIN"` 跳 `/admin/dashboard` | 改为：任意已登录用户 `if (session)` 跳 `/admin/dashboard`（USER 登录后不再停留在登录表单） |

**禁用立即生效**：`requireAuth()` / 后台布局均按 session.user.id 查库核对 `disabled`。中间件只做粗粒度拦截（未登录跳登录页），细粒度角色/禁用校验下沉到 API 层与页面层。

## 5. 各 API 路由权限划分

统一原则：
- **站点级资源**（分类、标签、站点设置、友链、用户管理）：仅 ADMIN（`requireAdmin`）
- **用户内容资源**（文章/杂谈、说说、项目、评论）：任意登录用户可访问，但 USER 受归属约束，ADMIN 不受限
- **个人资源**（修改密码）：任意登录用户
- **工具类**（上传）：任意登录用户（用于自己文章的封面）

### 5.1 仍仅 ADMIN（不改归属）

| 路由 | 说明 |
| --- | --- |
| `/api/admin/categories`（GET/POST）`[id]` | 全站分类 |
| `/api/admin/tags`（GET/POST）`[id]` | 全站标签 |
| `/api/admin/settings`（GET/PUT） | 全站设置 |
| `/api/admin/friends`（GET/POST）`[id]` `[id]/move` | 全站友链 |
| `/api/admin/users`（GET）`[id]`（PATCH/DELETE） | 用户管理（本次新增） |

### 5.2 开放给登录用户 + 归属校验

**统一 helper**：在 `src/lib/api.ts` 新增 `canManageContent(session, ownerId): boolean` = `session.user.role === "ADMIN" || session.user.id === ownerId`。API 内先查目标资源，再校验归属，不满足返回 403（`fail("无权操作", 403)`）。

| 路由 | USER 规则 | ADMIN 规则 |
| --- | --- | --- |
| `/api/admin/posts` GET | `where.authorId = session.user.id` | 无过滤 |
| `/api/admin/posts` POST | `authorId = session.user.id`（现状已如此） | 同 |
| `/api/admin/posts/[id]` GET/PUT/DELETE | 仅本人资源 | 任意 |
| `/api/admin/notes` GET/POST | 列表限本人；创建带 `authorId` | 列表全量 |
| `/api/admin/notes/[id]` GET/PUT/DELETE | 仅本人 | 任意 |
| `/api/admin/projects` GET/POST | 列表限本人；创建带 `authorId` | 列表全量 |
| `/api/admin/projects/[id]` `[id]/move` | 仅本人 | 任意 |
| `/api/admin/comments` GET | `where.post.authorId = session.user.id`（自己文章的评论） | 全量 |
| `/api/admin/comments/[id]` DELETE | 仅当所属文章作者是本人 | 任意 |
| `/api/admin/comments/[id]/reply` POST | 仅当所属文章作者是本人 | 任意 |
| `/api/admin/stats` GET | 只统计自己内容 | 全站 |
| `/api/admin/password` PUT | 登录即可（改自己密码，逻辑已按 session.user.id，无需改归属） | 同 |
| `/api/admin/upload` POST | 登录即可 | 同 |

## 6. 用户管理模块（仅 ADMIN）

### 6.1 页面 `/admin/users`

- 列表：用户名、邮箱、角色、状态（正常/禁用）、内容数（文章+杂谈+说说+项目）、注册时间
- 操作：
  - **禁用/恢复**（切换 `disabled`）
  - **提升/降级**（`USER` ↔ `ADMIN`）
  - **删除**（仅无内容用户）
- 搜索（用户名/邮箱）+ 分页

### 6.2 API

**`GET /api/admin/users`**
- 参数：`page`、`pageSize`（默认 20）、`search`（用户名/邮箱模糊）、`role` 过滤
- 返回：分页 + 每条含 `_count`（posts/notes/projects）

**`PATCH /api/admin/users/[id]`**
- body：`{ disabled?: boolean }` 或 `{ role?: "ADMIN" | "USER" }`（或二者之一）
- 守卫：
  - 不能操作自己（`id === session.user.id` → 403）
  - 不能禁用/降级「最后一个 ADMIN」：目标为 ADMIN 且全库仅一个 ADMIN → 403
- 返回：更新后的用户（不含密码）

**`DELETE /api/admin/users/[id]`**
- 守卫：
  - 不能删除自己 → 403
  - 目标有内容（posts/notes/projects 任一非零）→ 403「该用户有内容，无法删除，请改用禁用」
- 成功：删除用户，返回 204 / ok

### 6.3 侧边栏

`AdminSidebar` 接收 `role` prop，按角色过滤 `NAV_ITEMS`：
- **USER**：仪表盘、文章管理、杂谈管理、项目管理、说说管理、评论审核
- **ADMIN**：以上全部 + 分类管理、标签管理、友链管理、站点设置、**用户管理**

## 7. 前台入口

- [header.tsx](src/components/public/header.tsx)：`isAdmin` 改为 `isLoggedIn`，「后台管理」按钮对任意登录用户显示
- [mobile-nav.tsx](src/components/public/mobile-nav.tsx)：同样改为任意登录用户显示

## 8. 其他

- **仪表盘** `/admin/dashboard`：调 `/api/admin/stats`，USER 只显示自己的文章数/阅读量/说说/项目数；分类/标签等全局统计仅 ADMIN 可见（由 stats 接口按角色裁剪字段）
- **注册逻辑不动**：新注册用户仍是 `role: "USER"`、`disabled: false`
- **seed.ts**：admin 保持不变；若 `backfill-authors` 独立脚本则不在 seed 内重复

## 9. 验证清单

- [ ] `prisma migrate dev`（迁移1）+ 回填脚本 + `prisma migrate dev`（迁移2）+ `prisma generate` 成功；`tsc --noEmit` 通过
- [ ] 现有说说/项目 authorId 均为 admin；新创建的说说/项目归属当前登录用户
- [ ] 普通用户（USER）登录后：
  - 可访问 `/admin/dashboard`、`/admin/posts` 等；侧边栏不含分类/标签/设置/用户管理
  - 文章/杂谈/说说/项目列表只见自己的；创建成功；编辑/删除他人资源 → 403
  - 评论只见自己文章下的；审/回/删他人文章评论 → 403
  - 访问 `/admin/settings`、`/admin/users` 等页面被弹回（页面层角色校验）
- [ ] 超级用户（ADMIN）：全量可见可管；新增「用户管理」正常
- [ ] 用户管理：
  - 禁用后该用户立即无法登录（登录被拒）
  - 禁用后该用户已有的 JWT 会话立即失效（后台布局/API 查库拒绝）
  - 不能操作自己；不能禁用/降级最后一个 ADMIN；删除有内容用户被拒；删除无内容用户成功
  - 提升为 ADMIN 后登录即可见全站菜单；降级后收敛为本人内容
- [ ] 前台 header / 移动端菜单：登录用户可见「后台管理」
