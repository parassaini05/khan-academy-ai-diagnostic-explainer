import { NextResponse } from "next/server";
import { validateFollowUpResponse } from "@/lib/diagnostic/guardrails";
import {
  getLlmConfigFromEnv,
  LiveLLMProvider,
} from "@/lib/diagnostic/providers/llmProvider";
import { StructuredDiagnosticProvider } from "@/lib/diagnostic/providers/structuredProvider";
import { FollowUpRequestSchema } from "@/lib/diagnostic/types";

const SIMULATED_TIMEOUT_MS = 5500;
const LIVE_LLM_BUDGET_MS = 4500;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("LLM budget exceeded")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = FollowUpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid follow-up request.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const followUpRequest = parsed.data;
  const simulationMode = followUpRequest.simulationMode ?? "none";

  if (simulationMode === "simulate_timeout") {
    await delay(SIMULATED_TIMEOUT_MS);
    return NextResponse.json(
      { error: "Simulated AI timeout." },
      { status: 504 }
    );
  }
  if (simulationMode === "simulate_error") {
    return NextResponse.json(
      { error: "Simulated AI service failure." },
      { status: 500 }
    );
  }
  if (simulationMode === "simulate_invalid") {
    return NextResponse.json({ broken: true });
  }

  const llmConfig = getLlmConfigFromEnv();
  const structuredFallback = new StructuredDiagnosticProvider();
  const provider = llmConfig
    ? new LiveLLMProvider(llmConfig)
    : structuredFallback;

  try {
    const rawResponse = llmConfig
      ? await withTimeout(
          provider.followUp(followUpRequest, request.signal),
          LIVE_LLM_BUDGET_MS
        )
      : await provider.followUp(followUpRequest, request.signal);
    const checked = validateFollowUpResponse(
      rawResponse,
      followUpRequest.question,
      followUpRequest.attemptNumber ?? 1,
      followUpRequest.submittedAnswer
    );

    if (checked.ok && checked.data) {
      return NextResponse.json(checked.data);
    }

    if (llmConfig) {
      const backup = await structuredFallback.followUp(followUpRequest);
      return NextResponse.json(backup);
    }

    return NextResponse.json(
      { error: "Follow-up response failed validation." },
      { status: 502 }
    );
  } catch {
    if (llmConfig && !request.signal.aborted) {
      const backup = await structuredFallback.followUp(followUpRequest);
      return NextResponse.json(backup);
    }
    return NextResponse.json(
      { error: "Follow-up provider unavailable." },
      { status: 502 }
    );
  }
}
