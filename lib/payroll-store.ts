import { connectToDatabase, prisma } from "./prisma";

export interface PayslipDTO {
  id: string; employeeId: string; month: number; year: number;
  basic: number; hra: number; allowances: number; bonus: number; grossEarnings: number;
  pf: number; professionalTax: number; incomeTax: number; otherDeductions: number; totalDeductions: number; netPay: number; status: string; createdAt: string;
}
export interface TaxComputationDTO {
  id: string; employeeId: string; financialYear: string; grossAnnual: number; standardDeduction: number; taxableIncome: number; totalTax: number; cess: number; netTax: number; regime: string;
}

function mapPayslip(r: { id: string; employeeId: string; month: number; year: number; basic: number; hra: number; allowances: number; bonus: number; grossEarnings: number; pf: number; professionalTax: number; incomeTax: number; otherDeductions: number; totalDeductions: number; netPay: number; status: string; createdAt: Date }): PayslipDTO {
  return { id: r.id, employeeId: r.employeeId, month: r.month, year: r.year, basic: r.basic, hra: r.hra, allowances: r.allowances, bonus: r.bonus, grossEarnings: r.grossEarnings, pf: r.pf, professionalTax: r.professionalTax, incomeTax: r.incomeTax, otherDeductions: r.otherDeductions, totalDeductions: r.totalDeductions, netPay: r.netPay, status: r.status, createdAt: r.createdAt.toISOString() };
}
function mapTax(r: { id: string; employeeId: string; financialYear: string; grossAnnual: number; standardDeduction: number; taxableIncome: number; totalTax: number; cess: number; netTax: number; regime: string }): TaxComputationDTO {
  return { id: r.id, employeeId: r.employeeId, financialYear: r.financialYear, grossAnnual: r.grossAnnual, standardDeduction: r.standardDeduction, taxableIncome: r.taxableIncome, totalTax: r.totalTax, cess: r.cess, netTax: r.netTax, regime: r.regime };
}

function round2(n: number) { return Math.round(n * 100) / 100; }

export function computePayslip(input: { basic: number; hra: number; allowances: number; bonus?: number; otherDeductions?: number; }) {
  const basic = input.basic;
  const hra = input.hra;
  const allowances = input.allowances;
  const bonus = input.bonus ?? 0;
  const grossEarnings = round2(basic + hra + allowances + bonus);
  const pf = round2(basic * 0.12);
  const professionalTax = 200;
  const annualTaxable = Math.max(0, (grossEarnings * 12) - 50000);
  // simple new-regime estimate
  let annualTax = 0;
  const slabs: [number, number][] = [[300000, 0], [300000, 0.05], [300000, 0.1], [300000, 0.15], [300000, 0.2], [Infinity, 0.3]];
  let remaining = annualTaxable;
  for (const [size, rate] of slabs) { const taxed = Math.min(remaining, size); annualTax += taxed * rate; remaining -= taxed; if (remaining <= 0) break; }
  if (annualTaxable <= 700000) annualTax = 0; // rebate
  const cess = round2(annualTax * 0.04);
  const incomeTax = round2((annualTax + cess) / 12);
  const otherDeductions = input.otherDeductions ?? 0;
  const totalDeductions = round2(pf + professionalTax + incomeTax + otherDeductions);
  const netPay = round2(grossEarnings - totalDeductions);
  return { basic, hra, allowances, bonus, grossEarnings, pf, professionalTax, incomeTax, otherDeductions, totalDeductions, netPay };
}

export async function listPayslips(employeeId: string): Promise<PayslipDTO[]> {
  await connectToDatabase();
  const rows = await prisma.payslip.findMany({ where: { employeeId }, orderBy: [{ year: "desc" }, { month: "desc" }], take: 24 });
  return rows.map(mapPayslip);
}

export async function ensureSamplePayslips(employee: { id: string; name: string; employeeId: string }) {
  await connectToDatabase();
  const count = await prisma.payslip.count({ where: { employeeId: employee.id } });
  if (count > 0) return;
  const now = new Date();
  const months: { month: number; year: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1 - i, 1));
    months.push({ month: d.getUTCMonth() + 1, year: d.getUTCFullYear() });
  }
  for (const m of months) {
    const calc = computePayslip({ basic: 42000, hra: 16800, allowances: 8200, bonus: m.month === 3 ? 5000 : 0 });
    await prisma.payslip.upsert({
      where: { employeeId_month_year: { employeeId: employee.id, month: m.month, year: m.year } },
      update: {},
      create: { employeeId: employee.id, employeeName: employee.name, employeeCode: employee.employeeId, month: m.month, year: m.year, ...calc, status: "Published" },
    });
  }
}

export async function getOrCreateTaxComputation(employee: { id: string; name: string; employeeId: string }, financialYear: string): Promise<TaxComputationDTO> {
  await connectToDatabase();
  const existing = await prisma.taxComputation.findUnique({ where: { employeeId_financialYear: { employeeId: employee.id, financialYear } } }).catch(() => null);
  if (existing) return mapTax(existing);
  const payslips = await prisma.payslip.findMany({ where: { employeeId: employee.id } });
  const grossAnnual = round2(payslips.reduce((s, p) => s + p.grossEarnings, 0) || (42000 + 16800 + 8200) * 12);
  const standardDeduction = 50000;
  const taxableIncome = Math.max(0, grossAnnual - standardDeduction);
  let totalTax = 0;
  const slabs: [number, number][] = [[300000, 0], [300000, 0.05], [300000, 0.1], [300000, 0.15], [300000, 0.2], [Infinity, 0.3]];
  let remaining = taxableIncome;
  for (const [size, rate] of slabs) { const taxed = Math.min(remaining, size); totalTax += taxed * rate; remaining -= taxed; if (remaining <= 0) break; }
  if (taxableIncome <= 700000) totalTax = 0;
  const cess = round2(totalTax * 0.04);
  const netTax = round2(totalTax + cess);
  const row = await prisma.taxComputation.create({
    data: { employeeId: employee.id, employeeName: employee.name, employeeCode: employee.employeeId, financialYear, grossAnnual, standardDeduction, taxableIncome, totalTax: round2(totalTax), cess, netTax, regime: "New" },
  });
  return mapTax(row);
}

export async function getAnnualStatement(employeeId: string, year: number) {
  await connectToDatabase();
  const payslips = await prisma.payslip.findMany({ where: { employeeId, year }, orderBy: { month: "asc" } });
  const totals = {
    grossEarnings: round2(payslips.reduce((s, p) => s + p.grossEarnings, 0)),
    pf: round2(payslips.reduce((s, p) => s + p.pf, 0)),
    professionalTax: round2(payslips.reduce((s, p) => s + p.professionalTax, 0)),
    incomeTax: round2(payslips.reduce((s, p) => s + p.incomeTax, 0)),
    totalDeductions: round2(payslips.reduce((s, p) => s + p.totalDeductions, 0)),
    netPay: round2(payslips.reduce((s, p) => s + p.netPay, 0)),
  };
  return { year, payslips: payslips.map(mapPayslip), totals };
}

