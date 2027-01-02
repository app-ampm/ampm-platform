import type { SaidJourney, TRAVEL_EN } from "./travel-copy.en";

/* The words of the journey and the room in Hindi, a part of `rsvp-copy.hi.ts`; for the same reader to go over. */

const at = (time: string | null): string => (time === null ? "" : `, ${time} बजे`);
const what = ({ mode, number }: SaidJourney): string => {
  if (mode === "road") return "सड़क से";
  if (mode === "train") return number === null ? "ट्रेन" : `ट्रेन ${number}`;
  return number ?? "फ़्लाइट";
};

const COUNTS = ["", "एक", "दो", "तीन", "चार", "पाँच", "छह"];

export const TRAVEL_HI: typeof TRAVEL_EN = {
  travel: {
    title: "आप कैसे आ रहे हैं?",
    titleRoom: "आप कहाँ ठहरेंगे?",
    later: "अभी तय नहीं? इसे खाली छोड़ दें, और बाद में इसी लिंक से बता दें।",
    ways: { arrival: "आने का सफ़र", departure: "वापसी का सफ़र" },
    modes: { flight: "फ़्लाइट", train: "ट्रेन", road: "सड़क से" },
    clear: "अभी पता नहीं",
    number: { flight: "फ़्लाइट नंबर", train: "ट्रेन नंबर" },
    ifKnown: "अगर पता हो",
    day: { arrival: "पहुँचने का दिन", departure: "वापस जाने का दिन" },
    time: {
      arrival: { flight: "उतरने का समय", train: "पहुँचने का समय", road: "लगभग किस समय" },
      departure: { flight: "उड़ने का समय", train: "छूटने का समय", road: "लगभग किस समय" },
    },
    car: {
      arrival: { flight: "हमें हवाई अड्डे से गाड़ी चाहिए", train: "हमें स्टेशन से गाड़ी चाहिए" },
      departure: { flight: "हमें हवाई अड्डे तक गाड़ी चाहिए", train: "हमें स्टेशन तक गाड़ी चाहिए" },
    },
    line: {
      arrival: (said) =>
        `${what(said)}, ${said.day} को ${said.mode === "road" ? "पहुँचेंगे" : "पहुँचेगी"}${at(said.time)}`,
      departure: (said) =>
        `${what(said)}, ${said.day} को ${said.mode === "road" ? "निकलेंगे" : "रवाना होगी"}${at(said.time)}`,
    },
    dayMissing: "दिन चुनें",
    chooseDay: "दिन चुनें",
    chooseTime: "समय चुनें",
    dayFar: "शादी के आसपास का कोई दिन चुनें",
    leavesFirst: "यह आपके पहुँचने के दिन से पहले है",
    nothing: "बताएँ कि आप कैसे आ-जा रहे हैं, या आपको कमरा चाहिए या नहीं",
    known: "यह RSVP टीम के पास है।",
    change: "इसे बदलने के लिए उनसे कहें",
    apart: "कोई अलग आ रहा है?",
    tellTeam: "RSVP टीम को बताएँ",
    next: "आगे, सब जाँचें",
    send: "RSVP टीम को भेजें",
    sending: "भेज रहे हैं…",
  },
  rooms: {
    question: "क्या आपको कमरा चाहिए?",
    answers: { yes: "हाँ", no: "नहीं" },
    wishes: "कौन साथ रहेगा, या और कुछ जो आप चाहें",
    wishesHelp: "जैसे निचली मंज़िल पर कमरा। RSVP टीम पूरी कोशिश करेगी।",
    kept: (count) =>
      count === 1 ? "आपके लिए एक कमरा रखा है" : `आपके लिए ${COUNTS[count] ?? count} कमरे रखे हैं`,
    changeWho: "साथ रहने वाले बदलें",
    said: { yes: "आपको कमरा चाहिए", no: "आपको कमरा नहीं चाहिए" },
    soon: "कमरा तय होने पर आप उसे यहाँ देखेंगे।",
  },
};
