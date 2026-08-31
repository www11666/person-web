import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { photoSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  readJsonBody,
} from "@/lib/api";

/** 后台照片列表 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const photos = await prisma.photo.findMany({
      where: ownerWhere(session),
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return ok(photos);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建照片 */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = photoSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const max = await prisma.photo.aggregate({
      _max: { sortOrder: true },
      where: { userId: session.user.id },
    });
    const sortOrder = (max._max.sortOrder ?? -1) + 1;

    const photo = await prisma.photo.create({
      data: {
        src: parsed.data.src,
        alt: parsed.data.alt,
        caption: parsed.data.caption || null,
        month: parsed.data.month || null,
        sortOrder,
        userId: session.user.id,
      },
    });
    return ok(photo, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
