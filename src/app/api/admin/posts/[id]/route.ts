import { prisma } from "@/lib/prisma";
import { postSchema } from "@/lib/validators";
import {
  ok,
  fail,
  requireAdmin,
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

/** 更新文章 */
export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await requireAdmin();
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

    // 校验分类与标签真实存在，避免无效引用触发 P2003 外键错误
    const [category, tags] = await Promise.all([
      prisma.category.findUnique({ where: { id: data.categoryId }, select: { id: true } }),
      prisma.tag.findMany({ where: { id: { in: tagIds } }, select: { id: true } }),
    ]);
    if (!category) return fail("所选分类不存在", 400);
    if (tags.length !== tagIds.length) return fail("所选标签不存在", 400);

    const updated = await prisma.$transaction(async (tx) => {
      // 读取原发布时间：省略 publishedAt 时应保留原值，而非重置为当前时间
      const existing = await tx.post.findUnique({
        where: { id: params.id },
        select: { publishedAt: true },
      });

      // 先清空旧标签关联，再写入新标签关联
      await tx.postTag.deleteMany({ where: { postId: params.id } });
      return tx.post.update({
        where: { id: params.id },
        data: {
          title: data.title,
          slug: data.slug,
          excerpt: data.excerpt || null,
          content: data.content,
          coverImage: data.coverImage || null,
          type: data.type,
          status: data.status,
          categoryId: data.categoryId,
          publishedAt:
            data.status !== "PUBLISHED"
              ? null
              : data.publishedAt
                ? new Date(data.publishedAt)
                : existing?.publishedAt ?? new Date(),
          tags: {
            create: tagIds.map((tagId) => ({ tagId })),
          },
        },
        include: postInclude,
      });
    });

    return ok(updated);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return fail("该 URL 标识已被使用", 409);
    }
    if (isForeignKeyConstraintError(error)) {
      return fail("关联的分类或标签不存在", 400);
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2025"
    ) {
      return fail("文章不存在", 404);
    }
    return handleApiError(error);
  }
}

/** 删除文章 */
export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    await prisma.post.delete({ where: { id: params.id } });
    return ok({ id: params.id });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2025"
    ) {
      return fail("文章不存在", 404);
    }
    return handleApiError(error);
  }
}
