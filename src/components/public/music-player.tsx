"use client";

import { useEffect, useCallback, useRef, useState } from "react";
import { Music, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { cn } from "@/lib/utils";

interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string | null;
  cover?: string | null;
  src: string;
  sourceType?: string;
  duration?: number | null;
}

/** QQ 音乐曲目由官方外链 iframe 播放，不走 HTML5 Audio */
function isQQ(t: Track | null): boolean {
  return t?.sourceType === "qqmusic";
}

function fmtTime(s: number): string {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/**
 * 右下角浮动迷你播放器：折叠为圆形音符钮（播放中等响条微动），
 * 展开为小卡（曲目目录行 + 进度 + 控制）。不自动播放，一首接一首；
 * 加载失败优雅降级为「音频不可用」，绝不死链崩溃。
 */
export function MusicPlayer({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentRef = useRef(current);

  // 加载曲目列表
  useEffect(() => {
    fetch(`/api/tracks?username=${encodeURIComponent(username)}`)
      .then((r) => r.json())
      .then((res: { success: boolean; data: Track[] | null }) => {
        if (res.success && res.data && res.data.length > 0) {
          setTracks(res.data);
        }
      })
      .catch(() => {
        // 加载失败不渲染播放器
      });
  }, [username]);

  const track = tracks[current] ?? null;

  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;

  const playIndex = useCallback(
    (index: number) => {
      const audio = audioRef.current;
      const currentTracks = tracksRef.current;
      const nextTrack = currentTracks[index];
      if (!audio || !nextTrack) return;
      currentRef.current = index;
      setCurrent(index);
      setFailed(false);
      if (isQQ(nextTrack)) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        setPlaying(false);
        return;
      }
      audio.src = nextTrack.src;
      audio.play().then(() => setPlaying(true)).catch(() => setFailed(true));
    },
    []
  );

  useEffect(() => {
    if (tracks.length === 0) return;

    // 只挂监听不设 src：折叠态不预取任何音频元数据，首次播放时再赋 src
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const onTime = () => setTime(audio.currentTime);
    const onMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setFailed(false);
    };
    const onEnded = () => {
      const currentTracks = tracksRef.current;
      if (currentTracks.length > 0) {
        playIndex((currentRef.current + 1) % currentTracks.length);
      }
    };
    const onError = () => setFailed(true);
    const onPause = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMetadata);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("play", onPlay);
    return () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMetadata);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
      audioRef.current = null;
    };
  }, [tracks.length, playIndex]);

  if (tracks.length === 0) return null;

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    // 首次播放才赋 src（懒加载音频元数据）
    if (!audio.src) {
      const first = tracksRef.current[currentRef.current];
      if (!first || isQQ(first)) return;
      audio.src = first.src;
    }
    if (!audio.paused) {
      audio.pause();
    } else {
      audio.play().catch(() => setFailed(true));
    }
  };

  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <div className="fixed bottom-4 right-4 z-50" role="region" aria-label="音乐播放器">
      {open ? (
        <div className="w-72 rounded-lg border border-border bg-card p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{track?.title ?? "无曲目"}</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{track?.artist ?? "——"}</p>
            </div>
            <button
              type="button"
              aria-label="收起播放器"
              onClick={() => setOpen(false)}
              className="press text-muted-foreground transition-colors hover:text-foreground"
            >
              <SkipForward className="h-4 w-4 rotate-180" />
            </button>
          </div>

          {isQQ(track) ? (
            <iframe
              key={track.id}
              src={track.src}
              className="mt-3 w-full rounded-md border border-border/60"
              style={{ height: 120 }}
              allow="autoplay; encrypted-media"
              loading="lazy"
              title={`${track.title} - ${track.artist}`}
            />
          ) : (
            <>
              {failed ? (
                <p className="mt-3 font-mono text-[11px] text-destructive">音频暂不可用</p>
              ) : (
                <div className="mt-3">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-200"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-muted-foreground">
                    <span>{fmtTime(time)}</span>
                    <span>{fmtTime(duration)}</span>
                  </div>
                </div>
              )}

              <div className="mt-3 flex items-center justify-center gap-4">
                <button
                  type="button"
                  aria-label="上一首"
                  onClick={() => playIndex((current - 1 + tracks.length) % tracks.length)}
                  className="press text-muted-foreground transition-colors hover:text-primary"
                >
                  <SkipBack className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label={playing ? "暂停" : "播放"}
                  onClick={toggle}
                  className="press flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
                </button>
                <button
                  type="button"
                  aria-label="下一首"
                  onClick={() => playIndex((current + 1) % tracks.length)}
                  className="press text-muted-foreground transition-colors hover:text-primary"
                >
                  <SkipForward className="h-5 w-5" />
                </button>
              </div>
            </>
          )}

          <ul className="mt-4 flex flex-col divide-y divide-border border-t border-border">
            {tracks.map((t, i) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => playIndex(i)}
                  className="flex w-full items-center justify-between gap-2 py-1.5 text-left"
                >
                  <span className={cn("truncate text-xs", i === current ? "underline-accent active font-medium text-primary" : "text-muted-foreground")}>
                    {t.title}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground/70">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <button
          type="button"
          aria-label="打开音乐播放器"
          onClick={() => setOpen(true)}
          className="press flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-primary shadow-sm transition-colors hover:text-primary/80"
        >
          {playing ? (
            <span className="flex h-4 items-end gap-[2px]" aria-hidden="true">
              <span className="w-[3px] rounded-full bg-current" style={{ height: "100%", animation: "eq-bar 0.9s ease-in-out infinite", transformOrigin: "bottom" }} />
              <span className="w-[3px] rounded-full bg-current" style={{ height: "70%", animation: "eq-bar 0.7s ease-in-out 0.15s infinite", transformOrigin: "bottom" }} />
              <span className="w-[3px] rounded-full bg-current" style={{ height: "85%", animation: "eq-bar 1.1s ease-in-out 0.3s infinite", transformOrigin: "bottom" }} />
            </span>
          ) : (
            <Music className="h-5 w-5" />
          )}
        </button>
      )}
    </div>
  );
}
