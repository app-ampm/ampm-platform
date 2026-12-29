import {
  GUEST_PHONE_REFUSAL,
  IDENTITY_ERRORS,
  CODE_REFUSAL,
  RSVP_ERRORS,
  RSVP_FOOD_REFUSAL,
  RSVP_LONG_NAME_REFUSAL,
  RSVP_NAME_REFUSAL,
  RSVP_REPLY_REFUSAL_MESSAGES,
  RSVP_SESSION_REFUSAL_MESSAGES,
  RSVP_TRAVEL_ERRORS,
} from "@ampm/core";

import { errorReporter } from "@/features/errors/error-reporter";

import { TRAVEL_HI } from "./travel-copy.hi";

/*
 * What the API and the forms' own checks say, in Hindi. Both word a refusal in English, for the guest to read as it
 * is, so each is found here by its English words, which come from the same constants.
 */

const { replied, changed, notice, received } = RSVP_REPLY_REFUSAL_MESSAGES;
const { no_session, session_expired, not_confirmed, link_closed } = RSVP_SESSION_REFUSAL_MESSAGES;

const SAID: ReadonlyMap<string, string> = new Map([
  [RSVP_ERRORS.botCheck, "हम यह जाँच नहीं कर पाए कि आप रोबोट नहीं हैं। फिर कोशिश करें।"],
  [
    RSVP_ERRORS.tooMany,
    "बहुत बार कोशिश हो चुकी है। थोड़ी देर बाद फिर कोशिश करें, या RSVP टीम को फ़ोन करें।",
  ],
  [RSVP_ERRORS.unavailable, "हम अभी आपका निमंत्रण नहीं ढूँढ पा रहे। कुछ मिनट बाद फिर कोशिश करें।"],
  [RSVP_ERRORS.wrongCode, "यह कोड सही नहीं था या इसका समय निकल गया। उसे जाँचें, या नया कोड लें।"],
  [CODE_REFUSAL, "6 अंकों का कोड लिखें"],
  [RSVP_ERRORS.otherKind, "आगे बढ़ने के लिए अपना लिंक फिर खोलें।"],
  [
    RSVP_ERRORS.noRoom,
    "आप अपने निमंत्रण में बताए गए लोगों से ज़्यादा को नहीं ला सकते। RSVP टीम को फ़ोन करें।",
  ],
  [RSVP_ERRORS.noDays, "अभी कैलेंडर में जोड़ने के लिए कोई दिन नहीं है। RSVP टीम को फ़ोन करें।"],
  [no_session, "आगे बढ़ने के लिए अपना लिंक फिर खोलें।"],
  [session_expired, "काफ़ी देर हो गई है। आगे बढ़ने के लिए अपना लिंक फिर खोलें।"],
  [not_confirmed, "पहले बताएँ कि क्या यह आपका परिवार है।"],
  [link_closed, "यह लिंक अब काम नहीं करता। नए लिंक के लिए RSVP टीम को फ़ोन करें।"],
  [replied, "आपका जवाब हमारे पास पहले से है। उसे बदलने के लिए RSVP टीम से कहें।"],
  [changed, "आपका निमंत्रण बदल गया है। उसे फिर देखें, फिर अपना जवाब भेजें।"],
  [notice, "यह पेज बदल गया है। आगे बढ़ने के लिए अपना लिंक फिर खोलें।"],
  [received, "यह हमारे पास पहले से है। इसे बदलने के लिए RSVP टीम से कहें।"],
  [
    IDENTITY_ERRORS.aadhaar,
    "AMPM आधार कार्ड कभी नहीं लेता। उसकी जगह पासपोर्ट, वोटर कार्ड या ड्राइविंग लाइसेंस भेजें।",
  ],
  [IDENTITY_ERRORS.kind, "चुनें कि आप क्या भेज रहे हैं"],
  [IDENTITY_ERRORS.otherName, "लिखें कि यह कौन सा पहचान पत्र है"],
  [IDENTITY_ERRORS.reference, "सिर्फ़ आख़िरी चार अक्षर या अंक लिखें, पूरा नंबर कभी नहीं"],
  [IDENTITY_ERRORS.expired, "इस पहचान पत्र की तारीख़ निकल चुकी है। वह भेजें जो अभी मान्य हो।"],
  [IDENTITY_ERRORS.consent, "हम इसे तभी रख सकते हैं जब वे सहमत हों"],
  [RSVP_NAME_REFUSAL, "अपना नाम लिखें"],
  [RSVP_LONG_NAME_REFUSAL, "छोटा नाम लिखें"],
  [RSVP_FOOD_REFUSAL, "चुनें कि वे क्या खाते हैं"],
  [RSVP_TRAVEL_ERRORS.day, TRAVEL_HI.travel.dayFar],
  [RSVP_TRAVEL_ERRORS.leavesFirst, TRAVEL_HI.travel.leavesFirst],
  [RSVP_TRAVEL_ERRORS.nothing, TRAVEL_HI.travel.nothing],
  [GUEST_PHONE_REFUSAL, "पूरा फ़ोन नंबर लिखें, जैसे +91 98765 43210।"],
]);

/**
 * What was refused, in Hindi. Words nobody has put into Hindi yet stay English, and AMPM hears of them (AC-16.4).
 *
 * @example
 * saidInHindi("Enter your name"); // "अपना नाम लिखें"
 */
export function saidInHindi(message: string): string {
  const said = SAID.get(message);
  if (said === undefined) errorReporter.report("page", new Error(`No Hindi for: ${message}`));
  return said ?? message;
}

const MORNING = 4;
const NOON = 12;
const EVENING = 16;
const NIGHT = 20;
/** Keeps "बजे" on the line of its number: a phone's arches break a time in two. */
const NBSP = "\u00a0";

/** The part of the day an hour falls in, which Hindi says in place of am and pm. */
function partOfDay(hour: number): string {
  if (hour < MORNING || hour >= NIGHT) return "रात";
  if (hour < NOON) return "सुबह";
  return hour < EVENING ? "दोपहर" : "शाम";
}

/**
 * A time of day as a family says it in Hindi.
 *
 * @example
 * timeInHindi("16:00"); // "शाम 4 बजे"
 * timeInHindi("19:30"); // "शाम 7:30 बजे"
 */
export function timeInHindi(time: string): string {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const past = minutes === 0 ? "" : `:${String(minutes).padStart(2, "0")}`;
  return `${partOfDay(hours)} ${hours % NOON || NOON}${past}${NBSP}बजे`;
}
