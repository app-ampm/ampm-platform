import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RequestReceived } from "./contact/request-received";
import {
  ConsentFields,
  EMPTY,
  FormActions,
  IdentityFields,
  ReplyFields,
  ThankYou,
  WeddingFields,
  type FieldGroupProps,
} from "./enquiry-fields.js";

/**
 * PUB-06 component states and accessibility (C14, E5). Rendered to static markup (no DOM dependency),
 * which is enough to prove the error/help wiring and the confirmation state; interaction flows (typing,
 * submit, focus) are a Playwright flow when the web e2e stack lands.
 */
function groupProps(errors: Record<string, string> = {}): FieldGroupProps {
  return { fields: EMPTY, errors, onText: () => () => undefined, onCheck: () => () => undefined };
}

/** The reply-way radio for `value`, whatever order React writes its attributes in. */
function reachRadio(html: string, value: string): string {
  return (
    [...html.matchAll(/<input[^>]*>/g)]
      .map((match) => match[0])
      .find(
        (tag) => tag.includes('name="contactPreference"') && tag.includes(`value="${value}"`),
      ) ?? ""
  );
}

describe("PUB-06 fields", () => {
  it("marks a field with an error invalid and points it at the error text (E5)", () => {
    const html = renderToStaticMarkup(<IdentityFields {...groupProps({ email: "Bad email" })} />);
    expect(html).toContain('id="email-error"');
    expect(html).toContain('role="alert"');
    expect(html).toContain("Bad email");
    // The email input is associated with its error and marked invalid.
    expect(html).toMatch(/<input[^>]*aria-invalid="true"[^>]*aria-describedby="email-error"/);
  });

  it("marks the name and the email aria-required, and not the mobile (E5, AC-01.3)", () => {
    const identity = renderToStaticMarkup(<IdentityFields {...groupProps()} />);
    expect(identity).toMatch(/<input[^>]*id="name"[^>]*aria-required="true"/);
    expect(identity).not.toMatch(/<input[^>]*id="phone"[^>]*aria-required="true"/);
    expect(identity).toMatch(/<input[^>]*id="email"[^>]*aria-required="true"/);
    expect(identity).not.toContain("optional");
  });

  it("says under the email that the demo's code comes there, and ties the words to it (E5)", () => {
    const fields = { ...EMPTY, requestedDemo: true };
    const html = renderToStaticMarkup(<IdentityFields {...groupProps()} fields={fields} />);
    expect(html).toMatch(/id="email-help"[^>]*>Your code comes to this email\.</);
    expect(html).toMatch(/<input[^>]*aria-describedby="email-help"/);
  });

  it("renders the wedding and consent fields without an error state by default", () => {
    const wedding = renderToStaticMarkup(
      <WeddingFields {...groupProps()} destinations={["Udaipur"]} />,
    );
    expect(wedding).not.toContain('role="alert"');
    const consent = renderToStaticMarkup(<ConsentFields {...groupProps()} />);
    expect(consent).toContain('type="checkbox"');
  });

  it("shows the rate-limited message on the actions when rate limited", () => {
    const html = renderToStaticMarkup(
      <FormActions isPending={false} canSend={true} failure="rate_limited" />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("wait a moment");
  });

  it("keeps Send off and quiet, described by the bot check, until the check has a token", () => {
    const waiting = renderToStaticMarkup(
      <FormActions isPending={false} canSend={false} failure={undefined} />,
    );
    expect(waiting).toMatch(
      /<button type="submit" disabled=""[^>]*aria-describedby="bot-check-status"[^>]*class="[^"]*bg-surface-inset/,
    );
    const ready = renderToStaticMarkup(
      <FormActions isPending={false} canSend={true} failure={undefined} />,
    );
    expect(ready).toMatch(/<button type="submit" aria-busy="false"/);
    expect(ready).toContain("bg-brand");
    expect(ready).not.toContain('role="alert"');
  });

  it("stays gold and busy while sending, though the spent token is already gone", () => {
    const html = renderToStaticMarkup(
      <FormActions isPending={true} canSend={false} failure={undefined} />,
    );
    expect(html).toMatch(/<button type="submit" disabled="" aria-busy="true"/);
    expect(html).toContain("Sending…");
    expect(html).not.toContain("border-dashed");
  });

  it("asks for a fresh check when the API refused the bot check's token", () => {
    const html = renderToStaticMarkup(
      <FormActions isPending={false} canSend={false} failure="bot_check" />,
    );
    expect(html).toContain(
      "We could not confirm the security check. Please wait for it to finish, then send again.",
    );
  });

  it("offers Any after the three channels, so a chosen channel can be taken back", () => {
    const chosen = renderToStaticMarkup(
      <ReplyFields {...groupProps()} fields={{ ...EMPTY, contactPreference: "whatsapp" }} />,
    );
    expect(reachRadio(chosen, "whatsapp")).toContain('checked=""');
    expect(reachRadio(chosen, "")).not.toContain('checked=""');
    expect(chosen).toContain(">Any</span>");
    const none = renderToStaticMarkup(<ReplyFields {...groupProps()} />);
    expect(reachRadio(none, "")).toContain('checked=""');
  });

  it("confirms with the visitor's first name and a status role (PUB-09)", () => {
    const html = renderToStaticMarkup(
      <ThankYou firstName="Rhea" request={{ email: "rhea@example.com" }} art={null} />,
    );
    expect(html).toContain('role="status"');
    expect(html).toContain("Rhea");
  });
});

describe("PUB-09 actions", () => {
  const base = {
    title: "We’ve got it, Rhea. Thank you.",
    lead: "We have your enquiry.",
    reach: null,
    reachVia: { call: "", whatsapp: "", email: "" },
    purpose: "",
    steps: [
      { title: "A consultant calls you", detail: "About ten minutes." },
      { title: "You decide", detail: "Nothing is booked before." },
    ],
    stepsTitle: "While you wait",
    action: { label: "Look at destinations", href: "/destinations" },
    art: null,
  };

  it("says what to know meanwhile, each with its line, under its own heading", () => {
    const html = renderToStaticMarkup(<RequestReceived {...base} />);
    expect(html).toMatch(/<h2 [^>]*>While you wait<\/h2>/);
    expect(html.match(/<dt /g)).toHaveLength(2);
    expect(html).toContain(">Nothing is booked before.</dd>");
  });

  it("makes its button the gold one where there is nothing else to say", () => {
    const html = renderToStaticMarkup(
      <RequestReceived {...base} steps={[]} stepsTitle={undefined} />,
    );
    expect(html).toMatch(/<a class="[^"]*\bbg-brand\b[^"]*" href="\/destinations"/);
    expect(html).not.toContain("<dl");
  });

  it("leads on to the destinations, with the chat beside it once there is a number", () => {
    const html = renderToStaticMarkup(
      <RequestReceived
        {...base}
        chat={{ label: "Message us now", href: "https://wa.me/910000000000" }}
      />,
    );
    expect(html).toMatch(/href="https:\/\/wa.me\/910000000000"/);
    expect(html.indexOf(">Look at destinations<")).toBeLessThan(html.indexOf(">Message us now<"));
  });

  it("promises no chat without one", () => {
    const html = renderToStaticMarkup(<RequestReceived {...base} />);
    expect(html).not.toContain("Message us now");
    expect(html).toContain(">Look at destinations<");
  });
});
