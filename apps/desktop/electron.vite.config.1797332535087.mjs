// electron.vite.config.ts
import { resolve } from "path";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import { version as viteVersion } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
var electron_vite_config_default = defineConfig({
  main: {
    define: {
      BUILD_VITE_VERSION: JSON.stringify(viteVersion)
    },
    plugins: [externalizeDepsPlugin({ exclude: ["@ytd/shared", "effect"] })]
  },
  preload: {
    plugins: [externalizeDepsPlugin({ exclude: ["@ytd/shared", "effect"] })]
  },
  renderer: {
    resolve: {
      alias: {
        "@": resolve("src/renderer/src")
      }
    },
    plugins: [react(), tailwindcss()]
  }
});
export {
  electron_vite_config_default as default
};
