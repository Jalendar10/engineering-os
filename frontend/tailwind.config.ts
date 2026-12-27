import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          50: "#f8fafc",
          100: "#f1f5f9",
          800: "#111827",
          900: "#0b0f19",
          950: "#060911",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
