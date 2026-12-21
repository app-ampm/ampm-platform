import { describe, expect, it } from "vitest";

import { legalSections } from "./legal-sections";

describe("legalSections", () => {
  it("opens a part at every heading and keeps what follows under it", () => {
    expect(
      legalSections([
        { type: "heading", text: "Rates" },
        { type: "paragraph", text: "Indicative." },
        { type: "list", items: ["one", "two"] },
        { type: "heading", text: "Refunds" },
      ]),
    ).toEqual([
      {
        heading: "Rates",
        blocks: [
          { type: "paragraph", text: "Indicative." },
          { type: "list", items: ["one", "two"] },
        ],
      },
      { heading: "Refunds", blocks: [] },
    ]);
  });

  it("keeps the words before the first heading as a part without one", () => {
    expect(legalSections([{ type: "paragraph", text: "Hello." }])).toEqual([
      { heading: null, blocks: [{ type: "paragraph", text: "Hello." }] },
    ]);
    expect(legalSections([])).toEqual([]);
  });
});
