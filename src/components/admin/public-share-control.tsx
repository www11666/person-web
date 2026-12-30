"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function PublicShareControl({ kind, id, token, published = true }: {
  kind: "post" | "project" | "note"; id: string; token: string | null; published?: boolean;
}) {
  const [path, setPath] = useState(token ? `/share/${token}` : "");
  const [origin, setOrigin] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  async function toggle() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/share/${kind}/${id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !path }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "设置失败");
      setPath(result.data.path ?? "");
      setMessage(result.data.path ? "已开启公开分享" : "已关闭，旧链接已失效");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "设置失败，请重试");
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(origin + path);
      setMessage("已复制分享链接");
    } catch {
      setMessage("请选中上方链接并复制");
    }
  }
  return (
    <section className="grid max-w-2xl gap-3 rounded-xl border border-border p-4">
      <h2 className="font-semibold">公开分享</h2>
      <p className="text-sm text-muted-foreground">{published ? "开启后，持有链接的人无需登录即可阅读这条内容。" : "内容发布后可以开启公开分享。"}</p>
      {path && <Input aria-label="公开分享链接" readOnly value={origin + path} onFocus={event => event.target.select()} />}
      <div className="flex flex-wrap gap-2">
        {path && <Button type="button" onClick={copy}>复制链接</Button>}
        <Button type="button" variant="outline" disabled={busy || (!published && !path)} onClick={toggle}>{path ? "关闭分享" : "开启分享"}</Button>
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
    </section>
  );
}
