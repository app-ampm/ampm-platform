import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AccessHelpPage, { metadata } from "./page";

describe("AUTH-04 access help page (D-230)", () => {
  const page = renderToStaticMarkup(<AccessHelpPage />);

  it("says no account is made here and keeps the page out of search", () => {
    expect(page).toMatch(/<h1 [^>]*>Can’t get in\?<\/h1>/);
    expect(page).toContain("this form does not open one");
    expect(metadata.robots).toEqual({ index: false });
  });

  it("stands alone like the sign-in screens, with the way back to them", () => {
    expect(page.match(/<main /g)).toHaveLength(1);
    expect(page).not.toMatch(/<header|<footer/);
    expect(page).toMatch(/href="http:\/\/localhost:8082\/sign-in"[^>]*><svg.*?<\/svg>Sign in<\/a>/);
    expect(page).toContain('aria-label="AMPMverse"');
  });
});
