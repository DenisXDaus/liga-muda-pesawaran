import type { HTMLAttributes } from "react";
import { cn } from "./utils";

const variants = {
  neutral: "bg-muted text-muted-foreground ring-border",
  primary: "bg-secondary text-secondary-foreground ring-primary/10",
  success: "bg-success-muted text-success ring-success/15",
  warning: "bg-warning-muted text-warning ring-warning/15",
  destructive: "bg-destructive-muted text-destructive ring-destructive/15",
} as const;

export function Badge({
  className,
  variant = "neutral",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof variants }) {
  return <span {...props} className={cn("inline-flex min-h-6 items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ring-1 ring-inset", variants[variant], className)} />;
}
