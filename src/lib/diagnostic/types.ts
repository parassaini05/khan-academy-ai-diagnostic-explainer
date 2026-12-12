import { z } from "zod";

export type QuestionType = "mcq" | "open_ended";

export type MasteryLevel =
  | "not_started"
  | "attempted"
  | "familiar"
  | "proficient"
  | "mastered";

export const SimulationModeSchema = z.enum([
  "none",
  "simulate_timeout",
  "simulate_error",
  "simulate_invalid",
]);
export type SimulationMode = z.infer<typeof SimulationModeSchema>;

export const HintItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  content: z.string().min(1),
});
export type HintItem = z.infer<typeof HintItemSchema>;

export const McqOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  misconceptionHint: z.string().optional(),
});
export type McqOption = z.infer<typeof McqOptionSchema>;

const BaseQuestionSchema = z.object({
  id: z.string().min(1),
  subject: z.string().min(1),
  grade: z.string().min(1),
  topic: z.string().min(1),
  course: z.string().min(1).optional(),
  unit: z.string().min(1).optional(),
  lesson: z.string().min(1).optional(),
  skill: z.string().min(1).optional(),
  type: z.enum(["mcq", "open_ended"]),
  prompt: z.string().min(1),
  conceptSummary: z.string().min(1),
  hints: z.array(HintItemSchema),
  videoUrl: z.string().url().optional(),
  videoTitle: z.string().min(1).optional(),
  remediationVideoUrl: z.string().url().optional(),
  remediationVideoTitle: z.string().min(1).optional(),
});

export const OpenEndedQuestionSchema = BaseQuestionSchema.extend({
  type: z.literal("open_ended"),
  correctAnswer: z.string().min(1),
  acceptedAnswers: z.array(z.string().min(1)).min(1),
  unitSymbol: z.string().optional(),
  unitLabel: z.string().optional(),
});
export type OpenEndedQuestion = z.infer<typeof OpenEndedQuestionSchema>;

export const McqQuestionSchema = BaseQuestionSchema.extend({
  type: z.literal("mcq"),
  options: z.array(McqOptionSchema).min(2),
  correctOptionId: z.string().min(1),
});
export type McqQuestion = z.infer<typeof McqQuestionSchema>;

export const QuestionSchema = z.discriminatedUnion("type", [
  OpenEndedQuestionSchema,
  McqQuestionSchema,
]);
export type Question = z.infer<typeof QuestionSchema>;

export const FollowUpIntentSchema = z.enum([
  "rule_clarification",
  "visual_explanation",
  "step_check",
]);
export type FollowUpIntent = z.infer<typeof FollowUpIntentSchema>;

export const FollowUpPromptSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  intent: FollowUpIntentSchema,
});
export type FollowUpPrompt = z.infer<typeof FollowUpPromptSchema>;

export const DiagnosticRequestSchema = z.object({
  questionId: z.string().min(1),
  question: QuestionSchema,
  submittedAnswer: z.string().max(200),
  attemptNumber: z.number().int().min(1),
  simulationMode: SimulationModeSchema.optional(),
});
export type DiagnosticRequest = z.infer<typeof DiagnosticRequestSchema>;

export const ErrorCategorySchema = z.enum([
  "calculation_error",
  "conceptual_misunderstanding",
  "rule_misapplication",
]);
export type ErrorCategory = z.infer<typeof ErrorCategorySchema>;

export const DiagnosticResponseSchema = z.object({
  status: z.literal("ok"),
  source: z.enum(["llm", "structured_rule"]),
  errorCategory: ErrorCategorySchema.optional(),
  misconceptionTitle: z.string().min(1),
  errorIdentification: z.string().optional(),
  conceptExplanation: z.string().optional(),
  questionConnection: z.string().optional(),
  explanation: z.string().min(1),
  correctiveNudge: z.string().min(1),
  guidingQuestion: z.string().optional(),
  revealsAnswer: z.boolean(),
  followUpPrompts: z.array(FollowUpPromptSchema).min(2).max(3),
  latencyMs: z.number().min(0),
});
export type DiagnosticResponse = z.infer<typeof DiagnosticResponseSchema>;

export const DiagnosticFallbackReasonSchema = z.enum([
  "timeout",
  "network_error",
  "invalid_response",
  "simulated",
]);
export type DiagnosticFallbackReason = z.infer<
  typeof DiagnosticFallbackReasonSchema
>;

export const DiagnosticFallbackResultSchema = z.object({
  status: z.literal("fallback"),
  reason: DiagnosticFallbackReasonSchema,
  message: z.string().min(1),
});
export type DiagnosticFallbackResult = z.infer<
  typeof DiagnosticFallbackResultSchema
>;

export const FollowUpRequestSchema = z.object({
  question: QuestionSchema,
  submittedAnswer: z.string().max(200),
  attemptNumber: z.number().int().min(1).default(1),
  previousDiagnosis: z.object({
    misconceptionTitle: z.string().min(1),
    explanation: z.string().min(1),
  }),
  prompt: FollowUpPromptSchema,
  simulationMode: SimulationModeSchema.optional(),
});
export type FollowUpRequest = z.infer<typeof FollowUpRequestSchema>;

export const VisualAidSchema = z.object({
  type: z.literal("svg_hint"),
  caption: z.string().min(1),
  svgMarkupId: z.string().min(1),
});
export type VisualAid = z.infer<typeof VisualAidSchema>;

export const FollowUpResponseSchema = z.object({
  status: z.literal("ok"),
  source: z.enum(["llm", "structured_rule"]),
  promptId: z.string().min(1),
  reply: z.string().min(1),
  visualAid: VisualAidSchema.optional(),
  latencyMs: z.number().min(0),
});
export type FollowUpResponse = z.infer<typeof FollowUpResponseSchema>;
