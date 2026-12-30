import Image from "next/image";
import type { NoteListItem } from "@/types";
import { cn } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { NoteLikeButton } from "@/components/public/note-like-button";
import { CountUp } from "@/components/public/count-up";
import { Spotlight } from "@/components/public/spotlight";

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"] as const;

/** 2026.08.20（等宽数字，全站元信息语汇） */
function ymd(date: Date): string {
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

/**
 * 说说 · 手札年谱 — 承归档年卷骨架（宋体年号 + 划出的检线 + 脊线节点），
 * 条目为纸上手札：心情钤一枚种子色小印（级联盖下），正文宋体直书，
 * 配图作斜贴的相片（hover 归正浮起），赞以「赞」印盖成。
 */
export function NoteTimeline({ notes }: { notes: NoteListItem[] }) {
  /* 按年分卷；Map 保持插入序（倒序年卷） */
  const groups = new Map<string, NoteListItem[]>();
  for (const note of notes) {
    const key = String(note.createdAt.getFullYear());
    const items = groups.get(key) ?? [];
    items.push(note);
    groups.set(key, items);
  }

  return (
    <div className="flex flex-col gap-12 sm:gap-16">
      {Array.from(groups.entries()).map(([year, items], g) => (
        <section key={year}>
          {/* 年卷标尺：宋体年号 + 划出的检线 + 条数（滚动计数） */}
          <div className="flex items-baseline gap-4 sm:gap-6">
            <h2
              className="ink-rise shrink-0 font-display text-3xl font-semibold tracking-tight sm:text-4xl"
              style={{ "--rise-i": 0 } as React.CSSProperties}
            >
              {year}
            </h2>
            <span aria-hidden="true" className="arch-rule h-px flex-1 origin-left bg-border" />
            <span className="tabular shrink-0 font-mono text-xs text-muted-foreground">
              <CountUp value={String(items.length)} delay={g * 140} className="tabular" /> 条
            </span>
          </div>

          {/* 卷轴：脊柱自上而下绘出，手札挂于脊线 */}
          <ul className="relative mt-2 flex flex-col sm:mt-3">
            <span
              aria-hidden="true"
              className="arch-spine absolute bottom-2 left-0 top-2 w-px origin-top bg-border"
            />
            {items.map((note, i) => {
              const d = note.createdAt;
              return (
                <Spotlight
                  key={note.id}
                  id={`note-${note.id}`}
                  as="li"
                  className="ink-rise spot-row group relative scroll-mt-20 rounded-lg py-5 pl-6 pr-2 sm:pl-7"
                  style={{ "--rise-i": i + 1 } as React.CSSProperties}
                >
                  {/* 脊线节点：hover 点亮并放大 */}
                  <span
                    aria-hidden="true"
                    className="absolute left-[-2.5px] top-[1.85rem] h-[5px] w-[5px] rotate-45 bg-muted-foreground/40 transition duration-300 ease-out group-hover:scale-[1.7] group-hover:bg-primary"
                  />

                  {/* 元信息：心情（宋体全词，安静不抢戏）+ 日期星期 */}
                  <header className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    {note.mood && (
                      <>
                        <span className="font-display text-[13.5px] font-medium leading-5 text-foreground/70">
                          {note.mood}
                        </span>
                        <span aria-hidden="true" className="font-mono text-[13px] text-muted-foreground/50">
                          ·
                        </span>
                      </>
                    )}
                    <p className="tabular font-mono text-[13px] leading-5 text-muted-foreground transition-colors duration-300 group-hover:text-primary">
                      {ymd(d)}
                      <span className="ml-2 text-muted-foreground/60 transition-colors duration-300 group-hover:text-muted-foreground">
                        周{WEEKDAYS[d.getDay()]}
                      </span>
                    </p>
                  </header>

                  {/* 手札正文：宋体直书 */}
                  <div className="mt-3 max-w-2xl font-display text-base">
                    <MarkdownRenderer content={note.content} className="font-display" />
                  </div>

                  {/* 配图：斜贴的相片，hover 归正浮起 */}
                  {note.images.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-3.5 pl-0.5">
                      {note.images.map((src, k) => (
                        <div
                          key={`${note.id}-${k}`}
                          className={cn(
                            "rounded-[4px] border border-border bg-card p-1 shadow-[0_2px_10px_-4px_rgba(27,26,23,0.28)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:rotate-0 hover:scale-[1.04] hover:shadow-[0_12px_30px_-12px_rgba(27,26,23,0.38)] dark:shadow-[0_2px_10px_-4px_rgba(0,0,0,0.5)] dark:hover:shadow-[0_12px_30px_-12px_rgba(0,0,0,0.6)]",
                            k % 2 === 0 ? "rotate-[-1.4deg]" : "rotate-[1deg]"
                          )}
                        >
                          <div className="relative h-24 w-24 overflow-hidden rounded-[2px]">
                            <Image
                              src={src}
                              alt={`随记配图 ${k + 1}`}
                              fill
                              sizes="96px"
                              className="object-cover"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 赞印 */}
                  <div className="mt-4">
                    <NoteLikeButton noteId={note.id} initialLikes={note.likes} />
                  </div>
                </Spotlight>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
