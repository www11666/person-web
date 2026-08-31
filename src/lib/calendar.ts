/**
 * 日历纯函数：月网格生成（周一起始、固定 42 格）、纪念日匹配、当月日期清单。
 * 全部按本地时间运算，不依赖 DOM 与数据库，便于单测与前后端复用。
 */

export interface CalendarMilestone {
  id: string;
  title: string;
  date: Date;
  /** 每年重复（生日/纪念日）；false 为单次日程（考试/截止） */
  yearly: boolean;
}

/** 月网格单元：固定 42 格，含前后月补位 */
export interface MonthCell {
  date: Date;
  /** 是否属于目标月份（补位格为 false，渲染时降透明度） */
  inMonth: boolean;
  isToday: boolean;
  milestones: CalendarMilestone[];
}

/** 网格固定 6 行 × 7 列：翻月时卡片高度不跳动 */
export const GRID_DAYS = 42;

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
  milestones: CalendarMilestone[]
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
      milestones: milestonesOn(milestones, date),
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
