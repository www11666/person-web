import Link from "next/link";
import { CheckCircle2, Eye, FileText, PenLine, Plus } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { PostFilterBar } from "@/components/admin/post-filter-bar";
import { PostActions } from "@/components/admin/post-actions";
import { Pagination } from "@/components/public/pagination";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "杂谈管理" };

const PAGE_SIZE = 10;

export default async function AdminEssaysPage({
  searchParams: queryParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; status?: string }>;
}) {
  const searchParams = await queryParams;
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const keyword = searchParams.search?.trim() ?? "";
  const status = searchParams.status ?? "";

  const authorScope =
    { authorId: session.user.id };

  const where: Record<string, unknown> = { type: "ESSAY", ...authorScope };
  if (status === "DRAFT" || status === "PUBLISHED") where.status = status;
  if (keyword) where.OR = [{ title: { contains: keyword } }, { content: { contains: keyword } }];

  // 阵列读数走模块全量口径（不受筛选影响），与列表查询并行一趟取回
  const moduleWhere = { type: "ESSAY", ...authorScope };
  const [essays, total, allCount, publishedCount, viewAgg] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        views: true,
        publishedAt: true,
        updatedAt: true,
        category: { select: { name: true } },
        tags: { select: { tag: { select: { name: true } } } },
      },
    }),
    prisma.post.count({ where }),
    prisma.post.count({ where: moduleWhere }),
    prisma.post.count({ where: { ...moduleWhere, status: "PUBLISHED" } }),
    prisma.post.aggregate({ where: moduleWhere, _sum: { views: true } }),
  ]);

  const stats = [
    { label: "杂谈总数", value: allCount, icon: FileText },
    { label: "已发布", value: publishedCount, icon: CheckCircle2 },
    { label: "草稿", value: allCount - publishedCount, icon: PenLine },
    { label: "总浏览量", value: viewAgg._sum.views ?? 0, icon: Eye },
  ];

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const extraParams: Record<string, string> = {};
  if (keyword) extraParams.search = keyword;
  if (status) extraParams.status = status;
  const filtered = Boolean(keyword || status);

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="02"
        title="杂谈管理"
        sub="杂谈的撰写、发布与归档"
        actions={
          <Link href="/admin/essays/new">
            <Button className="press">
              <Plus className="h-4 w-4" aria-hidden="true" />
              新建杂谈
            </Button>
          </Link>
        }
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

      <PostFilterBar basePath="/admin/essays" />

      {/* —— 杂谈列表 —— */}
      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">杂谈列表</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(total)} className="font-mono tabular" /> 条
          </span>
          {filtered && <span className="text-xs text-muted-foreground/70">已按条件筛选</span>}
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            按更新时间倒序
          </span>
        </div>
        {essays.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <FileText className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              {filtered ? "没有符合条件的杂谈，换个关键词试试" : "还没有杂谈，第一篇从这里开始"}
            </p>
            {!filtered && (
              <Link
                href="/admin/essays/new"
                className="underline-accent text-sm text-primary transition-colors hover:text-primary/80"
              >
                新建第一篇杂谈
              </Link>
            )}
          </CardContent>
        ) : (
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>标题</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>分类</TableHead>
                  <TableHead>标签</TableHead>
                  <TableHead>浏览量</TableHead>
                  <TableHead>发布时间</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {essays.map((essay, index) => (
                  <TableRow
                    key={essay.id}
                    className="console-row ink-rise"
                    style={{ "--rise-i": index } as React.CSSProperties}
                  >
                    <TableCell className="max-w-[260px] truncate font-medium">
                      {essay.title}
                    </TableCell>
                    <TableCell>
                      <Badge variant={essay.status === "PUBLISHED" ? "success" : "secondary"}>
                        {essay.status === "PUBLISHED" ? "已发布" : "草稿"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{essay.category.name}</TableCell>
                    <TableCell className="max-w-[160px] truncate text-muted-foreground">
                      {essay.tags.length > 0
                        ? essay.tags.map(({ tag }) => tag.name).join("、")
                        : "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular">
                      <span
                        className={
                          essay.views > 0 ? "text-foreground/85" : "text-muted-foreground/45"
                        }
                      >
                        {essay.views}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(essay.publishedAt)}
                    </TableCell>
                    <TableCell>
                      <PostActions
                        id={essay.id}
                        slug={essay.slug}
                        title={essay.title}
                        basePath="/admin/essays"
                        previewPath="/essay"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        )}
      </Card>

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        basePath="/admin/essays"
        extraParams={extraParams}
      />
    </div>
  );
}
