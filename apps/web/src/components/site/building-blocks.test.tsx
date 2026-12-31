import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Band } from "./band";
import { ButtonLink } from "./button-link";
import { Chip } from "./chip";
import { ClosingBand } from "./closing-band";
import { Photo } from "./photo";
import { PhotoOpening } from "./photo-opening";
import { ProgressSteps } from "./progress-steps";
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
    expect(html).toContain("rounded-xs");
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
    const html = renderToStaticMarkup(<ClosingBand headingId="closing" photo="mandap" />);
    expect(html).toMatch(/<h2 id="closing"[^>]*>Tell us about your wedding<\/h2>/);
    expect(html).toMatch(/href="\/contact\?type=demo"[^>]*><span[^>]*>Request a demo<\/span>/);
    expect(html).toMatch(/href="\/contact"[^>]*><span[^>]*>Send an enquiry<\/span>/);
    expect(html).not.toContain("WhatsApp");
    expect(html).toContain("mandap.jpg");
  });

  it("Photo names what it shows only when asked, and keeps the part it is about", () => {
    const named = renderToStaticMarkup(<Photo name="lake" label="Udaipur across the lake" />);
    expect(named).toContain('alt="Udaipur across the lake"');
    expect(named).toContain("lake.jpg");
    const framed = renderToStaticMarkup(<Photo name="lake" frame={{ left: 80, top: 40 }} />);
    expect(framed).toContain('alt=""');
    expect(framed).toContain("object-position:80% 40%");
  });

  it("Photo waits for the scroll, and darkens where words stand on it", () => {
    const later = renderToStaticMarkup(<Photo name="tree" fade="band" />);
    expect(later).toContain('loading="lazy"');
    expect(later).toMatch(/<linearGradient id="([^"]+)".*fill="url\(#\1\)"/);
    const first = renderToStaticMarkup(<Photo name="tree" lazy={false} />);
    expect(first).not.toContain('loading="lazy"');
    expect(first).not.toContain("<svg");
  });

  it("PhotoOpening is the part of the page its heading names", () => {
    const html = renderToStaticMarkup(
      <PhotoOpening photo="lake" headingId="place" heading={<h1 id="place">Udaipur</h1>}>
        <p>Lakes and palaces</p>
      </PhotoOpening>,
    );
    expect(html).toMatch(/<section aria-labelledby="place"/);
    expect(html.indexOf("Udaipur</h1>")).toBeLessThan(html.indexOf("Lakes and palaces"));
  });

  it("ProgressSteps counts the steps, the done ones in gold", () => {
    const html = renderToStaticMarkup(<ProgressSteps steps={6} done={2} label="Step 2 of 6" />);
    expect(html).toContain('role="img" aria-label="Step 2 of 6"');
    expect(html.match(/bg-brand/g)).toHaveLength(2);
    expect(html.match(/bg-track/g)).toHaveLength(4);
  });

  it("Chip always carries its word, with an optional icon", () => {
    const html = renderToStaticMarkup(<Chip tone="success">Verified 2 Nov</Chip>);
    expect(html).toContain("Verified 2 Nov");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("border-strong");
    const large = renderToStaticMarkup(
      <Chip tone="neutral" size="lg" icon={null}>
        Not started
      </Chip>,
    );
    expect(large).toContain("Not started");
    expect(large).not.toContain("<svg");
  });
});
