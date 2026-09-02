"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { categorySchema } from "@/lib/validators";

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  _count: { posts: number };
}

interface CategoryFormState {
  id: string | null;
  name: string;
  slug: string;
  description: string;
}

export function CategoryManager({ categories }: { categories: CategoryItem[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [form, setForm] = useState<CategoryFormState>({
    id: null,
    name: "",
    slug: "",
    description: "",
  });
  const [slugEdited, setSlugEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CategoryItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  function openCreate() {
    setEditing(null);
    setForm({ id: null, name: "", slug: "", description: "" });
    setSlugEdited(false);
    setError(null);
    setFormOpen(true);
  }

  function openEdit(category: CategoryItem) {
    setEditing(category);
    setForm({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description ?? "",
    });
    setSlugEdited(true);
    setError(null);
    setFormOpen(true);
  }

  function updateField(field: keyof CategoryFormState, value: string) {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "name" && !slugEdited) {
        next.slug = slugify(value);
      }
      return next;
    });
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const parsed = categorySchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "参数错误");
      setSaving(false);
      return;
    }

    try {
      const url = editing ? `/api/admin/categories/${editing.id}` : "/api/admin/categories";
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
      const response = await fetch(`/api/admin/categories/${deleting.id}`, {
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
          新建分类
        </Button>
      </div>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {categories.length === 0 ? (
        <EmptyState title="暂无分类" description="点击「新建分类」创建第一个分类" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              <TableHead>URL 标识</TableHead>
              <TableHead>描述</TableHead>
              <TableHead>文章数</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((category, index) => (
              <TableRow
                key={category.id}
                className="console-row ink-rise"
                style={{ "--rise-i": index } as React.CSSProperties}
              >
                <TableCell className="font-medium">{category.name}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  /{category.slug}
                </TableCell>
                <TableCell className="max-w-[260px] truncate text-muted-foreground">
                  {category.description || "—"}
                </TableCell>
                <TableCell className="font-mono text-xs tabular">
                  <span
                    className={
                      category._count.posts > 0
                        ? "text-foreground/85"
                        : "text-muted-foreground/45"
                    }
                  >
                    {category._count.posts}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="编辑分类"
                      onClick={() => openEdit(category)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="删除分类"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeleting(category)}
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
                {editing ? "编辑分类" : "新建分类"}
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
                <Label htmlFor="category-name">名称</Label>
                <Input
                  id="category-name"
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  placeholder="如：技术"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="category-slug">URL 标识</Label>
                <Input
                  id="category-slug"
                  value={form.slug}
                  onChange={(event) => {
                    setSlugEdited(true);
                    updateField("slug", event.target.value);
                  }}
                  placeholder="如：tech"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="category-description">描述</Label>
                <Textarea
                  id="category-description"
                  value={form.description}
                  onChange={(event) => updateField("description", event.target.value)}
                  placeholder="分类描述（选填）"
                  className="min-h-[70px]"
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
        title="删除分类"
        description={`确定要删除分类「${deleting?.name ?? ""}」吗？`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
