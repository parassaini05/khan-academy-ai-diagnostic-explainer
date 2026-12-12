"use client";

import { Info, Lightbulb, PlayCircle } from "lucide-react";
import { DiagnosticVisualAid } from "@/components/diagnostic/DiagnosticVisualAid";
import type {
  DiagnosticFallbackResult,
  FollowUpResponse,
} from "@/lib/diagnostic/types";

export interface FollowUpThreadItem {
  promptId: string;
  promptLabel: string;
  response?: FollowUpResponse;
  fallback?: DiagnosticFallbackResult;
}

interface FollowUpThreadProps {
  items: FollowUpThreadItem[];
  hasHints: boolean;
  videoUrl?: string;
  onOpenHints: () => void;
}

export function FollowUpThread({
  items,
  hasHints,
  videoUrl,
  onOpenHints,
}: FollowUpThreadProps) {
  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="space-y-3 border-t border-blue-200/80 pt-4 mt-2"
    >
      {items.map((item) => (
        <div key={item.promptId} className="space-y-1.5">
          <p className="text-xs font-semibold text-ink-primary">
            You asked: <span className="font-medium text-ink-secondary">{item.promptLabel}</span>
          </p>

          {item.response ? (
            <div className="rounded-lg border border-blue-200/80 bg-white px-4 py-3 text-sm text-ink-secondary leading-relaxed">
              <p>{item.response.reply}</p>
              {item.response.visualAid ? (
                <DiagnosticVisualAid visualAid={item.response.visualAid} />
              ) : null}
            </div>
          ) : item.fallback ? (
            <div className="rounded-lg border border-status-fallback-border bg-status-fallback-bg px-4 py-3 text-xs sm:text-sm text-status-fallback space-y-2">
              <p className="flex items-start gap-2">
                <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{item.fallback.message}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                {hasHints ? (
                  <button
                    type="button"
                    onClick={onOpenHints}
                    className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:underline"
                  >
                    <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                    Hint
                  </button>
                ) : null}
                {videoUrl ? (
                  <a
                    href={videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline"
                  >
                    <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Watch Video
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
