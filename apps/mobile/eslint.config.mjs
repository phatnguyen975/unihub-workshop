import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";
import boundaries from "./tooling/eslint-boundaries.mjs";

export default defineConfig([
  globalIgnores([".expo", "dist", "coverage", "node_modules"]),
  {
    files: ["tooling/**/*.mjs", "eslint.config.mjs", "jest.config.js"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { unihub: boundaries },
    rules: { "unihub/boundaries": "error" },
  },
]);
