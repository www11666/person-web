"use client";

import { useSaveHeaders } from "./use-save-headers";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAdminNav } from "@/components/admin/admin-nav-context";
import { noteDraftKey, openNoteDrafts, readNoteDraft, saveNoteDraft, type NoteDraft } from "@/lib/note-draft";
import { noteSchema } from "@/lib/validators";
import type { NoteListItem } from "@/types";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const PHOTO_EXTENSIONS = /\.(?:jpe?g|png|webp|gif)$/i;

function PhotoPreview({ image, index }: { image: File | string; index: number }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (typeof image === "string") return;
    const preview = URL.createObjectURL(image);
    setUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [image]);
  const src = typeof image === "string" ? image : url;
  return src ? (
    // Local album selections use temporary blob URLs.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={`配图 ${index + 1}`} className="aspect-square w-full rounded-md object-cover" />
  ) : null;
}

async function uploadPhoto(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch("/api/admin/upload/image", { method: "POST", body });
  const result = await response.json();
  if (!response.ok || !result.success || !result.data?.url) {
    throw new Error(`${file.name}：${result.error || "上传失败，请重试"}`);
  }
  return result.data.url;
}

export function NoteForm({ note }: { note?: NoteListItem }) {
  const router = useRouter();
  const saveHeaders = useSaveHeaders();
  const { username } = useAdminNav();
  const key = noteDraftKey(username, note?.id);
  const initial = useRef<NoteDraft>({ content: note?.content ?? "", images: note?.images ?? [], mood: note?.mood ?? "" });
  const [draft, setDraft] = useState(initial.current);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [address, setAddress] = useState("");
  const [progress, setProgress] = useState("");
  const [draggingPhotos, setDraggingPhotos] = useState(false);
  const db = useRef<IDBDatabase>();
  const revision = useRef(0);
  const submitting = useRef(false);
  const finished = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const changed = () => !finished.current && JSON.stringify(draft) !== JSON.stringify(initial.current);
    const unload = (event: BeforeUnloadEvent) => {
      if (changed()) { event.preventDefault(); event.returnValue = ""; }
    };
    const leave = (event: MouseEvent) => {
      if (!changed() || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (!confirm("说说尚未发布，确定离开编辑页吗？本机草稿可供下次继续。")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", leave, true);
    return () => { window.removeEventListener("beforeunload", unload); document.removeEventListener("click", leave, true); };
  }, [draft]);

  useEffect(() => {
    let active = true;
    let connection: IDBDatabase | undefined;
    async function restore() {
      try {
        connection = await openNoteDrafts();
        if (!active) { connection.close(); return; }
        db.current = connection;
        const saved = await readNoteDraft(connection, key);
        if (active && saved) {
          setDraft(saved);
          setMessage("已恢复此设备上的草稿");
        }
      } catch {
        if (active) setMessage("本机草稿不可用，请在离开前发布");
      } finally {
        if (active) setReady(true);
      }
    }
    void restore();
    return () => { active = false; connection?.close(); db.current = undefined; };
  }, [key]);

  const update = useCallback(async (next: NoteDraft) => {
    setDraft(next);
    if (!db.current) return;
    const current = ++revision.current;
    setMessage("正在保存本机草稿…");
    try {
      await saveNoteDraft(db.current, key, next);
      if (revision.current === current) setMessage("草稿已保存到此设备");
    } catch {
      if (revision.current === current) setMessage("草稿保存失败，请在离开前发布");
    }
  }, [key]);

  const selectPhotos = useCallback((files: File[]) => {
    if (!ready || submitting.current || !files.length) return;
    if (files.length + draft.images.length > 9) { setError("每条说说最多选 9 张图片"); return; }
    const unsupported = files.find(file => {
      if (!file.type || file.type === "application/octet-stream") return !PHOTO_EXTENSIONS.test(file.name);
      return !PHOTO_TYPES.includes(file.type);
    });
    if (unsupported) { setError(`${unsupported.name} 格式不受支持，请使用 JPG、PNG、WebP 或 GIF`); return; }
    const large = files.find(file => file.size > 10 * 1024 * 1024);
    if (large) { setError(`${large.name} 超过 10 MB，请选择小一些的图片`); return; }
    setError("");
    void update({ ...draft, images: [...draft.images, ...files] });
  }, [draft, ready, update]);

  useEffect(() => {
    function pastePhotos(event: ClipboardEvent) {
      if (!ready || submitting.current || event.defaultPrevented || !event.clipboardData) return;
      const { activeElement, body } = document;
      if (activeElement !== body && !form.current?.contains(activeElement)) return;

      const { files, items } = event.clipboardData;
      const images = Array.from(files).filter(file => file.type.startsWith("image/") || PHOTO_EXTENSIONS.test(file.name));
      if (!images.length) {
        for (const item of Array.from(items)) {
          if (item.kind !== "file" || !item.type.startsWith("image/")) continue;
          const file = item.getAsFile();
          if (file) images.push(file);
        }
      }
      if (!images.length) return;
      event.preventDefault();
      selectPhotos(images);
    }

    document.addEventListener("paste", pastePhotos);
    return () => document.removeEventListener("paste", pastePhotos);
  }, [ready, selectPhotos]);

  async function publish() {
    if (!ready || submitting.current) return;
    const parsed = noteSchema.safeParse({ ...draft, images: draft.images.map(image => typeof image === "string" ? image : "") });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    submitting.current = true;
    setSaving(true);
    setError("");
    const images = [...draft.images];
    try {
      for (let index = 0; index < images.length; index++) {
        const image = images[index];
        if (typeof image === "string") continue;
        setProgress(`上传配图 ${index + 1}/${images.length}`);
        images[index] = await uploadPhoto(image);
        await update({ ...draft, images: [...images] });
      }
      setProgress("正在保存…");
      const response = await fetch(note ? `/api/admin/notes/${note.id}` : "/api/admin/notes", {
        method: note ? "PUT" : "POST",
        headers: saveHeaders({ ...parsed.data, images }),
        body: JSON.stringify({ ...parsed.data, images }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "保存失败");
      if (db.current) {
        try { await saveNoteDraft(db.current, key); }
        catch { setMessage("内容已保存到网站，本机草稿清理失败"); }
      }
      finished.current = true;
      router.push("/admin/notes");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存失败，请稍后重试");
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <form ref={form} onSubmit={event => { event.preventDefault(); void publish(); }} className="max-w-2xl">
      <fieldset disabled={!ready || saving} className="flex min-w-0 flex-col gap-5">
        <div className="grid gap-2">
          <Label htmlFor="content">内容（支持轻量 Markdown）</Label>
          <Textarea id="content" value={draft.content} className="min-h-[140px]" onChange={event => void update({ ...draft, content: event.target.value })} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="album">配图（{draft.images.length}/9）</Label>
          {draft.images.length > 0 && <ul className="grid grid-cols-3 gap-2">
            {draft.images.map((image, index) => (
              <li key={index} className="min-w-0">
                <PhotoPreview image={image} index={index} />
                <Button type="button" variant="ghost" className="w-full" aria-label={`移除配图 ${index + 1}`} onClick={() => void update({ ...draft, images: draft.images.filter((_, i) => i !== index) })}>移除</Button>
              </li>
            ))}
          </ul>}
          <input id="album" type="file" hidden multiple accept={PHOTO_TYPES.join(",")} ref={picker} onChange={event => {
            selectPhotos(Array.from(event.target.files ?? []));
            event.target.value = "";
          }} />
          <div
            className={`grid gap-2 rounded-lg border border-dashed p-3 transition-colors ${draggingPhotos ? "border-primary bg-primary/10" : "border-border"}`}
            onDragOver={event => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              const canDrop = ready && !submitting.current;
              event.dataTransfer.dropEffect = canDrop ? "copy" : "none";
              setDraggingPhotos(canDrop);
            }}
            onDragLeave={event => {
              if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
              setDraggingPhotos(false);
            }}
            onDrop={event => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              setDraggingPhotos(false);
              selectPhotos(Array.from(event.dataTransfer.files));
            }}
          >
            <Button type="button" variant="outline" size="lg" aria-describedby="album-help" disabled={draft.images.length >= 9} onClick={() => picker.current?.click()}>从相册选图</Button>
            <p id="album-help" className="text-center text-xs text-muted-foreground">也可以拖放图片到此处，或直接粘贴截图。</p>
          </div>
          <p className="text-xs text-muted-foreground">支持 JPG、PNG、WebP、GIF，每张最多 10 MB。</p>
          <details className="text-sm">
            <summary className="cursor-pointer">使用图片地址</summary>
            <div className="mt-2 flex gap-2">
              <Input aria-label="图片地址" value={address} onChange={event => setAddress(event.target.value)} />
              <Button type="button" variant="outline" disabled={!address.trim() || draft.images.length >= 9} onClick={() => {
                void update({ ...draft, images: [...draft.images, address.trim()] });
                setAddress("");
              }}>添加</Button>
            </div>
          </details>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="mood">心情（可选）</Label>
          <Input id="mood" value={draft.mood} onChange={event => void update({ ...draft, mood: event.target.value })} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <p role="status" className="text-sm text-muted-foreground">{message}</p>
        <div className="editor-actions flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => { if (JSON.stringify(draft) === JSON.stringify(initial.current) || confirm("说说尚未发布，确定退出编辑吗？")) router.push("/admin/notes"); }}>退出编辑</Button>
          <Button type="submit" loading={saving}>{saving ? progress : note ? "保存修改" : "发布说说"}</Button>
        </div>
      </fieldset>
    </form>
  );
}
