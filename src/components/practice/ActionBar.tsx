"use client";

import { PlayCircle } from "lucide-react";

interface ActionBarProps {
  canCheck: boolean;
  isBusy: boolean;
  isCorrect: boolean;
  showTryAgain: boolean;
  hasHints: boolean;
  hasVideo: boolean;
  hintsOpen: boolean;
  onCheck: () => void;
  onTryAgain: () => void;
  onToggleHints: () => void;
  videoUrl?: string;
}

export function ActionBar({
  canCheck,
  isBusy,
  isCorrect,
  showTryAgain,
  hasHints,
  hasVideo,
  hintsOpen,
  onCheck,
  onTryAgain,
  onToggleHints,
  videoUrl,
}: ActionBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 sm:gap-5">
      {hasVideo && videoUrl ? (
        <a
          href={videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-secondary hover:text-brand-primary transition-colors"
        >
          <PlayCircle className="h-4 w-4" aria-hidden="true" />
          Watch Video
        </a>
      ) : null}

      {hasHints ? (
        <button
          type="button"
          onClick={onToggleHints}
          aria-expanded={hintsOpen}
          className="text-sm font-semibold text-brand-primary hover:text-brand-primary-hover transition-colors"
        >
          {hintsOpen ? "Hide Hint" : "Hint"}
        </button>
      ) : null}

      {showTryAgain ? (
        <button
          type="button"
          onClick={onTryAgain}
          className="rounded-md border border-brand-primary bg-white px-4 py-2 text-sm font-semibold text-brand-primary hover:bg-brand-primary-soft transition-colors"
        >
          Try Again
        </button>
      ) : null}

      {!isCorrect ? (
        <button
          type="button"
          onClick={onCheck}
          disabled={!canCheck || isBusy}
          className="rounded-md bg-brand-primary px-6 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:bg-[#babec2] disabled:cursor-not-allowed transition-colors"
        >
          {isBusy ? "Checking..." : "Check"}
        </button>
      ) : null}
    </div>
  );
}
