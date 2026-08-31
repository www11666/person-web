/**
 * 演示内容种子脚本（真实感精写版）
 *
 * 用法：
 *   node prisma/seed-demo.mjs           # 灌入演示内容（已灌过则跳过）
 *   node prisma/seed-demo.mjs --clean   # 按 prisma/demo-manifest.json 清除演示内容
 *
 * 说明：
 * - 幂等：创建过的 ID 记录在 prisma/demo-manifest.json，重复执行自动跳过；
 * - 可清理：--clean 只删除清单里记录的 ID，不碰用户手动创建的内容；
 * - 不修改文章「想你了」等既有数据（演示内容的发布时间都早于它）。
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const prisma = new PrismaClient();
const here = dirname(fileURLToPath(import.meta.url));
const MANIFEST = join(here, "demo-manifest.json");

const manifest = existsSync(MANIFEST)
  ? JSON.parse(readFileSync(MANIFEST, "utf8"))
  : { posts: [], categories: [], tags: [], postTags: [], projects: [], notes: [], friends: [], comments: [], tracks: [], photos: [], touched: {} };

/* ============================================================
 * 内容数据
 * ============================================================ */

const CATEGORIES = [
  { slug: "tech", name: "技术", description: "工程实践与踩坑记录" },
  { slug: "reading", name: "读书", description: "读过的书与随手批注" },
  { slug: "musings", name: "随想", description: "不成体系,但真实" },
];

const TAGS = [
  { slug: "nextjs", name: "Next.js" },
  { slug: "prisma", name: "Prisma" },
  { slug: "css", name: "CSS" },
  { slug: "javascript", name: "JavaScript" },
  { slug: "design", name: "设计" },
  { slug: "sqlite", name: "SQLite" },
  { slug: "reading-notes", name: "读书笔记" },
  { slug: "life", name: "生活" },
];

const slugifyPost = (s) => s; // 已用英文 slug

const POSTS = [
  {
    slug: "hello-world-again",
    title: "再次 Hello,World:为什么我又开始写博客",
    category: "musings",
    tags: ["life"],
    excerpt: "上一个博客停在四年前。这次不立 flag,只说说为什么重新开始写,以及这次想怎么写。",
    views: 156,
    publishedAt: "2025-04-12T21:30:00+08:00",
    content: `四年前关掉上一个博客的时候,我在最后一篇里写"以后改发周记",然后连周记也没有了。

这次重建博客,没有仪式感满满的开幕词,只有三个很实际的理由:

## 写作是压缩,不是输出

把一件事写清楚,比把它做清楚更难。写的过程会强迫你把含糊的理解摊开、排序、删掉废话——写完之后,那段知识才算真正是你的。四年不写,我明显感觉到很多"做过的事"都变成了"做过就算了"。

## 自己的地盘,自己定规则

社交平台的时间线是别人的算法决定的。这里没有热搜,没有推荐流,页面长什么样、音乐播放器放什么,都是我自己说了算。哪怕三年只有我一个读者,这个角落也是整洁的。

## 给未来的自己留证据

记忆会美化,文字不会。等哪天回头翻到 2025 年的这篇,希望能笑一笑当时较劲的样子。

这次不立"周更"的 flag。能写就写,写不动就来听听歌。`,
  },
  {
    slug: "app-router-migration-pitfalls",
    title: "把博客迁到 App Router,我踩过的七个坑",
    category: "tech",
    tags: ["nextjs", "javascript"],
    excerpt: "从 pages 目录搬到 app 目录,远不止换个文件夹。七个真实踩过的坑,每个都附上当时的报错和解法。",
    views: 233,
    publishedAt: "2025-08-03T15:00:00+08:00",
    content: `迁移博客到 Next.js App Router,文档读着顺,动手全是坎。记录七个最耗时间的坑。

## 1. Server Component 里不能加 onClick

报错很直白,但习惯很顽固。解决思路只有一个:把交互收进 \`"use client"\` 的小组件,服务端组件只负责取数和排版。

## 2. params 是 Promise

\`\`\`tsx
// app/u/[username]/page.tsx
export default async function Page({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
}
\`\`\`

页面是 async 的,别在组件顶层解构。

## 3. fetch 默认缓存,数据库调用不缓存

fetch 有自己的缓存语义,而 Prisma 查询完全不吃这一套。要么显式传 \`{ cache: 'no-store' }\`,要么用路由段的 \`dynamic = "force-dynamic"\`。博客这种内容随后台改动实时变化的场景,我最后全站 force-dynamic,省心。

## 4. layout 不会因为 searchParams 变化重渲染

导航高亮、主题切换这类依赖 URL 的 UI,放进 layout 前先想清楚它到底依赖什么。

## 5. 中间件与鉴权的执行顺序

next-auth 的 session 在 middleware 里是边缘运行时,很多 Node API 用不了。鉴权逻辑老老实实放回 Server Component 里做。

## 6. 流式渲染带来的"闪空"

Suspense 边界配得激进,首屏会先闪一下骨架再填内容。对博客来说,首屏其实并不需要流式,老老实实等数据。

## 7. 客户端组件里 import 服务端工具函数

一个不起眼的 date 格式化工具,被客户端组件引了一下,把整条服务端依赖链拖进了 bundle。报错信息完全不相关,排查了一晚上。

---

总结:App Router 的心智模型是"默认在服务端",每往客户端搬一块,都要问一句"真的需要吗"。`,
  },
  {
    slug: "generative-identity-seal",
    title: "一枚会呼吸的印章:博客的参数化身份设计",
    category: "tech",
    tags: ["design", "nextjs"],
    excerpt: "不用固定 logo 和固定强调色,让整站的色彩与印章纹样由内容种子派生——每发一篇文章,站点就悄悄换一次气质。",
    views: 187,
    publishedAt: "2025-12-19T20:45:00+08:00",
    content: `大多数博客的身份系统是"固定 logo + 主题色"。我做了一个反过来的实验:**让站点身份从内容里长出来**。

## 核心机制

\`\`\`ts
const seed = fnv1a(username + ":" + latestPublishedAt);
\`\`\`

把用户名和最新一篇已发布文章的时间做哈希,得到一个 32 位种子。这个种子驱动三件事:

- **强调色**:色相锁定在群青藏蓝母色系内,随种子小幅波动,饱和度和明度保持恒定区间——怎么变都不会跑出土味配色;
- **印章纹样**:经纬线数量、倾角、线宽都由种子派生,同一枚"姓名印"每次落笔都微调几度;
- **入场节律**:各区块的 stagger 延迟由种子决定,细节上"活"而不乱。

## 为什么锁死母色系

完全随机的色相等于每天开色盲抽奖。约束在"群青"附近之后,变化退到感知阈值的边缘——回访的访客说不出哪里变了,但就是觉得"这个站是活的"。这和日本怀纸、版画里"同一版色,每张微差"的道理相通。

## 呼吸感

印章的经纬线有一个 6 秒周期的透明度脉动,hover 时轻微重绘。都尊重 \`prefers-reduced-motion\`:系统开了减弱动态,一切退回静态帧。

这套东西没有用到任何图片资源,全是 SVG 和 CSS 变量。**身份不一定是一张图,也可以是一条公式。**`,
  },
  {
    slug: "sqlite-is-enough",
    title: "SQLite 够用了:小型个人站点的数据库选型笔记",
    category: "tech",
    tags: ["sqlite", "prisma"],
    excerpt: "个人博客撑得起什么并发?想清楚这个问题,就会发现 PostgreSQL 大多数时候是仪式感。附 Prisma 下的注意事项。",
    views: 98,
    publishedAt: "2026-02-14T11:20:00+08:00",
    content: `给博客选数据库的时候,我差点又习惯性地拉一个 PostgreSQL 容器。后来算了一笔账,把它们全卸了。

## 一笔流量账

个人博客的真实并发是多少?被朋友转发到群里的峰值,大约每秒几个请求;平时一天的全部 PV,抵不过 PG 一次 checkpoint 的开销。SQLite 在这个量级上是**零运维**的:一个文件,备份就是复制,迁移就是 scp。

## Prisma + SQLite 的三个注意点

1. **不支持枚举**。\`status\`、\`type\` 这类字段用 String 存,校验交给应用层 zod。约束离数据库远了,就要在 schema 注释里写清楚,靠纪律补。
2. **不支持 JSON 类型**。社交链接、项目标签这类低频结构化数据,存 JSON 字符串,应用层解析。别过度设计——真到需要按字段查询的那天,再迁移也不迟。
3. **并发写会锁库**。开启 WAL 模式后读写分离,写冲突在博客场景几乎不会出现——你一天才写几篇?

## 什么时候该换

评论开放给陌生人、多作者、需要全文检索或每秒几十次写入的任意一条成真时,再上 PG。schema 是现成的,迁移脚本一小时的事。

**选型的浪漫不在于用最先进的,而在于用刚好够的。**`,
  },
  {
    slug: "css-scroll-driven-animations",
    title: "原生滚动动画来了,CSS 也开始内卷",
    category: "tech",
    tags: ["css", "design"],
    excerpt: "animation-timeline: view() 让滚动入场动画从 200 行 JS 变成 3 行 CSS。这篇是这个博客里所有滚动效果的实现笔记。",
    views: 64,
    publishedAt: "2026-05-09T22:10:00+08:00",
    content: `这个博客的列表入场、区块浮现,没有一行 JS。全靠 scroll-driven animations:

\`\`\`css
@media (prefers-reduced-motion: no-preference) {
  .reveal-on-scroll {
    animation: fade-up 300ms var(--ease-out) both;
    animation-timeline: view();
    animation-range: entry 0% entry 30%;
  }
}
\`\`\`

## 三个关键点

**\`animation-range\` 是灵魂。** 只写 \`animation-timeline: view()\`,元素会从"进入视口"一直演到"离开视口",拖泥带水。用 \`entry 0% entry 30%\` 把动画压进入场的头 30%,干脆利落。

**渐进增强,而不是功能检测。** 包在 \`no-preference\` 媒体查询里:不支持的浏览器和开启减弱动态的用户,直接看到静态内容。没有 polyfill,没有 CLS。

**别拿它做视差。** 滚动进度条、大 hero 的视差,用 \`scroll()\` timeline 很爽;但列表项入场这种高频小动画,VIEW timeline 加上 30% 截断,体感最接近"内容本来就是这样的,只是被照亮了"。

目前 Firefox 还在开关后面。没关系——这属于"渐进增强的正确姿势":支持的浏览器多一层细腻,不支持的少一层装饰而已。`,
  },
  {
    slug: "nine-books-of-2025",
    title: "2025 年读过的九本书",
    category: "reading",
    tags: ["reading-notes"],
    excerpt: "从《置身事内》到《三体》第三遍重读。按读完的顺序记一笔,每本只留一句最想记住的话。",
    views: 121,
    publishedAt: "2026-01-02T10:00:00+08:00",
    content: `去年的读书目标是一月一本,实际读完了九本。不写长评,每本只留一句最想记住的话。

1. **《置身事内》兰小欢** —— "土地财政不是魔鬼,是拐杖;问题是拐杖不能当腿用一辈子。"
2. **《蛤蟆先生去看心理医生》** —— "没有一种批判比自我批判更强烈。"(年第 2 本,2 月)
3. **《CSS 权威指南(第 5 版)》** —— 当工具书翻完的,严格来说是"查完的"。层叠上下文那一章值回书价。
4. **《消失的地域:媒介对社会结构的影响》梅罗维茨** —— 电子媒介如何拆掉"后台",三十多年前写的,像在评论短视频。
5. **《三体 III:死神永生》重读** —— 第三遍。这次记住的是那句"弱小和无知不是生存的障碍,傲慢才是"。
6. **《纳瓦尔宝典》** —— 毒鸡汤含量不低,但"把自己产品化"这一句,值一星半点的原谅。
7. **《秋园》杨本芬** —— 八旬老人在厨房里写出的母亲一生。"候鸟般迁徙的一生"看得人心里发酸。
8. **《的设计的的设计》?不,是《写给大家看的设计书》重读** —— 亲密、对齐、重复、对比,四原则年年读年年新。
9. **《长安的荔枝》马伯庸** —— "一骑红尘妃子笑"背后是一个小吏的 KPI。打工人的千年共情。

今年不立数字目标了,读到你正在读的这本,就是好书。`,
  },
];

const ESSAYS = [
  {
    slug: "late-night-cvs",
    title: "深夜便利店的灯光",
    category: "life",
    tags: ["life"],
    excerpt: "凌晨的便利店是一种奇怪的空间:所有人都疲惫,但灯光永远精神。",
    views: 89,
    publishedAt: "2025-06-14T00:40:00+08:00",
    content: `凌晨的便利店是一种奇怪的空间:货架上的关东煮咕嘟着,灯光白得没有心事,店员在柜台后面打瞌睡,扫码枪偶尔"滴"一声,像给这个夜晚对个暗号。

在这里能看见一座城市卸妆的样子——加完班的白领对着关东煮发呆,代驾师傅蹲在门口打电话,穿校服的学生买一包薯片坐在窗边写作业。谁也不认识谁,谁也不打扰谁。

我常在结账时想,这些灯二十四小时亮着,到底是为了等谁。后来明白:不是为了等谁,是为了让晚归的人路过时,知道这个城市还有一个地方是醒着的。

买一罐热豆浆,替这个世界守夜。`,
  },
  {
    slug: "on-procrastination",
    title: "拖延症患者的自我观察报告",
    category: "musings",
    tags: ["life"],
    excerpt: "观察了自己三个月,发现拖延不是时间管理问题,是情绪问题。以及一个意外有效的笨办法。",
    views: 143,
    publishedAt: "2025-10-27T23:15:00+08:00",
    content: `拖延这件事,我研究自己三个月,得出一个朴素结论:它不是时间管理问题,是**情绪管理问题**。

拆开看,每次拖延的场景都一样:任务在脑子里被自动蒙上了一层"麻烦"的滤镜。不是怕难,是怕开头的那个动作——打开文档、新建文件、写下第一行。一旦真的开始了,滤镜瞬间失效,事情做起来甚至有点上头。

所以有效的办法都很笨:

**把开头动作缩小到五分钟以内。** 不写"完成文章初稿",写"打开文档,写一个烂开头"。烂开头谁不会写?一旦开始,惯性会接管。

**给拖延设一个"合法时段"。** 与其边刷手机边愧疚,不如明确允许自己今晚摆烂,明早九点开工。愧疚是拖延的第二道成本,免掉它,任务反而轻了。

**记录,但不复盘。** 每天记一句"今天实际干了啥"。不评价,只记录。神奇的是,光是看见"我这周其实干了不少",焦虑就小了一半。

这份报告本身,就是用这个办法写完的——拖了三周,今天打开文档写了个烂开头。`,
  },
  {
    slug: "subway-readers",
    title: "地铁上的读书人",
    category: "reading",
    tags: ["reading-notes", "life"],
    excerpt: "早高峰的地铁是一本摊开的社会学。我偷偷统计了一个月,车厢里都在读什么。",
    views: 57,
    publishedAt: "2026-04-18T08:50:00+08:00",
    content: `早高峰的地铁是一本摊开的书——字面意义上的。我做了一个月的非正式统计,记录车厢里读书的人(只数纸质书和电子墨水屏,亮着八卦首页的手机不算)。

结果比想象中乐观:工作日早高峰,平均每节车厢 2.7 个读书人。

按出现频率排:网络小说(封面即广告,无需统计技巧)、考研考公教辅、东野圭吾、余华、《毛选》。有一次见到一个人捧着竖排繁体的《史记》,挤在扶手边纹丝不动,像站在自己的书房里。

我最喜欢观察的是**读书人的站姿**。一只手拉吊环,一只手举书,车一晃,书跟着画弧线,眼睛却咬住那行字不放。那是这座城市里最便宜的专注。

四月二十三号世界读书日那天,地铁里搞了"读书车厢"活动,贴了满墙的金句。那天我数了数:读书人反而比平时少了一个。

书不在墙上,在人手上。`,
  },
  {
    slug: "rainy-day-playlist",
    title: "雨天的耳机歌单",
    category: "musings",
    tags: ["life"],
    excerpt: "不是所有歌都配得上雨天。私藏的雨天限定歌单,按雨势从小到大排列。",
    views: 42,
    publishedAt: "2026-07-02T19:30:00+08:00",
    content: `不是所有歌都配得上雨天。有些歌在晴天听是锦上添花,在雨天听是对味,反过来就是事故。

我的雨天歌单按雨势排列:

**毛毛雨**(适合通勤):City pop 是毛毛雨的原配。竹内玛莉亚、山下达郎,雨点敲伞,贝斯敲心。

**中雨**(适合咖啡馆靠窗位):爵士。Bill Evans 的《Peace Piece》,钢琴像雨点落在不同的窗沿,谁也不急。

**大雨**(适合宅家):后摇。God Is An Astronaut,雨声和白噪音在同一个频段,音乐负责雷声。

**暴雨**(适合什么都不干):柴可夫斯基《六月船歌》。别问,问就是暴雨天心里反而要起风浪,大编制交响乐才压得住。

雨天听歌的禁忌也有一条:**别听和你当前心情同频又比你惨的歌**。雨天的情绪本来就满,同频不如错峰。

欢迎在评论区交换你的雨天限定。`,
  },
];

const PROJECTS = [
  {
    title: "person-web",
    description: "这个博客本身。Next.js 14 App Router + Prisma + SQLite,纸墨双态主题,内容种子驱动的生成式印章身份,滚动动画全部由原生 CSS scroll timeline 实现。",
    tags: ["Next.js", "Prisma", "Tailwind"],
    link: "/u/huangshiqi",
    repo: "https://github.com/huangshiqi/person-web",
    sortOrder: 1,
  },
  {
    title: "gooey-nav",
    description: "液态粘滞导航动画实验:SVG filter 的 goo 效果 + FLIP,导航项切换时像水滴一样融合。支持触屏,尊重 reduced-motion。",
    tags: ["SVG", "动画"],
    repo: "https://github.com/huangshiqi/gooey-nav",
    sortOrder: 2,
  },
  {
    title: "mini-md",
    description: "两百行的极简 Markdown 编辑器。工具栏、实时预览、本地自动存草稿,给不想装 IDE 的写作场景。所谓所见即所得派与纯文本派的和解之作。",
    tags: ["JavaScript", "编辑器"],
    repo: "https://github.com/huangshiqi/mini-md",
    sortOrder: 3,
  },
  {
    title: "weather-mcp",
    description: "给 Claude 用的天气查询 MCP server。练手项目,顺便把中国城市的历史天气接口整理了一遍。",
    tags: ["MCP", "TypeScript"],
    repo: "https://github.com/huangshiqi/weather-mcp",
    sortOrder: 4,
  },
];

const NOTES = [
  { content: "博客的音乐播放器终于接上 API 了,以后换歌单不用改代码。给自己点个赞。", mood: "开心", likes: 3, createdAt: "2026-08-20T22:30:00+08:00" },
  { content: "凌晨三点改完最后一个 bug,关掉 IDE 的那一刻,窗外的鸟叫了。", mood: "疲惫", likes: 5, createdAt: "2026-08-11T03:12:00+08:00" },
  { content: "路过大学门口的煎饼摊,还是三块钱一个,老板娘还记得我不要香菜。", mood: "温暖", likes: 8, createdAt: "2026-07-28T08:20:00+08:00" },
  { content: "把印章动画调顺了,hover 的一瞬间真的很像盖章。做律师函都没有这么有仪式感。", mood: "得意", likes: 2, createdAt: "2026-07-15T21:05:00+08:00" },
  { content: "台风天居家办公,猫占了我的键盘,于是今天的产出全靠它踩出来的乱码。", mood: "无奈", likes: 6, createdAt: "2026-07-09T14:40:00+08:00" },
  { content: "开始学手冲咖啡。第一杯苦得像中药,第二杯忘了放粉,第三杯是白开水。科学告诉我还有第四杯。", mood: "自嘲", likes: 4, createdAt: "2026-06-30T10:15:00+08:00" },
];

const FRIENDS = [
  { name: "阿禾的小站", url: "https://ahhe.dev", description: "在前端与摄影之间反复横跳", sortOrder: 1 },
  { name: "MomoTalk", url: "https://momo.talk", description: "产品和生活的观察笔记", sortOrder: 2 },
  { name: "老麦的实验室", url: "https://blog.laimlab.cn", description: "嵌入式、无线电与旧收音机修复", sortOrder: 3 },
  { name: "南屿", url: "https://nanyu.top", description: "写代码,也写小说", sortOrder: 4 },
  { name: "拾光志", url: "https://shiguang.world", description: "胶片摄影与城市漫游", sortOrder: 5 },
];

const TRACKS = [
  { title: "夜车 Night Drive", artist: "城市漫游者", album: "环线", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3", duration: 305, sortOrder: 1 },
  { title: "Paper Moon", artist: "Luna Lee", album: "Midnight Diary", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3", duration: 268, sortOrder: 2 },
  { title: "雨落屋檐", artist: "声音图书馆", album: "白噪音合集 Vol.2", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3", duration: 342, sortOrder: 3 },
  { title: "Static Waves", artist: "North Signal", album: "Analog Hearts", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3", duration: 287, sortOrder: 4 },
  { title: "晚风信", artist: "邮差", album: "信件与风", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3", duration: 251, sortOrder: 5 },
];

const PHOTOS = [
  { src: "https://picsum.photos/seed/riverside-dusk/1200/800", alt: "江边的日落", caption: "晚风把云吹成了橘子味", month: "2026-07", sortOrder: 1 },
  { src: "https://picsum.photos/seed/alley-cat/1200/800", alt: "巷口的猫", caption: "它看我的眼神像在收保护费", month: "2026-06", sortOrder: 2 },
  { src: "https://picsum.photos/seed/desk-corner/1200/800", alt: "书桌一角", caption: "深夜工位,咖啡与代码齐飞", month: "2026-05", sortOrder: 3 },
  { src: "https://picsum.photos/seed/airport-window/1200/800", alt: "机场的窗", caption: "出发永远比抵达让人兴奋", month: "2026-04", sortOrder: 4 },
  { src: "https://picsum.photos/seed/street-after-rain/1200/800", alt: "雨后的街道", caption: "整条街都在反光", month: "2026-03", sortOrder: 5 },
  { src: "https://picsum.photos/seed/cvs-midnight/1200/800", alt: "深夜便利店", caption: "替这个世界守夜的地方", month: "2026-02", sortOrder: 6 },
];

/* 评论:postId 在运行时按 slug 解析;replyTo 用昵称引用 */
const COMMENTS = [
  { post: "generative-identity-seal", nickname: "Momo", email: "momo@seedmail.net", content: "印章的设计思路太妙了,请问经纬线的参数是怎么从种子派生的?", isApproved: true, createdAt: "2025-12-20T10:22:00+08:00" },
  { post: "generative-identity-seal", nickname: "站长", email: "hi@huangshiqi.dev", content: "看源码:fnv1a 哈希之后按纹样维度取模,细节都写在 living-seal.tsx 的注释里。", isApproved: true, createdAt: "2025-12-20T12:40:00+08:00", replyTo: "Momo" },
  { post: "hello-world-again", nickname: "Nora", email: "nora@moonmail.net", content: "欢迎回来!RSS 已订阅,期待更新。", isApproved: true, createdAt: "2025-04-13T09:05:00+08:00" },
  { post: "app-router-migration-pitfalls", nickname: "小徐", email: "xu@devmail.cc", content: "第七个坑我也踩过,报错信息完全不相关,查了一晚上,看到这里会心一笑。", isApproved: true, createdAt: "2025-08-04T20:18:00+08:00" },
  { post: "app-router-migration-pitfalls", nickname: "路人", email: "passerby@mail.com", content: "写得不错,收藏了。", isApproved: false, createdAt: "2026-08-26T15:33:00+08:00" },
  { post: "rainy-day-playlist", nickname: "阿茶", email: "cha@teatime.fm", content: "歌单求整理成网易云分享!毛毛雨那段完全同意。", isApproved: false, createdAt: "2026-08-27T21:47:00+08:00" },
];

/* ============================================================
 * 执行
 * ============================================================ */

async function main() {
  const cleanOnly = process.argv.includes("--clean");

  if (cleanOnly) {
    await clean();
    return;
  }

  const userArg = process.argv.find((a) => a.startsWith("--user="));
  const user = userArg
    ? await prisma.user.findUnique({ where: { username: userArg.slice(7) } })
    : await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!user) {
    console.error("✗ 找不到任何用户,请先在后台注册/创建站点用户。");
    process.exit(1);
  }
  if (manifest.touched[user.id]) {
    console.log(`✓ 演示内容已存在(user: ${user.username}),跳过。清理请执行: node prisma/seed-demo.mjs --clean`);
    return;
  }

  console.log(`→ 为用户 ${user.username}(${user.name})灌入演示内容…`);

  /* 分类(生活可能已存在,按名称查找兜底) */
  const categories = {};
  for (const c of CATEGORIES) {
    const row = await prisma.category.upsert({
      where: { userId_slug: { userId: user.id, slug: c.slug } },
      update: {},
      create: { ...c, userId: user.id },
    });
    categories[c.slug] = row;
    if (!manifest.categories.includes(row.id)) manifest.categories.push(row.id);
  }
  const life =
    (await prisma.category.findFirst({ where: { userId: user.id, name: "生活" } })) ??
    (await prisma.category.create({ data: { slug: "life", name: "生活", userId: user.id } }));
  if (!manifest.categories.includes(life.id)) manifest.categories.push(life.id);
  categories.life = life;

  /* 标签 */
  const tags = {};
  for (const t of TAGS) {
    const row = await prisma.tag.upsert({
      where: { userId_slug: { userId: user.id, slug: t.slug } },
      update: {},
      create: { ...t, userId: user.id },
    });
    tags[t.slug] = row;
    if (!manifest.tags.includes(row.id)) manifest.tags.push(row.id);
  }

  /* 文章 + 杂谈 */
  const postsBySlug = {};
  for (const p of [...POSTS.map((x) => ({ ...x, type: "POST" })), ...ESSAYS.map((x) => ({ ...x, type: "ESSAY" }))]) {
    const row = await prisma.post.upsert({
      where: { authorId_slug: { authorId: user.id, slug: p.slug } },
      update: {},
      create: {
        title: p.title,
        slug: p.slug,
        excerpt: p.excerpt,
        content: p.content,
        type: p.type,
        status: "PUBLISHED",
        views: p.views,
        categoryId: categories[p.category].id,
        authorId: user.id,
        publishedAt: new Date(p.publishedAt),
        createdAt: new Date(p.publishedAt),
      },
    });
    postsBySlug[p.slug] = row;
    if (!manifest.posts.includes(row.id)) manifest.posts.push(row.id);
    for (const t of p.tags) {
      const pt = await prisma.postTag.upsert({
        where: { postId_tagId: { postId: row.id, tagId: tags[t].id } },
        update: {},
        create: { postId: row.id, tagId: tags[t].id },
      });
      const key = `${pt.postId}:${pt.tagId}`;
      if (!manifest.postTags.includes(key)) manifest.postTags.push(key);
    }
  }

  /* 项目 */
  for (const pj of PROJECTS) {
    const row = await prisma.project.create({
      data: { ...pj, tags: JSON.stringify(pj.tags), userId: user.id },
    });
    manifest.projects.push(row.id);
  }

  /* 说说 */
  for (const n of NOTES) {
    const row = await prisma.note.create({
      data: { content: n.content, mood: n.mood, likes: n.likes, createdAt: new Date(n.createdAt), userId: user.id },
    });
    manifest.notes.push(row.id);
  }

  /* 友链 */
  for (const f of FRIENDS) {
    const row = await prisma.friend.create({ data: { ...f, userId: user.id } });
    manifest.friends.push(row.id);
  }

  /* 音乐 */
  for (const t of TRACKS) {
    const row = await prisma.track.create({
      data: {
        title: t.title,
        artist: t.artist,
        album: t.album,
        cover: `https://picsum.photos/seed/track-${t.sortOrder}/600/600`,
        src: t.src,
        sourceType: "url",
        duration: t.duration,
        sortOrder: t.sortOrder,
        userId: user.id,
      },
    });
    manifest.tracks.push(row.id);
  }

  /* 照片 */
  for (const p of PHOTOS) {
    const row = await prisma.photo.create({ data: { ...p, userId: user.id } });
    manifest.photos.push(row.id);
  }

  /* 评论(含一层回复) */
  const commentIds = {};
  for (const c of COMMENTS) {
    const row = await prisma.comment.create({
      data: {
        postId: postsBySlug[c.post].id,
        nickname: c.nickname,
        email: c.email,
        content: c.content,
        isApproved: c.isApproved,
        createdAt: new Date(c.createdAt),
        parentId: c.replyTo ? commentIds[c.replyTo] ?? null : null,
      },
    });
    commentIds[c.nickname] = row.id;
    manifest.comments.push(row.id);
  }

  /* 站长资料补全(个人资料页可改) */
  if (!user.bio) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        bio: "写代码,也写字。记录技术、阅读与生活的边角料。",
        socialLinks: JSON.stringify({ github: "https://github.com/huangshiqi", email: "hi@huangshiqi.dev" }),
      },
    });
    manifest.touched.bio = user.id;
  }

  manifest.touched[user.id] = true;
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));

  const [postCount, essayCount] = [
    await prisma.post.count({ where: { authorId: user.id, type: "POST" } }),
    await prisma.post.count({ where: { authorId: user.id, type: "ESSAY" } }),
  ];
  console.log(`✓ 完成。当前: 文章 ${postCount} / 杂谈 ${essayCount} / 项目 ${await prisma.project.count({ where: { userId: user.id } })} / 说说 ${await prisma.note.count({ where: { userId: user.id } })} / 友链 ${await prisma.friend.count({ where: { userId: user.id } })} / 音乐 ${await prisma.track.count({ where: { userId: user.id } })} / 照片 ${await prisma.photo.count({ where: { userId: user.id } })} / 评论 ${await prisma.comment.count({ where: { post: { authorId: user.id } } })}`);
  console.log("  提示:新内容已让印章重新落款(种子 = 最新发布时间);清理演示内容: node prisma/seed-demo.mjs --clean");
}

async function clean() {
  if (!existsSync(MANIFEST)) {
    console.log("没有找到 demo-manifest.json,无需清理。");
    return;
  }
  const m = JSON.parse(readFileSync(MANIFEST, "utf8"));
  /* 评论 → PostTag→Post;Post 会被级联,但显式删更直观 */
  for (const id of m.comments) await prisma.comment.deleteMany({ where: { id } });
  for (const [postId, tagId] of m.postTags.map((s) => s.split(":"))) {
    await prisma.postTag.deleteMany({ where: { postId_tagId: { postId, tagId } } }).catch(() => {});
  }
  for (const id of m.posts) await prisma.post.deleteMany({ where: { id } });
  for (const id of m.projects) await prisma.project.deleteMany({ where: { id } });
  for (const id of m.notes) await prisma.note.deleteMany({ where: { id } });
  for (const id of m.friends) await prisma.friend.deleteMany({ where: { id } });
  for (const id of m.tracks) await prisma.track.deleteMany({ where: { id } });
  for (const id of m.photos) await prisma.photo.deleteMany({ where: { id } });
  /* 分类/标签 upsert 过可能被用户引用:仅当无关联内容时才删 */
  for (const id of m.categories) {
    const c = await prisma.category.findUnique({ where: { id }, include: { _count: { select: { posts: true } } } });
    if (c && c._count.posts === 0) await prisma.category.delete({ where: { id } }).catch(() => {});
  }
  for (const id of m.tags) {
    const t = await prisma.tag.findUnique({ where: { id }, include: { _count: { select: { posts: true } } } });
    if (t && t._count.posts === 0) await prisma.tag.delete({ where: { id } }).catch(() => {});
  }
  if (m.touched?.bio) {
    await prisma.user.update({ where: { id: m.touched.bio }, data: { bio: null, socialLinks: "{}" } }).catch(() => {});
  }
  /* 清空清单,允许对其他用户重新灌入 */
  writeFileSync(
    MANIFEST,
    JSON.stringify(
      { posts: [], categories: [], tags: [], postTags: [], projects: [], notes: [], friends: [], comments: [], tracks: [], photos: [], touched: {} },
      null,
      2
    )
  );
  console.log("✓ 演示内容已清理。");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
