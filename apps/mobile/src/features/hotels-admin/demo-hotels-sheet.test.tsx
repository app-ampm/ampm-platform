import type { HotelDemoSetView } from "@ampm/core";

import { jsonResponse } from "../../test/api";
import { fireEvent, screen } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { DemoHotelsButton } from "./demo-hotels-button";
import { demoCandidates, demoChosenText, demoLimitsText } from "./demo-hotels.format";
import {
  DESTINATION_ID,
  destinationListItemFixture,
  HOTEL_ID,
  hotelStaffViewFixture,
  ok,
  renderWithApi,
  routedFetch,
} from "./hotels-admin.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const SECOND_ID = "018f0000-0000-7000-8000-0000000c0003";
const REFUSAL = "The demo shows at most 3 destinations. This set has 4.";
const LIMITS = { maxDestinations: 3, maxHotelsPerDestination: 1 };

/** The demo holds the Lakeside Palace; the list has loaded it and a second hotel in the same place. */
function demoApi(roles: ReturnType<typeof staffMeFixture>["roles"] = ["HT"]) {
  const sent: unknown[] = [];
  const view: HotelDemoSetView = {
    limits: LIMITS,
    hotels: [
      {
        hotelId: HOTEL_ID,
        name: "The Lakeside Palace",
        status: "active",
        destinationId: DESTINATION_ID,
        destinationName: "Udaipur",
      },
    ],
  };
  const fetchImpl = routedFetch({
    "/me": () => ok(staffMeFixture(roles)),
    "/hotels-admin/hotels": () =>
      ok({
        items: [
          hotelStaffViewFixture(),
          hotelStaffViewFixture({ id: SECOND_ID, name: "The Desert Fort" }),
        ],
        nextCursor: null,
      }),
    "/hotels-admin/destinations": () =>
      ok({ items: [destinationListItemFixture({ name: "Udaipur" })] }),
    "/hotels-admin/demo-set": (init) => {
      if (init?.method !== "PUT") return ok(view);
      sent.push(JSON.parse(String(init.body)));
      return ok({ ...view, hotels: [] });
    },
  });
  return { fetchImpl, sent };
}

async function openSheet(roles?: ReturnType<typeof staffMeFixture>["roles"]) {
  const api = demoApi(roles);
  await renderWithApi(<DemoHotelsButton />, api.fetchImpl);
  await fireEvent.press(screen.getByTestId("hotel-demo-link"));
  expect(await screen.findByText("Up to 3 destinations, 1 hotel in each.")).toBeOnTheScreen();
  return api;
}

describe("DemoHotelsSheet (TW-21, D-207)", () => {
  it("shows the demo set within its limits, ticked", async () => {
    await openSheet();
    expect(screen.getByText("1 hotel in 1 destination")).toBeOnTheScreen();
    expect(screen.getByTestId(`demo-hotel-${HOTEL_ID}`)).toBeChecked();
    expect(screen.getByTestId(`demo-hotel-${SECOND_ID}`)).not.toBeChecked();
    expect(screen.getByTestId("demo-hotels-save")).toBeDisabled();
  });

  it("says why a set past the limits cannot be saved", async () => {
    await openSheet();
    await fireEvent.press(await screen.findByTestId(`demo-hotel-${SECOND_ID}`));
    expect(await screen.findByTestId("demo-hotels-breach")).toBeOnTheScreen();
    expect(
      screen.getByText("The demo shows at most 1 hotel in each destination. Udaipur has 2."),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("demo-hotels-save")).toBeDisabled();
  });

  it("saves the set with a hotel taken out", async () => {
    const api = await openSheet();
    await fireEvent.press(screen.getByTestId(`demo-hotel-${HOTEL_ID}`));
    expect(await screen.findByText("No hotels in the demo")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("demo-hotels-save"));
    expect(await screen.findByText("Demo hotels saved")).toBeOnTheScreen();
    expect(api.sent).toEqual([{ hotelIds: [] }]);
  });

  it("shows the server's reason when it refuses the set", async () => {
    const api = demoApi();
    const refusing: typeof api.fetchImpl = (input, init) =>
      String(input).endsWith("/hotels-admin/demo-set") && init?.method === "PUT"
        ? Promise.resolve(jsonResponse({ error: { code: "conflict", message: REFUSAL } }, 409))
        : api.fetchImpl(input, init);
    await renderWithApi(<DemoHotelsButton />, refusing);
    await fireEvent.press(screen.getByTestId("hotel-demo-link"));
    await fireEvent.press(await screen.findByTestId(`demo-hotel-${HOTEL_ID}`));
    await fireEvent.press(screen.getByTestId("demo-hotels-save"));
    expect(await screen.findByText(REFUSAL)).toBeOnTheScreen();
  });

  it("lets a role that only reads see the set, without Save", async () => {
    await openSheet(["SM"]);
    expect(screen.getByTestId(`demo-hotel-${HOTEL_ID}`)).toBeDisabled();
    expect(screen.queryByTestId("demo-hotels-save")).toBeNull();
  });
});

describe("demo hotels format", () => {
  it("offers each hotel once, naming a destination the list cannot name yet", () => {
    const candidates = demoCandidates([], [hotelStaffViewFixture()], []);
    expect(candidates).toEqual([
      expect.objectContaining({ hotelId: HOTEL_ID, destinationName: "Destination" }),
    ]);
    expect(demoChosenText(candidates)).toBe("1 hotel in 1 destination");
    expect(demoLimitsText({ maxDestinations: 1, maxHotelsPerDestination: 2 })).toBe(
      "Up to 1 destination, 2 hotels in each.",
    );
  });
});
