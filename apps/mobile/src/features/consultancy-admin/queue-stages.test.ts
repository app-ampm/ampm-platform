import type { HotelEnquiryStaffView, HotelEnquiryStatus } from "@ampm/core";

import { enquiryFixture } from "./consultancy-admin.test-utils";
import { isBoardOf, queueColumns, queueSections } from "./queue-stages";

const NONE = { new: 0, with_hotel: 0, proposal: 0, client_decision: 0, confirmed: 0, closed: 0 };
const EVERYONE = { stage: null, assignee: null } as const;

const at = (status: HotelEnquiryStatus, last: number): HotelEnquiryStaffView =>
  enquiryFixture({ id: `018f0000-0000-7000-8000-0000000005${last}`, status });

const LIST = [
  at("submitted", 10),
  at("awaiting_hotel", 11),
  at("negotiating", 12),
  at("closed", 13),
];
const COUNTS = { ...NONE, new: 1, with_hotel: 6, closed: 1 };

const read = (parts: ReturnType<typeof queueColumns>) =>
  parts.map(({ stage, enquiries, count }) => [stage, enquiries.length, count]);

describe("queueColumns", () => {
  it("keeps a place for each stage still open, with how many the whole stage holds", () => {
    expect(read(queueColumns(LIST, COUNTS, EVERYONE))).toEqual([
      ["new", 1, 1],
      ["with_hotel", 2, 6],
      ["proposal", 0, 0],
      ["client_decision", 0, 0],
    ]);
  });

  it("counts what it shows where the pipeline counts something else: mine, or waiting on AMPM", () => {
    const mine = queueColumns(LIST, COUNTS, { stage: null, assignee: "me" });
    expect(read(mine)[1]).toEqual(["with_hotel", 2, 2]);
    const waiting = queueColumns(LIST, COUNTS, { stage: "waiting", assignee: null });
    expect(read(waiting)[1]).toEqual(["with_hotel", 2, 2]);
  });

  it("counts what it shows until the pipeline has arrived", () => {
    expect(read(queueColumns(LIST, undefined, EVERYONE))[1]).toEqual(["with_hotel", 2, 2]);
  });
});

describe("queueSections", () => {
  it("has only the stages that hold something, the closed ones too", () => {
    expect(read(queueSections(LIST, COUNTS, EVERYONE))).toEqual([
      ["new", 1, 1],
      ["with_hotel", 2, 6],
      ["closed", 1, 1],
    ]);
  });

  it("has the chosen stage alone", () => {
    const chosen = queueSections(LIST, COUNTS, { stage: "with_hotel", assignee: null });
    expect(read(chosen)).toEqual([["with_hotel", 2, 6]]);
  });
});

describe("isBoardOf", () => {
  it("is the board for everything and for what waits on AMPM, one list for a stage", () => {
    expect(isBoardOf(EVERYONE)).toBe(true);
    expect(isBoardOf({ stage: "waiting", assignee: null })).toBe(true);
    expect(isBoardOf({ stage: "closed", assignee: null })).toBe(false);
  });
});
