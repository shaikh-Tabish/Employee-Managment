/**
 * Strict admin authorization for the dedicated /admin workspace.
 * Unlike the HR reviewer helpers (which fall back to allowing everyone in demo
 * mode), admin access requires ADMIN_EMAILS to be explicitly configured.
 */
export function isAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_EMAILS?.trim());
}

export function isAdminEmail(email: string | null | undefined): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return false;

  const allowed = new Set(
    raw
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean)
  );

  return Boolean(email && allowed.has(email.trim().toLowerCase()));
}
