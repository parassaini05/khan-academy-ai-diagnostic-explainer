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

const DEFAULT_FOLLOW_UPS: FollowUpPrompt[] = [
  {
    id: "fu-rule",
    label: "Why doesn't this rule apply here?",
    intent: "rule_clarification",
  },
  {
    id: "fu-visual",
    label: "Can you show me a visual explanation?",
    intent: "visual_explanation",
  },
  {
    id: "fu-step",
    label: "Can you help me check my previous step?",
    intent: "step_check",
  },
];

const HEXAGON_FOLLOW_UPS: FollowUpPrompt[] = [
  {
    id: "fu-step",
    label: "Can you help me check my division?",
    intent: "step_check",
  },
  {
    id: "fu-rule",
    label: "Why does a hexagon give six angles?",
    intent: "rule_clarification",
  },
  {
    id: "fu-visual",
    label: "Can you show a picture of the radii?",
    intent: "visual_explanation",
  },
];

const CHORD_ANGLE_FOLLOW_UPS: FollowUpPrompt[] = [
  {
    id: "fu-rule",
    label: "Why does a bigger angle give a longer chord?",
    intent: "rule_clarification",
  },
  {
    id: "fu-visual",
    label: "Can you show both chords side by side?",
    intent: "visual_explanation",
  },
  {
    id: "fu-step",
    label: "How did I flip the comparison?",
    intent: "step_check",
  },
];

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

  // Dynamic divisor heuristic for circle / regular-polygon central-angle problems.
  if (isHexagonCentralAngleQuestion(question) && isNumeric) {
    if (numericVal === 90) {
      return {
        errorCategory: "calculation_error",
        misconceptionTitle: "Incorrect division of 360°",
        explanation:
          "Your answer of 90° suggests you may have divided the full circle (360°) by 4 instead of counting all equal sides of the regular hexagon.",
        correctiveNudge:
          "Count how many equal sides — and therefore equal central angles — a regular hexagon forms around the centre. Try dividing 360° by that number.",
        revealsAnswer: false,
        followUpPrompts: HEXAGON_FOLLOW_UPS,
      };
    }

    if (numericVal > 0 && numericVal < 360) {
      const impliedParts = Math.round((360 / numericVal) * 10) / 10;
      const isWholeDivisor = Number.isInteger(impliedParts) && impliedParts >= 2;
      return {
        errorCategory: "calculation_error",
        misconceptionTitle: "Check the number of equal central angles",
        explanation: isWholeDivisor
          ? `With ${numericVal}°, a full turn of 360° would be split into ${impliedParts} equal angles. A regular hexagon has 6 equal sides, so it splits the centre into 6 equal parts.`
          : `Your response (${submittedAnswer.trim()}) does not divide the full 360° turn at the centre into 6 equal angles matching the hexagon's sides.`,
        correctiveNudge:
          "Start from 360° around the centre and think about how many equal central angles are formed by a 6-sided regular polygon.",
        revealsAnswer: false,
        followUpPrompts: HEXAGON_FOLLOW_UPS,
      };
    }

    return {
      misconceptionTitle: "Check the angle scale around a centre",
      explanation: `An angle of ${submittedAnswer.trim()} falls outside the range of a single central angle inside a polygon inscribed in a circle.`,
      correctiveNudge:
        "Remember that all central angles around a point add up to 360°, and each side of the hexagon takes an equal share of that total.",
      revealsAnswer: false,
      followUpPrompts: HEXAGON_FOLLOW_UPS,
    };
  }

  // Generic open-ended diagnosis for any subject/grade.
  if (!isNumeric && /[^0-9.\s-]/.test(normalized)) {
    return {
      misconceptionTitle: "Check your final response format",
      explanation: `You entered "${submittedAnswer.trim()}". It looks like an expression or text rather than the final numeric value the question is asking for.`,
      correctiveNudge:
        "Complete the calculation step by step and enter only your final result.",
      revealsAnswer: false,
      followUpPrompts: DEFAULT_FOLLOW_UPS,
    };
  }

  return {
    misconceptionTitle: "Re-check the relationship in the problem",
    explanation: `You answered "${submittedAnswer.trim()}", which does not match the value required by the rule here. ${question.conceptSummary}`,
    correctiveNudge:
      "Review each step you used to reach your answer and verify whether you applied the right operation or number of parts.",
    revealsAnswer: false,
    followUpPrompts: DEFAULT_FOLLOW_UPS,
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
          : "Confused equal vs. unequal central angles"
        : `Reconsider option ${selectedId} (${selectedOption.label})`,
      explanation: `You selected ${selectedId} (${selectedOption.label}). ${selectedOption.misconceptionHint}`,
      correctiveNudge:
        "Compare the given condition against that rule and re-evaluate all options before choosing again.",
      revealsAnswer: false,
      followUpPrompts: isChordAngleQuestion(question)
        ? CHORD_ANGLE_FOLLOW_UPS
        : DEFAULT_FOLLOW_UPS,
    };
  }

  return {
    misconceptionTitle: `Re-evaluate option ${selectedId}`,
    explanation: `You chose ${selectedId}${
      selectedOption ? ` (${selectedOption.label})` : ""
    }. ${question.conceptSummary}`,
    correctiveNudge:
      "Test each remaining option against the key condition given in the prompt and try again.",
    revealsAnswer: false,
    followUpPrompts: DEFAULT_FOLLOW_UPS,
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
            "Step 1: Connect the centre O to all six vertices A through F with dashed radii. Step 2: Notice these radii split the full 360° turn around O into 6 equal central angles — one for each side of the hexagon, such as the shaded angle at O opposite side AB.",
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
            "Dividing 360° by 4 works when a circle is divided into 4 equal parts (like an inscribed square). Because a regular hexagon has 6 equal sides meeting the circumference, the full angle at the centre must be shared equally among all 6 sides.",
          latencyMs: Math.round(performance.now() - start),
        };
      }

      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply: `Look back at how you reached "${submittedAnswer.trim()}": Step 1 is knowing the total angle around the centre (360°). Step 2 is counting the sides of the regular hexagon. Check the divisor you used in Step 2 and re-divide.`,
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
            "Step 1: Look at the two radii meeting at centre O in each circle. Step 2: As the central angle opens wider from ∠COD to ∠AOB, the straight chord between its endpoints stretches from CD to AB.",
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
            "As a central angle increases (up to 180°), the chord moves closer to the centre and gets longer — it does not shrink. Two chords are equal only when their central angles are equal.",
          latencyMs: Math.round(performance.now() - start),
        };
      }

      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply: `Check the direction of the inequality in the prompt: it says ∠AOB > ∠COD. Match that same "greater than" direction to the chord attached to ∠AOB compared with the chord attached to ∠COD.`,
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
            "Look at the two triangles formed by connecting centre O to the endpoints of chords XY and MN. All four radii (OX, OY, OM, ON) are equal and XY = MN — how does comparing those two triangles help you compare the angles marked '?' at O?",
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
              "Students often think of 180° because angles on a straight line or opposite angles in a cyclic quadrilateral add up to 180°. Here, both angles meet at the centre O and are formed by two equal chords — not a straight line. What happens when you compare triangles △XOY and △MON using SSS?",
            latencyMs: Math.round(performance.now() - start),
          };
        }
        return {
          status: "ok",
          source: this.source,
          promptId: prompt.id,
          reply:
            "A larger central angle comes from a longer chord, which is a common mix-up when comparing chords quickly. Here we are given XY = MN with no chord longer than the other — how should that affect their matching triangles at O?",
          latencyMs: Math.round(performance.now() - start),
        };
      }

      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply:
          "Step 1: List the three side lengths of △XOY (OX, OY, XY) and △MON (OM, ON, MN). Step 2: Check which pairs are equal using the radius and the given condition. What does that tell you about the angles at O?",
        latencyMs: Math.round(performance.now() - start),
      };
    }

    // Generic follow-up handler for any unseen question.
    if (prompt.intent === "rule_clarification") {
      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply: `The key idea to apply here is: ${question.conceptSummary}`,
        latencyMs: Math.round(performance.now() - start),
      };
    }

    if (prompt.intent === "visual_explanation") {
      return {
        status: "ok",
        source: this.source,
        promptId: prompt.id,
        reply: `Try sketching the problem on paper and labeling every known value first. Then highlight the relationship described here: ${question.conceptSummary}`,
        latencyMs: Math.round(performance.now() - start),
      };
    }

    return {
      status: "ok",
      source: this.source,
      promptId: prompt.id,
      reply: `Review how you got "${submittedAnswer.trim()}": verify the numbers or condition you copied from the prompt, check each operation in order, and test whether the result makes sense.`,
      latencyMs: Math.round(performance.now() - start),
    };
  }
}
