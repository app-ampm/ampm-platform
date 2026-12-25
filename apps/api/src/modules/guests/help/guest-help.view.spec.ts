import { describe, expect, it } from "vitest";

import type { HelpRow, LikeRow } from "./guest-help.repository.js";
import { toGuestHelp } from "./guest-help.view.js";

/* The households offered beside a guest nobody found (AC-10.12, D-364). */

const row: HelpRow = {
  id: "h-1",
  requestType: "match",
  status: "open",
  claimedName: "Asha Sen",
  claimedPhone: "+919876500001",
  message: null,
  answerBy: null,
  timesAsked: 1,
  resolvedAt: null,
  resolutionText: null,
  createdAt: new Date("2027-01-10T10:00:00Z"),
  link: { linkScope: "side", side: "bride" },
  household: null,
};
const guest = (
  firstName: string,
  lastName: string | null,
  extra: Partial<LikeRow> = {},
): LikeRow => ({
  firstName,
  lastName,
  phone: null,
  whatsappNumber: null,
  household: { id: `${firstName} ${lastName ?? ""}`, name: "A household" },
  ...extra,
});
const maybe = (guests: LikeRow[], change: Partial<HelpRow> = {}) =>
  toGuestHelp({ ...row, ...change }, guests).maybe.map(({ id }) => id.trim());

describe("whom a call for help could be", () => {
  it("is whoever has the number, or the first name and the last", () => {
    const list = [
      guest("Meera", "Rao", { phone: "+919876500001" }),
      guest("Tara", "Rao", { whatsappNumber: "+919876500001" }),
      guest("ASHA", "Sen"),
      guest("Asha", null),
      guest("Asha", "Mehra"),
      guest("Kabir", "Sen"),
    ];
    expect(maybe(list)).toEqual(["Meera Rao", "Tara Rao", "ASHA Sen", "Asha"]);
  });

  it("is anybody of that first name when they gave no other", () => {
    expect(maybe([guest("Asha", "Mehra"), guest("Kabir", "Sen")], { claimedName: "asha" })).toEqual(
      ["Asha Mehra"],
    );
  });

  it("names each household once, five at most, and none once it is settled", () => {
    const same = Array.from({ length: 9 }, (_, at) => guest("Asha", `Sen ${at % 7}`));
    expect(maybe(same)).toHaveLength(5);
    expect(maybe(same, { status: "closed", resolutionText: "Not invited" })).toEqual([]);
  });
});
