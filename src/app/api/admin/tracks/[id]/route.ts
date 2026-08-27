import { prisma } from "@/lib/prisma";
import { trackSchema } from "@/lib/validators";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 更新曲目 */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = trackSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const owned = await prisma.track.findFirst({
      where:
        session.user.role === "ADMIN"
          ? { id: params.id }
          : { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("曲目不存在", 404);

    const track = await prisma.track.update({
      where: { id: params.id },
      data: {
        title: parsed.data.title,
        artist: parsed.data.artist,
        album: parsed.data.album || null,
        cover: parsed.data.cover || null,
        src: parsed.data.src,
        sourceType: parsed.data.sourceType,
        duration: parsed.data.duration ?? null,
      },
    });
    return ok(track);
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("曲目不存在", 404);
    return handleApiError(error);
  }
}

/** 删除曲目 */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const where =
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id };
    const result = await prisma.track.deleteMany({ where });
    if (result.count === 0) return fail("曲目不存在", 404);
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("曲目不存在", 404);
    return handleApiError(error);
  }
}
