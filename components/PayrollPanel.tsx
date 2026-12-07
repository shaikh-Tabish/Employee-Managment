"use client";

import { useState } from "react";
import type { PayslipDTO, TaxComputationDTO } from "@/lib/payroll-store";

type Annual = { year: number; payslips: PayslipDTO[]; totals: { grossEarnings: number; pf: number; professionalTax: number; incomeTax: number; totalDeductions: number; netPay: number } };

function money(n: number) { return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n); }
const monthName = (m: number) => ["", "January","February","March","April","May","June","July","August","September","October","November","December"][m] || String(m);

export default function PayrollPanel({ initialPayslips, initialTax, initialAnnual }: { initialPayslips: PayslipDTO[]; initialTax: TaxComputationDTO; initialAnnual: Annual }) {
  const [selected, setSelected] = useState<PayslipDTO | null>(initialPayslips[0] ?? null);
  const [tax] = useState(initialTax);
  const [annual] = useState(initialAnnual);

  function printPayslip() {
    if (!selected) return;
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) return;
    w.document.write(`<html><head><title>Payslip ${monthName(selected.month)} ${selected.year}</title>
      <style>body{font-family:Arial,sans-serif;padding:32px;color:#111} h1{margin:0 0 4px} .muted{color:#555} table{width:100%;border-collapse:collapse;margin-top:16px} td,th{padding:8px;border-bottom:1px solid #ddd;text-align:left} .total{font-weight:700}</style></head><body>
      <h1>Payslip</h1><p class="muted">${monthName(selected.month)} ${selected.year} · ${selected.status}</p>
      <table><tr><th>Earnings</th><th>Amount (INR)</th></tr>
      <tr><td>Basic</td><td>${selected.basic}</td></tr><tr><td>HRA</td><td>${selected.hra}</td></tr><tr><td>Allowances</td><td>${selected.allowances}</td></tr><tr><td>Bonus</td><td>${selected.bonus}</td></tr>
      <tr class="total"><td>Gross Earnings</td><td>${selected.grossEarnings}</td></tr></table>
      <table><tr><th>Deductions</th><th>Amount (INR)</th></tr>
      <tr><td>PF</td><td>${selected.pf}</td></tr><tr><td>Professional Tax</td><td>${selected.professionalTax}</td></tr><tr><td>Income Tax (TDS)</td><td>${selected.incomeTax}</td></tr><tr><td>Other Deductions</td><td>${selected.otherDeductions}</td></tr>
      <tr class="total"><td>Total Deductions</td><td>${selected.totalDeductions}</td></tr></table>
      <table><tr class="total"><td>Net Pay</td><td>${selected.netPay}</td></tr></table>
      <script>window.print()</script></body></html>`);
    w.document.close();
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Latest Net Pay</p><p className="mt-2 text-2xl font-bold text-slate-900">{selected ? money(selected.netPay) : "—"}</p><p className="mt-1 text-xs text-slate-500">{selected ? `${monthName(selected.month)} ${selected.year}` : "No payslips"}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">YTD Gross ({annual.year})</p><p className="mt-2 text-2xl font-bold text-slate-900">{money(annual.totals.grossEarnings)}</p><p className="mt-1 text-xs text-slate-500">Total deductions {money(annual.totals.totalDeductions)}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Estimated Annual Tax</p><p className="mt-2 text-2xl font-bold text-slate-900">{money(tax.netTax)}</p><p className="mt-1 text-xs text-slate-500">{tax.regime} regime · FY {tax.financialYear}</p></div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Payslips</h2>
          <p className="mt-1 text-xs text-slate-500">Select a month to view details or print/download.</p>
          <div className="mt-4 space-y-2">
            {initialPayslips.map((p) => (
              <button key={p.id} onClick={() => setSelected(p)} className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left ${selected?.id === p.id ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
                <div>
                  <p className="text-sm font-medium text-slate-900">{monthName(p.month)} {p.year}</p>
                  <p className="text-xs text-slate-500">Net pay {money(p.netPay)}</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">{p.status}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Payslip Details</h2>
              <p className="mt-1 text-xs text-slate-500">{selected ? `${monthName(selected.month)} ${selected.year}` : "Select a payslip"}</p>
            </div>
            <button onClick={printPayslip} disabled={!selected} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">Print / Save PDF</button>
          </div>
          {selected && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Earnings</p>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-600">Basic</dt><dd className="font-medium text-slate-900">{money(selected.basic)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">HRA</dt><dd className="font-medium text-slate-900">{money(selected.hra)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">Allowances</dt><dd className="font-medium text-slate-900">{money(selected.allowances)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">Bonus</dt><dd className="font-medium text-slate-900">{money(selected.bonus)}</dd></div>
                  <div className="flex justify-between border-t border-slate-200 pt-2"><dt className="font-semibold text-slate-900">Gross</dt><dd className="font-semibold text-slate-900">{money(selected.grossEarnings)}</dd></div>
                </dl>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Deductions</p>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-600">Provident Fund</dt><dd className="font-medium text-slate-900">{money(selected.pf)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">Professional Tax</dt><dd className="font-medium text-slate-900">{money(selected.professionalTax)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">Income Tax (TDS)</dt><dd className="font-medium text-slate-900">{money(selected.incomeTax)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">Other</dt><dd className="font-medium text-slate-900">{money(selected.otherDeductions)}</dd></div>
                  <div className="flex justify-between border-t border-slate-200 pt-2"><dt className="font-semibold text-slate-900">Total</dt><dd className="font-semibold text-slate-900">{money(selected.totalDeductions)}</dd></div>
                </dl>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Tax Computation Sheet</h2>
          <p className="mt-1 text-xs text-slate-500">Estimated computation for FY {tax.financialYear} ({tax.regime} Regime).</p>
          <dl className="mt-4 space-y-3 text-sm">
            {[ ["Gross annual income", tax.grossAnnual], ["Standard deduction", tax.standardDeduction], ["Taxable income", tax.taxableIncome], ["Income tax", tax.totalTax], ["Cess (4%)", tax.cess], ["Net tax payable", tax.netTax] ].map(([label, value]) => (
              <div key={String(label)} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                <dt className="text-slate-600">{label}</dt>
                <dd className={`font-medium ${label === "Net tax payable" ? "text-indigo-700" : "text-slate-900"}`}>{money(Number(value))}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-slate-500">This is an estimate for visibility. Actual tax may vary based on declarations and investments.</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Annual Statement ({annual.year})</h2>
          <p className="mt-1 text-xs text-slate-500">Year-to-date earnings and deductions summary.</p>
          <dl className="mt-4 space-y-3 text-sm">
            {[ ["Gross earnings", annual.totals.grossEarnings], ["Provident fund", annual.totals.pf], ["Professional tax", annual.totals.professionalTax], ["Income tax (TDS)", annual.totals.incomeTax], ["Total deductions", annual.totals.totalDeductions], ["Net pay", annual.totals.netPay] ].map(([label, value]) => (
              <div key={String(label)} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                <dt className="text-slate-600">{label}</dt>
                <dd className={`font-medium ${label === "Net pay" ? "text-emerald-700" : "text-slate-900"}`}>{money(Number(value))}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
