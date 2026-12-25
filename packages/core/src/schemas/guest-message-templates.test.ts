import { describe, expect, it } from "vitest";

import { renderTemplate } from "../notification/render";
import {
  GUEST_MESSAGE_PREFIX,
  GUEST_MESSAGE_TEMPLATES,
  guestHelpLine,
  guestMessageKey,
} from "./guest-message-templates";
import { householdLanguage } from "./households";
import { invitationType } from "./invitations";
import { DEFAULT_NOTIFICATION_TEMPLATES } from "./notification-templates";

const VALUES = {
  household: "Sharma family",
  words: "Join us in Udaipur.\nWith love, <Ananya> & Kabir",
  wedding: "Ananya & Kabir",
  link: "https://site.example/rsvp#k=rvl_x",
  help: guestHelpLine("en", { phone: "+91 98111 00100", hours: "10 am to 7 pm" }),
};
const WITH_LINK = invitationType.options.filter((type) => type !== "save_the_date");

const rendered = (key: string, channel: "email" | "whatsapp", values = VALUES) => {
  const result = renderTemplate(GUEST_MESSAGE_TEMPLATES[key] ?? {}, channel, values);
  expect(result.missing, key).toEqual([]);
  return result.content;
};

describe("messages to guests (D-372)", () => {
  it("have words for every kind of invitation, in every language a household may read", () => {
    const keys = householdLanguage.options.flatMap((language) =>
      invitationType.options.map((type) => guestMessageKey(type, language)),
    );
    expect(Object.keys(GUEST_MESSAGE_TEMPLATES).sort()).toEqual([...keys].sort());
    expect(keys.every((key) => key.startsWith(GUEST_MESSAGE_PREFIX))).toBe(true);
    expect(DEFAULT_NOTIFICATION_TEMPLATES).toMatchObject(GUEST_MESSAGE_TEMPLATES);
  });

  it("say the family's words, the household's link, whom to ring and who sends it", () => {
    expect(rendered("guest_message.invitation", "email")).toEqual({
      kind: "email",
      subject: "Ananya & Kabir: your invitation",
      text: [
        "Namaste Sharma family,",
        "Join us in Udaipur.\nWith love, <Ananya> & Kabir",
        "Open your invitation and reply here:\nhttps://site.example/rsvp#k=rvl_x",
        "This link is for your household alone, so please keep it to yourselves.\nQuestions? Call the RSVP team on +91 98111 00100 (10 am to 7 pm).",
        "AMPM sends you this for Ananya & Kabir.",
      ].join("\n\n"),
      html: expect.stringContaining(
        "<p>Join us in Udaipur.<br />With love, &lt;Ananya&gt; &amp; Kabir</p>\n" +
          '<p><a href="https://site.example/rsvp#k=rvl_x">Open your invitation</a></p>',
      ),
    });
  });

  it("carry a link in every message but a save the date, which asks for nothing", () => {
    for (const language of householdLanguage.options) {
      const { help: _help, link: _link, ...without } = VALUES;
      const date = guestMessageKey("save_the_date", language);
      const content = renderTemplate(GUEST_MESSAGE_TEMPLATES[date] ?? {}, "email", without);
      expect(content.missing).toEqual([]);
      for (const type of WITH_LINK) {
        const key = guestMessageKey(type, language);
        expect(JSON.stringify(rendered(key, "email")), key).toContain(VALUES.link);
        expect(JSON.stringify(rendered(key, "whatsapp")), key).toContain(VALUES.link);
      }
    }
  });

  it("give WhatsApp the values on one line, as it takes them", () => {
    expect(rendered("guest_message.invitation", "whatsapp")).toEqual({
      kind: "whatsapp",
      providerTemplateId: "ampm_guest_invitation",
      params: [
        "Sharma family",
        "Join us in Udaipur. With love, <Ananya> & Kabir",
        VALUES.link,
        VALUES.help,
        "Ananya & Kabir",
      ],
    });
  });

  it("name every WhatsApp template once", () => {
    const names = Object.values(GUEST_MESSAGE_TEMPLATES).map(
      ({ whatsapp }) => whatsapp?.providerTemplateId,
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it("leave the hours out when the team set none", () => {
    expect(guestHelpLine("en", { phone: "+91 98111 00100", hours: null })).toBe(
      "Questions? Call the RSVP team on +91 98111 00100.",
    );
    expect(guestHelpLine("hi", { phone: "+91 98111 00100", hours: "10 am to 7 pm" })).toBe(
      "कोई सवाल है? RSVP टीम को +91 98111 00100 पर फ़ोन करें (10 am to 7 pm)।",
    );
  });
});
