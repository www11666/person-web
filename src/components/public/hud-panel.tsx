import { cn } from "@/lib/utils";

/**
 * 关于页 HUD 仪表面板壳：等宽索引行（01 // CALENDAR）+ 宋体标题 +
 * 坐标纸底纹 + 四角准星括（样式在 globals.css 的 .hud-panel）。
 * 纯展示件无 JS，服务端客户端两用；meta 渲染在索引行右端，
 * action 渲染在标题行右端（如日历翻月钮）。
 */
export function HudPanel({
  index,
  en,
  zh,
  meta,
  action,
  scan,
  className,
  bodyClassName,
  children,
}: {
  /** 面板序号（索引行首等宽数字，如 "01"） */
  index: string;
  /** 英文微标（等宽大写字，如 "CALENDAR"） */
  en: string;
  /** 宋体标题（如 "日历"）；不传则标题行整行让给 action */
  zh?: React.ReactNode;
  /** 索引行右端的等宽注记（如 "2026 · AUG"） */
  meta?: React.ReactNode;
  /** 标题行右端操作区 */
  action?: React.ReactNode;
  /** 入场显影扫描线（身份档案面板专用的一次性点缀） */
  scan?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "hud-panel relative flex flex-col rounded-lg border border-border/80 bg-card/70 shadow-[0_18px_50px_-30px_rgba(27,26,23,0.35)] backdrop-blur-md transition-colors duration-300 hover:border-primary/40 dark:border-white/[0.09] dark:bg-card/60 dark:shadow-[0_18px_50px_-30px_rgba(0,0,0,0.6)]",
        className
      )}
    >
      {/* 坐标纸底纹（inherit 圆角；后续内容均 relative，自然压在其上） */}
      <span aria-hidden="true" className="hud-grid pointer-events-none absolute inset-0" />

      {/* 索引行：01 // CALENDAR + 右端注记 */}
      <header className="relative flex items-center justify-between gap-3 px-5 pt-4">
        <p className="truncate font-mono text-[10px] tracking-[0.24em] text-muted-foreground/80">
          <span className="text-primary/90">{index}</span>
          <span aria-hidden="true" className="mx-1.5 text-muted-foreground/40">
            {"//"}
          </span>
          {en}
        </p>
        {meta != null && (
          <p className="shrink-0 font-mono text-[10px] tabular-nums tracking-[0.16em] text-muted-foreground/70">
            {meta}
          </p>
        )}
      </header>

      {/* 标题行：宋体 + 操作区 */}
      {(zh != null || action != null) && (
        <div className="relative flex items-center justify-between gap-3 px-5 pb-3 pt-1.5">
          {zh != null && (
            <h2 className="font-display text-xl font-medium leading-tight tracking-tight">{zh}</h2>
          )}
          {action != null && <div className="flex shrink-0 items-center gap-1">{action}</div>}
        </div>
      )}

      {/* 正文：上缘检线收口 */}
      <div
        className={cn(
          "relative flex flex-1 flex-col border-t border-border/60 dark:border-white/[0.06]",
          bodyClassName
        )}
      >
        {children}
      </div>

      {/* 入场扫描线：clip 在面板圆角内，扫过即隐 */}
      {scan && (
        <span aria-hidden="true" className="hud-scan-clip">
          <span className="hud-scan" />
        </span>
      )}
    </section>
  );
}
