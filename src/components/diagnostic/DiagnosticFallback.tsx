"use client";

import { Info, Lightbulb, PlayCircle, RotateCcw } from "lucide-react";
import type { DiagnosticFallbackResult } from "@/lib/diagnostic/types";

interface DiagnosticFallbackProps {
  fallback: DiagnosticFallbackResult;
  hasHints: boolean;
  videoUrl?: string;
  onOpenHints: () => void;
  onTryAgain: () => void;
}

export function DiagnosticFallback({
  fallback,
  hasHints,
  videoUrl,
  onOpenHints,
  onTryAgain,
}: DiagnosticFallbackProps) {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="AI explanation temporarily unavailable"
      className="rounded-xl border border-status-fallback-border border-l-4 border-l-slate-500 bg-status-fallback-bg p-5 space-y-4"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-status-fallback">
          <Info className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-ink-primary">
            AI explanation temporarily unavailable
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            {fallback.message}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pl-0 sm:pl-11">
        {hasHints ? (
          <button
            type="button"
            onClick={onOpenHints}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-amber-800 hover:bg-amber-100 transition-colors"
          >
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
            View Hint
          </button>
        ) : null}

        {videoUrl ? (
          <a
            href={videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-brand-primary hover:bg-brand-primary-soft transition-colors"
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            Watch Video
          </a>
        ) : null}

        <button
          type="button"
          onClick={onTryAgain}
          className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-ink-primary hover:bg-surface-subtle transition-colors"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Try Again
        </button>
      </div>
    </section>
  );
}
