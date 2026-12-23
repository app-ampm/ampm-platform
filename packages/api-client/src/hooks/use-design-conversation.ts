import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  designComment,
  designCommentPage,
  type DesignComment,
  type DesignCommentInput,
  type DesignCommentPage,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { designKey, designsKey, designVersionPath, type DesignVersionOf } from "./design-keys";
import { clientDesignKey, clientDesignVersionPath } from "./use-client-designs";
import { useCursorList, type CursorListResult } from "./use-cursor-list";
import type { ProposalSide } from "./use-proposal-thread";

/** One version of a design, and who is asking: the wedding's family, or AMPM's team. */
export interface DesignConversationAt extends DesignVersionOf {
  readonly side: ProposalSide;
}

const keyOf = ({ side, ...of }: DesignConversationAt) => [
  ...(side === "client" ? clientDesignKey(of) : designKey(of)),
  of.versionId,
  "comments",
];
const pathOf = ({ side, ...of }: DesignConversationAt): string =>
  `${side === "client" ? clientDesignVersionPath(of) : designVersionPath(of)}/comments`;

/**
 * What the family and AMPM say to each other about one version of a design, the oldest first (CP-29, AC-09.5): group it
 * with `designThreads`. On the team's side it is asked for only by someone who may read it.
 *
 *   const said = useDesignConversation({ projectId, designId, versionId, side: "client" });
 */
export function useDesignConversation(
  at: DesignConversationAt,
  { enabled = true }: { readonly enabled?: boolean | undefined } = {},
): CursorListResult<DesignComment> {
  const api = useApiClient();
  const read = (cursor: string | undefined, signal: AbortSignal): Promise<DesignCommentPage> => {
    const page = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return api.get(`${pathOf(at)}${page}`, designCommentPage, signal);
  };
  return useCursorList<DesignComment>(keyOf(at), read, { enabled });
}

/**
 * Write about it: on the whole version, on a place in one of its pictures, or in reply. The team's list says what waits
 * for an answer, so it is read again too.
 */
export function useWriteAboutDesign(at: DesignConversationAt) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<DesignComment, Error, DesignCommentInput>({
    mutationFn: (body) => api.request(pathOf(at), { method: "POST", body, schema: designComment }),
    onSettled: () => {
      const queryKey = at.side === "client" ? keyOf(at) : designsKey(at.projectId);
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
