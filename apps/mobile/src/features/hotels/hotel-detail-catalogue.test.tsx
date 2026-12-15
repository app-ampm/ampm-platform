import type { HotelDetailView } from "@ampm/core";

import { fireEvent, screen } from "../../test/render";
import { HotelDetailScreen } from "./hotel-detail-screen";
import {
  detailFixture,
  fakeApi,
  HOTEL_ID,
  NO_ACCESS,
  NO_FOOD,
  ok,
  PHOTO_EXTRAS,
  renderWithApi,
  ROOM_EXTRAS,
} from "./hotels.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

/*
 * What Slice 12 shows a client on the hotel page (CP-05): when AMPM verified the details (decision 14),
 * how to get there, the food, the parent group, rooms in the hotel's own units, and the photos grouped by
 * room. Booking terms never reach the view, so nothing here can show them. Synthetic data only.
 */

const ROOM_ID = "018f0000-0000-7000-8000-000000000b01";

async function renderDetail(detail: HotelDetailView): Promise<void> {
  const api = fakeApi((method, url) =>
    method === "GET" && url.pathname === `/hotels/${HOTEL_ID}` ? ok(detail) : undefined,
  );
  await renderWithApi(<HotelDetailScreen hotelId={HOTEL_ID} />, api.fetch);
  await screen.findByText(detail.name);
}

describe("HotelDetailScreen, the catalogue's client fields (Slice 12)", () => {
  it("shows the verification, getting there, the food and the parent group on the overview", async () => {
    await renderDetail(
      detailFixture({
        lastVerifiedAt: "2026-12-01T06:30:00.000Z",
        parentGroup: "Synthetic Hospitality Group",
        access: {
          ...NO_ACCESS,
          airportName: "Synthetic Airport",
          airportDistanceKm: 22.5,
          mapsUrl: "https://maps.app.goo.gl/synthetic",
        },
        food: { ...NO_FOOD, cuisines: ["Indian"], isPureVegetarian: true },
      }),
    );
    expect(screen.getByText(/^Verified on .+ by AMPM$/)).toBeOnTheScreen();
    expect(screen.getByText("Part of Synthetic Hospitality Group")).toBeOnTheScreen();
    expect(screen.getByText("Getting there")).toBeOnTheScreen();
    expect(screen.getByText("Synthetic Airport · 22.5 km")).toBeOnTheScreen();
    expect(screen.getByText("Pure vegetarian")).toBeOnTheScreen();
    expect(screen.getByText("Indian")).toBeOnTheScreen();
    expect(
      screen.getByRole("link", { name: "Open in maps for The Lake Pavilion" }),
    ).toBeOnTheScreen();
  });

  it("opens the overview for access alone, and shows no verification for a hotel never verified", async () => {
    const access = { ...NO_ACCESS, cityCentreDistanceKm: 3 };
    await renderDetail(detailFixture({ description: null, address: null, access }));
    expect(screen.getByRole("tab", { name: "Overview" })).toBeSelected();
    expect(screen.getByText("3 km")).toBeOnTheScreen();
    expect(screen.queryByText(/Verified on/)).toBeNull();
  });

  it("reads a room in its unit and noun, and groups its photos under it", async () => {
    const room = {
      id: ROOM_ID,
      name: "Synthetic Villa",
      ...ROOM_EXTRAS,
      unitType: "villa" as const,
      viewLabel: "Lake view",
      sizeSqft: 1_292,
      roomCount: 4,
      maxOccupancy: 3,
      sizeSqm: 120,
      facilities: null,
      description: null,
    };
    const photo = {
      id: "018f0000-0000-7000-8000-0000000000f1",
      kind: "image" as const,
      ...PHOTO_EXTRAS,
      purpose: "room" as const,
      subjectId: ROOM_ID,
      caption: "Villa bedroom",
      thumbnailUrl: "https://media.test/t.jpg",
      webUrl: "https://media.test/w.jpg",
    };
    await renderDetail(detailFixture({ rooms: [room], gallery: [photo] }));
    await fireEvent.press(screen.getByRole("tab", { name: "Rooms, 1" }));
    expect(screen.getByText("4 villas · Sleeps 3 · 1,292 sq ft (120 m²)")).toBeOnTheScreen();
    expect(screen.getByText("Villa · Lake view")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "Gallery, 1" }));
    expect(screen.getByTestId(`hotel-photos-${ROOM_ID}`)).toHaveTextContent(/Synthetic Villa/);
  });
});
