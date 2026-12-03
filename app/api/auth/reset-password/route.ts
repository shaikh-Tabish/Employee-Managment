import { NextRequest, NextResponse } from "next/server";
import {
  BadRequestError,
  handleApiError,
  parseJsonBody,
} from "@/lib/api-response";
import { validatePassword } from "@/lib/employee";
import { resetPasswordWithToken } from "@/lib/employee-store";

const INVALID_TOKEN_MESSAGE =
  "This reset link is invalid or has expired. Request a new one.";

export async function POST(request: NextRequest) {
  try {
    const body = await parseJsonBody(request);
    const record = (body && typeof body === "object" ? body : {}) as Record<
      string,
      unknown
    >;

    const token = String(record.token ?? "").trim();
    const password = String(record.password ?? "");
    const confirmPassword = String(record.confirmPassword ?? "");

    if (!token) {
      return NextResponse.json(
        { error: INVALID_TOKEN_MESSAGE },
        { status: 400 }
      );
    }

    const fieldErrors: Partial<Record<string, string>> = {};
    const passwordError = validatePassword(password);
    if (passwordError) {
      fieldErrors.password = passwordError;
    }
    if (!confirmPassword) {
      fieldErrors.confirmPassword = "Please confirm your new password.";
    } else if (confirmPassword !== password) {
      fieldErrors.confirmPassword = "Passwords do not match.";
    }
    if (Object.keys(fieldErrors).length > 0) {
      throw new BadRequestError(
        "Please fix the highlighted fields.",
        fieldErrors
      );
    }

    const employee = await resetPasswordWithToken(token, password);
    if (!employee) {
      return NextResponse.json(
        { error: INVALID_TOKEN_MESSAGE },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Your password has been reset. You can now sign in.",
    });
  } catch (err) {
    return handleApiError(err, "Failed to reset your password.");
  }
}
