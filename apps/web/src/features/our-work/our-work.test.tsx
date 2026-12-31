import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CASE_STUDIES, isOurWorkReady, type CaseStudy } from "./case-studies";
import { CaseStudyPage } from "./case-study-page";
import { OurWorkPage } from "./our-work-page";

/** An invented wedding, for these tests alone. */
const STUDY: CaseStudy = {
  slug: "three-days-by-the-lake",
  title: "Three days by the lake.",
  about: "February 2026. Shared with the family’s permission.",
  place: "Udaipur",
  guests: 320,
  functions: "Four",
  length: "Three days",
  photos: ["mandap", "lake2", "tree2"],
  challenge: "One lakefront for four functions.",
  strategy: "The lawn for the sangeet.",
  execution: "One cue sheet.",
  results: "On time, and within the budget.",
  asked: ["Nobody should wait for a car."],
  built: [{ title: "The hotel", text: "Why this one." }],
  quote: { words: "It ran like a clock." },
};

describe("our work (AsWork, AsCase)", () => {
  it("shows no wedding anywhere until AMPM has a real one", () => {
    expect(CASE_STUDIES).toEqual([]);
    expect(isOurWorkReady).toBe(false);
  });

  it("tells the newest at length and leads to the others", () => {
    const second = { ...STUDY, slug: "a-fort-in-winter", title: "A fort in winter." };
    const html = renderToStaticMarkup(<OurWorkPage studies={[STUDY, second]} />);
    expect(html.match(/<h1 /g)).toHaveLength(1);
    const parts = [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((match) => match[1]);
    expect(parts.slice(0, 4)).toEqual(["Challenge", "Strategy", "Execution", "Results"]);
    expect(html).toContain('href="/our-work/a-fort-in-winter"');
    expect(renderToStaticMarkup(<OurWorkPage studies={[STUDY]} />)).not.toContain(
      "More celebrations.",
    );
  });

  it("tells one wedding on its page, with a quote only where the family gave one", () => {
    const html = renderToStaticMarkup(<CaseStudyPage study={STUDY} />);
    expect(html).toMatch(/<h1 [^>]*>Three days by the lake\.<\/h1>/);
    expect(html).toContain("“It ran like a clock.”");
    const { quote: _quote, ...quiet } = STUDY;
    expect(renderToStaticMarkup(<CaseStudyPage study={quiet} />)).not.toContain("<blockquote");
  });
});
