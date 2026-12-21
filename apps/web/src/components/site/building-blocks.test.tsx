import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ButtonLink } from "./button-link";
import { Chip } from "./chip";
import { GlowOrbs } from "./glow-orbs";
import { PhotoPlaceholder } from "./photo-placeholder";
import { ArchImage } from "./arch-image";
import { SectionHeading } from "./section-heading";

/** The DOM building blocks every page reuses, rendered as the server sends them. */
describe("site building blocks", () => {
  it("ButtonLink is a link styled as the kit's button, gold for primary", () => {
    const html = renderToStaticMarkup(
      <ButtonLink href="/contact?type=demo" size="lg">
        Request a demo
      </ButtonLink>,
    );
    expect(html).toMatch(/^<a [^>]*href="\/contact\?type=demo"/);
    expect(html).toContain("bg-brand");
    expect(html).toContain("rounded-full");
    expect(html).toContain("text-brand-ink");
    expect(html).toContain(">Request a demo</span>");
  });

  it("ButtonLink secondary is an outline", () => {
    const html = renderToStaticMarkup(
      <ButtonLink href="/destinations" variant="secondary">
        Explore destinations
      </ButtonLink>,
    );
    expect(html).toContain("border-strong");
    expect(html).not.toContain("bg-brand");
  });

  it("SectionHeading puts the emphasised words in gold", () => {
    const html = renderToStaticMarkup(
      <SectionHeading as="h1" emphasis="end to end.">
        Weddings, planned
      </SectionHeading>,
    );
    expect(html).toMatch(/^<h1 [^>]*class="[^"]*font-display/);
    expect(html).toContain('Weddings, planned <span class="text-brand">end to end.</span>');
  });

  it("PhotoPlaceholder draws the place and names it, or is decoration", () => {
    const named = renderToStaticMarkup(<PhotoPlaceholder scene="lake" place="Udaipur" />);
    expect(named).toContain('alt="Illustration of Udaipur"');
    expect(named).toContain('src="/art/lake.svg"');
    expect(renderToStaticMarkup(<PhotoPlaceholder scene="sangeet" />)).toContain('alt=""');
  });

  it("ArchImage cuts the drawing to the arch, with the edge outside it", () => {
    const html = renderToStaticMarkup(
      <ArchImage name="mehendi" width={236} height={280} edge="pearl" label="Mehendi" />,
    );
    expect(html).toContain('role="img" aria-label="Mehendi"');
    expect(html).toContain('viewBox="0 0 236 280"');
    // The edge runs up both sides and over the point: 3 in from each side, and down to the floor.
    expect(html).toMatch(/<image href="\/art\/mehendi.svg" width="230" height="277"/);
    const clip = /<clipPath id="([^"]+)"/.exec(html)?.[1];
    expect(html).toContain(`clip-path="url(#${clip})"`);
    expect(renderToStaticMarkup(<ArchImage name="lake" width={58} height={66} />)).toContain(
      'aria-hidden="true"',
    );
  });

  it("GlowOrbs is hidden decoration with the page's four orbs", () => {
    const html = renderToStaticMarkup(<GlowOrbs />);
    expect(html).toMatch(/^<div aria-hidden="true" class="[^"]*pointer-events-none/);
    expect(html.match(/bg-glow-(gold|peacock)/g)).toHaveLength(4);
    expect(renderToStaticMarkup(<GlowOrbs variant="card" />).match(/bg-glow-gold/g)).toHaveLength(
      1,
    );
  });

  it("Chip always carries its word, with an optional icon", () => {
    const html = renderToStaticMarkup(<Chip tone="success">Verified 2 Nov</Chip>);
    expect(html).toContain("Verified 2 Nov");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("bg-highlight-deep");
  });
});
