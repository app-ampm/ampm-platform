import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  weddingFileList,
  type DocumentLinkView,
  type WeddingFileList,
  type WeddingFileUploadQuery,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * Every file of one wedding, as the team reads it (TW-44, D-339): what is kept with the wedding itself, and what hangs on
 * its invoices, contracts and prices. Every change answers with the whole list, so the page shows it at once. The
 * family's own view of them is in `use-client-files.ts`.
 */

/** Everything read about one wedding's files hangs under this. */
export const weddingFilesKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "files"] as const;

const filesPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/files`;

/**
 * The files of a wedding this person may open, newest first.
 *
 *   const files = useWeddingFiles(wedding.id).data?.items;
 */
export function useWeddingFiles(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingFileList>({
    queryKey: weddingFilesKey(projectId),
    queryFn: ({ signal }) => api.get(filesPath(projectId), weddingFileList, signal),
  });
}

/** After a change the list is the answer; after a refused one it is read again, since it was out of date. */
function useAfterFileWrite(projectId: string) {
  const queryClient = useQueryClient();
  const queryKey = weddingFilesKey(projectId);
  return {
    onSuccess: (list: WeddingFileList) => void queryClient.setQueryData(queryKey, list),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  };
}

export interface WeddingFileUpload extends WeddingFileUploadQuery {
  readonly file: BodyInit;
}

const uploadSearch = ({ type, title, replaces }: WeddingFileUploadQuery): string =>
  new URLSearchParams({ type, title, ...(replaces ? { replaces } : {}) }).toString();

/**
 * Keep a file with a wedding, for the team alone until somebody shares it. With `replaces`, a newer copy of the one it
 * names; the family goes on opening the copy it was given.
 *
 *   const add = useAddWeddingFile(wedding.id);
 *   add.mutate({ type: "floor_plan", title: "Seating, Sangeet", file: picked.file });
 */
export function useAddWeddingFile(projectId: string) {
  const api = useApiClient();
  return useMutation<WeddingFileList, Error, WeddingFileUpload>({
    mutationFn: ({ file, ...query }) =>
      api.upload(`${filesPath(projectId)}?${uploadSearch(query)}`, {
        body: file,
        contentType: "application/octet-stream",
        schema: weddingFileList,
      }),
    ...useAfterFileWrite(projectId),
  });
}

/** What can be done with a file kept with the wedding itself: the family sees it, sees it no more, or it is gone. */
export type WeddingFileMove = "share" | "take-back" | "remove";

/**
 * Share a file with the family, take it back from them, or take it off the wedding.
 *
 *   const move = useMoveWeddingFile(wedding.id);
 *   move.mutate({ fileId: file.id, move: "share" });
 */
export function useMoveWeddingFile(projectId: string) {
  const api = useApiClient();
  return useMutation<
    WeddingFileList,
    Error,
    { readonly fileId: string; readonly move: WeddingFileMove }
  >({
    mutationFn: ({ fileId, move }) => {
      const own = `${filesPath(projectId)}/${fileId}`;
      return move === "remove"
        ? api.request(own, { method: "DELETE", schema: weddingFileList })
        : api.request(`${own}/${move}`, { method: "POST", schema: weddingFileList });
    },
    ...useAfterFileWrite(projectId),
  });
}

/**
 * Mint a 15-minute link to a copy of a file, by its id: a mutation, not a query, since every link is written down.
 *
 *   const link = useWeddingFileLink(wedding.id);
 *   <OpenLinkButton mint={link} target={file.id} … />
 */
export function useWeddingFileLink(projectId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (fileId) => {
      const path = `${filesPath(projectId)}/${fileId}/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
