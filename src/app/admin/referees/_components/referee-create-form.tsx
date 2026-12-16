"use client";

import { useState, useTransition } from "react";
import { createRefereeAction } from "../actions";

export default function RefereeCreateForm() {
  const [pending, startTransition] = useTransition();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState("");

  function submit() {
    setFeedback("");
    startTransition(async () => {
      const result = await createRefereeAction(fullName, email, password);
      setFeedback(result.message);
      if (result.status === "success") {
        setFullName("");
        setEmail("");
        setPassword("");
      }
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Tambah akun Wasit</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <label className="text-xs font-semibold text-slate-700">Nama lengkap<input className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" maxLength={120} onChange={(event) => setFullName(event.target.value)} value={fullName} /></label>
        <label className="text-xs font-semibold text-slate-700">Email<input className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" maxLength={254} onChange={(event) => setEmail(event.target.value)} type="email" value={email} /></label>
        <label className="text-xs font-semibold text-slate-700">Password awal<input className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" minLength={12} maxLength={72} onChange={(event) => setPassword(event.target.value)} type="password" value={password} /></label>
      </div>
      <button className="mt-4 min-h-11 rounded-xl bg-[#123d2e] px-5 text-sm font-semibold text-white disabled:opacity-50" disabled={pending} onClick={submit} type="button">{pending ? "Menyimpan..." : "Buat akun Wasit"}</button>
      {feedback && <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700" role="status">{feedback}</p>}
    </section>
  );
}
