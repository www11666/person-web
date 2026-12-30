import { createContentOnce } from "@/lib/create-content-once";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { postSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  isUniqueConstraintError,
  isForeignKeyConstraintError,
  readJsonBody,
} from "@/lib/api";

const postInclude = {
  category: { select: { id: true, name: true, slug: true } },
  author: { select: { id: true, name: true } },
  tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
};

/** 后台文章列表：分页 + 关键词搜索 + 状态筛选 */
export async function GET(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const searchParams = request.nextUrl.searchParams;
    const rawPage = Number(searchParams.get("page") ?? "1");
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const pageSize = 10;
    const keyword = searchParams.get("search")?.trim() ?? "";
    const status = searchParams.get("status") ?? "";
    const type = searchParams.get("type") ?? "POST";

    const where: Record<string, unknown> = {
      ...ownerWhere(session, "authorId"),
    };
    if (type === "POST" || type === "ESSAY") {
      where.type = type;
    }
    if (status === "DRAFT" || status === "PUBLISHED") {
      where.status = status;
    }
    if (keyword) {
      where.OR = [{ title: { contains: keyword } }, { content: { contains: keyword } }];
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: postInclude,
      }),
      prisma.post.count({ where }),
    ]);

    return ok({
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      posts,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建文章 */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = postSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const data = parsed.data;
    const tagIds = Array.from(new Set(data.tagIds));

    // 校验分类与标签真实存在，且归属当前用户，避免绑定到他人的分类 / 标签
    const [category, tags] = await Promise.all([
      prisma.category.findFirst({
        where: { id: data.categoryId, userId: session.user.id },
        select: { id: true },
      }),
      prisma.tag.findMany({
        where: { id: { in: tagIds }, userId: session.user.id },
        select: { id: true },
      }),
    ]);
    if (!category) return fail("所选分类不存在", 400);
    if (tags.length !== tagIds.length) return fail("所选标签不存在", 400);

    const post = await createContentOnce(request, session.user.id, {
      find: id => prisma.post.findUnique({ where: { id, deletedAt: undefined }, include: postInclude }),
      create: id => prisma.post.create({
        data: {
          ...(id ? { id } : {}),
          title: data.title,
          slug: data.slug,
          excerpt: data.excerpt || null,
          content: data.content,
          coverImage: data.coverImage || null,
          type: data.type,
          status: data.status,
          categoryId: data.categoryId,
          authorId: session.user.id,
          publishedAt:
            data.status === "PUBLISHED"
              ? data.publishedAt
                ? new Date(data.publishedAt)
                : new Date()
              : null,
          tags: {
            create: tagIds.map((tagId) => ({ tagId })),
          },
        },
        include: postInclude,
      }),
    });

    return ok(post, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return fail("该 URL 标识已被使用", 409);
    }
    if (isForeignKeyConstraintError(error)) {
      return fail("关联的分类或标签不存在", 400);
    }
    return handleApiError(error);
  }
}
