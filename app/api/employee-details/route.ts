import { NextRequest, NextResponse } from "next/server";
import {
  BadRequestError,
  handleApiError,
  parseJsonBody,
} from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import {
  parseEmployeeDetailsInput,
  validateEmployeeDetails,
} from "@/lib/employee";
import { updateEmployeeDetails } from "@/lib/employee-store";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: "You must be signed in to save your details." },
        { status: 401 }
      );
    }

    const body = await parseJsonBody(request);
    const { errors, data } = validateEmployeeDetails(
      parseEmployeeDetailsInput(body)
    );
    if (!data) {
      throw new BadRequestError("Please fix the highlighted fields.", errors);
    }

    const employee = await updateEmployeeDetails(session.employeeId, data);
    return NextResponse.json({ employee });
  } catch (err) {
    return handleApiError(err, "Failed to save employee details.");
  }
}
