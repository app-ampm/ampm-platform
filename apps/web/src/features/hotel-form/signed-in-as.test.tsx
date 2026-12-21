import { renderToStaticMarkup } from "react-dom/server";

import { describe, expect, it } from "vitest";

import { DRAFT } from "./draft.test-fixtures";
import { HotelFormSiteContext } from "./hotel-form-provider";
import { signedInSite } from "./screen.test-utils";
import { SignedInAs } from "./signed-in-as";

/* The end of the form's bar: who is filling the form in, once they have signed in. */

const words = (html: string) => html.replace(/<[^>]+>/g, "");

describe("who is signed in, in the form's bar", () => {
  it("names the person, with their initials for the eye only", () => {
    const html = renderToStaticMarkup(
      <HotelFormSiteContext.Provider value={signedInSite(DRAFT)}>
        <SignedInAs />
      </HotelFormSiteContext.Provider>,
    );
    expect(words(html)).toBe("Signed in as Asha RaoAR");
    expect(html).toMatch(/<span aria-hidden="true"[^>]*>AR<\/span>/);
  });

  it("shows nothing before the code, nor without the form's layout", () => {
    const site = signedInSite(DRAFT);
    const state = { ...site.flow.state, phase: { kind: "welcome" as const } };
    const html = renderToStaticMarkup(
      <HotelFormSiteContext.Provider value={{ ...site, flow: { ...site.flow, state } }}>
        <SignedInAs />
      </HotelFormSiteContext.Provider>,
    );
    expect(html).toBe("");
    expect(renderToStaticMarkup(<SignedInAs />)).toBe("");
  });
});
