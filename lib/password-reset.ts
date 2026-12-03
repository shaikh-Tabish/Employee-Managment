import { createHash, randomBytes } from "node:crypto";

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export interface PasswordResetToken {
  token: string;
  tokenHash: string;
  expiresAt: Date;
}

/**
 * Generates a single-use password-reset token. Only the hash is stored in the database.
 */
export function createPasswordResetToken(): PasswordResetToken {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashPasswordResetToken(token),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
  };
}

/**
 * Hashes a reset token so the raw token is never persisted.
 */
export function hashPasswordResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
