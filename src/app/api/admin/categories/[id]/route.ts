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
  { params }: { params: { id: string } }
) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = categorySchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    // 归属校验：USER 只能改自己的分类，ADMIN 可改任意分类
    const owned = await prisma.category.findFirst({
      where:
        session.user.role === "ADMIN"
          ? { id: params.id }
          : { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("分类不存在", 404);

    const category = await prisma.category.update({
      where: { id: params.id },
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
  { params }: { params: { id: string } }
) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const count = await prisma.post.count({ where: { categoryId: params.id } });
    if (count > 0) {
      return fail("该分类下仍有文章，请先移动或删除相关文章", 409);
    }
    const where =
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id };
    const result = await prisma.category.deleteMany({ where });
    if (result.count === 0) return fail("分类不存在", 404);
    return ok({ id: params.id });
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
