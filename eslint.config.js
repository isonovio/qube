import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import svelte from "eslint-plugin-svelte";
import globals from "globals";
import ts from "typescript-eslint";

const localImport = "[source.value=/^(\\.|#)/]:not([source.value=/\\.(ts|svelte|css)$/])";
const explicitExtension = "Local imports name the file with its extension, so Node can load the module in tests.";
const importGroups = [["^\\u0000"], ["^node:"], ["^@?\\w"], ["^#src/", "^#integrations/", "^#tests/"], ["^\\."]];

export default defineConfig(
    globalIgnores([".output/", ".wxt/"]),
    js.configs.recommended,
    ts.configs.recommendedTypeChecked,
    svelte.configs.recommended,
    prettier,
    svelte.configs.prettier,
    {
        languageOptions: {
            parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname, extraFileExtensions: [".svelte"] },
            globals: { ...globals.browser, ...globals.node },
        },
    },
    {
        files: ["**/*.svelte", "**/*.svelte.ts"],
        languageOptions: { parserOptions: { parser: ts.parser } },
    },
    {
        plugins: { "simple-import-sort": simpleImportSort },
        rules: {
            "simple-import-sort/imports": ["error", { groups: importGroups }],
            "@typescript-eslint/no-import-type-side-effects": "error",
            "@typescript-eslint/switch-exhaustiveness-check": "error",
            "@typescript-eslint/unbound-method": "off",
            "@typescript-eslint/require-await": "off",
            "@typescript-eslint/prefer-promise-reject-errors": ["error", { allowThrowingUnknown: true }],
            "@typescript-eslint/no-floating-promises": ["error", { allowForKnownSafeCalls: [{ from: "package", name: "test", package: "node:test" }] }],
            "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true }],
            "no-empty": ["error", { allowEmptyCatch: true }],
            // Sets here are immutable derived values or deliberately non-reactive bookkeeping.
            "svelte/prefer-svelte-reactivity": "off",
            "no-restricted-imports": ["error", { patterns: [{ regex: "^\\.\\./", message: "Import from outside the current directory through #src, #integrations or #tests." }] }],
            "no-restricted-syntax": [
                "error",
                { selector: `ImportDeclaration${localImport}`, message: explicitExtension },
                { selector: `ExportNamedDeclaration${localImport}`, message: explicitExtension },
                { selector: `ExportAllDeclaration${localImport}`, message: explicitExtension },
                { selector: `ImportExpression${localImport}`, message: explicitExtension },
            ],
        },
    },
    {
        files: ["tests/**"],
        rules: {
            "@typescript-eslint/no-base-to-string": "off",
            "@typescript-eslint/only-throw-error": "off",
        },
    },
    { files: ["**/*.js", "**/*.svelte"], extends: [ts.configs.disableTypeChecked] },
    {
        files: ["src/ui/**"],
        rules: {
            "@typescript-eslint/no-restricted-imports": [
                "error",
                {
                    patterns: [
                        { regex: "^#src/app/", allowTypeImports: true, message: "UI modules take types from the app layer, never values." },
                        { regex: "^#(src/data|integrations|tests)/", message: "UI modules depend only on app-layer types and other UI modules." },
                    ],
                },
            ],
        },
    },
);
