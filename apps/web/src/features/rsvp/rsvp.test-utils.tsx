import type { ComponentType } from "react";
import type { RsvpHousehold, RsvpOpenAnswer, RsvpWedding } from "@ampm/core";
import { mount, type Mounted } from "@ampm/web-forms/testing";
import { settle } from "@/lib/page.test-utils";

import { readDraft, type RsvpDraft } from "./rsvp-draft";
import { RsvpProvider } from "./rsvp-provider";
import { RSVP_DRAFT_KEY, RSVP_LINK_KEY, RSVP_SESSION_KEY } from "./rsvp-session";

export { answering, refusal, settle, typeInto } from "@/lib/page.test-utils";

/*
 * The guest pages as a browser holds them: the real provider, the tab's own storage, and an API that answers what a
 * test says (@/lib/page.test-utils). Made-up people only. Imported by tests only; a file using it mocks `next/navigation` and the bot check.
 */

export const SECRET = `rvl_${"a".repeat(43)}`;
export const SESSION = `rvs_${"b".repeat(43)}`;

const id = (n: number) => `0192f1a0-0000-7000-8000-${String(n).padStart(12, "0")}`;
export const ROHAN = id(1);
export const MEERA = id(2);
export const MEHENDI = id(11);
export const SANGEET = id(12);

export const WEDDING: RsvpWedding = {
  name: "Rhea & Aarav",
  hotel: "The Lake Pavilion",
  city: "Udaipur",
  dateFrom: "2027-04-24",
  dateTo: "2027-04-26",
  replyBy: "2027-04-01",
  asksTravel: false,
  asksRooms: false,
};
export const CONTACT = { phone: "+919820011122", hours: "10 am to 7 pm" };

/** An open link of one household. */
export const OPEN: RsvpOpenAnswer = {
  state: "open",
  scope: "household",
  side: null,
  language: "en",
  wedding: WEDDING,
  contact: CONTACT,
};
/** An open link of the bride's side, which many hold. */
export const SHARED: RsvpOpenAnswer = { ...OPEN, scope: "side", side: "bride", language: null };

/** A link that opens nothing any more. */
export const goneAs = (state: RsvpOpenAnswer["state"]): RsvpOpenAnswer => ({
  state,
  scope: null,
  side: null,
  language: null,
  wedding: null,
  contact: CONTACT,
});

export const FOUND = {
  result: "found",
  sessionToken: SESSION,
  household: { name: "The Kapoor household", guests: 2 },
};

/** Rohan, asked to both functions, and Meera, asked to the sangeet and known not to come. */
export const HOUSEHOLD: RsvpHousehold = {
  name: "The Kapoor household",
  guests: [
    {
      id: ROHAN,
      firstName: "Rohan",
      lastName: "Kapoor",
      ageBand: "adult",
      dietaryPreference: null,
      answers: [
        { functionId: MEHENDI, isComing: null },
        { functionId: SANGEET, isComing: null },
      ],
    },
    {
      id: MEERA,
      firstName: "Meera",
      lastName: null,
      ageBand: "child",
      dietaryPreference: null,
      answers: [{ functionId: SANGEET, isComing: false }],
    },
  ],
  functions: [
    { id: MEHENDI, name: "Mehendi", kind: "mehendi", date: "2027-04-24", startTime: "15:00" },
    { id: SANGEET, name: "Sangeet", kind: "sangeet", date: "2027-04-25", startTime: null },
  ],
  mayAdd: 0,
  canEmail: false,
  takesWhatsapp: false,
  sentAt: null,
  travel: null,
  rooms: null,
  identity: null,
  wedding: WEDDING,
  contact: CONTACT,
};

/** A tab whose guest said the household is theirs, or has still to say so. */
export function signedIn(isConfirmed = true, draft?: RsvpDraft): void {
  const { sessionToken: token, household } = FOUND;
  window.sessionStorage.setItem(RSVP_LINK_KEY, SECRET);
  window.sessionStorage.setItem(
    RSVP_SESSION_KEY,
    JSON.stringify({ token, household, isConfirmed }),
  );
  if (draft) window.sessionStorage.setItem(RSVP_DRAFT_KEY, JSON.stringify(draft));
}

/** What the tab still holds of the reply. */
export const keptDraft = (): RsvpDraft => readDraft(window.sessionStorage);

/** A guest page under the pages' own layout, once its first calls have answered. */
export async function open(Page: ComponentType, hash = `#k=${SECRET}`): Promise<Mounted> {
  window.history.replaceState(null, "", `/rsvp${hash}`);
  const page = await mount(
    <RsvpProvider>
      <Page />
    </RsvpProvider>,
  );
  await settle();
  return page;
}
