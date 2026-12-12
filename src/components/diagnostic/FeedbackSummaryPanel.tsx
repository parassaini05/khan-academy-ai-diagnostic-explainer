"use client";

import {
  AlertCircle,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  PlayCircle,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type { MasteryLevel, Question } from "@/lib/diagnostic/types";
import type { MisconceptionGroup } from "@/lib/memory/localStorageLearnerMemory";
import { buildFeedbackSummary } from "@/lib/summary/buildFeedbackSummary";

interface FeedbackSummaryPanelProps {
  questions: Question[];
  attemptsByQuestion: Record<string, number>;
  masteryByQuestion: Record<string, MasteryLevel>;
  aiAssistedQuestionIds: Record<string, boolean>;
  groups: MisconceptionGroup[];
  onClose: () => void;
  onResetMemory: () => void;
}

export function FeedbackSummaryPanel({
  questions,
  attemptsByQuestion,
  masteryByQuestion,
  aiAssistedQuestionIds,
  groups,
  onClose,
  onResetMemory,
}: FeedbackSummaryPanelProps) {
  const report = buildFeedbackSummary({
    questions,
    attemptsByQuestion,
    masteryByQuestion,
    aiAssistedQuestionIds,
    misconceptionGroups: groups,
  });

  const { performance, strengths, conceptsToStrengthen, misconceptions, recommendation } =
    report;

  return (
    <section
      role="region"
      aria-label="AI Feedback Summary"
      className="rounded-xl border border-indigo-200 border-l-4 border-l-indigo-600 bg-surface-card p-5 space-y-5 shadow-card"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-surface-border pb-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>AI Feedback Summary</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onResetMemory}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary transition-colors"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Start over
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI feedback summary"
            className="rounded-md p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink-primary transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 1. Overall Performance */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wide text-ink-primary">
          1. Overall Performance
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="rounded-lg border border-surface-border bg-surface-subtle/60 p-2.5">
            <p className="text-base font-bold text-ink-primary">
              {performance.attemptedCount}/{performance.totalQuestions}
            </p>
            <p className="text-[11px] font-medium text-ink-muted">
              Attempted
            </p>
          </div>
          <div className="rounded-lg border border-surface-border bg-surface-subtle/60 p-2.5">
            <p className="text-base font-bold text-status-correct">
              {performance.completedCorrectlyCount}/{performance.totalQuestions}
            </p>
            <p className="text-[11px] font-medium text-ink-muted">
              Solved correctly
            </p>
          </div>
          <div className="rounded-lg border border-surface-border bg-surface-subtle/60 p-2.5">
            <p className="text-base font-bold text-teal-700">
              {performance.solvedIndependentlyCount}
            </p>
            <p className="text-[11px] font-medium text-ink-muted">
              Solved independently
            </p>
          </div>
          <div className="rounded-lg border border-surface-border bg-surface-subtle/60 p-2.5">
            <p className="text-base font-bold text-brand-primary">
              {performance.solvedWithAiCount}
            </p>
            <p className="text-[11px] font-medium text-ink-muted">
              Solved with AI help
            </p>
          </div>
        </div>

        <p className="text-xs text-ink-secondary leading-relaxed">
          {performance.masteryNote}
        </p>
      </div>

      {/* 2. What You Did Well */}
      <div className="border-t border-surface-border pt-4 space-y-2">
        <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-primary">
          <Award className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
          2. What You Did Well
        </h2>

        {strengths.items.length > 0 ? (
          <ul className="space-y-1.5">
            {strengths.items.map((item) => (
              <li
                key={`${item.subject}-${item.concept}`}
                className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs space-y-0.5"
              >
                <p className="font-semibold text-ink-primary">{item.concept}</p>
                <p className="text-ink-secondary">{item.summary}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-ink-muted leading-relaxed">
            {strengths.emptyReason}
          </p>
        )}
      </div>

      {/* 3. Concepts to Strengthen */}
      <div className="border-t border-surface-border pt-4 space-y-2">
        <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-primary">
          <BookOpen className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          3. Concepts to Strengthen
        </h2>

        {conceptsToStrengthen.items.length > 0 ? (
          <ul className="space-y-2">
            {conceptsToStrengthen.items.map((item) => (
              <li
                key={`${item.subject}-${item.concept}`}
                className="rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2.5 text-xs space-y-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-ink-primary leading-snug">
                    {item.concept}
                  </p>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 whitespace-nowrap">
                    {item.hasUnsolved
                      ? "Needs review"
                      : `${item.wrongAttempts} ${item.wrongAttempts === 1 ? "mistake" : "mistakes"}`}
                  </span>
                </div>
                <p className="text-ink-secondary leading-relaxed">
                  {item.explanation}
                </p>
                {item.videoUrl ? (
                  <a
                    href={item.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold text-brand-primary hover:underline"
                  >
                    <PlayCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {(item.videoTitle ?? `Watch video on ${item.concept}`).replace(
                        /^Watch:\s*/i,
                        ""
                      )}
                    </span>
                    <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-ink-muted leading-relaxed">
            <CheckCircle2
              className="h-3.5 w-3.5 text-teal-600 shrink-0"
              aria-hidden="true"
            />
            {conceptsToStrengthen.emptyReason}
          </p>
        )}
      </div>

      {/* 4. Misconceptions Identified */}
      <div className="border-t border-surface-border pt-4 space-y-2">
        <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-primary">
          <AlertCircle
            className="h-3.5 w-3.5 text-indigo-600"
            aria-hidden="true"
          />
          4. Misconceptions Identified
        </h2>

        {misconceptions.items.length > 0 ? (
          <ul className="space-y-2">
            {misconceptions.items.map((item) => (
              <li
                key={`${item.topic}-${item.label}`}
                className="rounded-lg border border-surface-border bg-white px-3 py-2.5 text-xs space-y-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-ink-primary leading-snug">
                    {item.label}
                  </p>
                  <span className="shrink-0 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-semibold text-indigo-800 whitespace-nowrap">
                    {item.count} {item.count === 1 ? "time" : "times"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                  <span
                    className={`rounded px-1.5 py-0.5 ${
                      item.certainty === "confirmed"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {item.certainty === "confirmed"
                      ? "Confirmed misconception"
                      : "Possible interpretation"}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                    {item.isRecurringPattern
                      ? "Recurring pattern"
                      : "One-time observation"}
                  </span>
                </div>
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  {item.evidenceNote}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-ink-muted leading-relaxed">
            {misconceptions.emptyReason}
          </p>
        )}

        {misconceptions.insufficientEvidenceNote ? (
          <p className="text-[11px] text-ink-muted italic leading-relaxed">
            {misconceptions.insufficientEvidenceNote}
          </p>
        ) : null}
      </div>

      {/* 5. Recommended Next Step */}
      <div className="border-t border-surface-border pt-4 space-y-3">
        <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-primary">
          <Compass className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
          5. Recommended Next Step
        </h2>

        <p className="rounded-lg border border-indigo-200/80 bg-indigo-50/50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-ink-primary leading-relaxed">
          {recommendation.nextStep}
        </p>

        {recommendation.recommendedVideos.length > 0 ? (
          <div className="space-y-2">
            {recommendation.recommendedVideos.map((video) => (
              <a
                key={video.url}
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-between gap-2 rounded-md bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover transition-colors"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">Watch Video: {video.concept}</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
