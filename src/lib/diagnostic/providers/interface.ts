import type {
  DiagnosticRequest,
  DiagnosticResponse,
  FollowUpRequest,
  FollowUpResponse,
} from "@/lib/diagnostic/types";

export interface DiagnosticProvider {
  readonly source: "llm" | "structured_rule";
  diagnose(
    request: DiagnosticRequest,
    signal?: AbortSignal
  ): Promise<DiagnosticResponse>;
  followUp(
    request: FollowUpRequest,
    signal?: AbortSignal
  ): Promise<FollowUpResponse>;
}
