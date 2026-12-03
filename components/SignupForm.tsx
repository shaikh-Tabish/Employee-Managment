"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  EMPTY_SIGNUP_FORM,
  validateSignupInput,
  type Employee,
  type SignupFieldErrors,
  type SignupFieldName,
  type SignupFormInput,
} from "@/lib/employee";

interface FieldConfig {
  name: SignupFieldName;
  label: string;
  type: "text" | "number" | "email" | "tel" | "password";
  placeholder: string;
  hint: string;
  autoComplete?: string;
  min?: number;
  max?: number;
}

const SIGNUP_FIELDS: FieldConfig[] = [
  {
    name: "name",
    label: "Name",
    type: "text",
    placeholder: "Aarav Sharma",
    hint: "Your full legal name.",
    autoComplete: "name",
  },
  {
    name: "email",
    label: "Email",
    type: "email",
    placeholder: "aarav.sharma@company.com",
    hint: "Work or primary contact email address.",
    autoComplete: "email",
  },
  {
    name: "password",
    label: "Password",
    type: "password",
    placeholder: "••••••••",
    hint: "At least 8 characters, with a letter and a number.",
    autoComplete: "new-password",
  },
  {
    name: "confirmPassword",
    label: "Confirm Password",
    type: "password",
    placeholder: "••••••••",
    hint: "Re-enter the same password.",
    autoComplete: "new-password",
  },
];

interface StatusBanner {
  kind: "success" | "error";
  message: string;
}

export default function SignupForm() {
  const [form, setForm] = useState<SignupFormInput>(EMPTY_SIGNUP_FORM);
  const [touched, setTouched] = useState<
    Partial<Record<SignupFieldName, boolean>>
  >({});
  const [serverErrors, setServerErrors] = useState<SignupFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [banner, setBanner] = useState<StatusBanner | null>(null);
  const [registered, setRegistered] = useState<Employee | null>(null);
  const [emailStatus, setEmailStatus] = useState<{
    sent: boolean;
    error?: string;
  } | null>(null);

  const clientValidation = useMemo(() => validateSignupInput(form), [form]);

  const visibleErrors: SignupFieldErrors = useMemo(() => {
    const merged: SignupFieldErrors = {};
    for (const field of SIGNUP_FIELDS) {
      if (serverErrors[field.name]) {
        merged[field.name] = serverErrors[field.name];
      } else if (touched[field.name] && clientValidation.errors[field.name]) {
        merged[field.name] = clientValidation.errors[field.name];
      }
    }
    return merged;
  }, [clientValidation.errors, serverErrors, touched]);

  function handleFieldChange(field: SignupFieldName, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (serverErrors[field]) {
      setServerErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (banner) {
      setBanner(null);
    }
  }

  function handleFieldBlur(field: SignupFieldName) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner(null);
    setTouched(
      SIGNUP_FIELDS.reduce<Partial<Record<SignupFieldName, boolean>>>(
        (acc, field) => {
          acc[field.name] = true;
          return acc;
        },
        {}
      )
    );

    if (!clientValidation.data || !clientValidation.password) {
      setBanner({
        kind: "error",
        message:
          "Please resolve the highlighted validation errors before signing up.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const payload = (await response.json()) as {
        employee?: Employee;
        emailStatus?: { sent: boolean; id?: string | null; error?: string };
        error?: string;
        fieldErrors?: SignupFieldErrors;
      };

      if (!response.ok || !payload.employee) {
        if (payload.fieldErrors) {
          setServerErrors(payload.fieldErrors);
        }
        setBanner({
          kind: "error",
          message: payload.error ?? "Unable to create your account.",
        });
        return;
      }

      setRegistered(payload.employee);
      setEmailStatus(payload.emailStatus ?? null);
      setForm(EMPTY_SIGNUP_FORM);
      setTouched({});
      setServerErrors({});
    } catch {
      setBanner({
        kind: "error",
        message: "Network error while creating your account.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (registered) {
    return (
      <section className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">
          ✓
        </div>
        <h2 className="mt-4 text-xl font-semibold text-slate-900">
          Account registered
        </h2>
        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-800 ring-1 ring-amber-200">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Status: Registered
        </span>
        <p className="mt-3 text-sm text-slate-600">
          You are registered as{" "}
          <span className="font-semibold text-slate-900">
            {registered.name}
          </span>{" "}
          ({registered.employeeId}). Your account becomes{" "}
          <span className="font-semibold text-slate-900">active</span> after you
          verify the 6-digit code sent to{" "}
          <span className="font-medium text-slate-900">{registered.email}</span>.
        </p>
        {emailStatus && !emailStatus.sent && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
            We could not send the verification email automatically. Open the
            verification page and tap &quot;Resend code&quot;.
          </p>
        )}
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href={`/verify-otp?email=${encodeURIComponent(registered.email)}`}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-3 focus:ring-indigo-200 focus:outline-none"
          >
            Verify Email
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:ring-3 focus:ring-slate-200 focus:outline-none"
          >
            Go to Sign In
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-5 border-b border-slate-100 pb-4">
        <h2 className="text-lg font-semibold text-slate-900">Create Account</h2>
        <p className="text-xs text-slate-500">All 4 fields are required.</p>
      </div>

      {banner && (
        <div
          role="status"
          aria-live="polite"
          className={`mb-5 rounded-xl border px-4 py-3 text-sm font-medium ${
            banner.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {banner.message}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {SIGNUP_FIELDS.map((field) => {
          const error = visibleErrors[field.name];
          const inputId = `signup-${field.name}`;
          const errorId = `${inputId}-error`;
          const hintId = `${inputId}-hint`;

          return (
            <div key={field.name}>
              <label
                htmlFor={inputId}
                className="mb-1.5 flex items-center justify-between text-sm font-medium text-slate-700"
              >
                <span>
                  {field.label} <span className="text-rose-600">*</span>
                </span>
              </label>
              <input
                id={inputId}
                name={field.name}
                type={field.type}
                value={form[field.name]}
                min={field.min}
                max={field.max}
                autoComplete={field.autoComplete}
                placeholder={field.placeholder}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : hintId}
                onChange={(e) => handleFieldChange(field.name, e.target.value)}
                onBlur={() => handleFieldBlur(field.name)}
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs transition outline-none placeholder:text-slate-400 focus:ring-3 ${
                  error
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                    : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
                }`}
              />
              {error ? (
                <p
                  id={errorId}
                  className="mt-1.5 text-xs font-medium text-rose-600"
                >
                  {error}
                </p>
              ) : (
                <p id={hintId} className="mt-1 text-xs text-slate-500">
                  {field.hint}
                </p>
              )}
            </div>
          );
        })}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-3 focus:ring-indigo-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Creating account..." : "Sign Up"}
        </button>
      </form>
    </section>
  );
}
