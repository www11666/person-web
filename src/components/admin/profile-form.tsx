"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useFormDraft } from "./use-form-draft";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Plus, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PasswordForm } from "@/components/admin/password-form";
import { profileSchema } from "@/lib/validators";

const profileFormSchema = profileSchema.extend({ linkRows: z.array(z.object({ key: z.string(), value: z.string() })).default([]) });
type ProfileFormValues = z.infer<typeof profileFormSchema>;

interface SocialLinkRow {
  key: string;
  value: string;
}

export function ProfileForm() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);


  const form = useForm<z.input<typeof profileFormSchema>, unknown, ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: "",
      avatar: "",
      bio: "",
      profession: "",
      personaTag: "",
      socialLinks: {},
      linkRows: [],
    },
  });
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = form;
  const draft = useFormDraft(form, "profile", undefined, !loading && !loadError);

  const links = watch("linkRows") ?? [];
  function setLinks(update: SocialLinkRow[] | ((previous: SocialLinkRow[]) => SocialLinkRow[])) {
    setValue("linkRows", typeof update === "function" ? update(links) : update, { shouldDirty: true });
  }
  const avatar = watch("avatar");

  useEffect(() => {
    setLoading(true); setLoadError(null);
    fetch("/api/admin/profile")
      .then((response) => response.json())
      .then(
        (
          result: {
            success: boolean;
            data?: {
              name: string;
              avatar?: string | null;
              bio?: string | null;
              profession?: string | null;
              personaTag?: string | null;
              socialLinks?: Record<string, string>;
            };
          }
        ) => {
          if (!result.success || !result.data) throw new Error("加载失败");
        if (result.success && result.data) {
            const socialLinks = result.data.socialLinks ?? {};
            reset({
              name: result.data.name ?? "",
              avatar: result.data.avatar ?? "",
              bio: result.data.bio ?? "",
              profession: result.data.profession ?? "",
              personaTag: result.data.personaTag ?? "",
              socialLinks: {},
              linkRows: Object.entries(socialLinks).map(([key, value]) => ({ key, value: value ?? "" })),
            });

          }
        }
      )
      .catch(() => {
        setLoadError("加载个人资料失败");
      })
      .finally(() => setLoading(false));
  }, [reset, loadAttempt]);

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as {
        success: boolean;
        data?: { url: string };
        error?: string | null;
      };
      if (!response.ok || !result.success) {
        setError(result.error ?? "上传失败");
        return;
      }
      setValue("avatar", result.data?.url ?? "", { shouldValidate: true });
    } catch {
      setError("上传失败，请稍后重试");
    } finally {
      setUploading(false);
    }
  }

  function addLink() {
    setLinks((prev) => [...prev, { key: "", value: "" }]);
  }

  function updateLink(index: number, field: "key" | "value", value: string) {
    setLinks((prev) => prev.map((link, i) => (i === index ? { ...link, [field]: value } : link)));
  }

  function removeLink(index: number) {
    setLinks((prev) => prev.filter((_, i) => i !== index));
  }

  async function onSubmit(values: ProfileFormValues) {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const socialLinks = Object.fromEntries(
        links
          .filter((link) => link.key.trim())
          .map((link) => [link.key.trim(), link.value] as const)
      );
      const response = await fetch("/api/admin/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, socialLinks }),
      });
      const result = (await response.json()) as {
        success: boolean;
        error?: string | null;
      };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        return;
      }
      draft.markSaved();
      setSuccess(true);
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return <div role="alert" className="grid gap-3"><p>{loadError}</p><Button type="button" onClick={() => setLoadAttempt(value => value + 1)}>重新加载</Button></div>;

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-32" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      {draft.notice}
        <Card>
          <CardHeader>
            <CardTitle>个人资料</CardTitle>
            <CardDescription>展示在「关于」页面与评论中</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">昵称</Label>
              <Input id="name" placeholder="请输入昵称" {...register("name")} />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="profession">职业 / 专业方向</Label>
              <Input id="profession" placeholder="如：前端开发者 / 信息安全学生" {...register("profession")} />
              {errors.profession && (
                <p className="text-xs text-destructive">{errors.profession.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="personaTag">一句话介绍</Label>
              <Input
                id="personaTag"
                placeholder="如「广东轻工职业技术大学的一名学子 平时喜欢听歌 徒步」（选填）"
                {...register("personaTag")}
              />
              {errors.personaTag && (
                <p className="text-xs text-destructive">{errors.personaTag.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                展示在首页姓名下方，最多 100 字
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="avatar">头像</Label>
              <Input
                id="avatar"
                placeholder="/uploads/avatar.jpg 或 https://..."
                {...register("avatar")}
              />
              {errors.avatar && (
                <p className="text-xs text-destructive">{errors.avatar.message}</p>
              )}
              <div className="flex items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(event) => handleUpload(event.target.files?.[0])}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadCloud className="h-4 w-4" />
                  上传图片
                </Button>
                <span className="text-xs text-muted-foreground">
                  支持 JPG / PNG / GIF / WebP，最大 5MB
                </span>
              </div>
              {avatar && (/^\/(?!\/)/.test(avatar) || /^https:\/\/[^/\s]+\.[^/\s]+(?:\/|$)/i.test(avatar)) && (
                <div className="relative h-32 w-32 overflow-hidden rounded-full border border-border">
                  <Image src={avatar} alt="头像预览" fill className="object-cover" />
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="bio">简介</Label>
              <Textarea id="bio" placeholder="一句话介绍自己（选填）" {...register("bio")} />
              {errors.bio && (
                <p className="text-xs text-destructive">{errors.bio.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                展示在首页与关于页。可以写你关注的方向、正在做的事，以及希望别人如何认识你。
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>社交链接</CardTitle>
            <CardDescription>展示在首页，方便别人找到你。支持 github、email、website 等，最多 20 个。</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {links.length === 0 ? (
              <p className="text-sm text-muted-foreground">暂无社交链接，点击下方按钮添加</p>
            ) : (
              links.map((link, index) => (
                <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                  <Input
                    placeholder="名称（如 github）"
                    value={link.key}
                    onChange={(event) => updateLink(index, "key", event.target.value)}
                  />
                  <Input
                    placeholder="地址（如 https://github.com/xxx）"
                    value={link.value}
                    onChange={(event) => updateLink(index, "value", event.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="删除该社交链接"
                    onClick={() => removeLink(index)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
            <div>
              <Button type="button" variant="outline" size="sm" onClick={addLink}>
                <Plus className="h-4 w-4" />
                添加社交链接
              </Button>
            </div>
          </CardContent>
        </Card>

        {error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
        )}
        {success && (
          <p className="flex items-center gap-2 rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            保存成功
          </p>
        )}

        <div className="editor-actions flex justify-end">
          <Button type="submit" size="lg" loading={saving}>
            保存资料
          </Button>
        </div>
      </form>

      <PasswordForm />
    </div>
  );
}
