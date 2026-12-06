module.exports = {
  content: ["./src/**/*.{js,jsx}", "./public/index.html"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#090D16", 2: "#0D1322", 3: "#121A2E" },
        plum: { DEFAULT: "#161229", 2: "#1E1838" },
        teal: { DEFAULT: "#14B8A6" },
        cyan: { DEFAULT: "#06B6D4" },
        line: "rgba(148, 163, 184, 0.14)",
      },
      fontFamily: {
        display: ['"Chakra Petch"', "sans-serif"],
        body: ["Manrope", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      keyframes: {
        rise: { "0%": { opacity: 0, transform: "translateY(14px)" }, "100%": { opacity: 1, transform: "translateY(0)" } },
        beat: { "0%,100%": { transform: "scale(1)", opacity: 1 }, "50%": { transform: "scale(1.6)", opacity: 0.35 } },
        slide: { "0%": { transform: "translateX(-10%)" }, "100%": { transform: "translateX(110%)" } },
        drawer: { "0%": { transform: "translateX(100%)" }, "100%": { transform: "translateX(0)" } },
      },
      animation: {
        rise: "rise .6s cubic-bezier(.2,.7,.2,1) both",
        beat: "beat 1.4s ease-in-out infinite",
        slide: "slide 3.2s linear infinite",
        drawer: "drawer .35s cubic-bezier(.2,.7,.2,1) both",
      },
    },
  },
  plugins: [],
};
