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
import { isAdminEmail } from "@/lib/admin";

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

    if (employee.status === "registered") {
      return NextResponse.json(
        {
          error:
            "Your account is registered but not active yet. Verify the 6-digit code sent to your email.",
          requiresVerification: true,
          email: employee.email,
        },
        { status: 403 }
      );
    }

    const response = NextResponse.json({
      employee,
      isAdmin: isAdminEmail(employee.email),
    });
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
