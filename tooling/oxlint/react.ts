import { defineConfig } from "oxlint";

export const reactConfig = defineConfig({
  plugins: ["react", "jsx-a11y"],
  settings: {
    react: {
      version: "19.0",
    },
  },
  overrides: [
    {
      files: ["**/*.ts", "**/*.tsx"],
      rules: {
        "react/rules-of-hooks": "error",
        "react/exhaustive-deps": "warn",
        "react/no-children-prop": "off",
        "jsx-a11y/label-has-associated-control": "off",
        "jsx-a11y/prefer-tag-over-role": "off",
      },
    },
  ],
});
