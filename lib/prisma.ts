import { PrismaClient } from "@/lib/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export class DatabaseConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConnectionError";
  }
}

let connectPromise: Promise<void> | null = null;

/**
 * Establishes and caches a Prisma connection to MongoDB using DATABASE_URL.
 */
export async function connectToDatabase(): Promise<PrismaClient> {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new DatabaseConnectionError(
      "DATABASE_URL is not configured in environment variables."
    );
  }

  if (!connectPromise) {
    connectPromise = prisma.$connect().catch((err: unknown) => {
      connectPromise = null;
      const detail =
        err instanceof Error ? err.message : "Unknown Prisma error";
      throw new DatabaseConnectionError(
        `Unable to connect to the database: ${detail}`
      );
    });
  }

  await connectPromise;
  return prisma;
}
