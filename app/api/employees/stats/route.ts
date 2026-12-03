import { NextResponse, connection } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getEmployeeStats } from "@/lib/employee-store";

export async function GET() {
  await connection();
  try {
    const stats = await getEmployeeStats();
    return NextResponse.json({ stats });
  } catch (err) {
    return handleApiError(err, "Failed to compute employee statistics.");
  }
}
