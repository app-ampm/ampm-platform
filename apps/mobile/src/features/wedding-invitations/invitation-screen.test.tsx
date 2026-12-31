import type { InvitationDetail, MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { pictureFixture } from "../wedding-designs/wedding-designs.test-utils";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import {
  failure,
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsMe,
} from "../weddings/weddings.test-utils";
import { InvitationScreen } from "./invitation-screen";
import {
  AGREED,
  answered,
  AWAY,
  DRAFTED,
  INVITATIONS,
  invitationFixture,
  invitationsApi,
  NOT_WRITTEN,
  versionFixture,
  WITH_FAMILY,
} from "./wedding-invitations.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const pageOf = ({ id }: InvitationDetail) => (
  <InvitationScreen projectId={WEDDING_ID} invitationId={id} />
);
const staff = (role: MeResponse["roles"][number]) => weddingsMe([role], ON_IT);
/** Which of the page's buttons there are, in order. */
const buttons = () =>
  [
    "invitation-share",
    "invitation-write",
    "invitation-drop",
    "invitation-start",
    "invitation-take-back",
    "picture-add",
    "picture-change",
    "picture-remove",
    "invitation-edit",
    "invitation-put-away",
    "invitation-delete",
  ].filter((each) => screen.queryByTestId(each) !== null);
const MOVES_ON = ["invitation-edit", "invitation-put-away"];
const PICTURES = ["picture-add", "picture-change", "picture-remove"];

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
});

describe("one invitation of a wedding (TW-41, D-338)", () => {
  it.each([1440, 390])("shows what each side would read, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(pageOf(WITH_FAMILY), invitationsApi(priyasMe()).fetch);
    expect(await screen.findByRole("header", { name: "Invitation suite" })).toBeOnTheScreen();
    expect(screen.getByText(/With the family until 13 November$/)).toBeOnTheScreen();
    expect(screen.getByTestId("invitation-version-note")).toHaveTextContent(
      /Version 2 is sharedShared 6 November\. Nothing in it can change now\./,
    );
    expect(screen.getByText("The Sharmas invite you.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: "Groom’s side" }));
    expect(screen.getByText("The Mehtas invite you.")).toBeOnTheScreen();
    expect(screen.queryByText("The Sharmas invite you.")).toBeNull();
    expect(screen.getByTestId("invitation-sending")).toHaveTextContent(/once the family says yes/);
  });

  it("goes back to the version before it, with what the family said of that one", async () => {
    await renderWithApi(pageOf(WITH_FAMILY), invitationsApi(priyasMe()).fetch);
    await fireEvent.press(await screen.findByRole("radio", { name: /^Version 1/ }));
    expect(await screen.findByText("“Lakshmi has a k”")).toBeOnTheScreen();
    expect(screen.getByText("Join us in Udaipur in January.")).toBeOnTheScreen();
    // One text for everyone has no sides to go between.
    expect(screen.queryByTestId("invitation-side")).toBeNull();
    expect(buttons()).toEqual(["invitation-start", ...MOVES_ON]);
  });

  it("says what is still to be written before it can be shared", async () => {
    const words = [{ side: "bride", text: "The Sharmas invite you." }] as const;
    const half = { ...DRAFTED, versions: [versionFixture({ words: [...words] })] };
    await renderWithApi(pageOf(half), invitationsApi(priyasMe(), [half]).fetch);
    expect(await screen.findByText("Write the words for the groom’s side too")).toBeOnTheScreen();
    expect(screen.queryByTestId("invitation-share")).toBeNull();
    expect(screen.getByTestId("invitation-write")).toBeOnTheScreen();
  });

  it("keeps it from the family while a picture is still checked", async () => {
    const waiting = pictureFixture({ scanStatus: "pending", webUrl: null, thumbnailUrl: null });
    const invitation = { ...DRAFTED, versions: [versionFixture({ pictures: [waiting] })] };
    await renderWithApi(pageOf(invitation), invitationsApi(priyasMe(), [invitation]).fetch);
    await fireEvent.press(await screen.findByTestId("invitation-share"));
    expect(await screen.findByText("Still being checked")).toBeOnTheScreen();
    expect(screen.getByTestId("share-version-submit")).toBeDisabled();
  });

  it("says so when nobody has written it", async () => {
    await renderWithApi(pageOf(NOT_WRITTEN), invitationsApi(priyasMe()).fetch);
    expect(await screen.findByText(/^Add the first version with its words/)).toBeOnTheScreen();
  });

  it.each([
    ["one that is not there", () => failure("not_found", 404), "We couldn’t find this invitation"],
    ["one that did not load", () => failure("internal", 500), "Try again"],
  ])("says so of %s", async (_what, answer, words) => {
    const routes = { [`${INVITATIONS}/${WITH_FAMILY.id}`]: answer };
    await renderWithApi(pageOf(WITH_FAMILY), invitationsApi(priyasMe(), [], routes).fetch);
    expect(await screen.findByText(words)).toBeOnTheScreen();
  });
});

describe("who may do what", () => {
  const DRAFT_BUTTONS = ["invitation-share", "invitation-write"];
  const askedAgain = invitationFixture({
    versions: [versionFixture(answered("revision_requested"))],
  });

  it.each<[string, () => MeResponse, InvitationDetail, readonly string[]]>([
    [
      "the Project Manager, a draft",
      priyasMe,
      DRAFTED,
      [...DRAFT_BUTTONS, ...PICTURES, ...MOVES_ON],
    ],
    [
      "the Creative lead, a draft",
      () => staff("CD"),
      DRAFTED,
      [...DRAFT_BUTTONS, ...PICTURES, ...MOVES_ON],
    ],
    [
      "the Super Admin, a draft",
      () => staff("SA"),
      DRAFTED,
      [...DRAFT_BUTTONS, "invitation-drop", ...PICTURES, ...MOVES_ON, "invitation-delete"],
    ],
    [
      "the guest team, a draft's words",
      () => staff("RG"),
      DRAFTED,
      ["invitation-write", "invitation-edit"],
    ],
    [
      "the Project Manager, with the family",
      priyasMe,
      WITH_FAMILY,
      ["invitation-start", "invitation-take-back", ...MOVES_ON],
    ],
    [
      "the Creative lead, one that was shown",
      () => staff("CD"),
      AGREED,
      ["invitation-start", ...MOVES_ON],
    ],
    ["the Project Manager, changes asked", priyasMe, askedAgain, ["invitation-start", ...MOVES_ON]],
    ["the guest team, with the family", () => staff("RG"), WITH_FAMILY, ["invitation-edit"]],
    ["anyone, put away", priyasMe, AWAY, []],
  ])("%s", async (_who, me, invitation, expected) => {
    await renderWithApi(pageOf(invitation), invitationsApi(me(), [invitation]).fetch);
    await screen.findByRole("header", { name: invitation.title });
    await waitFor(() => expect(buttons()).toEqual(expected));
  });

  it("asks for nothing for somebody invitations aren't for", async () => {
    const api = invitationsApi(staff("FA"));
    await renderWithApi(pageOf(WITH_FAMILY), api.fetch);
    expect(await screen.findByTestId("invitation-none")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path.startsWith(INVITATIONS))).toBe(false);
  });

  it("shares nothing while the wedding is on hold, and says why", async () => {
    const hold = { reason: "A death", clientMessage: null, statusBefore: "planning" } as const;
    const held = () => ok(weddingFixture({ status: "on_hold", hold }));
    const routes = { [`/projects-admin/weddings/${WEDDING_ID}`]: held };
    await renderWithApi(pageOf(DRAFTED), invitationsApi(priyasMe(), [DRAFTED], routes).fetch);
    expect(await screen.findByText(/^Nothing goes to the family/)).toBeOnTheScreen();
    expect(buttons()).toEqual(["invitation-write", ...PICTURES, ...MOVES_ON]);
  });
});
