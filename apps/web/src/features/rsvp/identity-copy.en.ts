import type { IdentityDocumentKind } from "@ampm/core";

/** Why a picture was not taken, as far as a guest can do something about it. */
export type FileFault = "missing" | "kind" | "size" | "unread";

/* The words of sending an ID (AC-10.9, D-393) in English, a part of the guest pages' catalogue (`rsvp-copy.en.ts`). */
export const IDENTITY_EN = {
  identity: {
    title: "Send an ID for the hotel",
    lead: "The hotel asks every grown-up for an ID at check-in. Send it now, and there’s less to do at the desk.",
    whose: "Whose ID is it?",
    whoseMissing: "Choose whose ID it is",
    choose: "Choose one",
    kind: "What are you sending?",
    kinds: {
      passport: "Passport",
      voter_id: "Voter ID",
      driving_licence: "Driving licence",
      other: "Something else",
    } satisfies Record<IdentityDocumentKind, string>,
    noAadhaar: "Please don’t send an Aadhaar card. AMPM never takes one.",
    otherName: "What is it?",
    reference: "Last 4 characters of its number",
    referenceHelp: "Never the whole number.",
    country: "Country it’s from",
    expires: "Valid until",
    chooseDay: "Choose a day",
    optional: "optional",
    file: "Its photo",
    fileHelp: "The side with the photo and the name, with all four corners in the picture.",
    chooseFile: "Choose a photo or PDF",
    changeFile: "Choose another",
    chosen: (name: string) => `Chosen: ${name}`,
    faults: {
      missing: "Choose a photo or PDF",
      kind: "Send a photo (JPEG or PNG) or a PDF.",
      size: "This file is over 10 MB. Send a smaller one.",
      unread: "We couldn’t use this file. Take the photo again, or send a PDF without a password.",
    } satisfies Record<FileFault, string>,
    consent: (name: string | null) =>
      `${name ?? "The person it belongs to"} agrees that AMPM keeps this ID for the check-in, and deletes it 30 days after they leave.`,
    send: "Send the ID",
    sending: "Sending…",
    got: (name: string) => `We have ${name}’s ID. Now the next one.`,
    here: "We have it",
    due: "Still to send",
    section: "ID for the hotel",
  },
};
