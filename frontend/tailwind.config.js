module.exports = {
  content: ["./src/**/*.{js,jsx}", "./public/index.html"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Plus Jakarta Sans", "DM Sans", "sans-serif"],
        display: ["Outfit", "Plus Jakarta Sans", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      colors: {
        canvas: "#FAF8F5",
        "canvas-alt": "#F3EFEA",
        ink: "#121316",
        "ink-muted": "#525866",
        "ink-subtle": "#868C98",
        sunshine: "#FFD12E",
        coral: "#FF5E4D",
        violet2: "#7A5AF8",
        mint: "#12B76A",
        sky2: "#2E90FA",
        bubblegum: "#F670C7",
        peach: "#FFA066",
      },
      boxShadow: {
        hard: "4px 4px 0px #121316",
        "hard-sm": "2px 2px 0px #121316",
        "hard-lg": "6px 6px 0px #121316",
        "hard-xl": "8px 8px 0px #121316",
      },
      keyframes: {
        "pop-in": {
          "0%": { opacity: "0", transform: "translateY(12px) scale(0.98)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
      },
      animation: {
        "pop-in": "pop-in 0.4s cubic-bezier(0.22,1,0.36,1) both",
      },
    },
  },
  plugins: [],
};
