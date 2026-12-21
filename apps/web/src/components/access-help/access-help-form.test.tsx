import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AccessHelpForm, accessHelpStep } from "./access-help-form";

/*
 * AUTH-04 access help (D-230) as the server sends it, and the step that checks it with the shared
 * schema. Typing and sending are a Playwright flow when the web e2e stack lands.
 */

const html = () =>
  renderToStaticMarkup(
    <AccessHelpForm
      intro={<h1 id="contact-heading">Help</h1>}
      footer={<p>No account yet?</p>}
      picture={<span>Palace</span>}
      receivedArt={<span>Peacock</span>}
    />,
  );

describe("access help form", () => {
  it("asks for a name, an email to reply to and what goes wrong, named by the heading", () => {
    const page = html();
    expect(page).toMatch(/<form novalidate="" aria-labelledby="contact-heading"/i);
    for (const label of ["Your name", "Email to reply to", "What happens when you sign in?"])
      expect(page).toContain(label);
    expect(page).toMatch(/<button type="submit"[^>]*><span[^>]*>Send to AMPM<\/span>/);
  });

  it("puts the bot check above Send, which waits for its token", () => {
    const page = html();
    expect(page).toContain('<div id="bot-check" class="min-h-16"></div>');
    expect(page).toMatch(
      /<button type="submit" disabled=""[^>]*aria-describedby="bot-check-status"/,
    );
    expect(page.indexOf('id="bot-check"')).toBeGreaterThan(page.indexOf('id="message"'));
  });

  it("stands beside its picture with who opens accounts under it, the thanks waiting", () => {
    const page = html();
    expect(page).toContain("Palace");
    expect(page.indexOf("No account yet?")).toBeGreaterThan(page.indexOf('type="submit"'));
    expect(page).not.toContain("Peacock");
  });

  it("opens the privacy notice in a new tab", () => {
    expect(html()).toMatch(/href="\/privacy" target="_blank" rel="noreferrer"/);
  });
});

describe("accessHelpStep", () => {
  const fields = { name: "Priya", email: "Priya@Example.com", message: "Locked out" };

  it("sends the shared schema's request with the token", () => {
    expect(accessHelpStep(fields, "token")).toEqual({
      kind: "send",
      request: { ...fields, email: "priya@example.com", botToken: "token" },
    });
  });

  it("names each field's problem, the first per field", () => {
    const step = accessHelpStep({ name: "", email: "not-an-email", message: " " }, "token");
    expect(step.kind).toBe("invalid");
    if (step.kind !== "invalid") return;
    expect(Object.keys(step.errors).sort()).toEqual(["email", "message", "name"]);
  });
});
