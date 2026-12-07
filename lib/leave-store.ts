import type { LeaveRequest as PrismaLeaveRequest, Holiday as PrismaHoliday } from "@/lib/generated/prisma/client";
import { connectToDatabase, prisma } from "./prisma";
import { NotFoundError, InvalidInputError } from "./employee-store";
import {
  LEAVE_ALLOWANCES,
  LEAVE_TYPES,
  type Holiday,
  type LeaveBalanceItem,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
} from "./leave";

export class LeaveConflictError extends Error {}

function serializeLeave(row: PrismaLeaveRequest): LeaveRequest {
  return {
    id: row.id,
    employeeId: row.employeeId,
    employeeName: row.employeeName,
    employeeCode: row.employeeCode,
    type: row.type as LeaveType,
    startDate: row.startDate.toISOString(),
    endDate: row.endDate.toISOString(),
    days: row.days,
    reason: row.reason,
    status: row.status as LeaveStatus,
    reviewerNote: row.reviewerNote ?? null,
    reviewedBy: row.reviewedBy ?? null,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeHoliday(row: PrismaHoliday): Holiday {
  return {
    id: row.id,
    date: row.date.toISOString(),
    name: row.name,
    type: row.type,
    year: row.year,
  };
}



export async function listLeaveRequests(employeeId: string): Promise<LeaveRequest[]> {
  await connectToDatabase();
  const rows = await prisma.leaveRequest.findMany({
    where: { employeeId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return rows.map(serializeLeave);
}

export async function getLeaveBalances(employeeId: string): Promise<LeaveBalanceItem[]> {
  await connectToDatabase();
  const rows = await prisma.leaveRequest.findMany({
    where: { employeeId, status: { in: ["PENDING", "APPROVED"] } },
    select: { type: true, days: true, status: true },
  });

  return LEAVE_TYPES.map((item) => {
    const used = rows
      .filter((row) => row.type === item.value && row.status === "APPROVED")
      .reduce((sum, row) => sum + row.days, 0);
    const pending = rows
      .filter((row) => row.type === item.value && row.status === "PENDING")
      .reduce((sum, row) => sum + row.days, 0);
    const total = LEAVE_ALLOWANCES[item.value];
    return {
      type: item.value,
      label: item.label,
      total,
      used,
      pending,
      remaining: Math.max(0, total - used - pending),
    };
  });
}

export interface CreateLeaveRequest {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  type: LeaveType;
  startDate: Date;
  endDate: Date;
  days: number;
  reason: string;
}

export async function createLeaveRequest(input: CreateLeaveRequest): Promise<LeaveRequest> {
  await connectToDatabase();

  const balance = (await getLeaveBalances(input.employeeId)).find((item) => item.type === input.type);
  if (!balance) {
    throw new InvalidInputError("Invalid leave type.");
  }
  if (input.days > balance.remaining) {
    throw new InvalidInputError(
      `Not enough ${balance.label.toLowerCase()} balance. Remaining: ${balance.remaining} day(s).`
    );
  }

  const overlap = await prisma.leaveRequest.findFirst({
    where: {
      employeeId: input.employeeId,
      status: { in: ["PENDING", "APPROVED"] },
      startDate: { lte: input.endDate },
      endDate: { gte: input.startDate },
    },
  });
  if (overlap) {
    throw new LeaveConflictError(
      "You already have a pending or approved request that overlaps these dates."
    );
  }

  const created = await prisma.leaveRequest.create({
    data: {
      employeeId: input.employeeId,
      employeeName: input.employeeName,
      employeeCode: input.employeeCode,
      type: input.type,
      startDate: input.startDate,
      endDate: input.endDate,
      days: input.days,
      reason: input.reason,
      status: "PENDING",
    },
  });

  return serializeLeave(created);
}

export async function reviewLeaveRequest(
  requestId: string,
  status: "APPROVED" | "REJECTED",
  reviewerName: string,
  note?: string
): Promise<LeaveRequest> {
  await connectToDatabase();
  const existing = await prisma.leaveRequest.findUnique({ where: { id: requestId } });
  if (!existing) {
    throw new NotFoundError("Leave request not found.");
  }
  if (existing.status !== "PENDING") {
    throw new InvalidInputError("Only pending requests can be reviewed.");
  }

  const updated = await prisma.leaveRequest.update({
    where: { id: requestId },
    data: {
      status,
      reviewerNote: note?.trim() ? note.trim().slice(0, 200) : null,
      reviewedBy: reviewerName,
      reviewedAt: new Date(),
    },
  });
  return serializeLeave(updated);
}

export async function cancelLeaveRequest(requestId: string, employeeId: string): Promise<LeaveRequest> {
  await connectToDatabase();
  const existing = await prisma.leaveRequest.findUnique({ where: { id: requestId } });
  if (!existing || existing.employeeId !== employeeId) {
    throw new NotFoundError("Leave request not found.");
  }
  if (existing.status !== "PENDING") {
    throw new InvalidInputError("Only pending requests can be cancelled.");
  }
  const updated = await prisma.leaveRequest.update({
    where: { id: requestId },
    data: { status: "CANCELLED" },
  });
  return serializeLeave(updated);
}

const DEFAULT_HOLIDAYS: { date: string; name: string; type: string }[] = [
  { date: "2026-01-01", name: "New Year's Day", type: "Public Holiday" },
  { date: "2026-01-26", name: "Republic Day", type: "Public Holiday" },
  { date: "2026-03-04", name: "Holi", type: "Public Holiday" },
  { date: "2026-03-20", name: "Eid al-Fitr (observed)", type: "Public Holiday" },
  { date: "2026-04-03", name: "Good Friday", type: "Public Holiday" },
  { date: "2026-04-14", name: "Ambedkar Jayanti", type: "Public Holiday" },
  { date: "2026-05-01", name: "Labour Day", type: "Public Holiday" },
  { date: "2026-08-15", name: "Independence Day", type: "Public Holiday" },
  { date: "2026-08-28", name: "Raksha Bandhan", type: "Optional Holiday" },
  { date: "2026-09-14", name: "Ganesh Chaturthi", type: "Public Holiday" },
  { date: "2026-10-02", name: "Gandhi Jayanti", type: "Public Holiday" },
  { date: "2026-10-20", name: "Dussehra", type: "Public Holiday" },
  { date: "2026-11-08", name: "Diwali", type: "Public Holiday" },
  { date: "2026-11-09", name: "Diwali (observed)", type: "Optional Holiday" },
  { date: "2026-12-25", name: "Christmas Day", type: "Public Holiday" },
];

async function ensureHolidays(year: number): Promise<void> {
  await connectToDatabase();
  const count = await prisma.holiday.count({ where: { year } });
  if (count > 0) return;

  const defaults = DEFAULT_HOLIDAYS.filter((h) => h.date.startsWith(String(year)));
  if (defaults.length === 0) return;

  await prisma.holiday.createMany({
    data: defaults.map((h) => ({
      date: new Date(`${h.date}T00:00:00.000Z`),
      name: h.name,
      type: h.type,
      year,
    })),
  });
}

export async function listHolidays(year: number): Promise<Holiday[]> {
  await ensureHolidays(year);
  const rows = await prisma.holiday.findMany({
    where: { year },
    orderBy: { date: "asc" },
  });
  return rows.map(serializeHoliday);
}

export async function listPendingLeaveRequests(): Promise<LeaveRequest[]> {
  await connectToDatabase();
  const rows = await prisma.leaveRequest.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  return rows.map(serializeLeave);
}

export function toDateKey(value: string): string {
  return value.slice(0, 10);
}
