import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleApiError } from "@/lib/api";
import { getSiteUser } from "@/lib/site";

export const dynamic = "force-dynamic";

/** 公开照片列表（前台轮播/照片墙使用） */
export async function GET(request: NextRequest) {
  try {
    const username = request.nextUrl.searchParams.get("username");
    if (!username) return fail("缺少 username 参数", 400);
    const user = await getSiteUser(username);
    if (!user) return fail("用户不存在", 404);
    const photos = await prisma.photo.findMany({
      where: { userId: user.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        src: true,
        alt: true,
        caption: true,
        month: true,
      },
    });
    return ok(photos);
  } catch (error) {
    return handleApiError(error);
  }
}
