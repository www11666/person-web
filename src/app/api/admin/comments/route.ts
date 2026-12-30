import type { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, requireUser, handleApiError } from "@/lib/api";

const commentSelect = {
  id: true,
  postId: true,
  parentId: true,
  nickname: true,
  website: true,
  content: true,
  isApproved: true,
  createdAt: true,
  post: { select: { title: true, slug: true } },
} as const;

/** 后台评论列表：分页 + 状态筛选（all / approved / unapproved） */
export async function GET(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const searchParams = request.nextUrl.searchParams;
    const rawPage = Number(searchParams.get("page") ?? "1");
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const pageSize = 20;
    const status = searchParams.get("status") ?? "all";

    const where: Prisma.CommentWhereInput = {
      post: { authorId: session.user.id, deletedAt: null },
    };
    if (status === "approved") where.isApproved = true;
    else if (status === "unapproved") where.isApproved = false;

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: commentSelect,
      }),
      prisma.comment.count({ where }),
    ]);

    return ok({
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      comments,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
