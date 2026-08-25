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

/** 目录索引式分页：数字为排检编号，active 项带强调下划线；无盒子。 */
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
    <nav
      className="flex items-center justify-center gap-0.5 border-t border-border py-8 font-mono text-sm"
      aria-label="分页"
    >
      <Link
        href={buildHref(basePath, currentPage - 1, extraParams)}
        aria-disabled={!currentPage || currentPage <= 1}
        aria-label="上一页"
        className={cn(
          "press flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-primary",
          currentPage <= 1 && "pointer-events-none opacity-40"
        )}
      >
        <ChevronLeft className="h-4 w-4" />
      </Link>

      {items.map((item, index) =>
        item === "ellipsis" ? (
          <span key={`ellipsis-${index}`} className="px-1.5 text-muted-foreground">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={buildHref(basePath, item, extraParams)}
            aria-current={item === currentPage ? "page" : undefined}
            className={cn(
              "relative flex h-8 min-w-8 items-center justify-center px-1.5 transition-colors hover:text-primary",
              item === currentPage ? "font-semibold text-primary" : "text-foreground"
            )}
          >
            {item}
            {item === currentPage && (
              <span
                aria-hidden="true"
                className="absolute inset-x-1 bottom-0.5 h-[2px] rounded-full bg-primary"
              />
            )}
          </Link>
        )
      )}

      <Link
        href={buildHref(basePath, currentPage + 1, extraParams)}
        aria-disabled={currentPage >= totalPages}
        aria-label="下一页"
        className={cn(
          "press flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-primary",
          currentPage >= totalPages && "pointer-events-none opacity-40"
        )}
      >
        <ChevronRight className="h-4 w-4" />
      </Link>
    </nav>
  );
}