"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  isEmployeeProfileComplete,
  parseEmailOtpInput,
  validateEmailOtp,
  type EmailOtpInput,
  type Employee,
} from "@/lib/employee";

interface VerifyOtpFormProps {
  initialEmail: string;
}

export default function VerifyOtpForm({ initialEmail }: VerifyOtpFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<EmailOtpInput>({
    email: initialEmail,
    code: "",
  });
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof EmailOtpInput, string>>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  function updateField(field: keyof EmailOtpInput, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const validation = validateEmailOtp(parseEmailOtpInput(form));
    if (!validation.data) {
      setFieldErrors(validation.errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        employee?: Employee;
        error?: string;
        fieldErrors?: Partial<Record<keyof EmailOtpInput, string>>;
        code?: string;
      };

      if (!response.ok || !payload.employee) {
        if (payload.fieldErrors) {
          setFieldErrors(payload.fieldErrors);
        }
        setError(
          payload.error ?? "Unable to verify your email. Please try again."
        );
        return;
      }

      router.replace(
        isEmployeeProfileComplete(payload.employee)
          ? "/dashboard"
          : "/complete-profile"
      );
      router.refresh();
    } catch {
      setError("Network error while verifying your email.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    setError(null);
    setNotice(null);

    if (!form.email.trim()) {
      setFieldErrors((prev) => ({ ...prev, email: "Email is required." }));
      return;
    }

    setIsResending(true);
    try {
      const response = await fetch("/api/auth/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setError(payload.error ?? "Unable to resend the code.");
        return;
      }

      setNotice(
        payload.message ?? "A new 6-digit code has been sent to your email."
      );
      setCooldown(60);
    } catch {
      setError("Network error while resending the code.");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-5 border-b border-slate-100 pb-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Verify Your Email
          </h2>
          <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-amber-800 ring-1 ring-amber-200">
            Registered
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Your account is registered. Enter the 6-digit code we emailed you to
          change its status to active.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="verify-email"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Email
          </label>
          <input
            id="verify-email"
            name="email"
            type="email"
            value={form.email}
            autoComplete="email"
            placeholder="aarav.sharma@company.com"
            aria-invalid={Boolean(fieldErrors.email)}
            onChange={(e) => updateField("email", e.target.value)}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs transition outline-none placeholder:text-slate-400 focus:ring-3 ${
              fieldErrors.email
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
            }`}
          />
          {fieldErrors.email ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.email}
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Use the email you signed up with.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="verify-code"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Verification Code
          </label>
          <input
            id="verify-code"
            name="code"
            type="text"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            value={form.code}
            autoComplete="one-time-code"
            placeholder="123456"
            aria-invalid={Boolean(fieldErrors.code)}
            onChange={(e) =>
              updateField("code", e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 font-mono text-lg tracking-[0.5em] text-slate-900 shadow-xs transition outline-none placeholder:tracking-normal placeholder:text-slate-400 focus:ring-3 ${
              fieldErrors.code
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
            }`}
          />
          {fieldErrors.code ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.code}
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              The code expires in 10 minutes.
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-3 focus:ring-indigo-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Verifying..." : "Verify & Activate"}
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
        <button
          type="button"
          onClick={handleResend}
          disabled={isResending || cooldown > 0}
          className="font-semibold text-indigo-600 transition hover:text-indigo-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
        >
          {isResending
            ? "Sending..."
            : cooldown > 0
              ? `Resend code in ${cooldown}s`
              : "Resend code"}
        </button>
        <Link
          href="/login"
          className="text-slate-500 transition hover:text-slate-700 hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    </section>
  );
}
