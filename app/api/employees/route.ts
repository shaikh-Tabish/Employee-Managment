import { NextRequest, NextResponse, connection } from "next/server";
import {
  parseSignupFormInput,
  validateSignupInput,
  type EmployeeSortField,
  type SortOrder,
} from "@/lib/employee";
import {
  BadRequestError,
  handleApiError,
  parseJsonBody,
} from "@/lib/api-response";
import {
  createEmployee,
  deleteEmployeesBulk,
  issueEmailOtp,
  listEmployees,
  nextEmployeeId,
} from "@/lib/employee-store";
import { trySendOtpEmail } from "@/Service/emailService";

const ALLOWED_SORT_FIELDS = new Set<EmployeeSortField>([
  "createdAt",
  "updatedAt",
  "employeeId",
  "name",
  "age",
]);

function parsePositiveInt(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export async function GET(request: NextRequest) {
  await connection();
  try {
    const params = request.nextUrl.searchParams;
    const rawSortBy = params.get("sortBy") as EmployeeSortField | null;
    const sortBy =
      rawSortBy && ALLOWED_SORT_FIELDS.has(rawSortBy) ? rawSortBy : "createdAt";
    const order: SortOrder = params.get("order") === "asc" ? "asc" : "desc";

    const result = await listEmployees({
      q: params.get("q") ?? params.get("search") ?? undefined,
      minAge: parsePositiveInt(params.get("minAge")),
      maxAge: parsePositiveInt(params.get("maxAge")),
      sortBy,
      order,
      page: parsePositiveInt(params.get("page")),
      limit: parsePositiveInt(params.get("limit")),
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err, "Failed to load employee records.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await parseJsonBody(request);
    const { errors, data, password } = validateSignupInput(
      parseSignupFormInput(body)
    );
    if (!data || !password) {
      throw new BadRequestError("Please fix the highlighted fields.", errors);
    }

    const employeeId = await nextEmployeeId();
    const employee = await createEmployee(
      { ...data, employeeId },
      password
    );

    // New accounts start as "registered" and only become "active" after the
    // 6-digit code sent to their email is verified.
    const otp = await issueEmailOtp(employee.email);
    const emailStatus = otp
      ? await trySendOtpEmail(otp.employee, otp.code)
      : {
          sent: false,
          error: "Could not prepare a verification code. Please request a new one.",
        };

    return NextResponse.json({ employee, emailStatus }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "Failed to save employee record.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await parseJsonBody(request);
    const ids =
      body && typeof body === "object" && "ids" in body && Array.isArray(body.ids)
        ? body.ids.map((item) => String(item))
        : [];

    const deletedCount = await deleteEmployeesBulk(ids);
    return NextResponse.json({ ok: true, deletedCount });
  } catch (err) {
    return handleApiError(err, "Failed to delete employee records.");
  }
}
