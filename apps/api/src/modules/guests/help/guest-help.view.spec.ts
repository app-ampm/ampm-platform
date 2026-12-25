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
  assignee: null,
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
  household: {
    id: `${firstName} ${lastName ?? ""}`,
    name: "A household",
    side: "bride",
    _count: { guests: 3 },
  },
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

  it("is told apart by who is like them, the number before the name", () => {
    const household = { ...guest("Asha", "Sen").household, id: "one" };
    const list = [
      guest("Asha", "Sen"),
      guest("Asha", "Sen", { household }),
      guest("Meera", "Rao", { household, phone: "+919876500001" }),
    ];
    expect(toGuestHelp(row, list).maybe).toEqual([
      {
        id: "one",
        name: "A household",
        side: "bride",
        people: 3,
        guest: "Meera Rao",
        hasNumber: true,
      },
      expect.objectContaining({ id: "Asha Sen", guest: "Asha Sen", hasNumber: false }),
    ]);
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
