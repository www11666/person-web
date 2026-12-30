"use client";

import { PlayingBars, useMusicPlayer } from "./music-player";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Disc3, ExternalLink, LoaderCircle } from "lucide-react";
import { isPlatformPage, TUNE_EMBED_HEIGHT, tuneProviderLabel, type TrackSlip } from "@/lib/music";

export type QuShuiSlip = TrackSlip;

export function QuShuiIndex({ slips, canEdit }: { slips: QuShuiSlip[]; canEdit: boolean }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const player = useMusicPlayer();
  const [ripple, setRipple] = useState({ id: "", count: 0 });
  useEffect(() => { if (player.status === "playing") setOpenId(null); }, [player.status]);
  return <ul className="space-y-3">
    {slips.map(slip => {
      const externalOnly = !!slip.link && !slip.embedUrl && isPlatformPage(slip.link);
      const open = slip.id === openId;
      const local = !externalOnly && !slip.embedUrl;
      const selected = local && player.selected === slip.id;
      const status = selected ? player.status : "idle";
      const active = status === "playing" || status === "loading";
      return <li key={slip.id} className="rounded-xl border border-border bg-card/90 p-4 sm:p-5">
        <div className="flex items-start gap-4">
          <div className="relative shrink-0">
          {(slip.embedUrl ? open && ripple.id === slip.id : status === "playing") && <span key={ripple.count} aria-hidden="true" className="song-ripple" />}
          <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary/10 text-primary">
            {slip.cover ? <Image src={slip.cover} alt="" fill sizes="56px" className="object-cover" /> : <Disc3 aria-hidden />}
          </div>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-lg font-semibold">{slip.title}</h2>
            <p className="break-words text-sm text-muted-foreground">{slip.artist}</p>
            {slip.note && <p className="mt-2 whitespace-pre-line break-words text-sm leading-6">{slip.note}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-5">
              {slip.provider !== "none" && slip.link && <a href={slip.link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary">
                去{tuneProviderLabel(slip.provider)}听<ExternalLink size={14} />
              </a>}
              {externalOnly && <a href={slip.link!} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm text-primary">打开平台页面<ExternalLink size={14} /></a>}
              {!externalOnly && <button type="button" aria-expanded={slip.embedUrl ? open : undefined} onClick={() => {
                if (slip.embedUrl ? !open : !active) {
                  setRipple(previous => ({ id: slip.id, count: previous.count + 1 }));
                }
                if (!slip.embedUrl) { setOpenId(null); player.select(slip.id); return; }
                if (!open) player.pause();
                setOpenId(open ? null : slip.id);
              }} className="article-press inline-flex min-h-11 items-center gap-2 rounded text-sm hover:text-primary">
                {status === "loading" && <LoaderCircle size={14} aria-hidden className="motion-safe:animate-spin" />}
                {selected && status !== "loading" && status !== "error" && <PlayingBars active={status === "playing"} />}
                {slip.embedUrl ? (open ? "收起播放器" : "展开平台播放器") : {
                  idle: "站内播放", loading: "加载中 · 取消", playing: "暂停", paused: "继续播放", error: "重试播放",
                }[status]}
              </button>}
              {canEdit && <Link href={`/admin/tracks/${slip.id}/edit`} className="inline-flex min-h-11 items-center text-sm text-muted-foreground">更换音源</Link>}
            </div>
          </div>
        </div>
        {open && slip.embedUrl && slip.provider !== "none" && <iframe src={slip.embedUrl}
          title={slip.title + " · " + slip.artist} width="100%" height={TUNE_EMBED_HEIGHT[slip.provider]}
          className="song-player-enter mt-3 border-0" allow="autoplay; encrypted-media" />}
      </li>;
    })}
  </ul>;
}
