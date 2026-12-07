"use client";

import { useState } from "react";
import type { TicketDTO } from "@/lib/helpdesk-store";

type Banner = { kind: "success" | "error"; message: string } | null;
const CATEGORIES = ["HR", "IT", "Finance"] as const;
const PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
const STATUSES = ["Open", "In Progress", "Resolved", "Closed"] as const;

function statusClass(status: string) {
  switch (status) {
    case "Resolved":
    case "Closed":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "In Progress":
      return "bg-blue-50 text-blue-700 ring-blue-200";
    default:
      return "bg-amber-50 text-amber-800 ring-amber-200";
  }
}

export default function HelpdeskPanel({ initialTickets, initialAll, canManage }: { initialTickets: TicketDTO[]; initialAll: TicketDTO[]; canManage: boolean }) {
  const [tickets, setTickets] = useState(initialTickets);
  const [allTickets, setAllTickets] = useState(initialAll);
  const [banner, setBanner] = useState<Banner>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("HR");
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>("Medium");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  async function refresh() {
    const res = await fetch("/api/tickets", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setTickets(d.tickets);
      setAllTickets(d.allTickets ?? []);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy("create");
    setBanner(null);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, priority, subject, description }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({ kind: "error", message: data.error ?? "Failed to create ticket." });
        return;
      }
      setSubject("");
      setDescription("");
      setPriority("Medium");
      setBanner({ kind: "success", message: "Ticket submitted." });
      await refresh();
    } catch {
      setBanner({ kind: "error", message: "Network error." });
    } finally {
      setBusy(null);
    }
  }

  async function updateTicket(id: string, status: string) {
    setBusy(id);
    setBanner(null);
    try {
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, assignee: "HR Desk", resolution: status === "Resolved" ? "Resolved by support team." : undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({ kind: "error", message: data.error ?? "Failed to update ticket." });
        return;
      }
      setBanner({ kind: "success", message: `Ticket marked as ${status.toLowerCase()}.` });
      await refresh();
    } catch {
      setBanner({ kind: "error", message: "Network error." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {banner && (
        <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${banner.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
          {banner.message}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Open / In Progress</p><p className="mt-2 text-3xl font-bold text-amber-600">{tickets.filter((t) => t.status === "Open" || t.status === "In Progress").length}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Resolved</p><p className="mt-2 text-3xl font-bold text-emerald-600">{tickets.filter((t) => t.status === "Resolved" || t.status === "Closed").length}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Tickets</p><p className="mt-2 text-3xl font-bold text-slate-900">{tickets.length}</p></div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Raise a Ticket</h2>
          <p className="mt-1 text-xs text-slate-500">HR, IT, and Finance support requests.</p>
          <form onSubmit={submit} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Category</span>
                <select value={category} onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number])} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Priority</span>
                <select value={priority} onChange={(e) => setPriority(e.target.value as (typeof PRIORITIES)[number])} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm">
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Subject</span>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" placeholder="Short summary of the issue" required />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Description</span>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" placeholder="Describe the issue or request..." required />
            </label>
            <button type="submit" disabled={busy === "create"} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
              {busy === "create" ? "Submitting..." : "Submit ticket"}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">My Tickets</h2>
          <p className="mt-1 text-xs text-slate-500">Track your support requests.</p>
          <div className="mt-4 space-y-3 max-h-[420px] overflow-auto">
            {tickets.length === 0 ? <p className="text-sm text-slate-500">No tickets yet.</p> : tickets.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{t.subject}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{t.category} · {t.priority} priority</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${statusClass(t.status)}`}>{t.status}</span>
                </div>
                <p className="mt-2 text-sm text-slate-600">{t.description}</p>
                {t.resolution && <p className="mt-2 text-xs text-emerald-700">Resolution: {t.resolution}</p>}
              </div>
            ))}
          </div>
        </section>
      </div>

      {canManage && (
        <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Ticket Management Queue</h2>
          <p className="mt-1 text-xs text-slate-500">Manage HR, IT, and Finance tickets across employees.</p>
          <div className="mt-4 overflow-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-slate-500">
                <tr className="border-b border-slate-200"><th className="py-2 pr-4 font-semibold">Employee</th><th className="py-2 pr-4 font-semibold">Category</th><th className="py-2 pr-4 font-semibold">Subject</th><th className="py-2 pr-4 font-semibold">Priority</th><th className="py-2 pr-4 font-semibold">Status</th><th className="py-2 font-semibold">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allTickets.length === 0 ? <tr><td colSpan={6} className="py-4 text-slate-500">No tickets.</td></tr> : allTickets.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 pr-4"><p className="font-medium text-slate-900">{t.employeeName}</p><p className="text-xs text-slate-500">{t.employeeCode}</p></td>
                    <td className="py-3 pr-4">{t.category}</td>
                    <td className="py-3 pr-4"><p className="font-medium text-slate-900">{t.subject}</p><p className="max-w-[280px] truncate text-xs text-slate-500">{t.description}</p></td>
                    <td className="py-3 pr-4">{t.priority}</td>
                    <td className="py-3 pr-4"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${statusClass(t.status)}`}>{t.status}</span></td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        {STATUSES.filter((s) => s !== t.status).slice(0, 2).map((s) => (
                          <button key={s} disabled={busy === t.id} onClick={() => void updateTicket(t.id, s)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">{s}</button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
