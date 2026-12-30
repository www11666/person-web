import { setContentTrashed } from "@/lib/content-trash";
import { prisma } from "@/lib/prisma";
import { projectSchema } from "@/lib/validators";
import { parseStringArray, serializeStringArray } from "@/lib/utils";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 更新项目 */
export async function PUT(request: Request, { params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = projectSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const owned = await prisma.project.findFirst({
      where: { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("项目不存在", 404);

    const project = await prisma.project.update({
      where: { id: params.id, userId: session.user.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        details: parsed.data.details,
        coverImage: parsed.data.coverImage || null,
        link: parsed.data.link || null,
        repo: parsed.data.repo || null,
        tags: serializeStringArray(parsed.data.tags),
      },
    });
    return ok({ ...project, tags: parseStringArray(project.tags) });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("项目不存在", 404);
    return handleApiError(error);
  }
}

/** 删除项目 */
export async function DELETE(_request: Request, { params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const updated = await setContentTrashed("project", params.id, session.user.id, true);
    return updated ? ok({ id: params.id }) : fail("内容不存在", 404);
  } catch (error) {
    return handleApiError(error);
  }
}
