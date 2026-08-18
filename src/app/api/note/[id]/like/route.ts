import { prisma } from "@/lib/prisma";
import { ok, fail, handleApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

/** 说说点赞：likes + 1 */
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  try {
    const note = await prisma.note.update({
      where: { id: params.id },
      data: { likes: { increment: 1 } },
      select: { id: true, likes: true },
    });
    return ok({ likes: note.likes });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return fail("说说不存在", 404);
    return handleApiError(error);
  }
}
