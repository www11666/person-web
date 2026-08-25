import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  className,
}: {
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center border-y border-border py-16 text-center",
        className
      )}
    >
      <span aria-hidden="true" className="mb-4 h-[2px] w-10 rounded-full bg-primary/50" />
      <p className="font-mono text-base font-medium tracking-tight">{title}</p>
      {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}