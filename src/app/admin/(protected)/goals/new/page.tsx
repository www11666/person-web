import { GoalForm } from "@/components/admin/goal-form";

export const metadata = { title: "添加目标" };

export default function NewGoalPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">添加目标</h1>
      <GoalForm />
    </div>
  );
}
