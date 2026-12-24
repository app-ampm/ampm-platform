import {
  NO_VENDOR_FILTERS,
  vendorDaysError,
  vendorFilterCount,
  vendorsQuery,
  type VendorFilters,
} from "./vendor-filters";

const THREE_DAYS = { from: "2027-02-12", to: "2027-02-14" };
const filters = (some: Partial<VendorFilters>): VendorFilters => ({
  ...NO_VENDOR_FILTERS,
  ...some,
});

describe("the vendor filters", () => {
  it("asks for nothing while none is on", () => {
    expect(vendorsQuery(NO_VENDOR_FILTERS, "")).toEqual({});
    expect(vendorFilterCount(NO_VENDOR_FILTERS)).toBe(0);
  });

  it("asks for the search, the status and the days", () => {
    const on = filters({ status: "active", days: THREE_DAYS, onlyFree: true });
    expect(vendorsQuery(on, "udaipur")).toEqual({
      search: "udaipur",
      status: "active",
      ...THREE_DAYS,
      leaveOut: "taken",
    });
    expect(vendorFilterCount(on)).toBe(2);
  });

  it("leaves out days the server could not answer about, and who is free with them", () => {
    const half = filters({ days: { from: "2027-02-12" }, onlyFree: true });
    expect(vendorsQuery(half, "")).toEqual({});
    expect(vendorDaysError(half.days)).toBe("Give the last day too");
    expect(vendorDaysError({ from: "2027-01-01", to: "2027-03-01" })).toMatch(/31 days at most$/);
    expect(vendorDaysError(THREE_DAYS)).toBeUndefined();
    expect(vendorDaysError({})).toBeUndefined();
  });
});
