import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ArchImage } from "./arch-image";
import { Band } from "./band";
import { ButtonLink } from "./button-link";
import { Chip } from "./chip";
import { ClosingBand } from "./closing-band";
import { GlowOrbs } from "./glow-orbs";
import { PhotoPlaceholder } from "./photo-placeholder";
import { SectionHeading } from "./section-heading";
import { SectionIntro } from "./section-intro";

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

  it("ButtonLink puts its icon before the words, as decoration", () => {
    const html = renderToStaticMarkup(
      <ButtonLink href="https://wa.me/910000000000" variant="secondary" size="xl" icon="phone">
        Call us
      </ButtonLink>,
    );
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html.indexOf("<svg")).toBeLessThan(html.indexOf(">Call us</span>"));
    expect(html).toContain("min-h-14.5");
  });

  it("SectionHeading is the page's largest type as an h1, and takes focus only when asked", () => {
    const page = renderToStaticMarkup(<SectionHeading as="h1">Services</SectionHeading>);
    expect(page).toMatch(/^<h1 class="[^"]*font-display[^"]*xl:text-7xl[^"]*">Services<\/h1>$/);
    const band = renderToStaticMarkup(<SectionHeading id="plans">Plans</SectionHeading>);
    expect(band).toMatch(/^<h2 id="plans" class="[^"]*xl:text-6xl/);
    const focusable = renderToStaticMarkup(
      <SectionHeading as="h1" headingRef={{ current: null }}>
        Thank you
      </SectionHeading>,
    );
    expect(focusable).toContain('tabindex="-1"');
  });

  it("Band carries its colour's scope with its fill, and none on the page's own midnight", () => {
    const haldi = renderToStaticMarkup(
      <Band ground="haldi" labelledBy="heading">
        <h2 id="heading">Tell us</h2>
      </Band>,
    );
    expect(haldi).toMatch(/^<section aria-labelledby="heading" class="[^"]*on-haldi bg-surface/);
    expect(renderToStaticMarkup(<Band>Night</Band>)).not.toContain("bg-surface");
  });

  it("SectionIntro puts the link to the rest after what the heading opens", () => {
    const html = renderToStaticMarkup(
      <SectionIntro
        title="Where we plan"
        headingId="places"
        action={{ href: "/destinations", label: "All destinations" }}
      >
        <p>Udaipur</p>
      </SectionIntro>,
    );
    expect(html).toMatch(/<h2 id="places"[^>]*>Where we plan<\/h2>/);
    expect(html.indexOf("Udaipur")).toBeLessThan(html.indexOf(">All destinations</a>"));
  });

  it("ClosingBand asks for the demo or an enquiry, and promises no WhatsApp without a number", () => {
    const html = renderToStaticMarkup(<ClosingBand headingId="closing" />);
    expect(html).toMatch(/<h2 id="closing"[^>]*>Tell us about your wedding<\/h2>/);
    expect(html).toMatch(/href="\/contact\?type=demo"[^>]*><span[^>]*>Request a demo<\/span>/);
    expect(html).toMatch(/href="\/contact"[^>]*><span[^>]*>Send an enquiry<\/span>/);
    expect(html).not.toContain("WhatsApp");
    expect(
      renderToStaticMarkup(<ClosingBand headingId="closing" title="Not sure?" ground="paper" />),
    ).toMatch(/^<section[^>]*class="[^"]*on-paper bg-surface/);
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
