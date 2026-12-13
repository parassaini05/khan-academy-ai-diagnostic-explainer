import {
  DiagnosticResponseSchema,
  FollowUpResponseSchema,
  type DiagnosticFallbackReason,
  type DiagnosticFallbackResult,
  type DiagnosticRequest,
  type DiagnosticResponse,
  type FollowUpRequest,
  type FollowUpResponse,
} from "@/lib/diagnostic/types";

export const DIAGNOSTIC_TIMEOUT_MS = 5000;

function makeFallback(
  reason: DiagnosticFallbackReason,
  message = "The AI explanation is temporarily unavailable. You can still use the Hint and Watch Video links to keep practising."
): DiagnosticFallbackResult {
  return {
    status: "fallback",
    reason,
    message,
  };
}

/**
 * Fetches JSON with a strict 5000ms AbortController timeout plus optional
 * external abort signal (for question switches / Try Again cancellation).
 */
async function postWithTimeout(
  url: string,
  payload: unknown,
  externalSignal?: AbortSignal,
  timeoutMs = DIAGNOSTIC_TIMEOUT_MS
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; reason: DiagnosticFallbackReason; cancelled?: boolean }
> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      return { ok: false, reason: "network_error", cancelled: true };
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, reason: "network_error" };
    }

    const data: unknown = await response.json();
    return { ok: true, data };
  } catch {
    if (timedOut) {
      return { ok: false, reason: "timeout" };
    }
    if (externalSignal?.aborted) {
      return { ok: false, reason: "network_error", cancelled: true };
    }
    return { ok: false, reason: "network_error" };
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export async function requestDiagnosis(
  request: DiagnosticRequest,
  externalSignal?: AbortSignal,
  timeoutMs = DIAGNOSTIC_TIMEOUT_MS
): Promise<DiagnosticResponse | DiagnosticFallbackResult> {
  const result = await postWithTimeout(
    "/api/diagnose",
    request,
    externalSignal,
    timeoutMs
  );

  if (!result.ok) {
    if (result.cancelled) {
      return makeFallback("network_error", "Request cancelled.");
    }
    return makeFallback(
      result.reason === "timeout"
        ? "timeout"
        : request.simulationMode && request.simulationMode !== "none"
          ? "simulated"
          : result.reason
    );
  }

  const parsed = DiagnosticResponseSchema.safeParse(result.data);
  if (!parsed.success) {
    return makeFallback(
      request.simulationMode === "simulate_invalid"
        ? "simulated"
        : "invalid_response"
    );
  }

  return parsed.data;
}

export async function requestFollowUp(
  request: FollowUpRequest,
  externalSignal?: AbortSignal,
  timeoutMs = DIAGNOSTIC_TIMEOUT_MS
): Promise<FollowUpResponse | DiagnosticFallbackResult> {
  const result = await postWithTimeout(
    "/api/follow-up",
    request,
    externalSignal,
    timeoutMs
  );

  if (!result.ok) {
    if (result.cancelled) {
      return makeFallback("network_error", "Request cancelled.");
    }
    return makeFallback(
      result.reason === "timeout"
        ? "timeout"
        : request.simulationMode && request.simulationMode !== "none"
          ? "simulated"
          : result.reason,
      "Follow-up clarification is temporarily unavailable. Check the Hint or Watch Video links to keep going."
    );
  }

  const parsed = FollowUpResponseSchema.safeParse(result.data);
  if (!parsed.success) {
    return makeFallback(
      request.simulationMode === "simulate_invalid"
        ? "simulated"
        : "invalid_response",
      "Follow-up clarification is temporarily unavailable. Check the Hint or Watch Video links to keep going."
    );
  }

  return parsed.data;
}
