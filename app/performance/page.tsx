import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import PerformancePanel from "@/components/PerformancePanel";
import { getSession } from "@/lib/auth";
import { getEmployeeById, listEmployees } from "@/lib/employee-store";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";
import { listAppraisals, listFeedback, listGoals, listTeamAppraisals } from "@/lib/performance-store";

export const metadata: Metadata = { title: "Performance", description: "OKRs, KPIs, feedback, and appraisals." };

function isAdmin(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim(); if (!raw) return true;
  return raw.split(",").map((v) => v.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}

async function Content() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");
  let employee: Employee;
  try { employee = await getEmployeeById(session.employeeId); } catch { redirect("/login"); }
  if (!isEmployeeProfileComplete(employee)) redirect("/complete-profile");

  const [goals, feedback, appraisals, team, employees] = await Promise.all([
    listGoals(employee.id),
    listFeedback(employee.id),
    listAppraisals(employee.id),
    isAdmin(employee.email) ? listTeamAppraisals() : Promise.resolve([]),
    listEmployees({ limit: 100 }),
  ]);

  return (
    <PerformancePanel
      initialGoals={goals as never}
      initialFeedback={feedback as never}
      initialAppraisals={appraisals as never}
      initialTeam={team as never}
      canReview={isAdmin(employee.email)}
      people={employees.employees.filter((x) => x.id !== employee.id).map((x) => ({ id: x.id, name: x.name, employeeId: x.employeeId, department: x.department }))}
    />
  );
}

export default function PerformancePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WorkspaceHeader title="Performance" description="OKRs & KPIs, continuous feedback, mid-year/annual appraisals, and peer/manager reviews." active="/performance" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />}>
          <Content />
        </Suspense>
      </main>
    </div>
  );
}
