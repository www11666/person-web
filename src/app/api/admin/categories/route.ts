import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireAdmin,
  handleApiError,
  isUniqueConstraintError,
  readJsonBody,
} from "@/lib/api";

/** 分类列表 */
export async function GET() {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    const categories = await prisma.category.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { posts: true } },
      },
    });
    return ok(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建分类 */
export async function POST(request: NextRequest) {
  const session = await requireAdmin();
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
