"use client";

import { useState } from "react";

type Goal = { id: string; title: string; description: string; type: string; metric: string; targetValue: number | null; currentValue: number; progress: number; status: string; cycle: string };
type Feedback = { id: string; fromName: string; toName: string; type: string; message: string; rating: number | null; createdAt: string };
type Appraisal = { id: string; employeeName: string; cycle: string; type: string; selfRating: number | null; managerRating: number | null; selfComments: string; managerComments: string; peerReviews: string[]; status: string; reviewerName: string | null };
type Person = { id: string; name: string; employeeId: string; department: string | null };

type Banner = { kind: "success" | "error"; message: string } | null;
const statusColors: Record<string, string> = { "On Track": "bg-emerald-50 text-emerald-700 ring-emerald-200", "At Risk": "bg-amber-50 text-amber-800 ring-amber-200", "Behind": "bg-rose-50 text-rose-700 ring-rose-200", Completed: "bg-indigo-50 text-indigo-700 ring-indigo-200" };

export default function PerformancePanel({ initialGoals, initialFeedback, initialAppraisals, initialTeam, canReview, people }: { initialGoals: Goal[]; initialFeedback: Feedback[]; initialAppraisals: Appraisal[]; initialTeam: Appraisal[]; canReview: boolean; people: Person[] }) {
  const [goals, setGoals] = useState(initialGoals);
  const [feedback, setFeedback] = useState(initialFeedback);
  const [appraisals, setAppraisals] = useState(initialAppraisals);
  const [team, setTeam] = useState(initialTeam);
  const [banner, setBanner] = useState<Banner>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [gTitle, setGTitle] = useState(""); const [gType, setGType] = useState("OKR"); const [gMetric, setGMetric] = useState(""); const [gTarget, setGTarget] = useState(""); const [gCurrent, setGCurrent] = useState("0"); const [gCycle] = useState("2026");

  const [fTo, setFTo] = useState(people[0]?.id ?? ""); const [fType, setFType] = useState("continuous"); const [fRating, setFRating] = useState("4"); const [fMsg, setFMsg] = useState("");

  const [aCycle, setACycle] = useState("2026 H1"); const [aType, setAType] = useState("annual"); const [aRating, setARating] = useState("4"); const [aComments, setAComments] = useState("");

  async function refresh() {
    const [g, f, a] = await Promise.all([fetch("/api/performance/goals", { cache: "no-store" }), fetch("/api/performance/feedback", { cache: "no-store" }), fetch("/api/performance/appraisals", { cache: "no-store" })]);
    if (g.ok) setGoals((await g.json()).goals);
    if (f.ok) { const d = await f.json(); setFeedback(d.feedback); }
    if (a.ok) { const d = await a.json(); setAppraisals(d.appraisals); setTeam(d.team ?? []); }
  }

  async function addGoal(e: React.FormEvent) {
    e.preventDefault(); setBusy("goal"); setBanner(null);
    try { const r = await fetch("/api/performance/goals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: gTitle, type: gType, metric: gMetric, targetValue: gTarget, currentValue: Number(gCurrent), cycle: gCycle, status: "On Track" }) }); const d = await r.json().catch(() => ({})); if (!r.ok) { setBanner({ kind: "error", message: d.error ?? "Failed to create goal." }); return; } setGTitle(""); setGMetric(""); setGTarget(""); setGCurrent("0"); setBanner({ kind: "success", message: "Goal created." }); await refresh(); } catch { setBanner({ kind: "error", message: "Network error." }); } finally { setBusy(null); }
  }

  async function nudgeGoal(g: Goal, delta: number) {
    setBusy(g.id);
    try { await fetch("/api/performance/goals", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: g.id, currentValue: Math.max(0, g.currentValue + delta), targetValue: g.targetValue, status: g.status }) }); await refresh(); } finally { setBusy(null); }
  }

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault(); setBusy("feedback"); setBanner(null);
    try { const r = await fetch("/api/performance/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ toEmployeeId: fTo, type: fType, rating: Number(fRating), message: fMsg }) }); const d = await r.json().catch(() => ({})); if (!r.ok) { setBanner({ kind: "error", message: d.error ?? "Failed to send feedback." }); return; } setFMsg(""); setBanner({ kind: "success", message: "Feedback shared." }); await refresh(); } catch { setBanner({ kind: "error", message: "Network error." }); } finally { setBusy(null); }
  }

  async function submitAppraisal(e: React.FormEvent) {
    e.preventDefault(); setBusy("appraisal"); setBanner(null);
    try { const r = await fetch("/api/performance/appraisals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cycle: aCycle, type: aType, selfRating: Number(aRating), selfComments: aComments }) }); const d = await r.json().catch(() => ({})); if (!r.ok) { setBanner({ kind: "error", message: d.error ?? "Failed to submit appraisal." }); return; } setAComments(""); setBanner({ kind: "success", message: "Self-appraisal submitted." }); await refresh(); } catch { setBanner({ kind: "error", message: "Network error." }); } finally { setBusy(null); }
  }

  async function review(id: string, status: string) {
    setBusy(id);
    try { await fetch("/api/performance/appraisals", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status, managerRating: 4, managerComments: status === "Reviewed" ? "Reviewed by manager." : "Needs follow-up." }) }); await refresh(); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-6">
      {banner && <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${banner.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{banner.message}</div>}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><h2 className="text-lg font-semibold text-slate-900">OKRs & KPIs</h2><p className="mt-1 text-xs text-slate-500">Set goals, track progress, and keep outcomes visible.</p></div>
        </div>
        <form onSubmit={addGoal} className="mt-4 grid gap-3 md:grid-cols-6">
          <input value={gTitle} onChange={(e) => setGTitle(e.target.value)} placeholder="Goal title" className="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-2" required />
          <select value={gType} onChange={(e) => setGType(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option>OKR</option><option>KPI</option></select>
          <input value={gMetric} onChange={(e) => setGMetric(e.target.value)} placeholder="Metric (e.g. tickets)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input value={gTarget} onChange={(e) => setGTarget(e.target.value)} placeholder="Target" type="number" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <button disabled={busy === "goal"} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy === "goal" ? "Adding..." : "Add goal"}</button>
        </form>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {goals.length === 0 ? <p className="text-sm text-slate-500">No goals yet.</p> : goals.map((g) => (
            <div key={g.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-sm font-semibold text-slate-900">{g.title}</p><p className="text-xs text-slate-500">{g.type} Â· {g.cycle}{g.metric ? ` Â· ${g.metric}` : ""}</p></div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${statusColors[g.status] ?? "bg-slate-100 text-slate-700 ring-slate-200"}`}>{g.status}</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{ width: `${g.progress}%` }} /></div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-600"><span>{g.currentValue}{g.targetValue != null ? ` / ${g.targetValue}` : ""} ({g.progress}%)</span><div className="flex gap-2"><button onClick={() => void nudgeGoal(g, 1)} disabled={busy === g.id} className="rounded-md border border-slate-300 px-2 py-1 hover:bg-slate-50">+1</button><button onClick={() => void nudgeGoal(g, 5)} disabled={busy === g.id} className="rounded-md border border-slate-300 px-2 py-1 hover:bg-slate-50">+5</button></div></div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Continuous Feedback</h2>
          <p className="mt-1 text-xs text-slate-500">Share peer/manager feedback anytime.</p>
          <form onSubmit={submitFeedback} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <select value={fTo} onChange={(e) => setFTo(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" required><option value="">Select colleague</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.employeeId})</option>)}</select>
              <select value={fType} onChange={(e) => setFType(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="continuous">Continuous</option><option value="peer">Peer review</option><option value="manager">Manager review</option></select>
            </div>
            <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
              <select value={fRating} onChange={(e) => setFRating(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="5">5 - Excellent</option><option value="4">4 - Good</option><option value="3">3 - Fair</option><option value="2">2 - Needs work</option><option value="1">1 - Poor</option></select>
              <input value={fMsg} onChange={(e) => setFMsg(e.target.value)} placeholder="Write feedback..." className="rounded-xl border border-slate-300 px-3 py-2 text-sm" required />
            </div>
            <button disabled={busy === "feedback"} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy === "feedback" ? "Sending..." : "Share feedback"}</button>
          </form>
          <div className="mt-4 space-y-3 max-h-72 overflow-auto">
            {feedback.length === 0 ? <p className="text-sm text-slate-500">No feedback yet.</p> : feedback.map((f) => (
              <div key={f.id} className="rounded-xl border border-slate-200 p-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-slate-900">{f.fromName} â†’ {f.toName}</p><span className="text-xs text-slate-500">{f.type}{f.rating ? ` Â· ${f.rating}/5` : ""}</span></div><p className="mt-1 text-sm text-slate-600">{f.message}</p></div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Self Appraisal</h2>
          <p className="mt-1 text-xs text-slate-500">Submit mid-year/annual self appraisal for manager review.</p>
          <form onSubmit={submitAppraisal} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input value={aCycle} onChange={(e) => setACycle(e.target.value)} placeholder="Cycle (e.g. 2026 H1)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <select value={aType} onChange={(e) => setAType(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="mid-year">Mid-year</option><option value="annual">Annual</option></select>
              <select value={aRating} onChange={(e) => setARating(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="5">Self rating 5</option><option value="4">Self rating 4</option><option value="3">Self rating 3</option><option value="2">Self rating 2</option><option value="1">Self rating 1</option></select>
            </div>
            <textarea value={aComments} onChange={(e) => setAComments(e.target.value)} placeholder="Summarize achievements, challenges, and goals..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" rows={4} />
            <button disabled={busy === "appraisal"} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy === "appraisal" ? "Submitting..." : "Submit self appraisal"}</button>
          </form>
          <div className="mt-4 space-y-3">
            {appraisals.length === 0 ? <p className="text-sm text-slate-500">No appraisals submitted yet.</p> : appraisals.map((a) => (
              <div key={a.id} className="rounded-xl border border-slate-200 p-3 text-sm"><div className="flex justify-between gap-2"><p className="font-medium text-slate-900">{a.cycle} Â· {a.type}</p><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700 ring-1 ring-slate-200">{a.status}</span></div><p className="mt-1 text-slate-600">Self: {a.selfRating ?? "â€”"}/5 {a.managerRating ? `Â· Manager: ${a.managerRating}/5` : ""}</p>{a.managerComments && <p className="mt-1 text-xs text-slate-500">Manager: {a.managerComments}</p>}</div>
            ))}
          </div>
        </section>
      </div>

      {canReview && (
        <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Manager Review Queue</h2>
          <p className="mt-1 text-xs text-slate-500">Review team appraisals (demo: enabled for configured admins).</p>
          <div className="mt-4 space-y-3">
            {team.length === 0 ? <p className="text-sm text-slate-500">No team appraisals.</p> : team.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                <div><p className="text-sm font-medium text-slate-900">{a.employeeName} Â· {a.cycle} ({a.type})</p><p className="text-xs text-slate-500">Self {a.selfRating ?? "â€”"}/5 Â· {a.status}{a.selfComments ? ` Â· ${a.selfComments}` : ""}</p></div>
                <button disabled={busy === a.id} onClick={() => void review(a.id, "Reviewed")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">Mark reviewed</button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

