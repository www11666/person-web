import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { TagCloud } from "@/components/public/tag-cloud";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "标签",
  description: "按标签浏览全部文章",
};

export default async function TagCloudPage() {
  const tags = await prisma.tag.findMany({
    orderBy: { name: "asc" },
    select: {
      slug: true,
      name: true,
      _count: {
        select: {
          posts: { where: { post: { status: "PUBLISHED", publishedAt: { not: null } } } },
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
      <TagCloud tags={tagItems} />
    </div>
  );
}
