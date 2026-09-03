"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { ExternalLink } from "lucide-react";
import { Spotlight } from "@/components/public/spotlight";
import { RiverLine } from "@/components/public/archive-river";
import { TUNE_EMBED_HEIGHT, tuneProviderLabel, type TuneProvider } from "@/lib/music";

export interface QuShuiSlip {
  id: string;
  title: string;
  artist: string;
  /** 一句按语 */
  note?: string | null;
  /** 官方页面外链 */
  link?: string | null;
  cover?: string | null;
  /** 由 embedUrl 前缀判定（服务端 tuneProviderOf 算好传入）；none 即无外链播放器 */
  provider: TuneProvider;
  embedUrl?: string | null;
}

/** 长卷行：曲目签交替浮于两岸（竖向分左右岸，横向分上下岸） */
type RiverRow = QuShuiSlip & {
  side: "left" | "right";
  bank: "top" | "bottom";
  rise: number;
  /** 目次序号（01 起） */
  no: number;
};

/** 行序编制：按 sortOrder 直下直东（首签居上游），交替定岸 */
function buildRows(slips: QuShuiSlip[]): RiverRow[] {
  return slips.map((slip, i) => ({
    ...slip,
    side: i % 2 === 0 ? "left" : "right",
    bank: i % 2 === 0 ? "top" : "bottom",
    rise: i,
    no: i + 1,
  }));
}

/**
 * 曲目签本体（竖横两版共用）：封面淡墨印在笺头（触达显影），
 * 题名接官驿外链；「闻」展开官方外链播放器（懒挂载，同刻仅一笺在响），「收」合上。
 */
function TuneSlipCard({
  row,
  narrow = false,
  open,
  onToggle,
}: {
  row: RiverRow;
  /** 横向卷里的窄版：封面收小一档 */
  narrow?: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const label = tuneProviderLabel(row.provider);
  const embedH = row.provider === "none" ? 0 : TUNE_EMBED_HEIGHT[row.provider];

  return (
    <>
      <div className="flex gap-4 p-4 sm:px-5">
        {row.cover && (
          <div
            className={`relative shrink-0 overflow-hidden rounded-md border border-border bg-muted ${
              narrow ? "size-16" : "size-20"
            }`}
          >
            <Image
              src={row.cover}
              alt=""
              fill
              sizes={narrow ? "64px" : "80px"}
              className="river-cover-img object-cover"
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2.5">
            <span className="tabular shrink-0 font-mono text-[11px] text-muted-foreground/60">
              {String(row.no).padStart(2, "0")}
            </span>
            <h3 className="min-w-0 truncate font-display text-lg font-medium leading-snug tracking-tight">
              {row.link ? (
                <a
                  href={row.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline-accent"
                >
                  {row.title}
                </a>
              ) : (
                row.title
              )}
            </h3>
          </div>
          <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">{row.artist}</p>
          {row.note && (
            <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
              {row.note}
            </p>
          )}
        </div>
      </div>

      {/* 外链播放器：点「闻」才挂载，不占首载体积 */}
      {open && row.embedUrl && (
        <div className="border-t border-border/70 px-4 pb-3 pt-2.5 sm:px-5">
          <iframe
            src={row.embedUrl}
            title={`${row.title} - ${row.artist}`}
            width="100%"
            height={embedH}
            frameBorder="no"
            style={{ border: 0, display: "block" }}
            allow="autoplay; encrypted-media"
            loading="lazy"
          />
        </div>
      )}

      {/* 落款行：音源署名居左，「闻」与官驿外链居右 */}
      <div className="flex items-center justify-between border-t border-border/70 py-1.5 pl-4 pr-2.5 sm:pl-5">
        <span className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground/70">
          {label ?? "外链"}
        </span>
        <div className="flex items-center">
          {row.provider !== "none" && row.embedUrl && (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              title={open ? "收起播放器" : "展开官方外链播放器"}
              className="press px-2 py-1 font-mono text-xs text-muted-foreground transition-colors hover:text-primary"
            >
              {open ? "收" : "闻"}
            </button>
          )}
          {row.link && (
            <a
              href={row.link}
              target="_blank"
              rel="noopener noreferrer"
              title="前往官方页面"
              className="press flex items-center px-2 py-1 text-muted-foreground transition-colors hover:text-primary"
            >
              <ExternalLink className="size-3.5" />
              <span className="sr-only">{row.title} 官方页面</span>
            </a>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * 曲水 · 曲目签长卷（客户端）：
 * 一条淡墨曲水纵贯蜿蜒（RiverLine 量测绘制），曲目签化笺两岸交替浮置，
 * 微歪如随手贴上；封面以淡墨印在笺头，触达时显影成彩。窄屏与降级场景走竖向河；
 * ≥sm 且支持 scroll-driven 时换横向卷：卷筒钉屏，向下滚动即顺流而下
 * （--reel 时间线驱动漂移 / 河线晕开 / 行舟提示隐退）。与归档长河同一套语汇。
 */
export function QuShuiIndex({ slips }: { slips: QuShuiSlip[] }) {
  const riverRef = useRef<HTMLDivElement>(null);
  const reelRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLOListElement>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const toggle = (id: string) => setOpenId((cur) => (cur === id ? null : id));

  /* 行舟里程 = 河宽 − 视口宽，写进 --river-drift（CSS 侧定卷筒高与漂移距离）。
     与 RiverLine 同一套 rAF 合并量测；横卷被 display:none 藏起时量得 0，无碍 */
  useLayoutEffect(() => {
    const reel = reelRef.current;
    const stage = stageRef.current;
    const strip = stripRef.current;
    if (!reel || !stage || !strip) return;

    let raf = 0;
    function measure() {
      const drift = Math.max(0, strip!.scrollWidth - stage!.clientWidth);
      reel!.style.setProperty("--river-drift", `${drift}px`);
    }
    function schedule() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    }

    measure(); /* 首测同步，免首帧 0 里程闪烁 */
    const ro = new ResizeObserver(schedule);
    ro.observe(strip);
    ro.observe(stage);
    document.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const rows = buildRows(slips);

  return (
    <div>
      {/* —— 竖向河（窄屏 / 不支持 scroll-driven / 减动效时的回退）—— */}
      <div className="river-vertical">
        <div ref={riverRef} className="relative">
          <RiverLine containerRef={riverRef} />

          <ol className="relative z-10 list-none pb-2">
            {rows.map((row) => (
              <li
                key={row.id}
                className={`group/row relative flex py-4 sm:py-5 ${
                  row.side === "left" ? "sm:justify-start" : "sm:justify-end"
                }`}
              >
                {/* 系笺石：hover 点亮并放大（沿用脊线节点语法） */}
                <span
                  aria-hidden="true"
                  data-river-node
                  className={`absolute left-5 top-1/2 z-10 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/40 ring-4 ring-background transition duration-300 ease-out group-hover/row:scale-[1.7] group-hover/row:bg-primary ${
                    row.side === "left" ? "sm:left-[calc(50%-4rem)]" : "sm:left-[calc(50%+4rem)]"
                  }`}
                />
                {/* 连笺绳：石到笺缘的一根淡墨细线 */}
                <span
                  aria-hidden="true"
                  className={`absolute top-1/2 hidden h-px w-6 bg-border sm:block ${
                    row.side === "left"
                      ? "left-5 sm:left-auto sm:right-[calc(50%+4rem)]"
                      : "left-5 sm:left-[calc(50%+4rem)]"
                  }`}
                />

                <Spotlight
                  className="river-slip spot-row group relative ml-11 mr-3 min-w-0 flex-1 rounded-lg border border-border bg-card sm:mr-0 sm:w-[calc(50%-5.5rem)] sm:flex-none"
                  style={
                    {
                      "--tilt": row.side === "left" ? "-0.9deg" : "0.75deg",
                      "--rise-i": row.rise,
                    } as React.CSSProperties
                  }
                >
                  <TuneSlipCard
                    row={row}
                    open={openId === row.id}
                    onToggle={() => toggle(row.id)}
                  />
                </Spotlight>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* —— 横向卷（≥sm 且支持 scroll-driven）：钉屏舞台，向下滚即顺流而下 —— */}
      <div ref={reelRef} className="river-horizontal river-reel">
        <div
          ref={stageRef}
          className="river-stage sticky top-0 flex h-screen flex-col justify-center overflow-hidden"
        >
          {/* 两岸墨晕：河在舞台两端淡入纸色，不出戏 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-20 w-14 bg-gradient-to-r from-background to-transparent sm:w-24"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-20 w-14 bg-gradient-to-l from-background to-transparent sm:w-24"
          />

          {/* 河面：横向卷排布（漂移动画挂在此层，河线随之同行） */}
          <div className="river-roll relative w-max">
            <RiverLine containerRef={stripRef} />

            <ol
              ref={stripRef}
              className="river-strip relative z-10 flex w-max list-none items-stretch gap-x-10 pl-[10vw] pr-[12vw]"
            >
              {rows.map((row) => (
                <li key={row.id} className="group/row relative w-72 shrink-0 sm:w-80">
                  {/* 系笺石：坐在河线正中，连笺绳垂直系回 */}
                  <span
                    aria-hidden="true"
                    data-river-node
                    className="absolute left-1/2 top-1/2 z-10 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/40 ring-4 ring-background transition duration-300 ease-out group-hover/row:scale-[1.7] group-hover/row:bg-primary"
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute left-1/2 w-px -translate-x-1/2 bg-border ${
                      row.bank === "top" ? "bottom-1/2 h-7" : "top-1/2 h-7"
                    }`}
                  />

                  {/* 定位壳：锚到河上/河下（.spot-row 自带 relative 会盖过
                     Tailwind absolute，故绝对定位交由这层无 spot-row 的壳） */}
                  <div
                    className={`absolute inset-x-0 ${
                      row.bank === "top"
                        ? "bottom-[calc(50%+1.75rem)]"
                        : "top-[calc(50%+1.75rem)]"
                    }`}
                  >
                    <Spotlight
                      className="river-slip spot-row group relative rounded-lg border border-border bg-card"
                      style={
                        {
                          "--tilt": row.bank === "top" ? "-0.9deg" : "0.75deg",
                          "--rise-i": row.rise,
                        } as React.CSSProperties
                      }
                    >
                      <TuneSlipCard
                        row={row}
                        narrow
                        open={openId === row.id}
                        onToggle={() => toggle(row.id)}
                      />
                    </Spotlight>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* 行舟提示：起篙即隐（river-hint-ebbs 挂 --reel 时间线） */}
          <p className="river-hint tabular absolute bottom-7 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap font-mono text-xs text-muted-foreground">
            <span aria-hidden="true" className="animate-bounce-slow">
              ↓
            </span>
            顺流而下，一签一曲
          </p>
        </div>
      </div>
    </div>
  );
}
