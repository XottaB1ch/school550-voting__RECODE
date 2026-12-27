export const sharedRules = {
    "@typescript-eslint/no-unused-vars": [
        "error",
        {
            argsIgnorePattern: "^_",
            varsIgnorePattern: "^_",
            caughtErrorsIgnorePattern: "^_"
        }
    ],

    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" }
    ],
    "@typescript-eslint/no-import-type-side-effects": "error",
    "@stylistic/arrow-parens": ["error", "always"],
    "@stylistic/semi": ["error", "never"],
    "@stylistic/no-extra-semi": "error",
    "no-unexpected-multiline": "error",
    "@stylistic/quotes": ["error", "double", { avoidEscape: true }],
    "@stylistic/comma-dangle": ["error", "never"],
    "@stylistic/brace-style": ["error", "1tbs", { allowSingleLine: true }],
    "@stylistic/member-delimiter-style": [
        "error",
        {
            multiline: { delimiter: "none", requireLast: false },
            singleline: { delimiter: "comma", requireLast: false }
        }
    ],
    "no-empty": ["error", { allowEmptyCatch: false }],
    eqeqeq: ["error", "always"]
}
