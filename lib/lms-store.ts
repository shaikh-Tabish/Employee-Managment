import { connectToDatabase, prisma } from "./prisma";
import { NotFoundError } from "./employee-store";

const DEFAULT_COURSES = [
  { title: "Workplace Security & Compliance", description: "Mandatory security, data handling, and compliance basics.", category: "Compliance", durationMins: 30, isCompliance: true, content: "Learn password hygiene, phishing awareness, data classification, and incident reporting." },
  { title: "POSH Awareness", description: "Prevention of sexual harassment at workplace.", category: "Compliance", durationMins: 25, isCompliance: true, content: "Understand respectful workplace conduct, reporting channels, and responsibilities." },
  { title: "Time Management Essentials", description: "Plan work, prioritize tasks, and reduce context switching.", category: "Productivity", durationMins: 20, isCompliance: false, content: "Use priority matrices, time blocking, and focus routines." },
  { title: "Customer Communication", description: "Communicate clearly and professionally with customers.", category: "Skills", durationMins: 35, isCompliance: false, content: "Practice empathy, clarity, expectation setting, and follow-ups." },
];

export async function ensureCourses() {
  await connectToDatabase();
  const count = await prisma.course.count();
  if (count > 0) return;
  await prisma.course.createMany({ data: DEFAULT_COURSES });
}

export async function listCourses() {
  await ensureCourses();
  return prisma.course.findMany({ orderBy: [{ isCompliance: "desc" }, { createdAt: "asc" }] });
}

export async function listEnrollments(employeeId: string) {
  await connectToDatabase();
  return prisma.courseEnrollment.findMany({ where: { employeeId }, orderBy: { createdAt: "desc" } });
}

export async function enrollCourse(employee: { id: string; name: string }, courseId: string) {
  await ensureCourses();
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new NotFoundError("Course not found.");
  const existing = await prisma.courseEnrollment.findUnique({ where: { employeeId_courseId: { employeeId: employee.id, courseId } } }).catch(() => null);
  if (existing) return existing;
  return prisma.courseEnrollment.create({ data: { employeeId: employee.id, employeeName: employee.name, courseId: course.id, courseTitle: course.title, progress: 0, completed: false } });
}

export async function updateEnrollment(employeeId: string, courseId: string, progress: number) {
  await connectToDatabase();
  const existing = await prisma.courseEnrollment.findUnique({ where: { employeeId_courseId: { employeeId, courseId } } }).catch(() => null);
  if (!existing) throw new NotFoundError("Enrollment not found.");
  const p = Math.max(0, Math.min(100, Math.round(progress)));
  const completed = p >= 100;
  return prisma.courseEnrollment.update({
    where: { id: existing.id },
    data: {
      progress: p,
      completed,
      completedAt: completed ? (existing.completedAt ?? new Date()) : null,
      certificateCode: completed ? (existing.certificateCode ?? `CERT-${courseId.slice(-4).toUpperCase()}-${employeeId.slice(-4).toUpperCase()}-${Date.now().toString().slice(-6)}`) : existing.certificateCode,
    },
  });
}
