import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AccessHelpPage, { metadata } from "./page";

describe("AUTH-04 access help page (D-230)", () => {
  it("says no account is made here and keeps the page out of search", () => {
    const page = renderToStaticMarkup(<AccessHelpPage />);
    expect(page).toMatch(/<h1 [^>]*>Can’t sign in\? We’ll help\.<\/h1>/);
    expect(page).toContain("this form does not create one");
    expect(page).toMatch(/href="http:\/\/localhost:8082\/sign-in"[^>]*>Back to sign in<\/a>/);
    expect(metadata.robots).toEqual({ index: false });
  });
});
