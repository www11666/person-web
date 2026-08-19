import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { TagCloud } from "@/components/public/tag-cloud";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "标签",
  description: "按标签浏览全部文章",
};

export default async function TagCloudPage({ params }: { params: { username: string } }) {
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
            where: { post: { status: "PUBLISHED", publishedAt: { not: null }, authorId: user.id } },
          },
        },
      },
    },
  });

  const tagItems = tags.map((tag) => ({
    slug: tag.slug,
    name: tag.name,
    count: tag._count.posts,
  }));

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2 py-4">
        <h1 className="text-3xl font-bold tracking-tight">标签云</h1>
        <p className="text-muted-foreground">按标签浏览全部文章</p>
      </header>
      <TagCloud tags={tagItems} basePath={`/u/${user.username}/tag`} />
    </div>
  );
}
