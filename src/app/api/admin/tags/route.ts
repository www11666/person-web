import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { tagSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  isUniqueConstraintError,
  readJsonBody,
} from "@/lib/api";

/** 标签列表 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const tags = await prisma.tag.findMany({
      where: ownerWhere(session),
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { posts: { where: { post: { authorId: session.user.id, deletedAt: null } } } } } },
    });
    return ok(tags);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建标签 */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = tagSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const tag = await prisma.tag.create({
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        userId: session.user.id,
      },
    });
    return ok(tag, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return fail("该 URL 标识已被使用", 409);
    }
    return handleApiError(error);
  }
}
