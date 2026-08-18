# 设计文档：多用户独立站点改造

- 日期：2026-08-19
- 状态：已获用户批准（2026-08-19）
- 涉及项目：dynamic-personal-blog（Next.js 14 App Router + Prisma 5 + Tailwind）

## 1. 背景与目标

当前系统是「单一管理员 + 访客注册」结构：注册用户只能在前台浏览/评论，后台仅 `ADMIN` 角色可访问，且所有内容全局共享。

**目标**：将系统改造为多用户平台——

- 每个注册用户拥有**独立的公开站点**（`/u/用户名`）与**个人后台**（`/admin/*`），后台只能管理自己的内容。
- 根路径 `/` 变为**用户目录页**（列出所有博主）。
- 全局站点设置仅 `ADMIN` 可管理；每个用户拥有独立的**个人资料**（昵称、头像、简介、社交链接），前台独立站点展示个人资料。
- `admin` 账号为**超级管理员**：可管理所有用户的内容、管理用户（查看/删除/升降级）、管理全局站点设置。

## 2. 术语

| 角色 | 含义 |
|------|------|
| USER | 普通注册用户，管理自己的内容与个人资料 |
| ADMIN | 超级管理员，管理所有内容 + 用户管理 + 全局站点设置 |

「自己的内容」指：自己的文章/随笔（Post 含 ESSAY）、自己的分类/标签/项目/说说/友链。

## 3. 数据模型变更

### 3.1 变更清单

| 模型 | 变更 | 说明 |
|------|------|------|
| User | 新增 `bio String?`、`socialLinks String @default("{}")` | 个人资料字段；socialLinks 存 JSON 字符串 |
| Post | `slug @unique` → `@@unique([authorId, slug])` | 不同用户允许相同 slug |
| Category | 新增 `userId String`；`slug @unique` → `@@unique([userId, slug])` | 分类按用户隔离 |
| Tag | 新增 `userId String`；`slug @unique` → `@@unique([userId, slug])` | 标签按用户隔离 |
| Project | 新增 `userId String` | 项目按用户隔离 |
| Note | 新增 `userId String` | 说说按用户隔离 |
| Friend | 新增 `userId String` | 友链按用户隔离 |
| SiteSetting | 不变（全局单例，admin 专用） | |
| Comment | 不变（属于文章，审核权归文章作者） | |

所有新增 `userId` 的模型都建立与 `User` 的 `owner` 关系与索引。

### 3.2 数据回填

迁移时需回填：将现有全部 seed 数据（示例文章、分类、标签、项目、说说、友链）归属到 `admin` 账号。

### 3.3 迁移策略

- 使用 `pnpm db:migrate -- --create-only` 生成 SQL 迁移。
- 在迁移 SQL 中手工加入数据回填（`UPDATE ... SET userId = <adminId> ...`，adminId 通过子查询按 username='admin' 获取）。
- 随后 `pnpm db:migrate` 应用，再用 seed 兜底（seed 的 upsert 同步新字段）。

## 4. 路由结构

### 4.1 前台（新增 /u/[username] 独立站点）

将现有 `(public)` 路由组整体移入 `/u/[username]/` 下：

```
/u/[username]                → 该用户站点首页（文章分页，PAGE_SIZE=6）
/u/[username]/blog/[slug]    → 文章详情
/u/[username]/essay          → 随笔列表
/u/[username]/essay/[slug]   → 随笔详情
/u/[username]/category       → 分类列表
/u/[username]/category/[slug]→ 分类文章
/u/[username]/tag            → 标签云
/u/[username]/tag/[slug]     → 标签文章
/u/[username]/archive        → 归档（年月时间线）
/u/[username]/search         → 全文搜索（站内）
/u/[username]/about          → 关于页
/u/[username]/project        → 项目列表
/u/[username]/note           → 说说列表
/u/[username]/friend         → 友链列表
/u/[username]/rss.xml        → 该用户 RSS
```

- 所有页面通过 `params.username` 解析用户，查询按 `userId`/`authorId` 过滤。
- 新增 `/u/[username]/layout.tsx`：读取该用户 profile（昵称、头像、简介、社交链接）与全局 SiteSetting（评论开关），渲染站点骨架（页头导航、页脚、作者信息）。
- 用户不存在 → `notFound()`。

### 4.2 根路径与旧路由

- `/` → **用户目录页**：列出所有用户（昵称、头像、简介、文章数），链接到 `/u/[username]`。
- 旧顶层公开路由（`/blog/...`、`/essay`、`/category`、`/tag`、`/archive`、`/search`、`/about`、`/project`、`/note`、`/friend`、`/rss.xml`）→ 重定向到 `/u/admin/...` 对应路径，避免旧链接失效。
- `/login`、`/register` 保持不变。

### 4.3 后台

- `/admin/*` 路径不变，数据按登录用户隔离。
- 登录页 `/admin/login` 不变。

## 5. 鉴权与数据隔离

### 5.1 lib/api.ts 拆分

- `requireUser()`：登录即可返回 session（USER 或 ADMIN），未登录返回 null。内容接口与上传接口改用此函数。
- `requireAdmin()`：仅 ADMIN 返回 session。用于用户管理、全局站点设置接口。
- 删除原 `requireAdmin()` 中硬性 `role === "ADMIN"` 的逻辑（改造后内容接口与上传登录即可）。

### 5.2 admin 内容接口数据隔离

所有内容接口（posts/essays/categories/tags/projects/notes/friends/comments 的增删改查）：

- 列表：`where.userId = session.user.id`（USER）；ADMIN 默认全部，可传 `userId` 筛选。
- 详情/编辑/删除 `[id]`：先按 `id + userId = session.user.id`（USER）或 `id`（ADMIN）查询；不存在则 404/403，防止越权。
- 创建：写入 `userId: session.user.id`。
- 评论审核：USER 仅能审核「自己文章」下的评论；ADMIN 全部。

### 5.3 middleware.ts

```
/admin/* 与 /api/admin/*        → 登录即可（任意角色）
/api/admin/users/*              → 仅 ADMIN
/api/admin/settings/*           → 仅 ADMIN
其余公开                         → /、/u/*、/login、/register、/api/auth、/api/posts、/api/comments、/api/search、/api/note、静态资源、SEO
```

> 上传接口 `/api/admin/upload` 属于 `/api/admin/*` 范围，登录即可（所有用户都要传封面图/头像）；上传文件按用户目录隔离（`public/uploads/<userId>/...`）。

### 5.3.1 前台公开接口按用户隔离

- `/api/posts/[slug]`（浏览量自增详情）：`slug` 改为按作者唯一后，接口需按 `username` 解析所属用户并据此定位文章。改为接收 `user` 查询参数：`/api/posts/[slug]?user=huangshiqi`，`where: { slug, author: { username } }`。
- `/api/comments?postId=...`：postId 为全局唯一 cuid，无需用户上下文，保持 `postId` 传参。
- `/api/search`：改为站内搜索，需 `user` 参数并按该用户内容过滤。
- `/api/note/[id]/like`：note id 全局唯一，无需用户上下文；点赞仅针对该用户站点的说说。

### 5.4 后台布局与侧边栏

- `admin/(protected)/layout.tsx`：仅判断「未登录 → redirect /login」，去掉 `role !== "ADMIN"` 拦截。
- 侧边栏按角色渲染：
  - USER：仪表盘、文章、随笔、分类、标签、项目、说说、友链、评论、个人资料、改密码
  - ADMIN：上述全部 + 用户管理 + 全局站点设置

## 6. 后台新功能

### 6.1 个人资料页（USER/ADMIN 均可）

- 编辑自己的：昵称（name）、头像（avatar）、简介（bio）、社交链接（socialLinks）。
- 新接口：`PUT /api/admin/profile`（校验个人资料 schema）。
- 复用现有上传接口上传头像。

### 6.2 用户管理页（仅 ADMIN）

- 查看所有用户（用户名、昵称、角色、文章数、注册时间）。
- 操作：删除用户（级联删除其全部内容）、提升/降级角色。
- 新接口：`GET/PATCH/DELETE /api/admin/users`、`/api/admin/users/[id]`。
- 保护：不能删除/降级自己；系统至少保留一个 ADMIN。
- 级联删除实现：在 Prisma 关系中为 Post/Comment/Tag/PostTag/Category/Project/Note/Friend 的归属关系补充 `onDelete: Cascade`（或删除用户在事务内先删其全部内容），保证删除用户不残留孤儿数据。

### 6.3 密码修改

- 现 `PUT /api/admin/password` 从 requireAdmin 改为 requireUser，允许任意登录用户改自己的密码。
- 校验原密码正确后再更新。

### 6.4 仪表盘统计

- `GET /api/admin/stats` 按用户隔离（自己的文章数、浏览量、分类、标签、最近更新）。
- ADMIN 额外返回全局统计与「用户数」。

## 7. 前台展示逻辑

- 每个站点的站点标题、简介、作者名、头像、社交链接使用该用户的 profile；全局 SiteSetting 仅用于 `commentEnabled` 等全局开关。
- 文章卡片/详情显示作者名。
- 搜索、归档、上一篇/下一篇、RSS 全部按该用户过滤。
- 前台组件（ViewCounter、CommentSection、点赞）按用户上下文适配：
  - ViewCounter 组件增加 `username` prop，请求 `/api/posts/[slug]?user=<username>`，因为 slug 不再全局唯一。
  - CommentSection 用 `postId`（全局唯一）请求，无需改动。
  - 点赞接口按 note id（全局唯一）请求，无需改动。

## 8. 注册

- 注册接口保持不变（创建 `role: USER`）。

## 9. 测试与验收

- 数据模型迁移成功，seed 数据归属 admin，`prisma migrate` 通过。
- 前台：
  - `/` 显示用户目录。
  - `/u/huangshiqi` 独立站点可访问，只显示该用户内容。
  - 旧 URL 重定向到 `/u/admin/...`。
  - 用户不存在返回 404。
- 后台：
  - USER 登录后台只能看到/修改自己的内容；直接调用 `/api/admin/users` 返回 403。
  - ADMIN 可管理所有内容、用户、全局设置。
  - 个人资料修改生效并反映到前台独立站点。
  - 用户 A 无法通过构造 `[id]` 修改用户 B 的内容。
- 冒烟：注册新用户 → 登录后台 → 发文章 → `/u/[username]` 可见。

## 10. 不在本次范围

- Giscus 评论配置（仍走环境变量，全局）。
- 子域名多租户（/u/ 路径方案已够用）。
- 前台设计风格改动（保持现有 UI 体系）。
