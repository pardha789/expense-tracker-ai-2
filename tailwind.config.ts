import type { Config } from "tailwindcss";

// Colours are CSS variables (see globals.css) so light and dark swap in one place.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: "var(--page)",
        surface: "var(--surface)",
        subtle: "var(--subtle)",
        line: "var(--line)",
        control: "var(--control)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        brand: "var(--brand)",
        "brand-hover": "var(--brand-hover)",
        "on-brand": "var(--on-brand)",
        danger: "var(--danger)",
        good: "var(--good)",
        chart: "var(--chart)",
        "chart-soft": "var(--chart-soft)",
      },
      fontFamily: { sans: ["system-ui", "-apple-system", "Segoe UI", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
