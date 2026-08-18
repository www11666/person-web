import { prisma } from "@/lib/prisma";
import { tagSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireAdmin,
  handleApiError,
  isUniqueConstraintError,
  readJsonBody,
} from "@/lib/api";

/** 更新标签 */
export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = tagSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const tag = await prisma.tag.update({
      where: { id: params.id },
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
  { params }: { params: { id: string } }
) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    await prisma.tag.delete({ where: { id: params.id } });
    return ok({ id: params.id });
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
