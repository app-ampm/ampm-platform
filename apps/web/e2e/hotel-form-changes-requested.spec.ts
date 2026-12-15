import { expect, test } from "./support/fixtures";
import {
  answerWhatSubmitNeeds,
  declare,
  expectAccessibleAtBothWidths,
  openReview,
  submit,
} from "./support/form-pages";
import { SITE_URL, freshMobile, requestChanges } from "./support/local-api";
import { signIn, type FormPerson } from "./support/sign-in";

/*
 * The hotel form sent back for changes end to end (HF-07, the hotel's side of Slice 8b's staff review):
 * a submit, AMPM's Hotel team asking for changes with a note, and the overview quoting that note under
 * its "AMPM asked for some changes" banner, with Review and submit open again. Checked with axe at a
 * phone's width and a desktop's. Synthetic answers and notes only.
 */

const asha: FormPerson = {
  fullName: "Asha Rao",
  designation: "Chief Engineer",
  mobile: freshMobile(),
};

const NOTE = "E2E: please add the room sizes and the banquet hall's capacity.";

test("HF-07: a request sent back for changes shows AMPM's note on the overview", async ({
  page,
  formLink,
}) => {
  await signIn(page, formLink.url, asha);
  await answerWhatSubmitNeeds(page, asha);
  await openReview(page);
  await declare(page, "Yes");
  await submit(page);
  await expect(page).toHaveURL(`${SITE_URL}/hotel-form/status`);

  await requestChanges(formLink.id, NOTE);
  await page.goto("/hotel-form/overview");
  await expect(page).toHaveURL(`${SITE_URL}/hotel-form/overview`);

  const banner = page.getByRole("region", { name: "AMPM asked for some changes" });
  await expect(banner).toBeVisible();
  await expect(banner.getByText("What AMPM asked you to change")).toBeVisible();
  await expect(banner.locator("#hf-changes-note")).toHaveText(NOTE);
  await expect(page.getByRole("link", { name: "Review and submit" })).toBeVisible();
  await expectAccessibleAtBothWidths(page);
});
