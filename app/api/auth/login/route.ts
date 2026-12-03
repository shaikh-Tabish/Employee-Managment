import { NextRequest, NextResponse } from "next/server";
import {
  BadRequestError,
  handleApiError,
  parseJsonBody,
} from "@/lib/api-response";
import {
  SESSION_COOKIE,
  createSessionToken,
  sessionCookieOptions,
} from "@/lib/auth";
import { findEmployeeForLogin } from "@/lib/employee-store";

export async function POST(request: NextRequest) {
  try {
    const body = await parseJsonBody(request);
    const record = (body && typeof body === "object" ? body : {}) as Record<
      string,
      unknown
    >;

    const email = String(record.email ?? "").trim().toLowerCase();
    const password = String(record.password ?? "");

    if (!email || !password) {
      throw new BadRequestError("Email and password are required.");
    }

    const employee = await findEmployeeForLogin(email, password);
    if (!employee) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const response = NextResponse.json({ employee });
    response.cookies.set(
      SESSION_COOKIE,
      createSessionToken(employee.id),
      sessionCookieOptions
    );
    return response;
  } catch (err) {
    return handleApiError(err, "Failed to sign in.");
  }
}
