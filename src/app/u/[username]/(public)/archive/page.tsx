import type { Metadata } from "next";
import Link from "next/link";
import dayjs from "dayjs";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { formatDateShort } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "归档",
  description: "按年月时间线浏览全部文章",
};

interface ArchiveItem {
  title: string;
  slug: string;
  publishedAt: Date | null;
}

export default async function ArchivePage({ params }: { params: { username: string } }) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const posts = await prisma.post.findMany({
    where: {
      type: "POST",
      status: "PUBLISHED",
      publishedAt: { not: null },
      authorId: user.id,
    },
    orderBy: { publishedAt: "desc" },
    select: { title: true, slug: true, publishedAt: true },
  });

  const groups = new Map<string, ArchiveItem[]>();
  for (const post of posts) {
    if (!post.publishedAt) continue;
    const key = dayjs(post.publishedAt).format("YYYY年MM月");
    const items = groups.get(key) ?? [];
    items.push(post);
    groups.set(key, items);
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2 py-4">
        <h1 className="text-3xl font-bold tracking-tight">归档</h1>
        <p className="text-muted-foreground">
          共 {posts.length} 篇文章，按发布时间排序
        </p>
      </header>

      {posts.length === 0 ? (
        <EmptyState title="暂无归档文章" />
      ) : (
        <div className="flex flex-col gap-8">
          {Array.from(groups.entries()).map(([month, items]) => (
            <section key={month}>
              <h2 className="mb-4 flex items-center gap-3 text-xl font-semibold tracking-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
                  {month.slice(5, 7).replace(/^0/, "")}月
                </span>
                {month}
                <span className="text-sm font-normal text-muted-foreground">
                  {items.length} 篇
                </span>
              </h2>
              <ul className="relative space-y-3 border-l border-border pl-6">
                {items.map((post) => (
                  <li key={post.slug} className="relative">
                    <span className="absolute -left-[27px] top-2 h-2.5 w-2.5 rounded-full border-2 border-primary bg-background" />
                    <Link
                      href={`/u/${user.username}/blog/${post.slug}`}
                      className="group flex items-baseline justify-between gap-4 rounded-md py-1 transition-colors hover:text-primary"
                    >
                      <span className="font-medium transition-colors group-hover:text-primary">
                        {post.title}
                      </span>
                      <span className="shrink-0 text-sm text-muted-foreground">
                        {formatDateShort(post.publishedAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
