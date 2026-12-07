import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { parseJsonBody } from "@/lib/api-response";
import { createGoal, listGoals, updateGoal } from "@/lib/performance-store";

export async function GET() {
  try { const session = await getSession(); if (!session) return unauthorized(); const e = await getEmployeeById(session.employeeId); return NextResponse.json({ goals: await listGoals(e.id) }); }
  catch (err) { return asError(err, "Failed to load goals."); }
}
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const goal = await createGoal({
      employeeId: e.id,
      employeeName: e.name,
      employeeCode: e.employeeId,
      title: String(body.title ?? ""),
      description: typeof body.description === "string" ? body.description : undefined,
      type: typeof body.type === "string" ? body.type : undefined,
      metric: typeof body.metric === "string" ? body.metric : undefined,
      targetValue: (body.targetValue as string | number | null | undefined) ?? null,
      currentValue: (body.currentValue as string | number | null | undefined) ?? 0,
      progress: typeof body.progress === "number" ? body.progress : undefined,
      status: typeof body.status === "string" ? body.status : undefined,
      cycle: typeof body.cycle === "string" ? body.cycle : undefined,
      dueDate: typeof body.dueDate === "string" ? body.dueDate : undefined,
    });
    return NextResponse.json({ goal }, { status: 201 });
  } catch (err) { return asError(err, "Failed to create goal."); }
}
export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const e = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const goal = await updateGoal(String(body.id), e.id, {
      title: typeof body.title === "string" ? body.title : undefined,
      description: typeof body.description === "string" ? body.description : undefined,
      targetValue: (body.targetValue as string | number | null | undefined) ?? undefined,
      currentValue: (body.currentValue as string | number | null | undefined) ?? undefined,
      progress: typeof body.progress === "number" ? body.progress : undefined,
      status: typeof body.status === "string" ? body.status : undefined,
    });
    return NextResponse.json({ goal });
  } catch (err) { return asError(err, "Failed to update goal."); }
}
