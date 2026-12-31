import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { answered, KABIR } from "../approvals/approvals.fixtures";
import { familyVendorHref, familyVendorsHref } from "../own-weddings/own-wedding.format";
import { OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingVendorChoiceScreen } from "../portal/wedding-vendor-choice-screen";
import {
  answeredBy,
  familyVendorsApi,
  LUMEN,
  LUMEN_PRICE,
  OLD_LENS,
  ownPath,
  PHOTOGRAPHERS,
  PHOTOGRAPHY_WORK,
  SLOW_LIGHT,
  VENDORS_PATH,
  type VendorsShown,
} from "./family-vendors.fixtures";

/* Choosing for one kind of work, those sent for it side by side (CP-26, AC-08.1, AC-08.4, D-333). */

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

async function show(shown: VendorsShown = {}, workKey = PHOTOGRAPHY_WORK) {
  const api = familyVendorsApi({ options: PHOTOGRAPHERS, ...shown });
  await renderWithApi(<WeddingVendorChoiceScreen workKey={workKey} />, api.fetch);
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const cardOf = async ({ id }: { readonly id: string }) =>
  within(await screen.findByTestId(`compare-${id}`));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 1280;
  mockPush.mockClear();
  mockReplace.mockClear();
});

describe("those to choose from, side by side", () => {
  it("shows each with its price and what is in it, and AMPM's pick marked", async () => {
    await show();
    expect(
      await screen.findByRole("header", { name: "Choose who takes the photos" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("For the whole wedding")).toBeOnTheScreen();
    expect(screen.getByText(/^By 29.December$/)).toBeOnTheScreen();
    const pick = await cardOf(LUMEN);
    for (const text of ["Our pick", "₹4,50,000", "Two photographers", "An album"]) {
      expect(pick.getByText(text)).toBeOnTheScreen();
    }
    const other = await cardOf(SLOW_LIGHT);
    expect(other.queryByText("Our pick")).toBeNull();
    expect(other.getByText("We’ll ask you about the price once we have it.")).toBeOnTheScreen();
    await press(`compare-open-${SLOW_LIGHT.id}`);
    expect(mockPush).toHaveBeenCalledWith(familyVendorHref(OWN_WEDDING.id, SLOW_LIGHT.id));
  });

  it("asks the question in short on a phone", async () => {
    mockWindow.width = 390;
    await show();
    expect(await screen.findByRole("header", { name: "Choose one" })).toBeOnTheScreen();
    expect(screen.getByText(/^Photography, the whole wedding\. By 29.December$/)).toBeOnTheScreen();
  });

  it("compares the shortlist once it has two, with the way back to the others", async () => {
    await show({
      options: [answeredBy(LUMEN, "shortlisted"), SLOW_LIGHT, answeredBy(OLD_LENS, "shortlisted")],
    });
    await cardOf(OLD_LENS);
    expect(screen.queryByTestId(`compare-${SLOW_LIGHT.id}`)).toBeNull();
    // Both are on it, so neither says so.
    expect(screen.queryByText("On your shortlist")).toBeNull();
    await fireEvent.press(screen.getByText("Look at Slow Light Studio again"));
    await cardOf(SLOW_LIGHT);
    expect(screen.getAllByText("On your shortlist")).toHaveLength(2);
  });
});

describe("choosing", () => {
  it("says yes to the price where one waits, which chooses the vendor", async () => {
    const { sent } = await show();
    await press(`choose-${LUMEN.id}`);
    expect(
      await screen.findByText(/^That settles Lumen and Lace at ₹4,50,000, and we book them\./),
    ).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press(`choose-sheet-${LUMEN.id}-confirm`);
    expect(await screen.findByText(/^You chose Lumen and Lace\./)).toBeOnTheScreen();
    expect(sent).toEqual([
      { path: `/approvals/${LUMEN_PRICE.approval.id}/decision`, body: { decision: "approved" } },
    ]);
  });

  it("chooses one without a price, and shows who it is after", async () => {
    const after = [answeredBy(SLOW_LIGHT, "selected"), LUMEN, OLD_LENS];
    const { sent } = await show({ after });
    await press(`choose-${SLOW_LIGHT.id}`);
    expect(await screen.findByText(/^We’ll ask you about the price next\./)).toBeOnTheScreen();
    await press(`choose-sheet-${SLOW_LIGHT.id}-confirm`);
    expect(await screen.findByTestId("vendor-chosen")).toBeOnTheScreen();
    expect(sent).toEqual([
      { path: `${ownPath(SLOW_LIGHT)}/decision`, body: { decision: "selected" } },
    ]);
  });

  it("names whose yes is still needed where both must say it", async () => {
    const approval = { ...LUMEN_PRICE.approval, requiredDecisions: 2 };
    await show({ prices: [{ ...LUMEN_PRICE, approval }] });
    await press(`choose-${LUMEN.id}`);
    expect(await screen.findByText(/once Kabir says yes too\./)).toBeOnTheScreen();
    await press(`choose-sheet-${LUMEN.id}-confirm`);
    expect(await screen.findByText("You said yes. We’re waiting for Kabir.")).toBeOnTheScreen();
  });

  it("waits for the other once the reader has said yes", async () => {
    const approval = {
      ...LUMEN_PRICE.approval,
      requiredDecisions: 2,
      canDecide: false,
      answers: [answered({ approver: LUMEN_PRICE.approval.approvers[0] ?? KABIR })],
    };
    await show({ prices: [{ ...LUMEN_PRICE, approval }] });
    expect(await screen.findByTestId(`choose-held-${LUMEN.id}`)).toHaveTextContent(/Kabir/);
    expect(screen.queryByTestId(`choose-${LUMEN.id}`)).toBeNull();
    expect(screen.getByTestId(`choose-${SLOW_LIGHT.id}`)).toBeOnTheScreen();
  });

  it("can't be done at a price that has ended", async () => {
    await show({ prices: [{ ...LUMEN_PRICE, validUntil: "2026-12-21" }] });
    expect(await screen.findByTestId(`choose-held-${LUMEN.id}`)).toHaveTextContent(
      /^This price ended on 21.Dec\. Open their page to ask for a new one\.$/,
    );
  });
});

describe("when none of them feels right", () => {
  it("asks what is missing, and says no to those they were looking at", async () => {
    const after = PHOTOGRAPHERS.map((option) => answeredBy(option, "declined", "Quieter"));
    const { sent } = await show({ after });
    await press("vendors-none");
    expect(
      await screen.findByText(/^That says no to Lumen and Lace, Slow Light Studio and Old Lens\./),
    ).toBeOnTheScreen();
    await press("vendors-none-sheet-confirm");
    expect(await screen.findByText("Tell us what is missing, in a few words.")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await fireEvent.changeText(screen.getByTestId("vendors-none-missing"), " Quieter ");
    await press("vendors-none-sheet-confirm");
    expect(await screen.findByText("We have it. We’ll look again for you.")).toBeOnTheScreen();
    expect(sent).toEqual([
      {
        path: `${VENDORS_PATH}/none`,
        body: { optionIds: PHOTOGRAPHERS.map(({ id }) => id), comment: "Quieter" },
      },
    ]);
    expect(await screen.findByText("We’re looking again")).toBeOnTheScreen();
  });

  it("keeps what they wrote when it doesn't reach AMPM", async () => {
    await show({ extra: { [`POST ${VENDORS_PATH}/none`]: () => failure("internal", 500) } });
    await press("vendors-none");
    await fireEvent.changeText(await screen.findByTestId("vendors-none-missing"), "Quieter");
    await press("vendors-none-sheet-confirm");
    expect(await screen.findByText("Your answer didn’t reach us. Try again.")).toBeOnTheScreen();
    expect(screen.getByTestId("vendors-none-missing")).toHaveDisplayValue("Quieter");
  });

  it("isn't asked of somebody who can't choose", async () => {
    await show({ options: PHOTOGRAPHERS.map((option) => ({ ...option, canDecide: false })) });
    expect(await screen.findByTestId("vendors-others")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendors-none")).toBeNull();
    expect(screen.queryByTestId(`choose-${LUMEN.id}`)).toBeNull();
  });
});

it("says a work nobody was sent for isn't there, with the way to the others", async () => {
  await show({}, "not-a-work");
  expect(await screen.findByText("This isn’t on your wedding")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "See your vendors" }));
  expect(mockReplace).toHaveBeenCalledWith(familyVendorsHref(OWN_WEDDING.id));
});
