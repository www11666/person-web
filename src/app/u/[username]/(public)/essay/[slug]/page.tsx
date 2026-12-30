import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { extractHeadings } from "@/lib/markdown";
import { formatDate, estimateReadingTime } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { Toc } from "@/components/public/toc";
import { ReadingProgress } from "@/components/public/reading-progress";
import { PrevNextNav } from "@/components/public/prev-next-nav";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export interface EssayPageProps {
  params: Promise<{ username: string; slug: string }>;
}

export async function generateMetadata({
  params: routeParams,
}: EssayPageProps): Promise<Metadata> {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) {
    return { title: "杂谈不存在" };
  }

  const post = await prisma.post.findFirst({
    where: { status: "PUBLISHED", publishedAt: { lte: new Date() }, slug: params.slug, type: "ESSAY", authorId: user.id },
    select: {
      title: true,
      slug: true,
      excerpt: true,
      coverImage: true,
      publishedAt: true,
      status: true,
      category: { select: { name: true } },
      author: { select: { name: true } },
    },
  });

  if (!post) {
    return { title: "杂谈不存在" };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  return {
    title: post.title,
    description: post.excerpt ?? `阅读《${post.title}》`,
    alternates: { canonical: `${siteUrl}/u/${params.username}/essay/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt ?? undefined,
      images: post.coverImage
        ? [
            post.coverImage.startsWith("http")
              ? post.coverImage
              : `${siteUrl}${post.coverImage.startsWith("/") ? "" : "/"}${post.coverImage}`,
          ]
        : undefined,
      publishedTime: post.publishedAt?.toISOString(),
      authors: [post.author.name],
    },
  };
}

export default async function EssayDetailPage({ params: routeParams }: EssayPageProps) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const post = await prisma.post.findFirst({
    where: { status: "PUBLISHED", publishedAt: { lte: new Date() }, slug: params.slug, type: "ESSAY", authorId: user.id },
    include: {
      category: true,
      author: { select: { name: true, avatar: true } },
      tags: { select: { tag: { select: { name: true, slug: true } } } },
    },
  });

  if (!post) {
    notFound();
  }

  const headings = extractHeadings(post.content);
  const readingTime = estimateReadingTime(post.content);

  const publishedAt = post.publishedAt;
  const [prev, next] = await Promise.all([
    publishedAt
      ? prisma.post.findFirst({
          where: {
            type: "ESSAY",
            status: "PUBLISHED",
            publishedAt: { lt: publishedAt },
            authorId: user.id,
          },
          orderBy: { publishedAt: "desc" },
          select: { slug: true, title: true },
        })
      : Promise.resolve(null),
    publishedAt
      ? prisma.post.findFirst({
          where: {
            type: "ESSAY",
            status: "PUBLISHED",
            publishedAt: { gt: publishedAt, lte: new Date() },
            authorId: user.id,
          },
          orderBy: { publishedAt: "asc" },
          select: { slug: true, title: true },
        })
      : Promise.resolve(null),
  ]);

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_220px]">
      <article className="min-w-0">
        <ReadingProgress />

        <Link
          href={`/u/${user.username}/essay`}
          className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          返回杂谈
        </Link>

        <header key={post.id} className="article-heading-enter mb-10 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[13px] text-muted-foreground">
            <Badge variant="secondary" className="px-2 py-0.5 text-[11px]">
              {post.category.name}
            </Badge>
            <span className="tabular">{formatDate(post.publishedAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular">约 {readingTime} 分钟</span>
            <span aria-hidden="true">·</span>
            <span className="tabular">{post.views} 次浏览</span>
          </div>

          <h1 className="text-[2rem] font-bold leading-tight tracking-tight sm:text-[2.75rem] sm:leading-[1.15]">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">{post.excerpt}</p>
          )}

          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {post.tags.map(({ tag }) => (
                <Link
                  key={tag.slug}
                  href={`/u/${user.username}/tag/${tag.slug}`}
                  className="font-mono text-[13px] text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                >
                  #{tag.name}
                </Link>
              ))}
            </div>
          )}
        </header>

        {post.coverImage && (
          <div className="relative mb-10 aspect-[16/9] w-full overflow-hidden rounded-md border border-border">
            <Image
              src={post.coverImage}
              alt={post.title}
              fill
              priority
              sizes="(min-width: 1024px) 720px, 100vw"
              className="object-cover"
            />
          </div>
        )}

        <MarkdownRenderer content={post.content} />

        <PrevNextNav prev={prev} next={next} basePath={`/u/${user.username}/essay`} />
      </article>

      {headings.length > 0 && (
        <aside className="hidden xl:block">
          <Toc items={headings} />
        </aside>
      )}
    </div>
  );
}
