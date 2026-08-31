import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { trackSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  readJsonBody,
} from "@/lib/api";

/** 后台曲目列表 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const tracks = await prisma.track.findMany({
      where: ownerWhere(session),
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return ok(tracks);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建曲目 */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = trackSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const max = await prisma.track.aggregate({
      _max: { sortOrder: true },
      where: { userId: session.user.id },
    });
    const sortOrder = (max._max.sortOrder ?? -1) + 1;

    const track = await prisma.track.create({
      data: {
        title: parsed.data.title,
        artist: parsed.data.artist,
        album: parsed.data.album || null,
        cover: parsed.data.cover || null,
        src: parsed.data.src,
        sourceType: parsed.data.sourceType,
        duration: parsed.data.duration ?? null,
        sortOrder,
        userId: session.user.id,
      },
    });
    return ok(track, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
