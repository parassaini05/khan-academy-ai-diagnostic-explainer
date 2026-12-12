"use client";

import { useState } from "react";
import { ChevronDown, Lightbulb, PlayCircle, X } from "lucide-react";
import type { HintItem } from "@/lib/diagnostic/types";

interface ResourcePanelProps {
  hints: HintItem[];
  videoUrl?: string;
  videoTitle?: string;
  isOpen: boolean;
  highlighted?: boolean;
  onClose: () => void;
}

export function ResourcePanel({
  hints,
  videoUrl,
  videoTitle,
  isOpen,
  highlighted = false,
  onClose,
}: ResourcePanelProps) {
  const [revealedCount, setRevealedCount] = useState(1);

  if (!isOpen || (hints.length === 0 && !videoUrl)) {
    return null;
  }

  const visibleHints = hints.slice(0, revealedCount);
  const hasMoreHints = revealedCount < hints.length;

  return (
    <aside
      aria-label="Hints and video resources"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      className={`rounded-xl border p-5 space-y-4 transition-colors ${
        highlighted
          ? "border-amber-300 bg-amber-50/70"
          : "border-surface-border bg-surface-card shadow-card"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink-primary">
            {highlighted
              ? "Helpful Hints & Video"
              : "Hints & Learning Resources"}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close hints panel"
          className="rounded-md p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink-primary transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {visibleHints.length > 0 ? (
        <ol className="space-y-3">
          {visibleHints.map((hint, index) => (
            <li
              key={hint.id}
              className="rounded-lg border border-surface-border bg-white px-4 py-3 text-sm text-ink-primary space-y-1"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                {hint.label || `Hint ${index + 1}`}
              </p>
              <p className="leading-relaxed text-ink-secondary">
                {hint.content}
              </p>
            </li>
          ))}
        </ol>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        {hasMoreHints ? (
          <button
            type="button"
            onClick={() => setRevealedCount((c) => Math.min(c + 1, hints.length))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-white px-3 py-1.5 text-xs font-semibold text-ink-primary hover:bg-surface-subtle transition-colors"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            Show next hint ({hints.length - revealedCount} left)
          </button>
        ) : null}

        {videoUrl ? (
          <a
            href={videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary hover:text-brand-primary-hover"
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            {videoTitle ?? "Watch Video Lesson"}
          </a>
        ) : null}
      </div>
    </aside>
  );
}
