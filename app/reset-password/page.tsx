import type { Metadata } from "next";
import { Suspense } from "react";
import ResetPasswordForm from "@/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Choose a new password for your employee account.",
};

type ResetPasswordSearchParams = Promise<{
  token?: string | string[];
}>;

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: ResetPasswordSearchParams;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  return <ResetPasswordForm token={token} />;
}

function ResetPasswordFallback() {
  return (
    <div className="animate-pulse space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="h-5 w-40 rounded bg-slate-200" />
      <div className="h-10 rounded-xl bg-slate-100" />
      <div className="h-10 rounded-xl bg-slate-100" />
    </div>
  );
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: ResetPasswordSearchParams;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-xl px-4 py-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            HR Workspace
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Reset Password
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Set a new password for your employee account.
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6">
        <Suspense fallback={<ResetPasswordFallback />}>
          <ResetPasswordContent searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
