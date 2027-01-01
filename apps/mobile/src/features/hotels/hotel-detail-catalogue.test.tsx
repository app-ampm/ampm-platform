import type { HotelDetailView } from "@ampm/core";

import { fireEvent, screen, within } from "../../test/render";
import { HotelDetailScreen } from "./hotel-detail-screen";
import { BALLROOM, photoOf, SUITE, videoOf } from "./hotel-page.fixtures";
import {
  detailFixture,
  fakeApi,
  HOTEL_ID,
  NO_ACCESS,
  ok,
  renderWithApi,
} from "./hotels.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn(), dismissTo: jest.fn() }),
}));

// expo-video drives a native module; stub it (VideoView returned directly as a View, with no JSX in the
// factory for NativeWind to rewrite), so a section renders the player's wrapper and not the player.
jest.mock("expo-video", () => ({
  useVideoPlayer: jest.fn(() => ({})),
  VideoView: jest.requireActual("react-native").View,
}));

/*
 * What the hotel form's own answers show a client (Slice 12, CP-05): when AMPM checked the details
 * (decision 14), how to get there, the parent group, rooms in the hotel's own units, and the pictures
 * grouped by what they show. Booking terms never reach the view, so nothing here can show them.
 */

async function show(overrides: Partial<HotelDetailView>): Promise<void> {
  const api = fakeApi((method, url) =>
    method === "GET" && url.pathname === `/hotels/${HOTEL_ID}`
      ? ok(detailFixture(overrides))
      : undefined,
  );
  await renderWithApi(<HotelDetailScreen hotelId={HOTEL_ID} />, api.fetch);
  await screen.findByRole("header", { name: "The Lake Pavilion" });
}

describe("the hotel's own answers on its page (Slice 12)", () => {
  it("says when AMPM checked the details, and nothing when it has not", async () => {
    await show({ lastVerifiedAt: "2026-12-01T06:30:00.000Z" });
    expect(screen.getByText("Details checked by AMPM on 1 December 2026")).toBeOnTheScreen();
    await screen.unmount();
    await show({ lastVerifiedAt: null });
    expect(screen.queryByText(/Details checked by AMPM/)).toBeNull();
  });

  it("says how to get there, and offers no map without a place to open on one", async () => {
    await show({
      address: null,
      access: {
        ...NO_ACCESS,
        airportName: "Synthetic Airport",
        airportDistanceKm: 22.5,
        cityCentreDistanceKm: 3,
      },
    });
    const way = within(screen.getByTestId("hotel-location"));
    expect(way.getByText("Synthetic Airport")).toBeOnTheScreen();
    expect(way.getByText("22.5 km")).toBeOnTheScreen();
    expect(way.getByText("3 km")).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: /^Open map/ })).toBeNull();
  });

  it("names the group the hotel belongs to", async () => {
    await show({ parentGroup: "Synthetic Hospitality Group" });
    expect(screen.getByText("Part of Synthetic Hospitality Group")).toBeOnTheScreen();
  });

  it("reads a room in its own noun and the unit the hotel published", async () => {
    const villa = {
      ...SUITE,
      name: "Synthetic Villa",
      unitType: "villa" as const,
      viewLabel: "lake view",
      roomCount: 4,
      sizeSqft: 1_292,
      sizeSqm: 120,
    };
    await show({ rooms: [villa] });
    const row = within(screen.getByTestId(`hotel-room-${SUITE.id}`));
    expect(row.getByText("4 villas")).toBeOnTheScreen();
    expect(
      row.getByText(/^Each sleeps 3\. 1,292.sq.ft \(120.m²\), lake view\.$/),
    ).toBeOnTheScreen();
    expect(row.getByText("Villa")).toBeOnTheScreen();
  });
});

describe("the hotel's pictures and videos", () => {
  it("opens them from the count over the picture, grouped by the room or venue they show", async () => {
    const ofSuite = { ...photoOf("2", "Suite bedroom"), subjectId: SUITE.id };
    const ofHall = { ...photoOf("3", "The hall at night"), subjectId: BALLROOM.id };
    await show({
      rooms: [SUITE],
      venues: [BALLROOM],
      gallery: [photoOf("1", "The lawn at dusk"), ofSuite, ofHall],
    });
    await fireEvent.press(screen.getByRole("button", { name: "3 photos" }));
    expect(await screen.findByTestId("hotel-photos-hotel")).toHaveTextContent(/The Lake Pavilion/);
    expect(screen.getByTestId(`hotel-photos-${SUITE.id}`)).toHaveTextContent(/Lake-View Suite/);
    expect(screen.getByTestId(`hotel-photos-${BALLROOM.id}`)).toHaveTextContent(/Durbar Ballroom/);
    expect(screen.getByLabelText("Suite bedroom")).toBeOnTheScreen();
  });

  it("plays each video under its caption, a nameless one still named for a screen reader (B17)", async () => {
    await show({ videos: [videoOf("1", "A walkthrough of the lawn"), videoOf("2")] });
    await fireEvent.press(screen.getByRole("button", { name: "2 videos" }));
    // The caption is visible text, so it survives the web export, where the player drops its label.
    expect(await screen.findByText("A walkthrough of the lawn")).toBeOnTheScreen();
    expect(screen.getByLabelText("Hotel video")).toBeOnTheScreen();
  });

  it("has no count to press for a hotel with neither", async () => {
    await show({});
    expect(screen.queryByRole("button", { name: /photo|video/ })).toBeNull();
  });
});
