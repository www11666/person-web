import { prisma } from "@/lib/prisma";
import { projectSchema } from "@/lib/validators";
import { parseStringArray, serializeStringArray } from "@/lib/utils";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

/** 更新项目 */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = projectSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const project = await prisma.project.update({
      where: { id: params.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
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
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);
  try {
    await prisma.project.delete({ where: { id: params.id } });
    return ok({ id: params.id });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("项目不存在", 404);
    return handleApiError(error);
  }
}
