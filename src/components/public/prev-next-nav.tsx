import Link from "next/link";

export interface PrevNextPost {
  slug: string;
  title: string;
}

/** 上一篇 / 下一篇：编辑式文本行（hairline 分隔），无盒子。 */
export function PrevNextNav({
  prev,
  next,
  basePath = "/blog",
}: {
  prev: PrevNextPost | null;
  next: PrevNextPost | null;
  basePath?: string;
}) {
  return (
    <nav
      aria-label="上一篇 / 下一篇"
      className="mt-14 grid border-t border-border sm:grid-cols-2 sm:divide-x sm:divide-border"
    >
      {prev ? (
        <Link
          href={`${basePath}/${prev.slug}`}
          className="group py-7 pr-6 transition-colors"
        >
          <p className="font-mono text-xs text-muted-foreground transition-colors group-hover:text-primary">
            ‹ 上一篇
          </p>
          <p className="mt-2 line-clamp-2 text-base font-medium leading-snug transition-colors group-hover:text-primary">
            {prev.title}
          </p>
        </Link>
      ) : (
        <div />
      )}
      {next ? (
        <Link
          href={`${basePath}/${next.slug}`}
          className="group py-7 pl-6 text-right transition-colors sm:border-l sm:border-border"
        >
          <p className="font-mono text-xs text-muted-foreground transition-colors group-hover:text-primary">
            下一篇 ›
          </p>
          <p className="mt-2 line-clamp-2 text-base font-medium leading-snug transition-colors group-hover:text-primary">
            {next.title}
          </p>
        </Link>
      ) : (
        <div />
      )}
    </nav>
  );
}