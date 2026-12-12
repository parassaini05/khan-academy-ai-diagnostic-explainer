import type {
  LearnerMemoryPort,
  LearnerPatternEvent,
  PatternAlert,
} from "@/lib/memory/learnerMemoryPort";

export const LEARNER_MEMORY_STORAGE_KEY = "ka-diagnostic-learner-memory-v1";
const PATTERN_THRESHOLD = 2;
const MAX_STORED_EVENTS = 100;

function safeReadEvents(): LearnerPatternEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LEARNER_MEMORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LearnerPatternEvent[]) : [];
  } catch {
    return [];
  }
}

function safeWriteEvents(events: LearnerPatternEvent[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LEARNER_MEMORY_STORAGE_KEY,
      JSON.stringify(events.slice(-MAX_STORED_EVENTS))
    );
  } catch {
    // Ignore storage quota / privacy-mode errors cleanly.
  }
}

export interface MisconceptionGroup {
  topic: string;
  skill?: string;
  misconceptionTag: string;
  errorCategory?: LearnerPatternEvent["errorCategory"];
  conceptSummary?: string;
  questionIds: string[];
  count: number;
  confirmed: boolean;
  isRecurringPattern: boolean;
  lastSeen: string;
}

/**
 * V2 Prototype Implementation — persists misconception tags in localStorage
 * and surfaces constructive, non-judgmental pattern alerts when the same
 * conceptual or procedural mistake recurs 2+ times.
 */
export class LocalStorageLearnerMemory implements LearnerMemoryPort {
  constructor(private readonly threshold = PATTERN_THRESHOLD) {}

  async recordMisconception(event: LearnerPatternEvent): Promise<void> {
    const events = safeReadEvents();
    events.push(event);
    safeWriteEvents(events);
  }

  getAllEvents(): LearnerPatternEvent[] {
    return safeReadEvents();
  }

  getGroupedSummary(): MisconceptionGroup[] {
    const events = safeReadEvents();
    const map = new Map<string, MisconceptionGroup>();

    for (const event of events) {
      const topic = event.topic.trim();
      const tag = event.misconceptionTag.trim();
      if (!topic || !tag) continue;
      const key = `${topic.toLowerCase()}::${tag.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.questionIds.includes(event.questionId)) {
          existing.questionIds.push(event.questionId);
        }
        if (event.timestamp > existing.lastSeen) {
          existing.lastSeen = event.timestamp;
        }
        existing.isRecurringPattern = existing.count >= this.threshold;
        existing.confirmed =
          existing.confirmed ||
          existing.count >= this.threshold ||
          event.isPossibleInterpretation === false;
      } else {
        const isConfirmed = event.isPossibleInterpretation === false;
        map.set(key, {
          topic,
          skill: event.skill,
          misconceptionTag: tag,
          errorCategory: event.errorCategory,
          conceptSummary: event.conceptSummary,
          questionIds: [event.questionId],
          count: 1,
          confirmed: isConfirmed,
          isRecurringPattern: false,
          lastSeen: event.timestamp,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }

  async getPatternAlert(topic: string): Promise<PatternAlert | null> {
    const normalizedTopic = topic.trim().toLowerCase();
    const events = safeReadEvents().filter(
      (event) => event.topic.trim().toLowerCase() === normalizedTopic
    );

    if (events.length === 0) return null;

    const counts = new Map<string, number>();
    for (const event of events) {
      const tag = event.misconceptionTag.trim();
      if (!tag) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }

    let topTag = "";
    let topCount = 0;
    for (const [tag, count] of counts.entries()) {
      if (count >= this.threshold && count > topCount) {
        topTag = tag;
        topCount = count;
      }
    }

    if (!topTag) return null;

    return {
      id: `pattern-${normalizedTopic}-${topTag.toLowerCase().replace(/\s+/g, "-")}`,
      topic,
      message: `You have mixed up "${topTag}" ${topCount} times in ${topic}. Would you like a quick recap before attempting the next question?`,
      recommendedAction: "quick_recap",
    };
  }

  clear(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(LEARNER_MEMORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
}
