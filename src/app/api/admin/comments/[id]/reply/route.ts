import { prisma } from "@/lib/prisma";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 管理员回复（创建一条已审核评论，parentId 归一化为顶层） */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const content = String((bodyResult.data as { content?: string }).content ?? "").trim();
    if (!content) return fail("回复内容不能为空", 400);
    if (content.length > 2000) return fail("回复内容过长", 400);

    const target = await prisma.comment.findUnique({
      where: { id: params.id },
      select: { id: true, parentId: true, postId: true, post: { select: { authorId: true } } },
    });
    if (!target) return fail("评论不存在", 404);
    if (session.user.role !== "ADMIN" && target.post.authorId !== session.user.id) {
      return fail("无权操作该评论", 403);
    }

    const parentId = target.parentId ?? target.id;
    const reply = await prisma.comment.create({
      data: {
        postId: target.postId,
        parentId,
        nickname: session.user.name ?? "管理员",
        email: null,
        website: null,
        content,
        isApproved: true,
      },
    });
    return ok(reply, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
