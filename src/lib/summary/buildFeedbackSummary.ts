import type {
  ErrorCategory,
  MasteryLevel,
  Question,
} from "@/lib/diagnostic/types";
import type { MisconceptionGroup } from "@/lib/memory/localStorageLearnerMemory";

export interface FeedbackSummaryInput {
  questions: Question[];
  attemptsByQuestion: Record<string, number>;
  masteryByQuestion: Record<string, MasteryLevel>;
  aiAssistedQuestionIds: Record<string, boolean>;
  misconceptionGroups: MisconceptionGroup[];
}

export interface PerformanceBreakdown {
  totalQuestions: number;
  attemptedCount: number;
  notAttemptedCount: number;
  completedCorrectlyCount: number;
  unsolvedAttemptedCount: number;
  solvedIndependentlyCount: number;
  solvedWithAiCount: number;
  totalWrongAttempts: number;
  isSessionComplete: boolean;
  isAllSolved: boolean;
  masteryNote: string;
}

export interface StrengthItem {
  concept: string;
  subject: string;
  topic: string;
  independentCount: number;
  assistedCount: number;
  summary: string;
}

export interface ConceptToStrengthen {
  concept: string;
  subject: string;
  topic: string;
  explanation: string;
  wrongAttempts: number;
  affectedQuestionIds: string[];
  hasUnsolved: boolean;
  videoUrl?: string;
  videoTitle?: string;
}

export interface IdentifiedMisconception {
  topic: string;
  concept?: string;
  label: string;
  errorCategory?: ErrorCategory;
  count: number;
  certainty: "confirmed" | "possible";
  isRecurringPattern: boolean;
  evidenceNote: string;
}

export interface RecommendedVideo {
  url: string;
  title: string;
  concept: string;
}

export interface FeedbackSummaryReport {
  performance: PerformanceBreakdown;
  strengths: {
    items: StrengthItem[];
    emptyReason: string | null;
  };
  conceptsToStrengthen: {
    items: ConceptToStrengthen[];
    emptyReason: string | null;
  };
  misconceptions: {
    items: IdentifiedMisconception[];
    emptyReason: string | null;
    insufficientEvidenceNote: string | null;
  };
  recommendation: {
    nextStep: string;
    recommendedVideos: RecommendedVideo[];
  };
}

function isQuestionSolved(level: MasteryLevel | undefined): boolean {
  return level === "proficient" || level === "familiar";
}

function formatQuestionCount(n: number): string {
  return `${n} ${n === 1 ? "question" : "questions"}`;
}

/**
 * Pure, domain-agnostic summary builder backed strictly by actual session
 * attempts, mastery outcomes, AI-assistance records, and diagnostic events.
 */
export function buildFeedbackSummary(
  input: FeedbackSummaryInput
): FeedbackSummaryReport {
  const {
    questions,
    attemptsByQuestion,
    masteryByQuestion,
    aiAssistedQuestionIds,
    misconceptionGroups,
  } = input;

  const totalQuestions = questions.length;
  let attemptedCount = 0;
  let completedCorrectlyCount = 0;
  let solvedIndependentlyCount = 0;
  let solvedWithAiCount = 0;
  let totalWrongAttempts = 0;

  const strengthMap = new Map<
    string,
    {
      concept: string;
      subject: string;
      topic: string;
      independentCount: number;
      assistedCount: number;
    }
  >();

  const weakenMap = new Map<
    string,
    {
      concept: string;
      subject: string;
      topic: string;
      explanation: string;
      wrongAttempts: number;
      affectedQuestionIds: string[];
      hasUnsolved: boolean;
    }
  >();

  const gapQuestionIdSet = new Set<string>();

  for (const q of questions) {
    const attempts = attemptsByQuestion[q.id] ?? 0;
    const mastery = masteryByQuestion[q.id];
    const solved = isQuestionSolved(mastery);
    const usedAi = Boolean(aiAssistedQuestionIds[q.id]);
    const concept = (q.skill ?? q.topic).trim();
    const conceptKey = `${q.subject.toLowerCase()}::${concept.toLowerCase()}`;

    if (attempts > 0) {
      attemptedCount += 1;
    }

    const wrongOnQuestion = solved ? Math.max(0, attempts - 1) : attempts;
    totalWrongAttempts += wrongOnQuestion;

    if (solved) {
      completedCorrectlyCount += 1;
      if (usedAi) {
        solvedWithAiCount += 1;
      } else {
        solvedIndependentlyCount += 1;
      }

      const existingStrength = strengthMap.get(conceptKey);
      if (existingStrength) {
        if (usedAi) existingStrength.assistedCount += 1;
        else existingStrength.independentCount += 1;
      } else {
        strengthMap.set(conceptKey, {
          concept,
          subject: q.subject,
          topic: q.topic,
          independentCount: usedAi ? 0 : 1,
          assistedCount: usedAi ? 1 : 0,
        });
      }
    }

    // Track difficulty whenever the student got a question wrong or used AI guidance.
    const hadDifficulty =
      (attempts > 0 && !solved) || wrongOnQuestion > 0 || usedAi;

    if (hadDifficulty) {
      gapQuestionIdSet.add(q.id);
      const existingWeak = weakenMap.get(conceptKey);
      if (existingWeak) {
        existingWeak.wrongAttempts += Math.max(1, wrongOnQuestion);
        existingWeak.affectedQuestionIds.push(q.id);
        existingWeak.hasUnsolved = existingWeak.hasUnsolved || !solved;
      } else {
        weakenMap.set(conceptKey, {
          concept,
          subject: q.subject,
          topic: q.topic,
          explanation: q.conceptSummary,
          wrongAttempts: Math.max(1, wrongOnQuestion),
          affectedQuestionIds: [q.id],
          hasUnsolved: !solved,
        });
      }
    }
  }

  const notAttemptedCount = totalQuestions - attemptedCount;
  const unsolvedAttemptedCount = attemptedCount - completedCorrectlyCount;
  const isSessionComplete = totalQuestions > 0 && attemptedCount === totalQuestions;
  const isAllSolved =
    totalQuestions > 0 && completedCorrectlyCount === totalQuestions;

  const masteryNote =
    attemptedCount === 0
      ? "No questions have been attempted yet."
      : !isSessionComplete
        ? `Session in progress: ${attemptedCount} of ${totalQuestions} attempted (${notAttemptedCount} remaining).`
        : isAllSolved && solvedIndependentlyCount === totalQuestions
          ? "You answered every question correctly on your own in this session. Long-term mastery is confirmed by revisiting these concepts across mixed practice later."
          : isAllSolved
            ? "You completed all questions in this set. Because some required extra attempts or AI guidance, revisiting those concepts independently will strengthen retention."
            : `You completed ${completedCorrectlyCount} of ${attemptedCount} attempted questions correctly; ${unsolvedAttemptedCount} ${unsolvedAttemptedCount === 1 ? "remains" : "remain"} unsolved.`;

  // 2. What You Did Well
  const strengthItems: StrengthItem[] = Array.from(strengthMap.values())
    .sort(
      (a, b) =>
        b.independentCount - a.independentCount ||
        b.assistedCount - a.assistedCount
    )
    .map((item) => {
      const parts: string[] = [];
      if (item.independentCount > 0) {
        parts.push(
          `solved ${formatQuestionCount(item.independentCount)} independently`
        );
      }
      if (item.assistedCount > 0) {
        parts.push(
          `completed ${formatQuestionCount(item.assistedCount)} after guidance`
        );
      }
      return {
        ...item,
        summary: `You ${parts.join(" and ")} in this area.`,
      };
    });

  const strengthsEmptyReason =
    strengthItems.length === 0
      ? attemptedCount === 0
        ? "Not enough session data yet — attempt and solve questions to identify your strengths."
        : "No questions have been solved correctly yet, so there is insufficient evidence to confirm strengths."
      : null;

  // 3. Concepts to Strengthen (prioritized by unsolved status & observed mistakes)
  const weakItems: ConceptToStrengthen[] = Array.from(weakenMap.values())
    .sort(
      (a, b) =>
        Number(b.hasUnsolved) - Number(a.hasUnsolved) ||
        b.wrongAttempts - a.wrongAttempts
    )
    .map((item) => {
      const matchedQuestion = questions.find(
        (q) =>
          item.affectedQuestionIds.includes(q.id) &&
          Boolean(q.remediationVideoUrl ?? q.videoUrl)
      );
      return {
        ...item,
        videoUrl:
          matchedQuestion?.remediationVideoUrl ?? matchedQuestion?.videoUrl,
        videoTitle:
          matchedQuestion?.remediationVideoTitle ?? matchedQuestion?.videoTitle,
      };
    });

  const weakEmptyReason =
    weakItems.length === 0
      ? attemptedCount === 0
        ? "Attempt questions first to see which concepts need extra focus."
        : "No mistakes were recorded on the questions you attempted so far."
      : null;

  // 4. Misconceptions Identified (strictly from recorded diagnostic evidence)
  const misconceptionItems: IdentifiedMisconception[] = misconceptionGroups.map(
    (g) => {
      const isRecurring = g.count >= 2;
      const certainty: "confirmed" | "possible" =
        g.confirmed || isRecurring ? "confirmed" : "possible";

      const evidenceNote = isRecurring
        ? `Observed ${g.count} times across your attempts (recurring pattern).`
        : certainty === "confirmed"
          ? "Observed once during this session (not a recurring pattern)."
          : "Possible interpretation observed once — not enough evidence yet to treat as a recurring pattern.";

      return {
        topic: g.topic,
        concept: g.skill,
        label: g.misconceptionTag,
        errorCategory: g.errorCategory,
        count: g.count,
        certainty,
        isRecurringPattern: isRecurring,
        evidenceNote,
      };
    }
  );

  const hasUnexplainedMistakes =
    totalWrongAttempts > 0 && misconceptionItems.length === 0;

  const misconceptionsEmptyReason =
    misconceptionItems.length === 0
      ? attemptedCount === 0
        ? "Insufficient data — no questions have been attempted yet."
        : totalWrongAttempts === 0
          ? "No mistakes or misconceptions were observed in this session."
          : null
      : null;

  const insufficientEvidenceNote = hasUnexplainedMistakes
    ? "Mistakes were recorded without detailed AI diagnostic evidence (for example, if AI explanations were unavailable), so there is insufficient data to confirm a specific misconception."
    : misconceptionItems.length === 1 && misconceptionItems[0].count === 1
      ? "Only one error was observed so far — this is treated as a single observation rather than an established pattern."
      : null;

  // 5. Recommended Next Step + Concept Video links (deduplicated per video URL across weak concepts)
  const topWeak = weakItems[0];
  const recommendedVideos: RecommendedVideo[] = [];
  const seenVideoUrls = new Set<string>();

  for (const item of weakItems) {
    if (item.videoUrl && !seenVideoUrls.has(item.videoUrl)) {
      seenVideoUrls.add(item.videoUrl);
      recommendedVideos.push({
        url: item.videoUrl,
        title: item.videoTitle ?? `Watch video on ${item.concept}`,
        concept: item.concept,
      });
    }
  }

  let nextStep: string;

  if (attemptedCount === 0) {
    nextStep =
      "Begin with the first question to gather performance evidence and personalised feedback.";
  } else if (topWeak) {
    nextStep =
      recommendedVideos.length > 0
        ? `Review ${weakItems.length === 1 ? `"${topWeak.concept}"` : "the highlighted concepts above"} by watching the matched concept ${recommendedVideos.length === 1 ? "video" : "videos"} below before attempting similar problems.`
        : `Review the concept explanation for "${topWeak.concept}" before attempting similar problems.`;
  } else if (!isSessionComplete) {
    nextStep = `Continue practising the remaining ${formatQuestionCount(notAttemptedCount)} to complete this session.`;
  } else {
    nextStep =
      "All attempted questions were solved cleanly without errors. Try another topic or a mixed-skill check later to confirm long-term retention.";
  }

  return {
    performance: {
      totalQuestions,
      attemptedCount,
      notAttemptedCount,
      completedCorrectlyCount,
      unsolvedAttemptedCount,
      solvedIndependentlyCount,
      solvedWithAiCount,
      totalWrongAttempts,
      isSessionComplete,
      isAllSolved,
      masteryNote,
    },
    strengths: {
      items: strengthItems,
      emptyReason: strengthsEmptyReason,
    },
    conceptsToStrengthen: {
      items: weakItems,
      emptyReason: weakEmptyReason,
    },
    misconceptions: {
      items: misconceptionItems,
      emptyReason: misconceptionsEmptyReason,
      insufficientEvidenceNote,
    },
    recommendation: {
      nextStep,
      recommendedVideos,
    },
  };
}
