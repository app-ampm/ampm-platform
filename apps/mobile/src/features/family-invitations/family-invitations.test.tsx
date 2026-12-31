import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { familyInvitationHref } from "../own-weddings/own-wedding.format";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { ME_DEMO } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import {
  BRIDE_WORDS,
  familyInvitationsApi,
  INVITATIONS_PATH,
  SAVE_THE_DATE,
  SUITE,
  type InvitationsShown,
} from "./family-invitations.fixtures";

/* What a family's guests will be sent, at a desk and on a phone (CP-30, D-338). */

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

async function show(shown: InvitationsShown = {}) {
  const api = familyInvitationsApi(shown);
  await renderWithApi(<WeddingScreen section="invitations" />, api.fetch);
  return api;
}

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
});

it("has a card for each on a phone, which opens it", async () => {
  await show();
  const title = "One to decide and one settled";
  expect(await screen.findByRole("header", { name: title })).toBeOnTheScreen();
  const suite = within(screen.getByTestId(`family-invitation-${SUITE.id}`));
  expect(suite.getByText("WhatsApp and printed cards.")).toBeOnTheScreen();
  expect(suite.getByText(/^By 29.December$/)).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Invitations" })).toBeSelected();
  await fireEvent.press(screen.getByTestId(`family-invitation-${SAVE_THE_DATE.id}`));
  expect(mockPush).toHaveBeenCalledWith(familyInvitationHref(OWN_WEDDING.id, SAVE_THE_DATE.id));
});

describe("at a desk (Portal-Invites)", () => {
  beforeEach(() => {
    mockWindow.width = 1280;
  });

  it("has the first of them whole, to answer where it stands", async () => {
    const { sent } = await show();
    const paper = within(await screen.findByTestId("invitation-paper"));
    expect(paper.getByText(BRIDE_WORDS)).toBeOnTheScreen();
    await fireEvent.press(paper.getByRole("button", { name: "Approve the suite" }));
    expect(await screen.findByText(/nothing goes to your guests yet/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await fireEvent.press(screen.getByTestId("invitation-yes-confirm"));
    await waitFor(() => expect(sent.map(({ body }) => body)).toEqual([{ decision: "approved" }]));
  });

  it("says of every one that it waits for their yes, and opens it", async () => {
    await show();
    const when = within(await screen.findByTestId("invitations-when"));
    expect(when.getByText("After your yes")).toBeOnTheScreen();
    expect(when.getByText("Not sent yet")).toBeOnTheScreen();
    // Read aloud as it is shown, and without a full stop in the middle.
    expect(when.getByRole("link", { name: /^Save the date, WhatsApp, .*, Not sent yet$/ })).toBe(
      when.getByTestId(`invitation-when-${SAVE_THE_DATE.id}`),
    );
    await fireEvent.press(when.getByTestId(`invitation-when-${SAVE_THE_DATE.id}`));
    expect(mockPush).toHaveBeenCalledWith(familyInvitationHref(OWN_WEDDING.id, SAVE_THE_DATE.id));
  });
});

it("says what will be here before the first is shared", async () => {
  await show({ invitations: [] });
  expect(await screen.findByText(/^Your invitations show here once/)).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Your invitations" })).toBeOnTheScreen();
});

it("offers another try when they don't load", async () => {
  await show({ extra: { [`GET ${INVITATIONS_PATH}`]: () => failure("internal", 500) } });
  expect(await screen.findByText("Try again")).toBeOnTheScreen();
});

it("is no part of a demo's sample wedding", async () => {
  await renderWithApi(
    <WeddingScreen section="programme" />,
    familyInvitationsApi({ me: onWedding(ME_DEMO) }).fetch,
  );
  expect(await screen.findByRole("tab", { name: "Designs" })).toBeOnTheScreen();
  expect(screen.queryByRole("tab", { name: "Invitations" })).toBeNull();
});
