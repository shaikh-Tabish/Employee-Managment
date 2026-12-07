import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getEmployeeById, NotFoundError } from "@/lib/employee-store";
import { handleApiError } from "@/lib/api-response";
import { isEmployeeProfileComplete, type Employee } from "@/lib/employee";

export async function requireEmployee(): Promise<Employee> {
  const session = await getSession();
  if (!session) {
    throw new NotFoundError("Not signed in.");
  }
  const employee = await getEmployeeById(session.employeeId);
  if (!isEmployeeProfileComplete(employee)) {
    // allow API callers to handle; pages redirect separately
  }
  return employee;
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: "Not signed in." }, { status: 401 });
}

export function asError(err: unknown, fallback: string): NextResponse {
  if (err instanceof NotFoundError && err.message === "Not signed in.") {
    return unauthorized();
  }
  return handleApiError(err, fallback);
}
