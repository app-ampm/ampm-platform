import type { ClosingList, StaffRoleCode } from "@ampm/core";

import { failure, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import {
  closingApi,
  itemFixture,
  leaveFixture,
  LIST,
  listFixture,
  settledList,
  STILL_HERE,
  TICKED,
  WEDDING,
} from "./closing-list.test-utils";
import { ClosingPage } from "./closing-page";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

interface Given {
  readonly role?: StaffRoleCode;
  readonly status?: "live" | "closure" | "closed";
  readonly routes?: Readonly<Record<string, Route>>;
}

async function show(list?: ClosingList, { role = "PM", status = "closure", routes }: Given = {}) {
  const api = closingApi(dayMe(role), list, routes);
  const wedding = weddingFixture({ status, dateFrom: "2027-02-12", dateTo: "2027-02-14" });
  await renderWithApi(<ClosingPage wedding={wedding} onMove={jest.fn()} />, api.fetch);
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = (testID: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(testID), text);
const inItem = async (key: string) => within(await screen.findByTestId(`closing-${key}`));
const sends = async (api: ReturnType<typeof closingApi>, sent: readonly object[]) =>
  waitFor(() => expect(written(api)).toMatchObject(sent));

beforeEach(() => {
  setToday("2027-02-20T11:00:00+05:30");
  mockPush.mockClear();
});

describe("what is settled before a wedding is closed (TW-45, D-427)", () => {
  it("says of each item what is open, who ticked it, and how many are settled", async () => {
    const extra = { departures: { open: STILL_HERE }, vendors_finished: TICKED };
    await show(listFixture(extra, { settled: 1 }));
    expect((await inItem("departures")).getByText(STILL_HERE)).toBeOnTheScreen();
    const vendors = await inItem("vendors_finished");
    expect(vendors.getByText("Hanna Dsouza, yesterday")).toBeOnTheScreen();
    expect(screen.getByTestId("closing-count")).toHaveTextContent("1 of 8");
    const photos = await inItem("photos_delivered");
    expect(photos.getByText("Tick it once they have them")).toBeOnTheScreen();
    const found = await inItem("lost_and_found");
    expect(found.getByText("Nothing is open. Hospitality can tick it.")).toBeOnTheScreen();
  });

  it("ticks one nothing is open of, and not one that waits for something", async () => {
    const api = await show(listFixture({ departures: { open: STILL_HERE } }));
    expect(await screen.findByTestId("closing-departures-tick")).toBeDisabled();
    await press("closing-feedback_asked-tick");
    await sends(api, [
      { method: "PUT", path: `${LIST}/feedback_asked`, body: { isTicked: true, version: 1 } },
    ]);
    const asked = await inItem("feedback_asked");
    expect(await asked.findByText(/^Hanna Dsouza, /)).toBeOnTheScreen();
  });

  it("counts a tick as open again once something came after it", async () => {
    await show(
      listFixture({ vendors_paid: { ...TICKED, open: "Raga Lights isn’t paid in full" } }),
    );
    const item = await inItem("vendors_paid");
    const words = "Raga Lights isn’t paid in full. It was ticked before that.";
    expect(item.getByText(words)).toBeOnTheScreen();
    expect(item.getByTestId("closing-vendors_paid-tick")).not.toBeChecked();
  });

  it("leads to where an item is settled", async () => {
    await show(listFixture({ departures: { open: STILL_HERE } }));
    await press("closing-departures-place");
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: "/guests/departures" }),
    );
  });

  it("shows each role its own items", async () => {
    await show(listFixture({}, { keys: ["departures", "lost_and_found"] }), { role: "HL" });
    expect(await screen.findByTestId("closing-departures-tick")).not.toBeDisabled();
    expect(screen.queryByTestId("final-account")).toBeNull();
    expect(screen.queryByTestId("closing-locked")).toBeNull();
    expect(screen.getByTestId("closing-count")).toHaveTextContent("0 of 8");
  });

  it("offers to try again when the list can't be read", async () => {
    await show(undefined, { routes: { [LIST]: () => failure("INTERNAL", 500, "It didn’t work") } });
    expect(await screen.findByText("Before you can close")).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  });
});

describe("closing with something open (AC-15.6, D-427)", () => {
  const FOUND = { lost_and_found: { open: "Gold earring is still here" } };

  it("is asked for with why and what happens instead", async () => {
    const api = await show(listFixture(FOUND));
    await press("closing-ask-open");
    await press("closing-ask-send");
    expect(await screen.findByText("Choose which one")).toBeOnTheScreen();
    expect(screen.getByText("Say why it can’t be settled")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: "What was found is given back" }));
    await type("closing-ask-reason", " Nobody has claimed it ");
    await type("closing-ask-cover", "The hotel keeps it");
    await press("closing-ask-send");
    const body = { reason: "Nobody has claimed it", cover: "The hotel keeps it", version: 1 };
    await sends(api, [{ method: "POST", path: `${LIST}/lost_and_found/exception`, body }]);
    const item = await inItem("lost_and_found");
    expect(await item.findByText("Waits for an answer")).toBeOnTheScreen();
    expect(item.getByText("Instead: The hotel keeps it.")).toBeOnTheScreen();
  });

  it("is never asked for about the final account", async () => {
    await show(listFixture({ final_account: { open: "The final account isn’t approved yet" } }));
    await press("closing-ask-open");
    expect(await screen.findByTestId("closing-ask-item")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: /final account/ })).toBeNull();
  });

  it("starts from what was said before, where only one can be asked about", async () => {
    const refused = leaveFixture({ status: "refused", answer: "Ask the hotel first" });
    const others = { ...settledList(), settled: 7 };
    const items = others.items.map((item) =>
      item.key === "lost_and_found" ? itemFixture(item.key, { exception: refused }) : item,
    );
    await show({ ...others, items });
    const words = "One thing is open. Settle it, or ask a Super Admin if it can stay open.";
    expect(await screen.findByText(words)).toBeOnTheScreen();
    await press("closing-ask-open");
    expect(await screen.findByText(/without “What was found is given back”/)).toBeOnTheScreen();
    expect(screen.queryByTestId("closing-ask-item")).toBeNull();
    expect(screen.getByDisplayValue("Nobody has claimed it")).toBeOnTheScreen();
  });

  it("is answered by a Super Admin, with why", async () => {
    const asked = { ...FOUND.lost_and_found, exception: leaveFixture(), version: 2 };
    const api = await show(listFixture({ lost_and_found: asked }), { role: "SA" });
    await press("closing-lost_and_found-yes");
    await type("closing-answer-reason", "Fine by me");
    await press("closing-answer-confirm");
    const body = { isAllowed: true, answer: "Fine by me", version: 2 };
    await sends(api, [{ path: `${LIST}/lost_and_found/exception/answer`, body }]);
    const item = await inItem("lost_and_found");
    expect(await item.findByText("Stays open")).toBeOnTheScreen();
    expect(item.getByText("Asha Rao lets it stay open: Fine by me.")).toBeOnTheScreen();
    await press("closing-lost_and_found-back");
    await sends(api, [{}, { method: "DELETE", path: `${LIST}/lost_and_found/exception` }]);
  });

  it("waits for the answer with whoever asked, who can take it back", async () => {
    const asked = { ...FOUND.lost_and_found, exception: leaveFixture() };
    await show(listFixture({ lost_and_found: asked }));
    expect(await screen.findByText("Don’t ask after all")).toBeOnTheScreen();
    expect(screen.queryByTestId("closing-lost_and_found-yes")).toBeNull();
    await press("closing-ask-open");
    expect(await screen.findByTestId("closing-ask-item")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "What was found is given back" })).toBeNull();
  });
});

describe("closing a wedding (AC-15.5, D-427)", () => {
  it("is locked while something is left, and closes once everything is settled", async () => {
    await show(listFixture());
    expect(await screen.findByTestId("closing-locked")).toBeDisabled();
    expect(await screen.findByText(/^Eight things are open\. Settle them, or ask/)).toBeTruthy();
    const after = within(screen.getByTestId("closing-after"));
    expect(after.getByText("Until 20 May 2027, if you close it today")).toBeOnTheScreen();
    await screen.unmount();
    const api = await show(settledList());
    await press("closing-close");
    expect(await screen.findByText(/until 20 May 2027\. Nothing is deleted\./)).toBeOnTheScreen();
    await press("closing-last-confirm");
    await sends(api, [{ method: "POST", path: `${WEDDING}/close` }]);
  });

  it("opens again with a Super Admin's reason alone", async () => {
    const closed = listFixture({}, { settled: 8, closedOn: "2027-02-19", readUntil: "2027-05-19" });
    await show(closed, { status: "closed" });
    expect(await screen.findByLabelText("Closed on: 19 February 2027")).toBeOnTheScreen();
    expect(screen.getByText("Reads and downloads it until 19 May 2027")).toBeOnTheScreen();
    expect(screen.queryByTestId("closing-after")).toBeNull();
    expect(screen.getByText("Settled before it was closed")).toBeOnTheScreen();
    expect(screen.queryByText("Before you can close")).toBeNull();
    expect(screen.queryByTestId("closing-reopen")).toBeNull();
    expect(screen.getByTestId("closing-departures-tick")).toBeDisabled();
    await screen.unmount();
    const api = await show(closed, { role: "SA", status: "closed" });
    await press("closing-reopen");
    await type("closing-last-reason", "One more bill came");
    await press("closing-last-confirm");
    await sends(api, [{ path: `${WEDDING}/reopen`, body: { reason: "One more bill came" } }]);
  });
});
