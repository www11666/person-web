import { prisma } from "@/lib/prisma";
import { tagSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  handleApiError,
  isUniqueConstraintError,
  readJsonBody,
} from "@/lib/api";

/** 更新标签 */
export async function PUT(
  request: Request,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = tagSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const tag = await prisma.tag.update({
      where: { id: params.id, userId: session.user.id },
      data: { name: parsed.data.name, slug: parsed.data.slug },
    });
    return ok(tag);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return fail("该 URL 标识已被使用", 409);
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2025"
    ) {
      return fail("标签不存在", 404);
    }
    return handleApiError(error);
  }
}

/** 删除标签（关联记录级联删除） */
export async function DELETE(
  _request: Request,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const where = { id: params.id, userId: session.user.id };
    const result = await prisma.tag.deleteMany({
      where: {
        ...where,
        posts: { none: { post: { OR: [{ authorId: { not: session.user.id } }, { deletedAt: { not: null } }] } } },
      },
    });
    if (result.count > 0) return ok({ id: params.id });
    const exists = await prisma.tag.findUnique({ where, select: { id: true } });
    return exists
      ? fail("该标签仍有关联的历史文章或回收站文章", 409)
      : fail("标签不存在", 404);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2025"
    ) {
      return fail("标签不存在", 404);
    }
    return handleApiError(error);
  }
}
