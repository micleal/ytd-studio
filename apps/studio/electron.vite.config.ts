import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import { version as viteVersion } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  main: {
    define: {
      BUILD_VITE_VERSION: JSON.stringify(viteVersion),
    },
    build: {
      externalizeDeps: { exclude: ["@ytd/shared", "effect"] },
    },
  },
  preload: {
    build: {
      externalizeDeps: { exclude: ["@ytd/shared", "effect"] },
    },
  },
  renderer: {
    resolve: {
      alias: {
        "@": resolve("src/renderer/src"),
      },
    },
    plugins: [react(), tailwindcss()],
  },
});
