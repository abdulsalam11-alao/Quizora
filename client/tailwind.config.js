/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: { sans: ['"Schibsted Grotesk"', "system-ui", "sans-serif"] },
      colors: {
        brand: {
          50: "#f1f0ff", 100: "#e4e2ff", 200: "#cbc7ff", 300: "#a9a1ff", 400: "#8878fb",
          500: "#6d56f2", 600: "#5b3fe0", 700: "#4c32c0", 800: "#3d2a9a", 900: "#2f2276",
        },
        accent: { 50: "#eff6ff", 100: "#dbeafe", 500: "#3b82f6", 600: "#2563eb" },
        canvas: "rgb(var(--color-canvas) / <alpha-value>)",
        ink: {
          DEFAULT: "rgb(var(--color-ink) / <alpha-value>)",
          soft: "rgb(var(--color-ink-soft) / <alpha-value>)",
          faint: "rgb(var(--color-ink-faint) / <alpha-value>)",
        },
        line: "rgb(var(--color-line) / <alpha-value>)",
      },
      boxShadow: {
        card: "0 1px 2px rgb(var(--color-shadow) / .04), 0 0 0 1px rgb(var(--color-line) / 1)",
        pop: "0 12px 32px -8px rgba(76,50,192,.25)",
      },
      keyframes: {
        toastIn: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "none" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
      },
      animation: { toastIn: "toastIn .18s ease-out", shimmer: "shimmer 1.4s infinite" },
    },
  },
  plugins: [],
};
