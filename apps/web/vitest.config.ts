import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/** A picture as Next hands it over: its address and size, not Vite's bare address. */
const nextImages = {
  name: "next-images",
  enforce: "pre" as const,
  load: (id: string) =>
    id.endsWith(".jpg")
      ? `export default ${JSON.stringify({ src: `/photos/${path.basename(id)}`, width: 1, height: 1 })}`
      : undefined,
};

export default defineConfig({
  plugins: [nextImages],
  // The `@/` alias from tsconfig.json, which Next resolves on its own.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // The end-to-end run's own support code is tested here too; its specs are Playwright's.
  test: { include: ["src/**/*.test.{ts,tsx}", "e2e/support/**/*.test.ts"], passWithNoTests: true },
});
