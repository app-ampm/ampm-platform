import { defineConfig } from "tsup";

// A file for each source file (the shared parts as chunks), and one with all the types. The website's build leaves out the
// files a page doesn't use ("sideEffects": false), which it can't do inside a single one (D-468).
export default defineConfig({
  entry: ["src/**/*.ts", "!src/**/*.test.ts", "!src/**/*.d.ts"],
  splitting: true,
  format: ["esm"],
  dts: { entry: "src/index.ts" },
  sourcemap: true,
  clean: true,
  target: "es2022",
});
