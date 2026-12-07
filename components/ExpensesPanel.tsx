"use client";

import { useState } from "react";
import type { ClaimDTO, TravelDTO } from "@/lib/expenses-store";

type Banner = { kind: "success" | "error"; message: string } | null;
const categories = ["Meals", "Lodging", "Transport", "Fuel", "Office Supplies", "Other"];

function money(n: number) { return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n); }
function fmtDate(v: string) { return new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }); }

export default function ExpensesPanel({ initialTravel, initialClaims }: { initialTravel: TravelDTO[]; initialClaims: ClaimDTO[] }) {
  const [travel, setTravel] = useState(initialTravel);
  const [claims, setClaims] = useState(initialClaims);
  const [banner, setBanner] = useState<Banner>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [tDest, setTDest] = useState(""); const [tPurpose, setTPurpose] = useState(""); const [tStart, setTStart] = useState(""); const [tEnd, setTEnd] = useState(""); const [tCost, setTCost] = useState("");

  const [cCategory, setCCategory] = useState("Meals"); const [cAmount, setCAmount] = useState(""); const [cDesc, setCDesc] = useState(""); const [cTravel, setCTravel] = useState(""); const [receiptName, setReceiptName] = useState(""); const [receiptDataUrl, setReceiptDataUrl] = useState<string | null>(null);

  async function refresh() {
    const [t, c] = await Promise.all([fetch("/api/expenses/travel", { cache: "no-store" }), fetch("/api/expenses/claims", { cache: "no-store" })]);
    if (t.ok) setTravel((await t.json()).requests);
    if (c.ok) setClaims((await c.json()).claims);
  }

  async function submitTravel(e: React.FormEvent) {
    e.preventDefault(); setBusy("travel"); setBanner(null);
    try {
      const res = await fetch("/api/expenses/travel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ destination: tDest, purpose: tPurpose, startDate: tStart, endDate: tEnd, estimatedCost: Number(tCost) }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setBanner({ kind: "error", message: data.error ?? "Failed to submit travel request." }); return; }
      setBanner({ kind: "success", message: "Travel requisition submitted." });
      setTDest(""); setTPurpose(""); setTStart(""); setTEnd(""); setTCost(""); await refresh();
    } catch { setBanner({ kind: "error", message: "Network error." }); } finally { setBusy(null); }
  }

  async function onReceipt(file: File | null) {
    if (!file) { setReceiptName(""); setReceiptDataUrl(null); return; }
    setReceiptName(file.name);
    const reader = new FileReader();
    reader.onload = () => setReceiptDataUrl(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  }

  async function submitClaim(e: React.FormEvent) {
    e.preventDefault(); setBusy("claim"); setBanner(null);
    try {
      const res = await fetch("/api/expenses/claims", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category: cCategory, amount: Number(cAmount), description: cDesc, travelRequestId: cTravel || undefined, receiptName, receiptDataUrl }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setBanner({ kind: "error", message: data.error ?? "Failed to submit claim." }); return; }
      const flags = data.policy?.flags?.length ? ` Policy flags: ${data.policy.flags.join(" ")}` : " Passed policy checks.";
      setBanner({ kind: data.policy?.flags?.length ? "error" : "success", message: `Claim submitted.${flags}` });
      setCAmount(""); setCDesc(""); setCTravel(""); setReceiptName(""); setReceiptDataUrl(""); await refresh();
    } catch { setBanner({ kind: "error", message: "Network error." }); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-6">
      {banner && <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${banner.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{banner.message}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Travel Requisition</h2>
          <p className="mt-1 text-xs text-slate-500">Submit a travel request for approval before booking.</p>
          <form onSubmit={submitTravel} className="mt-4 space-y-3">
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Destination</span><input value={tDest} onChange={(e) => setTDest(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" required /></label>
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Purpose</span><input value={tPurpose} onChange={(e) => setTPurpose(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" required /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Start date</span><input type="date" value={tStart} onChange={(e) => setTStart(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" required /></label>
              <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">End date</span><input type="date" value={tEnd} onChange={(e) => setTEnd(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" required /></label>
            </div>
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Estimated cost (INR)</span><input type="number" min="0" value={tCost} onChange={(e) => setTCost(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" required /></label>
            <button type="submit" disabled={busy === "travel"} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy === "travel" ? "Submitting..." : "Submit travel request"}</button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Reimbursement Claim</h2>
          <p className="mt-1 text-xs text-slate-500">Upload receipt and submit claim. Policy checks run automatically.</p>
          <form onSubmit={submitClaim} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Category</span>
                <select value={cCategory} onChange={(e) => setCCategory(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm">{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>
              </label>
              <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Amount (INR)</span><input type="number" min="1" value={cAmount} onChange={(e) => setCAmount(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" required /></label>
            </div>
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Related travel request (optional)</span>
              <select value={cTravel} onChange={(e) => setCTravel(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"><option value="">None</option>{travel.map((t) => <option key={t.id} value={t.id}>{t.destination} ({fmtDate(t.startDate)})</option>)}</select>
            </label>
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Description</span><input value={cDesc} onChange={(e) => setCDesc(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" required /></label>
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Receipt upload</span><input type="file" accept="image/*,.pdf" onChange={(e) => void onReceipt(e.target.files?.[0] ?? null)} className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700" />{receiptName && <p className="mt-1 text-xs text-slate-500">Selected: {receiptName}</p>}</label>
            <p className="text-xs text-slate-500">Policy: receipt required above INR 500; category limits apply (Meals 1500, Lodging 8000, Transport 5000, etc.).</p>
            <button type="submit" disabled={busy === "claim"} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy === "claim" ? "Submitting..." : "Submit claim"}</button>
          </form>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Travel Requests</h2>
        <div className="mt-4 overflow-auto">
          <table className="w-full min-w-[680px] text-left text-sm"><thead className="text-xs uppercase tracking-wider text-slate-500"><tr className="border-b border-slate-200"><th className="py-2 pr-4 font-semibold">Destination</th><th className="py-2 pr-4 font-semibold">Dates</th><th className="py-2 pr-4 font-semibold">Purpose</th><th className="py-2 pr-4 font-semibold">Est. cost</th><th className="py-2 font-semibold">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{travel.length === 0 ? <tr><td colSpan={5} className="py-4 text-slate-500">No travel requests.</td></tr> : travel.map((t) => (<tr key={t.id}><td className="py-3 pr-4 font-medium text-slate-900">{t.destination}</td><td className="py-3 pr-4">{fmtDate(t.startDate)} - {fmtDate(t.endDate)}</td><td className="py-3 pr-4">{t.purpose}</td><td className="py-3 pr-4">{money(t.estimatedCost)}</td><td className="py-3"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">{t.status}</span></td></tr>))}</tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Reimbursement Claims</h2>
        <div className="mt-4 overflow-auto">
          <table className="w-full min-w-[760px] text-left text-sm"><thead className="text-xs uppercase tracking-wider text-slate-500"><tr className="border-b border-slate-200"><th className="py-2 pr-4 font-semibold">Category</th><th className="py-2 pr-4 font-semibold">Amount</th><th className="py-2 pr-4 font-semibold">Description</th><th className="py-2 pr-4 font-semibold">Policy</th><th className="py-2 font-semibold">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{claims.length === 0 ? <tr><td colSpan={5} className="py-4 text-slate-500">No claims.</td></tr> : claims.map((c) => (<tr key={c.id}><td className="py-3 pr-4 font-medium text-slate-900">{c.category}{c.receiptName && <span className="block text-xs font-normal text-slate-500">Receipt: {c.receiptName}</span>}</td><td className="py-3 pr-4">{money(c.amount)}</td><td className="py-3 pr-4">{c.description}</td><td className="py-3 pr-4">{c.policyFlags.length ? <span className="text-xs text-amber-700">{c.policyFlags.join(" ")}</span> : <span className="text-xs text-emerald-700">Within policy</span>}</td><td className="py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${c.status === "APPROVED" || c.status === "PAID" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : c.status === "REJECTED" ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>{c.status}</span></td></tr>))}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
