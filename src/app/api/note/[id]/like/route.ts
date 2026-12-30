import { prisma } from "@/lib/prisma";
import { ok, fail, handleApiError } from "@/lib/api";
import { extractClientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** 点赞限流：按 IP + 说说维度计（无用户身份，防脚本连点/刷赞） */
const LIKE_WINDOW_MS = 60 * 1000;
const LIKE_MAX = 6;

/** 说说点赞：likes + 1 */
export async function POST(request: Request, { params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  try {
    const ip = extractClientIp(request.headers);
    const limit = rateLimit(`like:${params.id}:${ip}`, LIKE_MAX, LIKE_WINDOW_MS);
    if (!limit.allowed) {
      return fail("操作过于频繁，请稍后再试", 429);
    }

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
