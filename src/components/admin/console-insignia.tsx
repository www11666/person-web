/**
 * 指令台徽标：切角方框（描边 boot 自绘）+ 慢速旋刻度环 + 宋体「人」芯。
 * 纯 SVG + CSS 动画，reduced-motion 下全部静止（样式见 globals 徽标段）。
 */
export function ConsoleInsignia({ size = 40 }: { size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full">
        {/* 切角外框：入场时沿边自绘一周 */}
        <path
          d="M3 3 H28 L37 12 V37 H3 Z"
          pathLength={100}
          className="insignia-frame fill-primary/10 stroke-primary/70"
          strokeWidth={1.5}
        />
        {/* 左上 / 右下 亮角刻 */}
        <path
          d="M3 9 V3 H9"
          fill="none"
          className="stroke-primary"
          strokeWidth={1.5}
        />
        <path
          d="M37 31 V37 H31"
          fill="none"
          className="stroke-primary"
          strokeWidth={1.5}
        />
        {/* 慢速旋刻度环 */}
        <circle
          cx={20}
          cy={20}
          r={10.5}
          fill="none"
          strokeDasharray="2.5 4"
          className="insignia-dial stroke-primary/60"
          strokeWidth={1}
        />
        {/* 切角顶点方点（旧舱牌角点血统） */}
        <rect x={35.5} y={9.5} width={3} height={3} className="fill-primary" />
      </svg>
      <span
        className="insignia-glyph relative font-display font-semibold leading-none text-primary"
        style={{ fontSize: Math.round(size * 0.42) }}
      >
        人
      </span>
    </span>
  );
}
