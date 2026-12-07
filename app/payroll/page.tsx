import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import PayrollPanel from "@/components/PayrollPanel";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";
import { ensureSamplePayslips, getAnnualStatement, getOrCreateTaxComputation, listPayslips } from "@/lib/payroll-store";

export const metadata: Metadata = { title: "Payroll", description: "Payslips, tax computation, and annual statements." };

async function Content() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");
  let employee: Employee;
  try { employee = await getEmployeeById(session.employeeId); } catch { redirect("/login"); }
  if (!isEmployeeProfileComplete(employee)) redirect("/complete-profile");

  await ensureSamplePayslips(employee);
  const year = new Date().getUTCFullYear();
  const fy = `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
  const [payslips, tax, annual] = await Promise.all([
    listPayslips(employee.id),
    getOrCreateTaxComputation(employee, fy),
    getAnnualStatement(employee.id, year),
  ]);
  return <PayrollPanel initialPayslips={payslips} initialTax={tax} initialAnnual={annual} />;
}

export default function PayrollPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WorkspaceHeader title="Payroll" description="Payslips, tax computation sheets, and annual statements." active="/payroll" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />}>
          <Content />
        </Suspense>
      </main>
    </div>
  );
}
