"use client";

import { useSaveHeaders } from "./use-save-headers";

import { uploadFile } from "@/lib/upload-client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useFormDraft } from "./use-form-draft";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Upload, Link as LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { photoSchema } from "@/lib/validators";
import type { PhotoListItem } from "@/types";

type PhotoFormValues = z.infer<typeof photoSchema>;

export function PhotoForm({ photo }: { photo?: PhotoListItem }) {
  const router = useRouter();
  const saveHeaders = useSaveHeaders();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [failedFile, setFailedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(photo?.src ?? null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const analyzedSrcRef = useRef<string | null>(null);

  const form = useForm<z.input<typeof photoSchema>, unknown, PhotoFormValues>({
    resolver: zodResolver(photoSchema),
    defaultValues: photo
      ? {
          src: photo.src,
          alt: photo.alt,
          caption: photo.caption ?? "",
          month: photo.month ?? "",
          sourceType: "url",
        }
      : { src: "", alt: "", caption: "", month: "", sourceType: "url" },
  });
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = form;
  const draft = useFormDraft(form, "photo", photo?.id);

  const srcValue = watch("src");
  const sourceType = watch("sourceType") ?? "url";
  const setSourceType = (value: "upload" | "url") => setValue("sourceType", value, { shouldDirty: true });
  const altValue = watch("alt");

  /** 调用 AI 识别图片内容，自动填入描述；overwrite=false 时仅在描述为空时填充 */
  async function analyzeImage(src: string, overwrite: boolean) {
    if (!src || analyzing) return;
    if (!overwrite && altValue.trim()) return;
    if (analyzedSrcRef.current === src) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const response = await fetch("/api/admin/ai/describe-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ src }),
      });
      const result = (await response.json()) as {
        success: boolean;
        data?: { description: string };
        error?: string | null;
      };
      if (response.ok && result.success && result.data) {
        analyzedSrcRef.current = src;
        setValue("alt", result.data.description, { shouldValidate: true });
      } else {
        setAnalyzeError(result.error ?? "AI 识别失败，请手动填写");
      }
    } catch {
      setAnalyzeError("AI 识别失败，请手动填写");
    }
    setAnalyzing(false);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void uploadSelection(file);
  }

  async function uploadSelection(file: File) {
    if (uploading) return;
    setFailedFile(file); setUploadProgress(0); setUploading(true); setError(null);
    try {
      const result = await uploadFile("/api/admin/upload/image", file, setUploadProgress);
      setValue("src", result.url, { shouldValidate: true, shouldDirty: true });
      setValue("sourceType", "upload", { shouldValidate: true });
      setSourceType("upload"); setPreview(result.url); void analyzeImage(result.url, true);
      setFailedFile(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "上传失败，请重试"); }
    finally { setUploading(false); }
  }

  async function onSubmit(values: PhotoFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(photo ? `/api/admin/photos/${photo.id}` : "/api/admin/photos", {
        method: photo ? "PUT" : "POST",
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
      router.push("/admin/photos");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-2xl flex-col gap-5">
      {draft.notice}
      {uploading && <p role="status" className="text-sm">上传 {uploadProgress}%</p>}
      {failedFile && !uploading && <Button type="button" variant="outline" onClick={() => void uploadSelection(failedFile)}>重试上传 {failedFile.name}</Button>}
      {/* 来源切换 */}
      <div className="flex flex-col gap-2">
        <Label>图片来源</Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={sourceType === "upload" ? "primary" : "outline"}
            size="sm"
            onClick={() => setSourceType("upload")}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            上传文件
          </Button>
          <Button
            type="button"
            variant={sourceType === "url" ? "primary" : "outline"}
            size="sm"
            onClick={() => setSourceType("url")}
          >
            <LinkIcon className="mr-1.5 h-3.5 w-3.5" />
            填写链接
          </Button>
        </div>

        {sourceType === "upload" ? (
          <div className="flex flex-col gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
              className="hidden"
              onChange={handleFileUpload}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? "上传中..." : srcValue && sourceType === "upload" ? "重新选择文件" : "选择图片文件"}
            </Button>
            <p className="text-xs text-muted-foreground">支持 JPG / PNG / WebP / GIF / SVG，最大 10MB</p>
            {srcValue && sourceType === "upload" && (
              <p className="text-xs text-green-600 dark:text-green-400">✓ 图片已上传</p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Input
              placeholder="https://example.com/photo.jpg 或 /uploads/photo.jpg"
              {...register("src", {
                onBlur: (event) => analyzeImage(event.target.value, false),
              })}
            />
            <p className="text-xs text-muted-foreground">填写图片的在线地址或本地路径</p>
          </div>
        )}
        {errors.src && <p className="text-xs text-destructive">{errors.src.message}</p>}
      </div>

      {/* 预览 */}
      {(srcValue || preview) && (
        <div className="relative h-40 w-40 overflow-hidden rounded-md border border-border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={srcValue || preview!}
            alt="预览"
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="alt">图片描述</Label>
        <Input id="alt" placeholder="如：晨光越过山坡" {...register("alt")} />
        {analyzing && <p className="text-xs text-muted-foreground">AI 正在识别图片内容…</p>}
        {!analyzing && analyzeError && (
          <p className="text-xs text-amber-600 dark:text-amber-400">{analyzeError}</p>
        )}
        {errors.alt && <p className="text-xs text-destructive">{errors.alt.message}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="caption">标题（可选）</Label>
        <Input id="caption" placeholder="图片标题文字" {...register("caption")} />
        {errors.caption && <p className="text-xs text-destructive">{errors.caption.message}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="month">月份标注（可选）</Label>
        <Input id="month" placeholder="如：2026.03" {...register("month")} />
        {errors.month && <p className="text-xs text-destructive">{errors.month.message}</p>}
      </div>

      <input type="hidden" {...register("sourceType")} value={sourceType} />

      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="editor-actions flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => { if (draft.canLeave()) router.push("/admin/photos"); }} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>{photo ? "保存修改" : "添加照片"}</Button>
      </div>
    </form>
  );
}
