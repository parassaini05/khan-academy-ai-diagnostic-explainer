import { PracticeShell } from "@/components/practice/PracticeShell";
import { SAMPLE_QUESTIONS } from "@/data/sampleQuestions";

export default function HomePage() {
  return (
    <PracticeShell
      questions={SAMPLE_QUESTIONS}
      enableV2MemoryByDefault={true}
      initialViewMode="overview"
    />
  );
}
