# 音乐管理功能设计

> 日期：2026-08-27

## 概述

为个人博客添加完整的音乐管理子系统：数据库模型、文件上传、API 路由、后台管理界面、前端播放器改造。支持上传本地音频文件和填写外部 URL 两种方式导入歌曲。

## 目标

1. 后台可以增删改查音乐曲目（标题、歌手、专辑、封面、音频源、排序）
2. 音频支持本地上传（mp3/wav/ogg/flac）和外部 URL 两种来源
3. 前端播放器从数据库读取曲目列表，替代硬编码配置
4. 用户可以通过后台导入邓紫棋等任意歌曲

---

## 设计决策

### 数据：Prisma 模型 `Track`

新增 `Track` 模型，关系挂在 `User` 上（与 Friend、Project 模式一致）。

```prisma
model Track {
  id         String   @id @default(cuid())
  title      String
  artist     String
  album      String?
  cover      String?
  src        String              // 音频 URL（上传路径或外部链接）
  sourceType String   @default("url")   // "upload" | "url"
  duration   Float?              // 秒
  sortOrder  Int      @default(0)
  userId     String
  owner      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
}
```

**字段说明：**
- `src`：存储音频来源。`sourceType = "upload"` 时为本地路径如 `/uploads/{userId}/audio/xxx.mp3`；`sourceType = "url"` 时为完整外部 URL。
- `cover`：封面图路径，使用现有图片上传接口。
- `duration`：可选，前端播放器可从 `loadedmetadata` 事件获取后回写，也可不填。

**不做：** 不做播放列表（Playlist）概念。曲目列表就是一个扁平的、按 `sortOrder` 排序的集合。个人博客不需要多播放列表。

### 文件上传：扩展音频上传

现有 `/api/admin/upload` 只接受图片。新建 `/api/admin/upload/audio`：

- **支持格式：** mp3（魔数 `ID3` 或 `FF FB`）、wav（`RIFF`）、ogg（`OggS`）、flac（`fLaC`）
- **大小限制：** 50MB（Content-Length 预检 + formData 实际校验双重检查）
- **存储路径：** `public/uploads/{userId}/audio/{timestamp}-{uuid}.{ext}`
- **返回：** `{ url: "/uploads/{userId}/audio/xxx.mp3", filename }`
- **鉴权：** 复用 `requireUser()`

### API 路由

| 路由 | 方法 | 鉴权 | 说明 |
|------|------|------|------|
| `/api/tracks` | GET | 无 | 公开接口，返回所有曲目（按 sortOrder 排序） |
| `/api/admin/tracks` | GET | 登录 | 管理列表（包含 userId 等完整字段） |
| `/api/admin/tracks` | POST | 登录 | 新增曲目 |
| `/api/admin/tracks/[id]` | PUT | 登录 | 编辑曲目 |
| `/api/admin/tracks/[id]` | DELETE | 登录 | 删除曲目 |

**公开 GET `/api/tracks` 返回格式：**
```json
{
  "success": true,
  "data": [
    { "id": "...", "title": "泡沫", "artist": "邓紫棋", "album": "Xposed", "cover": "...", "src": "...", "duration": 270 }
  ]
}
```

**Owner 规则：** 复用现有 `ownerWhere()` 模式。ADMIN 可看所有曲目，USER 只看自己的。

### 后台管理界面

在侧边栏「内容管理」组新增「音乐管理」（icon: `Music`）。

**页面结构（与友链管理完全同构）：**
- `/admin/tracks` — 列表页（歌曲名、歌手、来源类型、排序、操作）
- `/admin/tracks/new` — 新增表单
- `/admin/tracks/[id]/edit` — 编辑表单

**表单字段：**
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| title | text | ✅ | 歌曲名 |
| artist | text | ✅ | 歌手名 |
| album | text | ❌ | 专辑名 |
| cover | image upload | ❌ | 封面图，复用现有图片上传接口 |
| sourceType | radio | ✅ | "upload" 或 "url"，默认 "url" |
| src (upload) | file upload | 条件 | sourceType=upload 时必填，调用 `/api/admin/upload/audio` |
| src (url) | text URL | 条件 | sourceType=url 时必填 |
| sortOrder | number | ❌ | 排序权重，默认 0 |

### 前端播放器改造

修改 `src/components/public/music-player.tsx`：

1. **数据源切换：** 从 `fetch("/api/tracks")` 获取曲目列表，替代硬编码 `musicPlaylist`
2. **加载状态：** 组件挂载时请求 API，展示 loading 态（保持当前圆形按钮不变，点击时才加载）
3. **容错：** API 失败或返回空列表时，不渲染播放器（`return null`）
4. **缓存：** 组件内 state 存储，不重复请求
5. **清理：** `site-widgets.ts` 中的 `musicPlaylist` 常量和 `Track` 接口保留（其他代码可能引用），但播放器不再使用它

### 不做的事

- 不做播放列表/专辑分组
- 不做歌词功能
- 不做音量控制（浏览器默认即可）
- 不做随机播放（按顺序播放够用）
- 不做进度拖拽（当前迷你播放器没有，保持一致）

---

## 涉及文件

### 新增文件
| 文件 | 说明 |
|------|------|
| `src/app/api/tracks/route.ts` | 公开曲目接口 |
| `src/app/api/admin/tracks/route.ts` | 管理：列表 + 新增 |
| `src/app/api/admin/tracks/[id]/route.ts` | 管理：编辑 + 删除 |
| `src/app/api/admin/upload/audio/route.ts` | 音频文件上传 |
| `src/app/admin/(protected)/tracks/page.tsx` | 音乐管理列表页 |
| `src/app/admin/(protected)/tracks/new/page.tsx` | 新增歌曲页 |
| `src/app/admin/(protected)/tracks/[id]/edit/page.tsx` | 编辑歌曲页 |
| `src/components/admin/track-form.tsx` | 歌曲表单组件 |
| `src/components/admin/track-actions.tsx` | 列表操作按钮（编辑/删除） |

### 修改文件
| 文件 | 改动 |
|------|------|
| `prisma/schema.prisma` | 新增 Track 模型 |
| `prisma/schema.postgresql.prisma` | 同步新增 Track 模型 |
| `src/components/admin/admin-sidebar.tsx` | 侧边栏加「音乐管理」导航项 |
| `src/components/public/music-player.tsx` | 数据源改为 API 请求 |

---

## 测试方式

1. 运行 `npx prisma migrate dev` 确认迁移成功
2. 后台新增一首歌曲（上传 mp3），确认保存成功
3. 后台新增一首歌曲（填外部 URL），确认保存成功
4. 后台编辑/删除歌曲
5. 前端页面确认播放器加载并能播放
6. 前端确认无曲目时不渲染播放器
