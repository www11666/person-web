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
import { friendSchema } from "@/lib/validators";
import type { FriendListItem } from "@/types";

type FriendFormValues = z.infer<typeof friendSchema>;

export function FriendForm({ friend }: { friend?: FriendListItem }) {
  const router = useRouter();
  const saveHeaders = useSaveHeaders();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<z.input<typeof friendSchema>, unknown, FriendFormValues>({
    resolver: zodResolver(friendSchema),
    defaultValues: friend
      ? {
          name: friend.name,
          url: friend.url,
          avatar: friend.avatar ?? "",
          description: friend.description ?? "",
        }
      : { name: "", url: "", avatar: "", description: "" },
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form;
  const draft = useFormDraft(form, "friend", friend?.id);

  async function onSubmit(values: FriendFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(friend ? `/api/admin/friends/${friend.id}` : "/api/admin/friends", {
        method: friend ? "PUT" : "POST",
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
      router.push("/admin/friends");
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
        <Label htmlFor="name">站点名称</Label>
        <Input id="name" placeholder="如：Next.js 官网" {...register("name")} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="url">站点链接</Label>
        <Input id="url" placeholder="https://..." {...register("url")} />
        {errors.url && <p className="text-xs text-destructive">{errors.url.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="avatar">头像地址（可选）</Label>
        <Input id="avatar" placeholder="/uploads/avatar.jpg 或 https://..." {...register("avatar")} />
        {errors.avatar && <p className="text-xs text-destructive">{errors.avatar.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">描述（可选）</Label>
        <Textarea id="description" className="min-h-[80px]" placeholder="一句话介绍对方站点" {...register("description")} />
        {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
      </div>
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="editor-actions flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => { if (draft.canLeave()) router.push("/admin/friends"); }} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>{friend ? "保存修改" : "添加友链"}</Button>
      </div>
    </form>
  );
}
