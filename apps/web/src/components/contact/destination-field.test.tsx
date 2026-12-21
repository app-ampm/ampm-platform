import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DestinationField } from "./destination-field";

/** The place on the enquiry form (PUB-06): the public destinations as pills, or a text box. */
function render(names: readonly string[], value = ""): string {
  return renderToStaticMarkup(
    <DestinationField
      id="destinationText"
      names={names}
      value={value}
      onChange={() => undefined}
    />,
  );
}

/** The value of the pill that is chosen. */
function chosen(html: string): string | undefined {
  const input = [...html.matchAll(/<input[^>]*type="radio"[^>]*>/g)].find((match) =>
    match[0].includes('checked=""'),
  );
  return /value="([^"]*)"/.exec(input?.[0] ?? "")?.[1];
}

describe("destination field", () => {
  it("offers every public destination, Not sure yet (chosen) and Somewhere else", () => {
    const html = render(["Udaipur", "Goa"]);
    const pills = [...html.matchAll(/<input[^>]*type="radio"[^>]*>.*?<span[^>]*>([^<]+)</g)];
    expect(pills.map((match) => match[1])).toEqual([
      "Udaipur",
      "Goa",
      "Not sure yet",
      "Somewhere else",
    ]);
    expect(chosen(html)).toBe("");
    expect(html).not.toContain('id="destinationText"');
  });

  it("chooses the place a destination page wrote in", () => {
    expect(chosen(render(["Udaipur", "Goa"], "Goa"))).toBe("Goa");
  });

  it("opens the box with a place that is not on the list", () => {
    const html = render(["Udaipur"], "Bikaner");
    expect(html).toContain("Which place?");
    expect(html).toMatch(/<input[^>]*id="destinationText"[^>]*value="Bikaner"/);
  });

  it("is a plain text box while the API cannot name the destinations", () => {
    const html = render([]);
    expect(html).not.toContain('type="radio"');
    expect(html).toMatch(/<input[^>]*id="destinationText"/);
  });
});
