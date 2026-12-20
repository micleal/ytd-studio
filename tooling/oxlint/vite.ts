import { defineConfig } from "oxlint";

import { baseConfig, restrictEnvAccess } from "./base.ts";
import { reactConfig } from "./react.ts";

export const viteConfig = defineConfig({
  extends: [baseConfig, reactConfig, restrictEnvAccess],
  plugins: ["vitest"],
  env: {
    browser: true,
  },
  ignorePatterns: ["dist/**", "coverage/**"],
});

export default viteConfig;
