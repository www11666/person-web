import { prisma } from "@/lib/prisma";
import { ok, fail, requireUser, handleApiError } from "@/lib/api";

/** 审核通过 */
export async function PUT(_request: Request, { params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const updated = await prisma.comment.update({
      where: { id: params.id, post: { authorId: session.user.id, deletedAt: null } },
      data: { isApproved: true },
    });
    return ok(updated);
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("评论不存在", 404);
    return handleApiError(error);
  }
}

/** 删除评论（级联删除其回复） */
export async function DELETE(_request: Request, { params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    await prisma.comment.delete({
      where: { id: params.id, post: { authorId: session.user.id, deletedAt: null } },
    });
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("评论不存在", 404);
    return handleApiError(error);
  }
}
