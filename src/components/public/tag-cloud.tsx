import Link from "next/link";
import { cn } from "@/lib/utils";

export interface TagCloudItem {
  slug: string;
  name: string;
  count: number;
}

/** 按文章数量缩放字号，形成标签云；目录索引式内联条目。 */
function fontSizeByCount(count: number, max: number): string {
  const ratio = max > 1 ? count / max : 0.5;
  if (ratio > 0.8) return "text-lg";
  if (ratio > 0.55) return "text-base";
  if (ratio > 0.3) return "text-sm";
  return "text-[13px]";
}

export function TagCloud({
  tags,
  basePath = "/tag",
}: {
  tags: TagCloudItem[];
  basePath?: string;
}) {
  if (tags.length === 0) {
    return <p className="text-sm text-muted-foreground">暂无标签</p>;
  }

  const maxCount = Math.max(...tags.map((tag) => tag.count), 1);

  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 border-y border-border py-6">
      {tags.map((tag) => (
        <Link
          key={tag.slug}
          href={`${basePath}/${tag.slug}`}
          className={cn(
            "group font-mono text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline",
            fontSizeByCount(tag.count, maxCount)
          )}
        >
          <span className="font-semibold text-foreground transition-colors group-hover:text-primary">
            #
          </span>
          {tag.name}
          <span className="tabular ml-0.5 text-xs text-muted-foreground/70">·{tag.count}</span>
        </Link>
      ))}
    </div>
  );
}