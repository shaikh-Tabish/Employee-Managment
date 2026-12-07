import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { parseJsonBody, BadRequestError } from "@/lib/api-response";
import { createAppraisal, listAppraisals, listTeamAppraisals, reviewAppraisal } from "@/lib/performance-store";

function isAdmin(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim(); if (!raw) return true;
  return raw.split(",").map((v) => v.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}

export async function GET() {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const [mine, team] = await Promise.all([listAppraisals(e.id), isAdmin(e.email) ? listTeamAppraisals() : Promise.resolve([])]);
    return NextResponse.json({ appraisals: mine, team, canReview: isAdmin(e.email) });
  } catch (err) { return asError(err, "Failed to load appraisals."); }
}
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const appraisal = await createAppraisal({ ...body, employeeId: e.id, employeeName: e.name, employeeCode: e.employeeId });
    return NextResponse.json({ appraisal }, { status: 201 });
  } catch (err) { return asError(err, "Failed to submit appraisal."); }
}
export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    if (!isAdmin(e.email)) return NextResponse.json({ error: "Not allowed to review appraisals." }, { status: 403 });
    const body = await parseJsonBody(request) as Record<string, unknown>;
    const id = String(body.id ?? "");
    if (!id) throw new BadRequestError("Appraisal id is required.");
    const appraisal = await reviewAppraisal(id, e.name, body);
    return NextResponse.json({ appraisal });
  } catch (err) { return asError(err, "Failed to review appraisal."); }
}
