import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById, listEmployees } from "@/lib/employee-store";
import { createRecognition, listBadges, listRecognitions } from "@/lib/engagement-store";
import { parseJsonBody } from "@/lib/api-response";

export async function GET() {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const [recognitions, employees] = await Promise.all([listRecognitions(), listEmployees({ limit: 100 })]);
    return NextResponse.json({ recognitions, badges: listBadges(), employees: employees.employees.filter((x) => x.id !== e.id).map((x) => ({ id: x.id, name: x.name, employeeId: x.employeeId })) });
  } catch (err) { return asError(err, "Failed to load recognitions."); }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const rec = await createRecognition({ fromEmployeeId: e.id, fromName: e.name, toEmployeeId: String(body.toEmployeeId ?? ""), badge: String(body.badge ?? ""), message: String(body.message ?? "") });
    return NextResponse.json({ recognition: rec }, { status: 201 });
  } catch (err) { return asError(err, "Failed to send recognition."); }
}
