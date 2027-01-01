import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { ME_DEMO, ME_SUBSCRIBER } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import { askHref } from "../requests/requests.format";
import {
  familyGuestsApi,
  GUESTS_PATH,
  withGuests,
  type GuestsShown,
} from "./family-guests.fixtures";

/* Who comes to a family's wedding, at a desk and on a phone (CP-31 to CP-33, D-377). */

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

async function show(shown: GuestsShown = {}) {
  const api = familyGuestsApi(shown);
  await renderWithApi(<WeddingScreen section="guests" />, api.fetch);
  return api;
}

/** What the list of households was last asked for. */
const listAsked = ({ asked }: Awaited<ReturnType<typeof show>>): string | undefined =>
  asked
    .filter(({ pathname }) => pathname.endsWith("/households"))
    .at(-1)
    ?.searchParams.toString();

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("on a phone (App-Guests)", () => {
  it("says how many come, to which function, and from which side", async () => {
    await show();
    expect(await screen.findByRole("header", { name: "251 are coming" })).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Guests" })).toBeSelected();
    expect(
      screen.getByText("342 people are invited. We’re still waiting to hear from 74."),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("74 people still to reply")).toBeOnTheScreen();
    const functions = within(screen.getByTestId("guests-functions"));
    expect(functions.getByLabelText(/^Mehendi: 168 people coming/)).toBeOnTheScreen();
    expect(functions.getByText("102 veg, 66 non-veg. 21 are children")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "142 from the bride’s side, 109 from the groom’s side. 24 of them are children.",
      ),
    ).toBeOnTheScreen();
  });

  it("asks the RSVP team, since only they change the list", async () => {
    await show();
    await fireEvent.press(await screen.findByRole("link", { name: "Ask the RSVP team" }));
    expect(mockPush).toHaveBeenCalledWith(
      askHref({ weddingId: OWN_WEDDING.id, topic: "guests", kind: "question" }),
    );
    expect(
      screen.getByText(/^Only our RSVP team can change the list\. Tell them/),
    ).toBeOnTheScreen();
  });
});

describe("the households (CP-31, CP-32)", () => {
  beforeEach(() => {
    mockWindow.width = 1440;
  });

  it("each say where they stand, and open on who is in them", async () => {
    await show();
    const card = within(await screen.findByTestId("households-card"));
    expect(await card.findByLabelText("Nair family, Groom’s side, 1 person, Not yet")).toBeTruthy();
    await fireEvent.press(card.getByLabelText("Kapoor family, Bride’s side, 4 people, Coming"));
    const sheet = within(await screen.findByTestId("household-sheet"));
    expect(
      await sheet.findByLabelText("Meera Kapoor: Coming to Mehendi. Can’t come to Sangeet"),
    ).toBeOnTheScreen();
    expect(sheet.getByRole("link", { name: "Ask the RSVP team" })).toBeOnTheScreen();
  });

  it("are found by a name, and by what they said", async () => {
    const api = await show();
    await screen.findByLabelText(/^Kapoor family/);
    expect(listAsked(api)).toBe("limit=10");
    await fireEvent.press(screen.getByRole("button", { name: "Not yet" }));
    await waitFor(() => expect(listAsked(api)).toBe("limit=10&reply=waiting"));
    await fireEvent.changeText(screen.getByLabelText("Search households"), "Nair");
    await waitFor(() => expect(listAsked(api)).toBe("limit=10&search=Nair&reply=waiting"));
  });

  it("say so when nobody is there, and offer to try again when they can't be read", async () => {
    await show({ households: [] });
    expect(await screen.findByText("No household has said that yet.")).toBeOnTheScreen();
    await screen.unmount();
    const path = `GET ${GUESTS_PATH}/households`;
    await show({ extra: { [path]: () => failure("internal", 500, "no") } });
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
    // What could be read stays.
    expect(screen.getByRole("header", { name: "251 are coming" })).toBeOnTheScreen();
  });
});

describe("before there is anything to show", () => {
  it("says when it comes, while AMPM has not shared them and while nobody is invited", async () => {
    await show({ numbers: null });
    expect(await screen.findByTestId("family-guests-empty")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Your guests" })).toBeOnTheScreen();
    expect(screen.queryByTestId("households-card")).toBeNull();
    expect(screen.queryByTestId("guests-ask")).toBeNull();
  });

  it("asks for nothing, and has no tab, while guests are switched off", async () => {
    const { asked } = await show({ me: onWedding(ME_SUBSCRIBER) });
    expect(await screen.findByTestId("family-guests-empty")).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: "Guests" })).toBeNull();
    expect(asked.some(({ pathname }) => pathname.includes("/guests"))).toBe(false);
  });

  it("offers to try again when the numbers can't be read", async () => {
    await show({ extra: { [`GET ${GUESTS_PATH}`]: () => failure("internal", 500, "no") } });
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  });
});

it("shows a demo the sample wedding's numbers, with no household and nobody to ask", async () => {
  mockWindow.width = 1440;
  const { asked } = await show({ me: withGuests(ME_DEMO) });
  expect(await screen.findByRole("header", { name: "251 are coming" })).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Guests" })).toBeSelected();
  expect(screen.queryByTestId("households-card")).toBeNull();
  expect(screen.queryByTestId("guests-ask")).toBeNull();
  expect(screen.getByText("Only our RSVP team can change the list.")).toBeOnTheScreen();
  expect(asked.some(({ pathname }) => pathname.endsWith("/households"))).toBe(false);
});
