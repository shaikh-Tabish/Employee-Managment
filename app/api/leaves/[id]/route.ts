import { NextRequest, NextResponse } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import { cancelLeaveRequest } from "@/lib/leave-store";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const { id } = await params;
    // Body is optional; consume it if present for consistency.
    try {
      await parseJsonBody(request);
    } catch {
      // ignore missing/empty body
    }
    const cancelled = await cancelLeaveRequest(id, session.employeeId);
    return NextResponse.json({ request: cancelled });
  } catch (err) {
    return handleApiError(err, "Failed to cancel leave request.");
  }
}
