import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "var(--color-brand-primary)",
          "primary-hover": "var(--color-brand-primary-hover)",
          "primary-soft": "var(--color-brand-primary-soft)",
          accent: "var(--color-brand-accent)",
        },
        surface: {
          page: "var(--color-surface-page)",
          card: "var(--color-surface-card)",
          subtle: "var(--color-surface-subtle)",
          border: "var(--color-surface-border)",
        },
        ink: {
          primary: "var(--color-ink-primary)",
          secondary: "var(--color-ink-secondary)",
          muted: "var(--color-ink-muted)",
        },
        status: {
          correct: "var(--color-status-correct)",
          "correct-bg": "var(--color-status-correct-bg)",
          "correct-border": "var(--color-status-correct-border)",
          incorrect: "var(--color-status-incorrect)",
          "incorrect-bg": "var(--color-status-incorrect-bg)",
          "incorrect-border": "var(--color-status-incorrect-border)",
          diagnostic: "var(--color-status-diagnostic)",
          "diagnostic-bg": "var(--color-status-diagnostic-bg)",
          "diagnostic-border": "var(--color-status-diagnostic-border)",
          fallback: "var(--color-status-fallback)",
          "fallback-bg": "var(--color-status-fallback-bg)",
          "fallback-border": "var(--color-status-fallback-border)",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(33, 36, 44, 0.06), 0 1px 2px rgba(33, 36, 44, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
