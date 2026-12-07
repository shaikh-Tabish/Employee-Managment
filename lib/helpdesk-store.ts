import { connectToDatabase, prisma } from "./prisma";
import { NotFoundError, InvalidInputError } from "./employee-store";

export type TicketDTO = { id: string; employeeId: string; employeeName: string; employeeCode: string; category: string; priority: string; subject: string; description: string; status: string; assignee: string | null; resolution: string | null; createdAt: string; updatedAt: string };

function mapTicket(r: { id: string; employeeId: string; employeeName: string; employeeCode: string; category: string; priority: string; subject: string; description: string; status: string; assignee: string | null; resolution: string | null; createdAt: Date; updatedAt: Date }): TicketDTO {
  return { id: r.id, employeeId: r.employeeId, employeeName: r.employeeName, employeeCode: r.employeeCode, category: r.category, priority: r.priority, subject: r.subject, description: r.description, status: r.status, assignee: r.assignee ?? null, resolution: r.resolution ?? null, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() };
}

export async function listMyTickets(employeeId: string) {
  await connectToDatabase();
  return (await prisma.ticket.findMany({ where: { employeeId }, orderBy: { createdAt: "desc" }, take: 100 })).map(mapTicket);
}
export async function listAllTickets() {
  await connectToDatabase();
  return (await prisma.ticket.findMany({ orderBy: { createdAt: "desc" }, take: 200 })).map(mapTicket);
}
export async function createTicket(input: { employeeId: string; employeeName: string; employeeCode: string; category: string; priority: string; subject: string; description: string; }) {
  await connectToDatabase();
  if (!["HR", "IT", "Finance"].includes(input.category)) throw new InvalidInputError("Category must be HR, IT, or Finance.");
  if (!String(input.subject).trim()) throw new InvalidInputError("Subject is required.");
  if (String(input.description).trim().length < 5) throw new InvalidInputError("Description is required.");
  const row = await prisma.ticket.create({ data: { ...input, subject: input.subject.trim(), description: input.description.trim(), status: "Open", priority: ["Low","Medium","High","Urgent"].includes(input.priority) ? input.priority : "Medium" } });
  return mapTicket(row);
}
export async function updateTicket(id: string, data: { status?: string; assignee?: string; resolution?: string; }) {
  await connectToDatabase();
  const existing = await prisma.ticket.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Ticket not found.");
  const status = data.status && ["Open","In Progress","Resolved","Closed"].includes(data.status) ? data.status : existing.status;
  const row = await prisma.ticket.update({ where: { id }, data: { status, assignee: data.assignee?.trim() || existing.assignee, resolution: data.resolution?.trim() ?? existing.resolution } });
  return mapTicket(row);
}

