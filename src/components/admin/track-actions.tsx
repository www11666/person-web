"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function TrackActions({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [references, setReferences] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  async function checkReferences() {
    setChecking(true); setError(null);
    try {
      const response = await fetch(`/api/admin/media/references?kind=tracks&id=${encodeURIComponent(id)}`);
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "无法检查引用，请重试");
      setReferences(result.data.map((row: { title: string }) => row.title));
      setConfirmOpen(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "无法检查引用，请重试"); }
    finally { setChecking(false); }
  }


  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/tracks/${id}`, { method: "DELETE" });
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
          href={`/admin/tracks/${id}/edit`}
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
          onClick={() => void checkReferences()}
          disabled={checking}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <ConfirmDialog
        open={confirmOpen}
        title="删除歌曲"
        description={`确定删除「${title}」吗？上传文件将保留供其他内容使用。${references.length ? "引用位置：" + references.join("、") : "未发现其他内容引用。"}`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
