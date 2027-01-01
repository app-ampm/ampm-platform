import type { DesignComment, DesignDetail, DesignVersion, MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import {
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { DesignScreen } from "./design-screen";
import {
  answered,
  CHANGES_ASKED,
  designFixture,
  DESIGNS,
  designsApi,
  DRAFTED,
  LANTERNS,
  SAID,
  versionFixture,
  WAITING_VERSION,
  WARMER,
  WITH_FAMILY,
} from "./wedding-designs.test-utils";

/* What a family says about a design, on the team's own page of it (TW-40, AC-09.5, D-337). */

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const commentsOn = (design: DesignDetail, { id }: DesignVersion): string =>
  `${DESIGNS}/${design.id}/versions/${id}/comments`;

/** Opens a design with what the family said about each of its versions. */
async function open(
  design: DesignDetail,
  me: MeResponse = priyasMe(),
  said: readonly DesignComment[] = SAID,
) {
  const answers = design.versions.map((version) => [
    commentsOn(design, version),
    (init?: RequestInit) =>
      ok(init?.method === "POST" ? LANTERNS : { items: said, nextCursor: null }),
  ]);
  const api = designsApi(me, [design], Object.fromEntries(answers));
  await renderWithApi(<DesignScreen projectId={WEDDING_ID} designId={design.id} />, api.fetch);
  await screen.findByRole("header", { name: design.title });
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const CONVERSATION = commentsOn(WITH_FAMILY, WAITING_VERSION);

beforeEach(() => setToday(TODAY));

describe("what the family says (AC-09.5)", () => {
  it("stands beside the pictures, and says which of it waits for AMPM", async () => {
    await open(WITH_FAMILY);
    const lanterns = within(await screen.findByTestId(`thread-${LANTERNS.id}`));
    expect(lanterns.getByRole("button", { name: /^Show comment 1/ })).toBeOnTheScreen();
    expect(lanterns.getByText("They can, by a metre.")).toBeOnTheScreen();
    expect(lanterns.queryByText("Not answered yet")).toBeNull();
    const warmer = within(screen.getByTestId(`thread-${WARMER.id}`));
    expect(warmer.getByText("Not answered yet")).toBeOnTheScreen();
  });

  it("is answered from the page's ivory card, by the name of whoever waits", async () => {
    const api = await open(WITH_FAMILY);
    const next = within(await screen.findByTestId("design-next"));
    expect(next.getByText("One comment waits for you")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("button", { name: "Answer Aarav" }));
    expect(await screen.findByText("“Could it be warmer?”")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("design-comment-text"), "Yes, amber bulbs.");
    await press("design-comment-sheet-confirm");
    await waitFor(() =>
      expect(written(api).map(({ path, body }) => [path, body])).toEqual([
        [CONVERSATION, { body: "Yes, amber bulbs.", replyTo: WARMER.id }],
      ]),
    );
  });

  it("takes a word to them about all of it, apart from the team's own notes", async () => {
    const api = await open(WITH_FAMILY, priyasMe(), []);
    expect(await screen.findByText(/^Nothing yet\./)).toBeOnTheScreen();
    expect(screen.queryByTestId("design-answer-family")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("design-comment-all-field"), "Look at the seat");
    await fireEvent.press(screen.getByTestId("design-comment-all-send"));
    await waitFor(() => expect(written(api).map(({ path }) => path)).toEqual([CONVERSATION]));
  });

  it("is only read on a version before the one being talked about", async () => {
    const before = answered("superseded", CHANGES_ASKED.answer?.comment ?? null);
    const versions = [WAITING_VERSION, versionFixture(before)];
    await open(designFixture({ versions }));
    await fireEvent.press(await screen.findByRole("radio", { name: /^Version 1, / }));
    expect(await screen.findByTestId(`thread-${WARMER.id}`)).toBeOnTheScreen();
    for (const gone of ["design-answer-family", "design-comment-all", `thread-reply-${WARMER.id}`])
      expect(screen.queryByTestId(gone)).toBeNull();
  });

  it("leaves the card to the next version once they asked for one", async () => {
    const version = { ...WAITING_VERSION, ...answered("revision_requested", "Warmer, please") };
    await open(designFixture({ versions: [version] }));
    const next = within(await screen.findByTestId("design-next"));
    expect(next.getByText("They asked for changes")).toBeOnTheScreen();
    expect(next.getByRole("button", { name: "Start version 3" })).toBeOnTheScreen();
    expect(await next.findByTestId("design-answer-family")).toBeOnTheScreen();
  });
});

describe("who reads it", () => {
  it.each(["VC", "RG", "HL"] as const)("not %s, for whom nothing is asked for", async (role) => {
    const api = await open(WITH_FAMILY, weddingsMe([role], ON_IT));
    expect(screen.queryByTestId("family-said")).toBeNull();
    expect(api.sent.some(({ path }) => path.endsWith("/comments"))).toBe(false);
  });

  it("nobody, of a draft: the family hasn't seen it", async () => {
    const api = await open(DRAFTED);
    expect(screen.queryByTestId("family-talk")).toBeNull();
    expect(api.sent.some(({ path }) => path.endsWith("/comments"))).toBe(false);
  });
});
