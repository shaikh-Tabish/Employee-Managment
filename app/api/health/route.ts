import { NextResponse, connection } from "next/server";
import { connectToDatabase } from "@/lib/prisma";

function getDatabaseName(): string {
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
  try {
    const url = new URL(databaseUrl);
    const name = decodeURIComponent(url.pathname.replace(/^\//, ""));
    if (name) {
      return name;
    }
  } catch {
    // Fall through to the configured fallback.
  }
  return process.env.MONGO_DB_NAME?.trim() || "employeedata";
}

export async function GET() {
  await connection();
  const resendConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  try {
    const conn = await connectToDatabase();
    await conn.$runCommandRaw({ ping: 1 });
    return NextResponse.json({
      ok: true,
      database: getDatabaseName(),
      readyState: 1,
      resendConfigured,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Database connection failed.";
    return NextResponse.json(
      {
        ok: false,
        error: message,
        resendConfigured,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
