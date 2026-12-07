import { NextRequest, NextResponse } from "next/server";
import { asError, unauthorized } from "@/lib/api-auth";
import { getSession } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employee-store";
import { getSurveyStats, listMySurveyResponses, listSurveys, submitSurveyResponse } from "@/lib/engagement-store";
import { parseJsonBody, BadRequestError } from "@/lib/api-response";

export async function GET() {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const [surveys, responses] = await Promise.all([listSurveys(), listMySurveyResponses(employee.id)]);
    const statsEntries = await Promise.all(surveys.map(async (s) => [s.id, await getSurveyStats(s.id)] as const));
    const stats = Object.fromEntries(statsEntries);
    return NextResponse.json({ surveys, myResponses: responses, stats });
  } catch (err) { return asError(err, "Failed to load surveys."); }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(); if (!session) return unauthorized();
    const employee = await getEmployeeById(session.employeeId);
    const body = (await parseJsonBody(request)) as Record<string, unknown>;
    const surveyId = String(body.surveyId ?? "");
    const answer = String(body.answer ?? "");
    if (!surveyId || !answer) throw new BadRequestError("Survey and answer are required.");
    const response = await submitSurveyResponse({ surveyId, employeeId: employee.id, employeeName: employee.name, answer });
    return NextResponse.json({ response }, { status: 201 });
  } catch (err) { return asError(err, "Failed to submit response."); }
}
