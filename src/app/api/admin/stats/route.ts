import { prisma } from "@/lib/prisma";
import { ok, fail, requireUser, ownerWhere, handleApiError } from "@/lib/api";

/** 仪表盘统计数据 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const postScope = ownerWhere(session, "authorId");
    const [postCount, publishedCount, categoryCount, tagCount, totalViews, recentPosts] =
      await Promise.all([
        prisma.post.count({ where: { ...postScope, type: "POST" } }),
        prisma.post.count({ where: { ...postScope, type: "POST", status: "PUBLISHED" } }),
        prisma.category.count({ where: ownerWhere(session) }),
        prisma.tag.count({ where: ownerWhere(session) }),
        prisma.post.aggregate({ where: { ...postScope, type: "POST" }, _sum: { views: true } }),
        prisma.post.findMany({
          where: { ...postScope, type: "POST" },
          orderBy: { updatedAt: "desc" },
          take: 5,
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            views: true,
            publishedAt: true,
            updatedAt: true,
            category: { select: { name: true } },
          },
        }),
      ]);

    return ok({
      postCount,
      publishedCount,
      draftCount: postCount - publishedCount,
      categoryCount,
      tagCount,
      totalViews: totalViews._sum.views ?? 0,
      recentPosts,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
