import { connectToDatabase, prisma } from "./prisma";
import { NotFoundError, InvalidInputError } from "./employee-store";

const BADGES = ["Star Performer", "Team Player", "Innovator", "Customer Hero", "Mentor", "Problem Solver"];

export function listBadges() { return BADGES; }

export async function listRecognitions() {
  await connectToDatabase();
  return prisma.recognition.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
}

export async function createRecognition(input: { fromEmployeeId: string; fromName: string; toEmployeeId: string; badge: string; message: string; }) {
  await connectToDatabase();
  if (!BADGES.includes(input.badge)) throw new InvalidInputError("Select a valid badge.");
  if (input.message.trim().length < 3) throw new InvalidInputError("Message is required.");
  const to = await prisma.employee.findUnique({ where: { id: input.toEmployeeId } });
  if (!to) throw new NotFoundError("Recipient not found.");
  return prisma.recognition.create({ data: { fromEmployeeId: input.fromEmployeeId, fromName: input.fromName, toEmployeeId: to.id, toName: to.name, badge: input.badge, message: input.message.trim().slice(0, 300) } });
}

export async function listSurveys() {
  await connectToDatabase();
  const count = await prisma.survey.count();
  if (count === 0) {
    await prisma.survey.createMany({ data: [
      { title: "Employee Engagement Pulse", description: "Quick pulse on how you're feeling at work.", type: "poll", options: ["Great", "Good", "Okay", "Struggling"], isActive: true, createdBy: "System" },
      { title: "e-NPS: Would you recommend this company?", description: "Rate likelihood to recommend as a place to work (0-10).", type: "enps", options: ["0","1","2","3","4","5","6","7","8","9","10"], isActive: true, createdBy: "System" },
      { title: "Workplace Facilities Survey", description: "How satisfied are you with workplace facilities?", type: "survey", options: ["Very satisfied", "Satisfied", "Neutral", "Dissatisfied"], isActive: true, createdBy: "System" },
    ]});
  }
  return prisma.survey.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
}

export async function listMySurveyResponses(employeeId: string) {
  await connectToDatabase();
  return prisma.surveyResponse.findMany({ where: { employeeId }, take: 200 });
}

export async function submitSurveyResponse(input: { surveyId: string; employeeId: string; employeeName: string; answer: string; }) {
  await connectToDatabase();
  const survey = await prisma.survey.findUnique({ where: { id: input.surveyId } });
  if (!survey) throw new NotFoundError("Survey not found.");
  if (!survey.isActive) throw new InvalidInputError("This survey is closed.");
  if (!survey.options.includes(input.answer)) throw new InvalidInputError("Invalid answer.");
  const existing = await prisma.surveyResponse.findUnique({ where: { surveyId_employeeId: { surveyId: input.surveyId, employeeId: input.employeeId } } }).catch(() => null);
  const score = survey.type === "enps" ? Number(input.answer) : null;
  if (existing) {
    return prisma.surveyResponse.update({ where: { id: existing.id }, data: { answer: input.answer, score } });
  }
  return prisma.surveyResponse.create({ data: { surveyId: input.surveyId, employeeId: input.employeeId, employeeName: input.employeeName, answer: input.answer, score } });
}

export async function getSurveyStats(surveyId: string) {
  await connectToDatabase();
  const survey = await prisma.survey.findUnique({ where: { id: surveyId } });
  if (!survey) throw new NotFoundError("Survey not found.");
  const responses = await prisma.surveyResponse.findMany({ where: { surveyId } });
  const counts: Record<string, number> = {};
  for (const opt of survey.options) counts[opt] = 0;
  for (const r of responses) counts[r.answer] = (counts[r.answer] ?? 0) + 1;

  let enps: number | null = null;
  if (survey.type === "enps" && responses.length > 0) {
    const promoters = responses.filter((r) => (r.score ?? 0) >= 9).length;
    const detractors = responses.filter((r) => (r.score ?? 0) <= 6).length;
    enps = Math.round(((promoters - detractors) / responses.length) * 100);
  }
  return { surveyId, total: responses.length, counts, enps };
}
