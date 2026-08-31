"use client";

import Link from "next/link";
import { CountUp } from "@/components/public/count-up";
import { Spotlight } from "@/components/public/spotlight";

export interface TagIndexItem {
  slug: string;
  name: string;
  count: number;
}

/**
 * 标签目次行：聚光随指尖（Spotlight）、篇数滚动、引导线流光。
 * 事件由 Spotlight 在 li 上接管，变量沿子树继承到 .spot-row 行表面。
 */
export function TagIndex({
  tags,
  basePath = "/tag",
}: {
  tags: TagIndexItem[];
  basePath?: string;
}) {
  return (
    <nav aria-label="标签目录" className="-mx-3">
      <ul className="flex flex-col">
        {tags.map((tag, i) => (
          <Spotlight
            key={tag.slug}
            as="li"
            className="ink-rise"
            style={{ "--rise-i": i + 1 } as React.CSSProperties}
          >
            <Link
              href={`${basePath}/${tag.slug}`}
              className="spot-row group flex items-center gap-x-4 rounded-lg px-3 py-4 outline-none transition-colors duration-200 hover:bg-accent/10 focus-visible:bg-accent/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="underline-accent shrink-0 font-display text-lg font-medium leading-snug tracking-tight transition-transform duration-300 ease-out group-hover:translate-x-1 sm:text-xl">
                {tag.name}
              </span>

              {/* 目次引导线：入场横出，hover 染墨并流光一道 */}
              <span
                aria-hidden="true"
                className="tag-leader h-px min-w-4 flex-1 origin-left bg-border transition-colors duration-300 group-hover:bg-primary/60"
              />

              <span className="tabular shrink-0 font-mono text-[13px] text-muted-foreground transition-colors duration-300 group-hover:text-primary">
                <CountUp
                  value={String(tag.count)}
                  delay={Math.min(i + 1, 12) * 55}
                  className="tabular"
                />{" "}
                篇
              </span>
            </Link>
          </Spotlight>
        ))}
      </ul>
    </nav>
  );
}
