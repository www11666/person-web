import { prisma } from "@/lib/prisma";
import { ok, fail } from "@/lib/api";

export const dynamic = "force-dynamic";

/** 前台文章详情（含浏览量自增），按 ?user=<username> 定位所属用户 */
export async function GET(
  _request: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const url = new URL(_request.url);
    const username = url.searchParams.get("user") ?? "";
    const owner = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });
    if (!owner) return fail("文章不存在", 404);

    const post = await prisma.post.findFirst({
      where: { slug: params.slug, authorId: owner.id },
      include: {
        category: true,
        author: { select: { id: true, name: true, avatar: true } },
        tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
      },
    });

    if (!post || post.type !== "POST" || post.status !== "PUBLISHED") {
      return fail("文章不存在", 404);
    }

    // 浏览量自增并返回最新数据
    const updated = await prisma.post.update({
      where: { id: post.id },
      data: { views: { increment: 1 } },
      include: {
        category: true,
        author: { select: { id: true, name: true, avatar: true } },
        tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
      },
    });

    return ok(updated);
  } catch (error) {
    console.error("文章详情接口错误：", error);
    return fail("获取文章失败", 500);
  }
}
