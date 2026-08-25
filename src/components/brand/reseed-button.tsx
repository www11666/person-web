"use client";

import { Stamp } from "lucide-react";
import { useSeed } from "@/components/brand/seed-context";

/**
 * 页脚「再生成印记」控件：访客主动触发一次印章与调色的微调重绘。
 * 内嵌 revision 读数，展示“活”的次数。
 */
export function ReseedButton() {
  const { reseed, revision } = useSeed();

  return (
    <button
      type="button"
      onClick={reseed}
      aria-label="再生成一枚印记"
      className="press group inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-primary"
    >
      <Stamp className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-rotate-6" />
      <span>再生成印记</span>
      <span className="tabular text-[11px] opacity-70">印·{String(revision).padStart(3, "0")}</span>
    </button>
  );
}