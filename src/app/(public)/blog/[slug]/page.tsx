import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Eye, Clock, ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { extractHeadings } from "@/lib/markdown";
import { formatDate, estimateReadingTime, safeJsonLd } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { Toc } from "@/components/public/toc";
import { ReadingProgress } from "@/components/public/reading-progress";
import { CommentSection } from "@/components/public/comment-section";
import { PrevNextNav } from "@/components/public/prev-next-nav";
import { ViewCounter } from "@/components/public/view-counter";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export interface BlogPostPageProps {
  params: { slug: string };
}

export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const post = await prisma.post.findUnique({
    where: { slug: params.slug },
    select: {
      title: true,
      excerpt: true,
      coverImage: true,
      publishedAt: true,
      status: true,
      category: { select: { name: true } },
      author: { select: { name: true } },
    },
  });

  if (!post || post.status !== "PUBLISHED") {
    return { title: "文章不存在" };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  return {
    title: post.title,
    description: post.excerpt ?? `阅读《${post.title}》`,
    alternates: { canonical: `${siteUrl}/blog/${params.slug}` },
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

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const [post, setting] = await Promise.all([
    prisma.post.findUnique({
      where: { slug: params.slug },
      include: {
        category: true,
        author: { select: { name: true, avatar: true } },
        tags: { select: { tag: { select: { name: true, slug: true } } } },
      },
    }),
    prisma.siteSetting.findUnique({
      where: { id: "singleton" },
      select: { siteTitle: true, commentEnabled: true },
    }),
  ]);

  if (!post || post.status !== "PUBLISHED") {
    notFound();
  }

  const headings = extractHeadings(post.content);
  const readingTime = estimateReadingTime(post.content);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const coverUrl = post.coverImage
    ? post.coverImage.startsWith("http")
      ? post.coverImage
      : `${siteUrl}${post.coverImage.startsWith("/") ? "" : "/"}${post.coverImage}`
    : undefined;

  const publishedAt = post.publishedAt;
  const [prev, next] = await Promise.all([
    publishedAt
      ? prisma.post.findFirst({
          where: { status: "PUBLISHED", publishedAt: { lt: publishedAt } },
          orderBy: { publishedAt: "desc" },
          select: { slug: true, title: true },
        })
      : Promise.resolve(null),
    publishedAt
      ? prisma.post.findFirst({
          where: { status: "PUBLISHED", publishedAt: { gt: publishedAt } },
          orderBy: { publishedAt: "asc" },
          select: { slug: true, title: true },
        })
      : Promise.resolve(null),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt ?? undefined,
    image: coverUrl,
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: {
      "@type": "Person",
      name: post.author.name,
    },
    publisher: {
      "@type": "Organization",
      name: setting?.siteTitle ?? post.author.name,
    },
    mainEntityOfPage: `${siteUrl}/blog/${post.slug}`,
  };

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_220px]">
      <article className="min-w-0">
        <ReadingProgress />

        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          返回首页
        </Link>

        <header className="mb-8 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 font-mono text-sm text-muted-foreground">
            <Badge variant="secondary">{post.category.name}</Badge>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-4 w-4" />
              {formatDate(post.publishedAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-4 w-4" />
              <ViewCounter slug={post.slug} initialViews={post.views} />
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4" />
              约 {readingTime} 分钟
            </span>
          </div>

          <h1 className="font-mono text-3xl font-bold tracking-tight sm:text-4xl">{post.title}</h1>

          {post.excerpt && (
            <p className="text-lg leading-relaxed text-muted-foreground">{post.excerpt}</p>
          )}

          <div className="flex flex-wrap gap-2">
            {post.tags.map(({ tag }) => (
              <Link
                key={tag.slug}
                href={`/tag/${tag.slug}`}
                className="font-mono text-sm text-muted-foreground transition-colors hover:text-primary"
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        </header>

        {post.coverImage && (
          <div className="relative mb-8 aspect-[16/9] w-full overflow-hidden rounded-xl border border-border">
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

        <PrevNextNav prev={prev} next={next} />

        {setting?.commentEnabled !== false && <CommentSection postId={post.id} />}
      </article>

      {headings.length > 0 && (
        <aside className="hidden xl:block">
          <Toc items={headings} />
        </aside>
      )}

      {/* JSON-LD 结构化数据 */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
    </div>
  );
}
