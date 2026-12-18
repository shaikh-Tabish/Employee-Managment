import { createHmac, randomInt } from "node:crypto";
import { AuthConfigurationError } from "./config-error";

export const EMAIL_OTP_TTL_MS = 10 * 60 * 1000;
export const EMAIL_OTP_MAX_ATTEMPTS = 5;
export const EMAIL_OTP_RESEND_COOLDOWN_MS = 60 * 1000;

const DEV_OTP_SECRET = "dev-only-insecure-email-otp-secret-change-me";

export interface EmailOtp {
  code: string;
  codeHash: string;
  expiresAt: Date;
}

function getOtpSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV !== "production") return DEV_OTP_SECRET;
  throw new AuthConfigurationError("AUTH_SECRET");
}

/**
 * Hashes an OTP so the plain 6-digit code is never persisted.
 */
export function hashEmailOtp(code: string): string {
  return createHmac("sha256", getOtpSecret()).update(`email-otp:${code}`).digest("hex");
}

/**
 * Generates a 6-digit email verification code with a short expiry.
 */
export function createEmailOtp(): EmailOtp {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  return {
    code,
    codeHash: hashEmailOtp(code),
    expiresAt: new Date(Date.now() + EMAIL_OTP_TTL_MS),
  };
}
