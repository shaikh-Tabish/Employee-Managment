import { NextRequest, NextResponse } from "next/server";
import { handleApiError, parseJsonBody, BadRequestError } from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { createLeaveRequest, getLeaveBalances, listLeaveRequests, cancelLeaveRequest } from "@/lib/leave-store";
import { parseLeaveInput, validateLeaveInput } from "@/lib/leave";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }

    const [balances, requests] = await Promise.all([
      getLeaveBalances(session.employeeId),
      listLeaveRequests(session.employeeId),
    ]);

    return NextResponse.json({ balances, requests });
  } catch (err) {
    return handleApiError(err, "Failed to load leave data.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }

    const body = await parseJsonBody(request);
    const { errors, data } = validateLeaveInput(parseLeaveInput(body));
    if (!data) {
      throw new BadRequestError("Please fix the highlighted fields.", errors);
    }

    const employee = await getEmployeeById(session.employeeId);
    const created = await createLeaveRequest({
      employeeId: employee.id,
      employeeName: employee.name,
      employeeCode: employee.employeeId,
      type: data.type,
      startDate: data.start,
      endDate: data.end,
      days: data.days,
      reason: data.reason,
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "Failed to submit leave request.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const body = await parseJsonBody(request);
    const id = String((body as { id?: unknown })?.id ?? "").trim();
    if (!id) {
      throw new BadRequestError("Request id is required.");
    }
    const cancelled = await cancelLeaveRequest(id, session.employeeId);
    return NextResponse.json({ request: cancelled });
  } catch (err) {
    return handleApiError(err, "Failed to cancel leave request.");
  }
}
