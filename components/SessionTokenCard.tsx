"use client";

import { useEffect, useState } from "react";

interface SessionInfo {
  token: string;
  employeeId: string;
  expiresAt: string;
}

/**
 * Shows the signed JWT for the current session, for demo/debugging purposes.
 */
export default function SessionTokenCard() {
  const [info, setInfo] = useState<SessionInfo | null>(null);
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then(async (response) =>
        response.ok ? ((await response.json()) as SessionInfo) : null
      )
      .then((data) => {
        if (active) setInfo(data);
      })
      .catch(() => {
        // Ignore; the card simply stays hidden without a session.
      });
    return () => {
      active = false;
    };
  }, []);

  if (!info) return null;

  const maskedToken = `${info.token.slice(0, 24)}…${info.token.slice(-12)}`;
  const expiresAt = new Date(info.expiresAt).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  async function copyToken() {
    try {
      await navigator.clipboard.writeText(info!.token);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Session Token (JWT)
          </h2>
          <p className="text-xs text-slate-500">
            Signed HS256 token issued when you signed in.
          </p>
        </div>
        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
          HS256
        </span>
      </div>

      <div className="mt-4 rounded-xl bg-slate-900 px-3.5 py-3 font-mono text-xs leading-relaxed break-all text-emerald-300">
        {hidden ? maskedToken : info.token}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setHidden((value) => !value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus:ring-3 focus:ring-slate-200 focus:outline-none"
        >
          {hidden ? "Show token" : "Hide token"}
        </button>
        <button
          type="button"
          onClick={copyToken}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus:ring-3 focus:ring-slate-200 focus:outline-none"
        >
          {copied ? "Copied!" : "Copy token"}
        </button>
        <span className="ml-auto text-xs text-slate-500">Expires {expiresAt}</span>
      </div>

      <p className="mt-3 text-xs text-slate-500">
        Demo only — this token grants access to your account. Never share it or
        paste it into untrusted sites.
      </p>
    </section>
  );
}
