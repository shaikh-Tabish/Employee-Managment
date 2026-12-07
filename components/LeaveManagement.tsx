"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  countLeaveDays,
  formatLeaveDate,
  LEAVE_TYPES,
  type Holiday,
  type LeaveBalanceItem,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
} from "@/lib/leave";

type Banner = { kind: "success" | "error"; message: string } | null;

interface Props {
  initialBalances: LeaveBalanceItem[];
  initialRequests: LeaveRequest[];
  initialHolidays: Holiday[];
  initialYear: number;
  canReview: boolean;
  initialPending: LeaveRequest[];
  employeeName: string;
}

function statusStyles(status: LeaveStatus): string {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-100 text-emerald-800 ring-emerald-200";
    case "REJECTED":
      return "bg-rose-100 text-rose-800 ring-rose-200";
    case "CANCELLED":
      return "bg-slate-100 text-slate-700 ring-slate-200";
    default:
      return "bg-amber-100 text-amber-800 ring-amber-200";
  }
}

function statusDot(status: LeaveStatus): string {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-500";
    case "REJECTED":
      return "bg-rose-500";
    case "CANCELLED":
      return "bg-slate-400";
    default:
      return "bg-amber-500";
  }
}

function StatusBadge({ status }: { status: LeaveStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ring-1 ${statusStyles(status)}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${statusDot(status)}`} />
      {status}
    </span>
  );
}

export default function LeaveManagement({
  initialBalances,
  initialRequests,
  initialHolidays,
  initialYear,
  canReview,
  initialPending,
  employeeName,
}: Props) {
  const [balances, setBalances] = useState(initialBalances);
  const [requests, setRequests] = useState(initialRequests);
  const [holidays, setHolidays] = useState(initialHolidays);
  const [year, setYear] = useState(initialYear);
  const [pending, setPending] = useState(initialPending);
  const [banner, setBanner] = useState<Banner>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeActionId, setActiveActionId] = useState<string | null>(null);

  const [type, setType] = useState<LeaveType>("CASUAL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"type" | "startDate" | "endDate" | "reason", string>>
  >({});

  const previewDays = useMemo(
    () => (startDate && endDate ? countLeaveDays(startDate, endDate) : 0),
    [startDate, endDate]
  );

  const selectedBalance = balances.find((item) => item.type === type);

  async function refreshAll(targetYear = year) {
    const [leaveRes, holidayRes, reviewRes] = await Promise.all([
      fetch("/api/leaves", { cache: "no-store" }),
      fetch(`/api/holidays?year=${targetYear}`, { cache: "no-store" }),
      canReview ? fetch("/api/leaves/review", { cache: "no-store" }) : null,
    ]);

    if (leaveRes.ok) {
      const data = (await leaveRes.json()) as {
        balances: LeaveBalanceItem[];
        requests: LeaveRequest[];
      };
      setBalances(data.balances);
      setRequests(data.requests);
    }
    if (holidayRes.ok) {
      const data = (await holidayRes.json()) as { holidays: Holiday[]; year: number };
      setHolidays(data.holidays);
      setYear(data.year);
    }
    if (reviewRes && reviewRes.ok) {
      const data = (await reviewRes.json()) as { pending: LeaveRequest[] };
      setPending(data.pending);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner(null);
    setFieldErrors({});

    const nextErrors: typeof fieldErrors = {};
    if (!startDate) nextErrors.startDate = "Start date is required.";
    if (!endDate) nextErrors.endDate = "End date is required.";
    if (!reason.trim()) nextErrors.reason = "Reason is required.";
    if (startDate && endDate && countLeaveDays(startDate, endDate) <= 0) {
      nextErrors.endDate = "Select at least one weekday.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, startDate, endDate, reason }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: typeof fieldErrors;
      };

      if (!response.ok) {
        if (payload.fieldErrors) setFieldErrors(payload.fieldErrors);
        setBanner({ kind: "error", message: payload.error ?? "Unable to submit request." });
        return;
      }

      setBanner({ kind: "success", message: "Request submitted. It is now pending approval." });
      setReason("");
      setStartDate("");
      setEndDate("");
      await refreshAll();
    } catch {
      setBanner({ kind: "error", message: "Network error while submitting the request." });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCancel(id: string) {
    setBanner(null);
    setActiveActionId(id);
    try {
      const response = await fetch(`/api/leaves/${id}`, { method: "PATCH" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setBanner({ kind: "error", message: payload.error ?? "Unable to cancel request." });
        return;
      }
      setBanner({ kind: "success", message: "Request cancelled." });
      await refreshAll();
    } catch {
      setBanner({ kind: "error", message: "Network error while cancelling the request." });
    } finally {
      setActiveActionId(null);
    }
  }

  async function handleReview(id: string, status: "APPROVED" | "REJECTED") {
    setBanner(null);
    setActiveActionId(id);
    try {
      const response = await fetch("/api/leaves/review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setBanner({ kind: "error", message: payload.error ?? "Unable to update request." });
        return;
      }
      setBanner({
        kind: "success",
        message: `Request ${status === "APPROVED" ? "approved" : "rejected"}.`,
      });
      await refreshAll();
    } catch {
      setBanner({ kind: "error", message: "Network error while updating the request." });
    } finally {
      setActiveActionId(null);
    }
  }

  async function changeYear(nextYear: number) {
    setYear(nextYear);
    await refreshAll(nextYear);
  }

  const pendingCount = requests.filter((r) => r.status === "PENDING").length;
  const approvedCount = requests.filter((r) => r.status === "APPROVED").length;

  return (
    <div className="space-y-6">
      {banner && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            banner.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {banner.message}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pending</p>
          <p className="mt-2 text-3xl font-bold text-amber-600">{pendingCount}</p>
          <p className="mt-1 text-xs text-slate-500">Awaiting approval</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Approved</p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">{approvedCount}</p>
          <p className="mt-1 text-xs text-slate-500">Requests approved</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Signed in as</p>
          <p className="mt-2 truncate text-lg font-semibold text-slate-900">{employeeName}</p>
          <p className="mt-1 text-xs text-slate-500">Leave &amp; attendance workspace</p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">Leave Balance</h2>
          <p className="text-xs text-slate-500">Your available balance for this year (includes pending requests).</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {balances.map((item) => {
            const usedPct = item.total > 0 ? ((item.used + item.pending) / item.total) * 100 : 0;
            return (
              <div key={item.type} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                  <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                    {item.total}d
                  </span>
                </div>
                <p className="mt-3 text-2xl font-bold text-indigo-600">
                  {item.remaining}
                  <span className="ml-1 text-sm font-medium text-slate-500">left</span>
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{ width: `${Math.min(100, usedPct)}%` }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-slate-500">
                  <span>Used {item.used}</span>
                  <span>Pending {item.pending}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-2">
          <div className="mb-5 border-b border-slate-100 pb-4">
            <h2 className="text-lg font-semibold text-slate-900">Apply for Leave</h2>
            <p className="text-xs text-slate-500">Submit a leave, comp-off, or work-from-home request.</p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="leave-type" className="mb-1.5 block text-sm font-medium text-slate-700">
                Request type
              </label>
              <select
                id="leave-type"
                value={type}
                onChange={(e) => setType(e.target.value as LeaveType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
              >
                {LEAVE_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                {LEAVE_TYPES.find((o) => o.value === type)?.description}
                {selectedBalance ? ` Remaining: ${selectedBalance.remaining} day(s).` : ""}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="leave-start" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Start date <span className="text-rose-600">*</span>
                </label>
                <input
                  id="leave-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setFieldErrors((p) => ({ ...p, startDate: undefined }));
                  }}
                  className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:ring-3 ${
                    fieldErrors.startDate
                      ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                      : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
                  }`}
                />
                {fieldErrors.startDate && <p className="mt-1.5 text-xs font-medium text-rose-600">{fieldErrors.startDate}</p>}
              </div>
              <div>
                <label htmlFor="leave-end" className="mb-1.5 block text-sm font-medium text-slate-700">
                  End date <span className="text-rose-600">*</span>
                </label>
                <input
                  id="leave-end"
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setFieldErrors((p) => ({ ...p, endDate: undefined }));
                  }}
                  className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:ring-3 ${
                    fieldErrors.endDate
                      ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                      : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
                  }`}
                />
                {fieldErrors.endDate && <p className="mt-1.5 text-xs font-medium text-rose-600">{fieldErrors.endDate}</p>}
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Working days: <span className="font-semibold text-slate-700">{previewDays}</span> (weekends excluded)
            </p>

            <div>
              <label htmlFor="leave-reason" className="mb-1.5 block text-sm font-medium text-slate-700">
                Reason <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="leave-reason"
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setFieldErrors((p) => ({ ...p, reason: undefined }));
                }}
                placeholder="Briefly explain the reason for this request..."
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:ring-3 ${
                  fieldErrors.reason
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
                    : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
                }`}
              />
              {fieldErrors.reason && <p className="mt-1.5 text-xs font-medium text-rose-600">{fieldErrors.reason}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-3 focus:ring-indigo-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Submitting..." : "Submit Request"}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-3">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Holiday Calendar</h2>
              <p className="text-xs text-slate-500">Company holidays for {year}.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void changeYear(year - 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ← {year - 1}
              </button>
              <span className="min-w-14 text-center text-sm font-semibold text-slate-900">{year}</span>
              <button
                type="button"
                onClick={() => void changeYear(year + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {year + 1} →
              </button>
            </div>
          </div>

          {holidays.length === 0 ? (
            <p className="text-sm text-slate-500">No holidays configured for {year}.</p>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-white text-xs uppercase tracking-wider text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="py-2 pr-4 font-semibold">Date</th>
                    <th className="py-2 pr-4 font-semibold">Holiday</th>
                    <th className="py-2 font-semibold">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {holidays.map((holiday) => {
                    const d = new Date(holiday.date);
                    const isPast = d < new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
                    return (
                      <tr key={holiday.id} className={isPast ? "text-slate-400" : "text-slate-700"}>
                        <td className="whitespace-nowrap py-3 pr-4 font-medium">
                          {formatLeaveDate(holiday.date)}
                          <span className="ml-2 text-xs font-normal text-slate-400">
                            {d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
                          </span>
                        </td>
                        <td className="py-3 pr-4">{holiday.name}</td>
                        <td className="py-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${
                            holiday.type === "Optional Holiday"
                              ? "bg-violet-50 text-violet-700 ring-violet-200"
                              : "bg-sky-50 text-sky-700 ring-sky-200"
                          }`}>
                            {holiday.type}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">My Requests &amp; Approval Tracking</h2>
          <p className="text-xs text-slate-500">Track the status of your leave, comp-off, and WFH requests.</p>
        </div>

        {requests.length === 0 ? (
          <p className="text-sm text-slate-500">No requests yet. Submit your first request above.</p>
        ) : (
          <div className="overflow-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2 pr-4 font-semibold">Type</th>
                  <th className="py-2 pr-4 font-semibold">Dates</th>
                  <th className="py-2 pr-4 font-semibold">Days</th>
                  <th className="py-2 pr-4 font-semibold">Reason</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((request) => (
                  <tr key={request.id} className="text-slate-700">
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {LEAVE_TYPES.find((t) => t.value === request.type)?.label ?? request.type}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      {formatLeaveDate(request.startDate)}
                      <span className="mx-1 text-slate-400">→</span>
                      {formatLeaveDate(request.endDate)}
                    </td>
                    <td className="py-3 pr-4">{request.days}</td>
                    <td className="max-w-[260px] truncate py-3 pr-4" title={request.reason}>
                      {request.reason}
                      {request.reviewerNote ? (
                        <span className="block truncate text-xs text-slate-500">Note: {request.reviewerNote}</span>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={request.status} />
                      {request.reviewedBy && (
                        <span className="mt-1 block text-[11px] text-slate-500">by {request.reviewedBy}</span>
                      )}
                    </td>
                    <td className="py-3">
                      {request.status === "PENDING" ? (
                        <button
                          type="button"
                          disabled={activeActionId === request.id}
                          onClick={() => void handleCancel(request.id)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {activeActionId === request.id ? "..." : "Cancel"}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {canReview && (
        <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
          <div className="mb-5 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">Approval Queue</h2>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                {pending.length} pending
              </span>
            </div>
            <p className="text-xs text-slate-500">Review pending leave, comp-off, and WFH requests from employees.</p>
          </div>

          {pending.length === 0 ? (
            <p className="text-sm text-slate-500">No pending requests to review.</p>
          ) : (
            <div className="overflow-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="py-2 pr-4 font-semibold">Employee</th>
                    <th className="py-2 pr-4 font-semibold">Type</th>
                    <th className="py-2 pr-4 font-semibold">Dates</th>
                    <th className="py-2 pr-4 font-semibold">Reason</th>
                    <th className="py-2 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pending.map((request) => (
                    <tr key={request.id} className="text-slate-700">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-900">{request.employeeName}</p>
                        <p className="text-xs text-slate-500">{request.employeeCode}</p>
                      </td>
                      <td className="py-3 pr-4">
                        {LEAVE_TYPES.find((t) => t.value === request.type)?.label ?? request.type}
                        <span className="ml-1 text-xs text-slate-500">({request.days}d)</span>
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4">
                        {formatLeaveDate(request.startDate)}
                        <span className="mx-1 text-slate-400">→</span>
                        {formatLeaveDate(request.endDate)}
                      </td>
                      <td className="max-w-[240px] truncate py-3 pr-4" title={request.reason}>{request.reason}</td>
                      <td className="py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={activeActionId === request.id}
                            onClick={() => void handleReview(request.id, "APPROVED")}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={activeActionId === request.id}
                            onClick={() => void handleReview(request.id, "REJECTED")}
                            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
