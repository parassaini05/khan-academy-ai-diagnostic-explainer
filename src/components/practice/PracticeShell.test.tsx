import { describe, expect, it, vi, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PracticeShell } from "@/components/practice/PracticeShell";
import { SAMPLE_QUESTIONS } from "@/data/sampleQuestions";
import { StructuredDiagnosticProvider } from "@/lib/diagnostic/providers/structuredProvider";
import type {
  DiagnosticRequest,
  FollowUpRequest,
} from "@/lib/diagnostic/types";

const structuredProvider = new StructuredDiagnosticProvider();

function mockFetchWithStructuredProvider() {
  const fetchSpy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const body = init?.body ? JSON.parse(String(init.body)) : {};

    if (body.simulationMode === "simulate_error") {
      return new Response(JSON.stringify({ error: "Simulated error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (body.simulationMode === "simulate_invalid") {
      return new Response(JSON.stringify({ broken: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (body.simulationMode === "simulate_timeout") {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    }

    if (url.endsWith("/api/diagnose")) {
      const res = await structuredProvider.diagnose(body as DiagnosticRequest);
      return new Response(JSON.stringify(res), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.endsWith("/api/follow-up")) {
      const res = await structuredProvider.followUp(body as FollowUpRequest);
      return new Response(JSON.stringify(res), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.endsWith("/api/trouble-report")) {
      return new Response(JSON.stringify({ status: "ok", id: "tr_test" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchSpy);
  return fetchSpy;
}

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("Phase 7 — PracticeShell Integration Tests", () => {
  it("shows success feedback and does NOT render DiagnosticCard on correct answer (60°)", async () => {
    const fetchMock = mockFetchWithStructuredProvider();

    render(<PracticeShell questions={SAMPLE_QUESTIONS} />);

    fireEvent.change(screen.getByLabelText(/your answer/i), {
      target: { value: "60°" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    expect(
      await screen.findByText(/great work! your answer is correct/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: /ai diagnostic guidance/i })
    ).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renders DiagnosticCard with follow-up chips on Q1 wrong answer (90°) and appends visual follow-up reply", async () => {
    mockFetchWithStructuredProvider();

    render(<PracticeShell questions={SAMPLE_QUESTIONS} />);

    fireEvent.change(screen.getByLabelText(/your answer/i), {
      target: { value: "90°" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    const card = await screen.findByRole("region", {
      name: /ai diagnostic guidance/i,
    });
    expect(card).toBeInTheDocument();
    expect(card.textContent).toContain("360°");
    expect(
      screen.getByText(/why your answer needs another look/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/think about this/i)).toBeInTheDocument();
    expect(screen.getByText(/your next step/i)).toBeInTheDocument();
    expect(card.textContent).not.toMatch(/\b60°?\b/);

    fireEvent.click(
      screen.getByRole("button", { name: /show me a relevant diagram/i })
    );

    expect(await screen.findByText(/you asked:/i)).toBeInTheDocument();
    expect(
      await screen.findByRole("img", {
        name: /regular hexagon abcdef inscribed in a circle/i,
      })
    ).toBeInTheDocument();
  });

  it("diagnoses Q2 MCQ option A without revealing C", async () => {
    mockFetchWithStructuredProvider();

    render(<PracticeShell questions={SAMPLE_QUESTIONS} />);

    fireEvent.click(screen.getByRole("button", { name: /question 2/i }));
    fireEvent.click(screen.getByRole("radio", { name: /ab < cd/i }));
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    expect(
      await screen.findByText(/why your answer needs another look/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/reverses the relationship/i)).toBeInTheDocument();
  });

  it.each(["simulate_error", "simulate_invalid"] as const)(
    "falls back cleanly to Hint and Watch Video on %s",
    async (modeValue) => {
      mockFetchWithStructuredProvider();

      render(
        <PracticeShell
          questions={SAMPLE_QUESTIONS}
          initialSimulationMode={modeValue}
        />
      );

      fireEvent.change(screen.getByLabelText(/your answer/i), {
        target: { value: "90°" },
      });
      fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

      expect(
        await screen.findByText(/ai explanation temporarily unavailable/i)
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /view hint/i })
      ).toBeInTheDocument();
      expect(
        screen.getByText(/helpful hints & video/i)
      ).toBeInTheDocument();
    }
  );

  it("falls back cleanly within ~5s on simulate_timeout", async () => {
    mockFetchWithStructuredProvider();

    render(
      <PracticeShell
        questions={SAMPLE_QUESTIONS}
        initialSimulationMode="simulate_timeout"
      />
    );

    fireEvent.change(screen.getByLabelText(/your answer/i), {
      target: { value: "90°" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    await waitFor(
      () => {
        expect(
          screen.getByText(/ai explanation temporarily unavailable/i)
        ).toBeInTheDocument();
      },
      { timeout: 6500 }
    );
  }, 10000);

  it("shows Practice session card in overview mode and launches 5 questions on Start", () => {
    render(
      <PracticeShell
        questions={SAMPLE_QUESTIONS}
        initialViewMode="overview"
      />
    );

    expect(screen.getByText(/up next for you/i)).toBeInTheDocument();
    expect(screen.getByText(/get 4 of 5 questions to level up/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/your answer/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^start$/i }));

    expect(screen.getByLabelText(/your answer/i)).toBeInTheDocument();
    expect(screen.getByText(/practice \(5 questions\)/i)).toBeInTheDocument();
  });

  it("opens Facing trouble? modal without using the word feedback and submits pain points", async () => {
    const fetchSpy = mockFetchWithStructuredProvider();

    render(<PracticeShell questions={SAMPLE_QUESTIONS} />);

    fireEvent.click(screen.getByRole("button", { name: /facing trouble\?/i }));

    const dialog = await screen.findByRole("dialog", {
      name: /facing trouble\?/i,
    });
    expect(dialog.textContent?.toLowerCase()).not.toContain("feedback");

    fireEvent.click(
      screen.getByRole("button", { name: /explanation didn't help/i })
    );
    fireEvent.change(screen.getByLabelText(/tell us more/i), {
      target: { value: "The hint wording felt unclear on step 1." },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit issue/i }));

    expect(
      await screen.findByText(/thanks for letting us know!/i)
    ).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/trouble-report",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("keeps Try Again available on Question 5 even after navigating away and returning while incorrect", async () => {
    mockFetchWithStructuredProvider();

    render(<PracticeShell questions={SAMPLE_QUESTIONS} />);

    fireEvent.click(screen.getByRole("button", { name: /question 5/i }));
    fireEvent.change(screen.getByLabelText(/your answer/i), {
      target: { value: "61°" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    expect(
      await screen.findByRole("region", { name: /ai diagnostic guidance/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /try again/i })
    ).toBeInTheDocument();

    // Navigate away to Question 1 and come back to Question 5
    fireEvent.click(screen.getByRole("button", { name: /question 1/i }));
    fireEvent.click(screen.getByRole("button", { name: /question 5/i }));

    const tryAgainBtn = screen.getByRole("button", { name: /try again/i });
    expect(tryAgainBtn).toBeInTheDocument();

    fireEvent.click(tryAgainBtn);
    fireEvent.change(screen.getByLabelText(/your answer/i), {
      target: { value: "60°" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    expect(
      await screen.findByText(/great work! your answer is correct/i)
    ).toBeInTheDocument();
  });

  it("keeps AI Feedback Summary locked until Question 5 is submitted with the correct answer", async () => {
    mockFetchWithStructuredProvider();

    render(<PracticeShell questions={SAMPLE_QUESTIONS} />);

    // Solve Q1–Q4 correctly
    fireEvent.change(screen.getByLabelText(/your answer/i), { target: { value: "60" } });
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    fireEvent.click(screen.getByRole("button", { name: /question 2/i }));
    fireEvent.click(screen.getByRole("radio", { name: /ab > cd/i }));
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    fireEvent.click(screen.getByRole("button", { name: /question 3/i }));
    fireEvent.click(screen.getByRole("radio", { name: /∠xoy = ∠mon/i }));
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    fireEvent.click(screen.getByRole("button", { name: /question 4/i }));
    fireEvent.change(screen.getByLabelText(/your answer/i), { target: { value: "45" } });
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    // Submit Q5 with a WRONG answer first
    fireEvent.click(screen.getByRole("button", { name: /question 5/i }));
    fireEvent.change(screen.getByLabelText(/your answer/i), { target: { value: "61" } });
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    expect(
      await screen.findByRole("region", { name: /ai diagnostic guidance/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /view ai feedback summary/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/answer question 5 correctly to unlock/i)
    ).toBeInTheDocument();

    // Retry Q5 with the CORRECT answer -> AI Summary unlocks
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    fireEvent.change(screen.getByLabelText(/your answer/i), { target: { value: "60" } });
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }));

    expect(
      await screen.findByRole("button", { name: /view ai feedback summary/i })
    ).toBeInTheDocument();
  });
});
