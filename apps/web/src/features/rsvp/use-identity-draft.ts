import { useState } from "react";
import type { RsvpHousehold } from "@ampm/core";

import {
  askedForIdentity,
  NO_IDENTITY,
  type AskedPerson,
  type IdentityForm,
  type IdentityErrors,
  type IdentityField,
} from "./identity";

const NONE: IdentityErrors = {};

/** Whose it is; where only one person is left, it is theirs. */
function whoseOf({ guestId }: IdentityForm, due: readonly AskedPerson[]): string {
  if (due.some(({ id }) => id === guestId)) return guestId;
  return due.length === 1 ? (due[0]?.id ?? "") : "";
}

/**
 * An ID as it is filled in, and what the last try to send it found. It lives in the open page alone: nothing of it is
 * kept in the tab, as the rest of a reply is.
 *
 *   const { draft, set, errorOf, due } = useIdentityDraft(household);
 */
export function useIdentityDraft(household: RsvpHousehold) {
  const [held, setHeld] = useState(NO_IDENTITY);
  // The keyboard goes to what the last try found; what is said under a field goes as soon as it is changed.
  const [tried, setTried] = useState(NONE);
  const [changed, setChanged] = useState<readonly string[]>([]);
  const asked = askedForIdentity(household);
  const due = asked.filter(({ isReceived }) => !isReceived);
  const draft = { ...held, guestId: whoseOf(held, due) };
  return {
    ...{ draft, asked, due, tried },
    person: due.find(({ id }) => id === draft.guestId),
    errorOf: (field: IdentityField) => (changed.includes(field) ? undefined : tried[field]),
    set: (change: Partial<IdentityForm>) => {
      setHeld((from) => ({ ...from, ...change }));
      setChanged((from) => [...from, ...Object.keys(change)]);
    },
    setErrors: (found: IdentityErrors) => {
      setTried(found);
      setChanged([]);
    },
  };
}
