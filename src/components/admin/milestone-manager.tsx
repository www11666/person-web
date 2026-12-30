"use client";

import type { z } from "zod";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarHeart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { milestoneSchema } from "@/lib/validators";
import type { MilestoneListItem } from "@/types";

type MilestoneFormValues = z.output<typeof milestoneSchema>;

/** 重要日期行内管理：字段仅四项，添加即生效，误录删除重录 */
export function MilestoneManager({
  milestones,
  goals,
}: {
  milestones: MilestoneListItem[];
  goals: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.input<typeof milestoneSchema>, unknown, MilestoneFormValues>({
    resolver: zodResolver(milestoneSchema),
    defaultValues: { title: "", date: "", yearly: true, goalId: "" },
  });

  async function onAdd(values: MilestoneFormValues) {
    setAdding(true);
    setAddError(null);
    try {
      const payload = { ...values, goalId: values.goalId || null };
      const response = await fetch("/api/admin/milestones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setAddError(result.error ?? "添加失败");
        setAdding(false);
        return;
      }
      reset();
      setAdding(false);
      router.refresh();
    } catch {
      setAddError("添加失败，请稍后重试");
      setAdding(false);
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/admin/milestones/${deleteId}`, { method: "DELETE" });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setDeleteError(result.error ?? "删除失败");
        setDeleting(false);
        return;
      }
      setDeleteId(null);
      setDeleting(false);
      router.refresh();
    } catch {
      setDeleteError("删除失败，请稍后重试");
      setDeleting(false);
    }
  }

  return (
    <Card className="hud-panel relative">
      <div className="hud-scan-clip" aria-hidden="true">
        <span className="hud-scan" />
      </div>
      <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
        <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
        <h2 className="font-display text-base font-semibold">日期列表</h2>
        <span className="text-xs text-muted-foreground">
          共 <span className="font-mono tabular">{milestones.length}</span> 个
        </span>
        <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
          {milestones.filter((m) => m.yearly).length} 个每年重复
        </span>
      </div>
      <CardContent className="flex flex-col gap-6 p-5">
        {/* 行内添加 */}
        <form onSubmit={handleSubmit(onAdd)} className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="title">名称</Label>
            <Input id="title" className="w-44" placeholder="如：生日 / 考试" {...register("title")} />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="date">日期</Label>
            <Input id="date" type="date" className="w-40" {...register("date")} />
            {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="yearly" className="mb-2.5">重复</Label>
            <span className="flex h-9 items-center gap-2">
              <input
                id="yearly"
                type="checkbox"
                className="h-4 w-4 accent-[hsl(var(--primary))]"
                {...register("yearly")}
              />
              <span className="text-sm text-muted-foreground">每年重复</span>
            </span>
          </div>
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
          <Button type="submit" loading={adding}>添加</Button>
        </form>
        {addError && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{addError}</p>}

        {/* 列表 */}
        <div className="flex flex-col divide-y divide-border border-t border-border">
          {milestones.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12">
              <CalendarHeart className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">还没有重要日期，值得纪念的一天会来</p>
            </div>
          ) : (
            milestones.map((m, index) => (
              <div
                key={m.id}
                className="ink-rise flex items-center gap-3 py-3"
                style={{ "--rise-i": index } as React.CSSProperties}
              >
                <span className="font-medium">{m.title}</span>
                <span className="font-mono text-xs tabular text-muted-foreground">
                  {formatDateYMD(m.date)}
                </span>
                {m.yearly ? (
                  <span className="flag flag-accent">
                    <span className="flag-dot" aria-hidden="true" />
                    每年
                  </span>
                ) : (
                  <span className="flag flag-muted">
                    <span className="flag-dot" aria-hidden="true" />
                    单次
                  </span>
                )}
                {m.goalId && (
                  <span className="flag flag-muted max-w-40">
                    <span className="truncate">↳ {goals.find((g) => g.id === m.goalId)?.title ?? "已解挂"}</span>
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`删除 ${m.title}`}
                  className="ml-auto h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setDeleteId(m.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </div>
        {deleteError && <p className="text-xs text-destructive">{deleteError}</p>}
      </CardContent>

      <ConfirmDialog
        open={deleteId != null}
        title="删除重要日期"
        description="确定要删除这个日期吗？删除后无法恢复。"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </Card>
  );
}

/** YYYY-MM-DD 展示（数据库存的是本地零点，直接取年月日） */
function formatDateYMD(date: Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}
