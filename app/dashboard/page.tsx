import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import LogoutButton from "@/components/LogoutButton";
import SessionTokenCard from "@/components/SessionTokenCard";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";

export const metadata: Metadata = {
  title: "My Profile",
  description: "Your employee profile and account details.",
};

const PROFILE_FIELDS: { label: string; key: keyof Employee }[] = [
  { label: "Employee ID", key: "employeeId" },
  { label: "Name", key: "name" },
  { label: "Age", key: "age" },
  { label: "Email", key: "email" },
  { label: "Mobile No", key: "phone" },
  { label: "Department", key: "department" },
  { label: "Status", key: "status" },
];

function ProfileCard({ employee }: { employee: Employee }) {
  const initials = employee.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const memberSince = new Date(employee.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-4 border-b border-slate-100 p-6">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-lg font-semibold text-indigo-700">
          {initials || "?"}
        </div>
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {employee.name}
          </h2>
          <p className="text-sm text-slate-500">
            Member since {memberSince}
          </p>
        </div>
      </div>

      <dl className="grid gap-px bg-slate-100 sm:grid-cols-2">
        {PROFILE_FIELDS.map((field) => (
          <div key={field.key} className="bg-white px-6 py-4">
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {field.label}
            </dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {field.key === "email" ? (
                <a
                  href={`mailto:${employee.email}`}
                  className="hover:text-indigo-600 hover:underline"
                >
                  {employee.email}
                </a>
              ) : field.key === "status" ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ring-1 ${
                    employee.status === "active"
                      ? "bg-emerald-100 text-emerald-800 ring-emerald-200"
                      : "bg-amber-100 text-amber-800 ring-amber-200"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      employee.status === "active"
                        ? "bg-emerald-500"
                        : "bg-amber-500"
                    }`}
                  />
                  {employee.status === "active" ? "Active" : "Registered"}
                </span>
              ) : employee[field.key] === null ||
                employee[field.key] === "" ? (
                "—"
              ) : (
                String(employee[field.key])
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

async function ProfileContent() {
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

  return (
    <div className="space-y-6">
      <ProfileCard employee={employee} />
      <SessionTokenCard />
    </div>
  );
}

function ProfileFallback() {
  return (
    <div className="animate-pulse space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="h-14 w-14 rounded-full bg-slate-200" />
      <div className="h-5 w-40 rounded bg-slate-200" />
      <div className="h-4 w-56 rounded bg-slate-100" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              HR Workspace
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
              My Profile
            </h1>
          </div>
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
        <Suspense fallback={<ProfileFallback />}>
          <ProfileContent />
        </Suspense>
      </main>
    </div>
  );
}
