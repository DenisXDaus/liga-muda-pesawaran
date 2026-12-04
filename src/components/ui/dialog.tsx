"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./button";

export function Dialog({
  children,
  description,
  onOpenChange,
  open,
  title,
}: {
  children: ReactNode;
  description?: string;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  title: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      aria-describedby={description ? descriptionId : undefined}
      aria-labelledby={titleId}
      className="m-auto max-h-[min(90dvh,48rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-panel border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-[2px]"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      ref={dialogRef}
    >
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight" id={titleId}>{title}</h2>
          {description && <p className="mt-1 text-sm leading-6 text-muted-foreground" id={descriptionId}>{description}</p>}
        </div>
        <Button aria-label="Tutup dialog" onClick={() => onOpenChange(false)} size="icon" variant="ghost">
          <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></svg>
        </Button>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </dialog>
  );
}
