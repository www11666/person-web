import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { PostCard } from "@/components/public/post-card";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "杂谈",
  description: "随笔、思考与杂记",
};

export default async function EssayPage({ params }: { params: { username: string } }) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const essays = await prisma.post.findMany({
    where: { type: "ESSAY", status: "PUBLISHED", publishedAt: { not: null }, authorId: user.id },
    orderBy: { publishedAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      coverImage: true,
      views: true,
      publishedAt: true,
      category: { select: { name: true, slug: true } },
      tags: { select: { tag: { select: { name: true, slug: true } } } },
    },
  });

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2 py-4">
        <h1 className="text-3xl font-bold tracking-tight">杂谈</h1>
        <p className="text-muted-foreground">随笔、思考与杂记</p>
      </header>

      {essays.length === 0 ? (
        <EmptyState title="暂无杂谈" description="敬请期待" />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {essays.map((essay) => (
            <PostCard
              key={essay.id}
              post={essay}
              hrefPrefix={`/u/${user.username}/essay`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
