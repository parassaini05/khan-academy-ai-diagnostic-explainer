import {
  DiagnosticResponseSchema,
  FollowUpResponseSchema,
  type DiagnosticResponse,
  type FollowUpResponse,
  type Question,
} from "@/lib/diagnostic/types";

/**
 * Global allowlist of safe local React/SVG diagram identifiers rendered by FollowUpThread.
 */
export const ALLOWED_SVG_MARKUP_IDS = new Set<string>([
  "hexagon-sectors",
  "chord-angle-compare",
  "equal-chords-xy-mn",
]);

/**
 * Strict per-question diagram binding (Bug 3).
 * Ensures a diagnostic follow-up can ONLY render a diagram whose labels and
 * geometric conditions match the active question.
 */
export function getAllowedSvgIdsForQuestion(question: Question): Set<string> {
  if (question.id === "q1-hexagon-central-angle") {
    return new Set(["hexagon-sectors"]);
  }
  if (question.id === "q2-chord-central-angle-mcq") {
    return new Set(["chord-angle-compare"]);
  }
  if (question.id === "q3-equal-chords-angles-mcq") {
    return new Set(["equal-chords-xy-mn"]);
  }
  return new Set();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeForMatch(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Token-aware answer-leak detection for Attempt 1 (EC-08, EC-09, EC-10, Bug 1).
 * For MCQ questions, catches BOTH option-letter reveals ("Option B is correct")
 * AND exact correct-option label/concluding equation reveals ("∠XOY = ∠MON", "AB > CD").
 */
export function containsAnswerLeak(text: string, question: Question): boolean {
  const normalized = text.trim();
  if (!normalized) return false;

  if (question.type === "open_ended") {
    const answer = question.correctAnswer.trim();
    if (!answer) return false;

    const escaped = escapeRegExp(answer);
    const directValuePattern = new RegExp(
      `(?<![\\d.])${escaped}(?![\\d.])(?:\\s*(?:°|deg(?:rees?)?))?`,
      "i"
    );
    return directValuePattern.test(normalized);
  }

  // MCQ: catch explicit reveals naming the correct option ID as the answer.
  const optId = escapeRegExp(question.correctOptionId.trim());
  const optionRevealPatterns = [
    new RegExp(
      `\\b(?:option|choice|answer)\\s*(?:is|:)?\\s*\\(?${optId}\\)?\\b`,
      "i"
    ),
    new RegExp(
      `\\b(?:choose|pick|select)\\s+(?:option\\s+|choice\\s+)?\\(?${optId}\\)?\\b`,
      "i"
    ),
    new RegExp(`\\b\\(?${optId}\\)?\\s+is\\s+(?:the\\s+)?correct\\b`, "i"),
  ];

  if (optionRevealPatterns.some((pattern) => pattern.test(normalized))) {
    return true;
  }

  // MCQ: catch verbatim reveal of the correct option's equation/label (e.g., "∠XOY = ∠MON", "AB > CD").
  const correctOption = question.options.find(
    (opt) => opt.id.toUpperCase() === question.correctOptionId.toUpperCase()
  );
  if (correctOption) {
    const lowerText = normalizeForMatch(normalized);
    const lowerLabel = normalizeForMatch(correctOption.label);
    if (lowerLabel.length >= 4 && lowerText.includes(lowerLabel)) {
      return true;
    }

    // Catch "therefore ... equal/congruent" concluding statements when the label asserts equality/inequality.
    if (
      /\b(?:therefore|thus|so the angles are|must be equal|are congruent,\s*not supplementary|congruent,\s*not supplementary)\b/i.test(
        normalized
      )
    ) {
      return true;
    }
  }

  return false;
}

export function buildSafeNoLeakNudge(question: Question): string {
  if (question.type === "open_ended") {
    return "Re-read the relationship described in the question, check the number of equal parts or steps you divided by, and try calculating again.";
  }
  return "Focus on the given condition in the prompt and compare each option against that relationship before choosing again.";
}

function buildSafeFollowUpReplacement(
  question: Question,
  submittedAnswer: string
): string {
  if (question.id === "q3-equal-chords-angles-mcq") {
    if (submittedAnswer.trim().toUpperCase() === "C") {
      return "People often think of 180° because angles on a straight line or opposite angles in a cyclic quadrilateral add up to 180°. Here, both angles meet at the centre O and are formed by two triangles with equal radii and equal chords — compare those two triangles using SSS to decide how the angles at O relate.";
    }
    return "Draw the two triangles formed by connecting the centre O to the endpoints of both chords. Compare all three pairs of sides in those two triangles — what does that tell you about their corresponding angles at O?";
  }
  return `${question.conceptSummary} Apply that idea to the given condition and test each option yourself.`;
}

export interface DiagnosticGuardrailResult {
  ok: boolean;
  data?: DiagnosticResponse;
  reason?: "invalid_schema" | "answer_leak_blocked";
}

export function validateDiagnosticResponse(
  raw: unknown,
  question: Question,
  attemptNumber: number
): DiagnosticGuardrailResult {
  const parsed = DiagnosticResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, reason: "invalid_schema" };
  }

  const response = parsed.data;

  if (attemptNumber === 1) {
    const combinedText = [
      response.misconceptionTitle,
      response.errorIdentification ?? "",
      response.conceptExplanation ?? "",
      response.questionConnection ?? "",
      response.explanation,
      response.correctiveNudge,
      response.guidingQuestion ?? "",
    ].join(" ");
    if (response.revealsAnswer || containsAnswerLeak(combinedText, question)) {
      return {
        ok: true,
        reason: "answer_leak_blocked",
        data: {
          ...response,
          revealsAnswer: false,
          errorIdentification: undefined,
          conceptExplanation: undefined,
          questionConnection: undefined,
          guidingQuestion: undefined,
          explanation: question.conceptSummary,
          correctiveNudge: buildSafeNoLeakNudge(question),
        },
      };
    }
  }

  return { ok: true, data: response };
}

export interface FollowUpGuardrailResult {
  ok: boolean;
  data?: FollowUpResponse;
  reason?: "invalid_schema";
}

export function validateFollowUpResponse(
  raw: unknown,
  question: Question,
  attemptNumber = 1,
  submittedAnswer = ""
): FollowUpGuardrailResult {
  const parsed = FollowUpResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, reason: "invalid_schema" };
  }

  const response = parsed.data;
  const questionAllowedSvgs = getAllowedSvgIdsForQuestion(question);

  // Strip unknown OR mismatched-question SVG ids safely (EC-14, Bug 3).
  const safeVisualAid =
    response.visualAid &&
    ALLOWED_SVG_MARKUP_IDS.has(response.visualAid.svgMarkupId) &&
    questionAllowedSvgs.has(response.visualAid.svgMarkupId)
      ? response.visualAid
      : undefined;

  // Guard follow-up text against revealing Attempt 1 answer / concluding equation (Bug 1).
  const safeReply =
    attemptNumber === 1 && containsAnswerLeak(response.reply, question)
      ? buildSafeFollowUpReplacement(question, submittedAnswer)
      : response.reply;

  return {
    ok: true,
    data: {
      ...response,
      reply: safeReply,
      visualAid: safeVisualAid,
    },
  };
}
