import { describe, expect, it } from "vitest";

import { apartWords, renderHeldSheet } from "./held-sheet.js";

const HELD = [
  {
    parts: [
      { title: "You", facts: [{ label: "Name", value: "रोहन Kapoor" }] },
      { title: "Your household", facts: [] },
    ],
    apart: ["what you are allergic to"],
  },
  { parts: [], apart: ["your identity document, which is sealed apart"] },
];

describe("the file of what AMPM holds of a guest (AC-27.2, D-394)", () => {
  it("names what is held and never printed", () => {
    expect(apartWords(HELD)).toBe(
      "We also hold what you are allergic to and your identity document, which is sealed apart. That is never put into a file: ask us, and we tell you what it says.",
    );
    expect(apartWords([{ parts: [] }])).toBeNull();
  });

  it("is a PDF, and the same one for the same content", async () => {
    const sheet = { guest: "Rohan Kapoor", wedding: "Kapoor and Sharma", held: HELD };
    const now = new Date("2027-02-01T06:00:00.000Z");
    const file = await renderHeldSheet(sheet, now);
    expect(file.subarray(0, 5).toString()).toBe("%PDF-");
    expect(await renderHeldSheet(sheet, now)).toEqual(file);
  });
});
