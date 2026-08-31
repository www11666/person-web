import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { milestoneSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  readJsonBody,
} from "@/lib/api";

/** 后台重要日期列表（按日期升序） */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const milestones = await prisma.milestone.findMany({
      where: ownerWhere(session),
      orderBy: [{ date: "asc" }],
    });
    return ok(milestones);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建重要日期（YYYY-MM-DD 按本地零点存储，读取时本地取值跨年不漂移） */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = milestoneSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    // 挂靠目标归属校验：必须存在且属于当前用户（ADMIN 可挂任意目标）
    let goalId: string | null = null;
    if (parsed.data.goalId) {
      const goal = await prisma.goal.findFirst({
        where:
          session.user.role === "ADMIN"
            ? { id: parsed.data.goalId }
            : { id: parsed.data.goalId, userId: session.user.id },
      });
      if (!goal) return fail("挂靠的目标不存在", 400);
      goalId = goal.id;
    }

    const milestone = await prisma.milestone.create({
      data: {
        title: parsed.data.title,
        date: new Date(`${parsed.data.date}T00:00:00`),
        yearly: parsed.data.yearly,
        goalId,
        userId: session.user.id,
      },
    });
    return ok(milestone, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
