"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef } from "react";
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
      rise: number;
    }
  | {
      kind: "post";
      key: string;
      slug: string;
      title: string;
      date: string;
      coverImage?: string | null;
      /** 本笺靠哪岸（左右交替成曲流） */
      side: "left" | "right";
      rise: number;
    };

/**
 * 逝水笺 · 归档水墨长卷（客户端）：
 * 一条淡墨河线纵贯蜿蜒（RiverLine 量测绘制），年份是河上的渡石，
 * 文章化作业笺左右两岸交替浮置，微歪如随手贴上；封面以淡墨印在笺头，
 * 触达时显影成彩（暗房同源）。入场沿用 ink-rise 显影升入，行表面带聚光。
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

  /* 展平成河：渡石与笺混排；笺岸左右交替，rise 序号供级联入场（CSS 侧 min 封顶） */
  let postNo = 0;
  let yearNo = 0;
  let rise = 0;
  const rows: RiverRow[] = groups.flatMap((group) => [
    {
      kind: "year",
      key: `year-${group.year}`,
      year: group.year,
      count: group.items.length,
      yearNo: yearNo++,
      rise: rise++,
    },
    ...group.items.map((item): RiverRow => {
      const side = postNo % 2 === 0 ? "left" : "right";
      postNo += 1;
      return { kind: "post", key: item.slug, side, rise: rise++, ...item };
    }),
  ]);

  return (
    <div ref={riverRef} className="relative">
      {/* 河线（量测型装饰层，垫在两岸之下） */}
      <RiverLine containerRef={riverRef} />

      <ol className="relative z-10 list-none pb-2">
        {rows.map((row) =>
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
  );
}
