import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "分类",
  description: "按分类浏览全部文章",
};

export default async function CategoryListPage({ params }: { params: { username: string } }) {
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
          posts: { where: { type: "POST", status: "PUBLISHED", publishedAt: { not: null } } },
        },
      },
    },
  });

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2 py-4">
        <h1 className="text-3xl font-bold tracking-tight">分类</h1>
        <p className="text-muted-foreground">按分类浏览全部文章</p>
      </header>

      {categories.length === 0 ? (
        <EmptyState title="暂无分类" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.slug}
              href={`/u/${user.username}/category/${category.slug}`}
              className="flex flex-col gap-1 rounded-xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <span className="font-mono text-lg font-semibold">{category.name}</span>
              <span className="text-sm text-muted-foreground">
                {category._count.posts} 篇文章
                {category.description ? ` · ${category.description}` : ""}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
