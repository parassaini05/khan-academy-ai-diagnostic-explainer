"use client";

import { Compass, HelpCircle, Sparkles } from "lucide-react";
import { FollowUpChips } from "@/components/diagnostic/FollowUpChips";
import {
  FollowUpThread,
  type FollowUpThreadItem,
} from "@/components/diagnostic/FollowUpThread";
import type {
  DiagnosticResponse,
  ErrorCategory,
  FollowUpPrompt,
} from "@/lib/diagnostic/types";

const ERROR_CATEGORY_META: Record<
  ErrorCategory,
  { label: string; className: string }
> = {
  calculation_error: {
    label: "Calculation error",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  conceptual_misunderstanding: {
    label: "Conceptual misunderstanding",
    className: "border-rose-200 bg-rose-50 text-rose-800",
  },
  rule_misapplication: {
    label: "Incorrect rule application",
    className: "border-purple-200 bg-purple-50 text-purple-800",
  },
};

interface DiagnosticCardProps {
  diagnostic: DiagnosticResponse;
  followUpItems: FollowUpThreadItem[];
  loadingPromptId: string | null;
  hasHints: boolean;
  videoUrl?: string;
  onSelectFollowUp: (prompt: FollowUpPrompt) => void;
  onOpenHints: () => void;
}

export function DiagnosticCard({
  diagnostic,
  followUpItems,
  loadingPromptId,
  hasHints,
  videoUrl,
  onSelectFollowUp,
  onOpenHints,
}: DiagnosticCardProps) {
  const askedIds = followUpItems.map((item) => item.promptId);
  const hasStructuredSections = Boolean(
    diagnostic.errorIdentification ||
      diagnostic.conceptExplanation ||
      diagnostic.questionConnection
  );

  return (
    <section
      role="region"
      aria-live="polite"
      aria-label="AI Diagnostic Guidance"
      className="rounded-xl border border-status-diagnostic-border border-l-4 border-l-brand-primary bg-status-diagnostic-bg p-5 space-y-4 shadow-card"
    >
      {/* Card header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-status-diagnostic">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>AI Diagnostic Guidance</span>
        </div>
        {diagnostic.errorCategory ? (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ERROR_CATEGORY_META[diagnostic.errorCategory].className}`}
          >
            {ERROR_CATEGORY_META[diagnostic.errorCategory].label}
          </span>
        ) : null}
      </div>

      {/* Title */}
      <h2 className="text-base sm:text-[17px] font-semibold text-ink-primary leading-snug">
        {diagnostic.misconceptionTitle}
      </h2>

      {/* Structured 6-part diagnostic sections (with clean fallback if absent) */}
      {hasStructuredSections ? (
        <div className="space-y-3 text-sm leading-relaxed">
          {diagnostic.errorIdentification ? (
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-status-diagnostic">
                What went wrong
              </p>
              <p className="text-ink-secondary">
                {diagnostic.errorIdentification}
              </p>
            </div>
          ) : null}

          {diagnostic.conceptExplanation ? (
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-status-diagnostic">
                Key concept
              </p>
              <p className="text-ink-secondary">
                {diagnostic.conceptExplanation}
              </p>
            </div>
          ) : null}

          {diagnostic.questionConnection ? (
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-status-diagnostic">
                Applying it here
              </p>
              <p className="text-ink-secondary">
                {diagnostic.questionConnection}
              </p>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-sm sm:text-[15px] text-ink-secondary leading-relaxed">
          {diagnostic.explanation}
        </p>
      )}

      {/* 4. Corrective hint */}
      <div className="flex items-start gap-2.5 rounded-lg border border-blue-200/80 bg-white/95 px-3.5 py-3">
        <Compass
          className="h-4 w-4 text-brand-primary shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="space-y-0.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-brand-primary">
            Hint
          </p>
          <p className="text-sm font-medium text-ink-primary leading-relaxed">
            {diagnostic.correctiveNudge}
          </p>
        </div>
      </div>

      {/* 5. Guiding question */}
      {diagnostic.guidingQuestion ? (
        <div className="flex items-start gap-2 rounded-lg border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-2.5">
          <HelpCircle
            className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-indigo-950 leading-relaxed">
            {diagnostic.guidingQuestion}
          </p>
        </div>
      ) : null}

      {/* 6. One-tap follow-up prompts */}
      <FollowUpChips
        prompts={diagnostic.followUpPrompts}
        askedIds={askedIds}
        loadingPromptId={loadingPromptId}
        onSelectPrompt={onSelectFollowUp}
      />

      {/* Follow-up Q&A thread (including strictly bound local SVG visual aids) */}
      <FollowUpThread
        items={followUpItems}
        hasHints={hasHints}
        videoUrl={videoUrl}
        onOpenHints={onOpenHints}
      />
    </section>
  );
}
