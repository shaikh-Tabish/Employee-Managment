import { connectToDatabase, prisma } from "./prisma";
import { NotFoundError, InvalidInputError } from "./employee-store";

type GoalRow = { id: string; employeeId: string; employeeName: string; employeeCode: string; title: string; description: string | null; type: string; metric: string | null; targetValue: number | null; currentValue: number; progress: number; status: string; cycle: string; dueDate: Date | null; createdAt: Date };
type FeedbackRow = { id: string; fromEmployeeId: string; fromName: string; toEmployeeId: string; toName: string; type: string; message: string; rating: number | null; createdAt: Date };
type AppraisalRow = { id: string; employeeId: string; employeeName: string; employeeCode: string; cycle: string; type: string; selfRating: number | null; managerRating: number | null; selfComments: string | null; managerComments: string | null; peerReviews: string[]; status: string; reviewerName: string | null; createdAt: Date; updatedAt: Date };

const mapGoal = (r: GoalRow) => ({ id: r.id, employeeId: r.employeeId, title: r.title, description: r.description ?? "", type: r.type, metric: r.metric ?? "", targetValue: r.targetValue ?? null, currentValue: r.currentValue ?? 0, progress: r.progress ?? 0, status: r.status, cycle: r.cycle, dueDate: r.dueDate?.toISOString() ?? null, createdAt: r.createdAt.toISOString() });
const mapFeedback = (r: FeedbackRow) => ({ id: r.id, fromName: r.fromName, toName: r.toName, toEmployeeId: r.toEmployeeId, type: r.type, message: r.message, rating: r.rating ?? null, createdAt: r.createdAt.toISOString() });
const mapAppraisal = (r: AppraisalRow) => ({ id: r.id, employeeId: r.employeeId, employeeName: r.employeeName, cycle: r.cycle, type: r.type, selfRating: r.selfRating ?? null, managerRating: r.managerRating ?? null, selfComments: r.selfComments ?? "", managerComments: r.managerComments ?? "", peerReviews: r.peerReviews ?? [], status: r.status, reviewerName: r.reviewerName ?? null, createdAt: r.createdAt.toISOString() });

export async function listGoals(employeeId: string) { await connectToDatabase(); return (await prisma.goal.findMany({ where: { employeeId }, orderBy: { createdAt: "desc" }, take: 100 })).map(mapGoal); }
export async function createGoal(input: { employeeId: string; employeeName: string; employeeCode: string; title: string; description?: string; type?: string; metric?: string; targetValue?: string | number | null; currentValue?: string | number | null; progress?: number; status?: string; cycle?: string; dueDate?: string }) {
  await connectToDatabase();
  if (!String(input.title ?? "").trim()) throw new InvalidInputError("Goal title is required.");
  const target = input.targetValue === "" || input.targetValue == null ? null : Number(input.targetValue);
  const current = Number(input.currentValue ?? 0);
  const progress = target && target > 0 ? Math.max(0, Math.min(100, Math.round((current / target) * 100))) : Math.max(0, Math.min(100, Number(input.progress ?? 0)));
  const row = await prisma.goal.create({ data: { employeeId: input.employeeId, employeeName: input.employeeName, employeeCode: input.employeeCode, title: String(input.title).trim(), description: String(input.description ?? "").trim() || null, type: input.type || "OKR", metric: String(input.metric ?? "").trim() || null, targetValue: target, currentValue: current, progress, status: input.status || "On Track", cycle: String(input.cycle || "2026"), dueDate: input.dueDate ? new Date(input.dueDate) : null } });
  return mapGoal(row);
}
export async function updateGoal(id: string, employeeId: string, data: { title?: string; description?: string; targetValue?: string | number | null; currentValue?: string | number | null; progress?: number; status?: string }) {
  await connectToDatabase();
  const existing = await prisma.goal.findUnique({ where: { id } });
  if (!existing || existing.employeeId !== employeeId) throw new NotFoundError("Goal not found.");
  const target = data.targetValue === "" || data.targetValue == null ? existing.targetValue : Number(data.targetValue);
  const current = data.currentValue == null ? existing.currentValue : Number(data.currentValue);
  const progress = target && target > 0 ? Math.max(0, Math.min(100, Math.round((current / target) * 100))) : Math.max(0, Math.min(100, Number(data.progress ?? existing.progress)));
  const row = await prisma.goal.update({ where: { id }, data: { currentValue: current, targetValue: target, progress, status: data.status || existing.status, title: data.title?.trim() || existing.title, description: data.description?.trim() ?? existing.description } });
  return mapGoal(row);
}

export async function listFeedback(employeeId: string) { await connectToDatabase(); return (await prisma.feedback.findMany({ where: { OR: [{ toEmployeeId: employeeId }, { fromEmployeeId: employeeId }] }, orderBy: { createdAt: "desc" }, take: 100 })).map(mapFeedback); }
export async function createFeedback(input: { fromEmployeeId: string; fromName: string; toEmployeeId: string; type?: string; message: string; rating?: number | string | null }) {
  await connectToDatabase();
  if (!String(input.message ?? "").trim()) throw new InvalidInputError("Feedback message is required.");
  const to = await prisma.employee.findUnique({ where: { id: input.toEmployeeId } });
  if (!to) throw new NotFoundError("Recipient not found.");
  const row = await prisma.feedback.create({ data: { fromEmployeeId: input.fromEmployeeId, fromName: input.fromName, toEmployeeId: to.id, toName: to.name, type: input.type || "continuous", message: String(input.message).trim().slice(0, 1000), rating: input.rating ? Number(input.rating) : null } });
  return mapFeedback(row);
}

export async function listAppraisals(employeeId: string) { await connectToDatabase(); return (await prisma.appraisal.findMany({ where: { employeeId }, orderBy: { createdAt: "desc" }, take: 50 })).map(mapAppraisal); }
export async function createAppraisal(input: { employeeId: string; employeeName: string; employeeCode: string; cycle?: string; type?: string; selfRating?: number | string | null; selfComments?: string }) {
  await connectToDatabase();
  const row = await prisma.appraisal.create({ data: { employeeId: input.employeeId, employeeName: input.employeeName, employeeCode: input.employeeCode, cycle: String(input.cycle || "2026"), type: String(input.type || "annual"), selfRating: input.selfRating ? Number(input.selfRating) : null, selfComments: String(input.selfComments ?? "").trim() || null, status: "Submitted" } });
  return mapAppraisal(row);
}
export async function reviewAppraisal(id: string, reviewerName: string, data: { managerRating?: number | string | null; managerComments?: string; peerReviews?: string[]; status?: string }) {
  await connectToDatabase();
  const existing = await prisma.appraisal.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Appraisal not found.");
  const peerReviews = Array.isArray(data.peerReviews) ? data.peerReviews.map((s) => String(s).trim()).filter(Boolean).slice(0, 10) : existing.peerReviews;
  const row = await prisma.appraisal.update({ where: { id }, data: { managerRating: data.managerRating ? Number(data.managerRating) : existing.managerRating, managerComments: data.managerComments?.trim() ?? existing.managerComments, peerReviews, status: data.status || "Reviewed", reviewerName } });
  return mapAppraisal(row);
}
export async function listTeamAppraisals() { await connectToDatabase(); return (await prisma.appraisal.findMany({ orderBy: { createdAt: "desc" }, take: 100 })).map(mapAppraisal); }
