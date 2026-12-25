import { afterEach, describe, expect, it, vi } from "vitest";

import type { GuestBatch, GuestBatchInput } from "@ampm/core";

import {
  useCancelGuestBatch,
  useGuestBatch,
  useGuestBatchCheck,
  useGuestBatches,
  useRetryGuestBatch,
  useSendGuestBatch,
  useTryGuestBatch,
} from "./use-guest-batches";
import { useChangeGuestLink, useGuestLinks, useHouseholdLink } from "./use-guest-links";
import { useGuestHandMessage, useGuestMessages, useSettleGuestMessage } from "./use-guest-messages";

/* What the guests are sent, and the links they answer from (D-373): where each is asked for, kept and read again. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000e0001";
const HOME = "0192f1a0-0000-7000-8000-0000000e0002";
const BATCH = "0192f1a0-0000-7000-8000-0000000e0003";
const MESSAGE = "0192f1a0-0000-7000-8000-0000000e0004";
const INVITATION = "0192f1a0-0000-7000-8000-0000000e0005";
const LINK = "0192f1a0-0000-7000-8000-0000000e0006";
const AT = `/projects-admin/weddings/${WEDDING}`;
const BATCHES = `${AT}/guest-batches`;
const MESSAGES = `${AT}/guest-messages`;
const LINKS = `${AT}/guest-links`;
const KEY = ["projects-admin", "weddings", WEDDING];
const SENDING = [...KEY, "guest-sending"];
const OF = { projectId: WEDDING, batchId: BATCH };

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess?: (given: unknown) => void;
  readonly onSettled: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
  readonly gcTime?: number;
  readonly refetchInterval?: (query: {
    state: { data: Partial<GuestBatch> | undefined };
  }) => unknown;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  again: [] as unknown[],
  kept: [] as unknown[],
  asked: [] as string[],
  page: { items: [] as unknown[], nextCursor: null },
  request: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return {
    keepPreviousData: () => undefined,
    useQuery: keep,
    useInfiniteQuery: keep,
    useMutation: keep,
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.again.push(queryKey),
      setQueryData: (key: unknown, data: unknown) => seen.kept.push([key, data]),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => {
      seen.asked.push(path);
      return seen.page;
    },
  }),
}));

function useOptionsOf<Options>(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.again = [];
  seen.kept = [];
  seen.asked = [];
  seen.page = { items: [], nextCursor: null };
  seen.request.mockClear();
});

const every = { batchId: undefined, householdId: undefined, status: undefined };

describe("what is read", () => {
  it.each([
    [
      "one invitation's batches",
      () => useGuestBatches(WEDDING, INVITATION),
      `${BATCHES}?invitationId=${INVITATION}`,
      [...SENDING, "batches", INVITATION],
    ],
    [
      "a wedding's batches",
      () => useGuestBatches(WEDDING),
      `${BATCHES}?`,
      [...SENDING, "batches", null],
    ],
    ["one batch", () => useGuestBatch(OF), `${BATCHES}/${BATCH}`, [...SENDING, "batch", BATCH]],
    [
      "what did not arrive of a batch",
      () => useGuestMessages(WEDDING, { batchId: BATCH, status: "failed" }),
      `${MESSAGES}?batchId=${BATCH}&status=failed`,
      [...SENDING, "messages", { ...every, batchId: BATCH, status: "failed" }],
    ],
    [
      "what a household was sent",
      () => useGuestMessages(WEDDING, { householdId: HOME }),
      `${MESSAGES}?householdId=${HOME}`,
      [...SENDING, "messages", { ...every, householdId: HOME }],
    ],
    [
      "the words of one by hand",
      () => useGuestHandMessage(WEDDING, MESSAGE),
      `${MESSAGES}/${MESSAGE}/by-hand`,
      [...SENDING, "by-hand", MESSAGE],
    ],
    [
      "the shared links",
      () => useGuestLinks(WEDDING, { kind: "shared", state: "open" }),
      `${LINKS}?kind=shared&state=open`,
      [...KEY, "guest-links", "list", { kind: "shared", state: "open" }],
    ],
  ])("asks for %s at its own address, under its own key", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useOptionsOf<Query>(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("asks for nothing nobody opened, and keeps no words with a link in them", () => {
    expect(useOptionsOf<Query>(() => useGuestBatchCheck(WEDDING, null)).enabled).toBe(false);
    const closed = useOptionsOf<Query>(() => useGuestHandMessage(WEDDING, null));
    expect([closed.enabled, closed.gcTime]).toEqual([false, 0]);
  });

  it("asks after a batch again only while it is on its way", () => {
    const { refetchInterval } = useOptionsOf<Query>(() => useGuestBatch(OF));
    const after = (state: GuestBatch["state"]) => refetchInterval?.({ state: { data: { state } } });
    expect(after("sending")).toBeGreaterThan(0);
    expect(after("by_hand")).toBe(false);
    expect(refetchInterval?.({ state: { data: undefined } })).toBe(false);
  });

  it("knows the link a household has now, whatever was stopped before it", async () => {
    const { queryFn } = useOptionsOf<Query>(() => useHouseholdLink(WEDDING, HOME));
    expect(await queryFn({})).toBeNull();
    expect(seen.asked).toEqual([`${LINKS}?householdId=${HOME}`]);
    const expired = { id: LINK, state: "expired" };
    seen.page = { items: [{ id: "old", state: "stopped" }, expired], nextCursor: null };
    expect(await queryFn({})).toEqual(expired);
  });
});

const REQUEST: GuestBatchInput = { invitationId: INVITATION, channel: "whatsapp" };

describe("what is sent", () => {
  it.each([
    ["sends a batch", () => useSendGuestBatch(WEDDING), REQUEST, BATCHES, REQUEST],
    ["calls one off", () => useCancelGuestBatch(OF), undefined, `${BATCHES}/${BATCH}/cancel`, {}],
    [
      "tries the failed again",
      () => useRetryGuestBatch(OF),
      undefined,
      `${BATCHES}/${BATCH}/retry`,
      {},
    ],
    [
      "says what came of one by hand",
      () => useSettleGuestMessage(WEDDING, MESSAGE),
      "wrong_number",
      `${MESSAGES}/${MESSAGE}/by-hand`,
      { outcome: "wrong_number" },
    ],
  ])("%s, and has it all read again", async (_what, useHook, given, path, body) => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(useHook);
    await mutationFn(given);
    const sent = expect.objectContaining({ method: "POST", body });
    expect(seen.request).toHaveBeenCalledWith(path, sent);
    onSettled();
    expect(seen.again).toEqual([
      SENDING,
      [...KEY, "guest-links"],
      [...KEY, "households", "guest-calls"],
    ]);
  });

  it("counts a batch without sending it, and sends one to whoever asks", async () => {
    const { queryFn } = useOptionsOf<Query>(() => useGuestBatchCheck(WEDDING, REQUEST));
    await queryFn({});
    const { mutationFn } = useOptionsOf<Mutation>(() => useTryGuestBatch(WEDDING));
    await mutationFn({ invitationId: INVITATION });
    const paths = seen.request.mock.calls.map((call: unknown[]) => call[0]);
    expect(paths).toEqual([`${BATCHES}/check`, `${BATCHES}/try`]);
  });

  it("opens the batch it sent without asking for it", () => {
    const batch = { id: BATCH };
    useOptionsOf<Mutation>(() => useSendGuestBatch(WEDDING)).onSuccess?.(batch);
    expect(seen.kept).toEqual([[[...SENDING, "batch", BATCH], batch]]);
  });
});

describe("a link", () => {
  it.each([
    [{ what: "make", link: { scope: "wedding" } }, "POST", LINKS, { scope: "wedding" }],
    [{ what: "replace", id: LINK }, "POST", `${LINKS}/${LINK}/replace`, {}],
    [{ what: "stop", id: LINK }, "POST", `${LINKS}/${LINK}/stop`, {}],
    [{ what: "lastDay", id: LINK, lastDay: null }, "PATCH", `${LINKS}/${LINK}`, { lastDay: null }],
  ])("is changed: %o", async (change, method, path, body) => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(() => useChangeGuestLink(WEDDING));
    await mutationFn(change);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method, body }));
    onSettled();
    expect(seen.again).toEqual([[...KEY, "guest-links"]]);
  });
});
