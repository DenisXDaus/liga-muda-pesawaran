import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "./utils";

const itemClass = "flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring";

export function Dropdown({
  children,
  className,
  label,
  trigger,
}: {
  children: ReactNode;
  className?: string;
  label: string;
  trigger: ReactNode;
}) {
  return (
    <details className={cn("group relative inline-block", className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-control border border-border bg-card px-3.5 text-sm font-semibold text-foreground shadow-sm outline-none transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden">
        {trigger}
        <svg aria-hidden="true" className="size-4 text-muted-foreground transition-transform group-open:rotate-180" fill="none" viewBox="0 0 20 20"><path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /></svg>
      </summary>
      <div aria-label={label} className="absolute right-0 z-30 mt-2 min-w-48 rounded-card border border-border bg-card p-1.5 shadow-xl" role="group">
        {children}
      </div>
    </details>
  );
}

export function DropdownLink({
  children,
  className,
  href,
}: {
  children: ReactNode;
  className?: string;
  href: string;
}) {
  return <Link className={cn(itemClass, className)} href={href} onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>{children}</Link>;
}

export function DropdownButton({
  children,
  className,
  onClick,
  type = "button",
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit";
}) {
  return <button className={cn(itemClass, className)} onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); onClick?.(); }} type={type}>{children}</button>;
}
