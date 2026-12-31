import type { StaffRoleCode } from "@ampm/core";

import { takePhoto } from "@/features/record-photos/take-photo";

import { failure, ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { doorMe } from "../check-ins/check-ins.test-utils";
import { GUESTS, lataListed } from "../guests/guests.test-utils";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import { LostPropertyPage } from "./lost-property-page";
import {
  EARRING_ID,
  LOST,
  lostApi,
  lostFixture,
  lostItem,
  MEERA,
  SHAWL_ID,
} from "./lost-property.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));
jest.mock("@/features/record-photos/take-photo", () => ({
  PHOTO_WAYS: [{ source: "camera", label: "Take a photo", icon: "camera" }],
  takePhoto: jest.fn(async () => ({ base64: "/9j/4A==" })),
}));

const page = <LostPropertyPage wedding={weddingFixture()} />;
const show = async (role: StaffRoleCode, api = lostApi(dayMe(role))) => {
  await renderWithApi(page, api.fetch);
  return api;
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);

const PHOTO = {
  id: "018f0000-0000-7000-8000-0000003d0101",
  thumbnailUrl: "/media/blob?key=small",
  webUrl: "/media/blob?key=large",
};
const withPhotos = (count: number) =>
  lostItem({
    photos: Array.from({ length: count }, (_, n) => ({ ...PHOTO, id: PHOTO.id.slice(0, -1) + n })),
  });

beforeEach(() => setToday("2027-02-14T11:00:00+05:30"));

describe("what was found at a wedding (TW-45, D-425)", () => {
  it("has what waits first, and then what became of the rest", async () => {
    await show("HL");
    expect(await screen.findByText("Two things to give back")).toBeOnTheScreen();
    const open = within(screen.getByTestId("lost-open"));
    expect(open.getByText("For Meera Kapoor")).toBeOnTheScreen();
    expect(open.queryByText("Phone charger")).toBeNull();
    expect(
      within(screen.getByTestId("lost-settled")).getByText("Left with the front desk"),
    ).toBeOnTheScreen();
    // The first that waits stands beside the list.
    const first = within(screen.getByTestId("lost-item"));
    expect(first.getByLabelText("Kept: Hospitality desk")).toBeOnTheScreen();
  });

  it("writes one down, and has it beside the list for its photos", async () => {
    const api = await show("HL");
    await press("lost-add");
    await press("lost-save");
    expect((await screen.findAllByText("Say what it is")).length).toBeGreaterThan(0);
    await type("lost-what", "Silver anklet ");
    await type("lost-place", "Under table 12");
    await press("lost-save");
    await waitFor(() =>
      expect(within(screen.getByTestId("lost-item")).getByText("Silver anklet")).toBeOnTheScreen(),
    );
    expect(screen.getByTestId("photo-from-camera")).toBeOnTheScreen();
    expect(screen.queryByTestId("lost-write-sheet")).toBeNull();
    expect(written(api)).toMatchObject([
      {
        ...{ method: "POST", path: LOST },
        body: {
          what: "Silver anklet",
          place: "Under table 12",
          foundOn: "2027-02-14",
          keptAt: null,
        },
      },
    ]);
  });

  it("keeps one for a guest that is found by their name", async () => {
    const list = () => ok({ items: [lataListed], nextCursor: null });
    const api = await show("HL", lostApi(doorMe("HL"), lostFixture(), { [GUESTS]: list }));
    await press(`lost-${EARRING_ID}`);
    await press("lost-claim");
    await press("lost-owner-save");
    expect(await screen.findByText("Say whose it is")).toBeOnTheScreen();
    await type("owner-name", "lat");
    await press(`owner-guest-${lataListed.id}`);
    expect(await screen.findByTestId("owner-chosen")).toHaveTextContent(/^Lata/);
    await press("lost-owner-save");
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        {
          ...{ method: "PUT", path: `${LOST}/${EARRING_ID}/status` },
          body: { version: 1, status: "claimed", owner: { guestId: lataListed.id } },
        },
      ]),
    );
    await waitFor(() => expect(screen.queryByText("Nobody knows whose")).toBeNull());
  });

  it("gives one back to whoever it was kept for, and takes that back", async () => {
    const api = await show("PM");
    await press(`lost-${SHAWL_ID}`);
    await press("lost-give-back");
    expect(await screen.findByTestId("owner-chosen")).toHaveTextContent(
      "Meera Kapoor, Kapoor family",
    );
    await press("lost-owner-save");
    expect(await screen.findByText("One thing to give back")).toBeOnTheScreen();
    expect(written(api)[0]?.body).toEqual({
      ...{ version: 2, status: "returned" },
      owner: { guestId: MEERA.guestId },
    });
    await fireEvent.press(screen.getByLabelText(/^Red shawl\..*Given back to Meera Kapoor/));
    await press("lost-back");
    await waitFor(() => expect(written(api)[1]?.body).toMatchObject({ status: "claimed" }));
  });

  it("says what became of one that went elsewhere, never without a word", async () => {
    const api = await show("HL");
    await press(`lost-${EARRING_ID}`);
    await press("lost-elsewhere");
    await press("lost-elsewhere-save");
    expect(await screen.findByText("Say what became of it")).toBeOnTheScreen();
    await type("lost-outcome", "Given to the temple");
    await press("lost-elsewhere-save");
    expect((await screen.findAllByText("Given to the temple")).length).toBeGreaterThan(0);
    expect(written(api)[0]?.body).toEqual({
      ...{ version: 1, status: "disposed", outcome: "Given to the temple" },
    });
  });

  it("puts right what one says", async () => {
    const api = await show("HL");
    await press(`lost-${EARRING_ID}`);
    await press("lost-change");
    await type("lost-kept-at", "Safe of the hotel");
    await press("lost-save");
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        {
          ...{ method: "PATCH", path: `${LOST}/${EARRING_ID}` },
          body: { version: 1, keptAt: "Safe of the hotel" },
        },
      ]),
    );
    expect((await screen.findAllByText("It is written down")).length).toBeGreaterThan(0);
  });

  it("adds a photo, and takes one off in its own window", async () => {
    const photographed = lostFixture([withPhotos(1)]);
    const sent = jest.fn(() => ok(photographed));
    const routes = new Proxy<Record<string, Route>>(
      {},
      { get: (_, path) => (String(path).includes("/photos/") ? sent : undefined) },
    );
    const add = lostApi(dayMe("HL"), lostFixture([lostItem()]));
    const fetch: typeof add.fetch = (input, init) =>
      routes[new URL(String(input)).pathname] ? Promise.resolve(sent()) : add.fetch(input, init);
    await renderWithApi(page, fetch);
    await press(`lost-${EARRING_ID}`);
    await press("photo-from-camera");
    await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
    expect(takePhoto).toHaveBeenCalledWith("camera");
    await press(`photo-${withPhotos(1).photos[0]?.id}`);
    await press("photo-off");
    await press("photo-off-yes");
    await waitFor(() => expect(sent).toHaveBeenCalledTimes(2));
    expect(await screen.findByTestId("lost-item")).toBeOnTheScreen();
  });

  it("offers no fourth photo", async () => {
    await show("HL", lostApi(dayMe("HL"), lostFixture([withPhotos(3)])));
    await press(`lost-${EARRING_ID}`);
    await screen.findByTestId("lost-item-photos");
    expect(screen.queryByTestId("photo-from-camera")).toBeNull();
  });

  it("is read by the RSVP team, who change nothing", async () => {
    await show("RG");
    expect(await screen.findByText("Red shawl")).toBeOnTheScreen();
    expect(screen.queryByTestId("lost-add")).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Phone charger/));
    await screen.findByTestId("lost-item");
    expect(screen.queryByTestId("lost-back")).toBeNull();
    expect(screen.queryByTestId("lost-change")).toBeNull();
  });

  it("says that nothing was found, why it can't be read, and whose it isn't", async () => {
    const first = await renderWithApi(page, lostApi(dayMe("HL"), lostFixture([])).fetch);
    expect(await screen.findByTestId("lost-none")).toBeOnTheScreen();
    await first.unmount();
    const broken = lostApi(dayMe("HL"), lostFixture(), { [LOST]: () => failure("internal", 500) });
    const second = await renderWithApi(page, broken.fetch);
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
    await second.unmount();
    await show("CD");
    expect(await screen.findByText("Lost and found isn’t part of your role")).toBeOnTheScreen();
  });
});
