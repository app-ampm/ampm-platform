import { NONE } from "@/features/wedding-budget/budget-line-form";

import {
  checkDesign,
  designBody,
  designChanges,
  draftFromDesign,
  ownerRefusal,
} from "./design-form";
import { AGREED, CHITRA, WITH_FAMILY } from "./wedding-designs.test-utils";

/* What the form for a design holds and sends (TW-40, D-336). */

describe("a new design", () => {
  const blank = draftFromDesign(null);

  it("starts as a décor drawing for the whole wedding, and needs a name and somebody", () => {
    expect(blank).toMatchObject({ category: "render", functionId: NONE });
    expect(checkDesign(blank)).toEqual({
      title: "Give it a name",
      ownerUserId: "Choose who works on it",
    });
    expect(checkDesign({ ...blank, title: "  ", ownerUserId: CHITRA.id }).title).toBeDefined();
  });

  it("sends its name without the spaces round it, and nothing for what was left empty", () => {
    const draft = { ...blank, title: " Haldi canopy ", ownerUserId: CHITRA.id, brief: "  " };
    expect(designBody(draft)).toEqual({
      title: "Haldi canopy",
      category: "render",
      functionId: null,
      ownerUserId: CHITRA.id,
      brief: null,
    });
  });
});

describe("a change to one", () => {
  it("sends only what changed", () => {
    const draft = draftFromDesign(WITH_FAMILY);
    expect(designChanges(draft, WITH_FAMILY)).toEqual({});
    expect(designChanges({ ...draft, functionId: NONE, brief: "" }, WITH_FAMILY)).toEqual({
      functionId: null,
      brief: null,
    });
    expect(designChanges({ ...draftFromDesign(AGREED), title: "Palette" }, AGREED)).toEqual({
      title: "Palette",
    });
  });

  it("puts the server's word on who works on it under that field", () => {
    const message = "They can’t work on designs";
    expect(ownerRefusal([{ path: "ownerUserId", message }])).toBe(message);
    expect(ownerRefusal([{ path: "title", message }])).toBeUndefined();
  });
});
