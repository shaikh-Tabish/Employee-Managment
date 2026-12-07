import { connectToDatabase, prisma } from "./prisma";

export interface DirectoryPerson {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  department: string | null;
  jobTitle: string | null;
  managerEmployeeId: string | null;
  status: string;
}

export async function listDirectory(): Promise<DirectoryPerson[]> {
  await connectToDatabase();
  const rows = await prisma.employee.findMany({ orderBy: [{ name: "asc" }] });
  return rows.map((r) => ({
    id: r.id,
    employeeId: r.employeeId,
    name: r.name,
    email: r.email,
    department: r.department ?? null,
    jobTitle: r.jobTitle ?? null,
    managerEmployeeId: r.managerEmployeeId ?? null,
    status: r.status,
  }));
}
