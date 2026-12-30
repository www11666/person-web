import { createContentOnce } from "@/lib/create-content-once";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { wallpaperSchema } from "@/lib/validators";
import { ok, fail, requireUser, ownerWhere, handleApiError, readJsonBody } from "@/lib/api";

/** 后台壁纸列表 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const wallpapers = await prisma.wallpaper.findMany({
      where: ownerWhere(session),
      orderBy: { createdAt: "desc" },
    });
    return ok(wallpapers);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新增壁纸 */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = wallpaperSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const wallpaper = await createContentOnce(request, session.user.id, {
      find: id => prisma.wallpaper.findUnique({ where: { id } }),
      create: id => prisma.wallpaper.create({
        data: {
          ...(id ? { id } : {}),
          name: parsed.data.name,
          type: parsed.data.type,
          src: parsed.data.src,
          poster: parsed.data.poster || null,
          userId: session.user.id,
        },
      }),
    });
    return ok(wallpaper, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
