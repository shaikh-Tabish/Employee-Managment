import type { Metadata } from "next";
import Link from "next/link";
import LoginForm from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your employee account with your email and password.",
};

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              HR Workspace
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
              Sign In
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Welcome back. Sign in with your work email.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:ring-3 focus:ring-slate-200 focus:outline-none"
          >
            Create Account
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6">
        <LoginForm />
        <p className="mt-6 text-center text-xs text-slate-500">
          Don&apos;t have an account?{" "}
          <Link
            href="/"
            className="font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
          >
            Sign up
          </Link>
        </p>
      </main>
    </div>
  );
}
