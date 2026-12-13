import { NextResponse } from "next/server";
import { z } from "zod";
import { getLlmConfigFromEnv } from "@/lib/diagnostic/providers/llmProvider";

const PatternSummaryRequestSchema = z.object({
  solvedCount: z.number().int().min(0),
  totalQuestions: z.number().int().min(1),
  groups: z.array(
    z.object({
      topic: z.string().min(1),
      misconceptionTag: z.string().min(1),
      count: z.number().int().min(1),
    })
  ),
});

const PatternSummaryResponseSchema = z.object({
  status: z.literal("ok"),
  source: z.enum(["llm", "structured_rule"]),
  headline: z.string().min(1),
  encouragement: z.string().min(1),
  focusAreas: z.array(z.string().min(1)).max(4),
  recommendedNextStep: z.string().min(1),
});

function buildDeterministicSummary(
  solvedCount: number,
  totalQuestions: number,
  groups: Array<{ topic: string; misconceptionTag: string; count: number }>
) {
  if (groups.length === 0) {
    return {
      status: "ok" as const,
      source: "structured_rule" as const,
      headline:
        solvedCount > 0
          ? "Strong accuracy with no recurring misconceptions yet"
          : "Ready to build your learning profile",
      encouragement:
        solvedCount > 0
          ? `You have solved ${solvedCount} of ${totalQuestions} practice questions cleanly. Keep going!`
          : "As you work through practice questions, this summary will highlight any recurring patterns and suggest focused next steps.",
      focusAreas: [],
      recommendedNextStep:
        solvedCount < totalQuestions
          ? "Continue with the remaining practice questions to check your understanding."
          : "Try a quick mixed-skill review later to lock in long-term retention.",
    };
  }

  const top = groups[0];
  return {
    status: "ok" as const,
    source: "structured_rule" as const,
    headline: `Key focus: ${top.misconceptionTag}`,
    encouragement: `You have solved ${solvedCount} of ${totalQuestions} questions and spotted ${groups.length} misconception ${groups.length === 1 ? "pattern" : "patterns"} to strengthen — mistakes are useful signals!`,
    focusAreas: groups
      .slice(0, 3)
      .map(
        (g) =>
          `${g.topic}: ${g.misconceptionTag} (${g.count} ${g.count === 1 ? "time" : "times"})`
      ),
    recommendedNextStep: `Review the Hints & Video lesson for ${top.topic}, then retry the question to reinforce the concept.`,
  };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = PatternSummaryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid pattern summary request." },
      { status: 400 }
    );
  }

  const { solvedCount, totalQuestions, groups } = parsed.data;
  const llmConfig = getLlmConfigFromEnv();

  // Fast deterministic path when there is no LLM key or no misconception history yet.
  if (!llmConfig || groups.length === 0) {
    return NextResponse.json(
      buildDeterministicSummary(solvedCount, totalQuestions, groups)
    );
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    try {
      const res = await fetch(`${llmConfig.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${llmConfig.apiKey}`,
        },
        body: JSON.stringify({
          model: llmConfig.model,
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: [
                "You are a crisp, non-judgmental math coach summarizing the specific sub-concepts a student should focus on based on their recorded mistakes.",
                "Return strictly JSON with keys:",
                "- headline (short encouraging summary, max 10 words)",
                "- encouragement (1-2 supportive sentences referencing their progress)",
                "- focusAreas (array of 1-3 SHORT, specific sub-concept names — 5 to 9 words each. Name the exact part of the concept, NOT broad topics and NOT step-by-step instructions. Good examples: 'Matching polygon side count to central angles', 'Checking accuracy of 360° division', 'Comparing chord length with central angle size', 'Equal chords subtending equal central angles', 'Equilateral triangles formed by chord and radius'. Bad broad examples: 'Circle geometry', 'Circles'. Bad instructional examples: 'Write 360° before dividing, then multiply back...')",
                "- recommendedNextStep (1 short, actionable sentence tied to the #1 sub-concept)",
              ].join("\n"),
            },
            {
              role: "user",
              content: JSON.stringify({
                solvedCount,
                totalQuestions,
                recurringMisconceptions: groups.slice(0, 5),
              }),
            },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        return NextResponse.json(
          buildDeterministicSummary(solvedCount, totalQuestions, groups)
        );
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        return NextResponse.json(
          buildDeterministicSummary(solvedCount, totalQuestions, groups)
        );
      }

      const json = JSON.parse(content) as Record<string, unknown>;
      const validated = PatternSummaryResponseSchema.safeParse({
        status: "ok",
        source: "llm",
        headline: json.headline,
        encouragement: json.encouragement,
        focusAreas: Array.isArray(json.focusAreas) ? json.focusAreas : [],
        recommendedNextStep: json.recommendedNextStep,
      });

      if (!validated.success) {
        return NextResponse.json(
          buildDeterministicSummary(solvedCount, totalQuestions, groups)
        );
      }

      return NextResponse.json(validated.data);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return NextResponse.json(
      buildDeterministicSummary(solvedCount, totalQuestions, groups)
    );
  }
}
