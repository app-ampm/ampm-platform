import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ContactIntro } from "./contact/contact-intro";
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

const { title, lead, note } = ENQUIRY_COPY;
const ART = <span>Peacock</span>;

function renderForm(initialRequestedDemo: boolean, isChatAnchor = true): string {
  return renderToStaticMarkup(
    <ContactForm
      intro={<ContactIntro title={title} lead={lead} note={note} channels={[]} />}
      receivedArt={ART}
      destinations={["Udaipur", "Goa"]}
      initialRequestedDemo={initialRequestedDemo}
      isChatAnchor={isChatAnchor}
    />,
  );
}

describe("contact form", () => {
  it("lays the intro beside a form named by the page heading", () => {
    const html = renderForm(false);
    expect(html).toMatch(/<h1 [^>]*id="contact-heading"[^>]*>Tell us about the wedding<\/h1>/);
    expect(html).toMatch(/<form id="chat" novalidate="" aria-labelledby="contact-heading"/i);
    expect(html).toContain("there’s no sign-up form.");
    // The thanks and its drawing wait until AMPM has the request.
    expect(html).not.toContain("Peacock");
  });

  it("opens on the enquiry, or with the demo ticked from ?type=demo", () => {
    expect(inputWith(renderForm(false), 'id="requestedDemo"')).not.toContain('checked=""');
    expect(inputWith(renderForm(true), 'id="requestedDemo"')).toContain('checked=""');
  });

  it("offers the public destinations, with none chosen yet", () => {
    const html = renderForm(false);
    expect(html).toContain(">Udaipur</span>");
    expect(inputWith(html, 'name="destination"', 'value="Udaipur"')).not.toContain('checked=""');
    expect(inputWith(html, 'name="destination"', 'value=""')).toContain('checked=""');
  });

  it("asks for the board's fields, the mobile behind +91 and no reply way chosen yet (Any)", () => {
    const html = renderForm(false);
    for (const label of [
      "Your name",
      "Mobile number",
      "Where are you thinking of?",
      "Rough dates",
      "About how many guests?",
      "How should we reach you?",
      "Anything else we should know?",
    ])
      expect(html).toContain(label);
    expect(html).toContain(">+91</span>");
    expect(html).toMatch(/>Email<span[^>]*>.*?optional<\/span>/);
    for (const value of ["whatsapp", "phone", "email"])
      expect(inputWith(html, `value="${value}"`)).not.toContain('checked=""');
    // "Any" sends no preference, and lets a visitor take a mis-tapped channel back.
    expect(inputWith(html, 'name="contactPreference"', 'value=""')).toContain('checked=""');
    expect(html).toMatch(/<button type="submit"[^>]*><span[^>]*>Send request<\/span>/);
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
  it("names the call to the mobile for a demo request, with the three next steps", () => {
    const html = renderToStaticMarkup(
      <ThankYou
        firstName="Ananya"
        request={{ phone: "+919876543210", requestedDemo: true }}
        art={ART}
      />,
    );
    expect(html).toMatch(/<h1 [^>]*tabindex="-1"[^>]*>We’ve got it, Ananya. Thank you.<\/h1>/);
    expect(html).toContain("Peacock");
    expect(html).toContain("We have your demo request. Someone from AMPM will call you on ");
    expect(html).toContain(">+91 98765 43210</span> to set it up.");
    expect(html.match(/<li /g)).toHaveLength(3);
    expect(html).toContain("15 to 20 minutes on Zoom, if you’d like that.");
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
    expect(html.match(/<li /g)).toHaveLength(2);
  });

  it("names WhatsApp when that was the way chosen", () => {
    const html = renderToStaticMarkup(
      <ThankYou
        firstName="Rhea"
        request={{ phone: "+919876543210", contactPreference: "whatsapp", requestedDemo: false }}
        art={ART}
      />,
    );
    expect(html).toContain("Someone from AMPM will message you on WhatsApp at ");
  });
});
