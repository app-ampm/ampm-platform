import {
  checkSupplier,
  draftFromSupplier,
  NO_SUPPLIER,
  SOMEONE_ELSE,
  supplierOf,
} from "./supplier-draft";

const HOTEL = "018f0000-0000-7000-8000-000000130001";
const OPTION = "018f0000-0000-7000-8000-000000130002";
const said = (faults: object) =>
  Object.fromEntries(Object.entries(faults).filter(([, fault]) => fault !== undefined));

describe("who a contract or an invoice is with", () => {
  it.each([
    ["a hotel", { hotelId: HOTEL, optionId: null, name: "Raj Niwas" }, { hotelId: HOTEL }],
    [
      "a vendor of the wedding's",
      { hotelId: null, optionId: OPTION, name: "Monsoon" },
      { optionId: OPTION },
    ],
    [
      "somebody by name",
      { hotelId: null, optionId: null, name: "Marigold Lane" },
      { optionId: SOMEONE_ELSE, vendorName: "Marigold Lane" },
    ],
  ])("opens on %s as it was written, and sends the same", (_who, supplier, draft) => {
    expect(draftFromSupplier(supplier)).toEqual({ ...NO_SUPPLIER, ...draft });
    const party = supplier.hotelId ? "hotel" : "vendor";
    const { name, ...by } = supplier;
    const sent = supplierOf(draftFromSupplier(supplier), party);
    if (by.hotelId) expect(sent).toEqual({ party, hotelId: HOTEL });
    else if (by.optionId) expect(sent).toEqual({ party, optionId: OPTION });
    else expect(sent).toEqual({ party, name });
  });

  it("asks for a hotel, or for one of the wedding's vendors when it has any", () => {
    expect(said(checkSupplier(NO_SUPPLIER, "hotel", false))).toEqual({
      hotelId: "Choose the hotel",
    });
    expect(said(checkSupplier(NO_SUPPLIER, "vendor", true))).toEqual({
      optionId: "Choose the vendor",
    });
    expect(said(checkSupplier({ ...NO_SUPPLIER, optionId: OPTION }, "vendor", true))).toEqual({});
  });

  it("asks for a name with nobody to choose from, and for somebody else", () => {
    const byName = { vendorName: "Say who the vendor is" };
    expect(said(checkSupplier(NO_SUPPLIER, "vendor", false))).toEqual(byName);
    const other = { ...NO_SUPPLIER, optionId: SOMEONE_ELSE };
    expect(said(checkSupplier({ ...other, vendorName: " " }, "vendor", true))).toEqual(byName);
    expect(said(checkSupplier({ ...other, vendorName: "Marigold" }, "vendor", true))).toEqual({});
  });
});
