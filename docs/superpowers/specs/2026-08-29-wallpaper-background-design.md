# 动态壁纸背景功能设计（Wallpaper Engine）

> 日期：2026-08-29
> 实现修正（2026-08-30）：验证发现 middleware 响应头对 `public/` 静态文件不生效（dev 与 `next start` 均如此）。按本规格预留的退路实施，并进一步加强：**网页壁纸 zip 改存 `storage/uploads/{userId}/wallpapers/{folderId}/`（不进 Web 静态目录），全部文件仅经新增沙箱路由 `GET /api/wallpaper-file/{userId}/wallpapers/{folderId}/{...file}` 提供**，该路由强制附加 `Content-Security-Policy: sandbox allow-scripts` 与 `X-Content-Type-Options: nosniff`——同源直链绕过 iframe 的攻击面被结构性消除。middleware 的 uploads 放行与响应头保留作兼容层；视频仍走 `public/uploads`（需 range/静态服务）。

## 概述

为公开站添加动态背景子系统：支持上传 Wallpaper Engine 的**视频壁纸**（.mp4/.webm）和**网页壁纸**（zip 包含 index.html 项目），以壁纸库形式管理，全站启用一张作为动态背景；未启用任何壁纸时回落到现有生成式墨纹背景（InkWallpaper）。

## 目标

1. 后台可上传/管理多张壁纸（视频、网页两种类型混存），同时只启用一张
2. 启用后公开站全站以该壁纸铺底，正文可读性有保障（纸感蒙层）
3. `prefers-reduced-motion` 用户不被强制动画：视频回落静态封面帧，网页壁纸回落墨纹
4. 网页壁纸（第三方任意 JS）在 iframe 沙箱 + CSP 双保险下运行，无法触达主站会话

---

## 设计决策

### 数据：Prisma 模型 `Wallpaper`

```prisma
model Wallpaper {
  id        String   @id @default(cuid())
  name      String                       // 展示名
  type      String                       // "video" | "web"，应用层 zod 约束
  src       String                       // video: /uploads/{uid}/videos/x.mp4；web: /uploads/{uid}/wallpapers/{id}/index.html
  poster    String?                      // 可选封面图（视频静态回落 + 列表预览）
  enabled   Boolean  @default(false)
  userId    String
  owner     User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([userId])
  @@index([enabled])
}
```

`User` 模型新增反向关系 `wallpapers Wallpaper[]`。`prisma/schema.postgresql.prisma` 同步新增。

**启用唯一性：** 应用层保证。启用某张时在 `prisma.$transaction` 里先将该用户所有壁纸 `enabled: false`，再启用目标。允许零张启用 = 墨纹背景。

### 文件上传：两个新端点

#### `POST /api/admin/upload/video`

- **格式：** mp4（offset 4 处魔数 `ftyp`）、webm（EBML 头 `1A 45 DF A3`），魔数检测拒绝改名文件
- **大小限制：** 200MB（Wallpaper Engine 视频普遍 30–100MB）。**流式写盘**：route handler 直接迭代 `request.body` 分块写入文件句柄，累计超限时删除半成品并返回 413——不走 formData 全量缓冲，避免 200MB 内存尖峰
- **存储路径：** `public/uploads/{userId}/videos/{timestamp}-{uuid}.{ext}`
- **返回：** `{ url }`，鉴权复用 `requireUser()`

#### `POST /api/admin/upload/wallpaper-zip`

- **格式：** 仅 zip（魔数 `PK\x03\x04`），压缩包上限 100MB
- **解包库：** `adm-zip`
- **安全校验（zip-slip 防护）：** 逐条目校验归一化路径——拒绝绝对路径、`..` 段、盘符（`X:`）；命中即整体拒绝（400）。累计解压体积上限 300MB（zip 炸弹防护）
- **根目录判定（宽松下钻）：** 若 zip 根部没有 `index.html`，且 zip 恰好只有一个顶层文件夹，则以该文件夹为根（剥掉前缀）。仍找不到 `index.html` → 400，错误信息提示：在 Wallpaper Engine 工坊文件夹中打开壁纸目录，**全选文件夹内的文件（不含外层文件夹）压缩**，确保 `index.html` 位于压缩包根部
- **存储路径：** `public/uploads/{userId}/wallpapers/{cuid}/`，返回 `{ url: ".../index.html" }`

**poster 上传：** 复用现有 `/api/admin/upload/image`。

### API 路由

| 路由 | 方法 | 说明 |
|------|------|------|
| `/api/admin/wallpapers` | GET | 管理列表（`ownerWhere` 模式，按 createdAt desc） |
| `/api/admin/wallpapers` | POST | 新增（`wallpaperSchema` 校验） |
| `/api/admin/wallpapers/[id]` | PATCH | 编辑 name / poster / enabled；`enabled: true` 时走启用事务 |
| `/api/admin/wallpapers/[id]` | DELETE | 删库记录 + 删文件（视频文件，或壁纸 `src` 指向的整个目录），文件删除 best-effort（先日志后继续） |

**v1 不做编辑页：** 列表页只提供启用/停用、删除、新建；PATCH 保留 name / poster 字段，后续要改名/换封面时加编辑页即可，不用动端点。

**文件删除安全：** 删除前校验目标路径必须位于 `public/uploads/{userId}/` 之下（防止拼接逃逸）。

公开站**不需要**新公开 API：`u/[username]/layout.tsx` 是 server component，直接 `prisma.wallpaper.findFirst({ where: { userId, enabled: true } })`。

### 后台管理界面

侧边栏新增「壁纸背景」入口。

- `/admin/wallpapers` — 列表页：卡片网格。视频卡内嵌 `<video muted loop>` 预览；网页卡用 `IntersectionObserver` 懒加载 sandbox iframe 预览。操作：启用/停用、删除
- `/admin/wallpapers/new` — 表单：名称、类型单选（video → 视频上传组件；web → zip 上传组件；video 可选 poster 图片上传）
- 组件 `src/components/admin/wallpaper-form.tsx`、`wallpaper-actions.tsx`，仿照片页组件模式

### 公开站渲染

新增 `src/components/public/site-background.tsx`（client component），`u/[username]/layout.tsx` 查询后传入：

| 状态 | 渲染 |
|------|------|
| 无启用壁纸 | 现有 `<InkWallpaper />`，行为不变 |
| video | `<video autoPlay muted loop playsInline preload="auto" poster>`，`fixed inset-0 z-0 object-cover`；`visibilitychange` 隐藏时暂停（对齐墨纹行为） |
| web | `<iframe sandbox="allow-scripts">`，`fixed inset-0 z-0`，`title` 提供无障碍名 |

**reduced-motion：** video → 只渲染静态 poster `<img>`（无 poster 则回落墨纹）；web → 直接回落墨纹（网页壁纸本质即动画）。

**纸感蒙层：** 壁纸之上、内容之下加一层 scrim（`globals.css` 新增样式，亮色 = 纸色半透明，暗色 = 墨色半透明），保证衬线正文对比度；浓度实现后 headless Edge 截图看着调。`grain-overlay` 保留。

### 安全：双保险

网页壁纸是第三方任意 JS，威胁模型 = 恶意/被投毒的壁纸脚本窃取主站会话：

1. **iframe `sandbox="allow-scripts"`**（不加 `allow-same-origin`）：帧内为 opaque origin，无法读取主站 Cookie/localStorage
2. **CSP 响应头兜底：** 新增 `src/middleware.ts`，对 `/uploads/**/wallpapers/**` 的响应附加 `Content-Security-Policy: sandbox allow-scripts`——即使有人绕过 iframe 直接访问壁纸 URL，浏览器也将其沙箱隔离。顺带给全部 `/uploads/**` 加 `X-Content-Type-Options: nosniff`

**实现时验证点：** middleware 对 `public/` 静态文件在 dev 与 `next start` 下均生效；若验证不通过，退路为新增带响应头的转发路由 handler，壁纸 URL 改走该路由。

### 附赠工具（独立可选步骤）

`scripts/scan-wallpapers.mjs`：扫描本机 `steamapps\workshop\content\431960\`，按特征分类每个工坊壁纸（含 `index.html` → 网页壁纸；含 `.mp4` → 视频壁纸；仅 `.pkg` → 不兼容），输出清单帮助挑选上传。

---

## 不做的事

- 不支持场景壁纸（.pkg）与应用壁纸（.exe）——浏览器无法运行
- 不做定时轮换/随机壁纸（一次启用一张，手动切换）
- 不做分区背景（首屏/内页不同壁纸）——全站一张
- 不做服务端视频转码/封面自动截帧——poster 手动可选上传
- 不做壁纸亮度/模糊等在线调节——蒙层浓度全局一个常量

## 涉及文件

### 新增文件

| 文件 | 说明 |
|------|------|
| `src/app/api/admin/upload/video/route.ts` | 视频流式上传 |
| `src/app/api/admin/upload/wallpaper-zip/route.ts` | 网页壁纸 zip 上传解包 |
| `src/app/api/admin/wallpapers/route.ts` | 管理：列表 + 新增 |
| `src/app/api/admin/wallpapers/[id]/route.ts` | 管理：编辑 + 删除 |
| `src/app/admin/(protected)/wallpapers/page.tsx` | 壁纸列表页 |
| `src/app/admin/(protected)/wallpapers/new/page.tsx` | 新增壁纸页 |
| `src/components/admin/wallpaper-form.tsx` | 壁纸表单 |
| `src/components/admin/wallpaper-actions.tsx` | 列表操作按钮 |
| `src/components/public/site-background.tsx` | 公开站背景渲染组件 |
| `src/middleware.ts` | /uploads CSP 响应头 |
| `scripts/scan-wallpapers.mjs` | 工坊壁纸扫描脚本（可选） |

### 修改文件

| 文件 | 改动 |
|------|------|
| `prisma/schema.prisma` | 新增 Wallpaper 模型 + User 反向关系 |
| `prisma/schema.postgresql.prisma` | 同步新增 |
| `src/lib/validators.ts` | `wallpaperSchema` |
| `src/types/index.ts` | Wallpaper 类型 |
| `src/app/u/[username]/layout.tsx` | 查询启用壁纸，挂载 SiteBackground（替换无条件 InkWallpaper） |
| `src/components/admin/admin-sidebar.tsx` | 「壁纸背景」导航项 |
| `src/app/globals.css` | 纸感蒙层样式 |
| `package.json` | 新增 `adm-zip` 依赖 |

## 测试方式

1. `npx prisma migrate dev` 迁移成功
2. 后台上传 mp4 视频 → 列表出现、可预览、启用后公开站全站铺底、正文可读
3. 后台上传网页壁纸 zip（含一层包裹文件夹的样例）→ 自动下钻成功、iframe 渲染正常
4. 上传非法文件（改名的 txt）、超限视频、缺 index.html 的 zip、含 `..` 路径的 zip → 分别得到明确中文错误
5. 启用第二张 → 第一张自动停用；全部停用 → 墨纹回落
6. 删除网页壁纸 → 数据库记录与磁盘目录同时清除
7. `curl -I` 验证 `/uploads/**/wallpapers/**` 响应含 CSP sandbox 头；直接访问壁纸 index.html 确认被沙箱
8. headless Edge 截图：亮/暗 × 三种背景状态 + `prefers-reduced-motion` 模拟
