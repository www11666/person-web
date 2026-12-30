import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { PageHeader } from "@/components/public/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "分类",
  description: "按分类浏览全部文章",
};

export default async function CategoryListPage({ params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const categories = await prisma.category.findMany({
    where: { userId: user.id },
    orderBy: { name: "asc" },
    select: {
      slug: true,
      name: true,
      description: true,
      _count: {
        select: {
          posts: { where: { deletedAt: null, type: "POST", status: "PUBLISHED", publishedAt: { lte: new Date() } } },
        },
      },
    },
  });

  return (
    <div className="flex flex-col gap-10">
      <PageHeader title="分类" description="按分类浏览全部文章" />

      {categories.length === 0 ? (
        <EmptyState title="暂无分类" />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {categories.map((category) => (
            <Link
              key={category.slug}
              href={`/u/${user.username}/category/${category.slug}`}
              className="group flex items-baseline justify-between gap-4 py-4 transition-colors"
            >
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="text-lg font-semibold tracking-tight transition-colors group-hover:text-primary">
                  {category.name}
                </span>
                {category.description && (
                  <span className="truncate text-sm text-muted-foreground">{category.description}</span>
                )}
              </span>
              <span className="tabular shrink-0 font-mono text-xs text-muted-foreground">
                {category._count.posts} 篇
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
