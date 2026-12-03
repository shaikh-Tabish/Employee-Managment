import { NextRequest, NextResponse } from "next/server";
import {
  BadRequestError,
  handleApiError,
  parseJsonBody,
} from "@/lib/api-response";
import { createPasswordReset } from "@/lib/employee-store";
import { trySendPasswordResetEmail } from "@/Service/emailService";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const GENERIC_MESSAGE =
  "If an account exists for that email, we've sent a password reset link. Check your inbox.";

export async function POST(request: NextRequest) {
  try {
    const body = await parseJsonBody(request);
    const record = (body && typeof body === "object" ? body : {}) as Record<
      string,
      unknown
    >;

    const email = String(record.email ?? "").trim().toLowerCase();
    if (!email) {
      throw new BadRequestError("Email is required.");
    }
    if (!EMAIL_PATTERN.test(email)) {
      throw new BadRequestError("Enter a valid email address.");
    }

    const reset = await createPasswordReset(email);
    if (reset) {
      const baseUrl = (
        process.env.APP_URL?.trim() || request.nextUrl.origin
      ).replace(/\/+$/, "");
      const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(
        reset.token
      )}`;
      const status = await trySendPasswordResetEmail(reset.employee, resetUrl);
      if (!status.sent) {
        console.error("Password reset email was not sent:", status.error);
      }
    }

    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
  } catch (err) {
    return handleApiError(err, "Failed to process the password reset request.");
  }
}
