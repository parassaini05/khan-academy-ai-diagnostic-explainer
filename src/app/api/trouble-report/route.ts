import { NextResponse } from "next/server";
import { z } from "zod";

const TroubleReportSchema = z.object({
  category: z
    .enum(["unclear_question", "unhelpful_explanation", "bug_glitch", "other"])
    .optional(),
  message: z.string().trim().min(1).max(2000),
  questionId: z.string().trim().max(120).optional(),
  viewMode: z.enum(["overview", "practice"]).optional(),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload" },
      { status: 400 }
    );
  }

  const parsed = TroubleReportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please include a short description of the issue." },
      { status: 400 }
    );
  }

  const report = {
    id: `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    category: parsed.data.category ?? "other",
    message: parsed.data.message,
    questionId: parsed.data.questionId ?? null,
    viewMode: parsed.data.viewMode ?? null,
    submittedAt: new Date().toISOString(),
  };

  // Captured in Vercel runtime logs for reviewing student pain points.
  console.info("[TROUBLE_REPORT]", JSON.stringify(report));

  return NextResponse.json({ status: "ok", id: report.id }, { status: 201 });
}
