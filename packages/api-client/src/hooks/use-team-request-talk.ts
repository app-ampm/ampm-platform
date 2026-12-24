import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  clientRequestMessage,
  clientRequestMessagePage,
  clientRequestNote,
  clientRequestNotePage,
  type ClientRequestMessage,
  type ClientRequestNote,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList } from "./use-cursor-list";
import { readTeamRequestsAgain, teamRequestKey, teamRequestPath } from "./use-team-requests";

/*
 * What is said about a family's request (TW-42): the thread, which the family reads, and the team's own notes,
 * which it never does. They are two lists of two routes, so neither can be taken for the other.
 */

const messagesKey = (requestId: string) => [...teamRequestKey(requestId), "messages"] as const;
const notesKey = (requestId: string) => [...teamRequestKey(requestId), "notes"] as const;

const pageOf = (path: string, cursor: string | undefined): string =>
  cursor ? `${path}?cursor=${cursor}` : path;

/** What was said between the family and AMPM since it was asked, oldest first. */
export function useTeamRequestMessages(requestId: string) {
  const api = useApiClient();
  return useCursorList<ClientRequestMessage>(messagesKey(requestId), (cursor, signal) =>
    api.get(
      pageOf(`${teamRequestPath(requestId)}/messages`, cursor),
      clientRequestMessagePage,
      signal,
    ),
  );
}

/** Write to the family without moving the request. Read again even when refused: it may be finished by now. */
export function useWriteToFamily(requestId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ClientRequestMessage, Error, string>({
    mutationFn: (body) =>
      api.request(`${teamRequestPath(requestId)}/messages`, {
        method: "POST",
        body: { body },
        schema: clientRequestMessage,
      }),
    onSettled: () => readTeamRequestsAgain(queryClient),
  });
}

/** What the team said among itself about it, oldest first. */
export function useRequestNotes(requestId: string) {
  const api = useApiClient();
  return useCursorList<ClientRequestNote>(notesKey(requestId), (cursor, signal) =>
    api.get(pageOf(`${teamRequestPath(requestId)}/notes`, cursor), clientRequestNotePage, signal),
  );
}

/** Leave the team a note; whoever has the request is told. */
export function useAddRequestNote(requestId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ClientRequestNote, Error, string>({
    mutationFn: (body) =>
      api.request(`${teamRequestPath(requestId)}/notes`, {
        method: "POST",
        body: { body },
        schema: clientRequestNote,
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: notesKey(requestId) }),
  });
}
