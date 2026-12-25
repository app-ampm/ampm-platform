import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTellRsvpTravel } from "@ampm/api-client";
import type { TravelDirection } from "@ampm/core";
import { useFocusFirstError } from "@ampm/web-forms";

import type { HouseholdPageProps } from "./household-gate";
import { useRsvpCopy } from "./rsvp-copy";
import { withoutTravel, withRoom, withWay, type TravelDraft, type WayDraft } from "./rsvp-draft";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { travelErrors, travelOf, type TravelErrors } from "./travel";
import { useReplyRefused } from "./use-reply-refused";

const NONE: TravelErrors = {};

/**
 * The journey and the room as they are filled in (GR-05), kept in the tab. Before the reply they go on to the check
 * with it; after it they are told on their own.
 *
 *   const { form, travel, errors, setWay, setRoom } = useTravelForm(props);
 */
export function useTravelForm({ household, sessionToken }: HouseholdPageProps) {
  const { travel: copy } = useRsvpCopy();
  const router = useRouter();
  const { draft, edit } = useRsvpSite();
  const { mutateAsync, isPending } = useTellRsvpTravel();
  const { notice, onError, say } = useReplyRefused(sessionToken);
  // What the last try found: the keyboard goes to it. What is shown under a field goes as soon as it is right.
  const [tried, setTried] = useState<TravelErrors | null>(null);
  const ref = useFocusFirstError(tried ?? NONE);
  const tell = () => {
    const body = travelOf(household, draft);
    if (body === null) return say(copy.nothing);
    say(null);
    return mutateAsync({ sessionToken, body }).then(() => {
      edit(withoutTravel);
      router.push(RSVP_ROUTES.done);
    }, onError);
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const found = travelErrors(household, draft);
    setTried(found);
    if (Object.keys(found).length > 0) return;
    if (household.sentAt === null) router.push(RSVP_ROUTES.check);
    else void tell();
  };
  return {
    form: { ref, onSubmit },
    travel: draft.travel,
    errors: tried === null ? NONE : travelErrors(household, draft),
    notice,
    isSending: isPending,
    setWay: (way: TravelDirection, change: Partial<WayDraft>) =>
      edit((from) => withWay(from, way, change)),
    setRoom: (change: Partial<Pick<TravelDraft, "needsRoom" | "wishes">>) =>
      edit((from) => withRoom(from, change)),
  };
}

export type TravelForm = ReturnType<typeof useTravelForm>;
