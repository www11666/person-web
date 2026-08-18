import { prisma } from "@/lib/prisma";
import { friendSchema } from "@/lib/validators";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 更新友链 */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = friendSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    // 归属校验：USER 只能改自己的友链，ADMIN 可改任意友链
    const owned = await prisma.friend.findFirst({
      where:
        session.user.role === "ADMIN"
          ? { id: params.id }
          : { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("友链不存在", 404);

    const friend = await prisma.friend.update({
      where: { id: params.id },
      data: {
        name: parsed.data.name,
        url: parsed.data.url,
        avatar: parsed.data.avatar || null,
        description: parsed.data.description || null,
      },
    });
    return ok(friend);
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("友链不存在", 404);
    return handleApiError(error);
  }
}

/** 删除友链 */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const where =
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id };
    const result = await prisma.friend.deleteMany({ where });
    if (result.count === 0) return fail("友链不存在", 404);
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("友链不存在", 404);
    return handleApiError(error);
  }
}
