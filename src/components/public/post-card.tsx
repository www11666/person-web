import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { formatDate, estimateReadingTime } from "@/lib/utils";
import type { PostListItem } from "@/types";

/**
 * 排检目录条目：日期｜标题+摘录｜标签｜封面缩略。
 * 整行可点（stretched link），标签为独立链接（避免嵌套 <a> 的非法结构）。
 */
export function PostCard({ post, hrefPrefix = "/blog" }: { post: PostListItem; hrefPrefix?: string }) {
  const readingTime = estimateReadingTime(post.content ?? "");
  const tagLinks = post.tags.map(({ tag }) => tag);
  const postHref = `${hrefPrefix}/${post.slug}`;
  // 去掉栏目路径（/blog、/essay 等），落到站点根，再拼 /tag/
  const tagBase = hrefPrefix.replace(/\/[^/]+$/, "");

  return (
    <div className="group relative grid gap-x-6 gap-y-2 py-5 sm:grid-cols-[6.5rem_1fr_auto] sm:items-start">
      {/* 日期（等宽数字） */}
      <div className="sm:pt-0.5">
        <p className="tabular font-mono text-[13px] text-muted-foreground">
          {post.publishedAt ? formatDate(post.publishedAt) : "未发布"}
        </p>
        <p className="mt-0.5 hidden font-mono text-[11px] text-muted-foreground/60 sm:block">
          {readingTime} 分钟读 · {post.views} 次阅
        </p>
      </div>

      {/* 主体 */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {post.category && (
            <Badge variant="secondary" className="shrink-0 px-2 py-0.5 text-[11px]">
              {post.category.name}
            </Badge>
          )}
          <h2 className="text-lg font-semibold leading-snug tracking-tight transition-colors duration-300 group-hover:text-primary">
            {post.title}
          </h2>
        </div>

        {post.excerpt && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {post.excerpt}
          </p>
        )}

        {tagLinks.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {tagLinks.map((tag) => (
              <Link
                key={tag.slug}
                href={`${tagBase}/tag/${tag.slug}`}
                className="font-mono text-xs text-muted-foreground underline-offset-2 transition-colors hover:text-primary hover:underline"
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* 封面缩略（桌面端行内） */}
      {post.coverImage && (
        <div className="hidden h-20 w-28 shrink-0 overflow-hidden rounded-md border border-border bg-muted sm:block">
          <Image
            src={post.coverImage}
            alt=""
            width={112}
            height={80}
            sizes="7rem"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
      )}

      {/* 整行拉伸链接 */}
      <Link
        href={postHref}
        aria-label={post.title}
        className="absolute inset-0 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-ring"
      />
    </div>
  );
}