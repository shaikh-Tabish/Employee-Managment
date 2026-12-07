import { timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import {
  Prisma,
  type Employee as PrismaEmployee,
} from "@/lib/generated/prisma/client";
import {
  validateEmployeeInput,
  type Employee,
  type EmployeeFieldErrors,
  type EmployeeFormInput,
  type EmployeeListResult,
  type EmployeeQueryOptions,
  type EmployeeSortField,
  type EmployeeStats,
  type NormalizedEmployeePayload,
  type NormalizedSignupPayload,
  type NormalizedEmployeeDetails,
} from "./employee";
import { connectToDatabase, prisma } from "./prisma";
import {
  EMAIL_OTP_MAX_ATTEMPTS,
  EMAIL_OTP_RESEND_COOLDOWN_MS,
  EMAIL_OTP_TTL_MS,
  createEmailOtp,
  hashEmailOtp,
} from "./email-otp";
import {
  createPasswordResetToken,
  hashPasswordResetToken,
} from "./password-reset";

export class ConflictError extends Error {
  field: "employeeId" | "email";
  constructor(field: "employeeId" | "email", message: string) {
    super(message);
    this.field = field;
  }
}

export class NotFoundError extends Error {}

export class InvalidInputError extends Error {
  fieldErrors?: EmployeeFieldErrors;
  constructor(message: string, fieldErrors?: EmployeeFieldErrors) {
    super(message);
    this.name = "InvalidInputError";
    this.fieldErrors = fieldErrors;
  }
}

export type EmailOtpErrorCode =
  | "not_found"
  | "already_active"
  | "expired"
  | "too_many_attempts"
  | "invalid"
  | "too_soon";

export class EmailOtpError extends Error {
  code: EmailOtpErrorCode;
  constructor(code: EmailOtpErrorCode, message: string) {
    super(message);
    this.name = "EmailOtpError";
    this.code = code;
  }
}

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function serializeEmployee(doc: PrismaEmployee): Employee {
  return {
    id: doc.id,
    employeeId: doc.employeeId,
    name: doc.name,
    age: doc.age ?? null,
    email: doc.email,
    phone: doc.phone ?? null,
    department: doc.department ?? null,
    jobTitle: doc.jobTitle ?? null,
    managerEmployeeId: doc.managerEmployeeId ?? null,
    status: doc.status === "registered" ? "registered" : "active",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function buildFilterQuery(
  options: EmployeeQueryOptions
): Prisma.EmployeeWhereInput {
  const clauses: Prisma.EmployeeWhereInput[] = [];
  const queryText = options.q?.trim();

  if (queryText) {
    const textFilter = { contains: queryText, mode: "insensitive" as const };
    const orClauses: Prisma.EmployeeWhereInput[] = [
      { employeeId: textFilter },
      { name: textFilter },
      { email: textFilter },
      { phone: textFilter },
    ];
    if (/^\d+$/.test(queryText)) {
      orClauses.push({ age: Number(queryText) });
    }
    clauses.push({ OR: orClauses });
  }

  if (options.minAge !== undefined || options.maxAge !== undefined) {
    clauses.push({
      age: {
        ...(options.minAge !== undefined ? { gte: options.minAge } : {}),
        ...(options.maxAge !== undefined ? { lte: options.maxAge } : {}),
      },
    });
  }

  return clauses.length > 0 ? { AND: clauses } : {};
}

function buildIdentifierFilter(
  identifier: string
): Prisma.EmployeeWhereUniqueInput {
  const trimmed = identifier.trim();
  if (OBJECT_ID_PATTERN.test(trimmed)) {
    return { id: trimmed };
  }
  return { employeeId: trimmed.toUpperCase() };
}

function isPrismaError(
  err: unknown,
  code: string
): err is Prisma.PrismaClientKnownRequestError {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === code
  );
}

function handleDuplicateKeyError(
  err: unknown,
  payload: { employeeId: string; email: string }
): never {
  if (isPrismaError(err, "P2002")) {
    const rawTarget = err.meta?.target;
    const targets = Array.isArray(rawTarget)
      ? rawTarget.map((value) => String(value).toLowerCase())
      : [String(rawTarget ?? "").toLowerCase()];
    if (targets.some((target) => target.includes("email"))) {
      throw new ConflictError(
        "email",
        `Email "${payload.email}" is already registered.`
      );
    }
    throw new ConflictError(
      "employeeId",
      `Employee ID "${payload.employeeId}" is already registered.`
    );
  }
  throw err;
}

function handleMissingRecord(err: unknown): never {
  if (isPrismaError(err, "P2025")) {
    throw new NotFoundError("Employee record not found.");
  }
  throw err;
}

export async function getEmployeeStats(): Promise<EmployeeStats> {
  await connectToDatabase();
  const result = await prisma.employee.aggregate({
    _count: { _all: true },
    _avg: { age: true },
    _min: { age: true },
    _max: { age: true },
  });

  return {
    totalEmployees: result._count._all,
    averageAge:
      result._avg.age !== null ? Number(result._avg.age.toFixed(1)) : null,
    minAge: result._min.age,
    maxAge: result._max.age,
  };
}

export async function listEmployees(
  options: EmployeeQueryOptions = {}
): Promise<EmployeeListResult> {
  await connectToDatabase();

  const page = Math.max(1, Math.floor(options.page ?? 1));
  const limit = Math.min(200, Math.max(1, Math.floor(options.limit ?? 50)));
  const sortField: EmployeeSortField = options.sortBy ?? "createdAt";
  const sortDirection = options.order === "asc" ? "asc" : "desc";
  const where = buildFilterQuery(options);
  const orderBy = {
    [sortField]: sortDirection,
  } as Prisma.EmployeeOrderByWithRelationInput;

  const [docs, total, stats] = await Promise.all([
    prisma.employee.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.employee.count({ where }),
    getEmployeeStats(),
  ]);

  return {
    employees: docs.map(serializeEmployee),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    stats,
  };
}

export async function getEmployees(q?: string): Promise<Employee[]> {
  await connectToDatabase();
  const docs = await prisma.employee.findMany({
    where: buildFilterQuery({ q }),
    orderBy: { createdAt: "desc" },
  });
  return docs.map(serializeEmployee);
}

export async function getEmployeeById(identifier: string): Promise<Employee> {
  await connectToDatabase();
  const doc = await prisma.employee.findUnique({
    where: buildIdentifierFilter(identifier),
  });

  if (!doc) {
    throw new NotFoundError("Employee record not found.");
  }
  return serializeEmployee(doc);
}

export interface NewEmployeeAccount extends NormalizedSignupPayload {
  employeeId: string;
}

const EMPLOYEE_ID_PREFIX = "EMP-";
const EMPLOYEE_ID_START = 101;

/**
 * Returns the next sequential employee ID (EMP-101, EMP-102, ...).
 * Uses an atomic MongoDB counter and reconciles with the highest existing ID.
 */
export async function nextEmployeeId(): Promise<string> {
  await connectToDatabase();

  const existing = await prisma.employee.findMany({
    where: { employeeId: { startsWith: EMPLOYEE_ID_PREFIX } },
    select: { employeeId: true },
  });

  let highest = EMPLOYEE_ID_START - 1;
  for (const doc of existing) {
    if (!/^EMP-\d+$/.test(doc.employeeId)) {
      continue;
    }
    const value = Number(doc.employeeId.slice(EMPLOYEE_ID_PREFIX.length));
    if (Number.isFinite(value) && value > highest) {
      highest = value;
    }
  }

  const result = (await prisma.$runCommandRaw({
    findAndModify: "counters",
    query: { _id: "employeeId" },
    update: [
      {
        $set: {
          seq: {
            $add: [{ $max: [{ $ifNull: ["$seq", 0] }, highest] }, 1],
          },
        },
      },
    ],
    upsert: true,
    new: true,
  })) as { value?: { seq?: number } };

  const next = result.value?.seq ?? highest + 1;
  return `${EMPLOYEE_ID_PREFIX}${next}`;
}

export async function createEmployee(
  payload: NewEmployeeAccount,
  password: string
): Promise<Employee> {
  await connectToDatabase();
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const created = await prisma.employee.create({
      data: { ...payload, status: "registered", passwordHash },
    });
    return serializeEmployee(created);
  } catch (err) {
    handleDuplicateKeyError(err, payload);
  }
}

function recordsMatch(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

/**
 * Issues a fresh 6-digit email verification code for a registered account.
 * Only the hash is stored; the plain code is returned so it can be emailed.
 */
export async function issueEmailOtp(
  email: string
): Promise<{ employee: Employee; code: string } | null> {
  await connectToDatabase();
  const doc = await prisma.employee.findUnique({
    where: { email: email.trim().toLowerCase() },
  });

  if (!doc) {
    return null;
  }

  if (doc.status !== "registered") {
    throw new EmailOtpError(
      "already_active",
      "This account is already active. You can sign in."
    );
  }

  const issuedAt = doc.emailOtpExpiresAt
    ? doc.emailOtpExpiresAt.getTime() - EMAIL_OTP_TTL_MS
    : 0;
  if (doc.emailOtpExpiresAt && Date.now() < issuedAt + EMAIL_OTP_RESEND_COOLDOWN_MS) {
    throw new EmailOtpError(
      "too_soon",
      "Please wait a minute before requesting another code."
    );
  }

  const otp = createEmailOtp();
  const updated = await prisma.employee.update({
    where: { id: doc.id },
    data: {
      emailOtpHash: otp.codeHash,
      emailOtpExpiresAt: otp.expiresAt,
      emailOtpAttempts: 0,
    },
  });

  return { employee: serializeEmployee(updated), code: otp.code };
}

/**
 * Checks a 6-digit email code and flips a registered account to active.
 */
export async function verifyEmailOtp(
  email: string,
  code: string
): Promise<Employee> {
  await connectToDatabase();
  const doc = await prisma.employee.findUnique({
    where: { email: email.trim().toLowerCase() },
  });

  if (!doc) {
    throw new EmailOtpError(
      "not_found",
      "We could not find an account with that email."
    );
  }

  if (doc.status !== "registered") {
    throw new EmailOtpError(
      "already_active",
      "This account is already active. You can sign in."
    );
  }

  if (!doc.emailOtpHash || !doc.emailOtpExpiresAt) {
    throw new EmailOtpError(
      "expired",
      "This code has expired. Request a new one."
    );
  }

  if (doc.emailOtpExpiresAt.getTime() <= Date.now()) {
    throw new EmailOtpError(
      "expired",
      "This code has expired. Request a new one."
    );
  }

  if (doc.emailOtpAttempts >= EMAIL_OTP_MAX_ATTEMPTS) {
    throw new EmailOtpError(
      "too_many_attempts",
      "Too many incorrect attempts. Request a new code."
    );
  }

  if (!recordsMatch(hashEmailOtp(code), doc.emailOtpHash)) {
    const updated = await prisma.employee.update({
      where: { id: doc.id },
      data: { emailOtpAttempts: { increment: 1 } },
      select: { emailOtpAttempts: true },
    });

    if (updated.emailOtpAttempts >= EMAIL_OTP_MAX_ATTEMPTS) {
      throw new EmailOtpError(
        "too_many_attempts",
        "Too many incorrect attempts. Request a new code."
      );
    }

    throw new EmailOtpError(
      "invalid",
      "That code is incorrect. Check your email and try again."
    );
  }

  const activated = await prisma.employee.update({
    where: { id: doc.id },
    data: {
      status: "active",
      emailOtpHash: null,
      emailOtpExpiresAt: null,
      emailOtpAttempts: 0,
    },
  });

  return serializeEmployee(activated);
}

/**
 * Saves the mobile number, age, and department for an existing employee.
 */
export async function updateEmployeeDetails(
  identifier: string,
  details: NormalizedEmployeeDetails
): Promise<Employee> {
  await connectToDatabase();
  try {
    const updated = await prisma.employee.update({
      where: buildIdentifierFilter(identifier),
      data: details,
    });
    return serializeEmployee(updated);
  } catch (err) {
    handleMissingRecord(err);
  }
}

/**
 * Verifies employee credentials for the login form.
 * Returns the employee when the email/password pair is valid, otherwise null.
 */
export async function findEmployeeForLogin(
  email: string,
  password: string
): Promise<Employee | null> {
  await connectToDatabase();
  const doc = await prisma.employee.findUnique({
    where: { email: email.trim().toLowerCase() },
  });

  if (!doc?.passwordHash) {
    return null;
  }

  const passwordMatches = await bcrypt.compare(password, doc.passwordHash);
  if (!passwordMatches) {
    return null;
  }

  return serializeEmployee(doc);
}

/**
 * Creates a password-reset token for the given email, if an account exists.
 */
export async function createPasswordReset(
  email: string
): Promise<{ employee: Employee; token: string } | null> {
  await connectToDatabase();
  const doc = await prisma.employee.findUnique({
    where: { email: email.trim().toLowerCase() },
  });

  if (!doc) {
    return null;
  }

  const reset = createPasswordResetToken();
  await prisma.employee.update({
    where: { id: doc.id },
    data: {
      resetPasswordTokenHash: reset.tokenHash,
      resetPasswordExpiresAt: reset.expiresAt,
    },
  });

  return { employee: serializeEmployee(doc), token: reset.token };
}

/**
 * Consumes a valid, unexpired reset token and replaces the employee's password.
 */
export async function resetPasswordWithToken(
  token: string,
  newPassword: string
): Promise<Employee | null> {
  if (!token.trim()) {
    return null;
  }

  await connectToDatabase();
  const passwordHash = await bcrypt.hash(newPassword, 10);

  const match = await prisma.employee.findFirst({
    where: {
      resetPasswordTokenHash: hashPasswordResetToken(token),
      resetPasswordExpiresAt: { gt: new Date() },
    },
  });

  if (!match) {
    return null;
  }

  const updated = await prisma.employee.update({
    where: { id: match.id },
    data: {
      passwordHash,
      resetPasswordTokenHash: null,
      resetPasswordExpiresAt: null,
    },
  });

  return serializeEmployee(updated);
}

export async function updateEmployee(
  identifier: string,
  payload: NormalizedEmployeePayload
): Promise<Employee> {
  await connectToDatabase();
  try {
    const updated = await prisma.employee.update({
      where: buildIdentifierFilter(identifier),
      data: payload,
    });
    return serializeEmployee(updated);
  } catch (err) {
    if (isPrismaError(err, "P2002")) {
      handleDuplicateKeyError(err, payload);
    }
    handleMissingRecord(err);
  }
}

export async function patchEmployee(
  identifier: string,
  partial: Partial<EmployeeFormInput>
): Promise<Employee> {
  if (Object.keys(partial).length === 0) {
    throw new InvalidInputError(
      "Provide at least one updatable field: employeeId, name, age, email, or phone."
    );
  }

  await connectToDatabase();
  const existing = await prisma.employee.findUnique({
    where: buildIdentifierFilter(identifier),
  });

  if (!existing) {
    throw new NotFoundError("Employee record not found.");
  }

  const mergedInput: EmployeeFormInput = {
    employeeId: partial.employeeId ?? existing.employeeId,
    name: partial.name ?? existing.name,
    age:
      partial.age ?? (existing.age != null ? String(existing.age) : ""),
    email: partial.email ?? existing.email,
    phone: partial.phone ?? existing.phone ?? "",
  };

  const { errors, data } = validateEmployeeInput(mergedInput);
  if (!data) {
    throw new InvalidInputError("Please fix the highlighted fields.", errors);
  }

  try {
    const updated = await prisma.employee.update({
      where: { id: existing.id },
      data,
    });
    return serializeEmployee(updated);
  } catch (err) {
    if (isPrismaError(err, "P2002")) {
      handleDuplicateKeyError(err, data);
    }
    handleMissingRecord(err);
  }
}

export async function deleteEmployee(identifier: string): Promise<void> {
  await connectToDatabase();
  try {
    await prisma.employee.delete({
      where: buildIdentifierFilter(identifier),
    });
  } catch (err) {
    handleMissingRecord(err);
  }
}

export async function deleteEmployeesBulk(ids: string[]): Promise<number> {
  const validObjectIds = ids.filter((id) => OBJECT_ID_PATTERN.test(id.trim()));
  const empCodes = ids
    .filter((id) => !OBJECT_ID_PATTERN.test(id.trim()))
    .map((id) => id.trim().toUpperCase())
    .filter(Boolean);

  if (validObjectIds.length === 0 && empCodes.length === 0) {
    throw new InvalidInputError("Provide at least one valid employee id.");
  }

  await connectToDatabase();
  const orConditions: Prisma.EmployeeWhereInput[] = [];
  if (validObjectIds.length > 0) {
    orConditions.push({ id: { in: validObjectIds } });
  }
  if (empCodes.length > 0) {
    orConditions.push({ employeeId: { in: empCodes } });
  }

  const result = await prisma.employee.deleteMany({
    where: { OR: orConditions },
  });
  return result.count;
}
