import { setAccessToken } from "@/lib/session";

import { failure, heldBack, renderWithApi } from "../../test/api";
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
  invitationPath,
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

describe.each([390, 1280])("the invitations of a wedding (AInvites), at %i wide", (width) => {
  beforeEach(() => {
    mockWindow.width = width;
  });

  it("have the first of them whole, to answer where it stands", async () => {
    const { sent } = await show();
    expect(await screen.findByRole("header", { name: "Invitations" })).toBeOnTheScreen();
    expect(await screen.findByText(/^One to decide and one settled\. Nothing/)).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Invitations" })).toBeSelected();
    expect(await screen.findByText(BRIDE_WORDS)).toBeOnTheScreen();
    const asked = within(screen.getByTestId("invitation-asked"));
    await fireEvent.press(asked.getByRole("button", { name: "Approve the suite" }));
    expect(await screen.findByText(/nothing goes to your guests yet/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await fireEvent.press(screen.getByTestId("invitation-yes-confirm"));
    await waitFor(() => expect(sent.map(({ body }) => body)).toEqual([{ decision: "approved" }]));
  });

  it("say of every one that it waits for their yes, and open it", async () => {
    await show();
    const when = within(await screen.findByTestId("invitations-when"));
    // Their versions come after the list itself.
    expect(await when.findByText("After your yes")).toBeOnTheScreen();
    expect(when.getByText("Not sent yet")).toBeOnTheScreen();
    // Read aloud as it is shown, and without a full stop in the middle.
    expect(when.getByRole("link", { name: /^Save the date, WhatsApp, .*, Not sent yet$/ })).toBe(
      when.getByTestId(`invitation-when-${SAVE_THE_DATE.id}`),
    );
    await fireEvent.press(when.getByTestId(`invitation-when-${SAVE_THE_DATE.id}`));
    expect(mockPush).toHaveBeenCalledWith(familyInvitationHref(OWN_WEDDING.id, SAVE_THE_DATE.id));
  });
});

it("leaves every row where it is when the first of them arrives", async () => {
  const { fetch, arrive } = heldBack(familyInvitationsApi().fetch, invitationPath(SUITE));
  await renderWithApi(<WeddingScreen section="invitations" />, fetch);
  const row = await screen.findByTestId(`invitation-when-${SAVE_THE_DATE.id}`);
  expect(screen.queryByText(BRIDE_WORDS)).toBeNull();
  arrive();
  expect(await screen.findByText(BRIDE_WORDS)).toBeOnTheScreen();
  expect(row).toBeOnTheScreen();
});

it("says what will be here before the first is shared", async () => {
  await show({ invitations: [] });
  expect(await screen.findByText(/^Your invitations show here once/)).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Invitations" })).toBeOnTheScreen();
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
