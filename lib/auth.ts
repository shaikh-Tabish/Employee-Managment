import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { AuthConfigurationError } from "./config-error";

export const SESSION_COOKIE = "employee_session";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const DEV_SECRET = "dev-only-insecure-auth-secret-change-me";

const JWT_ALGORITHM = "HS256";
const JWT_TYPE = "JWT";

export interface Session {
  employeeId: string;
  /** Token expiry as a Unix timestamp in seconds. */
  expiresAt: number;
}

interface SessionPayload {
  sub: string;
  iat?: number;
  exp: number;
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV !== "production") return DEV_SECRET;
  throw new AuthConfigurationError("AUTH_SECRET");
}

function sign(data: string): string {
  return createHmac("sha256", getSecret()).update(data).digest("base64url");
}

function base64UrlEncode(value: string): string {
  return Buffer.from(value).toString("base64url");
}

function base64UrlDecode(value: string): string {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signaturesMatch(provided: string, expected: string): boolean {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return (
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer)
  );
}

function parsePayload(encoded: string): SessionPayload | null {
  try {
    const payload = JSON.parse(base64UrlDecode(encoded)) as Partial<SessionPayload>;
    if (typeof payload.sub !== "string" || typeof payload.exp !== "number") {
      return null;
    }
    return {
      sub: payload.sub,
      exp: payload.exp,
      iat: typeof payload.iat === "number" ? payload.iat : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Creates an HS256 JWT session token for an employee.
 */
export function createSessionToken(employeeId: string): string {
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(
    JSON.stringify({ alg: JWT_ALGORITHM, typ: JWT_TYPE })
  );
  const payload: SessionPayload = {
    sub: employeeId,
    iat: issuedAt,
    exp: issuedAt + SESSION_TTL_SECONDS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const unsigned = `${header}.${encodedPayload}`;
  return `${unsigned}.${sign(unsigned)}`;
}

function verifyJwt(token: string): Session | null {
  const [encodedHeader, encodedPayload, signature] = token.split(".");
  if (!encodedHeader || !encodedPayload || !signature) return null;

  try {
    const header = JSON.parse(base64UrlDecode(encodedHeader)) as {
      alg?: unknown;
      typ?: unknown;
    };
    if (header.alg !== JWT_ALGORITHM) return null;
  } catch {
    return null;
  }

  const unsigned = `${encodedHeader}.${encodedPayload}`;
  if (!signaturesMatch(signature, sign(unsigned))) {
    return null;
  }

  const payload = parsePayload(encodedPayload);
  if (!payload) return null;
  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    return null;
  }

  return { employeeId: payload.sub, expiresAt: payload.exp };
}

/**
 * Verifies a JWT session token, falling back to the legacy two-part format
 * so sessions issued before the JWT switch keep working until they expire.
 */
export function verifySessionToken(token: string): Session | null {
  const parts = token.split(".");
  if (parts.length === 3) {
    return verifyJwt(token);
  }
  if (parts.length !== 2) {
    return null;
  }

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;
  if (!signaturesMatch(signature, sign(encoded))) {
    return null;
  }

  const payload = parsePayload(encoded);
  if (!payload) return null;
  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    return null;
  }

  return { employeeId: payload.sub, expiresAt: payload.exp };
}

/**
 * Reads the raw session token from the request cookies.
 */
export async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
}

/**
 * Reads and verifies the current session from the request cookies.
 */
export async function getSession(): Promise<Session | null> {
  const token = await getSessionToken();
  if (!token) return null;
  return verifySessionToken(token);
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};
