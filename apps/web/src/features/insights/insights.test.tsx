// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { buttonNamed, mount, press } from "@ampm/web-forms/testing";
import { describe, expect, it } from "vitest";

import { ArticlePage } from "./article-page";
import { ARTICLES, areInsightsReady, type Article, type Topic } from "./articles";
import { InsightsPage } from "./insights-page";

/** Invented articles, for these tests alone. */
const article = (slug: string, topic: Topic, title: string): Article => ({
  slug,
  topic,
  title,
  summary: `${title}, in short.`,
  minutes: 4,
  photo: "arches",
  opening: "A buyout sounds simple.",
  parts: [{ title: "What you should get", paragraphs: ["Every room, for the nights you book."] }],
  author: "Written by somebody at AMPM.",
});
const THREE = [
  article("buyout", "Hotels", "What a full buyout really covers"),
  article("sangeet", "Planning", "Why the sangeet should choose the hotel"),
  article("drift", "Budgets", "Where wedding budgets drift"),
];

describe("insights (AsInsights, AsArticle)", () => {
  it("shows no article anywhere until AMPM has written enough of them", () => {
    expect(ARTICLES).toEqual([]);
    expect(areInsightsReady).toBe(false);
  });

  it("opens with the newest, then the rest with the topics written about", () => {
    const html = renderToStaticMarkup(<InsightsPage articles={THREE} />);
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(/<h2 [^>]*id="newest-article"[^>]*>What a full buyout really covers</);
    const pills = [...html.matchAll(/aria-pressed="[^"]+"[^>]*><span[^>]*>([^<]+)</g)];
    expect(pills.map((match) => match[1])).toEqual(["All", "Planning", "Budgets"]);
  });

  it("keeps one topic's articles when it is chosen, and reads out how many", async () => {
    const { host, unmount } = await mount(<InsightsPage articles={THREE} />);
    await press(buttonNamed(host, "Budgets"));
    expect(host.querySelector('[role="status"]')?.textContent).toBe("1 article about budgets");
    expect(host.querySelector('a[href="/insights/sangeet"]')).toBeNull();
    expect(host.querySelector('a[href="/insights/drift"]')).not.toBeNull();
    unmount();
  });

  it("sets an article out with who wrote it, and others to read next", () => {
    const [first, ...next] = THREE;
    if (!first) throw new Error("no article");
    const html = renderToStaticMarkup(<ArticlePage article={first} next={next} />);
    expect(html).toMatch(/<article aria-labelledby="article-heading"/);
    expect(html).toContain("Hotels. 4 minutes to read.");
    expect(html).toContain("Written by somebody at AMPM.");
    expect(html).toContain('href="/insights/sangeet"');
    expect(html).toMatch(/href="\/insights"[^>]*><svg/);
  });
});
