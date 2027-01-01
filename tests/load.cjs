/* eslint-disable @typescript-eslint/no-require-imports */
// Run isolated TS modules with the project's installed TypeScript compiler.
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
require.extensions[".ts"] = (mod, file) => {
  const source = fs
    .readFileSync(file, "utf8")
    .replace(
      /"@\//g,
      '"' + path.resolve(__dirname, "../src").replaceAll("\\", "/") + "/",
    );
  mod._compile(
    ts.transpileModule(source, {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
      },
    }).outputText,
    file,
  );
};
require.extensions[".tsx"] = require.extensions[".ts"];
