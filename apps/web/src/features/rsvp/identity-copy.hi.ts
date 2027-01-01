import type { IDENTITY_EN } from "./identity-copy.en";

/* The words of sending an ID in Hindi, a part of `rsvp-copy.hi.ts`; for the same reader to go over. */
export const IDENTITY_HI: typeof IDENTITY_EN = {
  identity: {
    title: "होटल के लिए पहचान पत्र भेजें",
    lead: "होटल चेक-इन के समय हर बड़े व्यक्ति से पहचान पत्र माँगता है। अभी भेज दें, तो वहाँ कम समय लगेगा।",
    whose: "यह किसका पहचान पत्र है?",
    whoseMissing: "चुनें कि यह किसका पहचान पत्र है",
    choose: "एक चुनें",
    kind: "आप क्या भेज रहे हैं?",
    kinds: {
      passport: "पासपोर्ट",
      voter_id: "वोटर कार्ड",
      driving_licence: "ड्राइविंग लाइसेंस",
      other: "कुछ और",
    },
    noAadhaar: "कृपया आधार कार्ड न भेजें। AMPM उसे कभी नहीं लेता।",
    otherName: "यह क्या है?",
    reference: "उसके नंबर के आख़िरी 4 अक्षर",
    referenceHelp: "पूरा नंबर कभी नहीं।",
    country: "किस देश का है",
    expires: "कब तक मान्य है",
    chooseDay: "दिन चुनें",
    optional: "ज़रूरी नहीं",
    file: "उसकी फ़ोटो",
    fileHelp: "वह तरफ़ जिस पर फ़ोटो और नाम है, चारों कोने तस्वीर में दिखें।",
    chooseFile: "फ़ोटो या PDF चुनें",
    changeFile: "दूसरी चुनें",
    chosen: (name) => `चुनी गई: ${name}`,
    faults: {
      missing: "फ़ोटो या PDF चुनें",
      kind: "फ़ोटो (JPEG या PNG) या PDF भेजें।",
      size: "यह फ़ाइल 10 MB से बड़ी है। छोटी फ़ाइल भेजें।",
      unread: "हम यह फ़ाइल नहीं ले पाए। फ़ोटो फिर खींचें, या बिना पासवर्ड वाली PDF भेजें।",
    },
    consent: (name) =>
      `${name ?? "यह जिनका पहचान पत्र है, वे"} सहमत हैं कि AMPM इसे चेक-इन के लिए रखे, और उनके जाने के 30 दिन बाद मिटा दे।`,
    send: "पहचान पत्र भेजें",
    sending: "भेज रहे हैं…",
    got: (name) => `${name} का पहचान पत्र हमें मिल गया है। अब अगला।`,
    here: "हमें मिल गया है",
    due: "भेजना बाकी है",
    section: "होटल के लिए पहचान पत्र",
  },
};
