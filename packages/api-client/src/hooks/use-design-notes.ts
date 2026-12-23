import { useMutation } from "@tanstack/react-query";
import { clientRequestNote, clientRequestNotePage, type ClientRequestNote } from "@ampm/core";

import { useApiClient } from "../provider";
import {
  designKey,
  designVersionPath,
  useReadDesignsAgain,
  type DesignVersionOf,
} from "./design-keys";
import { useCursorList } from "./use-cursor-list";

/* What the team says among itself about one version of a design (D-336). No family ever reads one. */

const notesPath = (of: DesignVersionOf): string => `${designVersionPath(of)}/notes`;

/** The notes on a version, oldest first. */
export function useDesignNotes(of: DesignVersionOf) {
  const api = useApiClient();
  return useCursorList<ClientRequestNote>(
    [...designKey(of), of.versionId, "notes"],
    (cursor, signal) => {
      const after = cursor ? `?cursor=${cursor}` : "";
      return api.get(`${notesPath(of)}${after}`, clientRequestNotePage, signal);
    },
  );
}

/** Leave the team a note; whoever works on the design is told. */
export function useAddDesignNote(of: DesignVersionOf) {
  const api = useApiClient();
  const readAgain = useReadDesignsAgain(of.projectId);
  return useMutation<ClientRequestNote, Error, string>({
    mutationFn: (body) =>
      api.request(notesPath(of), { method: "POST", body: { body }, schema: clientRequestNote }),
    onSuccess: readAgain,
  });
}
