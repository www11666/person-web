import Link from "next/link";
import { cn } from "@/lib/utils";

export interface TagCloudItem {
  slug: string;
  name: string;
  count: number;
}

/** 根据文章数量缩放标签字号，形成标签云效果 */
function fontSizeByCount(count: number, max: number): string {
  const ratio = max > 1 ? count / max : 0.5;
  if (ratio > 0.8) return "text-xl";
  if (ratio > 0.55) return "text-lg";
  if (ratio > 0.3) return "text-base";
  return "text-sm";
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
    <div className="flex flex-wrap items-center gap-3">
      {tags.map((tag) => (
        <Link
          key={tag.slug}
          href={`${basePath}/${tag.slug}`}
          className={cn(
            "rounded-full border border-border px-4 py-1.5 font-mono font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary",
            fontSizeByCount(tag.count, maxCount)
          )}
        >
          {tag.name}
          <span className="ml-1.5 text-xs text-muted-foreground/70">{tag.count}</span>
        </Link>
      ))}
    </div>
  );
}
