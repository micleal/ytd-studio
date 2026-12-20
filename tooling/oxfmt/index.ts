import { defineConfig } from "oxfmt";

export type CreateOxfmtConfigOptions = {
  tailwindStylesheet?: string;
};

const sortImports = {
  customGroups: [
    {
      groupName: "react",
      elementNamePattern: [
        "react",
        "react-**",
        "react-native",
        "react-native**",
      ],
    },
    {
      groupName: "next",
      elementNamePattern: ["next", "next/**"],
    },
    {
      groupName: "expo",
      elementNamePattern: ["expo", "expo-**"],
    },
    {
      groupName: "internal-alias",
      elementNamePattern: ["@internal/**"],
    },
    {
      groupName: "workspace",
      elementNamePattern: ["@c3d/**"],
    },
    {
      groupName: "alias",
      elementNamePattern: ["@/**"],
    },
  ],
  groups: [
    "type-import",
    "react",
    "next",
    "expo",
    ["value-builtin", "value-external"],
    { newlinesBetween: true },
    "internal-alias",
    "workspace",
    { newlinesBetween: true },
    ["type-parent", "type-sibling", "type-index"],
    "alias",
    ["value-parent", "value-sibling", "value-index"],
    "unknown",
  ],
};

export function createOxfmtConfig(options?: CreateOxfmtConfigOptions) {
  return defineConfig({
    printWidth: 80,
    tabWidth: 2,
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    sortImports,
    sortTailwindcss: {
      ...(options?.tailwindStylesheet
        ? { stylesheet: options.tailwindStylesheet }
        : {}),
      functions: ["cn", "cva"],
    },
    ignorePatterns: [
      "pnpm-lock.yaml",
      "**/.cache/**",
      "**/.turbo/**",
      "**/.next/**",
      "**/dist/**",
      "**/coverage/**",
    ],
  });
}

export default createOxfmtConfig();
