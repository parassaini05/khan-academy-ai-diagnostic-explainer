"use client";

import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileEdit,
  Lock,
  PlaySquare,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { MasteryLevel, Question } from "@/lib/diagnostic/types";

interface LessonSidebarProps {
  questions: Question[];
  activeIndex: number;
  masteryByQuestion: Record<string, MasteryLevel>;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelectQuestion: (index: number) => void;
  patternCount?: number;
  summaryOpen?: boolean;
  summaryUnlocked?: boolean;
  submittedCount?: number;
  onToggleSummary?: () => void;
  onStartOver?: () => void;
  onBackToOverview?: () => void;
}

const MASTERY_SHORT_LABEL: Record<MasteryLevel, string> = {
  not_started: "Not started",
  attempted: "Attempted",
  familiar: "Familiar",
  proficient: "Proficient",
  mastered: "Mastered",
};

const MASTERY_DOT_CLASS: Record<MasteryLevel, string> = {
  not_started: "border-slate-300 bg-white",
  attempted: "border-amber-500 bg-amber-400",
  familiar: "border-blue-500 bg-blue-400",
  proficient: "border-teal-600 bg-teal-500",
  mastered: "border-amber-500 bg-amber-500",
};

export function LessonSidebar({
  questions,
  activeIndex,
  masteryByQuestion,
  isOpen,
  onToggleOpen,
  onSelectQuestion,
  patternCount = 0,
  summaryOpen = false,
  summaryUnlocked = false,
  submittedCount = 0,
  onToggleSummary,
  onStartOver,
  onBackToOverview,
}: LessonSidebarProps) {
  const activeQuestion = questions[activeIndex];
  const courseTitle =
    activeQuestion.course ??
    `${activeQuestion.grade} ${activeQuestion.subject}`;
  const unitTitle = activeQuestion.unit ?? activeQuestion.topic;
  const lessonTitle = activeQuestion.lesson ?? activeQuestion.topic;

  if (!isOpen) {
    return (
      <div className="hidden lg:block relative w-0 shrink-0">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="Expand lesson sidebar"
          className="absolute -left-0 top-20 z-20 inline-flex h-8 w-8 items-center justify-center rounded-r-full border border-l-0 border-[#d6d8da] bg-white text-ink-secondary shadow-sm hover:bg-slate-50 hover:text-ink-primary transition-colors"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Course lesson navigation"
      className="relative w-full lg:w-[290px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-[#d6d8da] flex flex-col"
    >
      {/* Floating collapse chevron on the vertical divider edge */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label="Collapse lesson sidebar"
        className="hidden lg:inline-flex absolute -right-4 top-24 z-20 h-8 w-8 items-center justify-center rounded-full border border-[#d6d8da] bg-white text-ink-secondary shadow-sm hover:bg-slate-50 hover:text-ink-primary transition-colors"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      {/* Course title block */}
      <div className="px-4 pt-5 pb-3 border-b border-[#e5e7eb] space-y-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#0b2149] text-white">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          <p className="text-[15px] font-bold text-ink-primary leading-tight truncate">
            {courseTitle}
          </p>
        </div>

        <div className="text-center space-y-0.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-brand-primary truncate">
            COURSE: {courseTitle} &gt; {unitTitle}
          </p>
          <p className="text-xs font-semibold text-ink-primary truncate">
            {lessonTitle}
          </p>
        </div>
      </div>

      {/* Back to lesson overview */}
      {onBackToOverview ? (
        <button
          type="button"
          onClick={onBackToOverview}
          className="w-full flex items-center gap-2 border-b border-[#e5e7eb] px-4 py-2.5 text-left text-xs font-semibold text-brand-primary hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Back to lesson</span>
        </button>
      ) : null}

      {/* Learn video link */}
      {activeQuestion.videoUrl ? (
        <div className="border-b border-[#e5e7eb]">
          <p className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            Learn
          </p>
          <a
            href={activeQuestion.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-4 pb-3 pt-1.5 text-sm text-ink-primary hover:bg-slate-50 transition-colors"
          >
            <PlaySquare
              className="h-4 w-4 shrink-0 text-ink-muted"
              aria-hidden="true"
            />
            <span className="truncate">
              {activeQuestion.videoTitle ?? "Watch unit lesson video"}
            </span>
          </a>
        </div>
      ) : null}

      {/* Practice question list */}
      <div>
        <p className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
          Practice ({questions.length} questions)
        </p>
        <nav aria-label="Practice questions" className="divide-y divide-[#e5e7eb]">
        {questions.map((q, index) => {
          const isActive = index === activeIndex;
          const qMastery = masteryByQuestion[q.id] ?? "not_started";

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onSelectQuestion(index)}
              aria-current={isActive ? "page" : undefined}
              className={`w-full flex items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                isActive
                  ? "bg-[#e8f0fe]/70 border-l-4 border-l-brand-primary pl-3"
                  : "hover:bg-slate-50"
              }`}
            >
              <FileEdit
                className={`h-4 w-4 shrink-0 mt-0.5 ${
                  isActive ? "text-brand-primary" : "text-ink-muted"
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p
                  className={`text-sm leading-snug ${
                    isActive
                      ? "font-semibold text-brand-primary"
                      : "font-normal text-ink-primary"
                  }`}
                >
                  Question {index + 1} ({q.type === "mcq" ? "MCQ" : "Open"})
                </p>
                <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <span
                    className={`inline-block h-2 w-2 rounded-sm border ${MASTERY_DOT_CLASS[qMastery]}`}
                    aria-hidden="true"
                  />
                  <span>{MASTERY_SHORT_LABEL[qMastery]}</span>
                </p>
              </div>
            </button>
          );
        })}
        </nav>
      </div>

      {/* AI Feedback Summary entry point (locked until all questions submitted) */}
      {onToggleSummary ? (
        summaryUnlocked ? (
          <button
            type="button"
            onClick={onToggleSummary}
            aria-pressed={summaryOpen}
            className={`w-full flex items-center justify-between gap-2 border-t border-b border-[#e5e7eb] px-4 py-3.5 text-left text-sm transition-colors ${
              summaryOpen
                ? "bg-indigo-50 text-indigo-700 font-semibold"
                : "text-ink-secondary hover:bg-slate-50 hover:text-ink-primary"
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <Sparkles
                className="h-4 w-4 text-indigo-600 shrink-0"
                aria-hidden="true"
              />
              <span>AI Feedback Summary</span>
            </span>
            {patternCount > 0 ? (
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                {patternCount}
              </span>
            ) : null}
          </button>
        ) : (
          <div
            aria-disabled="true"
            className="w-full flex items-start gap-2.5 border-t border-b border-[#e5e7eb] bg-[#fafbfc] px-4 py-3 text-left text-ink-muted cursor-not-allowed"
          >
            <Lock className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-medium text-ink-secondary">
                AI Feedback Summary
              </p>
              <p className="text-[11px] text-ink-muted">
                {submittedCount < questions.length
                  ? `Submit all ${questions.length} answers to unlock (${submittedCount}/${questions.length})`
                  : `Answer Question ${questions.length} correctly to unlock`}
              </p>
            </div>
          </div>
        )
      ) : null}

      {/* Start Over action */}
      {onStartOver ? (
        <button
          type="button"
          onClick={onStartOver}
          className="w-full flex items-center gap-2.5 border-b border-[#e5e7eb] px-4 py-3 text-left text-xs font-medium text-ink-muted hover:bg-slate-50 hover:text-ink-primary transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Start over</span>
        </button>
      ) : null}

      {/* Breadcrumb box styled like the screenshot */}
      <div className="mx-4 my-5 rounded-md bg-[#f5f6f8] px-3.5 py-3 text-center text-xs text-ink-secondary leading-relaxed">
        <span className="underline">{activeQuestion.subject}</span> &gt;{" "}
        <span className="underline">{courseTitle}</span> &gt;{" "}
        <span className="underline">{unitTitle}</span>
        {activeQuestion.skill ? (
          <>
            {" "}
            &gt; <span className="underline">{activeQuestion.skill}</span>
          </>
        ) : null}
      </div>
    </aside>
  );
}
