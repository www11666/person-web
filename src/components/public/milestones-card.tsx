import type { UpcomingMilestone } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { HudPanel } from "@/components/public/hud-panel";

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * 关于页重要日期面板（HUD 壳，服务端直出）：按「即将到来」临近排序，
 * 每年重复项跨年自动续期，过期单次自动隐去；今天到期以主题色点亮。
 */
// onFocusDate 为联动透传占位（Task 8 消费），本任务仅声明不取用，
// 解构会触发 no-unused-vars，故留在类型签名上
export function MilestonesCard({
  rows,
  className,
}: {
  rows: UpcomingMilestone[];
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
          {rows.map((m) => (
            <li
              key={m.id}
              className="flex items-baseline gap-3 border-b border-border/40 py-2.5 last:border-b-0 dark:border-white/[0.04]"
            >
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                {pad2(m.nextDate.getMonth() + 1)}.{pad2(m.nextDate.getDate())}
              </span>
              <span className="truncate text-sm leading-6">
                {m.title}
                {m.yearly && (
                  <span className="ml-1.5 font-mono text-[10px] tracking-[0.14em] text-muted-foreground/60">
                    每年
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "ml-auto shrink-0 font-mono text-[10px] tabular-nums tracking-[0.08em]",
                  m.daysUntil === 0 ? "text-primary" : "text-muted-foreground/70"
                )}
              >
                {m.daysUntil === 0 ? "今天" : `${m.daysUntil} 天后`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </HudPanel>
  );
}
