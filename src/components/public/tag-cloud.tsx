import { EmptyState } from "@/components/ui/empty-state";
import { TagIndex, type TagIndexItem } from "@/components/public/tag-index";

export interface TagCloudItem {
  slug: string;
  name: string;
  count: number;
}

/** 标签目录：标尺行 + 目次。行级交互（聚光/计数/流光）隔离在 TagIndex 客户端组件。 */
export function TagCloud({
  tags,
  basePath = "/tag",
}: {
  tags: TagCloudItem[];
  basePath?: string;
}) {
  if (tags.length === 0) {
    return <EmptyState title="暂无标签" description="在后台给文章加上标签后，会收录在此" />;
  }

  /* 篇数降序，同数按名称 */
  const sorted: TagIndexItem[] = [...tags].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name)
  );

  return (
    <div>
      {/* 目录标尺：枚数起题，检线横出（归档年卷同款） */}
      <div className="flex items-baseline gap-4 sm:gap-6">
        <span
          className="arch-rise shrink-0 font-display text-xl font-semibold tracking-tight sm:text-2xl"
          style={{ "--rise-i": 0 } as React.CSSProperties}
        >
          共 {sorted.length} 枚
        </span>
        <span aria-hidden="true" className="arch-rule h-px flex-1 origin-left bg-border" />
      </div>

      <div className="mt-2 sm:mt-3">
        <TagIndex tags={sorted} basePath={basePath} />
      </div>
    </div>
  );
}
