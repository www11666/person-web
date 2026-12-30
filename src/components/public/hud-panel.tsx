import { cn } from "@/lib/utils";

export function HudPanel({ zh, meta, action, className, bodyClassName, children }: {
  zh: React.ReactNode;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-2xl border border-border bg-card/95", className)}>
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
        <h2 className="font-display text-xl font-medium">{zh}</h2>
        {meta && <span className="text-xs tabular-nums text-muted-foreground">{meta}</span>}
        {action && <div className="ml-auto flex gap-1">{action}</div>}
      </header>
      <div className={cn("flex flex-col", bodyClassName)}>{children}</div>
    </section>
  );
}
