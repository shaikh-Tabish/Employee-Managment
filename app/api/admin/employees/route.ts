import { NextRequest, NextResponse, connection } from "next/server";
import {
  BadRequestError,
  handleApiError,
  parseJsonBody,
} from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { isAdminConfigured, isAdminEmail } from "@/lib/admin";
import {
  listAllEmployeesForAdmin,
  updateAdminEmployee,
  type AdminEmployeeUpdate,
} from "@/lib/admin-store";

function parseOptionalText(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new BadRequestError(`${field} must be text.`);
  }
  return value.trim().slice(0, 120) || null;
}

export async function GET() {
  await connection();
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const employee = await getEmployeeById(session.employeeId);
    if (!isAdminConfigured()) {
      return NextResponse.json(
        { error: "ADMIN_EMAILS is not configured in environment variables." },
        { status: 503 }
      );
    }
    if (!isAdminEmail(employee.email)) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      );
    }

    const employees = await listAllEmployeesForAdmin();
    return NextResponse.json({ employees, adminEmail: employee.email });
  } catch (err) {
    return handleApiError(err, "Failed to load employee list.");
  }
}

export async function PATCH(request: NextRequest) {
  await connection();
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const admin = await getEmployeeById(session.employeeId);
    if (!isAdminConfigured()) {
      return NextResponse.json(
        { error: "ADMIN_EMAILS is not configured in environment variables." },
        { status: 503 }
      );
    }
    if (!isAdminEmail(admin.email)) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      );
    }

    const body = await parseJsonBody(request);
    const record = (body && typeof body === "object" ? body : {}) as Record<
      string,
      unknown
    >;
    const id = String(record.id ?? "").trim();
    if (!id) {
      throw new BadRequestError("Employee id is required.");
    }

    const update: AdminEmployeeUpdate = {};
    let hasChanges = false;

    if ("jobTitle" in record) {
      update.jobTitle = parseOptionalText(record.jobTitle, "Designation");
      hasChanges = true;
    }

    if ("department" in record) {
      update.department = parseOptionalText(record.department, "Department");
      hasChanges = true;
    }

    if ("status" in record) {
      const status = String(record.status ?? "").trim().toLowerCase();
      if (status !== "active" && status !== "registered") {
        throw new BadRequestError("Status must be active or registered.");
      }
      if (admin.id === id && status !== "active") {
        throw new BadRequestError(
          "You cannot deactivate your own admin account."
        );
      }
      update.status = status;
      hasChanges = true;
    }

    if (!hasChanges) {
      throw new BadRequestError(
        "Provide at least one field to update: jobTitle, department, or status."
      );
    }

    const updated = await updateAdminEmployee(id, update);
    return NextResponse.json({ employee: updated });
  } catch (err) {
    return handleApiError(err, "Failed to update employee.");
  }
}
