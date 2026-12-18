/**
 * Thrown when a required server-side environment variable is missing or empty.
 * Mapped to HTTP 503 by lib/api-response.ts so the real cause is visible.
 */
export class AuthConfigurationError extends Error {
  constructor(variable: string) {
    super(`${variable} is not configured in environment variables.`);
    this.name = "AuthConfigurationError";
  }
}
