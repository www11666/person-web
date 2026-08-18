"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { noteSchema } from "@/lib/validators";
import type { NoteListItem } from "@/types";

type NoteFormValues = z.infer<typeof noteSchema>;

export function NoteForm({ note }: { note?: NoteListItem }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<NoteFormValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: note
      ? { content: note.content, images: note.images, mood: note.mood ?? "" }
      : { content: "", images: [], mood: "" },
  });

  const imagesValue = watch("images");

  async function onSubmit(values: NoteFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(note ? `/api/admin/notes/${note.id}` : "/api/admin/notes", {
        method: note ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        setSaving(false);
        return;
      }
      router.push("/admin/notes");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="content">内容（支持轻量 Markdown）</Label>
        <Textarea id="content" className="min-h-[140px]" {...register("content")} />
        {errors.content && <p className="text-xs text-destructive">{errors.content.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="mood">心情（可选）</Label>
        <Input id="mood" placeholder="开心 / 摸鱼 / 努力中..." {...register("mood")} />
        {errors.mood && <p className="text-xs text-destructive">{errors.mood.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="images">图片地址（逗号分隔，可选）</Label>
        <Input
          id="images"
          value={imagesValue.join(", ")}
          placeholder="/uploads/1.jpg, /uploads/2.jpg"
          onChange={(event) =>
            setValue(
              "images",
              event.target.value
                .split(/[,，]/)
                .map((t) => t.trim())
                .filter(Boolean),
              { shouldValidate: true }
            )
          }
        />
        <p className="text-xs text-muted-foreground">最多 9 张，多个地址用逗号分隔</p>
      </div>
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/admin/notes")} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>{note ? "保存修改" : "发布说说"}</Button>
      </div>
    </form>
  );
}
