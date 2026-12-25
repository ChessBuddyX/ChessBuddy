import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Precompiled third-party Stockfish workers shipped as static assets.
    "public/stockfish-19-lite-single.js",
    "public/stockfish.wasm.js",
    "src/app/stockfish/stockfish.wasm.js",
  ]),
]);

export default eslintConfig;
