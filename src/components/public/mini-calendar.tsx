"use client";

import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  buildMonthGrid,
  dayItems,
  parseYMD,
  toYMD,
  type CalendarItem,
  type CalendarMilestone,
  type DeadlineGoal,
} from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { HudPanel } from "@/components/public/hud-panel";

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

const MONTH_EN = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

/** 当日详情条行：纪念日 ● / 截止 ◆，挂靠目标第二行缩进 */
function DetailRow({ item }: { item: CalendarItem }) {
  if (item.kind === "milestone") {
    return (
      <li className="flex flex-col gap-0.5">
        <p className="flex items-baseline gap-2 text-sm leading-6">
          <span aria-hidden="true" className="shrink-0 font-mono text-[10px] text-primary">●</span>
          {item.title}
          {item.yearly && (
            <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground/60">每年</span>
          )}
        </p>
        {item.goal && (
          <p className="pl-5 text-xs text-muted-foreground/80">
            ↳ {item.goal.title} · {item.goal.progress}%
          </p>
        )}
      </li>
    );
  }
  return (
    <li className="flex flex-col gap-0.5">
      <p className="flex items-baseline gap-2 text-sm leading-6">
        <span
          aria-hidden="true"
          className={cn(
            "shrink-0 font-mono text-[10px]",
            item.overdue && !item.done ? "text-destructive" : "text-primary"
          )}
        >
          ◆
        </span>
        <span
          className={cn(
            item.done && "text-muted-foreground line-through decoration-muted-foreground/50"
          )}
        >
          {item.title}
        </span>
      </p>
      <p
        className={cn(
          "pl-5 text-xs",
          item.overdue && !item.done ? "text-destructive/90" : "text-muted-foreground/80"
        )}
      >
        {item.done ? "已完成" : item.overdue ? "已逾期" : "截止"}
      </p>
    </li>
  );
}

/**
 * 关于页日历（HUD 面板，受控组件）：视图月与选中日由 LifeDashboard 下发。
 * ● 纪念日 / ◆ 目标截止（完成空心、逾期红）；有事项的日子可点击选中，
 * 网格下方展开当日详情；today 由服务端传入保证 SSR 一致。
 */
export function MiniCalendar({
  milestones,
  deadlines,
  today,
  view,
  selected,
  onViewChange,
  onToggleDay,
  className,
}: {
  milestones: CalendarMilestone[];
  deadlines: DeadlineGoal[];
  /** 服务端本地日期，如 2026-08-31 */
  today: string;
  view: { year: number; month: number };
  /** 选中日 YYYY-MM-DD；null = 未选 */
  selected: string | null;
  onViewChange: (next: { year: number; month: number }) => void;
  onToggleDay: (date: Date) => void;
  className?: string;
}) {
  const todayDate = useMemo(() => parseYMD(today), [today]);
  const cells = useMemo(
    () => buildMonthGrid(view.year, view.month, todayDate, milestones, deadlines),
    [view.year, view.month, todayDate, milestones, deadlines]
  );
  const selectedDate = useMemo(() => (selected ? parseYMD(selected) : null), [selected]);
  const detailItems = useMemo(
    () => (selectedDate ? dayItems(milestones, deadlines, selectedDate, todayDate) : []),
    [milestones, deadlines, selectedDate, todayDate]
  );

  function shift(delta: number) {
    const next = view.month + delta;
    if (next < 1) onViewChange({ year: view.year - 1, month: 12 });
    else if (next > 12) onViewChange({ year: view.year + 1, month: 1 });
    else onViewChange({ year: view.year, month: next });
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
      {/* 网格（统一渲染为 button：无事项日 tabIndex=-1 且不响应点击） */}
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
          const dateKey = toYMD(c.date);
          const isSelected = selected === dateKey;
          const hasItems = c.items.length > 0;
          const hasMilestone = c.items.some((i) => i.kind === "milestone");
          const deadlineItem = c.items.find(
            (i): i is Extract<CalendarItem, { kind: "deadline" }> => i.kind === "deadline"
          );
          const overdueDone = c.items.some(
            (i) => i.kind === "deadline" && !i.done && i.overdue
          );
          return (
            <button
              key={c.date.getTime()}
              type="button"
              tabIndex={hasItems ? 0 : -1}
              aria-pressed={hasItems ? isSelected : undefined}
              title={hasItems ? c.items.map((i) => i.title).join("、") : undefined}
              onClick={hasItems ? () => onToggleDay(c.date) : undefined}
              className={cn(
                "relative mx-auto flex h-8 w-8 flex-col items-center justify-center rounded-md text-[13px] tabular-nums transition-colors duration-200",
                hasItems ? "cursor-pointer hover:bg-accent/40" : "cursor-default",
                !c.inMonth && "opacity-30",
                overdueDone && "text-destructive",
                isSelected
                  ? "bg-accent/60 text-foreground"
                  : c.isToday && !isSelected
                    ? "font-semibold text-foreground"
                    : undefined
              )}
            >
              {c.date.getDate()}
              {/* 墨点：● 纪念日；◆ 截止（完成空心、未完成逾期红） */}
              {hasItems && (
                <span aria-hidden="true" className="absolute bottom-[2px] flex items-center gap-[2px]">
                  {hasMilestone && <span className="h-1 w-1 rounded-full bg-primary" />}
                  {deadlineItem && (
                    <span
                      className={cn(
                        "text-[7px] leading-none",
                        deadlineItem.done
                          ? "text-primary/50"
                          : deadlineItem.overdue
                            ? "text-destructive"
                            : "text-primary"
                      )}
                    >
                      {deadlineItem.done ? "◇" : "◆"}
                    </span>
                  )}
                </span>
              )}
              {c.isToday && !isSelected && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-md border border-primary/60"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* 图例 */}
      <p className="mt-2 flex items-center gap-3 font-mono text-[10px] tracking-[0.08em] text-muted-foreground/60">
        <span className="flex items-center gap-1">
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-primary" />
          纪念日
        </span>
        <span className="flex items-center gap-1">
          <span aria-hidden="true" className="text-[7px] leading-none text-primary">◆</span>
          截止
        </span>
      </p>

      {/* 当日详情条 */}
      {selectedDate && (
        <div className="mt-3 border-t border-border/60 pt-3 dark:border-white/[0.06]">
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground/70">
            {selected} · 当日
          </p>
          {detailItems.length === 0 ? (
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground/70">当日无事项</p>
          ) : (
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {detailItems.map((item) => (
                <DetailRow key={`${item.kind}-${item.id}`} item={item} />
              ))}
            </ul>
          )}
        </div>
      )}
    </HudPanel>
  );
}
