"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function ProjectActions({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function move(direction: "up" | "down") {
    setError(null);
    try {
      await fetch(`/api/admin/projects/${id}/move`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction }),
      });
      router.refresh();
    } catch {
      setError("移动失败");
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/projects/${id}`, { method: "DELETE" });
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
        <Button variant="ghost" size="icon" aria-label="上移" className="text-muted-foreground" onClick={() => move("up")}>
          <ArrowUp className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="下移" className="text-muted-foreground" onClick={() => move("down")}>
          <ArrowDown className="h-4 w-4" />
        </Button>
        <Link
          href={`/admin/projects/${id}/edit`}
          aria-label="编辑"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <Pencil className="h-4 w-4" />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          aria-label="删除"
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
