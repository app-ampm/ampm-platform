import { useMutation } from "@tanstack/react-query";
import { documentLinkView, type DocumentLinkView } from "@ampm/core";

import { useApiClient } from "../provider";

/*
 * The files a hotel sent with its form, the staff side (D-197 §3; TW-100): each opens through a 15-minute
 * link the API mints and records, never a path of its own.
 */

/**
 * Mint a 15-minute link to one file a submission lists (`POST /hotels-admin/info-requests/:id/files/
 * :fileId/link`). A mutation, not a query: every mint is a recorded access, so it runs once per press.
 * The link comes back resolved against the API base, ready to open.
 *
 * @example
 * const link = useHotelInfoRequestFileLink(requestId);
 * link.mutate(file.id, { onSuccess: ({ url }) => void Linking.openURL(url) });
 */
export function useHotelInfoRequestFileLink(requestId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (fileId) => {
      const path = `/hotels-admin/info-requests/${encodeURIComponent(requestId)}/files/${encodeURIComponent(fileId)}/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
