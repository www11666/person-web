import { prisma } from "@/lib/prisma";
import { ok, handleApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

/** 公开曲目列表（播放器使用） */
export async function GET() {
  try {
    const tracks = await prisma.track.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        artist: true,
        album: true,
        cover: true,
        src: true,
        duration: true,
      },
    });
    return ok(tracks);
  } catch (error) {
    return handleApiError(error);
  }
}
