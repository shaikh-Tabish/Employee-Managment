import { connectToDatabase, prisma } from "./prisma";
import { DEFAULT_OFFICE, haversineMeters, todayUtc, type AttendanceRecord, type AttendanceRegularization, type Shift, type ShiftSchedule } from "./attendance";
import { NotFoundError, InvalidInputError } from "./employee-store";

function mapAttendance(row: { id: string; employeeId: string; employeeName: string; employeeCode: string; date: Date; checkInAt: Date | null; checkOutAt: Date | null; checkInLat: number | null; checkInLng: number | null; checkInAddress: string | null; checkOutLat: number | null; checkOutLng: number | null; checkOutAddress: string | null; withinFence: boolean | null; distanceMeters: number | null; selfieDataUrl: string | null; shiftName: string | null; status: "PRESENT" | "HALF_DAY" | "ABSENT" | "WFH"; workNotes: string | null }): AttendanceRecord {
  return {
    id: row.id, employeeId: row.employeeId, employeeName: row.employeeName, employeeCode: row.employeeCode,
    date: row.date.toISOString(), checkInAt: row.checkInAt?.toISOString() ?? null, checkOutAt: row.checkOutAt?.toISOString() ?? null,
    checkInLat: row.checkInLat ?? null, checkInLng: row.checkInLng ?? null, checkInAddress: row.checkInAddress ?? null,
    checkOutLat: row.checkOutLat ?? null, checkOutLng: row.checkOutLng ?? null, checkOutAddress: row.checkOutAddress ?? null,
    withinFence: row.withinFence ?? null, distanceMeters: row.distanceMeters ?? null, selfieDataUrl: row.selfieDataUrl ?? null,
    shiftName: row.shiftName ?? null, status: row.status, workNotes: row.workNotes ?? null,
  };
}

function mapReg(row: { id: string; employeeId: string; employeeName: string; employeeCode: string; date: Date; requestedCheckIn: Date | null; requestedCheckOut: Date | null; reason: string; status: "PENDING" | "APPROVED" | "REJECTED"; reviewerNote: string | null; reviewedBy: string | null; createdAt: Date }): AttendanceRegularization {
  return {
    id: row.id, employeeId: row.employeeId, employeeName: row.employeeName, employeeCode: row.employeeCode,
    date: row.date.toISOString(), requestedCheckIn: row.requestedCheckIn?.toISOString() ?? null,
    requestedCheckOut: row.requestedCheckOut?.toISOString() ?? null, reason: row.reason, status: row.status,
    reviewerNote: row.reviewerNote ?? null, reviewedBy: row.reviewedBy ?? null, createdAt: row.createdAt.toISOString(),
  };
}

export async function ensureDefaultShift(): Promise<Shift> {
  await connectToDatabase();
  const existing = await prisma.shift.findFirst({ where: { isDefault: true } });
  if (existing) return { id: existing.id, name: existing.name, startTime: existing.startTime, endTime: existing.endTime, timezone: existing.timezone, workingDays: existing.workingDays, isDefault: existing.isDefault };
  const created = await prisma.shift.create({ data: { name: "General Shift", startTime: "09:30", endTime: "18:30", timezone: "Asia/Kolkata", workingDays: "Mon,Tue,Wed,Thu,Fri", isDefault: true } });
  return { id: created.id, name: created.name, startTime: created.startTime, endTime: created.endTime, timezone: created.timezone, workingDays: created.workingDays, isDefault: created.isDefault };
}

export async function listShifts(): Promise<Shift[]> {
  await connectToDatabase();
  const rows = await prisma.shift.findMany({ orderBy: { createdAt: "asc" } });
  if (rows.length === 0) return [await ensureDefaultShift()];
  return rows.map((s) => ({ id: s.id, name: s.name, startTime: s.startTime, endTime: s.endTime, timezone: s.timezone, workingDays: s.workingDays, isDefault: s.isDefault }));
}

export async function getTodayAttendance(employeeId: string): Promise<AttendanceRecord | null> {
  await connectToDatabase();
  const date = todayUtc();
  const row = await prisma.attendanceRecord.findFirst({ where: { employeeId, date } });
  return row ? mapAttendance(row) : null;
}

export async function listAttendance(employeeId: string): Promise<AttendanceRecord[]> {
  await connectToDatabase();
  const rows = await prisma.attendanceRecord.findMany({ where: { employeeId }, orderBy: { date: "desc" }, take: 30 });
  return rows.map(mapAttendance);
}

export async function checkIn(input: { employeeId: string; employeeName: string; employeeCode: string; lat: number; lng: number; accuracy?: number; address?: string; selfieDataUrl?: string; workNotes?: string; }) {
  await connectToDatabase();
  const date = todayUtc();
  const existing = await prisma.attendanceRecord.findFirst({ where: { employeeId: input.employeeId, date } });
  if (existing?.checkInAt) throw new InvalidInputError("You have already checked in today.");
  const distance = haversineMeters(input.lat, input.lng, DEFAULT_OFFICE.latitude, DEFAULT_OFFICE.longitude);
  const withinFence = distance <= DEFAULT_OFFICE.radiusMeters;
  const shift = await ensureDefaultShift();
  const data = {
    employeeId: input.employeeId, employeeName: input.employeeName, employeeCode: input.employeeCode, date,
    checkInAt: new Date(), checkInLat: input.lat, checkInLng: input.lng, checkInAccuracy: input.accuracy ?? null,
    checkInAddress: input.address?.slice(0, 200) ?? null, withinFence, distanceMeters: distance,
    selfieDataUrl: input.selfieDataUrl?.startsWith("data:image/") ? input.selfieDataUrl.slice(0, 2_500_000) : null,
    shiftName: shift.name, status: "PRESENT" as const, workNotes: input.workNotes?.slice(0, 300) ?? null,
  };
  const row = existing
    ? await prisma.attendanceRecord.update({ where: { id: existing.id }, data })
    : await prisma.attendanceRecord.create({ data });
  return { record: mapAttendance(row), distanceMeters: distance, withinFence, office: DEFAULT_OFFICE };
}

export async function checkOut(input: { employeeId: string; lat: number; lng: number; accuracy?: number; address?: string; workNotes?: string; }) {
  await connectToDatabase();
  const date = todayUtc();
  const existing = await prisma.attendanceRecord.findFirst({ where: { employeeId: input.employeeId, date } });
  if (!existing?.checkInAt) throw new InvalidInputError("You need to check in before checking out.");
  if (existing.checkOutAt) throw new InvalidInputError("You have already checked out today.");
  const distance = haversineMeters(input.lat, input.lng, DEFAULT_OFFICE.latitude, DEFAULT_OFFICE.longitude);
  const row = await prisma.attendanceRecord.update({
    where: { id: existing.id },
    data: {
      checkOutAt: new Date(), checkOutLat: input.lat, checkOutLng: input.lng, checkOutAccuracy: input.accuracy ?? null,
      checkOutAddress: input.address?.slice(0, 200) ?? null,
      workNotes: input.workNotes?.slice(0, 300) ?? existing.workNotes,
      status: "PRESENT",
    },
  });
  return { record: mapAttendance(row), distanceMeters: distance, withinFence: distance <= DEFAULT_OFFICE.radiusMeters, office: DEFAULT_OFFICE };
}

export async function listRegularizations(employeeId: string): Promise<AttendanceRegularization[]> {
  await connectToDatabase();
  const rows = await prisma.attendanceRegularization.findMany({ where: { employeeId }, orderBy: { createdAt: "desc" }, take: 50 });
  return rows.map(mapReg);
}

export async function listPendingRegularizations(): Promise<AttendanceRegularization[]> {
  await connectToDatabase();
  const rows = await prisma.attendanceRegularization.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 200 });
  return rows.map(mapReg);
}

export async function createRegularization(input: { employeeId: string; employeeName: string; employeeCode: string; date: Date; requestedCheckIn: Date | null; requestedCheckOut: Date | null; reason: string; }) {
  await connectToDatabase();
  const row = await prisma.attendanceRegularization.create({ data: { ...input, status: "PENDING" } });
  return mapReg(row);
}

export async function reviewRegularization(id: string, status: "APPROVED" | "REJECTED", reviewerName: string, note?: string) {
  await connectToDatabase();
  const existing = await prisma.attendanceRegularization.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Regularization request not found.");
  if (existing.status !== "PENDING") throw new InvalidInputError("Only pending requests can be reviewed.");

  const row = await prisma.attendanceRegularization.update({
    where: { id },
    data: { status, reviewerNote: note?.slice(0, 200) || null, reviewedBy: reviewerName, reviewedAt: new Date() },
  });

  if (status === "APPROVED") {
    const date = existing.date;
    const attendance = await prisma.attendanceRecord.findFirst({ where: { employeeId: existing.employeeId, date } });
    const payload = {
      employeeId: existing.employeeId, employeeName: existing.employeeName, employeeCode: existing.employeeCode,
      date, checkInAt: existing.requestedCheckIn ?? attendance?.checkInAt ?? null,
      checkOutAt: existing.requestedCheckOut ?? attendance?.checkOutAt ?? null,
      status: "PRESENT" as const, workNotes: `Regularized: ${existing.reason}`.slice(0, 300),
    };
    if (attendance) await prisma.attendanceRecord.update({ where: { id: attendance.id }, data: payload });
    else await prisma.attendanceRecord.create({ data: payload });
  }
  return mapReg(row);
}

export async function listMySchedule(employeeId: string): Promise<ShiftSchedule[]> {
  await connectToDatabase();
  const start = todayUtc();
  const end = new Date(start); end.setUTCDate(end.getUTCDate() + 14);
  const rows = await prisma.shiftSchedule.findMany({ where: { employeeId, date: { gte: start, lt: end } }, orderBy: { date: "asc" } });
  return rows.map((r) => ({ id: r.id, employeeId: r.employeeId, employeeName: r.employeeName, employeeCode: r.employeeCode, shiftId: r.shiftId, shiftName: r.shiftName, startTime: r.startTime, endTime: r.endTime, date: r.date.toISOString() }));
}

export async function assignSchedule(input: { employeeId: string; employeeName: string; employeeCode: string; shiftId: string; date: Date; }) {
  await connectToDatabase();
  const shift = await prisma.shift.findUnique({ where: { id: input.shiftId } });
  if (!shift) throw new NotFoundError("Shift not found.");
  const row = await prisma.shiftSchedule.create({
    data: { employeeId: input.employeeId, employeeName: input.employeeName, employeeCode: input.employeeCode, shiftId: shift.id, shiftName: shift.name, startTime: shift.startTime, endTime: shift.endTime, date: input.date },
  });
  return { id: row.id, employeeId: row.employeeId, employeeName: row.employeeName, employeeCode: row.employeeCode, shiftId: row.shiftId, shiftName: row.shiftName, startTime: row.startTime, endTime: row.endTime, date: row.date.toISOString() };
}


