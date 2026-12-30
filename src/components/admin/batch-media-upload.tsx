"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uploadFile } from "@/lib/upload-client";
import { createRequestKey } from "@/lib/request-key";

type Item = { id: number; requestKey: string; file: File; title: string; artist: string; progress: number; state: "waiting" | "uploading" | "saving" | "done" | "failed"; url?: string; error?: string; duplicate?: boolean };

export function BatchMediaUpload({ kind }: { kind: "photos" | "tracks" }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const locked = useRef(false);
  const nextId = useRef(0);
  const image = kind === "photos";
  useEffect(() => {
    const unfinished = items.some(item => item.state !== "done");
    const unload = (event: BeforeUnloadEvent) => {
      if (unfinished) { event.preventDefault(); event.returnValue = ""; }
    };
    const leave = (event: MouseEvent) => {
      if (!unfinished || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (!confirm("本批还有未完成的文件，离开后需要重新选择。确定离开吗？")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", leave, true);
    return () => { window.removeEventListener("beforeunload", unload); document.removeEventListener("click", leave, true); };
  }, [items]);
  function patch(id: number, values: Partial<Item>) { setItems(current => current.map(item => item.id === id ? { ...item, ...values } : item)); }
  async function run() {
    if (locked.current) return;
    locked.current = true; setBusy(true);
    let completed = 0;
    try {
      for (const item of items.filter(item => item.state !== "done")) {
        try {
          if (!item.title.trim() || (!image && !item.artist.trim())) throw new Error(image ? "请填写照片描述" : "请填写歌曲名和歌手");
          let url = item.url;
          if (!url) {
            patch(item.id, { state: "uploading", error: undefined, progress: 0 });
            const result = await uploadFile(`/api/admin/upload/${image ? "image" : "audio"}`, item.file, progress => patch(item.id, { progress }));
            url = result.url;
            patch(item.id, { url, duplicate: result.duplicate });
          }
          patch(item.id, { state: "saving" });
          const payload = image ? { src: url, alt: item.title, sourceType: "upload" } : { src: url, title: item.title, artist: item.artist, sourceType: "upload" };
          const response = await fetch(`/api/admin/${kind}`, { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": item.requestKey }, body: JSON.stringify(payload) });
          const result = await response.json();
          if (response.status === 409) { patch(item.id, { state: "done", duplicate: true }); continue; }
          if (!response.ok || !result.success) throw new Error(result.error || "保存失败，请重试");
          patch(item.id, { state: "done", progress: 100, duplicate: false });
          completed++;
        } catch (error) { patch(item.id, { state: "failed", error: error instanceof Error ? error.message : "操作失败，请重试" }); }
      }
      if (completed > 0 && navigator.onLine) router.refresh();
    } finally { locked.current = false; setBusy(false); }
  }
  return <details className="rounded-lg border border-border bg-card p-4">
    <summary className="cursor-pointer font-medium">批量上传{image ? "照片" : "歌曲"}</summary>
    <div className="mt-4 grid min-w-0 gap-4">
      <p className="text-sm text-muted-foreground">每批最多 20 个文件，{image ? "图片最大 10 MB" : "音频最大 50 MB"}。填写{image ? "描述" : "歌曲名和歌手"}后开始，失败项可重试。</p>
      <Input aria-label="批量选择文件" type="file" multiple disabled={busy} accept={image ? "image/jpeg,image/png,image/webp,image/gif" : ".mp3,.wav,.ogg,.flac"} onChange={event => {
        const files = Array.from(event.target.files ?? []); event.target.value = "";
        if (files.length + items.length > 20) { setMessage("每批最多 20 个文件，请完成或清空本批后继续"); return; }
        if (files.some(file => file.size > (image ? 10 : 50) * 1024 * 1024)) { setMessage("存在超出大小限制的文件，请重新选择"); return; }
        const additions: Item[] = [];
        let duplicates = 0;
        for (const file of files) {
          if ([...items, ...additions].some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)) { duplicates++; continue; }
          additions.push({ id: ++nextId.current, requestKey: createRequestKey(), file, title: file.name.replace(/\.[^.]+$/, "").slice(0, 100), artist: "", progress: 0, state: "waiting" });
        }
        setItems(current => [...current, ...additions]); setMessage(duplicates ? `已跳过 ${duplicates} 个重复选择的文件` : "");
      }} />
      {items.map(item => <div key={item.id} className="grid min-w-0 gap-2 rounded border border-border p-3">
        <p className="break-all text-sm">{item.file.name}</p>
        <Input aria-label={image ? "照片描述" : "歌曲名"} value={item.title} disabled={busy || item.state === "done"} maxLength={100} onChange={event => patch(item.id, { title: event.target.value })} />
        {!image && <Input aria-label="歌手" placeholder="歌手" value={item.artist} maxLength={50} disabled={busy || item.state === "done"} onChange={event => patch(item.id, { artist: event.target.value })} />}
        <p role="status" className="text-sm text-muted-foreground">{item.state === "done" ? (item.duplicate ? "已存在，已跳过重复收藏" : "已保存到网站") : item.state === "failed" ? item.error : item.state === "uploading" ? `上传 ${item.progress}%` : item.state === "saving" ? "正在保存…" : "等待上传"}</p>
        {item.state === "uploading" && <progress className="w-full accent-blue-300" max={100} value={item.progress} aria-label={`${item.file.name} 上传进度`} />}
        {item.state === "waiting" && !busy && <Button type="button" variant="ghost" onClick={() => setItems(current => current.filter(row => row.id !== item.id))}>移除</Button>}
      </div>)}
      {message && <p role="status" className="text-sm">{message}</p>}
      {!!items.length && <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy || items.every(item => item.state === "done")} onClick={() => void run()}>{busy ? "处理中…" : items.some(item => item.state === "failed") ? "重试未完成项" : "开始上传"}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => { setItems([]); setMessage(""); }}>清空本批</Button></div>}
    </div>
  </details>;
}
