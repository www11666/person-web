"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function PostActions({
  id,
  slug,
  title,
  basePath = "/admin/posts",
  previewPath = "/blog",
}: {
  id: string;
  slug: string;
  title: string;
  basePath?: string;
  previewPath?: string;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/posts/${id}`, { method: "DELETE" });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "删除失败");
        setDeleting(false);
        return;
      }
      setConfirmOpen(false);
      router.refresh();
    } catch {
      setError("删除失败，请稍后重试");
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <Link
          href={`${previewPath}/${slug}`}
          target="_blank"
          aria-label="查看文章"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <Eye className="h-4 w-4" />
        </Link>
        <Link
          href={`${basePath}/${id}/edit`}
          aria-label="编辑文章"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <Pencil className="h-4 w-4" />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          aria-label="删除文章"
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <ConfirmDialog
        open={confirmOpen}
        title="移入回收站"
        confirmText="移入回收站"
        description={`《${title}》会立即下线，可在回收站恢复。`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
