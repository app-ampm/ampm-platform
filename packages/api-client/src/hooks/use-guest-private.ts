import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  guestNeedsWords,
  guestNotesRequest,
  guestSettings,
  householdNeeds,
  householdNotes,
  type GuestNeedsRequest,
  type GuestNeedsWords,
  type GuestNotesRequest,
  type GuestSettings,
  type GuestSettingsInput,
  type HouseholdNeeds,
  type HouseholdNotes,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { householdsKey, householdsPath, useReadGuestsAgain, weddingGuestsPath } from "./guest-keys";
import { guestSendingKey } from "./guest-message-keys";
import { WEDDINGS_PATH } from "./wedding-keys";

/*
 * The parts of a guest that few people read (AC-10.7, D-354), and how the wedding asks its guests. Each has a
 * permission and a route of its own, so a screen asks for one only when its reader holds that permission
 * (`enabled`), and shows nothing of the rest.
 */

interface PartOptions {
  readonly enabled?: boolean;
}

/** What people of a household are allergic to, and what helps them get about. Only those who said something. */
export function useHouseholdNeeds(
  projectId: string,
  householdId: string,
  { enabled = true }: PartOptions = {},
) {
  const api = useApiClient();
  return useQuery<HouseholdNeeds>({
    queryKey: [...householdsKey(projectId), householdId, "needs"],
    queryFn: ({ signal }) =>
      api.get(`${householdsPath(projectId)}/${householdId}/needs`, householdNeeds, signal),
    enabled,
  });
}

/** The whole of one guest's, and what the form opened with: what is left empty is cleared. */
export interface GuestNeedsWrite {
  readonly guestId: string;
  readonly body: GuestNeedsRequest;
}

export function useWriteGuestNeeds(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<GuestNeedsWords, Error, GuestNeedsWrite>({
    mutationFn: ({ guestId, body }) =>
      api.request(`${weddingGuestsPath(projectId)}/${guestId}/needs`, {
        method: "PUT",
        body,
        schema: guestNeedsWords,
      }),
    onSettled: readAgain,
  });
}

/** What the team notes on a household and on its people. */
export function useHouseholdNotes(
  projectId: string,
  householdId: string,
  { enabled = true }: PartOptions = {},
) {
  const api = useApiClient();
  return useQuery<HouseholdNotes>({
    queryKey: [...householdsKey(projectId), householdId, "notes"],
    queryFn: ({ signal }) =>
      api.get(`${householdsPath(projectId)}/${householdId}/notes`, householdNotes, signal),
    enabled,
  });
}

/** One note as a whole, on the household or, with `guestId`, on one of its people; empty clears it. */
export interface GuestNotesWrite {
  readonly guestId: string | null;
  readonly body: GuestNotesRequest;
}

export function useWriteGuestNotes(projectId: string, householdId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<GuestNotesRequest, Error, GuestNotesWrite>({
    mutationFn: ({ guestId, body }) => {
      const on = guestId
        ? `${weddingGuestsPath(projectId)}/${guestId}`
        : `${householdsPath(projectId)}/${householdId}`;
      return api.request(`${on}/notes`, { method: "PUT", body, schema: guestNotesRequest });
    },
    onSettled: readAgain,
  });
}

const settingsPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/guest-settings`;

/** Until when the wedding asks its guests, whom they ring, and what else they are asked. */
export function useGuestSettings(projectId: string, { enabled = true }: PartOptions = {}) {
  const api = useApiClient();
  return useQuery<GuestSettings>({
    queryKey: [...householdsKey(projectId), "settings"],
    queryFn: ({ signal }) => api.get(settingsPath(projectId), guestSettings, signal),
    enabled,
  });
}

export function useWriteGuestSettings(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<GuestSettings, Error, GuestSettingsInput>({
    mutationFn: (body) =>
      api.request(settingsPath(projectId), { method: "PUT", body, schema: guestSettings }),
    onSettled: () => {
      readAgain();
      // Without a phone nothing goes out, so what a batch would do is counted again.
      void queryClient.invalidateQueries({ queryKey: guestSendingKey(projectId) });
    },
  });
}
