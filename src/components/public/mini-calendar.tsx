"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildMonthGrid, type CalendarMilestone } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { HudPanel } from "@/components/public/hud-panel";

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

const MONTH_EN = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

/**
 * 关于页小日历（HUD 仪表面板）：当月网格（周一起始、固定 6 行）、今日圈点、
 * 重要日期墨点标记（原生 title 提示）；‹ › 翻月，注记行随视图更新年月。
 * today 由服务端传入（YYYY-MM-DD），保证 SSR 与 hydration 一致。
 */
export function MiniCalendar({
  milestones,
  today,
  className,
}: {
  milestones: CalendarMilestone[];
  /** 服务端本地日期，如 2026-08-31 */
  today: string;
  className?: string;
}) {
  const [ty, tm, td] = today.split("-").map(Number);
  const todayDate = useMemo(() => new Date(ty, tm - 1, td), [ty, tm, td]);
  const [view, setView] = useState({ year: ty, month: tm });

  const cells = useMemo(
    () => buildMonthGrid(view.year, view.month, todayDate, milestones),
    [view.year, view.month, todayDate, milestones]
  );

  function shift(delta: number) {
    setView(({ year, month }) => {
      const next = month + delta;
      if (next < 1) return { year: year - 1, month: 12 };
      if (next > 12) return { year: year + 1, month: 1 };
      return { year, month: next };
    });
  }

  return (
    <HudPanel
      index="01"
      en="CALENDAR"
      zh={
        <>
          {view.month} <span className="text-base">月</span>
        </>
      }
      meta={`${view.year} · ${MONTH_EN[view.month - 1]}`}
      action={
        <>
          <button
            type="button"
            aria-label="上个月"
            onClick={() => shift(-1)}
            className="press flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="下个月"
            onClick={() => shift(1)}
            className="press flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      }
      className={className}
      bodyClassName="px-5 py-4"
    >
      {/* 网格 */}
      <div className="grid grid-cols-7 gap-y-0.5">
        {WEEKDAYS.map((w) => (
          <span
            key={w}
            className="flex h-6 items-center justify-center font-mono text-[10px] tracking-[0.1em] text-muted-foreground/70"
          >
            {w}
          </span>
        ))}
        {cells.map((c) => {
          const titles = c.milestones.map((m) => m.title).join("、");
          return (
            <div
              key={c.date.getTime()}
              title={titles || undefined}
              className={cn(
                "relative mx-auto flex h-8 w-8 flex-col items-center justify-center rounded-md text-[13px] tabular-nums transition-colors duration-200 hover:bg-accent/40",
                !c.inMonth && "opacity-30",
                c.milestones.length > 0 && "text-primary",
                c.isToday && "font-semibold text-foreground"
              )}
            >
              {c.date.getDate()}
              {c.milestones.length > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-[3px] h-1 w-1 rounded-full bg-primary"
                />
              )}
              {c.isToday && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-md border border-primary/60"
                />
              )}
            </div>
          );
        })}
      </div>
    </HudPanel>
  );
}
