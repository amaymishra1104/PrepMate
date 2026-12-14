module.exports = {
  content: ["./src/**/*.{js,jsx}", "./public/index.html"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Plus Jakarta Sans", "sans-serif"],
        display: ["Lexend", "Plus Jakarta Sans", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      colors: {
        canvas: "#FBF8F3",
        "canvas-alt": "#F3EDE2",
        ink: "#241E19",
        "ink-muted": "#685E55",
        "ink-subtle": "#9E9388",
        "ink-faint": "#D4CBC0",
        sunshine: "#F2AC43",
        "sunshine-light": "#FEF5E7",
        coral: "#E2654D",
        "coral-light": "#FDF0ED",
        violet2: "#D97236",
        "violet2-light": "#FDEBDD",
        mint: "#2E8A57",
        "mint-light": "#EBF7EF",
        sky2: "#3B82D9",
        "sky2-light": "#EEF5FD",
        peach: "#F28C5A",
        bubblegum: "#E58FA8",
        terracotta: "#D97236",
        "terracotta-hover": "#C25F24",
        "warm-border": "#EAE2D5",
        "warm-border-strong": "#DACFBF",
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      boxShadow: {
        hard: "0 8px 24px -4px rgba(45, 34, 24, 0.08), 0 2px 6px -1px rgba(45, 34, 24, 0.04)",
        "hard-sm": "0 2px 8px -1px rgba(45, 34, 24, 0.06), 0 1px 3px 0 rgba(45, 34, 24, 0.04)",
        "hard-lg": "0 14px 36px -6px rgba(45, 34, 24, 0.12), 0 4px 12px -2px rgba(45, 34, 24, 0.06)",
        "hard-xl": "0 22px 50px -8px rgba(45, 34, 24, 0.16)",
        "soft-glow": "0 0 20px rgba(242, 172, 67, 0.25)",
      },
      keyframes: {
        "pop-in": {
          "0%": { opacity: "0", transform: "translateY(12px) scale(0.98)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
      },
      animation: {
        "pop-in": "pop-in 0.4s cubic-bezier(0.2,0,0,1) both",
      },
    },
  },
  plugins: [],
};
