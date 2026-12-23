import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  familyFileList,
  type DocumentLinkView,
  type FamilyFileList,
  type FamilyFileUploadQuery,
  type ProgrammeFileRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";

/*
 * The files of a wedding, as its own family opens them (CP-38, D-339): what AMPM shared, what they sent, and the papers of
 * what they were sent already; and its programme as a file. Each opens by a link that works for 15 minutes.
 */

/** Everything a family reads of one wedding's files hangs under this, and this under their weddings. */
export const clientFilesKey = (projectId: string) =>
  [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "files"] as const;

const weddingPath = (projectId: string): string => `/projects/weddings/${projectId}`;

/**
 * The files the family may open, newest first.
 *
 *   const files = useClientFiles(wedding.id).data?.items;
 */
export function useClientFiles(projectId: string) {
  const api = useApiClient();
  return useQuery<FamilyFileList>({
    queryKey: clientFilesKey(projectId),
    queryFn: ({ signal }) => api.get(`${weddingPath(projectId)}/files`, familyFileList, signal),
  });
}

export interface ClientFileUpload extends FamilyFileUploadQuery {
  readonly file: BodyInit;
}

/**
 * Send AMPM a file of the family's own: their guest list, a contract they signed, a picture they like.
 *
 *   const add = useAddClientFile(wedding.id);
 *   add.mutate({ type: "guest_list", title: "Our side", file: picked.file });
 */
export function useAddClientFile(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = clientFilesKey(projectId);
  return useMutation<FamilyFileList, Error, ClientFileUpload>({
    mutationFn: ({ file, ...query }) =>
      api.upload(
        `${weddingPath(projectId)}/files?${new URLSearchParams({ ...query }).toString()}`,
        { body: file, contentType: "application/octet-stream", schema: familyFileList },
      ),
    onSuccess: (list) => void queryClient.setQueryData(queryKey, list),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/** Mint a 15-minute link to one of their files, by its id: once per press, since every link is written down. */
export function useClientFileLink(projectId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (fileId) => {
      const path = `${weddingPath(projectId)}/files/${fileId}/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}

/**
 * Have AMPM write the programme as a file, as it stands now, and mint a 15-minute link to it: a PDF to print, or the days
 * for a phone's calendar.
 *
 *   const link = useProgrammeFileLink(wedding.id);
 *   link.mutate({ as: "calendar", functionId: null }); // every function of it
 */
export function useProgrammeFileLink(projectId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, ProgrammeFileRequest>({
    mutationFn: async (body) => {
      const path = `${weddingPath(projectId)}/programme/link`;
      const link = await api.request(path, { method: "POST", body, schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
