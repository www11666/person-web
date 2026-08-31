"use client";

import { deadlineStatus, parseYMD, type DeadlineTone } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { HudPanel } from "@/components/public/hud-panel";

export interface GoalView {
  id: string;
  title: string;
  detail: string | null;
  progress: number;
  done: boolean;
  /** 截止日（本地零点）；null = 无期限 */
  targetDate: Date | null;
}

/** 右侧状态文字色调：仅字色/字重，不加色块 */
const TONE_CLASS: Record<DeadlineTone, string> = {
  normal: "text-muted-foreground/80",
  soon: "text-primary",
  today: "text-primary font-medium",
  overdue: "text-destructive",
  done: "text-muted-foreground/80",
};

/**
 * 关于页目标面板（HUD 壳）：未完成按后台排序在前，逾期未完成沉顶（红），
 * 完成沉底划线置灰；有截止日的行显示倒计时并可点击 → 日历跳到截止月。
 */
export function GoalsCard({
  goals,
  today,
  onFocusDate,
  className,
}: {
  goals: GoalView[];
  /** 服务端本地日期（YYYY-MM-DD），倒计时基准 */
  today: string;
  onFocusDate?: (date: Date) => void;
  className?: string;
}) {
  const todayDate = parseYMD(today);
  const doneCount = goals.filter((g) => g.done).length;

  // 排序档位：0 = 逾期未完成（沉顶，最久逾期在前）→ 1 = 未完成（按原顺序）→ 2 = 完成（沉底）
  const rank = (g: GoalView): 0 | 1 | 2 => {
    if (g.done) return 2;
    return g.targetDate && deadlineStatus(g.targetDate, todayDate, false).tone === "overdue"
      ? 0
      : 1;
  };
  const sorted = [...goals].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (ra === 0 && a.targetDate && b.targetDate) {
      return a.targetDate.getTime() - b.targetDate.getTime();
    }
    return 0; // 稳定排序，保持服务端 sortOrder 与既定顺序
  });

  return (
    <HudPanel
      index="02"
      en="OBJECTIVES"
      zh="目标清单"
      meta={goals.length > 0 ? `${doneCount}/${goals.length}` : "EMPTY"}
      className={className}
      bodyClassName="px-5 py-4"
    >
      {sorted.length === 0 ? (
        <p className="flex flex-1 items-center justify-center py-12 text-sm text-muted-foreground/70">
          目标清单还空着
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {sorted.map((g) => {
            const status = g.targetDate ? deadlineStatus(g.targetDate, todayDate, g.done) : null;
            const clickable = g.targetDate != null && onFocusDate != null;
            const body = (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    className={cn(
                      "truncate text-sm leading-6",
                      g.done && "text-muted-foreground line-through decoration-muted-foreground/50"
                    )}
                  >
                    {g.title}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-[10px] tabular-nums tracking-[0.04em]",
                      status ? TONE_CLASS[status.tone] : "text-muted-foreground/80"
                    )}
                  >
                    {status
                      ? g.done
                        ? "完成"
                        : `${g.progress}% · ${status.label}`
                      : `${g.progress}%`}
                  </span>
                </div>
                {g.detail && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground/80">{g.detail}</p>
                )}
                <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-muted">
                  <div
                    aria-hidden="true"
                    className={cn(
                      "h-full rounded-full transition-[width] duration-500",
                      status?.tone === "overdue"
                        ? "bg-destructive/80"
                        : g.done
                          ? "bg-primary/60"
                          : "bg-primary"
                    )}
                    style={{ width: `${g.done ? 100 : g.progress}%` }}
                  />
                </div>
              </>
            );
            return (
              <li key={g.id}>
                {clickable && g.targetDate ? (
                  <button
                    type="button"
                    onClick={() => onFocusDate?.(g.targetDate as Date)}
                    title="在日历中查看截止日"
                    className={cn(
                      "w-full rounded-lg px-2 py-2 text-left transition-colors duration-200 hover:bg-accent/40",
                      status?.tone === "overdue" && "bg-destructive/[0.04]"
                    )}
                  >
                    {body}
                  </button>
                ) : (
                  <div className="rounded-lg px-2 py-2">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </HudPanel>
  );
}
