import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { parseJsonBody, BadRequestError } from "@/lib/api-response";
import { createTravelRequest, listTravelRequests } from "@/lib/expenses-store";
import { parseDateOnly } from "@/lib/attendance";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const requests = await listTravelRequests(employee.id);
    return NextResponse.json({ requests });
  } catch (err) { return asError(err, "Failed to load travel requests."); }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const destination = String(body.destination ?? "").trim();
    const purpose = String(body.purpose ?? "").trim();
    const startDate = parseDateOnly(String(body.startDate ?? ""));
    const endDate = parseDateOnly(String(body.endDate ?? ""));
    const estimatedCost = Number(body.estimatedCost);
    const errors: Record<string, string> = {};
    if (!destination) errors.destination = "Destination is required.";
    if (purpose.length < 5) errors.purpose = "Purpose is required.";
    if (!startDate) errors.startDate = "Start date is required.";
    if (!endDate) errors.endDate = "End date is required.";
    if (!Number.isFinite(estimatedCost) || estimatedCost < 0) errors.estimatedCost = "Enter a valid estimated cost.";
    if (Object.keys(errors).length) throw new BadRequestError("Please fix the highlighted fields.", errors);
    const row = await createTravelRequest({ employeeId: employee.id, employeeName: employee.name, employeeCode: employee.employeeId, destination, purpose, startDate: startDate!, endDate: endDate!, estimatedCost });
    return NextResponse.json({ request: row }, { status: 201 });
  } catch (err) { return asError(err, "Failed to create travel request."); }
}
