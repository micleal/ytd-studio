/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: { extend: { colors: { ink: "#10120f", panel: "#1b1e19", lime: "#cbf36a", muted: "#9a9d93" } } },
  plugins: [],
};
