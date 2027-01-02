/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // Brand palette (sampled from the logo): Espresso canvas · Oat surfaces · Leaf green · Ember orange.
        leaf: {
          50: "#F0F7F1", 100: "#DCEDDF", 200: "#B9DBC0", 300: "#8CC298", 400: "#5BA26B",
          500: "#3A8450", 600: "#2F7143", 700: "#286334", 800: "#1E4B28", 900: "#143219", 950: "#0C2012",
        },
        // Ember: the logo orange + warm amber tints for soft surfaces and accents on espresso.
        ember: {
          50: "#FFF8ED", 100: "#FCEFDD", 200: "#F8E2C8", 300: "#F4CFA4", 400: "#F1B36A",
          500: "#E4830E", 600: "#C46A09", 700: "#A05309", 800: "#7F4010", 900: "#5E3010",
        },
        // Oat: warm paper, borders and sand card surfaces (replaces cool sage/cream/apricot).
        oat: {
          50: "#FDFCF6", 100: "#FBF8EE", 200: "#F4EEDC", 300: "#E9E2CC", 400: "#D4CBAE",
          500: "#C3AC8E", 600: "#AE9370", 700: "#947A5B",
        },
        // Espresso: dark menu canvas and controls.
        espresso: {
          50: "#FAF5EE", 100: "#F2E8DB", 200: "#E3D2BE", 300: "#CDB49A", 400: "#AF9073",
          500: "#8F6F53", 600: "#71543B", 700: "#573F2C", 800: "#3D2C1F", 900: "#281D15", 950: "#1A120D",
        },
        // Warm neutral text (no green undertone) so ink sits smoothly on oat and espresso.
        ink: {
          50: "#F7F5F1", 100: "#EFECE6", 200: "#D9D3C9", 300: "#B4AB9E", 400: "#877D70",
          500: "#665C50", 600: "#4E4439", 700: "#37302A", 800: "#231E1A", 900: "#14100D",
        },
        // Third-party payment brand colours (OPay button only).
        opay: { teal: "#1DCF9F", navy: "#210F60" },
      },
      fontFamily: {
        sans: ["Outfit", "system-ui", "-apple-system", "sans-serif"],
        display: ['"Plus Jakarta Sans"', "Outfit", "system-ui", "sans-serif"],
      },
      // Motion language: fast/base/slow + standard/emphasized easings (docs/DESIGN_SYSTEM.md § Motion).
      transitionDuration: { fast: "120ms", base: "200ms", slow: "300ms" },
      transitionTimingFunction: {
        standard: "cubic-bezier(0.2, 0, 0, 1)",
        emphasized: "cubic-bezier(0.34, 1.56, 0.64, 1)",
      },
      boxShadow: {
        card: "0 12px 24px -10px rgba(40,29,21,0.38), 0 4px 10px -4px rgba(40,29,21,0.22)",
        "card-hover": "0 18px 32px -12px rgba(40,29,21,0.5), 0 6px 14px -4px rgba(40,29,21,0.28)",
        frame: "0 0 0 1px rgba(40,29,21,0.05), 0 20px 50px -20px rgba(40,29,21,0.28), 0 8px 20px -10px rgba(40,29,21,0.15)",
        fab: "0 12px 28px -8px rgba(40,29,21,0.55), 0 4px 10px -4px rgba(40,29,21,0.3)",
        bar: "0 -8px 24px -8px rgba(40,29,21,0.35)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "fade-out": { from: { opacity: "1" }, to: { opacity: "0" } },
        "slide-up": { from: { opacity: "0", transform: "translateY(16px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        "slide-down": { from: { opacity: "1", transform: "translateY(0)" }, to: { opacity: "0", transform: "translateY(16px)" } },
        pop: { "0%": { transform: "scale(0.6)" }, "60%": { transform: "scale(1.2)" }, "100%": { transform: "scale(1)" } },
        draw: { to: { strokeDashoffset: "0" } },
        confetti: { "0%": { transform: "translateY(0) rotate(0)", opacity: "1" }, "100%": { transform: "translateY(120px) rotate(280deg)", opacity: "0" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        "countdown-pop": { "0%": { transform: "scale(1.22)", opacity: "0.35", filter: "blur(4px)" }, "100%": { transform: "scale(1)", opacity: "1", filter: "blur(0)" } },
        "celebrate-in": { "0%": { transform: "scale(0.9) translateY(14px)", opacity: "0" }, "100%": { transform: "scale(1) translateY(0)", opacity: "1" } },
      },
      animation: {
        "fade-in": "fade-in 0.2s ease-out both",
        "fade-out": "fade-out 0.15s ease-in both",
        "slide-up": "slide-up 0.35s ease-out both",
        "slide-down": "slide-down 0.15s ease-in both",
        pop: "pop 0.3s ease-out both",
        draw: "draw 0.6s 0.2s ease-out forwards",
        confetti: "confetti 1.4s ease-out forwards",
        "countdown-pop": "countdown-pop 450ms cubic-bezier(0.2, 0, 0, 1) both",
        "celebrate-in": "celebrate-in 500ms cubic-bezier(0.2, 0, 0, 1) both",
      },
    },
  },
  plugins: [],
};
