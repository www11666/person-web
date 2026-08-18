# 用户注册与角色权限设计文档

> 日期：2026-08-15
> 状态：已评审通过
> 关联：全站登录门槛改造（上一迭代）

## 1. 背景与目标

上一迭代将全站改为「未登录跳转 `/login`」。当前任何已登录用户（会话有效即可）都能访问 `/admin/*`，且 User 模型无角色字段。

本次新增**开放注册**，并补齐**角色权限体系**，否则注册用户可直接进入后台，构成严重安全漏洞。

### 1.1 需求决策（已与用户确认）

| 决策项 | 结论 |
| --- | --- |
| 注册开放方式 | **开放注册**：任何人可访问 `/register` 注册 |
| 注册用户权限 | **仅浏览前台**：可登录浏览/点赞，不能进后台；`admin` 仍是唯一管理员 |
| 注册字段 | 用户名 + 邮箱 + 密码 + 确认密码（邮箱唯一，预留找回密码） |

### 1.2 范围边界

**本次包含**：
- User 模型新增 `email`、`role` 字段（双 schema + 迁移）
- 角色体系：JWT/Session 携带 role；中间件、`requireAdmin`、后台布局均校验 ADMIN
- 注册 API `POST /api/register`（含限流、唯一冲突处理）
- 注册页 `/register` + 注册表单 + 登录/注册互跳链接
- 登录页外壳抽成共用组件 `AuthShell`

**本次不包含（YAGNI）**：
- 邮箱登录、找回密码/邮箱验证
- 后台用户管理界面
- 注册用户与评论体系打通

## 2. 技术约束（沿用现状）

- Next.js 14 App Router + TypeScript（全项目禁止 `any`）
- Prisma 5，SQLite（开发）/ PostgreSQL（生产），**双 schema 同步维护**
- SQLite 不支持 `enum`：role 用 `String @default("USER")`，应用层 zod/常量约束（同 `Post.type` 约定）
- NextAuth v4 Credentials Provider（保持不动）
- 统一 API 响应 `{ success, data, error }`，`ok` / `fail` 工具函数
- 后台 API 一律 `requireAdmin` + zod 校验
- 注释使用中文

## 3. 数据模型

```prisma
model User {
  id        String   @id @default(cuid())
  username  String   @unique
  email     String?  @unique   // 新增：可空（存量 admin 无邮箱），唯一
  password  String
  name      String
  avatar    String?
  role      String   @default("USER")  // 新增："ADMIN" | "USER"
  posts     Post[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

- 迁移：`prisma migrate dev --name add_user_email_role`（SQLite）
- `schema.postgresql.prisma` 同步新增同样字段
- `seed.ts`：admin 创建时补 `role: "ADMIN"`（username 为 `admin`）

## 4. 角色权限体系（安全核心）

现状：`withAuth` 只校验会话存在；`requireAdmin` 只查 session；后台布局只查 session。

| 层 | 改动 |
| --- | --- |
| `src/lib/auth.ts` | authorize 返回 role；jwt 回调 `token.role = user.role`；session 回调 `session.user.role = token.role` |
| `src/types/next-auth.d.ts` | `User.role`、`Session.user.role`、`JWT.role` 类型补全 |
| `src/middleware.ts` | `withAuth` 增加 `authorized` 回调：`/admin/*`、`/api/admin/*` 要求 `token?.role === "ADMIN"`；其余路由仅需 `!!token`；放行名单追加 `register`、`api/register` |
| `src/lib/api.ts` | `requireAdmin()` 追加 `session.user.role === "ADMIN"` 校验 |
| `src/app/admin/(protected)/layout.tsx` | 未登录 → `/login`；已登录但非 ADMIN → `/` |

**存量会话兼容**：旧 JWT 无 role。登录页自动跳转条件从 `if (session)` 改为 `if (session && session.user.role)`，使旧会话能在登录页重新登录刷新 token，避免「被弹回首页又无登出入口」。

## 5. 注册 API `POST /api/register`

- **路径**：`/api/register`（不能放 `/api/auth/register`，会被 `[...nextauth]` 通配路由吞掉）
- 请求体：`{ username, email, password, confirmPassword }`
- 校验（`registerSchema`）：
  - `username`：3-50 位，`/^[a-zA-Z0-9_]+$/`
  - `email`：`z.string().email()`，trim + toLowerCase
  - `password`：8-100 位
  - `confirmPassword`：与 password 一致（refine）
- 逻辑：IP 限流（复用 `rateLimit`，如 10 次/小时）→ bcrypt(10) 加密 → 创建用户 `role: "USER"`、`name = username`
- 唯一冲突（P2002）：按字段区分提示「用户名已被占用」/「该邮箱已被注册」
- 响应：统一 `ok/fail`
- 成功由前端再调用 `signIn` 完成自动登录

## 6. 注册页 `/register`

- **AuthShell 抽取**：把登录页的「环境背景 + 品牌面板 + 表单面板」抽为 `src/components/public/auth-shell.tsx`（Server Component），参数：`siteTitle / initial / title / description / form / footer`，登录页与注册页共用
- 注册页字段：用户名、邮箱、密码、确认密码；客户端校验用 react-hook-form + zod
- 成功后：跳转 `/login?registered=1` 让用户**手动登录**；登录页显示「注册成功，请登录」提示（不自动登录）
- 登录页底部加「还没有账号？立即注册」→ `/register`；注册页加「已有账号？去登录」→ `/login`
- 中间件放行 `/register`、`/api/register`

## 7. 验证清单

- [x] `prisma migrate dev` + `prisma generate` 成功
- [x] `tsc --noEmit` 通过
- [x] 注册成功：跳转 `/login?registered=1` 显示「注册成功，请登录」，手动登录
- [x] 重复用户名 / 重复邮箱 / 密码过短 / 两次密码不一致 / 非法用户名 / 非法邮箱 → 各自友好报错（400/409）
- [x] 新注册用户（USER）能浏览 `/`，访问 `/admin/dashboard` 被弹回，`/api/admin/*` 返回 307
- [x] admin 账号（ADMIN）登录后可正常访问 `/admin/dashboard` 与 `/api/admin/*`
- [x] `/register`、`/api/register` 无需登录可访问；其余前台页面仍需登录
- [x] Header 后台入口仅对 ADMIN 显示，普通注册用户不显示
