import { createContentOnce } from "@/lib/create-content-once";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { goalSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  readJsonBody,
} from "@/lib/api";

/** 后台目标列表（按 sortOrder 升序） */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const goals = await prisma.goal.findMany({
      where: ownerWhere(session),
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return ok(goals);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建目标（sortOrder 自动设为当前最大值 + 1） */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = goalSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const max = await prisma.goal.aggregate({ where: ownerWhere(session), _max: { sortOrder: true } });
    const sortOrder = (max._max.sortOrder ?? -1) + 1;

    const goal = await createContentOnce(request, session.user.id, {
      find: id => prisma.goal.findUnique({ where: { id } }),
      create: id => prisma.goal.create({
        data: {
          ...(id ? { id } : {}),
          title: parsed.data.title,
          detail: parsed.data.detail || null,
          progress: parsed.data.done ? 100 : parsed.data.progress,
          done: parsed.data.done,
          // 截止日按本地零点存储，空串/缺省 → null
          targetDate: parsed.data.targetDate
            ? new Date(`${parsed.data.targetDate}T00:00:00`)
            : null,
          sortOrder,
          userId: session.user.id,
        },
      }),
    });
    return ok(goal, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
