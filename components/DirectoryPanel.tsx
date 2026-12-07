"use client";

import { useMemo, useState } from "react";
import type { DirectoryPerson } from "@/lib/directory-store";

type Node = DirectoryPerson & { children: Node[] };

function buildTree(people: DirectoryPerson[]): { roots: Node[]; byCode: Map<string, Node> } {
  const byCode = new Map<string, Node>();
  const byId = new Map<string, Node>();
  for (const p of people) {
    const node = { ...p, children: [] as Node[] };
    byCode.set(p.employeeId, node);
    byId.set(p.id, node);
  }
  const roots: Node[] = [];
  for (const node of byCode.values()) {
    const manager = node.managerEmployeeId ? byCode.get(node.managerEmployeeId) : undefined;
    if (manager && manager.id !== node.id) manager.children.push(node);
    else roots.push(node);
  }
  const sortNodes = (nodes: Node[]) => { nodes.sort((a, b) => a.name.localeCompare(b.name)); nodes.forEach((n) => sortNodes(n.children)); };
  sortNodes(roots);
  return { roots, byCode };
}

function PersonCard({ person, selected, onSelect }: { person: DirectoryPerson; selected: boolean; onSelect: () => void }) {
  const initials = person.name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
  return (
    <button onClick={onSelect} className={`w-full rounded-xl border p-4 text-left transition ${selected ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">{initials || "?"}</div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{person.name}</p>
          <p className="truncate text-xs text-slate-500">{person.jobTitle || person.department || "Employee"} Â· {person.employeeId}</p>
        </div>
      </div>
    </button>
  );
}

function TreeNode({ node, selectedId, onSelect, depth }: { node: Node; selectedId: string | null; onSelect: (p: DirectoryPerson) => void; depth: number }) {
  const [open, setOpen] = useState(depth < 2);
  const hasChildren = node.children.length > 0;
  return (
    <div className="relative">
      <div className="flex items-start gap-2">
        <div className="flex w-6 shrink-0 justify-center pt-3">
          {hasChildren ? (
            <button type="button" onClick={() => setOpen((v) => !v)} className="flex h-5 w-5 items-center justify-center rounded border border-slate-300 bg-white text-[10px] text-slate-600 hover:bg-slate-50" aria-label={open ? "Collapse" : "Expand"}>
              {open ? "âˆ’" : "+"}
            </button>
          ) : <span className="mt-2 h-1.5 w-1.5 rounded-full bg-slate-300" />}
        </div>
        <div className="min-w-0 flex-1 py-1">
          <button onClick={() => onSelect(node)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${selectedId === node.id ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">{node.name.split(/\s+/).filter(Boolean).slice(0,2).map((p)=>p[0]?.toUpperCase() ?? "").join("") || "?"}</div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{node.name}</p>
              <p className="truncate text-xs text-slate-500">{node.jobTitle || node.department || "Employee"} Â· {node.employeeId}{hasChildren ? ` Â· ${node.children.length} report${node.children.length === 1 ? "" : "s"}` : ""}</p>
            </div>
          </button>
          {hasChildren && open && (
            <div className="ml-4 mt-1 space-y-1 border-l border-slate-200 pl-4">
              {node.children.map((child) => <TreeNode key={child.id} node={child} selectedId={selectedId} onSelect={onSelect} depth={depth + 1} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DirectoryPanel({ initialPeople }: { initialPeople: DirectoryPerson[] }) {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(initialPeople[0]?.id ?? null);

  const departments = useMemo(() => ["all", ...Array.from(new Set(initialPeople.map((p) => p.department).filter(Boolean) as string[])).sort()], [initialPeople]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialPeople.filter((p) => {
      if (department !== "all" && p.department !== department) return false;
      if (!q) return true;
      return [p.name, p.email, p.employeeId, p.department ?? "", p.jobTitle ?? ""].some((v) => v.toLowerCase().includes(q));
    });
  }, [initialPeople, query, department]);

  const { roots } = useMemo(() => buildTree(initialPeople), [initialPeople]);
  const selected = initialPeople.find((p) => p.id === selectedId) ?? null;
  const manager = selected?.managerEmployeeId ? initialPeople.find((p) => p.employeeId === selected.managerEmployeeId) : null;
  const directReports = selected ? initialPeople.filter((p) => p.managerEmployeeId === selected.employeeId) : [];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Employee Directory</h2>
            <p className="mt-1 text-xs text-slate-500">Find people across the organization.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, ID..." className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100" />
            <select value={department} onChange={(e) => setDepartment(e.target.value)} className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm">
              {departments.map((d) => <option key={d} value={d}>{d === "all" ? "All departments" : d}</option>)}
            </select>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.length === 0 ? <p className="text-sm text-slate-500">No employees match your search.</p> : filtered.map((p) => (
            <PersonCard key={p.id} person={p} selected={selectedId === p.id} onSelect={() => setSelectedId(p.id)} />
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Interactive Org Chart</h2>
          <p className="mt-1 text-xs text-slate-500">Explore reporting structure. Click a person to view details. Expand/collapse teams.</p>
          <div className="mt-4 space-y-2">
            {roots.length === 0 ? <p className="text-sm text-slate-500">No employees found.</p> : roots.map((node) => (
              <TreeNode key={node.id} node={node} selectedId={selectedId} onSelect={(p) => setSelectedId(p.id)} depth={0} />
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-500">Tip: reporting lines use each employee&apos;s manager ID. Employees without a manager appear at the top level.</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Profile Details</h2>
          {!selected ? <p className="mt-4 text-sm text-slate-500">Select a person from the directory or org chart.</p> : (
            <div className="mt-4">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-lg font-semibold text-indigo-700">{selected.name.split(/\s+/).filter(Boolean).slice(0,2).map((p)=>p[0]?.toUpperCase() ?? "").join("") || "?"}</div>
                <div>
                  <p className="text-lg font-semibold text-slate-900">{selected.name}</p>
                  <p className="text-sm text-slate-500">{selected.jobTitle || "Employee"}{selected.department ? ` Â· ${selected.department}` : ""}</p>
                </div>
              </div>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                {[["Employee ID", selected.employeeId], ["Email", selected.email], ["Department", selected.department ?? "â€”"], ["Job Title", selected.jobTitle ?? "â€”"], ["Manager", manager ? `${manager.name} (${manager.employeeId})` : (selected.managerEmployeeId ?? "â€”")], ["Status", selected.status]].map(([label, value]) => (
                  <div key={String(label)} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                    <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</dt>
                    <dd className="mt-1 text-sm font-medium text-slate-900 break-words">{label === "Email" ? <a className="text-indigo-700 hover:underline" href={`mailto:${value}`}>{value}</a> : value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Direct reports ({directReports.length})</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {directReports.length === 0 ? <p className="text-sm text-slate-500">No direct reports.</p> : directReports.map((r) => (
                    <button key={r.id} onClick={() => setSelectedId(r.id)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">{r.name}</button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

