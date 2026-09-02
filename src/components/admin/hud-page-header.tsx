import { cn } from "@/lib/utils";

/**
 * 模块页头：mono 模块编号 + 宋体标题，左舷群青刻线压阵；
 * actions 槽放本页主操作（写文章等）。
 */
export function HudPageHeader({
  code,
  title,
  sub,
  actions,
  className,
}: {
  code: string;
  title: string;
  sub?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="relative pl-4">
        <span
          className="absolute left-0 top-1 h-[calc(100%-8px)] w-0.5 bg-primary"
          aria-hidden="true"
        />
        <p className="font-mono text-[10px] tracking-[0.3em] text-primary/70">
          MOD.{code}
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">
          {title}
        </h1>
        {sub && <p className="mt-1.5 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
