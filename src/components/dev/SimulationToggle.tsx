"use client";

import { Wrench } from "lucide-react";
import type { SimulationMode } from "@/lib/diagnostic/types";

interface SimulationToggleProps {
  value: SimulationMode;
  onChange: (mode: SimulationMode) => void;
}

const MODES: Array<{ value: SimulationMode; label: string }> = [
  { value: "none", label: "Normal" },
  { value: "simulate_timeout", label: "Simulate Timeout (>5s)" },
  { value: "simulate_error", label: "Simulate Error" },
  { value: "simulate_invalid", label: "Simulate Invalid Response" },
];

export function SimulationToggle({ value, onChange }: SimulationToggleProps) {
  return (
    <div className="flex w-full sm:w-auto flex-wrap items-center justify-between sm:justify-start gap-2 rounded-lg border border-surface-border bg-surface-subtle/70 px-3 py-2">
      <label
        htmlFor="simulation-mode-select"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary"
      >
        <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Test AI Failure / Simulate Timeout
      </label>
      <select
        id="simulation-mode-select"
        value={value}
        onChange={(e) => onChange(e.target.value as SimulationMode)}
        className="w-full sm:w-auto rounded-md border border-surface-border bg-white px-2.5 py-1.5 text-xs font-medium text-ink-primary focus:border-brand-primary"
      >
        {MODES.map((mode) => (
          <option key={mode.value} value={mode.value}>
            {mode.label}
          </option>
        ))}
      </select>
    </div>
  );
}
