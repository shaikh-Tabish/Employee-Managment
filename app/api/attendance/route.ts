import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { checkIn, checkOut, getTodayAttendance, listAttendance, listMySchedule } from "@/lib/attendance-store";
import { parseJsonBody, BadRequestError } from "@/lib/api-response";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const [today, history, schedule] = await Promise.all([
      getTodayAttendance(employee.id),
      listAttendance(employee.id),
      listMySchedule(employee.id),
    ]);
    return NextResponse.json({
      today,
      history,
      schedule,
      office: {
        lat: Number(process.env.NEXT_PUBLIC_OFFICE_LAT ?? 19.076),
        lng: Number(process.env.NEXT_PUBLIC_OFFICE_LNG ?? 72.8777),
        radiusMeters: Number(process.env.NEXT_PUBLIC_OFFICE_RADIUS_M ?? 250),
        name: process.env.NEXT_PUBLIC_OFFICE_NAME ?? "Head Office",
      },
    });
  } catch (err) {
    return asError(err, "Failed to load attendance.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const action = String(body.action ?? "");
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new BadRequestError("Location is required. Please allow location access.");
    }
    const payload = {
      employeeId: employee.id,
      employeeName: employee.name,
      employeeCode: employee.employeeId,
      lat,
      lng,
      accuracy: typeof body.accuracy === "number" ? body.accuracy : undefined,
      address: typeof body.address === "string" ? body.address : undefined,
      selfieDataUrl: typeof body.selfieDataUrl === "string" ? body.selfieDataUrl : undefined,
      workNotes: typeof body.workNotes === "string" ? body.workNotes : undefined,
    };

    if (action === "check-in") {
      const result = await checkIn(payload);
      return NextResponse.json(result, { status: 201 });
    }
    if (action === "check-out") {
      const result = await checkOut(payload);
      return NextResponse.json(result);
    }
    throw new BadRequestError("Unknown attendance action.");
  } catch (err) {
    return asError(err, "Failed to save attendance.");
  }
}
