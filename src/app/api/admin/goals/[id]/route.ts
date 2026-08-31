import { prisma } from "@/lib/prisma";
import { goalSchema } from "@/lib/validators";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 更新目标 */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = goalSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    // 归属校验：USER 只能改自己的目标，ADMIN 可改任意目标
    const owned = await prisma.goal.findFirst({
      where:
        session.user.role === "ADMIN"
          ? { id: params.id }
          : { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("目标不存在", 404);

    const goal = await prisma.goal.update({
      where: { id: params.id },
      data: {
        title: parsed.data.title,
        detail: parsed.data.detail || null,
        progress: parsed.data.done ? 100 : parsed.data.progress,
        done: parsed.data.done,
        // 截止日按本地零点存储，空串/缺省 → null
        targetDate: parsed.data.targetDate
          ? new Date(`${parsed.data.targetDate}T00:00:00`)
          : null,
      },
    });
    return ok(goal);
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("目标不存在", 404);
    return handleApiError(error);
  }
}

/** 删除目标 */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const where =
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id };
    const result = await prisma.goal.deleteMany({ where });
    if (result.count === 0) return fail("目标不存在", 404);
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("目标不存在", 404);
    return handleApiError(error);
  }
}
