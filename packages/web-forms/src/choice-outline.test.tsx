import { describe, expect, it } from "vitest";

import { ChoiceSegments } from "./choice-segments";
import { markupOf, noop, tagsWith } from "./markup.test-utils";

/* The outline look (Web-Contact): separate outlined pills that wrap, the chosen one filled. */

describe("outlined pill choices", () => {
  const html = markupOf(
    <ChoiceSegments
      name="reach"
      legend="How should we reach you?"
      look="outline"
      options={[
        { value: "whatsapp", label: "WhatsApp", icon: "message-circle" },
        { value: "", label: "Any" },
      ]}
      value="whatsapp"
      onChange={noop}
    />,
  );

  it("are native radios, the chosen one checked and filled", () => {
    expect(tagsWith(html, "input", 'type="radio"')).toHaveLength(2);
    expect(tagsWith(html, "input", 'value="whatsapp"')[0]).toContain('checked=""');
    const pills = [...html.matchAll(/\/><span class="([^"]*)">/g)].map((match) => match[1] ?? "");
    expect(pills).toHaveLength(2);
    expect(pills[0]).not.toBe(pills[1]);
    expect(pills[1]).toContain("border");
  });

  it("draw an option's icon before its word, as decoration", () => {
    expect(html.match(/<svg[^>]*aria-hidden="true"/g)).toHaveLength(1);
    expect(html.indexOf("<svg")).toBeLessThan(html.indexOf(">WhatsApp</span>"));
  });
});
