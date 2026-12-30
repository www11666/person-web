import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  isUniqueConstraintError,
  readJsonBody,
} from "@/lib/api";

/** 分类列表 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const categories = await prisma.category.findMany({
      where: ownerWhere(session),
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { posts: { where: { authorId: session.user.id, deletedAt: null } } } },
      },
    });
    return ok(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建分类 */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = categorySchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const category = await prisma.category.create({
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description || null,
        userId: session.user.id,
      },
    });
    return ok(category, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return fail("该 URL 标识已被使用", 409);
    }
    return handleApiError(error);
  }
}
