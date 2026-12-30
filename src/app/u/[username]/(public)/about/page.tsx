import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSiteUser, getSiteGoals, getSiteMilestones } from "@/lib/site";
import { upcomingItems, type CalendarMilestone, type DeadlineGoal } from "@/lib/calendar";
import Image from "next/image";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ArrowUpRight, Pencil } from "lucide-react";
import Link from "next/link";
import { LifeDashboard } from "@/components/public/life-dashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "关于",
  description: "关于作者与本站",
};

const pad2 = (n: number) => String(n).padStart(2, "0");

export default async function AboutPage({ params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const [goals, milestones, session] = await Promise.all([
    getSiteGoals(user.id),
    getSiteMilestones(user.id),
    getServerSession(authOptions),
  ]);

  // 服务端本地今日（YYYY-MM-DD）传给日历，SSR 与客户端渲染一致，不闪格
  const now = new Date();
  const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  const calendarMilestones: CalendarMilestone[] = milestones.map((m) => ({
    id: m.id,
    title: m.title,
    date: m.date,
    yearly: m.yearly,
    goal: m.goal ?? null,
  }));
  const deadlines: DeadlineGoal[] = goals
    .filter((g) => g.targetDate != null)
    .map((g) => ({
      id: g.id,
      title: g.title,
      progress: g.progress,
      done: g.done,
      targetDate: g.targetDate as Date,
    }));
  const upcoming = upcomingItems(calendarMilestones, deadlines, now, 5);

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <header className="border-b border-border pb-8 sm:pb-10">
        <div className="mb-7 flex items-center justify-between border-b border-border pb-3 text-sm text-muted-foreground">
          <span>关于我</span>
          {session?.user?.id === user.id && <Link href="/admin/profile" className="inline-flex items-center gap-2 py-2 hover:text-foreground"><Pencil size={14} />编辑资料</Link>}
        </div>
        <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_11rem] sm:gap-10">
          <div className="order-2 min-w-0 sm:order-1">
            {user.profession && <p className="mb-2 text-sm font-medium text-muted-foreground">{user.profession}</p>}
            <h1 className="break-words font-display text-4xl font-medium tracking-tight sm:text-6xl">{user.name}</h1>
            {user.personaTag && <p className="mt-4 font-display text-xl leading-relaxed">{user.personaTag}</p>}
            {user.bio && <p className="mt-3 max-w-prose whitespace-pre-line break-words leading-8 text-muted-foreground">{user.bio}</p>}
            <nav aria-label="我的内容" className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
              <Link className="inline-flex items-center gap-1 border-b border-current py-2" href={`/u/${user.username}/project`}>我的作品 <ArrowUpRight size={15} /></Link>
              <Link className="inline-flex items-center gap-1 py-2 hover:underline" href={`/u/${user.username}/archive`}>文章归档 <ArrowUpRight size={15} /></Link>
            </nav>
          </div>
          <div className="relative order-1 grid size-24 place-items-center overflow-hidden rounded-2xl border border-border bg-muted text-4xl font-medium text-muted-foreground sm:order-2 sm:h-auto sm:w-full sm:aspect-[4/5]">
            {user.avatar ? <Image src={user.avatar} alt={user.name} fill sizes="(min-width: 640px) 176px, 96px" className="object-cover" /> : <span aria-hidden>{user.name.charAt(0)}</span>}
          </div>
        </div>
      </header>
      <LifeDashboard
        milestones={calendarMilestones}
        deadlines={deadlines}
        goals={goals}
        upcoming={upcoming}
        today={today}
      />
    </div>
  );
}
