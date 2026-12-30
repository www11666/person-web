"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { sharedSongUrl } from "@/lib/song-share";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Song = { title: string; artist: string; src: string; album?: string; cover?: string; sourceType: "qqmusic" | "url" };

export function SongCollector({ sources }: { sources: string[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [song, setSong] = useState<Song | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef(false);
  const added = useRef(new Set<string>());

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (song) {
        const response = await fetch("/api/admin/tracks", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(song),
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || "收藏失败，请重试");
        added.current.add(song.src);
        setMessage("已收藏《" + song.title + "》");
        setSong(null);
        setText("");
        router.refresh();
      } else {
        const share = sharedSongUrl(text);
        if (!share) throw new Error("请粘贴 QQ 音乐或网易云音乐的单曲分享链接");
        const response = await fetch("/api/admin/" + share.provider + "/resolve?url=" + encodeURIComponent(share.url.href));
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || "链接解析失败");
        const data = result.data;
        if (sources.includes(data.embedUrl) || added.current.has(data.embedUrl)) {
          setMessage("这首歌已经在曲水里了");
          return;
        }
        setSong({ src: data.embedUrl, title: data.title || "", artist: data.artist || "", album: data.album || "",
          cover: data.cover || "", sourceType: share.provider === "qqmusic" ? "qqmusic" : "url" });
        if (!data.title || !data.artist) setMessage("已识别单曲，请补全歌曲资料后收藏");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "操作失败，请重试");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-card/90 p-4">
    <label htmlFor="song-share" className="font-semibold">收藏歌曲</label>
    <fieldset disabled={busy} className="space-y-3">
      <Input id="song-share" value={text} required maxLength={3000} placeholder="粘贴 QQ 音乐或网易云单曲链接" onChange={e => { setText(e.target.value); setSong(null); setMessage(""); }} />
      {song && <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">歌名<Input required maxLength={100} value={song.title} onChange={e => setSong({ ...song, title: e.target.value })} /></label>
        <label className="space-y-1 text-sm">歌手<Input required maxLength={50} value={song.artist} onChange={e => setSong({ ...song, artist: e.target.value })} /></label>
      </div>}
      <Button type="submit" disabled={!text.trim()}>{busy ? "处理中…" : song ? "确认收藏" : "识别歌曲"}</Button>
    </fieldset>
    <p role="status" className="empty:hidden text-sm text-muted-foreground">{message}</p>
  </form>;
}
