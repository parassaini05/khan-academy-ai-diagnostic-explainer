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
    return `CRITICAL NO-LEAK RULE: NEVER write the final answer "${question.correctAnswer}" (with or without units), and do NOT compute the final number for the student.`;
  }

  const correctOpt = question.options.find(
    (o) => o.id.toUpperCase() === question.correctOptionId.toUpperCase()
  );
  const labelPart = correctOpt ? ` or its statement "${correctOpt.label}"` : "";
  return `CRITICAL NO-LEAK RULE: NEVER name option "${question.correctOptionId}"${labelPart}, and NEVER write the concluding equality/inequality or phrases like "therefore they are equal" or "congruent, not supplementary".`;
}

export function buildDiagnosticMessages(request: DiagnosticRequest) {
  const { question, submittedAnswer, attemptNumber } = request;
  const forbiddenClause = buildForbiddenClause(question, attemptNumber);

  const systemPrompt = [
    "You are an expert, respectful Grade 9+ math tutor inside a practice exercise.",
    "FOLLOW THIS EXACT 6-PART RESPONSE STRUCTURE:",
    "1. errorIdentification: Acknowledge the student's submitted answer, explain what makes it inconsistent (e.g., for an angle/rate/count, check what the student's answer implies using a quick reasonableness check like 8 × 62° = 496° vs. 360°), and label inferred reasoning as a possibility ('One possibility is...', 'You may have...'). If reasoning is unclear, invite them to share their working.",
    "2. conceptExplanation: Explain ONLY the core concept/symmetry needed for this question in clear, respectful grade-appropriate language. Avoid unrelated concepts and avoid patronizing phrasing like 'using basic division'.",
    "3. questionConnection: Connect the concept to the specific setup of THIS question in 1-2 short logical steps. CRITICAL: Do NOT write out the ready-made final computation expression for the student (for example, do NOT write '360 ÷ 8', '360/8', or '360 ÷ 6' — let the student set up the operation themselves!).",
    "4. correctiveNudge: Give one thoughtful, grade-appropriate hint (e.g., using a reasonableness check, working backward from the student's submitted value, or checking whether the answer should be larger or smaller). Never just tell them to 'compute X ÷ Y'.",
    "5. guidingQuestion: End with one short, intellectually respectful question that tests understanding or checks reasonableness (e.g., 'Should each angle be larger or smaller than 62°, and why?' or 'What step did you use to get 62°?'). NEVER ask 'What result do you get when you compute 360 ÷ 8?'.",
    "6. followUpPrompts: Provide 3 short, relevant first-person one-tap prompts (max 9 words each).",
    "",
    "RULES FOR EVERY RESPONSE:",
    "1. Mathematical accuracy takes priority over personalisation (verify any multiplication check you show, e.g., 8 × 62 = 496).",
    "2. Never invent a student's reasoning as fact.",
    `3. ${forbiddenClause}`,
    "4. NEVER hand the student the exact unsimplified final expression (like '360 ÷ 8' or '180 ÷ 3') on attempt 1 — guiding them to discover how to set it up IS the learning goal.",
    "5. Classify errorCategory as EXACTLY ONE of: 'calculation_error' | 'conceptual_misunderstanding' | 'rule_misapplication'.",
    "6. Keep every field concise (1-2 short sentences), respectful, and grade-appropriate. Use plain standard punctuation.",
    "",
    "Respond strictly as a JSON object with keys:",
    "  errorCategory, misconceptionTitle, errorIdentification, conceptExplanation, questionConnection, explanation (concise 1-sentence summary), correctiveNudge, guidingQuestion, revealsAnswer (false on attempt 1), followUpPrompts (array of 3 objects: { id, label, intent } where intent is 'rule_clarification' | 'visual_explanation' | 'step_check').",
  ].join("\n");

  const optionsText =
    question.type === "mcq"
      ? `\nOptions:\n${question.options.map((o) => `- ${o.id}: ${o.label}`).join("\n")}`
      : "";

  const userPrompt = [
    `Subject/Topic: ${question.subject} / ${question.topic} (${question.grade})`,
    `Question (${question.type}): ${question.prompt}${optionsText}`,
    `Underlying concept: ${question.conceptSummary}`,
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
      ? `For svgMarkupId, ONLY use "${allowedSvgs[0]}" when intent is visual_explanation (NEVER use any diagram from another question).`
      : "Do NOT include svgMarkupId for this question (omit it completely).";

  const intentGuidance =
    prompt.intent === "visual_explanation"
      ? `Explain visually using the exact labels of THIS question, connecting the visual directly to the math concept without repeating the previous diagnosis. ${svgInstruction} End with one short guiding question.`
      : prompt.intent === "rule_clarification"
        ? "Explain the concept in a fresh, different way from the previous diagnosis. If the student asked why they chose a distractor, label inferred reasoning as a possibility (e.g., 'One common reason is...') and contrast it with what applies here. End with one short guiding question. Omit svgMarkupId."
        : "Help the student check ONE specific step (or give a tiny parallel hint/working prompt) without repeating the previous diagnosis and without finishing the calculation. If their reasoning is unclear, ask for their working. Omit svgMarkupId.";

  const systemPrompt = [
    "You are an accurate, concise math tutor answering a student's one-tap follow-up question.",
    `CRITICAL: ${forbiddenClause}`,
    `TASK: ${intentGuidance}`,
    "RULES:",
    "1. Mathematical accuracy takes priority over personalisation.",
    "2. Never invent a student's reasoning as fact.",
    "3. Never repeat the same explanation already shown in the previous diagnosis.",
    "4. Keep the reply concise (2-3 short sentences), accurate, and age-appropriate. Use plain standard punctuation.",
    "Respond strictly as a JSON object with keys:",
    "  - reply (2-3 short sentences ending with one guiding question)",
    "  - svgMarkupId (optional, ONLY if explicitly allowed above when intent is visual_explanation)",
    "  - visualCaption (optional short 1-line accurate caption matching the active question's exact labels)",
  ].join("\n");

  const userPrompt = [
    `Original question: ${question.prompt}`,
    `Concept: ${question.conceptSummary}`,
    `Student's submitted answer: ${submittedAnswer}`,
    `Attempt number: ${attemptNumber}`,
    `Previous diagnosis (DO NOT repeat verbatim): ${previousDiagnosis.misconceptionTitle} - ${previousDiagnosis.explanation}`,
    `Follow-up clicked (${prompt.intent}): ${prompt.label}`,
  ].join("\n\n");

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];
}
