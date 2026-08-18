import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  basePath: string;
  /** 额外的查询参数（如搜索关键词），追加到分页链接中 */
  extraParams?: Record<string, string>;
}

function buildHref(
  basePath: string,
  page: number,
  extraParams?: Record<string, string>
): string {
  const params = new URLSearchParams();
  if (page > 1) params.set("page", String(page));
  for (const [key, value] of Object.entries(extraParams ?? {})) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function Pagination({ currentPage, totalPages, basePath, extraParams }: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  for (let i = 1; i <= totalPages; i += 1) {
    if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 1) {
      pages.push(i);
    }
  }

  const items: Array<number | "ellipsis"> = [];
  pages.forEach((page, index) => {
    if (index > 0 && page - pages[index - 1] > 1) items.push("ellipsis");
    items.push(page);
  });

  return (
    <nav className="flex items-center justify-center gap-1 py-8" aria-label="分页">
      <Link
        href={buildHref(basePath, currentPage - 1, extraParams)}
        aria-disabled={!currentPage || currentPage <= 1}
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-md border border-border text-sm transition-colors hover:bg-accent",
          currentPage <= 1 && "pointer-events-none opacity-40"
        )}
      >
        <ChevronLeft className="h-4 w-4" />
      </Link>

      {items.map((item, index) =>
        item === "ellipsis" ? (
          <span key={`ellipsis-${index}`} className="px-1 text-muted-foreground">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={buildHref(basePath, item, extraParams)}
            aria-current={item === currentPage ? "page" : undefined}
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-md border font-mono text-sm transition-colors",
              item === currentPage
                ? "border-primary bg-primary font-medium text-primary-foreground"
                : "border-border hover:bg-accent"
            )}
          >
            {item}
          </Link>
        )
      )}

      <Link
        href={buildHref(basePath, currentPage + 1, extraParams)}
        aria-disabled={currentPage >= totalPages}
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-md border border-border text-sm transition-colors hover:bg-accent",
          currentPage >= totalPages && "pointer-events-none opacity-40"
        )}
      >
        <ChevronRight className="h-4 w-4" />
      </Link>
    </nav>
  );
}
