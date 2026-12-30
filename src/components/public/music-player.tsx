"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { LoaderCircle, Music, SkipBack, SkipForward, X } from "lucide-react";

type Track = { id: string; title: string; artist: string; src: string };
type PlaybackStatus = "idle" | "loading" | "playing" | "paused" | "error";
const Playback = createContext<{
  selected: string | null;
  status: PlaybackStatus;
  select: (id: string) => void;
  pause: () => void;
} | null>(null);

export function useMusicPlayer() {
  const player = useContext(Playback);
  if (!player) throw new Error("Missing music player");
  return player;
}

export function PlayingBars({ active }: { active: boolean }) {
  return <span aria-hidden="true" data-playing={active} className="playing-bars"><i /><i /><i /></span>;
}

export function MusicPlayer({ tracks, children }: { tracks: Track[]; children: ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null);
  const attempt = useRef(0);
  const [selected, setSelected] = useState<Track | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>("idle");
  const [expanded, setExpanded] = useState(false);

  function play(track: Track) {
    const el = audio.current;
    if (!el) return;
    const request = ++attempt.current;
    setSelected(track);
    if (el.getAttribute("src") === track.src && !el.paused && !el.ended && !el.error) return;
    setStatus("loading");
    if (el.getAttribute("src") !== track.src) el.src = track.src;
    else if (el.error) el.load();
    void el.play().catch(error => {
      if (request === attempt.current && error.name !== "AbortError") setStatus("error");
    });
  }

  function step(delta: number) {
    if (!tracks.length) return;
    const index = tracks.findIndex(track => track.id === selected?.id);
    play(tracks[(Math.max(0, index) + delta + tracks.length) % tracks.length]);
  }

  function select(id: string) {
    const track = tracks.find(item => item.id === id);
    if (!track) return;
    setExpanded(true);
    if (selected?.id === id && audio.current && !audio.current.paused) audio.current.pause();
    else play(track);
  }

  return <Playback.Provider value={{ selected: selected?.id ?? null, status, select, pause: () => audio.current?.pause() }}>
    {children}
    {(tracks.length > 0 || selected) && <div role="region" aria-label="音乐播放器" className="fixed inset-x-3 bottom-3 z-50 sm:left-auto sm:w-96">
      <div hidden={!expanded} className="rounded-xl border border-border bg-card p-3 shadow-lg">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div key={(selected ?? tracks[0])?.id} className="song-title-enter min-w-0">
                <p className="truncate text-sm font-semibold">{(selected ?? tracks[0])?.title}</p>
                <p className="truncate text-xs text-muted-foreground">{(selected ?? tracks[0])?.artist}</p>
              </div>
              {status === "loading" ? <LoaderCircle size={14} aria-hidden className="shrink-0 motion-safe:animate-spin" /> : selected && <PlayingBars active={status === "playing"} />}
            </div>
          </div>
          <button aria-label="上一首" className="p-2" onClick={() => step(-1)}><SkipBack size={18} /></button>
          <button aria-label="下一首" className="p-2" onClick={() => step(1)}><SkipForward size={18} /></button>
          <button aria-label="收起播放器" className="p-2" onClick={() => setExpanded(false)}><X size={18} /></button>
        </div>
        <audio ref={audio} controls preload="none" className="mt-2 w-full" aria-label="歌曲播放控制"
          onPlay={() => setStatus("loading")}
          onWaiting={event => { if (!event.currentTarget.paused) setStatus("loading"); }}
          onPlaying={event => { if (!event.currentTarget.paused) setStatus("playing"); }}
          onPause={event => { if (event.currentTarget.paused && !event.currentTarget.error) setStatus("paused"); }}
          onEnded={() => step(1)} onError={() => setStatus("error")} />
        {tracks.length > 1 && <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">播放队列
          <select className="min-w-0 flex-1 rounded border bg-card p-1 text-foreground" value={selected?.id ?? tracks[0]?.id} onChange={event => {
            const track = tracks.find(item => item.id === event.target.value);
            if (track) play(track);
          }}>{tracks.map(track => <option key={track.id} value={track.id}>{track.title} · {track.artist}</option>)}</select>
        </label>}
        <p role="status" className={status === "error" ? "text-sm text-destructive" : "sr-only"}>
          {{ idle: "", loading: "正在加载音频", playing: "正在播放", paused: "已暂停", error: "音频未能播放，请重试或切换下一首。" }[status]}
        </p>
      </div>
      {!expanded && <button aria-label="打开音乐播放器" className="ml-auto flex min-h-11 items-center gap-2 rounded-full border bg-card px-4 shadow" onClick={() => {
        setExpanded(true);
        if (!selected && tracks[0]) play(tracks[0]);
      }}>{status === "loading" ? <LoaderCircle size={16} aria-hidden className="motion-safe:animate-spin" /> : selected ? <PlayingBars active={status === "playing"} /> : <Music size={16} />}{selected?.title ?? "听歌"}</button>}
    </div>}
  </Playback.Provider>;
}
