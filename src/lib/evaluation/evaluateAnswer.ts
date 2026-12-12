import type { Question } from "@/lib/diagnostic/types";

export const MAX_OPEN_ENDED_LENGTH = 200;

export interface EvaluationResult {
  isCorrect: boolean;
  isEmpty: boolean;
  normalizedInput: string;
}

/**
 * Normalizes learner input by trimming, lowercasing, collapsing whitespace,
 * and stripping trailing degree units/symbols for numeric comparisons.
 */
export function normalizeAnswer(raw: string): string {
  const trimmed = raw
    .slice(0, MAX_OPEN_ENDED_LENGTH)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  if (!trimmed) {
    return "";
  }

  // Remove common degree suffixes so "60°", "60 deg", and "60 degrees" match "60".
  const withoutUnit = trimmed
    .replace(/\s*(°|deg\.?|degrees?)$/i, "")
    .trim();

  // Canonicalize numeric values (e.g., "60.0" -> "60", "060" -> "60").
  if (/^[+-]?\d+(\.\d+)?$/.test(withoutUnit)) {
    const parsed = Number(withoutUnit);
    if (Number.isFinite(parsed)) {
      return String(parsed);
    }
  }

  return withoutUnit;
}

/**
 * Evaluates both MCQ and open-ended responses without assuming any specific
 * subject, grade, or unit.
 */
export function evaluateAnswer(
  question: Question,
  rawSubmittedAnswer: string
): EvaluationResult {
  const safeInput =
    typeof rawSubmittedAnswer === "string"
      ? rawSubmittedAnswer.slice(0, MAX_OPEN_ENDED_LENGTH)
      : "";
  const trimmed = safeInput.trim();

  if (!trimmed) {
    return {
      isCorrect: false,
      isEmpty: true,
      normalizedInput: "",
    };
  }

  if (question.type === "mcq") {
    const normalizedId = trimmed.toUpperCase();
    return {
      isCorrect: normalizedId === question.correctOptionId.trim().toUpperCase(),
      isEmpty: false,
      normalizedInput: normalizedId,
    };
  }

  const normalizedInput = normalizeAnswer(trimmed);
  const accepted = new Set<string>([
    normalizeAnswer(question.correctAnswer),
    ...question.acceptedAnswers.map((variant) => normalizeAnswer(variant)),
  ]);

  return {
    isCorrect: accepted.has(normalizedInput),
    isEmpty: false,
    normalizedInput,
  };
}
