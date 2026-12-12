import { describe, expect, it, vi, afterEach } from "vitest";
import { SAMPLE_QUESTIONS } from "@/data/sampleQuestions";
import {
  containsAnswerLeak,
  validateDiagnosticResponse,
  validateFollowUpResponse,
} from "@/lib/diagnostic/guardrails";
import { requestDiagnosis } from "@/lib/diagnostic/client";
import type { DiagnosticResponse, McqQuestion, OpenEndedQuestion } from "@/lib/diagnostic/types";

const q1 = SAMPLE_QUESTIONS[0] as OpenEndedQuestion;
const q2 = SAMPLE_QUESTIONS[1] as McqQuestion;

const validBaseResponse: DiagnosticResponse = {
  status: "ok",
  source: "llm",
  misconceptionTitle: "Divisor mismatch",
  explanation: "A regular hexagon has 6 equal sides, so check what you divided 360° by.",
  correctiveNudge: "Count the equal central angles around the centre and try again.",
  revealsAnswer: false,
  followUpPrompts: [
    { id: "f1", label: "Why doesn't this rule apply here?", intent: "rule_clarification" },
    { id: "f2", label: "Can you show me a visual explanation?", intent: "visual_explanation" },
  ],
  latencyMs: 120,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Phase 3 — Guardrails & Answer-Leak Detection", () => {
  it("blocks open-ended answer leak on Attempt 1 (EV-06)", () => {
    const leaky: DiagnosticResponse = {
      ...validBaseResponse,
      explanation: "The answer is 60° because 360 divided by 6 equals 60.",
    };
    expect(containsAnswerLeak(leaky.explanation, q1)).toBe(true);

    const checked = validateDiagnosticResponse(leaky, q1, 1);
    expect(checked.ok).toBe(true);
    expect(checked.reason).toBe("answer_leak_blocked");
    expect(checked.data?.revealsAnswer).toBe(false);
    expect(containsAnswerLeak(checked.data?.explanation ?? "", q1)).toBe(false);
  });

  it("blocks MCQ answer-key leak on Attempt 1 (EV-07)", () => {
    const leaky: DiagnosticResponse = {
      ...validBaseResponse,
      explanation: "Option C is correct because a larger angle gives a longer chord.",
    };
    expect(containsAnswerLeak(leaky.explanation, q2)).toBe(true);

    const checked = validateDiagnosticResponse(leaky, q2, 1);
    expect(checked.ok).toBe(true);
    expect(checked.reason).toBe("answer_leak_blocked");
    expect(checked.data?.revealsAnswer).toBe(false);
  });

  it("does NOT false-positive on '6 equal sides' when answer is '60' (EV-08)", () => {
    expect(containsAnswerLeak(validBaseResponse.explanation, q1)).toBe(false);
    const checked = validateDiagnosticResponse(validBaseResponse, q1, 1);
    expect(checked.ok).toBe(true);
    expect(checked.reason).toBeUndefined();
  });

  it("rejects malformed schema missing required fields (EC-12)", () => {
    const checked = validateDiagnosticResponse({ broken: true }, q1, 1);
    expect(checked.ok).toBe(false);
    expect(checked.reason).toBe("invalid_schema");
  });

  it("strips unknown svgMarkupId safely (EC-14)", () => {
    const checked = validateFollowUpResponse(
      {
        status: "ok",
        source: "llm",
        promptId: "f2",
        reply: "Imagine 6 equal slices meeting at the centre.",
        visualAid: {
          type: "svg_hint",
          caption: "Unsafe diagram id",
          svgMarkupId: "unknown-malicious-id",
        },
        latencyMs: 50,
      },
      q1,
      1
    );
    expect(checked.ok).toBe(true);
    expect(checked.data?.visualAid).toBeUndefined();
  });

  it("blocks concluding MCQ equation leaks on follow-ups during Attempt 1 (Bug 1)", () => {
    const q3 = SAMPLE_QUESTIONS[2] as McqQuestion;

    expect(
      containsAnswerLeak("Therefore ∠XOY = ∠MON because the chords match.", q3)
    ).toBe(true);
    expect(
      containsAnswerLeak("The angles are congruent, not supplementary.", q3)
    ).toBe(true);

    const checked = validateFollowUpResponse(
      {
        status: "ok",
        source: "llm",
        promptId: "fu-rule",
        reply: "Therefore ∠XOY = ∠MON in this circle.",
        latencyMs: 120,
      },
      q3,
      1,
      "C"
    );
    expect(checked.ok).toBe(true);
    expect(checked.data?.reply).not.toContain("∠XOY = ∠MON");
    expect(checked.data?.reply).toContain("180°");
  });

  it("strips unrelated chord-angle-compare SVG on Q3 and allows only equal-chords-xy-mn (Bug 3)", () => {
    const q3 = SAMPLE_QUESTIONS[2] as McqQuestion;

    const mismatched = validateFollowUpResponse(
      {
        status: "ok",
        source: "llm",
        promptId: "fu-visual",
        reply: "Compare the two chords connected to centre O.",
        visualAid: {
          type: "svg_hint",
          caption: "Wrong diagram from Q2",
          svgMarkupId: "chord-angle-compare",
        },
        latencyMs: 100,
      },
      q3,
      1,
      "C"
    );
    expect(mismatched.data?.visualAid).toBeUndefined();

    const matched = validateFollowUpResponse(
      {
        status: "ok",
        source: "llm",
        promptId: "fu-visual",
        reply: "Compare the two triangles formed by XY and MN with centre O.",
        visualAid: {
          type: "svg_hint",
          caption: "Equal chords XY and MN in circle O",
          svgMarkupId: "equal-chords-xy-mn",
        },
        latencyMs: 100,
      },
      q3,
      1,
      "C"
    );
    expect(matched.data?.visualAid?.svgMarkupId).toBe("equal-chords-xy-mn");
  });
});

describe("Phase 3 — Client Timeout & Fallback (EC-16, EV-09..EV-11)", () => {
  it("aborts and returns timeout fallback when fetch exceeds timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_url, init) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      })
    );

    const result = await requestDiagnosis(
      {
        questionId: q1.id,
        question: q1,
        submittedAnswer: "90°",
        attemptNumber: 1,
        simulationMode: "simulate_timeout",
      },
      undefined,
      60 // fast unit test timeout verifying AbortController path
    );

    expect(result.status).toBe("fallback");
    if (result.status === "fallback") {
      expect(result.reason).toBe("timeout");
    }
  });

  it("returns fallback when API returns invalid JSON payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ broken: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    const result = await requestDiagnosis({
      questionId: q1.id,
      question: q1,
      submittedAnswer: "90°",
      attemptNumber: 1,
      simulationMode: "simulate_invalid",
    });

    expect(result.status).toBe("fallback");
    if (result.status === "fallback") {
      expect(result.reason).toBe("simulated");
    }
  });
});
