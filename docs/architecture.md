# Architecture: AI Diagnostic Answer Explainer

This document defines the technical architecture for the **AI Diagnostic Answer Explainer** described in [ps.md](file:///d:/MVP%20-%20Khan%20Academy/docs/ps.md).

It is designed around two core priorities:

1. **Ship a clean, reliable V1 MVP** (In-Session AI Diagnostic Card, one-tap follow-ups, and 3-second failure fallback) that works independently of learner memory.
2. **Keep the system domain-agnostic and extensible** so it supports any grade, subject, chapter, question type, or future LLM provider — plus a clean seam for V2 cross-session learner memory.

---

## 1. Architectural Principles

| Principle | How the Architecture Enforces It |
| :--- | :--- |
| **Domain-agnostic by design** | Questions are data-driven via a generic `Question` schema (`subject`, `grade`, `topic`, `type`). Sample NCERT Grade 9 Circles items live strictly in seed data. |
| **No answer leak on attempt 1** | Prompt templates, structured rules, and a post-response validator enforce `revealsAnswer: false` on the first incorrect attempt. |
| **Guaranteed 3-second fallback** | Every diagnostic call runs behind an `AbortController` set to `3000ms`. Timeout, network error, or malformed output automatically degrades to existing **Hint** and **Watch Video** links. |
| **Swappable AI backend** | The UI calls a single internal service contract (`/api/diagnose`, `/api/follow-up`) backed by a `DiagnosticProvider` interface (`LiveLLMProvider` or `StructuredDiagnosticProvider`). |
| **V1 independent of V2** | Cross-session learner memory sits behind an optional `LearnerMemoryPort` interface that is a no-op in V1. |

---

## 2. Recommended Tech Stack

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router) + React + TypeScript | Unified frontend + server route handlers (`/api/*`) so LLM API keys never leak to the browser. |
| **Styling** | Tailwind CSS | Fast, consistent responsive layout across desktop, tablet, and mobile with a clean Khan Academy-inspired palette. |
| **Validation** | Zod | Runtime validation for API requests, LLM JSON outputs, and question bank data. |
| **Testing** | Vitest + React Testing Library (unit/integration) | Covers answer evaluation, timeout fallback, schema validation, and diagnostic card states. |
| **AI Integration** | Provider adapter (`fetch`-based) | Works with any structured-output LLM API when configured; falls back cleanly to structured diagnostic logic when no API key is present. |

---

## 3. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client["Browser Client (React / Next.js)"]
        UI["Practice Interface (MCQ & Open-Ended)"]
        Eval["Answer Evaluator"]
        Card["AI Diagnostic Card & Follow-Ups"]
        Fallback["Fallback Banner (Hints + Video)"]
        Sim["Reviewer Control: Simulate Error / Timeout"]
    end

    subgraph Data["Content Layer"]
        Bank["Pluggable Question Bank (JSON / API)"]
    end

    subgraph Server["API Boundary (Next.js Route Handlers)"]
        DiagAPI["POST /api/diagnose"]
        FollowAPI["POST /api/follow-up"]
        Guard["Timeout (3s) + Zod Validator + Answer-Leak Check"]
    end

    subgraph Providers["DiagnosticProvider Strategy"]
        LLM["LiveLLMProvider (Optional API Key)"]
        Rules["StructuredDiagnosticProvider (Dynamic Rules + Examples)"]
    end

    subgraph V2["V2 Extension Seam (Not Required for V1)"]
        Memory["LearnerMemoryPort (No-op in V1)"]
    end

    Bank --> UI
    Sim --> Eval
    UI --> Eval
    Eval -->|"Correct"| UI
    Eval -->|"Incorrect (Attempt N)"| DiagAPI
    DiagAPI --> Guard
    Guard --> LLM
    Guard --> Rules
    Guard -->|"Valid Diagnostic"| Card
    Guard -->|"Timeout / Error / Invalid"| Fallback
    Card -->|"One-Tap Prompt"| FollowAPI
    FollowAPI --> Guard
    Eval -.->|"Optional event hook"| Memory
```

---

## 4. Suggested Repository Structure

```text
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                        # Practice workspace entry
│   └── api/
│       ├── diagnose/route.ts           # POST: diagnose incorrect answer
│       └── follow-up/route.ts          # POST: handle one-tap follow-up prompt
├── components/
│   ├── practice/
│   │   ├── PracticeShell.tsx           # Layout, question switcher, progress
│   │   ├── QuestionCard.tsx            # Prompt + MCQ or open-ended input
│   │   ├── ActionBar.tsx               # Check, Try Again, Hint, Watch Video
│   │   └── ResourcePanel.tsx           # Existing Hint & Video drawer/panel
│   ├── diagnostic/
│   │   ├── DiagnosticCard.tsx          # Misconception, explanation, nudge
│   │   ├── FollowUpChips.tsx           # 2–3 one-tap clarification buttons
│   │   ├── FollowUpThread.tsx          # Rendered follow-up responses/visuals
│   │   ├── DiagnosticFallback.tsx      # Non-disruptive unavailable notice
│   │   └── DiagnosticSkeleton.tsx      # Loading state (max 3s)
│   └── dev/
│       └── SimulationToggle.tsx        # Test AI Failure / Simulate Timeout control
├── lib/
│   ├── evaluation/
│   │   └── evaluateAnswer.ts           # Normalizes & checks MCQ / open-ended input
│   ├── diagnostic/
│   │   ├── types.ts                    # Shared contracts & Zod schemas
│   │   ├── client.ts                   # Browser fetch wrapper + 3s AbortController
│   │   ├── guardrails.ts               # Schema check & answer-leak guard
│   │   ├── promptBuilder.ts            # Domain-agnostic LLM prompt templates
│   │   └── providers/
│   │       ├── interface.ts            # DiagnosticProvider interface
│   │       ├── llmProvider.ts          # Live LLM API integration point
│   │       └── structuredProvider.ts   # Dynamic rule + example fallback engine
│   └── memory/
│       └── learnerMemoryPort.ts        # V2 interface + V1 no-op implementation
└── data/
    └── sampleQuestions.ts              # NCERT Grade 9 Circles demo items (seed data only)
```

---

## 5. Core Data Contracts

All contracts are domain-agnostic and validated with Zod at the API boundary.

### 5.1 Question Schema

Supports both `mcq` and `open_ended` without tying the UI to a single grade or subject.

```ts
export type QuestionType = "mcq" | "open_ended";

export interface HintItem {
  id: string;
  label: string;
  content: string;
}

export interface McqOption {
  id: string;              // e.g. "A", "B", "C"
  label: string;
  misconceptionHint?: string; // Optional metadata for structured provider
}

interface BaseQuestion {
  id: string;
  subject: string;         // e.g. "Mathematics"
  grade: string;           // e.g. "Grade 9"
  topic: string;           // e.g. "Circles"
  type: QuestionType;
  prompt: string;
  conceptSummary: string;  // Used by diagnostic engine, not shown upfront
  hints: HintItem[];
  videoUrl: string;
  videoTitle: string;
}

export interface OpenEndedQuestion extends BaseQuestion {
  type: "open_ended";
  correctAnswer: string;   // Canonical answer, e.g. "60"
  acceptedAnswers: string[]; // Normalized variants, e.g. ["60", "60°", "60 deg"]
  unit?: string;           // e.g. "°"
}

export interface McqQuestion extends BaseQuestion {
  type: "mcq";
  options: McqOption[];
  correctOptionId: string; // e.g. "C"
}

export type Question = OpenEndedQuestion | McqQuestion;
```

### 5.2 Diagnostic Request & Response

```ts
export type SimulationMode =
  | "none"
  | "simulate_timeout"
  | "simulate_error"
  | "simulate_invalid";

export interface FollowUpPrompt {
  id: string;
  label: string;           // 2–3 clickable chips inside DiagnosticCard
  intent: "rule_clarification" | "visual_explanation" | "step_check";
}

export interface DiagnosticRequest {
  questionId: string;
  question: Question;
  submittedAnswer: string; // Raw text (open-ended) or option ID (MCQ)
  attemptNumber: number;   // 1 = first wrong attempt (strictly no answer leak)
  simulationMode?: SimulationMode;
}

export interface DiagnosticResponse {
  status: "ok";
  source: "llm" | "structured_rule";
  misconceptionTitle: string;    // Short label, e.g. "Central angle divisor error"
  explanation: string;           // Contextual to the student's exact input
  correctiveNudge: string;       // Guides next attempt without giving the answer
  revealsAnswer: boolean;        // Must be false when attemptNumber === 1
  followUpPrompts: FollowUpPrompt[]; // Always 2–3 items
  latencyMs: number;
}

export interface DiagnosticFallbackResult {
  status: "fallback";
  reason: "timeout" | "network_error" | "invalid_response" | "simulated";
  message: string;               // Brief, non-disruptive copy for the learner
}
```

### 5.3 Follow-Up Request & Response

```ts
export interface FollowUpRequest {
  question: Question;
  submittedAnswer: string;
  previousDiagnosis: Pick<DiagnosticResponse, "misconceptionTitle" | "explanation">;
  prompt: FollowUpPrompt;
  simulationMode?: SimulationMode;
}

export interface FollowUpResponse {
  status: "ok";
  source: "llm" | "structured_rule";
  promptId: string;
  reply: string;
  visualAid?: {
    type: "svg_hint";
    caption: string;
    svgMarkupId: string;   // References a safe, local React/SVG visual component
  };
  latencyMs: number;
}
```

---

## 6. Key Runtime Flows

### 6.1 Submission, Diagnosis, and 3-Second Fallback

```mermaid
sequenceDiagram
    actor Student
    participant UI as Practice UI
    participant Eval as Answer Evaluator
    participant Client as Diagnostic Client
    participant API as POST /api/diagnose
    participant Provider as LLM / Structured Provider

    Student->>UI: Enter answer & click Check
    UI->>Eval: evaluateAnswer(question, submittedAnswer)

    alt Answer is correct
        Eval-->>UI: isCorrect = true
        UI-->>Student: Show success feedback (no diagnostic card)
    else Answer is incorrect
        Eval-->>UI: isCorrect = false, attemptNumber
        UI-->>Student: Show incorrect state + DiagnosticSkeleton
        UI->>Client: requestDiagnosis (3000ms AbortController)
        Client->>API: POST /api/diagnose
        API->>Provider: diagnose(request)

        alt Valid response within 3000ms
            Provider-->>API: Structured JSON
            API->>API: Zod validate + answer-leak check
            API-->>Client: DiagnosticResponse
            Client-->>UI: Render AI Diagnostic Card + 2–3 Follow-Ups
        else Timeout (>3s), error, or invalid payload
            API-->>Client: Error / Abort
            Client-->>UI: DiagnosticFallbackResult
            UI-->>Student: Brief notice + highlight Hint & Watch Video links
        end
    end
```

### 6.2 Practice UI State Machine

Separates **incorrect status**, **AI explanation**, **follow-up interactions**, and **fallback states** explicitly so the UI can never show a broken or ambiguous state.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Evaluating: Click Check
    Evaluating --> Correct: Answer matches
    Evaluating --> Diagnosing: Answer incorrect (start 3s timer)

    Diagnosing --> DiagnosticReady: Valid response <= 3s
    Diagnosing --> FallbackActive: Timeout / Error / Invalid

    DiagnosticReady --> FollowUpLoading: Click follow-up chip
    FollowUpLoading --> DiagnosticReady: Append follow-up reply
    FollowUpLoading --> FallbackActive: Timeout / Error

    DiagnosticReady --> Idle: Click Try Again
    FallbackActive --> Idle: Click Try Again
    Correct --> Idle: Next question
```

---

## 7. Diagnostic Engine & Guardrails

### 7.1 Provider Resolution

`POST /api/diagnose` selects a provider through a simple factory:

1. **Simulation override** (if `simulationMode !== "none"`): used by the reviewer control to deterministically trigger a timeout (`> 3000ms`), HTTP error, or malformed response.
2. **`LiveLLMProvider`**: selected when an API key (e.g., `LLM_API_KEY`) is configured in the server environment. Calls the LLM with a strict JSON schema prompt and passes through `guardrails.ts`.
3. **`StructuredDiagnosticProvider`**: default when no live key is configured. Uses dynamic logic (e.g., numeric ratio/divisor heuristics for open-ended questions, option misconception metadata for MCQ, and generic concept-aware fallback templates for unseen questions) so the prototype remains interactive offline.

### 7.2 Answer-Leak & Quality Guardrails

Before returning any response to the client:

- **Schema validation (Zod):** Confirms `misconceptionTitle`, `explanation`, `correctiveNudge`, and 2–3 `followUpPrompts` are present and non-empty.
- **First-attempt leak check:** When `attemptNumber === 1`, verify that the response does not directly state the canonical answer (`question.correctAnswer` for open-ended or explicitly naming `question.correctOptionId` as the answer for MCQ). If a leak is detected, fall back to a safe corrective nudge or trigger the fallback state.
- **Safe visual rendering:** Follow-up visual explanations reference local React/SVG components via an allowlisted ID (`svgMarkupId`) rather than injecting raw HTML/SVG strings from an LLM.

### 7.3 Reviewer Simulation Control

A compact, clearly labeled control (`Test AI Failure / Simulate Timeout`) lets reviewers toggle:

- **Normal** — live LLM or structured provider.
- **Simulate Timeout (>3s)** — waits beyond the 3000ms client timeout to prove the abort and fallback UX.
- **Simulate Error** — returns HTTP 500 to verify error handling.
- **Simulate Invalid Response** — returns malformed JSON to verify Zod validation and graceful fallback.

---

## 8. UX & Visual Separation

To meet the UX requirements in [ps.md](file:///d:/MVP%20-%20Khan%20Academy/docs/ps.md):

- **Distinct visual states:**
  - *Incorrect answer status*: neutral warm-red/amber inline status tied to the input.
  - *AI Diagnostic Card*: soft blue/teal-accented card clearly labeled as AI-generated guidance, positioned below the answer feedback.
  - *Follow-up interactions*: interactive chips that expand an inline Q&A thread inside the diagnostic card.
  - *Fallback state*: calm, non-disruptive notice paired with prominently surfaced **Hint** and **Watch Video** buttons so learning continues uninterrupted.
- **Responsive layout:** Single-column stacked flow on mobile; balanced question + resource layout on tablet and desktop.
- **Accessibility:** Semantic buttons, keyboard-accessible MCQ selection, `aria-live="polite"` announcements when the diagnostic card or fallback message appears.
- **No dead controls:** Every visible button (**Check**, **Try Again**, **Hint**, **Watch Video**, follow-up chips, question navigation, and simulation control) maps to a real state transition.

### 8.1 External Navigation Reference

- **Learner Home:** `https://www.khanacademy.org/profile/me/courses?learn=1` (linked from the header/navigation as an optional "Learner Home" / "Back to Courses" link, opening with `rel="noopener noreferrer"` so learners can return to their Khan Academy dashboard without breaking the in-session practice state).

---

## 9. V2 Boundary — Cross-Session Learner Memory (Planned)

V2 is intentionally excluded from the V1 runtime path. Only a lightweight interface is reserved so V2 can be added later without refactoring the practice UI or diagnostic card:

```ts
export interface LearnerPatternEvent {
  learnerId: string;
  questionId: string;
  topic: string;
  misconceptionTag: string;
  timestamp: string;
}

export interface PatternAlert {
  id: string;
  topic: string;
  message: string;         // Constructive, non-judgmental tone
  recommendedAction: "quick_recap" | "targeted_practice";
}

export interface LearnerMemoryPort {
  recordMisconception(event: LearnerPatternEvent): Promise<void>;
  getPatternAlert(topic: string): Promise<PatternAlert | null>;
}
```

- **V1 implementation:** `NoOpLearnerMemory` (`recordMisconception` resolves immediately; `getPatternAlert` returns `null`).
- **Future V2 implementation:** `LocalStorageLearnerMemory` (for prototype demos) or a backend-backed store that tracks recurring misconceptions across sessions and surfaces alerts such as:
  > "You have mixed up this formula twice. Would you like a quick recap before attempting the next question?"

---

## 10. Security, Privacy & Observability

- **Secrets:** LLM API keys live strictly in server environment variables (`process.env.LLM_API_KEY`); never exposed in client bundles.
- **No PII required in V1:** Because V1 is in-session only, no account, name, or persistent learner profile is needed.
- **Input safety:** Trim and length-limit open-ended responses on the server; render all AI/follow-up text as plain React text nodes (never `dangerouslySetInnerHTML`).
- **Lightweight observability:** Log structured metadata server-side (question type, provider source, latency, fallback reason) without logging sensitive data.

---

## 11. Verification Plan (Aligned with `ps.md`)

1. **Sample Question 1 (Open-ended — Regular Hexagon):**
   - Submit `90°` → Diagnostic card triggers, notes likely `360° ÷ 4` instead of `6`, guides learner to six equal central angles, does **not** reveal `60°`.
   - Submit `60°` → Success state, diagnostic card does **not** appear.
2. **Sample Question 2 (MCQ — Chord vs. Central Angle):**
   - Select `A (AB < CD)` → Diagnostic card explains the reversed relationship between central angle and chord length, guides re-evaluation without revealing `C`.
   - Select `C (AB > CD)` → Success state, diagnostic card does **not** appear.
3. **One-tap follow-ups:** Clicking any of the 2–3 follow-up chips returns a contextual clarification without requiring typing.
4. **Failure & timeout fallback:** Enabling **Simulate Timeout**, **Simulate Error**, or **Simulate Invalid Response** triggers the non-disruptive fallback notice within ~3 seconds and surfaces **Hint** and **Watch Video** links so the student can continue practising.
5. **Domain agnosticism check:** Adding a new non-Circles / non-Grade-9 question to `sampleQuestions.ts` works with zero component code changes.
