import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import EngagementPanel from "@/components/EngagementPanel";
import { getSession } from "@/lib/auth";
import { getEmployeeById, listEmployees } from "@/lib/employee-store";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";
import { getSurveyStats, listBadges, listMySurveyResponses, listRecognitions, listSurveys } from "@/lib/engagement-store";

export const metadata: Metadata = { title: "Engagement", description: "Recognition, rewards, surveys, polls, and e-NPS." };

async function Content() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");
  let employee: Employee;
  try { employee = await getEmployeeById(session.employeeId); } catch { redirect("/login"); }
  if (!isEmployeeProfileComplete(employee)) redirect("/complete-profile");

  const [recognitions, employees, surveys, myResponses] = await Promise.all([
    listRecognitions(),
    listEmployees({ limit: 100 }),
    listSurveys(),
    listMySurveyResponses(employee.id),
  ]);
  const statsEntries = await Promise.all(surveys.map(async (s) => [s.id, await getSurveyStats(s.id)] as const));
  const stats = Object.fromEntries(statsEntries);

  return (
    <EngagementPanel
      initialRecognitions={recognitions as never}
      people={employees.employees.filter((x) => x.id !== employee.id).map((x) => ({ id: x.id, name: x.name, employeeId: x.employeeId }))}
      badges={listBadges()}
      surveys={surveys as never}
      myResponses={myResponses.map((r) => ({ surveyId: r.surveyId, answer: r.answer }))}
      stats={stats as never}
    />
  );
}

export default function EngagementPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WorkspaceHeader title="Engagement" description="Recognition & rewards, badges, surveys, polls, and e-NPS." active="/engagement" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />}>
          <Content />
        </Suspense>
      </main>
    </div>
  );
}
