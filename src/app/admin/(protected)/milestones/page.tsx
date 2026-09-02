import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { MilestoneManager } from "@/components/admin/milestone-manager";
import type { MilestoneListItem } from "@/types";

export const metadata = { title: "重要日期" };

export default async function AdminMilestonesPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const milestones = await prisma.milestone.findMany({
    where: { ...userScope },
    orderBy: [{ date: "asc" }],
  });

  const goals = await prisma.goal.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, title: true },
  });

  const list: MilestoneListItem[] = milestones.map((m) => ({
    id: m.id,
    title: m.title,
    date: m.date,
    yearly: m.yearly,
    goalId: m.goalId,
    createdAt: m.createdAt,
  }));

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader code="13" title="重要日期" sub="纪念日的登录与目标挂靠" />
      <MilestoneManager milestones={list} goals={goals} />
    </div>
  );
}
