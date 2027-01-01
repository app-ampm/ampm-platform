import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ContactAside } from "./contact/contact-aside";
import { CONTACT_HEADING_ID } from "./contact/contact-ids";
import { ENQUIRY_COPY } from "./contact/enquiry-copy";
import { ContactForm } from "./contact-form";
import { ThankYou } from "./enquiry-fields";

/*
 * The contact page as the server sends it (PUB-06, Web-Contact) and the confirmation that replaces it
 * (PUB-09, Web-Thanks). Typing and submitting are a Playwright flow when the web e2e stack lands.
 */

/** The `<input …>` tag carrying every attribute given, whatever order React writes them in. */
function inputWith(html: string, ...attributes: string[]): string {
  return (
    [...html.matchAll(/<input[^>]*>/g)].find((match) =>
      attributes.every((attribute) => match[0].includes(attribute)),
    )?.[0] ?? ""
  );
}

const ART = <span>Peacock</span>;

function renderForm(initialRequestedDemo: boolean, isChatAnchor = true): string {
  return renderToStaticMarkup(
    <ContactForm
      intro={<h1 id={CONTACT_HEADING_ID}>{ENQUIRY_COPY.title}</h1>}
      aside={<ContactAside channels={[]} />}
      receivedArt={ART}
      destinations={["Udaipur", "Goa"]}
      initialRequestedDemo={initialRequestedDemo}
      isChatAnchor={isChatAnchor}
    />,
  );
}

describe("contact form", () => {
  it("stands under the page's opening, named by its own heading, with what happens next beside it", () => {
    const html = renderForm(false);
    expect(html).toMatch(/<h1 [^>]*id="contact-heading"[^>]*>Start a conversation\.<\/h1>/);
    expect(html).toMatch(/<form id="chat" novalidate="" aria-labelledby="enquiry-heading"/i);
    expect(html).toMatch(/<h2 [^>]*id="enquiry-heading"[^>]*>Your enquiry<\/h2>/);
    expect(html).toContain(">What happens next</h2>");
    expect(html).toContain("We send you a code, and the demo opens straight away.");
    // The thanks and its drawing wait until AMPM has the request.
    expect(html).not.toContain("Peacock");
  });

  it("opens on the enquiry, or with the demo ticked from ?type=demo", () => {
    expect(inputWith(renderForm(false), 'id="requestedDemo"')).not.toContain('checked=""');
    expect(inputWith(renderForm(true), 'id="requestedDemo"')).toContain('checked=""');
  });

  it("says that Send sends a code once the demo is ticked, and where it goes", () => {
    const html = renderForm(true);
    expect(html).toMatch(/<button type="submit"[^>]*><span[^>]*>Send me a code<\/span>/);
    expect(html).toContain("Your code comes to this email.");
    expect(renderForm(false)).not.toContain("Your code comes to this email.");
  });

  it("offers the public destinations, with none chosen yet", () => {
    const html = renderForm(false);
    expect(html).toContain(">Udaipur</span>");
    expect(inputWith(html, 'name="destination"', 'value="Udaipur"')).not.toContain('checked=""');
    expect(inputWith(html, 'name="destination"', 'value=""')).toContain('checked=""');
  });

  it("asks for the board's fields, a mobile of any country starting at +91 and no reply way chosen yet (Any)", () => {
    const html = renderForm(false);
    for (const label of [
      "Your name",
      "Mobile number",
      "Where are you thinking of?",
      "Approximate dates",
      "Guest count",
      "How should we reach you?",
      "Anything else?",
    ])
      expect(html).toContain(label);
    expect(html).toContain(">+91</span>");
    expect(html).toContain('aria-label="Country of your mobile number"');
    expect(html).toMatch(/<option value="GB"[^>]*>United Kingdom \(\+44\)<\/option>/);
    expect(html).toMatch(/<label [^>]*for="email"[^>]*>Email<\/label>/);
    for (const value of ["whatsapp", "phone", "email"])
      expect(inputWith(html, `value="${value}"`)).not.toContain('checked=""');
    // "Any" sends no preference, and lets a visitor take a mis-tapped channel back.
    expect(inputWith(html, 'name="contactPreference"', 'value=""')).toContain('checked=""');
    expect(html).toMatch(/<button type="submit"[^>]*><span[^>]*>Send enquiry<\/span>/);
  });

  it("puts the bot check between the consent and Send, which waits for its token (PUB-06)", () => {
    const html = renderForm(false);
    expect(html).toContain('<div id="bot-check" class="min-h-16"></div>');
    expect(html).toContain(
      '<p id="bot-check-status" class="sr-only">Running a quick security check before you send…</p>',
    );
    expect(html).toMatch(
      /<button type="submit" disabled=""[^>]*aria-describedby="bot-check-status"/,
    );
    const widgetAt = html.indexOf('id="bot-check"');
    expect(widgetAt).toBeGreaterThan(html.indexOf('id="consentMarketing"'));
    expect(widgetAt).toBeLessThan(html.indexOf('type="submit"'));
  });

  it("opens the privacy notice in a new tab, so nothing typed is lost, and says so", () => {
    expect(renderForm(false)).toMatch(
      /href="\/privacy" target="_blank" rel="noreferrer"[^>]*>Privacy notice<span class="sr-only"> \(opens in a new tab\)<\/span><\/a>/,
    );
  });

  it("leaves the chat anchor to AMPM's channels when they are listed", () => {
    expect(renderForm(false, false)).not.toContain('id="chat"');
  });
});

describe("request received", () => {
  it("names the call to the mobile, with the next steps", () => {
    const html = renderToStaticMarkup(
      <ThankYou
        firstName="Ananya"
        request={{ email: "ananya@example.com", phone: "+919876543210" }}
        art={ART}
      />,
    );
    expect(html).toMatch(/<h1 [^>]*tabindex="-1"[^>]*>Thank you, Ananya.<\/h1>/);
    expect(html).toContain("Peacock");
    expect(html).toContain("We have your enquiry. Someone from AMPM will call you on ");
    expect(html).toContain(">+91 98765 43210</span> to fill in the rest.");
    expect(html.match(/<dt /g)).toHaveLength(ENQUIRY_COPY.steps.length);
    expect(html).toMatch(/href="\/destinations"[^>]*><span[^>]*>Look at destinations<\/span>/);
    // "Message us now" waits for a WhatsApp number to open.
    expect(html).not.toContain("Message us now");
  });

  it("names the email for an enquiry that gave only an email", () => {
    const html = renderToStaticMarkup(
      <ThankYou
        firstName="Rhea"
        request={{ email: "rhea@example.com", contactPreference: "whatsapp" }}
        art={ART}
      />,
    );
    expect(html).toContain("We have your enquiry. Someone from AMPM will email you at ");
    expect(html).toContain(">rhea@example.com</span> to fill in the rest.");
  });

  it("names WhatsApp when that was the way chosen", () => {
    const html = renderToStaticMarkup(
      <ThankYou
        firstName="Rhea"
        request={{
          email: "rhea@example.com",
          phone: "+919876543210",
          contactPreference: "whatsapp",
        }}
        art={ART}
      />,
    );
    expect(html).toContain("Someone from AMPM will message you on WhatsApp at ");
  });
});
