/**
 * 日历纯函数：月网格生成（周一起始、固定 42 格）、纪念日匹配、当月日期清单。
 * 全部按本地时间运算，不依赖 DOM 与数据库，便于单测与前后端复用。
 */

/** 挂靠目标快照（实时读取，非冗余存储） */
export interface LinkedGoalInfo {
  title: string;
  progress: number;
  done: boolean;
}

export interface CalendarMilestone {
  id: string;
  title: string;
  date: Date;
  /** 每年重复（生日/纪念日）；false 为单次日程（考试/截止） */
  yearly: boolean;
  /** 挂靠的目标（详情条/时间流展示用）；未挂靠为 null */
  goal?: LinkedGoalInfo | null;
}

/** 月网格单元：固定 42 格，含前后月补位 */
export interface MonthCell {
  date: Date;
  /** 是否属于目标月份（补位格为 false，渲染时降透明度） */
  inMonth: boolean;
  isToday: boolean;
  /** 当日命中的全部事项（纪念日 ● / 目标截止 ◆） */
  items: CalendarItem[];
}

/** 网格固定 6 行 × 7 列：翻月时卡片高度不跳动 */
export const GRID_DAYS = 42;

/** 目标截止输入（Goal 的展示子集，关于页联动用） */
export interface DeadlineGoal {
  id: string;
  title: string;
  progress: number;
  done: boolean;
  /** 截止日（本地零点） */
  targetDate: Date;
}

/** 日历上的可点击事项 */
export type CalendarItem =
  | { kind: "milestone"; id: string; title: string; yearly: boolean; goal: LinkedGoalInfo | null }
  | { kind: "deadline"; id: string; title: string; progress: number; done: boolean; overdue: boolean };

/** "YYYY-MM-DD" → 本地零点 Date（服务端注入的 today 解析用） */
export function parseYMD(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Date → "YYYY-MM-DD"（本地） */
export function toYMD(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 本地零点化 */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** 相差天数 a - b（按本地零点，负 = a 在过去） */
export function diffDays(a: Date, b: Date): number {
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / 86_400_000);
}

/** 某天命中的全部事项：纪念日跨年匹配；截止日精确同日（含已完成，日历是记录） */
export function dayItems(
  milestones: CalendarMilestone[],
  deadlines: DeadlineGoal[],
  date: Date,
  today: Date
): CalendarItem[] {
  const items: CalendarItem[] = [];
  for (const m of milestones) {
    const hit = m.yearly
      ? m.date.getMonth() === date.getMonth() && m.date.getDate() === date.getDate()
      : sameDay(m.date, date);
    if (hit) {
      items.push({ kind: "milestone", id: m.id, title: m.title, yearly: m.yearly, goal: m.goal ?? null });
    }
  }
  for (const g of deadlines) {
    if (sameDay(g.targetDate, date)) {
      items.push({
        kind: "deadline",
        id: g.id,
        title: g.title,
        progress: g.progress,
        done: g.done,
        overdue: !g.done && diffDays(g.targetDate, today) < 0,
      });
    }
  }
  return items;
}

export type DeadlineTone = "normal" | "soon" | "today" | "overdue" | "done";

/** 目标行右侧文案与色调：完成优先；未完成按剩余天数分档（≤3 天 soon，0 今天，负逾期） */
export function deadlineStatus(
  targetDate: Date,
  today: Date,
  done: boolean
): { label: string; tone: DeadlineTone } {
  if (done) return { label: "完成", tone: "done" };
  const d = diffDays(targetDate, today);
  if (d < 0) return { label: `逾期 ${-d} 天`, tone: "overdue" };
  if (d === 0) return { label: "今天截止", tone: "today" };
  if (d <= 3) return { label: `剩 ${d} 天`, tone: "soon" };
  return { label: `剩 ${d} 天`, tone: "normal" };
}

/** 即将到来的日期行（重要日期卡渲染用） */
export interface UpcomingMilestone {
  id: string;
  title: string;
  yearly: boolean;
  /** 下次发生日（本地零点） */
  nextDate: Date;
  /** 距今天数（0 = 今天） */
  daysUntil: number;
}

/** 本地时间同日比较 */
function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** 某天命中的纪念日：yearly 只比月/日（跨年重复），否则精确同日 */
export function milestonesOn(
  milestones: CalendarMilestone[],
  date: Date
): CalendarMilestone[] {
  return milestones.filter((m) =>
    m.yearly
      ? m.date.getMonth() === date.getMonth() && m.date.getDate() === date.getDate()
      : sameDay(m.date, date)
  );
}

/** 目标月份（1-12）的 42 格网格，周一起始，前后月补位 */
export function buildMonthGrid(
  year: number,
  month: number,
  today: Date,
  milestones: CalendarMilestone[],
  deadlines: DeadlineGoal[] = []
): MonthCell[] {
  const first = new Date(year, month - 1, 1);
  const lead = (first.getDay() + 6) % 7; // 周日=0 → 周一=0
  const start = new Date(year, month - 1, 1 - lead);

  const cells: MonthCell[] = [];
  for (let i = 0; i < GRID_DAYS; i++) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    cells.push({
      date,
      inMonth: date.getMonth() === month - 1,
      isToday: sameDay(date, today),
      items: dayItems(milestones, deadlines, date, today),
    });
  }
  return cells;
}

/** 下次发生日：yearly 取今年未过则今年、已过则明年（2-29 平年顺滚 3-1）；
    单次仅保留今天与未来，过去返回 null */
export function nextOccurrence(date: Date, yearly: boolean, today: Date): Date | null {
  if (!yearly) {
    return sameDay(date, today) || date > today ? date : null;
  }
  const candidate = new Date(today.getFullYear(), date.getMonth(), date.getDate());
  if (candidate >= today) return candidate;
  return new Date(today.getFullYear() + 1, date.getMonth(), date.getDate());
}

/** 即将到来的日期（含跨年 yearly 项，排除过期单次），按临近升序取前 limit 条 */
export function upcomingMilestones(
  milestones: CalendarMilestone[],
  today: Date,
  limit = 3
): UpcomingMilestone[] {
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const DAY_MS = 86_400_000;

  return milestones
    .map((m) => {
      const nextDate = nextOccurrence(m.date, m.yearly, todayStart);
      return nextDate
        ? {
            id: m.id,
            title: m.title,
            yearly: m.yearly,
            nextDate,
            daysUntil: Math.round((nextDate.getTime() - todayStart.getTime()) / DAY_MS),
          }
        : null;
    })
    .filter((m): m is UpcomingMilestone => m !== null)
    .sort((a, b) => a.nextDate.getTime() - b.nextDate.getTime())
    .slice(0, limit);
}

/** 统一时间流行（时间线卡渲染单元） */
export type UpcomingItem =
  | { kind: "milestone"; id: string; title: string; yearly: boolean; goal: LinkedGoalInfo | null; nextDate: Date; daysUntil: number }
  | { kind: "deadline"; id: string; title: string; progress: number; done: false; overdue: boolean; nextDate: Date; daysUntil: number };

/** 统一时间流：纪念日取下次发生日（过期单次剔除）；截止日只取未完成（done 不再提醒），
    逾期以负数天置顶；按剩余天数升序取前 limit 条 */
export function upcomingItems(
  milestones: CalendarMilestone[],
  deadlines: DeadlineGoal[],
  today: Date,
  limit = 5
): UpcomingItem[] {
  const todayStart = startOfDay(today);
  const rows: UpcomingItem[] = [];
  for (const m of milestones) {
    const nextDate = nextOccurrence(m.date, m.yearly, todayStart);
    if (!nextDate) continue;
    rows.push({
      kind: "milestone", id: m.id, title: m.title, yearly: m.yearly,
      goal: m.goal ?? null, nextDate, daysUntil: diffDays(nextDate, todayStart),
    });
  }
  for (const g of deadlines) {
    if (g.done) continue;
    const daysUntil = diffDays(g.targetDate, todayStart);
    rows.push({
      kind: "deadline", id: g.id, title: g.title, progress: g.progress,
      done: false, overdue: daysUntil < 0, nextDate: g.targetDate, daysUntil,
    });
  }
  return rows.sort((a, b) => a.daysUntil - b.daysUntil).slice(0, limit);
}
