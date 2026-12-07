"use client";

import { useState } from "react";

type Recognition = { id: string; fromName: string; toName: string; badge: string; message: string; createdAt: string };
type Person = { id: string; name: string; employeeId: string };
type Survey = { id: string; title: string; description: string | null; type: string; options: string[]; isActive: boolean };
type MyResponse = { surveyId: string; answer: string };
type SurveyStats = { total: number; counts: Record<string, number>; enps: number | null };
type Banner = { kind: "success" | "error"; message: string } | null;

export default function EngagementPanel({ initialRecognitions, people, badges, surveys, myResponses, stats }: { initialRecognitions: Recognition[]; people: Person[]; badges: string[]; surveys: Survey[]; myResponses: MyResponse[]; stats: Record<string, SurveyStats> }) {
  const [recognitions, setRecognitions] = useState(initialRecognitions);
  const [responses, setResponses] = useState<Record<string, string>>(() => Object.fromEntries(myResponses.map((r) => [r.surveyId, r.answer])));
  const [statMap, setStatMap] = useState(stats);
  const [banner, setBanner] = useState<Banner>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [to, setTo] = useState(people[0]?.id ?? "");
  const [badge, setBadge] = useState(badges[0] ?? "Star Performer");
  const [message, setMessage] = useState("");

  async function refresh() {
    const [rRes, sRes] = await Promise.all([fetch("/api/engagement/recognitions", { cache: "no-store" }), fetch("/api/engagement/surveys", { cache: "no-store" })]);
    if (rRes.ok) { const d = await rRes.json(); setRecognitions(d.recognitions); }
    if (sRes.ok) { const d = await sRes.json(); setStatMap(d.stats); setResponses(Object.fromEntries((d.myResponses as MyResponse[]).map((r) => [r.surveyId, r.answer]))); }
  }

  async function sendRecognition(e: React.FormEvent) {
    e.preventDefault(); setBusy("rec"); setBanner(null);
    try { const r = await fetch("/api/engagement/recognitions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ toEmployeeId: to, badge, message }) }); const d = await r.json().catch(() => ({})); if (!r.ok) { setBanner({ kind: "error", message: d.error ?? "Failed to send recognition." }); return; } setMessage(""); setBanner({ kind: "success", message: "Recognition sent." }); await refresh(); } catch { setBanner({ kind: "error", message: "Network error." }); } finally { setBusy(null); }
  }

  async function submitSurvey(surveyId: string) {
    const answer = responses[surveyId]; if (!answer) { setBanner({ kind: "error", message: "Select an answer first." }); return; }
    setBusy(surveyId); setBanner(null);
    try { const r = await fetch("/api/engagement/surveys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ surveyId, answer }) }); const d = await r.json().catch(() => ({})); if (!r.ok) { setBanner({ kind: "error", message: d.error ?? "Failed to submit." }); return; } setBanner({ kind: "success", message: "Response saved." }); await refresh(); } catch { setBanner({ kind: "error", message: "Network error." }); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-6">
      {banner && <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${banner.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{banner.message}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Recognition & Rewards</h2>
          <p className="mt-1 text-xs text-slate-500">Celebrate colleagues with badges and messages.</p>
          <form onSubmit={sendRecognition} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <select value={to} onChange={(e) => setTo(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" required>
                <option value="">Select colleague</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.employeeId})</option>)}
              </select>
              <select value={badge} onChange={(e) => setBadge(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {badges.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write a recognition message..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" required />
            <button disabled={busy === "rec"} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy === "rec" ? "Sending..." : "Send recognition"}</button>
          </form>

          <div className="mt-5 space-y-3 max-h-80 overflow-auto">
            {recognitions.length === 0 ? <p className="text-sm text-slate-500">No recognitions yet.</p> : recognitions.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">🏅 {r.badge}</span>
                  <p className="text-sm font-medium text-slate-900">{r.fromName} → {r.toName}</p>
                </div>
                <p className="mt-1 text-sm text-slate-600">{r.message}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Surveys, Polls & e-NPS</h2>
          <p className="mt-1 text-xs text-slate-500">Share your voice and see team pulse.</p>
          <div className="mt-4 space-y-4">
            {surveys.map((s) => {
              const st = statMap[s.id];
              return (
                <div key={s.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{s.title}</p>
                      {s.description && <p className="mt-1 text-xs text-slate-500">{s.description}</p>}
                    </div>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-700 ring-1 ring-slate-200">{s.type}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {s.options.map((opt) => (
                      <button key={opt} type="button" onClick={() => setResponses((p) => ({ ...p, [s.id]: opt }))} className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${responses[s.id] === opt ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
                        {opt}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <button disabled={busy === s.id} onClick={() => void submitSurvey(s.id)} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{busy === s.id ? "Saving..." : responses[s.id] ? "Submit / Update" : "Submit"}</button>
                    <p className="text-xs text-slate-500">{st?.total ?? 0} responses{st?.enps != null ? ` · e-NPS ${st.enps}` : ""}</p>
                  </div>
                  {st && st.total > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {s.options.slice(0, s.type === "enps" ? 4 : s.options.length).map((opt) => {
                        const count = st.counts[opt] ?? 0;
                        const pct = st.total ? Math.round((count / st.total) * 100) : 0;
                        return (
                          <div key={opt} className="flex items-center gap-2 text-[11px] text-slate-600">
                            <span className="w-20 truncate">{opt}</span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} /></div>
                            <span className="w-8 text-right">{pct}%</span>
                          </div>
                        );
                      })}
                      {s.type === "enps" && <p className="text-[11px] text-slate-500">Distribution shown for sample points (0-3). Full 0-10 scale accepted.</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
