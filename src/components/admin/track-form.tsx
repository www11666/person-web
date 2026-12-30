"use client";

import { useSaveHeaders } from "./use-save-headers";

import { uploadFile } from "@/lib/upload-client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useFormDraft } from "./use-form-draft";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Upload, Link as LinkIcon, Music } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trackSchema } from "@/lib/validators";
import type { TrackListItem } from "@/types";

type TrackFormValues = z.infer<typeof trackSchema>;

export function TrackForm({ track }: { track?: TrackListItem }) {
  const router = useRouter();
  const saveHeaders = useSaveHeaders();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [failedFile, setFailedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [qqLink, setQqLink] = useState("");
  const [resolving, setResolving] = useState(false);
  const [qqResolved, setQqResolved] = useState<string | null>(null);

  const form = useForm<z.input<typeof trackSchema>, unknown, TrackFormValues>({
    resolver: zodResolver(trackSchema),
    defaultValues: track
      ? {
          title: track.title,
          artist: track.artist,
          note: track.note ?? "",
          album: track.album ?? "",
          cover: track.cover ?? "",
          src: track.src,
          sourceType: (track.sourceType as "upload" | "url" | "qqmusic") ?? "url",
          duration: track.duration,
        }
      : { title: "", artist: "", note: "", album: "", cover: "", src: "", sourceType: "url", duration: null },
  });
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    getValues,
    formState: { errors },
  } = form;
  const draft = useFormDraft(form, "track", track?.id);

  const srcValue = watch("src");
  const sourceType = watch("sourceType") ?? "url";
  const setSourceType = (value: "upload" | "url" | "qqmusic") => setValue("sourceType", value, { shouldDirty: true });

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void uploadSelection(file);
  }

  async function uploadSelection(file: File) {
    if (uploading) return;
    setFailedFile(file); setUploadProgress(0); setUploading(true); setError(null);
    try {
      const result = await uploadFile("/api/admin/upload/audio", file, setUploadProgress);
      setValue("src", result.url, { shouldValidate: true, shouldDirty: true });
      setValue("sourceType", "upload", { shouldValidate: true });
      
      setFailedFile(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "上传失败，请重试"); }
    finally { setUploading(false); }
  }

  /** 解析 QQ 音乐分享链接：后台接口换官方外链地址，顺带回填歌曲信息 */
  async function handleQqResolve() {
    const link = qqLink.trim();
    if (!link) return;
    setResolving(true);
    setError(null);
    setQqResolved(null);
    try {
      const response = await fetch(`/api/admin/qqmusic/resolve?url=${encodeURIComponent(link)}`);
      const result = (await response.json()) as {
        success: boolean;
        error?: string | null;
        data?: { embedUrl: string; title: string | null; artist: string | null; album: string | null; cover: string | null };
      };
      if (!response.ok || !result.success || !result.data) {
        setError(result.error ?? "解析失败，请确认链接来自 QQ 音乐分享");
        setResolving(false);
        return;
      }
      const { embedUrl, title, artist, album, cover } = result.data;
      setValue("src", embedUrl, { shouldValidate: true });
      setValue("sourceType", "qqmusic", { shouldValidate: true });
      if (cover) setValue("cover", cover);
      if (album) setValue("album", album);
      if (title && !getValues("title")) setValue("title", title);
      if (artist && !getValues("artist")) setValue("artist", artist);
      setQqResolved([title, artist].filter(Boolean).join(" - ") || embedUrl);
    } catch {
      setError("解析失败，请稍后重试");
    }
    setResolving(false);
  }

  async function onSubmit(values: TrackFormValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(track ? `/api/admin/tracks/${track.id}` : "/api/admin/tracks", {
        method: track ? "PUT" : "POST",
        headers: saveHeaders(values),
        body: JSON.stringify({ ...values, sourceType }),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        setSaving(false);
        return;
      }
      draft.markSaved();
      router.push("/admin/tracks");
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
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">歌曲名</Label>
        <Input id="title" placeholder="如：泡沫" {...register("title")} />
        {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="artist">歌手</Label>
        <Input id="artist" placeholder="如：邓紫棋" {...register("artist")} />
        {errors.artist && <p className="text-xs text-destructive">{errors.artist.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="note">按语（可选）</Label>
        <Textarea id="note" rows={2} placeholder="一句放这首歌的由头，前台「曲水」页会显示在签上" {...register("note")} />
        {errors.note && <p className="text-xs text-destructive">{errors.note.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="album">专辑（可选）</Label>
        <Input id="album" placeholder="如：Xposed" {...register("album")} />
        {errors.album && <p className="text-xs text-destructive">{errors.album.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="cover">封面图地址（可选）</Label>
        <Input id="cover" placeholder="/uploads/cover.jpg 或 https://..." {...register("cover")} />
        {errors.cover && <p className="text-xs text-destructive">{errors.cover.message}</p>}
      </div>

      {/* 音频来源切换 */}
      <div className="flex flex-col gap-2">
        <Label>音频来源</Label>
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
          <Button
            type="button"
            variant={sourceType === "qqmusic" ? "primary" : "outline"}
            size="sm"
            onClick={() => setSourceType("qqmusic")}
          >
            <Music className="mr-1.5 h-3.5 w-3.5" />
            QQ音乐
          </Button>
        </div>

        {sourceType === "upload" ? (
          <div className="flex flex-col gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp3,.wav,.ogg,.flac,audio/mpeg,audio/wav,audio/ogg,audio/flac"
              className="hidden"
              onChange={handleFileUpload}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? "上传中..." : srcValue && sourceType === "upload" ? "重新选择文件" : "选择音频文件"}
            </Button>
            <p className="text-xs text-muted-foreground">支持 MP3 / WAV / OGG / FLAC，最大 50MB</p>
            {srcValue && sourceType === "upload" && (
              <p className="text-xs text-green-600 dark:text-green-400">✓ 音频已上传</p>
            )}
          </div>
        ) : sourceType === "qqmusic" ? (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Input
                placeholder="粘贴 QQ 音乐歌曲分享链接"
                value={qqLink}
                onChange={(e) => setQqLink(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleQqResolve}
                loading={resolving}
                disabled={!qqLink.trim()}
              >
                解析
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              在 QQ 音乐 App 里「分享 → 复制链接」后粘贴点解析；歌曲名/歌手/封面自动带出，可再修改
            </p>
            {qqResolved && (
              <p className="text-xs text-green-600 dark:text-green-400">✓ 已识别：{qqResolved}</p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Input placeholder="https://example.com/song.mp3" {...register("src")} />
            <p className="text-xs text-muted-foreground">填写在线音频的直链地址</p>
          </div>
        )}
        {errors.src && <p className="text-xs text-destructive">{errors.src.message}</p>}
      </div>

      <input type="hidden" {...register("sourceType")} value={sourceType} />

      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="editor-actions flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => { if (draft.canLeave()) router.push("/admin/tracks"); }} disabled={saving}>
          取消
        </Button>
        <Button type="submit" loading={saving}>{track ? "保存修改" : "添加歌曲"}</Button>
      </div>
    </form>
  );
}
