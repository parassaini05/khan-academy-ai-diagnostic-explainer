import { describe, expect, it } from "vitest";
import { SAMPLE_QUESTIONS } from "@/data/sampleQuestions";
import { containsAnswerLeak } from "@/lib/diagnostic/guardrails";
import { StructuredDiagnosticProvider } from "@/lib/diagnostic/providers/structuredProvider";
import type { McqQuestion, OpenEndedQuestion } from "@/lib/diagnostic/types";

const provider = new StructuredDiagnosticProvider();
const q1 = SAMPLE_QUESTIONS[0] as OpenEndedQuestion;
const q2 = SAMPLE_QUESTIONS[1] as McqQuestion;

describe("Phase 3 — StructuredDiagnosticProvider", () => {
  it("diagnoses Q1 '90°' as dividing 360° by 4 instead of 6 without leaking 60° (GT-01)", async () => {
    const res = await provider.diagnose({
      questionId: q1.id,
      question: q1,
      submittedAnswer: "90°",
      attemptNumber: 1,
    });

    expect(res.status).toBe("ok");
    expect(res.source).toBe("structured_rule");
    expect(res.revealsAnswer).toBe(false);
    expect(res.explanation).toContain("4");
    expect(res.explanation).toContain("360°");
    expect(res.followUpPrompts.length).toBeGreaterThanOrEqual(2);
    expect(res.followUpPrompts.length).toBeLessThanOrEqual(3);
    expect(
      containsAnswerLeak(`${res.explanation} ${res.correctiveNudge}`, q1)
    ).toBe(false);
  });

  it("diagnoses Q2 'A' as reversed central-angle/chord relationship without leaking C (GT-03)", async () => {
    const res = await provider.diagnose({
      questionId: q2.id,
      question: q2,
      submittedAnswer: "A",
      attemptNumber: 1,
    });

    expect(res.status).toBe("ok");
    expect(res.revealsAnswer).toBe(false);
    expect(res.explanation.toLowerCase()).toContain("reverses");
    expect(
      containsAnswerLeak(`${res.explanation} ${res.correctiveNudge}`, q2)
    ).toBe(false);
  });

  it("returns visual SVG aid for Q1 and Q2 visual_explanation follow-ups", async () => {
    const q1FollowUp = await provider.followUp({
      question: q1,
      submittedAnswer: "90°",
      attemptNumber: 1,
      previousDiagnosis: {
        misconceptionTitle: "Central angle divisor mismatch",
        explanation: "Check the divisor.",
      },
      prompt: {
        id: "fu-visual",
        label: "Can you show me a visual explanation?",
        intent: "visual_explanation",
      },
    });
    expect(q1FollowUp.visualAid?.svgMarkupId).toBe("hexagon-sectors");

    const q2FollowUp = await provider.followUp({
      question: q2,
      submittedAnswer: "A",
      attemptNumber: 1,
      previousDiagnosis: {
        misconceptionTitle: "Reversed relationship",
        explanation: "Check the angle direction.",
      },
      prompt: {
        id: "fu-visual",
        label: "Can you show me a visual explanation?",
        intent: "visual_explanation",
      },
    });
    expect(q2FollowUp.visualAid?.svgMarkupId).toBe("chord-angle-compare");
  });

  it("diagnoses an unrelated non-Circles question generically (EV-12)", async () => {
    const algebraQ: OpenEndedQuestion = {
      id: "alg-linear-1",
      subject: "Mathematics",
      grade: "Grade 7",
      topic: "Linear Equations",
      type: "open_ended",
      prompt: "Solve for x: 2x + 4 = 12",
      conceptSummary: "Subtract 4 from both sides, then divide by 2.",
      correctAnswer: "4",
      acceptedAnswers: ["4"],
      hints: [],
    };

    const res = await provider.diagnose({
      questionId: algebraQ.id,
      question: algebraQ,
      submittedAnswer: "8",
      attemptNumber: 1,
    });

    expect(res.status).toBe("ok");
    expect(res.explanation.toLowerCase()).not.toContain("hexagon");
    expect(res.explanation.toLowerCase()).not.toContain("circle");
    expect(res.explanation).toContain("8");
    expect(res.followUpPrompts.map((p) => p.label)).toEqual([
      "Explain the concept differently",
      "Give me a simpler example",
    ]);

    const mainWords = [
      res.errorIdentification,
      res.conceptExplanation,
      res.correctiveNudge,
    ]
      .filter(Boolean)
      .join(" ")
      .trim()
      .split(/\s+/).length;
    expect(mainWords).toBeGreaterThanOrEqual(25);
    expect(mainWords).toBeLessThanOrEqual(75);
  });
});
