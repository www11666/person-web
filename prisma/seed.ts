/**
 * 数据库初始化脚本
 * 运行方式：pnpm db:seed
 *
 * 功能：
 * - 初次部署时创建配置的站主账号
 * - 创建默认分类与标签
 * - 创建一篇示例文章（演示 Markdown 表格 / 任务列表 / 代码高亮 / TOC）
 * - 创建站点设置单例
 * - 创建「曲水」示例曲目签（网易云 outchain + QQ 音乐官方外链播放器，纯外链音源）
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { siteOwnerUsername } from "../src/lib/site-owner";
import { serializeStringArray } from "../src/lib/utils";

const prisma = new PrismaClient();

const SAMPLE_CONTENT = `# 欢迎来到我的博客

这是一篇**示例文章**，由初始化脚本自动创建。登录后台后即可在「文章管理」中编辑或删除它。

## 功能一览

本站支持以下能力：

- Markdown 渲染（GFM 表格、任务列表、引用等）
- 代码高亮（明暗主题）
- 目录导航（TOC）与锚点定位
- 分类 / 标签 / 归档 / 全文搜索
- RSS 订阅与 Giscus 评论
- 深色 / 浅色主题切换

## 代码示例

\`\`\`ts
// TypeScript 示例
interface Post {
  title: string;
  content: string;
  views: number;
}

function formatPost(post: Post): string {
  return \`《\${post.title}》已有 \${post.views} 次阅读\`;
}

console.log(formatPost({ title: "Hello World", content: "...", views: 128 }));
\`\`\`

## GFM 表格

| 功能 | 状态 | 说明 |
| --- | --- | --- |
| 分页 | 已完成 | 首页文章列表支持分页 |
| 评论 | 可选 | 配置 Giscus 后自动启用 |
| RSS | 已完成 | 访问 \`/rss.xml\` 订阅 |

## 任务列表

- [x] 完成项目骨架
- [x] 完成数据库设计
- [ ] 发布第一篇文章

> 提示：在后台「站点设置」中可以修改博客标题、描述、作者信息与社交链接。
`;

async function main() {
  console.log("开始初始化数据库 ...");

  // 1. 站点设置单例
  const setting = await prisma.siteSetting.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      siteTitle: "我的个人博客",
      siteDescription: "记录技术、生活与思考的个人博客",
      authorName: "博主",
      authorBio: "一个热爱技术与写作的人。",
      avatar: null,
      socialLinks: JSON.stringify({
        github: "https://github.com/yourname",
        email: "you@example.com",
        twitter: "",
      }),
    },
  });
  console.log(`站点设置已就绪：${setting.siteTitle}`);

  const username = siteOwnerUsername();
  let admin = await prisma.user.findUnique({ where: { username } });
  if (admin && admin.role !== "ADMIN") {
    throw new Error("SITE_OWNER_USERNAME 必须对应管理员账号");
  }
  if (!admin) {
    const password = process.env.SITE_OWNER_PASSWORD;
    if (!password || password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
      throw new Error("首次初始化请配置 SITE_OWNER_PASSWORD，至少 12 个字符且不超过 72 个 UTF-8 字节");
    }
    admin = await prisma.user.upsert({
      where: { username },
      update: {},
      create: { username, password: await bcrypt.hash(password, 10), name: username, role: "ADMIN" },
    });
  }
  console.log(`站主账号已就绪：${admin.username}`);
  // 3. 默认分类与标签
  const category = await prisma.category.upsert({
    where: { userId_slug: { slug: "tech", userId: admin.id } },
    update: {},
    create: {
      name: "技术",
      slug: "tech",
      description: "技术相关文章",
      userId: admin.id,
    },
  });
  console.log(`默认分类已就绪：${category.name}`);

  const tagNames = ["Next.js", "TypeScript", "随笔"];
  const tags = [];
  for (const name of tagNames) {
    // 与前端 slugify 保持一致：非字母数字/中文统一转为连字符
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const tag = await prisma.tag.upsert({
      where: { userId_slug: { slug, userId: admin.id } },
      update: {},
      create: { name, slug, userId: admin.id },
    });
    tags.push(tag);
  }
  console.log(`默认标签已就绪：${tags.map((t) => t.name).join("、")}`);

  // 4. 示例文章（仅在不存在任何文章时创建）
  const postCount = await prisma.post.count();
  if (postCount === 0) {
    await prisma.post.create({
      data: {
        title: "欢迎来到我的博客",
        slug: "welcome-to-my-blog",
        excerpt: "一篇示例文章，展示本站支持的核心功能：Markdown、代码高亮、目录、任务列表与表格。",
        content: SAMPLE_CONTENT,
        coverImage: null,
        status: "PUBLISHED",
        views: 128,
        publishedAt: new Date(),
        categoryId: category.id,
        authorId: admin.id,
        tags: {
          create: tags.map((tag) => ({ tagId: tag.id })),
        },
      },
    });
    console.log("示例文章已创建：欢迎来到我的博客");
  } else {
    console.log("已存在文章，跳过示例文章创建");
  }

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
        userId: admin.id,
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
        userId: admin.id,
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
          userId: admin.id,
        },
        {
          name: "Prisma 官网",
          url: "https://www.prisma.io",
          avatar: null,
          description: "Node.js ORM",
          sortOrder: 1,
          userId: admin.id,
        },
      ],
    });
    console.log("示例友链已创建");
  }

  // 8. 曲水 · 曲目签示例（仅在不存在任何曲目签时创建）
  //    纯外链音源：网易云 outchain 单曲播放器（66px）+ QQ 音乐官方 share.html（120px）。
  //    曲目 ID / songmid / 封面地址均已逐一验证可达（2026-09）。
  const tuneCount = await prisma.tune.count();
  if (tuneCount === 0) {
    await prisma.tune.createMany({
      data: [
        {
          title: "晴天",
          artist: "周杰伦",
          note: "等一个放晴的下午，把从前重听一遍。",
          link: "https://music.163.com/song?id=186016",
          provider: "netease",
          embedUrl: "https://music.163.com/outchain/player?type=2&id=186016&auto=0&height=66",
          cover: "https://p1.music.126.net/ZGffiDQZrGj5s_hnR1CNbg==/109951165566379710.jpg",
          sortOrder: 10,
          userId: admin.id,
        },
        {
          title: "平凡之路",
          artist: "朴树",
          note: "跨过山和大海，答案还在路上。",
          link: "https://music.163.com/song?id=28815250",
          provider: "netease",
          embedUrl: "https://music.163.com/outchain/player?type=2&id=28815250&auto=0&height=66",
          cover: "https://p1.music.126.net/W_5XiCv3rGS1-J7EXpHSCQ==/18885211718782327.jpg",
          sortOrder: 20,
          userId: admin.id,
        },
        {
          title: "成都",
          artist: "赵雷",
          note: "玉林路的尽头，一盏没喝完的酒。",
          link: "https://music.163.com/song?id=436514312",
          provider: "netease",
          embedUrl: "https://music.163.com/outchain/player?type=2&id=436514312&auto=0&height=66",
          cover: "https://p1.music.126.net/34YW1QtKxJ_3YnX9ZzKhzw==/2946691234868155.jpg",
          sortOrder: 30,
          userId: admin.id,
        },
        {
          title: "光年之外",
          artist: "G.E.M. 邓紫棋",
          note: "缘分落地生根，声音越过光年。",
          link: "https://y.qq.com/n/ryqq/songDetail/002E3MtF0IAMMY",
          provider: "qqmusic",
          embedUrl:
            "https://i.y.qq.com/n2/m/outchain/player/index.html?songmid=002E3MtF0IAMMY",
          cover:
            "https://y.gtimg.cn/music/photo_new/T002R500x500M000001mTkmb4GJlh4.jpg",
          sortOrder: 40,
          userId: admin.id,
        },
        {
          title: "海阔天空",
          artist: "Beyond",
          note: "原谅这一生不羁，也原谅今天的自己。",
          link: "https://music.163.com/song?id=347230",
          provider: "netease",
          embedUrl: "https://music.163.com/outchain/player?type=2&id=347230&auto=0&height=66",
          cover: "https://p2.music.126.net/iAwVf8ag_45csIUuh1wSZg==/109951168912558470.jpg",
          sortOrder: 50,
          userId: admin.id,
        },
      ],
    });
    console.log("曲水示例曲目签已创建");
  } else {
    console.log("已存在曲目签，跳过曲水示例创建");
  }

  console.log("数据库初始化完成 ✓");
}

main()
  .catch((error) => {
    console.error("数据库初始化失败：", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
