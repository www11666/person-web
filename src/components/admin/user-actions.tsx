"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface UserActionsProps {
  id: string;
  name: string;
  role: string;
  isSelf: boolean;
}

export function UserActions({ id, name, role, isSelf }: UserActionsProps) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = role === "ADMIN";
  const nextRole = isAdmin ? "USER" : "ADMIN";

  async function toggleRole() {
    if (isSelf) return;
    setError(null);
    setUpdating(true);
    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "修改角色失败");
        return;
      }
      router.refresh();
    } catch {
      setError("修改角色失败，请稍后重试");
    } finally {
      setUpdating(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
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
      <div className="flex items-center justify-end gap-2">
        <Badge variant={isAdmin ? "default" : "secondary"}>
          {isAdmin ? "管理员" : "普通用户"}
        </Badge>
        <Button
          variant="outline"
          size="sm"
          loading={updating}
          disabled={isSelf}
          title={isSelf ? "不能修改自己的角色" : undefined}
          onClick={toggleRole}
        >
          {isAdmin ? "设为普通用户" : "设为管理员"}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="删除"
          disabled={isSelf}
          title={isSelf ? "不能删除自己" : undefined}
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <ConfirmDialog
        open={confirmOpen}
        title="删除用户"
        description={`确定要删除「${name}」吗？该用户的所有文章、分类、标签、项目、说说、友链和评论将一并删除，且无法恢复。`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
