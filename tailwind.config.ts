import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "var(--brand-50, #fdf4f5)",
          100: "var(--brand-100, #fbe8ea)",
          200: "var(--brand-200, #f8d5d8)",
          300: "var(--brand-300, #f2b4bb)",
          400: "var(--brand-400, #e98593)",
          500: "var(--brand-500, #dc5369)",
          600: "var(--brand-600, #c83751)",
          700: "var(--brand-700, #a8293e)",
          800: "var(--brand-800, #8c2537)",
          900: "var(--brand-900, #752332)",
          950: "var(--brand-950, #420f18)",
          DEFAULT: "var(--primary-color, #a8293e)",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "sans-serif"],
        serif: ["var(--font-playfair)", "serif"],
      },
    },
  },
  plugins: [],
};
export default config;
