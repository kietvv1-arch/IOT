/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        base: {
          950: "#050816",
          900: "#0a1023",
          800: "#111937"
        },
        accent: {
          cyan: "#38bdf8",
          teal: "#14b8a6",
          amber: "#f59e0b",
          red: "#ef4444",
          lime: "#84cc16"
        }
      },
      boxShadow: {
        panel: "0 20px 60px rgba(2, 8, 23, 0.28)"
      },
      fontFamily: {
        display: ["Rajdhani", "Segoe UI", "sans-serif"],
        body: ["Space Grotesk", "Segoe UI", "sans-serif"]
      },
      backgroundImage: {
        grid: "linear-gradient(rgba(148, 163, 184, 0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.07) 1px, transparent 1px)"
      }
    }
  },
  plugins: []
};
