/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        ink: "#0a0a0a",
        panel: "#171717",
        surface: "#262626",
        border: "#2e2e2e",
        primary: "#c81d25",
        brand: "#fb3748",
        foreground: "#fafafa",
        muted: "#a3a3a3",
      },
    },
  },
  plugins: [],
};
