"use client";

import type { UpcomingItem } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { HudPanel } from "@/components/public/hud-panel";

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * 关于页重要日期面板（HUD 壳）：统一时间流——纪念日 ● 与目标截止 ◆ 按临近合并，
 * 逾期置顶标红；挂靠目标第二行缩进展示实时进度；每行可点击 → 日历跳月选中。
 */
export function MilestonesCard({
  rows,
  onFocusDate,
  className,
}: {
  rows: UpcomingItem[];
  onFocusDate?: (date: Date) => void;
  className?: string;
}) {
  return (
    <HudPanel
      index="03"
      en="TIMELINE"
      zh="重要日期"
      meta={rows.length > 0 ? `共 ${rows.length}` : "EMPTY"}
      className={className}
      bodyClassName="px-5 py-4"
    >
      {rows.length === 0 ? (
        <p className="flex flex-1 items-center justify-center py-6 text-sm text-muted-foreground/70">
          近期没有重要日期
        </p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((m) => {
            const isDeadline = m.kind === "deadline";
            const overdue = m.kind === "deadline" && m.overdue;
            // 判别收窄提前算好：deadline 分支没有 goal/yearly，直接内联访问会 TS 报错
            const goal = m.kind === "milestone" ? m.goal : null;
            const yearly = m.kind === "milestone" && m.yearly;
            const countLabel =
              m.daysUntil === 0
                ? isDeadline ? "今天截止" : "今天"
                : m.daysUntil < 0
                  ? `逾期 ${-m.daysUntil} 天`
                  : isDeadline
                    ? `剩 ${m.daysUntil} 天`
                    : `${m.daysUntil} 天后`;
            return (
              <li key={`${m.kind}-${m.id}`}>
                <button
                  type="button"
                  onClick={() => onFocusDate?.(m.nextDate)}
                  title="在日历中查看"
                  className="flex w-full items-baseline gap-3 border-b border-border/40 py-2.5 text-left transition-colors duration-200 last:border-b-0 hover:bg-accent/40 dark:border-white/[0.04]"
                >
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {pad2(m.nextDate.getMonth() + 1)}.{pad2(m.nextDate.getDate())}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-1.5">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "shrink-0 font-mono text-[9px] leading-none",
                          overdue ? "text-destructive" : "text-primary"
                        )}
                      >
                        {isDeadline ? "◆" : "●"}
                      </span>
                      <span className="truncate text-sm leading-6">
                        {m.title}
                        {yearly && (
                          <span className="ml-1.5 font-mono text-[10px] tracking-[0.14em] text-muted-foreground/60">
                            每年
                          </span>
                        )}
                      </span>
                    </span>
                    {goal && (
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground/80">
                        ↳ {goal.title} · {goal.progress}%
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-[10px] tabular-nums tracking-[0.08em]",
                      overdue
                        ? "text-destructive"
                        : m.daysUntil === 0
                          ? "text-primary"
                          : "text-muted-foreground/70"
                    )}
                  >
                    {countLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </HudPanel>
  );
}
