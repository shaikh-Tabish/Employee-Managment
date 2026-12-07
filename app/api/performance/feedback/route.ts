import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById, listEmployees } from "@/lib/employee-store";
import { parseJsonBody } from "@/lib/api-response";
import { createFeedback, listFeedback } from "@/lib/performance-store";

export async function GET() {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const [feedback, employees] = await Promise.all([listFeedback(e.id), listEmployees({ limit: 100 })]);
    return NextResponse.json({ feedback, employees: employees.employees.filter((x) => x.id !== e.id).map((x) => ({ id: x.id, name: x.name, employeeId: x.employeeId, department: x.department })) });
  } catch (err) { return asError(err, "Failed to load feedback."); }
}
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const item = await createFeedback({
      fromEmployeeId: e.id,
      fromName: e.name,
      toEmployeeId: String(body.toEmployeeId ?? ""),
      type: typeof body.type === "string" ? body.type : undefined,
      message: String(body.message ?? ""),
      rating: typeof body.rating === "number" || typeof body.rating === "string" ? body.rating : null,
    });
    return NextResponse.json({ feedback: item }, { status: 201 });
  } catch (err) { return asError(err, "Failed to submit feedback."); }
}
