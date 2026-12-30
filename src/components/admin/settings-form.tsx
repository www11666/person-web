"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormDraft } from "./use-form-draft";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { settingsSchema } from "@/lib/validators";

type SettingsFormValues = z.infer<typeof settingsSchema>;

const SOCIAL_FIELDS: Array<{ key: keyof SettingsFormValues["socialLinks"]; label: string }> = [
  { key: "github", label: "GitHub" },
  { key: "email", label: "邮箱" },
  { key: "twitter", label: "Twitter / X" },
  { key: "weibo", label: "微博" },
  { key: "website", label: "个人网站" },
];

export function SettingsForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const form = useForm<z.input<typeof settingsSchema>, unknown, SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      siteTitle: "",
      siteDescription: "",
      authorName: "",
      authorBio: "",
      avatar: "",
      aboutContent: "",
      socialLinks: {
        github: "",
        email: "",
        twitter: "",
        weibo: "",
        website: "",
      },
      commentEnabled: true,
    },
  });
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = form;
  const draft = useFormDraft(form, "settings", undefined, !loading && !loadError);

  const commentEnabled = watch("commentEnabled");

  useEffect(() => {
    setLoading(true); setLoadError(null);
    fetch("/api/admin/settings")
      .then((response) => response.json())
      .then((result: { success: boolean; data?: SettingsFormValues }) => {
        if (!result.success || !result.data) throw new Error("加载失败");
        if (result.success && result.data) {
          reset({
            siteTitle: result.data.siteTitle,
            siteDescription: result.data.siteDescription,
            authorName: result.data.authorName,
            authorBio: result.data.authorBio,
            avatar: result.data.avatar ?? "",
            aboutContent: result.data.aboutContent ?? "",
            socialLinks: {
              github: result.data.socialLinks?.github ?? "",
              email: result.data.socialLinks?.email ?? "",
              twitter: result.data.socialLinks?.twitter ?? "",
              weibo: result.data.socialLinks?.weibo ?? "",
              website: result.data.socialLinks?.website ?? "",
            },
            commentEnabled: result.data.commentEnabled ?? true,
          });
        }
      })
      .catch(() => {
        setLoadError("加载站点设置失败");
      })
      .finally(() => setLoading(false));
  }, [reset, loadAttempt]);

  async function onSubmit(values: SettingsFormValues) {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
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
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      {draft.notice}
      <Card>
        <CardHeader>
          <CardTitle>站点信息</CardTitle>
          <CardDescription>用于前台页头、页脚、首页与 RSS 订阅</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="siteTitle">网站标题</Label>
            <Input id="siteTitle" {...register("siteTitle")} />
            {errors.siteTitle && (
              <p className="text-xs text-destructive">{errors.siteTitle.message}</p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="siteDescription">网站描述</Label>
            <Textarea id="siteDescription" {...register("siteDescription")} />
            {errors.siteDescription && (
              <p className="text-xs text-destructive">{errors.siteDescription.message}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>作者信息</CardTitle>
          <CardDescription>展示在「关于」页面与页脚版权信息</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="authorName">作者姓名</Label>
              <Input id="authorName" {...register("authorName")} />
              {errors.authorName && (
                <p className="text-xs text-destructive">{errors.authorName.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="avatar">头像地址</Label>
              <Input id="avatar" placeholder="/uploads/avatar.jpg 或 https://..." {...register("avatar")} />
              {errors.avatar && (
                <p className="text-xs text-destructive">{errors.avatar.message}</p>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="authorBio">作者简介</Label>
            <Textarea id="authorBio" {...register("authorBio")} />
            {errors.authorBio && (
              <p className="text-xs text-destructive">{errors.authorBio.message}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>关于页</CardTitle>
          <CardDescription>展示在「关于」页面名片下方的长文正文，支持 Markdown</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="aboutContent">关于页内容</Label>
            <Textarea
              id="aboutContent"
              rows={14}
              placeholder={"## 你好\n\n在这里用 Markdown 写你的自我介绍、技术方向、正在做的事……"}
              className="font-mono text-sm"
              {...register("aboutContent")}
            />
            {errors.aboutContent && (
              <p className="text-xs text-destructive">{errors.aboutContent.message}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>社交链接</CardTitle>
          <CardDescription>展示在「关于」页面与页脚（存储为 JSON）</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {SOCIAL_FIELDS.map((field) => (
            <div key={field.key} className="flex flex-col gap-2">
              <Label htmlFor={`social-${field.key}`}>{field.label}</Label>
              <Input
                id={`social-${field.key}`}
                placeholder={
                  field.key === "email" ? "you@example.com" : `https://${field.key}.com/yourname`
                }
                {...register(`socialLinks.${field.key}`)}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>评论</CardTitle>
          <CardDescription>自建评论系统的总开关</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="commentEnabled">开启评论</Label>
              <p className="text-sm text-muted-foreground">
                关闭后前台文章详情页不再展示评论组件
              </p>
            </div>
            <input
              id="commentEnabled"
              type="checkbox"
              checked={commentEnabled}
              onChange={(event) =>
                setValue("commentEnabled", event.target.checked, { shouldDirty: true })
              }
              className="h-5 w-5 rounded border-input accent-primary"
            />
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
          保存设置
        </Button>
      </div>
    </form>
  );
}
