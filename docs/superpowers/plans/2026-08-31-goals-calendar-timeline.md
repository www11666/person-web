# 关于页联动仪表面板（目标 × 日历 × 时间线）实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让关于页三块 HUD 面板成为一台联动仪表：目标带截止日上日历与时间流，重要日期可挂靠目标，三卡共享选中态、点击互通。

**Architecture:** 两表各加一列（`Goal.targetDate`、`Milestone.goalId`）做数据地基；[calendar.ts](../../../src/lib/calendar.ts) 纯函数层扩展出统一「事项」模型；新增 `LifeDashboard` 客户端壳持有「视图月 + 选中日」共享状态，三卡受控化；管理端两个表单各加一个可选字段。

**Tech Stack:** Next.js 14 App Router / React 18 / Prisma 5 (SQLite dev + PostgreSQL prod 双 schema) / zod / react-hook-form / Tailwind / jest + ts-jest（仅 lib 层单测）。

**Spec:** `docs/superpowers/specs/2026-08-31-goals-calendar-timeline-design.md`（实现口径以 spec 为准，本计划给出逐步操作）

## Global Constraints

- 所有日期运算用**本地时间**（`new Date(y, m, d)` 本地零点），数据库存本地零点，禁止 UTC 偏移漂移。
- 视觉只用现有 `primary` / `destructive` / muted 层级与 hairline，**禁止新增色块、pill**（站内宋体纸墨基调）。
- 代码注释、UI 文案一律中文，风格对齐现有文件（简短、讲意图）。
- SQLite 不支持枚举/Json，新字段均为标量列。
- 包管理器 **pnpm**，禁止 npm/yarn；不新增任何依赖。
- 每个任务收尾时 `pnpm test`（以及动了 ts 的任务 `pnpm lint`）必须绿，保证每个 commit 可构建。
- 开发库变更用 `pnpm db:push`（SQLite），不动 PostgreSQL 生产库。
- 运行中 dev server 若报 Jest worker / 构建缓存类错误：重启 dev server 或删 `.next` 重启，**不要**去改代码排查（历史经验：环境问题）。

---

### Task 1: Schema 双改 —— Goal.targetDate + Milestone.goalId

**Files:**
- Modify: `prisma/schema.prisma`（Goal 模型约 232-246 行、Milestone 模型约 248-259 行）
- Modify: `prisma/schema.postgresql.prisma`（同结构，找到相同两个模型）

**Interfaces:**
- Produces: `Goal.targetDate: DateTime?`、`Goal.milestones: Milestone[]`、`Milestone.goalId: String?`、`Milestone.goal: Goal?`（onDelete: SetNull）。后续所有任务依赖这两列与生成后的 Prisma Client 类型。

- [ ] **Step 1: 修改 schema.prisma 的 Goal 模型**

在 `model Goal` 的 `sortOrder Int @default(0)` 之后、`userId String` 之前插入：

```prisma
  // 截止日（本地零点）；null = 无期限目标。驱动关于页日历 ◆ 标记与时间流倒计时
  targetDate DateTime?
  // 挂到该目标下的重要日期
  milestones Milestone[]
```

- [ ] **Step 2: 修改 schema.prisma 的 Milestone 模型**

在 `yearly Boolean @default(true)` 之后插入：

```prisma
  // 挂靠的目标（可选）；目标删除时仅解挂（SetNull），日程保留
  goalId    String?
  goal      Goal?    @relation(fields: [goalId], references: [id], onDelete: SetNull)
```

- [ ] **Step 3: 同步修改 schema.postgresql.prisma**

对两个模型做完全相同的插入（该文件模型字段与 SQLite 版一致，仅头部 datasource 不同）。

- [ ] **Step 4: 推送开发库并生成 Client**

Run: `pnpm db:push`
Expected: `Your database is now in sync with your schema`，无数据丢失警告（纯增列，均可空）。

- [ ] **Step 5: 验证两份 schema 合法**

Run: `pnpm exec prisma validate && pnpm exec prisma validate --schema prisma/schema.postgresql.prisma`
Expected: 两条 `The schema at ... is valid 🎉`

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma prisma/schema.postgresql.prisma
git commit -m "feat(schema): goal deadline + milestone-goal link"
```

---

### Task 2: 纯函数层（上）—— YMD 助手 + dayItems + deadlineStatus（TDD）

**Files:**
- Modify: `src/lib/calendar.ts`
- Create: `src/lib/calendar.test.ts`

**Interfaces:**
- Produces（Task 3/6/7/8 依赖的精确签名）:

```ts
export interface LinkedGoalInfo { title: string; progress: number; done: boolean }
// CalendarMilestone 增加可选字段: goal?: LinkedGoalInfo | null
export interface DeadlineGoal { id: string; title: string; progress: number; done: boolean; targetDate: Date }
export type CalendarItem =
  | { kind: "milestone"; id: string; title: string; yearly: boolean; goal: LinkedGoalInfo | null }
  | { kind: "deadline"; id: string; title: string; progress: number; done: boolean; overdue: boolean };
export function parseYMD(s: string): Date          // "YYYY-MM-DD" → 本地零点
export function toYMD(d: Date): string             // Date → "YYYY-MM-DD"（本地）
export function startOfDay(d: Date): Date
export function diffDays(a: Date, b: Date): number // a - b 按本地零点，负=过去
export function dayItems(milestones: CalendarMilestone[], deadlines: DeadlineGoal[], date: Date, today: Date): CalendarItem[]
export type DeadlineTone = "normal" | "soon" | "today" | "overdue" | "done"
export function deadlineStatus(targetDate: Date, today: Date, done: boolean): { label: string; tone: DeadlineTone }
```

- [ ] **Step 1: 写失败测试**

创建 `src/lib/calendar.test.ts`：

```ts
import {
  dayItems,
  deadlineStatus,
  parseYMD,
  type CalendarMilestone,
  type DeadlineGoal,
} from "@/lib/calendar";

const TODAY = parseYMD("2026-08-31");

const ms: CalendarMilestone[] = [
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

describe("dayItems", () => {
  test("yearly 跨年命中", () => {
    const items = dayItems(ms, [], new Date(2027, 8, 12), parseYMD("2027-08-31"));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "milestone", id: "m1", title: "生日" });
  });

  test("单次精确命中并透传挂靠目标；过期单次不出现", () => {
    const hit = dayItems(ms, [], new Date(2026, 8, 28), TODAY);
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({
      kind: "milestone", id: "m2",
      goal: { title: "完成毕业设计", progress: 60 },
    });
    expect(dayItems(ms, [], new Date(2026, 0, 1), TODAY)).toHaveLength(0);
  });

  test("截止日同日命中，已完成也返回（日历是记录）；逾期标记相对 today", () => {
    const items = dayItems([], dl, new Date(2026, 7, 31), TODAY);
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
    expect(dayItems(ms, dl, new Date(2026, 7, 15), TODAY)).toHaveLength(0);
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
    expect(deadlineStatus(target, TODAY, done)).toEqual({ label, tone });
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm test -- calendar.test`
Expected: FAIL，`dayItems` / `deadlineStatus` / `parseYMD` 未导出（TS2305）。

- [ ] **Step 3: 实现**

在 `src/lib/calendar.ts` 顶部接口区做两处修改并追加实现：

3a. `CalendarMilestone` 加可选挂靠目标：

```ts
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
```

3b. 在 `GRID_DAYS` 常量后追加目标截止类型与 YMD 助手：

```ts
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
```

（`sameDay` 已存在于该文件底部，勿重复定义。）

- [ ] **Step 4: 跑测试确认通过**

Run: `pnpm test -- calendar.test`
Expected: PASS（9 个用例）。

- [ ] **Step 5: lint + Commit**

```bash
pnpm lint && git add src/lib/calendar.ts src/lib/calendar.test.ts
git commit -m "feat(calendar): day items + deadline status helpers"
```

---

### Task 3: 纯函数层（下）—— upcomingItems 统一时间流（TDD）

**Files:**
- Modify: `src/lib/calendar.ts`
- Modify: `src/lib/calendar.test.ts`

**Interfaces:**
- Consumes: `nextOccurrence`、`startOfDay`、`diffDays`（既有 / Task 2）。
- Produces（Task 8 依赖）:

```ts
export type UpcomingItem =
  | { kind: "milestone"; id: string; title: string; yearly: boolean; goal: LinkedGoalInfo | null; nextDate: Date; daysUntil: number }
  | { kind: "deadline"; id: string; title: string; progress: number; done: false; overdue: boolean; nextDate: Date; daysUntil: number };
export function upcomingItems(milestones: CalendarMilestone[], deadlines: DeadlineGoal[], today: Date, limit?: number): UpcomingItem[]
```

- [ ] **Step 1: 追加失败测试**

`src/lib/calendar.test.ts` 顶部 import 加入 `upcomingItems`，文件末尾追加：

```ts
describe("upcomingItems", () => {
  test("逾期未完成置顶（负数天），已完成剔除", () => {
    const rows = upcomingItems([], [
      { id: "a", title: "未来", progress: 10, done: false, targetDate: new Date(2026, 11, 1) },
      { id: "b", title: "逾期", progress: 20, done: false, targetDate: new Date(2026, 7, 30) },
      { id: "c", title: "完成", progress: 100, done: true, targetDate: new Date(2026, 7, 29) },
    ], TODAY);
    expect(rows.map((r) => r.id)).toEqual(["b", "a"]);
    expect(rows[0]).toMatchObject({ kind: "deadline", daysUntil: -1, overdue: true, done: false });
  });

  test("纪念日与截止日按临近合并排序", () => {
    const rows = upcomingItems(
      [{ id: "m", title: "生日", date: new Date(2000, 8, 12), yearly: true }],
      [{ id: "g", title: "六级", progress: 35, done: false, targetDate: new Date(2026, 11, 14) }],
      TODAY
    );
    expect(rows.map((r) => [r.kind, r.daysUntil])).toEqual([["milestone", 12], ["deadline", 105]]);
  });

  test("yearly 今年已过顺滚明年；limit 截断", () => {
    const rows = upcomingItems([
      { id: "m1", title: "元旦", date: new Date(2000, 0, 1), yearly: true },
      { id: "m2", title: "中秋", date: new Date(2000, 8, 25), yearly: true },
    ], [], TODAY, 1);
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
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm test -- calendar.test`
Expected: FAIL，`upcomingItems` 未导出。

- [ ] **Step 3: 实现**

在 `src/lib/calendar.ts` 的 `upcomingMilestones` 之后追加：

```ts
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
```

- [ ] **Step 4: 跑测试确认通过**

Run: `pnpm test -- calendar.test`
Expected: PASS（13 个用例）。

- [ ] **Step 5: lint + Commit**

```bash
pnpm lint && git add src/lib/calendar.ts src/lib/calendar.test.ts
git commit -m "feat(calendar): unified upcoming stream"
```

---

### Task 4: 目标截止日端到端（管理侧）—— 校验 + API + GoalForm

**Files:**
- Modify: `src/lib/validators.ts`（goalSchema 约 255-265 行）
- Modify: `src/app/api/admin/goals/route.ts`（POST data 约 42-51 行）
- Modify: `src/app/api/admin/goals/[id]/route.ts`（PUT data 约 25-33 行）
- Modify: `src/types/index.ts`（GoalListItem 约 142-150 行）
- Modify: `src/components/admin/goal-form.tsx`

**Interfaces:**
- Consumes: `Goal.targetDate`（Task 1）。
- Produces: `goalSchema` 含 `targetDate: string`（YYYY-MM-DD 或空串）；`GoalListItem.targetDate: Date | null`；GoalForm 提交体含 `targetDate`。

- [ ] **Step 1: goalSchema 加字段**

`src/lib/validators.ts` 的 `goalSchema` 中 `done` 之后追加：

```ts
  // 截止日 YYYY-MM-DD；空串 = 无期限（服务端转 null）
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式不正确")
    .optional()
    .or(z.literal("")),
```

- [ ] **Step 2: 两个 goals API 路由写入 targetDate**

`src/app/api/admin/goals/route.ts` 的 `prisma.goal.create` data 中 `sortOrder,` 之后加：

```ts
        // 截止日按本地零点存储，空串/缺省 → null
        targetDate: parsed.data.targetDate
          ? new Date(`${parsed.data.targetDate}T00:00:00`)
          : null,
```

`src/app/api/admin/goals/[id]/route.ts` 的 `prisma.goal.update` data 中同样加这一段（位置在 `done,` 之后）。

- [ ] **Step 3: GoalListItem 类型加字段**

`src/types/index.ts` 的 `GoalListItem` 中 `done: boolean;` 之后加：

```ts
  /** 截止日（本地零点）；null = 无期限 */
  targetDate: Date | null;
```

（编辑页 `formGoal = { ...goal }` 展开自动带上，无需改。）

- [ ] **Step 4: GoalForm 加截止日期输入**

`src/components/admin/goal-form.tsx`：

4a. `defaultValues` 两处各加 `targetDate`。编辑分支：

```ts
      ? {
          title: goal.title,
          detail: goal.detail ?? "",
          progress: goal.progress,
          done: goal.done,
          targetDate: goal.targetDate ? formatYMD(goal.targetDate) : "",
        }
      : { title: "", detail: "", progress: 0, done: false, targetDate: "" },
```

4b. 文件底部加本地格式化助手（数据库存本地零点，直接取年月日）：

```ts
/** Date → YYYY-MM-DD（本地，date input 受控值用） */
function formatYMD(date: Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}
```

4c. 在「进度」表单块与「已完成」勾选块之间插入：

```tsx
      <div className="flex flex-col gap-2">
        <Label htmlFor="targetDate">截止日期（可选）</Label>
        <Input id="targetDate" type="date" className="w-44" {...register("targetDate")} />
        <p className="text-xs text-muted-foreground">设置后展示在关于页日历与倒计时，留空为无期限</p>
      </div>
```

- [ ] **Step 5: 验证**

Run: `pnpm test && pnpm lint`
Expected: 全绿。

（dev server 起着时）浏览器 `/admin/goals/new`：设截止日期保存 → `/api/admin/goals` GET 返回 `targetDate` 非空；编辑清空保存 → 返回 `null`。

- [ ] **Step 6: Commit**

```bash
git add src/lib/validators.ts src/types/index.ts src/app/api/admin/goals src/components/admin/goal-form.tsx
git commit -m "feat(admin): goal target date field end-to-end"
```

---

### Task 5: 重要日期挂靠目标端到端（管理侧）—— 校验 + API + MilestoneManager

**Files:**
- Modify: `src/lib/validators.ts`（milestoneSchema 约 268-272 行）
- Modify: `src/app/api/admin/milestones/route.ts`（POST）
- Modify: `src/types/index.ts`（MilestoneListItem）
- Modify: `src/app/admin/(protected)/milestones/page.tsx`
- Modify: `src/components/admin/milestone-manager.tsx`

**Interfaces:**
- Consumes: `Milestone.goalId`（Task 1）。
- Produces: `milestoneSchema` 含 `goalId?: string | null`；`MilestoneListItem.goalId: string | null`；`MilestoneManager` props 变为 `{ milestones: MilestoneListItem[]; goals: { id: string; title: string }[] }`。

- [ ] **Step 1: milestoneSchema 加字段**

`src/lib/validators.ts` 的 `milestoneSchema` 中 `yearly` 之后追加：

```ts
  // 挂靠目标 id；空/缺省 = 不挂靠（服务端校验归属后落库）
  goalId: z.string().max(50).nullable().optional(),
```

- [ ] **Step 2: milestones API 校验归属并落库**

`src/app/api/admin/milestones/route.ts` 的 POST 中，`parsed` 校验之后、`prisma.milestone.create` 之前插入：

```ts
    // 挂靠目标归属校验：必须存在且属于当前用户（ADMIN 可挂任意目标）
    let goalId: string | null = null;
    if (parsed.data.goalId) {
      const goal = await prisma.goal.findFirst({
        where:
          session.user.role === "ADMIN"
            ? { id: parsed.data.goalId }
            : { id: parsed.data.goalId, userId: session.user.id },
      });
      if (!goal) return fail("挂靠的目标不存在", 400);
      goalId = goal.id;
    }
```

`create` data 中 `yearly,` 之后加：

```ts
        goalId,
```

- [ ] **Step 3: 类型与页面传参**

`src/types/index.ts` 的 `MilestoneListItem` 中 `yearly: boolean;` 之后加：

```ts
  /** 挂靠目标 id；null = 未挂靠 */
  goalId: string | null;
```

`src/app/admin/(protected)/milestones/page.tsx`：在 milestones 查询之后加 goals 查询（供下拉）：

```ts
  const goals = await prisma.goal.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, title: true },
  });
```

`list` map 中 `yearly: m.yearly,` 之后加 `goalId: m.goalId,`；`<MilestoneManager milestones={list} />` 改为：

```tsx
      <MilestoneManager milestones={list} goals={goals} />
```

- [ ] **Step 4: MilestoneManager 加下拉与展示**

`src/components/admin/milestone-manager.tsx`：

4a. props、表单值类型与默认值：

```ts
export function MilestoneManager({
  milestones,
  goals,
}: {
  milestones: MilestoneListItem[];
  goals: { id: string; title: string }[];
}) {
```

`MilestoneFormValues` 加 `goalId: string;`；`useForm` defaultValues 改 `{ title: "", date: "", yearly: true, goalId: "" }`。

4b. `onAdd` 提交体改为（空串规整为 null）：

```ts
      const payload = { ...values, goalId: values.goalId || null };
      const response = await fetch("/api/admin/milestones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
```

4c. 添加表单在「重复」块之后、提交按钮之前插入：

```tsx
          <div className="flex flex-col gap-2">
            <Label htmlFor="goalId">挂靠目标（可选）</Label>
            <select
              id="goalId"
              className="h-9 w-52 rounded-md border border-input bg-transparent px-2 text-sm"
              {...register("goalId")}
            >
              <option value="">不挂靠</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>{g.title}</option>
              ))}
            </select>
          </div>
```

4d. 列表行中 yearly/单次 Badge 之后加归属展示：

```tsx
                {m.goalId && (
                  <Badge variant="secondary" className="max-w-40 truncate">
                    ↳ {goals.find((g) => g.id === m.goalId)?.title ?? "已解挂"}
                  </Badge>
                )}
```

4e. 顶部注释更新：`/** 重要日期行内管理：字段仅四项，添加即生效，误录删除重录 */`

- [ ] **Step 5: 验证**

Run: `pnpm test && pnpm lint`
Expected: 全绿。

（dev server 起着时）`/admin/milestones`：添加一条挂靠了某目标的日期 → 列表出现 `↳ 目标名`，DB 里 `goalId` 正确。

- [ ] **Step 6: Commit**

```bash
git add src/lib/validators.ts src/types/index.ts src/app/api/admin/milestones src/app/admin src/components/admin/milestone-manager.tsx
git commit -m "feat(admin): milestone goal link end-to-end"
```

---

### Task 6: 前台（上）—— buildMonthGrid 事项化 + LifeDashboard 壳 + 日历卡联动

**Files:**
- Modify: `src/lib/calendar.ts`（MonthCell、buildMonthGrid）
- Modify: `src/lib/site.ts`（getSiteGoals + targetDate；getSiteMilestones + goal include）
- Create: `src/components/public/life-dashboard.tsx`
- Modify: `src/components/public/mini-calendar.tsx`（整文件重写）
- Modify: `src/components/public/goals-card.tsx`（兼容 props）
- Modify: `src/components/public/milestones-card.tsx`（兼容 props）
- Modify: `src/app/u/[username]/(public)/about/page.tsx`

**Interfaces:**
- Consumes: `dayItems` / `parseYMD` / `toYMD`（Task 2）。
- Produces（Task 7/8 依赖的壳契约）:

```ts
// life-dashboard.tsx
export function LifeDashboard(props: {
  milestones: CalendarMilestone[];
  deadlines: DeadlineGoal[];
  goals: GoalView[];             // goals-card.tsx 导出的 GoalView（Task 7 将加 targetDate 字段）
  upcoming: UpcomingMilestone[]; // Task 8 将换成 UpcomingItem[]
  today: string;
}): JSX.Element
// 壳内共享态：view {year, month}、selected string|null
// 手动翻月 → 清除选中；focusDate(d: Date) → 设视图月 + 选中该日
```

- [ ] **Step 1: buildMonthGrid 事项化**

`src/lib/calendar.ts`：`MonthCell` 的 `milestones: CalendarMilestone[]` 字段替换为：

```ts
  /** 当日命中的全部事项（纪念日 ● / 目标截止 ◆） */
  items: CalendarItem[];
```

`buildMonthGrid` 签名与循环体改为：

```ts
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
```

（`deadlines = []` 默认值让本任务早于 Task 8 执行时旧调用方无痛。）

- [ ] **Step 2: site.ts 数据读取扩展**

`src/lib/site.ts`：

`getSiteGoals` 的 select 加 `targetDate: true`：

```ts
    select: { id: true, title: true, detail: true, progress: true, done: true, targetDate: true },
```

`getSiteMilestones` 的 select 加挂靠目标：

```ts
    select: {
      id: true, title: true, date: true, yearly: true,
      goal: { select: { title: true, progress: true, done: true } },
    },
```

- [ ] **Step 3: 写 LifeDashboard 壳**

创建 `src/components/public/life-dashboard.tsx`：

```tsx
"use client";

import { useCallback, useState } from "react";
import {
  toYMD,
  type CalendarMilestone,
  type DeadlineGoal,
  type UpcomingMilestone,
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
  upcoming: UpcomingMilestone[];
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
    <div className="grid items-stretch gap-6 md:grid-cols-2 lg:gap-8 xl:grid-cols-[minmax(290px,330px)_minmax(0,1fr)_minmax(290px,330px)]">
      <MiniCalendar
        milestones={milestones}
        deadlines={deadlines}
        today={today}
        view={view}
        selected={selected}
        onViewChange={handleViewChange}
        onToggleDay={handleToggleDay}
        className="animate-fade-up stagger-3"
      />
      <GoalsCard
        goals={goals}
        today={today}
        onFocusDate={focusDate}
        className="animate-fade-up stagger-4"
      />
      <MilestonesCard
        rows={upcoming}
        onFocusDate={focusDate}
        className="animate-fade-up stagger-5 md:col-span-2 xl:col-span-1"
      />
    </div>
  );
}
```

注意：GoalsCard / MilestonesCard 的 `today` / `onFocusDate` props 在 Task 7/8 才真正消费，本任务先给两卡加透传兼容声明（Step 6），保证本任务可编译。

- [ ] **Step 4: 整文件重写 MiniCalendar（受控 + 点击选中 + 详情条 + 图例）**

`src/components/public/mini-calendar.tsx` 整文件替换为：

```tsx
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
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {detailItems.map((item) => (
              <DetailRow key={`${item.kind}-${item.id}`} item={item} />
            ))}
          </ul>
        </div>
      )}
    </HudPanel>
  );
}
```

- [ ] **Step 5: GoalsCard / MilestonesCard 加兼容 props**

`src/components/public/goals-card.tsx` 组件签名改为（新 props 本任务不消费，Task 7 实现）：

```tsx
export function GoalsCard({
  goals,
  today: _today,
  onFocusDate: _onFocusDate,
  className,
}: {
  goals: GoalView[];
  today?: string;
  onFocusDate?: (date: Date) => void;
  className?: string;
}) {
```

`src/components/public/milestones-card.tsx` 同样：

```tsx
export function MilestonesCard({
  rows,
  onFocusDate: _onFocusDate,
  className,
}: {
  rows: UpcomingMilestone[];
  onFocusDate?: (date: Date) => void;
  className?: string;
}) {
```

- [ ] **Step 6: about 页装配壳**

`src/app/u/[username]/(public)/about/page.tsx`：

6a. import 区：删掉 `MiniCalendar / MilestonesCard / GoalsCard` 三行，加：

```ts
import { upcomingMilestones, type CalendarMilestone, type DeadlineGoal } from "@/lib/calendar";
import { LifeDashboard } from "@/components/public/life-dashboard";
```

6b. `calendarMilestones` 映射加挂靠目标透传（`goal` 可能是 undefined，收拢为 null）：

```ts
  const calendarMilestones: CalendarMilestone[] = milestones.map((m) => ({
    id: m.id,
    title: m.title,
    date: m.date,
    yearly: m.yearly,
    goal: m.goal ?? null,
  }));
```

6c. `const upcoming = ...` 之后加截止目标映射：

```ts
  const deadlines: DeadlineGoal[] = goals
    .filter((g) => g.targetDate != null)
    .map((g) => ({
      id: g.id,
      title: g.title,
      progress: g.progress,
      done: g.done,
      targetDate: g.targetDate as Date,
    }));
```

6d. 原三卡 grid 整块（`{/* —— 二排：日历 · 目标 · 重要日期 三块仪表面板 —— */}` 注释与其下整个 `<div className="grid items-stretch ...">...</div>`）替换为：

```tsx
      {/* —— 二排：日历 · 目标 · 重要日期 联动仪表面板 —— */}
      <LifeDashboard
        milestones={calendarMilestones}
        deadlines={deadlines}
        goals={goals}
        upcoming={upcoming}
        today={today}
      />
```

- [ ] **Step 7: 验证**

Run: `pnpm test && pnpm lint`
Expected: 全绿。

- [ ] **Step 8: Commit**

```bash
git add src/lib/calendar.ts src/lib/site.ts src/components/public src/app/u
git commit -m "feat(public): linked dashboard shell + interactive calendar"
```

---

### Task 7: 前台（中）—— 目标卡：截止倒计时 + 逾期沉顶 + 点击跳日历

**Files:**
- Modify: `src/components/public/goals-card.tsx`（整文件重写）

**Interfaces:**
- Consumes: `deadlineStatus` / `parseYMD` / `DeadlineTone`（Task 2）、壳下发的 `today` / `onFocusDate`（Task 6）。
- Produces: `GoalView` 增加 `targetDate: Date | null`（about 页 goals 直传，`getSiteGoals` 已含该列）。

- [ ] **Step 1: 整文件重写 goals-card.tsx**

```tsx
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
```

- [ ] **Step 2: 验证**

Run: `pnpm test && pnpm lint`
Expected: 全绿。

（dev server 起着时）`/u/<用户名>/about`：把某目标截止改为昨天 → 行沉顶、红色「逾期 1 天」；点该行 → 日历跳到截止月并选中该日。

- [ ] **Step 3: Commit**

```bash
git add src/components/public/goals-card.tsx
git commit -m "feat(public): goal deadline countdown + overdue priority + calendar jump"
```

---

### Task 8: 前台（下）—— 时间线统一流 + 旧函数退役

**Files:**
- Modify: `src/components/public/milestones-card.tsx`（整文件重写）
- Modify: `src/components/public/life-dashboard.tsx`（upcoming 类型切换）
- Modify: `src/app/u/[username]/(public)/about/page.tsx`（切换 upcomingItems）
- Modify: `src/lib/calendar.ts`（删除 milestonesOn / upcomingMilestones / UpcomingMilestone）

**Interfaces:**
- Consumes: `upcomingItems` / `UpcomingItem`（Task 3）、壳的 `focusDate`（Task 6）。
- Produces: 前台不再引用 `milestonesOn` / `upcomingMilestones` / `UpcomingMilestone`（删除后全库 grep 为 0 命中）。

- [ ] **Step 1: 整文件重写 milestones-card.tsx**

```tsx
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
```

- [ ] **Step 2: 壳与 about 页切换数据源**

`src/components/public/life-dashboard.tsx`：

- import 里 `type UpcomingMilestone` 换成 `type UpcomingItem`；
- props `upcoming: UpcomingMilestone[]` 改 `upcoming: UpcomingItem[]`。

`src/app/u/[username]/(public)/about/page.tsx`：

- import 里 `upcomingMilestones` 换成 `upcomingItems`；
- `const upcoming = upcomingMilestones(calendarMilestones, now);` 改：

```ts
  const upcoming = upcomingItems(calendarMilestones, deadlines, now, 5);
```

（`deadlines` 在 Task 6 已建，严格按任务顺序执行即可。）

- [ ] **Step 3: 删除旧函数**

`src/lib/calendar.ts` 删除：`UpcomingMilestone` 接口、`milestonesOn`、`upcomingMilestones`（`nextOccurrence` 保留，`upcomingItems` 在用）。

Run: `git grep -n "milestonesOn\|upcomingMilestones\|UpcomingMilestone" -- src/`
Expected: 无输出（0 命中）。

- [ ] **Step 4: 全量验证**

Run: `pnpm test && pnpm lint && pnpm build`
Expected: 三条全绿（build 里 `prisma generate` 正常、无 TS 错误）。

- [ ] **Step 5: Commit**

```bash
git add src/lib/calendar.ts src/components/public/milestones-card.tsx src/components/public/life-dashboard.tsx src/app/u
git commit -m "feat(public): unified timeline stream + retire legacy calendar helpers"
```

---

### Task 9: 端到端手动验收（Edge 无头截图）

**Files:** 无代码改动；发现问题则修复后重跑本任务。

**Interfaces:** 消费前八个任务的全部产物，验收 spec 第三节的全部交互。

- [ ] **Step 1: 起 dev server（后台）**

Run: `pnpm dev`（后台；若 .next 状态可疑，先删 `.next` 再起——环境问题别查代码）

- [ ] **Step 2: 造验收数据（管理端）**

确保存在：①带未来截止（≥4 天）的未完成目标；②截止日在 ≤3 天内的目标；③已逾期未完成目标；④已完成且带截止日的目标；⑤挂靠了目标的纪念日（如「项目答辩」↔「完成毕业设计」）；⑥无挂靠的 yearly 生日。

- [ ] **Step 3: 截图验证浅色版（系统 Edge 无头，视口 ≥ 471px）**

```bash
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new \
  --screenshot="D:\person web\.scratch\about-light.png" \
  --window-size=1680,1000 --virtual-time-budget=10000 \
  "http://localhost:3000/u/<用户名>/about"
```

（截图路径必须绝对；`<用户名>` 用实际站点用户。）

对照检查：日历出现 ● 与 ◆ 两类墨点 + 底部图例；目标行右侧 `60% · 剩 N 天`；逾期行沉顶红色；时间线混合两种条目、`↳ 归属` 行、5 条上限。

- [ ] **Step 4: 截图验证深色版（localStorage 跳板法）**

用 `public/` 里已有的深色跳板页（历史方案：先落 localStorage 再跳目标页），同样命令截 `about-dark.png`，确认 destructive 红与 primary 在深色下可读、无新色块突兀。

- [ ] **Step 5: 交互人工核对（浏览器开着走一遍）**

① 点时间线「项目答辩」→ 日历翻到对应月、当日选中、详情条出现且含 `↳ 完成毕业设计 · 60%`；② 手动 ‹ 翻月 → 选中清除、详情条消失；③ 点目标行 → 跳月选中；④ 再点同一天 → 取消选中；⑤ 空白日点击无反应。

- [ ] **Step 6: 最终门禁 + Commit（如有修复）**

Run: `pnpm test && pnpm lint && pnpm build`
Expected: 全绿。如有修复：`git commit -m "fix(public): dashboard acceptance fixes"`；无修复则跳过。
