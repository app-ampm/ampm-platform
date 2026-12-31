import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { chooseVendorHref, familyVendorHref } from "../own-weddings/own-wedding.format";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { ME_DEMO } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import {
  answeredBy,
  DECOR,
  EVERY_OPTION,
  familyVendorsApi,
  LUMEN,
  LUMEN_PRICE,
  MARIGOLD,
  OLD_LENS,
  ownPath,
  PHOTOGRAPHERS,
  PHOTOGRAPHY_WORK,
  SLOW_LIGHT,
  VENDORS_PATH,
  type VendorsShown,
} from "./family-vendors.fixtures";

/* The vendors AMPM sent a family, a card each at every width (CP-26, AC-08.1, AC-08.4, D-333). */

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

async function show(shown: VendorsShown = {}) {
  const api = familyVendorsApi(shown);
  await renderWithApi(<WeddingScreen weddingId={OWN_WEDDING.id} section="vendors" />, api.fetch);
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const cardOf = async ({ id }: { readonly id: string }) =>
  within(await screen.findByTestId(`vendor-card-${id}`));
/** Presses one card's own answer. */
const answer = async (option: { readonly id: string }, testID: string) =>
  fireEvent.press((await cardOf(option)).getByTestId(testID));
const LUMEN_DECISION = `/approvals/${LUMEN_PRICE.approval.id}/decision`;
const onlyLooks = EVERY_OPTION.map((option) => ({ ...option, canDecide: false }));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("those to choose from", () => {
  it.each([390, 1280])("have a card each under their question, at %i wide", async (width) => {
    mockWindow.width = width;
    await show();
    expect(await screen.findByRole("header", { name: "Who takes the photos?" })).toBeOnTheScreen();
    expect(
      screen.getByText(
        /^Three for the whole wedding\. See their work, then choose one by 29.December\. Everything goes/,
      ),
    ).toBeOnTheScreen();
    for (const { id } of PHOTOGRAPHERS)
      expect(screen.getByTestId(`vendor-card-${id}`)).toBeOnTheScreen();
    const lumen = await cardOf(LUMEN);
    for (const text of ["Our pick", "₹4,50,000", "The wedding in photographs"])
      expect(lumen.getByText(text)).toBeOnTheScreen();
    const slow = await cardOf(SLOW_LIGHT);
    expect(slow.getByText("Portraits of both families.")).toBeOnTheScreen();
    expect(slow.getByText("We’ll ask you about the price once we have it.")).toBeOnTheScreen();
    expect(slow.queryByText("Our pick")).toBeNull();
    await press(`vendor-open-${LUMEN.id}`);
    expect(mockPush).toHaveBeenLastCalledWith(familyVendorHref(OWN_WEDDING.id, LUMEN.id));
  });

  it("puts one on the shortlist, and leaves each in its place", async () => {
    const after = [answeredBy(LUMEN, "shortlisted"), SLOW_LIGHT, OLD_LENS];
    const { sent } = await show({ options: PHOTOGRAPHERS, after });
    await answer(LUMEN, "vendor-shortlist");
    expect(await screen.findByText("Lumen and Lace is on your shortlist.")).toBeOnTheScreen();
    expect(sent).toEqual([
      { path: `${ownPath(LUMEN)}/decision`, body: { decision: "shortlisted" } },
    ]);
    const lumen = await cardOf(LUMEN);
    expect(await lumen.findByText("On your shortlist")).toBeOnTheScreen();
    expect(lumen.queryByTestId("vendor-shortlist")).toBeNull();
    expect((await cardOf(SLOW_LIGHT)).getByTestId("vendor-shortlist")).toBeOnTheScreen();
  });

  it.each([
    ["everybody", PHOTOGRAPHERS, "Compare them side by side"],
    [
      "the shortlist once it has two",
      [answeredBy(LUMEN, "shortlisted"), answeredBy(OLD_LENS, "shortlisted"), SLOW_LIGHT],
      "Compare your shortlist",
    ],
  ])("has the way to compare %s", async (_whom, options, words) => {
    await show({ options });
    expect(await screen.findByTestId("vendor-compare")).toHaveTextContent(words);
    await press("vendor-compare");
    expect(mockPush).toHaveBeenLastCalledWith(chooseVendorHref(OWN_WEDDING.id, PHOTOGRAPHY_WORK));
  });

  it("says no only on the second press, with why if they like", async () => {
    const after = [answeredBy(LUMEN, "declined"), SLOW_LIGHT, OLD_LENS];
    const { sent } = await show({ options: PHOTOGRAPHERS, after });
    await answer(LUMEN, "vendor-decline");
    expect(await screen.findByText("Say no to Lumen and Lace?")).toBeOnTheScreen();
    expect(screen.getByText(/^They leave your list, and any price of theirs/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press("vendor-decline-sheet-confirm");
    expect(await screen.findByText("You said no to Lumen and Lace.")).toBeOnTheScreen();
    expect(sent[0]?.body).toEqual({ decision: "declined", comment: null });
    await waitFor(() => expect(screen.queryByTestId(`vendor-card-${LUMEN.id}`)).toBeNull());
  });

  it("sends why with it where they wrote it", async () => {
    const { sent } = await show();
    await answer(LUMEN, "vendor-decline");
    await fireEvent.changeText(await screen.findByTestId("vendor-decline-why"), " Too loud ");
    await press("vendor-decline-sheet-confirm");
    await waitFor(() =>
      expect(sent[0]?.body).toEqual({ decision: "declined", comment: "Too loud" }),
    );
  });

  it.each([
    ["the other was first", failure("conflict", 409, "Kabir has chosen already"), /already$/],
    ["it was lost", failure("internal", 500), /^Your answer didn’t reach us\. Try again\.$/],
  ])("says why an answer did not count, when %s", async (_what, refusal, words) => {
    await show({ extra: { [`POST ${ownPath(LUMEN)}/decision`]: () => refusal } });
    await answer(LUMEN, "vendor-shortlist");
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByText("Lumen and Lace")).toBeOnTheScreen();
  });

  it("chooses one of several from its card", async () => {
    const { sent } = await show();
    await press(`choose-${LUMEN.id}`);
    await press(`choose-sheet-${LUMEN.id}-confirm`);
    await waitFor(() => expect(sent.map(({ path }) => path)).toEqual([LUMEN_DECISION]));
  });

  it("shows another work from its chip, which says where it stands, with whom they chose for it", async () => {
    await show();
    expect(
      await screen.findByRole("button", { name: "Photography, 3 to choose from" }),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Décor, chosen" })).toBeOnTheScreen();
    await press(`vendor-chip-${DECOR.id}`);
    expect(await screen.findByTestId("vendor-chosen")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "One settled, one to choose" })).toBeOnTheScreen();
    expect(screen.getByText("AMPM works with every vendor for you. You only choose.")).toBeTruthy();
    expect(screen.getByText("We’re booking them")).toBeOnTheScreen();
    await press("vendor-chosen-open");
    expect(mockPush).toHaveBeenLastCalledWith(familyVendorHref(OWN_WEDDING.id, MARIGOLD.id));
  });

  it("chooses the only one there is, once they are sure", async () => {
    const { sent } = await show({ options: [LUMEN], prices: [LUMEN_PRICE] });
    await screen.findByTestId(`vendor-card-${LUMEN.id}`);
    for (const testID of ["vendor-shortlist", "vendor-compare", "vendors-none"])
      expect(screen.queryByTestId(testID)).toBeNull();
    await press(`choose-${LUMEN.id}`);
    expect(await screen.findByText("Choose Lumen and Lace?")).toBeOnTheScreen();
    await press(`choose-sheet-${LUMEN.id}-confirm`);
    expect(
      await screen.findByText("You chose Lumen and Lace. We’ll take it from here."),
    ).toBeOnTheScreen();
    expect(sent).toEqual([{ path: LUMEN_DECISION, body: { decision: "approved" } }]);
  });

  it("says AMPM looks again, and what they told us was missing", async () => {
    await show({ options: [answeredBy(LUMEN, "declined", "Somebody quieter")], prices: [] });
    expect(await screen.findByTestId("vendors-looking")).toBeOnTheScreen();
    expect(screen.getByText(/^You said no to Lumen and Lace\./)).toBeOnTheScreen();
    expect(screen.getByText("What you told us: “Somebody quieter”")).toBeOnTheScreen();
  });
});

describe("who can't choose", () => {
  const BUTTONS = ["vendor-shortlist", "vendor-decline", `choose-${LUMEN.id}`];

  it("reads that somebody else does", async () => {
    await show({ options: onlyLooks });
    expect(await screen.findByText("Somebody else chooses")).toBeOnTheScreen();
    for (const testID of BUTTONS) expect(screen.queryByTestId(testID)).toBeNull();
  });

  it("reads what the page is for, in a demo's sample wedding", async () => {
    await show({ me: onWedding(ME_DEMO), options: onlyLooks, prices: [] });
    expect(await screen.findByText("Here you’d choose")).toBeOnTheScreen();
    for (const testID of BUTTONS) expect(screen.queryByTestId(testID)).toBeNull();
  });

  it("reads that their wedding is on hold, and nothing of who else chooses", async () => {
    await show({
      options: onlyLooks,
      weddings: [{ ...OWN_WEDDING, status: "on_hold", holdMessage: null }],
    });
    expect(await screen.findByText("Your wedding is on hold")).toBeOnTheScreen();
    expect(await screen.findByTestId(`vendor-card-${LUMEN.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("vendors-others")).toBeNull();
  });
});

describe("before there is anything to choose", () => {
  it("says what comes here", async () => {
    await show({ options: [], prices: [] });
    expect(await screen.findByTestId("vendors-empty")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Your vendors" })).toBeOnTheScreen();
  });

  it("offers another try when they don't load", async () => {
    let isDown = true;
    const working = familyVendorsApi();
    const fetchVendors: typeof fetch = (input, init) =>
      isDown && String(input).endsWith(VENDORS_PATH)
        ? Promise.resolve(failure("internal", 500))
        : working.fetch(input, init);
    await renderWithApi(
      <WeddingScreen weddingId={OWN_WEDDING.id} section="vendors" />,
      fetchVendors,
    );
    const again = await screen.findByRole("button", { name: /try again/i });
    isDown = false;
    await fireEvent.press(again);
    expect(await screen.findByText("Lumen and Lace")).toBeOnTheScreen();
  });
});
