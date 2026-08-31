import { prisma } from "@/lib/prisma";
import { photoSchema } from "@/lib/validators";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 更新照片 */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = photoSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const owned = await prisma.photo.findFirst({
      where:
        session.user.role === "ADMIN"
          ? { id: params.id }
          : { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("照片不存在", 404);

    const photo = await prisma.photo.update({
      where: { id: params.id },
      data: {
        src: parsed.data.src,
        alt: parsed.data.alt,
        caption: parsed.data.caption || null,
        month: parsed.data.month || null,
      },
    });
    return ok(photo);
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("照片不存在", 404);
    return handleApiError(error);
  }
}

/** 删除照片 */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const where =
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id };
    const result = await prisma.photo.deleteMany({ where });
    if (result.count === 0) return fail("照片不存在", 404);
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("照片不存在", 404);
    return handleApiError(error);
  }
}
