import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CommentFilterBar, CommentList } from "@/components/admin/comment-list";
import { Pagination } from "@/components/public/pagination";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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

  const [comments, total] = await Promise.all([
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
    prisma.comment.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const extraParams: Record<string, string> = {};
  if (status !== "all") extraParams.status = status;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">评论审核</h1>
        <CommentFilterBar />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>评论列表（共 {total} 条）</CardTitle>
        </CardHeader>
        <CardContent>
          {comments.length === 0 ? (
            <p className="py-12 text-center text-muted-foreground">没有符合条件的评论</p>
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
