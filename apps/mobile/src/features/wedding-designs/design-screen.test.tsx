import type { DesignDetail, MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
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
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import { DesignScreen } from "./design-screen";
import {
  AGREED,
  answered,
  AWAY,
  CHANGES_ASKED,
  designFixture,
  DESIGNS,
  designsApi,
  DRAFTED,
  NOT_STARTED,
  pictureFixture,
  SECOND_PICTURE,
  versionFixture,
  WITH_FAMILY,
} from "./wedding-designs.test-utils";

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

const pageOf = ({ id }: DesignDetail) => <DesignScreen projectId={WEDDING_ID} designId={id} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const staff = (role: MeResponse["roles"][number]) => weddingsMe([role], ON_IT);
/** Which of the page's buttons there are, in order. */
const buttons = () =>
  [
    "design-share",
    "design-write",
    "design-drop",
    "design-start",
    "design-take-back",
    "picture-add",
    "picture-change",
    "picture-remove",
    "design-edit",
    "design-put-away",
    "design-delete",
  ].filter((each) => screen.queryByTestId(each) !== null);
const MOVES_ON = ["design-edit", "design-put-away"];

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
});

describe("one design of a wedding (TW-40, D-336)", () => {
  it.each([1440, 390])(
    "shows the version the family has, and its picture, at %i",
    async (width) => {
      mockWindow.width = width;
      await renderWithApi(pageOf(WITH_FAMILY), designsApi(priyasMe()).fetch);
      expect(await screen.findByRole("header", { name: "Sangeet stage" })).toBeOnTheScreen();
      expect(screen.getByText(/ With the family until 13 November$/)).toBeOnTheScreen();
      expect(screen.getByText("Version 2 is shared")).toBeOnTheScreen();
      expect(
        screen.getByText(/^Shared 6 November\. Nothing in it can change now\./),
      ).toBeOnTheScreen();
      expect(screen.getByText("From the lawn")).toBeOnTheScreen();
      expect(within(screen.getByTestId("design-facts")).getByText("Chitra Rao")).toBeOnTheScreen();
      const brief = within(screen.getByTestId("design-brief-shown"));
      expect(brief.getByText("Only the team sees this")).toBeOnTheScreen();
      expect(brief.getByText("Room for forty to dance.")).toBeOnTheScreen();
      expect(screen.getByText("Only the team sees this, about version 2")).toBeOnTheScreen();
      expect(await screen.findByText("Keep the seat low.")).toBeOnTheScreen();
    },
  );

  it("goes back to a version before it, with what the family said of that one", async () => {
    await renderWithApi(pageOf(WITH_FAMILY), designsApi(priyasMe()).fetch);
    await fireEvent.press(await screen.findByRole("radio", { name: /^Version 1, / }));
    expect(await screen.findByText("“Can the canopy be ivory?”")).toBeOnTheScreen();
    const answer = within(screen.getByTestId("design-their-answer"));
    expect(answer.getByText(/^Rhea Sharma answered on 4 November/)).toBeOnTheScreen();
    expect(screen.getByText("Only the team sees this, about version 1")).toBeOnTheScreen();
    expect(await screen.findByText("Keep the seat low.")).toBeOnTheScreen();
    // The next one is started from any of them; only the one with the family is taken back.
    expect(buttons()).toEqual(["design-start", ...MOVES_ON]);
  });

  it("shows another picture when it is pressed, by its number while it has no caption", async () => {
    const version = versionFixture({ pictures: [pictureFixture(), SECOND_PICTURE] });
    const design = { ...DRAFTED, versions: [version] };
    await renderWithApi(pageOf(design), designsApi(priyasMe(), [design]).fetch);
    expect(await screen.findByTestId("version-picture-words")).toHaveTextContent("From the lawn");
    await fireEvent.press(screen.getByRole("radio", { name: "Picture 2 of 2" }));
    expect(screen.getByTestId("version-picture-words")).toHaveTextContent("No caption");
  });

  it("says what keeps a picture from the family, on the picture", async () => {
    const waiting = pictureFixture({
      scanStatus: "pending",
      rightsStatus: "consent_required",
      webUrl: null,
      thumbnailUrl: null,
    });
    const design = { ...DRAFTED, versions: [versionFixture({ pictures: [waiting] })] };
    await renderWithApi(pageOf(design), designsApi(priyasMe(), [design]).fetch);
    expect(await screen.findByText("Being checked")).toBeOnTheScreen();
    expect(screen.getByText("Needs consent")).toBeOnTheScreen();
    await press("design-share");
    expect(await screen.findByText("Still being checked")).toBeOnTheScreen();
    expect(screen.getByTestId("share-version-submit")).toBeDisabled();
  });

  it("says so when nobody has started it, and what a finished one is", async () => {
    await renderWithApi(pageOf(NOT_STARTED), designsApi(priyasMe()).fetch);
    expect(await screen.findByText("Nobody has started it yet")).toBeOnTheScreen();
    expect(screen.getByText(/^Add the first version/)).toBeOnTheScreen();
    expect(screen.getByText("Nothing written yet.")).toBeOnTheScreen();
    expect(screen.queryByTestId("design-notes")).toBeNull();
  });

  it.each([
    ["one that is not there", () => failure("not_found", 404), "We couldn’t find this design"],
    ["one that did not load", () => failure("internal", 500), "Try again"],
  ])("says so of %s", async (_what, answer, words) => {
    const routes = { [`${DESIGNS}/${WITH_FAMILY.id}`]: answer };
    await renderWithApi(pageOf(WITH_FAMILY), designsApi(priyasMe(), [], routes).fetch);
    expect(await screen.findByText(words)).toBeOnTheScreen();
  });
});

describe("who may do what", () => {
  const DRAFT_BUTTONS = ["design-share", "design-write"];
  const PICTURE_BUTTONS = ["picture-add", "picture-change", "picture-remove"];
  const askedAgain = designFixture({ versions: [versionFixture(answered("revision_requested"))] });

  it.each<[string, () => MeResponse, DesignDetail, readonly string[]]>([
    [
      "the Project Manager, a draft",
      priyasMe,
      DRAFTED,
      [...DRAFT_BUTTONS, ...PICTURE_BUTTONS, ...MOVES_ON],
    ],
    [
      "the Creative lead, a draft",
      () => staff("CD"),
      DRAFTED,
      [...DRAFT_BUTTONS, "design-drop", ...PICTURE_BUTTONS, ...MOVES_ON, "design-delete"],
    ],
    [
      "the Project Manager, with the family",
      priyasMe,
      WITH_FAMILY,
      ["design-start", "design-take-back", ...MOVES_ON],
    ],
    [
      "the Creative lead, one that was shown",
      () => staff("CD"),
      AGREED,
      ["design-start", ...MOVES_ON],
    ],
    ["the Project Manager, changes asked", priyasMe, askedAgain, ["design-start", ...MOVES_ON]],
    ["the Project Manager, not started", priyasMe, NOT_STARTED, ["design-start", ...MOVES_ON]],
    ["anyone, put away", priyasMe, AWAY, []],
    ["the Vendor Coordinator", () => staff("VC"), DRAFTED, []],
  ])("%s", async (_who, me, design, expected) => {
    await renderWithApi(pageOf(design), designsApi(me(), [design]).fetch);
    await screen.findByRole("header", { name: design.title });
    await waitFor(() => expect(buttons()).toEqual(expected));
  });

  it("asks for nothing for somebody designs aren't for", async () => {
    const api = designsApi(staff("FA"));
    await renderWithApi(pageOf(WITH_FAMILY), api.fetch);
    expect(await screen.findByTestId("design-none")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path.startsWith(DESIGNS))).toBe(false);
  });

  it("shares nothing while the wedding is on hold, and says why", async () => {
    const hold = { reason: "A death", clientMessage: null, statusBefore: "planning" } as const;
    const held = () => ok(weddingFixture({ status: "on_hold", hold }));
    const routes = { [`/projects-admin/weddings/${WEDDING_ID}`]: held };
    await renderWithApi(pageOf(DRAFTED), designsApi(priyasMe(), [DRAFTED], routes).fetch);
    expect(await screen.findByText(/^Nothing goes to the family/)).toBeOnTheScreen();
    expect(buttons()).toEqual(["design-write", ...PICTURE_BUTTONS, ...MOVES_ON]);
  });

  it("starts no second version while one is in the making", async () => {
    const both = designFixture({
      versions: [
        versionFixture({ id: "018f0000-0000-7000-8000-000000360109", versionNumber: 2 }),
        CHANGES_ASKED,
      ],
    });
    await renderWithApi(pageOf(both), designsApi(priyasMe(), [both]).fetch);
    await fireEvent.press(await screen.findByRole("radio", { name: /^Version 1, / }));
    await waitFor(() => expect(buttons()).toEqual(MOVES_ON));
  });
});
