import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleApiError } from "@/lib/api";
import { getSiteUser } from "@/lib/site";

export const dynamic = "force-dynamic";

/** 公开曲目列表（播放器使用） */
export async function GET(request: NextRequest) {
  try {
    const username = request.nextUrl.searchParams.get("username");
    if (!username) return fail("缺少 username 参数", 400);
    const user = await getSiteUser(username);
    if (!user) return fail("用户不存在", 404);
    const tracks = await prisma.track.findMany({
      where: { userId: user.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        artist: true,
        album: true,
        cover: true,
        src: true,
        sourceType: true,
        duration: true,
      },
    });
    return ok(tracks);
  } catch (error) {
    return handleApiError(error);
  }
}
