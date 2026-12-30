"use client";

import { useSaveHeaders } from "./use-save-headers";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useFormDraft } from "./use-form-draft";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Film, Globe, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { wallpaperSchema } from "@/lib/validators";

type WallpaperFormValues = z.infer<typeof wallpaperSchema>;

type UploadKind = "video" | "web" | "image";

const UPLOAD_CONFIG: Record<UploadKind, { accept: string; endpoint: string; hint: string; label: string }> = {
  image: { accept: "image/jpeg,image/png,image/webp", endpoint: "/api/admin/upload/image", hint: "JPG、PNG 或 WebP 图片，最大 10 MB。", label: "选择图片" },
  video: {
    accept: "video/mp4,video/webm,image/gif",
    endpoint: "/api/admin/upload/video",
    hint: "MP4、WebM 或 GIF，最大 200 MB。视频能否播放取决于浏览器支持的编码。",
    label: "选择视频 / GIF 文件",
  },
  web: {
    accept: ".zip",
    endpoint: "/api/admin/upload/wallpaper-zip",
    hint: "上传包含 index.html 和本地资源的 ZIP，可多包一层文件夹，最大 100 MB。Wallpaper Engine 专用接口可能无法运行。",
    label: "选择 zip 压缩包",
  },
};

export function WallpaperForm({ initialKind }: { initialKind?: UploadKind }) {
  const router = useRouter();
  const saveHeaders = useSaveHeaders();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);



  const [posterUploading, setPosterUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.input<typeof wallpaperSchema>, unknown, WallpaperFormValues>({
    resolver: zodResolver(wallpaperSchema),
    defaultValues: { name: "", type: initialKind ?? "video", src: "", poster: "" },
  });
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = form;
  const draft = useFormDraft(form, "wallpaper");

  const actualType = watch("type");
  const kind: UploadKind = actualType === "gif" ? "video" : actualType;
  const src = watch("src");
  const poster = watch("poster") ?? "";
  const srcType = actualType;
  const setSrc = (value: string) => setValue("src", value, { shouldDirty: true });
  const setPoster = (value: string) => setValue("poster", value, { shouldDirty: true });
  const setSrcType = (value: string | null) => { if (value === "gif" || value === "video") setValue("type", value); };

  function switchKind(next: UploadKind) {
    if (next === kind) return;

    setValue("type", next); // 同步 react-hook-form 内部状态
    setSrc(""); // 类型切换后旧文件地址失效，清空重传
    setSrcType(null);
    setValue("src", "");
    setPoster("");
    setValue("poster", "");
    setError(null);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    const limit = kind === "image" ? 10 : kind === "web" ? 100 : 200;
    if (file.size > limit * 1024 * 1024) {
      setError(`文件超过 ${limit} MB，请压缩后重试。`);
      return;
    }
    setUploading(true);
    setError(null);
    try {
      // 视频：File 作为原始请求体（服务端流式写盘，multipart 边界会破坏魔数检测）；
      // zip：保持 multipart 表单（服务端 formData 解析）
      const body = kind === "video" ? file : (() => { const fd = new FormData(); fd.append("file", file); return fd; })();
      const response = await fetch(UPLOAD_CONFIG[kind].endpoint, { method: "POST", body });
      const result = (await response.json()) as { success: boolean; data?: { url: string; type?: string }; error?: string };
      if (!response.ok || !result.success) {
        setError(result.error ?? "上传失败");
        setUploading(false);
        return;
      }
      if (kind === "image" && !/\.(?:jpg|png|webp)$/i.test(result.data!.url)) {
        setError("请选择 JPG、PNG 或 WebP 图片");
        setUploading(false);
        return;
      }
      if (!getValues("name").trim()) setValue("name", file.name.replace(/\.[^.]+$/, "").slice(0, 50));
      setSrc(result.data!.url);
      setSrcType(result.data!.type ?? null);
      setValue("src", result.data!.url); // 同步到 react-hook-form，确保提交时值存在
    } catch {
      setError("上传失败，请稍后重试");
    }
    setUploading(false);
  }

  async function handlePosterUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPosterUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/upload/image", { method: "POST", body: formData });
      const result = (await response.json()) as { success: boolean; data?: { url: string }; error?: string };
      if (!response.ok || !result.success) {
        setError(result.error ?? "封面上传失败");
        setPosterUploading(false);
        return;
      }
      setPoster(result.data!.url);
      setValue("poster", result.data!.url);
    } catch {
      setError("封面上传失败，请稍后重试");
    }
    setPosterUploading(false);
  }

  async function onSubmit(values: WallpaperFormValues) {
    setSaving(true);
    setError(null);
    try {
      // type 以服务端魔数检测为准（同一开关可传 MP4/WebM/GIF），未拿到时兜底用当前 kind
      const payload = { ...values, type: srcType ?? kind, src, poster };
      const response = await fetch("/api/admin/wallpapers", {
        method: "POST",
        headers: saveHeaders(payload),
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        setSaving(false);
        return;
      }
      draft.markSaved();
      router.push("/admin/wallpapers");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-2xl flex-col gap-5">
      {draft.notice}
      {/* 壁纸类型 */}
      <div className="flex flex-col gap-2">
        <Label>壁纸类型</Label>
        <p className="text-xs leading-5 text-muted-foreground">工坊项目请先确认类型。Scene（.pkg）和应用程序（.exe）不能直接运行，可使用项目提供的图片或视频。</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={kind === "image" ? "primary" : "outline"} size="sm" disabled={uploading || posterUploading || saving} onClick={() => switchKind("image")}>图片壁纸</Button>
          <Button
            type="button"
            variant={kind === "video" ? "primary" : "outline"}
            size="sm"
            disabled={uploading || posterUploading || saving}
            onClick={() => switchKind("video")}
          >
            <Film className="mr-1.5 h-3.5 w-3.5" />
            视频 / GIF 壁纸
          </Button>
          <Button
            type="button"
            variant={kind === "web" ? "primary" : "outline"}
            size="sm"
            disabled={uploading || posterUploading || saving}
            onClick={() => switchKind("web")}
          >
            <Globe className="mr-1.5 h-3.5 w-3.5" />
            网页壁纸
          </Button>
        </div>
        {errors.type && <p className="text-xs text-destructive">{errors.type.message}</p>}
      </div>

      {/* 文件上传 */}
      <div className="flex flex-col gap-2">
        <Label>壁纸文件</Label>
        <input
          ref={fileInputRef}
          type="file"
          accept={UPLOAD_CONFIG[kind].accept}
          className="hidden"
          onChange={handleFileUpload}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? "上传中..." : src ? "重新选择文件" : UPLOAD_CONFIG[kind].label}
        </Button>
        <p className="text-xs text-muted-foreground">{UPLOAD_CONFIG[kind].hint}</p>
        {src && <div className="space-y-2">
          <p role="status" className="text-xs text-muted-foreground">已上传，可以保存壁纸。</p>
          {kind === "video" && srcType !== "gif" && <video src={src} controls muted playsInline preload="metadata" className="max-h-48 rounded-lg" />}
          {(kind === "image" || srcType === "gif") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="壁纸预览" className="max-h-48 rounded-lg object-contain" />
          )}
        </div>}
      </div>

      {/* 封面图（仅视频壁纸，可选） */}
      {kind === "video" && (
        <div className="flex flex-col gap-2">
          <Label>封面图（可选）</Label>
          <input
            ref={posterInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handlePosterUpload}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => posterInputRef.current?.click()}
            disabled={posterUploading}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {posterUploading ? "上传中..." : poster ? "重新选择封面" : "选择封面图片"}
          </Button>
          <p className="text-xs text-muted-foreground">
            用户开启「减少动态效果」时显示这张静帧；不传则回落墨纹背景
          </p>
          {poster && (
            <div className="relative h-28 w-48 overflow-hidden rounded-md border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={poster} alt="封面预览" className="h-full w-full object-cover" />
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="name">壁纸名称</Label>
        <Input id="name" placeholder="如：雨夜霓虹" {...register("name")} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      <input type="hidden" {...register("type")} value={kind} />

      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="editor-actions flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => { if (draft.canLeave()) router.push("/admin/wallpapers"); }} disabled={saving}>
          取消
        </Button>
        <Button type="submit" disabled={!src || uploading || posterUploading || saving} loading={saving}>添加壁纸</Button>
      </div>
    </form>
  );
}
