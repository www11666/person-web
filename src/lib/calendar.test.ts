/**
 * 日历纯函数单测：月网格生成（周一起始、固定 42 格）、纪念日匹配（yearly 跨年）、当月日期清单。
 * 所有期望值均按本地时间手工推算（如 2026-09-01 为周二、2027-02-01 为周一）。
 * 末尾一节为「日历事项」统一模型的单测（YMD 助手 + dayItems + deadlineStatus）。
 */
import {
  buildMonthGrid,
  milestonesOn,
  upcomingMilestones,
  nextOccurrence,
  dayItems,
  deadlineStatus,
  upcomingItems,
  parseYMD,
  toYMD,
  startOfDay,
  diffDays,
  type CalendarMilestone,
  type DeadlineGoal,
} from "./calendar";

/** 固定基准「今天」：2026-08-31（周一） */
const TODAY = new Date(2026, 7, 31);

const ms = (
  id: string,
  year: number,
  month: number,
  day: number,
  yearly = false
): CalendarMilestone => ({
  id,
  title: `日期-${id}`,
  date: new Date(year, month - 1, day),
  yearly,
});

describe("buildMonthGrid", () => {
  it("固定 42 格", () => {
    const grid = buildMonthGrid(2026, 9, new Date(2026, 8, 15), []);
    expect(grid).toHaveLength(42);
  });

  it("2026-09（1 号是周二）以 8-31 周一开格，格 1-30 属当月，末格 10-11 周日", () => {
    const grid = buildMonthGrid(2026, 9, new Date(2026, 8, 15), []);
    expect(grid[0].date).toEqual(new Date(2026, 7, 31));
    expect(grid[0].inMonth).toBe(false);
    expect(grid[1].date).toEqual(new Date(2026, 8, 1));
    expect(grid[1].inMonth).toBe(true);
    expect(grid[30].date).toEqual(new Date(2026, 8, 30));
    expect(grid[30].inMonth).toBe(true);
    expect(grid[31].inMonth).toBe(false);
    expect(grid[41].date).toEqual(new Date(2026, 9, 11));
  });

  it("2027-02（1 号恰为周一）无前置补位格", () => {
    const grid = buildMonthGrid(2027, 2, new Date(2027, 1, 10), []);
    expect(grid[0].date).toEqual(new Date(2027, 1, 1));
    expect(grid[0].inMonth).toBe(true);
    // 平月 28 天 → 第 29 格起为 3 月补位
    expect(grid[27].date).toEqual(new Date(2027, 1, 28));
    expect(grid[28].date).toEqual(new Date(2027, 2, 1));
  });

  it("isToday 恰标记今天一格", () => {
    const today = new Date(2026, 7, 31);
    const grid = buildMonthGrid(2026, 8, today, []);
    const marks = grid.filter((c) => c.isToday);
    expect(marks).toHaveLength(1);
    expect(marks[0].date).toEqual(today);
    // 8-31 属 8 月本体（仅与 9 月补位同排），今日格不降透明
    expect(marks[0].inMonth).toBe(true);
  });

  it("把落在格内的纪念日挂到对应格", () => {
    const list = [ms("a", 2026, 9, 10)];
    const grid = buildMonthGrid(2026, 9, new Date(2026, 8, 15), list);
    const hit = grid.find((c) => c.date.getTime() === new Date(2026, 8, 10).getTime());
    expect(hit?.items.some((i) => i.kind === "milestone")).toBe(true);
    expect(hit?.items.map((i) => i.id)).toEqual(["a"]);
    expect(grid.filter((c) => c.items.length > 0)).toHaveLength(1);
  });

  it("截止日落格：传入 deadlines 后对应格 items 含 kind:\"deadline\"", () => {
    const deadlines: DeadlineGoal[] = [
      { id: "g1", title: "英语六级", progress: 35, done: false, targetDate: new Date(2026, 11, 14) },
    ];
    const grid = buildMonthGrid(2026, 12, new Date(2026, 11, 1), [], deadlines);
    const hit = grid.find((c) => c.date.getTime() === new Date(2026, 11, 14).getTime());
    expect(hit?.items.some((i) => i.kind === "deadline")).toBe(true);
    expect(hit?.items[0]).toMatchObject({ kind: "deadline", id: "g1", title: "英语六级" });
    // 不传 deadlines（默认 []）时同格无事项：旧调用方无痛
    const plain = buildMonthGrid(2026, 12, new Date(2026, 11, 1), []);
    const plainHit = plain.find((c) => c.date.getTime() === new Date(2026, 11, 14).getTime());
    expect(plainHit?.items).toHaveLength(0);
  });
});

describe("milestonesOn", () => {
  it("yearly 纪念日跨年命中同月同日", () => {
    const list = [ms("birthday", 2020, 3, 15, true)];
    expect(milestonesOn(list, new Date(2026, 2, 15))).toHaveLength(1);
    expect(milestonesOn(list, new Date(2030, 2, 15))).toHaveLength(1);
    expect(milestonesOn(list, new Date(2026, 2, 14))).toHaveLength(0);
    expect(milestonesOn(list, new Date(2026, 3, 15))).toHaveLength(0);
  });

  it("非 yearly 单次日程仅精确命中当年当日", () => {
    const list = [ms("exam", 2026, 3, 15, false)];
    expect(milestonesOn(list, new Date(2026, 2, 15))).toHaveLength(1);
    expect(milestonesOn(list, new Date(2030, 2, 15))).toHaveLength(0);
  });

  it("多条纪念日互不干扰", () => {
    const list = [
      ms("a", 2026, 9, 1, true),
      ms("b", 2026, 9, 1, false),
      ms("c", 2026, 9, 2, true),
    ];
    expect(milestonesOn(list, new Date(2026, 8, 1))).toHaveLength(2);
    expect(milestonesOn(list, new Date(2026, 8, 2))).toHaveLength(1);
  });
});

describe("nextOccurrence", () => {
  it("yearly：今年未过 → 取今年", () => {
    expect(nextOccurrence(new Date(2003, 8, 12), true, TODAY)).toEqual(new Date(2026, 8, 12));
  });

  it("yearly：今年已过 → 取明年", () => {
    expect(nextOccurrence(new Date(2000, 2, 15), true, TODAY)).toEqual(new Date(2027, 2, 15));
  });

  it("yearly：就是今天 → 今天", () => {
    expect(nextOccurrence(new Date(2001, 7, 31), true, TODAY)).toEqual(TODAY);
  });

  it("yearly 2-29 在平年顺滚到 3-1", () => {
    // 2026 平年的 2-29 滚成 2026-03-01 已过 → 取 2027，2027 平年顺滚 2027-03-01
    expect(nextOccurrence(new Date(2004, 1, 29), true, TODAY)).toEqual(new Date(2027, 2, 1));
  });

  it("单次：未来保留原日期，过去返回 null，今天即今天", () => {
    expect(nextOccurrence(new Date(2026, 8, 3), false, TODAY)).toEqual(new Date(2026, 8, 3));
    expect(nextOccurrence(new Date(2026, 7, 1), false, TODAY)).toBeNull();
    expect(nextOccurrence(new Date(2026, 7, 31), false, TODAY)).toEqual(TODAY);
  });
});

describe("upcomingMilestones", () => {
  it("排除过期单次，按下次发生日升序，daysUntil 正确", () => {
    const list = [
      ms("sep12", 2003, 9, 12, true), // 每年生日 → 2026-09-12，12 天后
      ms("past", 2026, 8, 1, false), // 已过期单次 → 排除
      ms("sep3", 2026, 9, 3, false), // 3 天后
      ms("mar15", 2000, 3, 15, true), // 明年 3-15
    ];
    const result = upcomingMilestones(list, TODAY);
    expect(result.map((m) => m.id)).toEqual(["sep3", "sep12", "mar15"]);
    expect(result[0].daysUntil).toBe(3);
    expect(result[1].daysUntil).toBe(12);
    expect(result[1].yearly).toBe(true);
  });

  it("今天到期 daysUntil 为 0", () => {
    const result = upcomingMilestones([ms("now", 2001, 8, 31, true)], TODAY);
    expect(result[0].daysUntil).toBe(0);
    expect(result[0].nextDate).toEqual(TODAY);
  });

  it("limit 截断，默认 3", () => {
    const list = [
      ms("a", 2026, 9, 1, true),
      ms("b", 2026, 9, 2, true),
      ms("c", 2026, 9, 3, true),
      ms("d", 2026, 9, 4, true),
    ];
    expect(upcomingMilestones(list, TODAY)).toHaveLength(3);
    expect(upcomingMilestones(list, TODAY, 2).map((m) => m.id)).toEqual(["a", "b"]);
  });

  it("全部过期单次 → 空数组", () => {
    expect(upcomingMilestones([ms("old", 2026, 7, 1, false)], TODAY)).toEqual([]);
  });
});

/* ============================================================================
 * 「日历事项」统一模型（Task 2 追加）：YMD 助手 + dayItems + deadlineStatus
 * 命名说明：上方已占用 TODAY 与 ms（工厂函数），故本节的 brief 同名量更名
 * 为 YMD_TODAY / msList，测试逻辑与期望值不变。
 * ========================================================================== */

/** 基准「今天」：2026-08-31，经 parseYMD 解析（与上方 TODAY 同日） */
const YMD_TODAY = parseYMD("2026-08-31");

const msList: CalendarMilestone[] = [
  // 每年 09-12（存 2000 年验证跨年匹配）
  { id: "m1", title: "生日", date: new Date(2000, 8, 12), yearly: true },
  // 单次 2026-09-28，挂靠目标
  {
    id: "m2", title: "项目答辩", date: new Date(2026, 8, 28), yearly: false,
    goal: { title: "完成毕业设计", progress: 60, done: false },
  },
  // 已过期单次
  { id: "m3", title: "旧日程", date: new Date(2026, 0, 1), yearly: false },
];

const dl: DeadlineGoal[] = [
  { id: "g1", title: "英语六级", progress: 35, done: false, targetDate: new Date(2026, 11, 14) },
  { id: "g2", title: "晨跑", progress: 100, done: true, targetDate: new Date(2026, 7, 31) },
];

describe("YMD 助手", () => {
  it("parseYMD/toYMD 本地零点往返一致，个位月日补零", () => {
    const d = parseYMD("2026-08-31");
    expect(d).toEqual(new Date(2026, 7, 31));
    expect(toYMD(d)).toBe("2026-08-31");
    expect(toYMD(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("startOfDay 抹去时分秒；diffDays 按零点相减，负 = 过去", () => {
    const noon = new Date(2026, 7, 31, 15, 30);
    expect(startOfDay(noon)).toEqual(new Date(2026, 7, 31));
    expect(diffDays(parseYMD("2026-09-03"), noon)).toBe(3);
    expect(diffDays(parseYMD("2026-08-28"), noon)).toBe(-3);
    expect(diffDays(noon, noon)).toBe(0);
  });
});

describe("dayItems", () => {
  test("yearly 跨年命中", () => {
    const items = dayItems(msList, [], new Date(2027, 8, 12), parseYMD("2027-08-31"));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "milestone", id: "m1", title: "生日" });
  });

  test("单次精确命中并透传挂靠目标", () => {
    const hit = dayItems(msList, [], new Date(2026, 8, 28), YMD_TODAY);
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({
      kind: "milestone", id: "m2",
      goal: { title: "完成毕业设计", progress: 60 },
    });
  });

  // dayItems 是「某天全部事项」的日期查询，日历是记录：过期单次查其当日仍命中
  // （过期剔除只属于时间流语义的 upcomingItems，已由上方 upcomingMilestones 用例覆盖）
  test("过期单次也是记录：查其当日仍命中", () => {
    const items = dayItems(msList, [], new Date(2026, 0, 1), YMD_TODAY);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "milestone", id: "m3", title: "旧日程", yearly: false });
  });

  test("截止日同日命中，已完成也返回（日历是记录）；逾期标记相对 today", () => {
    const items = dayItems([], dl, new Date(2026, 7, 31), YMD_TODAY);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "deadline", id: "g2", done: true, overdue: false });
    const past = dayItems(
      [],
      [{ id: "x", title: "迟了", progress: 0, done: false, targetDate: new Date(2026, 7, 31) }],
      new Date(2026, 7, 31),
      parseYMD("2026-09-30")
    );
    expect(past[0]).toMatchObject({ kind: "deadline", overdue: true });
  });

  test("无命中返回空", () => {
    expect(dayItems(msList, dl, new Date(2026, 7, 15), YMD_TODAY)).toHaveLength(0);
  });
});

describe("deadlineStatus", () => {
  test.each([
    [new Date(2026, 8, 3), false, "剩 3 天", "soon"],
    [new Date(2026, 8, 28), false, "剩 28 天", "normal"],
    [new Date(2026, 7, 31), false, "今天截止", "today"],
    [new Date(2026, 7, 28), false, "逾期 3 天", "overdue"],
    [new Date(2026, 7, 28), true, "完成", "done"],
  ])("%p done=%p → %p / %p", (target, done, label, tone) => {
    expect(deadlineStatus(target, YMD_TODAY, done)).toEqual({ label, tone });
  });
});

/* ============================================================================
 * 统一时间流（Task 3 追加）：upcomingItems —— 纪念日与目标截止合并排序
 * brief 中的 TODAY 在本文件已被上方常量占用，按约定改用同日的 YMD_TODAY。
 * ========================================================================== */

describe("upcomingItems", () => {
  test("逾期未完成置顶（负数天），已完成剔除", () => {
    const rows = upcomingItems([], [
      { id: "a", title: "未来", progress: 10, done: false, targetDate: new Date(2026, 11, 1) },
      { id: "b", title: "逾期", progress: 20, done: false, targetDate: new Date(2026, 7, 30) },
      { id: "c", title: "完成", progress: 100, done: true, targetDate: new Date(2026, 7, 29) },
    ], YMD_TODAY);
    expect(rows.map((r) => r.id)).toEqual(["b", "a"]);
    expect(rows[0]).toMatchObject({ kind: "deadline", daysUntil: -1, overdue: true, done: false });
  });

  test("纪念日与截止日按临近合并排序", () => {
    const rows = upcomingItems(
      [{ id: "m", title: "生日", date: new Date(2000, 8, 12), yearly: true }],
      [{ id: "g", title: "六级", progress: 35, done: false, targetDate: new Date(2026, 11, 14) }],
      YMD_TODAY
    );
    expect(rows.map((r) => [r.kind, r.daysUntil])).toEqual([["milestone", 12], ["deadline", 105]]);
  });

  test("yearly 今年已过顺滚明年；limit 截断", () => {
    const rows = upcomingItems([
      { id: "m1", title: "元旦", date: new Date(2000, 0, 1), yearly: true },
      { id: "m2", title: "中秋", date: new Date(2000, 8, 25), yearly: true },
    ], [], YMD_TODAY, 1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "m2", daysUntil: 25, nextDate: new Date(2026, 8, 25) });
  });

  test("2-29 生日平年顺滚 3-1（nextOccurrence 既有行为回归）", () => {
    const rows = upcomingItems(
      [{ id: "leap", title: "闰日", date: new Date(2000, 1, 29), yearly: true }],
      [],
      parseYMD("2027-02-01")
    );
    expect(rows[0]?.nextDate).toEqual(new Date(2027, 2, 1));
  });
});
