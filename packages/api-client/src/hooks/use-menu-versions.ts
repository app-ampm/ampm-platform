import { useMutation } from "@tanstack/react-query";
import {
  menuDetail,
  type MenuDetail,
  type MenuVersionCreateInput,
  type MenuVersionUpdateInput,
  type VersionShareRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import {
  menuPath,
  menuVersionPath,
  useAfterMenuWrite,
  type MenuOf,
  type MenuVersionOf,
} from "./menu-keys";

/*
 * The versions of a menu with their dishes (AC-11.1, D-378): one in the making at a time, which only
 * the team sees; once the family is shown it, it stays as it is. Every change answers with the whole menu.
 */

export type { MenuVersionOf } from "./menu-keys";

/** Start the next version, with the dishes it begins with. */
export function useStartMenuVersion(of: MenuOf) {
  const api = useApiClient();
  return useMutation<MenuDetail, Error, MenuVersionCreateInput>({
    mutationFn: (body) =>
      api.request(`${menuPath(of)}/versions`, {
        method: "POST",
        body,
        schema: menuDetail,
      }),
    ...useAfterMenuWrite(of.projectId),
  });
}

/** Change a draft: the dishes sent take the place of all there were. */
export function useUpdateMenuVersion(of: MenuVersionOf) {
  const api = useApiClient();
  return useMutation<MenuDetail, Error, MenuVersionUpdateInput>({
    mutationFn: (body) =>
      api.request(menuVersionPath(of), { method: "PATCH", body, schema: menuDetail }),
    ...useAfterMenuWrite(of.projectId),
  });
}

/** Take off a draft with its dishes; the next version takes its number. */
export function useDeleteMenuVersion(of: MenuVersionOf) {
  const api = useApiClient();
  return useMutation<MenuDetail, Error, void>({
    mutationFn: () => api.request(menuVersionPath(of), { method: "DELETE", schema: menuDetail }),
    ...useAfterMenuWrite(of.projectId),
  });
}

/** Show a draft to the family and ask for their answer. */
export function useShareMenuVersion(of: MenuVersionOf) {
  const api = useApiClient();
  return useMutation<MenuDetail, Error, VersionShareRequest>({
    mutationFn: (body) =>
      api.request(`${menuVersionPath(of)}/share`, {
        method: "POST",
        body,
        schema: menuDetail,
      }),
    ...useAfterMenuWrite(of.projectId, { asksFamily: true }),
  });
}

/** Take back a version the family hasn't answered. */
export function useWithdrawMenuVersion(of: MenuVersionOf) {
  const api = useApiClient();
  return useMutation<MenuDetail, Error, void>({
    mutationFn: () =>
      api.request(`${menuVersionPath(of)}/withdraw`, {
        method: "POST",
        schema: menuDetail,
      }),
    ...useAfterMenuWrite(of.projectId, { asksFamily: true }),
  });
}
