import { describe, expect, it } from "vitest";

import { withoutNames } from "./incidents.record.js";

describe("an incident without the names of whoever was erased (D-448)", () => {
  it.each([
    ["Asha Sen fainted by the stage", "Erased fainted by the stage"],
    ["We rang ASHA SEN, and Asha Sen came", "We rang Erased, and Erased came"],
    ["Asha Sengupta fell", "Asha Sengupta fell"],
    ["Natasha Sen fell", "Natasha Sen fell"],
    ["The lights went out", "The lights went out"],
  ])("%s", (text, left) => {
    expect(withoutNames(text, ["Asha Sen"])).toBe(left);
  });

  it("takes several, with whatever signs they have, and leaves nothing where nothing was", () => {
    const names = ["J. (Jo) Shah", "अनीता शर्मा"];
    expect(withoutNames("J. (Jo) Shah और अनीता शर्मा आए", names)).toBe("Erased और Erased आए");
    expect(withoutNames(null, names)).toBeNull();
  });
});
