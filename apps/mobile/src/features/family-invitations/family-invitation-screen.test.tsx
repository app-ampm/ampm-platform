import type { ClientInvitationDetail } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { familyInvitationsHref } from "../own-weddings/own-wedding.format";
import { OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingInvitationScreen } from "../portal/wedding-invitation-screen";
import {
  answeredInvitation,
  BRIDE_WORDS,
  ENVELOPE,
  familyInvitationsApi,
  GROOM_WORDS,
  invitationPath,
  SAVE_THE_DATE,
  SUITE,
  type InvitationsShown,
} from "./family-invitations.fixtures";

/* One invitation of a family's: its words for each side, its versions and their answer (CP-30, AC-09.7). */

const mockReplace = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

if (!SUITE.approval) throw new Error("The suite waits for them");
const DECISION = `/approvals/${SUITE.approval.id}/decision`;

/** Opens one as a message about it does: by its own id, without the wedding. */
async function show(invitation: ClientInvitationDetail, shown: InvitationsShown = {}) {
  const api = familyInvitationsApi({ invitations: [invitation], ...shown });
  await renderWithApi(<WeddingInvitationScreen invitationId={invitation.id} />, api.fetch);
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const standing = () => within(screen.getByTestId("invitation-standing"));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockReplace.mockClear();
});

describe("what the guests will read", () => {
  it.each([390, 1280])("is there for each side, at %i wide", async (width) => {
    mockWindow.width = width;
    await show(SUITE);
    expect(await screen.findByRole("header", { name: "Invitation suite" })).toBeOnTheScreen();
    expect(standing().getByText(/^By 29.December$/)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Invitation suite, version 2" })).toBeOnTheScreen();
    expect(screen.getByText(/^From Ishaan\. Gold foil on ivory\. Please answer/)).toBeOnTheScreen();
    expect(screen.getByText(BRIDE_WORDS)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: "Groom’s side" }));
    expect(screen.getByText(GROOM_WORDS)).toBeOnTheScreen();
    expect(screen.queryByText(BRIDE_WORDS)).toBeNull();
    expect(screen.getByTestId("invitation-check")).toHaveTextContent(/on both sides/);
  });

  it("has its other pictures under the first", async () => {
    await show(SUITE);
    await press(`design-thumbnail-${ENVELOPE.id}`);
    expect(screen.getByTestId(`design-thumbnail-${ENVELOPE.id}`)).toBeChecked();
    expect(screen.getByLabelText("The envelope")).toBeOnTheScreen();
  });

  it("goes back to the version before it, only to read", async () => {
    await show(SUITE);
    await fireEvent.press(await screen.findByRole("radio", { name: /^Version 1, Kabir answered/ }));
    expect(await screen.findByText("Come to our wedding.")).toBeOnTheScreen();
    expect(screen.getByText(/^Kabir answered on 12.December: “One text/)).toBeOnTheScreen();
    expect(standing().getByText("Earlier version")).toBeOnTheScreen();
    expect(screen.queryByTestId("invitation-side")).toBeNull();
    expect(screen.queryByTestId("invitation-accept")).toBeNull();
  });

  it("isn't here when it isn't, with the way to the others", async () => {
    const extra = { [`GET ${invitationPath(SUITE)}`]: () => failure("not_found", 404) };
    await show(SUITE, { extra });
    expect(await screen.findByText("This invitation isn’t here")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "See your invitations" }));
    expect(mockReplace).toHaveBeenCalledWith(familyInvitationsHref(OWN_WEDDING.id));
  });

  it("offers another try when it doesn't load", async () => {
    await show(SUITE, {
      extra: { [`GET ${invitationPath(SUITE)}`]: () => failure("internal", 500) },
    });
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });
});

describe("their answer (AC-09.7)", () => {
  it("is one yes to all of it", async () => {
    const { sent } = await show(SUITE);
    await press("invitation-accept");
    await press("invitation-yes-confirm");
    expect(await screen.findByText("You said yes. It’s settled.")).toBeOnTheScreen();
    expect(sent).toEqual([{ path: DECISION, body: { decision: "approved" } }]);
  });

  it("can be what to change, in their words", async () => {
    const { sent } = await show(SUITE);
    await press("invitation-changes");
    await fireEvent.changeText(
      await screen.findByTestId("invitation-changes-note"),
      "Lakshmi has a k",
    );
    await press("invitation-changes-sheet-confirm");
    const body = { decision: "revision_requested", comment: "Lakshmi has a k" };
    await waitFor(() => expect(sent).toEqual([{ path: DECISION, body }]));
  });

  it("settles it, and tells them that nobody has been sent anything", async () => {
    await show(SAVE_THE_DATE);
    const settled = within(await screen.findByTestId("settled"));
    expect(settled.getByText(/^Kabir/)).toBeOnTheScreen();
    expect(settled.getByText(/^Nobody has been sent it/)).toBeOnTheScreen();
    expect(screen.queryByTestId("invitation-accept")).toBeNull();
  });

  it("is what they asked for while the next is written, which is never said to be started", async () => {
    await show(answeredInvitation(SUITE, "revision_requested", "Lakshmi has a k"));
    expect(await screen.findByTestId("version-answer")).toHaveTextContent(
      /^Kabir asked for changes on 21.December: “Lakshmi has a k”$/,
    );
    expect(standing().getByText("Changes asked 21 December")).toBeOnTheScreen();
  });

  it("isn't asked for while the wedding is on hold, which it says", async () => {
    const held = { ...OWN_WEDDING, status: "on_hold", holdMessage: null } as const;
    const weddings = () => jsonResponse({ data: { items: [held] } });
    await show(SUITE, { extra: { "GET /projects/weddings": weddings } });
    expect(await screen.findByTestId("wedding-stop")).toBeOnTheScreen();
    expect(screen.queryByTestId("invitation-accept")).toBeNull();
  });
});
