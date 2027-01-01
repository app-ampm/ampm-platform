import { onlineManager } from "@tanstack/react-query";

import type { ClientDesignDetail } from "@ampm/core";
import { Text } from "@ampm/ui";

import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { act, fireEvent, screen, waitFor, within } from "../../test/render";
import { familyDesignsHref } from "../own-weddings/own-wedding.format";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_DEMO } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingDesignScreen } from "../portal/wedding-design-screen";
import {
  answeredDesign,
  AT_NIGHT,
  COLOURS,
  commentsPath,
  designPath,
  familyDesignsApi,
  FROM_THE_LAWN,
  LANTERNS,
  LIGHTS,
  STAGE,
  type DesignsShown,
} from "./family-designs.fixtures";

/* One design of a family's: its versions, the comments on its pictures and their answer (CP-29, AC-09.1, AC-09.5). */

const mockReplace = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ ...mockWindow, height: 900, scale: 2 }),
}));

const [NEWEST, BEFORE] = STAGE.versions;
if (!NEWEST || !BEFORE || !STAGE.approval) throw new Error("The stage waits at its third version");
const CONVERSATION = commentsPath(STAGE, NEWEST.id);
const DECISION = `/approvals/${STAGE.approval.id}/decision`;

/** Opens one design as a message about it does: by its own id, without the wedding. */
async function show(design: ClientDesignDetail, shown: DesignsShown = {}) {
  const api = familyDesignsApi({ designs: [design], ...shown });
  await renderWithApi(<WeddingDesignScreen designId={design.id} />, api.fetch);
  await screen.findByTestId("design-standing");
  await waitFor(() => expect(screen.queryByTestId("design-comments-loading")).toBeNull());
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);

/** The picture as it stands on the page once it has loaded: 390 by 260, whole. */
async function pictureIsUp(alt: string) {
  await fireEvent(screen.getByTestId("design-picture"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 260 } },
  });
  const source = { url: "https://files.test/31.jpg", width: 1500, height: 1000 };
  await fireEvent(screen.getByLabelText(alt), "load", {
    nativeEvent: { cacheType: "none", source },
  });
}
/** A press on a place of the picture. */
async function pressAt(locationX: number, locationY: number) {
  const nativeEvent = { locationX, locationY, pageX: locationX, pageY: locationY };
  const places = screen.getByTestId("picture-places", { includeHiddenElements: true });
  await fireEvent(places, "responderGrant", { nativeEvent });
  await fireEvent(places, "responderRelease", { nativeEvent });
}

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockWindow.fontScale = 1;
  mockReplace.mockClear();
});

describe("what it is, and which version", () => {
  it.each([390, 1280])("is said beside its picture, at %i wide", async (width) => {
    mockWindow.width = width;
    await show(STAGE);
    expect(screen.getByRole("header", { name: "Sangeet stage" })).toBeOnTheScreen();
    expect(screen.getByLabelText("From the lawn")).toBeOnTheScreen();
    expect(screen.getByText("From Ishaan. Décor drawing, for Sangeet.")).toBeOnTheScreen();
    expect(screen.getByText("The canopy is ivory now.")).toBeOnTheScreen();
    const standing = within(screen.getByTestId("design-standing"));
    expect(standing.getByText(/^By 29.December$/)).toBeOnTheScreen();
  });

  it.each([390, 1280])("goes back to the one before it, only to read, at %i", async (width) => {
    mockWindow.width = width;
    await show(STAGE);
    const before = { name: /^Version 2, Kabir answered on 12.December$/ };
    await fireEvent.press(screen.getByRole("radio", before));
    expect(
      await screen.findByText(/^Kabir answered on 12.December: “Ivory, not gold”$/),
    ).toBeOnTheScreen();
    expect(await screen.findByText(/^This was an earlier version/)).toBeOnTheScreen();
    const standing = within(screen.getByTestId("design-standing"));
    expect(standing.getByText("Earlier version")).toBeOnTheScreen();
    for (const gone of ["design-comment-all", "design-accept", `thread-reply-${LANTERNS.id}`])
      expect(screen.queryByTestId(gone)).toBeNull();
  });

  it("says one that is not there isn't, with the way to the others", async () => {
    const extra = { [`GET ${designPath(STAGE)}`]: () => failure("not_found", 404) };
    const api = familyDesignsApi({ designs: [STAGE], extra });
    await renderWithApi(<WeddingDesignScreen designId={STAGE.id} />, api.fetch);
    expect(await screen.findByText("This design isn’t here")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "See your designs" }));
    expect(mockReplace).toHaveBeenCalledWith(familyDesignsHref(OWN_WEDDING.id));
  });

  it("offers another try when it doesn't load", async () => {
    const extra = { [`GET ${designPath(STAGE)}`]: () => failure("internal", 500) };
    const api = familyDesignsApi({ designs: [STAGE], extra });
    await renderWithApi(<WeddingDesignScreen designId={STAGE.id} />, api.fetch);
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });
});

describe("the comments on it (AC-09.5)", () => {
  it("are numbered as their pins are, with what was answered under them", async () => {
    await show(STAGE);
    const lanterns = within(await screen.findByTestId(`thread-${LANTERNS.id}`));
    const mark = { name: "Show comment 1 on the picture" };
    expect(lanterns.getByRole("button", mark)).toBeOnTheScreen();
    expect(lanterns.getByText("They can, by a metre.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Show comment 2/ })).toBeOnTheScreen();
    // Which of them wait for AMPM is the team's to know.
    expect(screen.queryByText("Not answered yet.")).toBeNull();
    await pictureIsUp("From the lawn");
    expect(screen.getByTestId(`pin-${LANTERNS.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`pin-${LIGHTS.id}`)).toBeNull();
  });

  it("show the picture they are on when their number is pressed", async () => {
    await show(STAGE);
    await press(`thread-mark-${LIGHTS.id}`);
    expect(screen.getByLabelText("After dark")).toBeOnTheScreen();
    expect(screen.getByTestId(`design-thumbnail-${AT_NIGHT.id}`)).toBeChecked();
    expect(screen.getByTestId(`thread-mark-${LIGHTS.id}`)).toBeSelected();
  });

  it("are put on the place that was pressed", async () => {
    const { sent } = await show(STAGE);
    await pictureIsUp("From the lawn");
    await pressAt(195, 65);
    expect(await screen.findByText("What about this place?")).toBeOnTheScreen();
    await press("design-comment-sheet-confirm");
    expect(await screen.findByText("Write a few words first.")).toBeOnTheScreen();
    await type("design-comment-text", "More marigolds ");
    await press("design-comment-sheet-confirm");
    const pin = { pictureId: FROM_THE_LAWN.id, x: 0.5, y: 0.25 };
    await waitFor(() =>
      expect(sent).toEqual([{ path: CONVERSATION, body: { body: "More marigolds", pin } }]),
    );
  });

  it("can answer one, or be about all of it", async () => {
    const { sent } = await show(STAGE);
    await press(`thread-reply-${LANTERNS.id}`);
    expect(await screen.findByText("Answer Kabir")).toBeOnTheScreen();
    await type("design-comment-text", "A metre is right");
    await press("design-comment-sheet-confirm");
    await waitFor(() => expect(sent).toHaveLength(1));
    // The next can be sent once the first has its answer, which closes the sheet.
    await waitFor(() => expect(screen.queryByText("Answer Kabir")).toBeNull());
    await type("design-comment-all-field", "Lovely");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent.map(({ body }) => body)).toEqual([
      { body: "A metre is right", replyTo: LANTERNS.id },
      { body: "Lovely" },
    ]);
  });

  it("keep their words when they don't arrive", async () => {
    const lost = () => failure("internal", 500, "Something went wrong");
    const extra = { [`POST ${CONVERSATION}`]: lost };
    await show(STAGE, { extra });
    await type("design-comment-all-field", "Lovely");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Something went wrong")).toBeOnTheScreen();
    expect(screen.getByTestId("design-comment-all-field")).toHaveDisplayValue("Lovely");
  });

  it("are only read while they can't write", async () => {
    const versions = STAGE.versions.map((version) => ({ ...version, canComment: false }));
    await show({ ...STAGE, versions });
    await pictureIsUp("From the lawn");
    expect(await screen.findByTestId(`thread-${LANTERNS.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("picture-places", { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId(`thread-reply-${LANTERNS.id}`)).toBeNull();
    expect(screen.queryByTestId("design-comment-all")).toBeNull();
  });
});

describe("their answer (AC-09.1)", () => {
  // It locks the version and can't be taken back here, so it is asked once more, as a price is (D-250).
  it("is a yes to the version in front of them, on the second press", async () => {
    const { sent } = await show(STAGE);
    await fireEvent.press(screen.getByRole("button", { name: "Approve version 3" }));
    expect(await screen.findByText("Say yes to version 3?")).toBeOnTheScreen();
    expect(screen.getByText(/You can’t change your answer here afterwards\.$/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press("design-yes-confirm");
    expect(await screen.findByText("You said yes. It’s settled.")).toBeOnTheScreen();
    expect(sent).toEqual([{ path: DECISION, body: { decision: "approved" } }]);
  });

  it("stands along a phone's foot in place of the menu, and on a card beside it at a desk", async () => {
    const tabBar = <Text testID="the-menu">Menu</Text>;
    const { fetch } = familyDesignsApi({ designs: [STAGE] });
    const page = <WeddingDesignScreen designId={STAGE.id} tabBar={tabBar} />;
    const phone = await renderWithApi(page, fetch);
    const foot = within(await screen.findByTestId("ivory-foot"));
    expect(foot.getByText("Approve")).toBeOnTheScreen();
    expect(foot.getByText(/^Please answer by 29.December/)).toBeOnTheScreen();
    expect(screen.queryByTestId("the-menu")).toBeNull();
    await phone.unmount();
    mockWindow.width = 1280;
    await renderWithApi(page, fetch);
    const card = within(await screen.findByTestId("design-decision"));
    expect(card.getByText("Approve version 3")).toBeOnTheScreen();
    expect(screen.queryByTestId("ivory-foot")).toBeNull();
  });

  it("stands in the page on a phone with large text, which would leave no room above a foot", async () => {
    mockWindow.fontScale = 2;
    const tabBar = <Text testID="the-menu">Menu</Text>;
    const { fetch } = familyDesignsApi({ designs: [STAGE] });
    await renderWithApi(<WeddingDesignScreen designId={STAGE.id} tabBar={tabBar} />, fetch);
    const card = within(await screen.findByTestId("design-decision"));
    expect(card.getByRole("button", { name: "Approve version 3" })).toBeOnTheScreen();
    expect(screen.queryByTestId("ivory-foot")).toBeNull();
    expect(screen.getByTestId("the-menu")).toBeOnTheScreen();
  });

  it("is locked once it is settled, and says who said yes", async () => {
    await show(answeredDesign(STAGE, "approved"));
    const settled = within(screen.getByTestId("settled"));
    expect(settled.getByText("This is settled")).toBeOnTheScreen();
    expect(settled.getByText(/^Kabir/)).toBeOnTheScreen();
    expect(settled.getByText(/^Version 3 is locked/)).toBeOnTheScreen();
    expect(screen.queryByTestId("design-accept")).toBeNull();
  });

  it("is what they asked for while a new version is made, which is never said to be started", async () => {
    await show(answeredDesign(STAGE, "revision_requested", "Lower the lanterns"));
    const answer = screen.getByTestId("version-answer");
    expect(answer).toHaveTextContent(
      /^Kabir asked for changes on 21.December: “Lower the lanterns”$/,
    );
    const standing = within(screen.getByTestId("design-standing"));
    expect(standing.getByText("Changes asked 21 December")).toBeOnTheScreen();
    expect(screen.queryByTestId("design-accept")).toBeNull();
  });
});

it("asks for nothing while the wedding is on hold, and says why", async () => {
  const versions = STAGE.versions.map((version) => ({ ...version, canComment: false }));
  const held = { ...OWN_WEDDING, status: "on_hold", holdMessage: null } as const;
  const weddings = () => jsonResponse({ data: { items: [held] } });
  await show({ ...STAGE, versions }, { extra: { "GET /projects/weddings": weddings } });
  expect(await screen.findByTestId("wedding-stop")).toBeOnTheScreen();
  expect(screen.queryByTestId("design-accept")).toBeNull();
});

describe("the sample of a demo (D-316)", () => {
  it("shows how it is answered, and takes nothing", async () => {
    const versions = STAGE.versions.map((version) => ({ ...version, canComment: false }));
    const sample = { ...STAGE, approval: null, versions };
    await show(sample, { me: onWedding(ME_DEMO) });
    expect(screen.getByTestId("design-sample")).toBeOnTheScreen();
    expect(screen.queryByTestId("design-accept")).toBeNull();
    expect(screen.queryByTestId("design-comment-all")).toBeNull();
  });

  it("has nothing to answer on one that is settled", async () => {
    await show({ ...COLOURS, approval: null }, { me: onWedding(ME_DEMO) });
    expect(screen.queryByTestId("design-sample")).toBeNull();
    expect(screen.getByTestId("settled")).toBeOnTheScreen();
  });
});

it("takes no answer without a signal, so nothing is approved by accident (D-417)", async () => {
  const { sent } = await show(STAGE);
  await act(async () => onlineManager.setOnline(false));
  const yes = screen.getByRole("button", { name: "Your answer needs a signal" });
  expect(yes).toBeDisabled();
  await fireEvent.press(yes);
  expect(sent.map(({ path }) => path)).not.toContain(DECISION);
  await act(async () => onlineManager.setOnline(true));
  expect(screen.getByTestId("design-accept")).toBeEnabled();
});
