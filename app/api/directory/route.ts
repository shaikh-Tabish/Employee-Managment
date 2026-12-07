import { NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { listDirectory } from "@/lib/directory-store";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return unauthorized();
    const people = await listDirectory();
    return NextResponse.json({ people });
  } catch (err) {
    return asError(err, "Failed to load directory.");
  }
}
