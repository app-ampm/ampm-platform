import { afterEach, describe, expect, it, vi } from "vitest";

import type { GuestCallInput, GuestRemindersInput } from "@ampm/core";

import {
  useGuestCallFigures,
  useHomesToCall,
  useHouseholdCalls,
  useWriteCall,
} from "./use-guest-calls";
import { useSettleGuestMessage } from "./use-guest-messages";
import { useGuestReminders, useSetGuestReminders } from "./use-guest-reminders";

/* Whom to call and the reminders (D-375): where each is asked for, kept and read again. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000e0001";
const HOME = "0192f1a0-0000-7000-8000-0000000e0002";
const MESSAGE = "0192f1a0-0000-7000-8000-0000000e0004";
const AT = `/projects-admin/weddings/${WEDDING}`;
const KEY = ["projects-admin", "weddings", WEDDING];
const HOMES = [...KEY, "households"];
const CALLS = [...HOMES, "guest-calls"];
const REMINDERS = [...KEY, "guest-sending", "reminders"];

interface Mutation {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess?: (given: unknown) => void;
  readonly onError?: () => void;
  readonly onSettled?: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  again: [] as unknown[],
  kept: [] as unknown[],
  asked: [] as string[],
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
      return { items: [], nextCursor: null };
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
  seen.request.mockClear();
});

it.each([
  [
    "whom to call later",
    () => useHomesToCall(WEDDING, "later"),
    `${AT}/guest-calls?show=later&limit=10`,
    [...CALLS, "list", "later"],
  ],
  [
    "how the homes answer",
    () => useGuestCallFigures(WEDDING),
    `${AT}/guest-calls/figures`,
    [...CALLS, "figures"],
  ],
  [
    "the calls to one home",
    () => useHouseholdCalls(WEDDING, HOME),
    `${AT}/households/${HOME}/calls`,
    [...HOMES, HOME, "calls"],
  ],
  ["the reminders", () => useGuestReminders(WEDDING), `${AT}/guest-reminders`, REMINDERS],
])("asks for %s at its own address, under its own key", async (_what, useHook, path, key) => {
  const { queryKey, queryFn } = useOptionsOf<Query>(useHook);
  await queryFn({});
  expect(seen.asked).toEqual([path]);
  expect(queryKey).toEqual(key);
});

describe("what a change has read again", () => {
  it("is everything of the households after a call, the list of calls with it", async () => {
    const body: GuestCallInput = { outcome: "no_answer" };
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(() => useWriteCall(WEDDING, HOME));
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(
      `${AT}/households/${HOME}/calls`,
      expect.objectContaining({ method: "POST", body }),
    );
    onSettled?.();
    expect(seen.again).toContainEqual(HOMES);
  });

  it("is the list of calls after a message was found not to arrive", () => {
    useOptionsOf<Mutation>(() => useSettleGuestMessage(WEDDING, MESSAGE)).onSettled?.();
    expect(seen.again).toContainEqual(CALLS);
  });

  it("is nothing after the reminders were set, as the answer has them, and they are after a refusal", async () => {
    const body: GuestRemindersInput = { invitationId: null };
    const set = useOptionsOf<Mutation>(() => useSetGuestReminders(WEDDING));
    await set.mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(
      `${AT}/guest-reminders`,
      expect.objectContaining({ method: "PUT", body }),
    );
    set.onSuccess?.({ invitation: null });
    expect([seen.kept, seen.again]).toEqual([[[REMINDERS, { invitation: null }]], []]);
    set.onError?.();
    expect(seen.again).toEqual([REMINDERS]);
  });
});
