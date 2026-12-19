import { defineConfig } from "oxlint";

export const restrictEnvAccess = defineConfig({
  overrides: [
    {
      files: ["**/*.js", "**/*.ts", "**/*.tsx"],
      excludeFiles: ["**/env.ts"],
      rules: {
        "no-restricted-properties": [
          "error",
          {
            object: "process",
            property: "env",
            message:
              "Use `import { env } from '@/env'` instead to ensure validated types.",
          },
        ],
        "no-restricted-imports": [
          "error",
          {
            name: "process",
            importNames: ["env"],
            message:
              "Use `import { env } from '@/env'` instead to ensure validated types.",
          },
        ],
      },
    },
  ],
});

export const baseConfig = defineConfig({
  options: {
    typeAware: true,
  },
  plugins: ["import", "typescript", "unicorn"],
  ignorePatterns: ["**/*.config.*"],
  rules: {
    "no-unused-vars": "off",
    "typescript/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
    "typescript/consistent-type-imports": [
      "warn",
      { prefer: "type-imports", fixStyle: "separate-type-imports" },
    ],
    "typescript/no-misused-promises": [
      "error",
      { checksVoidReturn: { attributes: false } },
    ],
    "typescript/no-unnecessary-condition": [
      "warn",
      {
        allowConstantLoopConditions: true,
      },
    ],
    "typescript/no-non-null-assertion": "warn",
    "typescript/no-floating-promises": "warn",
    "typescript/no-base-to-string": "off",
    "typescript/no-redundant-type-constituents": "off",
    "typescript/restrict-template-expressions": "off",
    "import/consistent-type-specifier-style": ["error", "prefer-top-level"],
  },
});
