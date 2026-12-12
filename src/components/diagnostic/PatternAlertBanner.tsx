"use client";

import { BookOpen, History, RotateCcw, X } from "lucide-react";
import type { PatternAlert } from "@/lib/memory/learnerMemoryPort";

interface PatternAlertBannerProps {
  alert: PatternAlert;
  onQuickRecap: () => void;
  onDismiss: () => void;
  onResetMemory?: () => void;
}

/**
 * V2 — Constructive, non-judgmental cross-session pattern alert.
 * Shown only when the same misconception recurs across attempts/sessions.
 */
export function PatternAlertBanner({
  alert,
  onQuickRecap,
  onDismiss,
  onResetMemory,
}: PatternAlertBannerProps) {
  return (
    <aside
      role="status"
      aria-live="polite"
      aria-label="V2 Learning pattern insight"
      className="rounded-xl border border-indigo-200 border-l-4 border-l-indigo-500 bg-indigo-50/80 p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <History
            className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
              Learning Tip · {alert.topic}
            </p>
            <p className="text-sm text-ink-primary leading-relaxed">
              {alert.message}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss pattern insight"
          className="rounded-md p-1 text-ink-muted hover:bg-indigo-100 hover:text-ink-primary transition-colors shrink-0"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-6">
        <button
          type="button"
          onClick={onQuickRecap}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Open Quick Recap
        </button>

        {onResetMemory ? (
          <button
            type="button"
            onClick={onResetMemory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset pattern memory
          </button>
        ) : null}
      </div>
    </aside>
  );
}
