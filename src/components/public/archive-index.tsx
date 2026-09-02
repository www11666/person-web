"use client";

import Link from "next/link";
import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import { CountUp } from "@/components/public/count-up";
import { Spotlight } from "@/components/public/spotlight";
import { RiverLine } from "@/components/public/archive-river";

export interface ArchiveGroup {
  year: string;
  items: {
    slug: string;
    title: string;
    /** 短日期 MM.DD（年份已由渡石刻出），服务端格式化好传入 */
    date: string;
    /** 封面图地址；缺省则退化为纯文字短笺（笺纸本就长短不一） */
    coverImage?: string | null;
  }[];
}

/** 长卷行：渡石（年份）与笺（文章）按时间序混排成一条河 */
type RiverRow =
  | {
      kind: "year";
      key: string;
      year: string;
      count: number;
      yearNo: number;
      /** 渡石纵向错落量（px，正负交替），河线因此有了缓弯 */
      yow: number;
      rise: number;
    }
  | {
      kind: "post";
      key: string;
      slug: string;
      title: string;
      date: string;
      coverImage?: string | null;
      /** 竖向河：本笺靠哪岸（左右交替成曲流） */
      side: "left" | "right";
      /** 横向卷：本笺悬于河上哪岸（上下交替） */
      bank: "top" | "bottom";
      rise: number;
    };

/**
 * 行序编制：渡石与笺混排；竖向按服务端倒序（新者在顶），
 * 横向反转为时序升序（旧年居上游，顺流而下抵至今朝）。
 * rise 序号供级联入场（CSS 侧 min 封顶）。
 */
function buildRows(groups: ArchiveGroup[], flow: "down" | "east"): RiverRow[] {
  const ordered =
    flow === "east"
      ? groups
          .map((g) => ({ ...g, items: [...g.items].reverse() }))
          .reverse()
      : groups;
  let postNo = 0;
  let yearNo = 0;
  let rise = 0;
  return ordered.flatMap((group) => [
    {
      kind: "year",
      key: `year-${group.year}`,
      year: group.year,
      count: group.items.length,
      yearNo: yearNo++,
      yow: yearNo % 2 === 1 ? -14 : 14,
      rise: rise++,
    },
    ...group.items.map((item): RiverRow => {
      const i = postNo;
      postNo += 1;
      return {
        kind: "post",
        key: item.slug,
        side: i % 2 === 0 ? "left" : "right",
        bank: i % 2 === 0 ? "top" : "bottom",
        rise: rise++,
        ...item,
      };
    }),
  ]);
}

/**
 * 逝水笺 · 归档水墨长卷（客户端）：
 * 一条淡墨河线纵贯蜿蜒（RiverLine 量测绘制），年份是河上的渡石，
 * 文章化作业笺两岸交替浮置，微歪如随手贴上；封面以淡墨印在笺头，
 * 触达时显影成彩（暗房同源）。窄屏与降级场景走竖向河；
 * ≥sm 且支持 scroll-driven 时换横向卷：卷筒钉屏，向下滚动即行舟，
 * 河水东流（--reel 时间线驱动漂移 / 河线晕开 / 行舟提示隐退）。
 */
export function ArchiveIndex({
  groups,
  basePath = "/blog",
}: {
  groups: ArchiveGroup[];
  /** 文章链接前缀（站内为 /u/<username>/blog） */
  basePath?: string;
}) {
  const riverRef = useRef<HTMLDivElement>(null);
  const reelRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLOListElement>(null);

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

  const verticalRows = buildRows(groups, "down");
  const horizontalRows = buildRows(groups, "east");

  return (
    <div>
      {/* —— 竖向河（窄屏 / 不支持 scroll-driven / 减动效时的回退）—— */}
      <div className="river-vertical">
        <div ref={riverRef} className="relative">
          {/* 河线（量测型装饰层，垫在两岸之下） */}
          <RiverLine containerRef={riverRef} />

          <ol className="relative z-10 list-none pb-2">
            {verticalRows.map((row) =>
              row.kind === "year" ? (
                /* —— 渡石：宋体年号坐在河线上，纸底垫片截流，篇数滚动计数 —— */
                <li
                  key={row.key}
                  className="relative flex flex-col items-center pb-3 pt-12 first:pt-1"
                >
                  <div
                    data-river-node
                    className="ink-rise bg-card px-6 pb-2 pt-1 text-center"
                    style={{ "--rise-i": row.rise } as React.CSSProperties}
                  >
                    <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                      {row.year}
                    </h2>
                    <p className="tabular mt-1 font-mono text-xs text-muted-foreground">
                      <CountUp
                        value={String(row.count)}
                        delay={row.yearNo * 140}
                        className="tabular"
                      />{" "}
                      篇
                    </p>
                  </div>
                </li>
              ) : (
                /* —— 笺：河岸交替浮置，系笺石 + 连笺绳挂在河线上 —— */
                <li
                  key={row.key}
                  className={`group/row relative flex py-4 sm:py-5 ${
                    row.side === "left" ? "sm:justify-start" : "sm:justify-end"
                  }`}
                >
                  {/* 系笺石：hover 点亮种子群青并放大（沿用脊线节点语法） */}
                  <span
                    aria-hidden="true"
                    data-river-node
                    className={`absolute left-5 top-1/2 z-10 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/40 ring-4 ring-background transition duration-300 ease-out group-hover/row:scale-[1.7] group-hover/row:bg-primary ${
                      row.side === "left"
                        ? "sm:left-[calc(50%-4rem)]"
                        : "sm:left-[calc(50%+4rem)]"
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
                    {/* 笺头封面：淡墨未显，触达显影成彩（.river-cover-img） */}
                    {row.coverImage && (
                      <div className="relative h-28 overflow-hidden rounded-t-[inherit] border-b border-border bg-muted">
                        <Image
                          src={row.coverImage}
                          alt=""
                          fill
                          sizes="(min-width: 640px) 40vw, 85vw"
                          className="river-cover-img object-cover"
                        />
                      </div>
                    )}

                    <div className="flex items-baseline gap-3 px-4 py-3.5 sm:px-5">
                      <span className="tabular shrink-0 font-mono text-[13px] leading-snug text-muted-foreground transition-colors duration-300 group-hover:text-primary">
                        {row.date}
                      </span>
                      <span className="underline-accent line-clamp-2 font-display text-lg font-medium leading-snug tracking-tight">
                        {row.title}
                      </span>
                    </div>

                    {/* 整笺拉伸链接 */}
                    <Link
                      href={`${basePath}/${row.slug}`}
                      aria-label={row.title}
                      className="absolute inset-0 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-ring"
                    />
                  </Spotlight>
                </li>
              )
            )}
          </ol>
        </div>
      </div>

      {/* —— 横向卷（≥sm 且支持 scroll-driven）：钉屏舞台，向下滚即行舟 —— */}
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
              {horizontalRows.map((row) =>
                row.kind === "year" ? (
                  /* —— 渡石：坐在河线上，正负错落让河线有了缓弯 —— */
                  <li
                    key={row.key}
                    className="relative flex shrink-0 items-center px-4 sm:px-6"
                  >
                    <div
                      data-river-node
                      className="river-stone bg-card px-6 pb-2 pt-1 text-center"
                      style={
                        {
                          "--stone-y": `${row.yow}px`,
                          "--rise-i": row.rise,
                        } as React.CSSProperties
                      }
                    >
                      <div className="ink-rise">
                        <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                          {row.year}
                        </h2>
                        <p className="tabular mt-1 font-mono text-xs text-muted-foreground">
                          <CountUp
                            value={String(row.count)}
                            delay={row.yearNo * 140}
                            className="tabular"
                          />{" "}
                          篇
                        </p>
                      </div>
                    </div>
                  </li>
                ) : (
                  /* —— 笺：悬于河上/河下，系笺石坐在河线正中，连笺绳垂直系回 —— */
                  <li key={row.key} className="group/row relative w-64 shrink-0 sm:w-72">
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
                        {row.coverImage && (
                          <div className="relative h-32 overflow-hidden rounded-t-[inherit] border-b border-border bg-muted sm:h-36">
                            <Image
                              src={row.coverImage}
                              alt=""
                              fill
                              sizes="288px"
                              className="river-cover-img object-cover"
                            />
                          </div>
                        )}

                        <div className="flex items-baseline gap-3 px-4 py-3.5 sm:px-5">
                          <span className="tabular shrink-0 font-mono text-[13px] leading-snug text-muted-foreground transition-colors duration-300 group-hover:text-primary">
                            {row.date}
                          </span>
                          <span className="underline-accent line-clamp-2 font-display text-lg font-medium leading-snug tracking-tight">
                            {row.title}
                          </span>
                        </div>

                        <Link
                          href={`${basePath}/${row.slug}`}
                          aria-label={row.title}
                          className="absolute inset-0 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-ring"
                        />
                      </Spotlight>
                    </div>
                  </li>
                )
              )}
            </ol>
          </div>

          {/* 行舟提示：起篙即隐（river-hint-ebbs 挂 --reel 时间线） */}
          <p className="river-hint tabular absolute bottom-7 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap font-mono text-xs text-muted-foreground">
            <span aria-hidden="true" className="animate-bounce-slow">
              ↓
            </span>
            向下滚动，沿河而行
          </p>
        </div>
      </div>
    </div>
  );
}
