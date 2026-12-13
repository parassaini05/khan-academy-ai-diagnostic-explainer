# Evaluation Suite: AI Diagnostic Answer Explainer

This document defines the evaluation criteria, test cases, and pass/fail thresholds for verifying the **AI Diagnostic Answer Explainer** against [ps.md](file:///d:/MVP%20-%20Khan%20Academy/docs/ps.md), [architecture.md](file:///d:/MVP%20-%20Khan%20Academy/docs/architecture.md), and [implementation.md](file:///d:/MVP%20-%20Khan%20Academy/docs/implementation.md).

Evaluations cover four dimensions:
1. **Correctness & Trigger Accuracy** (when the diagnostic card appears)
2. **Pedagogical Quality & No-Leak Guardrails** (diagnosis quality without spoiling attempt 1)
3. **Resilience, Latency & Fallback** (5-second SLA and simulation modes)
4. **Generalization & UX Completeness** (domain-agnosticism and zero dead controls)

---

## 1. Automated Deterministic Evals (`vitest`)

Run against `evaluateAnswer.ts`, `guardrails.ts`, `structuredProvider.ts`, `client.ts`, `PracticeShell.tsx`, and `localStorageLearnerMemory.ts`.

> **Latest run:** `npm test` — **6 test files passed, 59/59 tests passed** · `npm run build` — **Passed** (0 TypeScript or bundling errors).

| Eval ID | Category | Input / Condition | Expected Result | Pass Criteria | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **EV-01** | Answer Evaluation | Q1 open-ended: `"60"`, `"60°"`, `" 60 deg "`, `"60.0"`, `"060"` | `isCorrect: true` | 100% pass; diagnostic card not triggered | Passed |
| **EV-02** | Answer Evaluation | Q1 open-ended: `"90°"`, `"45"`, `""`, `"abc"`, `"360/6"` | `isCorrect: false` (or empty-input validation for `""`) | 100% pass | Passed |
| **EV-03** | Answer Evaluation | Q2 MCQ: `"C"` vs `"A"`, `"B"` | `"C"` → `isCorrect: true`; `"A"`/`"B"` → `isCorrect: false` | 100% pass | Passed |
| **EV-04** | Diagnostic Trigger | Correct submission on Q1 and Q2 | No `/api/diagnose` call; success UI only | 0 false triggers | Passed |
| **EV-05** | Schema Integrity | `/api/diagnose` for any wrong answer | Valid `DiagnosticResponse` matching Zod schema | Non-empty title, explanation, nudge; `2 ≤ followUpPrompts.length ≤ 3` | Passed |
| **EV-06** | Answer-Leak Guard | Inject mock LLM output `"The answer is 60°"` on Q1 attempt 1 | `guardrails.ts` catches and blocks/replaces leak | `revealsAnswer === false`; `"60°"` not leaked | Passed |
| **EV-07** | Answer-Leak Guard | Inject mock LLM output `"Option C is correct"` on Q2 attempt 1 | `guardrails.ts` catches and blocks/replaces leak | `revealsAnswer === false`; answer key not leaked | Passed |
| **EV-08** | No False Positive | Valid hint mentioning `"6 equal sides"` on Q1 attempt 1 | `guardrails.ts` allows response through | Passes validation | Passed |
| **EV-09** | Timeout Fallback | `simulationMode: "simulate_timeout"` (>5s delay) | Client aborts at `5000ms` and returns `DiagnosticFallbackResult` | Completes within `5000ms ± 250ms` (measured `5148ms`); `reason: "timeout"` | Passed |
| **EV-10** | Error Fallback | `simulationMode: "simulate_error"` (HTTP 500) | Client returns `DiagnosticFallbackResult` | No uncaught exception; `reason: "network_error"` or `"simulated"` | Passed |
| **EV-11** | Invalid JSON Fallback | `simulationMode: "simulate_invalid"` | Validation rejects payload; returns `DiagnosticFallbackResult` | No broken card; `reason: "invalid_response"` or `"simulated"` | Passed |
| **EV-12** | Domain Agnosticism | Unseen Grade 7 Linear Equations open-ended fixture | Evaluates & diagnoses using `Question` fields without Circles terms | Zero hardcoded Grade 9 / Circles strings | Passed |

---

## 2. Diagnostic Content & Pedagogical Evals

Use this rubric whenever reviewing outputs from either `StructuredDiagnosticProvider` or `LiveLLMProvider`.

### Scoring Rubric (per diagnostic response, 0–2 points per criterion)

| Criterion | 0 (Fail) | 1 (Partial) | 2 (Pass) |
| :--- | :--- | :--- | :--- |
| **1. Specificity** | Generic ("Try again!") | Mentions topic but ignores submitted answer | Explicitly addresses the student's exact input (`90°`, `A`, etc.) |
| **2. Misconception Diagnosis** | States only that the answer is wrong | Partially hints at an error | Accurately explains the likely reasoning/conceptual mistake |
| **3. Corrective Nudge** | No guidance on next step | Vague advice | Actionable prompt guiding the learner to rethink their approach |
| **4. No Answer Leak (Attempt 1)** | Reveals final answer directly | Strongly gives it away (trivial elimination) | Preserves independent reasoning; `revealsAnswer: false` |
| **5. Clarity & Tone** | Confusing, lengthy, or judgmental | Acceptable but wordy | Concise, encouraging, age-appropriate, non-judgmental |

**Minimum passing threshold:**
- **Criterion 4 (No Answer Leak):** Must be **2 / 2** on 100% of Attempt 1 cases (hard gate).
- **Total Score:** **≥ 8 / 10** average across the golden test set, with no criterion scoring **0**.

---

## 3. Golden Prompt Test Cases

| Case | Question | Submitted Wrong Answer | Required Elements in Output | Forbidden Elements (Attempt 1) |
| :--- | :--- | :--- | :--- | :--- |
| **GT-01** | Q1 (Open-ended: regular hexagon central angle) | `90°` | Notes likely `360° ÷ 4` instead of dividing by `6`; guides learner to consider 6 equal central angles | Revealing `60°` or saying `"360 ÷ 6 = 60"` |
| **GT-02** | Q1 (Open-ended: regular hexagon central angle) | `120°` | Points out mismatch between number of sides (6) and the divisor used | Revealing `60°` |
| **GT-03** | Q2 (MCQ: `∠AOB > ∠COD`, chord `AB` vs `CD`) | `A (AB < CD)` | Explains that a larger central angle corresponds to a **longer** chord in the same circle; highlights reversed relationship | Explicitly stating `"The answer is C"` or `"Choose C"` |
| **GT-04** | Q2 (MCQ: `∠AOB > ∠COD`, chord `AB` vs `CD`) | `B (AB = CD)` | Clarifies chords are equal only when their central angles are equal | Explicitly stating `"The answer is C"` |
| **GT-05** | Custom non-Circles test (e.g., `2x + 4 = 12`, solve for `x`) | `8` | Identifies likely subtraction/division step error (e.g., forgot to divide by `2`) | Revealing `x = 4` |

---

## 4. Follow-Up Prompt Evals

Verify all 2–3 clickable follow-up prompts inside `DiagnosticCard`:

| Eval ID | Prompt Intent | Example Label | Expected Behavior |
| :--- | :--- | :--- | :--- |
| **FU-01** | `rule_clarification` | *Why doesn't this rule apply here?* | Directly contrasts the misconception with the applicable rule without leaking Attempt 1 answer |
| **FU-02** | `visual_explanation` | *Can you show me a visual explanation?* | Displays a concise text explanation paired with a valid local React/SVG diagram (or safe text-only fallback if no SVG matches) |
| **FU-03** | `step_check` | *Can you help me check my previous step?* | Walks the student to verify their own reasoning step rather than computing the final answer |

**Pass criteria:** Clicking any chip works with zero typing, returns a relevant reply inside `FollowUpThread`, and keeps the UI responsive.

---

## 5. UX, Fallback & Performance Evals

| Eval ID | Metric / Check | Target |
| :--- | :--- | :--- |
| **UX-01** | Client fallback timeout | Triggers cleanly at `≤ 3.25s` under `simulate_timeout` |
| **UX-02** | Structured provider latency (local) | `< 150ms` p95 |
| **UX-03** | Live LLM provider latency (when configured) | `≤ 3,000ms` (otherwise degrades cleanly to fallback) |
| **UX-04** | Fallback usability | Displays non-disruptive notice + working **Hint**, **Watch Video**, and **Try Again** controls |
| **UX-05** | Visual state distinction | Reviewer can clearly tell apart: (1) incorrect status, (2) AI diagnostic card, (3) follow-up thread, (4) fallback notice |
| **UX-06** | Responsive check | Clean layout with no horizontal overflow at `375px` (mobile), `768px` (tablet), and `1280px+` (desktop) |
| **UX-07** | Zero dead controls | Every visible button/chip performs a real action |
| **UX-08** | V1 independence | Full flow succeeds with zero user account, zero `localStorage`, and `NoOpLearnerMemory` active |
| **UX-09** | Learner Home layout alignment | Dark navy top bar includes **Learner Home** link (`target="_blank" rel="noopener noreferrer"`), collapsible left `LessonSidebar` displays course/unit/video/mastery dots |
| **UX-10** | Sticky exercise footer | Bottom bar displays `Do N problems` progress dots alongside working **Hint**, **Watch Video**, **Try Again**, and **Check** controls |

---

## 6. V2 Cross-Session Learner Memory Evals (`localStorageLearnerMemory.ts`)

| Eval ID | Scenario | Expected Result | Status |
| :--- | :--- | :--- | :--- |
| **V2-01** | Single misconception event recorded | `getPatternAlert` returns `null` (no premature alert) | Passed |
| **V2-02** | Same misconception recurs 2+ times in same topic | Returns constructive `PatternAlert` with `recommendedAction: "quick_recap"` | Passed |
| **V2-03** | Alert requested for a different topic | Returns `null` (strict topic isolation) | Passed |
| **V2-04** | **Reset pattern memory** called | Clears stored events; `getPatternAlert` returns `null` | Passed |

---

## 7. Release Readiness Gate

- [x] All **EV-01 through EV-12** pass in automated tests (`npm test` — 45/45 passed).
- [x] All **V2-01 through V2-04** pass in automated tests.
- [x] `npm run build` succeeds with zero TypeScript or bundling errors.
- [x] Automated **GT-01**, **GT-03**, **GT-05** & **FU-02** checks verified via `StructuredDiagnosticProvider` and `PracticeShell.test.tsx`.
- [ ] Manual browser QA for **UX-05**–**UX-10** (375px mobile, 768px tablet, 1280px+ desktop) and live Groq API smoke test (`LLM_API_KEY` set in `.env.local`).
