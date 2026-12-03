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
import { parseEmailOtpInput, validateEmailOtp } from "@/lib/employee";
import { verifyEmailOtp } from "@/lib/employee-store";
import { trySendWelcomeEmail } from "@/Service/emailService";

export async function POST(request: NextRequest) {
  try {
    const body = await parseJsonBody(request);
    const { errors, data } = validateEmailOtp(parseEmailOtpInput(body));
    if (!data) {
      throw new BadRequestError("Please enter a valid 6-digit code.", errors);
    }

    const employee = await verifyEmailOtp(data.email, data.code);

    // The account is now active, so welcome them and sign them in.
    await trySendWelcomeEmail(employee);

    const response = NextResponse.json({ employee });
    response.cookies.set(
      SESSION_COOKIE,
      createSessionToken(employee.id),
      sessionCookieOptions
    );
    return response;
  } catch (err) {
    return handleApiError(err, "Failed to verify your email.");
  }
}
