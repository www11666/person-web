import Link from "next/link";
import Image from "next/image";
import { estimateReadingTime } from "@/lib/utils";
import type { PostListItem } from "@/types";
import { Spotlight } from "@/components/public/spotlight";

/**
 * 排检目录条目：序号｜日期+阅读元信息｜刻度标签+宋体标题+摘录｜封面缩略。
 * 整行可点（stretched link），标签为独立链接（避免嵌套 <a> 的非法结构）。
 * 入场显影升入（ink-rise），行表面带聚光（Spotlight → .spot-row）。
 */
export function PostCard({
  post,
  hrefPrefix = "/blog",
  index,
}: {
  post: PostListItem;
  hrefPrefix?: string;
  /** 排检序号（从 0 计）；不传则不渲染序号列位 */
  index?: number;
}) {
  const readingTime = post.readingTime ?? estimateReadingTime(post.content ?? "");
  const tagLinks = post.tags.map(({ tag }) => tag);
  const postHref = `${hrefPrefix}/${post.slug}`;
  // 去掉栏目路径（/blog、/essay 等），落到站点根，再拼 /tag/
  const tagBase = hrefPrefix.replace(/\/[^/]+$/, "");
  const d = post.publishedAt ? new Date(post.publishedAt) : null;
  const dateStr = d
    ? `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`
    : "未发布";

  return (
    <Spotlight
      className="ink-rise spot-row group relative grid gap-x-6 gap-y-2 py-6 transition-colors duration-200 hover:bg-accent/20 sm:grid-cols-[2.5rem_6.75rem_1fr_auto] sm:items-start sm:rounded-lg sm:px-3 sm:-mx-3"
      style={index !== undefined ? ({ "--rise-i": index } as React.CSSProperties) : undefined}
    >
      {/* 左侧 accent 竖线指示器 */}
      <div
        className="absolute left-0 top-1/2 -translate-y-1/2 h-0 w-0 rounded-r bg-primary transition-all duration-300 group-hover:h-6 group-hover:w-0.5"
        aria-hidden="true"
      />

      {/* 排检序号：宋体幽灵数字，hover 显影 */}
      <p
        className="hidden pt-0.5 font-display text-2xl font-semibold leading-none text-foreground/10 transition-colors duration-300 group-hover:text-primary/70 sm:block"
        aria-hidden="true"
      >
        {index !== undefined ? String(index + 1).padStart(2, "0") : ""}
      </p>

      {/* 日期 + 阅读元信息（等宽数字，窄列防换行） */}
      <div className="sm:pt-px">
        <p className="tabular font-mono text-[13px] leading-5 text-muted-foreground">{dateStr}</p>
        <p className="mt-1 font-mono text-[11px] leading-4 text-muted-foreground/60 transition-colors duration-200 group-hover:text-muted-foreground">
          {readingTime} 分钟 · {post.views} 阅
        </p>
      </div>

      {/* 主体 */}
      <div className="min-w-0">
        {/* 刻度标签：方点 + 栏目名（替代胶囊徽章） */}
        {post.category && (
          <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] tracking-[0.14em] text-primary/90">
            <span aria-hidden="true" className="h-1.5 w-1.5 bg-primary/75" />
            {post.category.name}
          </p>
        )}

        <h2 className="font-display text-xl font-semibold leading-snug tracking-tight sm:text-2xl">
          <span className="underline-accent inline-block transition-transform duration-300 ease-out group-hover:translate-x-1">
            {post.title}
          </span>
        </h2>

        {post.excerpt && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {post.excerpt}
          </p>
        )}

        {tagLinks.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {tagLinks.map((tag) => (
              <Link
                key={tag.slug}
                href={`${tagBase}/tag/${tag.slug}`}
                className="relative z-10 inline-flex items-center py-1 font-mono text-xs text-muted-foreground underline-offset-2 transition-colors hover:text-primary hover:underline"
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* 封面缩略（桌面端行内） */}
      {post.coverImage && (
        <div className="hidden h-[4.5rem] w-32 shrink-0 overflow-hidden rounded-md border border-border bg-muted sm:block">
          <Image
            src={post.coverImage}
            alt=""
            width={128}
            height={72}
            sizes="8rem"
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
    </Spotlight>
  );
}
