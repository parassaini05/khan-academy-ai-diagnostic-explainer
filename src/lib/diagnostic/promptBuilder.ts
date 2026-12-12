import { getAllowedSvgIdsForQuestion } from "@/lib/diagnostic/guardrails";
import type {
  DiagnosticRequest,
  FollowUpRequest,
  Question,
} from "@/lib/diagnostic/types";

function buildForbiddenClause(question: Question, attemptNumber: number): string {
  if (attemptNumber !== 1) {
    return "Encourage independent reasoning while giving clear, constructive guidance.";
  }

  if (question.type === "open_ended") {
    return `CRITICAL NO-LEAK RULE: NEVER reveal the final answer "${question.correctAnswer}" (with or without units), and do NOT give the complete solution or unsimplified final expression (such as '360 ÷ 8').`;
  }

  const correctOpt = question.options.find(
    (o) => o.id.toUpperCase() === question.correctOptionId.toUpperCase()
  );
  const labelPart = correctOpt ? ` or its statement "${correctOpt.label}"` : "";
  return `CRITICAL NO-LEAK RULE: NEVER name option "${question.correctOptionId}"${labelPart}, and NEVER state the concluding answer/equation.`;
}

export function buildDiagnosticMessages(request: DiagnosticRequest) {
  const { question, submittedAnswer, attemptNumber } = request;
  const forbiddenClause = buildForbiddenClause(question, attemptNumber);
  const hasDiagram = getAllowedSvgIdsForQuestion(question).size > 0;

  const followUpRule = hasDiagram
    ? "4. followUpPrompts: Return exactly 3 short prompts: [{id:'fu-diff', label:'Explain the concept differently', intent:'rule_clarification'}, {id:'fu-example', label:'Give me a simpler example', intent:'step_check'}, {id:'fu-diagram', label:'Show me a relevant diagram', intent:'visual_explanation'}]."
    : "4. followUpPrompts: Return exactly 2 short prompts (do NOT include a diagram prompt since none applies): [{id:'fu-diff', label:'Explain the concept differently', intent:'rule_clarification'}, {id:'fu-example', label:'Give me a simpler example', intent:'step_check'}].";

  const systemPrompt = [
    `You are a supportive, concise ${question.grade} ${question.subject} tutor helping a student in a practice question.`,
    "Keep the COMBINED explanation across parts 1–3 concise: approximately 40–70 words total. Use simple, age-appropriate language with zero repetition.",
    "",
    "FOLLOW THIS EXACT 3-PART STRUCTURE:",
    "1. errorIdentification (Why your answer needs another look): Acknowledge the student's submitted answer and explain the specific error or likely misconception in 1–2 short sentences. Never invent their thoughts — mark uncertain causes as possibilities ('You may have...', 'One possibility is...').",
    "2. conceptExplanation (Think about this): Explain ONLY the essential concept needed to reconsider the answer, connected directly to THIS question (1–2 short sentences).",
    "3. correctiveNudge (Your next step): Give one actionable hint or short guiding question (1 sentence).",
    followUpRule,
    "",
    "RULES:",
    `1. ${forbiddenClause}`,
    "2. Never use prompts like 'Solve this question' or 'Give me the answer'.",
    "3. Classify errorCategory as ONE of: 'calculation_error' | 'conceptual_misunderstanding' | 'rule_misapplication'.",
    "4. Plain standard punctuation only.",
    "",
    "Respond strictly as JSON with keys:",
    "  errorCategory, misconceptionTitle (3–6 words), errorIdentification, conceptExplanation, explanation (1-sentence summary), correctiveNudge, revealsAnswer (false on attempt 1), followUpPrompts.",
  ].join("\n");

  const optionsText =
    question.type === "mcq"
      ? `\nOptions:\n${question.options.map((o) => `- ${o.id}: ${o.label}`).join("\n")}`
      : "";

  const userPrompt = [
    `Subject/Topic: ${question.subject} / ${question.topic} (${question.grade})`,
    `Question (${question.type}): ${question.prompt}${optionsText}`,
    `Core concept: ${question.conceptSummary}`,
    `Student's submitted answer: ${submittedAnswer}`,
    `Attempt number: ${attemptNumber}`,
  ].join("\n\n");

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];
}

export function buildFollowUpMessages(request: FollowUpRequest) {
  const {
    question,
    submittedAnswer,
    attemptNumber = 1,
    previousDiagnosis,
    prompt,
  } = request;
  const forbiddenClause = buildForbiddenClause(question, attemptNumber);
  const allowedSvgs = Array.from(getAllowedSvgIdsForQuestion(question));

  const svgInstruction =
    allowedSvgs.length > 0
      ? `For svgMarkupId, ONLY use "${allowedSvgs[0]}" when intent is visual_explanation.`
      : "Omit svgMarkupId completely (no diagram applies to this question).";

  const intentGuidance =
    prompt.intent === "visual_explanation"
      ? `Connect a visual mental picture (and the diagram labels if applicable) directly to the concept in 2 short sentences without repeating the previous diagnosis. ${svgInstruction} End with a brief guiding question.`
      : prompt.intent === "rule_clarification"
        ? "Explain the concept in a fresh, different way from the previous diagnosis in 2 short sentences (mark any inferred distractor mix-up as a possibility). Omit svgMarkupId."
        : "Give one tiny, simpler parallel example (with different numbers or an everyday analogy) that illustrates the exact same rule, then invite the student to apply it back to their question. Do NOT solve the active question. Omit svgMarkupId.";

  const systemPrompt = [
    `You are a concise ${question.grade} ${question.subject} tutor answering a one-tap follow-up.`,
    `CRITICAL: ${forbiddenClause}`,
    `TASK: ${intentGuidance}`,
    "RULES:",
    "1. Mathematical/factual accuracy takes priority.",
    "2. Never invent the student's reasoning as fact; mark uncertain diagnoses as possibilities.",
    "3. Never repeat the previous diagnosis.",
    "4. Keep reply concise (~30–55 words, 2–3 short sentences) in simple, age-appropriate language.",
    "Respond strictly as JSON with keys: reply, optional svgMarkupId (ONLY when intent is visual_explanation and allowed), optional visualCaption.",
  ].join("\n");

  const userPrompt = [
    `Original question: ${question.prompt}`,
    `Core concept: ${question.conceptSummary}`,
    `Student's submitted answer: ${submittedAnswer}`,
    `Attempt number: ${attemptNumber}`,
    `Previous diagnosis (DO NOT repeat): ${previousDiagnosis.misconceptionTitle} - ${previousDiagnosis.explanation}`,
    `Follow-up requested (${prompt.intent}): ${prompt.label}`,
  ].join("\n\n");

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];
}
