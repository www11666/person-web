import { cn } from "@/lib/utils";
import { HudPanel } from "@/components/public/hud-panel";

export interface GoalView {
  id: string;
  title: string;
  detail: string | null;
  progress: number;
  done: boolean;
}

/**
 * 关于页目标面板（HUD 壳，服务端直出无 JS）：未完成按后台排序在前，
 * 完成沉底划线置灰；细进度条走种子墨色；hover 仅准星收紧 + 行底色微染。
 */
// today / onFocusDate 为联动透传占位（Task 7 消费），本任务仅声明不取用，
// 解构会触发 no-unused-vars，故留在类型签名上
export function GoalsCard({
  goals,
  className,
}: {
  goals: GoalView[];
  today?: string;
  onFocusDate?: (date: Date) => void;
  className?: string;
}) {
  const doneCount = goals.filter((g) => g.done).length;
  const sorted = [...goals].sort((a, b) => Number(a.done) - Number(b.done));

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
          {sorted.map((g) => (
            <li
              key={g.id}
              className="rounded-lg px-2 py-2 transition-colors duration-200 hover:bg-accent/40"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span
                  className={cn(
                    "truncate text-sm leading-6",
                    g.done && "text-muted-foreground line-through decoration-muted-foreground/50"
                  )}
                >
                  {g.title}
                </span>
                <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground/80">
                  {g.done ? "完成" : `${g.progress}%`}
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
                    g.done ? "bg-primary/60" : "bg-primary"
                  )}
                  style={{ width: `${g.done ? 100 : g.progress}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </HudPanel>
  );
}
