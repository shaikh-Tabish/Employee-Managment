import type { Metadata } from "next";
import { Suspense } from "react";
import VerifyOtpForm from "@/components/VerifyOtpForm";

export const metadata: Metadata = {
  title: "Verify Email",
  description:
    "Enter the 6-digit code from your email to activate your employee account.",
};

type VerifyOtpSearchParams = Promise<{
  email?: string | string[];
}>;

async function VerifyOtpContent({
  searchParams,
}: {
  searchParams: VerifyOtpSearchParams;
}) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email : "";
  return <VerifyOtpForm initialEmail={email} />;
}

function VerifyOtpFallback() {
  return (
    <div className="animate-pulse space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="h-5 w-40 rounded bg-slate-200" />
      <div className="h-10 rounded-xl bg-slate-100" />
      <div className="h-10 rounded-xl bg-slate-100" />
    </div>
  );
}

export default function VerifyOtpPage({
  searchParams,
}: {
  searchParams: VerifyOtpSearchParams;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-xl px-4 py-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            HR Workspace
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Verify Your Email
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Activate your registered account with the code we emailed you.
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6">
        <Suspense fallback={<VerifyOtpFallback />}>
          <VerifyOtpContent searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
