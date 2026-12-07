import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import LeaveManagement from "@/components/LeaveManagement";
import LogoutButton from "@/components/LogoutButton";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { getLeaveBalances, listHolidays, listLeaveRequests, listPendingLeaveRequests } from "@/lib/leave-store";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";

export const metadata: Metadata = {
  title: "Leave Management",
  description: "Manage leave balance, holidays, requests, comp-off, and WFH.",
};

function isAdmin(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return true;
  const allowed = raw
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

async function LeaveContent() {
  await connection();
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  let employee: Employee;
  try {
    employee = await getEmployeeById(session.employeeId);
  } catch {
    redirect("/login");
  }

  if (!isEmployeeProfileComplete(employee)) {
    redirect("/complete-profile");
  }

  const year = new Date().getUTCFullYear();
  const [balances, requests, holidays, pending] = await Promise.all([
    getLeaveBalances(employee.id),
    listLeaveRequests(employee.id),
    listHolidays(year),
    isAdmin(employee.email) ? listPendingLeaveRequests() : Promise.resolve([]),
  ]);

  return (
    <LeaveManagement
      initialBalances={balances}
      initialRequests={requests}
      initialHolidays={holidays}
      initialYear={year}
      canReview={isAdmin(employee.email)}
      initialPending={pending}
      employeeName={employee.name}
    />
  );
}

function LeaveFallback() {
  return (
    <div className="space-y-4">
      <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function LeavePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              HR Workspace
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
              Leave Management
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Apply for leave, view holidays, and track approvals.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:ring-3 focus:ring-slate-200 focus:outline-none"
            >
              My Profile
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<LeaveFallback />}>
          <LeaveContent />
        </Suspense>
      </main>
    </div>
  );
}
