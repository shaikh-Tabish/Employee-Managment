import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import HelpdeskPanel from "@/components/HelpdeskPanel";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";
import { listAllTickets, listMyTickets } from "@/lib/helpdesk-store";

export const metadata: Metadata = { title: "Helpdesk", description: "HR, IT and finance ticketing." };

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

  const [tickets, allTickets] = await Promise.all([
    listMyTickets(employee.id),
    isAdmin(employee.email) ? listAllTickets() : Promise.resolve([]),
  ]);
  return <HelpdeskPanel initialTickets={tickets} initialAll={allTickets} canManage={isAdmin(employee.email)} />;
}

export default function HelpdeskPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WorkspaceHeader title="Helpdesk" description="HR, IT and finance ticketing for employee support." active="/helpdesk" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />}>
          <Content />
        </Suspense>
      </main>
    </div>
  );
}
