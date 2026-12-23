import { createHash } from "node:crypto";
import { NextResponse, connection } from "next/server";
import { connectToDatabase } from "@/lib/prisma";
import { getAdminEmails } from "@/lib/admin";

/**
 * Reports non-secret details of the DATABASE_URL actually loaded by this
 * deployment. The password is never returned, only a short fingerprint of the
 * full URL so it can be compared with the intended local value.
 */
function getDatabaseConfig() {
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

  try {
    const url = new URL(databaseUrl);
    const name = decodeURIComponent(url.pathname.replace(/^\//, ""));

    return {
      configured: true,
      protocol: url.protocol.replace(/:$/, ""),
      host: url.host,
      user: url.username ? decodeURIComponent(url.username) : null,
      database: name || process.env.MONGO_DB_NAME?.trim() || null,
      passwordSet: Boolean(url.password),
      passwordContainsPlaceholder: /[<>]/.test(url.password),
      fingerprint: createHash("sha256")
        .update(databaseUrl)
        .digest("hex")
        .slice(0, 12),
    };
  } catch {
    return {
      configured: Boolean(databaseUrl),
      error: "DATABASE_URL is missing or is not a valid URL.",
    };
  }
}

export async function GET() {
  await connection();
  const resendConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  const databaseConfig = getDatabaseConfig();

  try {
    const conn = await connectToDatabase();
    await conn.$runCommandRaw({ ping: 1 });
    return NextResponse.json({
      ok: true,
      database: databaseConfig.database ?? "employeedata",
      readyState: 1,
      resendConfigured,
      adminEmails: getAdminEmails(),
      databaseConfig,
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
        adminEmails: getAdminEmails(),
        databaseConfig,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
