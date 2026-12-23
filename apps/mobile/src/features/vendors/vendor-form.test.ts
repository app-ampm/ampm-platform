import {
  checkVendor,
  draftFromVendor,
  offeredCategories,
  placeRefusals,
  vendorChanges,
  withOther,
  withPrimary,
} from "./vendor-form";
import {
  CATEGORY_LIST,
  CATERING_ID,
  FILM_ID,
  FIREWORKS_ID,
  vendorFixture,
} from "./vendors.test-utils";

const saved = draftFromVendor(vendorFixture());
const blank = draftFromVendor(null);

describe("the vendor form", () => {
  it("needs a name and what they do first, and nothing else", () => {
    expect(checkVendor(blank)).toEqual({
      name: "Give their name",
      primaryCategoryId: "Choose what they do first",
    });
    expect(checkVendor({ ...blank, name: "Henna", primaryCategoryId: CATERING_ID })).toEqual({});
  });

  it("sends the changed fields alone, an emptied one as nothing", () => {
    expect(vendorChanges(saved, saved)).toEqual({});
    expect(vendorChanges({ ...saved, baseCity: " ", instagramHandle: "@newname" }, saved)).toEqual({
      baseCity: null,
      instagramHandle: "newname",
    });
  });

  it("never has what they do first among the rest", () => {
    expect(withPrimary(saved, FILM_ID)).toEqual({
      primaryCategoryId: FILM_ID,
      otherCategoryIds: [],
    });
    expect(withOther(saved, CATERING_ID).otherCategoryIds).toEqual([FILM_ID, CATERING_ID]);
    expect(withOther(saved, FILM_ID).otherCategoryIds).toEqual([]);
  });

  it("offers a retired kind of work only to a vendor who had it", () => {
    const ids = (draft: typeof saved) =>
      offeredCategories(CATEGORY_LIST, draft).map(({ id }) => id);
    expect(ids(saved)).not.toContain(FIREWORKS_ID);
    expect(ids({ ...saved, otherCategoryIds: [FIREWORKS_ID] })).toContain(FIREWORKS_ID);
  });

  it("puts a refusal under the field its path begins with, and drops one that names none", () => {
    expect(
      placeRefusals([
        { path: "otherCategoryIds.0", message: "Retired" },
        { path: "elsewhere", message: "Lost" },
      ]),
    ).toEqual({ otherCategoryIds: "Retired" });
  });
});
