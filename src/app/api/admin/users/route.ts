import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, requireAdmin, handleApiError } from "@/lib/api";

/** 用户列表（仅 ADMIN）：含文章数 */
export async function GET(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return fail("无权限", 403);

  try {
    const searchParams = request.nextUrl.searchParams;
    const keyword = searchParams.get("search")?.trim() ?? "";

    const where: Record<string, unknown> = {};
    if (keyword) {
      where.OR = [
        { username: { contains: keyword } },
        { name: { contains: keyword } },
        { email: { contains: keyword } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        createdAt: true,
        _count: { select: { posts: true } },
      },
    });

    return ok({
      users: users.map(({ _count, ...u }) => ({ ...u, postCount: _count.posts })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
