"use client";

import { useMemo, useState } from "react";
import type { AdminEmployee } from "@/lib/admin-store";

type Draft = { jobTitle: string; department: string; status: string };
type Banner = { kind: "success" | "error"; message: string } | null;

function toDraft(employee: AdminEmployee): Draft {
  return {
    jobTitle: employee.jobTitle ?? "",
    department: employee.department ?? "",
    status: employee.status,
  };
}

const statusClasses: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  registered: "bg-amber-50 text-amber-800 ring-amber-200",
};

export default function AdminPanel({
  initialEmployees,
  adminEmail,
}: {
  initialEmployees: AdminEmployee[];
  adminEmail: string;
}) {
  const [employees, setEmployees] = useState(initialEmployees);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(initialEmployees.map((e) => [e.id, toDraft(e)]))
  );
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);

  const departments = useMemo(
    () =>
      [
        "all",
        ...Array.from(
          new Set(
            employees
              .map((e) => e.department ?? "")
              .filter(Boolean)
          )
        ).sort(),
      ],
    [employees]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return employees.filter((e) => {
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      if (
        departmentFilter !== "all" &&
        (e.department ?? "") !== departmentFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [e.name, e.email, e.employeeId, e.department ?? "", e.jobTitle ?? ""]
        .some((value) => value.toLowerCase().includes(q));
    });
  }, [employees, query, statusFilter, departmentFilter]);

  const activeCount = employees.filter((e) => e.status === "active").length;
  const registeredCount = employees.filter(
    (e) => e.status === "registered"
  ).length;

  function getDraft(employee: AdminEmployee): Draft {
    return drafts[employee.id] ?? toDraft(employee);
  }

  function updateDraft(id: string, patch: Partial<Draft>) {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? toDraft(employees.find((e) => e.id === id)!)), ...patch },
    }));
  }

  function isDirty(employee: AdminEmployee): boolean {
    const current = getDraft(employee);
    const saved = toDraft(employee);
    return (
      current.jobTitle !== saved.jobTitle ||
      current.department !== saved.department ||
      current.status !== saved.status
    );
  }

  async function save(employee: AdminEmployee) {
    const draft = getDraft(employee);
    setBusyId(employee.id);
    setBanner(null);

    try {
      const response = await fetch("/api/admin/employees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: employee.id,
          jobTitle: draft.jobTitle,
          department: draft.department,
          status: draft.status,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        employee?: AdminEmployee;
        error?: string;
      };

      if (!response.ok || !payload.employee) {
        setBanner({
          kind: "error",
          message: payload.error ?? "Failed to update employee.",
        });
        return;
      }

      const updated = payload.employee;
      setEmployees((prev) =>
        prev.map((e) => (e.id === updated.id ? updated : e))
      );
      setDrafts((prev) => ({ ...prev, [updated.id]: toDraft(updated) }));
      setBanner({
        kind: "success",
        message: `Updated ${updated.name} (${updated.employeeId}) successfully.`,
      });
    } catch {
      setBanner({ kind: "error", message: "Network error. Please try again." });
    } finally {
      setBusyId(null);
    }
  }

  async function refresh() {
    setRefreshing(true);
    setBanner(null);
    try {
      const response = await fetch("/api/admin/employees", {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        employees?: AdminEmployee[];
        error?: string;
      };
      if (!response.ok || !payload.employees) {
        setBanner({
          kind: "error",
          message: payload.error ?? "Failed to refresh employee list.",
        });
        return;
      }
      setEmployees(payload.employees);
      setDrafts(
        Object.fromEntries(payload.employees.map((e) => [e.id, toDraft(e)]))
      );
    } catch {
      setBanner({ kind: "error", message: "Network error. Please try again." });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            banner.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {banner.message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total employees", employees.length],
          ["Active", activeCount],
          ["Registered (not verified)", registeredCount],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {label}
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              All Employees
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Signed in as admin: <span className="font-medium">{adminEmail}</span>.
              Edit designation, department, or status and click Save.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, ID..."
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
            />
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              aria-label="Filter by department"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === "all" ? "All departments" : d}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                aria-label="Filter by status"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="registered">Registered</option>
              </select>
              <button
                type="button"
                onClick={refresh}
                disabled={refreshing}
                className="whitespace-nowrap rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {refreshing ? "..." : "Refresh"}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-4">Employee</th>
                <th className="py-3 pr-4">Designation (Job Title)</th>
                <th className="py-3 pr-4">Department</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-sm text-slate-500">
                    No employees match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((employee) => {
                  const draft = getDraft(employee);
                  const dirty = isDirty(employee);
                  return (
                    <tr key={employee.id} className="align-middle">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">
                          {employee.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {employee.employeeId} · {employee.email}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <input
                          value={draft.jobTitle}
                          onChange={(e) =>
                            updateDraft(employee.id, {
                              jobTitle: e.target.value,
                            })
                          }
                          placeholder="e.g. HR Manager"
                          className="w-full min-w-[150px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
                          aria-label={`Designation for ${employee.name}`}
                        />
                      </td>
                      <td className="py-3 pr-4">
                        <input
                          value={draft.department}
                          onChange={(e) =>
                            updateDraft(employee.id, {
                              department: e.target.value,
                            })
                          }
                          placeholder="e.g. HR"
                          className="w-full min-w-[140px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
                          aria-label={`Department for ${employee.name}`}
                        />
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            updateDraft(employee.id, { status: e.target.value })
                          }
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                          aria-label={`Status for ${employee.name}`}
                        >
                          <option value="active">active</option>
                          <option value="registered">registered</option>
                        </select>
                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${
                            statusClasses[employee.status] ??
                            "bg-slate-100 text-slate-700 ring-slate-200"
                          }`}
                        >
                          saved: {employee.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <button
                          type="button"
                          onClick={() => save(employee)}
                          disabled={!dirty || busyId === employee.id}
                          className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {busyId === employee.id ? "Saving..." : "Save"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
