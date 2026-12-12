"use client";

import { PlaySquare, Sparkles } from "lucide-react";
import type { MasteryLevel, Question } from "@/lib/diagnostic/types";

interface UnitOverviewCardProps {
  questions: Question[];
  masteryByQuestion: Record<string, MasteryLevel>;
  onStartPractice: () => void;
  onOpenSummary: () => void;
  patternCount: number;
}

function getSessionStatus(
  questions: Question[],
  masteryByQuestion: Record<string, MasteryLevel>
): {
  label: string;
  ctaLabel: string;
  boxClass: string;
} {
  const solvedCount = questions.filter((q) => {
    const level = masteryByQuestion[q.id];
    return level === "proficient" || level === "familiar";
  }).length;
  const startedCount = questions.filter(
    (q) => (masteryByQuestion[q.id] ?? "not_started") !== "not_started"
  ).length;

  if (startedCount === 0) {
    return {
      label: "Not started",
      ctaLabel: "Start",
      boxClass: "bg-[#f7f8fa] text-ink-secondary border-[#e5e7eb]",
    };
  }
  if (solvedCount === questions.length) {
    return {
      label: "Proficient",
      ctaLabel: "Review",
      boxClass: "bg-status-correct-bg text-status-correct border-status-correct-border",
    };
  }
  if (solvedCount >= Math.ceil(questions.length * 0.7)) {
    return {
      label: "Familiar",
      ctaLabel: "Continue",
      boxClass: "bg-blue-50 text-blue-700 border-blue-200",
    };
  }
  return {
    label: "Attempted",
    ctaLabel: "Continue",
    boxClass: "bg-status-incorrect-bg text-status-incorrect border-status-incorrect-border",
  };
}

/**
 * Khan Academy-style Lesson Overview card separating Learn (videos) from
 * a single Practice session card with a Start button.
 */
export function UnitOverviewCard({
  questions,
  masteryByQuestion,
  onStartPractice,
  onOpenSummary,
  patternCount,
}: UnitOverviewCardProps) {
  const primary = questions[0];
  const lessonTitle = primary.lesson ?? primary.topic;
  const courseTitle = primary.course ?? `${primary.grade} ${primary.subject}`;
  const unitTitle = primary.unit ?? primary.topic;
  const status = getSessionStatus(questions, masteryByQuestion);
  const goalCount = Math.max(1, questions.length - 1);

  // Deduplicate video links across the lesson questions.
  const uniqueVideos: Array<{ url: string; title: string }> = [];
  const seenUrls = new Set<string>();
  for (const q of questions) {
    if (q.videoUrl && !seenUrls.has(q.videoUrl)) {
      seenUrls.add(q.videoUrl);
      uniqueVideos.push({
        url: q.videoUrl,
        title: (q.videoTitle ?? "Watch lesson video").replace(/^Watch:\s*/i, ""),
      });
    }
  }

  // Also include a unique second conceptual video label when only 1 URL is shared
  const learnItems =
    uniqueVideos.length > 0
      ? uniqueVideos
      : [];

  return (
    <div className="w-full max-w-4xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-6">
      {/* Unit breadcrumb */}
      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">
          {courseTitle} &gt; {unitTitle}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#21242c] tracking-tight">
          {unitTitle}
        </h1>
      </div>

      {/* Lesson Card: Learn (left) | Practice session card (right) */}
      <section
        aria-labelledby="lesson-overview-heading"
        className="rounded-xl border border-[#d6d8da] bg-white p-6 sm:p-8 shadow-sm space-y-6"
      >
        <h2
          id="lesson-overview-heading"
          className="text-xl sm:text-[22px] font-bold text-[#21242c] underline decoration-[#d6d8da] underline-offset-4"
        >
          {lessonTitle}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Left: Learn (Videos) */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Learn
            </h3>
            <ul className="space-y-2.5">
              {learnItems.map((video) => (
                <li key={video.url}>
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start gap-3 rounded-lg p-2 -mx-2 hover:bg-slate-50 transition-colors"
                  >
                    <PlaySquare
                      className="h-5 w-5 shrink-0 mt-0.5 text-ink-muted group-hover:text-brand-primary transition-colors"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-[#21242c] group-hover:text-brand-primary transition-colors leading-snug">
                      {video.title}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: Single Practice Session Card with Start button */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Practice
            </h3>
            <div className="flex items-stretch rounded-lg border border-[#d6d8da] border-t-4 border-t-brand-primary overflow-hidden bg-white">
              <div className="flex-1 p-4 sm:p-5 space-y-3">
                <div className="space-y-1">
                  {status.label === "Not started" ? (
                    <p className="text-xs font-semibold text-brand-primary">
                      Up next for you:
                    </p>
                  ) : null}
                  <p className="text-base font-bold text-[#21242c] leading-snug">
                    {lessonTitle}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Get {goalCount} of {questions.length} questions to level up!
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onStartPractice}
                    className="rounded-md bg-brand-primary px-5 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover transition-colors"
                  >
                    {status.ctaLabel}
                  </button>

                  {patternCount > 0 ? (
                    <button
                      type="button"
                      onClick={onOpenSummary}
                      className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      AI Summary ({patternCount})
                    </button>
                  ) : null}
                </div>
              </div>

              <div
                className={`w-24 sm:w-28 shrink-0 border-l flex items-center justify-center p-3 text-center text-xs font-medium ${status.boxClass}`}
              >
                {status.label}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
