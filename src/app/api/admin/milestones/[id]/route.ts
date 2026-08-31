import { prisma } from "@/lib/prisma";
import { ok, fail, requireUser, handleApiError } from "@/lib/api";

/** 删除重要日期（字段仅三项，后台行内添加、误录删除重录即可） */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const where =
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id };
    const result = await prisma.milestone.deleteMany({ where });
    if (result.count === 0) return fail("日期不存在", 404);
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("日期不存在", 404);
    return handleApiError(error);
  }
}
