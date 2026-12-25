import type { ClientRequest } from "@ampm/core";

import { KABIR, YOU } from "../approvals/approvals.fixtures";
import { SANGEET } from "../own-weddings/own-weddings.fixtures";
import { aboutChoices, aboutFields, kindOptions, kindsFor, sendNote } from "./ask.format";
import { NEEDS_REPLY, REQUEST, RITU } from "./requests.fixtures";
import {
  askHref,
  askedLine,
  dayWords,
  leadOf,
  requestChip,
  requestLine,
  requestLook,
  requestNews,
  requestNumber,
  requestSteps,
  shortAskedLine,
  chatRequestStanding,
  writtenDown,
} from "./requests.format";

const NOW = new Date("2026-12-22T06:30:00.000Z");
const at = (over: Partial<ClientRequest>): ClientRequest => ({
  ...REQUEST,
  takenBy: RITU,
  ...over,
});

describe("where a request stands", () => {
  it.each([
    [{ status: "submitted" }, "Sent", 1, "Someone looks at it"],
    [{ status: "under_review" }, "Being checked", 2, "Ritu is checking it"],
    [{ status: "clarification_requested" }, "Needs your reply", 2, "Write back here"],
    [{ status: "accepted", outcome: "accepted" }, "Yes", 3, "Ritu said yes"],
    [{ status: "implemented", outcome: "accepted" }, "Done", 4, "It’s done."],
    // Closed, it says what came of it.
    [{ status: "closed", outcome: "accepted" }, "Done", 4, "It’s done."],
    [{ status: "rejected", outcome: "rejected" }, "Not possible", null, "can’t be done"],
    [{ status: "closed", outcome: "rejected" }, "Not possible", null, "can’t be done"],
    [{ status: "withdrawn" }, "Taken back", null, "You took it back"],
  ] as const)("reads %o as %s", (over, label, done, news) => {
    const request = at(over);
    expect(requestChip(request).label).toBe(label);
    expect(requestSteps(request)).toEqual(done === null ? null : { steps: 4, done });
    expect(requestNews(request, "Ritu", YOU.id)).toContain(news);
  });

  it("is finished once a question is answered, in three steps", () => {
    const answered = at({ requestType: "question", status: "answered", outcome: "answered" });
    expect(requestSteps(answered)).toEqual({ steps: 3, done: 3 });
    expect(requestNews(answered, "Ritu", YOU.id)).toContain("write back here");
    // Nothing can be written in it any more.
    const closed = at({ status: "closed", outcome: "answered" });
    expect(requestNews(closed, "Ritu", YOU.id)).not.toContain("write back here");
  });
});

describe("who asked, when, and who has it", () => {
  it("says so in a line, and leaves the reader's own name off where there is little room", () => {
    expect(askedLine(REQUEST, YOU.id, NOW)).toBe("You, today");
    expect(shortAskedLine(REQUEST, YOU.id, NOW)).toBe("today");
    expect(shortAskedLine(NEEDS_REPLY, YOU.id, NOW)).toBe("Kabir, 18 Dec");
    expect(dayWords("2026-12-21T06:30:00.000Z", NOW)).toBe("yesterday");
  });

  it("tells the family of a change that a dearer price is theirs to agree first", () => {
    const yes = { status: "accepted", outcome: "accepted" } as const;
    const news = (requestType: ClientRequest["requestType"]) =>
      requestNews(at({ ...yes, requestType }), "Ritu", YOU.id);
    expect(news("change_request")).toMatch(
      /If a price goes up, we ask for your yes to it first\.$/,
    );
    expect(news("question")).toBe("Ritu said yes, and is seeing to it now.");
  });

  it.each([
    ["submitted", null, "You, today"],
    ["under_review", RITU, "You, today. Ritu is checking it"],
    ["clarification_requested", RITU, "You, today. Ritu asked you something"],
    ["accepted", RITU, "You, today. Ritu is seeing to it"],
    ["answered", RITU, "You, today"],
  ] as const)("while it is %s", (status, takenBy, line) => {
    expect(requestLine(at({ status, takenBy }), YOU.id, NOW)).toBe(line);
  });

  it("knows whoever runs the wedding by first name, and AMPM until it does", () => {
    const team = [{ id: RITU.id, name: RITU.name, isLead: true, works: [] }];
    expect(leadOf(team)).toEqual({ fullName: "Ritu Kapoor", name: "Ritu" });
    expect(leadOf(undefined)).toEqual({ fullName: null, name: "AMPM" });
  });
});

describe("what it is about", () => {
  it("is a function in its own colour, a thing every wedding has, or nothing", () => {
    expect(requestNumber(REQUEST)).toBe("Request 31, Sangeet");
    expect(requestNumber(NEEDS_REPLY)).toBe("Request 29, The hotel");
    expect(requestNumber({ ...REQUEST, function: null })).toBe("Request 31");
    expect(requestLook(REQUEST).tone).toBe("sangeet");
    expect(requestLook(NEEDS_REPLY)).toEqual({ tone: "peacock", scene: "haveli" });
    expect(requestLook({ topic: null, function: null }).scene).toBe("invite");
  });

  it("offers the standing functions, then the hotel, the guests and the money", () => {
    const off = { ...SANGEET, id: "off", name: "Brunch", status: "cancelled" as const };
    expect(aboutChoices([SANGEET, off]).map(({ label }) => label)).toEqual([
      "Sangeet",
      "Hotel",
      "Guests",
      "Money",
    ]);
    expect(aboutFields(SANGEET.id)).toEqual({ topic: null, functionId: SANGEET.id });
    expect(aboutFields("guests")).toEqual({ topic: "guests", functionId: null });
    expect(aboutFields(null)).toEqual({ topic: null, functionId: null });
  });
});

describe("asking", () => {
  it("carries what the page it starts from knows", () => {
    expect(askHref({ weddingId: "w", functionId: "f", kind: "change_request" })).toEqual({
      pathname: "/portal/wedding/requests/new",
      params: { wedding: "w", function: "f", kind: "change_request" },
    });
    expect(askHref({ weddingId: "w", topic: "guests", kind: "question" })).toMatchObject({
      params: { wedding: "w", topic: "guests", kind: "question" },
    });
    expect(askHref({})).toMatchObject({ params: {} });
  });

  it("is for anything while the wedding is planned or on hold, and for help once it is over", () => {
    const all = ["A question", "A change", "Help"];
    expect(kindOptions(kindsFor("planning")).map(({ label }) => label)).toEqual(all);
    expect(kindOptions(kindsFor("on_hold")).map(({ label }) => label)).toEqual(all);
    expect(kindsFor("closed")).toEqual(["support"]);
  });

  it("says what a change needs before it happens, and what waits", () => {
    const ritu = { fullName: RITU.name, name: "Ritu" };
    const nobody = { fullName: null, name: "AMPM" };
    expect(sendNote("change_request", "planning", ritu)).toContain("you approve that part first");
    expect(sendNote("question", "planning", ritu)).toMatch(/^Ritu, or someone on your team/);
    expect(sendNote("question", undefined, nobody)).toBe("Someone at AMPM writes back here.");
    expect(sendNote("change_request", undefined, nobody)).toMatch(/^We check/);
    expect(sendNote("change_request", "on_hold", ritu)).toContain("waits until it starts again");
    expect(sendNote("support", "closed", ritu)).toContain("is over");
  });
});

it("tells the other of the family by name", () => {
  const taken = at({ status: "withdrawn", askedBy: KABIR });
  expect(requestNews(taken, "Ritu", YOU.id)).toMatch(/^Kabir took it back/);
});

describe("one AMPM wrote down for them (D-321)", () => {
  it("says so, and never who did", () => {
    expect(writtenDown(REQUEST)).toBeUndefined();
    expect(writtenDown({ isWrittenByAmpm: true, isFromChat: false })).toBe(
      "We wrote it down for you.",
    );
    expect(writtenDown({ isWrittenByAmpm: true, isFromChat: true })).toBe(
      "We wrote it down from the chat, so it doesn’t get lost.",
    );
  });

  it("says where it stands under the chat's message", () => {
    expect(chatRequestStanding("submitted")).toBe("Sent");
    expect(chatRequestStanding("clarification_requested")).toBe("Needs your reply");
    expect(chatRequestStanding("closed")).toBe("Finished");
  });
});
