/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        bangla: ["'Hind Siliguri'", "'Noto Sans Bengali'", "sans-serif"],
        arabic: ["'Amiri Quran'", "'Scheherazade New'", "serif"],
      },
      colors: { brand: { DEFAULT: "#0f766e", dark: "#115e59", light: "#ccfbf1" } },
    },
  },
  plugins: [],
};
