import type { Metadata } from "next";
import Link from "next/link";
import dayjs from "dayjs";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { formatDateShort } from "@/lib/utils";
import { PageHeader } from "@/components/public/page-header";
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
    <div className="flex flex-col gap-10">
      <PageHeader
        title="归档"
        description={`共 ${posts.length} 篇文章，按发布时间收录`}
      />

      {posts.length === 0 ? (
        <EmptyState title="暂无归档文章" />
      ) : (
        <div className="flex flex-col gap-10">
          {Array.from(groups.entries()).map(([month, items]) => (
            <section key={month}>
              <div className="flex items-baseline gap-3 border-b border-border pb-2">
                <h2 className="font-mono text-sm font-semibold uppercase tracking-[0.25em]">
                  {month}
                </h2>
                <span className="tabular font-mono text-xs text-muted-foreground">
                  {items.length} 篇
                </span>
              </div>
              <ul className="flex flex-col border-l border-border pl-5">
                {items.map((post) => (
                  <li key={post.slug}>
                    <Link
                      href={`/u/${user.username}/blog/${post.slug}`}
                      className="group flex items-baseline justify-between gap-4 border-b border-border/60 py-3 transition-colors"
                    >
                      <span className="font-medium transition-colors group-hover:text-primary">
                        {post.title}
                      </span>
                      <span className="tabular shrink-0 font-mono text-xs text-muted-foreground">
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
