/**
 * V2 Boundary — Cross-Session Learner Memory (Planned).
 * V1 uses NoOpLearnerMemory so the MVP works with zero persistence or profiles.
 */

import type { ErrorCategory } from "@/lib/diagnostic/types";

export interface LearnerPatternEvent {
  learnerId: string;
  questionId: string;
  subject?: string;
  grade?: string;
  topic: string;
  skill?: string;
  misconceptionTag: string;
  errorCategory?: ErrorCategory;
  conceptSummary?: string;
  isPossibleInterpretation?: boolean;
  timestamp: string;
}

export interface PatternAlert {
  id: string;
  topic: string;
  message: string;
  recommendedAction: "quick_recap" | "targeted_practice";
}

export interface LearnerMemoryPort {
  recordMisconception(event: LearnerPatternEvent): Promise<void>;
  getPatternAlert(topic: string): Promise<PatternAlert | null>;
}

export class NoOpLearnerMemory implements LearnerMemoryPort {
  async recordMisconception(_event: LearnerPatternEvent): Promise<void> {
    // Intentionally empty in V1.
  }

  async getPatternAlert(_topic: string): Promise<PatternAlert | null> {
    return null;
  }
}

export const defaultLearnerMemory: LearnerMemoryPort = new NoOpLearnerMemory();
