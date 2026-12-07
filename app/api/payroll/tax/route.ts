import { NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { ensureSamplePayslips, getAnnualStatement, getOrCreateTaxComputation } from "@/lib/payroll-store";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    await ensureSamplePayslips(employee);
    const url = new URL(request.url);
    const year = Number(url.searchParams.get("year")) || new Date().getUTCFullYear();
    const fy = url.searchParams.get("fy") || `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
    const [tax, annual] = await Promise.all([
      getOrCreateTaxComputation(employee, fy),
      getAnnualStatement(employee.id, year),
    ]);
    return NextResponse.json({ tax, annual });
  } catch (err) {
    return asError(err, "Failed to load tax details.");
  }
}
