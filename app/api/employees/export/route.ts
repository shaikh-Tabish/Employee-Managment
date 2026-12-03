import { NextRequest, NextResponse, connection } from "next/server";
import { employeesToCsv } from "@/lib/employee";
import { handleApiError } from "@/lib/api-response";
import { getEmployees } from "@/lib/employee-store";

export async function GET(request: NextRequest) {
  await connection();
  try {
    const q = request.nextUrl.searchParams.get("q") ?? undefined;
    const employees = await getEmployees(q);
    const csv = employeesToCsv(employees);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="employees.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err, "Failed to export employee CSV.");
  }
}
