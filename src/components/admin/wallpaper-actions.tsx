"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Power, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function WallpaperActions({
  id,
  name,
  enabled,
}: {
  id: string;
  name: string;
  enabled: boolean;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggleEnable() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/wallpapers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !enabled }),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "操作失败");
        setBusy(false);
        return;
      }
      router.refresh();
    } catch {
      setError("操作失败，请稍后重试");
    }
    setBusy(false);
  }

  async function handleDelete() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/wallpapers/${id}`, { method: "DELETE" });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "删除失败");
        setBusy(false);
        return;
      }
      setConfirmOpen(false);
      router.refresh();
    } catch {
      setError("删除失败，请稍后重试");
      setBusy(false);
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        variant={enabled ? "outline" : "primary"}
        size="sm"
        disabled={busy}
        onClick={toggleEnable}
      >
        <Power className="mr-1 h-3.5 w-3.5" />
        {enabled ? "停用" : "启用"}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="删除"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        disabled={busy}
        onClick={() => setConfirmOpen(true)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <ConfirmDialog
        open={confirmOpen}
        title="删除壁纸"
        description={`确定要删除「${name}」吗？壁纸文件将一并删除，删除后无法恢复。`}
        loading={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
