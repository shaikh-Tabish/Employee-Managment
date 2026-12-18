/**
 * Prints the same non-secret database diagnostics as /api/health.
 * Run locally with: node scripts/check-db-url.mjs
 *
 * Compare the `user`, `host`, `database`, and `fingerprint` values with the
 * /api/health response from your Vercel deployment. If they differ, Vercel is
 * still using an old or incorrect DATABASE_URL.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function fromEnvFile(path) {
  if (!existsSync(path)) return null;

  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*DATABASE_URL\s*=\s*(.*?)\s*$/);
    if (!match) continue;

    let value = match[1];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  }
  return null;
}

const databaseUrl = (
  process.env.DATABASE_URL?.trim() ||
  fromEnvFile(resolve(process.cwd(), ".env.local")) ||
  ""
);

try {
  const url = new URL(databaseUrl);
  console.log(
    JSON.stringify(
      {
        configured: true,
        protocol: url.protocol.replace(/:$/, ""),
        host: url.host,
        user: url.username ? decodeURIComponent(url.username) : null,
        database: decodeURIComponent(url.pathname.replace(/^\//, "")) || null,
        passwordSet: Boolean(url.password),
        passwordContainsPlaceholder: /[<>]/.test(url.password),
        fingerprint: createHash("sha256")
          .update(databaseUrl)
          .digest("hex")
          .slice(0, 12),
      },
      null,
      2
    )
  );
} catch {
  console.error(
    "DATABASE_URL is missing or invalid. Set it in .env.local or pass it in the environment."
  );
  process.exitCode = 1;
}
