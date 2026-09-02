"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { slugify } from "@/lib/utils";
import { tagSchema } from "@/lib/validators";

export interface TagItem {
  id: string;
  name: string;
  slug: string;
  _count: { posts: number };
}

export function TagManager({ tags }: { tags: TagItem[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TagItem | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TagItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  function openCreate() {
    setEditing(null);
    setName("");
    setSlug("");
    setSlugEdited(false);
    setError(null);
    setFormOpen(true);
  }

  function openEdit(tag: TagItem) {
    setEditing(tag);
    setName(tag.name);
    setSlug(tag.slug);
    setSlugEdited(true);
    setError(null);
    setFormOpen(true);
  }

  function handleNameChange(value: string) {
    setName(value);
    if (!slugEdited) setSlug(slugify(value));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const parsed = tagSchema.safeParse({ name, slug });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "参数错误");
      setSaving(false);
      return;
    }

    try {
      const url = editing ? `/api/admin/tags/${editing.id}` : "/api/admin/tags";
      const response = await fetch(url, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = (await response.json()) as {
        success: boolean;
        error?: string | null;
      };
      if (!response.ok || !result.success) {
        setError(result.error ?? "保存失败");
        return;
      }
      setFormOpen(false);
      router.refresh();
    } catch {
      setError("保存失败，请稍后重试");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/tags/${deleting.id}`, {
        method: "DELETE",
      });
      const result = (await response.json()) as {
        success: boolean;
        error?: string | null;
      };
      if (!response.ok || !result.success) {
        setError(result.error ?? "删除失败");
        setDeleteLoading(false);
        return;
      }
      setDeleting(null);
      router.refresh();
    } catch {
      setError("删除失败，请稍后重试");
      setDeleteLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end">
        <Button onClick={openCreate} size="sm" className="press">
          <Plus className="h-4 w-4" />
          新建标签
        </Button>
      </div>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {tags.length === 0 ? (
        <EmptyState title="暂无标签" description="点击「新建标签」创建第一个标签" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              <TableHead>URL 标识</TableHead>
              <TableHead>文章数</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tags.map((tag, index) => (
              <TableRow
                key={tag.id}
                className="console-row ink-rise"
                style={{ "--rise-i": index } as React.CSSProperties}
              >
                <TableCell className="font-medium">#{tag.name}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  /{tag.slug}
                </TableCell>
                <TableCell className="font-mono text-xs tabular">
                  <span
                    className={
                      tag._count.posts > 0 ? "text-foreground/85" : "text-muted-foreground/45"
                    }
                  >
                    {tag._count.posts}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="编辑标签"
                      onClick={() => openEdit(tag)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="删除标签"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeleting(tag)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold">
                {editing ? "编辑标签" : "新建标签"}
              </h3>
              <Button
                variant="ghost"
                size="icon"
                aria-label="关闭"
                onClick={() => setFormOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="tag-name">名称</Label>
                <Input
                  id="tag-name"
                  value={name}
                  onChange={(event) => handleNameChange(event.target.value)}
                  placeholder="如：Next.js"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="tag-slug">URL 标识</Label>
                <Input
                  id="tag-slug"
                  value={slug}
                  onChange={(event) => {
                    setSlugEdited(true);
                    setSlug(event.target.value);
                  }}
                  placeholder="如：next-js"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>
                  取消
                </Button>
                <Button onClick={handleSave} loading={saving}>
                  保存
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="删除标签"
        description={`确定要删除标签「${deleting?.name ?? ""}」吗？关联文章将不受影响。`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
