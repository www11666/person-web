import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  FileText,
  ImagePlus,
  MessageSquare,
  Music,
  PenLine,
  Target,
} from "lucide-react";
import dayjs from "dayjs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";

/** 仪表盘 — 群青指令台主屏：统计 / 创作节律 / 分类构成 / 快捷指令 / 待办 / 最近更新 */
export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const isAdmin = session.user.role === "ADMIN";
  const authorScope = isAdmin ? {} : { authorId: session.user.id };
  const userScope = isAdmin ? {} : { userId: session.user.id };
  const pendingCommentScope = isAdmin ? {} : { post: { authorId: session.user.id } };

  const activityStart = dayjs().subtract(29, "day").startOf("day");

  const [
    postCount,
    publishedCount,
    totalViews,
    pendingComments,
    activeGoals,
    topCategories,
    activitySource,
    recentPosts,
  ] = await Promise.all([
    prisma.post.count({ where: { ...authorScope } }),
    prisma.post.count({ where: { status: "PUBLISHED", ...authorScope } }),
    prisma.post.aggregate({ where: { ...authorScope }, _sum: { views: true } }),
    prisma.comment.count({ where: { isApproved: false, ...pendingCommentScope } }),
    prisma.goal.count({ where: { done: false, ...userScope } }),
    prisma.category.findMany({
      where: { ...userScope },
      // userId 进查询：管理员跨用户聚合时 name/slug 都可能撞，key 需要真正唯一的锚
      select: { userId: true, name: true, slug: true, _count: { select: { posts: true } } },
      orderBy: { posts: { _count: "desc" } },
      take: 5,
    }),
    // 节律图只看 30 天窗口，把下限压进 where 避免全表拉取
    prisma.post.findMany({
      where: { ...authorScope, updatedAt: { gte: activityStart.toDate() } },
      select: { updatedAt: true },
    }),
    prisma.post.findMany({
      where: { ...authorScope },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: {
        id: true,
        title: true,
        status: true,
        views: true,
        updatedAt: true,
        category: { select: { name: true } },
      },
    }),
  ]);

  const draftCount = postCount - publishedCount;
  const totalPostCount = totalViews._sum.views ?? 0;

  // —— 创作节律：近 30 天每日内容更新次数（真实 updatedAt 落桶，单趟计数）——
  const activityDays = Array.from({ length: 30 }, (_, i) =>
    dayjs().subtract(29 - i, "day")
  );
  const activityBuckets = new Map<string, number>();
  for (const row of activitySource) {
    const key = dayjs(row.updatedAt).format("YYYY-MM-DD");
    activityBuckets.set(key, (activityBuckets.get(key) ?? 0) + 1);
  }
  const activityCounts = activityDays.map(
    (day) => activityBuckets.get(day.format("YYYY-MM-DD")) ?? 0
  );
  const activityMax = Math.max(1, ...activityCounts);
  const activityTotal = activityCounts.reduce((sum, n) => sum + n, 0);

  const stats = [
    { label: "文章总数", value: postCount, icon: FileText },
    { label: "已发布", value: publishedCount, icon: CheckCircle2 },
    { label: "草稿", value: draftCount, icon: PenLine },
    { label: "总浏览量", value: totalPostCount, icon: Eye },
    { label: "待审评论", value: pendingComments, icon: MessageSquare },
    { label: "进行中目标", value: activeGoals, icon: Target },
  ];

  const quickActions = [
    { href: "/admin/posts/new", label: "写文章", icon: PenLine, code: "A1" },
    { href: "/admin/comments", label: "审评论", icon: MessageSquare, code: "A2" },
    { href: "/admin/photos/new", label: "传照片", icon: ImagePlus, code: "A3" },
    { href: "/admin/tracks/new", label: "加音乐", icon: Music, code: "A4" },
  ];

  const categoryMax = Math.max(1, ...topCategories.map((c) => c._count.posts));
  // 管理员视图跨用户聚合时可能出现同名分类：重名补 slug，slug 也撞就追加序号
  const nameCounts = new Map<string, number>();
  for (const c of topCategories) nameCounts.set(c.name, (nameCounts.get(c.name) ?? 0) + 1);
  const slugSeen = new Map<string, number>();
  const categoryLabels = topCategories.map((c) => {
    if ((nameCounts.get(c.name) ?? 0) <= 1) return c.name;
    const n = (slugSeen.get(c.slug) ?? 0) + 1;
    slugSeen.set(c.slug, n);
    return n > 1 ? `${c.name} /${c.slug}#${n}` : `${c.name} /${c.slug}`;
  });

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="00"
        title="仪表盘"
        sub="站点运行总览"
        actions={
          <Link href="/admin/posts/new">
            <Button className="press">
              <PenLine className="h-4 w-4" aria-hidden="true" />
              写文章
            </Button>
          </Link>
        }
      />

      {/* —— 统计阵列 —— */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((stat, index) => (
          <Card
            key={stat.label}
            className="hud-panel ink-rise relative"
            style={{ "--rise-i": index } as React.CSSProperties}
          >
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
                  {stat.label}
                </span>
                <stat.icon
                  className="h-3.5 w-3.5 text-primary/50"
                  aria-hidden="true"
                />
              </div>
              <p className="text-[26px] font-semibold leading-none tracking-tight">
                <CountUp value={String(stat.value)} delay={index * 60} />
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* —— 创作节律 + 分类构成 —— */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="hud-panel relative lg:col-span-3">
          <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
            <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
            <h2 className="font-display text-base font-semibold">创作节律</h2>
            <span className="text-xs text-muted-foreground">近 30 天内容更新</span>
            <span className="ml-auto font-mono text-xs tabular text-muted-foreground">
              {activityTotal} 次
            </span>
          </div>
          <CardContent className="p-5">
            {activityTotal === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                近 30 天暂无更新，去写点什么吧
              </p>
            ) : (
              <figure className="flex flex-col gap-3">
                <div className="flex h-24 items-stretch gap-[3px]">
                  {activityCounts.map((count, i) => {
                    const ratio = Math.round((count / activityMax) * 100);
                    const label = `${activityDays[i].month() + 1}月${activityDays[i].date()}日 · ${count} 次更新`;
                    return (
                      <div
                        key={i}
                        className="group relative flex h-full flex-1 items-end"
                        tabIndex={0}
                      >
                        <div
                          className="console-bar w-full"
                          role="img"
                          aria-label={label}
                          style={
                            {
                              height: `${count === 0 ? 4 : Math.max(14, ratio)}%`,
                              background:
                                count === 0
                                  ? "rgb(var(--muted-foreground) / 0.18)"
                                  : `hsl(228 84% ${68 - ratio * 0.16}% / ${Math.min(0.95, 0.45 + ratio * 0.005)})`,
                              "--rise-i": i,
                            } as React.CSSProperties
                          }
                        />
                        <span className="console-tip" aria-hidden="true">
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <figcaption className="flex justify-between font-mono text-[10px] tracking-wider text-muted-foreground/60">
                  <span>{activityDays[0].format("M.D")}</span>
                  <span>每日更新次数</span>
                  <span>{activityDays[29].format("M.D")}</span>
                </figcaption>
              </figure>
            )}
          </CardContent>
        </Card>

        <Card className="hud-panel relative lg:col-span-2">
          <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
            <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">02</span>
            <h2 className="font-display text-base font-semibold">分类构成</h2>
            <span className="text-xs text-muted-foreground">文章数 Top 5</span>
            <Link
              href="/admin/categories"
              className="ml-auto shrink-0 text-xs text-muted-foreground transition-colors hover:text-primary"
            >
              管理
            </Link>
          </div>
          <CardContent className="flex flex-col gap-4 p-5">
            {topCategories.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                暂无分类，先到分类管理建一个
              </p>
            ) : (
              topCategories.map((category, index) => (
                <div key={`${category.userId}:${category.slug}`} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate">{categoryLabels[index]}</span>
                    <span className="shrink-0 font-mono text-xs tabular text-muted-foreground">
                      {category._count.posts} 篇
                    </span>
                  </div>
                  <div className="h-1 bg-muted">
                    <div
                      className="console-fill h-full bg-primary/80"
                      style={
                        {
                          width: `${(category._count.posts / categoryMax) * 100}%`,
                          "--rise-i": index,
                        } as React.CSSProperties
                      }
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* —— 快捷指令 + 待办 —— */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="hud-panel relative lg:col-span-3">
          <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
            <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">03</span>
            <h2 className="font-display text-base font-semibold">快捷指令</h2>
            <span className="text-xs text-muted-foreground">高频操作直达</span>
            <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
              ⌘K 呼出全部
            </span>
          </div>
          <CardContent className="grid grid-cols-2 gap-3 p-5 xl:grid-cols-4">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="group relative flex flex-col gap-8 border border-border bg-card/60 p-4 transition-colors hover:border-primary/40"
              >
                <action.icon
                  className="h-5 w-5 text-primary/70 transition-colors group-hover:text-primary"
                  aria-hidden="true"
                />
                <span className="flex items-center justify-between">
                  <span className="text-sm text-foreground/90">{action.label}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-muted-foreground/40 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </span>
                <span className="absolute right-3 top-3 font-mono text-[9px] tracking-widest text-muted-foreground/40">
                  {action.code}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="hud-panel relative lg:col-span-2">
          <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
            <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">04</span>
            <h2 className="font-display text-base font-semibold">待办</h2>
            <span className="text-xs text-muted-foreground">需要你处理的事</span>
          </div>
          <CardContent className="flex flex-col p-3">
            <TodoRow
              href="/admin/comments"
              label="待审评论"
              count={pendingComments}
              urgent={pendingComments > 0}
            />
            <TodoRow href="/admin/posts" label="草稿箱" count={draftCount} />
            <TodoRow href="/admin/goals" label="进行中目标" count={activeGoals} />
          </CardContent>
        </Card>
      </div>

      {/* —— 最近更新 —— */}
      <Card className="hud-panel relative">
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">05</span>
          <h2 className="font-display text-base font-semibold">最近更新</h2>
          <Link
            href="/admin/posts"
            className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
          >
            全部文章
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>标题</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>分类</TableHead>
                <TableHead className="text-right">浏览</TableHead>
                <TableHead>更新时间</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentPosts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-12 text-center text-sm text-muted-foreground"
                  >
                    暂无文章，点击右上角「写文章」开始创作
                  </TableCell>
                </TableRow>
              ) : (
                recentPosts.map((post, index) => (
                  <TableRow
                    key={post.id}
                    className="ink-rise"
                    style={{ "--rise-i": index } as React.CSSProperties}
                  >
                    <TableCell className="max-w-[260px] truncate font-medium">
                      <Link
                        href={`/admin/posts/${post.id}/edit`}
                        className="underline-accent"
                      >
                        {post.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant={post.status === "PUBLISHED" ? "success" : "secondary"}>
                        {post.status === "PUBLISHED" ? "已发布" : "草稿"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {post.category.name}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular text-muted-foreground">
                      {post.views}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(post.updatedAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/admin/posts/${post.id}/edit`}
                        className="text-sm text-primary transition-colors hover:text-primary/80"
                      >
                        编辑
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

/** 待办行：mono 计数 + 右侧箭头，有待办时点亮警示方点 */
function TodoRow({
  href,
  label,
  count,
  urgent = false,
}: {
  href: string;
  label: string;
  count: number;
  urgent?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-md px-2 py-3 transition-colors hover:bg-accent"
    >
      <span
        className={
          urgent && count > 0
            ? "h-1.5 w-1.5 animate-[pulse-dot_2.4s_ease-in-out_infinite] bg-amber-400"
            : "h-1.5 w-1.5 bg-muted-foreground/30"
        }
        aria-hidden="true"
      />
      <span className="text-sm text-foreground/90">{label}</span>
      {urgent && count > 0 && (
        <Badge variant="destructive" className="ml-1">
          待处理
        </Badge>
      )}
      <span className="ml-auto font-mono text-lg tabular text-foreground/80">
        {count}
      </span>
      <ArrowUpRight
        className="h-4 w-4 text-muted-foreground/30 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
        aria-hidden="true"
      />
    </Link>
  );
}
