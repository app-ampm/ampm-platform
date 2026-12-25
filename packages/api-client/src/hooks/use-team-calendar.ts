import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  calendarLink,
  newCalendarLink,
  teamCalendar,
  type CalendarLink,
  type NewCalendarLink,
  type TeamCalendar,
  type TeamCalendarQuery,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { LATE_QUERY_KEY } from "./use-wedding-late";

/*
 * The team's calendar (TW-02, D-341), and the private link that puts it on a person's own phone. It gathers what a
 * dozen pages write, so it is asked for afresh whenever it is opened and while it stays on screen, and sits under what
 * is late, which a task, a payment or a wedding's status reads again as it changes.
 */

export const TEAM_CALENDAR_REFRESH_MS = 60_000;

const CALENDAR_PATH = "/projects-admin/calendar";
const LINK_PATH = `${CALENDAR_PATH}/link`;
const CALENDAR_QUERY_KEY = [...LATE_QUERY_KEY, "calendar"] as const;
const LINK_QUERY_KEY = ["calendar-link"] as const;

/**
 * What is on over some days, 42 at most. The days shown before stay until the next ones have come
 * (`isPlaceholderData`).
 *
 *   const calendar = useTeamCalendar({ from: "2027-04-01", to: "2027-04-30" });
 */
export function useTeamCalendar(
  { from, to }: TeamCalendarQuery,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<TeamCalendar>({
    queryKey: [...CALENDAR_QUERY_KEY, from, to],
    queryFn: ({ signal }) =>
      api.get(`${CALENDAR_PATH}?${new URLSearchParams({ from, to })}`, teamCalendar, signal),
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchInterval: TEAM_CALENDAR_REFRESH_MS,
    enabled,
  });
}

/**
 * Whether the reader has a link to their calendar, and since when; never the link itself, which is shown once.
 *
 *   const madeAt = useCalendarLink({ enabled: isOpen }).data?.madeAt;
 */
export function useCalendarLink({ enabled = true }: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<CalendarLink>({
    queryKey: LINK_QUERY_KEY,
    queryFn: ({ signal }) => api.get(LINK_PATH, calendarLink, signal),
    enabled,
  });
}

/** A link just made, by its whole address. */
export interface MadeCalendarLink {
  readonly madeAt: string;
  readonly url: string;
}

/**
 * Makes a new link, which ends the one before. Its address is in this answer and nowhere else.
 *
 *   const make = useMakeCalendarLink();
 *   make.mutate(undefined, { onSuccess: ({ url }) => setUrl(url) });
 */
export function useMakeCalendarLink() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<MadeCalendarLink, Error, void>({
    mutationFn: async () => {
      const options = { method: "POST", schema: newCalendarLink } as const;
      const { madeAt, path }: NewCalendarLink = await api.request(LINK_PATH, options);
      return { madeAt, url: api.mediaUrl(path) ?? path };
    },
    onSuccess: ({ madeAt }) => void queryClient.setQueryData(LINK_QUERY_KEY, { madeAt }),
    // Once shown, it is held by whoever asked and not in the cache.
    gcTime: 0,
  });
}

/**
 * Ends the link: every phone that reads the calendar through it stops.
 *
 *   const end = useEndCalendarLink();
 */
export function useEndCalendarLink() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<CalendarLink, Error, void>({
    mutationFn: () => api.request(LINK_PATH, { method: "DELETE", schema: calendarLink }),
    onSuccess: (link) => void queryClient.setQueryData(LINK_QUERY_KEY, link),
  });
}
