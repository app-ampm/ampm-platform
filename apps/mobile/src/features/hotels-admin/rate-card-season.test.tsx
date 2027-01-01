import { renderAsStaff } from "../../test/as-staff";
import { fireEvent, screen, within } from "../../test/render";
import { HotelRatesScreen } from "./hotel-rates-screen";
import {
  HOTEL_ID,
  hotelStaffDetailViewFixture,
  ok,
  RATE_CARD_ID,
  rateCardViewFixture,
  rateItemViewFixture,
  routedFetch,
  type FetchFn,
} from "./hotels-admin.test-utils";
import {
  buildDuplicateBody,
  duplicateDraft,
  duplicatedToast,
  nextSeasonDate,
  nextSeasonName,
} from "./rate-card-season.form";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

const COPY_ID = "018f0000-0000-7000-8000-0000000c1301";
const card = (overrides = {}) =>
  rateCardViewFixture({
    name: "Wedding season 2026-27",
    validFrom: "2026-10-01",
    validTo: "2027-03-31",
    status: "verified",
    ...overrides,
  });

interface Captured {
  duplicated?: unknown;
  retired?: string | undefined;
}

function seasonFetch(captured: Captured, cards = [card()]): FetchFn {
  return routedFetch({
    [`/hotels-admin/hotels/${HOTEL_ID}`]: () => ok(hotelStaffDetailViewFixture()),
    [`/hotels-admin/hotels/${HOTEL_ID}/rate-cards`]: () => ok({ items: cards }),
    [`/hotels-admin/hotels/${HOTEL_ID}/verifications`]: () => ok({ items: [] }),
    [`/hotels-admin/hotels/${HOTEL_ID}/rate-cards/${RATE_CARD_ID}/duplicate`]: (init) => {
      captured.duplicated = JSON.parse(String(init?.body));
      const copy = card({ id: COPY_ID, name: "Wedding season 2027-28", status: "draft" });
      return ok({ card: copy, skippedItems: 1 });
    },
    [`/hotels-admin/hotels/${HOTEL_ID}/rate-cards/${RATE_CARD_ID}/retire`]: (init) => {
      captured.retired = init?.method;
      return ok(card({ status: "retired" }));
    },
  });
}

describe("rate card season helpers", () => {
  it("moves every year in a season's name on one, or marks a name with none", () => {
    expect(nextSeasonName("Wedding season 2026-27")).toBe("Wedding season 2027-28");
    expect(nextSeasonName("Wedding Season 2026—27")).toBe("Wedding Season 2027—28");
    expect(nextSeasonName("Season 2026 / 2027")).toBe("Season 2027 / 2028");
    expect(nextSeasonName("Winter 2026")).toBe("Winter 2027");
    expect(nextSeasonName("2099-99 rates")).toBe("2100-00 rates");
    expect(nextSeasonName("Standard rates")).toBe("Standard rates (next season)");
  });

  it("moves a date a year on, a leap day to the 28th, and leaves an empty one empty", () => {
    expect(nextSeasonDate("2026-10-01")).toBe("2027-10-01");
    expect(nextSeasonDate("2028-02-29")).toBe("2029-02-28");
    expect(nextSeasonDate(null)).toBe("");
  });

  it("opens the duplicate a year on, and sends blank dates as none", () => {
    expect(duplicateDraft(card())).toEqual({
      name: "Wedding season 2027-28",
      validFrom: "2027-10-01",
      validTo: "2028-03-31",
    });
    expect(buildDuplicateBody({ name: " Next ", validFrom: "", validTo: "2028-03-31" })).toEqual({
      name: "Next",
      validFrom: null,
      validTo: "2028-03-31",
    });
  });

  it("says when lines were left behind with their removed room", () => {
    expect(duplicatedToast("Next", 0)).toEqual({ title: "Next was added" });
    expect(duplicatedToast("Next", 2).description).toBe(
      "2 lines were left out: the room or venue it priced was removed.",
    );
  });
});

describe("rate card season on the rates screen", () => {
  it("copies a season to the next, prefilled a year on", async () => {
    const captured: Captured = {};
    await renderAsStaff("HT", <HotelRatesScreen hotelId={HOTEL_ID} />, seasonFetch(captured));
    await fireEvent.press(await screen.findByTestId(`rate-card-${RATE_CARD_ID}-duplicate`));
    expect(await screen.findByTestId("rate-card-duplicate-name")).toHaveDisplayValue(
      "Wedding season 2027-28",
    );
    await fireEvent.changeText(screen.getByTestId("rate-card-duplicate-to"), "2028-04-15");
    await fireEvent.press(screen.getByTestId("rate-card-duplicate-submit"));
    expect(await screen.findByText("Wedding season 2027-28 was added")).toBeOnTheScreen();
    expect(captured.duplicated).toEqual({
      name: "Wedding season 2027-28",
      validFrom: "2027-10-01",
      validTo: "2028-04-15",
    });
  });

  it("refuses a season that ends before it starts, without sending", async () => {
    const captured: Captured = {};
    await renderAsStaff("HT", <HotelRatesScreen hotelId={HOTEL_ID} />, seasonFetch(captured));
    await fireEvent.press(await screen.findByTestId(`rate-card-${RATE_CARD_ID}-duplicate`));
    await fireEvent.changeText(await screen.findByTestId("rate-card-duplicate-to"), "2027-01-01");
    await fireEvent.press(screen.getByTestId("rate-card-duplicate-submit"));
    expect(await screen.findByText("The last day must be on or after the first")).toBeOnTheScreen();
    expect(captured.duplicated).toBeUndefined();
  });

  it("closes a season after confirming", async () => {
    const captured: Captured = {};
    await renderAsStaff("HT", <HotelRatesScreen hotelId={HOTEL_ID} />, seasonFetch(captured));
    await fireEvent.press(await screen.findByTestId(`rate-card-${RATE_CARD_ID}-retire`));
    expect(await screen.findByText(/Close Wedding season 2026-27/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("rate-card-retire-confirm"));
    expect(await screen.findByText("Wedding season 2026-27 is closed")).toBeOnTheScreen();
    expect(captured.retired).toBe("POST");
  });

  it("shows a season that is over read-only: no edit, check, close or line changes", async () => {
    const items = [rateItemViewFixture()];
    const retired = card({ status: "retired", items });
    await renderAsStaff("HT", <HotelRatesScreen hotelId={HOTEL_ID} />, seasonFetch({}, [retired]));
    const age = await screen.findByTestId("rates-verification");
    expect(
      await within(age).findByRole("header", { name: "This season is over" }),
    ).toBeOnTheScreen();
    expect(screen.getByTestId(`rate-card-${RATE_CARD_ID}-duplicate`)).toBeOnTheScreen();
    expect(screen.getByTestId(`rate-card-${RATE_CARD_ID}-delete`)).toBeOnTheScreen();
    for (const action of ["edit", "verify", "retire", "add-item"]) {
      expect(screen.queryByTestId(`rate-card-${RATE_CARD_ID}-${action}`)).toBeNull();
    }
    expect(screen.queryByTestId(`rate-item-${items[0]?.id}-edit`)).toBeNull();
  });
});
