import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { parseJsonBody, BadRequestError } from "@/lib/api-response";
import { createTicket, listAllTickets, listMyTickets, updateTicket } from "@/lib/helpdesk-store";

function isAdmin(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return true;
  return raw.split(",").map((v) => v.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const canManage = isAdmin(employee.email);
    const [my, all] = await Promise.all([listMyTickets(employee.id), canManage ? listAllTickets() : Promise.resolve([])]);
    return NextResponse.json({ tickets: my, allTickets: all, canManage });
  } catch (err) {
    return asError(err, "Failed to load tickets.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const ticket = await createTicket({
      employeeId: employee.id,
      employeeName: employee.name,
      employeeCode: employee.employeeId,
      category: String(body.category ?? ""),
      priority: String(body.priority ?? "Medium"),
      subject: String(body.subject ?? ""),
      description: String(body.description ?? ""),
    });
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    return asError(err, "Failed to create ticket.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    if (!isAdmin(employee.email)) {
      return NextResponse.json({ error: "Not allowed to manage tickets." }, { status: 403 });
    }
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const id = String(body.id ?? "").trim();
    if (!id) throw new BadRequestError("Ticket id is required.");
    const ticket = await updateTicket(id, {
      status: typeof body.status === "string" ? body.status : undefined,
      assignee: typeof body.assignee === "string" ? body.assignee : undefined,
      resolution: typeof body.resolution === "string" ? body.resolution : undefined,
    });
    return NextResponse.json({ ticket });
  } catch (err) {
    return asError(err, "Failed to update ticket.");
  }
}
