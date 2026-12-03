import { NextRequest, NextResponse } from "next/server";
import {
  BadRequestError,
  handleApiError,
  parseJsonBody,
} from "@/lib/api-response";
import { issueEmailOtp } from "@/lib/employee-store";
import { trySendOtpEmail } from "@/Service/emailService";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GENERIC_MESSAGE =
  "If that account still needs verification, a new code has been sent.";

export async function POST(request: NextRequest) {
  try {
    const body = await parseJsonBody(request);
    const record = (body && typeof body === "object" ? body : {}) as Record<
      string,
      unknown
    >;
    const email = String(record.email ?? "").trim().toLowerCase();

    if (!email) {
      throw new BadRequestError("Email is required.", {
        email: "Email is required.",
      });
    }
    if (!EMAIL_PATTERN.test(email)) {
      throw new BadRequestError("Enter a valid email address.", {
        email: "Enter a valid email address.",
      });
    }

    const otp = await issueEmailOtp(email);
    if (!otp) {
      return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
    }

    const emailStatus = await trySendOtpEmail(otp.employee, otp.code);
    if (!emailStatus.sent) {
      return NextResponse.json(
        {
          error:
            "We could not send the verification email. Please try again in a moment.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "A new 6-digit code has been sent to your email.",
    });
  } catch (err) {
    return handleApiError(err, "Failed to resend the verification code.");
  }
}
