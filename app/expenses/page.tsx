import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import ExpensesPanel from "@/components/ExpensesPanel";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";
import { listClaims, listTravelRequests } from "@/lib/expenses-store";

export const metadata: Metadata = { title: "Expenses & Travel", description: "Travel requisitions and reimbursement claims." };

async function Content() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");
  let employee: Employee;
  try { employee = await getEmployeeById(session.employeeId); } catch { redirect("/login"); }
  if (!isEmployeeProfileComplete(employee)) redirect("/complete-profile");
  const [travel, claims] = await Promise.all([listTravelRequests(employee.id), listClaims(employee.id)]);
  return <ExpensesPanel initialTravel={travel} initialClaims={claims} />;
}

export default function ExpensesPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WorkspaceHeader title="Expenses & Travel" description="Travel requisitions, receipt uploads, reimbursement claims, and policy checks." active="/expenses" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />}>
          <Content />
        </Suspense>
      </main>
    </div>
  );
}
