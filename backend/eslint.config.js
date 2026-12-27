import js from "@eslint/js"
import globals from "globals"
import tseslint from "typescript-eslint"
import stylistic from "@stylistic/eslint-plugin"
import { defineConfig, globalIgnores } from "eslint/config"
import { sharedRules } from "../config/eslintRules.mjs"

export default defineConfig([
    globalIgnores([
        "dist", // результат `npm run build`
        "src/generated/prisma" // результат `prisma generate` - не наш код
    ]),
    {
        files: ["**/*.ts"],
        extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
        plugins: {
            "@stylistic": stylistic
        },
        languageOptions: {
            globals: globals.node,
            parserOptions: {
                projectService: {
                    allowDefaultProject: ["prisma.config.ts"]
                },
                tsconfigRootDir: import.meta.dirname
            }
        },
        rules: {
            ...sharedRules,
            "@typescript-eslint/no-floating-promises": "error",
            "@typescript-eslint/no-misused-promises": "error",
            "@typescript-eslint/await-thenable": "error"
        }
    }
])
