# Implementation Plan: AI Diagnostic Answer Explainer

This plan translates [ps.md](file:///d:/MVP%20-%20Khan%20Academy/docs/ps.md) and [architecture.md](file:///d:/MVP%20-%20Khan%20Academy/docs/architecture.md) into a step-by-step build sequence for the **V1 MVP**.

> **Priority rule:** Complete and verify the full V1 experience (practice UI, MCQ & open-ended diagnostics, one-tap follow-ups, and 3-second failure fallback) before doing any V2 work.

---

## 1. Prerequisites & Environment

- **Runtime:** Node.js 18+ (20 LTS recommended) and `npm` / `pnpm`.
- **Optional environment variables** (`.env.local` — never commit real keys):

```env
# Optional: omit to run on StructuredDiagnosticProvider offline
LLM_API_KEY=
LLM_API_BASE_URL=
LLM_MODEL=
```

- **Key packages:**
  - Runtime: `next`, `react`, `react-dom`, `zod`, `lucide-react` (clean icons)
  - Dev / Test: `typescript`, `tailwindcss`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`

---

## 2. Phased Build Plan

### Phase 1 — Project Scaffolding & Configuration

- [x] Initialize Next.js (App Router) with TypeScript and Tailwind CSS in the repository root.
- [x] Install `zod` and `lucide-react` (plus `vitest` and React Testing Library for tests).
- [x] Configure clean Khan Academy-inspired design tokens in `src/app/globals.css` (calm neutrals, high-contrast primary accent, distinct semantic colors for *correct*, *incorrect*, *AI diagnostic*, and *fallback* states).
- [x] Configure `src/app/layout.tsx` with responsive viewport settings and clean typography.
- [x] Add `.env.example` documenting optional LLM provider variables.

**Exit criteria:** `npm run dev` boots cleanly and renders a styled placeholder page on desktop and mobile widths.

---

### Phase 2 — Core Contracts, Seed Data & Evaluation Logic

- [x] **`src/lib/diagnostic/types.ts`**
  - Define `Question` discriminated union (`OpenEndedQuestion | McqQuestion`).
  - Define `DiagnosticRequest`, `DiagnosticResponse`, `DiagnosticFallbackResult`, `FollowUpPrompt`, `FollowUpRequest`, `FollowUpResponse`, and `SimulationMode`.
  - Export matching Zod schemas for runtime request/response validation.
- [x] **`src/data/sampleQuestions.ts`**
  - Add the two NCERT Grade 9 Circles demonstration questions from [ps.md](file:///d:/MVP%20-%20Khan%20Academy/docs/ps.md):
    1. **Q1 (Open-ended):** Regular hexagon inscribed in a circle — correct: `60°` (accept `"60"`, `"60°"`, `"60 deg"`), demo wrong input: `90°`.
    2. **Q2 (MCQ):** Chord `AB` vs `CD` with `∠AOB > ∠COD` — correct: `C (AB > CD)`, demo wrong input: `A (AB < CD)`.
  - Include realistic `hints`, `videoUrl`/`videoTitle`, `conceptSummary`, and optional MCQ `misconceptionHint` metadata.
  - Keep structure 100% generic so any grade, subject, or chapter can be appended without code changes.
  - *(Optional sanity check)* Include a placeholder test fixture in unit tests for a non-Circles question (e.g., Algebra or Fractions) to confirm domain-agnostic rendering.
- [x] **`src/lib/evaluation/evaluateAnswer.ts`**
  - Normalize open-ended strings (trim whitespace, strip degree symbols/units, case-insensitive).
  - Match against `acceptedAnswers` for open-ended questions and `correctOptionId` for MCQ.
  - Return `{ isCorrect, normalizedInput }`.
- [x] **`src/lib/memory/learnerMemoryPort.ts`**
  - Define `LearnerPatternEvent`, `PatternAlert`, and `LearnerMemoryPort`.
  - Export `NoOpLearnerMemory` so V1 has zero runtime dependency on V2.

**Exit criteria:** Unit tests pass for `evaluateAnswer` on both sample questions (including formatting variants like `"60"`, `"60°"`, `" 60 deg "`) and an unrelated sample question.

---

### Phase 3 — Diagnostic Engine, Guardrails & API Routes

- [x] **`src/lib/diagnostic/providers/interface.ts`**
  - Define `DiagnosticProvider` with `diagnose(req)` and `followUp(req)`.
- [x] **`src/lib/diagnostic/guardrails.ts`**
  - Zod-validate provider payloads.
  - Enforce `revealsAnswer === false` when `attemptNumber === 1`.
  - Add a heuristic answer-leak check: reject/redact responses that reveal the exact `correctAnswer` (open-ended) or explicitly name `correctOptionId` as the right choice (MCQ) on the first wrong attempt.
  - Guarantee 2–3 non-empty `followUpPrompts`.
- [x] **`src/lib/diagnostic/providers/structuredProvider.ts`**
  - Implement dynamic rule-based diagnostics (default when no `LLM_API_KEY` is set):
    - **Open-ended numeric logic:** detect common divisor/ratio mistakes (e.g., dividing `360°` by `4` instead of `6` → `90°`, off-by-factor, or general angle/value mismatch) and return targeted guidance without revealing `60°`.
    - **MCQ option analysis:** read `misconceptionHint` for the selected option (e.g., `A` → reversed central angle-to-chord length relationship) and guide re-evaluation of options without revealing `C`.
    - **Generic fallback:** produce a question-aware conceptual nudge for any unseen question lacking custom hints.
  - Provide contextual answers and safe `svgMarkupId` references for the 3 follow-up intents:
    1. `rule_clarification` — *Why doesn't this rule apply here?*
    2. `visual_explanation` — *Can you show me a visual explanation?*
    3. `step_check` — *Can you help me check my previous step?*
- [x] **`src/lib/diagnostic/promptBuilder.ts`** & **`src/lib/diagnostic/providers/llmProvider.ts`**
  - Build domain-agnostic system/user prompts instructing the LLM to diagnose the student's specific input, avoid revealing the answer on attempt 1, and return strict JSON matching `DiagnosticResponse` / `FollowUpResponse`.
  - Wire up a clean `fetch` integration point guarded by `process.env.LLM_API_KEY`.
- [x] **`src/app/api/diagnose/route.ts`** & **`src/app/api/follow-up/route.ts`**
  - Validate incoming request body with Zod.
  - Handle `simulationMode`:
    - `simulate_timeout`: delay > `3200ms` so the client `AbortController` triggers fallback.
    - `simulate_error`: return HTTP `500`.
    - `simulate_invalid`: return malformed JSON / missing required fields.
  - Select `LiveLLMProvider` if `LLM_API_KEY` is set; otherwise `StructuredDiagnosticProvider`.
  - Run output through `guardrails.ts` and record `latencyMs` and `source`.
- [x] **`src/lib/diagnostic/client.ts`**
  - Wrap `fetch` with a `3000ms` `AbortController`.
  - Catch abort/timeout, HTTP errors, network failures, and Zod failures; always resolve to a typed `DiagnosticFallbackResult` rather than throwing unhandled errors to the UI.

**Exit criteria:** Calling `/api/diagnose` returns valid, leak-free diagnostics for Q1 (`90°`) and Q2 (`A`), and deterministically triggers fallback for all 3 simulation modes.

---

### Phase 4 — Practice Interface & Controls

- [x] **`src/components/practice/QuestionCard.tsx`**
  - Display subject/grade/topic badge (data-driven), prompt text, and either MCQ radio cards or an open-ended input field.
  - Show inline incorrect/correct styling distinct from the AI Diagnostic Card.
  - Disable/lock appropriately during `evaluating` or `diagnosing`.
- [x] **`src/components/practice/ActionBar.tsx`**
  - Implement functional **Check**, **Try Again**, **Hint**, and **Watch Video** controls.
  - Ensure **Try Again** clears the active feedback/diagnostic/fallback state and returns focus to the input.
- [x] **`src/components/practice/ResourcePanel.tsx`**
  - Expandable/drawer panel displaying existing progressive **Hints** and the **Watch Video** link (works independently of AI).
  - Supports a highlighted state when fallback activates.
- [x] **`src/components/dev/SimulationToggle.tsx`**
  - Compact reviewer control labeled **Test AI Failure / Simulate Timeout** with modes: `Normal`, `Simulate Timeout (>3s)`, `Simulate Error`, `Simulate Invalid Response`.
- [x] **`src/components/practice/PracticeShell.tsx`**
  - Orchestrate the UI state machine from [architecture.md](file:///d:/MVP%20-%20Khan%20Academy/docs/architecture.md):
    `idle` → `evaluating` → `correct` | `diagnosing` → `diagnostic_ready` | `fallback_active` (+ `follow_up_loading`).
  - Include a **Learner Home** navigation link pointing to `https://www.khanacademy.org/profile/me/courses?learn=1` (`target="_blank" rel="noopener noreferrer"`).
  - Provide working question switcher (`Question 1`, `Question 2`) and attempt counter.

**Exit criteria:** Student can navigate questions, answer MCQ & open-ended items, open Hints/Video, submit answers, and retry with zero non-functional buttons.

---

### Phase 5 — AI Diagnostic Card, Follow-Ups & Fallback UX

- [x] **`src/components/diagnostic/DiagnosticSkeleton.tsx`**
  - Clean loading state shown while diagnosing (max 3 seconds).
- [x] **`src/components/diagnostic/DiagnosticCard.tsx`**
  - Render **only** on incorrect answers when diagnosis succeeds.
  - Clearly label as AI Diagnostic Guidance.
  - Display `misconceptionTitle`, contextual `explanation`, and `correctiveNudge`.
  - Include subtle source badge (`Structured Engine` or `Live AI`) for reviewer transparency.
- [x] **`src/components/diagnostic/FollowUpChips.tsx`**
  - Render the 2–3 clickable one-tap follow-up prompts inside the card.
  - Show inline busy state while a follow-up request is in flight.
- [x] **`src/components/diagnostic/FollowUpThread.tsx`**
  - Display follow-up Q&A replies inside the diagnostic card.
  - Render allowlisted local React/SVG visual components for `visual_explanation` responses (e.g., circle divided into 6 equal sectors vs. 4 quadrants for Q1; circle comparing larger vs. smaller central angle/chord for Q2). Never inject raw LLM HTML/SVG.
- [x] **`src/components/diagnostic/DiagnosticFallback.tsx`**
  - Non-disruptive notice explaining that the AI explanation is temporarily unavailable.
  - Direct quick-action buttons to open **Hint** and **Watch Video**, plus **Try Again** so the learner is never blocked.

**Exit criteria:** Full V1 diagnostic, follow-up, visual explanation, and fallback loops work end-to-end inside `PracticeShell`.

---

### Phase 6 — Responsive Design & Accessibility Polish

- [x] Verify layout across **desktop** (`≥1024px`), **tablet** (`768px`), and **mobile** (`375px`) viewports — no horizontal overflow or cramped inputs.
- [x] Ensure keyboard navigation works for MCQ options, submit/retry buttons, follow-up chips, and resource panel.
- [x] Add `aria-live="polite"` announcements for diagnostic card appearance, follow-up replies, and fallback messages.
- [x] Verify clear visual separation between:
  1. Incorrect answer feedback
  2. AI Diagnostic Card
  3. Follow-up thread
  4. Fallback state

---

### Phase 7 — Testing & Verification

- [x] **Unit tests (`vitest`):**
  - `evaluateAnswer.ts`: exact match, normalized variants (`"60"`, `"60°"`), wrong inputs, MCQ matching.
  - `guardrails.ts`: valid payload passes, missing fields rejected, attempt-1 answer leak blocked.
  - `structuredProvider.ts`: Q1 `90°` mentions divisor `4` vs `6` without leaking `60°`; Q2 `A` explains reversed relationship without leaking `C`.
  - `client.ts`: aborts at `3000ms` and returns `DiagnosticFallbackResult`.
- [x] **Component / integration tests (`@testing-library/react`):**
  - Correct submission shows success and does **not** render `DiagnosticCard`.
  - Incorrect submission triggers loading → `DiagnosticCard` with 2–3 follow-up chips.
  - Clicking a follow-up chip appends a reply inside `FollowUpThread`.
  - `simulate_timeout`, `simulate_error`, and `simulate_invalid` all transition to `DiagnosticFallback` with working Hint/Video actions.
- [x] **Production build check:** Run `npm run build` and verify zero TypeScript or bundling errors.

---

### Phase 8 — V2 Cross-Session Learner Memory *(Planned — Out of Scope for V1)*

Do **not** implement during the V1 build. Once V1 is approved and stable:

- [x] Implement `LocalStorageLearnerMemory` (or backend store) conforming to `LearnerMemoryPort`.
- [x] Record misconception tags across questions and sessions.
- [x] Surface constructive, non-judgmental pattern alerts with recap/targeted-practice actions.

---

## 3. Requirement Traceability Matrix

| `ps.md` Requirement | Implementation Location | Verification |
| :--- | :--- | :--- |
| MCQ & open-ended practice UI | `QuestionCard.tsx`, `PracticeShell.tsx` | Manual + component test |
| Check, Try Again, Hint, Watch Video | `ActionBar.tsx`, `ResourcePanel.tsx` | Click-through QA (no dead buttons) |
| Diagnostic card only on wrong answers | `PracticeShell.tsx`, `DiagnosticCard.tsx` | Submit right vs wrong answers |
| No final answer leak on attempt 1 | `guardrails.ts`, `promptBuilder.ts`, `structuredProvider.ts` | Unit test on Q1 & Q2 |
| 2–3 clickable follow-up prompts | `FollowUpChips.tsx`, `FollowUpThread.tsx`, `/api/follow-up` | Click every chip |
| 3-second failure / latency fallback | `client.ts`, `DiagnosticFallback.tsx` | `SimulationToggle` timeout/error/invalid |
| Test AI Failure / Simulate Timeout control | `SimulationToggle.tsx` | Toggle all 3 failure modes |
| Domain-agnostic (not hardcoded to Gr. 9 Circles) | `types.ts`, `sampleQuestions.ts`, `promptBuilder.ts` | Add non-Circles test question |
| Clean API integration seam for live LLM | `llmProvider.ts`, `interface.ts` | Swap provider via `LLM_API_KEY` |
| V1 independent of V2 learner memory | `learnerMemoryPort.ts` (`NoOpLearnerMemory`) | Runs with zero storage/profile |

---

## 4. Definition of Done (V1 MVP)

- [x] Q1 (`90°`) diagnoses the `360° ÷ 4` vs `6` error and guides without revealing `60°`.
- [x] Q2 (`A`) diagnoses the reversed central-angle/chord relationship and guides without revealing `C`.
- [x] Correct answers (`60°`, `C`) show success feedback without opening the diagnostic card.
- [x] Every diagnostic card renders 2–3 working one-tap follow-up prompts.
- [x] Simulated timeout (>3s), server error, and invalid response all fall back smoothly within ~3 seconds to **Hint** and **Watch Video** links.
- [x] Responsive and visually distinct across desktop, tablet, and mobile.
- [x] `npm test` and `npm run build` pass cleanly.
