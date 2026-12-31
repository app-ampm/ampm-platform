import { onlineManager } from "@tanstack/react-query";

import type { PhoneStanding } from "@ampm/api-client";

import { offlineFetch, renderWithApi } from "../../test/api";
import { act, screen } from "../../test/render";
import { keeperOf } from "./keeper.test-utils";
import { SavedMark } from "./saved-mark";

/* ALive, D-413: a page says that everything is saved only while that is so. */

const CHANGE = {
  id: "018f0000-0000-7000-8000-00000000a001",
  ...{ kind: "guests_in", happenedAt: "2027-02-13T14:50:00.000Z" },
} as unknown as PhoneStanding["waiting"][number];
const STANDING: PhoneStanding = {
  ...{ heardAt: "2027-02-13T14:52:00.000Z", signInEndsAt: null, opens: 1 },
  ...{ waiting: [], notTaken: [] },
};
const open = async (kept: PhoneStanding | null): Promise<void> => {
  await renderWithApi(<SavedMark />, offlineFetch, { kept: keeperOf(kept).kept });
  await act(async () => undefined);
};

afterEach(() => act(() => onlineManager.setOnline(true)));

it("says so once nothing waits on the phone, and when AMPM last answered", async () => {
  await open(STANDING);
  expect(await screen.findByText("Saved everywhere at 20:22")).toBeOnTheScreen();
});

it.each([
  ["a change still waits", { ...STANDING, waiting: [CHANGE] }],
  ["one wasn't taken", { ...STANDING, notTaken: [{ ...CHANGE, message: "Somebody was faster" }] }],
  ["the phone keeps no wedding now", { ...STANDING, opens: 0 }],
  ["it is a browser", null],
])("says nothing while %s", async (_name, kept) => {
  await open(kept);
  expect(screen.queryByTestId("saved-everywhere")).toBeNull();
});

it("says nothing without a signal, when the strip over the page speaks", async () => {
  onlineManager.setOnline(false);
  await open(STANDING);
  expect(screen.queryByTestId("saved-everywhere")).toBeNull();
});
