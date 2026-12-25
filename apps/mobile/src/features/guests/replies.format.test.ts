import type { AttendanceStatus, GuestInvited, HouseholdReply } from "@ampm/core";

import { answersWords, replyLines, replyLook } from "./replies.format";

const to = (name: string, status: AttendanceStatus): GuestInvited => ({
  functionId: `018f0000-0000-7000-8000-00000000${name.length.toString().padStart(4, "0")}`,
  name,
  kind: name.toLowerCase(),
  status,
});

describe("where a guest's reply stands", () => {
  it.each([
    ["nobody asked them", [], "Not asked", "neutral"],
    ["they come to all", ["attending", "attending"], "Coming", "success"],
    [
      "they come to some",
      ["attending", "not_attending", "no_response"],
      "Coming to 1 of 3",
      "success",
    ],
    ["they are not sure", ["tentative", "no_response"], "Maybe", "warning"],
    ["one is still open", ["not_attending", "no_response"], "Not replied", "warning"],
    ["they can't", ["not_attending", "not_attending"], "Can’t come", "neutral"],
  ] as const)("when %s", (_when, statuses, label, tone) => {
    expect(replyLook(statuses.map((status) => ({ status })))).toMatchObject({ label, tone });
  });

  it("says each answer with the functions it is for, the settled ones first", () => {
    const words = answersWords([
      to("Mehendi", "no_response"),
      to("Haldi", "attending"),
      to("Sangeet", "not_attending"),
      to("Wedding", "attending"),
    ]);
    expect(words).toBe(
      "Coming to Haldi, Wedding. Can’t come to Sangeet. Not answered for Mehendi.",
    );
    expect(answersWords([])).toBeNull();
  });
});

describe("one reply of a household", () => {
  const reply: HouseholdReply = {
    id: "018f0000-0000-7000-8000-0000000000a1",
    channel: "phone",
    submittedAt: "2026-11-01T06:30:00.000Z",
    writtenBy: "Zoya Khan",
    people: 3,
    coming: 2,
  };

  it("says how it came, about whom and who wrote it down", () => {
    expect(replyLines(reply)).toEqual({
      value: "Told us by phone",
      detail: "About 3 people, 2 coming. Written down by Zoya Khan",
    });
    expect(replyLines({ ...reply, channel: "web", writtenBy: null, people: 1 })).toEqual({
      value: "Replied from their link",
      detail: "About 1 person, 2 coming",
    });
  });
});
