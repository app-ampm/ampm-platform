import type {
  DietaryPreference,
  GuestAgeBand,
  GuestAnswerBy,
  GuestLinkSide,
  RsvpLinkState,
} from "@ampm/core";

import type { RsvpCopy } from "./rsvp-copy.en";
import { saidInHindi, timeInHindi } from "./rsvp-said.hi";
import { IDENTITY_HI } from "./identity-copy.hi";
import { TRAVEL_HI } from "./travel-copy.hi";

/*
 * Every word of the guest pages in Hindi, as people say them to family: "लिंक", "नंबर" and "टीम" stay as everybody
 * calls them. Somebody at AMPM who reads Hindi goes over docs/guest-pages-hindi.md, which is made from this file,
 * before a real guest does.
 */

const TOGETHER = ["", "एक", "दोनों", "तीनों", "चारों", "पाँचों", "छहों"];

const SIDES: Readonly<Record<GuestLinkSide, string>> = { bride: "वधू पक्ष", groom: "वर पक्ष" };

const AGES: Readonly<Record<GuestAgeBand, string>> = {
  adult: "बड़े",
  child: "बच्चा",
  infant: "शिशु",
};

const FOODS: Readonly<Record<DietaryPreference, string>> = {
  veg: "शाकाहारी",
  non_veg: "मांसाहारी",
  jain: "जैन",
  eggetarian: "अंडा, मांस नहीं",
  vegan: "वीगन",
  other: "कुछ और",
};

/** "आप चारों के नाम सूची में हैं।" */
function onTheList(count: number, of: number): string {
  if (of === 1) return "आपका नाम सूची में है।";
  if (count === 1) return "आप में से एक का नाम सूची में है।";
  if (count === of) return `आप ${TOGETHER[count] ?? `सभी ${count}`} के नाम सूची में हैं।`;
  return `आप में से ${count} के नाम सूची में हैं।`;
}

export const HI: RsvpCopy = {
  locale: "hi-IN",
  time: timeInHindi,
  said: saidInHindi,
  skip: "सीधे पेज पर जाएँ",
  metaTitle: "शादी का निमंत्रण",
  metaDescription: "अपने निमंत्रण का जवाब दें।",
  greeting: "शुभ विवाह",
  loading: "आपका निमंत्रण खुल रहा है…",
  steps: {
    back: "पीछे",
    count: (step, of) => `${step} / ${of}`,
    spoken: (step, of) => `चरण ${step}, कुल ${of}`,
  },
  welcome: {
    invites: ({ side, place, days }) => {
      const where = `${place || "शादी"} में आमंत्रित`;
      return side
        ? `${SIDES[side]} आपको ${where} करता है, ${days}।`
        : `दोनों परिवार आपको ${where} करते हैं, ${days}।`;
    },
    lead: "हमें बताएँ कि कौन आ रहा है और आप क्या खाते हैं। करीब तीन मिनट लगेंगे।",
    replyBy: (day) => `कृपया ${day} तक जवाब दें।`,
    reply: "निमंत्रण का जवाब दें",
    goOn: "अपना जवाब जारी रखें",
    opening: "खुल रहा है…",
    private: "आपका जवाब AMPM की टीम को मिलता है, और परिवार देखता है कि कौन आ रहा है।",
    notice: "गोपनीयता की सूचना",
  },
  help: {
    call: "मदद चाहिए? RSVP टीम को फ़ोन करें",
    callTeam: "RSVP टीम को फ़ोन करें",
    orCall: "या RSVP टीम को फ़ोन करें",
    nobody: "जिन्होंने आपको निमंत्रण भेजा है, उनसे पूछें।",
  },
  who: {
    title: "आप कौन हैं?",
    lead: (side) => `हम ${side ? `${SIDES[side]} में ` : ""}आपका निमंत्रण ढूँढेंगे।`,
    name: "आपका नाम",
    phone: "मोबाइल नंबर",
    phoneHelp: "वही नंबर जो परिवार के पास है। भारत से बाहर का नंबर हो तो + से शुरू करें।",
    find: "मेरा निमंत्रण ढूँढें",
    finding: "ढूँढ रहे हैं…",
    notUsLead: "हमें बताएँ कि आप कौन हैं, और RSVP टीम आपका निमंत्रण ढूँढ लेगी।",
    notUs: "RSVP टीम को भेजें",
  },
  code: {
    title: "अपना कोड लिखें",
    sent: {
      whatsapp: (phone) =>
        `अगर आपका नाम सूची में है, तो 6 अंकों का कोड ${phone} पर WhatsApp से आ रहा है।`,
      sms: (phone) => `अगर आपका नाम सूची में है, तो 6 अंकों का कोड ${phone} पर SMS से आ रहा है।`,
    },
    emailToo: "अगर परिवार ने हमें आपका ईमेल दिया है, तो कोड वहाँ भी जाता है।",
    emailOnly:
      "अगर आपका नाम सूची में है और परिवार ने हमें आपका ईमेल दिया है, तो 6 अंकों का कोड वहाँ आ रहा है।",
    field: "6 अंकों का कोड",
    help: "यह पाँच मिनट तक काम करता है।",
    open: "मेरा निमंत्रण खोलें",
    opening: "जाँच रहे हैं…",
    none: "मुझे कोड नहीं मिला",
    telling: "एक पल…",
    again: "नया कोड लें, या नंबर बदलें",
  },
  household: {
    title: "क्या यह आप हैं?",
    found: "आप मिल गए",
    invited: (count) => `${count} आमंत्रित`,
    yes: "हाँ, यह हम हैं",
    confirming: "खुल रहा है…",
    notUs: "यह हम नहीं हैं",
  },
  held: {
    title: "हम आपके निमंत्रण की पुष्टि करेंगे",
    body: "RSVP टीम के पास आपका नाम और नंबर है, और वह आपको फ़ोन करेगी।",
    again: "दूसरा नाम या नंबर आज़माएँ",
  },
  coming: {
    title: "कौन किसमें आ रहा है?",
    lead: "किसी को हटाने या वापस जोड़ने के लिए कार्यक्रम पर टैप करें।",
    leadTable: "जवाब बदलने के लिए उस पर दबाएँ।",
    all: (count) => (count === 1 ? "आ रहे हैं" : (TOGETHER[count] ?? `सभी ${count}`)),
    some: (count, of) => `${of} में से ${count}`,
    none: "नहीं आ रहे",
    ages: AGES,
    who: "कौन",
    table: "सबके जवाब",
    yes: "हाँ",
    no: "नहीं",
    notAsked: "इसमें आमंत्रित नहीं",
    next: "आगे, खाना",
    nextCheck: "आगे",
  },
  bring: {
    left: (count) => `आप ${count} और ${count === 1 ? "व्यक्ति" : "लोगों"} को ला सकते हैं।`,
    full: "आपके निमंत्रण में अब और जगह नहीं है। ज़्यादा के लिए RSVP टीम को फ़ोन करें।",
    open: "किसी को जोड़ें",
    name: "उनका नाम",
    nameMissing: "उनका नाम लिखें",
    age: "उम्र",
    add: "जोड़ें",
    cancel: "रहने दें",
    remove: "हटाएँ",
    removeOf: (name) => `हटाएँ: ${name}`,
  },
  meals: {
    title: "सब क्या खाते हैं?",
    missing: "चुनें कि वे क्या खाते हैं",
    eats: (name) => `${name} का खाना`,
    foods: FOODS,
    addNeeds: "एलर्जी या ज़रूरत बताएँ",
    needsOf: (name) => `${name} के लिए`,
    allergies: "एलर्जी, या जो खाना नहीं देना है",
    allergiesHelp: "आपने पहले जो बताया था, वह हमारे पास है।",
    help: "और कुछ जिससे मदद मिले",
    helpHelp: "जैसे व्हीलचेयर, या आगे की सीट।",
    private: "परिवार एलर्जी या ज़रूरतें कभी नहीं देखता।",
    next: "आगे, जाँचें",
    nextTravel: "आगे, आपका सफ़र",
    nextRoom: "आगे, आपका कमरा",
  },
  ...TRAVEL_HI,
  ...IDENTITY_HI,
  check: {
    title: "क्या यह सही है?",
    notComing: "नहीं आ रहे",
    notTo: (functions) => `${functions} में नहीं आ रहे`,
    allergies: (text) => `एलर्जी: ${text}`,
    help: (text) => `ज़रूरत: ${text}`,
    coming: "कौन किसमें आ रहा है",
    meals: "सब क्या खाते हैं",
    travelLater: {
      both: "आपका सफ़र, या आपका कमरा",
      travel: "आप कैसे आ रहे हैं",
      rooms: "आपको कमरा चाहिए या नहीं",
    },
    edit: "बदलें",
    whatsapp: "इस शादी की जानकारी हमें WhatsApp पर भेजें, उस नंबर पर जो परिवार ने दिया है",
    once: "भेजने के बाद इसे सिर्फ़ RSVP टीम बदल सकती है।",
    send: "हमारा जवाब भेजें",
    sending: "भेज रहे हैं…",
    openAgain: "पेज फिर से खोलें",
    question: "पहले कुछ पूछना है?",
    ask: "RSVP टीम से पूछें",
  },
  done: {
    title: (city) => `${city ?? "शादी"} में मिलते हैं`,
    nobodyTitle: "बताने के लिए धन्यवाद",
    nobody: "RSVP टीम को आपका जवाब मिल गया है।",
    onTheList,
    notSent: "आपके परिवार का जवाब पहले ही भेजा जा चुका है, इसलिए यहाँ किए गए बदलाव नहीं भेजे गए।",
    calendar: "मेरे कैलेंडर में जोड़ें",
    pdf: "कार्यक्रम की PDF (अंग्रेज़ी में)",
    opening: "एक पल रुकें…",
    reply: "आपका जवाब",
    travel: { both: "आपका सफ़र और कमरा", travel: "आपका सफ़र", rooms: "आपका कमरा" },
    tellTravel: "बताएँ कि आप कैसे आ-जा रहे हैं",
    tellRoom: "बताएँ कि आपको कमरा चाहिए या नहीं",
    changed: "कुछ बदल गया?",
    correct: "RSVP टीम को बताएँ",
  },
  ask: {
    title: "RSVP टीम से पूछें",
    lead: "वे आपको आपके चुने तरीके से जवाब देंगे।",
    changedTitle: "क्या बदला है?",
    changedLead: "RSVP टीम को बताएँ, वे आपका जवाब बदल देंगे।",
    message: "आपका संदेश",
    messageMissing: "अपना संदेश लिखें",
    answerBy: "हम आपको कैसे जवाब दें?",
    ways: {
      whatsapp: "WhatsApp",
      call: "फ़ोन",
      email: "ईमेल",
    } satisfies Record<GuestAnswerBy, string>,
    send: "RSVP टीम को भेजें",
    sending: "भेज रहे हैं…",
    sentTitle: "RSVP टीम को आपका संदेश मिल गया है",
    sent: {
      whatsapp: "वे WhatsApp पर जवाब देंगे, उसी नंबर पर जो परिवार ने हमें दिया है।",
      call: "वे उसी नंबर पर फ़ोन करेंगे जो परिवार ने हमें दिया है।",
      email: "वे उसी ईमेल पते पर जवाब देंगे जो परिवार ने हमें दिया है।",
    } satisfies Record<GuestAnswerBy, string>,
    back: "अपने जवाब पर वापस जाएँ",
  },
  gone: {
    title: "यह लिंक अब काम नहीं करता",
    body: {
      stopped: "इसकी जगह नया लिंक आ गया है। अगर आपने जवाब भेज दिया है, तो वह सुरक्षित है।",
      expired: "यह बहुत पुराना हो गया है। अगर आपने जवाब भेज दिया है, तो वह सुरक्षित है।",
      over: "शादी हो चुकी है, इसलिए अब जवाब देने की ज़रूरत नहीं है।",
      unknown:
        "जिस संदेश में यह आया था, वहीं से इसे फिर खोलें। हो सकता है इसका कुछ हिस्सा छूट गया हो।",
    } satisfies Record<Exclude<RsvpLinkState, "open">, string>,
    ask: "नया लिंक पाएँ",
    askLead: "हमें बताएँ कि आप कौन हैं। नया लिंक उसी नंबर पर जाएगा जो परिवार ने हमें दिया है।",
    send: "नया लिंक माँगें",
    sending: "भेज रहे हैं…",
    askedTitle: "हमने RSVP टीम को बता दिया है",
    asked:
      "वे नया लिंक उसी नंबर पर भेजेंगे जो परिवार ने हमें दिया है, ताकि वह सिर्फ़ आप तक पहुँचे।",
  },
  noLink: {
    title: "अपना निमंत्रण खोलें",
    body: "जिस संदेश में आपका निमंत्रण आया था, उसका लिंक खोलें।",
  },
  unreachable: { title: "हम आपका निमंत्रण नहीं खोल पाए" },
  broken: {
    metaTitle: "कुछ गड़बड़ हुई",
    title: "हमारी तरफ़ कुछ गड़बड़ हुई",
    body: "आपके जवाब अब भी इस फ़ोन या कंप्यूटर पर हैं। फिर कोशिश करें।",
    retry: "फिर कोशिश करें",
    home: "अपने निमंत्रण पर वापस जाएँ",
  },
  notFound: {
    title: "यह पेज यहाँ नहीं है",
    body: "आपके जवाब अब भी इस फ़ोन या कंप्यूटर पर हैं।",
    back: "अपने निमंत्रण पर वापस जाएँ",
  },
  errors: {
    network: "आप ऑफ़लाइन हैं, या नेटवर्क कमज़ोर है। फिर कोशिश करें।",
    unexpected: "हमारी तरफ़ कुछ गड़बड़ हुई। फिर कोशिश करें।",
    tooMany: "बहुत बार कोशिश हो चुकी है। थोड़ा रुककर फिर कोशिश करें।",
    retry: "फिर कोशिश करें",
    retryIn: (left) => `${left} में फिर कोशिश करें`,
  },
  botCheck: {
    checking: "जाँच रहे हैं कि आप रोबोट नहीं हैं…",
    passed: "जाँच हो गई। आगे बढ़ें।",
    failed: "हम यह जाँच नहीं कर पाए कि आप रोबोट नहीं हैं।",
    unsupported:
      "इस ब्राउज़र में जाँच नहीं हो सकती। अपना लिंक दूसरे ब्राउज़र में खोलें, या हमें फ़ोन करें।",
    retry: "फिर जाँचें",
  },
};
