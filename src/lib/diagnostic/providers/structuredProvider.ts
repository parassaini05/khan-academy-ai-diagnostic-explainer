import { getAllowedSvgIdsForQuestion } from "@/lib/diagnostic/guardrails";
import type { DiagnosticProvider } from "@/lib/diagnostic/providers/interface";
import type {
  DiagnosticRequest,
  DiagnosticResponse,
  FollowUpPrompt,
  FollowUpRequest,
  FollowUpResponse,
  Question,
} from "@/lib/diagnostic/types";
import { normalizeAnswer } from "@/lib/evaluation/evaluateAnswer";

function buildFollowUpPrompts(question: Question): FollowUpPrompt[] {
  const hasDiagram = getAllowedSvgIdsForQuestion(question).size > 0;
  const prompts: FollowUpPrompt[] = [
    {
      id: "fu-diff",
      label: "Explain the concept differently",
      intent: "rule_clarification",
    },
    {
      id: "fu-example",
      label: "Give me a simpler example",
      intent: "step_check",
    },
  ];
  if (hasDiagram) {
    prompts.push({
      id: "fu-diagram",
      label: "Show me a relevant diagram",
      intent: "visual_explanation",
    });
  }
  return prompts;
}

function isHexagonCentralAngleQuestion(question: Question): boolean {
  const text = `${question.id} ${question.prompt}`.toLowerCase();
  return (
    question.type === "open_ended" &&
    text.includes("hexagon") &&
    (text.includes("centre") || text.includes("center"))
  );
}

function isChordAngleQuestion(question: Question): boolean {
  const text = `${question.id} ${question.prompt}`.toLowerCase();
  return (
    question.type === "mcq" &&
    text.includes("chord") &&
    text.includes("∠aob")
  );
}

function isEqualChordsXyMnQuestion(question: Question): boolean {
  return question.id === "q3-equal-chords-angles-mcq";
}

function buildOpenEndedDiagnosis(
  question: Extract<Question, { type: "open_ended" }>,
  submittedAnswer: string
): Omit<DiagnosticResponse, "status" | "source" | "latencyMs"> {
  const normalized = normalizeAnswer(submittedAnswer);
  const numericVal = Number(normalized);
  const isNumeric = normalized !== "" && Number.isFinite(numericVal);
  const followUpPrompts = buildFollowUpPrompts(question);

  if (isHexagonCentralAngleQuestion(question) && isNumeric) {
    if (numericVal === 90) {
      return {
        errorCategory: "calculation_error",
        misconceptionTitle: "Incorrect division of 360°",
        errorIdentification:
          "You answered 90°. That may come from dividing 360° by 4 instead of matching the sides of the hexagon.",
        conceptExplanation:
          "A regular hexagon has 6 equal sides, so lines from the centre form 6 equal angles sharing 360°.",
        explanation:
          "You answered 90°, which may come from dividing 360° by 4 instead of 6 equal central angles.",
        correctiveNudge:
          "Check what 6 equal angles of 90° would add up to, then adjust the divisor.",
        revealsAnswer: false,
        followUpPrompts,
      };
    }

    if (numericVal > 0 && numericVal < 360) {
      return {
        errorCategory: "calculation_error",
        misconceptionTitle: "Central angle divisor mismatch",
        errorIdentification: `You answered ${submittedAnswer.trim()}, which does not split 360° into 6 equal parts.`,
        conceptExplanation:
          "Each of the 6 equal sides of a regular hexagon forms an equal central angle adding up to 360°.",
        explanation: `Your answer (${submittedAnswer.trim()}) does not divide 360° equally across the 6 sides.`,
        correctiveNudge:
          "Multiply your angle by 6 to see if it equals 360°, and rethink your division.",
        revealsAnswer: false,
        followUpPrompts,
      };
    }

    return {
      errorCategory: "calculation_error",
      misconceptionTitle: "Check the central angle size",
      errorIdentification: `An angle of ${submittedAnswer.trim()} cannot be one of 6 equal parts around a point.`,
      conceptExplanation:
        "All central angles around the centre add up to 360° and are shared equally by the 6 sides.",
      explanation: `${submittedAnswer.trim()} falls outside the valid angle range around a centre.`,
      correctiveNudge:
        "Start from 360° around the centre and share it equally across all 6 sides.",
      revealsAnswer: false,
      followUpPrompts,
    };
  }

  if (!isNumeric && /[^0-9.\s-]/.test(normalized)) {
    return {
      errorCategory: "calculation_error",
      misconceptionTitle: "Check your answer format",
      errorIdentification: `You entered "${submittedAnswer.trim()}", which looks like text or an expression rather than a single value.`,
      conceptExplanation: question.conceptSummary,
      explanation: `You entered "${submittedAnswer.trim()}", which isn't a completed numerical value.`,
      correctiveNudge:
        "Finish the final step and enter only your resulting number.",
      revealsAnswer: false,
      followUpPrompts,
    };
  }

  return {
    errorCategory: "conceptual_misunderstanding",
    misconceptionTitle: "Re-check the relationship",
    errorIdentification: `Your answer "${submittedAnswer.trim()}" does not fit the condition in this question.`,
    conceptExplanation: question.conceptSummary,
    explanation: `You answered "${submittedAnswer.trim()}", which doesn't match the problem's condition.`,
    correctiveNudge:
      "Test your answer back against the problem's given numbers — should it be larger or smaller?",
    revealsAnswer: false,
    followUpPrompts,
  };
}

function buildMcqDiagnosis(
  question: Extract<Question, { type: "mcq" }>,
  submittedAnswer: string
): Omit<DiagnosticResponse, "status" | "source" | "latencyMs"> {
  const selectedId = submittedAnswer.trim().toUpperCase();
  const selectedOption = question.options.find(
    (opt) => opt.id.toUpperCase() === selectedId
  );
  const followUpPrompts = buildFollowUpPrompts(question);

  if (selectedOption?.misconceptionHint) {
    return {
      errorCategory: isChordAngleQuestion(question)
        ? selectedId === "A"
          ? "conceptual_misunderstanding"
          : "rule_misapplication"
        : "conceptual_misunderstanding",
      misconceptionTitle: isChordAngleQuestion(question)
        ? selectedId === "A"
          ? "Reversed angle-to-chord relationship"
          : "Equal vs. unequal central angles"
        : `Reconsider option ${selectedId} (${selectedOption.label})`,
      errorIdentification: `You selected ${selectedId} (${selectedOption.label}). ${selectedOption.misconceptionHint}`,
      conceptExplanation: question.conceptSummary,
      explanation: `You selected ${selectedId} (${selectedOption.label}). ${selectedOption.misconceptionHint}`,
      correctiveNudge:
        "Compare the given condition in the prompt against the other options and try again.",
      revealsAnswer: false,
      followUpPrompts,
    };
  }

  return {
    errorCategory: "conceptual_misunderstanding",
    misconceptionTitle: `Re-evaluate option ${selectedId}`,
    errorIdentification: `You chose ${selectedId}${
      selectedOption ? ` (${selectedOption.label})` : ""
    }, which does not match the condition in the prompt.`,
    conceptExplanation: question.conceptSummary,
    explanation: `You chose ${selectedId}, which doesn't fit the given condition.`,
    correctiveNudge:
      "Check each option against the key condition in the prompt before choosing again.",
    revealsAnswer: false,
    followUpPrompts,
  };
}

/**
 * Deterministic, domain-agnostic diagnostic provider used when no live LLM key
 * is configured or as an offline baseline.
 */
export class StructuredDiagnosticProvider implements DiagnosticProvider {
  readonly source = "structured_rule" as const;

  async diagnose(request: DiagnosticRequest): Promise<DiagnosticResponse> {
    const start = performance.now();
    const { question, submittedAnswer } = request;

    const payload =
      question.type === "open_ended"
        ? buildOpenEndedDiagnosis(question, submittedAnswer)
        : buildMcqDiagnosis(question, submittedAnswer);

    return {
      status: "ok",
      source: this.source,
      ...payload,
      latencyMs: Math.round(performance.now() - start),
    };
  }

  async followUp(request: FollowUpRequest): Promise<FollowUpResponse> {
    const start = performance.now();
    const { question, submittedAnswer, prompt } = request;

    if (isHexagonCentralAngleQuestion(question)) {
      if (prompt.intent === "visual_explanation") {
        return {
          status: "ok",
          source: this.source,
          promptId: prompt.id,
          reply:
            "Connect centre O to vertices A–F with dashed radii. Those 6 equal angles around O share the full 360° turn equally — what should one shaded angle measure?",
          visualAid: {
            type: "svg_hint",
            caption:
              "Regular hexagon ABCDEF with 6 equal radii (OA–OF) forming 6 equal central angles around O.",
            svgMarkupId: "hexagon-sectors",
          },
          latencyMs: Math.round(performance.now() - start),
        };
      }

      if (prompt.intent === "rule_clarification") {
        return {
          status: "ok",
          source: this.source,
          promptId: prompt.id,
          reply:
            "Think of a pizza cut into equal slices from the centre: 4 slices give 90° each, while a hexagon's 6 equal sides mean 6 smaller equal slices sharing the same 360°.",
          latencyMs: Math.round(performance.now() - start),
        };
      }

      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply:
          "Simpler example: an equilateral triangle (3 equal sides) splits 360° around the centre into 3 equal angles of 120°. Use that same idea with 6 equal sides.",
        latencyMs: Math.round(performance.now() - start),
      };
    }

    if (isChordAngleQuestion(question)) {
      if (prompt.intent === "visual_explanation") {
        return {
          status: "ok",
          source: this.source,
          promptId: prompt.id,
          reply:
            "Compare the two chords at centre O: as the angle opens wider from ∠COD to ∠AOB, the chord between the radii stretches longer. Which chord corresponds to the larger angle?",
          visualAid: {
            type: "svg_hint",
            caption:
              "Same circle with centre O: larger central angle ∠AOB spans a longer chord AB than ∠COD spans CD.",
            svgMarkupId: "chord-angle-compare",
          },
          latencyMs: Math.round(performance.now() - start),
        };
      }

      if (prompt.intent === "rule_clarification") {
        return {
          status: "ok",
          source: this.source,
          promptId: prompt.id,
          reply:
            "Picture two clock hands at O: opening them wider increases the straight-line distance between their tips (up to a diameter). Compare ∠AOB and ∠COD using that picture.",
          latencyMs: Math.round(performance.now() - start),
        };
      }

      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply:
          "Simpler example: a 30° central angle spans a short chord, while a 120° central angle in the same circle spans a much longer chord. Now match ∠AOB > ∠COD to chords AB and CD.",
        latencyMs: Math.round(performance.now() - start),
      };
    }

    if (isEqualChordsXyMnQuestion(question)) {
      if (prompt.intent === "visual_explanation") {
        return {
          status: "ok",
          source: this.source,
          promptId: prompt.id,
          reply:
            "Compare △XOY and △MON inside circle O: all four radii (OX, OY, OM, ON) are equal and XY = MN. What does that imply about the angles marked '?' at O?",
          visualAid: {
            type: "svg_hint",
            caption:
              "Circle with centre O and equal chords XY = MN connected by equal radii OX, OY, OM, and ON.",
            svgMarkupId: "equal-chords-xy-mn",
          },
          latencyMs: Math.round(performance.now() - start),
        };
      }

      if (prompt.intent === "rule_clarification") {
        if (submittedAnswer.trim().toUpperCase() === "C") {
          return {
            status: "ok",
            source: this.source,
            promptId: prompt.id,
            reply:
              "Angles adding to 180° usually happen on a straight line or opposite angles of a cyclic quadrilateral. Here both angles sit at O opposite equal chords — compare △XOY and △MON by SSS.",
            latencyMs: Math.round(performance.now() - start),
          };
        }
        return {
          status: "ok",
          source: this.source,
          promptId: prompt.id,
          reply:
            "A larger central angle comes from a longer chord. Since XY and MN have the exact same length, compare the matching sides of △XOY and △MON.",
          latencyMs: Math.round(performance.now() - start),
        };
      }

      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply:
          "Simpler example: if two identical triangles both have sides 5 cm, 5 cm, and 6 cm, their angles opposite the 6 cm side must match. Apply that same idea to △XOY and △MON.",
        latencyMs: Math.round(performance.now() - start),
      };
    }

    // Generic follow-up handler for any subject/grade/question type.
    if (prompt.intent === "rule_clarification") {
      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply: `Look at it from this angle: ${question.conceptSummary} Check how your answer fits that idea.`,
        latencyMs: Math.round(performance.now() - start),
      };
    }

    if (prompt.intent === "visual_explanation") {
      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply: `Sketch the given values from the problem and label how they connect: ${question.conceptSummary}`,
        latencyMs: Math.round(performance.now() - start),
      };
    }

    return {
      status: "ok",
      source: this.source,
      promptId: prompt.id,
      reply: `Start with a tiny version of the problem using simple whole numbers, apply the core rule (${question.conceptSummary}), and then re-check your answer "${submittedAnswer.trim()}".`,
      latencyMs: Math.round(performance.now() - start),
    };
  }
}
