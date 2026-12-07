import { connectToDatabase, prisma } from "./prisma";
import { InvalidInputError, NotFoundError } from "./employee-store";

export type TravelDTO = { id: string; destination: string; purpose: string; startDate: string; endDate: string; estimatedCost: number; status: string; reviewerNote: string | null; createdAt: string };
export type ClaimDTO = { id: string; category: string; amount: number; description: string; receiptName: string | null; receiptDataUrl: string | null; status: string; policyFlags: string[]; reviewerNote: string | null; travelRequestId: string | null; createdAt: string };

function mapTravel(r: { id: string; destination: string; purpose: string; startDate: Date; endDate: Date; estimatedCost: number; status: string; reviewerNote: string | null; createdAt: Date }): TravelDTO {
  return { id: r.id, destination: r.destination, purpose: r.purpose, startDate: r.startDate.toISOString(), endDate: r.endDate.toISOString(), estimatedCost: r.estimatedCost, status: r.status, reviewerNote: r.reviewerNote ?? null, createdAt: r.createdAt.toISOString() };
}
function mapClaim(r: { id: string; category: string; amount: number; description: string; receiptName: string | null; receiptDataUrl: string | null; status: string; policyFlags: string[]; reviewerNote: string | null; travelRequestId: string | null; createdAt: Date }): ClaimDTO {
  return { id: r.id, category: r.category, amount: r.amount, description: r.description, receiptName: r.receiptName ?? null, receiptDataUrl: r.receiptDataUrl ?? null, status: r.status, policyFlags: r.policyFlags ?? [], reviewerNote: r.reviewerNote ?? null, travelRequestId: r.travelRequestId ?? null, createdAt: r.createdAt.toISOString() };
}

export async function listTravelRequests(employeeId: string) {
  await connectToDatabase();
  const rows = await prisma.travelRequest.findMany({ where: { employeeId }, orderBy: { createdAt: "desc" }, take: 50 });
  return rows.map(mapTravel);
}

export async function createTravelRequest(input: { employeeId: string; employeeName: string; employeeCode: string; destination: string; purpose: string; startDate: Date; endDate: Date; estimatedCost: number; }) {
  await connectToDatabase();
  if (input.endDate < input.startDate) throw new InvalidInputError("End date cannot be before start date.");
  if (input.estimatedCost < 0) throw new InvalidInputError("Estimated cost must be valid.");
  const row = await prisma.travelRequest.create({ data: { ...input, status: "SUBMITTED" } });
  return mapTravel(row);
}

export function evaluateClaimPolicy(input: { category: string; amount: number; hasReceipt: boolean; description: string }) {
  const flags: string[] = [];
  const limits: Record<string, number> = { Meals: 1500, Lodging: 8000, Transport: 5000, Fuel: 3000, "Office Supplies": 2000, Other: 5000 };
  const limit = limits[input.category] ?? 5000;
  if (input.amount > limit) flags.push(`Amount exceeds ${input.category} policy limit of INR ${limit}.`);
  if (input.amount > 500 && !input.hasReceipt) flags.push("Receipt is required for claims above INR 500.");
  if (input.amount <= 0) flags.push("Amount must be greater than zero.");
  if (input.description.trim().length < 5) flags.push("Description is too short.");
  return { flags, limit, withinPolicy: flags.length === 0 };
}

export async function listClaims(employeeId: string) {
  await connectToDatabase();
  const rows = await prisma.reimbursementClaim.findMany({ where: { employeeId }, orderBy: { createdAt: "desc" }, take: 50 });
  return rows.map(mapClaim);
}

export async function createClaim(input: { employeeId: string; employeeName: string; employeeCode: string; travelRequestId?: string; category: string; amount: number; description: string; receiptName?: string; receiptDataUrl?: string; }) {
  await connectToDatabase();
  const policy = evaluateClaimPolicy({ category: input.category, amount: input.amount, hasReceipt: !!input.receiptDataUrl, description: input.description });
  if (input.amount <= 0) throw new InvalidInputError("Amount must be greater than zero.");
  const row = await prisma.reimbursementClaim.create({
    data: {
      employeeId: input.employeeId, employeeName: input.employeeName, employeeCode: input.employeeCode,
      travelRequestId: input.travelRequestId || null, category: input.category, amount: input.amount,
      description: input.description.trim(), receiptName: input.receiptName || null,
      receiptDataUrl: input.receiptDataUrl?.startsWith("data:") ? input.receiptDataUrl.slice(0, 2500000) : null,
      status: "SUBMITTED", policyFlags: policy.flags,
    },
  });
  return { claim: mapClaim(row), policy };
}

export async function reviewClaim(id: string, status: "APPROVED" | "REJECTED" | "PAID", reviewerName: string, note?: string) {
  await connectToDatabase();
  const existing = await prisma.reimbursementClaim.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Claim not found.");
  const row = await prisma.reimbursementClaim.update({ where: { id }, data: { status, reviewerNote: note?.slice(0, 200) || null, reviewedBy: reviewerName } });
  return mapClaim(row);
}
