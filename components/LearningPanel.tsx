"use client";

import { useState } from "react";

type Course = { id: string; title: string; description: string; category: string; durationMins: number; isCompliance: boolean; content: string };
type Enrollment = { id: string; courseId: string; courseTitle: string; progress: number; completed: boolean; certificateCode: string | null };

type Banner = { kind: "success" | "error"; message: string } | null;

export default function LearningPanel({ initialCourses, initialEnrollments, employeeName }: { initialCourses: Course[]; initialEnrollments: Enrollment[]; employeeName: string }) {
  const [courses] = useState(initialCourses);
  const [enrollments, setEnrollments] = useState(initialEnrollments);
  const [banner, setBanner] = useState<Banner>(null);
  const [busy, setBusy] = useState<string | null>(null);

  function enrollmentFor(courseId: string) { return enrollments.find((e) => e.courseId === courseId); }

  async function refresh() {
    const res = await fetch("/api/learning/courses", { cache: "no-store" });
    if (res.ok) { const d = await res.json(); setEnrollments(d.enrollments); }
  }

  async function enroll(courseId: string) {
    setBusy(courseId); setBanner(null);
    try { const r = await fetch("/api/learning/courses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId }) }); const d = await r.json().catch(() => ({})); if (!r.ok) { setBanner({ kind: "error", message: d.error ?? "Failed to enroll." }); return; } setBanner({ kind: "success", message: "Enrolled successfully." }); await refresh(); } catch { setBanner({ kind: "error", message: "Network error." }); } finally { setBusy(null); }
  }

  async function setProgress(courseId: string, progress: number) {
    setBusy(courseId); setBanner(null);
    try { const r = await fetch("/api/learning/courses", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId, progress }) }); const d = await r.json().catch(() => ({})); if (!r.ok) { setBanner({ kind: "error", message: d.error ?? "Failed to update progress." }); return; } await refresh(); } catch { setBanner({ kind: "error", message: "Network error." }); } finally { setBusy(null); }
  }

  function printCertificate(courseTitle: string, code: string) {
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return;
    w.document.write(`<html><head><title>Certificate - ${courseTitle}</title><style>body{font-family:Georgia,serif;padding:48px;text-align:center;color:#1e293b;background:#fff} .card{border:8px solid #4f46e5;padding:48px;max-width:760px;margin:0 auto} h1{font-size:40px;margin:0;color:#4f46e5} h2{font-size:28px;margin:16px 0} p{font-size:18px;line-height:1.6} .muted{color:#64748b;font-size:14px}</style></head><body><div class="card"><p class="muted">CERTIFICATE OF COMPLETION</p><h1>${employeeName}</h1><p>has successfully completed the course</p><h2>${courseTitle}</h2><p class="muted">Certificate ID: ${code}</p><p class="muted">Issued on ${new Date().toLocaleDateString("en-US", { year:"numeric", month:"long", day:"numeric" })}</p></div><script>window.print()</script></body></html>`);
    w.document.close();
  }

  const completed = enrollments.filter((e) => e.completed).length;

  return (
    <div className="space-y-6">
      {banner && <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${banner.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{banner.message}</div>}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Available Courses</p><p className="mt-2 text-3xl font-bold text-slate-900">{courses.length}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Enrolled</p><p className="mt-2 text-3xl font-bold text-indigo-600">{enrollments.length}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Certifications Earned</p><p className="mt-2 text-3xl font-bold text-emerald-600">{completed}</p></div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Built-in LMS</h2>
        <p className="mt-1 text-xs text-slate-500">Courses, compliance training, and certifications.</p>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {courses.map((course) => {
            const enr = enrollmentFor(course.id);
            return (
              <div key={course.id} className="rounded-xl border border-slate-200 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{course.title}</p>
                      {course.isCompliance && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200">Compliance</span>}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{course.category} · {course.durationMins} mins</p>
                  </div>
                  {!enr ? (
                    <button disabled={busy === course.id} onClick={() => void enroll(course.id)} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">Enroll</button>
                  ) : (
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${enr.completed ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>{enr.completed ? "Completed" : "In progress"}</span>
                  )}
                </div>
                <p className="mt-3 text-sm text-slate-600">{course.description}</p>
                <p className="mt-2 text-xs text-slate-500">{course.content}</p>
                {enr && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-slate-600"><span>Progress</span><span>{enr.progress}%</span></div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{ width: `${enr.progress}%` }} /></div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {!enr.completed && <button disabled={busy === course.id} onClick={() => void setProgress(course.id, Math.min(100, enr.progress + 25))} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">+25% progress</button>}
                      {!enr.completed && <button disabled={busy === course.id} onClick={() => void setProgress(course.id, 100)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">Mark complete</button>}
                      {enr.completed && enr.certificateCode && <button onClick={() => printCertificate(course.title, enr.certificateCode!)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">View certificate</button>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
