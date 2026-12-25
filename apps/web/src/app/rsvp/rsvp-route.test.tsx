import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import RsvpMissing, * as missing from "./[...missing]/page";
import * as coming from "./coming/page";
import * as household from "./household/page";
import RsvpError from "./error";
import RsvpLayout, { metadata } from "./layout";
import * as meals from "./meals/page";
import NotFound from "./not-found";
import RsvpPage, * as welcome from "./page";

const notFound = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  notFound,
}));

/* /rsvp as the server sends it (D-364, D-367): generic words, no index, and nothing of the wedding. */
describe("/rsvp routes", () => {
  it("render per request (D-046) under words a link’s preview may show", () => {
    for (const page of [welcome, household, coming, meals, missing])
      expect(page.dynamic).toBe("force-dynamic");
    expect(metadata.title).toBe("Wedding invitation");
    expect(metadata.robots).toEqual({ index: false, follow: false, noarchive: true });
    expect(metadata.referrer).toBe("no-referrer");
  });

  it("open in their own frame: the link is read in the browser, never on the server", () => {
    const html = renderToStaticMarkup(
      <RsvpLayout>
        <RsvpPage />
      </RsvpLayout>,
    );
    expect(html).toContain("Opening your invitation…");
    expect(html).toContain('id="main"');
    expect(html).not.toContain("<nav");
  });

  it("answer any other address under them with their own 404, and the way back", () => {
    RsvpMissing();
    expect(notFound).toHaveBeenCalled();
    const html = renderToStaticMarkup(<NotFound />);
    expect(html).toContain('href="/rsvp"');
    expect(html).toContain("That page isn’t here");
  });

  it("say what happened in their own words when one fails, and lead back to the invitation", () => {
    const secret = new Error("connect ECONNREFUSED 10.0.0.3:5432");
    const html = renderToStaticMarkup(<RsvpError error={secret} retry={() => undefined} />);
    expect(html).toContain("Something went wrong on our side");
    expect(html).toContain('href="/rsvp"');
    expect(html).not.toContain("ECONNREFUSED");
  });
});
