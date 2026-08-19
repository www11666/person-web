import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Eye, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate, estimateReadingTime } from "@/lib/utils";
import type { PostListItem } from "@/types";

export function PostCard({ post, hrefPrefix = "/blog" }: { post: PostListItem; hrefPrefix?: string }) {
  const readingTime = estimateReadingTime(post.content ?? "");

  return (
    <article className="group overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
      <Link href={`${hrefPrefix}/${post.slug}`} className="block">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
          {post.coverImage ? (
            <Image
              src={post.coverImage}
              alt={post.title}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-muted text-4xl font-bold text-muted-foreground/30">
              <span className="font-mono">{post.title.charAt(0)}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
            <Badge variant="secondary" className="px-2 py-0.5">
              {post.category.name}
            </Badge>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatDate(post.publishedAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              {post.views}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {readingTime} 分钟
            </span>
          </div>

          <h2 className="font-mono text-lg font-semibold leading-snug tracking-tight transition-colors group-hover:text-primary">
            {post.title}
          </h2>

          {post.excerpt && (
            <p className="line-clamp-2 text-sm text-muted-foreground">{post.excerpt}</p>
          )}

          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {post.tags.map(({ tag }) => (
                <Link
                  key={tag.slug}
                  // 去掉最后一段栏目路径（/blog、/essay 等），落到站点根路径，再拼接 /tag/ 标签链接
                  href={`${hrefPrefix.replace(/\/[^/]+$/, "")}/tag/${tag.slug}`}
                  className="font-mono text-xs text-muted-foreground transition-colors hover:text-primary"
                >
                  #{tag.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </Link>
    </article>
  );
}
