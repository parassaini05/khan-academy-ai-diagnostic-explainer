/**
 * V2 Boundary — Cross-Session Learner Memory (Planned).
 * V1 uses NoOpLearnerMemory so the MVP works with zero persistence or profiles.
 */

export interface LearnerPatternEvent {
  learnerId: string;
  questionId: string;
  topic: string;
  misconceptionTag: string;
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
