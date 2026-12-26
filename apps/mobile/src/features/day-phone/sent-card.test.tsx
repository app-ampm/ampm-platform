import { onlineManager } from "@tanstack/react-query";

import type { KeptChange, KeptDay, PhoneStanding } from "@ampm/api-client";
import { indiaDay, indiaMoment } from "@ampm/core";

import { WEDDING_ID } from "@/features/weddings/weddings.test-utils";
import { OfflineFrame } from "@/navigation/offline-frame";

import { offlineFetch, renderWithApi } from "../../test/api";
import { act, fireEvent, screen, waitFor } from "../../test/render";
import { SentCard } from "./sent-card";

/* AC-33.6: what a phone still has to send, and what wasn't taken, said on the person's own page. */

const mockPush = jest.fn();
let mockPath = "/account";
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPath,
}));

const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;
const heardAt = indiaMoment(indiaDay(new Date()), "00:01").toISOString();
const change = (n: number, name: string): KeptChange => ({
  ...{ id: id(n), name, wedding: "Rhea & Aarav" },
  change: {
    ...{ id: id(n), projectId: WEDDING_ID, recordId: id(9), happenedAt: heardAt },
    ...{ kind: "check_mark", seen: "pending" },
    body: { status: "done", blockedReason: null },
  },
});

/** A phone's keeper that knows only how its list stands. */
function keeperOf(first: PhoneStanding | null) {
  let now = first;
  const seen = jest.fn(async (ids: readonly string[]) => {
    now = now && { ...now, notTaken: now.notTaken.filter((each) => !ids.includes(each.id)) };
  });
  const kept: KeptDay = {
    ...{ open: async () => null, put: async () => null, waiting: async () => null },
    ...{
      decided: async () => undefined,
      signedOut: () => undefined,
      subscribe: () => () => undefined,
    },
    ...{ standing: async () => now, seen, unsent: async () => now?.waiting.length ?? 0 },
    photos: { put: async () => null, next: async () => null, decided: async () => undefined },
  };
  return { kept, seen };
}
const NOTHING: PhoneStanding = {
  ...{ heardAt, signInEndsAt: null, opens: 1 },
  ...{ waiting: [], notTaken: [] },
};
const open = (kept: KeptDay | undefined) =>
  renderWithApi(
    <OfflineFrame>
      <SentCard />
    </OfflineFrame>,
    offlineFetch,
    { kept },
  );

beforeEach(() => {
  mockPath = "/account";
  mockPush.mockClear();
});
afterEach(() => act(() => onlineManager.setOnline(true)));

it("says that everything is sent, and when AMPM was last heard from", async () => {
  await open(keeperOf(NOTHING).kept);
  expect(await screen.findByText("Everything is sent")).toBeOnTheScreen();
  expect(screen.getByText("Last heard from AMPM: 00:01")).toBeOnTheScreen();
  expect(screen.queryByTestId("offline-strip")).toBeNull();
});

it("lists what waits, by name, while there is no signal", async () => {
  onlineManager.setOnline(false);
  await open(keeperOf({ ...NOTHING, waiting: [change(1, "Fire permit"), change(2, "Mics")] }).kept);
  expect(await screen.findByText("2 updates wait for a signal")).toBeOnTheScreen();
  expect(screen.getByLabelText("00:01, Fire permit, Marked done, Rhea & Aarav")).toBeOnTheScreen();
  // On this page there is nowhere further to look.
  expect(screen.getByTestId("offline-strip")).toHaveTextContent(
    "No signal since 00:01. 2 updates saved on this phone.",
  );
});

it("says what wasn't taken and why, from every page, until its maker has read it", async () => {
  const message = "Kabir marked it first.";
  const { kept, seen } = keeperOf({
    ...NOTHING,
    notTaken: [{ ...change(1, "Fire permit"), message }],
  });
  mockPath = "/weddings";
  await open(kept);
  expect(await screen.findByText("One update wasn’t taken")).toBeOnTheScreen();
  expect(screen.getByText(`Marked done, Rhea & Aarav. ${message}`)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("See why"));
  expect(mockPush).toHaveBeenCalledWith("/account");
  await fireEvent.press(screen.getByTestId("not-taken-seen"));
  await waitFor(() => expect(screen.getByText("Everything is sent")).toBeOnTheScreen());
  expect(seen).toHaveBeenCalledWith([id(1)]);
  expect(screen.queryByTestId("offline-strip")).toBeNull();
});

it("is nothing where the phone keeps nothing", async () => {
  await open(keeperOf(null).kept);
  await act(async () => undefined);
  expect(screen.queryByTestId("sent-card")).toBeNull();
});
