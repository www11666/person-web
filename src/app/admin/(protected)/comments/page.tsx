import { AlertCircle, CheckCircle2, MessageSquare, MessagesSquare } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CommentFilterBar, CommentList } from "@/components/admin/comment-list";
import { Pagination } from "@/components/public/pagination";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "评论审核" };

const PAGE_SIZE = 20;

export default async function AdminCommentsPage({
  searchParams,
}: {
  searchParams: { status?: string; page?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const status = searchParams.status ?? "all";

  const commentScope =
    session.user.role === "ADMIN"
      ? {}
      : { post: { authorId: session.user.id } };

  const where: { isApproved?: boolean; post?: { authorId: string } } = {
    ...commentScope,
  };
  if (status === "approved") where.isApproved = true;
  else if (status === "unapproved") where.isApproved = false;

  // 阵列读数走模块全量口径（不受状态筛选影响）
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [comments, total, pendingCount, weekCount] = await Promise.all([
    prisma.comment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        nickname: true,
        content: true,
        website: true,
        isApproved: true,
        createdAt: true,
        post: { select: { title: true, slug: true } },
      },
    }),
    prisma.comment.count({ where: commentScope }),
    prisma.comment.count({ where: { ...commentScope, isApproved: false } }),
    prisma.comment.count({ where: { ...commentScope, createdAt: { gte: weekAgo } } }),
  ]);

  const stats = [
    { label: "待审核", value: pendingCount, icon: AlertCircle },
    { label: "已通过", value: total - pendingCount, icon: CheckCircle2 },
    { label: "累计评论", value: total, icon: MessageSquare },
    { label: "近 7 天", value: weekCount, icon: MessagesSquare },
  ];

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const extraParams: Record<string, string> = {};
  if (status !== "all") extraParams.status = status;

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="05"
        title="评论审核"
        sub="留言的放行、回复与清理"
        actions={<CommentFilterBar />}
      />

      {/* —— 阵列读数 —— */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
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
                <stat.icon className="h-3.5 w-3.5 text-primary/50" aria-hidden="true" />
              </div>
              <p className="text-[26px] font-semibold leading-none tracking-tight">
                <CountUp value={String(stat.value)} delay={index * 60} />
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* —— 评论列表 —— */}
      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">评论列表</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(total)} className="font-mono tabular" /> 条
          </span>
          {status !== "all" && <span className="text-xs text-muted-foreground/70">已按状态筛选</span>}
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            按创建时间倒序
          </span>
        </div>
        <CardContent className="p-5">
          {comments.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <MessageSquare className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">
                {status !== "all" ? "没有符合条件的评论" : "还没有评论，等第一位访客来说话"}
              </p>
            </div>
          ) : (
            <CommentList
              comments={comments.map((comment) => ({
                ...comment,
                createdAt: comment.createdAt.toISOString(),
              }))}
            />
          )}
        </CardContent>
      </Card>

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        basePath="/admin/comments"
        extraParams={extraParams}
      />
    </div>
  );
}
