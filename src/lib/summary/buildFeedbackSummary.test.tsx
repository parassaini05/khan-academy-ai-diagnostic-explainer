import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { FeedbackSummaryPanel } from "@/components/diagnostic/FeedbackSummaryPanel";
import type { Question } from "@/lib/diagnostic/types";
import type { MisconceptionGroup } from "@/lib/memory/localStorageLearnerMemory";
import { buildFeedbackSummary } from "@/lib/summary/buildFeedbackSummary";

/**
 * Domain-agnostic fixture mixing Biology (MCQ), Physics (numerical/open-ended),
 * and History (open-ended) to guarantee zero hardcoded math/circles coupling.
 */
const MULTI_SUBJECT_QUESTIONS: Question[] = [
  {
    id: "bio-cell-1",
    subject: "Biology",
    grade: "Grade 8",
    topic: "Cell Biology",
    skill: "Mitochondria function",
    type: "mcq",
    prompt: "Which organelle produces most of the cell's ATP energy?",
    conceptSummary:
      "Mitochondria carry out cellular respiration to convert nutrients into usable ATP energy.",
    options: [
      { id: "A", label: "Ribosome" },
      { id: "B", label: "Mitochondrion" },
      { id: "C", label: "Golgi body" },
    ],
    correctOptionId: "B",
    hints: [],
  },
  {
    id: "phys-speed-1",
    subject: "Physics",
    grade: "Grade 9",
    topic: "Motion",
    skill: "Average speed calculation",
    type: "open_ended",
    prompt: "A cyclist travels 120 m in 15 s. What is the average speed in m/s?",
    conceptSummary: "Average speed equals total distance divided by total time.",
    correctAnswer: "8",
    acceptedAnswers: ["8", "8 m/s"],
    hints: [],
    videoUrl: "https://www.khanacademy.org/science/physics/one-dimensional-motion",
    videoTitle: "Watch: Average Speed",
  },
  {
    id: "phys-speed-2",
    subject: "Physics",
    grade: "Grade 9",
    topic: "Motion",
    skill: "Average speed calculation",
    type: "open_ended",
    prompt: "A runner covers 100 m in 20 s. What is the average speed in m/s?",
    conceptSummary: "Average speed equals total distance divided by total time.",
    correctAnswer: "5",
    acceptedAnswers: ["5", "5 m/s"],
    hints: [],
  },
  {
    id: "hist-const-1",
    subject: "History",
    grade: "Grade 8",
    topic: "Modern History",
    skill: "Chronology of events",
    type: "mcq",
    prompt: "Which event occurred first?",
    conceptSummary: "Order historical events chronologically using their recorded dates.",
    options: [
      { id: "A", label: "Event X (1919)" },
      { id: "B", label: "Event Y (1947)" },
    ],
    correctOptionId: "A",
    hints: [],
  },
];

describe("buildFeedbackSummary — all 7 required scenarios", () => {
  it("1. All questions solved independently (no mistakes, no mastery conflation)", () => {
    const report = buildFeedbackSummary({
      questions: MULTI_SUBJECT_QUESTIONS,
      attemptsByQuestion: {
        "bio-cell-1": 1,
        "phys-speed-1": 1,
        "phys-speed-2": 1,
        "hist-const-1": 1,
      },
      masteryByQuestion: {
        "bio-cell-1": "proficient",
        "phys-speed-1": "proficient",
        "phys-speed-2": "proficient",
        "hist-const-1": "proficient",
      },
      aiAssistedQuestionIds: {},
      misconceptionGroups: [],
    });

    expect(report.performance.attemptedCount).toBe(4);
    expect(report.performance.completedCorrectlyCount).toBe(4);
    expect(report.performance.solvedIndependentlyCount).toBe(4);
    expect(report.performance.solvedWithAiCount).toBe(0);
    expect(report.performance.isSessionComplete).toBe(true);
    expect(report.performance.masteryNote).toMatch(/long-term mastery/i);
    expect(report.strengths.items).toHaveLength(3);
    expect(report.conceptsToStrengthen.items).toHaveLength(0);
    expect(report.misconceptions.items).toHaveLength(0);
    expect(report.recommendation.recommendedVideos).toEqual([]);
  });

  it("2. Mixture of independently and AI-assisted questions reconciles without double-counting", () => {
    const report = buildFeedbackSummary({
      questions: MULTI_SUBJECT_QUESTIONS,
      attemptsByQuestion: {
        "bio-cell-1": 1,
        "phys-speed-1": 2,
        "phys-speed-2": 1,
        "hist-const-1": 2,
      },
      masteryByQuestion: {
        "bio-cell-1": "proficient",
        "phys-speed-1": "familiar",
        "phys-speed-2": "proficient",
        "hist-const-1": "familiar",
      },
      aiAssistedQuestionIds: {
        "phys-speed-1": true,
        "hist-const-1": true,
      },
      misconceptionGroups: [
        {
          topic: "Motion",
          skill: "Average speed calculation",
          misconceptionTag: "Multiplying distance by time instead of dividing",
          questionIds: ["phys-speed-1"],
          count: 1,
          confirmed: false,
          isRecurringPattern: false,
          lastSeen: "2026-12-12T00:00:00Z",
        },
      ],
    });

    const p = report.performance;
    expect(p.solvedIndependentlyCount).toBe(2);
    expect(p.solvedWithAiCount).toBe(2);
    expect(p.solvedIndependentlyCount + p.solvedWithAiCount).toBe(
      p.completedCorrectlyCount
    );
    expect(p.completedCorrectlyCount).toBe(4);
    // Single observation must NOT be labeled a recurring pattern
    expect(report.misconceptions.items[0].isRecurringPattern).toBe(false);
    expect(report.misconceptions.items[0].certainty).toBe("possible");
    expect(report.recommendation.recommendedVideos).toEqual([
      {
        url: "https://www.khanacademy.org/science/physics/one-dimensional-motion",
        title: "Watch: Average Speed",
        concept: "Average speed calculation",
      },
    ]);
  });

  it("3. Multiple mistakes linked to the same misconception group cleanly as a confirmed recurring pattern", () => {
    const groups: MisconceptionGroup[] = [
      {
        topic: "Motion",
        skill: "Average speed calculation",
        misconceptionTag: "Multiplying distance by time instead of dividing",
        questionIds: ["phys-speed-1", "phys-speed-2"],
        count: 2,
        confirmed: true,
        isRecurringPattern: true,
        lastSeen: "2026-12-12T00:00:00Z",
      },
    ];

    const report = buildFeedbackSummary({
      questions: MULTI_SUBJECT_QUESTIONS,
      attemptsByQuestion: {
        "bio-cell-1": 1,
        "phys-speed-1": 2,
        "phys-speed-2": 2,
        "hist-const-1": 1,
      },
      masteryByQuestion: {
        "bio-cell-1": "proficient",
        "phys-speed-1": "familiar",
        "phys-speed-2": "familiar",
        "hist-const-1": "proficient",
      },
      aiAssistedQuestionIds: {
        "phys-speed-1": true,
        "phys-speed-2": true,
      },
      misconceptionGroups: groups,
    });

    expect(report.misconceptions.items).toHaveLength(1);
    expect(report.misconceptions.items[0].count).toBe(2);
    expect(report.misconceptions.items[0].isRecurringPattern).toBe(true);
    expect(report.misconceptions.items[0].certainty).toBe("confirmed");
    expect(report.conceptsToStrengthen.items[0].concept).toBe(
      "Average speed calculation"
    );
    expect(report.conceptsToStrengthen.items[0].wrongAttempts).toBe(2);
  });

  it("4. Different mistakes across different concepts prioritize unsolved gaps first", () => {
    const report = buildFeedbackSummary({
      questions: MULTI_SUBJECT_QUESTIONS,
      attemptsByQuestion: {
        "bio-cell-1": 2,
        "phys-speed-1": 1, // wrong and unsolved
        "phys-speed-2": 1,
        "hist-const-1": 1,
      },
      masteryByQuestion: {
        "bio-cell-1": "familiar",
        "phys-speed-1": "attempted",
        "phys-speed-2": "proficient",
        "hist-const-1": "proficient",
      },
      aiAssistedQuestionIds: {
        "bio-cell-1": true,
        "phys-speed-1": true,
      },
      misconceptionGroups: [
        {
          topic: "Cell Biology",
          skill: "Mitochondria function",
          misconceptionTag: "Confusing protein synthesis with ATP production",
          questionIds: ["bio-cell-1"],
          count: 1,
          confirmed: true,
          isRecurringPattern: false,
          lastSeen: "2026-12-12T00:00:00Z",
        },
        {
          topic: "Motion",
          skill: "Average speed calculation",
          misconceptionTag: "Dividing time by distance instead of distance by time",
          questionIds: ["phys-speed-1"],
          count: 1,
          confirmed: false,
          isRecurringPattern: false,
          lastSeen: "2026-12-12T00:00:00Z",
        },
      ],
    });

    expect(report.conceptsToStrengthen.items).toHaveLength(2);
    // Unsolved concept must be prioritized first
    expect(report.conceptsToStrengthen.items[0].concept).toBe(
      "Average speed calculation"
    );
    expect(report.conceptsToStrengthen.items[0].hasUnsolved).toBe(true);
    expect(report.recommendation.recommendedVideos[0]?.concept).toBe(
      "Average speed calculation"
    );
  });

  it("5. No mistakes leaves weak concepts and misconceptions cleanly empty", () => {
    const report = buildFeedbackSummary({
      questions: MULTI_SUBJECT_QUESTIONS.slice(0, 2),
      attemptsByQuestion: { "bio-cell-1": 1, "phys-speed-1": 1 },
      masteryByQuestion: {
        "bio-cell-1": "proficient",
        "phys-speed-1": "proficient",
      },
      aiAssistedQuestionIds: {},
      misconceptionGroups: [],
    });

    expect(report.conceptsToStrengthen.items).toHaveLength(0);
    expect(report.conceptsToStrengthen.emptyReason).toMatch(/no mistakes/i);
    expect(report.misconceptions.emptyReason).toMatch(/no mistakes/i);
  });

  it("6. Incomplete session accurately reconciles attempted, unsolved, and unattempted counts", () => {
    const report = buildFeedbackSummary({
      questions: MULTI_SUBJECT_QUESTIONS,
      attemptsByQuestion: { "bio-cell-1": 1, "phys-speed-1": 1 },
      masteryByQuestion: {
        "bio-cell-1": "proficient",
        "phys-speed-1": "attempted",
      },
      aiAssistedQuestionIds: {},
      misconceptionGroups: [],
    });

    const p = report.performance;
    expect(p.attemptedCount).toBe(2);
    expect(p.notAttemptedCount).toBe(2);
    expect(p.completedCorrectlyCount).toBe(1);
    expect(p.unsolvedAttemptedCount).toBe(1);
    expect(p.completedCorrectlyCount + p.unsolvedAttemptedCount).toBe(
      p.attemptedCount
    );
    expect(p.attemptedCount + p.notAttemptedCount).toBe(p.totalQuestions);
    expect(p.isSessionComplete).toBe(false);
  });

  it("7. Insufficient data to identify a misconception explicitly states so", () => {
    // Case A: zero attempts
    const emptyReport = buildFeedbackSummary({
      questions: MULTI_SUBJECT_QUESTIONS,
      attemptsByQuestion: {},
      masteryByQuestion: {},
      aiAssistedQuestionIds: {},
      misconceptionGroups: [],
    });
    expect(emptyReport.strengths.emptyReason).toMatch(/not enough/i);
    expect(emptyReport.misconceptions.emptyReason).toMatch(/insufficient data/i);

    // Case B: wrong attempt recorded without diagnostic breakdown (e.g. AI fallback)
    const fallbackMistakeReport = buildFeedbackSummary({
      questions: MULTI_SUBJECT_QUESTIONS,
      attemptsByQuestion: { "phys-speed-1": 1 },
      masteryByQuestion: { "phys-speed-1": "attempted" },
      aiAssistedQuestionIds: {},
      misconceptionGroups: [],
    });
    expect(fallbackMistakeReport.misconceptions.insufficientEvidenceNote).toMatch(
      /insufficient data/i
    );
  });
});

describe("FeedbackSummaryPanel UI integration", () => {
  it("renders all 5 sections and links directly to the weak concept video", () => {
    render(
      <FeedbackSummaryPanel
        questions={MULTI_SUBJECT_QUESTIONS}
        attemptsByQuestion={{
          "bio-cell-1": 1,
          "phys-speed-1": 2,
          "phys-speed-2": 1,
          "hist-const-1": 1,
        }}
        masteryByQuestion={{
          "bio-cell-1": "proficient",
          "phys-speed-1": "familiar",
          "phys-speed-2": "proficient",
          "hist-const-1": "proficient",
        }}
        aiAssistedQuestionIds={{ "phys-speed-1": true }}
        groups={[
          {
            topic: "Motion",
            skill: "Average speed calculation",
            misconceptionTag: "Multiplying distance by time instead of dividing",
            questionIds: ["phys-speed-1"],
            count: 1,
            confirmed: false,
            isRecurringPattern: false,
            lastSeen: "2026-12-12T00:00:00Z",
          },
        ]}
        onClose={vi.fn()}
        onResetMemory={vi.fn()}
      />
    );

    expect(screen.getByText(/1\. overall performance/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. what you did well/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. concepts to strengthen/i)).toBeInTheDocument();
    expect(screen.getByText(/4\. misconceptions identified/i)).toBeInTheDocument();
    expect(screen.getByText(/5\. recommended next step/i)).toBeInTheDocument();
    expect(screen.getByText("Possible interpretation")).toBeInTheDocument();
    expect(screen.getByText("One-time observation")).toBeInTheDocument();

    const videoLink = screen.getByRole("link", {
      name: /watch video: average speed calculation/i,
    });
    expect(videoLink).toHaveAttribute(
      "href",
      "https://www.khanacademy.org/science/physics/one-dimensional-motion"
    );
    expect(
      screen.queryByRole("button", { name: /start targeted practice/i })
    ).not.toBeInTheDocument();
  });
});
