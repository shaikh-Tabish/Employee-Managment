import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import { listHolidays } from "@/lib/leave-store";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }

    const url = new URL(request.url);
    const yearParam = Number(url.searchParams.get("year"));
    const year =
      Number.isInteger(yearParam) && yearParam >= 2020 && yearParam <= 2100
        ? yearParam
        : new Date().getUTCFullYear();

    const holidays = await listHolidays(year);
    return NextResponse.json({ year, holidays });
  } catch (err) {
    return handleApiError(err, "Failed to load holiday calendar.");
  }
}
