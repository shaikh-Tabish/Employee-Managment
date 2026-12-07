import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import AttendancePanel from "@/components/AttendancePanel";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { getTodayAttendance, listAttendance, listMySchedule, listRegularizations, listPendingRegularizations } from "@/lib/attendance-store";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";

export const metadata: Metadata = { title: "Attendance", description: "Check in/out with geo-tagging, geo-fencing, and selfie." };

function isAdmin(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return true;
  return raw.split(",").map((v) => v.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}

async function Content() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");
  let employee: Employee;
  try { employee = await getEmployeeById(session.employeeId); } catch { redirect("/login"); }
  if (!isEmployeeProfileComplete(employee)) redirect("/complete-profile");

  const [today, history, schedule, regs, pending] = await Promise.all([
    getTodayAttendance(employee.id),
    listAttendance(employee.id),
    listMySchedule(employee.id),
    listRegularizations(employee.id),
    isAdmin(employee.email) ? listPendingRegularizations() : Promise.resolve([]),
  ]);

  return (
    <AttendancePanel
      initialToday={today}
      initialHistory={history}
      initialSchedule={schedule}
      initialRegularizations={regs}
      initialPending={pending}
      canReview={isAdmin(employee.email)}
      office={{
        lat: Number(process.env.NEXT_PUBLIC_OFFICE_LAT ?? 19.076),
        lng: Number(process.env.NEXT_PUBLIC_OFFICE_LNG ?? 72.8777),
        radiusMeters: Number(process.env.NEXT_PUBLIC_OFFICE_RADIUS_M ?? 250),
        name: process.env.NEXT_PUBLIC_OFFICE_NAME ?? "Head Office",
      }}
    />
  );
}

export default function AttendancePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WorkspaceHeader title="Attendance" description="Geo-tagged check-in/out, geo-fence validation, selfie capture, regularization, and shift schedules." active="/attendance" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />}>
          <Content />
        </Suspense>
      </main>
    </div>
  );
}
