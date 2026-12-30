import Link from "next/link";
import { Hash } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

export interface TagCloudItem {
  slug: string;
  name: string;
  count: number;
}

export function TagCloud({ tags, basePath = "/tag" }: { tags: TagCloudItem[]; basePath?: string }) {
  if (!tags.length) return <EmptyState title="暂无已发布内容的标签" />;
  const sorted = [...tags].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return <nav aria-label="标签目录" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {sorted.map(tag => <Link key={tag.slug} href={basePath + "/" + tag.slug}
      className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card/95 px-4 py-4 hover:border-primary/50">
      <Hash size={17} aria-hidden className="shrink-0 text-primary" />
      <span className="min-w-0 flex-1 break-words font-medium">{tag.name}</span>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{tag.count} 篇</span>
    </Link>)}
  </nav>;
}
