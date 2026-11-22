import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import svelte from "eslint-plugin-svelte";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import ts from "typescript-eslint";

const relativeImport = "[source.value=/^\\.\\.?\\//]:not([source.value=/\\.(ts|svelte|css)$/])";
const explicitExtension = "Relative imports name the file with its extension, so Node can load the module in tests.";

export default defineConfig(
    globalIgnores([".output/", ".wxt/"]),
    js.configs.recommended,
    ts.configs.recommended,
    svelte.configs.recommended,
    prettier,
    svelte.configs.prettier,
    {
        languageOptions: {
            parserOptions: { extraFileExtensions: [".svelte"] },
            globals: { ...globals.browser, ...globals.node },
        },
    },
    {
        files: ["**/*.svelte", "**/*.svelte.ts"],
        languageOptions: { parserOptions: { parser: ts.parser } },
    },
    {
        rules: {
            "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true }],
            "no-empty": ["error", { allowEmptyCatch: true }],
            // Sets here are immutable derived values or deliberately non-reactive bookkeeping.
            "svelte/prefer-svelte-reactivity": "off",
            "no-restricted-syntax": [
                "error",
                { selector: `ImportDeclaration${relativeImport}`, message: explicitExtension },
                { selector: `ExportNamedDeclaration${relativeImport}`, message: explicitExtension },
                { selector: `ExportAllDeclaration${relativeImport}`, message: explicitExtension },
                { selector: `ImportExpression${relativeImport}`, message: explicitExtension },
            ],
        },
    },
);
