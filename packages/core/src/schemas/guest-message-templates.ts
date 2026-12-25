import type { HouseholdLanguage } from "./households";
import type { InvitationType } from "./invitations";
import type { NotificationTemplate } from "./notification-templates";

/*
 * What stands around the family's words when they go to a guest (module J, D-372): the greeting, the household's own
 * link, whom to ring, and who sends it. The family's words are theirs, in the language they were written in; this
 * frame follows the household's language. A message somebody sends by hand says the same as the email. A save the date
 * asks for nothing, so it carries no link.
 *
 * The Hindi is a draft until somebody at AMPM reads it: `docs/guest-pages-hindi.md` has it beside the English.
 */

/** The prefix of every message to a guest, which its send gate and its follower are registered for. */
export const GUEST_MESSAGE_PREFIX = "guest_message.";

/** What one kind of message says around the words. */
interface Frame {
  readonly subject: string;
  /** What stands before the link, and on it; null for a message without one. */
  readonly open: { readonly before: string; readonly button: string } | null;
}

interface Phrases {
  readonly greeting: string;
  readonly keep: string;
  readonly signed: string;
  readonly frames: Readonly<Record<InvitationType, Frame>>;
}

const ENGLISH: Phrases = {
  greeting: "Namaste {{household}},",
  keep: "This link is for your household alone, so please keep it to yourselves.",
  signed: "AMPM sends you this for {{wedding}}.",
  frames: {
    save_the_date: { subject: "{{wedding}}: save the date", open: null },
    invitation: {
      subject: "{{wedding}}: your invitation",
      open: { before: "Open your invitation and reply here:", button: "Open your invitation" },
    },
    reminder: {
      subject: "{{wedding}}: will you be there?",
      open: { before: "You can still reply here:", button: "Reply to the invitation" },
    },
    update: {
      subject: "{{wedding}}: something new for you",
      open: { before: "Your invitation has the latest:", button: "Open your invitation" },
    },
  },
};

const HINDI: Phrases = {
  greeting: "नमस्ते {{household}},",
  keep: "यह लिंक सिर्फ़ आपके परिवार के लिए है, इसलिए इसे किसी और को न भेजें।",
  signed: "{{wedding}} की ओर से यह संदेश AMPM ने भेजा है।",
  frames: {
    save_the_date: { subject: "{{wedding}}: यह तारीख याद रखें", open: null },
    invitation: {
      subject: "{{wedding}}: आपका निमंत्रण",
      open: { before: "अपना निमंत्रण यहाँ खोलें और जवाब दें:", button: "निमंत्रण खोलें" },
    },
    reminder: {
      subject: "{{wedding}}: क्या आप आ रहे हैं?",
      open: { before: "आप अब भी यहाँ जवाब दे सकते हैं:", button: "निमंत्रण का जवाब दें" },
    },
    update: {
      subject: "{{wedding}}: आपके लिए नई जानकारी",
      open: { before: "ताज़ा जानकारी आपके निमंत्रण में है:", button: "निमंत्रण खोलें" },
    },
  },
};

const PHRASES: Readonly<Record<HouseholdLanguage, Phrases>> = { en: ENGLISH, hi: HINDI };

/**
 * The template a guest's message is written with.
 *
 * @example
 * guestMessageKey("invitation", "hi"); // "guest_message.invitation.hi"
 */
export const guestMessageKey = (type: InvitationType, language: HouseholdLanguage): string =>
  `${GUEST_MESSAGE_PREFIX}${type}${language === "en" ? "" : `.${language}`}`;

/**
 * Whom a guest rings, as a line of the message.
 *
 * @example
 * guestHelpLine("en", { phone: "+91 98111 00100", hours: "10 am to 7 pm" });
 * // "Questions? Call the RSVP team on +91 98111 00100 (10 am to 7 pm)."
 */
export function guestHelpLine(
  language: HouseholdLanguage,
  { phone, hours }: { readonly phone: string; readonly hours: string | null },
): string {
  const when = hours ? ` (${hours})` : "";
  return language === "hi"
    ? `कोई सवाल है? RSVP टीम को ${phone} पर फ़ोन करें${when}।`
    : `Questions? Call the RSVP team on ${phone}${when}.`;
}

function template(type: InvitationType, language: HouseholdLanguage): NotificationTemplate {
  const { greeting, keep, signed, frames } = PHRASES[language];
  const { subject, open } = frames[type];
  const text = [
    greeting,
    "{{words}}",
    open && `${open.before}\n{{link}}`,
    open && `${keep}\n{{help}}`,
    signed,
  ];
  const html = [
    greeting,
    "{{words}}",
    open && `<a href="{{link}}">${open.button}</a>`,
    open && `${keep}<br />{{help}}`,
    signed,
  ];
  const said = (parts: readonly (string | null)[]) => parts.filter((part) => part !== null);
  const name = `ampm_guest_${type}${language === "en" ? "" : `_${language}`}`;
  return {
    email: {
      subject,
      html: said(html)
        .map((part) => `<p>${part}</p>`)
        .join("\n"),
      text: said(text).join("\n\n"),
    },
    whatsapp: {
      providerTemplateId: name,
      params: [
        "{{household}}",
        "{{words}}",
        ...(open ? ["{{link}}", "{{help}}"] : []),
        "{{wedding}}",
      ],
    },
  };
}

const TYPES = Object.keys(ENGLISH.frames) as InvitationType[];
const LANGUAGES = Object.keys(PHRASES) as HouseholdLanguage[];

/** Every message to a guest, in each language. */
export const GUEST_MESSAGE_TEMPLATES: Readonly<Record<string, NotificationTemplate>> =
  Object.fromEntries(
    LANGUAGES.flatMap((language) =>
      TYPES.map((type) => [guestMessageKey(type, language), template(type, language)] as const),
    ),
  );
