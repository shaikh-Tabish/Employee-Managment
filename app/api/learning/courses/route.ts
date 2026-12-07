import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { enrollCourse, listCourses, listEnrollments, updateEnrollment } from "@/lib/lms-store";
import { parseJsonBody, BadRequestError } from "@/lib/api-response";

export async function GET() {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const [courses, enrollments] = await Promise.all([listCourses(), listEnrollments(e.id)]);
    return NextResponse.json({ courses, enrollments });
  } catch (err) { return asError(err, "Failed to load courses."); }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const courseId = String(body.courseId ?? "");
    if (!courseId) throw new BadRequestError("Course is required.");
    const enrollment = await enrollCourse(e, courseId);
    return NextResponse.json({ enrollment }, { status: 201 });
  } catch (err) { return asError(err, "Failed to enroll."); }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const body = await parseJsonBody(request) as Record<string, unknown>;
    const courseId = String(body.courseId ?? "");
    const progress = Number(body.progress ?? 0);
    if (!courseId) throw new BadRequestError("Course is required.");
    const enrollment = await updateEnrollment(e.id, courseId, progress);
    return NextResponse.json({ enrollment });
  } catch (err) { return asError(err, "Failed to update course progress."); }
}
