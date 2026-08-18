# 内容模块设计文档（杂谈 / 项目 / 说说 / 友链 / 自建评论）

> 日期：2026-08-15
> 状态：待评审
> 关联需求：[博客项目需求文档](../../../博客项目需求文档.md) 第 3、4、5、6 章

## 1. 背景与目标

现有项目基于旧版需求实现，已具备：文章/分类/标签/归档/搜索/RSS/后台文章管理，评论用 Giscus，视觉为朴素 zinc 风格。

本次实现「内容模块」——新需求文档中不依赖外部服务、可完全本地跑通的一批功能：

- **数据模型扩展**：Post 增加类型（文章/杂谈），新增 Project / Note / Friend / Comment 四个模型。
- **前台**：杂谈、项目、说说、友链四个页面 + 自建评论系统（替代 Giscus）。
- **后台**：杂谈、项目、说说、友链管理 + 评论审核。

### 1.1 范围边界

**本次包含**：上述内容模块全部功能。

**本次不包含（留待后续子项目）**：
- 照片墙（Photo）、音乐页 + 全局音乐播放器（Music）
- AI 助理、Live2D 看板娘
- 首页重做（个人名片卡片 / 音乐播放器卡片 / 底部状态栏）
- 二次元毛玻璃视觉改造（届时正式用 taste skill 统一落地）
- NextAuth v4 → v5 迁移（已确认暂保持 v4）
- 音乐 / AI / Live2D 的配置项扩展（仅本次新增评论开关）

## 2. 技术约束（沿用现状）

- Next.js 14 App Router + TypeScript（全项目禁止 `any`）
- Prisma 5，SQLite（开发）/ PostgreSQL（生产），**双 schema 同步维护**
- SQLite 不支持 `enum` / `Json`：沿用现有「`String` 存储 + zod 校验 + JSON 字符串序列化」模式，与 `SiteSetting.socialLinks` 一致
- NextAuth v4（保持不动）
- 统一 API 响应 `{ success, data, error }`，`ok` / `fail` 工具函数
- 后台 API 一律 `requireAdmin` + zod 校验；表单用 react-hook-form + zod
- 前台页面优先 Server Component 直查 prisma；交互部分 Client Component（`"use client"`）
- Markdown 渲染复用 `MarkdownRenderer`（remark-gfm + rehype-highlight + rehype-sanitize）
- 注释使用中文

## 3. 数据模型设计

> 两个 schema 文件（`prisma/schema.prisma`、`prisma/schema.postgresql.prisma`）同步修改，字段保持一致。

### 3.1 Post 增加类型

```prisma
model Post {
  // ...现有字段
  type  String  @default("POST")   // POST / ESSAY，应用层 zod 约束
}
```

- `type` 仅两个合法值：`POST`、`ESSAY`。
- 现有数据迁移后默认 `"POST"`，不影响既有文章。
- `slug` 全局唯一（文章与杂谈共享命名空间，避免冲突）。

### 3.2 Project（项目）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | String PK (cuid) | 主键 |
| title | String | 项目名称 |
| description | String | 描述 |
| coverImage | String? | 封面 |
| link | String? | 项目链接 |
| repo | String? | GitHub 仓库地址 |
| tags | String @default("[]") | JSON 数组字符串 |
| sortOrder | Int @default(0) | 排序，越小越靠前 |
| createdAt / updatedAt | DateTime | 时间戳 |

### 3.3 Note（说说）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | String PK (cuid) | 主键 |
| content | String | 内容（轻量 Markdown） |
| images | String @default("[]") | JSON 数组字符串 |
| mood | String? | 心情标签 |
| likes | Int @default(0) | 点赞数 |
| createdAt | DateTime | 发布时间 |

### 3.4 Friend（友链）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | String PK (cuid) | 主键 |
| name | String | 站点名称 |
| url | String | 链接 |
| avatar | String? | 头像 |
| description | String? | 描述 |
| sortOrder | Int @default(0) | 排序 |
| createdAt | DateTime | 添加时间 |

### 3.5 Comment（评论，自关联两层）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | String PK (cuid) | 主键 |
| postId | String FK | 所属文章 |
| parentId | String? | 所属顶层评论 id（null = 顶层） |
| nickname | String | 昵称 |
| email | String? | 邮箱（**不回传前端**；访客提交必填，管理员回复可空） |
| website | String? | 个人网站 |
| content | String | 评论内容 |
| isApproved | Boolean @default(false) | 是否审核通过 |
| createdAt | DateTime | 评论时间 |

关系：
- `Post 1:N Comment`，删除文章级联删除评论（`onDelete: Cascade`）。
- 自关联 `Comment N:1 Comment`（`parent` 关系，`onDelete: Cascade`：删除顶层评论级联删除其回复）。
- `parentId` 语义：**始终指向顶层评论**（实现「两层楼中楼」）。null 表示自身是顶层；回复时无论点的是顶层还是回复，均归一化为其顶层 id。

### 3.6 SiteSetting 增加评论开关

```prisma
model SiteSetting {
  // ...现有字段
  commentEnabled Boolean @default(true)
}
```

仅新增 `commentEnabled`（评论总开关）。音乐 / AI / Live2D / 主题配置项留待后续子项目。

## 4. 前台设计

### 4.1 路由

| 路由 | 说明 |
| --- | --- |
| `/essay` | 杂谈列表（`type=ESSAY` 且 PUBLISHED） |
| `/essay/[slug]` | 杂谈详情 |
| `/project` | 项目卡片网格 |
| `/note` | 说说时间线 |
| `/friend` | 友链卡片网格 |

导航更新：`src/components/public/nav-items.ts` 增补「杂谈 / 项目 / 说说 / 友链」四项。

### 4.2 杂谈页

- 复用 Post 模型，查询条件 `type = "ESSAY" AND status = "PUBLISHED" AND publishedAt != null`。
- 列表：卡片式，允许无封面（无封面时展示标题首字占位，复用 `PostCard` 占位逻辑）。
- 详情：复用文章详情布局（`MarkdownRenderer` + TOC + 上一篇/下一篇），无评论、无浏览量自增（杂谈不计入文章统计）。

### 4.3 项目页

- Server Component 读取 `Project`，按 `sortOrder asc, createdAt desc` 排序。
- 卡片网格（响应式：1 / 2 / 3 列），每卡：封面（可选）、标题、描述、标签 chips、外链 + GitHub 按钮。
- 无数据时 `EmptyState`。

### 4.4 说说页

- Server Component 读取 `Note`，按 `createdAt desc` 时间线布局。
- 每条：内容（`MarkdownRenderer` 轻量渲染）、多图（横向滚动或网格）、心情标签（`Badge`）、日期、点赞按钮。
- 点赞：Client Component；`POST /api/note/[id]/like` 使 `likes + 1`；`localStorage` 记录已点赞 id（`Set`），防止重复；无登录要求。

### 4.5 友链页

- Server Component 读取 `Friend`，按 `sortOrder asc, createdAt desc`。
- 卡片网格：头像（`next/image`，无头像用首字占位）、名称、描述、跳转外链（`target="_blank"` + `rel="noopener noreferrer"`）。

### 4.6 自建评论系统（替代 Giscus）

- 移除 `@giscus/react` 依赖与 `GiscusComments` 组件，替换为 `CommentSection`。
- 集成位置：文章详情页（`/blog/[slug]`），读取 `SiteSetting.commentEnabled`，关闭时不渲染。
- 表单字段：昵称、邮箱、网站（可选）、内容；提交 `POST /api/comments`。
- 提交成功提示「评论已提交，审核通过后展示」；评论默认 `isApproved = false`。
- 展示：`GET /api/comments?postId=` 拉取**已审核**评论，按「顶层 → 回复」两层渲染；回复输入框点击后定位到对应顶层。
- 评论内容用 `MarkdownRenderer` 渲染（已 sanitize）；邮箱不渲染。
- 服务端 zod 校验（昵称/邮箱格式/内容长度），邮箱不回传前端。

## 5. 后台设计

### 5.1 路由与侧边栏

侧边栏 `admin-sidebar.tsx` 增补：杂谈管理、项目管理、说说管理、友链管理、评论审核。

| 路由 | 说明 |
| --- | --- |
| `/admin/essays` | 杂谈管理（固定 `type=ESSAY`） |
| `/admin/essays/new`、`/admin/essays/[id]/edit` | 杂谈新建/编辑 |
| `/admin/projects` | 项目管理 |
| `/admin/notes` | 说说管理 |
| `/admin/friends` | 友链管理 |
| `/admin/comments` | 评论审核 |

### 5.2 杂谈管理

- 独立入口，复用文章管理全套逻辑（列表 + 新建/编辑 + 删除 + 状态切换），查询固定 `type = "ESSAY"`。
- `PostForm` 增加 `type` 属性：文章表单传 `"POST"`，杂谈表单传 `"ESSAY"`（表单内不暴露类型切换）。
- 文章管理列表默认过滤 `type = "POST"`。

### 5.3 项目管理

- 列表（表格：标题 / 链接 / 排序 / 操作）+ 新建/编辑表单 + 删除。
- 排序：不引入拖拽库，用「上移 / 下移」按钮调整 `sortOrder`（YAGNI，拖拽留后续增强）。
- 表单字段：标题、描述、封面（上传复用 `/api/admin/upload`）、链接、GitHub、标签（逗号分隔输入）。

### 5.4 说说管理

- 列表（时间线或表格：内容 / 心情 / 点赞 / 日期 / 操作）+ 新建/编辑 + 删除。
- 表单：内容（Textarea 或 MarkdownEditor）、心情、多图上传（上传复用现有 upload API，`images` JSON 数组）。

### 5.5 友链管理

- 列表（表格：名称 / 链接 / 排序 / 操作）+ 新建/编辑 + 删除 + 上移/下移排序。
- 表单：名称、链接、头像、描述。

### 5.6 评论审核

- 列表：全部 / 待审核 / 已通过 筛选，分页。
- 操作：**通过**（`isApproved=true`）、**删除**（物理删除）。需求文档的「拒绝」并入删除（模型仅 `isApproved Boolean`，无独立「拒绝」态，二者语义等同：不通过且移除）。
- **回复**：管理员回复 = 创建 `isApproved=true` 的评论，`nickname` 取管理员名称、`email` 置空、`parentId` 指向被回复评论的顶层。
- 展示评论所属文章标题，便于定位。

### 5.7 站点设置扩展

- `settings-form.tsx` 与 `/api/admin/settings` 增加「评论开关」字段（`commentEnabled`）。

## 6. API 设计

> 全部沿用 `ok` / `fail` + `requireAdmin` + zod 模式。后台接口统一 401 鉴权。

### 6.1 前台

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/posts` | 增加 `type` 查询参数（默认 `POST`） |
| GET | `/api/posts/[slug]` | 详情（`type=POST`） |
| GET | `/api/comments?postId=` | 获取已审核评论（树状，邮箱剔除） |
| POST | `/api/comments` | 提交评论（默认待审核） |
| POST | `/api/note/[id]/like` | 说说点赞（likes + 1） |

### 6.2 后台

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET/POST | `/api/admin/projects` | 项目列表 / 新建 |
| PUT/DELETE | `/api/admin/projects/[id]` | 项目更新 / 删除 |
| PUT | `/api/admin/projects/[id]/move` | 上移 / 下移（调整 sortOrder） |
| GET/POST | `/api/admin/notes` | 说说列表 / 新建 |
| PUT/DELETE | `/api/admin/notes/[id]` | 说说更新 / 删除 |
| GET/POST | `/api/admin/friends` | 友链列表 / 新建 |
| PUT/DELETE | `/api/admin/friends/[id]` | 友链更新 / 删除 |
| PUT | `/api/admin/friends/[id]/move` | 上移 / 下移 |
| GET | `/api/admin/comments` | 评论列表（状态筛选 + 分页） |
| PUT | `/api/admin/comments/[id]` | 通过（`isApproved=true`） |
| POST | `/api/admin/comments/[id]/reply` | 管理员回复 |
| DELETE | `/api/admin/comments/[id]` | 删除评论 |
| GET/PUT | `/api/admin/settings` | 设置读写（增加 commentEnabled） |

## 7. 数据校验（zod）新增

在 `src/lib/validators.ts` 增补：

- `postSchema` 增加 `type: z.enum(["POST", "ESSAY"])`。
- `projectSchema`：title / description / coverImage / link / repo / tags（`z.array(z.string())`）/ sortOrder。
- `noteSchema`：content / images（`z.array(z.string())`）/ mood /（likes 由服务端维护）。
- `friendSchema`：name / url（`z.string().url()` 或 http(s) 校验）/ avatar / description / sortOrder。
- `commentSchema`（访客提交）：postId / parentId（可选）/ nickname / email（`z.string().email()`，必填）/ website（可选，URL 校验）/ content（长度限制）。管理员回复走独立接口，不经此 schema。

## 8. 受影响现有文件的改动

新增 `type` 过滤（避免杂谈混入文章流），需在以下文件补 `type: "POST"` 或 `type = "POST"` 条件：

- `src/app/(public)/page.tsx`（首页文章流）
- `src/app/(public)/archive/page.tsx`
- `src/app/(public)/category/[slug]/page.tsx`
- `src/app/(public)/tag/[slug]/page.tsx`
- `src/app/(public)/search/page.tsx`
- `src/app/api/posts/route.ts`、`src/app/api/posts/[slug]/route.ts`
- `src/app/api/search/route.ts`
- `src/app/rss.xml/route.ts`
- `src/app/sitemap.ts`
- `src/app/api/admin/stats/route.ts`（统计只计文章）
- 后台文章列表 `src/app/admin/(protected)/posts/page.tsx`（默认 `type=POST`）

## 9. 数据迁移与 seed

- 执行 `prisma migrate dev` 生成迁移（新增 `Post.type` 默认 `"POST"` + 4 个新模型 + `SiteSetting.commentEnabled`）。
- `prisma/seed.ts` 更新：
  - 示例说说 1 条、示例友链 2 条（按需求文档交付要求）。
  - 示例项目 1 个（可选，便于演示项目页）。
  - 保持幂等（upsert / 存在即跳过）。

## 10. 视觉策略

- 本次为功能模块，新页面沿用现有 zinc 设计语言：卡片 `rounded-xl border bg-card shadow-sm`、`font-mono` 标题、`lucide-react` 图标、`Badge` / `EmptyState` / `Pagination` / `Table` 复用。
- 项目卡片、说说时间线、友链卡片的排版参考 taste skill 的留白 / 对齐 / 层级原则，但不引入毛玻璃 / 粉紫渐变（避免与现有风格割裂）。
- 毛玻璃视觉改造在后续「视觉改造」子项目中统一进行。

## 11. 验收标准

- [ ] `pnpm dev` 可启动，`prisma migrate dev` + `pnpm db:seed` 成功。
- [ ] 后台可对杂谈 / 项目 / 说说 / 友链完成增删改查，排序生效。
- [ ] 后台文章管理只显示文章（`type=POST`），杂谈管理只显示杂谈（`type=ESSAY`）。
- [ ] 前台 `/essay`、`/project`、`/note`、`/friend` 数据正确，导航可进入。
- [ ] 前台文章详情展示自建评论；提交评论后为「待审核」，后台通过后前台展示。
- [ ] 评论支持两层楼中楼；后台可回复 / 通过 / 拒绝 / 删除。
- [ ] 说说点赞生效且 localStorage 去重，刷新后计数持久。
- [ ] 关闭评论开关后前台不再展示评论组件。
- [ ] 前台文章流 / 归档 / 分类 / 标签 / 搜索 / RSS / Sitemap 不混入杂谈内容。
- [ ] 评论邮箱不回传前端；评论内容经 sanitize 渲染。
- [ ] 全项目无 `any`，TypeScript 通过，无新增依赖（或仅必要）。
