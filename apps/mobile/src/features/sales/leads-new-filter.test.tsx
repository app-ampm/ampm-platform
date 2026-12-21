import type { LeadView } from "@ampm/core";

import { fireEvent, screen } from "../../test/render";
import { parseOnlyNew } from "./leads-filter";
import { LeadsListScreen } from "./leads-list-screen";
import { LEAD_ID, leadFixture, ok, renderWithApi, type FetchFn } from "./sales.test-utils";

const mockSetParams = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
    setParams: mockSetParams,
  }),
}));

/** Answers `/crm/leads`, recording the status each request asked for. */
function leadsFetch(items: LeadView[], asked: (string | null)[]): FetchFn {
  return (input) => {
    const url = new URL(String(input));
    asked.push(url.searchParams.get("status"));
    return Promise.resolve(ok({ items, nextCursor: null }));
  };
}

beforeEach(() => mockSetParams.mockClear());

describe("the New view (D-233)", () => {
  it("reads status=new from the address, and nothing else", () => {
    expect(parseOnlyNew("new")).toBe(true);
    expect(parseOnlyNew(["new", "closed"])).toBe(true);
    expect(parseOnlyNew("closed")).toBe(false);
    expect(parseOnlyNew(undefined)).toBe(false);
  });

  it("asks the API for New leads only, and Everyone turns it off", async () => {
    const asked: (string | null)[] = [];
    await renderWithApi(
      <LeadsListScreen onlyNew />,
      leadsFetch([leadFixture({ id: LEAD_ID, status: "new" })], asked),
    );
    const chip = await screen.findByTestId("leads-view-new");
    expect(chip.props.accessibilityState?.selected).toBe(true);
    expect(asked).toContain("new");
    await fireEvent.press(screen.getByTestId("leads-view-everyone"));
    expect(mockSetParams).toHaveBeenCalledWith({ status: undefined });
  });

  it("says every lead has been picked up when none is at New", async () => {
    await renderWithApi(<LeadsListScreen onlyNew />, leadsFetch([], []));
    expect(await screen.findByText("No new leads")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("leads-view-everyone"));
    expect(mockSetParams).toHaveBeenCalledWith({ status: undefined });
  });

  it("offers the New chip on a phone too, off until pressed", async () => {
    await renderWithApi(<LeadsListScreen />, leadsFetch([leadFixture({ id: LEAD_ID })], []));
    await screen.findByTestId(`lead-row-${LEAD_ID}`);
    const chip = screen.getByTestId("leads-view-new");
    expect(chip.props.accessibilityState?.selected).toBe(false);
    await fireEvent.press(chip);
    expect(mockSetParams).toHaveBeenCalledWith({ status: "new" });
  });
});
