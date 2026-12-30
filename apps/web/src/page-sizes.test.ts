import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { overweight } from "../scripts/page-sizes.mjs";

/** So many KB that don't compress, as what is left of code after compressing. */
const kb = (count: number) => randomBytes(count * 1024);

describe("the weight of the website's pages (D-468)", () => {
  let next: string;
  const write = (file: string, content: string | Buffer) => {
    mkdirSync(dirname(join(next, file)), { recursive: true });
    writeFileSync(join(next, file), content);
  };
  const page = (route: string, scripts: readonly string[]) => {
    const list = JSON.stringify({ entryJSFiles: { layout: ["frame.js"], page: scripts } });
    const before = "globalThis.__RSC_MANIFEST = globalThis.__RSC_MANIFEST || {};\n";
    write(
      `server/app${route}_client-reference-manifest.js`,
      `${before}globalThis.__RSC_MANIFEST["${route}"] = ${list};\n`,
    );
  };

  beforeEach(() => {
    next = mkdtempSync(join(tmpdir(), "site-"));
    write("build-manifest.json", JSON.stringify({ rootMainFiles: ["next.js"] }));
    write("next.js", kb(130));
    write("frame.js", kb(20));
    write("form.js", kb(60));
    page("/(site)/about/page", ["frame.js"]);
    page("/(site)/contact/page", ["form.js"]);
  });
  afterEach(() => rmSync(next, { recursive: true }));

  it("passes pages of today's weight, a shared script counted once", () => {
    expect(overweight(next)).toEqual([]);
  });

  it("names every page that a heavier frame makes too heavy", () => {
    write("frame.js", kb(70));
    expect(overweight(next)).toEqual([
      expect.stringMatching(/^\/\(site\)\/about\/page: 20\d KB, at most 180$/),
      expect.stringMatching(/^\/\(site\)\/contact\/page: 26\d KB, at most 250$/),
    ]);
  });

  it("fails where nothing was built", () => {
    rmSync(join(next, "server/app/(site)"), { recursive: true });
    expect(() => overweight(next)).toThrow(/No pages/);
  });
});
