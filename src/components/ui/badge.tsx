import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "secondary" | "outline" | "destructive" | "success";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

/** 方章（旗标）：直角细框 + 方点 + 等宽小字，替代模板感 pill */
const variantClasses: Record<BadgeVariant, string> = {
  default: "border-primary/35 bg-primary/10 text-primary",
  secondary: "border-border bg-muted/60 text-muted-foreground",
  outline: "border-border bg-transparent text-muted-foreground",
  destructive: "border-destructive/35 bg-destructive/10 text-destructive",
  success:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
};

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span className={cn("flag", variantClasses[variant], className)} {...props}>
      <span className="flag-dot" aria-hidden="true" />
      {props.children}
    </span>
  );
}
