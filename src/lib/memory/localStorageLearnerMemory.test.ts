import { beforeEach, describe, expect, it } from "vitest";
import { LocalStorageLearnerMemory } from "@/lib/memory/localStorageLearnerMemory";

describe("Phase 8 — LocalStorageLearnerMemory (V2)", () => {
  const memory = new LocalStorageLearnerMemory();

  beforeEach(() => {
    memory.clear();
  });

  it("returns null after only a single misconception event", async () => {
    await memory.recordMisconception({
      learnerId: "l1",
      questionId: "q1",
      topic: "Circles",
      misconceptionTag: "Central angle divisor mismatch",
      timestamp: new Date().toISOString(),
    });

    const alert = await memory.getPatternAlert("Circles");
    expect(alert).toBeNull();
  });

  it("surfaces a constructive PatternAlert after the same misconception recurs twice", async () => {
    const event = {
      learnerId: "l1",
      questionId: "q1",
      topic: "Circles",
      misconceptionTag: "Central angle divisor mismatch",
      timestamp: new Date().toISOString(),
    };

    await memory.recordMisconception(event);
    await memory.recordMisconception(event);

    const alert = await memory.getPatternAlert("Circles");
    expect(alert).not.toBeNull();
    expect(alert?.topic).toBe("Circles");
    expect(alert?.message).toContain("Central angle divisor mismatch");
    expect(alert?.message).toContain("2 times");
    expect(alert?.recommendedAction).toBe("quick_recap");
  });

  it("isolates pattern alerts by topic", async () => {
    const event = {
      learnerId: "l1",
      questionId: "q1",
      topic: "Circles",
      misconceptionTag: "Central angle divisor mismatch",
      timestamp: new Date().toISOString(),
    };
    await memory.recordMisconception(event);
    await memory.recordMisconception(event);

    expect(await memory.getPatternAlert("Linear Equations")).toBeNull();
  });

  it("clears stored events cleanly", async () => {
    const event = {
      learnerId: "l1",
      questionId: "q1",
      topic: "Circles",
      misconceptionTag: "Central angle divisor mismatch",
      timestamp: new Date().toISOString(),
    };
    await memory.recordMisconception(event);
    await memory.recordMisconception(event);
    memory.clear();

    expect(await memory.getPatternAlert("Circles")).toBeNull();
  });
});
