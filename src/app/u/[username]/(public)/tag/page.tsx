import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { TagCloud } from "@/components/public/tag-cloud";
import { CollectionHeader } from "@/components/public/collection-header";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "标签",
  description: "按标签浏览全部文章",
};

export default async function TagCloudPage({ params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const tags = await prisma.tag.findMany({
    where: { userId: user.id },
    orderBy: { name: "asc" },
    select: {
      slug: true,
      name: true,
      _count: {
        select: {
          posts: {
            where: { post: { deletedAt: null, status: "PUBLISHED", publishedAt: { lte: new Date() }, authorId: user.id } },
          },
        },
      },
    },
  });

  const tagItems = tags.map((tag) => ({
    slug: tag.slug,
    name: tag.name,
    count: tag._count.posts,
  })).filter(tag => tag.count > 0);

  return (
    <div className="flex flex-col gap-10">
      <CollectionHeader section="tag" ownerId={user.id} description={`按主题阅读 · ${tagItems.length} 个标签`} />
      <TagCloud tags={tagItems} basePath={`/u/${user.username}/tag`} />
    </div>
  );
}
