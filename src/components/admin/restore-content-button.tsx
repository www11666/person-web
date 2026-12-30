"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { TrashKind } from "@/lib/content-trash";

export function RestoreContentButton({ kind, id, title }: { kind: TrashKind; id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function restore() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/trash/${kind}/${id}`, { method: "PATCH" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "恢复失败");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "恢复失败，请重试");
      setBusy(false);
    }
  }

  return (
    <div className="text-right">
      <Button type="button" variant="outline" loading={busy} aria-label={`恢复「${title}」`} onClick={restore}>恢复</Button>
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
