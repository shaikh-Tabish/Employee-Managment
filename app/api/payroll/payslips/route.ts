import { NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { ensureSamplePayslips, listPayslips } from "@/lib/payroll-store";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    await ensureSamplePayslips(employee);
    const payslips = await listPayslips(employee.id);
    return NextResponse.json({ payslips });
  } catch (err) {
    return asError(err, "Failed to load payslips.");
  }
}
