import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getPagination } from "@/lib/utils";
import { PostCard } from "@/components/public/post-card";
import { Pagination } from "@/components/public/pagination";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 6;

export const metadata: Metadata = {
  title: "首页",
  description: "最新发布的文章列表",
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const [total, setting] = await Promise.all([
    prisma.post.count({ where: { status: "PUBLISHED", publishedAt: { not: null } } }),
    prisma.siteSetting.findUnique({ where: { id: "singleton" } }),
  ]);

  const pagination = getPagination(total, page, PAGE_SIZE);

  const posts = await prisma.post.findMany({
    where: { type: "POST", status: "PUBLISHED", publishedAt: { not: null } },
    orderBy: { publishedAt: "desc" },
    skip: (pagination.page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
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
      <section className="flex flex-col gap-2 py-6 text-center">
        <h1 className="font-mono text-3xl font-bold tracking-tight sm:text-4xl">
          {setting?.siteTitle ?? "我的博客"}
        </h1>
      </section>

      <section>
        {posts.length === 0 ? (
          <EmptyState
            title="暂无文章"
            description="管理员可在后台发布第一篇文章"
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>

      <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} basePath="/" />
    </div>
  );
}
