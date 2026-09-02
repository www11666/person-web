import { Fragment } from "react";
import { ArrowDown, ArrowRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 架构卡片流：数据驱动的编号节点卡 + 节点间连接符。
 * 纯展示（无 hooks），后台/前台两个架构页各自传节点配置；
 * 桌面横向连箭头，窄屏转为纵向堆叠（箭头向下）。
 */
export type ArchStatus = {
  tone: "ok" | "warn" | "danger" | "muted";
  label: string;
};

export type ArchNode = {
  /** HUD 模块编号，如 "01" */
  code: string;
  icon: LucideIcon;
  title: string;
  /** mono 技术栈行，如 "Next.js App Router · RSC" */
  sub?: string;
  desc?: string;
  status?: ArchStatus;
};

const FLAG_CLASS: Record<ArchStatus["tone"], string> = {
  ok: "flag-ok",
  warn: "flag-warn",
  danger: "flag-danger",
  muted: "flag-muted",
};

export function ArchCard({ node, index = 0 }: { node: ArchNode; index?: number }) {
  return (
    <div
      className="hud-panel ink-rise relative flex min-w-0 flex-1 flex-col gap-3 p-5"
      style={{ "--rise-i": index } as React.CSSProperties}
    >
      {/* 头行：编号 + 状态章独占，不与标题抢宽 */}
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[9px] tracking-[0.28em] text-muted-foreground/60">
          {node.code}
        </p>
        {node.status && (
          <span className={cn("flag shrink-0", FLAG_CLASS[node.status.tone])}>
            <span className="flag-dot" aria-hidden="true" />
            {node.status.label}
          </span>
        )}
      </div>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-primary/25 bg-primary/5">
          <node.icon className="h-[18px] w-[18px] text-primary/80" aria-hidden="true" />
        </span>
        <h3 className="min-w-0 font-display text-[15px] font-semibold leading-snug">
          {node.title}
        </h3>
      </div>
      {node.sub && (
        <p className="truncate font-mono text-[10px] tracking-[0.12em] text-primary/60">
          {node.sub}
        </p>
      )}
      {node.desc && (
        <p className="mt-auto border-t border-border pt-3 text-[13px] leading-relaxed text-muted-foreground">
          {node.desc}
        </p>
      )}
    </div>
  );
}

/** 节点流：connected 时节点间画流向符（桌面 →，窄屏 ↓）；分支排可关 */
export function ArchitectureFlow({
  nodes,
  connected = true,
}: {
  nodes: ArchNode[];
  connected?: boolean;
}) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-stretch">
      {nodes.map((node, index) => (
        <Fragment key={node.code}>
          {connected && index > 0 && (
            <div
              aria-hidden="true"
              className="flex shrink-0 items-center justify-center py-1 lg:px-1.5 lg:py-0"
            >
              <span className="hidden lg:block lg:h-px lg:w-4 lg:bg-gradient-to-r lg:from-primary/40 lg:to-primary/20" />
              <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-primary/60 lg:block" />
              <ArrowDown className="h-3.5 w-3.5 text-primary/60 lg:hidden" />
            </div>
          )}
          {/* min-w-0：长 mono 副标不得撑爆 flex 行，一律截断 */}
          <div className="min-w-0 flex-1">
            <ArchCard node={node} index={index} />
          </div>
        </Fragment>
      ))}
    </div>
  );
}
