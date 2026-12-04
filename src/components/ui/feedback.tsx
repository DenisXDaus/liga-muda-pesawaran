import { useId, type ReactNode } from "react";
import { Button } from "./button";
import { cn } from "./utils";

export function EmptyState({
  action,
  className,
  description,
  title,
}: {
  action?: ReactNode;
  className?: string;
  description: string;
  title: string;
}) {
  return (
    <section className={cn("flex min-h-48 flex-col items-center justify-center rounded-card border border-dashed border-border bg-card px-5 py-8 text-center", className)}>
      <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-control bg-secondary text-secondary-foreground">
        <svg className="size-5" fill="none" viewBox="0 0 24 24"><path d="M4 5.5h16v13H4zM8 9h8M8 12.5h5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /></svg>
      </span>
      <h2 className="mt-4 text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </section>
  );
}

export function LoadingState({
  className,
  label = "Memuat data",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div aria-busy="true" aria-live="polite" className={cn("flex min-h-40 items-center justify-center gap-3 rounded-card border border-border bg-card px-5 py-8 text-sm text-muted-foreground", className)} role="status">
      <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-primary/20 border-t-primary motion-reduce:animate-none" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({
  actionLabel = "Coba lagi",
  className,
  description,
  onRetry,
  title = "Terjadi kendala",
}: {
  actionLabel?: string;
  className?: string;
  description: string;
  onRetry?: () => void;
  title?: string;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cn("rounded-card border border-destructive/25 bg-card p-5 sm:p-6", className)} role="alert">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-control bg-destructive-muted text-destructive">
          <svg className="size-4" fill="none" viewBox="0 0 20 20"><path d="M10 6v4m0 3h.01M8.3 2.9 1.8 14.2a1.8 1.8 0 0 0 1.6 2.7h13.2a1.8 1.8 0 0 0 1.6-2.7L11.7 2.9a2 2 0 0 0-3.4 0Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" /></svg>
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground" id={titleId}>{title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
          {onRetry && <Button className="mt-4" onClick={onRetry} variant="outline">{actionLabel}</Button>}
        </div>
      </div>
    </section>
  );
}
