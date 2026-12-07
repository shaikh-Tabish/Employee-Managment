import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { assignSchedule, ensureDefaultShift, listMySchedule, listShifts } from "@/lib/attendance-store";
import { parseJsonBody, BadRequestError } from "@/lib/api-response";
import { parseDateOnly } from "@/lib/attendance";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const [shifts, schedules] = await Promise.all([listShifts().then(async (s) => (s.length ? s : [await ensureDefaultShift()])), listMySchedule(employee.id)]);
    return NextResponse.json({ shifts, schedules });
  } catch (err) {
    return asError(err, "Failed to load shifts.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const shiftId = String(body.shiftId ?? "").trim();
    const date = parseDateOnly(String(body.date ?? ""));
    if (!shiftId) throw new BadRequestError("Shift is required.", { shiftId: "Select a shift." });
    if (!date) throw new BadRequestError("Date is required.", { date: "Select a date." });
    const schedule = await assignSchedule({
      employeeId: employee.id,
      employeeName: employee.name,
      employeeCode: employee.employeeId,
      shiftId,
      date,
    });
    return NextResponse.json({ schedule }, { status: 201 });
  } catch (err) {
    return asError(err, "Failed to assign shift.");
  }
}
