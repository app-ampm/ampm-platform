import type { MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { AGREED as AGREED_DESIGN } from "../wedding-designs/wedding-designs.test-utils";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import {
  failure,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { WeddingInvitations } from "./wedding-invitations";
import {
  AGREED,
  AWAY,
  DRAFTED,
  INVITATIONS,
  invitationsApi,
  NEW_ID,
  NOT_WRITTEN,
  WITH_FAMILY,
} from "./wedding-invitations.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingInvitations wedding={weddingFixture()} />;
const card = ({ id }: { readonly id: string }) => within(screen.getByTestId(`invitation-${id}`));
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const hrefOf = (invitationId: string) => ({
  pathname: "/weddings/[projectId]/invitations/[invitationId]",
  params: { projectId: WEDDING_ID, invitationId },
});

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the Invitations tab (TW-41, D-338)", () => {
  it.each([1440, 390])("shows where each stands, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, invitationsApi(priyasMe()).fetch);
    expect(
      await screen.findByText(/4 invitations, 1 with the family, 1 they said yes to$/),
    ).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Invitations" })).toBeOnTheScreen();
    for (const text of [
      "Invitation suite",
      "With the family",
      "WhatsApp and printed cards.",
      "Shared 6 November by Chitra, version 2.",
    ]) {
      expect(card(WITH_FAMILY).getByText(text)).toBeOnTheScreen();
    }
    expect(card(AGREED).getByText("Approved 4 Nov")).toBeOnTheScreen();
    expect(card(DRAFTED).getByText("Only the team sees it")).toBeOnTheScreen();
    expect(card(NOT_WRITTEN).getByText("Nobody has written it yet.")).toBeOnTheScreen();
  });

  it("opens one from its card", async () => {
    await renderWithApi(page, invitationsApi(priyasMe()).fetch);
    await press(`invitation-${AGREED.id}`);
    expect(mockPush).toHaveBeenLastCalledWith(hrefOf(AGREED.id));
  });

  it("keeps those put away out of the way until they are asked for", async () => {
    await renderWithApi(page, invitationsApi(priyasMe()).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "One put away" }));
    expect(card(AWAY).getByText("Put away")).toBeOnTheScreen();
  });

  it("asks for the first one when there are none", async () => {
    await renderWithApi(page, invitationsApi(priyasMe(), []).fetch);
    expect(await screen.findByText("No invitations yet")).toBeOnTheScreen();
    // One gold button: the page's own is left to the empty page.
    expect(screen.queryByTestId("invitation-add")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Add an invitation" }));
    expect(await screen.findByTestId("invitation-title")).toBeOnTheScreen();
  });

  it("says so and tries again when they did not load", async () => {
    const routes = { [INVITATIONS]: () => failure("internal", 500) };
    await renderWithApi(page, invitationsApi(priyasMe(), [], routes).fetch);
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  });

  it("says nothing goes to the family while the wedding is on hold", async () => {
    const hold = { reason: "A death", clientMessage: null, statusBefore: "planning" } as const;
    const held = weddingFixture({ status: "on_hold", hold });
    await renderWithApi(<WeddingInvitations wedding={held} />, invitationsApi(priyasMe()).fetch);
    expect(await screen.findByText(/^You can work on its invitations\./)).toBeOnTheScreen();
  });
});

describe("who sees it", () => {
  const staff = (role: MeResponse["roles"][number]) => weddingsMe([role], ON_IT);

  it.each([
    ["CD", true],
    ["RG", false],
  ] as const)("lets %s look; adding one: %s", async (role, canAdd) => {
    await renderWithApi(page, invitationsApi(staff(role)).fetch);
    expect(await screen.findByTestId(`invitation-${AGREED.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("invitation-add") !== null).toBe(canAdd);
  });

  it.each(["FA", "VC", "HL"] as const)("asks for nothing for %s", async (role) => {
    const api = invitationsApi(staff(role));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Invitations aren’t part of your role")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path === INVITATIONS)).toBe(false);
  });

  it("adds none to a finished wedding", async () => {
    const closed = weddingFixture({ status: "closed" });
    await renderWithApi(<WeddingInvitations wedding={closed} />, invitationsApi(priyasMe()).fetch);
    expect(await screen.findByTestId(`invitation-${AGREED.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("invitation-add")).toBeNull();
  });
});

describe("adding one", () => {
  const add = async () => {
    const api = invitationsApi(priyasMe());
    await renderWithApi(page, api.fetch);
    await press("invitation-add");
    return api;
  };

  it("sends what it is and how it goes out, and opens it", async () => {
    const api = await add();
    await fireEvent.changeText(await screen.findByTestId("invitation-title"), " Sangeet card ");
    await press("invitation-channel-email");
    await press("invitation-submit");
    await waitFor(() => expect(mockPush).toHaveBeenLastCalledWith(hrefOf(NEW_ID)));
    expect(written(api).map(({ body }) => body)).toEqual([
      {
        title: "Sangeet card",
        type: "invitation",
        channels: ["whatsapp", "email"],
        designId: null,
      },
    ]);
  });

  it("can be drawn as one of the wedding's designs", async () => {
    const api = await add();
    await fireEvent.changeText(await screen.findByTestId("invitation-title"), "Sangeet card");
    await press("invitation-design");
    await fireEvent.press(await screen.findByText(AGREED_DESIGN.title));
    await press("invitation-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({ designId: AGREED_DESIGN.id });
  });

  it("asks for a name and a way to go out before it sends anything", async () => {
    const api = await add();
    await press("invitation-channel-whatsapp");
    await press("invitation-submit");
    expect(await screen.findByText("Give it a name")).toBeOnTheScreen();
    expect(screen.getByTestId("invitation-channels-error")).toHaveTextContent(
      "Choose one at least",
    );
    expect(written(api)).toEqual([]);
  });
});
