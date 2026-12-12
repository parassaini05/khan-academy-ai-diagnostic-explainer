import { getAllowedSvgIdsForQuestion } from "@/lib/diagnostic/guardrails";
import {
  buildDiagnosticMessages,
  buildFollowUpMessages,
} from "@/lib/diagnostic/promptBuilder";
import type { DiagnosticProvider } from "@/lib/diagnostic/providers/interface";
import type {
  DiagnosticRequest,
  DiagnosticResponse,
  FollowUpRequest,
  FollowUpResponse,
} from "@/lib/diagnostic/types";

interface LlmConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function getLlmConfigFromEnv(): LlmConfig | null {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) return null;

  const baseUrl = (
    process.env.LLM_API_BASE_URL?.trim() || "https://api.groq.com/openai/v1"
  ).replace(/\/+$/, "");
  const model = process.env.LLM_MODEL?.trim() || "openai/gpt-oss-120b";

  return { apiKey, baseUrl, model };
}

/**
 * OpenAI-compatible LLM provider (works out of the box with Groq).
 * Keeps API keys strictly server-side inside Next.js Route Handlers.
 */
export class LiveLLMProvider implements DiagnosticProvider {
  readonly source = "llm" as const;

  constructor(private readonly config: LlmConfig) {}

  private async callChatCompletion(
    messages: Array<{ role: string; content: string }>,
    signal?: AbortSignal
  ): Promise<Record<string, unknown>> {
    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages,
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
      signal,
    });

    if (!res.ok) {
      throw new Error(`LLM request failed with status ${res.status}`);
    }

    const body = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = body.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("LLM returned empty content");
    }

    return JSON.parse(content) as Record<string, unknown>;
  }

  async diagnose(
    request: DiagnosticRequest,
    signal?: AbortSignal
  ): Promise<DiagnosticResponse> {
    const start = performance.now();
    const parsed = await this.callChatCompletion(
      buildDiagnosticMessages(request),
      signal
    );

    const allowedSvgs = getAllowedSvgIdsForQuestion(request.question);
    const hasDiagram = allowedSvgs.size > 0;

    const rawPrompts = Array.isArray(parsed.followUpPrompts)
      ? parsed.followUpPrompts
      : [];
    const allowedIntents = new Set([
      "rule_clarification",
      "visual_explanation",
      "step_check",
    ]);
    const bannedPromptPattern =
      /\b(solve this|give me the answer|tell me the answer|show the answer)\b/i;

    const normalizedPrompts = rawPrompts
      .slice(0, 3)
      .map((item, idx) => {
        const obj = (item ?? {}) as Record<string, unknown>;
        const rawIntent = String(obj.intent ?? "");
        const intent = allowedIntents.has(rawIntent)
          ? (rawIntent as
              | "rule_clarification"
              | "visual_explanation"
              | "step_check")
          : idx === 0
            ? "rule_clarification"
            : idx === 1
              ? "step_check"
              : "visual_explanation";
        return {
          id: String(obj.id ?? `fu-${idx + 1}`),
          label: String(obj.label ?? "").trim(),
          intent,
        };
      })
      .filter(
        (p) =>
          p.label.length > 0 &&
          !bannedPromptPattern.test(p.label) &&
          (hasDiagram || p.intent !== "visual_explanation")
      );

    const allowedCategories = new Set([
      "calculation_error",
      "conceptual_misunderstanding",
      "rule_misapplication",
    ]);
    const rawCategory = String(parsed.errorCategory ?? "");
    const errorCategory = allowedCategories.has(rawCategory)
      ? (rawCategory as
          | "calculation_error"
          | "conceptual_misunderstanding"
          | "rule_misapplication")
      : undefined;

    const errorIdentification =
      typeof parsed.errorIdentification === "string" &&
      parsed.errorIdentification.trim()
        ? parsed.errorIdentification.trim()
        : undefined;
    const conceptExplanation =
      typeof parsed.conceptExplanation === "string" &&
      parsed.conceptExplanation.trim()
        ? parsed.conceptExplanation.trim()
        : undefined;
    const questionConnection =
      typeof parsed.questionConnection === "string" &&
      parsed.questionConnection.trim()
        ? parsed.questionConnection.trim()
        : undefined;
    const guidingQuestion =
      typeof parsed.guidingQuestion === "string" &&
      parsed.guidingQuestion.trim()
        ? parsed.guidingQuestion.trim()
        : undefined;

    const rawExplanation = String(parsed.explanation ?? "").trim();
    const fallbackExplanation =
      rawExplanation ||
      errorIdentification ||
      conceptExplanation ||
      "Let's review the key concept for this question.";

    const defaultPrompts = [
      {
        id: "fu-diff",
        label: "Explain the concept differently",
        intent: "rule_clarification" as const,
      },
      {
        id: "fu-example",
        label: "Give me a simpler example",
        intent: "step_check" as const,
      },
      ...(hasDiagram
        ? [
            {
              id: "fu-diagram",
              label: "Show me a relevant diagram",
              intent: "visual_explanation" as const,
            },
          ]
        : []),
    ];

    return {
      status: "ok",
      source: this.source,
      errorCategory,
      misconceptionTitle: String(parsed.misconceptionTitle ?? "").trim(),
      errorIdentification,
      conceptExplanation,
      questionConnection,
      explanation: fallbackExplanation,
      correctiveNudge: String(parsed.correctiveNudge ?? "").trim(),
      guidingQuestion,
      revealsAnswer: Boolean(parsed.revealsAnswer ?? false),
      followUpPrompts:
        normalizedPrompts.length >= 2 ? normalizedPrompts : defaultPrompts,
      latencyMs: Math.round(performance.now() - start),
    } as DiagnosticResponse;
  }

  async followUp(
    request: FollowUpRequest,
    signal?: AbortSignal
  ): Promise<FollowUpResponse> {
    const start = performance.now();
    const parsed = await this.callChatCompletion(
      buildFollowUpMessages(request),
      signal
    );

    // Only attach a visual diagram when the student asked for a visual explanation
    // AND the diagram ID strictly matches the active question (Bug 3).
    const allowedSvgs = getAllowedSvgIdsForQuestion(request.question);
    const candidateSvgId =
      typeof parsed.svgMarkupId === "string" && parsed.svgMarkupId.trim()
        ? parsed.svgMarkupId.trim()
        : undefined;
    const svgId =
      request.prompt.intent === "visual_explanation" &&
      candidateSvgId &&
      allowedSvgs.has(candidateSvgId)
        ? candidateSvgId
        : undefined;

    const caption =
      typeof parsed.visualCaption === "string" && parsed.visualCaption.trim()
        ? parsed.visualCaption.trim()
        : svgId === "hexagon-sectors"
          ? "Regular hexagon ABCDEF with 6 equal radii (OA–OF) forming 6 equal central angles around O."
          : svgId === "chord-angle-compare"
            ? "Same circle with centre O: larger central angle ∠AOB spans a longer chord AB than ∠COD spans CD."
            : svgId === "equal-chords-xy-mn"
              ? "Circle with centre O and two equal chords XY and MN connected by radii OX, OY, OM, ON."
              : "Visual diagram for this question.";

    return {
      status: "ok",
      source: this.source,
      promptId: request.prompt.id,
      reply: String(parsed.reply ?? ""),
      visualAid: svgId
        ? {
            type: "svg_hint",
            caption,
            svgMarkupId: svgId,
          }
        : undefined,
      latencyMs: Math.round(performance.now() - start),
    };
  }
}
