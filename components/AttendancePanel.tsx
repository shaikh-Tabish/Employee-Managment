"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { formatDate, formatTime, type AttendanceRecord, type AttendanceRegularization, type ShiftSchedule } from "@/lib/attendance";

type Banner = { kind: "success" | "error"; message: string } | null;
type Office = { lat: number; lng: number; radiusMeters: number; name: string };

export default function AttendancePanel({
  initialToday,
  initialHistory,
  initialSchedule,
  initialRegularizations,
  initialPending,
  canReview,
  office,
}: {
  initialToday: AttendanceRecord | null;
  initialHistory: AttendanceRecord[];
  initialSchedule: ShiftSchedule[];
  initialRegularizations: AttendanceRegularization[];
  initialPending: AttendanceRegularization[];
  canReview: boolean;
  office: Office;
}) {
  const [today, setToday] = useState(initialToday);
  const [history, setHistory] = useState(initialHistory);
  const [schedule] = useState(initialSchedule);
  const [regs, setRegs] = useState(initialRegularizations);
  const [pending, setPending] = useState(initialPending);
  const [banner, setBanner] = useState<Banner>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [selfie, setSelfie] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [locStatus, setLocStatus] = useState("Location not captured yet.");

  const [regDate, setRegDate] = useState("");
  const [regIn, setRegIn] = useState("");
  const [regOut, setRegOut] = useState("");
  const [regReason, setRegReason] = useState("");

  useEffect(() => {
    if (!("geolocation" in navigator)) { window.setTimeout(() => setLocStatus("Geolocation is not supported by this browser."), 0); return; }
    const id = window.setTimeout(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
          setLocStatus(`Location captured (${Math.round(pos.coords.accuracy)}m).`);
        },
        () => setLocStatus("Location permission denied. Allow location to check in/out."),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  async function refresh() {
    const [aRes, rRes] = await Promise.all([
      fetch("/api/attendance", { cache: "no-store" }),
      fetch("/api/attendance/regularizations", { cache: "no-store" }),
    ]);
    if (aRes.ok) {
      const d = await aRes.json();
      setToday(d.today); setHistory(d.history);
    }
    if (rRes.ok) {
      const d = await rRes.json();
      setRegs(d.my); setPending(d.pending);
    }
  }

  function captureLocation() {
    setLocStatus("Capturing location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
        setLocStatus(`Location captured (Â±${Math.round(pos.coords.accuracy)}m).`);
      },
      () => setLocStatus("Unable to capture location. Please allow permission."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function onSelfieChange(file: File | null) {
    if (!file) { setSelfie(null); return; }
    const reader = new FileReader();
    reader.onload = () => setSelfie(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  }

  async function submitAttendance(action: "check-in" | "check-out") {
    if (!coords) { setBanner({ kind: "error", message: "Capture your location before checking in/out." }); return; }
    if (action === "check-in" && !selfie) { setBanner({ kind: "error", message: "Selfie is required for check-in." }); return; }
    setBusy(action); setBanner(null);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, lat: coords.lat, lng: coords.lng, accuracy: coords.accuracy, selfieDataUrl: selfie, workNotes: notes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setBanner({ kind: "error", message: data.error ?? "Action failed." }); return; }
      setBanner({ kind: "success", message: action === "check-in" ? `Checked in. ${data.withinFence ? "Inside" : "Outside"} geo-fence (${data.distanceMeters}m from ${office.name}).` : `Checked out. Distance from office: ${data.distanceMeters}m.` });
      setSelfie(null); setNotes("");
      await refresh();
    } catch {
      setBanner({ kind: "error", message: "Network error." });
    } finally { setBusy(null); }
  }

  async function submitRegularization(e: React.FormEvent) {
    e.preventDefault();
    setBusy("reg"); setBanner(null);
    try {
      const res = await fetch("/api/attendance/regularizations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: regDate, requestedCheckIn: regIn, requestedCheckOut: regOut, reason: regReason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setBanner({ kind: "error", message: data.error ?? "Could not submit regularization." }); return; }
      setBanner({ kind: "success", message: "Regularization request submitted." });
      setRegDate(""); setRegIn(""); setRegOut(""); setRegReason("");
      await refresh();
    } catch { setBanner({ kind: "error", message: "Network error." }); }
    finally { setBusy(null); }
  }

  async function review(id: string, status: "APPROVED" | "REJECTED") {
    setBusy(id); setBanner(null);
    try {
      const res = await fetch("/api/attendance/regularizations", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setBanner({ kind: "error", message: data.error ?? "Review failed." }); return; }
      setBanner({ kind: "success", message: `Request ${status.toLowerCase()}.` });
      await refresh();
    } catch { setBanner({ kind: "error", message: "Network error." }); }
    finally { setBusy(null); }
  }

  const fenceLabel = useMemo(() => {
    if (!coords) return null;
    // rough distance on client not computed; server is source of truth
    return `Lat ${coords.lat.toFixed(5)}, Lng ${coords.lng.toFixed(5)}`;
  }, [coords]);

  return (
    <div className="space-y-6">
      {banner && (
        <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${banner.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
          {banner.message}
        </div>
      )}

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Today&apos;s Attendance</h2>
          <p className="mt-1 text-xs text-slate-500">Geo-tagged check-in/out with selfie and geo-fence validation ({office.name}, {office.radiusMeters}m radius).</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Check-in</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{formatTime(today?.checkInAt ?? null)}</p>
              <p className="mt-1 text-xs text-slate-500">{today?.checkInAddress ?? (today?.checkInLat ? `${today.checkInLat.toFixed(4)}, ${today.checkInLng?.toFixed(4)}` : "â€”")}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Check-out</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{formatTime(today?.checkOutAt ?? null)}</p>
              <p className="mt-1 text-xs text-slate-500">{today?.checkOutAddress ?? (today?.checkOutLat ? `${today.checkOutLat.toFixed(4)}, ${today.checkOutLng?.toFixed(4)}` : "â€”")}</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-slate-900">Geo-location</p>
                <p className="text-xs text-slate-500">{locStatus} {fenceLabel ? `(${fenceLabel})` : ""}</p>
              </div>
              <button type="button" onClick={captureLocation} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">Refresh location</button>
            </div>
            {today?.withinFence !== null && today?.withinFence !== undefined && (
              <p className={`mt-2 text-xs font-medium ${today.withinFence ? "text-emerald-700" : "text-amber-700"}`}>
                {today.withinFence ? "Inside geo-fence" : "Outside geo-fence"} ({today.distanceMeters ?? "?"}m from office)
              </p>
            )}
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Selfie (required for check-in)</label>
              <input type="file" accept="image/*" capture="user" onChange={(e) => void onSelfieChange(e.target.files?.[0] ?? null)} className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100" />
              {selfie && <Image src={selfie} alt="Selfie preview" width={96} height={96} unoptimized className="mt-2 h-24 w-24 rounded-xl object-cover ring-1 ring-slate-200" />}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Work note (optional)</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What are you working on today?" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100" />
            </div>
            <div className="flex gap-3">
              <button type="button" disabled={busy !== null || !!today?.checkInAt} onClick={() => void submitAttendance("check-in")} className="inline-flex flex-1 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
                {busy === "check-in" ? "Checking in..." : today?.checkInAt ? "Checked in" : "Check in"}
              </button>
              <button type="button" disabled={busy !== null || !today?.checkInAt || !!today?.checkOutAt} onClick={() => void submitAttendance("check-out")} className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                {busy === "check-out" ? "Checking out..." : today?.checkOutAt ? "Checked out" : "Check out"}
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Shift Schedule</h2>
          <p className="mt-1 text-xs text-slate-500">Your upcoming assigned shifts.</p>
          <div className="mt-4 space-y-3">
            {schedule.length === 0 ? (
              <p className="text-sm text-slate-500">No shifts scheduled for the next 14 days. Default shift: General (09:30 - 18:30).</p>
            ) : schedule.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{s.shiftName}</p>
                  <p className="text-xs text-slate-500">{formatDate(s.date)} Â· {s.startTime} - {s.endTime}</p>
                </div>
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200">Scheduled</span>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="text-sm font-semibold text-slate-900">Regularization Request</h3>
            <p className="mt-1 text-xs text-slate-500">Missed a punch? Submit a regularization for approval.</p>
            <form onSubmit={submitRegularization} className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">Date</span>
                  <input type="date" value={regDate} onChange={(e) => setRegDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" required />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">Check-in</span>
                  <input type="time" value={regIn} onChange={(e) => setRegIn(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">Check-out</span>
                  <input type="time" value={regOut} onChange={(e) => setRegOut(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">Reason</span>
                <input value={regReason} onChange={(e) => setRegReason(e.target.value)} placeholder="Reason for regularization" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" required />
              </label>
              <button type="submit" disabled={busy === "reg"} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{busy === "reg" ? "Submitting..." : "Submit regularization"}</button>
            </form>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Attendance History</h2>
        <div className="mt-4 overflow-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="py-2 pr-4 font-semibold">Date</th><th className="py-2 pr-4 font-semibold">Check-in</th><th className="py-2 pr-4 font-semibold">Check-out</th><th className="py-2 pr-4 font-semibold">Geo-fence</th><th className="py-2 pr-4 font-semibold">Shift</th><th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? <tr><td colSpan={6} className="py-4 text-slate-500">No attendance records yet.</td></tr> : history.map((r) => (
                <tr key={r.id} className="text-slate-700">
                  <td className="py-3 pr-4 font-medium text-slate-900">{formatDate(r.date)}</td>
                  <td className="py-3 pr-4">{formatTime(r.checkInAt)}</td>
                  <td className="py-3 pr-4">{formatTime(r.checkOutAt)}</td>
                  <td className="py-3 pr-4">{r.withinFence == null ? "â€”" : r.withinFence ? <span className="text-emerald-700">Inside ({r.distanceMeters}m)</span> : <span className="text-amber-700">Outside ({r.distanceMeters}m)</span>}</td>
                  <td className="py-3 pr-4">{r.shiftName ?? "â€”"}</td>
                  <td className="py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">{r.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Regularization Requests</h2>
        <div className="mt-4 overflow-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-slate-500"><tr className="border-b border-slate-200"><th className="py-2 pr-4 font-semibold">Date</th><th className="py-2 pr-4 font-semibold">Requested</th><th className="py-2 pr-4 font-semibold">Reason</th><th className="py-2 font-semibold">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {regs.length === 0 ? <tr><td colSpan={4} className="py-4 text-slate-500">No regularization requests.</td></tr> : regs.map((r) => (
                <tr key={r.id}><td className="py-3 pr-4">{formatDate(r.date)}</td><td className="py-3 pr-4">{formatTime(r.requestedCheckIn)} - {formatTime(r.requestedCheckOut)}</td><td className="py-3 pr-4">{r.reason}</td><td className="py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${r.status === "APPROVED" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : r.status === "REJECTED" ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>{r.status}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {canReview && (
        <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Regularization Approvals</h2>
          <p className="mt-1 text-xs text-slate-500">Review pending attendance regularization requests.</p>
          <div className="mt-4 space-y-3">
            {pending.length === 0 ? <p className="text-sm text-slate-500">No pending regularizations.</p> : pending.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">{r.employeeName} <span className="text-slate-500">({r.employeeCode})</span></p>
                  <p className="text-xs text-slate-500">{formatDate(r.date)} Â· {formatTime(r.requestedCheckIn)} - {formatTime(r.requestedCheckOut)} Â· {r.reason}</p>
                </div>
                <div className="flex gap-2">
                  <button disabled={busy === r.id} onClick={() => void review(r.id, "APPROVED")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">Approve</button>
                  <button disabled={busy === r.id} onClick={() => void review(r.id, "REJECTED")} className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60">Reject</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}






