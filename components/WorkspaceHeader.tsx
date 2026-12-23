import Link from "next/link";
import LogoutButton from "./LogoutButton";

const LINKS = [
  { href: "/dashboard", label: "Profile" },
  { href: "/attendance", label: "Attendance" },
  { href: "/leaves", label: "Leave" },
  { href: "/payroll", label: "Payroll" },
  { href: "/expenses", label: "Expenses" },
  { href: "/performance", label: "Performance" },
  { href: "/learning", label: "Learning" },
  { href: "/engagement", label: "Engagement" },
  { href: "/directory", label: "Directory" },
  { href: "/helpdesk", label: "Helpdesk" },
  { href: "/admin", label: "Admin" },
];

export default function WorkspaceHeader({
  title,
  description,
  active,
  maxWidth = "max-w-6xl",
}: {
  title: string;
  description?: string;
  active: string;
  maxWidth?: string;
}) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className={`mx-auto ${maxWidth} px-4 py-5 sm:px-6`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">HR Workspace</p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
          </div>
          <LogoutButton />
        </div>
        <nav className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Workspace sections">
          {LINKS.map((link) => {
            const isActive = link.href === active;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
