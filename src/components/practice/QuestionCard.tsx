"use client";

import type { RefObject } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import type { MasteryLevel, Question } from "@/lib/diagnostic/types";
import { MAX_OPEN_ENDED_LENGTH } from "@/lib/evaluation/evaluateAnswer";

export type QuestionFeedbackState =
  | "idle"
  | "evaluating"
  | "correct"
  | "incorrect"
  | "diagnosing";

interface QuestionCardProps {
  question: Question;
  answer: string;
  onAnswerChange: (value: string) => void;
  onSubmit: () => void;
  status: QuestionFeedbackState;
  masteryLevel: MasteryLevel;
  attemptNumber: number;
  validationMessage: string | null;
  isPermanentlyLocked?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
}

export function QuestionCard({
  question,
  answer,
  onAnswerChange,
  onSubmit,
  status,
  attemptNumber,
  validationMessage,
  isPermanentlyLocked = false,
  inputRef,
}: QuestionCardProps) {
  const isLocked =
    isPermanentlyLocked ||
    status === "evaluating" ||
    status === "diagnosing" ||
    status === "correct";

  return (
    <section
      aria-labelledby={`question-heading-${question.id}`}
      className="w-full space-y-6"
    >
      {/* Centered bold exercise title matching Khan Academy screenshot */}
      <div className="text-center pb-4 border-b border-[#e5e7eb] space-y-1">
        <h1
          id={`question-heading-${question.id}`}
          className="text-2xl sm:text-[28px] font-bold text-[#21242c] tracking-tight"
        >
          {question.skill ?? question.topic}
        </h1>
        {attemptNumber > 0 ? (
          <p className="text-xs text-ink-muted">Attempt {attemptNumber}</p>
        ) : null}
      </div>

      {/* Prompt */}
      <p className="text-[16px] sm:text-[17px] text-[#21242c] font-normal leading-relaxed">
        {question.prompt}
      </p>

      {/* Input area */}
      {isPermanentlyLocked ? (
        <div className="pt-2 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Your submitted answer (locked)
          </p>
          <div className="inline-flex items-center gap-2 rounded-md border border-[#d6d8da] bg-[#f5f6f8] px-4 py-2.5 text-base font-semibold text-[#21242c]">
            <span>
              {question.type === "mcq"
                ? (() => {
                    const matched = question.options.find(
                      (o) =>
                        o.id.toUpperCase() === answer.trim().toUpperCase()
                    );
                    return matched
                      ? `${matched.id}: ${matched.label}`
                      : answer;
                  })()
                : `${answer}${
                    question.unitSymbol && !answer.includes(question.unitSymbol)
                      ? question.unitSymbol
                      : ""
                  }`}
            </span>
          </div>
        </div>
      ) : question.type === "open_ended" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!isLocked) onSubmit();
          }}
          className="pt-2 space-y-2"
        >
          <label
            htmlFor={`answer-input-${question.id}`}
            className="block text-sm font-bold text-[#21242c]"
          >
            Your answer
          </label>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full sm:max-w-xs">
            <input
              ref={inputRef}
              id={`answer-input-${question.id}`}
              type="text"
              value={answer}
              onChange={(e) => onAnswerChange(e.target.value)}
              maxLength={MAX_OPEN_ENDED_LENGTH}
              disabled={isLocked}
              placeholder={
                question.unitSymbol
                  ? `e.g. 90${question.unitSymbol}`
                  : "Type your answer"
              }
              autoComplete="off"
              className="w-full rounded-md border border-[#babec2] bg-white px-3.5 py-2.5 text-base text-[#21242c] placeholder:text-ink-muted disabled:bg-slate-50 disabled:text-ink-secondary focus:border-brand-primary"
            />
            {question.unitLabel ? (
              <span className="text-sm text-ink-secondary shrink-0">
                {question.unitLabel}
              </span>
            ) : null}
          </div>
        </form>
      ) : (
        <fieldset disabled={isLocked} className="pt-2">
          <legend className="text-sm font-bold text-[#21242c] mb-3">
            Choose 1 answer:
          </legend>
          <div className="divide-y divide-[#d6d8da] border-t border-b border-[#d6d8da]">
            {question.options.map((option) => {
              const isSelected =
                answer.trim().toUpperCase() === option.id.toUpperCase();
              const isCorrectSelected = isSelected && status === "correct";
              const isWrongSelected =
                isSelected &&
                (status === "incorrect" || status === "diagnosing");

              let rowText = "text-[#21242c]";
              let circleStyle = "border-[#8b9099] text-[#21242c] bg-white";

              if (isCorrectSelected) {
                rowText = "text-status-correct font-semibold";
                circleStyle =
                  "border-status-correct bg-status-correct text-white";
              } else if (isWrongSelected) {
                rowText = "text-brand-primary font-semibold";
                circleStyle =
                  "border-brand-primary bg-brand-primary text-white";
              } else if (isSelected) {
                rowText = "text-brand-primary font-semibold";
                circleStyle =
                  "border-brand-primary bg-brand-primary text-white";
              }

              return (
                <label
                  key={option.id}
                  className={`flex items-center gap-4 px-2 py-4 cursor-pointer hover:bg-slate-50/70 transition-colors ${
                    isLocked ? "cursor-default" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name={`mcq-${question.id}`}
                    value={option.id}
                    checked={isSelected}
                    onChange={() => onAnswerChange(option.id)}
                    disabled={isLocked}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors ${circleStyle}`}
                  >
                    {option.id}
                  </span>
                  <span className={`text-[15px] sm:text-base ${rowText}`}>
                    {option.label}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* Inline validation / correctness status */}
      {validationMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-status-incorrect-border bg-status-incorrect-bg px-3.5 py-2.5 text-sm text-status-incorrect"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{validationMessage}</span>
        </div>
      ) : null}

      {status === "correct" ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-md border border-status-correct-border bg-status-correct-bg px-4 py-3 text-sm font-medium text-status-correct"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>Great work! Your answer is correct.</span>
        </div>
      ) : null}

      {status === "incorrect" || status === "diagnosing" ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-md border border-status-incorrect-border bg-status-incorrect-bg px-4 py-3 text-sm font-medium text-status-incorrect"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Not quite yet — check the diagnostic panel on the right and give it
            another try.
          </span>
        </div>
      ) : null}
    </section>
  );
}
