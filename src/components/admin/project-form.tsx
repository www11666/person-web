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
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { projectSchema } from "@/lib/validators";
import type { ProjectListItem } from "@/types";

const projectFormSchema = projectSchema.extend({
  tags: z.preprocess(
    (value: string | string[] | undefined) =>
      typeof value === "string" ? value.split(/[,，]/).map(tag => tag.trim()).filter(Boolean) : value,
    projectSchema.shape.tags,
  ),
});
type ProjectFormValues = z.output<typeof projectFormSchema>;

export function ProjectForm({ project }: { project?: ProjectListItem }) {
  const router = useRouter();
  const saveHeaders = useSaveHeaders();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<z.input<typeof projectFormSchema>, unknown, ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: project
      ? {
          title: project.title,
          description: project.description,
          details: project.details,
          coverImage: project.coverImage ?? "",
          link: project.link ?? "",
          repo: project.repo ?? "",
          tags: project.tags.join(", "),
        }
      : { title: "", description: "", details: "", coverImage: "", link: "", repo: "", tags: "" },
  });
  const {
    register,
    handleSubmit,
    getValues,
    watch,
    setValue,
    formState: { errors },
  } = form;
  const draft = useFormDraft(form, "project", project?.id);

  const tagsValue = watch("tags");

  async function addScreenshot(file?: File) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/admin/upload/image", { method: "POST", body });
      const result = await response.json();
      if (!response.ok || !result.data?.url) throw new Error(result.error || "截图上传失败");
      const content = getValues("details") || "";
      setValue("details", [content, `![项目截图](${result.data.url})`].filter(Boolean).join("\n\n"), { shouldDirty: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "截图上传失败");
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(values: ProjectFormValues) {
    if (saving || uploading) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(project ? `/api/admin/projects/${project.id}` : "/api/admin/projects", {
        method: project ? "PUT" : "POST",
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
      router.push("/admin/projects");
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
      <section className="grid min-w-0 gap-2" aria-label="项目案例">
        <h2 className="font-medium">项目案例</h2>
        <p className="text-sm text-muted-foreground">写下你解决的问题、做法和结果，可以在正文中插入效果截图。</p>
        <MarkdownEditor value={watch("details") ?? ""} onChange={value => setValue("details", value, { shouldDirty: true })} />
        <Label htmlFor="project-screenshot">{uploading ? "正在上传截图…" : "添加效果截图"}</Label>
        <Input id="project-screenshot" type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploading || saving} onChange={event => {
          void addScreenshot(event.target.files?.[0]);
          event.target.value = "";
        }} />
        {errors.details && <p className="text-xs text-destructive">{errors.details.message}</p>}
      </section>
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
          value={Array.isArray(tagsValue) ? tagsValue.join(", ") : tagsValue ?? ""}
          placeholder="Next.js, TypeScript"
          onChange={event => setValue("tags", event.target.value, { shouldDirty: true, shouldValidate: true })}
        />
        <p className="text-xs text-muted-foreground">多个标签用逗号分隔</p>
      </div>
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="editor-actions flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => { if (draft.canLeave()) router.push("/admin/projects"); }} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving} disabled={uploading}>{project ? "保存修改" : "创建项目"}</Button>
      </div>
    </form>
  );
}
