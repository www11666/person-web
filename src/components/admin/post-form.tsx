"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { UploadCloud, Wand2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { postSchema } from "@/lib/validators";
import { cn, slugify } from "@/lib/utils";
import type { PostStatus, PostType } from "@/types";

type PostFormValues = z.infer<typeof postSchema>;

export interface PostFormCategory {
  id: string;
  name: string;
  slug: string;
}

export interface PostFormTag {
  id: string;
  name: string;
  slug: string;
}

export interface PostFormData {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  coverImage: string | null;
  status: PostStatus;
  type: PostType;
  categoryId: string;
  publishedAt: string | null;
  tagIds: string[];
}

export interface PostFormProps {
  categories: PostFormCategory[];
  tags: PostFormTag[];
  post?: PostFormData;
  type: PostType;
}

export function PostForm({ categories, tags, post, type }: PostFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const slugTouched = useRef(Boolean(post));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PostFormValues>({
    resolver: zodResolver(postSchema),
    defaultValues: post
      ? {
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt ?? "",
          content: post.content,
          coverImage: post.coverImage ?? "",
          status: post.status,
          type: post.type,
          categoryId: post.categoryId,
          tagIds: post.tagIds,
          publishedAt: post.publishedAt,
        }
      : {
          title: "",
          slug: "",
          excerpt: "",
          content: "",
          coverImage: "",
          status: "DRAFT",
          type,
          categoryId: categories[0]?.id ?? "",
          tagIds: [],
          publishedAt: null,
        },
  });

  const title = watch("title");
  const coverImage = watch("coverImage");
  const selectedTagIds = watch("tagIds");
  const status = watch("status");

  // 标题变化时自动生成 slug（手动编辑过则不再覆盖）
  useEffect(() => {
    if (!slugTouched.current) {
      setValue("slug", slugify(title), { shouldValidate: true });
    }
  }, [title, setValue]);

  function handleSlugFocus() {
    slugTouched.current = true;
  }

  function toggleTag(tagId: string) {
    const next = selectedTagIds.includes(tagId)
      ? selectedTagIds.filter((id) => id !== tagId)
      : [...selectedTagIds, tagId];
    setValue("tagIds", next);
  }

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
      setValue("coverImage", result.data?.url ?? "", { shouldValidate: true });
    } catch {
      setError("上传失败，请稍后重试");
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(values: PostFormValues) {
    setSaving(true);
    setError(null);
    try {
      const url = post ? `/api/admin/posts/${post.id}` : "/api/admin/posts";
      const response = await fetch(url, {
        method: post ? "PUT" : "POST",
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
      router.push(type === "ESSAY" ? "/admin/essays" : "/admin/posts");
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* 左侧：标题与正文 */}
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="title">标题</Label>
            <Input
              id="title"
              placeholder="请输入文章标题"
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="excerpt">摘要</Label>
            <Textarea
              id="excerpt"
              placeholder="文章摘要（选填，用于列表展示与 SEO）"
              className="min-h-[80px]"
              {...register("excerpt")}
            />
            {errors.excerpt && (
              <p className="text-xs text-destructive">{errors.excerpt.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="content">正文（Markdown）</Label>
            <MarkdownEditor
              value={watch("content")}
              onChange={(value) => setValue("content", value, { shouldValidate: true })}
            />
            {errors.content && (
              <p className="text-xs text-destructive">{errors.content.message}</p>
            )}
          </div>
        </div>

        {/* 右侧：发布设置 */}
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="status">状态</Label>
            <Select id="status" {...register("status")}>
              <option value="DRAFT">草稿</option>
              <option value="PUBLISHED">发布</option>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="slug">URL 标识</Label>
            <div className="flex gap-2">
              <Input
                id="slug"
                placeholder="如：welcome-to-my-blog"
                onFocus={handleSlugFocus}
                {...register("slug")}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="根据标题重新生成 URL 标识"
                onClick={() => {
                  slugTouched.current = false;
                  setValue("slug", slugify(title), { shouldValidate: true });
                }}
              >
                <Wand2 className="h-4 w-4" />
              </Button>
            </div>
            {errors.slug && <p className="text-xs text-destructive">{errors.slug.message}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="categoryId">分类</Label>
            <Select id="categoryId" {...register("categoryId")}>
              {categories.length === 0 ? (
                <option value="">暂无分类，请先创建</option>
              ) : (
                categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))
              )}
            </Select>
            {errors.categoryId && (
              <p className="text-xs text-destructive">{errors.categoryId.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label>标签</Label>
            {tags.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                暂无标签，可先到「标签管理」创建
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => {
                  const selected = selectedTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-sm transition-colors",
                        selected
                          ? "border-primary bg-primary/10 font-medium text-primary"
                          : "border-border text-muted-foreground hover:border-primary/50"
                      )}
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label>封面图</Label>
            <Input
              placeholder="/uploads/xxx.jpg 或 https://..."
              {...register("coverImage")}
            />
            {errors.coverImage && (
              <p className="text-xs text-destructive">{errors.coverImage.message}</p>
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
            {coverImage && (
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md border border-border">
                <Image src={coverImage} alt="封面预览" fill className="object-cover" />
              </div>
            )}
          </div>

          <div className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            <p className="mb-1 flex items-center gap-1 font-medium text-foreground">
              <AlertCircle className="h-4 w-4" />
              提示
            </p>
            <p>
              {status === "PUBLISHED" ? (
                <>保存后将立即在 <Badge variant="success" className="mx-0.5">前台</Badge> 发布。</>
              ) : (
                <>保存为草稿，前台不会展示；切换为「发布」后立即可见。</>
              )}
            </p>
          </div>

          {error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(type === "ESSAY" ? "/admin/essays" : "/admin/posts")}
              disabled={saving}
            >
              取消
            </Button>
            <Button type="submit" loading={saving}>
              {post ? "保存修改" : "创建文章"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
