"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { fnv1a, mulberry32 } from "@/lib/seed";
import { CountUp } from "@/components/public/count-up";
import { Spotlight } from "@/components/public/spotlight";

export type LedgerProject = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  coverImage: string | null;
  link: string | null;
  repo: string | null;
};

/**
 * ProjectLedger —「项目手札」：全宽条目式编辑排版（与归档卷轴同语言）+ 右侧拓片栏。
 * - 每条目一枚「印」：有封面用封面小样，无封面以宋体首字入印（不再出现字母占位图）；
 * - 入场：检线横出（arch-rule）+ 条目级联升入（arch-rise）+ 印随条目盖下（proj-stamp）；
 * - 悬停：朱批墨线自左长出、标题移位、下划线生长；右侧拓片栏交叉淡入对应条目
 *   （封面即拓片；无封面拓大字印：光斑纸底 + 种子流光为墨）；
 *   拓片常驻右栏随滚动吸附，不遮内容、无跟随、无滚动游离；
 * - 窄屏 / prefers-reduced-motion：拓片栏不渲染，级联静默降级。
 */
export function ProjectLedger({ projects }: { projects: LedgerProject[] }) {
  const [active, setActive] = useState(0);

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-10">
      <div>
        {/* 卷标尺：检线横出 + 条目数（同归档年卷标尺，滚动计数） */}
        <div className="flex items-baseline gap-4 sm:gap-6">
          <span aria-hidden="true" className="arch-rule h-px flex-1 origin-left bg-border" />
          <span className="tabular shrink-0 font-mono text-xs text-muted-foreground">
            <CountUp value={String(projects.length)} className="tabular" /> 项
          </span>
        </div>

        <ul className="flex flex-col">
          {projects.map((project, i) => (
            <ProjectRow
              key={project.id}
              project={project}
              index={i}
              onInspect={() => setActive(i)}
            />
          ))}
        </ul>
      </div>

      {/* 拓片栏：常驻右栏，悬停/键盘聚焦条目即交叉淡入（装饰性复制，对读屏隐藏） */}
      <aside aria-hidden="true" className="mt-10 hidden lg:mt-2 lg:block">
        <div className="sticky top-24 animate-fade-up stagger-1">
          <div className="relative aspect-[16/11] w-full overflow-hidden rounded-lg border border-border bg-card shadow-[0_24px_60px_-30px_rgba(27,26,23,0.35)] dark:border-white/10 dark:shadow-[0_24px_60px_-30px_rgba(0,0,0,0.6)]">
            {projects.map((project, i) => (
              <div
                key={project.id}
                className={cn(
                  "absolute inset-0 transition-all duration-500 ease-out",
                  i === active ? "scale-100 opacity-100" : "scale-[0.985] opacity-0"
                )}
              >
                {project.coverImage ? (
                  <Image src={project.coverImage} alt="" fill sizes="256px" className="object-cover" />
                ) : (
                  <SealSwatch project={project} />
                )}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

/** 条目：印 | 题跋（题 + 描述） | 签条（标签 + 链接）；悬停/聚焦时点亮右栏拓片 */
function ProjectRow({
  project,
  index,
  onInspect,
}: {
  project: LedgerProject;
  index: number;
  onInspect: () => void;
}) {
  const primaryHref = project.link ?? project.repo;

  return (
    <Spotlight
      as="li"
      onPointerEnter={onInspect}
      onFocusCapture={onInspect}
      className="ink-rise group relative"
      style={{ "--rise-i": index } as React.CSSProperties}
    >
      <div className="spot-row relative grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-lg px-4 py-6 transition-colors duration-300 hover:bg-accent/15 focus-within:bg-accent/15 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:gap-x-6 sm:px-5">
        {/* 朱批墨线：悬停自左长出 */}
        <span
          aria-hidden="true"
          className="absolute inset-y-5 left-0 w-[2px] origin-center scale-y-0 rounded-full bg-primary/70 transition-transform duration-300 ease-out group-hover:scale-y-100"
        />

        {/* 印：封面小样 / 宋体首字印（--rise-i 自 li 继承，级联盖下） */}
        <div className="col-start-1 row-start-1">
          <div
            className={cn(
              "proj-stamp relative aspect-square w-full overflow-hidden rounded-md transition-[transform,box-shadow] duration-300 ease-out group-hover:-rotate-1 group-hover:scale-[1.03] group-hover:shadow-md",
              project.coverImage
                ? "border border-border"
                : "bg-gradient-to-br from-accent-soft/30 to-accent-soft/15"
            )}
          >
            {project.coverImage ? (
              <Image
                src={project.coverImage}
                alt=""
                fill
                sizes="(min-width: 640px) 64px, 56px"
                className="object-cover"
              />
            ) : (
              <ProjectSeal project={project} className="absolute inset-0" />
            )}
          </div>
        </div>

        {/* 题跋 */}
        <div className="col-start-2 row-start-1 min-w-0">
          <h2 className="font-display text-xl font-medium leading-snug tracking-tight sm:text-2xl">
            {primaryHref ? (
              <a
                href={primaryHref}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-accent inline-block transition-transform duration-300 ease-out group-hover:translate-x-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                {project.title}
              </a>
            ) : (
              project.title
            )}
          </h2>
          <p className="mt-2 line-clamp-2 max-w-[52ch] text-sm leading-relaxed text-muted-foreground">
            {project.description}
          </p>
        </div>

        {/* 签条：窄屏垫在题跋下，宽屏移到右栏 */}
        <div className="col-start-2 row-start-2 sm:col-start-3 sm:row-start-1 sm:mt-1 sm:justify-self-end">
          <EntryMeta project={project} />
        </div>
      </div>
    </Spotlight>
  );
}

/** 签条：标签以墨色斜线排列（非徽章），链接走站内下划线语汇 */
function EntryMeta({ project }: { project: LedgerProject }) {
  return (
    <div className="flex flex-col gap-2.5 sm:items-end sm:text-right">
      {project.tags.length > 0 && (
        <p className="font-mono text-[11px] leading-relaxed tracking-wide text-muted-foreground">
          {project.tags.join(" / ")}
        </p>
      )}
      {(project.link || project.repo) && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {project.link && (
            <a
              href={project.link}
              target="_blank"
              rel="noopener noreferrer"
              className="group/visit inline-flex items-center gap-1 font-mono text-xs text-primary underline-cta focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              访问项目
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover/visit:-translate-y-0.5 group-hover/visit:translate-x-0.5" />
            </a>
          )}
          {project.repo && (
            <a
              href={project.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="underline-accent font-mono text-xs text-muted-foreground transition-colors duration-300 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              GitHub
            </a>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 生成式项目印：参数由项目 ID 派生（fnv1a → mulberry32），同一项目永远同一枚印。
 * 克制的印面：外细框 + 内发丝框（精装书双细线）、中字撑满印面（宋体骨）、
 * 整体随种子微倾（盖章的活气），角落只留一枚压角点或压角线 —— 余下皆留白。
 */
function ProjectSeal({ project, className }: { project: LedgerProject; className?: string }) {
  const rand = mulberry32(fnv1a(project.id) ^ 0x6a09);
  const frameW = 1.1 + rand() * 0.45; // 外框：细而不弱
  const tilt = (rand() - 0.5) * 2.2; // ±1.1°，印不齐的活气
  const charSize = 26.5 + rand() * 3; // 中字撑印面
  const cornerDot = rand() > 0.5; // 压角细节：点或线，只取其一

  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      <g transform={`rotate(${tilt.toFixed(2)} 24 24)`}>
        {/* 双细线框：外框承墨，内框发丝 */}
        <rect
          x="6.5"
          y="6.5"
          width="35"
          height="35"
          rx="3"
          stroke="hsl(var(--primary) / 0.92)"
          strokeWidth={frameW.toFixed(2)}
          vectorEffect="non-scaling-stroke"
        />
        <rect
          x="9.75"
          y="9.75"
          width="28.5"
          height="28.5"
          rx="1.5"
          stroke="hsl(var(--primary) / 0.32)"
          strokeWidth="0.6"
          vectorEffect="non-scaling-stroke"
        />
        {cornerDot ? (
          <circle cx="10.75" cy="37.25" r="1.15" fill="hsl(var(--primary) / 0.92)" />
        ) : (
          <line
            x1="33.4"
            y1="36.6"
            x2="36.6"
            y2="33.4"
            stroke="hsl(var(--primary) / 0.92)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
          />
        )}
        {/* 中字：宋体骨 */}
        <text
          x="24.1"
          y="24.5"
          dominantBaseline="central"
          textAnchor="middle"
          fontSize={charSize.toFixed(1)}
          fontWeight="600"
          fill="hsl(var(--primary))"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {project.title.charAt(0).toUpperCase()}
        </text>
      </g>
    </svg>
  );
}

/** 拓片底：无封面项目的预览 —— 光斑纸底 + 满幅淡墨经纬，正中盖同源大印 */
function SealSwatch({ project }: { project: LedgerProject }) {
  const rand = mulberry32(fnv1a(project.id) ^ 0x51ab);
  const weave = (rand() - 0.5) * 5;

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-card">
      <div aria-hidden="true" className="absolute inset-0">
        <div className="aurora-hue-1 absolute -left-10 -top-12 h-44 w-44 rounded-full blur-3xl" />
        <div className="aurora-hue-3 absolute -bottom-14 -right-8 h-48 w-48 rounded-full blur-3xl" />
      </div>
      {/* 纸底经纬：拓印的衬纹 */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 256 176"
        fill="none"
        preserveAspectRatio="none"
      >
        <g transform={`rotate(${weave.toFixed(2)} 128 88)`}>
          {Array.from({ length: 5 }, (_, i) => (
            <line
              key={i}
              x1="-24"
              y1={24 + i * 32}
              x2="280"
              y2={24 + i * 32}
              stroke="hsl(var(--primary) / 0.1)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      </svg>
      {/* 同一枚印的放大 */}
      <ProjectSeal project={project} className="relative h-40 w-40" />
    </div>
  );
}
