import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { commentSchema } from "@/lib/validators";
import { ok, fail, handleApiError, readJsonBody } from "@/lib/api";
import type { CommentItem } from "@/types";

export const dynamic = "force-dynamic";

const commentSelect = {
  id: true,
  postId: true,
  parentId: true,
  nickname: true,
  website: true,
  content: true,
  isApproved: true,
  createdAt: true,
} as const;

/** 获取文章已审核评论（两层楼中楼，不含 email） */
export async function GET(request: NextRequest) {
  try {
    const postId = request.nextUrl.searchParams.get("postId") ?? "";
    if (!postId) return fail("缺少文章 ID", 400);

    const comments = await prisma.comment.findMany({
      where: { postId, isApproved: true },
      orderBy: { createdAt: "asc" },
      select: commentSelect,
    });

    const tops: CommentItem[] = comments
      .filter((c) => !c.parentId)
      .map((t) => ({
        ...t,
        replies: comments.filter((r) => r.parentId === t.id),
      }));

    return ok(tops);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 提交评论（默认待审核） */
export async function POST(request: NextRequest) {
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = commentSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    // 校验文章存在且已发布
    const post = await prisma.post.findUnique({
      where: { id: parsed.data.postId },
      select: { id: true, status: true },
    });
    if (!post || post.status !== "PUBLISHED") return fail("文章不存在", 404);

    // 归一化 parentId 到顶层
    let parentId: string | null = parsed.data.parentId || null;
    if (parentId) {
      const parent = await prisma.comment.findUnique({
        where: { id: parentId },
        select: { parentId: true },
      });
      if (!parent) return fail("回复的评论不存在", 400);
      parentId = parent.parentId ?? parentId;
    }

    const comment = await prisma.comment.create({
      data: {
        postId: parsed.data.postId,
        parentId,
        nickname: parsed.data.nickname,
        email: parsed.data.email,
        website: parsed.data.website || null,
        content: parsed.data.content,
        isApproved: false,
      },
      select: commentSelect,
    });

    return ok(comment, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
