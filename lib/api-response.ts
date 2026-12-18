import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { DatabaseConnectionError } from "./prisma";
import { AuthConfigurationError } from "./config-error";
import {
  ConflictError,
  EmailOtpError,
  InvalidInputError,
  NotFoundError,
} from "./employee-store";
import {
  EmailConfigurationError,
  EmailDeliveryError,
} from "@/Service/emailService";
import { LeaveConflictError } from "./leave-store";

export class BadRequestError extends Error {
  fieldErrors?: Partial<Record<string, string>>;
  constructor(
    message: string,
    fieldErrors?: Partial<Record<string, string>>
  ) {
    super(message);
    this.name = "BadRequestError";
    this.fieldErrors = fieldErrors;
  }
}

/**
 * Parses a JSON request body or throws BadRequestError on malformed JSON.
 */
export async function parseJsonBody(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BadRequestError("Invalid JSON payload.");
  }
}

/**
 * Maps domain, validation, and database errors into consistent HTTP JSON responses.
 */
export function handleApiError(
  err: unknown,
  fallbackMessage: string
): NextResponse {
  if (err instanceof BadRequestError || err instanceof InvalidInputError) {
    return NextResponse.json(
      err.fieldErrors
        ? { error: err.message, fieldErrors: err.fieldErrors }
        : { error: err.message },
      { status: 400 }
    );
  }

  if (err instanceof ConflictError) {
    return NextResponse.json(
      { error: err.message, fieldErrors: { [err.field]: err.message } },
      { status: 409 }
    );
  }

  if (err instanceof LeaveConflictError) {
    return NextResponse.json({ error: err.message }, { status: 409 });
  }

  if (err instanceof NotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }

  if (err instanceof EmailOtpError) {
    const status =
      err.code === "too_soon" || err.code === "too_many_attempts"
        ? 429
        : err.code === "already_active"
          ? 409
          : 400;
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status }
    );
  }

  if (
    err instanceof DatabaseConnectionError ||
    err instanceof EmailConfigurationError ||
    err instanceof AuthConfigurationError
  ) {
    return NextResponse.json({ error: err.message }, { status: 503 });
  }

  if (err instanceof EmailDeliveryError) {
    return NextResponse.json({ error: err.message }, { status: 502 });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const rawTarget = err.meta?.target;
      const targets = Array.isArray(rawTarget)
        ? rawTarget.map((value) => String(value).toLowerCase())
        : [String(rawTarget ?? "").toLowerCase()];
      const field = targets.some((target) => target.includes("email"))
        ? "email"
        : "employeeId";
      const fieldErrors: Partial<Record<string, string>> = {
        [field]: "This value is already in use.",
      };
      return NextResponse.json(
        { error: "A record with these details already exists.", fieldErrors },
        { status: 409 }
      );
    }

    if (err.code === "P2025") {
      return NextResponse.json(
        { error: "Employee record not found." },
        { status: 404 }
      );
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return NextResponse.json(
      { error: "Invalid request data." },
      { status: 400 }
    );
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    return NextResponse.json(
      { error: "Database connection failed." },
      { status: 503 }
    );
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    console.error("[prisma-error]", err);
    return NextResponse.json(
      { error: fallbackMessage },
      { status: 500 }
    );
  }

  // Log unexpected failures so Vercel Runtime Logs show the real cause
  // instead of only the generic message returned to the browser.
  console.error("[api-error]", err);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
