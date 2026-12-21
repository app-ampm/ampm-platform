import type { MediaAssetView, StaffRoleCode } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { HotelPhotosCard } from "./hotel-photos-card";
import { HotelWebsiteField } from "./hotel-website-field";
import {
  HOTEL_ID,
  hotelStaffDetailViewFixture,
  mediaAssetFixture,
  ok,
  renderWithApi,
  routedFetch,
} from "./hotels-admin.test-utils";

const OWNED = mediaAssetFixture({ rightsStatus: "owned" });
const OWED = mediaAssetFixture({
  id: "018f0000-0000-7000-8000-0000000c0a09",
  rightsStatus: "consent_required",
});

interface CardOptions {
  readonly items: MediaAssetView[];
  readonly role?: StaffRoleCode;
  readonly publicShowcase?: boolean;
}

async function renderCard({ items, role = "HT", publicShowcase = false }: CardOptions) {
  const sent: unknown[] = [];
  const hotel = hotelStaffDetailViewFixture({ publicShowcase });
  await renderWithApi(
    <HotelPhotosCard hotelId={HOTEL_ID} hotel={hotel} />,
    routedFetch({
      "/me": () => ok(staffMeFixture([role])),
      "/media": () => ok({ items, nextCursor: null }),
      [`/hotels-admin/hotels/${HOTEL_ID}/references`]: () => ok({ items: [] }),
      [`/hotels-admin/hotels/${HOTEL_ID}`]: (init) => {
        sent.push(JSON.parse(String(init?.body)));
        return ok({ ...hotel, publicShowcase: !publicShowcase });
      },
    }),
  );
  return sent;
}

const websiteSwitch = () => screen.getByTestId("hotel-website-switch");

describe("HotelPhotosCard (Admin-Hotel)", () => {
  it("keeps the website switch locked until every photo is cleared", async () => {
    const sent = await renderCard({ items: [OWNED, OWED] });
    expect(await screen.findByText("One photo still needs a yes")).toBeOnTheScreen();
    expect(screen.getByText("Clear the photos first.")).toBeOnTheScreen();
    expect(websiteSwitch()).toBeDisabled();
    await fireEvent.press(websiteSwitch());
    expect(sent).toEqual([]);
  });

  it("asks for a photo first, for a hotel with none", async () => {
    await renderCard({ items: [] });
    expect(await screen.findByText("Add a photo first.")).toBeOnTheScreen();
    expect(websiteSwitch()).toBeDisabled();
  });

  it("puts a hotel with cleared photos on the website", async () => {
    const sent = await renderCard({ items: [OWNED] });
    expect(await screen.findByText("1 photo, cleared")).toBeOnTheScreen();
    await waitFor(() => expect(websiteSwitch()).toBeEnabled());
    await fireEvent.press(websiteSwitch());
    expect(await screen.findByText("The Lakeside Palace is on the website")).toBeOnTheScreen();
    expect(sent).toEqual([{ publicShowcase: true }]);
  });

  it("can always take a hotel off the website, cleared or not", async () => {
    const sent = await renderCard({ items: [OWED], publicShowcase: true });
    await screen.findByText("One photo still needs a yes");
    await waitFor(() => expect(websiteSwitch()).toBeEnabled());
    await fireEvent.press(websiteSwitch());
    expect(await screen.findByText("The Lakeside Palace is off the website")).toBeOnTheScreen();
    expect(sent).toEqual([{ publicShowcase: false }]);
  });

  it("leaves the switch to roles that may edit the hotel", async () => {
    await renderCard({ items: [OWNED], role: "FA" });
    expect(await screen.findByText("1 photo, cleared")).toBeOnTheScreen();
    expect(websiteSwitch()).toBeDisabled();
  });
});

describe("HotelWebsiteField, in the hotel's editor", () => {
  const mediaFetch = (items: MediaAssetView[]) =>
    routedFetch({ "/media": () => ok({ items, nextCursor: null }) });

  it("is locked for a new hotel, which has no photos yet", async () => {
    await renderWithApi(
      <HotelWebsiteField value={false} onChange={jest.fn()} hotel={null} />,
      mediaFetch([]),
    );
    expect(screen.getByTestId("hotel-showcase")).toBeDisabled();
    expect(screen.getByText("Add the hotel and its photos first.")).toBeOnTheScreen();
  });

  it("follows the same lock as the photos card for a saved one", async () => {
    const hotel = { id: HOTEL_ID, publicShowcase: false };
    const onChange = jest.fn();
    await renderWithApi(
      <HotelWebsiteField value={false} onChange={onChange} hotel={hotel} />,
      mediaFetch([OWNED]),
    );
    await waitFor(() => expect(screen.getByTestId("hotel-showcase")).toBeEnabled());
    await fireEvent.press(screen.getByTestId("hotel-showcase"));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
