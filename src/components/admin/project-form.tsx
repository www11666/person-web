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
import { projectSchema } from "@/lib/validators";
import type { ProjectListItem } from "@/types";

type ProjectFormValues = z.infer<typeof projectSchema>;

export function ProjectForm({ project }: { project?: ProjectListItem }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: project
      ? {
          title: project.title,
          description: project.description,
          coverImage: project.coverImage ?? "",
          link: project.link ?? "",
          repo: project.repo ?? "",
          tags: project.tags,
        }
      : { title: "", description: "", coverImage: "", link: "", repo: "", tags: [] },
  });

  const tagsValue = watch("tags");

  async function onSubmit(values: ProjectFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(project ? `/api/admin/projects/${project.id}` : "/api/admin/projects", {
        method: project ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        setSaving(false);
        return;
      }
      router.push("/admin/projects");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">项目名称</Label>
        <Input id="title" {...register("title")} />
        {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">描述</Label>
        <Textarea id="description" className="min-h-[100px]" {...register("description")} />
        {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="coverImage">封面地址（可选）</Label>
        <Input id="coverImage" placeholder="/uploads/xxx.jpg 或 https://..." {...register("coverImage")} />
        {errors.coverImage && <p className="text-xs text-destructive">{errors.coverImage.message}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="link">项目链接（可选）</Label>
          <Input id="link" placeholder="https://..." {...register("link")} />
          {errors.link && <p className="text-xs text-destructive">{errors.link.message}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="repo">GitHub 仓库（可选）</Label>
          <Input id="repo" placeholder="https://github.com/..." {...register("repo")} />
          {errors.repo && <p className="text-xs text-destructive">{errors.repo.message}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="tags">标签（逗号分隔，可选）</Label>
        <Input
          id="tags"
          value={tagsValue.join(", ")}
          placeholder="Next.js, TypeScript"
          onChange={(event) =>
            setValue(
              "tags",
              event.target.value
                .split(/[,，]/)
                .map((t) => t.trim())
                .filter(Boolean),
              { shouldValidate: true }
            )
          }
        />
        <p className="text-xs text-muted-foreground">多个标签用逗号分隔</p>
      </div>
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/admin/projects")} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>{project ? "保存修改" : "创建项目"}</Button>
      </div>
    </form>
  );
}
