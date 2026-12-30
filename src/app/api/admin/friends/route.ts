import { createContentOnce } from "@/lib/create-content-once";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { friendSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  readJsonBody,
} from "@/lib/api";

/** 后台友链列表（按 sortOrder 升序） */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const friends = await prisma.friend.findMany({
      where: ownerWhere(session),
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return ok(friends);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建友链（sortOrder 自动设为当前最大值 + 1） */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = friendSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const max = await prisma.friend.aggregate({ where: ownerWhere(session), _max: { sortOrder: true } });
    const sortOrder = (max._max.sortOrder ?? -1) + 1;

    const friend = await createContentOnce(request, session.user.id, {
      find: id => prisma.friend.findUnique({ where: { id } }),
      create: id => prisma.friend.create({
        data: {
          ...(id ? { id } : {}),
          name: parsed.data.name,
          url: parsed.data.url,
          avatar: parsed.data.avatar || null,
          description: parsed.data.description || null,
          sortOrder,
          userId: session.user.id,
        },
      }),
    });
    return ok(friend, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
