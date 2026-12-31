import type { MeResponse, VendorWorkSummary } from "@ampm/core";

import { setToday } from "../../test/clock";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { papersToLookAt } from "./vendor-papers";
import { VendorsListScreen } from "./vendors-list-screen";
import {
  COPPER_ID,
  copperListed,
  failure,
  FRAMES_ID,
  framesListed,
  ok,
  PHOTOGRAPHY_ID,
  renderWithApi,
  TODAY,
  VENDORS,
  vendorsApi,
  weddingsMe,
  type WeddingsApi,
} from "./vendors.test-utils";

/* The vendors as the team reads them (AVendorList): chips over one table, and whose papers need a look first on a phone. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const WORK = "/vendors-admin/work";

const jobFor = (
  vendorId: string,
  contract: "none" | "unsigned" | "signed",
  date = "2027-02-12",
): VendorWorkSummary => ({
  vendorId,
  weddings: 11,
  next: { wedding: { id: COPPER_ID, name: "Ananya & Kabir" }, date, contract },
});
const UNSIGNED = {
  [WORK]: () =>
    ok({
      items: [jobFor(FRAMES_ID, "unsigned"), { vendorId: COPPER_ID, weddings: 0, next: null }],
    }),
};

/** What the list last asked for. */
const lastAsked = ({ sent }: WeddingsApi): string =>
  sent
    .filter(({ path }) => path === VENDORS)
    .at(-1)
    ?.query.toString() ?? "";

async function open(me: MeResponse, routes: Parameters<typeof vendorsApi>[1] = UNSIGNED) {
  const api = vendorsApi(me, routes);
  await renderWithApi(
    <InNewLook me={me} window={mockWindow.width < 768 ? "phone" : "desktop"}>
      <VendorsListScreen />
    </InNewLook>,
    api.fetch,
  );
  return api;
}

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const pick = async (picker: string, option: string): Promise<void> => {
  await press(picker);
  await press(`${picker}-option-${option}`);
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("at a desk", () => {
  it("is a table with their next job, its contract and where AMPM stands, and opens a vendor", async () => {
    await open(weddingsMe(["VC"]));
    const table = within(await screen.findByTestId("vendors-table"));
    for (const words of ["12 Feb", "Not signed", "First choice", "Rated 5 of 5", "New to us"]) {
      expect(await table.findByText(words)).toBeOnTheScreen();
    }
    // What each does and where is in columns of its own.
    expect(table.getByText("Photography, Videography")).toBeOnTheScreen();
    expect(table.getByText("Udaipur")).toBeOnTheScreen();
    await fireEvent.press(table.getByLabelText(/^Monsoon Frames/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/vendors/[vendorId]",
      params: { vendorId: FRAMES_ID },
    });
  });

  it("is narrowed by what they do and where AMPM stands with them", async () => {
    const api = await open(weddingsMe(["VC"]));
    await screen.findByTestId("vendors-table");
    expect(await screen.findByTestId("vendors-category-photography")).toBeOnTheScreen();
    // Nobody of the list does it, so it is not offered.
    expect(screen.queryByTestId("vendors-category-catering")).toBeNull();
    await press("vendors-category-photography");
    await pick("vendors-filter-status", "preferred");
    expect(lastAsked(api)).toContain("status=preferred");
    expect(lastAsked(api)).toContain(`categoryId=${PHOTOGRAPHY_ID}`);
  });

  it("offers no days to someone who may not read them, and no picking to someone who may not change", async () => {
    await open(weddingsMe(["SM"]));
    await screen.findByTestId("vendors-table");
    expect(screen.queryByTestId("vendors-filter-days")).toBeNull();
    expect(screen.queryByTestId("vendors-pick")).toBeNull();
    expect(screen.queryByTestId("vendors-add")).toBeNull();
  });

  it("picks several, a row at a time, to change where AMPM stands with them", async () => {
    await open(weddingsMe(["VC"]));
    await press("vendors-pick");
    await fireEvent.press(await screen.findByLabelText(/^Pick\. Copper Pot/));
    expect(await screen.findByLabelText(/^Picked\. Copper Pot/)).toBeOnTheScreen();
    expect(screen.getByTestId("vendors-bulk-count")).toHaveTextContent("1 picked");
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe("on a phone", () => {
  beforeEach(() => {
    mockWindow.width = 390;
  });

  const FRAMES_ROW = /^Monsoon Frames/;

  it("puts first whose contract for the next wedding is not signed, then everyone else", async () => {
    await open(weddingsMe(["VC"]));
    const papers = within(await screen.findByTestId("vendors-papers"));
    expect(papers.getByText("Not signed")).toBeOnTheScreen();
    expect(papers.getByText("12 Feb")).toBeOnTheScreen();
    expect(papers.queryByLabelText(/^Copper Pot/)).toBeNull();
    expect(screen.getByRole("header", { name: "Everyone else" })).toBeOnTheScreen();
    expect(screen.getAllByLabelText(FRAMES_ROW)).toHaveLength(1);
  });

  it("is one list once it is narrowed, or while vendors are being picked", async () => {
    await open(weddingsMe(["VC"]));
    await screen.findByTestId("vendors-papers");
    await press("vendors-pick");
    expect(screen.queryByTestId("vendors-papers")).toBeNull();
    await press("vendors-pick");
    expect(await screen.findByTestId("vendors-papers")).toBeOnTheScreen();
    await press("vendors-category-photography");
    expect(screen.queryByTestId("vendors-papers")).toBeNull();
    expect(screen.getByLabelText(FRAMES_ROW)).toBeOnTheScreen();
  });

  it("still lists them when what they do for AMPM could not be read", async () => {
    const api = await open(weddingsMe(["VC"]), { [WORK]: () => failure("internal", 500) });
    await waitFor(() => expect(api.sent.some(({ path }) => path === WORK)).toBe(true));
    expect(await screen.findByLabelText(FRAMES_ROW)).toBeOnTheScreen();
    expect(screen.queryByTestId("vendors-papers")).toBeNull();
  });

  it("asks nothing about their work for someone who reads only their own weddings", async () => {
    const api = await open(weddingsMe(["PM"]));
    expect(await screen.findByLabelText(FRAMES_ROW)).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path === WORK)).toBe(false);
    // Nor is there an empty place for it.
    expect(screen.queryByText("With us")).toBeNull();
    expect(screen.queryByText("Next job")).toBeNull();
  });
});

describe("whose papers to look at", () => {
  const vendors = [framesListed, copperListed];
  const works = (...items: readonly VendorWorkSummary[]) =>
    new Map(items.map((work) => [work.vendorId, work]));

  it("is the soonest job first, whether the contract is unsigned or not there yet", () => {
    const work = works(jobFor(FRAMES_ID, "unsigned"), jobFor(COPPER_ID, "none", "2026-12-01"));
    expect(papersToLookAt(vendors, work).map(({ id }) => id)).toEqual([COPPER_ID, FRAMES_ID]);
  });

  it("is nobody whose contract is signed, who has no job ahead, or whose work is not known", () => {
    const work = works(jobFor(FRAMES_ID, "signed"), {
      vendorId: COPPER_ID,
      weddings: 2,
      next: null,
    });
    expect(papersToLookAt(vendors, work)).toEqual([]);
    expect(papersToLookAt(vendors, new Map())).toEqual([]);
  });
});
