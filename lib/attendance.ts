export type AttendanceStatus = "PRESENT" | "HALF_DAY" | "ABSENT" | "WFH";
export type RegularizationStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  timezone: string;
  workingDays: string;
  isDefault: boolean;
}

export interface ShiftSchedule {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  shiftId: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  date: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  date: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  checkInLat: number | null;
  checkInLng: number | null;
  checkInAddress: string | null;
  checkOutLat: number | null;
  checkOutLng: number | null;
  checkOutAddress: string | null;
  withinFence: boolean | null;
  distanceMeters: number | null;
  selfieDataUrl: string | null;
  shiftName: string | null;
  status: AttendanceStatus;
  workNotes: string | null;
}

export interface AttendanceRegularization {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  date: string;
  requestedCheckIn: string | null;
  requestedCheckOut: string | null;
  reason: string;
  status: RegularizationStatus;
  reviewerNote: string | null;
  reviewedBy: string | null;
  createdAt: string;
}

export interface OfficeLocation {
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export const DEFAULT_OFFICE: OfficeLocation = {
  name: "Head Office",
  latitude: Number(process.env.NEXT_PUBLIC_OFFICE_LAT ?? 19.076),
  longitude: Number(process.env.NEXT_PUBLIC_OFFICE_LNG ?? 72.8777),
  radiusMeters: Number(process.env.NEXT_PUBLIC_OFFICE_RADIUS_M ?? 250),
};

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function parseDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function formatTime(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}
