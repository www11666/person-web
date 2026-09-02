import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser, toPostListItems } from "@/lib/site";
import { PageHeader } from "@/components/public/page-header";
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
    <div className="flex flex-col gap-10">
      <PageHeader title="杂谈" description="随笔、思考与杂记" />

      {essays.length === 0 ? (
        <EmptyState title="暂无杂谈" description="敬请期待" />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {toPostListItems(essays).map((essay, i) => (
            <PostCard
              key={essay.id}
              post={essay}
              hrefPrefix={`/u/${user.username}/essay`}
              index={i}
            />
          ))}
        </div>
      )}
    </div>
  );
}
