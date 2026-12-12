"use client";

import { MessageSquarePlus } from "lucide-react";
import type { FollowUpPrompt } from "@/lib/diagnostic/types";

interface FollowUpChipsProps {
  prompts: FollowUpPrompt[];
  askedIds: string[];
  loadingPromptId: string | null;
  onSelectPrompt: (prompt: FollowUpPrompt) => void;
}

export function FollowUpChips({
  prompts,
  askedIds,
  loadingPromptId,
  onSelectPrompt,
}: FollowUpChipsProps) {
  if (prompts.length === 0) return null;

  const isBusy = loadingPromptId !== null;

  return (
    <div className="space-y-2 pt-1">
      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-status-diagnostic">
        <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
        Ask a follow-up (one tap)
      </p>
      <div className="flex flex-wrap gap-2">
        {prompts.map((prompt) => {
          const isAsked = askedIds.includes(prompt.id);
          const isLoading = loadingPromptId === prompt.id;

          return (
            <button
              key={prompt.id}
              type="button"
              onClick={() => onSelectPrompt(prompt)}
              disabled={isBusy || isAsked}
              className={`rounded-full border px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors text-left ${
                isAsked
                  ? "border-blue-200 bg-blue-100/60 text-blue-700/70 cursor-default"
                  : isLoading
                    ? "border-brand-primary bg-white text-brand-primary"
                    : "border-blue-300 bg-white text-status-diagnostic hover:bg-blue-50 hover:border-brand-primary disabled:opacity-60 disabled:cursor-not-allowed"
              }`}
            >
              {isLoading ? "Thinking…" : prompt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
