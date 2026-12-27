import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import tseslint from "typescript-eslint"
import stylistic from "@stylistic/eslint-plugin"
import { defineConfig, globalIgnores } from "eslint/config"

import { sharedRules } from "../config/eslintRules.mjs"

export default defineConfig([
    globalIgnores(["dist"]),
    {
        files: ["**/*.{ts,tsx}"],
        extends: [
            js.configs.recommended,
            tseslint.configs.recommended,
            reactHooks.configs.flat.recommended,
            reactRefresh.configs.vite
        ],
        plugins: {
            "@stylistic": stylistic
        },
        languageOptions: {
            globals: globals.browser
        },
        rules: {
            ...sharedRules,
            "@typescript-eslint/no-explicit-any": "error"
        }
    },
    {
        files: ["src/components/ui/**/*.tsx"],
        rules: { "react-refresh/only-export-components": "off" }
    }
])
