import { mergeItemFixture, mergeVenueFixture } from "./merge-review.test-utils";
import { warningTexts } from "./merge-warnings.format";

describe("warningTexts", () => {
  it("names each warning's line, and leaves one about the whole form as it is", () => {
    const venue = mergeVenueFixture();
    const description = mergeItemFixture({
      key: "field:descriptionClient",
      field: "descriptionClient",
    });
    const texts = warningTexts({
      items: [description, venue],
      warnings: [
        { code: "contact_details", message: "Holds contact details", itemKey: description.key },
        { code: "contact_details", message: "Holds contact details", itemKey: venue.key },
        { code: "fact_sheet_age", message: "The fact sheet is 14 months old", itemKey: null },
      ],
    });
    expect(texts).toEqual([
      "Client description: Holds contact details",
      "Sunset Lawn: Holds contact details",
      "The fact sheet is 14 months old",
    ]);
  });
});
