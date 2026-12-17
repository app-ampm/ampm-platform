import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AccessHelpPage, { metadata } from "./page";

describe("AUTH-04 access help page (D-230)", () => {
  it("says no account is made here and keeps the page out of search", () => {
    const page = renderToStaticMarkup(<AccessHelpPage />);
    expect(page).toContain("Can&#x27;t sign in?");
    expect(page).toContain("this form does not create one");
    expect(metadata.robots).toEqual({ index: false });
  });
});
