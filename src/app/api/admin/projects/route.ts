import { createContentOnce } from "@/lib/create-content-once";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { projectSchema } from "@/lib/validators";
import { parseStringArray, serializeStringArray } from "@/lib/utils";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  readJsonBody,
} from "@/lib/api";

/** 后台项目列表（按 sortOrder 升序） */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const projects = await prisma.project.findMany({
      where: ownerWhere(session),
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return ok(projects.map((p) => ({ ...p, tags: parseStringArray(p.tags) })));
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建项目（sortOrder 自动设为当前最大值 + 1） */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = projectSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const max = await prisma.project.aggregate({ where: { userId: session.user.id, deletedAt: undefined }, _max: { sortOrder: true } });
    const sortOrder = (max._max.sortOrder ?? -1) + 1;

    const project = await createContentOnce(request, session.user.id, {
      find: id => prisma.project.findUnique({ where: { id, deletedAt: undefined } }),
      create: id => prisma.project.create({
        data: {
          ...(id ? { id } : {}),
          title: parsed.data.title,
          description: parsed.data.description,
          details: parsed.data.details,
          coverImage: parsed.data.coverImage || null,
          link: parsed.data.link || null,
          repo: parsed.data.repo || null,
          tags: serializeStringArray(parsed.data.tags),
          sortOrder,
          userId: session.user.id,
        },
      }),
    });
    return ok({ ...project, tags: parseStringArray(project.tags) }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
