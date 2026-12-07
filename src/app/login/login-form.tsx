"use client";

import { useState, type FormEvent } from "react";
import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import PasswordInput from "@/components/ui/password-input";
import { ValidationPopup } from "@/components/ui/validation-popup";

const loginSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid.").max(254),
  password: z.string().min(1, "Kata sandi wajib diisi.").max(128),
});

const dashboardByRole = {
  ADMIN: "/admin",
  COACH: "/coach",
  PLAYER: "/player",
} as const;

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );
  const [loginError, setLoginError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [validationVersion, setValidationVersion] = useState(0);

  function reportLoginError() {
    setLoginError(true);
    setValidationVersion((version) => version + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError(false);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setErrors({
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
      });
      setValidationVersion((version) => version + 1);
      return;
    }

    setErrors({});
    setIsLoading(true);
    try {
      const result = await signIn("credentials", {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });

      if (!result || result.error || !result.ok) {
        reportLoginError();
        return;
      }

      const session = await getSession();
      const role = session?.user?.role;
      const destination =
        role && Object.hasOwn(dashboardByRole, role)
          ? dashboardByRole[role as keyof typeof dashboardByRole]
          : null;
      if (!destination) {
        reportLoginError();
        return;
      }

      router.replace(destination);
    } catch {
      reportLoginError();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      <div>
        <label
          htmlFor="email"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Email
        </label>
        <input
          autoComplete="email"
          className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-700/10 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isLoading}
          id="email"
          name="email"
          onChange={(event) => {
            setEmail(event.target.value);
            if (errors.email)
              setErrors((current) => ({ ...current, email: undefined }));
          }}
          placeholder="nama@email.com"
          required
          type="email"
          value={email}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
        />
        {errors.email && (
          <p id="email-error" className="mt-2 text-sm text-rose-700">
            {errors.email}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Kata sandi
        </label>
        <PasswordInput
          autoComplete="current-password"
          className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-700/10 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isLoading}
          id="password"
          name="password"
          onChange={(event) => {
            setPassword(event.target.value);
            if (errors.password)
              setErrors((current) => ({ ...current, password: undefined }));
          }}
          placeholder="Masukkan kata sandi"
          required
          value={password}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "password-error" : undefined}
        />
        {errors.password && (
          <p id="password-error" className="mt-2 text-sm text-rose-700">
            {errors.password}
          </p>
        )}
      </div>

      {loginError && (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          Email atau kata sandi tidak sesuai. Periksa kembali lalu coba lagi.
        </p>
      )}

      <button
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white shadow-lg shadow-emerald-950/10 transition hover:bg-[#0d3326] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-70"
        disabled={isLoading}
        type="submit"
      >
        {isLoading && (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
          />
        )}
        <span aria-live="polite">
          {isLoading ? "Memeriksa akun…" : "Masuk"}
        </span>{" "}
      </button>
      <ValidationPopup fieldErrors={errors} message={loginError ? "Email atau kata sandi tidak sesuai. Periksa kembali lalu coba lagi." : null} trigger={validationVersion} />
    </form>
  );
}
