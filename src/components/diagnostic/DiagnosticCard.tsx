"use client";

import { Compass, Sparkles } from "lucide-react";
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
  const whyAnotherLook =
    diagnostic.errorIdentification || diagnostic.explanation;
  const thinkAboutThis = diagnostic.conceptExplanation;

  return (
    <section
      role="region"
      aria-live="polite"
      aria-label="AI Diagnostic Guidance"
      className="rounded-xl border border-status-diagnostic-border border-l-4 border-l-brand-primary bg-status-diagnostic-bg p-4 space-y-3 shadow-card"
    >
      {/* Compact header + error category */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-status-diagnostic">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>AI Diagnostic Guidance</span>
        </div>
        {diagnostic.errorCategory ? (
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ERROR_CATEGORY_META[diagnostic.errorCategory].className}`}
          >
            {ERROR_CATEGORY_META[diagnostic.errorCategory].label}
          </span>
        ) : null}
      </div>

      {/* 1. Why your answer needs another look */}
      <div className="space-y-0.5">
        <p className="text-[11px] font-bold text-status-diagnostic">
          Why your answer needs another look
        </p>
        <p className="text-[13px] text-ink-secondary leading-snug">
          {whyAnotherLook}
        </p>
      </div>

      {/* 2. Think about this */}
      {thinkAboutThis ? (
        <div className="space-y-0.5">
          <p className="text-[11px] font-bold text-status-diagnostic">
            Think about this
          </p>
          <p className="text-[13px] text-ink-secondary leading-snug">
            {thinkAboutThis}
          </p>
        </div>
      ) : null}

      {/* 3. Your next step */}
      <div className="flex items-start gap-2 rounded-lg border border-blue-200/80 bg-white/95 px-3 py-2.5">
        <Compass
          className="h-3.5 w-3.5 text-brand-primary shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="space-y-0.5">
          <p className="text-[11px] font-bold text-brand-primary">
            Your next step
          </p>
          <p className="text-[13px] font-medium text-ink-primary leading-snug">
            {diagnostic.correctiveNudge}
          </p>
        </div>
      </div>

      {/* 4. Follow-up prompts (max 3) */}
      <FollowUpChips
        prompts={diagnostic.followUpPrompts.slice(0, 3)}
        askedIds={askedIds}
        loadingPromptId={loadingPromptId}
        onSelectPrompt={onSelectFollowUp}
      />

      {/* Follow-up thread */}
      <FollowUpThread
        items={followUpItems}
        hasHints={hasHints}
        videoUrl={videoUrl}
        onOpenHints={onOpenHints}
      />
    </section>
  );
}
