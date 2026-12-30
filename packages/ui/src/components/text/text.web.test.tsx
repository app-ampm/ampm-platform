import { renderOnWeb } from "../../test/web";
import { Text } from "./text";

/** The headings a screen reader goes through in a browser, each with its level. */
const headings = (container: HTMLElement) =>
  [...container.querySelectorAll("h1, h2, h3, h4, h5, h6")].map(
    (heading) => `${heading.tagName.toLowerCase()} ${heading.textContent}`,
  );

describe("a page's headings in a browser", () => {
  it("has the title first, the parts under it and what is in a part under that", async () => {
    const { container } = await renderOnWeb(
      <>
        <Text variant="title">Weddings</Text>
        <Text variant="heading">This month</Text>
        <Text variant="subheading">Rhea and Aarav</Text>
        <Text weight="bold" accessibilityRole="header">
          What is late
        </Text>
      </>,
    );
    expect(headings(container)).toEqual([
      "h1 Weddings",
      "h2 This month",
      "h3 Rhea and Aarav",
      "h3 What is late",
    ]);
  });

  it("takes the level a place asks for, and leaves a figure out", async () => {
    const { container } = await renderOnWeb(
      <>
        <Text variant="title" aria-level={2}>
          Budget
        </Text>
        <Text variant="title" accessibilityRole="text">
          18.7% margin
        </Text>
      </>,
    );
    expect(headings(container)).toEqual(["h2 Budget"]);
  });
});
