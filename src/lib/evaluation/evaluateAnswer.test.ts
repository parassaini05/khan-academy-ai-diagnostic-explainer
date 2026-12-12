import { describe, expect, it } from "vitest";
import { SAMPLE_QUESTIONS } from "@/data/sampleQuestions";
import {
  QuestionSchema,
  type OpenEndedQuestion,
  type McqQuestion,
} from "@/lib/diagnostic/types";
import {
  evaluateAnswer,
  MAX_OPEN_ENDED_LENGTH,
} from "@/lib/evaluation/evaluateAnswer";
import { NoOpLearnerMemory } from "@/lib/memory/learnerMemoryPort";

describe("Phase 2 — QuestionSchema & sampleQuestions", () => {
  it("validates all seed questions against QuestionSchema", () => {
    for (const q of SAMPLE_QUESTIONS) {
      expect(() => QuestionSchema.parse(q)).not.toThrow();
    }
    expect(SAMPLE_QUESTIONS.length).toBeGreaterThanOrEqual(5);
  });

  it("supports unrelated non-Circles questions with zero schema changes", () => {
    const algebraQuestion: OpenEndedQuestion = {
      id: "alg-linear-1",
      subject: "Mathematics",
      grade: "Grade 7",
      topic: "Linear Equations",
      course: "Class 7 Math",
      unit: "Simple Equations",
      type: "open_ended",
      prompt: "Solve for x: 2x + 4 = 12",
      conceptSummary: "Subtract 4 from both sides, then divide by 2.",
      correctAnswer: "4",
      acceptedAnswers: ["4", "x=4", "x = 4"],
      hints: [
        {
          id: "h1",
          label: "Hint 1",
          content: "Isolate the 2x term first by subtracting 4 from both sides.",
        },
      ],
    };

    expect(QuestionSchema.safeParse(algebraQuestion).success).toBe(true);
    expect(evaluateAnswer(algebraQuestion, "4").isCorrect).toBe(true);
    expect(evaluateAnswer(algebraQuestion, "x = 4").isCorrect).toBe(true);
    expect(evaluateAnswer(algebraQuestion, "8").isCorrect).toBe(false);
  });
});

describe("Phase 2 — evaluateAnswer (Q1 open-ended)", () => {
  const q1 = SAMPLE_QUESTIONS[0] as OpenEndedQuestion;

  it.each(["60", "60°", " 60 deg ", "60.0", "60 degrees", "060"])(
    "marks %j as correct",
    (input) => {
      const result = evaluateAnswer(q1, input);
      expect(result.isEmpty).toBe(false);
      expect(result.isCorrect).toBe(true);
    }
  );

  it.each(["90°", "90", "45", "120", "0", "-60", "abc", "360/6"])(
    "marks %j as incorrect without throwing",
    (input) => {
      const result = evaluateAnswer(q1, input);
      expect(result.isEmpty).toBe(false);
      expect(result.isCorrect).toBe(false);
    }
  );

  it.each(["", "   ", "\t\n"])("flags empty input %j as isEmpty", (input) => {
    const result = evaluateAnswer(q1, input);
    expect(result.isEmpty).toBe(true);
    expect(result.isCorrect).toBe(false);
  });

  it("caps oversized input safely", () => {
    const longInput = "9".repeat(MAX_OPEN_ENDED_LENGTH + 500);
    const result = evaluateAnswer(q1, longInput);
    expect(result.isEmpty).toBe(false);
    expect(result.isCorrect).toBe(false);
    expect(result.normalizedInput.length).toBeLessThanOrEqual(
      MAX_OPEN_ENDED_LENGTH
    );
  });
});

describe("Phase 2 — evaluateAnswer (Q2 MCQ)", () => {
  const q2 = SAMPLE_QUESTIONS[1] as McqQuestion;

  it("marks correct option C (case-insensitive) as correct", () => {
    expect(evaluateAnswer(q2, "C").isCorrect).toBe(true);
    expect(evaluateAnswer(q2, " c ").isCorrect).toBe(true);
  });

  it("marks incorrect options A and B as incorrect", () => {
    expect(evaluateAnswer(q2, "A").isCorrect).toBe(false);
    expect(evaluateAnswer(q2, "B").isCorrect).toBe(false);
  });

  it("flags empty selection as isEmpty", () => {
    const result = evaluateAnswer(q2, "");
    expect(result.isEmpty).toBe(true);
    expect(result.isCorrect).toBe(false);
  });
});

describe("Phase 2 — NoOpLearnerMemory (V2 seam)", () => {
  it("resolves cleanly with no persistence", async () => {
    const memory = new NoOpLearnerMemory();
    await expect(
      memory.recordMisconception({
        learnerId: "anon",
        questionId: "q1",
        topic: "Circles",
        misconceptionTag: "wrong_divisor",
        timestamp: new Date().toISOString(),
      })
    ).resolves.toBeUndefined();
    await expect(memory.getPatternAlert("Circles")).resolves.toBeNull();
  });
});
