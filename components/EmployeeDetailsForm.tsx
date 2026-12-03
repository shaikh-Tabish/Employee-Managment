"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  validateEmployeeDetails,
  type Employee,
  type EmployeeDetailsFieldErrors,
  type EmployeeDetailsInput,
} from "@/lib/employee";

export default function EmployeeDetailsForm({
  employee,
}: {
  employee: Employee;
}) {
  const router = useRouter();
  const [form, setForm] = useState<EmployeeDetailsInput>({
    phone: employee.phone ?? "",
    age: employee.age != null ? String(employee.age) : "",
    department: employee.department ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState<EmployeeDetailsFieldErrors>(
    {}
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField(field: keyof EmployeeDetailsInput, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const validation = validateEmployeeDetails(form);
    setFieldErrors(validation.errors);
    if (!validation.data) {
      setError("Please fix the highlighted fields before saving.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/employee-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: EmployeeDetailsFieldErrors;
      };

      if (!response.ok) {
        if (payload.fieldErrors) {
          setFieldErrors(payload.fieldErrors);
        }
        setError(payload.error ?? "Unable to save your details.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while saving your details.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
      <div className="mb-5 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Complete Your Details
            </h2>
            <p className="text-xs text-slate-500">
              Add your mobile number, age, and department to finish setting up
              your profile.
            </p>
          </div>
          <span className="inline-flex rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
            {employee.employeeId}
          </span>
        </div>
      </div>

      {error && (
        <div
          role="status"
          aria-live="polite"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="details-phone"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Mobile No <span className="text-rose-600">*</span>
          </label>
          <input
            id="details-phone"
            name="phone"
            type="tel"
            value={form.phone}
            autoComplete="tel"
            placeholder="+91 98765 43210"
            aria-invalid={Boolean(fieldErrors.phone)}
            onChange={(e) => updateField("phone", e.target.value)}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs transition outline-none placeholder:text-slate-400 focus:ring-3 ${
              fieldErrors.phone
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
            }`}
          />
          {fieldErrors.phone ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.phone}
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Include 7–15 digits (country code optional).
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="details-age"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Age <span className="text-rose-600">*</span>
          </label>
          <input
            id="details-age"
            name="age"
            type="number"
            min={18}
            max={100}
            value={form.age}
            placeholder="28"
            aria-invalid={Boolean(fieldErrors.age)}
            onChange={(e) => updateField("age", e.target.value)}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs transition outline-none placeholder:text-slate-400 focus:ring-3 ${
              fieldErrors.age
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
            }`}
          />
          {fieldErrors.age ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.age}
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Must be a whole number between 18 and 100.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="details-department"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Department <span className="text-rose-600">*</span>
          </label>
          <input
            id="details-department"
            name="department"
            type="text"
            value={form.department}
            placeholder="Engineering"
            aria-invalid={Boolean(fieldErrors.department)}
            onChange={(e) => updateField("department", e.target.value)}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs transition outline-none placeholder:text-slate-400 focus:ring-3 ${
              fieldErrors.department
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
            }`}
          />
          {fieldErrors.department ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.department}
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Your team or department name.
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-3 focus:ring-indigo-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : "Save Details"}
        </button>
      </form>
    </section>
  );
}
