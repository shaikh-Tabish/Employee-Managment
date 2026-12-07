import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { parseJsonBody, BadRequestError } from "@/lib/api-response";
import { createClaim, listClaims } from "@/lib/expenses-store";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const claims = await listClaims(employee.id);
    return NextResponse.json({ claims });
  } catch (err) { return asError(err, "Failed to load claims."); }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const category = String(body.category ?? "").trim();
    const amount = Number(body.amount);
    const description = String(body.description ?? "").trim();
    const receiptName = typeof body.receiptName === "string" ? body.receiptName : undefined;
    const receiptDataUrl = typeof body.receiptDataUrl === "string" ? body.receiptDataUrl : undefined;
    const travelRequestId = typeof body.travelRequestId === "string" ? body.travelRequestId : undefined;
    const errors: Record<string, string> = {};
    if (!category) errors.category = "Category is required.";
    if (!Number.isFinite(amount) || amount <= 0) errors.amount = "Enter a valid amount.";
    if (description.length < 5) errors.description = "Description is required.";
    if (amount > 500 && !receiptDataUrl) errors.receipt = "Receipt is required for claims above INR 500.";
    if (Object.keys(errors).length) throw new BadRequestError("Please fix the highlighted fields.", errors);
    const result = await createClaim({ employeeId: employee.id, employeeName: employee.name, employeeCode: employee.employeeId, travelRequestId, category, amount, description, receiptName, receiptDataUrl });
    return NextResponse.json(result, { status: 201 });
  } catch (err) { return asError(err, "Failed to submit claim."); }
}
