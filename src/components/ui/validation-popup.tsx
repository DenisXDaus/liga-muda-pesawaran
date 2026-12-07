"use client";

import { useState } from "react";
import { Button } from "./button";
import { Dialog } from "./dialog";

export function ValidationPopup({
  fieldErrors,
  message,
  trigger,
}: {
  fieldErrors?: object;
  message?: string | null;
  trigger: unknown;
}) {
  const fieldMessages = fieldErrors
    ? Object.values(fieldErrors).flatMap((value) =>
        typeof value === "string"
          ? [value]
          : Array.isArray(value)
            ? value.filter((item): item is string => typeof item === "string")
            : [],
      )
    : [];
  const messages = [...new Set([...(message ? [message] : []), ...fieldMessages])];
  const hasMessages = messages.length > 0;
  const [dismissedTrigger, setDismissedTrigger] = useState<unknown>(null);
  const open = hasMessages && dismissedTrigger !== trigger;

  return (
    <Dialog
      description="Periksa kembali data yang dimasukkan."
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setDismissedTrigger(() => trigger);
      }}
      open={open}
      title="Validasi belum berhasil"
    >
      <div className="space-y-5">
        <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-rose-800" role="alert">
          {messages.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
        </ul>
        <div className="flex justify-end">
          <Button onClick={() => setDismissedTrigger(() => trigger)}>Mengerti</Button>
        </div>
      </div>
    </Dialog>
  );
}
