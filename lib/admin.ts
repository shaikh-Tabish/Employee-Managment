/**
 * Strict admin authorization for the dedicated /admin workspace.
 * Unlike the HR reviewer helpers (which fall back to allowing everyone in demo
 * mode), admin access requires ADMIN_EMAILS to be explicitly configured.
 */
export function getAdminEmails(): string[] {
  return Array.from(
    new Set(
      (process.env.ADMIN_EMAILS ?? "")
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean)
    )
  );
}

export function isAdminConfigured(): boolean {
  return getAdminEmails().length > 0;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  const allowed = getAdminEmails();
  if (allowed.length === 0) return false;
  return Boolean(email && allowed.includes(email.trim().toLowerCase()));
}
