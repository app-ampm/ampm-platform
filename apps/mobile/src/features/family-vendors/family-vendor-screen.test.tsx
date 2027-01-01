import type { ClientVendorOption, ClientVendorProposal } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { familyVendorsHref } from "../own-weddings/own-wedding.format";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_DEMO } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingVendorScreen } from "../portal/wedding-vendor-screen";
import {
  answeredBy,
  familyVendorsApi,
  LUMEN,
  LUMEN_NEWER_PRICE,
  LUMEN_PRICE,
  MARIGOLD,
  MARIGOLD_PRICE,
  OLD_LENS,
  ownPath,
  settledPrice,
  SLOW_LIGHT,
  type VendorsShown,
} from "./family-vendors.fixtures";

/* One vendor AMPM sent a family: its work, its price and what is said about it (CP-27, AC-08.2, AC-09.2, D-333). */

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const CHOSEN = answeredBy(LUMEN, "selected");

/** Opens one vendor as a message about it does: by its own id, without the wedding. */
async function show(option: ClientVendorOption, shown: VendorsShown = {}) {
  const api = familyVendorsApi({ options: [option], ...shown });
  await renderWithApi(<WeddingVendorScreen optionId={option.id} />, api.fetch);
  // The work and what is said are read once the vendor is there, so a test begins with them in place.
  await screen.findByTestId("vendor-gets");
  await waitFor(() => expect(screen.queryAllByTestId(/-loading$/)).toHaveLength(0));
  return api;
}
const priced = (over: Partial<ClientVendorProposal>) => ({ prices: [{ ...LUMEN_PRICE, ...over }] });
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const PRICES = `GET /projects/weddings/${OWN_WEDDING.id}/vendor-proposals`;
const decision = `/approvals/${LUMEN_PRICE.approval.id}/decision`;

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
  mockReplace.mockClear();
});

describe("who they are and what they cost", () => {
  it.each([390, 1280])("is said on one page, at %i wide", async (width) => {
    mockWindow.width = width;
    await show(LUMEN);
    expect(await screen.findByRole("header", { name: "Lumen and Lace" })).toBeOnTheScreen();
    for (const text of [
      "Photography, the whole wedding. Our pick for you.",
      "Quiet photographs in daylight.",
      "Two photographers for every function.",
      "From Jaipur. They cover: Rajasthan.",
      "₹4,50,000",
      "The wedding in photographs",
      "An album",
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    expect(screen.getByText(/^By 29.December$/)).toBeOnTheScreen();
  });

  it("shows their work, with the pictures and film they may see", async () => {
    const picture = {
      id: LUMEN.id,
      kind: "image",
      caption: "A quiet moment",
      purpose: null,
      subjectId: null,
      thumbnailUrl: "https://files.test/1-small.jpg",
      mediumUrl: "https://files.test/1-medium.jpg",
      webUrl: "https://files.test/1.jpg",
    };
    await show(LUMEN, {
      extra: {
        [`GET ${ownPath(LUMEN)}/work`]: () =>
          jsonResponse({ data: { gallery: [picture], videos: [] } }),
      },
    });
    expect(await screen.findByLabelText(/A quiet moment/)).toBeOnTheScreen();
  });

  it("says nothing of work that isn't there, or of a price before there is one", async () => {
    await show(SLOW_LIGHT, { prices: [] });
    expect(
      await screen.findByText("We’ll ask you about the price once we have it."),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-work")).toBeNull();
    expect(screen.queryByTestId("vendor-price-amount")).toBeNull();
  });

  it("says whom to ring only where AMPM shares it with them", async () => {
    await show(CHOSEN);
    expect(screen.queryByTestId("vendor-ring")).toBeNull();
    await screen.unmount();
    const contact = { contactName: "Booking desk", phone: "+911234567041", email: null };
    await show({ ...CHOSEN, contact });
    const ring = within(screen.getByTestId("vendor-ring"));
    expect(ring.getByText("Who to ring")).toBeOnTheScreen();
    expect(ring.getByText("Booking desk")).toBeOnTheScreen();
    expect(ring.getByLabelText("Call Booking desk")).toBeOnTheScreen();
  });

  it("opens the file AMPM put with the price", async () => {
    const link = `/projects/weddings/${OWN_WEDDING.id}/vendor-proposals/${LUMEN_PRICE.id}/file/link`;
    const { sent } = await show(LUMEN, priced({ hasFile: true }));
    await press("vendor-price-file-1");
    expect(sent.map(({ path }) => path)).toEqual([link]);
  });
});

describe("answering its price", () => {
  it("chooses them at it, on the second press", async () => {
    const { sent } = await show(LUMEN, { after: [CHOSEN] });
    await fireEvent.press(await screen.findByText("Choose Lumen and Lace"));
    expect(await screen.findByText("Choose Lumen and Lace?")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press(`choose-sheet-${LUMEN.id}-confirm`);
    expect(await screen.findByText(/^You chose Lumen and Lace\. We’ll/)).toBeOnTheScreen();
    expect(sent).toEqual([{ path: decision, body: { decision: "approved" } }]);
  });

  // The question names an amount: it must never turn into a question about another one under their thumb.
  it("closes the question when a newer price takes the place of the one it asks about", async () => {
    let prices = [LUMEN_PRICE];
    const { sent } = await show(CHOSEN, {
      extra: {
        [PRICES]: () => jsonResponse({ data: { items: prices } }),
        [`POST ${decision}`]: () => {
          prices = [LUMEN_NEWER_PRICE, { ...LUMEN_PRICE, standing: "replaced" }];
          return failure("conflict", 409);
        },
      },
    });
    await fireEvent.press(await screen.findByText("Yes to this price"));
    expect(await screen.findByText("Say yes to ₹4,50,000?")).toBeOnTheScreen();
    await press(`choose-sheet-${LUMEN.id}-confirm`);
    expect(await screen.findByText("₹4,00,000")).toBeOnTheScreen();
    expect(screen.queryByTestId(`choose-sheet-${LUMEN.id}`)).toBeNull();
    expect(sent).toHaveLength(1);
    await fireEvent.press(await screen.findByText("Yes to this price"));
    expect(await screen.findByText("Say yes to ₹4,00,000?")).toBeOnTheScreen();
  });

  it("asks for changes in their own words", async () => {
    const { sent } = await show(LUMEN);
    await press("vendor-price-changes");
    expect(
      await screen.findByText(/^We’ll go back to them and send you a new price\./),
    ).toBeOnTheScreen();
    await type("vendor-price-changes-note", "Without the album");
    await press("vendor-price-changes-sheet-confirm");
    expect(
      await screen.findByText("We have it. We’ll come back to you with a new price."),
    ).toBeOnTheScreen();
    expect(sent).toEqual([
      { path: decision, body: { decision: "revision_requested", comment: "Without the album" } },
    ]);
  });

  it("turns the vendor down with a no, while they haven't chosen it", async () => {
    const { sent } = await show(LUMEN);
    await press("vendor-price-decline");
    expect(await screen.findByText("Say no to Lumen and Lace?")).toBeOnTheScreen();
    await press("vendor-price-decline-sheet-confirm");
    expect(await screen.findByText("You said no to Lumen and Lace.")).toBeOnTheScreen();
    expect(sent).toEqual([
      { path: `${ownPath(LUMEN)}/decision`, body: { decision: "declined", comment: null } },
    ]);
  });

  it("refuses only the price of one they have chosen, and says why", async () => {
    const { sent } = await show(CHOSEN);
    expect(await screen.findByText("Yes to this price")).toBeOnTheScreen();
    await press("vendor-price-decline");
    expect(await screen.findByText("Say no to this price?")).toBeOnTheScreen();
    await press("vendor-price-decline-sheet-confirm");
    expect(await screen.findByText("Tell us why, in a few words.")).toBeOnTheScreen();
    await type("vendor-price-decline-why", "Too much");
    await press("vendor-price-decline-sheet-confirm");
    expect(
      await screen.findByText("You said no to the price. We’ll talk it over with you."),
    ).toBeOnTheScreen();
    expect(sent).toEqual([{ path: decision, body: { decision: "rejected", comment: "Too much" } }]);
  });

  it("only asks for a new one, or says no, once it has ended", async () => {
    await show(LUMEN, priced({ validUntil: "2026-12-21" }));
    expect(await screen.findByText("This price has ended")).toBeOnTheScreen();
    expect(screen.getByText(/^It can’t be agreed any more\./)).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-price-accept")).toBeNull();
    expect(screen.getByTestId("vendor-price-changes")).toBeOnTheScreen();
    expect(screen.getByTestId("vendor-decline")).toBeOnTheScreen();
  });

  it("takes no answer from somebody who can't give one", async () => {
    const approval = { ...LUMEN_PRICE.approval, canDecide: false, approvers: [] };
    await show({ ...LUMEN, canDecide: false }, priced({ approval }));
    expect(await screen.findByTestId("vendor-price-others-turn")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-price-accept")).toBeNull();
  });

  it("takes none while their wedding is on hold", async () => {
    const held = { ...OWN_WEDDING, status: "on_hold", holdMessage: null } as const;
    await show({ ...LUMEN, canDecide: false }, { weddings: [held] });
    expect(await screen.findByText("Your wedding is on hold")).toBeOnTheScreen();
    expect(screen.getByText("₹4,50,000")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-price-accept")).toBeNull();
    expect(
      await screen.findByText("You can write here again once your wedding is under way."),
    ).toBeOnTheScreen();
  });
});

describe("before there is a price", () => {
  it("can be chosen, kept for later or turned down", async () => {
    const { sent } = await show(SLOW_LIGHT, {
      prices: [],
      after: [answeredBy(SLOW_LIGHT, "shortlisted")],
    });
    await screen.findByTestId(`choose-${SLOW_LIGHT.id}`);
    expect(screen.getByTestId("vendor-decline")).toBeOnTheScreen();
    await press("vendor-shortlist");
    expect(
      await screen.findByText(/^You put them on your shortlist on 21.December\.$/),
    ).toBeOnTheScreen();
    expect(sent).toHaveLength(1);
    expect(screen.queryByTestId("vendor-shortlist")).toBeNull();
  });

  it("says who else they chose for the same work", async () => {
    const other = answeredBy(OLD_LENS, "selected");
    await show(SLOW_LIGHT, { options: [SLOW_LIGHT, other], prices: [] });
    expect(await screen.findByText("You chose Old Lens for this")).toBeOnTheScreen();
  });
});

describe("what became of it", () => {
  it("keeps the price they agreed, and the ones before it with their words", async () => {
    const earlier = settledPrice(LUMEN_PRICE, "changes_asked", "With an album");
    const agreed = settledPrice({ ...LUMEN_PRICE, id: MARIGOLD_PRICE.id }, "accepted");
    await show(CHOSEN, { prices: [{ ...agreed, versionNumber: 2 }, earlier] });
    expect(await screen.findByText(/^Agreed on 21.December\.$/)).toBeOnTheScreen();
    expect(screen.getByText("Earlier prices")).toBeOnTheScreen();
    expect(screen.getByText(/^You asked for changes on 21.December\.$/)).toBeOnTheScreen();
    expect(screen.getByText("“With an album”")).toBeOnTheScreen();
    expect(screen.getByText(/^You chose them on 21.December\.$/)).toBeOnTheScreen();
  });

  it("only reads once they said no, with why", async () => {
    await show(answeredBy(LUMEN, "declined", "Too loud"), { prices: [] });
    expect(await screen.findByText(/“Too loud”$/)).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-price")).toBeNull();
    expect(
      await screen.findByText("You said no to them, so this is only here to read."),
    ).toBeOnTheScreen();
  });
});

describe("what is said about them", () => {
  const COMMENT = {
    id: "018f0000-0000-7000-8000-0000000d0071",
    body: "They bring a second camera.",
    author: { name: "Vinay Rao", side: "ampm" },
    createdAt: "2026-12-21T06:30:00.000Z",
  };
  const comments = `GET ${ownPath(LUMEN)}/comments`;
  const post = `POST ${ownPath(LUMEN)}/comments`;

  it("reads what AMPM wrote, and writes back", async () => {
    const mine = {
      ...COMMENT,
      id: LUMEN.id,
      body: "Good",
      author: { name: "Ananya", side: "client" },
    };
    const { sent } = await show(LUMEN, {
      extra: {
        [comments]: () => jsonResponse({ data: { items: [COMMENT], nextCursor: null } }),
        [post]: () => jsonResponse({ data: mine }),
      },
    });
    expect(await screen.findByText("They bring a second camera.")).toBeOnTheScreen();
    const field = `vendor-talk-${LUMEN.id}-write`;
    await type(`${field}-field`, "Good");
    await press(`${field}-send`);
    expect(sent).toEqual([{ path: `${ownPath(LUMEN)}/comments`, body: { body: "Good" } }]);
    expect(await screen.findByTestId(`${field}-field`)).toHaveDisplayValue("");
  });

  it("has nobody to answer in a demo's sample wedding, so it isn't there", async () => {
    await show({ ...LUMEN, canDecide: false }, { me: onWedding(ME_DEMO), prices: [] });
    expect(await screen.findByText("Here you’d choose")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-talk")).toBeNull();
  });
});

it("reads the same for one that is gone and one of another wedding", async () => {
  const { fetch } = familyVendorsApi({ options: [MARIGOLD] });
  await renderWithApi(<WeddingVendorScreen optionId={LUMEN.id} />, fetch);
  expect(await screen.findByText("This isn’t on your wedding")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "See your vendors" }));
  expect(mockReplace).toHaveBeenCalledWith(familyVendorsHref(OWN_WEDDING.id));
});
