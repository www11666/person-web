import Link from "next/link";
import { Plus } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { PostFilterBar } from "@/components/admin/post-filter-bar";
import { PostActions } from "@/components/admin/post-actions";
import { Pagination } from "@/components/public/pagination";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const PAGE_SIZE = 10;

export default async function AdminEssaysPage({
  searchParams,
}: {
  searchParams: { page?: string; search?: string; status?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const keyword = searchParams.search?.trim() ?? "";
  const status = searchParams.status ?? "";

  const authorScope =
    session.user.role === "ADMIN" ? {} : { authorId: session.user.id };

  const where: Record<string, unknown> = { type: "ESSAY", ...authorScope };
  if (status === "DRAFT" || status === "PUBLISHED") where.status = status;
  if (keyword) where.OR = [{ title: { contains: keyword } }, { content: { contains: keyword } }];

  const [essays, total] = await Promise.all([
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
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const extraParams: Record<string, string> = {};
  if (keyword) extraParams.search = keyword;
  if (status) extraParams.status = status;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">杂谈管理</h1>
        <Link href="/admin/essays/new">
          <Button>
            <Plus className="h-4 w-4" />
            新建杂谈
          </Button>
        </Link>
      </div>

      <PostFilterBar basePath="/admin/essays" />

      <Card>
        <CardHeader>
          <CardTitle>杂谈列表（共 {total} 条）</CardTitle>
        </CardHeader>
        <CardContent>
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
              {essays.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                    没有符合条件的杂谈
                  </TableCell>
                </TableRow>
              ) : (
                essays.map((essay) => (
                  <TableRow key={essay.id}>
                    <TableCell className="max-w-[260px] truncate font-medium">
                      {essay.title}
                    </TableCell>
                    <TableCell>
                      <Badge variant={essay.status === "PUBLISHED" ? "success" : "secondary"}>
                        {essay.status === "PUBLISHED" ? "已发布" : "草稿"}
                      </Badge>
                    </TableCell>
                    <TableCell>{essay.category.name}</TableCell>
                    <TableCell>
                      {essay.tags.length > 0
                        ? essay.tags.map(({ tag }) => tag.name).join("、")
                        : "—"}
                    </TableCell>
                    <TableCell>{essay.views}</TableCell>
                    <TableCell className="text-muted-foreground">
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
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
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
