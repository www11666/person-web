# 关于页联动仪表面板：目标 × 日历 × 时间线 设计文档

日期：2026-08-31
状态：已与使用者确认设计方向（数据挂靠 + 点击联动 + 不含说说标记）

## 背景与问题

关于页现有三块 HUD 面板（[mini-calendar](../../../src/components/public/mini-calendar.tsx)、[goals-card](../../../src/components/public/goals-card.tsx)、[milestones-card](../../../src/components/public/milestones-card.tsx)）彻底孤立：

- `Goal` 没有任何日期字段，日历与时间线"看不见"目标；
- `Milestone` 只以墨点 + title 提示出现在日历上，点击无反应；
- 时间线与目标各说各话——「项目答辩 09.28」和「完成毕业设计 60%」明明是同一件事，系统不知道。

目标：让三者成为一台联动的仪表——数据层互相挂靠，界面层点击互通，给出真实的紧迫感（剩余天数、逾期、归属进度），而非三块装饰。

已确认的三个方向性决定：

1. **数据层**：`Goal` 加可选截止日 + `Milestone` 可挂靠目标（不做统一大表迁移）。
2. **交互层**：点击联动——点日历日期出详情、点时间线/目标行日历跳月选中、三卡共享选中态。
3. **范围**：日历不放说说/笔记标记，保持聚焦。

## 一、数据模型

两份 schema 同步修改（[schema.prisma](../../../prisma/schema.prisma) 与 [schema.postgresql.prisma](../../../prisma/schema.postgresql.prisma)），纯增列，向后兼容，`pnpm db:push` 生效、零数据迁移。

```prisma
model Goal {
  // ……现有字段不动
  targetDate DateTime?            // 截止日（本地零点）；null = 无期限目标
  milestones Milestone[]          // 反向关系：挂到该目标下的重要日期
}

model Milestone {
  // ……现有字段不动
  goalId    String?
  goal      Goal?  @relation(fields: [goalId], references: [id], onDelete: SetNull)
}
```

- `onDelete: SetNull`：删除目标时挂靠的日程保留，仅解除关联，不丢纪念日。
- 日期一律存**本地零点**（与现有 `Milestone.date` 一致），展示与比较全部按本地时间。

## 二、纯函数层（src/lib/calendar.ts 重构扩展 + 单测)

### 类型

```ts
/** 日历上的可点击事项（详情条渲染单元） */
export type CalendarItem =
  | {
      kind: "milestone";
      id: string;
      title: string;
      yearly: boolean;
      /** 挂靠目标快照（实时读取，非冗余存储）；未挂靠为 null */
      goal: { title: string; progress: number; done: boolean } | null;
    }
  | {
      kind: "deadline";
      id: string; // 即 goal.id
      title: string;
      progress: number;
      done: boolean;
      overdue: boolean; // 相对 today 已过期且未完成
    };

/** 目标截止视图（目标卡/时间流共用） */
export interface DeadlineView {
  id: string;
  title: string;
  progress: number;
  done: boolean;
  targetDate: Date;
}

/** 统一时间流行（时间线卡渲染单元） */
export type UpcomingItem =
  | ({ kind: "milestone" } & {
        id: string; title: string; yearly: boolean;
        goal: { title: string; progress: number; done: boolean } | null;
        nextDate: Date; daysUntil: number;
      })
  | ({ kind: "deadline" } & {
        id: string; title: string; progress: number;
        overdue: boolean; nextDate: Date; daysUntil: number; // 逾期为负数
      });
```

### 函数

| 函数 | 语义 |
| --- | --- |
| `dayItems(milestones, deadlines, date, today): CalendarItem[]` | 某天全部事项。纪念日沿用 yearly 跨年匹配；截止日精确同日（**含已完成**——日历是记录，完成的截止日显示空心 ◆）；`overdue` 相对 `today` 判定（未完成且截止日早于今日）。 |
| `buildMonthGrid(year, month, today, milestones, deadlines)` | 网格单元的 `milestones` 字段改为 `items: CalendarItem[]`；固定 42 格不变。 |
| `upcomingItems(milestones, deadlines, today, limit = 5): UpcomingItem[]` | 统一时间流：纪念日取 `nextOccurrence`（跨年续期、过期单次剔除）；截止日**只取未完成**（`done=true` 不再提醒），`daysUntil` 带符号（逾期为负）；合并按 `daysUntil` 升序（逾期置顶），截前 `limit` 条。 |
| `deadlineStatus(targetDate, today, done): { label: string; tone: "normal" \| "soon" \| "today" \| "overdue" \| "done" }` | 目标行右侧文案与色调：完成 →「完成/done」；未完成按剩余天数 `d` 分档：`d < 0` →「逾期 N 天/overdue」、`d = 0` →「今天截止/today」、`1 ≤ d ≤ 3` →「剩 N 天/soon」、`d > 3` →「剩 N 天/normal」。 |

- 原 `milestonesOn` 并入 `dayItems`，`upcomingMilestones` 由 `upcomingItems` 取代，不留旧名。
- `nextOccurrence`、`GRID_DAYS`、`buildMonthGrid` 的周一起始/补位逻辑不动。
- 所有函数保持纯函数、本地时间运算、无 DOM/DB 依赖（沿用现有约定）。

### 单测（src/lib/calendar.test.ts，套用现有 jest + ts-jest）

- `dayItems`：yearly 跨年命中、单次精确命中、截止日含已完成、无命中返回空。
- `upcomingItems`：逾期负数置顶、done 截止剔除、yearly 今年已过顺滚明年、2-29 平年顺滚 3-1、limit 截断。
- `deadlineStatus`：五个 tone 分支。
- `nextOccurrence` 既有行为回归。

## 三、前台联动架构

### 状态壳

新增 [life-dashboard.tsx](../../../src/components/public/life-dashboard.tsx)（`"use client"`）包住三卡，持有：

- `view: { year, month }` — 日历当前视图月；
- `selected: string | null` — 选中日（`YYYY-MM-DD`），null = 未选。

服务端（about 页）照旧取数、算 `today`（YYYY-MM-DD，SSR 与 hydration 一致），把**可序列化视图模型**传入壳内；三卡改为客户端组件，数据与回调全部由壳下发。不加任何新请求。

**选中态规则**：手动翻月（‹ ›）即清除选中——避免详情条悬在别的月份造成困惑；跨卡跳转先设 `view` 再设 `selected`。

### 日历卡（mini-calendar）

- 墨点分型：`●` 纪念日（primary）、`◆` 目标截止（primary，已完成空心描边、逾期 destructive）。
- 有事项的日子可点击（`<button aria-pressed>`）：点击选中 → 网格下方展开**当日详情条**；再点同一日取消；点其他有事项的日子切换。空白日不可点。
- 详情条：逐行列出 `CalendarItem`——`◆ 09.28 项目答辩 · 剩 28 天`；纪念条目带挂靠时第二行 `↳ 完成毕业设计 · 60%`。
- 网格下加一行 10px mono 极淡图例：`● 纪念日 · ◆ 截止`。
- hover title 保留（无障碍兜底）。

### 目标卡（goals-card）

- 每行右侧：无截止 → `60%`；有截止 → `60% · 剩 28 天`（`deadlineStatus` 驱动，soon/today 用 primary、overdue 用 destructive，仅文字色与字重，不加色块）。
- 排序：**逾期未完成沉顶**（按 targetDate 升序，最久逾期在前，红色）→ 其余未完成按 `sortOrder` → 完成沉底划线（现状）。
- 有 `targetDate` 的行可点击（含已完成）→ 日历跳到截止月并选中该日。
- 进度条、空态样式不动。

### 时间线卡（milestones-card）

- 数据源换 `upcomingItems`，混合两种条目，`limit` 3 → 5。
- 行结构：`MM.DD  标题  右侧倒计时`；截止条目标题前 `◆`、纪念日 `●`（每年仍标「每年」）；挂靠目标的第二行 `↳ 目标名 · 进度%`。
- 右侧文案：纪念日 `今天 / N 天后`；截止 `剩 N 天 / 今天截止 / 逾期 N 天`（overdue 红色）。
- 每行可点击 → 日历跳月选中该日。

### 视觉约束

只用现有 `primary` / `destructive` / muted 层级，hairline 分隔，不加新色块与 pill（对齐站内宋体纸墨基调）。

## 四、管理端

- **目标表单**（[goal-form.tsx](../../../src/components/admin/goal-form.tsx)）：加可选「截止日期」`<input type="date">`，可留空（= 无期限）。
- **重要日期行内管理**（[milestone-manager.tsx](../../../src/components/admin/milestone-manager.tsx)）：添加行加可选「挂靠目标」下拉（选项 = 本人目标清单，默认「不挂靠」）。沿用「行内添加、删除重录」哲学，**不做行内编辑**；对应 admin milestones 页面需把 goals 列表传入。
- **校验**（[validators.ts](../../../src/lib/validators.ts)）：
  - `goalSchema` + `targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal(""))`
  - `milestoneSchema` + `goalId: z.string().max(50).nullable().optional()`
- **API**：
  - `/api/admin/goals`（POST/PUT）：`targetDate` 空串/缺省 → `null`，否则转本地零点 `Date`。
  - `/api/admin/milestones`（POST）：`goalId` 非空时校验该 goal 存在且属于当前用户，否则 400；空 → `null`。
- **数据读取**（[site.ts](../../../src/lib/site.ts)）：`getSiteGoals` select 加 `targetDate`；`getSiteMilestones` include `goal { title, progress, done }`（实时快照，进度更新自动反映到日历/时间线）。

## 五、边界与错误处理

- **时区**：全链路本地时间，`today` 由服务端注入字符串，客户端解析为本地零点比较；页面 `force-dynamic`，跨天以刷新为准（不做零点自愈计时）。
- **删除目标**：SetNull 解挂，日程仍在日历/时间线（挂靠行消失）。
- **目标完成**：截止日仍上日历（空心 ◆ 记录），但退出时间流、目标行不再倒计时。
- **逾期 + 完成竞争**：`done` 优先，逾期标记仅在未完成时成立。
- **空态**：沿用现有三处空态文案与布局；时间线空态阈值不变。
- **zod/API 失败**：沿用现有「success/error JSON + 表单内联报错」模式，不新增全局处理。

## 六、测试

- 单测：`src/lib/calendar.test.ts`（覆盖面见第二节），`pnpm test` 通过。
- 构建：`pnpm lint` + `pnpm build` 通过（两份 schema 均 `prisma generate`/`validate` 通过）。
- 手动验证（dev 起站）：加带截止目标 → 日历见 ◆、时间线见倒计时；逾期目标沉顶标红；点时间线跳月选中；详情条归属行显示；删除挂靠目标后日程保留。

## 七、明确不做（YAGNI）

提醒推送/邮件、子任务、周视图、说说上日历、里程碑行内编辑、目标自动完成（progress=100 不自动置 done）、跨天客户端自愈。

## 八、文件清单（约 18 个）

| 文件 | 动作 |
| --- | --- |
| prisma/schema.prisma、prisma/schema.postgresql.prisma | 改：加列与关系 |
| src/lib/calendar.ts | 改：统一事项模型 + 新函数 |
| src/lib/calendar.test.ts | 新：单测 |
| src/lib/validators.ts、src/lib/site.ts、src/types/index.ts | 改：校验/读取/类型 |
| src/app/api/admin/goals/route.ts、[id]/route.ts、api/admin/milestones/route.ts | 改：新字段处理 |
| src/components/admin/goal-form.tsx、milestone-manager.tsx、admin/(protected)/milestones/page.tsx | 改：表单与下拉 |
| src/components/public/life-dashboard.tsx | 新：联动状态壳 |
| src/components/public/mini-calendar.tsx、goals-card.tsx、milestones-card.tsx | 改：客户端化 + 新行为 |
| src/app/u/[username]/(public)/about/page.tsx | 改：装配 LifeDashboard |
