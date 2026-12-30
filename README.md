# 动态个人博客网站

基于 **Next.js 14（App Router）+ TypeScript + Prisma + Tailwind CSS** 构建的动态个人博客系统，包含**访客前台**与**管理员后台**两大模块。

## ✨ 功能特性

### 前台（访客端）

- 首页文章列表（分页、按发布时间倒序）
- 文章详情：Markdown 渲染（GFM 表格 / 任务列表）、代码高亮（明暗主题）、目录导航（TOC）、阅读时长、上一篇 / 下一篇、浏览量统计
- 分类页 / 标签页（标签云）/ 归档页（年月时间线）/ 关于页
- 全文搜索（标题 + 正文）
- Giscus 评论（基于 GitHub Discussions，通过环境变量配置）
- RSS 订阅（`/rss.xml`）
- 深色 / 浅色主题切换（跟随系统），使用 `next-themes`

### 后台（管理员端）

- 用户名 + 密码登录（NextAuth Credentials，bcrypt 哈希强度 10）
- 仪表盘：文章 / 分类 / 标签统计、总浏览量、最近更新
- 文章管理：列表分页、搜索、状态筛选、新建 / 编辑 / 删除、草稿 / 发布切换
- Markdown 编辑器 + 实时预览、封面图上传（校验类型与大小）
- 分类 / 标签管理：增删改查
- 站点设置：博客标题、描述、作者信息、社交链接（JSON）

## 🛠 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架 | Next.js 14+（App Router） |
| 语言 | TypeScript（全项目类型安全） |
| ORM | Prisma 5 |
| 数据库 | SQLite（开发）/ PostgreSQL（生产） |
| 样式 | Tailwind CSS |
| 认证 | NextAuth.js（Auth.js）Credentials Provider |
| Markdown | react-markdown + remark-gfm + rehype-highlight |
| 净化 | rehype-sanitize（XSS 防护） |
| 校验 | zod + react-hook-form |
| 包管理 | pnpm |
| 部署 | Docker + docker-compose（含 PostgreSQL） |

> **关于数据库字段说明**：Prisma 5 的 SQLite 连接器不支持 `enum` 与 `Json` 类型，因此 `Post.status`（DRAFT / PUBLISHED）与 `SiteSetting.socialLinks` 均以字符串存储，由应用层通过 zod 校验与 JSON 解析严格保证语义，与需求文档保持一致。

## 📁 项目结构

```text
src/
├── app/
│   ├── (public)/              # 前台路由组（首页 / 详情 / 分类 / 标签 / 归档 / 关于 / 搜索）
│   ├── admin/                 # 后台（登录 + 受保护的管理页）
│   ├── api/                   # API 路由（前台接口 + /api/admin/* 后台接口）
│   ├── rss.xml/               # RSS 订阅源
│   ├── layout.tsx             # 根布局
│   ├── error.tsx              # 全局错误页
│   ├── not-found.tsx          # 404 页
│   └── sitemap.ts             # 站点地图
├── components/
│   ├── ui/                    # 通用 UI 组件（按钮、输入框、表格、弹窗等）
│   ├── public/                # 前台组件（文章卡片、目录、分页、主题切换等）
│   └── admin/                 # 后台组件（登录、文章表单、分类 / 标签管理、设置）
├── lib/
│   ├── prisma.ts              # Prisma 客户端单例
│   ├── auth.ts                # NextAuth 配置
│   ├── markdown.ts            # Markdown 处理（TOC 提取 / 净化 Schema）
│   ├── validators.ts          # zod 服务端校验
│   ├── api.ts                 # 统一响应格式 + 后台鉴权
│   └── utils.ts               # 通用工具
├── types/                     # 全局类型定义
└── middleware.ts              # 后台路由鉴权

prisma/
├── schema.prisma              # SQLite（开发环境）
├── schema.postgresql.prisma   # PostgreSQL（生产环境）
└── seed.ts                    # 初始化脚本
```

## 🚀 本地启动

### 环境要求

- Node.js 18.17+（推荐 20 LTS）
- pnpm 8+（可通过 `corepack enable` 启用）

### 1. 安装依赖

```bash
pnpm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
```

开发环境默认使用 SQLite：

```dotenv
DATABASE_URL="file:./dev.db"
NEXTAUTH_SECRET="your-random-secret"
NEXTAUTH_URL="http://localhost:3000"
NEXT_PUBLIC_SITE_URL="http://localhost:3000"
```

### 3. 初始化数据库

```bash
# 生成 Prisma Client
pnpm db:generate

# 创建并应用迁移（首次会生成 prisma/migrations）
pnpm db:migrate -- --name init

# 写入初始数据。首次建库前在 .env 配置 SITE_OWNER_PASSWORD
pnpm db:seed
```

> 若只想快速同步结构而不生成迁移文件，可执行 `pnpm db:push`。

### 4. 启动开发服务器

```bash
pnpm dev
```

访问：

- 前台首页：http://localhost:3000
- 登录入口：http://localhost:3000/login
- 管理后台：http://localhost:3000/admin

站点只接受 `SITE_OWNER_USERNAME` 对应的站主账号，默认是 `huangshiqi`。已有站主沿用原密码。首次初始化时通过 `SITE_OWNER_PASSWORD` 设置密码，至少 12 个字符且不超过 72 个 UTF-8 字节。公开注册已关闭。

## 🐳 Docker 部署（含 PostgreSQL）

数据库、公开上传和网页壁纸的备份、恢复及旧版升级步骤见[整站备份与恢复](docs/backup.md)。已有 Docker 部署请先备份旧容器中的壁纸，再重建应用。
  
### 一键启动

```bash
docker compose up -d --build
```

启动后：

- 应用：http://localhost:3000
- 数据库：`postgres:16-alpine`，数据持久化在 `postgres_data` 与 `uploads` 卷中

容器启动时会自动执行数据库结构同步（`prisma db push`）与初始化数据（`prisma db seed`）。

### 配置 Giscus 评论（可选）

在 `.env`（与 `docker-compose.yml` 同目录）中配置：

```dotenv
NEXT_PUBLIC_GISCUS_REPO="owner/repo"
NEXT_PUBLIC_GISCUS_REPO_ID=""
NEXT_PUBLIC_GISCUS_CATEGORY="Announcements"
NEXT_PUBLIC_GISCUS_CATEGORY_ID=""
NEXT_PUBLIC_SITE_URL="https://your-domain.com"
NEXTAUTH_SECRET="your-strong-random-secret"
```

> `NEXT_PUBLIC_*` 变量在镜像构建时内联，修改后需要重新 `docker compose up -d --build`。

## 📝 数据库说明

### 开发环境（SQLite）

默认使用 `prisma/schema.prisma`，数据库文件位于 `prisma/dev.db`。

```bash
pnpm db:migrate        # 生成并应用迁移
pnpm db:seed           # 初始化数据
pnpm db:studio         # 可视化查看数据库
```

### 生产环境（PostgreSQL）

使用 `prisma/schema.postgresql.prisma`：

```bash
# 切换环境变量 DATABASE_URL 为 PostgreSQL 连接串后执行
pnpm db:generate:prod       # 生成对应 Prisma Client
pnpm db:migrate:prod        # 开发环境生成迁移
pnpm db:push:prod           # 直接同步表结构（生产快速初始化）
pnpm db:seed                # 初始化数据
```

## 🔒 安全说明

- 所有 `/api/admin/*` 接口均校验登录状态，未登录返回 401
- 密码使用 bcrypt 哈希存储（强度 10）
- Markdown 渲染前使用 rehype-sanitize 白名单清洗，防 XSS
- 上传文件仅允许 JPG / PNG / GIF / WebP，单文件上限 5MB
- CSRF 由 NextAuth 内置机制处理

> **已知行为说明**：由于前台使用了 `loading.tsx`（Suspense 流式渲染），
> 当文章 / 分类 / 标签不存在时，页面会正确渲染 404 界面，但 HTTP 状态码为 200。
> 这是 Next.js 官方文档记录的行为（流式响应会先发送 200，非流式响应才返回 404），
> 属于框架限制，不影响正常功能。

## 📄 交付清单

- [x] `pnpm install` 后可启动开发服务器
- [x] `prisma migrate dev` + `prisma db seed` 可初始化数据库
- [x] 站主可从统一入口登录后台
- [x] 前台首页展示示例文章，分页正常
- [x] 文章详情 Markdown / 代码高亮 / TOC / 上一篇下一篇正常
- [x] 分类、标签、归档、搜索页面数据正确
- [x] RSS 输出合法 XML
- [x] Giscus 评论按配置加载
- [x] 后台文章、分类、标签、设置 CRUD 全部可用
- [x] 深色 / 浅色主题切换生效
- [x] `docker compose up` 可一键启动（含 PostgreSQL）
- [x] 后台未登录访问会被重定向到登录页
