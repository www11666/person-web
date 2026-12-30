"use client";

import { useSaveHeaders } from "./use-save-headers";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFormDraft } from "./use-form-draft";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { goalSchema } from "@/lib/validators";
import type { GoalListItem } from "@/types";

type GoalFormValues = z.infer<typeof goalSchema>;

export function GoalForm({ goal }: { goal?: GoalListItem }) {
  const router = useRouter();
  const saveHeaders = useSaveHeaders();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<z.input<typeof goalSchema>, unknown, GoalFormValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: goal
      ? {
          title: goal.title,
          detail: goal.detail ?? "",
          progress: goal.progress,
          done: goal.done,
          targetDate: goal.targetDate ? formatYMD(goal.targetDate) : "",
        }
      : { title: "", detail: "", progress: 0, done: false, targetDate: "" },
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form;
  const draft = useFormDraft(form, "goal", goal?.id);

  async function onSubmit(values: GoalFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(goal ? `/api/admin/goals/${goal.id}` : "/api/admin/goals", {
        method: goal ? "PUT" : "POST",
        headers: saveHeaders(values),
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        setSaving(false);
        return;
      }
      draft.markSaved();
      router.push("/admin/goals");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-2xl flex-col gap-5">
      {draft.notice}
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">目标</Label>
        <Input id="title" placeholder="如：完成毕业设计" {...register("title")} />
        {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="detail">备注（可选）</Label>
        <Textarea id="detail" className="min-h-[72px]" placeholder="一句话补充说明" {...register("detail")} />
        {errors.detail && <p className="text-xs text-destructive">{errors.detail.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="progress">进度（0-100）</Label>
        <Input id="progress" type="number" min={0} max={100} step={1} className="w-32" {...register("progress")} />
        {errors.progress && <p className="text-xs text-destructive">{errors.progress.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="targetDate">截止日期（可选）</Label>
        <Input id="targetDate" type="date" className="w-44" {...register("targetDate")} />
        <p className="text-xs text-muted-foreground">设置后展示在关于页日历与倒计时，留空为无期限</p>
      </div>
      <div className="flex items-center gap-2">
        <input
          id="done"
          type="checkbox"
          className="h-4 w-4 accent-[hsl(var(--primary))]"
          {...register("done")}
        />
        <Label htmlFor="done">已完成（勾选后进度按 100 展示）</Label>
      </div>
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="editor-actions flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => { if (draft.canLeave()) router.push("/admin/goals"); }} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>{goal ? "保存修改" : "添加目标"}</Button>
      </div>
    </form>
  );
}

/** Date → YYYY-MM-DD（本地，date input 受控值用） */
function formatYMD(date: Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}
