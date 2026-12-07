export type LeaveType = "CASUAL" | "SICK" | "EARNED" | "COMP_OFF" | "WFH";
export type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  reviewerNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Holiday {
  id: string;
  date: string;
  name: string;
  type: string;
  year: number;
}

export interface LeaveBalanceItem {
  type: LeaveType;
  label: string;
  total: number;
  used: number;
  pending: number;
  remaining: number;
}

export interface LeaveInput {
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}

export type LeaveFieldErrors = Partial<Record<keyof LeaveInput, string>>;

export const LEAVE_TYPES: { value: LeaveType; label: string; description: string }[] = [
  { value: "CASUAL", label: "Casual Leave", description: "Personal or short-notice leave." },
  { value: "SICK", label: "Sick Leave", description: "Illness or medical appointment." },
  { value: "EARNED", label: "Earned Leave", description: "Planned time off from earned balance." },
  { value: "COMP_OFF", label: "Comp-off", description: "Time off for extra work done." },
  { value: "WFH", label: "Work From Home", description: "Work remotely for the day." },
];

export const LEAVE_ALLOWANCES: Record<LeaveType, number> = {
  CASUAL: 12,
  SICK: 10,
  EARNED: 15,
  COMP_OFF: 12,
  WFH: 24,
};

export function leaveTypeLabel(type: LeaveType): string {
  return LEAVE_TYPES.find((item) => item.value === type)?.label ?? type;
}

export function parseLeaveInput(body: unknown): LeaveInput {
  const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  return {
    type: String(record.type ?? "").trim().toUpperCase() as LeaveType,
    startDate: String(record.startDate ?? "").trim(),
    endDate: String(record.endDate ?? "").trim(),
    reason: String(record.reason ?? ""),
  };
}

function parseDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function countLeaveDays(startDate: string, endDate: string): number {
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (!start || !end) return 0;
  const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
  if (diff < 0) return 0;
  if (diff === 0) return 1;

  let count = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

export function validateLeaveInput(input: LeaveInput): {
  errors: LeaveFieldErrors;
  data: (LeaveInput & { days: number; start: Date; end: Date }) | null;
} {
  const errors: LeaveFieldErrors = {};
  const allowed = new Set(LEAVE_TYPES.map((item) => item.value));
  const reason = input.reason.trim().replace(/\s+/g, " ");

  if (!allowed.has(input.type)) {
    errors.type = "Select a valid request type.";
  }

  const start = parseDate(input.startDate);
  const end = parseDate(input.endDate);
  if (!start) {
    errors.startDate = "Start date is required.";
  }
  if (!end) {
    errors.endDate = "End date is required.";
  }
  if (start && end && end < start) {
    errors.endDate = "End date cannot be before start date.";
  }

  const days = start && end ? countLeaveDays(input.startDate, input.endDate) : 0;
  if (start && end && days <= 0) {
    errors.endDate = "Select at least one weekday.";
  }

  if (!reason) {
    errors.reason = "Reason is required.";
  } else if (reason.length < 5 || reason.length > 300) {
    errors.reason = "Reason must be between 5 and 300 characters.";
  }

  if (Object.keys(errors).length > 0 || !start || !end) {
    return { errors, data: null };
  }

  return {
    errors: {},
    data: { type: input.type, startDate: input.startDate, endDate: input.endDate, reason, days, start, end },
  };
}

export function formatLeaveDate(value: string): string {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
