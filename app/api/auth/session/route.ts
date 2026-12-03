import { NextResponse } from "next/server";
import { getSessionToken, verifySessionToken } from "@/lib/auth";

/**
 * Returns the signed JWT for the current session so the client can display it.
 * The cookie stays httpOnly; this endpoint is the only place it is exposed.
 */
export async function GET() {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const session = verifySessionToken(token);
  if (!session) {
    return NextResponse.json({ error: "Session expired." }, { status: 401 });
  }

  return NextResponse.json({
    token,
    employeeId: session.employeeId,
    expiresAt: new Date(session.expiresAt * 1000).toISOString(),
  });
}
