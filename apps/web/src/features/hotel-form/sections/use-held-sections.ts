import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useHotelFormForgotten, useIsOnline, useSaveHotelFormSection } from "@ampm/api-client";
import { hotelFormStateOf, type HotelFormDraftView } from "@ampm/core";

import type { HotelFormFlow } from "../use-hotel-form-flow";
import { HeldSections, type FormSession, type HeldStatuses } from "./held-sections";

/**
 * The flow's session as a save asks for it: the token, and whose it is: the code's person the moment it
 * opened the session, else (a session kept from before a reload) the person `me` names.
 *
 * @example
 * formSessionOf(flow); // { token: "hfs_…", personId: "0192f3a0-…" }
 */
export function formSessionOf(flow: HotelFormFlow): FormSession {
  return { token: flow.state.session, personId: flow.state.personId ?? flow.me.data?.personId };
}

/**
 * Before the tab closes while a section has text not saved, the browser asks the person whether to leave;
 * when the page is hidden (another tab, the phone locked) or closed, what waits is saved at once, with
 * keepalive so the browser can finish it after the page has gone. Leaving the form's pages altogether
 * saves what waits too.
 */
function usePageLeave(sections: HeldSections) {
  useEffect(() => {
    const ask = (event: BeforeUnloadEvent) => {
      if (sections.hasPending()) event.preventDefault();
    };
    const hide = () => sections.flushAll({ keepalive: true });
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hide();
    };
    window.addEventListener("beforeunload", ask);
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("beforeunload", ask);
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", onVisibility);
      sections.flushAll({ keepalive: false });
    };
  }, [sections]);
}

/**
 * Without a signal a save fails and says so at once; once the signal is back, what was not saved goes by
 * itself, with nothing for the person to press.
 */
function useSignalReturn(sections: HeldSections) {
  const isOnline = useIsOnline();
  useEffect(() => {
    if (isOnline) sections.flushAll({ keepalive: false });
  }, [sections, isOnline]);
}

/**
 * Tells the held sections of each read of the draft: once one says the request takes answers again (AMPM
 * asked for changes), a section a save found locked opens for editing (review fix F4).
 */
function useDraftReads(sections: HeldSections, draft: HotelFormDraftView | undefined) {
  const readAt = draft?.readAt;
  const isEditable = draft !== undefined && hotelFormStateOf(draft.request.status) === "ready";
  useEffect(() => {
    if (readAt !== undefined) sections.draftRead({ readAt, isEditable });
  }, [sections, readAt, isEditable]);
}

/**
 * The form's held sections (D-190 §5, review fixes E1, E4, E5, F4), made once by the layout: every save
 * goes through the api-client's section save inside the flow's session, a session refused on the way is
 * handed to the flow (which asks for a new code in place), and the held sections are dropped when the form
 * is forgotten (sign-out, every consent withdrawn, HF-08) or someone else signs in. The same person's new
 * code sends what waited for it, as does the signal once it is back, and a draft that takes answers again
 * opens a section a save found locked.
 *
 *   const sections = useHeldSections(flow);
 */
export function useHeldSections(flow: HotelFormFlow): HeldSections {
  const { mutateAsync } = useSaveHotelFormSection();
  const live = useRef({ flow, mutateAsync });
  useEffect(() => {
    live.current = { flow, mutateAsync };
  });
  const [sections] = useState(
    () =>
      new HeldSections({
        save: (call) => live.current.mutateAsync(call),
        session: () => formSessionOf(live.current.flow),
        refuseSession: (error) => {
          live.current.flow.refuseSession(error);
        },
      }),
  );
  useHotelFormForgotten(sections.drop);
  const { token, personId } = formSessionOf(flow);
  useEffect(() => {
    sections.sessionChanged({ token, personId });
  }, [sections, token, personId]);
  useDraftReads(sections, flow.draft.data);
  useSignalReturn(sections);
  usePageLeave(sections);
  return sections;
}

const NO_STATUSES: HeldStatuses = {};
const noStatuses = (): HeldStatuses => NO_STATUSES;
const listenToNothing = () => () => undefined;

/**
 * Which sections still have text not saved, for the overview's list; none without held sections (a page
 * rendered on its own, as the server sends it).
 *
 *   const pending = useHeldStatuses(site.sections);
 */
export function useHeldStatuses(sections: HeldSections | undefined): HeldStatuses {
  return useSyncExternalStore(
    sections?.subscribe ?? listenToNothing,
    sections?.statuses ?? noStatuses,
    noStatuses,
  );
}
