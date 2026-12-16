"use client";

import { signOut } from "next-auth/react";

export default function RefereeSignOutButton() {
  return (
    <button
      className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
      onClick={() => void signOut({ redirectTo: "/login" })}
      type="button"
    >
      Keluar
    </button>
  );
}
