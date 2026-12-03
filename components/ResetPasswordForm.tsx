"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { validatePassword } from "@/lib/employee";

interface FieldErrors {
  password?: string;
  confirmPassword?: string;
}

export default function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReset, setIsReset] = useState(false);

  if (!token) {
    return (
      <section className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-2xl text-rose-700">
          !
        </div>
        <h2 className="mt-4 text-xl font-semibold text-slate-900">
          Invalid reset link
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          This password reset link is missing or invalid. Request a new link to
          continue.
        </p>
        <Link
          href="/forgot-password"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-3 focus:ring-indigo-200 focus:outline-none"
        >
          Request New Link
        </Link>
      </section>
    );
  }

  if (isReset) {
    return (
      <section className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">
          ✓
        </div>
        <h2 className="mt-4 text-xl font-semibold text-slate-900">
          Password reset
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Your password has been updated. You can now sign in with your new
          password.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-3 focus:ring-indigo-200 focus:outline-none"
        >
          Go to Sign In
        </Link>
      </section>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextErrors: FieldErrors = {};
    const passwordError = validatePassword(password);
    if (passwordError) {
      nextErrors.password = passwordError;
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Please confirm your new password.";
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: FieldErrors;
      };

      if (!response.ok) {
        if (payload.fieldErrors) {
          setFieldErrors(payload.fieldErrors);
        }
        setError(payload.error ?? "Unable to reset your password.");
        return;
      }

      setIsReset(true);
    } catch {
      setError("Network error while resetting your password.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-5 border-b border-slate-100 pb-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Set a New Password
        </h2>
        <p className="text-xs text-slate-500">
          Choose a strong password you haven&apos;t used before.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <p>{error}</p>
          {error.toLowerCase().includes("expired") && (
            <Link
              href="/forgot-password"
              className="mt-1 inline-block font-semibold underline"
            >
              Request a new link
            </Link>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="reset-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            New Password
          </label>
          <input
            id="reset-password"
            name="password"
            type="password"
            value={password}
            autoComplete="new-password"
            placeholder="••••••••"
            aria-invalid={Boolean(fieldErrors.password)}
            onChange={(e) => {
              setPassword(e.target.value);
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
              setError(null);
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs transition outline-none placeholder:text-slate-400 focus:ring-3 ${
              fieldErrors.password
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
            }`}
          />
          {fieldErrors.password ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.password}
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              At least 8 characters, with a letter and a number.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reset-confirm-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Confirm New Password
          </label>
          <input
            id="reset-confirm-password"
            name="confirmPassword"
            type="password"
            value={confirmPassword}
            autoComplete="new-password"
            placeholder="••••••••"
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setFieldErrors((prev) => ({
                ...prev,
                confirmPassword: undefined,
              }));
              setError(null);
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs transition outline-none placeholder:text-slate-400 focus:ring-3 ${
              fieldErrors.confirmPassword
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
            }`}
          />
          {fieldErrors.confirmPassword && (
            <p className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-3 focus:ring-indigo-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Updating..." : "Reset Password"}
        </button>
      </form>
    </section>
  );
}
