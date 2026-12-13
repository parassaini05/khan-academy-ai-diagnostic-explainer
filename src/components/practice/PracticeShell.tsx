"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, LifeBuoy, PanelLeft, Sparkles } from "lucide-react";
import { ActionBar } from "@/components/practice/ActionBar";
import { LessonSidebar } from "@/components/practice/LessonSidebar";
import {
  QuestionCard,
  type QuestionFeedbackState,
} from "@/components/practice/QuestionCard";
import { ResourcePanel } from "@/components/practice/ResourcePanel";
import { TroubleReportModal } from "@/components/practice/TroubleReportModal";
import { UnitOverviewCard } from "@/components/practice/UnitOverviewCard";
import { DiagnosticCard } from "@/components/diagnostic/DiagnosticCard";
import { DiagnosticFallback } from "@/components/diagnostic/DiagnosticFallback";
import { DiagnosticSkeleton } from "@/components/diagnostic/DiagnosticSkeleton";
import { FeedbackSummaryPanel } from "@/components/diagnostic/FeedbackSummaryPanel";
import type { FollowUpThreadItem } from "@/components/diagnostic/FollowUpThread";
import { requestDiagnosis, requestFollowUp } from "@/lib/diagnostic/client";
import type {
  DiagnosticFallbackResult,
  DiagnosticResponse,
  FollowUpPrompt,
  MasteryLevel,
  Question,
  SimulationMode,
} from "@/lib/diagnostic/types";
import { evaluateAnswer } from "@/lib/evaluation/evaluateAnswer";
import {
  defaultLearnerMemory,
  type LearnerMemoryPort,
  type PatternAlert,
} from "@/lib/memory/learnerMemoryPort";
import { LocalStorageLearnerMemory } from "@/lib/memory/localStorageLearnerMemory";

const LEARNER_HOME_URL =
  "https://www.khanacademy.org/profile/me/courses?learn=1";
const SESSION_STORAGE_KEY = "ka-diagnostic-session-v1";

export type PracticeUiState =
  | "idle"
  | "evaluating"
  | "correct"
  | "diagnosing"
  | "diagnostic_ready"
  | "follow_up_loading"
  | "fallback_active";

interface PracticeShellProps {
  questions: Question[];
  learnerMemory?: LearnerMemoryPort;
  enableV2MemoryByDefault?: boolean;
  initialSimulationMode?: SimulationMode;
  initialViewMode?: "overview" | "practice";
}

export function PracticeShell({
  questions,
  learnerMemory,
  enableV2MemoryByDefault = false,
  initialSimulationMode = "none",
  initialViewMode = "practice",
}: PracticeShellProps) {
  const [viewMode, setViewMode] = useState<"overview" | "practice">(
    initialViewMode
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [uiState, setUiState] = useState<PracticeUiState>("idle");
  const [validationMessage, setValidationMessage] = useState<string | null>(
    null
  );
  const [attemptsByQuestion, setAttemptsByQuestion] = useState<
    Record<string, number>
  >({});
  const [masteryByQuestion, setMasteryByQuestion] = useState<
    Record<string, MasteryLevel>
  >({});
  const [lockedQuestions, setLockedQuestions] = useState<
    Record<
      string,
      {
        answer: string;
        outcome: "correct" | "incorrect";
        diagnostic: DiagnosticResponse | null;
        followUpItems: FollowUpThreadItem[];
      }
    >
  >({});
  const [hintsOpen, setHintsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [troubleModalOpen, setTroubleModalOpen] = useState(false);
  const [aiAssistedQuestionIds, setAiAssistedQuestionIds] = useState<
    Record<string, true>
  >({});
  const simulationMode: SimulationMode = initialSimulationMode;
  const [diagnostic, setDiagnostic] = useState<DiagnosticResponse | null>(null);
  const [fallback, setFallback] = useState<DiagnosticFallbackResult | null>(
    null
  );
  const [followUpItems, setFollowUpItems] = useState<FollowUpThreadItem[]>([]);
  const [loadingPromptId, setLoadingPromptId] = useState<string | null>(null);
  const [v2Enabled, setV2Enabled] = useState(enableV2MemoryByDefault);
  const [patternAlert, setPatternAlert] = useState<PatternAlert | null>(null);
  const [dismissedAlertId, setDismissedAlertId] = useState<string | null>(null);
  const [memoryGroups, setMemoryGroups] = useState<
    ReturnType<LocalStorageLearnerMemory["getGroupedSummary"]>
  >([]);

  const v2MemoryRef = useRef<LocalStorageLearnerMemory | null>(null);
  const activeMemory: LearnerMemoryPort =
    learnerMemory ??
    (v2Enabled
      ? (v2MemoryRef.current ??= new LocalStorageLearnerMemory())
      : defaultLearnerMemory);

  const abortRef = useRef<AbortController | null>(null);
  const followUpAbortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hydratedRef = useRef(false);

  const activeQuestion = questions[activeIndex] ?? questions[0];
  const lockedRecord = lockedQuestions[activeQuestion.id] ?? null;
  const isQuestionLocked = lockedRecord !== null;
  const isCorrectLocked = lockedRecord?.outcome === "correct";
  const isIncorrectLocked = lockedRecord?.outcome === "incorrect";
  const attemptNumber = attemptsByQuestion[activeQuestion.id] ?? 0;
  const masteryLevel = masteryByQuestion[activeQuestion.id] ?? "not_started";

  function cancelPendingRequest() {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (followUpAbortRef.current) {
      followUpAbortRef.current.abort();
      followUpAbortRef.current = null;
    }
    setLoadingPromptId(null);
  }

  useEffect(() => {
    return () => cancelPendingRequest();
  }, []);

  // Restore full practice session + memory on refresh so answers, feedback,
  // mastery dots, and AI Feedback Summary stay in sync until "Start over".
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as {
          viewMode?: "overview" | "practice";
          activeIndex?: number;
          answer?: string;
          uiState?: PracticeUiState;
          attemptsByQuestion?: Record<string, number>;
          masteryByQuestion?: Record<string, MasteryLevel>;
          lockedQuestions?: typeof lockedQuestions;
          diagnostic?: DiagnosticResponse | null;
          followUpItems?: FollowUpThreadItem[];
          aiAssistedQuestionIds?: Record<string, true>;
        };
        if (saved.viewMode === "overview" || saved.viewMode === "practice") {
          setViewMode(saved.viewMode);
        }
        if (
          typeof saved.activeIndex === "number" &&
          saved.activeIndex >= 0 &&
          saved.activeIndex < questions.length
        ) {
          setActiveIndex(saved.activeIndex);
        }
        if (typeof saved.answer === "string") setAnswer(saved.answer);
        if (
          saved.uiState &&
          saved.uiState !== "evaluating" &&
          saved.uiState !== "diagnosing" &&
          saved.uiState !== "follow_up_loading"
        ) {
          setUiState(saved.uiState);
        }
        if (saved.attemptsByQuestion) {
          setAttemptsByQuestion(saved.attemptsByQuestion);
        }
        if (saved.masteryByQuestion) {
          setMasteryByQuestion(saved.masteryByQuestion);
        }
        if (saved.lockedQuestions) {
          setLockedQuestions(saved.lockedQuestions);
        }
        if (saved.diagnostic !== undefined) {
          setDiagnostic(saved.diagnostic);
        }
        if (Array.isArray(saved.followUpItems)) {
          setFollowUpItems(saved.followUpItems);
        }
        if (saved.aiAssistedQuestionIds) {
          setAiAssistedQuestionIds(saved.aiAssistedQuestionIds);
        }
      }
    } catch {
      // Ignore corrupt or blocked storage cleanly.
    }

    if (v2Enabled || learnerMemory) {
      const mem = v2MemoryRef.current ?? new LocalStorageLearnerMemory();
      v2MemoryRef.current = mem;
      setMemoryGroups(mem.getGroupedSummary());
    }

    hydratedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist session changes to localStorage after initial hydration.
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      const snapshot = {
        viewMode,
        activeIndex,
        answer,
        uiState:
          uiState === "evaluating" ||
          uiState === "diagnosing" ||
          uiState === "follow_up_loading"
            ? "idle"
            : uiState,
        attemptsByQuestion,
        masteryByQuestion,
        lockedQuestions,
        diagnostic,
        followUpItems,
        aiAssistedQuestionIds,
      };
      window.localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(snapshot)
      );
    } catch {
      // Ignore storage quota or privacy-mode errors cleanly.
    }
  }, [
    viewMode,
    activeIndex,
    answer,
    uiState,
    attemptsByQuestion,
    masteryByQuestion,
    lockedQuestions,
    diagnostic,
    followUpItems,
    aiAssistedQuestionIds,
  ]);

  function handleStartOver() {
    cancelPendingRequest();
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
    v2MemoryRef.current?.clear();
    setActiveIndex(0);
    setAnswer("");
    setUiState("idle");
    setValidationMessage(null);
    setAttemptsByQuestion({});
    setMasteryByQuestion({});
    setLockedQuestions({});
    setDiagnostic(null);
    setFallback(null);
    setFollowUpItems([]);
    setAiAssistedQuestionIds({});
    setMemoryGroups([]);
    setPatternAlert(null);
    setDismissedAlertId(null);
    setHintsOpen(false);
    setSummaryOpen(false);
    setViewMode(initialViewMode);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  function resetQuestionState() {
    cancelPendingRequest();
    setAnswer("");
    setUiState("idle");
    setValidationMessage(null);
    setDiagnostic(null);
    setFallback(null);
    setFollowUpItems([]);
  }

  function handleSelectQuestion(index: number) {
    if (index === activeIndex) return;
    cancelPendingRequest();

    // Lock the current question if the learner already submitted an answer on it.
    if (
      !lockedQuestions[activeQuestion.id] &&
      (uiState === "correct" ||
        uiState === "diagnostic_ready" ||
        uiState === "follow_up_loading" ||
        uiState === "fallback_active")
    ) {
      setLockedQuestions((prev) => ({
        ...prev,
        [activeQuestion.id]: {
          answer: answer.trim(),
          outcome: uiState === "correct" ? "correct" : "incorrect",
          diagnostic,
          followUpItems,
        },
      }));
    }

    const targetQuestion = questions[index];
    if (!targetQuestion) return;
    const targetLocked = lockedQuestions[targetQuestion.id];

    setActiveIndex(index);
    setSummaryOpen(false);
    setValidationMessage(null);
    setHintsOpen(false);
    setFallback(null);

    if (targetLocked) {
      setAnswer(targetLocked.answer);
      setDiagnostic(targetLocked.diagnostic);
      setFollowUpItems(targetLocked.followUpItems);
      setUiState(
        targetLocked.outcome === "correct" ? "correct" : "diagnostic_ready"
      );
    } else {
      setAnswer("");
      setDiagnostic(null);
      setFollowUpItems([]);
      setUiState("idle");
    }
  }

  function handleTryAgain() {
    if (isCorrectLocked) return;
    if (isIncorrectLocked) {
      setLockedQuestions((prev) => {
        const next = { ...prev };
        delete next[activeQuestion.id];
        return next;
      });
    }
    resetQuestionState();
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  async function handleCheck() {
    if (
      isQuestionLocked ||
      uiState === "evaluating" ||
      uiState === "diagnosing" ||
      uiState === "correct"
    ) {
      return;
    }

    setValidationMessage(null);
    setUiState("evaluating");

    const evaluation = evaluateAnswer(activeQuestion, answer);

    if (evaluation.isEmpty) {
      setUiState("idle");
      setValidationMessage(
        activeQuestion.type === "mcq"
          ? "Please select an option before checking your answer."
          : "Please enter an answer before checking."
      );
      return;
    }

    const nextAttempt = attemptNumber + 1;
    setAttemptsByQuestion((prev) => ({
      ...prev,
      [activeQuestion.id]: nextAttempt,
    }));

    if (evaluation.isCorrect) {
      cancelPendingRequest();
      setDiagnostic(null);
      setFallback(null);
      setMasteryByQuestion((prev) => ({
        ...prev,
        [activeQuestion.id]: nextAttempt === 1 ? "proficient" : "familiar",
      }));
      setUiState("correct");
      return;
    }

    // Incorrect: update in-session mastery to "attempted" and trigger diagnostic.
    setMasteryByQuestion((prev) => ({
      ...prev,
      [activeQuestion.id]: "attempted",
    }));
    setDiagnostic(null);
    setFallback(null);
    setFollowUpItems([]);
    setUiState("diagnosing");

    cancelPendingRequest();
    const controller = new AbortController();
    abortRef.current = controller;

    const result = await requestDiagnosis(
      {
        questionId: activeQuestion.id,
        question: activeQuestion,
        submittedAnswer: answer.trim(),
        attemptNumber: nextAttempt,
        simulationMode,
      },
      controller.signal
    );

    // Ignore stale responses if the user switched questions or clicked Try Again.
    if (controller.signal.aborted && abortRef.current !== controller) {
      return;
    }

    if (result.status === "ok") {
      setDiagnostic(result);
      setAiAssistedQuestionIds((prev) => ({
        ...prev,
        [activeQuestion.id]: true,
      }));
      setUiState("diagnostic_ready");

      // Optional V2 seam: record misconception and check for recurring pattern.
      if (v2Enabled || learnerMemory) {
        await activeMemory.recordMisconception({
          learnerId: "local-session-learner",
          questionId: activeQuestion.id,
          subject: activeQuestion.subject,
          grade: activeQuestion.grade,
          topic: activeQuestion.topic,
          skill: activeQuestion.skill ?? activeQuestion.topic,
          misconceptionTag: result.misconceptionTitle,
          errorCategory: result.errorCategory,
          conceptSummary: activeQuestion.conceptSummary,
          isPossibleInterpretation:
            activeQuestion.type === "open_ended" && nextAttempt === 1,
          timestamp: new Date().toISOString(),
        });
        const alert = await activeMemory.getPatternAlert(activeQuestion.topic);
        setPatternAlert(alert);
        if (v2MemoryRef.current) {
          setMemoryGroups(v2MemoryRef.current.getGroupedSummary());
        }
        if (alert && alert.id !== dismissedAlertId) {
          setDismissedAlertId(null);
        }
      }
    } else {
      setFallback(result);
      setHintsOpen(true);
      setUiState("fallback_active");
    }
  }

  async function handleSelectFollowUp(prompt: FollowUpPrompt) {
    if (!diagnostic || loadingPromptId !== null) return;
    if (followUpItems.some((item) => item.promptId === prompt.id)) return;

    const controller = new AbortController();
    followUpAbortRef.current = controller;
    setLoadingPromptId(prompt.id);
    setUiState("follow_up_loading");

    const result = await requestFollowUp(
      {
        question: activeQuestion,
        submittedAnswer: answer.trim(),
        attemptNumber: Math.max(attemptNumber, 1),
        previousDiagnosis: {
          misconceptionTitle: diagnostic.misconceptionTitle,
          explanation: diagnostic.explanation,
        },
        prompt,
        simulationMode,
      },
      controller.signal
    );

    if (controller.signal.aborted && followUpAbortRef.current !== controller) {
      return;
    }

    followUpAbortRef.current = null;
    setLoadingPromptId(null);

    if (result.status === "ok") {
      setAiAssistedQuestionIds((prev) => ({
        ...prev,
        [activeQuestion.id]: true,
      }));
      setFollowUpItems((prev) => [
        ...prev,
        { promptId: prompt.id, promptLabel: prompt.label, response: result },
      ]);
    } else {
      // Keep the existing diagnostic card visible and show inline follow-up fallback (EC-22).
      setFollowUpItems((prev) => [
        ...prev,
        { promptId: prompt.id, promptLabel: prompt.label, fallback: result },
      ]);
    }
    setUiState("diagnostic_ready");
  }

  const cardStatus: QuestionFeedbackState =
    uiState === "evaluating"
      ? "evaluating"
      : uiState === "correct"
        ? "correct"
        : uiState === "diagnosing"
          ? "diagnosing"
          : uiState === "diagnostic_ready" ||
              uiState === "follow_up_loading" ||
              uiState === "fallback_active"
            ? "incorrect"
            : "idle";

  const hasNextQuestion = activeIndex < questions.length - 1;
  const submittedCount = questions.filter(
    (q) => (attemptsByQuestion[q.id] ?? 0) > 0
  ).length;
  const allSubmitted = submittedCount === questions.length;
  const lastQuestion = questions[questions.length - 1];
  const lastQuestionMastery = lastQuestion
    ? masteryByQuestion[lastQuestion.id]
    : undefined;
  const isLastQuestionCorrect =
    lastQuestionMastery === "proficient" ||
    lastQuestionMastery === "familiar";
  const summaryUnlocked = allSubmitted && isLastQuestionCorrect;

  return (
    <div className="min-h-screen flex flex-col bg-white overflow-x-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to practice question
      </a>

      {/* Dark navy top navigation header matching Khan Academy */}
      <header className="bg-[#0b2149] text-white border-b border-white/10">
        <div className="w-full px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label={sidebarOpen ? "Hide lesson sidebar" : "Show lesson sidebar"}
              className="lg:hidden inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/85 hover:bg-white/10 transition-colors"
            >
              <PanelLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="hidden sm:inline-block text-xs font-semibold text-white/75 tracking-wide">
              Practice
            </span>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <svg
              viewBox="0 0 32 32"
              className="h-7 w-7 shrink-0"
              aria-hidden="true"
            >
              <path
                d="M16 1.5l12.12 7v15L16 30.5 3.88 23.5v-15L16 1.5z"
                fill="#14bf96"
              />
              <circle cx="16" cy="10.2" r="2.7" fill="#ffffff" />
              <path
                d="M16 23.2c-4.7 0-7.7-3.4-7.7-8.2 3.3 0 6.1 1.7 7.7 4.7 1.6-3 4.4-4.7 7.7-4.7 0 4.8-3 8.2-7.7 8.2z"
                fill="#ffffff"
              />
            </svg>
            <span className="font-bold text-base sm:text-[18px] tracking-tight text-white whitespace-nowrap">
              Khan Academy
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTroubleModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white/90 hover:text-white hover:bg-white/15 whitespace-nowrap transition-colors"
            >
              <LifeBuoy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Facing trouble?</span>
            </button>
            <a
              href={LEARNER_HOME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs sm:text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 whitespace-nowrap transition-colors"
            >
              Learner Home
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      {/* Full-bleed layout: Lesson Overview card OR active 5-question practice session */}
      {viewMode === "overview" ? (
        <main id="main-content" tabIndex={-1} className="flex-1 w-full bg-[#f7f8fa] focus:outline-none">
          <UnitOverviewCard
            questions={questions}
            masteryByQuestion={masteryByQuestion}
            onStartPractice={() => setViewMode("practice")}
            onOpenSummary={() => {
              if (!summaryUnlocked) return;
              setViewMode("practice");
              setSummaryOpen(true);
            }}
            patternCount={summaryUnlocked ? memoryGroups.length : 0}
          />
        </main>
      ) : (
        <>
          <div className="flex-1 w-full flex flex-col lg:flex-row bg-white pb-20">
            <LessonSidebar
              questions={questions}
              activeIndex={activeIndex}
              masteryByQuestion={masteryByQuestion}
              isOpen={sidebarOpen}
              onToggleOpen={() => setSidebarOpen((open) => !open)}
              onSelectQuestion={handleSelectQuestion}
              patternCount={memoryGroups.length}
              summaryOpen={summaryOpen && summaryUnlocked}
              summaryUnlocked={summaryUnlocked}
              submittedCount={submittedCount}
              onToggleSummary={() => {
                if (!summaryUnlocked) return;
                setSummaryOpen((open) => !open);
              }}
              onStartOver={handleStartOver}
              onBackToOverview={
                initialViewMode === "overview"
                  ? () => setViewMode("overview")
                  : undefined
              }
            />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-w-0 flex flex-col xl:flex-row items-stretch bg-white focus:outline-none"
        >
          {summaryOpen && summaryUnlocked ? (
            /* Show full AI Feedback Summary in the spacious main center area */
            <div className="flex-1 min-w-0 px-5 sm:px-10 lg:px-12 py-7 sm:py-10 flex justify-center bg-[#fafbfc]">
              <div className="w-full max-w-3xl">
                <FeedbackSummaryPanel
                  questions={questions}
                  attemptsByQuestion={attemptsByQuestion}
                  masteryByQuestion={masteryByQuestion}
                  aiAssistedQuestionIds={aiAssistedQuestionIds}
                  groups={memoryGroups}
                  onClose={() => setSummaryOpen(false)}
                  onResetMemory={handleStartOver}
                />
              </div>
            </div>
          ) : (
            <>
              {/* Open white question canvas */}
              <div className="flex-1 min-w-0 px-5 sm:px-10 lg:px-12 py-7 sm:py-10 flex justify-center">
                <div className="w-full max-w-2xl space-y-5">
                  <QuestionCard
                    question={activeQuestion}
                    answer={answer}
                    onAnswerChange={(value) => {
                      if (isQuestionLocked) return;
                      setAnswer(value);
                      if (validationMessage) setValidationMessage(null);
                    }}
                    onSubmit={handleCheck}
                    status={cardStatus}
                    masteryLevel={masteryLevel}
                    attemptNumber={attemptNumber}
                    validationMessage={validationMessage}
                    isPermanentlyLocked={isQuestionLocked}
                    inputRef={inputRef}
                  />

                  {/* Next question / Unlocked AI Summary CTA */}
                  {(uiState === "correct" && hasNextQuestion) || summaryUnlocked ? (
                    <div className="flex flex-wrap justify-end gap-2 pt-2">
                      {summaryUnlocked ? (
                        <button
                          type="button"
                          onClick={() => setSummaryOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
                        >
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                          View AI Feedback Summary
                        </button>
                      ) : null}
                      {uiState === "correct" && hasNextQuestion ? (
                        <button
                          type="button"
                          onClick={() => handleSelectQuestion(activeIndex + 1)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover transition-colors"
                        >
                          Next Question
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Right-side feedback / AI Diagnostic / Hints column */}
              {(uiState === "diagnosing" ||
                ((uiState === "diagnostic_ready" ||
                  uiState === "follow_up_loading") &&
                  diagnostic) ||
                (uiState === "fallback_active" && fallback) ||
                hintsOpen) ? (
                <aside
                  aria-label="Feedback and diagnostic guidance"
                  className="w-full xl:w-[400px] 2xl:w-[430px] shrink-0 border-t xl:border-t-0 xl:border-l border-[#d6d8da] bg-[#fafbfc] px-5 py-6 space-y-4"
                >
                  {/* Phase 5 diagnostic loading, card, follow-ups & fallback UX */}
                  {uiState === "diagnosing" ? <DiagnosticSkeleton /> : null}

                  {(uiState === "diagnostic_ready" ||
                    uiState === "follow_up_loading") &&
                  diagnostic ? (
                    <DiagnosticCard
                      diagnostic={diagnostic}
                      followUpItems={followUpItems}
                      loadingPromptId={loadingPromptId}
                      hasHints={activeQuestion.hints.length > 0}
                      videoUrl={activeQuestion.videoUrl}
                      onSelectFollowUp={handleSelectFollowUp}
                      onOpenHints={() => setHintsOpen(true)}
                    />
                  ) : null}

                  {uiState === "fallback_active" && fallback ? (
                    <DiagnosticFallback
                      fallback={fallback}
                      hasHints={activeQuestion.hints.length > 0}
                      videoUrl={activeQuestion.videoUrl}
                      onOpenHints={() => setHintsOpen(true)}
                      onTryAgain={handleTryAgain}
                    />
                  ) : null}

                  {/* Existing Hints & Video Resources (independent of AI) */}
                  <ResourcePanel
                    key={activeQuestion.id}
                    hints={activeQuestion.hints}
                    videoUrl={activeQuestion.videoUrl}
                    videoTitle={activeQuestion.videoTitle}
                    isOpen={hintsOpen}
                    highlighted={uiState === "fallback_active"}
                    onClose={() => setHintsOpen(false)}
                  />
                </aside>
              ) : null}
            </>
          )}
        </main>
      </div>

      {/* Crisp full-width sticky bottom bar matching Khan Academy exercise footer */}
      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-[#d6d8da] bg-white">
        {summaryOpen && summaryUnlocked ? (
          <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setSummaryOpen(false)}
              className="rounded-md border border-[#d6d8da] bg-white px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-slate-50 transition-colors"
            >
              Back to Questions
            </button>
          </div>
        ) : (
          <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-end gap-4 sm:gap-6">
            {/* Progress dots */}
            <div className="hidden sm:flex items-center gap-2.5 text-sm font-semibold text-[#21242c]">
              <span>Do {questions.length} problems</span>
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {questions.map((q, index) => {
                  const qMastery = masteryByQuestion[q.id] ?? "not_started";
                  const isSolved =
                    qMastery === "proficient" || qMastery === "familiar";
                  const isCurrent = index === activeIndex;
                  return (
                    <span
                      key={q.id}
                      className={`h-2.5 w-2.5 rounded-full border transition-colors ${
                        isSolved
                          ? "border-teal-600 bg-teal-500"
                          : isCurrent
                            ? "border-brand-primary bg-brand-primary/30"
                            : "border-slate-300 bg-white"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <ActionBar
              canCheck={!isQuestionLocked && answer.trim().length > 0}
              isBusy={uiState === "evaluating" || uiState === "diagnosing"}
              isCorrect={uiState === "correct" || isQuestionLocked}
              showTryAgain={
                !isCorrectLocked &&
                (isIncorrectLocked ||
                  uiState === "diagnostic_ready" ||
                  uiState === "fallback_active" ||
                  uiState === "follow_up_loading")
              }
              hasHints={activeQuestion.hints.length > 0}
              hasVideo={Boolean(activeQuestion.videoUrl)}
              hintsOpen={hintsOpen}
              onCheck={handleCheck}
              onTryAgain={handleTryAgain}
              onToggleHints={() => setHintsOpen((open) => !open)}
              videoUrl={activeQuestion.videoUrl}
            />
          </div>
        )}
      </footer>
        </>
      )}

      <TroubleReportModal
        isOpen={troubleModalOpen}
        questionId={viewMode === "practice" ? activeQuestion.id : undefined}
        viewMode={viewMode}
        onClose={() => setTroubleModalOpen(false)}
      />
    </div>
  );
}
