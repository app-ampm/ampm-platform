/*
 * The hotel form's words (HF-01 to HF-03, HF-08 and what the overview kept of the signed-in page; D-189
 * §8), in one place until the public site's i18n arrives; the overview's and the sections' own words are
 * in overview-copy.ts, sections-copy.ts and sections/section-fields-copy.ts. Nothing here names a hotel:
 * before a code the page knows only the link's state, and after it only AMPM's label, note and status.
 * The validation messages are core's schemas'; the refusals the API raises (HOTEL_FORM_ERRORS) are shown
 * as the API words them.
 */

export const HOTEL_FORM_COPY = {
  metaTitle: "Hotel information form · AMPM",
  metaDescription: "Share your hotel’s details with AMPM’s wedding planners.",
  /** Whom the form is for, at the end of its bar. */
  audience: "For hotels",
  footer: "AMPM plans destination weddings in India.",
  step: (number: number, of: number) => `Step ${number} of ${of}`,
  loading: "Opening your link…",
  helpPrefix: "Need help?",
  helpFallback: "Ask the AMPM colleague who sent you this link.",
  linkUntil: (day: string) => `This link works until ${day}.`,
  moment: (day: string, time: string) => `on ${day} at ${time}`,
  today: (time: string) => `today at ${time}`,
  openingForm: "Opening your form…",
  welcome: {
    title: "Tell AMPM about your hotel",
    lead: "AMPM plans destination weddings in India. This form collects what our planners need to recommend your property to couples: rooms, venues, food and beverage, booking terms, photos and floor plans.",
    facts: [
      "It takes about 20 minutes in all, and you need not finish in one go: open this link again to carry on where you left off.",
      "Colleagues can help. Share this link with them; each gives their own name and mobile.",
      "Anyone who has this link can see what is entered here, so share it only with your hotel’s team.",
    ],
    locked: "Your hotel’s answers are with AMPM. Sign in to see where the request stands.",
    statusOnly: (day: string) =>
      `This request is complete. Until ${day} you can sign in to see its status; no one new can join it.`,
    inAppBrowser:
      "Opened this from WhatsApp, Gmail or another app? If the page misbehaves, use that app’s menu to open it in Chrome or Safari.",
    start: "Start",
    signedOut: "You’re signed out. Enter a new code whenever you want to carry on.",
  },
  details: {
    title: "Your details",
    lead: "So AMPM knows who supplied each answer. Next, we give you a 6-digit code for your mobile.",
    fullName: "Your name",
    designation: "Designation",
    designationPlaceholder: "Choose one",
    designationOther: "Your designation",
    designationOtherHelp: "As it appears on your business card.",
    mobile: "Mobile number",
    mobileHelp: "An Indian mobile. Colleagues each use their own.",
    notice: "I have read the privacy notice and accept it",
    noticeRequired: "Tick the box to accept the privacy notice",
    readNotice: "Read the privacy notice",
    send: "Send me a code",
    sending: "Sending…",
    back: "Back",
  },
  botCheck: {
    checking: "Running a quick security check before we send your code…",
    passed: "Security check passed. You can ask for your code.",
    failed: "The security check did not finish. Check your connection, then try again.",
    unsupported: "This browser cannot run our security check. Please try another browser.",
    retry: "Try the check again",
  },
  code: {
    title: "Enter your code",
    sentBySms: (mobile: string) => `We sent a 6-digit code to ${mobile}`,
    shownFor: (mobile: string) => `Your code for ${mobile}`,
    spokenMobile: (last: string) => `your mobile number ending in ${last}`,
    change: "Change",
    changeLabel: "Change your details",
    shownTitle: "Your one-time code",
    shownCaption:
      "Shown here until AMPM sends codes by text message, so it does not prove the mobile is yours.",
    useShown: "Use this code",
    field: "6-digit code",
    lifetime: "The code works for 5 minutes.",
    verify: "Continue",
    verifying: "Checking…",
    resend: "Send a new code",
    resendIn: (time: string) => `Send a new code in ${time}`,
    sending: "Sending a new code…",
  },
  signedIn: {
    signedInAs: "Signed in as",
    defaultTitle: "Your hotel’s information request",
    noteHeading: "A note from AMPM",
    statusLabel: "Status",
    status: {
      open: "Open",
      changes_requested: "Changes requested",
      submitted: "Sent",
      in_review: "Being checked",
      merged: "Complete",
    },
    detailsHeading: "Your details",
    edit: "Edit your details",
    save: "Save",
    saving: "Saving…",
    saved: "Saved.",
    cancel: "Cancel",
    nothingChanged: "Change your name or your designation first.",
    signOut: "Sign out",
    signingOut: "Signing out…",
    /** Sign out pressed while sections still have changes not saved (D-190 §5, review fix F2). */
    signOutPending: {
      heading: "Some of your changes aren’t saved yet",
      body: "Signing out now drops the changes not saved in these sections. Stay signed in to let them save, or open a section to see why it can’t.",
      confirm: "Sign out anyway",
      stay: "Stay signed in",
    },
    loading: "Loading your request…",
    reverifyHeading: "Enter a new code to continue",
  },
  gone: {
    title: "This link isn’t active",
    body: "It may have expired, been replaced or been closed. Ask AMPM for a new one.",
    contact: "Contact AMPM",
  },
  closed: {
    title: "AMPM has closed this request",
    body: "There’s nothing more for you to do here. If you did not expect this, ask AMPM.",
  },
  unreachable: {
    title: "We couldn’t open your link",
  },
  noLink: {
    title: "This page needs your link",
    body: "Open the full link AMPM sent you, from the email or message it came in. If it still doesn’t work, ask AMPM for a new one.",
  },
  notFound: {
    title: "This page isn’t part of the form",
    body: "The address may be mistyped. Go back to the overview to find the section you need.",
    back: "Back to the overview",
  },
  errors: {
    network: "We couldn’t reach AMPM. Check your connection and try again.",
    unexpected: "Something went wrong on our side. Please try again in a few minutes.",
    tooMany: "Too many tries in a short time. Please wait, then try again.",
    retry: "Try again",
    retryIn: (time: string) => `Try again in ${time}`,
    reload: "Reload the page",
  },
} as const;
