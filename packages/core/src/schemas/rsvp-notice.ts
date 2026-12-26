import type { HouseholdLanguage } from "./households";
import { RSVP_NOTICE_HI } from "./rsvp-notice.hi";

/*
 * DRAFT, for counsel's review and AMPM's approval before a real guest replies (R12, D-365).
 *
 * The privacy notice a guest can read before they reply (GR-01, AC-27.1, DPDP). A reply keeps the version of the words
 * that were on the page, and one that names another version is refused, so the words and the version change together.
 */

export const RSVP_NOTICE_VERSION = "guest-notice-2026-12-28";

/** One part of the notice: a heading and its paragraphs. */
export interface RsvpNoticePart {
  readonly heading: string;
  readonly paragraphs: readonly string[];
}

export const RSVP_NOTICE: readonly RsvpNoticePart[] = [
  {
    heading: "Why AMPM asks",
    paragraphs: [
      "The couple’s families asked AMPM to look after the guests of this wedding. We use your reply to know who is coming, and to plan the food, the seats, the rooms, the cars and any help you need.",
    ],
  },
  {
    heading: "What we keep",
    paragraphs: [
      "The names, phone numbers and email addresses the family gave us; who of you comes to which function; what each of you eats; any allergy or need you tell us about; and, where we ask, how and when you travel and whether you need a room. When you add somebody, we keep their name too.",
      "Where the hotel needs an ID and you send one here: its picture, what kind it is, the last four characters of its number, and its country and last day if you give them. Never an Aadhaar card.",
      "We keep which messages we sent you and when you opened your invitation, so that nobody is written to more than needed.",
      "We also keep when you replied and the network address you used, to protect this page from abuse.",
    ],
  },
  {
    heading: "Who sees it",
    paragraphs: [
      "The AMPM team that works on this wedding. The family can see who is coming, which room you have, when and from where you travel, and that you have arrived. It never sees allergies, needs or an ID. The hotel, the caterers and the drivers are told only what they need to look after you.",
      "An ID is opened only by the few people at AMPM who look after your check-in, and we write down each time one is opened.",
    ],
  },
  {
    heading: "Who handles it for AMPM",
    paragraphs: [
      "Cloudflare checks that a person is using this page. Resend delivers our emails to you. A hosting company runs AMPM’s server.",
    ],
  },
  {
    heading: "How long we keep it",
    paragraphs: [
      "Until 12 months after the wedding is over. Then we delete it.",
      "We delete an ID sooner, 30 days after you leave.",
    ],
  },
  {
    heading: "Replying for others",
    paragraphs: [
      "When you reply for your household and its children, or send somebody’s ID, you tell us that you may do so.",
    ],
  },
  {
    heading: "Your choices",
    paragraphs: [
      "You can ask to see, correct or delete what we keep about you. Call the RSVP team, or ask on this page.",
      "Messages on WhatsApp come only when you say yes to them, and stop when you tell the RSVP team.",
    ],
  },
];

interface RsvpNoticeText {
  /** Kept with the reply, so it is known which words, and in which language, were on the page (AC-27.1). */
  readonly version: string;
  readonly parts: readonly RsvpNoticePart[];
}

/** The notice in each language of the guest pages. A change of the words is a new version of both. */
export const RSVP_NOTICES: Readonly<Record<HouseholdLanguage, RsvpNoticeText>> = {
  en: { version: RSVP_NOTICE_VERSION, parts: RSVP_NOTICE },
  hi: { version: `${RSVP_NOTICE_VERSION}-hi`, parts: RSVP_NOTICE_HI },
};

/**
 * Whether a reply names the notice as it stands, in any language.
 *
 * @example
 * if (!isRsvpNoticeNow(request.noticeVersion)) throw rsvpReplyError("notice");
 */
export const isRsvpNoticeNow = (version: string): boolean =>
  Object.values(RSVP_NOTICES).some((notice) => notice.version === version);
