import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getEmployeeById } from "@/lib/employee-store";
import { sendWelcomeEmail } from "@/Service/emailService";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  try {
    const employee = await getEmployeeById(id);
    const data = await sendWelcomeEmail(employee);
    return NextResponse.json({
      ok: true,
      id: data?.id ?? null,
      to: employee.email,
    });
  } catch (err) {
    return handleApiError(err, "Failed to send welcome email.");
  }
}
