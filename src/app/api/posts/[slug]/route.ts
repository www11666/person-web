import { siteOwnerUsername } from "@/lib/site-owner";
import { prisma } from "@/lib/prisma";
import { ok, fail } from "@/lib/api";

export const dynamic = "force-dynamic";

/** 浏览量上报（自增并返回最新计数），按 ?user=<username> 定位所属用户。
 *  调用方只有 ViewCounter，只认 views 字段——严禁放开 select，
 *  否则整篇正文会随每次详情页挂载重复下发给客户端。 */
export async function GET(
  _request: Request,
  { params: routeParams }: { params: Promise<{ slug: string }> }
) {
  const params = await routeParams;
  try {
    const url = new URL(_request.url);
    const username = url.searchParams.get("user") ?? "";
    if (username !== siteOwnerUsername()) return fail("文章不存在", 404);
    const owner = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });
    if (!owner) return fail("文章不存在", 404);

    const post = await prisma.post.findFirst({
      where: {
        slug: params.slug,
        authorId: owner.id,
        type: "POST",
        status: "PUBLISHED",
        publishedAt: { lte: new Date() },
      },
      select: { id: true },
    });
    if (!post) return fail("文章不存在", 404);

    // 浏览量自增并返回最新计数
    const updated = await prisma.post.update({
      where: { id: post.id },
      data: { views: { increment: 1 } },
      select: { views: true },
    });

    return ok(updated);
  } catch (error) {
    console.error("文章详情接口错误：", error);
    return fail("获取文章失败", 500);
  }
}
