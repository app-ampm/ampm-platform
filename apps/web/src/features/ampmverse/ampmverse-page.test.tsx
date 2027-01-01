import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AmpmversePage } from "./ampmverse-page";

/** The platform's page as the server sends it (AsVerse). */
describe("AMPMverse page", () => {
  const html = renderToStaticMarkup(<AmpmversePage />);

  it("is named after the product, read as one word", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(/<h1 id="ampmverse-heading"[^>]*><span role="img" aria-label="AMPMverse"/);
  });

  it("opens the portal's sign-in for clients and the enquiry for everybody else", () => {
    expect(html).toMatch(/href="http:\/\/localhost:8082\/sign-in"[^>]*><span[^>]*>Client login</);
    expect(html).toMatch(/href="\/contact"[^>]*><span[^>]*>Request an invitation</);
  });

  it("names what each picture of the app shows", () => {
    const pictures = [...html.matchAll(/<img[^>]*alt="([^"]+)"/g)].map((match) => match[1]);
    expect(pictures.length).toBeGreaterThanOrEqual(6);
  });

  it("promises nothing the product leaves to each family: how many yeses it takes", () => {
    expect(html).not.toMatch(/one yes/i);
  });
});
