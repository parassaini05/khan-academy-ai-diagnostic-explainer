"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Compass,
  RotateCcw,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import type { MasteryLevel, Question } from "@/lib/diagnostic/types";
import type { MisconceptionGroup } from "@/lib/memory/localStorageLearnerMemory";

interface AiSummaryData {
  status: "ok";
  source: "llm" | "structured_rule";
  headline: string;
  encouragement: string;
  focusAreas: string[];
  recommendedNextStep: string;
}

interface FeedbackSummaryPanelProps {
  questions: Question[];
  masteryByQuestion: Record<string, MasteryLevel>;
  groups: MisconceptionGroup[];
  questionsSolvedWithAi: number;
  onClose: () => void;
  onResetMemory: () => void;
}

export function FeedbackSummaryPanel({
  questions,
  masteryByQuestion,
  groups,
  questionsSolvedWithAi,
  onClose,
  onResetMemory,
}: FeedbackSummaryPanelProps) {
  const [summary, setSummary] = useState<AiSummaryData | null>(null);
  const [loading, setLoading] = useState(true);

  const solvedCount = questions.filter((q) => {
    const level = masteryByQuestion[q.id];
    return level === "proficient" || level === "familiar";
  }).length;

  useEffect(() => {
    let active = true;
    setLoading(true);

    fetch("/api/pattern-alert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        solvedCount,
        totalQuestions: questions.length,
        groups: groups.map(({ topic, misconceptionTag, count }) => ({
          topic,
          misconceptionTag,
          count,
        })),
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AiSummaryData | null) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setSummary(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [solvedCount, questions.length, groups]);

  return (
    <section
      role="region"
      aria-label="Complete AI Feedback Summary"
      className="rounded-xl border border-indigo-200 border-l-4 border-l-indigo-600 bg-surface-card p-5 space-y-4 shadow-card"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>AI Feedback Summary</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI feedback summary"
          className="rounded-md p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink-primary transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Progress snapshot */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg border border-surface-border bg-surface-subtle/60 p-2.5">
          <p className="text-lg font-bold text-ink-primary">
            {solvedCount}/{questions.length}
          </p>
          <p className="text-[11px] font-medium text-ink-muted">Solved</p>
        </div>
        <div className="rounded-lg border border-surface-border bg-surface-subtle/60 p-2.5">
          <p className="text-lg font-bold text-brand-primary">
            {questionsSolvedWithAi}
          </p>
          <p className="text-[11px] font-medium text-ink-muted">
            Solved with AI
          </p>
        </div>
        <div className="rounded-lg border border-surface-border bg-surface-subtle/60 p-2.5">
          <p className="text-lg font-bold text-indigo-700">{groups.length}</p>
          <p className="text-[11px] font-medium text-ink-muted">
            Mistakes spotted
          </p>
        </div>
      </div>

      {/* Independent vs AI-assisted summary line */}
      <p className="text-xs text-ink-secondary leading-relaxed">
        {solvedCount === 0
          ? "Solve a question to see how many you completed independently vs. with AI help."
          : questionsSolvedWithAi === 0
            ? `You solved all ${solvedCount} ${solvedCount === 1 ? "question" : "questions"} on your own without AI help.`
            : `You solved ${questionsSolvedWithAi} of ${solvedCount} ${solvedCount === 1 ? "question" : "questions"} using AI help, and ${solvedCount - questionsSolvedWithAi} on your own.`}
      </p>

      {/* AI Coach Summary */}
      {loading ? (
        <div className="space-y-2 animate-pulse" aria-live="polite">
          <div className="h-4 w-3/4 rounded bg-indigo-100" />
          <div className="h-3.5 w-full rounded bg-indigo-50" />
          <div className="h-3.5 w-5/6 rounded bg-indigo-50" />
        </div>
      ) : summary ? (
        <div className="space-y-3" aria-live="polite">
          <h2 className="text-base font-semibold text-ink-primary leading-snug">
            {summary.headline}
          </h2>

          <p className="text-sm text-ink-secondary leading-relaxed">
            {summary.encouragement}
          </p>

          {summary.focusAreas.length > 0 ? (
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                <TrendingUp className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                Focus areas
              </p>
              <ul className="space-y-1 text-xs text-ink-secondary">
                {summary.focusAreas.map((area, idx) => (
                  <li
                    key={idx}
                    className="rounded-md bg-indigo-50/70 px-3 py-1.5 border border-indigo-100"
                  >
                    {area}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex items-start gap-2 rounded-lg border border-indigo-200/80 bg-indigo-50/50 px-3.5 py-2.5">
            <Compass
              className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-xs sm:text-sm font-medium text-ink-primary leading-relaxed">
              {summary.recommendedNextStep}
            </p>
          </div>
        </div>
      ) : null}

      {/* Mistakes worked through (clearer than internal "Recorded history") */}
      {groups.length > 0 ? (
        <div className="border-t border-surface-border pt-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-ink-primary">
                Mistakes you worked through
              </p>
              <p className="text-[11px] text-ink-muted">
                Topics where AI helped you spot an error, and how often each happened.
              </p>
            </div>
            <button
              type="button"
              onClick={onResetMemory}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink-primary shrink-0"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Start over
            </button>
          </div>
          <ul className="space-y-1.5">
            {groups.map((group) => (
              <li
                key={`${group.topic}-${group.misconceptionTag}`}
                className="flex items-center justify-between gap-2 rounded-md border border-surface-border bg-white px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink-primary leading-snug">
                    {group.misconceptionTag}
                  </p>
                  <p className="text-[11px] text-ink-muted">{group.topic}</p>
                </div>
                <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
                  {group.count} {group.count === 1 ? "time" : "times"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-xs text-ink-muted border-t border-surface-border pt-3">
          <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" aria-hidden="true" />
          No recurring misconceptions recorded yet.
        </p>
      )}
    </section>
  );
}
