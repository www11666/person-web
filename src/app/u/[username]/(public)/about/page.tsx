import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSiteUser, getSiteGoals, getSiteMilestones } from "@/lib/site";
import { upcomingMilestones, type CalendarMilestone } from "@/lib/calendar";
import { ProfileCard } from "@/components/public/profile-card";
import ElectricBorder from "@/components/public/electric-border";
import { MiniCalendar } from "@/components/public/mini-calendar";
import { MilestonesCard } from "@/components/public/milestones-card";
import { GoalsCard } from "@/components/public/goals-card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "关于",
  description: "关于作者与本站",
};

const pad2 = (n: number) => String(n).padStart(2, "0");

export default async function AboutPage({ params }: { params: { username: string } }) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const [goals, milestones] = await Promise.all([
    getSiteGoals(user.id),
    getSiteMilestones(user.id),
  ]);

  // 服务端本地今日（YYYY-MM-DD）传给日历，SSR 与客户端渲染一致，不闪格
  const now = new Date();
  const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  const calendarMilestones: CalendarMilestone[] = milestones.map((m) => ({
    id: m.id,
    title: m.title,
    date: m.date,
    yearly: m.yearly,
  }));
  const upcoming = upcomingMilestones(calendarMilestones, now);

  return (
    <div className="flex flex-col gap-8 lg:gap-10">
      {/* —— 档案页眉：等宽索引 + 宋体标题 + 状态读出 —— */}
      <header className="animate-fade-up">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <p className="font-mono text-[10px] tracking-[0.32em] text-primary/90">
              /// ABOUT — IDENTITY_INDEX
            </p>
            <h1 className="mt-2.5 flex flex-wrap items-baseline gap-x-4 font-display text-3xl font-medium tracking-tight sm:text-4xl">
              关于
              <span className="text-base font-normal text-muted-foreground">认识一下我</span>
            </h1>
          </div>
          <div className="hidden flex-col items-end gap-1.5 font-mono text-[10px] tracking-[0.18em] text-muted-foreground/80 sm:flex">
            <p className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 animate-[pulse-dot_2.6s_ease-in-out_infinite] rounded-full bg-primary"
              />
              SYS.ONLINE
            </p>
            <p className="tabular-nums">UID /u/{user.username} · {today}</p>
          </div>
        </div>
        {/* 检线：hairline 走底，左端一段群青亮线收尾小方点 */}
        <div aria-hidden="true" className="relative mt-5 h-px bg-border">
          <span className="absolute left-0 top-0 h-px w-24 bg-primary/70" />
          <span className="absolute right-0 top-1/2 h-1 w-1 -translate-y-1/2 rotate-45 bg-muted-foreground/50" />
        </div>
      </header>

      {/* —— 首排：左上缩小名片 + 电光描边的个性标签（档案面板按需求撤除） —— */}
      <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
        <div className="animate-fade-up stagger-1 justify-self-center lg:justify-self-start">
          <h1 className="sr-only">{user.name}</h1>
          <ProfileCard
            name={user.name}
            title={user.profession ?? undefined}
            avatarUrl={user.avatar}
            fallbackChar={user.name.charAt(0)}
            className="pc-wrap--mini"
          />
        </div>

        {/* 简介：ElectricBorder 电光描边（ReactBits 原版，@BalintFerenczy 同款） */}
        {user.bio && (
          <div className="animate-fade-up stagger-2 justify-self-center pt-2 lg:justify-self-start lg:pt-5">
            <ElectricBorder color="#7df9ff" speed={1} chaos={0.12} borderRadius={16}>
              <p className="max-w-xl rounded-2xl bg-card/70 px-6 py-4 text-sm leading-7 text-muted-foreground backdrop-blur-sm dark:bg-card/50">
                {user.bio}
              </p>
            </ElectricBorder>
          </div>
        )}
      </div>

      {/* —— 二排：日历 · 目标 · 重要日期 三块仪表面板 —— */}
      <div className="grid items-stretch gap-6 md:grid-cols-2 lg:gap-8 xl:grid-cols-[minmax(290px,330px)_minmax(0,1fr)_minmax(290px,330px)]">
        <MiniCalendar
          milestones={calendarMilestones}
          today={today}
          className="animate-fade-up stagger-3"
        />
        <GoalsCard goals={goals} className="animate-fade-up stagger-4" />
        <MilestonesCard
          rows={upcoming}
          className="animate-fade-up stagger-5 md:col-span-2 xl:col-span-1"
        />
      </div>
    </div>
  );
}
