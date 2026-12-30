import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import { resolve } from "node:path";
import { version as viteVersion } from "vite";

export default defineConfig({
  main: {
    define: {
      BUILD_VITE_VERSION: JSON.stringify(viteVersion),
    },
    build: {
      externalizeDeps: {
        exclude: [
          "@ytd/shared",
          "effect",
          "@t3-oss/env-core",
          "zod",
          "electron-updater",
        ],
      },
    },
  },
  preload: {
    build: {
      externalizeDeps: {
        exclude: ["@ytd/shared", "effect", "@t3-oss/env-core", "zod"],
      },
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
