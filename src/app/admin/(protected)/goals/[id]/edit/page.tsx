import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GoalForm } from "@/components/admin/goal-form";
import type { GoalListItem } from "@/types";

export const metadata = { title: "编辑目标" };

export default async function EditGoalPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  // 归属校验：USER 只能编辑自己的目标，ADMIN 可编辑任意目标
  const goal = await prisma.goal.findFirst({
    where:
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id },
  });
  if (!goal) notFound();

  const formGoal: GoalListItem = {
    ...goal,
    detail: goal.detail,
  };
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑目标</h1>
      <GoalForm goal={formGoal} />
    </div>
  );
}
