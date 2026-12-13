"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, LifeBuoy, X } from "lucide-react";

export type TroubleCategory =
  | "unclear_question"
  | "unhelpful_explanation"
  | "bug_glitch"
  | "other";

const CATEGORY_OPTIONS: Array<{ id: TroubleCategory; label: string }> = [
  { id: "unclear_question", label: "Question is confusing" },
  { id: "unhelpful_explanation", label: "Explanation didn't help" },
  { id: "bug_glitch", label: "Something isn't working" },
  { id: "other", label: "Something else" },
];

const LOCAL_STORAGE_KEY = "ka-trouble-reports-v1";

interface TroubleReportModalProps {
  isOpen: boolean;
  questionId?: string;
  viewMode: "overview" | "practice";
  onClose: () => void;
}

export function TroubleReportModal({
  isOpen,
  questionId,
  viewMode,
  onClose,
}: TroubleReportModalProps) {
  const [category, setCategory] = useState<TroubleCategory | null>(null);
  const [message, setMessage] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function resetForm() {
    setCategory(null);
    setMessage("");
    setErrorText(null);
    setSubmitted(false);
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = message.trim();
    const selectedCategoryLabel =
      CATEGORY_OPTIONS.find((item) => item.id === category)?.label ?? "";

    const finalMessage = trimmed || selectedCategoryLabel;
    if (!finalMessage) {
      setErrorText("Please pick an option or describe what went wrong.");
      return;
    }

    setErrorText(null);
    setSubmitting(true);

    const payload = {
      category: category ?? "other",
      message: finalMessage,
      questionId,
      viewMode,
    };

    try {
      const existingRaw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      const existing = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
      existing.push({
        ...payload,
        submittedAt: new Date().toISOString(),
      });
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(existing));
    } catch {
      // Ignore storage quota errors cleanly.
    }

    try {
      await fetch("/api/trouble-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // Saved locally already; never block the learner with a network error.
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 py-6 backdrop-blur-[1px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="facing-trouble-title"
        className="w-full max-w-md rounded-xl border border-[#d6d8da] bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-brand-primary">
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="facing-trouble-title"
                className="text-base font-bold text-ink-primary"
              >
                Facing trouble?
              </h2>
              <p className="text-xs text-ink-muted">
                Tell us what felt confusing or didn&apos;t work as expected.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="rounded-md p-1 text-ink-muted hover:bg-slate-100 hover:text-ink-primary transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="px-5 py-6 space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-teal-600"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink-primary">
                  Thanks for letting us know!
                </p>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  We&apos;ve saved your note so we can improve your learning
                  experience.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-md border border-[#d6d8da] bg-white px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:bg-slate-50 transition-colors"
              >
                Send another note
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-md bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-5 py-4 space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink-secondary">
                What&apos;s getting in your way?
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_OPTIONS.map((opt) => {
                  const active = category === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setCategory(active ? null : opt.id);
                        if (errorText) setErrorText(null);
                      }}
                      aria-pressed={active}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-brand-primary bg-blue-50 text-brand-primary"
                          : "border-[#d6d8da] bg-white text-ink-secondary hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="trouble-note-input"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Tell us more
              </label>
              <textarea
                id="trouble-note-input"
                rows={3}
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value);
                  if (errorText) setErrorText(null);
                }}
                placeholder="Share the trouble or pain point you ran into..."
                className="w-full rounded-lg border border-[#d6d8da] bg-white px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
              {errorText ? (
                <p role="alert" className="text-xs font-medium text-rose-600">
                  {errorText}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-md border border-[#d6d8da] bg-white px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-60 transition-colors"
              >
                {submitting ? "Sending..." : "Submit issue"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
