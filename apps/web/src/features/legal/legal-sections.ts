import type { LegalBlock } from "@ampm/core";

/** A part of a legal text: its heading, when it has one, and the paragraphs and lists under it. */
export interface LegalSection {
  readonly heading: string | null;
  readonly blocks: readonly LegalBlock[];
}

/**
 * A legal text's blocks as the page sets them: every heading opens a part, and what comes before the
 * first heading is a part without one.
 *
 *   legalSections([{ type: "heading", text: "Rates" }, { type: "paragraph", text: "…" }]);
 *   // [{ heading: "Rates", blocks: [{ type: "paragraph", … }] }]
 */
export function legalSections(blocks: readonly LegalBlock[]): readonly LegalSection[] {
  const sections: { heading: string | null; blocks: LegalBlock[] }[] = [];
  for (const block of blocks) {
    if (block.type === "heading") sections.push({ heading: block.text, blocks: [] });
    else if (sections.length === 0) sections.push({ heading: null, blocks: [block] });
    else sections.at(-1)?.blocks.push(block);
  }
  return sections;
}
