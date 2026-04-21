import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#1cc29f",
          dark: "#17a589",
          light: "#e8faf5",
        },
        owe: "#ff652f",
        owed: "#1cc29f",
        ink: "#1f2a30",
        muted: "#6b7a80",
        line: "#e9eef0",
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 30, 36, 0.06)",
        fab: "0 6px 16px rgba(28, 194, 159, 0.35)",
      },
    },
  },
  plugins: [],
};
export default config;
