// ESLint "flat config" (ESLint 9+). Es un módulo ES porque package.json tiene "type": "module".
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import tseslint from "typescript-eslint";

export default defineConfig(
    globalIgnores(["dist/", "coverage/"]),

    {
        files: ["**/*.ts"],
        extends: [
            js.configs.recommended,
            // Reglas que usan el sistema de tipos (requieren projectService). Las más estrictas.
            tseslint.configs.strictTypeChecked,
            tseslint.configs.stylisticTypeChecked,
        ],
        languageOptions: {
            parserOptions: {
                // Cada archivo se analiza con el tsconfig.json que lo incluye.
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            // Un switch sobre una unión (p. ej. el estado de un pago) debe cubrir todos los casos.
            "@typescript-eslint/switch-exhaustiveness-check": [
                "error",
                { considerDefaultExhaustiveForUnions: false, requireDefaultForNonUnion: true },
            ],
            // Toda promesa debe esperarse o manejarse. Excepción: test()/describe() de node:test,
            // que devuelven una promesa que el propio runner gestiona.
            "@typescript-eslint/no-floating-promises": [
                "error",
                {
                    allowForKnownSafeCalls: [
                        {
                            from: "package",
                            package: "node:test",
                            name: ["test", "it", "describe", "suite"],
                        },
                    ],
                },
            ],
            // Comparaciones siempre con === y !==.
            eqeqeq: ["error", "always"],
        },
    },

    // Va al final: apaga las reglas de estilo que chocarían con Prettier.
    prettier,
);
