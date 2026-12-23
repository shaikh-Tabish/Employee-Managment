import { connectToDatabase, prisma } from "./prisma";
import { InvalidInputError } from "./employee-store";

export interface AdminEmployee {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string | null;
  age: number | null;
  department: string | null;
  jobTitle: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminEmployeeUpdate {
  jobTitle?: string | null;
  department?: string | null;
  status?: "active" | "registered";
}

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

function serialize(row: {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string | null;
  age: number | null;
  department: string | null;
  jobTitle: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): AdminEmployee {
  return {
    id: row.id,
    employeeId: row.employeeId,
    name: row.name,
    email: row.email,
    phone: row.phone ?? null,
    age: row.age ?? null,
    department: row.department ?? null,
    jobTitle: row.jobTitle ?? null,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Returns every employee record for the admin table. */
export async function listAllEmployeesForAdmin(): Promise<AdminEmployee[]> {
  await connectToDatabase();
  const rows = await prisma.employee.findMany({ orderBy: [{ name: "asc" }] });
  return rows.map(serialize);
}

/** Updates designation (jobTitle), department, and/or status for one employee. */
export async function updateAdminEmployee(
  id: string,
  update: AdminEmployeeUpdate
): Promise<AdminEmployee> {
  if (!OBJECT_ID_PATTERN.test(id)) {
    throw new InvalidInputError("Invalid employee id.");
  }

  await connectToDatabase();
  const updated = await prisma.employee.update({
    where: { id },
    data: update,
  });
  return serialize(updated);
}
