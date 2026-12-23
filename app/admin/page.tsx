import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import AdminPanel from "@/components/AdminPanel";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { isEmployeeProfileComplete } from "@/lib/employee";
import { isAdminConfigured, isAdminEmail } from "@/lib/admin";
import { listAllEmployeesForAdmin } from "@/lib/admin-store";

export const metadata: Metadata = {
  title: "Admin",
  description: "Admin console to view all employees and update designation, department, and status.",
};

function Notice({ title, message }: { title: string; message: string }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">{message}</p>
      <Link
        href="/dashboard"
        className="mt-5 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        Back to Profile
      </Link>
    </section>
  );
}

async function Content() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");

  let employee;
  try {
    employee = await getEmployeeById(session.employeeId);
  } catch {
    redirect("/login");
  }
  if (!isEmployeeProfileComplete(employee)) redirect("/complete-profile");

  if (!isAdminConfigured()) {
    return (
      <Notice
        title="Admin access is not configured"
        message="Set ADMIN_EMAILS in your environment variables to the admin's login email, then redeploy."
      />
    );
  }

  if (!isAdminEmail(employee.email)) {
    return (
      <Notice
        title="Admin access required"
        message={`${employee.email} is not listed in ADMIN_EMAILS. Ask an administrator to add your email if you need access.`}
      />
    );
  }

  const employees = await listAllEmployeesForAdmin();
  return (
    <AdminPanel initialEmployees={employees} adminEmail={employee.email} />
  );
}

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WorkspaceHeader
        title="Admin Console"
        description="View the full employee list and update designation, department, and status."
        active="/admin"
      />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Suspense
          fallback={
            <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          }
        >
          <Content />
        </Suspense>
      </main>
    </div>
  );
}
