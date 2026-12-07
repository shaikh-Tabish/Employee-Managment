import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { parseJsonBody, BadRequestError } from "@/lib/api-response";
import { createRegularization, listPendingRegularizations, listRegularizations, reviewRegularization } from "@/lib/attendance-store";
import { parseDateOnly } from "@/lib/attendance";

function isAdmin(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return true;
  const allowed = raw.split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const [my, pending] = await Promise.all([
      listRegularizations(employee.id),
      isAdmin(employee.email) ? listPendingRegularizations() : Promise.resolve([]),
    ]);
    return NextResponse.json({ my, pending, canReview: isAdmin(employee.email) });
  } catch (err) {
    return asError(err, "Failed to load regularizations.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const date = parseDateOnly(String(body.date ?? ""));
    if (!date) throw new BadRequestError("A valid date is required.", { date: "Date is required." });
    const reason = String(body.reason ?? "").trim();
    if (reason.length < 5) throw new BadRequestError("Please provide a reason (min 5 characters).", { reason: "Reason is required (min 5 characters)." });

    const inVal = String(body.requestedCheckIn ?? "").trim();
    const outVal = String(body.requestedCheckOut ?? "").trim();
    const requestedCheckIn = inVal ? new Date(`${String(body.date)}T${inVal}:00`) : null;
    const requestedCheckOut = outVal ? new Date(`${String(body.date)}T${outVal}:00`) : null;
    if (!requestedCheckIn && !requestedCheckOut) {
      throw new BadRequestError("Provide a check-in or check-out time to regularize.", { requestedCheckIn: "Provide at least one time." });
    }

    const row = await createRegularization({
      employeeId: employee.id,
      employeeName: employee.name,
      employeeCode: employee.employeeId,
      date,
      requestedCheckIn: requestedCheckIn && !Number.isNaN(requestedCheckIn.getTime()) ? requestedCheckIn : null,
      requestedCheckOut: requestedCheckOut && !Number.isNaN(requestedCheckOut.getTime()) ? requestedCheckOut : null,
      reason,
    });
    return NextResponse.json({ regularization: row }, { status: 201 });
  } catch (err) {
    return asError(err, "Failed to submit regularization.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    if (!isAdmin(employee.email)) {
      return NextResponse.json({ error: "Not allowed to review regularizations." }, { status: 403 });
    }
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const id = String(body.id ?? "").trim();
    const status = String(body.status ?? "").trim().toUpperCase();
    if (!id) throw new BadRequestError("Request id is required.");
    if (status !== "APPROVED" && status !== "REJECTED") throw new BadRequestError("Status must be APPROVED or REJECTED.");
    const row = await reviewRegularization(id, status, employee.name, typeof body.note === "string" ? body.note : undefined);
    return NextResponse.json({ regularization: row });
  } catch (err) {
    return asError(err, "Failed to review regularization.");
  }
}
