import { describe, expect, it } from "vitest";
import { z } from "zod";

import { importCellMessage } from "./hotel-import.words.js";

const said = (schema: z.ZodType, value: unknown): string | undefined => {
  const parsed = schema.safeParse(value);
  const issue = parsed.success ? undefined : parsed.error.issues[0];
  return issue && importCellMessage(issue);
};

describe("importCellMessage", () => {
  it.each([
    ["an empty cell", z.string().min(1), "", "Fill this in"],
    ["a missing cell", z.string(), undefined, "Fill this in"],
    ["a long text", z.string().max(3), "abcd", "Keep this to 3 characters"],
    ["words for a number", z.number(), "ten", "Write a number, such as 120"],
    ["a part of a number", z.number().int(), 1.5, "Write a whole number, such as 120"],
    ["a number too high", z.number().max(5), 6, "Use 5 or less"],
    ["a number too low", z.number().min(1), 0, "Use 1 or more"],
    ["neither yes nor no", z.boolean(), "maybe", "Write yes or no"],
    ["a list too long", z.array(z.string()).max(1), ["a", "b"], "List 1 at most"],
    ["an unknown choice", z.enum(["draft", "active"]), "on", "Use one of: draft, active"],
    [
      "half an address",
      z.string().url(),
      "ampm",
      "Write the full web address, starting with https://",
    ],
    ["a day written another way", z.iso.date(), "14/2/2027", "Write the date as 2027-02-14"],
  ])("says what to write for %s", (_case, schema, value, words) => {
    expect(said(schema, value)).toBe(words);
  });

  it("keeps the words a rule has of its own", () => {
    const rule = z.string().regex(/^[a-z-]+$/, "Use lowercase words joined by single hyphens");
    expect(said(rule, "North Goa")).toBe("Use lowercase words joined by single hyphens");
  });
});
