import { setContentTrashed } from "@/lib/content-trash";
import { prisma } from "@/lib/prisma";
import { noteSchema } from "@/lib/validators";
import { parseStringArray, serializeStringArray } from "@/lib/utils";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 更新说说 */
export async function PUT(request: Request, { params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = noteSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const owned = await prisma.note.findFirst({
      where: { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("说说不存在", 404);

    const note = await prisma.note.update({
      where: { id: params.id, userId: session.user.id },
      data: {
        content: parsed.data.content,
        images: serializeStringArray(parsed.data.images),
        mood: parsed.data.mood || null,
      },
    });
    return ok({ ...note, images: parseStringArray(note.images) });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("说说不存在", 404);
    return handleApiError(error);
  }
}

/** 删除说说 */
export async function DELETE(_request: Request, { params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const updated = await setContentTrashed("note", params.id, session.user.id, true);
    return updated ? ok({ id: params.id }) : fail("内容不存在", 404);
  } catch (error) {
    return handleApiError(error);
  }
}
