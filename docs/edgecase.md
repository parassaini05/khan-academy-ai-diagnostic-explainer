# Edge Cases: AI Diagnostic Answer Explainer

This document catalogs edge cases for the **AI Diagnostic Answer Explainer** defined in [architecture.md](file:///d:/MVP%20-%20Khan%20Academy/docs/architecture.md) and [implementation.md](file:///d:/MVP%20-%20Khan%20Academy/docs/implementation.md), along with the expected handling for each.

---

## 1. Input & Answer Evaluation Edge Cases (`evaluateAnswer.ts`)

| ID | Scenario | Expected Handling |
| :--- | :--- | :--- |
| **EC-01** | Empty or whitespace-only open-ended submission (`""`, `"   "`) | Do not trigger diagnosis or consume an attempt. Show inline validation prompt asking the learner to enter an answer. |
| **EC-02** | Equivalent formatting for correct open-ended answer (`"60"`, `"60°"`, `" 60 deg "`, `"60.0"`, `"60 degrees"`) | Normalize whitespace, case, and degree units before comparing; mark **correct** and do **not** show the diagnostic card. |
| **EC-03** | Non-numeric or malformed open-ended input (e.g., `"sixty"`, `"360/6"`, `"abc"`, `"??"`) | Handle safely without throwing. If unrecognized as a final number, treat as incorrect and give a gentle nudge asking for a numeric value (or parse simple expression if supported later). |
| **EC-04** | Negative, zero, or out-of-range numeric values (e.g., `0°`, `-60°`, `720°`, `999999`) | Treat as incorrect; `StructuredDiagnosticProvider` avoids division-by-zero or nonsensical feedback and provides a concept-appropriate nudge. |
| **EC-05** | Extremely long open-ended input (e.g., 5,000+ characters) | Enforce client `maxLength` and server Zod length limit; reject gracefully without stalling or flooding an LLM prompt. |
| **EC-06** | Clicking **Check** on an MCQ before selecting any option | Keep **Check** disabled (or show inline prompt) until an option is selected. Never trigger diagnosis with an empty `optionId`. |
| **EC-07** | Special characters / HTML / script tags in open-ended input (e.g., `<script>alert(1)</script>`) | Sanitize/length-limit on input; render strictly as plain React text nodes (never `dangerouslySetInnerHTML`). |

---

## 2. Diagnostic Engine & Guardrail Edge Cases (`guardrails.ts` & Providers)

| ID | Scenario | Expected Handling |
| :--- | :--- | :--- |
| **EC-08** | Answer leak on Attempt 1 (open-ended): AI output contains `"60°"` or `"the answer is 60"` | `guardrails.ts` flags the leak on `attemptNumber === 1`, blocks the leaking response, and returns a safe corrective nudge or triggers fallback. |
| **EC-09** | Answer leak on Attempt 1 (MCQ): AI output states `"Option C is correct"` or `"Choose C"` | `guardrails.ts` flags explicit answer-key reveal on `attemptNumber === 1` and blocks/replaces it. |
| **EC-10** | False-positive leak detection (e.g., mentioning `"6"` equal sides when canonical answer is `"60"`) | Match whole tokens/answer patterns (e.g., word boundaries and context phrases) rather than naive substring checks so valid hints are not wrongly blocked. |
| **EC-11** | Unseen incorrect answer not matching any pre-written rule (e.g., student enters `45°` or `120°` on Q1, or selects `B` on Q2) | `StructuredDiagnosticProvider` falls back to dynamic heuristic or question-aware `conceptSummary` guidance tied to the student's actual submitted value. |
| **EC-12** | Malformed or partial LLM JSON (missing `explanation`, empty `correctiveNudge`, `0` or `>3` follow-up prompts) | Zod validation fails cleanly in `guardrails.ts` / API route and resolves to `DiagnosticFallbackResult` without crashing the UI. |
| **EC-13** | LLM API key missing, expired, or rate-limited (HTTP 401/429/500) | Missing key selects `StructuredDiagnosticProvider` automatically; runtime API failure returns fallback within the 5-second budget. |
| **EC-14** | AI response returns an unknown `svgMarkupId` for a visual follow-up | Ignore unknown IDs safely (do not throw or inject arbitrary SVG); still render the text clarification reply. |
| **EC-15** | Student submits the exact same wrong answer twice in a row | Still diagnose constructively without crashing or looping awkwardly; on Attempt 2+, gentle escalation is allowed while preserving helpfulness. |

---

## 3. Latency, Timeout & Concurrency Edge Cases (`client.ts` & State Machine)

| ID | Scenario | Expected Handling |
| :--- | :--- | :--- |
| **EC-16** | Diagnostic response takes longer than **5,000ms** | Client `AbortController` cancels the request at `5000ms`, transitions to `fallback_active`, displays a non-disruptive notice, and surfaces **Hint** and **Watch Video** links. |
| **EC-17** | Late network response arrives *after* fallback was already shown | Request is aborted; state guard ensures stale responses never overwrite `fallback_active` or a new question's state. |
| **EC-18** | Student switches questions (`Q1` → `Q2`) while a diagnosis or follow-up is loading | Cancel the in-flight request (`AbortController`) and reset UI state to `idle` for the new question so Q1's diagnosis never appears under Q2. |
| **EC-19** | Student clicks **Try Again** while a request is in flight | Abort pending request, clear feedback/diagnostic/fallback states, and restore focus to the input. |
| **EC-20** | Double-clicking **Check** or spam-clicking a follow-up chip | Disable trigger button while request is in flight (`evaluating`, `diagnosing`, `follow_up_loading`) to prevent duplicate API calls and duplicate thread entries. |
| **EC-21** | Browser goes offline mid-session | `fetch` rejects immediately; client catches and returns `DiagnosticFallbackResult` (`reason: "network_error"`) so existing local Hints remain usable. |
| **EC-22** | Follow-up request fails/times out *after* a valid `DiagnosticCard` is already rendered | Keep the existing diagnostic explanation visible; display a brief inline fallback notice for the failed follow-up with direct **Hint** and **Watch Video** actions. |

---

## 4. Simulation Control Edge Cases (`SimulationToggle.tsx`)

| ID | Scenario | Expected Handling |
| :--- | :--- | :--- |
| **EC-23** | Switching `SimulationToggle` to `simulate_timeout` | Forces > `5000ms` delay so client timeout triggers cleanly around 5s (never hangs indefinitely). |
| **EC-24** | Switching `SimulationToggle` back to `Normal` after testing a failure | Next submission / retry uses the normal provider cleanly with no sticky fallback state. |
| **EC-25** | Switching `SimulationToggle` during an active `Correct` state | Does not retroactively show a diagnostic card or error on a correct answer. |

---

## 5. UX, Accessibility & Extensibility Edge Cases

| ID | Scenario | Expected Handling |
| :--- | :--- | :--- |
| **EC-26** | Narrow mobile viewport (`375px` width) with long question text, follow-up chips, and SVG visual aid | Chips wrap cleanly; SVGs use responsive `viewBox` and `max-w-full`; zero horizontal scroll overflow. |
| **EC-27** | Missing optional `hints` or `videoUrl` on a newly added question | `ResourcePanel` gracefully hides absent resources or shows an available alternative rather than rendering a dead button/broken link. |
| **EC-28** | Adding a non-Circles / non-Grade-9 question (e.g., Grade 6 Fractions or Grade 11 Algebra) | Renders and diagnoses using `Question` metadata and `conceptSummary` with zero hardcoded references to Circles, hexagons, or chords. |
| **EC-29** | Screen reader / keyboard-only user completes full flow | MCQ options, **Check**, **Try Again**, **Hint**, **Watch Video**, and follow-up chips are keyboard focusable; `aria-live="polite"` announces diagnostic and fallback updates. |
| **EC-30** | First-time user with empty storage / no login | V1 runs completely via `NoOpLearnerMemory` with zero errors, no login prompt, and no dependency on `localStorage`. |
