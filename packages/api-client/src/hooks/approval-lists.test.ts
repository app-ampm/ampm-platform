import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { StaffApproval } from "@ampm/core";

import { APPROVALS_QUERY_KEY } from "./approval-keys";
import { countsAfter, moveInLists } from "./approval-lists";

/* An answered approval leaves what waits and joins what is decided at once, before the lists are read again. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000e0005";
const OTHER_WEDDING = "0192f1a0-0000-7000-8000-0000000e0006";
const idOf = (last: number): string => `0192f1a0-0000-7000-8000-0000000e01${10 + last}`;

const approval = (last: number, over: Partial<StaffApproval> = {}): StaffApproval => ({
  id: idOf(last),
  recordType: "hotel_proposal",
  recordId: idOf(last + 40),
  title: `Hotel ${last}`,
  hotel: null,
  pictureUrl: null,
  amount: null,
  opens: { entityType: "hotel_enquiry", entityId: idOf(last + 60) },
  versionNumber: 1,
  status: "submitted",
  requestedBy: { id: idOf(80), name: "Ishaan Sethi" },
  requestedAt: `2026-11-0${last}T06:30:00.000Z`,
  answerBy: "2026-11-20",
  requiredDecisions: 1,
  decidedAt: null,
  replacedBy: null,
  wedding: { id: WEDDING, name: "Ananya & Kabir", code: "AMPM-2026-001" },
  remindedAt: null,
  answers: [],
  approvers: [],
  ...over,
});

type Query = Readonly<Record<string, string>>;
interface Page {
  readonly items: readonly StaffApproval[];
  readonly nextCursor: string | null;
}

/** A client that has read these lists already, each a list of pages. */
function haveRead(lists: ReadonlyArray<readonly [Query, readonly Page[]]>) {
  const client = new QueryClient();
  const key = (query: Query) => [...APPROVALS_QUERY_KEY, "list", query];
  for (const [query, pages] of lists) {
    client.setQueryData(key(query), { pages, pageParams: pages.map(() => undefined) });
  }
  const titles = (query: Query) =>
    client
      .getQueryData<{ pages: readonly Page[] }>(key(query))
      ?.pages.map(({ items }) => items.map(({ title }) => title));
  return { client, titles };
}
const page = (items: readonly StaffApproval[], nextCursor: string | null = null): Page => ({
  items,
  nextCursor,
});

const WAITING = { state: "waiting", projectId: WEDDING };
const DECIDED = { state: "decided", projectId: WEDDING };

describe("an approval that was just answered", () => {
  it("leaves what waits and stands among what is decided, by the day it was asked", () => {
    const { client, titles } = haveRead([
      [WAITING, [page([approval(2), approval(5)])]],
      [DECIDED, [page([approval(4), approval(1)].map((one) => ({ ...one, status: "approved" })))]],
    ]);
    moveInLists(client, APPROVALS_QUERY_KEY, approval(2, { status: "approved" }));
    expect(titles(WAITING)).toEqual([["Hotel 5"]]);
    expect(titles(DECIDED)).toEqual([["Hotel 4", "Hotel 2", "Hotel 1"]]);
  });

  it("stays where it waits, with the answer it has, while another of them must say yes", () => {
    const { client, titles } = haveRead([
      [WAITING, [page([approval(2), approval(5)])]],
      [DECIDED, [page([])]],
    ]);
    moveInLists(client, APPROVALS_QUERY_KEY, approval(2, { title: "Half agreed" }));
    expect(titles(WAITING)).toEqual([["Half agreed", "Hotel 5"]]);
    expect(titles(DECIDED)).toEqual([[]]);
  });

  it("goes into no list it does not belong to, and changes none that holds it once already", () => {
    const { client, titles } = haveRead([
      [{ state: "decided", projectId: OTHER_WEDDING }, [page([])]],
      [{ state: "decided", recordType: "budget_line" }, [page([])]],
      [{ recordId: idOf(42) }, [page([approval(2)])]],
      [{ state: "settled" }, [page([])]],
    ]);
    moveInLists(client, APPROVALS_QUERY_KEY, approval(2, { status: "rejected", title: "No" }));
    expect(titles({ state: "decided", projectId: OTHER_WEDDING })).toEqual([[]]);
    expect(titles({ state: "decided", recordType: "budget_line" })).toEqual([[]]);
    expect(titles({ recordId: idOf(42) })).toEqual([["No"]]);
    expect(titles({ state: "settled" })).toEqual([["No"]]);
  });

  it("waits for the list to be read where its place is on a page nobody has loaded", () => {
    const decided = [approval(8), approval(7)].map((one) => ({
      ...one,
      status: "approved" as const,
    }));
    const { client, titles } = haveRead([
      [DECIDED, [page(decided.slice(0, 1), "next"), page(decided.slice(1), "more")]],
    ]);
    moveInLists(client, APPROVALS_QUERY_KEY, approval(2, { status: "approved" }));
    expect(titles(DECIDED)).toEqual([["Hotel 8"], ["Hotel 7"]]);
  });

  it("leaves a list alone that was asked for and has not come yet", () => {
    const client = new QueryClient();
    const key = [...APPROVALS_QUERY_KEY, "list", WAITING];
    client.getQueryCache().build(client, { queryKey: key });
    moveInLists(client, APPROVALS_QUERY_KEY, approval(2, { status: "approved" }));
    expect(client.getQueryData(key)).toBeUndefined();
  });
});

describe("the counts beside the lists", () => {
  const counts = { waiting: 2, approved: 1, changesAsked: 0, declined: 0 };

  it.each([
    ["approved", { waiting: 1, approved: 2, changesAsked: 0, declined: 0 }],
    ["revision_requested", { waiting: 1, approved: 1, changesAsked: 1, declined: 0 }],
    ["rejected", { waiting: 1, approved: 1, changesAsked: 0, declined: 1 }],
    ["submitted", counts],
  ] as const)("follow an answer that leaves it %s", (status, after) => {
    expect(countsAfter(counts, status)).toEqual(after);
  });

  it("never fall under none, when what was read is older than the answer", () => {
    expect(countsAfter({ ...counts, waiting: 0 }, "approved").waiting).toBe(0);
  });
});
