"use client";

import { useCallback, useState } from "react";
import {
  toYMD,
  type CalendarMilestone,
  type DeadlineGoal,
  type UpcomingItem,
} from "@/lib/calendar";
import { MiniCalendar } from "@/components/public/mini-calendar";
import { GoalsCard, type GoalView } from "@/components/public/goals-card";
import { MilestonesCard } from "@/components/public/milestones-card";

/**
 * 关于页三卡联动壳：持有「日历视图月 + 选中日」共享状态。
 * 点时间线/目标行 → focusDate 跳月选中；手动翻月 → 清除选中，
 * 避免详情条悬在别的月份造成困惑。数据由服务端直出，端内零请求。
 */
export function LifeDashboard({
  milestones,
  deadlines,
  goals,
  upcoming,
  today,
}: {
  milestones: CalendarMilestone[];
  deadlines: DeadlineGoal[];
  goals: GoalView[];
  upcoming: UpcomingItem[];
  today: string;
}) {
  const [ty, tm] = today.split("-").map(Number);
  const [view, setView] = useState({ year: ty, month: tm });
  const [selected, setSelected] = useState<string | null>(null);

  /** 跨卡跳转：翻到该日所在月并选中 */
  const focusDate = useCallback((d: Date) => {
    setView({ year: d.getFullYear(), month: d.getMonth() + 1 });
    setSelected(toYMD(d));
  }, []);

  /** 日历手动翻月：清除选中 */
  const handleViewChange = useCallback((next: { year: number; month: number }) => {
    setView(next);
    setSelected(null);
  }, []);

  /** 点日历日期：切换选中 */
  const handleToggleDay = useCallback((d: Date) => {
    setSelected((cur) => (cur === toYMD(d) ? null : toYMD(d)));
  }, []);

  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,.95fr)]">
      <MiniCalendar
        milestones={milestones}
        deadlines={deadlines}
        today={today}
        view={view}
        selected={selected}
        onViewChange={handleViewChange}
        onToggleDay={handleToggleDay}
        className="md:col-start-2 md:row-start-1 md:row-span-2"
      />
      <GoalsCard
        goals={goals}
        today={today}
        onFocusDate={focusDate}
        className="md:col-start-1 md:row-start-1"
      />
      <MilestonesCard
        rows={upcoming}
        onFocusDate={focusDate}
        className="md:col-start-1 md:row-start-2"
      />
    </div>
  );
}
