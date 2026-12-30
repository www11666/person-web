import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { PostListItem } from "@/types";
import styles from "./recent-articles.module.css";

const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Shanghai",
});

function ArticleDate({ date }: { date: Date | null }) {
  return date && <time dateTime={date.toISOString()} className="tabular-nums">{dateFormat.format(date)}</time>;
}

export function RecentArticles({ posts, postHrefPrefix }: { posts: PostListItem[]; postHrefPrefix: string }) {
  const [latest, ...others] = posts;
  if (!latest) return null;

  function articleRow(post: PostListItem) {
    return (
      <li key={post.id}>
        <Link href={postHrefPrefix + "/" + post.slug}
          className={`${styles.row} article-press group flex items-center justify-between gap-4 rounded-sm py-3.5 focus-visible:outline-ring`}>
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
              <ArticleDate date={post.publishedAt} />
              {post.category?.name && <span>{post.category.name}</span>}
            </div>
            <h3 className="break-words text-base font-medium leading-6 group-hover:text-primary">{post.title}</h3>
          </div>
          <ArrowUpRight aria-hidden size={16} className="shrink-0 text-muted-foreground group-hover:text-primary" />
        </Link>
      </li>
    );
  }

  return (
    <div className={others.length ? "grid items-start gap-5 md:grid-cols-[1.12fr_1fr] md:gap-7" : ""}>
      <article className="min-w-0">
        <Link href={postHrefPrefix + "/" + latest.slug} className={`${styles.feature} article-press group block overflow-hidden rounded-xl border border-border bg-card focus-visible:outline-ring`}>
          {latest.coverImage && <div className="relative aspect-[2.6/1] overflow-hidden">
            <Image src={latest.coverImage} alt="" fill sizes="(min-width: 768px) 460px, 90vw" className="object-cover" />
          </div>}
          <div className="bg-gradient-to-br from-primary/[0.055] to-transparent p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="border-l-2 border-primary pl-2 font-medium text-foreground">最新发布</span>
              <ArticleDate date={latest.publishedAt} />
              {latest.category?.name && <span>{latest.category.name}</span>}
            </div>
            <h3 className="mt-5 break-words font-display text-2xl font-semibold leading-snug tracking-tight group-hover:text-primary sm:text-3xl">{latest.title}</h3>
            {latest.excerpt && <p className="mt-3 line-clamp-3 break-words text-sm leading-7 text-muted-foreground">{latest.excerpt}</p>}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
              <span>{latest.readingTime} 分钟 · {latest.views} 次阅读</span>
              <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">阅读全文 <ArrowRight size={15} aria-hidden /></span>
            </div>
          </div>
        </Link>
      </article>
      {others.length > 0 && <div className="min-w-0">
        <ul className="divide-y divide-border">{others.slice(0, 3).map(articleRow)}</ul>
        {others.length > 3 && <details className="border-t border-border">
          <summary className="cursor-pointer py-3 text-sm text-muted-foreground hover:text-foreground">更多近作（{others.length - 3}）</summary>
          <ul className="divide-y divide-border">{others.slice(3).map(articleRow)}</ul>
        </details>}
      </div>}
    </div>
  );
}
