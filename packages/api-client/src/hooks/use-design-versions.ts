import { useMutation } from "@tanstack/react-query";
import {
  designDetail,
  type DesignDetail,
  type VersionShareRequest,
  type DesignVersionCreateInput,
  type DesignVersionUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import {
  designPath,
  designVersionPath,
  useKeepDesign,
  useReadDesignsAgain,
  useReadSharedDesignsAgain,
  type DesignOf,
  type DesignVersionOf,
} from "./design-keys";

/*
 * The versions of a design (AC-09.1, D-336): one in the making at a time, which only the team sees; once the family is
 * shown it, it stays as it is. Every change answers with the whole design.
 */

export type { DesignVersionOf } from "./design-keys";

/** Start the next version. */
export function useStartDesignVersion(of: DesignOf) {
  const api = useApiClient();
  const keep = useKeepDesign(of.projectId);
  const readAgain = useReadDesignsAgain(of.projectId);
  return useMutation<DesignDetail, Error, DesignVersionCreateInput>({
    mutationFn: (body) =>
      api.request(`${designPath(of)}/versions`, { method: "POST", body, schema: designDetail }),
    onSuccess: keep,
    onSettled: readAgain,
  });
}

/** Change the words of a draft. */
export function useUpdateDesignVersion(of: DesignVersionOf) {
  const api = useApiClient();
  const keep = useKeepDesign(of.projectId);
  const readAgain = useReadDesignsAgain(of.projectId);
  return useMutation<DesignDetail, Error, DesignVersionUpdateRequest>({
    mutationFn: (body) =>
      api.request(designVersionPath(of), { method: "PATCH", body, schema: designDetail }),
    onSuccess: keep,
    onSettled: readAgain,
  });
}

/** Take off a draft with its pictures; the next version takes its number. */
export function useDeleteDesignVersion(of: DesignVersionOf) {
  const api = useApiClient();
  const keep = useKeepDesign(of.projectId);
  const readAgain = useReadDesignsAgain(of.projectId);
  return useMutation<DesignDetail, Error, void>({
    mutationFn: () =>
      api.request(designVersionPath(of), { method: "DELETE", schema: designDetail }),
    onSuccess: keep,
    onSettled: readAgain,
  });
}

/** Show a draft to the family and ask for their answer. */
export function useShareDesignVersion(of: DesignVersionOf) {
  const api = useApiClient();
  const keep = useKeepDesign(of.projectId);
  const readAgain = useReadSharedDesignsAgain(of.projectId);
  return useMutation<DesignDetail, Error, VersionShareRequest>({
    mutationFn: (body) =>
      api.request(`${designVersionPath(of)}/share`, { method: "POST", body, schema: designDetail }),
    onSuccess: keep,
    onSettled: readAgain,
  });
}

/** Take back a version the family hasn't answered. */
export function useWithdrawDesignVersion(of: DesignVersionOf) {
  const api = useApiClient();
  const keep = useKeepDesign(of.projectId);
  const readAgain = useReadSharedDesignsAgain(of.projectId);
  return useMutation<DesignDetail, Error, void>({
    mutationFn: () =>
      api.request(`${designVersionPath(of)}/withdraw`, { method: "POST", schema: designDetail }),
    onSuccess: keep,
    onSettled: readAgain,
  });
}
