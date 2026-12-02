/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#080A18",
        surface: "#11152A",
        elevated: "#171B35",
        line: "#1E2444",
        primary: "#782CFF",
        accent: "#A78BFA",
        cyan: "#22D3EE",
        success: "#34D399",
        gold: "#FBBF24",
        danger: "#FF6F8A",
        ink: "#E8EAF6",
        dim: "#8C93B8",
        muted: "#5A6187",
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"],
        display: ["Inter", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 0 rgba(167,139,250,0.06) inset, 0 12px 32px -18px rgba(0,0,0,0.9)",
        glow: "0 0 24px -4px rgba(120,44,255,0.55)",
        "glow-sm": "0 0 12px -2px rgba(120,44,255,0.45)",
      },
      backgroundImage: {
        "grid-fade":
          "radial-gradient(circle at 50% 0%, rgba(120,44,255,0.16), transparent 60%)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-dot": {
          "0%,100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.45", transform: "scale(0.85)" },
        },
        drift: {
          "0%": { transform: "translate3d(0,0,0)" },
          "50%": { transform: "translate3d(-1.5%, -1%, 0)" },
          "100%": { transform: "translate3d(0,0,0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 220ms ease-out both",
        "pulse-dot": "pulse-dot 2.4s ease-in-out infinite",
        drift: "drift 60s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
