import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import LearningPanel from "@/components/LearningPanel";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";
import { ensureCourses, listCourses, listEnrollments } from "@/lib/lms-store";

export const metadata: Metadata = { title: "Learning (LMS)", description: "Courses, compliance training, and certifications." };

async function Content() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");
  let employee: Employee;
  try { employee = await getEmployeeById(session.employeeId); } catch { redirect("/login"); }
  if (!isEmployeeProfileComplete(employee)) redirect("/complete-profile");
  await ensureCourses();
  const [courses, enrollments] = await Promise.all([listCourses(), listEnrollments(employee.id)]);
  return <LearningPanel initialCourses={courses as never} initialEnrollments={enrollments as never} employeeName={employee.name} />;
}

export default function LearningPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WorkspaceHeader title="Learning (LMS)" description="Built-in courses, compliance training, and certifications." active="/learning" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />}>
          <Content />
        </Suspense>
      </main>
    </div>
  );
}
