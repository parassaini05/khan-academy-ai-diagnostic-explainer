"use client";

import { Sparkles } from "lucide-react";

export function DiagnosticSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Analyzing your answer"
      className="rounded-xl border border-status-diagnostic-border bg-status-diagnostic-bg/70 p-5 sm:p-6 space-y-3"
    >
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-status-diagnostic">
        <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
        <span>Analyzing your response…</span>
      </div>
      <div className="space-y-2.5 animate-pulse" aria-hidden="true">
        <div className="h-4 w-2/5 rounded bg-blue-200/70" />
        <div className="h-3.5 w-full rounded bg-blue-200/50" />
        <div className="h-3.5 w-4/5 rounded bg-blue-200/50" />
      </div>
    </div>
  );
}
