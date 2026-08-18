import { prisma } from "@/lib/prisma";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 上移 / 下移（交换与相邻项的 sortOrder） */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const direction = (bodyResult.data as { direction?: string }).direction;
    if (direction !== "up" && direction !== "down") return fail("方向参数错误", 400);

    const current = await prisma.project.findFirst({
      where:
        session.user.role === "ADMIN"
          ? { id: params.id }
          : { id: params.id, userId: session.user.id },
      select: { id: true, userId: true, sortOrder: true },
    });
    if (!current) return fail("项目不存在", 404);

    const neighbor = await prisma.project.findFirst({
      where:
        direction === "up"
          ? { userId: current.userId, sortOrder: { lt: current.sortOrder } }
          : { userId: current.userId, sortOrder: { gt: current.sortOrder } },
      orderBy: direction === "up" ? { sortOrder: "desc" } : { sortOrder: "asc" },
      select: { id: true, sortOrder: true },
    });
    if (!neighbor) return ok({ moved: false });

    await prisma.$transaction([
      prisma.project.update({
        where: { id: current.id },
        data: { sortOrder: neighbor.sortOrder },
      }),
      prisma.project.update({
        where: { id: neighbor.id },
        data: { sortOrder: current.sortOrder },
      }),
    ]);
    return ok({ moved: true });
  } catch (error) {
    return handleApiError(error);
  }
}
