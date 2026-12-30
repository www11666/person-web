import Link from "next/link";
import dayjs from "dayjs";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { ArrowRight, ArrowUpRight, FileText, FolderGit2, ImagePlus, MessageSquare, PenLine, StickyNote, Target, UserRound, Wallpaper } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const createLinks = [
  { href: "/admin/essays/new", label: "写杂谈", icon: PenLine },
  { href: "/admin/notes/new", label: "发说说", icon: StickyNote },
  { href: "/admin/projects/new", label: "添加项目", icon: FolderGit2 },
  { href: "/admin/photos/new", label: "上传照片", icon: ImagePlus },
];

const panel = "min-w-0 rounded-xl border border-border bg-card";
const action = "inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function editHref(item: { id: string; type: string }) {
  return "/admin/" + (item.type === "ESSAY" ? "essays" : "posts") + "/" + item.id + "/edit";
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const authorScope = { authorId: session.user.id };
  const ownerScope = { userId: session.user.id };
  const today = dayjs().startOf("day");
  const days = Array.from({ length: 30 }, (_, i) => today.subtract(29 - i, "day"));
  const postFields = { id: true, title: true, type: true, status: true, updatedAt: true } as const;

  const [totals, views, comments, goals, categories, activity, recent, drafts] = await Promise.all([
    prisma.post.groupBy({ by: ["type", "status"], where: authorScope, _count: { _all: true } }),
    prisma.post.aggregate({ where: authorScope, _sum: { views: true } }),
    prisma.comment.count({ where: { isApproved: false, post: { ...authorScope, deletedAt: null } } }),
    prisma.goal.count({ where: { ...ownerScope, done: false } }),
    prisma.category.findMany({
      where: ownerScope,
      select: { id: true, name: true, _count: { select: { posts: { where: { ...authorScope, deletedAt: null } } } } },

    }),
    prisma.post.findMany({
      where: { ...authorScope, updatedAt: { gte: days[0].toDate() } },
      select: { updatedAt: true },
    }),
    prisma.post.findMany({ where: authorScope, orderBy: { updatedAt: "desc" }, take: 5, select: postFields }),
    prisma.post.findMany({
      where: { ...authorScope, status: "DRAFT" },
      orderBy: { updatedAt: "desc" },
      take: 4,
      select: postFields,
    }),
  ]);

  const published = totals.filter(item => item.status === "PUBLISHED").reduce((sum, item) => sum + item._count._all, 0);
  const draftCount = totals.filter(item => item.status === "DRAFT").reduce((sum, item) => sum + item._count._all, 0);
  const updatesByDay = new Map<string, number>();
  for (const { updatedAt } of activity) {
    const date = dayjs(updatedAt).format("YYYY-MM-DD");
    updatesByDay.set(date, (updatesByDay.get(date) ?? 0) + 1);
  }
  const counts = days.map(day => updatesByDay.get(day.format("YYYY-MM-DD")) ?? 0);
  const max = Math.max(1, ...counts);

  const tasks = [
    { href: "/admin/comments", label: "待审评论", count: comments, icon: MessageSquare },
    { href: "/admin/goals", label: "进行中目标", count: goals, icon: Target },
  ];
  const siteLinks = [
    { href: "/admin/profile", label: "个人资料", icon: UserRound },
    { href: "/admin/projects", label: "展示项目", icon: FolderGit2 },
    { href: "/admin/wallpapers", label: "壁纸背景", icon: Wallpaper },
  ];
  const statistics = [
    { label: "已发布", value: published },
    { label: "草稿", value: draftCount },
    { label: "累计浏览", value: views._sum.views ?? 0 },
  ];

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <header className="relative isolate overflow-hidden rounded-2xl border border-border bg-card px-5 py-6 sm:px-7">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_100%_0%,rgb(110_155_231/0.18),transparent_65%)]" aria-hidden="true" />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">我的工作台</h1>
            <p className="mt-2 text-sm text-muted-foreground">管理文章、草稿和个人展示。</p>
          </div>
          <Link href="/admin/posts/new" className={action + " bg-primary px-4 text-primary-foreground hover:bg-primary/90"}>
            <PenLine size={16} aria-hidden /> 写文章
          </Link>
        </div>
        <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-4">
          {createLinks.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={action + " border border-border hover:bg-accent"}>
              <Icon size={16} aria-hidden className="text-primary" /> {label}
            </Link>
          ))}
        </div>
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <section className={panel} aria-labelledby="workspace-drafts">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <h2 id="workspace-drafts" className="text-base font-semibold">继续编辑 <span className="ml-1 text-sm font-normal tabular-nums text-muted-foreground">{draftCount} 篇草稿</span></h2>
            <div className="flex flex-wrap gap-x-3 gap-y-2 text-xs text-primary">
              <Link className="hover:underline" href="/admin/posts?status=DRAFT">文章草稿</Link>
              <Link className="hover:underline" href="/admin/essays?status=DRAFT">杂谈草稿</Link>
            </div>
          </div>
          {drafts.length > 0 ? (
            <ul className="divide-y divide-border">
              {drafts.map(draft => (
                <li key={draft.id}>
                  <Link href={editHref(draft)} className="group flex min-h-16 items-center gap-3 px-5 py-3 transition-colors hover:bg-accent/60">
                    <FileText size={16} className="shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-medium">{draft.title}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">{draft.type === "ESSAY" ? "杂谈" : "文章"} · {formatDate(draft.updatedAt)}</span>
                    </span>
                    <ArrowRight size={16} className="shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-8 text-sm text-muted-foreground">暂无待续写的草稿。</p>}
        </section>

        <section className={panel} aria-labelledby="workspace-tasks">
          <h2 id="workspace-tasks" className="border-b border-border px-5 py-4 text-base font-semibold">待处理</h2>
          <ul className="divide-y divide-border">
            {tasks.map(({ href, label, count, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-12 items-center gap-3 px-5 text-sm transition-colors hover:bg-accent/60">
                  <Icon size={16} className="text-muted-foreground" aria-hidden /> {label}
                  <span className="ml-auto tabular-nums text-primary">{count}</span>
                  <ArrowUpRight size={14} className="text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className={panel} aria-labelledby="workspace-recent">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 id="workspace-recent" className="text-base font-semibold">最近更新</h2>
            <Link href="/admin/posts" className="text-xs text-primary hover:underline">管理文章</Link>
          </div>
          {recent.length ? (
            <ul className="divide-y divide-border">
              {recent.map(item => (
                <li key={item.id}>
                  <Link href={editHref(item)} className="flex min-h-14 items-center gap-3 px-5 py-2.5 transition-colors hover:bg-accent/60">
                    <span className="min-w-0 flex-1 break-words text-sm">
                      {item.title}
                      <span className="mt-1 block text-xs text-muted-foreground">{item.type === "ESSAY" ? "杂谈" : "文章"} · {formatDate(item.updatedAt)}</span>
                    </span>
                    <Badge variant={item.status === "PUBLISHED" ? "success" : "secondary"} className="shrink-0">
                      {item.status === "PUBLISHED" ? "已发布" : "草稿"}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-8 text-sm text-muted-foreground">暂无更新记录。</p>}
        </section>

        <section className={panel} aria-labelledby="workspace-site">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 id="workspace-site" className="text-base font-semibold">个人展示</h2>
            <Link href={"/u/" + session.user.username} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">查看前台 <ArrowUpRight size={14} aria-hidden /></Link>
          </div>
          <ul className="divide-y divide-border">
            {siteLinks.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-12 items-center gap-3 px-5 text-sm transition-colors hover:bg-accent/60">
                  <Icon size={16} className="text-muted-foreground" aria-hidden /> {label}
                  <ArrowRight size={14} className="ml-auto text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={panel + " overflow-hidden"} aria-labelledby="workspace-stats">
        <h2 id="workspace-stats" className="border-b border-border px-5 py-4 text-base font-semibold">内容概览</h2>
        <dl className="grid grid-cols-3 divide-x divide-border border-b border-border">
          {statistics.map(({ label, value }) => (
            <div key={label} className="min-w-0 p-3 sm:p-5">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 break-words text-xl font-semibold tabular-nums sm:text-2xl">{value.toLocaleString("zh-CN")}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,0.55fr)]">
          <figure className="min-w-0">
            <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-medium">
              近 30 天内容更新 <span className="text-xs font-normal text-muted-foreground">{activity.length} 篇内容</span>
            </figcaption>
            <div className="mt-3 grid h-16 grid-cols-[repeat(30,minmax(0,1fr))] items-end gap-[2px]" role="img" aria-label={counts.map((count, i) => days[i].format("M.D") + " 更新 " + count + " 篇").join("，")}>
              {counts.map((count, i) => (
                <span key={i} title={days[i].format("M.D") + " · " + count + " 篇"} className={count ? "rounded-sm bg-primary/75" : "rounded-sm bg-muted-foreground/25"} style={{ height: count ? Math.max(10, count / max * 100) + "%" : "3px" }} />
              ))}
            </div>
            <div className="mt-2 flex justify-between text-xs tabular-nums text-muted-foreground" aria-hidden>
              <span>{days[0].format("M.D")}</span><span>{today.format("M.D")}</span>
            </div>
          </figure>
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium">常用分类</h3>
              <Link href="/admin/categories" className="text-xs text-primary hover:underline">管理分类</Link>
            </div>
            {categories.length ? (
              <ul className="mt-2 space-y-2 text-sm">
                {categories.sort((a, b) => b._count.posts - a._count.posts).slice(0, 5).map(category => (
                  <li key={category.id} className="flex justify-between gap-3 text-muted-foreground">
                    <span className="min-w-0 break-words">{category.name}</span>
                    <span className="shrink-0 tabular-nums">{category._count.posts} 篇</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-muted-foreground">暂无分类</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
