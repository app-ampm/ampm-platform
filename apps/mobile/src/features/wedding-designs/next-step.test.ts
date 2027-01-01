import type { DesignVersion } from "@ampm/core";

import { nextStep, startLabel } from "./next-step";
import { answered, pictureFixture, versionFixture } from "./wedding-designs.test-utils";

/* What the page of a design asks for next, on its one ivory card (ADesignTeam). */

const RIGHTS = { canStart: true, canShare: true };
const stepOf = (
  version: DesignVersion | null,
  more: Partial<Parameters<typeof nextStep>[0]> = {},
) =>
  nextStep({
    design: { versions: version ? [version] : [] },
    version,
    rights: RIGHTS,
    isAsked: false,
    ...more,
  });
const shared = versionFixture({ status: "shared" });
const changes = versionFixture(answered("revision_requested"));

describe("the next step of a design", () => {
  it("is to start one nobody has started, for whoever may", () => {
    expect(stepOf(null)).toBe("start");
    expect(stepOf(null, { rights: { ...RIGHTS, canStart: false } })).toBeNull();
    expect(startLabel({ versions: [shared] })).toBe("Start version 2");
  });

  it("is to share a draft that has a picture", () => {
    const draft = versionFixture({ pictures: [pictureFixture()] });
    expect(stepOf(draft)).toBe("share");
    expect(stepOf({ ...draft, pictures: [] })).toBeNull();
    expect(stepOf(draft, { rights: { ...RIGHTS, canShare: false } })).toBeNull();
  });

  it("is to answer the family, unless they asked for another version", () => {
    expect(stepOf(shared)).toBeNull();
    expect(stepOf(shared, { isAsked: true })).toBe("answer");
    expect(stepOf(changes, { isAsked: true })).toBe("start");
  });

  it("goes back to their question while the next version is in the making", () => {
    const versions = [versionFixture({ versionNumber: 2 }), changes];
    expect(stepOf(changes, { design: { versions } })).toBeNull();
    expect(stepOf(changes, { design: { versions }, isAsked: true })).toBe("answer");
  });
});
