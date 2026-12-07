import { NextRequest, NextResponse } from "next/server";
import { handleApiError, parseJsonBody, BadRequestError } from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { reviewLeaveRequest, listPendingLeaveRequests } from "@/lib/leave-store";

function isAdmin(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return true; // demo: allow any signed-in employee to review when not configured
  const allowed = raw
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const employee = await getEmployeeById(session.employeeId);
    const canReview = isAdmin(employee.email);
    const pending = canReview ? await listPendingLeaveRequests() : [];
    return NextResponse.json({ canReview, pending });
  } catch (err) {
    return handleApiError(err, "Failed to load review queue.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const employee = await getEmployeeById(session.employeeId);
    if (!isAdmin(employee.email)) {
      return NextResponse.json(
        { error: "You do not have permission to review leave requests." },
        { status: 403 }
      );
    }

    const body = await parseJsonBody(request);
    const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
    const id = String(record.id ?? "").trim();
    const status = String(record.status ?? "").trim().toUpperCase();
    const note = typeof record.note === "string" ? record.note : undefined;

    if (!id) {
      throw new BadRequestError("Request id is required.");
    }
    if (status !== "APPROVED" && status !== "REJECTED") {
      throw new BadRequestError("Status must be APPROVED or REJECTED.");
    }

    const updated = await reviewLeaveRequest(id, status, employee.name, note);
    return NextResponse.json({ request: updated });
  } catch (err) {
    return handleApiError(err, "Failed to review leave request.");
  }
}
