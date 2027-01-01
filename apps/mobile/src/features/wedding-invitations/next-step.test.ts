import { canStartAnother, nextStep, type NextStepGiven } from "./next-step";
import {
  answered,
  EACH_SIDE,
  invitationFixture,
  versionFixture,
} from "./wedding-invitations.test-utils";

/* Which one thing an invitation's page asks for, on its ivory card. */

const ALL = { canStart: true, canEdit: true, canShare: true };
const given = (
  version: ReturnType<typeof versionFixture> | null,
  more: Partial<NextStepGiven> = {},
): NextStepGiven => ({
  invitation: invitationFixture({ versions: version ? [version] : [] }),
  version,
  rights: ALL,
  canSend: false,
  ...more,
});

describe("the next step of an invitation", () => {
  it("is its first version while there is none", () => {
    expect(nextStep(given(null))).toBe("start");
    expect(nextStep(given(null, { rights: { ...ALL, canStart: false } }))).toBeNull();
  });

  it("is a draft's words until they are whole, then the family", () => {
    const half = versionFixture({ words: [EACH_SIDE[0]] });
    expect(nextStep(given(half))).toBe("write");
    expect(nextStep(given(half, { rights: { ...ALL, canEdit: false } }))).toBeNull();
    expect(nextStep(given(versionFixture()))).toBe("share");
    expect(nextStep(given(versionFixture(), { rights: { ...ALL, canShare: false } }))).toBeNull();
  });

  it("is another version where they asked for one, but not while one is in the making", () => {
    const asked = versionFixture(answered("revision_requested"));
    expect(nextStep(given(asked))).toBe("start");
    const invitation = invitationFixture({ versions: [versionFixture({ id: "draft" }), asked] });
    expect(nextStep(given(asked, { invitation }))).toBeNull();
    expect(canStartAnother({ invitation, rights: ALL })).toBe(false);
  });

  it("is sending it once they said yes, for whoever sends", () => {
    const agreed = versionFixture(answered("approved"));
    expect(nextStep(given(agreed, { canSend: true }))).toBe("send");
    expect(nextStep(given(agreed))).toBeNull();
  });
});
