import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "#ffffff",
        foreground: "#111111",
        surface: {
          primary: "#ffffff",
          secondary: "#fafafa",
          card: "#ffffff",
          elevated: "#f5f5f5",
          hover: "#f0f0f0",
        },
        ivory: {
          50: "#111111",
          100: "#111111", // Main text
          200: "#262626",
          300: "#404040",
          400: "#525252", // Secondary text
          500: "#737373", // Muted text
          600: "#737373",
        },
        charcoal: {
          800: "#f0f0f0",
          850: "#f5f5f5",
          900: "#fafafa",
          950: "#ffffff", // Page bg; also white text on black buttons
          card: "#ffffff",
          cardBorder: "#e5e5e5",
          hover: "#f5f5f5",
        },
        bronze: {
          50: "#fafafa",
          100: "#f5f5f5",
          200: "#e5e5e5",
          300: "#111111", // Accent text = black
          400: "#262626",
          500: "#111111", // Primary button = black
          600: "#000000",
          700: "#262626",
          800: "#404040",
          900: "#111111",
        },
        forest: {
          50: "#F3F7F4",
          100: "#E3ECE5",
          200: "#C4D8C8",
          300: "#166534",
          400: "#166534",
          500: "#455A4B", // Deep green
          600: "#37493D",
          700: "#2B3A30",
          800: "#1F2A23",
          900: "#141C16",
        },
        sage: {
          50: "#F4F7F4",
          100: "#E5ECE6",
          200: "#C8D9CB",
          300: "#166534",
          400: "#166534",
          500: "#758A74",
          600: "#5D6E5C",
          700: "#465345",
        },
        fog: {
          300: "#525252",
          400: "#525252",
          500: "#737373",
          600: "#737373",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        serif: [
          "var(--font-inter)",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        display: [
          "var(--font-inter)",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        mono: [
          "var(--font-mono)",
          "JetBrains Mono",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      backgroundImage: {
        "gold-radial": "none",
        "fog-radial": "none",
        "green-radial": "none",
        "card-ambient": "none",
      },
      boxShadow: {
        soft: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        card: "0 1px 3px 0 rgba(0, 0, 0, 0.06)",
        "card-hover": "0 4px 12px -2px rgba(0, 0, 0, 0.10)",
        button: "none",
      },
      borderRadius: {
        button: "9px",
        input: "11px",
        card: "15px",
        section: "20px",
      },
      animation: {
        "fade-up": "fadeUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "fade-in": "fadeIn 0.3s ease-out forwards",
        "ambient-drift": "ambientDrift 14s ease-in-out infinite alternate",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        ambientDrift: {
          "0%": { transform: "translate(0, 0) scale(1)" },
          "50%": { transform: "translate(15px, -10px) scale(1.03)" },
          "100%": { transform: "translate(-10px, 15px) scale(0.98)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
