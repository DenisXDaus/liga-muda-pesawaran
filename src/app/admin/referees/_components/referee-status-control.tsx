"use client";

import { useState, useTransition } from "react";
import { resetRefereePasswordAction, setRefereeActiveAction } from "../actions";

export default function RefereeStatusControl({ refereeId, isActive }: { refereeId: string; isActive: boolean }) {
  const [pending, startTransition] = useTransition();
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState("");

  function run(action: () => Promise<{ status: "success" | "error"; message: string }>) {
    setFeedback("");
    startTransition(async () => {
      const result = await action();
      setFeedback(result.message);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 disabled:opacity-50" disabled={pending} onClick={() => run(() => setRefereeActiveAction(refereeId, !isActive))} type="button">{isActive ? "Nonaktifkan" : "Aktifkan"}</button>
      <input aria-label="Password baru" className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs" minLength={12} maxLength={72} onChange={(event) => setPassword(event.target.value)} placeholder="Password baru" type="password" value={password} />
      <button className="min-h-10 rounded-lg border border-emerald-200 px-3 text-xs font-semibold text-emerald-800 disabled:opacity-50" disabled={pending || password.length < 12} onClick={() => run(() => resetRefereePasswordAction(refereeId, password))} type="button">Reset password</button>
      {feedback && <p className="w-full text-xs text-slate-600" role="status">{feedback}</p>}
    </div>
  );
}
