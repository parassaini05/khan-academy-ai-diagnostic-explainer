# Build an AI Diagnostic Answer Explainer for Khan Academy

## 1. Problem Statement

Students using Khan Academy's practice exercises can struggle to understand why their answers are incorrect. Existing hints and video resources provide additional learning support, but they may not always address the specific misconception or reasoning error behind an individual student's response.

As a result, students may retry questions without correcting their underlying misunderstanding, abandon the exercise, or seek help elsewhere.

> **How might we help learners understand why their specific answers are incorrect, identify the misconception behind their mistakes, and guide them towards solving the question independently without immediately revealing the correct answer?**

## 2. Product Objective

Build a clean, responsive, and interactive web prototype of an **AI Diagnostic Answer Explainer** integrated into a Khan Academy-style practice experience.

The solution should work across different grades, mathematical topics, and question types. It must not be restricted to Grade 9, Mathematics, or any particular chapter.

The core experience should:

- Diagnose why a student's submitted answer is incorrect.
- Explain the underlying conceptual or procedural misunderstanding.
- Guide the student towards correcting their own mistake.
- Encourage another attempt without immediately revealing the final answer.
- Preserve existing **Hints** and **Video Links** as fallback learning resources.

## 3. Product Scope

### V1 — In-Session AI Diagnostic Card (MVP)

#### A. Practice Interface

Build a practice interface that includes:

- Question display.
- Multiple-choice (MCQ) and open-ended answer inputs.
- **Check** and **Try Again** actions.
- Existing **Hint** and **Watch Video** links.

#### B. AI Diagnostic Card

Trigger the diagnostic card **only** when a student submits an incorrect answer.

**For open-ended questions:**

- Analyse the student's exact submitted response.
- Identify likely calculation errors, incorrect steps, conceptual misunderstandings, or misuse of rules.
- Explain the error in the context of the question.
- Provide a corrective nudge that helps the student rethink their approach.
- Do not reveal the final answer on the first incorrect attempt.

**For MCQ questions:**

- Analyse the specific incorrect option selected.
- Explain the misconception or incorrect reasoning that could lead to that selection.
- Clarify the relevant concept or rule.
- Guide the student towards evaluating the options again.

#### C. One-Tap Follow-Up Prompts

Provide 2–3 clickable follow-up prompts inside the diagnostic card.

Examples:

- *Why doesn't this rule apply here?*
- *Can you show me a visual explanation?*
- *Can you help me check my previous step?*

Students should be able to seek clarification without typing a new question.

#### D. AI Failure and Latency Fallback

If the AI fails, returns an unusable response, or takes longer than **5 seconds**:

- Automatically fall back to the existing **Hint** and **Watch Video** links.
- Display a brief, non-disruptive message explaining that the AI explanation is temporarily unavailable.
- Allow the student to continue practising.

Do not leave the student waiting indefinitely or display a broken diagnostic card.

### V2 — Cross-Session Learner Memory and Constructive Pattern Alerts

Keep V2 separate from the MVP.

- Maintain a learner-level record of recurring mistakes across questions and sessions.
- Identify repeated conceptual misunderstandings and procedural errors.
- Surface constructive, non-judgmental pattern alerts.
- Offer relevant recap resources or targeted practice.

Example:

> "You have mixed up this formula twice. Would you like a quick recap before attempting the next question?"

V2 should not be necessary for the V1 experience to function.

## 4. Sample Test Data (Not Product Scope)

Include two NCERT Grade 9 Circles questions to demonstrate the diagnostic experience.

### Question 1 — Open-ended

- **Prompt:** A regular hexagon has been drawn inside a circle with each of its corners on the circumference. How many degrees does one side of the hexagon subtend at the centre of the circle?
- **Correct answer:** 60°
- **Example incorrect response:** 90°
- **Expected diagnostic behaviour:** Explain that the student may have divided 360° by 4 instead of 6. Guide them to consider the six equal central angles without revealing the final answer.

### Question 2 — MCQ

- **Prompt:** Chord AB subtends ∠AOB at the centre of a circle. Another chord CD in the same circle subtends ∠COD such that ∠AOB > ∠COD. What can we say about the lengths of the chords?
- **Options:**
  - A: AB < CD
  - B: AB = CD
  - C: AB > CD
- **Correct answer:** C
- **Example incorrect response:** A
- **Expected diagnostic behaviour:** Explain that a larger central angle corresponds to a longer chord in the same circle. Help the learner recognise the reversed relationship.

> These questions are demonstration examples only. Do not hardcode the product around these questions, grade, or chapter.

## 5. Technical and UX Requirements

- Build a functional, interactive frontend using React/Next.js or an appropriate alternative.
- Use a clean, Khan Academy-inspired visual language without copying its interface exactly.
- Ensure responsive behaviour across desktop, tablet, and mobile.
- Use dynamic diagnostic logic wherever possible.
- If a live LLM API is unavailable, use structured diagnostic examples with a clearly defined integration point for an API.
- Include a **Test AI Failure / Simulate Timeout** control so reviewers can verify the fallback experience.
- Clearly distinguish between incorrect answers, AI explanations, follow-up interactions, and fallback states.
- Ensure all primary interactions work; avoid decorative or non-functional buttons.

## 6. Product Principles

1. Diagnose the student's response rather than simply repeat the correct solution.
2. Encourage independent reasoning before revealing the final answer.
3. Keep explanations relevant to the specific question and submitted response.
4. Preserve existing hints and video resources.
5. Ensure V1 works independently of learner memory and personalisation.
6. Keep the architecture flexible enough to support different grades, subjects, and question types.

## 7. Build Priority

- **First:** Build and test the complete V1 experience, including MCQ, open-ended responses, follow-up prompts, and AI failure fallback.
- **Then:** Keep V2 visible as a planned enhancement, but do not allow cross-session memory or personalisation to complicate the MVP.

Prioritise a working end-to-end learning experience over adding unnecessary features.
