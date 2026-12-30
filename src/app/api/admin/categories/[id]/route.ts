import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  handleApiError,
  isUniqueConstraintError,
  readJsonBody,
} from "@/lib/api";

/** 更新分类 */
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

    const parsed = categorySchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const category = await prisma.category.update({
      where: { id: params.id, userId: session.user.id },
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description || null,
      },
    });
    return ok(category);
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
      return fail("分类不存在", 404);
    }
    return handleApiError(error);
  }
}

/** 删除分类（存在关联文章时禁止删除） */
export async function DELETE(
  _request: Request,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const where = { id: params.id, userId: session.user.id };
    const result = await prisma.category.deleteMany({ where: { ...where, posts: { none: {} } } });
    if (result.count > 0) return ok({ id: params.id });
    const exists = await prisma.category.findUnique({ where, select: { id: true } });
    return exists
      ? fail("该分类仍有关联文章（含回收站），请先处理相关文章", 409)
      : fail("分类不存在", 404);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2025"
    ) {
      return fail("分类不存在", 404);
    }
    return handleApiError(error);
  }
}
