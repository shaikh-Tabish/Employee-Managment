import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import EmployeeDetailsForm from "@/components/EmployeeDetailsForm";
import LogoutButton from "@/components/LogoutButton";
import SessionTokenCard from "@/components/SessionTokenCard";
import { getSession } from "@/lib/auth";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";
import { getEmployeeById } from "@/lib/employee-store";

export const metadata: Metadata = {
  title: "Complete Your Details",
  description:
    "Add your mobile number, age, and department to finish setting up your profile.",
};

async function CompleteProfileContent() {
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

  if (isEmployeeProfileComplete(employee)) {
    redirect("/dashboard");
  }

  return (
    <div className="space-y-6">
      <EmployeeDetailsForm employee={employee} />
      <SessionTokenCard />
    </div>
  );
}

function CompleteProfileFallback() {
  return (
    <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white shadow-sm" />
  );
}

export default function CompleteProfilePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              HR Workspace
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
              One last step
            </h1>
          </div>
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
        <Suspense fallback={<CompleteProfileFallback />}>
          <CompleteProfileContent />
        </Suspense>
      </main>
    </div>
  );
}
