import { NextRequest, NextResponse, connection } from "next/server";
import {
  extractPartialEmployeeInput,
  parseEmployeeFormInput,
  validateEmployeeInput,
} from "@/lib/employee";
import {
  BadRequestError,
  handleApiError,
  parseJsonBody,
} from "@/lib/api-response";
import {
  deleteEmployee,
  getEmployeeById,
  patchEmployee,
  updateEmployee,
} from "@/lib/employee-store";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  await connection();
  const { id } = await context.params;
  try {
    const employee = await getEmployeeById(id);
    return NextResponse.json({ employee });
  } catch (err) {
    return handleApiError(err, "Failed to load employee record.");
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  try {
    const body = await parseJsonBody(request);
    const { errors, data } = validateEmployeeInput(parseEmployeeFormInput(body));
    if (!data) {
      throw new BadRequestError("Please fix the highlighted fields.", errors);
    }

    const employee = await updateEmployee(id, data);
    return NextResponse.json({ employee });
  } catch (err) {
    return handleApiError(err, "Failed to update employee record.");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  try {
    const body = await parseJsonBody(request);
    const partial = extractPartialEmployeeInput(body);
    const employee = await patchEmployee(id, partial);
    return NextResponse.json({ employee });
  } catch (err) {
    return handleApiError(err, "Failed to update employee record.");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  try {
    await deleteEmployee(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "Failed to delete employee record.");
  }
}
